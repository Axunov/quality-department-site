BEGIN;
-- Apply only to the dedicated, institution-approved allowance project.
create table public.allowance_members (
  id uuid primary key references auth.users(id),
  name text not null check (char_length(name) between 2 and 140),
  department text not null check (char_length(department) between 2 and 140),
  email text not null,
  employee_ref text unique check (char_length(employee_ref) between 2 and 64),
  role text not null default 'pending' check (role in ('pending','teacher','reviewer','secretary','accountant','admin','disabled')),
  created_at timestamptz not null default now()
);
create table public.allowance_cases (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.allowance_members(id),
  employee_ref text not null,
  name text not null,
  department text not null,
  degree text not null check (degree in ('phd','dsc','unconfirmed')),
  rank text not null check (char_length(rank)<=140),
  evidence text not null check (char_length(evidence) between 5 and 2500),
  state text not null default 'draft' check (state in ('draft','submitted','returned','recommended','approved','declined','recorded')),
  approved_degree text check (approved_degree in ('phd','dsc')),
  review_note text,
  reviewed_by uuid references public.allowance_members(id),
  review_ref text,
  decision_note text,
  protocol text,
  decision_date date,
  percent numeric(5,2) check (percent > 0 and percent <= 60),
  payment_kind text check (payment_kind in ('monthly','once')),
  period_from date,
  period_to date,
  payroll_ref text,
  updated_at timestamptz not null default now()
);
create index allowance_cases_owner_idx on public.allowance_cases (owner_id, updated_at desc);
create index allowance_cases_queue_idx on public.allowance_cases (state, updated_at desc);
create table public.allowance_files (
  id uuid primary key,
  case_id uuid not null references public.allowance_cases(id),
  kind text not null check (kind in ('degree','rank','submission','evidence')),
  created_at timestamptz not null default now()
);
create index allowance_files_case_idx on public.allowance_files(case_id);
create table public.allowance_audit (
  id bigint generated always as identity primary key,
  actor uuid not null references public.allowance_members(id),
  case_id uuid references public.allowance_cases(id),
  member_id uuid references public.allowance_members(id),
  action text not null,
  created_at timestamptz not null default now()
);
alter table public.allowance_members enable row level security;
alter table public.allowance_cases enable row level security;
alter table public.allowance_files enable row level security;
alter table public.allowance_audit enable row level security;
revoke all on public.allowance_members, public.allowance_cases, public.allowance_files, public.allowance_audit from public, anon, authenticated, service_role;
grant select on public.allowance_members, public.allowance_cases, public.allowance_files, public.allowance_audit to service_role;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('allowance-evidence','allowance-evidence',false,3145728,array['application/pdf']);
create policy allowance_objects_server_only on storage.objects as restrictive for all to anon, authenticated
using (bucket_id <> 'allowance-evidence') with check (bucket_id <> 'allowance-evidence');

create function public.allowance_apply(p_actor uuid, p_action text, p_id uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  m public.allowance_members%rowtype;
  c public.allowance_cases%rowtype;
  target_role text;
  f date;
  t date;
  pct numeric(5,2);
  cap numeric;
  allow_state text;
  file_id uuid;
  label text;
begin
  select * into m from public.allowance_members where id=p_actor for update;
  if p_action='enroll' and m.id is null then
    insert into public.allowance_members(id,name,department,email) select p_actor,p->>'name',p->>'department',email from auth.users where id=p_actor and email_confirmed_at is not null;
    insert into public.allowance_audit(actor,member_id,action) values (p_actor,p_actor,p_action);
    return p_actor;
  end if;
  if m.id is null or m.role in ('pending','disabled') or m.role is distinct from p->>'actorRole' then raise exception 'unauthorized' using errcode='42501'; end if;

  if p_action='role' and m.role='admin' and p_id<>p_actor then
    target_role := p->>'role';
    if target_role is null or target_role not in ('teacher','reviewer','secretary','accountant','disabled') then raise exception 'invalid role'; end if;
    label := nullif(trim(p->>'employeeRef'),'');
    if target_role='teacher' and (label is null or char_length(label) not between 2 and 64) then raise exception 'employee reference required'; end if;
    update public.allowance_members set role=target_role, employee_ref=coalesce(label,employee_ref)
      where id=p_id and role<>'admin' and (employee_ref is null or label is null or employee_ref=label);
    if not found then raise exception 'invalid member'; end if;
    insert into public.allowance_audit(actor,member_id,action) values (p_actor,p_id,'role:'||target_role);
    return p_id;
  end if;
  if p_action='create' and m.role='teacher' then
    if exists (select 1 from public.allowance_cases where owner_id=p_actor and state='draft') then raise exception 'draft exists'; end if;
    insert into public.allowance_cases(owner_id,employee_ref,name,department,degree,rank,evidence)
    values (p_actor,m.employee_ref,m.name,m.department,p->>'degree',p->>'rank',p->>'evidence') returning id into p_id;
    insert into public.allowance_audit(actor,case_id,action) values (p_actor,p_id,p_action);
    return p_id;
  end if;

  select * into c from public.allowance_cases where id=p_id for update;
  if c.id is null then raise exception 'case unavailable' using errcode='42501'; end if;
  if m.role='teacher' and c.owner_id=p_actor and c.state in ('draft','returned') then
    if p_action='edit' then
      update public.allowance_cases set degree=p->>'degree',rank=p->>'rank',evidence=p->>'evidence' where id=p_id;
    elsif p_action='file' then
      file_id := (p->>'file')::uuid;
      if (select count(*) from public.allowance_files where case_id=p_id)>=12 then raise exception 'file limit'; end if;
      insert into public.allowance_files(id,case_id,kind) values (file_id,p_id,p->>'kind');
    elsif p_action='remove' then
      delete from public.allowance_files where id=(p->>'file')::uuid and case_id=p_id;
      if not found then raise exception 'invalid file'; end if;
    elsif p_action='submit' then
      if not exists (select 1 from public.allowance_files where case_id=p_id and kind='submission')
        or not exists (select 1 from public.allowance_files where case_id=p_id and kind='evidence')
        or not exists (select 1 from public.allowance_files where case_id=p_id and kind in ('degree','rank')) then
        raise exception 'incomplete' using errcode='22023';
      end if;
      allow_state := 'submitted';
    else raise exception 'invalid transition' using errcode='42501';
    end if;
  elsif m.role='reviewer' and c.owner_id<>p_actor and c.state='submitted' and p_action in ('return','recommend') then
    label := trim(p->>'note');
    if label is null or char_length(label) not between 5 and 2500 then raise exception 'note required'; end if;
    if p_action='recommend' and (p->>'ref' is null or char_length(trim(p->>'ref')) not between 2 and 140) then raise exception 'reference required'; end if;
    if p_action='recommend' and (p->>'verified' is distinct from 'yes') then raise exception 'verification required'; end if;
    allow_state := case p_action when 'return' then 'returned' else 'recommended' end;
    update public.allowance_cases set review_note=label, review_ref=p->>'ref', reviewed_by=p_actor,decision_note=null where id=p_id;
  elsif m.role='secretary' and c.owner_id<>p_actor and c.reviewed_by<>p_actor and c.state='recommended' and p_action='return' then
    label := trim(p->>'note');
    if label is null or char_length(label) not between 5 and 2500 then raise exception 'note required'; end if;
    allow_state := 'returned';
    update public.allowance_cases set decision_note=label where id=p_id;
  elsif m.role='secretary' and c.owner_id<>p_actor and c.reviewed_by<>p_actor and c.state='recommended'
    and p_action in ('approve','decline') then
    label := trim(p->>'note');
    if label is null or char_length(label) not between 5 and 2500
      or p->>'ref' is null or char_length(trim(p->>'ref')) not between 2 and 140
      or (p->>'date')::date is null or (p->>'date')::date > timezone('Asia/Tashkent',now())::date then raise exception 'decision details required'; end if;
    if p_action='approve' then
      if not exists (select 1 from public.allowance_files where case_id=p_id and kind='degree') then
        raise exception 'degree certificate required' using errcode='22023';
      end if;
      cap := case p->>'degree' when 'phd' then 30 when 'dsc' then 60 end;
      f := (p->>'from')::date;
      t := (p->>'to')::date;
      pct := (p->>'percent')::numeric;
      if cap is null or pct is null or pct<=0 or pct>cap or f is null or t is null or t<f
        or t> (f + interval '11 months')::date
        or p->>'kind' is null or p->>'kind' not in ('once','monthly')
        or extract(day from f)<>1 or extract(day from t)<>1
        or (p->>'kind'='once' and f<>t) then raise exception 'invalid payment'; end if;
      -- Serialize overlapping approvals for the same teacher; use the lower verified cap in overlapping periods.
      perform pg_advisory_xact_lock(hashtextextended(c.employee_ref,1030));
      if exists (
        select 1 from generate_series(f::timestamp,t::timestamp,interval '1 month') as month(d)
        join public.allowance_cases prior on prior.employee_ref=c.employee_ref
          and prior.state in ('approved','recorded') and month.d::date between prior.period_from and prior.period_to
        group by month.d
        having sum(prior.percent)+pct>least(cap,min(case prior.approved_degree when 'phd' then 30 else 60 end))
      ) then raise exception 'combined allowance limit' using errcode='22003'; end if;
      update public.allowance_cases set approved_degree=p->>'degree',percent=pct,payment_kind=p->>'kind',period_from=f,period_to=t where id=p_id;
    end if;
    allow_state := case p_action when 'approve' then 'approved' else 'declined' end;
    update public.allowance_cases set protocol=p->>'ref',decision_date=(p->>'date')::date,decision_note=label where id=p_id;
  elsif m.role='accountant' and c.owner_id<>p_actor and c.state='approved' and p_action='record' then
    label := trim(p->>'ref');
    if label is null or char_length(label) not between 2 and 140 then raise exception 'payroll reference required'; end if;
    update public.allowance_cases set payroll_ref=label where id=p_id;
    allow_state := 'recorded';
  else
    raise exception 'invalid transition' using errcode='42501';
  end if;

  update public.allowance_cases set state=coalesce(allow_state,state),updated_at=now() where id=p_id;
  insert into public.allowance_audit(actor,case_id,action) values(p_actor,p_id,p_action);
  return p_id;
end
$$;
revoke all on function public.allowance_apply(uuid,text,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.allowance_apply(uuid,text,uuid,jsonb) to service_role;
COMMIT;
