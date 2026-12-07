begin;
create or replace function public.hamid_business_read(p_workspace uuid,p_resource text,p_id uuid default null,p_page integer default 0,p_query text default '',p_filters jsonb default '{}',p_sort text default 'recent') returns jsonb language plpgsql stable security definer set search_path='' as $$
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
 result:=hamid_private.business_automation_read(p_workspace,p_resource,p_id,p_page,p_query,case when p_resource='clients' and p_filters ? 'financeMetric' then p_filters-array['currency','financeMetric'] else p_filters end,p_sort);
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
revoke all on function public.hamid_business_read(uuid,text,uuid,integer,text,jsonb,text) from public,anon,authenticated;grant execute on function public.hamid_business_read(uuid,text,uuid,integer,text,jsonb,text) to authenticated;
commit;
