-- Keep existing data and permissive policies; enforce publication and admin-only writes.
alter table public.employees enable row level security;

create policy "Employees publication visibility"
on public.employees as restrictive for select to public
using (published is true or (
  (select auth.jwt()->'app_metadata'->>'role') = 'admin'
  and (select auth.jwt()->>'aal') = 'aal2'
));

create policy "Employees admin inserts"
on public.employees as restrictive for insert to public
with check (
  (select auth.jwt()->'app_metadata'->>'role') = 'admin'
  and (select auth.jwt()->>'aal') = 'aal2'
);

create policy "Employees admin updates"
on public.employees as restrictive for update to public
using (
  (select auth.jwt()->'app_metadata'->>'role') = 'admin'
  and (select auth.jwt()->>'aal') = 'aal2'
)
with check (
  (select auth.jwt()->'app_metadata'->>'role') = 'admin'
  and (select auth.jwt()->>'aal') = 'aal2'
);

create policy "Employees admin deletes"
on public.employees as restrictive for delete to public
using (
  (select auth.jwt()->'app_metadata'->>'role') = 'admin'
  and (select auth.jwt()->>'aal') = 'aal2'
);
