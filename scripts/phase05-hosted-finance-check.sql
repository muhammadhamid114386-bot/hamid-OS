-- Explicit isolated fixture transaction. No client, invoice, payment or task survives.
begin;
select set_config('request.jwt.claim.sub',(select id::text from auth.users where email='muhammadhamid4386@gmail.com'),true);
set local role authenticated;
do $$
declare w uuid;c uuid:=gen_random_uuid();p uuid:=gen_random_uuid();i uuid:=gen_random_uuid();pay uuid:=gen_random_uuid();ref uuid:=gen_random_uuid();r jsonb;cmd jsonb;op uuid:=gen_random_uuid();rev bigint;v_date date:=current_date;
begin
 select id into strict w from public.workspaces where owner_id=auth.uid() and type='personal';
 rev:=(public.hamid_business_read(w,'profiles')->>'revision')::bigint;
 perform public.hamid_business_command(w,rev,gen_random_uuid(),jsonb_build_object('action','save_profiles','record',jsonb_build_object('id',p,'name','Rollback sender','currency','USD','prefix','ROLLBACK','active',true,'details',jsonb_build_object('email','rollback@test.invalid','address','Isolated fixture'))));
 rev:=(public.hamid_business_read(w,'profiles')->>'revision')::bigint;
 perform public.hamid_business_command(w,rev,gen_random_uuid(),jsonb_build_object('action','save_clients','record',jsonb_build_object('id',c,'name','Rollback client','kind','Company','status','Active','details','{}'::jsonb)));
 rev:=(public.hamid_business_read(w,'profiles')->>'revision')::bigint;
 cmd:=jsonb_build_object('action','save_draft','record',jsonb_build_object('id',i,'kind','invoice','profileId',p,'clientId',c,'currency','USD','date',v_date,'dueDate',v_date,'discountRate','0','invoiceType','Standard','details','{}'::jsonb,'items',jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'serviceId',null,'description','Rollback work','quantity','1','unit','service','unitPrice','500','lineDiscount','0','taxRate','0'))));
 perform public.hamid_business_command(w,rev,gen_random_uuid(),cmd);
 rev:=(public.hamid_business_read(w,'profiles')->>'revision')::bigint;cmd:=jsonb_build_object('action','document_transition','id',i,'status','Issued','reason','Reviewed rollback fixture','confirmed',true);
 perform public.hamid_business_command(w,rev,op,cmd);perform public.hamid_business_command(w,rev,op,cmd);
 rev:=(public.hamid_business_read(w,'profiles')->>'revision')::bigint;
 perform public.hamid_business_command(w,rev,gen_random_uuid(),jsonb_build_object('action','save_payment','record',jsonb_build_object('id',pay,'clientId',c,'profileId',p,'currency','USD','amount','600','fee','5','method','Rollback bank transfer','reference',pay::text,'receivedAt',clock_timestamp(),'notes','Isolated verification fixture')));
 rev:=(public.hamid_business_read(w,'profiles')->>'revision')::bigint;
 perform public.hamid_business_command(w,rev,gen_random_uuid(),jsonb_build_object('action','confirm_payment','id',pay,'confirmed',true));
 rev:=(public.hamid_business_read(w,'profiles')->>'revision')::bigint;
 perform public.hamid_business_command(w,rev,gen_random_uuid(),jsonb_build_object('action','allocate_payment','id',pay,'allocations',jsonb_build_array(jsonb_build_object('invoiceId',i,'amount','500')),'confirmed',true));
 r:=public.hamid_business_read(w,'invoices',i);
 if (r->'rows'->0->>'balance')::numeric<>0 then raise exception 'Allocation did not settle fixture invoice';end if;
 rev:=(public.hamid_business_read(w,'profiles')->>'revision')::bigint;
 perform public.hamid_business_command(w,rev,gen_random_uuid(),jsonb_build_object('action','refund_payment','id',pay,'newId',ref,'amount','150','date',v_date,'reason','Rollback partial refund','reference','fixture','reverse',false,'releases',jsonb_build_array(jsonb_build_object('invoiceId',i,'amount','50')),'confirmed',true));
 r:=public.hamid_business_read(w,'invoices',i);
 if (r->'rows'->0->>'balance')::numeric<>50 then raise exception 'Refund allocation release failed';end if;
 r:=public.hamid_business_read(w,'payments',pay);
 if (r->'rows'->0->>'unapplied')::numeric<>0 or (r->'rows'->0->>'refunded')::numeric<>150 then raise exception 'Cash reconciliation failed';end if;
 perform public.hamid_business_read(w,'revenue');perform public.hamid_business_copilot(w,'outstanding');
end $$;
reset role;
rollback;
select 'Hosted invoice / payment / refund / reports passed; all fixtures rolled back' result;
