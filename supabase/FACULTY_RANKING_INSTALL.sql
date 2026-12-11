begin;

create schema faculty_ranking_private;
revoke all on schema faculty_ranking_private from public;
grant usage on schema faculty_ranking_private to authenticated;

create table faculty_ranking_private.access (
  email text primary key,
  role text not null check (role in ('admin','editor','viewer'))
);
create table faculty_ranking_private.roster (
  id uuid primary key default gen_random_uuid(),
  source_key text unique,
  name text not null,
  department text not null,
  faculty text not null,
  active boolean not null default true
);
create table faculty_ranking_private.periods (
  id uuid primary key default gen_random_uuid(),
  label text not null unique,
  published_at timestamptz,
  methodology_ref text,
  publication_ref text,
  created_at timestamptz not null default now()
);
create table faculty_ranking_private.criteria (
  id uuid primary key default gen_random_uuid(),
  period_id uuid not null references faculty_ranking_private.periods(id),
  label text not null,
  max_value numeric(12,2) not null check(max_value > 0),
  weight numeric(5,2) not null check(weight > 0 and weight <= 100),
  unique(period_id,label)
);
create table faculty_ranking_private.scores (
  period_id uuid not null references faculty_ranking_private.periods(id),
  teacher_id uuid not null references faculty_ranking_private.roster(id),
  teacher_name text not null,
  teacher_department text not null,
  teacher_faculty text not null,
  scores jsonb not null,
  total numeric(5,2) not null check(total between 0 and 100),
  ref text not null,
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now(),
  primary key (period_id,teacher_id)
);
create table faculty_ranking_private.audit (
  id bigint generated always as identity primary key,
  period_id uuid not null references faculty_ranking_private.periods(id),
  teacher_id uuid references faculty_ranking_private.roster(id),
  actor uuid not null references auth.users(id),
  action text not null,
  details jsonb,
  created_at timestamptz not null default now()
);
create index faculty_ranking_audit_period on faculty_ranking_private.audit(period_id,id desc);

alter table faculty_ranking_private.access enable row level security;
alter table faculty_ranking_private.roster enable row level security;
alter table faculty_ranking_private.periods enable row level security;
alter table faculty_ranking_private.criteria enable row level security;
alter table faculty_ranking_private.scores enable row level security;
alter table faculty_ranking_private.audit enable row level security;

insert into faculty_ranking_private.periods(label) values ('2026/2027');

create function faculty_ranking_private.command(op text, p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  account_email text;
  access_role text;
  period faculty_ranking_private.periods%rowtype;
  criterion faculty_ranking_private.criteria%rowtype;
  old_score faculty_ranking_private.scores%rowtype;
  selected uuid;
  teacher uuid;
  member faculty_ranking_private.roster%rowtype;
  entry jsonb;
  values_by_criterion jsonb;
  score numeric;
  result numeric;
  ref text;
  entered_label text;
  dept text;
  faculty_name text;
  target_email text;
  new_role text;
  weight_sum numeric;
begin
  if uid is null or coalesce(auth.jwt()->>'is_anonymous','false') = 'true' then raise exception 'access_denied'; end if;
  select lower(u.email) into account_email from auth.users u where u.id=uid and u.email_confirmed_at is not null;
  select a.role into access_role from faculty_ranking_private.access a where a.email=account_email;
  if access_role is null then raise exception 'access_denied'; end if;

  if op = 'state' then
    select * into period from faculty_ranking_private.periods r
    where (p->>'period' is null or r.id::text=p->>'period')
      and (access_role <> 'viewer' or r.published_at is not null)
    order by r.created_at desc,r.id limit 1;
    return jsonb_build_object(
      'role',access_role,'period',case when period.id is not null then to_jsonb(period) end,
      'periods',coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id)
        from faculty_ranking_private.periods r where access_role <> 'viewer' or r.published_at is not null),'[]'::jsonb),
      'roster',case when access_role='admin' then coalesce((select jsonb_agg(to_jsonb(t) order by t.name,t.id)
        from faculty_ranking_private.roster t),'[]'::jsonb) else '[]'::jsonb end,
      'criteria',coalesce((select jsonb_agg(to_jsonb(c) order by c.label) from faculty_ranking_private.criteria c where c.period_id=period.id),'[]'::jsonb),
      'rows',coalesce((select jsonb_agg(to_jsonb(r) order by r.place nulls last,r.name,r.id) from (
        select t.id,coalesce(s.teacher_name,t.name) as name,coalesce(s.teacher_department,t.department) as department,
          coalesce(s.teacher_faculty,t.faculty) as faculty,t.active,s.total,
          case when s.total is not null then rank() over(order by s.total desc nulls last) end as place,
          case when access_role <> 'viewer' then s.scores end as scores,
          case when access_role <> 'viewer' then s.ref end as ref,
          case when access_role <> 'viewer' then s.updated_at end as updated_at
        from faculty_ranking_private.roster t
        left join faculty_ranking_private.scores s on s.teacher_id=t.id and s.period_id=period.id
        where (period.id is not null and (t.active or s.teacher_id is not null) and (access_role <> 'viewer' or s.teacher_id is not null))
      ) r),'[]'::jsonb),
      'access',case when access_role='admin' then coalesce((select jsonb_agg(to_jsonb(a) order by a.email) from faculty_ranking_private.access a),'[]'::jsonb) else '[]'::jsonb end,
      'audit',case when access_role='admin' then coalesce((select jsonb_agg(to_jsonb(h) order by h.id desc) from (
        select a.id,a.action,a.created_at,t.name as teacher,u.email as actor
        from faculty_ranking_private.audit a join auth.users u on u.id=a.actor
        left join faculty_ranking_private.roster t on t.id=a.teacher_id where a.period_id=period.id order by a.id desc limit 20
      ) h),'[]'::jsonb) else '[]'::jsonb end
    );
  end if;

  if access_role='viewer' then raise exception 'access_denied'; end if;
  if op='access' then
    if access_role<>'admin' then raise exception 'access_denied'; end if;
    target_email := lower(btrim(coalesce(p->>'email','')));
    new_role := coalesce(p->>'role','');
    if target_email=account_email or length(target_email)>254 or target_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
      or new_role not in ('editor','viewer','remove') then raise exception 'invalid_input'; end if;
    if exists(select 1 from faculty_ranking_private.access a where a.email=target_email and a.role='admin') then raise exception 'access_denied'; end if;
    if new_role='remove' then delete from faculty_ranking_private.access a where a.email=target_email;
    else insert into faculty_ranking_private.access(email,role) values(target_email,new_role)
      on conflict (email) do update set role=excluded.role;
    end if;
    return '{}'::jsonb;
  end if;

  if op='period' then
    if access_role<>'admin' then raise exception 'access_denied'; end if;
    entered_label := btrim(coalesce(p->>'label',''));
    if length(entered_label) not between 3 and 100 then raise exception 'invalid_input'; end if;
    insert into faculty_ranking_private.periods(label) values(entered_label) returning id into selected;
    return jsonb_build_object('period',selected);
  end if;
  if op='roster' then
    if access_role<>'admin' then raise exception 'access_denied'; end if;
    entered_label := btrim(coalesce(p->>'name','')); dept := btrim(coalesce(p->>'department','')); faculty_name := btrim(coalesce(p->>'faculty',''));
    if length(entered_label) not between 3 and 200 or length(dept) not between 2 and 200 or length(faculty_name) not between 2 and 200 then raise exception 'invalid_input'; end if;
    if p->>'id' is null then
      insert into faculty_ranking_private.roster(name,department,faculty) values(entered_label,dept,faculty_name);
    else
      update faculty_ranking_private.roster t set name=entered_label,department=dept,faculty=faculty_name,
        active=coalesce((p->>'active')::boolean,true) where t.id=(p->>'id')::uuid;
      if not found then raise exception 'invalid_input'; end if;
    end if;
    return '{}'::jsonb;
  end if;

  select * into period from faculty_ranking_private.periods r where r.id=(p->>'period')::uuid for update;
  if period.id is null then raise exception 'invalid_input'; end if;
  if op='reopen' then
    if access_role<>'admin' or period.published_at is null then raise exception 'access_denied'; end if;
    update faculty_ranking_private.periods set published_at=null,publication_ref=null where id=period.id;
    insert into faculty_ranking_private.audit(period_id,actor,action) values(period.id,uid,'reopen');
    return '{}'::jsonb;
  end if;
  if period.published_at is not null then raise exception 'period_published'; end if;

  if op='methodology' then
    if access_role<>'admin' then raise exception 'access_denied'; end if;
    ref := btrim(coalesce(p->>'ref',''));
    if length(ref) not between 2 and 250 then raise exception 'invalid_input'; end if;
    update faculty_ranking_private.periods set methodology_ref=ref where id=period.id;
    insert into faculty_ranking_private.audit(period_id,actor,action,details) values(period.id,uid,'methodology',jsonb_build_object('ref',ref));
    return '{}'::jsonb;
  end if;
  if op='preset' then
    if access_role<>'admin' then raise exception 'access_denied'; end if;
    if exists(select 1 from faculty_ranking_private.criteria c where c.period_id=period.id) then raise exception 'criteria_locked'; end if;
    case coalesce(p->>'locale','')
      when 'ru' then insert into faculty_ranking_private.criteria(period_id,label,max_value,weight) values
        (period.id,'Учебная и учебно-методическая работа',35,35),(period.id,'Наука, публикации и проекты',30,30),
        (period.id,'Анонимная обратная связь студентов',15,15),(period.id,'Наставничество и общественная работа',10,10),
        (period.id,'Повышение квалификации и развитие',10,10);
      when 'en' then insert into faculty_ranking_private.criteria(period_id,label,max_value,weight) values
        (period.id,'Teaching and curriculum development',35,35),(period.id,'Research, publications and projects',30,30),
        (period.id,'Anonymous student feedback',15,15),(period.id,'Mentoring and service',10,10),
        (period.id,'Professional development',10,10);
      else insert into faculty_ranking_private.criteria(period_id,label,max_value,weight) values
        (period.id,'Oʻquv va oʻquv-uslubiy ishlar',35,35),(period.id,'Ilmiy ishlar, nashrlar va loyihalar',30,30),
        (period.id,'Talabalarning anonim fikr-mulohazasi',15,15),(period.id,'Murabbiylik va jamoatchilik ishlari',10,10),
        (period.id,'Malaka oshirish va kasbiy rivojlanish',10,10);
    end case;
    return '{}'::jsonb;
  end if;

  if op in ('criterion','remove_criterion') then
    if access_role<>'admin' then raise exception 'access_denied'; end if;
    if exists(select 1 from faculty_ranking_private.scores s where s.period_id=period.id) then raise exception 'criteria_locked'; end if;
    if op='remove_criterion' then
      delete from faculty_ranking_private.criteria c where c.period_id=period.id and c.id=(p->>'id')::uuid;
    else
      entered_label := btrim(coalesce(p->>'label',''));
      score := (p->>'max_value')::numeric; weight_sum := (p->>'weight')::numeric;
      if length(entered_label) not between 2 and 140 or score is null or weight_sum is null
        or score <= 0 or score > 1000000 or weight_sum<=0 or weight_sum>100 or scale(score)>2 or scale(weight_sum)>2
        then raise exception 'invalid_input'; end if;
      if p->>'id' is null then
        if (select count(*) from faculty_ranking_private.criteria c where c.period_id=period.id)>=24 then raise exception 'invalid_input'; end if;
        insert into faculty_ranking_private.criteria(period_id,label,max_value,weight) values(period.id,entered_label,score,weight_sum);
      else
        update faculty_ranking_private.criteria c set label=entered_label,max_value=score,weight=weight_sum
        where c.id=(p->>'id')::uuid and c.period_id=period.id;
        if not found then raise exception 'invalid_input'; end if;
      end if;
    end if;
    return '{}'::jsonb;
  end if;

  select coalesce(sum(c.weight),0) into weight_sum from faculty_ranking_private.criteria c where c.period_id=period.id;
  if weight_sum<>100 then raise exception 'weights_required'; end if;
  if op='publish' then
    if access_role<>'admin' then raise exception 'access_denied'; end if;
    if not exists(select 1 from faculty_ranking_private.scores s where s.period_id=period.id) then raise exception 'scores_required'; end if;
    ref := btrim(coalesce(p->>'ref',''));
    if period.methodology_ref is null or length(ref) not between 2 and 250 then raise exception 'reference_required'; end if;
    update faculty_ranking_private.periods set published_at=now(), publication_ref=ref where id=period.id;
    insert into faculty_ranking_private.audit(period_id,actor,action,details) values(period.id,uid,'publish',jsonb_build_object('ref',ref));
    return '{}'::jsonb;
  end if;
  if op<>'scores' then raise exception 'invalid_input'; end if;
  if jsonb_typeof(p->'entries') is distinct from 'array' then raise exception 'invalid_input'; end if;
  if jsonb_array_length(p->'entries') not between 1 and 500 then raise exception 'invalid_input'; end if;
  if exists(select 1 from jsonb_array_elements(p->'entries') j group by j->>'teacher' having count(*)>1) then raise exception 'invalid_input'; end if;
  for entry in select value from jsonb_array_elements(p->'entries') loop
    teacher := (entry->>'teacher')::uuid;
    ref := btrim(coalesce(entry->>'ref',''));
    values_by_criterion := entry->'scores';
    select t.* into member from faculty_ranking_private.roster t where t.id=teacher and t.active for share;
    if member.id is null or length(ref) not between 2 and 250
      or jsonb_typeof(values_by_criterion) is distinct from 'object' then raise exception 'invalid_input'; end if;
    if exists(select 1 from jsonb_object_keys(values_by_criterion) k where not exists (
      select 1 from faculty_ranking_private.criteria c where c.period_id=period.id and c.id::text=k)) then raise exception 'invalid_input'; end if;
    select * into old_score from faculty_ranking_private.scores s where s.period_id=period.id and s.teacher_id=teacher;
    if (entry->>'updated_at')::timestamptz is distinct from old_score.updated_at then raise exception 'stale_score'; end if;
    result := 0;
    for criterion in select * from faculty_ranking_private.criteria c where c.period_id=period.id loop
      score := (values_by_criterion->>criterion.id::text)::numeric;
      if score is null or score<0 or score>criterion.max_value or scale(score)>2 then raise exception 'invalid_score'; end if;
      result := result + score / criterion.max_value * criterion.weight;
    end loop;
    insert into faculty_ranking_private.scores(period_id,teacher_id,teacher_name,teacher_department,teacher_faculty,scores,total,ref,updated_by)
    values(period.id,teacher,member.name,member.department,member.faculty,values_by_criterion,round(result,2),ref,uid)
    on conflict (period_id,teacher_id) do update set teacher_name=excluded.teacher_name,teacher_department=excluded.teacher_department,
      teacher_faculty=excluded.teacher_faculty,scores=excluded.scores,total=excluded.total,ref=excluded.ref,updated_by=excluded.updated_by,updated_at=now();
    insert into faculty_ranking_private.audit(period_id,teacher_id,actor,action,details)
    values(period.id,teacher,uid,'scores',jsonb_build_object('previous',old_score.scores,'scores',values_by_criterion,'ref',ref));
  end loop;
  return '{}'::jsonb;
end;
$$;

revoke all on function faculty_ranking_private.command(text,jsonb) from public;
grant execute on function faculty_ranking_private.command(text,jsonb) to authenticated;
create function public.faculty_ranking(op text,p jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select faculty_ranking_private.command(op,p);
$$;
revoke all on function public.faculty_ranking(text,jsonb) from public,anon;
grant execute on function public.faculty_ranking(text,jsonb) to authenticated;

commit;
