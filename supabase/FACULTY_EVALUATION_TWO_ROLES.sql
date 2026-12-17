begin;

-- Preserve historical accounts and all submitted reports, files, scores and decisions.
-- Former staff roles are blocked by the authorization checks below; no account rows are modified.

CREATE OR REPLACE FUNCTION faculty_private.command(op text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := auth.uid();
  actor faculty_private.profiles%rowtype;
  a faculty_private.applications%rowtype;
  metric faculty_private.criteria%rowtype;
  scope text;
  staff boolean := exists (select 1 from auth.users account where account.id = auth.uid() and account.email_confirmed_at is not null);
  note text := btrim(coalesce(p->>'note',''));
  ref text := btrim(coalesce(p->>'ref',''));
  target uuid;
  selected_experts uuid[];
  role_name text;
  account_email text;
  enrollment_role text;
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
  -- The evaluation platform now has only two roles. Historic roles and records remain stored.
  if op in ('staff_enroll','staff_cancel','claim','assign','release_review','book') then
    raise exception 'access_denied';
  end if;
  if actor.id is not null and actor.role not in ('teacher','admin') and op <> 'state' then
    raise exception 'access_denied';
  end if;
  if op = 'person' and coalesce(p->>'role','') <> 'teacher' then
    raise exception 'access_denied';
  end if;
  if op in ('create','evidence','remove_file','submit','case_details') and actor.role is distinct from 'teacher' then
    raise exception 'access_denied';
  end if;
  if actor.id is null and op in ('onboard','state') then
    select lower(u.email) into account_email from auth.users u
    where u.id = uid and u.email_confirmed_at is not null;
    if op = 'onboard' and account_email is null then raise exception 'emailUnconfirmed'; end if;
  end if;

  if op = 'onboard' then
    if actor.id is not null then return '{}'::jsonb; end if;
    if length(btrim(coalesce(p->>'name',''))) not between 3 and 160
      or length(btrim(coalesce(p->>'department',''))) not between 2 and 160 then raise exception 'invalid_input'; end if;
    perform pg_advisory_xact_lock(hashtextextended(account_email,73011));
    -- Do not consume legacy invitations; new accounts are always teachers.
    insert into faculty_private.profiles(id,name,department,role,active)
    values(uid,btrim(p->>'name'),btrim(p->>'department'),'teacher',true)
    on conflict (id) do nothing;
    if enrollment_role is not null then
      insert into faculty_private.history(actor,action) values(uid,'staff_enrolled:' || enrollment_role);
    end if;
    return '{}'::jsonb;
  end if;

  if op = 'state' then
    scope := coalesce(p->>'scope', actor.role, 'teacher');
    if scope not in ('teacher','admin') then raise exception 'access_denied'; end if;
    return jsonb_build_object(
      'registration_role', null,
      'staff_enrollments', '[]'::jsonb,
      'profile', case when actor.id is not null then to_jsonb(actor) || jsonb_build_object('active', actor.active and actor.role in ('teacher','admin')) end,
      'staff_email_confirmation_required', coalesce(actor.active and scope = actor.role and scope <> 'teacher' and not staff,false),
      'people', case when actor.active and staff and scope = 'admin' and actor.role = scope
        then coalesce((select jsonb_agg(to_jsonb(u) || jsonb_build_object('email', account.email) order by u.name,u.id)
          from faculty_private.profiles u join auth.users account on account.id = u.id),'[]'::jsonb)
        else '[]'::jsonb end,
      'applications', coalesce((select jsonb_agg(case when entry.approved_summary then jsonb_build_object(
          'id',entry.id,'owner_id',entry.owner_id,'name',entry.name,'faculty',entry.faculty,
          'department',entry.department,'position',entry.position,'academic_year',entry.academic_year,
          'status',entry.status,'total',entry.total,'decision_ref',entry.decision_ref,'approved_summary',true,
          'evidence','[]'::jsonb,'history','[]'::jsonb,'experts','[]'::jsonb
        ) when entry.can_claim then to_jsonb(entry) - array[
          'evidence','history','scores','breakdown','review_ref','review_note','reviewer','reviewer_name','total',
          'defense_bonus','award_bonus','decision_ref','decision_note','decision_by'
        ] else to_jsonb(entry) end order by entry.created_at desc) from (
        select d.*, u.name, u.department, reviewer.name as reviewer_name,
          scope = 'expert' and d.status = 'approved' and not (uid = any(d.experts)) as approved_summary,
          coalesce(scope = 'expert' and cardinality(d.experts) = 0 and d.status in ('submitted','reviewed'),false) as can_claim,
          case when staff and scope = actor.role and d.owner_id <> uid
            and (scope = 'admin' or (scope = 'expert' and uid = any(d.experts))) and d.status = 'submitted'
            then (select draft.payload || jsonb_build_object('updated_at',draft.updated_at,'editor', editor.name)
              from faculty_private.review_drafts draft join faculty_private.profiles editor on editor.id = draft.editor
              where draft.application_id = d.id)
          end as review_draft,
          staff and scope = actor.role and faculty_private.can_finalize(actor.role, uid, d.owner_id, d.reviewer, d.experts, d.status) as can_finalize,
          (select decider.name from faculty_private.history h
            join faculty_private.profiles decider on decider.id = h.actor
            where h.application_id = d.id and h.action in ('approve','deny')
            order by h.id desc limit 1) as decision_by,
          coalesce((select jsonb_agg(to_jsonb(e) order by e.criterion) from faculty_private.evidence e
            where e.application_id = d.id),'[]'::jsonb) as evidence,
          coalesce((select jsonb_agg(jsonb_build_object('action',h.action,'created_at',h.created_at,'previous_decision_ref',h.details->>'decision_ref') order by h.id)
            from faculty_private.history h where h.application_id = d.id),'[]'::jsonb) as history
        from faculty_private.applications d join faculty_private.profiles u on u.id = d.owner_id
        left join faculty_private.profiles reviewer on reviewer.id = d.reviewer
        where actor.active and (
          (scope = 'teacher' and actor.role = 'teacher' and d.owner_id = uid)
          or (staff and actor.role = scope and d.owner_id <> uid and d.status <> 'draft' and (
            scope = 'admin' or (scope = 'expert' and (uid = any(d.experts) or d.status = 'approved'
              or (cardinality(d.experts) = 0 and d.status in ('submitted','reviewed'))))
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
  if op in ('staff_enroll','staff_cancel') then
    if actor.role <> 'admin' or not staff then raise exception 'access_denied'; end if;
    account_email := lower(btrim(coalesce(p->>'email','')));
    if length(account_email) > 254 or account_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
      then raise exception 'invalid_input'; end if;
    perform pg_advisory_xact_lock(hashtextextended(account_email,73011));
    if op = 'staff_cancel' then
      delete from faculty_private.staff_enrollment e where e.email = account_email;
      insert into faculty_private.history(actor,action) values(uid,'staff_cancel');
      return '{}'::jsonb;
    end if;
    role_name := coalesce(p->>'role','');
    if role_name not in ('expert','council','accountant') then raise exception 'invalid_input'; end if;
    select u.id into target from auth.users u where lower(u.email) = account_email and u.email_confirmed_at is not null;
    if exists(select 1 from faculty_private.profiles u where u.id = target and u.role = 'admin')
      then raise exception 'access_denied'; end if;
    update faculty_private.profiles set role = role_name, active = true where id = target;
    if found then
      delete from faculty_private.staff_enrollment e where e.email = account_email;
      insert into faculty_private.history(actor,action) values(uid,'person:' || target::text || ':' || role_name || ':true');
    else
      insert into faculty_private.staff_enrollment(email,role,assigned_by) values(account_email,role_name,uid)
      on conflict (email) do update set role = excluded.role, assigned_by = excluded.assigned_by;
      insert into faculty_private.history(actor,action) values(uid,'staff_enroll:' || role_name);
    end if;
    return '{}'::jsonb;
  end if;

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
      update faculty_private.applications set status = 'submitted', review_version = review_version + 1 where id = a.id;
    end if;
  elsif not staff or a.owner_id = uid then
    raise exception 'access_denied';
  elsif op = 'claim' and actor.role = 'expert' and cardinality(a.experts) = 0
    and a.status in ('submitted','reviewed') then
    update faculty_private.applications set experts = array[uid] where id = a.id;
  elsif op = 'reopen_review' and actor.role = 'admin'
    and a.status in ('approved','denied') and a.booked_at is null then
    if length(note) not between 3 and 2000 then raise exception 'invalid_input'; end if;
    insert into faculty_private.history(application_id,actor,action,details)
    values(a.id,uid,op,jsonb_build_object('previous_status',a.status,'decision_ref',a.decision_ref,
      'decision_note',a.decision_note,'reopen_reason',note,'reviewer',a.reviewer,'scores',a.scores,'total',a.total));
    insert into faculty_private.review_drafts(application_id,editor,payload)
    values(a.id,uid,jsonb_build_object('ref',coalesce(a.review_ref,''),'note',coalesce(a.review_note,''),
      'scores',coalesce(a.scores,'{}'::jsonb),'breakdown',coalesce(a.breakdown->'values','{}'::jsonb),
      'survey',coalesce((a.breakdown->>'survey')::boolean,true),'defense_bonus',coalesce(a.defense_bonus,0),
      'award_bonus',coalesce(a.award_bonus,0)))
    on conflict (application_id) do update set payload = excluded.payload, editor = excluded.editor, updated_at = now();
    update faculty_private.applications set status = 'submitted', experts = array[]::uuid[], reviewer = null,
      review_ref = null, review_note = null, scores = null, breakdown = null, defense_bonus = null, award_bonus = null,
      total = null, decision_ref = null, decision_note = null, review_version = review_version + 1 where id = a.id;
    return '{}'::jsonb;
  elsif op = 'release_review' and actor.role = 'admin' and a.status in ('submitted','reviewed') then
    update faculty_private.applications set experts = array[]::uuid[] where id = a.id;
  elsif op = 'assign' and actor.role = 'admin' and a.status in ('submitted','revision','reviewed') then
    selected_experts := array(select distinct value::uuid from jsonb_array_elements_text(p->'experts'));
    if cardinality(selected_experts) not between 1 and 25 or exists (
      select 1 from unnest(selected_experts) as expert(person_id) where expert.person_id = a.owner_id or not exists (
        select 1 from faculty_private.profiles u where u.id = expert.person_id and u.role = 'expert' and u.active))
      then raise exception 'invalid_input'; end if;
    update faculty_private.applications set experts = selected_experts where id = a.id;
  elsif op in ('review','revision','save_review') and (actor.role = 'admin' or (actor.role = 'expert' and uid = any(a.experts)))
    and a.status = 'submitted' then
    if p->>'version' is distinct from a.review_version::text and not (p->>'version' is null and not exists (select 1 from faculty_private.review_drafts where application_id = a.id)) then raise exception 'stale_review'; end if;
    if length(note) > 2000 or (op <> 'save_review' and length(note) < 3) then raise exception 'invalid_input'; end if;
    if op = 'revision' then
      delete from faculty_private.review_drafts where application_id = a.id;
      update faculty_private.applications set status = 'revision', review_note = note, review_version = review_version + 1 where id = a.id;
    else
      if length(ref) > 180 or (op = 'review' and length(ref) < 2) then raise exception 'missing_reference'; end if;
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
      if op = 'save_review' then
        insert into faculty_private.review_drafts(application_id,editor,payload)
        values (a.id,uid,jsonb_build_object('ref',ref,'note',note,'scores',p->'scores','breakdown',parts,
          'survey',(p->>'survey')::boolean,'defense_bonus',defense,'award_bonus',award))
        on conflict (application_id) do update set payload = excluded.payload, editor = excluded.editor, updated_at = now();
        update faculty_private.applications set review_version = review_version + 1 where id = a.id;
      else
        delete from faculty_private.review_drafts where application_id = a.id;
        update faculty_private.applications set status = 'reviewed', reviewer = uid, review_ref = ref, review_note = note,
          scores = p->'scores', breakdown = jsonb_build_object('values',parts,'survey',(p->>'survey')::boolean),
          defense_bonus = defense, award_bonus = award, total = least(110,sum_points+defense+award), review_version = review_version + 1
        where id = a.id;
      end if;
    end if;
  elsif op in ('approve','deny') and faculty_private.can_finalize(actor.role,uid,a.owner_id,a.reviewer,a.experts,a.status) then
    if length(ref) not between 2 and 180 then raise exception 'missing_reference'; end if;
    if length(note) not between 3 and 2000 then raise exception 'invalid_input'; end if;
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
$function$
;

create or replace function faculty_private.file_access(path text, writing boolean)
returns boolean language sql stable security definer set search_path = '' as $function$
  select exists (
    select 1 from faculty_private.applications a
    join faculty_private.profiles p on p.id = auth.uid() and p.active
    where coalesce(auth.jwt()->>'is_anonymous','false') <> 'true'
      and path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|jpg|png)$'
      and split_part(path,'/',1) = a.owner_id::text and split_part(path,'/',2) = a.id::text
      and (
        (p.role = 'teacher' and p.id = a.owner_id and (not writing or a.status in ('draft','revision')))
        or (p.role = 'admin' and not writing and a.status <> 'draft'
          and exists (select 1 from auth.users account where account.id = auth.uid() and account.email_confirmed_at is not null)
          and exists (select 1 from faculty_private.evidence e where e.application_id = a.id and path = any(e.documents)))
      )
  );
$function$;

create or replace function faculty_private.can_finalize(role_name text, actor_id uuid, owner_id uuid, reviewer_id uuid, experts uuid[], app_status text)
returns boolean language sql immutable set search_path = '' as $function$
  select app_status = 'reviewed' and actor_id <> owner_id and role_name = 'admin';
$function$;

commit;
