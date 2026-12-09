-- Run on an isolated database after the allowance migration; never uses real accounts.
begin;
do $test$
declare
  owner_id uuid := gen_random_uuid();
  other_id uuid := gen_random_uuid();
  reviewer_id uuid := gen_random_uuid();
  secretary_id uuid := gen_random_uuid();
  accountant_id uuid := gen_random_uuid();
  admin_id uuid := gen_random_uuid();
  users uuid[] := array[owner_id,other_id,reviewer_id,secretary_id,accountant_id,admin_id];
  staff text[] := array['teacher','teacher','reviewer','secretary','accountant'];
  item uuid;
  overlap uuid;
  files uuid[] := array[gen_random_uuid(),gen_random_uuid(),gen_random_uuid()];
  kinds text[] := array['degree','submission','evidence'];
  dossier jsonb := '{"actorRole":"teacher","degree":"phd","rank":"","evidence":"Synthetic evidence test"}';
  reviewed jsonb := '{"actorRole":"reviewer","note":"Synthetic commission review","ref":"TEST-R","verified":"yes"}';
  approved jsonb := jsonb_build_object('actorRole','secretary','note','Synthetic decision','ref','TEST-P','date',current_date,
    'degree','phd','percent','21','from','2027-01-01','to','2027-12-01','kind','monthly');
begin
  assert not has_table_privilege('anon','public.allowance_cases','SELECT');
  assert not has_table_privilege('authenticated','public.allowance_files','SELECT');
  assert not has_table_privilege('service_role','public.allowance_cases','UPDATE');
  assert not has_function_privilege('authenticated','public.allowance_apply(uuid,text,uuid,jsonb)','EXECUTE');

  for i in 1..6 loop
    insert into auth.users(id,email,email_confirmed_at) values(users[i],users[i]::text||'@example.invalid',now());
    perform public.allowance_apply(users[i],'enroll',null,'{"name":"Synthetic user","department":"Test department"}');
  end loop;
  update public.allowance_members set role='admin' where id=admin_id;
  for i in 1..5 loop
    perform public.allowance_apply(admin_id,'role',users[i],jsonb_build_object('actorRole','admin','role',staff[i],'employeeRef','TEST-'||i));
  end loop;
  item := public.allowance_apply(owner_id,'create',null,dossier);
  begin
    perform public.allowance_apply(other_id,'edit',item,dossier);
    raise exception 'Cross-account edit was accepted';
  exception when insufficient_privilege then null; end;
  begin
    perform public.allowance_apply(owner_id,'submit',item,dossier);
    raise exception 'Submission without evidence was accepted';
  exception when invalid_parameter_value then null; end;
  for i in 1..3 loop
    perform public.allowance_apply(owner_id,'file',item,jsonb_build_object('actorRole','teacher','file',files[i],'kind',kinds[i]));
  end loop;
  perform public.allowance_apply(owner_id,'submit',item,dossier);
  begin
    perform public.allowance_apply(accountant_id,'record',item,'{"actorRole":"accountant","ref":"TEST-L"}');
    raise exception 'Premature payroll recording was accepted';
  exception when insufficient_privilege then null; end;
  perform public.allowance_apply(reviewer_id,'return',item,reviewed);
  perform public.allowance_apply(owner_id,'edit',item,dossier);
  perform public.allowance_apply(owner_id,'submit',item,dossier);
  begin
    perform public.allowance_apply(reviewer_id,'recommend',item,reviewed - 'verified');
    raise exception 'Unverified recommendation was accepted';
  exception when raise_exception then
    if sqlerrm <> 'verification required' then raise; end if;
  end;
  perform public.allowance_apply(reviewer_id,'recommend',item,reviewed);
  begin
    perform public.allowance_apply(reviewer_id,'approve',item,approved);
    raise exception 'Reviewer recorded an approval without the secretary role';
  exception when insufficient_privilege then null; end;
  begin
    perform public.allowance_apply(secretary_id,'approve',item,approved||'{"percent":"30.01"}');
    raise exception 'PhD individual cap was not enforced';
  exception when raise_exception then
    if sqlerrm <> 'invalid payment' then raise; end if;
  end;
  begin
    perform public.allowance_apply(secretary_id,'approve',item,approved||'{"to":"2028-01-01"}');
    raise exception 'A 13-month period was accepted';
  exception when raise_exception then
    if sqlerrm <> 'invalid payment' then raise; end if;
  end;
  perform public.allowance_apply(secretary_id,'approve',item,approved);
  perform public.allowance_apply(accountant_id,'record',item,'{"actorRole":"accountant","ref":"TEST-L"}');
  assert (select c.state='recorded' and c.percent=21 from public.allowance_cases c where id=item);
  overlap := public.allowance_apply(owner_id,'create',null,dossier);
  for i in 1..3 loop
    perform public.allowance_apply(owner_id,'file',overlap,jsonb_build_object('actorRole','teacher','file',gen_random_uuid(),'kind',kinds[i]));
  end loop;
  perform public.allowance_apply(owner_id,'submit',overlap,dossier);
  perform public.allowance_apply(reviewer_id,'recommend',overlap,reviewed);
  begin
    perform public.allowance_apply(secretary_id,'approve',overlap,approved||'{"percent":"10","kind":"once","from":"2027-04-01","to":"2027-04-01"}');
    raise exception 'Overlapping payment exceeded the combined cap';
  exception when numeric_value_out_of_range then null; end;
  perform public.allowance_apply(secretary_id,'approve',overlap,approved||'{"percent":"9","kind":"once","from":"2027-04-01","to":"2027-04-01"}');
  assert (select count(*) from public.allowance_audit where case_id=item and action='approve')=1;
end
$test$;
rollback;
