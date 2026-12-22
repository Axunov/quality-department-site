-- Independent 100-point rating: additive migration; no existing results are changed.
begin;
create table faculty_ranking_private.teacher_accounts (
 user_id uuid primary key references auth.users(id),
 email text not null, name text not null, department text not null, faculty text not null,
 roster_id uuid unique references faculty_ranking_private.roster(id),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 comment text not null default '', created_at timestamptz not null default now()
);
create table faculty_ranking_private.intake (
 period_id uuid primary key references faculty_ranking_private.periods(id),
 is_open boolean not null default false
);
create table faculty_ranking_private.dossiers (
 id uuid primary key default gen_random_uuid(), period_id uuid not null references faculty_ranking_private.periods(id),
 user_id uuid not null references faculty_ranking_private.teacher_accounts(user_id),
 roster_id uuid not null references faculty_ranking_private.roster(id),
 status text not null default 'draft' check(status in ('draft','submitted','returned','assessed')),
 notes jsonb not null default '{}', review_comment text not null default '',
 submitted_at timestamptz, updated_at timestamptz not null default now(),
 unique(period_id, user_id), unique(period_id, roster_id)
);
create table faculty_ranking_private.evidence (
 id uuid primary key default gen_random_uuid(),
 dossier_id uuid not null references faculty_ranking_private.dossiers(id),
 criterion_id uuid not null references faculty_ranking_private.criteria(id),
 path text not null unique, filename text not null, description text not null default '',
 review_status text not null default 'pending' check(review_status in ('pending','accepted','rejected')),
 review_comment text not null default '', created_at timestamptz not null default now()
);
alter table faculty_ranking_private.teacher_accounts enable row level security;
alter table faculty_ranking_private.intake enable row level security;
alter table faculty_ranking_private.dossiers enable row level security;
alter table faculty_ranking_private.evidence enable row level security;
create index ranking_evidence_dossier_idx on faculty_ranking_private.evidence(dossier_id);
create index ranking_dossier_period_idx on faculty_ranking_private.dossiers(period_id,status);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('faculty-ranking-evidence','faculty-ranking-evidence',false,5242880,array['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','image/jpeg','image/png','application/zip','application/x-zip-compressed','application/x-rar-compressed','application/vnd.rar']);
create function faculty_ranking_private.ranking_admin() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users u join faculty_ranking_private.access a on a.email=lower(u.email)
 where u.id=auth.uid() and u.email_confirmed_at is not null and a.role='admin')
 and coalesce(auth.jwt()->>'is_anonymous','false') <> 'true'
$$;
revoke all on function faculty_ranking_private.ranking_admin() from public;
grant execute on function faculty_ranking_private.ranking_admin() to authenticated;
create function faculty_ranking_private.ranking_file_access(object_path text, write_access boolean) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then return false; end if;
 if write_access then
  perform 1 from faculty_ranking_private.dossiers d join faculty_ranking_private.evidence e on e.dossier_id=d.id
   where e.path=object_path and d.user_id=auth.uid() for update of d;
 end if;
 return exists (
 select 1 from faculty_ranking_private.evidence e
 join faculty_ranking_private.dossiers d on d.id=e.dossier_id
 join faculty_ranking_private.teacher_accounts a on a.user_id=d.user_id
 join faculty_ranking_private.periods p on p.id=d.period_id
 join faculty_ranking_private.roster r on r.id=d.roster_id
 left join faculty_ranking_private.intake i on i.period_id=p.id
 where e.path=object_path and (
 (not write_access and faculty_ranking_private.ranking_admin())
 or (d.user_id=auth.uid() and a.status='approved' and a.roster_id=d.roster_id and r.active
 and (not write_access or (d.status in ('draft','returned') and i.is_open and p.published_at is null and p.deleted_at is null)))
 ));
end $$;
revoke all on function faculty_ranking_private.ranking_file_access(text,boolean) from public;
grant execute on function faculty_ranking_private.ranking_file_access(text,boolean) to authenticated;
create policy "ranking evidence read" on storage.objects for select to authenticated using(bucket_id='faculty-ranking-evidence' and faculty_ranking_private.ranking_file_access(name,false));
create policy "ranking evidence upload" on storage.objects for insert to authenticated with check(bucket_id='faculty-ranking-evidence' and faculty_ranking_private.ranking_file_access(name,true));
create policy "ranking evidence private read guard" on storage.objects as restrictive for select to authenticated using(bucket_id<>'faculty-ranking-evidence' or faculty_ranking_private.ranking_file_access(name,false));
create policy "ranking evidence private insert guard" on storage.objects as restrictive for insert to authenticated with check(bucket_id<>'faculty-ranking-evidence' or faculty_ranking_private.ranking_file_access(name,true));
create policy "ranking evidence anon guard" on storage.objects as restrictive for all to anon using(bucket_id<>'faculty-ranking-evidence') with check(bucket_id<>'faculty-ranking-evidence');
create policy "ranking evidence immutable" on storage.objects as restrictive for update to public using(bucket_id<>'faculty-ranking-evidence') with check(bucket_id<>'faculty-ranking-evidence');
create policy "ranking evidence private delete guard" on storage.objects as restrictive for delete to authenticated using(bucket_id<>'faculty-ranking-evidence' or faculty_ranking_private.ranking_file_access(name,true));
create policy "ranking evidence remove" on storage.objects for delete to authenticated using(bucket_id='faculty-ranking-evidence' and faculty_ranking_private.ranking_file_access(name,true));
-- Guard existing manual period actions: keep submitted files and criteria intact.
create function faculty_ranking_private.guard_ranking_criteria() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from faculty_ranking_private.dossiers d where d.period_id=(case when tg_op='INSERT' then new.period_id else old.period_id end)) then
 raise exception 'criteria_have_dossiers'; end if;
 if tg_op='DELETE' then return old; end if; return new;
end $$;
revoke all on function faculty_ranking_private.guard_ranking_criteria() from public;
create trigger ranking_criteria_dossier_guard before insert or update or delete on faculty_ranking_private.criteria
for each row execute function faculty_ranking_private.guard_ranking_criteria();
create function faculty_ranking_private.guard_ranking_publication() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.published_at is not null and old.published_at is null then
  if exists(select 1 from faculty_ranking_private.dossiers where period_id=new.id and status in ('submitted','returned')) then raise exception 'dossiers_pending'; end if;
  update faculty_ranking_private.intake set is_open=false where period_id=new.id;
 end if;
 if new.deleted_at is not null and old.deleted_at is null and exists(select 1 from faculty_ranking_private.dossiers where period_id=new.id) then raise exception 'criteria_have_dossiers'; end if;
 return new;
end $$;
revoke all on function faculty_ranking_private.guard_ranking_publication() from public;
create trigger ranking_dossier_publish_guard before update on faculty_ranking_private.periods for each row execute function faculty_ranking_private.guard_ranking_publication();

create function faculty_ranking_private.evidence_command(op text,p jsonb) returns jsonb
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
 requested_period uuid; score_version timestamptz; scores jsonb; criterion_score numeric; total numeric;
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
  return jsonb_build_object('dossier',to_jsonb(d),'period',pr.label,'published',pr.published_at is not null,
  'open',pr.published_at is null and exists(select 1 from faculty_ranking_private.intake where period_id=pr.id and is_open),
  'criteria',coalesce((select jsonb_agg(to_jsonb(x) order by x.weight desc,x.label) from faculty_ranking_private.criteria x where x.period_id=pr.id),'[]'::jsonb),
  'files',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('uploaded',exists(select 1 from storage.objects o where o.bucket_id='faculty-ranking-evidence' and o.name=x.path)) order by x.created_at) from faculty_ranking_private.evidence x where x.dossier_id=d.id),'[]'::jsonb),
  'score',(select jsonb_build_object('scores',s.scores,'total',s.total,'ref',s.ref) from faculty_ranking_private.scores s where s.period_id=pr.id and s.teacher_id=d.roster_id and (is_admin or d.status='assessed')));
 end if;
 if pr.published_at is not null then raise exception 'period_closed'; end if;
 if op in ('review_file','return','assess') then
  if not is_admin or d.status<>'submitted' then raise exception 'access_denied'; end if;
  note:=btrim(coalesce(p->>'comment',''));
  if length(note)>2000 then raise exception 'invalid_input'; end if;
  if op='review_file' then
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
   select updated_at into score_version from faculty_ranking_private.scores where period_id=pr.id and teacher_id=d.roster_id;
   -- One transaction, existing validated calculation and audit routine.
   result:=faculty_ranking_private.command('scores',jsonb_build_object('period',pr.id,'entries',jsonb_build_array(jsonb_build_object('teacher',d.roster_id,'scores',p->'scores','ref',p->>'ref','updated_at',score_version))));
   update faculty_ranking_private.dossiers set status='assessed',review_comment=note,updated_at=now() where id=d.id;
  end if;
  return '{}'::jsonb;
 end if;
 if d.user_id<>uid or a.status is distinct from 'approved' or not exists(select 1 from faculty_ranking_private.roster where id=d.roster_id and active) or d.status not in ('draft','returned') or not exists(select 1 from faculty_ranking_private.intake where period_id=pr.id and is_open) then raise exception 'period_closed'; end if;
 if op='reserve_file' then
  select * into c from faculty_ranking_private.criteria where id=(p->>'criterion')::uuid and period_id=pr.id;
  filename:=btrim(coalesce(p->>'filename','')); note:=btrim(coalesce(p->>'description',''));
  extension:=lower(regexp_replace(filename,'^.*\.',''));
  if c.id is null or length(filename) not between 1 and 180 or length(note)>1000 or extension not in ('pdf','doc','docx','xls','xlsx','jpg','jpeg','png','zip','rar')
   or (select count(*) from faculty_ranking_private.evidence where dossier_id=d.id)>=25 then raise exception 'invalid_input'; end if;
  file_id:=gen_random_uuid(); storage_path:=uid::text||'/'||d.id::text||'/'||file_id::text||'.'||extension;
  insert into faculty_ranking_private.evidence(id,dossier_id,criterion_id,path,filename,description) values(file_id,d.id,c.id,storage_path,filename,note);
  return jsonb_build_object('id',file_id,'path',storage_path);
 elsif op='remove_file' then
  delete from faculty_ranking_private.evidence where id=(p->>'file')::uuid and dossier_id=d.id
   and not exists(select 1 from storage.objects o where o.bucket_id='faculty-ranking-evidence' and o.name=evidence.path);
  if not found then raise exception 'invalid_input'; end if;
 elsif op='notes' then
  select * into c from faculty_ranking_private.criteria where id=(p->>'criterion')::uuid and period_id=pr.id;
  note:=btrim(coalesce(p->>'note',''));
  if c.id is null or length(note)>2000 then raise exception 'invalid_input'; end if;
  update faculty_ranking_private.dossiers set notes=notes||jsonb_build_object(c.id::text,note),updated_at=now() where id=d.id;
 elsif op='submit' then
  if not exists(select 1 from faculty_ranking_private.evidence where dossier_id=d.id) or exists(
    select 1 from faculty_ranking_private.evidence x where x.dossier_id=d.id and not exists(select 1 from storage.objects o where o.bucket_id='faculty-ranking-evidence' and o.name=x.path)) then raise exception 'files_missing'; end if;
  update faculty_ranking_private.evidence set review_status='pending',review_comment='' where dossier_id=d.id and review_status='rejected';
  update faculty_ranking_private.dossiers set status='submitted',submitted_at=now(),updated_at=now() where id=d.id;
 else raise exception 'invalid_input'; end if;
 return '{}'::jsonb;
end $$;
revoke all on function faculty_ranking_private.evidence_command(text,jsonb) from public,anon;
grant execute on function faculty_ranking_private.evidence_command(text,jsonb) to authenticated;
create function public.faculty_ranking_evidence(op text,p jsonb default '{}'::jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select faculty_ranking_private.evidence_command(op,p) $$;
revoke all on function public.faculty_ranking_evidence(text,jsonb) from public,anon;
grant execute on function public.faculty_ranking_evidence(text,jsonb) to authenticated;
commit;
