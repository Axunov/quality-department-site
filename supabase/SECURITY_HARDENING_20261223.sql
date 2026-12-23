-- Restrict legacy grants without deleting or changing application data.
revoke insert, update, delete, truncate, references, trigger on public.employees from anon;
revoke truncate, references, trigger on public.employees from authenticated;
-- Remove public write access to media in employees bucket.
drop policy if exists "Allow public upload employee photos" on storage.objects;
drop policy if exists "employees 17mhmrp_1" on storage.objects;
drop policy if exists "employees 17mhmrp_2" on storage.objects;
drop policy if exists "employees 17mhmrp_3" on storage.objects;
create policy "employee media admin mfa insert" on storage.objects for insert to authenticated with check (bucket_id='employees' and (select auth.jwt()->'app_metadata'->>'role')='admin' and (select auth.jwt()->>'aal')='aal2');
create policy "employee media admin mfa update" on storage.objects for update to authenticated using (bucket_id='employees' and (select auth.jwt()->'app_metadata'->>'role')='admin' and (select auth.jwt()->>'aal')='aal2') with check (bucket_id='employees' and (select auth.jwt()->'app_metadata'->>'role')='admin' and (select auth.jwt()->>'aal')='aal2');
create policy "employee media admin mfa delete" on storage.objects for delete to authenticated using (bucket_id='employees' and (select auth.jwt()->'app_metadata'->>'role')='admin' and (select auth.jwt()->>'aal')='aal2');
-- The paused legacy accreditation archive is not available to all signed-in users.
drop policy if exists "authenticated users read accreditation evidence" on storage.objects;
drop policy if exists "authenticated users upload accreditation evidence" on storage.objects;
create policy "legacy accreditation archive admin mfa read" on storage.objects for select to authenticated using (bucket_id='accreditation-evidence' and (select auth.jwt()->'app_metadata'->>'role')='admin' and (select auth.jwt()->>'aal')='aal2');
-- Keep the existing narrower draft-only deletion policy on the v3 bucket.
drop policy if exists "v3 evidence delete own" on storage.objects;
-- Old browser-callable student RPCs are not used by the current UI; server remains authorized.
revoke execute on function public.begin_teacher_survey_by_student_id(text) from public, anon, authenticated;
revoke execute on function public.submit_teacher_survey(text,uuid,text,jsonb,smallint,text) from public, anon, authenticated;
revoke execute on function public.student_portal_profile(text) from public, anon, authenticated;
grant execute on function public.begin_teacher_survey_by_student_id(text), public.submit_teacher_survey(text,uuid,text,jsonb,smallint,text), public.student_portal_profile(text) to service_role;
revoke execute on function public.log_accreditation_indicator_status_change() from public, anon, authenticated;
