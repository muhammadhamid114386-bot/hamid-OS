begin;
create function public.hamid_business_copilot(p_workspace uuid,p_message text default '') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not hamid_private.is_owner(p_workspace) then raise exception 'Business access denied' using errcode='42501';end if;
 if length(p_message)>2000 then raise exception 'Request too long' using errcode='22023';end if;
 select jsonb_build_object('revision',coalesce((select revision from public.business_settings where workspace_id=p_workspace),0),
 'summary',hamid_private.business_report(p_workspace),
 'clients',coalesce((select jsonb_agg(to_jsonb(x)) from(select id,name,status from public.clients where workspace_id=p_workspace and status<>'Archived' order by (position(lower(name) in lower(p_message))>0) desc,updated_at desc limit 8) x),'[]'::jsonb),
 'profiles',coalesce((select jsonb_agg(to_jsonb(x)) from(select id,name,currency from public.business_profiles where workspace_id=p_workspace and active order by (position(lower(name) in lower(p_message))>0) desc,name limit 5) x),'[]'::jsonb),
 'services',coalesce((select jsonb_agg(to_jsonb(x)) from(select id,name,currency,amount::text amount from public.service_catalog where workspace_id=p_workspace and active order by (position(lower(name) in lower(p_message))>0) desc,name limit 8) x),'[]'::jsonb),
 'leads',coalesce((select jsonb_agg(to_jsonb(x)) from(select id,name,stage,follow_up_at::text follow_up_at from public.opportunities where workspace_id=p_workspace and stage not in ('Won','Lost') order by (position(lower(name) in lower(p_message))>0) desc,follow_up_at nulls last,updated_at desc limit 8) x),'[]'::jsonb),
 'quotes',coalesce((select jsonb_agg(to_jsonb(x)) from(select d.id,d.name,d.client_id,d.profile_id,d.currency,d.status,d.grand_total::text amount from public.commercial_documents d join public.clients c on c.id=d.client_id where d.workspace_id=p_workspace and d.kind='quote' and d.status='Accepted' order by (position(lower(c.name) in lower(p_message))>0) desc,d.updated_at desc limit 8) x),'[]'::jsonb),
 'invoices',coalesce((select jsonb_agg(to_jsonb(x)) from(select d.id,d.name,d.client_id,d.currency,d.due_date::text due_date,hamid_private.invoice_balance(d.id)::text balance from public.commercial_documents d join public.clients c on c.id=d.client_id where d.workspace_id=p_workspace and d.kind='invoice' and d.status='Issued' and hamid_private.invoice_balance(d.id)>0 order by (position(lower(c.name) in lower(p_message))>0) desc,d.due_date nulls last,d.created_at desc limit 8) x),'[]'::jsonb)) into result;
 return result;
end $$;
revoke all on function public.hamid_business_copilot(uuid,text) from public,anon,authenticated;grant execute on function public.hamid_business_copilot(uuid,text) to authenticated;
create function hamid_private.business_insights(w uuid,f jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare zone text:=coalesce((select timezone from public.business_settings where workspace_id=w),'Asia/Karachi');start_month date:=(date_trunc('month',clock_timestamp() at time zone zone)-interval '11 months')::date;result jsonb;
begin
 select jsonb_build_object(
 'aging',coalesce((select jsonb_agg(to_jsonb(x)) from(select d.currency,case when d.due_date is null then 'No due date' when d.due_date>=(clock_timestamp() at time zone zone)::date then 'Not overdue' when (clock_timestamp() at time zone zone)::date-d.due_date<=30 then '1–30 days' when (clock_timestamp() at time zone zone)::date-d.due_date<=60 then '31–60 days' when (clock_timestamp() at time zone zone)::date-d.due_date<=90 then '61–90 days' else '90+ days' end bucket,sum(hamid_private.invoice_balance(d.id))::text amount from public.commercial_documents d where d.workspace_id=w and d.kind='invoice' and d.status='Issued' and hamid_private.invoice_balance(d.id)>0 group by d.currency,bucket) x),'[]'::jsonb),
 'monthly',coalesce((select jsonb_agg(to_jsonb(x) order by period,currency) from(
 select period,currency,sum(invoiced)::text invoiced,sum(received)::text collected,sum(expenses)::text paidExpenses from(
  select date_trunc('month',date)::date period,currency,sum(case kind when 'credit_note' then -grand_total else grand_total end) invoiced,0 received,0 expenses from public.commercial_documents where workspace_id=w and kind in ('invoice','credit_note') and status='Issued' and date>=start_month group by period,currency
  union all select date_trunc('month',received_at at time zone zone)::date,currency,0,sum(amount),0 from public.payments where workspace_id=w and status in ('Confirmed','Reversed') and (received_at at time zone zone)::date>=start_month group by 1,currency
  union all select date_trunc('month',date)::date,currency,0,-sum(amount),0 from public.payment_refunds where workspace_id=w and date>=start_month group by 1,currency
  union all select date_trunc('month',paid_date)::date,currency,0,0,sum(amount) from public.business_expenses where workspace_id=w and status='Paid' and paid_date>=start_month group by 1,currency
 ) flows group by period,currency) x),'[]'::jsonb),
 'clients',coalesce((select jsonb_agg(to_jsonb(x)) from(
  select c.id,c.name,d.currency,count(*) invoices,sum(d.grand_total-coalesce((select sum(grand_total) from public.commercial_documents where kind='credit_note' and status='Issued' and source_id=d.id),0))::text invoiced,sum(hamid_private.invoice_balance(d.id))::text outstanding
  from public.clients c join public.commercial_documents d on d.client_id=c.id and d.kind='invoice' and d.status='Issued' where c.workspace_id=w group by c.id,c.name,d.currency order by sum(hamid_private.invoice_balance(d.id)) desc limit 12) x),'[]'::jsonb),
 'services',coalesce((select jsonb_agg(to_jsonb(x)) from(select s.id,s.name,d.currency,count(distinct d.id) documents,sum(case d.kind when 'credit_note' then -i.line_total else i.line_total end)::text invoiced from public.service_catalog s join public.commercial_items i on i.service_id=s.id join public.commercial_documents d on d.id=i.document_id where s.workspace_id=w and d.status='Issued' and d.kind in ('invoice','credit_note') group by s.id,s.name,d.currency order by count(distinct d.id) desc limit 12) x),'[]'::jsonb),
 'projects',coalesce((select jsonb_agg(to_jsonb(x)) from(select p.id,p.name,p.contract_currency currency,(p.base_contract_value+coalesce((select sum(amount) from public.project_change_requests where project_id=p.id and status='Accepted'),0))::text contracted,coalesce((select sum(a.amount) from public.payment_allocations a join public.commercial_documents d on d.id=a.invoice_id where d.project_id=p.id),0)::text allocated,coalesce((select sum(amount) from public.business_expenses where project_id=p.id and status='Paid' and currency=p.contract_currency),0)::text paidExpenses from public.projects p where p.workspace_id=w and p.kind='client' order by p.updated_at desc limit 12) x),'[]'::jsonb),
 'retainers',coalesce((select jsonb_agg(to_jsonb(x)) from(select currency,cadence,sum(amount)::text amount,count(*) active from public.business_recurring where workspace_id=w and enabled and kind='Retainer' group by currency,cadence) x),'[]'::jsonb)) into result;
 return result;
end $$;
alter function public.hamid_business_read(uuid,text,uuid,integer,text,jsonb,text) set schema hamid_private;
alter function hamid_private.hamid_business_read(uuid,text,uuid,integer,text,jsonb,text) rename to business_automation_read;
create function public.hamid_business_read(p_workspace uuid,p_resource text,p_id uuid default null,p_page integer default 0,p_query text default '',p_filters jsonb default '{}',p_sort text default 'recent') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;v_rows jsonb;v_total integer;v_currency text:=coalesce(p_filters->>'currency','USD');v_metric text:=coalesce(p_filters->>'financeMetric','outstanding');
begin
 if not hamid_private.is_owner(p_workspace) then raise exception 'Business access denied' using errcode='42501';end if;
 if p_resource='interactions' then
  if p_page is null or p_page not between 0 and 10000 then raise exception 'Invalid page' using errcode='22023';end if;
  result:=hamid_private.business_automation_read(p_workspace,'profiles');
  select count(*) into v_total from public.crm_activities a where workspace_id=p_workspace and (p_filters->>'clientId' is null or client_id=(p_filters->>'clientId')::uuid or lead_id in(select id from public.opportunities where client_id=(p_filters->>'clientId')::uuid and workspace_id=p_workspace)) and (p_filters->>'leadId' is null or lead_id=(p_filters->>'leadId')::uuid);
  select coalesce(jsonb_agg(to_jsonb(x)),'[]') into v_rows from(select * from public.crm_activities a where workspace_id=p_workspace and (p_filters->>'clientId' is null or client_id=(p_filters->>'clientId')::uuid or lead_id in(select id from public.opportunities where client_id=(p_filters->>'clientId')::uuid and workspace_id=p_workspace)) and (p_filters->>'leadId' is null or lead_id=(p_filters->>'leadId')::uuid) order by occurred_at desc,id limit 50 offset p_page*50) x;
  return result||jsonb_build_object('rows',v_rows,'total',v_total,'page',p_page,'next',case when v_total>(p_page+1)*50 then (p_page+1)::text end);
 end if;
 result:=hamid_private.business_automation_read(p_workspace,p_resource,p_id,p_page,p_query,p_filters,p_sort);
 if p_resource='clients' and p_id is not null then
  result:=jsonb_set(result,'{detail}',(result->'detail')||jsonb_build_object('activeProjects',(select count(*) from public.projects where workspace_id=p_workspace and client_id=p_id and status='Active' and archived_at is null),'completedProjects',(select count(*) from public.projects where workspace_id=p_workspace and client_id=p_id and status='Completed' and archived_at is null),'nextFollowUp',(select min(follow_up_at) from public.opportunities where workspace_id=p_workspace and client_id=p_id and stage<>'Lost' and follow_up_at is not null),'audit',coalesce((select jsonb_agg(to_jsonb(x)) from(select * from public.financial_audit_events where workspace_id=p_workspace and (entity_id=p_id or entity_id in(select id from public.commercial_documents where client_id=p_id and workspace_id=p_workspace) or entity_id in(select id from public.projects where client_id=p_id and workspace_id=p_workspace)) order by created_at desc limit 20) x),'[]'::jsonb)));
 end if;
 if p_resource='clients' and p_id is null and p_filters ? 'financeMetric' then
  perform hamid_private.currency_units(v_currency);
  if v_metric not in ('outstanding','collected') then raise exception 'Invalid client ranking' using errcode='22023';end if;
  select coalesce(jsonb_agg(hamid_private.business_json(to_jsonb(x))),'[]') into v_rows from(
   select c.*,v_currency currency,case v_metric when 'outstanding' then coalesce((select sum(hamid_private.invoice_balance(id)) from public.commercial_documents where client_id=c.id and kind='invoice' and status='Issued' and currency=v_currency),0)::text else (coalesce((select sum(amount) from public.payments where client_id=c.id and currency=v_currency and status in ('Confirmed','Reversed')),0)-coalesce((select sum(r.amount) from public.payment_refunds r join public.payments p on p.id=r.payment_id where p.client_id=c.id and p.currency=v_currency),0))::text end amount
   from public.clients c where c.workspace_id=p_workspace and (p_query='' or lower(to_jsonb(c)::text) like '%'||lower(p_query)||'%') and (p_filters->>'status' is null or c.status=p_filters->>'status') and (p_filters->>'country' is null or c.details->>'country'=p_filters->>'country') and (p_filters->>'source' is null or c.details->>'source'=p_filters->>'source') and (p_filters->>'category' is null or c.details->>'category'=p_filters->>'category')
   order by (case v_metric when 'outstanding' then coalesce((select sum(hamid_private.invoice_balance(id)) from public.commercial_documents where client_id=c.id and kind='invoice' and status='Issued' and currency=v_currency),0) else coalesce((select sum(amount) from public.payments where client_id=c.id and currency=v_currency and status in ('Confirmed','Reversed')),0)-coalesce((select sum(r.amount) from public.payment_refunds r join public.payments p on p.id=r.payment_id where p.client_id=c.id and p.currency=v_currency),0) end) desc,c.id
   limit 50 offset p_page*50
  ) x;
  result:=jsonb_set(result,'{rows}',v_rows);
 end if;
 if p_resource in ('quotes','invoices','credits') and p_id is null then
  result:=jsonb_set(result,'{rows}',coalesce((select jsonb_agg(value-array['snapshot','details']) from jsonb_array_elements(result->'rows')),'[]'::jsonb));
 end if;
 if p_resource in ('revenue','dashboard') then result:=jsonb_set(result,'{detail}',hamid_private.business_insights(p_workspace,p_filters));end if;
 return result;
end $$;
revoke all on all functions in schema hamid_private from public,anon,authenticated;grant execute on function hamid_private.is_owner(uuid) to authenticated;
revoke all on function public.hamid_business_read(uuid,text,uuid,integer,text,jsonb,text) from public,anon,authenticated;grant execute on function public.hamid_business_read(uuid,text,uuid,integer,text,jsonb,text) to authenticated;
commit;
