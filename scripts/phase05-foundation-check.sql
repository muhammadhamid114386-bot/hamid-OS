-- Operator test. All CRM/profile/task fixtures and settings writes are rolled back.
begin;
select set_config('request.jwt.claim.sub',(select id::text from auth.users where email='muhammadhamid4386@gmail.com'),true);
set local role authenticated;
do $$declare w uuid;r jsonb;rev bigint;lead uuid:=gen_random_uuid();client uuid:=gen_random_uuid();op uuid:=gen_random_uuid();c jsonb;begin
 select id into strict w from public.workspaces where owner_id=auth.uid() and type='personal';
 r:=public.hamid_business_read(w,'leads');rev:=(r->>'revision')::bigint;
 perform public.hamid_business_command(w,rev,gen_random_uuid(),jsonb_build_object('action','save_leads','record',jsonb_build_object('id',lead,'name','Rollback Phase05 lead','stage','Qualified','currency','USD','amount','1000.00','priority','High','details',jsonb_build_object('email',lead::text||'@test.invalid'))));
 r:=public.hamid_business_read(w,'leads');rev:=(r->>'revision')::bigint;c:=jsonb_build_object('action','convert_lead','id',lead,'newClientId',client,'clientId',null);
 perform public.hamid_business_command(w,rev,op,c);perform public.hamid_business_command(w,rev,op,c);
 if (select count(*) from public.clients where id=client)<>1 then raise exception 'Client conversion failed';end if;
 if not exists(select 1 from public.opportunities where id=lead and client_id=client and stage='Won') then raise exception 'Lead link failed';end if;
end $$;
rollback;
select 'Business foundation hosted checks passed; fixtures rolled back' result;
