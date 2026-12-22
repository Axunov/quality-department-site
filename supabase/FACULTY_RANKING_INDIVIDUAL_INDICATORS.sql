-- Additive upgrade: preserve legacy evidence and existing ranking totals.
begin;
alter table faculty_ranking_private.evidence add column indicator_code text check(indicator_code is null or indicator_code ~ '^[1-5][.][1-5]$');
alter table faculty_ranking_private.dossiers add column indicator_scores jsonb not null default '{}'::jsonb;
create function faculty_ranking_private.ranking_indicators(label text, maximum numeric, weight numeric)
returns jsonb language sql immutable set search_path='' as $$
select case
 when maximum=35 and weight=35 and label in ('Учебная и учебно-методическая работа','Oʻquv va oʻquv-uslubiy ishlar','Teaching and curriculum development') then '{"1.1":10,"1.2":8,"1.3":8,"1.4":5,"1.5":4}'::jsonb
 when maximum=30 and weight=30 and label in ('Наука, публикации и проекты','Ilmiy ishlar, nashrlar va loyihalar','Research, publications and projects') then '{"2.1":12,"2.2":8,"2.3":6,"2.4":4}'::jsonb
 when maximum=15 and weight=15 and label in ('Анонимная обратная связь студентов','Talabalarning anonim fikr-mulohazasi','Anonymous student feedback') then '{"3.1":15}'::jsonb
 when maximum=10 and weight=10 and label in ('Наставничество и общественная работа','Murabbiylik va jamoatchilik ishlari','Mentoring and service') then '{"4.1":4,"4.2":4,"4.3":2}'::jsonb
 when maximum=10 and weight=10 and label in ('Повышение квалификации и развитие','Malaka oshirish va kasbiy rivojlanish','Professional development') then '{"5.1":5,"5.2":3,"5.3":2}'::jsonb
 else '{}'::jsonb end
$$;
revoke all on function faculty_ranking_private.ranking_indicators(text,numeric,numeric) from public;
create or replace function faculty_ranking_private.evidence_command(op text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid(); email_address text; is_admin boolean;
 a faculty_ranking_private.teacher_accounts%rowtype;
 d faculty_ranking_private.dossiers%rowtype;
 pr faculty_ranking_private.periods%rowtype;
 c faculty_ranking_private.criteria%rowtype;
 e faculty_ranking_private.evidence%rowtype;
 teacher faculty_ranking_private.roster%rowtype;
 file_id uuid; storage_path text; filename text; extension text; note text; result jsonb;
 requested_period uuid; score_version timestamptz; scores jsonb; criterion_score numeric; total numeric; indicator_map jsonb; chosen_indicator text; indicator_key text; indicator_limit numeric; indicator_values jsonb; aggregate_scores jsonb; item record; supplied_value numeric;
begin
 if uid is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'access_denied'; end if;
 select lower(u.email) into email_address from auth.users u where u.id=uid and u.email_confirmed_at is not null;
 if email_address is null then raise exception 'access_denied'; end if;
 is_admin:=faculty_ranking_private.ranking_admin();
 select * into a from faculty_ranking_private.teacher_accounts where user_id=uid;
 if op='teacher_state' then
  return jsonb_build_object('profile',case when a.user_id is not null then to_jsonb(a) end,
  'periods',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'label',r.label,'open',coalesce(i.is_open,false) and r.published_at is null) order by r.created_at desc)
   from faculty_ranking_private.periods r left join faculty_ranking_private.intake i on i.period_id=r.id
   where r.deleted_at is null and ((i.is_open and r.published_at is null) or exists(select 1 from faculty_ranking_private.dossiers x where x.period_id=r.id and x.user_id=uid))), '[]'::jsonb));
 end if;
 if op='register' then
  if a.user_id is not null and a.status='approved' then raise exception 'access_denied'; end if;
  if length(btrim(coalesce(p->>'name',''))) not between 3 and 200 or length(btrim(coalesce(p->>'department',''))) not between 2 and 200 or length(btrim(coalesce(p->>'faculty',''))) not between 2 and 200 then raise exception 'invalid_input'; end if;
  insert into faculty_ranking_private.teacher_accounts(user_id,email,name,department,faculty)
  values(uid,email_address,btrim(p->>'name'),btrim(p->>'department'),btrim(p->>'faculty'))
  on conflict(user_id) do update set email=excluded.email,name=excluded.name,department=excluded.department,faculty=excluded.faculty,status='pending',comment='',roster_id=null
  where teacher_accounts.status in ('pending','rejected');
  return '{}'::jsonb;
 end if;
 if op='admin_state' then
  if not is_admin then raise exception 'access_denied'; end if;
  return jsonb_build_object(
  'accounts',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from faculty_ranking_private.teacher_accounts x),'[]'::jsonb),
  'roster',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'name',r.name,'department',r.department,'faculty',r.faculty) order by r.name) from faculty_ranking_private.roster r where r.active),'[]'::jsonb),
  'periods',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'label',r.label,'published',r.published_at is not null,'open',coalesce(i.is_open,false),'ready',(select coalesce(sum(crit.weight),0)=100 from faculty_ranking_private.criteria crit where crit.period_id=r.id)) order by r.created_at desc)
   from faculty_ranking_private.periods r left join faculty_ranking_private.intake i on i.period_id=r.id where r.deleted_at is null),'[]'::jsonb),
  'dossiers',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('name',r.name,'department',r.department,'period',period_row.label) order by x.updated_at desc)
   from faculty_ranking_private.dossiers x join faculty_ranking_private.roster r on r.id=x.roster_id join faculty_ranking_private.periods period_row on period_row.id=x.period_id where period_row.deleted_at is null and x.status<>'draft'),'[]'::jsonb));
 end if;
 if op='approve_account' or op='reject_account' then
  if not is_admin then raise exception 'access_denied'; end if;
  select * into a from faculty_ranking_private.teacher_accounts where user_id=(p->>'user_id')::uuid for update;
  if a.user_id is null or a.status='approved' then raise exception 'invalid_input'; end if;
  note:=btrim(coalesce(p->>'comment',''));
  if length(note)>2000 then raise exception 'invalid_input'; end if;
  if op='approve_account' then
   select * into teacher from faculty_ranking_private.roster where id=(p->>'roster_id')::uuid and active;
   if teacher.id is null then raise exception 'invalid_input'; end if;
   update faculty_ranking_private.teacher_accounts set status='approved',roster_id=teacher.id,comment=note where user_id=a.user_id;
  else
   if length(note)<2 then raise exception 'invalid_input'; end if;
   update faculty_ranking_private.teacher_accounts set status='rejected',comment=note where user_id=a.user_id;
  end if;
  return '{}'::jsonb;
 end if;
 if op='intake' then
  if not is_admin then raise exception 'access_denied'; end if;
  select * into pr from faculty_ranking_private.periods where id=(p->>'period')::uuid and deleted_at is null for update;
  if pr.id is null or pr.published_at is not null then raise exception 'period_closed'; end if;
  if (p->>'open')::boolean and (select coalesce(sum(weight),0) from faculty_ranking_private.criteria where period_id=pr.id)<>100 then raise exception 'weights_required'; end if;
  insert into faculty_ranking_private.intake(period_id,is_open) values(pr.id,(p->>'open')::boolean) on conflict(period_id) do update set is_open=excluded.is_open;
  return '{}'::jsonb;
 end if;
 if op='create_dossier' then
  if a.status is distinct from 'approved' or not exists(select 1 from faculty_ranking_private.roster where id=a.roster_id and active) then raise exception 'access_denied'; end if;
  select * into pr from faculty_ranking_private.periods where id=(p->>'period')::uuid and deleted_at is null for update;
  if pr.id is null or pr.published_at is not null or not exists(select 1 from faculty_ranking_private.intake where period_id=pr.id and is_open) then raise exception 'period_closed'; end if;
  if (select coalesce(sum(weight),0) from faculty_ranking_private.criteria where period_id=pr.id)<>100 then raise exception 'weights_required'; end if;
  insert into faculty_ranking_private.dossiers(period_id,user_id,roster_id) values(pr.id,uid,a.roster_id) on conflict(period_id,user_id) do nothing;
  select id into file_id from faculty_ranking_private.dossiers where period_id=pr.id and user_id=uid;
  return jsonb_build_object('id',file_id);
 end if;
 if op='my_dossier' then
  if a.status is distinct from 'approved' then raise exception 'access_denied'; end if;
  select id into file_id from faculty_ranking_private.dossiers where period_id=(p->>'period')::uuid and user_id=uid;
  return jsonb_build_object('id',file_id);
 end if;
 select period_id into requested_period from faculty_ranking_private.dossiers where id=(p->>'dossier')::uuid;
 select * into pr from faculty_ranking_private.periods where id=requested_period and deleted_at is null for update;
 select * into d from faculty_ranking_private.dossiers where id=(p->>'dossier')::uuid and period_id=pr.id for update;
 if d.id is null or (not is_admin and (d.user_id<>uid or a.status is distinct from 'approved' or a.roster_id is distinct from d.roster_id)) then raise exception 'access_denied'; end if;
 if op='detail' then
  return jsonb_build_object('dossier',case when is_admin or d.status='assessed' then to_jsonb(d) else to_jsonb(d)-'indicator_scores' end,'period',pr.label,'published',pr.published_at is not null,
  'open',pr.published_at is null and exists(select 1 from faculty_ranking_private.intake where period_id=pr.id and is_open),
  'criteria',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('indicators',faculty_ranking_private.ranking_indicators(x.label,x.max_value,x.weight)) order by x.weight desc,x.label) from faculty_ranking_private.criteria x where x.period_id=pr.id),'[]'::jsonb),
  'files',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('uploaded',exists(select 1 from storage.objects o where o.bucket_id='faculty-ranking-evidence' and o.name=x.path)) order by x.created_at) from faculty_ranking_private.evidence x where x.dossier_id=d.id),'[]'::jsonb),
  'score',(select jsonb_build_object('scores',s.scores,'total',s.total,'ref',s.ref) from faculty_ranking_private.scores s where s.period_id=pr.id and s.teacher_id=d.roster_id and (is_admin or d.status='assessed')));
 end if;
 if pr.published_at is not null then raise exception 'period_closed'; end if;
 if op in ('review_file','return','assess','save_indicator_score') then
  if not is_admin or d.status<>'submitted' then raise exception 'access_denied'; end if;
  note:=btrim(coalesce(p->>'comment',''));
  if length(note)>2000 then raise exception 'invalid_input'; end if;
  if op='save_indicator_score' then
   select * into c from faculty_ranking_private.criteria where id=(p->>'criterion')::uuid and period_id=pr.id;
   chosen_indicator:=coalesce(p->>'indicator','');
   indicator_map:=faculty_ranking_private.ranking_indicators(c.label,c.max_value,c.weight);
   indicator_limit:=(indicator_map->>chosen_indicator)::numeric;
   supplied_value:=(p->>'score')::numeric;
   if c.id is null or indicator_limit is null or supplied_value is null or supplied_value<0 or supplied_value>indicator_limit or scale(supplied_value)>2 then raise exception 'invalid_score'; end if;
   update faculty_ranking_private.dossiers set indicator_scores=indicator_scores||jsonb_build_object(c.id::text||':'||chosen_indicator,supplied_value),updated_at=now() where id=d.id;
  elsif op='review_file' then
   if p->>'status' not in ('accepted','rejected') or (p->>'status'='rejected' and length(note)<2) then raise exception 'invalid_input'; end if;
   update faculty_ranking_private.evidence set review_status=p->>'status',review_comment=note where id=(p->>'file')::uuid and dossier_id=d.id
   and exists(select 1 from storage.objects o where o.bucket_id='faculty-ranking-evidence' and o.name=evidence.path);
   if not found then raise exception 'invalid_input'; end if;
  elsif op='return' then
   if length(note)<2 then raise exception 'invalid_input'; end if;
   update faculty_ranking_private.dossiers set status='returned',review_comment=note,updated_at=now() where id=d.id;
  else
   if exists(select 1 from faculty_ranking_private.evidence where dossier_id=d.id and review_status='pending') then raise exception 'files_pending'; end if;
   if not exists(select 1 from faculty_ranking_private.evidence where dossier_id=d.id) or exists(select 1 from faculty_ranking_private.evidence x where x.dossier_id=d.id and not exists(select 1 from storage.objects o where o.bucket_id='faculty-ranking-evidence' and o.name=x.path)) then raise exception 'files_missing'; end if;
   if length(btrim(coalesce(p->>'ref',''))) not between 2 and 250 or jsonb_typeof(p->'scores') is distinct from 'object' then raise exception 'invalid_input'; end if;
   indicator_values:=coalesce(p->'indicator_scores','{}'::jsonb);
   if jsonb_typeof(indicator_values) is distinct from 'object' then raise exception 'invalid_score'; end if;
   aggregate_scores:='{}'::jsonb;
   for c in select * from faculty_ranking_private.criteria where period_id=pr.id loop
    indicator_map:=faculty_ranking_private.ranking_indicators(c.label,c.max_value,c.weight);
    if indicator_map='{}'::jsonb then
     criterion_score:=(p->'scores'->>c.id::text)::numeric;
    else
     criterion_score:=0;
     for item in select key,value from jsonb_each(indicator_map) loop
      indicator_key:=c.id::text||':'||item.key;
      supplied_value:=(indicator_values->>indicator_key)::numeric;
      if supplied_value is null or supplied_value<0 or supplied_value>(item.value::text)::numeric or scale(supplied_value)>2 then raise exception 'invalid_score'; end if;
      criterion_score:=criterion_score+supplied_value;
     end loop;
    end if;
    aggregate_scores:=aggregate_scores||jsonb_build_object(c.id::text,criterion_score);
   end loop;
   -- Strip unrecognised indicator keys before saving, so only configured subcriteria are retained.
   select coalesce(jsonb_object_agg(v.key,v.value),'{}'::jsonb) into indicator_values
   from jsonb_each(indicator_values) v
   where exists(select 1 from faculty_ranking_private.criteria cr cross join lateral jsonb_object_keys(faculty_ranking_private.ranking_indicators(cr.label,cr.max_value,cr.weight)) k(code) where cr.period_id=pr.id and v.key=cr.id::text||':'||k.code);
   select updated_at into score_version from faculty_ranking_private.scores where period_id=pr.id and teacher_id=d.roster_id;
   -- One transaction, existing validated calculation and audit routine.
   result:=faculty_ranking_private.command('scores',jsonb_build_object('period',pr.id,'entries',jsonb_build_array(jsonb_build_object('teacher',d.roster_id,'scores',aggregate_scores,'ref',p->>'ref','updated_at',score_version))));
   update faculty_ranking_private.dossiers set status='assessed',review_comment=note,indicator_scores=indicator_values,updated_at=now() where id=d.id;
  end if;
  return '{}'::jsonb;
 end if;
 if d.user_id<>uid or a.status is distinct from 'approved' or not exists(select 1 from faculty_ranking_private.roster where id=d.roster_id and active) or d.status not in ('draft','returned') or not exists(select 1 from faculty_ranking_private.intake where period_id=pr.id and is_open) then raise exception 'period_closed'; end if;
 if op='reserve_file' then
  select * into c from faculty_ranking_private.criteria where id=(p->>'criterion')::uuid and period_id=pr.id;
  chosen_indicator:=nullif(btrim(coalesce(p->>'indicator','')),'');
  indicator_map:=faculty_ranking_private.ranking_indicators(c.label,c.max_value,c.weight);
  if (indicator_map<>'{}'::jsonb and (chosen_indicator is null or not (indicator_map ? chosen_indicator))) or (indicator_map='{}'::jsonb and chosen_indicator is not null) then raise exception 'invalid_input'; end if;
  filename:=btrim(coalesce(p->>'filename','')); note:=btrim(coalesce(p->>'description',''));
  extension:=lower(regexp_replace(filename,'^.*\.',''));
  if c.id is null or length(filename) not between 1 and 180 or length(note)>1000 or extension not in ('pdf','doc','docx','xls','xlsx','jpg','jpeg','png','zip','rar')
   or (select count(*) from faculty_ranking_private.evidence where dossier_id=d.id)>=25 then raise exception 'invalid_input'; end if;
  file_id:=gen_random_uuid(); storage_path:=uid::text||'/'||d.id::text||'/'||file_id::text||'.'||extension;
  insert into faculty_ranking_private.evidence(id,dossier_id,criterion_id,indicator_code,path,filename,description) values(file_id,d.id,c.id,chosen_indicator,storage_path,filename,note);
  return jsonb_build_object('id',file_id,'path',storage_path);
 elsif op='remove_file' then
  delete from faculty_ranking_private.evidence where id=(p->>'file')::uuid and dossier_id=d.id
   and not exists(select 1 from storage.objects o where o.bucket_id='faculty-ranking-evidence' and o.name=evidence.path);
  if not found then raise exception 'invalid_input'; end if;
 elsif op='notes' then
  select * into c from faculty_ranking_private.criteria where id=(p->>'criterion')::uuid and period_id=pr.id;
  chosen_indicator:=nullif(btrim(coalesce(p->>'indicator','')),'');
  indicator_map:=faculty_ranking_private.ranking_indicators(c.label,c.max_value,c.weight);
  if (indicator_map<>'{}'::jsonb and (chosen_indicator is null or not (indicator_map ? chosen_indicator))) or (indicator_map='{}'::jsonb and chosen_indicator is not null) then raise exception 'invalid_input'; end if;
  indicator_key:=c.id::text||case when chosen_indicator is null then '' else ':'||chosen_indicator end;
  note:=btrim(coalesce(p->>'note',''));
  if c.id is null or length(note)>2000 then raise exception 'invalid_input'; end if;
  update faculty_ranking_private.dossiers set notes=notes||jsonb_build_object(indicator_key,note),updated_at=now() where id=d.id;
 elsif op='submit' then
  if not exists(select 1 from faculty_ranking_private.evidence where dossier_id=d.id) or exists(
    select 1 from faculty_ranking_private.evidence x where x.dossier_id=d.id and not exists(select 1 from storage.objects o where o.bucket_id='faculty-ranking-evidence' and o.name=x.path)) then raise exception 'files_missing'; end if;
  update faculty_ranking_private.evidence set review_status='pending',review_comment='' where dossier_id=d.id and review_status='rejected';
  update faculty_ranking_private.dossiers set status='submitted',submitted_at=now(),updated_at=now() where id=d.id;
 else raise exception 'invalid_input'; end if;
 return '{}'::jsonb;
end $$;
commit;
