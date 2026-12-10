begin;
create schema faculty_private;
revoke all on schema faculty_private from public;
grant usage on schema faculty_private to authenticated;

create table faculty_private.profiles (
  id uuid primary key references auth.users(id),
  name text not null,
  department text not null,
  role text not null default 'teacher' check (role in ('teacher','expert','council','accountant','admin')),
  active boolean not null default false
);
create table faculty_private.criteria (
  id text primary key, section text not null, max_points integer not null,
  choices integer[]
);
insert into faculty_private.criteria values
  ('1.1','teaching',5,null),
  ('1.2','teaching',7,null),
  ('1.3','teaching',5,null),
  ('2.1','teaching',10,null),
  ('2.2','teaching',5,null),
  ('2.3','teaching',5,null),
  ('3','student',6,null),
  ('4','student',4,null),
  ('5','student',5,null),
  ('6','research',3,array[0,1,3]),
  ('7','research',20,null),
  ('8','research',3,array[0,1,2,3]),
  ('9','research',5,null),
  ('10','research',2,null),
  ('11','research',5,array[0,1,3,5]),
  ('12','development',3,null),
  ('13','development',4,null),
  ('14','development',3,null),
  ('15','personal',3,array[0,2,3]),
  ('16','personal',2,null),
  ('17','personal',2,null),
  ('18','personal',3,null);

create table faculty_private.applications (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references faculty_private.profiles(id),
  academic_year text not null default '2026/2027',
  faculty text not null,
  position text not null,
  status text not null default 'draft' check (status in ('draft','submitted','revision','reviewed','approved','denied')),
  experts uuid[] not null default '{}',
  reviewer uuid references faculty_private.profiles(id),
  review_ref text,
  review_note text,
  scores jsonb,
  breakdown jsonb,
  defense_bonus integer check (defense_bonus in (0,3)),
  award_bonus integer check (award_bonus in (0,4)),
  total numeric(5,2) check (total between 0 and 110),
  decision_ref text,
  decision_note text,
  booked_ref text,
  booked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (owner_id, academic_year)
);

create table faculty_private.evidence (
  application_id uuid references faculty_private.applications(id) on delete cascade,
  criterion text references faculty_private.criteria(id),
  note text not null default '',
  documents text[] not null default '{}' check (cardinality(documents) <= 5),
  primary key (application_id, criterion)
);

create table faculty_private.history (
  id bigint generated always as identity primary key,
  application_id uuid references faculty_private.applications(id),
  actor uuid not null references faculty_private.profiles(id),
  action text not null,
  created_at timestamptz not null default now()
);
create index faculty_history_app on faculty_private.history(application_id, id);

alter table faculty_private.profiles enable row level security;
alter table faculty_private.criteria enable row level security;
alter table faculty_private.applications enable row level security;
alter table faculty_private.evidence enable row level security;
alter table faculty_private.history enable row level security;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('faculty-evaluation-files','faculty-evaluation-files',false,10485760,array['application/pdf','image/jpeg','image/png']);

create function faculty_private.file_access(path text, writing boolean)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from faculty_private.applications a
    join faculty_private.profiles p on p.id = auth.uid() and p.active
    where coalesce(auth.jwt()->>'is_anonymous','false') <> 'true'
      and path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|jpg|png)$'
      and split_part(path,'/',1) = a.owner_id::text and split_part(path,'/',2) = a.id::text
      and (
        (p.id = a.owner_id and (not writing or a.status in ('draft','revision')))
        or (not writing and auth.jwt()->>'aal' = 'aal2' and a.status <> 'draft'
          and (p.role = 'admin'
            or (p.role = 'expert' and p.id = any(a.experts))
            or (p.role = 'council' and a.status in ('reviewed','approved','denied')))
          and exists (select 1 from faculty_private.evidence e where e.application_id = a.id and path = any(e.documents)))
      )
  );
$$;
revoke all on function faculty_private.file_access(text,boolean) from public;
grant execute on function faculty_private.file_access(text,boolean) to authenticated;
create policy faculty_file_read on storage.objects for select to authenticated
using (bucket_id = 'faculty-evaluation-files' and faculty_private.file_access(name,false));
create policy faculty_file_upload on storage.objects for insert to authenticated
with check (bucket_id = 'faculty-evaluation-files' and faculty_private.file_access(name,true));

create function faculty_private.command(op text, p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  actor faculty_private.profiles%rowtype;
  a faculty_private.applications%rowtype;
  metric faculty_private.criteria%rowtype;
  scope text;
  staff boolean := coalesce(auth.jwt()->>'aal' = 'aal2', false);
  note text := btrim(coalesce(p->>'note',''));
  ref text := btrim(coalesce(p->>'ref',''));
  target uuid;
  selected_experts uuid[];
  role_name text;
  code text;
  current_files text[];
  new_files text[];
  score numeric;
  sum_points numeric := 0;
  defense integer;
  award integer;
  component record;
  points numeric;
  parts jsonb;
  group_points jsonb := '{"1.2":0,"3":0,"7":0}'::jsonb;
begin
  if uid is null or coalesce(auth.jwt()->>'is_anonymous','false') = 'true' then raise exception 'access_denied'; end if;
  select * into actor from faculty_private.profiles where id = uid;
  if op = 'onboard' then
    if length(btrim(coalesce(p->>'name',''))) not between 3 and 160
      or length(btrim(coalesce(p->>'department',''))) not between 2 and 160 then raise exception 'invalid_input'; end if;
    insert into faculty_private.profiles(id,name,department) values(uid,btrim(p->>'name'),btrim(p->>'department'))
    on conflict (id) do nothing;
    return '{}'::jsonb;
  end if;

  if op = 'state' then
    scope := coalesce(p->>'scope', actor.role);
    return jsonb_build_object(
      'profile', case when actor.id is not null then to_jsonb(actor) end,
      'needs_mfa', coalesce(actor.active and scope = actor.role and scope <> 'teacher' and not staff,false),
      'people', case when actor.active and staff and scope = 'admin' and actor.role = scope
        then coalesce((select jsonb_agg(to_jsonb(u) || jsonb_build_object('email', account.email) order by u.name,u.id)
          from faculty_private.profiles u join auth.users account on account.id = u.id),'[]'::jsonb)
        else '[]'::jsonb end,
      'applications', coalesce((select jsonb_agg(to_jsonb(entry) order by entry.created_at desc) from (
        select d.*, u.name, u.department,
          coalesce((select jsonb_agg(to_jsonb(e) order by e.criterion) from faculty_private.evidence e
            where e.application_id = d.id),'[]'::jsonb) as evidence,
          coalesce((select jsonb_agg(jsonb_build_object('action',h.action,'created_at',h.created_at) order by h.id)
            from faculty_private.history h where h.application_id = d.id),'[]'::jsonb) as history
        from faculty_private.applications d join faculty_private.profiles u on u.id = d.owner_id
        where actor.active and (
          (scope = 'teacher' and d.owner_id = uid)
          or (staff and actor.role = scope and d.owner_id <> uid and d.status <> 'draft' and (
            scope = 'admin' or (scope = 'expert' and uid = any(d.experts))
            or (scope = 'council' and d.status in ('reviewed','approved','denied'))
          ))
        )
      ) entry),'[]'::jsonb),
      'payments', case when actor.active and staff and scope = 'accountant' and actor.role = scope
        then coalesce((select jsonb_agg(jsonb_build_object(
          'id',d.id,'name',u.name,'department',u.department,'academic_year',d.academic_year,
          'total',d.total,'decision_ref',d.decision_ref,'booked_ref',d.booked_ref
        ) order by u.name,d.id) from faculty_private.applications d
          join faculty_private.profiles u on u.id = d.owner_id
          where d.status = 'approved' and d.owner_id <> uid),'[]'::jsonb)
        else '[]'::jsonb end
    );
  end if;

  if not coalesce(actor.active,false) then raise exception 'access_denied'; end if;
  if op = 'person' then
    if actor.role <> 'admin' or not staff then raise exception 'access_denied'; end if;
    target := (p->>'person')::uuid;
    role_name := coalesce(p->>'role','');
    if target = uid or role_name not in ('teacher','expert','council','accountant') then raise exception 'access_denied'; end if;
    update faculty_private.profiles set role = role_name, active = coalesce((p->>'active')::boolean,false)
    where id = target and role <> 'admin';
    if not found then raise exception 'access_denied'; end if;
    insert into faculty_private.history(actor,action)
    values(uid,'person:' || target::text || ':' || role_name || ':' || coalesce(p->>'active','false'));
    return '{}'::jsonb;
  end if;

  if op = 'create' then
    if length(btrim(coalesce(p->>'faculty',''))) not between 2 and 160
      or length(btrim(coalesce(p->>'position',''))) not between 2 and 160 then raise exception 'invalid_input'; end if;
    insert into faculty_private.applications(owner_id,faculty,position)
    values(uid,btrim(p->>'faculty'),btrim(p->>'position'))
    on conflict (owner_id,academic_year) do nothing returning id into target;
    if target is null then raise exception 'duplicate_year'; end if;
    insert into faculty_private.history(application_id,actor,action) values(target,uid,op);
    return jsonb_build_object('id',target);
  end if;

  select * into a from faculty_private.applications where id = (p->>'id')::uuid for update;
  if a.id is null then raise exception 'access_denied'; end if;
  if op in ('evidence','remove_file','submit','case_details') then
    if a.owner_id <> uid or a.status not in ('draft','revision') then raise exception 'access_denied'; end if;
    if op = 'evidence' then
      code := p->>'criterion';
      if length(note) > 3000 or not exists (select 1 from faculty_private.criteria where id = code)
        then raise exception 'invalid_input'; end if;
      select e.documents into current_files from faculty_private.evidence e where e.application_id = a.id and e.criterion = code;
      new_files := array(select value from jsonb_array_elements_text(coalesce(p->'files','[]'::jsonb)));
      if exists (select 1 from unnest(new_files) f where
        not coalesce(faculty_private.file_access(f,true),false)
        or split_part(f,'/',2) <> a.id::text
        or not exists (select 1 from storage.objects obj where obj.bucket_id = 'faculty-evaluation-files' and obj.name = f))
        then raise exception 'invalid_file'; end if;
      current_files := array(select distinct f from unnest(coalesce(current_files,'{}') || new_files) f order by f);
      if cardinality(current_files) > 5 then raise exception 'invalid_file'; end if;
      if note = '' and cardinality(current_files) = 0 then raise exception 'missing_documents'; end if;
      insert into faculty_private.evidence(application_id,criterion,note,documents) values(a.id,code,note,current_files)
      on conflict (application_id,criterion) do update set note = excluded.note, documents = excluded.documents;
    elsif op = 'remove_file' then
      update faculty_private.evidence e set documents = array_remove(e.documents,p->>'file')
      where e.application_id = a.id and e.criterion = p->>'criterion' and p->>'file' = any(e.documents);
      if not found then raise exception 'invalid_file'; end if;
      delete from faculty_private.evidence e where e.application_id = a.id and e.criterion = p->>'criterion'
        and e.note = '' and cardinality(e.documents) = 0;
    elsif op = 'case_details' then
      if length(btrim(coalesce(p->>'faculty',''))) not between 2 and 160
        or length(btrim(coalesce(p->>'position',''))) not between 2 and 160 then raise exception 'invalid_input'; end if;
      update faculty_private.applications set faculty = btrim(p->>'faculty'),position = btrim(p->>'position') where id = a.id;
    else
      if not exists(select 1 from faculty_private.evidence where application_id = a.id)
        then raise exception 'missing_documents'; end if;
      update faculty_private.applications set status = 'submitted' where id = a.id;
    end if;
  elsif not staff or a.owner_id = uid then
    raise exception 'access_denied';
  elsif op = 'assign' and actor.role = 'admin' and a.status in ('submitted','revision') then
    selected_experts := array(select distinct value::uuid from jsonb_array_elements_text(p->'experts'));
    if cardinality(selected_experts) not between 1 and 25 or exists (
      select 1 from unnest(selected_experts) as expert(person_id) where expert.person_id = a.owner_id or not exists (
        select 1 from faculty_private.profiles u where u.id = expert.person_id and u.role = 'expert' and u.active))
      then raise exception 'invalid_input'; end if;
    update faculty_private.applications set experts = selected_experts where id = a.id;
  elsif op in ('review','revision') and actor.role = 'expert' and uid = any(a.experts) and a.status = 'submitted' then
    if length(note) not between 3 and 2000 then raise exception 'invalid_input'; end if;
    if op = 'revision' then
      update faculty_private.applications set status = 'revision', review_note = note where id = a.id;
    else
      if length(ref) not between 2 and 180 then raise exception 'missing_reference'; end if;
      if jsonb_typeof(p->'scores') is distinct from 'object'
        or exists (select 1 from jsonb_object_keys(p->'scores') k where not exists (select 1 from faculty_private.criteria where id = k))
        then raise exception 'invalid_score'; end if;
      parts := p->'breakdown';
      if jsonb_typeof(parts) is distinct from 'object' or p->>'survey' not in ('true','false') or p->>'survey' is null
        then raise exception 'invalid_score'; end if;
      for component in select * from (values
        ('1.2','survey',3,null::integer[]),('1.2','achievement',4,null),('1.2','register',7,array[0,2,5,7]),
        ('3','plan',2,array[0,2]),('3','rights',1,array[0,1]),('3','conduct',1,array[0,1]),('3','clubs',2,array[0,2]),
        ('7','quartile',9,null),('7','scopus',6,null),('7','oak',2,null),('7','monograph',3,null)
      ) as c(group_id,item,max_points,choices) loop
        if component.group_id = '1.2' and ((p->>'survey')::boolean = (component.item = 'register')) then continue; end if;
        points := coalesce((parts->>component.item)::numeric,0);
        if points < 0 or points > component.max_points or scale(points) > 2
          or (component.choices is not null and not (points = any(component.choices))) then raise exception 'invalid_score'; end if;
        group_points := jsonb_set(group_points,array[component.group_id],to_jsonb((group_points->>component.group_id)::numeric + points));
      end loop;
      for metric in select * from faculty_private.criteria loop
        score := (p->'scores'->>metric.id)::numeric;
        if score is null or score < 0 or score > metric.max_points or scale(score) > 2
          or (metric.choices is not null and not (score = any(metric.choices)))
          or (group_points ? metric.id and score <> (group_points->>metric.id)::numeric)
          then raise exception 'invalid_score'; end if;
        if score > 0 and not exists (select 1 from faculty_private.evidence e
          where e.application_id = a.id and e.criterion = metric.id)
          then raise exception 'missing_documents'; end if;
        sum_points := sum_points + score;
      end loop;
      defense := coalesce((p->>'defense_bonus')::integer,0);
      award := coalesce((p->>'award_bonus')::integer,0);
      if defense not in (0,3) or award not in (0,4)
        or (defense > 0 and not exists (select 1 from faculty_private.evidence where application_id = a.id and criterion = '10'))
        or (award > 0 and not exists (select 1 from faculty_private.evidence where application_id = a.id and criterion = '15'))
        then raise exception 'invalid_score'; end if;
      update faculty_private.applications set status = 'reviewed', reviewer = uid, review_ref = ref, review_note = note,
        scores = p->'scores', breakdown = jsonb_build_object('values',parts,'survey',(p->>'survey')::boolean), defense_bonus = defense, award_bonus = award, total = least(110,sum_points+defense+award)
      where id = a.id;
    end if;
  elsif op in ('approve','deny') and actor.role = 'council' and a.status = 'reviewed' and uid is distinct from a.reviewer then
    if length(ref) not between 2 and 180 or length(note) not between 3 and 2000 then raise exception 'missing_reference'; end if;
    update faculty_private.applications set status = case when op = 'approve' then 'approved' else 'denied' end,
      decision_ref = ref, decision_note = note where id = a.id;
  elsif op = 'book' and actor.role = 'accountant' and a.status = 'approved' and a.booked_at is null then
    if length(ref) not between 2 and 180 then raise exception 'missing_reference'; end if;
    update faculty_private.applications set booked_ref = ref, booked_at = now() where id = a.id;
  else
    raise exception 'access_denied';
  end if;

  insert into faculty_private.history(application_id,actor,action) values(a.id,uid,op);
  return '{}'::jsonb;
end;
$$;
revoke all on function faculty_private.command(text,jsonb) from public;
grant execute on function faculty_private.command(text,jsonb) to authenticated;

create function public.faculty_evaluation(op text, p jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select faculty_private.command(op,p);
$$;
revoke all on function public.faculty_evaluation(text,jsonb) from public, anon, authenticated;
grant execute on function public.faculty_evaluation(text,jsonb) to authenticated;

commit;
