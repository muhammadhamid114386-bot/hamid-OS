begin;
create or replace function hamid_private.business_report(w uuid,f jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;from_date date:=coalesce(nullif(f->>'from','')::date,date_trunc('month',current_date)::date);to_date date:=coalesce(nullif(f->>'to','')::date,current_date);zone text:=coalesce((select timezone from public.business_settings where workspace_id=w),'Asia/Karachi');cid uuid:=(f->>'clientId')::uuid;pid uuid:=(f->>'projectId')::uuid;
begin
 if from_date>to_date or to_date-from_date>3660 then raise exception 'Choose a valid reporting period of at most ten years' using errcode='22023';end if;
 with currencies as(
 select contract_currency currency from public.projects where workspace_id=w and contract_currency is not null union select currency from public.business_recurring where workspace_id=w union select currency from public.opportunities where workspace_id=w union select currency from public.commercial_documents where workspace_id=w union select currency from public.payments where workspace_id=w union select currency from public.business_expenses where workspace_id=w
 ), totals as(select c.currency,
 coalesce((select sum(amount) from public.opportunities where workspace_id=w and currency=c.currency and stage not in ('Won','Lost') and (cid is null or client_id=cid)),0) pipeline,
 coalesce((select sum(base_contract_value+coalesce((select sum(amount) from public.project_change_requests where project_id=p.id and status='Accepted'),0)) from public.projects p where p.workspace_id=w and p.contract_currency=c.currency and (cid is null or p.client_id=cid) and (pid is null or p.id=pid)),0) contracted,
 coalesce((select sum(case when kind='credit_note' then -grand_total else grand_total end) from public.commercial_documents where workspace_id=w and currency=c.currency and kind in ('invoice','credit_note') and status='Issued' and date between from_date and to_date and (cid is null or client_id=cid) and (pid is null or project_id=pid)),0) invoiced,
 coalesce((select sum(case when pid is null then p.amount else coalesce((select sum(a.amount) from public.payment_allocations a join public.commercial_documents d on d.id=a.invoice_id where a.payment_id=p.id and d.project_id=pid),0) end) from public.payments p where p.workspace_id=w and p.currency=c.currency and status in ('Confirmed','Reversed') and (received_at at time zone zone)::date between from_date and to_date and (cid is null or p.client_id=cid) and (pid is null or exists(select 1 from public.payment_allocations a join public.commercial_documents d on d.id=a.invoice_id where a.payment_id=p.id and d.project_id=pid))),0) received,
 coalesce((select sum(r.amount) from public.payment_refunds r join public.payments p on p.id=r.payment_id where p.workspace_id=w and p.currency=c.currency and r.date between from_date and to_date and (cid is null or p.client_id=cid) and pid is null),0) refunded,
 coalesce((select sum(fee) from public.payments where workspace_id=w and currency=c.currency and status='Confirmed' and (received_at at time zone zone)::date between from_date and to_date and (cid is null or client_id=cid) and pid is null),0) fees,
 coalesce((select sum(hamid_private.invoice_balance(id)) from public.commercial_documents where workspace_id=w and kind='invoice' and status='Issued' and currency=c.currency and (cid is null or client_id=cid) and (pid is null or project_id=pid)),0) outstanding,
 coalesce((select sum(hamid_private.invoice_balance(id)) from public.commercial_documents where workspace_id=w and kind='invoice' and status='Issued' and currency=c.currency and due_date<(clock_timestamp() at time zone zone)::date and (cid is null or client_id=cid) and (pid is null or project_id=pid)),0) overdue,
 coalesce((select sum(hamid_private.payment_remaining(id)) from public.payments where workspace_id=w and currency=c.currency and status='Confirmed' and (cid is null or client_id=cid) and pid is null),0) unapplied,
 coalesce((select sum(amount) from public.business_expenses where workspace_id=w and currency=c.currency and status<>'Reversed' and date between from_date and to_date and (cid is null or client_id=cid) and (pid is null or project_id=pid)),0) recorded_expenses,
 coalesce((select sum(amount) from public.business_expenses where workspace_id=w and currency=c.currency and status='Paid' and paid_date between from_date and to_date and (cid is null or client_id=cid) and (pid is null or project_id=pid)),0) paid_expenses
 from currencies c)
 select coalesce(jsonb_agg(jsonb_build_object('currency',currency,'pipeline',pipeline::text,'contracted',contracted::text,'invoiced',invoiced::text,'received',received::text,'refunded',refunded::text,'collected',(received-refunded)::text,'fees',fees::text,'outstanding',outstanding::text,'overdue',overdue::text,'unapplied',unapplied::text,'recordedExpenses',recorded_expenses::text,'paidExpenses',paid_expenses::text,'contribution',(received-refunded-fees-paid_expenses)::text)),'[]'::jsonb) into result from totals;
 return jsonb_build_object('from',from_date,'to',to_date,'currencies',result,'definitions','Collections = verified receipts minus recorded refunds. Contribution = collections minus payment fees and paid expenses; not accounting profit. Outstanding is the current issued balance, independent of period.');
end $$;
alter function public.hamid_business_command(uuid,bigint,uuid,jsonb) set schema hamid_private;
alter function hamid_private.hamid_business_command(uuid,bigint,uuid,jsonb) rename to business_scheduled_command;
create function public.hamid_business_command(p_workspace uuid,p_revision bigint,p_operation uuid,p_command jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare r jsonb;d public.commercial_documents;begin
if p_command->>'action'='document_transition' and p_command->>'status'='Voided' then
if not hamid_private.is_owner(p_workspace) then raise exception 'Business access denied' using errcode='42501';end if;
select * into d from public.commercial_documents where id=(p_command->>'id')::uuid and workspace_id=p_workspace and kind='credit_note';
if found then
r:=hamid_private.business_begin(p_workspace,p_revision,p_operation);if r is not null then return r;end if;
if d.status<>'Issued' or p_command->'confirmed' is distinct from 'true'::jsonb or length(btrim(coalesce(p_command->>'reason','')))=0 then raise exception 'Choose an issued credit note and record the reviewed correction reason' using errcode='23514';end if;
update public.commercial_documents set status='Voided',voided_at=clock_timestamp(),decision_reason=p_command->>'reason' where id=d.id;
r:=jsonb_build_object('id',d.id,'saved',true);insert into hamid_private.business_receipts(workspace_id,id,result) values(p_workspace,p_operation,r);return r;
end if;end if;return hamid_private.business_scheduled_command(p_workspace,p_revision,p_operation,p_command);end $$;
revoke all on all functions in schema hamid_private from public,anon,authenticated;grant execute on function hamid_private.is_owner(uuid) to authenticated;
revoke all on function public.hamid_business_command(uuid,bigint,uuid,jsonb) from public,anon,authenticated;grant execute on function public.hamid_business_command(uuid,bigint,uuid,jsonb) to authenticated;
commit;
