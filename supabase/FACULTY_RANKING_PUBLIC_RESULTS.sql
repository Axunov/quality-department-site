begin;

-- The public endpoint includes only the fields used in the approved ranking table.
grant usage on schema faculty_ranking_private to anon;
create function faculty_ranking_private.published_results(requested_period uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with chosen as (
    select p.id,p.label,p.published_at,p.publication_ref
    from faculty_ranking_private.periods p
    where p.published_at is not null and (requested_period is null or p.id=requested_period)
    order by p.created_at desc,p.id limit 1
  ), ranked as (
    select rank() over(order by s.total desc) as place,s.teacher_name as name,
      s.teacher_department as department,s.teacher_faculty as faculty,s.total
    from faculty_ranking_private.scores s join chosen p on p.id=s.period_id
  )
  select jsonb_build_object(
    'period',(select to_jsonb(p) from chosen p),
    'periods',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'label',p.label) order by p.created_at desc,p.id)
      from faculty_ranking_private.periods p where p.published_at is not null),'[]'::jsonb),
    'rows',coalesce((select jsonb_agg(to_jsonb(r) order by r.place,r.name,r.department,r.faculty) from ranked r),'[]'::jsonb)
  );
$$;
revoke all on function faculty_ranking_private.published_results(uuid) from public;
grant execute on function faculty_ranking_private.published_results(uuid) to anon,authenticated;

create function public.faculty_ranking_published(requested_period uuid default null)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select faculty_ranking_private.published_results(requested_period);
$$;
revoke all on function public.faculty_ranking_published(uuid) from public;
grant execute on function public.faculty_ranking_published(uuid) to anon,authenticated;

commit;
