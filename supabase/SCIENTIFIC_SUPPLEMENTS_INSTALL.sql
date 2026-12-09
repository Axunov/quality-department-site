-- Install this module in its dedicated Supabase project.
begin;
create schema supplements_private;
revoke all on schema supplements_private from public;
grant usage on schema supplements_private to authenticated;

create table supplements_private.profiles (
  id uuid primary key references auth.users(id),
  name text not null,
  department text not null,
  role text not null default 'teacher' check (role in ('teacher', 'admin', 'expert', 'council', 'accountant')),
  active boolean not null default false
);

create table supplements_private.criteria (
  id text primary key,
  kind text not null check (kind in ('monthly', 'one_time')),
  group_code text not null,
  max_percent numeric not null,
  group_cap numeric,
  shared boolean not null,
  fixed boolean not null
);
insert into supplements_private.criteria values
  ('9-a-local', 'monthly', '9-a', 5, 15, false, false),
  ('9-a-foreign', 'monthly', '9-a', 10, 15, false, false),
  ('9-b-local', 'monthly', '9-b', 10, 30, false, false),
  ('9-b-foreign', 'monthly', '9-b', 20, 30, false, false),
  ('9-v1', 'monthly', '9-v1', 5, 15, false, true),
  ('9-g', 'monthly', '9-g', 15, 30, false, false),
  ('9-g1', 'monthly', '9-g1', 15, 30, false, false),
  ('9-e', 'monthly', '9-e', 30, 30, false, false),
  ('9-z1', 'monthly', '9-z', 30, null, false, false),
  ('9-z2', 'monthly', '9-z', 20, null, false, false),
  ('9-z3', 'monthly', '9-z', 15, null, false, false),
  ('9-z4', 'monthly', '9-z', 5, null, false, false),
  ('9-z5', 'monthly', '9-z', 5, null, false, false),
  ('9-z6', 'monthly', '9-z', 5, null, true, false),
  ('9-z7', 'monthly', '9-z', 10, null, false, false),
  ('9-z8', 'monthly', '9-z', 10, null, true, false),
  ('9-i', 'monthly', '9-i', 15, 15, false, false),
  ('9-k-invention', 'monthly', '9-k', 20, 30, true, false),
  ('9-k-model', 'monthly', '9-k', 15, 30, true, false),
  ('9-l-local', 'monthly', '9-l', 15, 30, false, false),
  ('9-l-foreign', 'monthly', '9-l', 30, 30, false, false),
  ('10-summary', 'one_time', '10', 60, null, false, false),
  ('10-b-phd', 'one_time', '10-b', 30, null, false, false),
  ('10-b-dsc', 'one_time', '10-b', 60, null, false, false),
  ('10-v', 'one_time', '10-v', 60, null, false, false),
  ('10-g', 'one_time', '10-g', 30, null, false, false),
  ('10-d', 'one_time', '10-d', 30, null, false, false),
  ('10-e', 'one_time', '10-e', 30, null, false, false),
  ('10-j', 'one_time', '10-j', 30, null, false, false);

create table supplements_private.applications (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references supplements_private.profiles(id),
  reporting_year integer not null check (reporting_year between 2020 and 2100),
  degree text not null check (degree in ('phd', 'dsc')),
  degree_date date not null,
  title text not null check (title in ('none', 'docent', 'professor')),
  main_job boolean not null,
  doctorate boolean not null,
  diploma text,
  recommendation text,
  recognition text,
  title_proof text,
  status text not null default 'draft' check (status in ('draft', 'submitted', 'revision', 'reviewed', 'approved', 'denied')),
  experts uuid[] not null default '{}',
  reviewer uuid references supplements_private.profiles(id),
  commission_ref text,
  review_note text,
  recommended_monthly numeric(5,2),
  recommended_once numeric(5,2),
  council_ref text,
  order_ref text,
  decision_note text,
  approved_monthly numeric(5,2),
  approved_once numeric(5,2),
  created_at timestamptz not null default now(),
  unique (owner_id, reporting_year)
);

create table supplements_private.evidence (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references supplements_private.applications(id),
  criterion text not null references supplements_private.criteria(id),
  result_date date not null,
  description text not null,
  registry_id text check (registry_id is null or length(registry_id) between 2 and 300),
  authors integer not null check (authors between 1 and 10000),
  documents text[] not null check (cardinality(documents) between 1 and 5),
  checked boolean not null default false,
  percent numeric(5,2),
  unique (application_id, registry_id)
);

create table supplements_private.used_results (
  owner_id uuid references supplements_private.profiles(id),
  registry_id text,
  application_id uuid not null references supplements_private.applications(id),
  primary key (owner_id, registry_id)
);

create table supplements_private.payments (
  application_id uuid references supplements_private.applications(id),
  owner_id uuid not null references supplements_private.profiles(id),
  month date,
  monthly numeric(5,2) not null,
  one_time numeric(5,2) not null,
  booked_ref text,
  booked_at timestamptz,
  primary key (application_id, month)
);
create index supplements_payments_employee_month on supplements_private.payments(owner_id, month);

create table supplements_private.history (
  id bigint generated always as identity primary key,
  application_id uuid references supplements_private.applications(id),
  actor uuid not null references supplements_private.profiles(id),
  action text not null,
  created_at timestamptz not null default now()
);
create index supplements_history_application on supplements_private.history(application_id, id);

alter table supplements_private.profiles enable row level security;
alter table supplements_private.applications enable row level security;
alter table supplements_private.evidence enable row level security;
alter table supplements_private.used_results enable row level security;
alter table supplements_private.payments enable row level security;
alter table supplements_private.history enable row level security;
alter table supplements_private.criteria enable row level security;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('supplement-documents', 'supplement-documents', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png']);

create function supplements_private.file_access(path text, writing boolean)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from supplements_private.applications a
    join supplements_private.profiles p on p.id = auth.uid() and p.active
    where path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|jpg|png)$'
      and split_part(path, '/', 1) = a.owner_id::text and split_part(path, '/', 2) = a.id::text
      and (
        (writing and p.id = a.owner_id and a.status in ('draft', 'revision'))
        or (not writing and (
          p.id = a.owner_id
          or (auth.jwt()->>'aal' = 'aal2' and a.status <> 'draft' and (
            p.role = 'admin'
            or (p.role = 'council' and a.status in ('reviewed', 'approved', 'denied'))
            or (p.role = 'expert' and p.id = any(a.experts))
          ))
        ))
      )
  );
$$;
revoke all on function supplements_private.file_access(text, boolean) from public;
grant execute on function supplements_private.file_access(text, boolean) to authenticated;

create policy supplement_object_select on storage.objects for select to authenticated
using (bucket_id = 'supplement-documents' and supplements_private.file_access(name, false));
create policy supplement_object_insert on storage.objects for insert to authenticated
with check (bucket_id = 'supplement-documents' and supplements_private.file_access(name, true));

create function supplements_private.owned_file(path text, employee uuid, dossier uuid)
returns boolean language sql stable set search_path = '' as $$
  select coalesce(path like employee::text || '/' || dossier::text || '/%', false)
    and exists (select 1 from storage.objects where bucket_id = 'supplement-documents' and name = path);
$$;
revoke all on function supplements_private.owned_file(text, uuid, uuid) from public;

create function supplements_private.command(op text, p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  actor supplements_private.profiles%rowtype;
  staff_session boolean := coalesce(auth.jwt()->>'aal' = 'aal2', false);
  a supplements_private.applications%rowtype;
  line supplements_private.evidence%rowtype;
  rule supplements_private.criteria%rowtype;
  target uuid;
  ids uuid[];
  files text[];
  result_id text;
  note text := btrim(coalesce(p->>'note', ''));
  ref text := btrim(coalesce(p->>'ref', ''));
  role_name text;
  month_first date;
  month_once date;
  pay_month date;
  month_count integer;
  max_monthly numeric;
  max_once numeric;
  monthly numeric;
  once_rate numeric;
  limit_rate numeric;
  rate numeric;
  period integer;
  result_day date;
  counted integer;
  cabinet_scope text;
begin
  if uid is null or coalesce(auth.jwt()->>'is_anonymous', 'false') = 'true' then
    raise exception 'access_denied';
  end if;
  select * into actor from supplements_private.profiles where id = uid;

  if op = 'onboard' then
    if length(btrim(coalesce(p->>'name', ''))) not between 3 and 160
      or length(btrim(coalesce(p->>'department', ''))) not between 2 and 160 then raise exception 'invalid_input'; end if;
    insert into supplements_private.profiles(id, name, department)
    values (uid, btrim(p->>'name'), btrim(p->>'department')) on conflict (id) do nothing;
    return '{}'::jsonb;
  end if;

  if op = 'state' then
    cabinet_scope := coalesce(p->>'scope', actor.role);
    return jsonb_build_object(
      'profile', case when actor.id is not null then to_jsonb(actor) end,
      'needs_mfa', coalesce(actor.active and cabinet_scope = actor.role and cabinet_scope <> 'teacher' and not staff_session, false),
      'people', coalesce((select jsonb_agg(to_jsonb(u) || jsonb_build_object('email', account.email) order by u.name, u.id)
        from supplements_private.profiles u join auth.users account on account.id = u.id
        where actor.active and staff_session and cabinet_scope = 'admin' and actor.role = cabinet_scope), '[]'::jsonb),
      'applications', coalesce((
        select jsonb_agg(to_jsonb(aq) order by aq.created_at desc) from (
          select d.*, u.name, u.department,
            coalesce((select jsonb_agg(to_jsonb(e) order by e.result_date, e.id)
              from supplements_private.evidence e where e.application_id = d.id), '[]'::jsonb) as evidence,
            coalesce((select jsonb_agg(jsonb_build_object('action', h.action, 'created_at', h.created_at) order by h.id)
              from supplements_private.history h where h.application_id = d.id), '[]'::jsonb) as history,
            coalesce((select jsonb_agg(jsonb_build_object('month', m.month, 'monthly', m.monthly,
              'one_time', m.one_time, 'booked_at', m.booked_at) order by m.month)
              from supplements_private.payments m where m.application_id = d.id), '[]'::jsonb) as schedule
          from supplements_private.applications d join supplements_private.profiles u on u.id = d.owner_id
          where actor.active and (
            (cabinet_scope = 'teacher' and d.owner_id = uid)
            or (staff_session and actor.role = cabinet_scope and d.owner_id <> uid and d.status <> 'draft' and (
              cabinet_scope = 'admin'
              or (cabinet_scope = 'council' and d.status in ('reviewed', 'approved', 'denied'))
              or (cabinet_scope = 'expert' and uid = any(d.experts))
            ))
          )
        ) aq), '[]'::jsonb),
      'payments', coalesce((
        select jsonb_agg(to_jsonb(mq) order by mq.month desc, mq.name, mq.application_id) from (
          select m.*, u.name, u.department, d.council_ref, d.order_ref
          from supplements_private.payments m
          join supplements_private.profiles u on u.id = m.owner_id
          join supplements_private.applications d on d.id = m.application_id
          where actor.active and staff_session and cabinet_scope = 'accountant' and actor.role = cabinet_scope and m.owner_id <> uid
        ) mq), '[]'::jsonb)
    );
  end if;

  if actor.active is distinct from true
    or (not staff_session and op in ('person','assign','review','revision','approve','deny','book'))
  then raise exception 'access_denied'; end if;
  if op = 'person' then
    if actor.role <> 'admin' then raise exception 'access_denied'; end if;
    target := (p->>'person')::uuid;
    role_name := coalesce(p->>'role', '');
    if target = uid or role_name not in ('teacher','expert','council','accountant') then raise exception 'access_denied'; end if;
    update supplements_private.profiles set role = role_name, active = coalesce((p->>'active')::boolean, false)
    where id = target and role <> 'admin';
    if not found then raise exception 'access_denied'; end if;
    insert into supplements_private.history(actor, action) values(uid, 'person:' || target::text || ':' || role_name || ':' || (p->>'active'));
    return '{}'::jsonb;
  end if;

  if op = 'create' then
    period := (p->>'year')::integer;
    result_day := (p->>'date')::date;
    if period is null or result_day is null or p->>'degree' is null or p->>'title' is null
      or period > extract(year from timezone('Asia/Tashkent', now()))
      or result_day > least(timezone('Asia/Tashkent', now())::date, make_date(period, 12, 31))
      or (p->>'main_job')::boolean is distinct from true or (p->>'doctorate')::boolean is distinct from false
    then raise exception 'ineligible'; end if;
    insert into supplements_private.applications(owner_id, reporting_year, degree, degree_date, title, main_job, doctorate)
    values(uid, period, p->>'degree', result_day, p->>'title', true, false)
    on conflict (owner_id, reporting_year) do nothing returning id into target;
    if target is null then raise exception 'duplicate_year'; end if;
    insert into supplements_private.history(application_id, actor, action) values(target, uid, op);
    return jsonb_build_object('id', target);
  end if;

  select * into a from supplements_private.applications where id = (p->>'id')::uuid for update;
  if a.id is null then raise exception 'access_denied'; end if;
  limit_rate := case a.degree when 'phd' then 30 else 60 end;
  if op in ('add_evidence', 'update_evidence', 'remove_evidence', 'attach', 'submit', 'profile_case') then
    if a.owner_id <> uid or a.status not in ('draft', 'revision') then raise exception 'access_denied'; end if;
    if op = 'add_evidence' then
      select * into rule from supplements_private.criteria where id = p->>'criterion';
      result_id := nullif(lower(btrim(p->>'registry_id')), '');
      result_day := (p->>'date')::date;
      counted := coalesce((p->>'authors')::integer, 1);
      if rule.id is null or result_day is null or result_day < a.degree_date
        or extract(year from result_day) <> a.reporting_year or result_day > timezone('Asia/Tashkent', now())::date
        or length(result_id) not between 2 and 300 or length(note) not between 3 and 2000
        or counted not between 1 and 10000 or (not rule.shared and counted <> 1)
      then raise exception 'invalid_evidence'; end if;
      files := array(select jsonb_array_elements_text(p->'files'));
      if cardinality(files) not between 1 and 5 or exists (
        select 1 from unnest(files) f where not supplements_private.owned_file(f, uid, a.id)
      ) then raise exception 'invalid_file'; end if;
      if (select count(*) from supplements_private.evidence where application_id = a.id) >= 100 then raise exception 'evidence_limit'; end if;
      if exists(select 1 from supplements_private.used_results where owner_id = uid and registry_id = result_id) then
        raise exception 'duplicate_result';
      end if;
      insert into supplements_private.evidence(application_id, criterion, result_date, description, registry_id, authors, documents)
      values(a.id, rule.id, result_day, note, result_id, counted, files)
      on conflict (application_id, registry_id) do nothing;
      if not found then raise exception 'duplicate_result'; end if;
    elsif op = 'update_evidence' then
      select * into line from supplements_private.evidence
      where id = (p->>'line')::uuid and application_id = a.id;
      if not found then raise exception 'access_denied'; end if;
      result_id := nullif(lower(btrim(p->>'registry_id')), '');
      if length(result_id) not between 2 and 300 then raise exception 'invalid_evidence'; end if;
      if exists (select 1 from supplements_private.used_results where owner_id = uid and registry_id = result_id)
        or exists (select 1 from supplements_private.evidence where application_id = a.id and registry_id = result_id and id <> line.id)
      then raise exception 'duplicate_result'; end if;
      files := array(select jsonb_array_elements_text(p->'files'));
      if cardinality(line.documents || files) > 5 or exists (
        select 1 from unnest(files) f where not supplements_private.owned_file(f, uid, a.id)
      ) then raise exception 'invalid_file'; end if;
      update supplements_private.evidence set registry_id = result_id, documents = line.documents || files
      where id = line.id;
    elsif op = 'remove_evidence' then
      delete from supplements_private.evidence where id = (p->>'line')::uuid and application_id = a.id;
    elsif op = 'profile_case' then
      result_day := (p->>'date')::date;
      if result_day is null or p->>'degree' is null or p->>'title' is null
        or result_day > least(timezone('Asia/Tashkent', now())::date, make_date(a.reporting_year, 12, 31))
        or exists (select 1 from supplements_private.evidence e where e.application_id = a.id and e.result_date < result_day)
      then raise exception 'invalid_evidence'; end if;
      update supplements_private.applications
      set degree = p->>'degree', degree_date = result_day, title = p->>'title',
        title_proof = case when a.title = p->>'title' then a.title_proof end,
        recognition = case when a.degree = p->>'degree' and a.degree_date = result_day then a.recognition end
      where id = a.id;
    elsif op = 'attach' then
      if not supplements_private.owned_file(p->>'file', uid, a.id) then raise exception 'invalid_file'; end if;
      if p->>'kind' = 'diploma' then
        update supplements_private.applications set diploma = p->>'file' where id = a.id;
      elsif p->>'kind' = 'recommendation' then
        update supplements_private.applications set recommendation = p->>'file' where id = a.id;
      elsif p->>'kind' = 'recognition' then
        update supplements_private.applications set recognition = p->>'file' where id = a.id;
      elsif p->>'kind' = 'title_proof' and a.title <> 'none' then
        update supplements_private.applications set title_proof = p->>'file' where id = a.id;
      else
        raise exception 'invalid_input';
      end if;
    else
      if a.diploma is null or a.recommendation is null or not exists (
        select 1 from supplements_private.evidence where application_id = a.id
      ) then raise exception 'missing_documents'; end if;
      if exists (select 1 from supplements_private.evidence where application_id = a.id and registry_id is null)
      then raise exception 'missing_registry'; end if;
      update supplements_private.evidence set checked = false, percent = null where application_id = a.id;
      update supplements_private.applications set status = 'submitted', reviewer = null, commission_ref = null,
        recommended_monthly = null, recommended_once = null where id = a.id;
    end if;
  elsif op = 'assign' then
    if actor.role <> 'admin' or a.status not in ('submitted', 'revision') then raise exception 'access_denied'; end if;
    ids := array(select distinct value::uuid from jsonb_array_elements_text(p->'experts'));
    if cardinality(ids) not between 1 and 25 or exists (
      select 1 from unnest(ids) i where i = a.owner_id or not exists (
        select 1 from supplements_private.profiles u where u.id = i and u.active and u.role = 'expert'
      )
    ) then raise exception 'invalid_input'; end if;
    update supplements_private.applications set experts = ids where id = a.id;
  elsif op in ('review', 'revision') then
    if actor.role <> 'expert' or uid = a.owner_id or not (uid = any(a.experts)) or a.status <> 'submitted'
      then raise exception 'access_denied'; end if;
    if length(note) not between 3 and 2000 then raise exception 'invalid_input'; end if;
    if op = 'revision' then
      update supplements_private.applications set status = 'revision', review_note = note where id = a.id;
    else
      if length(ref) not between 2 and 180 then raise exception 'missing_reference'; end if;
      for line in select * from supplements_private.evidence where application_id = a.id loop
        select * into rule from supplements_private.criteria where id = line.criterion;
        rate := (p->'scores'->line.id::text->>'percent')::numeric;
        if rate is null or rate < 0 or scale(rate) > 2
          or rate > trunc(rule.max_percent / case when rule.shared then line.authors else 1 end, 2)
          or (rule.fixed and rate <> 0 and rate <> rule.max_percent)
          or (rate > 0 and (p->'scores'->line.id::text->>'checked')::boolean is distinct from true)
        then raise exception 'invalid_score'; end if;
        update supplements_private.evidence set checked = coalesce((p->'scores'->line.id::text->>'checked')::boolean, false),
          percent = rate where id = line.id;
      end loop;
      select least(limit_rate, coalesce(sum(total) filter(where kind = 'monthly'), 0)),
        least(limit_rate, coalesce(sum(total) filter(where kind = 'one_time'), 0))
      into max_monthly, max_once from (
        select c.kind, least(sum(e.percent), min(c.group_cap)) total
        from supplements_private.evidence e join supplements_private.criteria c on c.id = e.criterion
        where e.application_id = a.id group by c.kind, c.group_code
      ) grouped;
      update supplements_private.applications set status = 'reviewed', reviewer = uid, commission_ref = ref,
        review_note = note, recommended_monthly = max_monthly, recommended_once = max_once where id = a.id;
    end if;
  elsif op in ('approve', 'deny') then
    if actor.role <> 'council' or uid = a.owner_id or uid = a.reviewer or a.status <> 'reviewed' then raise exception 'access_denied'; end if;
    if length(ref) not between 2 and 180 or length(note) not between 3 and 2000 then raise exception 'missing_reference'; end if;
    if op = 'deny' then
      update supplements_private.applications set status = 'denied', council_ref = ref, decision_note = note,
        approved_monthly = 0, approved_once = 0 where id = a.id;
    else
      monthly := (p->>'monthly')::numeric;
      once_rate := (p->>'one_time')::numeric;
      month_count := coalesce((p->>'months')::integer, 0);
      if monthly is null or once_rate is null or monthly < 0 or once_rate < 0 or scale(monthly) > 2 or scale(once_rate) > 2
        or monthly > a.recommended_monthly or once_rate > a.recommended_once or monthly + once_rate = 0
      then raise exception 'invalid_score'; end if;
      if length(btrim(coalesce(p->>'order', ''))) not between 2 and 180 then raise exception 'missing_reference'; end if;
      if monthly > 0 then
        month_first := (p->>'start')::date;
        if month_count not between 1 and 12 or month_first is null or extract(day from month_first) <> 1
          or extract(year from month_first) not between 2020 and 2101 then raise exception 'invalid_period'; end if;
      end if;
      if once_rate > 0 then
        month_once := (p->>'once_month')::date;
        if month_once is null or extract(day from month_once) <> 1 or extract(year from month_once) not between 2020 and 2101
          then raise exception 'invalid_period'; end if;
      end if;

      -- Serialize awards for the same employee across reporting years.
      perform pg_advisory_xact_lock(hashtextextended(a.owner_id::text, 1030));
      for pay_month in
        select (month_first + make_interval(months => n))::date from generate_series(0, month_count - 1) n where monthly > 0
        union select month_once where once_rate > 0
      loop
        max_monthly := case when pay_month >= month_first and pay_month < (month_first + make_interval(months => month_count))
          then monthly else 0 end;
        max_once := case when pay_month = month_once then once_rate else 0 end;
        select coalesce(sum(m.monthly + m.one_time), 0),
          least(limit_rate, coalesce(min(case d.degree when 'phd' then 30 else 60 end), limit_rate))
        into rate, limit_rate from supplements_private.payments m
        join supplements_private.applications d on d.id = m.application_id
        where m.owner_id = a.owner_id and m.month = pay_month;
        if rate + max_monthly + max_once > limit_rate then raise exception 'monthly_cap'; end if;
        insert into supplements_private.payments(application_id, owner_id, month, monthly, one_time)
        values(a.id, a.owner_id, pay_month, max_monthly, max_once);
        limit_rate := case a.degree when 'phd' then 30 else 60 end;
      end loop;
      insert into supplements_private.used_results(owner_id, registry_id, application_id)
      select a.owner_id, e.registry_id, a.id
      from supplements_private.evidence e
      join supplements_private.criteria c on c.id = e.criterion
      where e.application_id = a.id and e.checked and e.percent > 0
        and ((monthly > 0 and c.kind = 'monthly') or (once_rate > 0 and c.kind = 'one_time'))
      on conflict do nothing;
      get diagnostics counted = row_count;
      if counted <> (
        select count(*) from supplements_private.evidence e join supplements_private.criteria c on c.id = e.criterion
        where e.application_id = a.id and e.checked and e.percent > 0
          and ((monthly > 0 and c.kind = 'monthly') or (once_rate > 0 and c.kind = 'one_time'))
      ) then raise exception 'duplicate_result'; end if;
      update supplements_private.applications set status = 'approved', council_ref = ref, order_ref = btrim(p->>'order'),
        decision_note = note, approved_monthly = monthly, approved_once = once_rate where id = a.id;
    end if;
  elsif op = 'book' then
    if actor.role <> 'accountant' or uid = a.owner_id or a.status <> 'approved' then raise exception 'access_denied'; end if;
    if length(ref) not between 2 and 180 then raise exception 'missing_reference'; end if;
    update supplements_private.payments set booked_ref = ref, booked_at = now()
    where application_id = a.id and month = (p->>'month')::date and booked_at is null;
    if not found then raise exception 'invalid_period'; end if;
  else
    raise exception 'invalid_input';
  end if;
  insert into supplements_private.history(application_id, actor, action) values (a.id, uid, op);
  return '{}'::jsonb;
end;
$$;
revoke all on function supplements_private.command(text, jsonb) from public;
grant execute on function supplements_private.command(text, jsonb) to authenticated;

create function public.scientific_supplements(op text, p jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select supplements_private.command(op, p);
$$;
revoke all on function public.scientific_supplements(text, jsonb) from public;
grant execute on function public.scientific_supplements(text, jsonb) to authenticated;

commit;
