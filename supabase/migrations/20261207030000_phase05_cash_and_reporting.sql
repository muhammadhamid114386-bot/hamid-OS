begin;
create table public.payments(
 id uuid primary key,workspace_id uuid not null references public.workspaces(id),created_by uuid not null references public.profiles(id),client_id uuid not null,profile_id uuid not null,name text not null,
 status text not null default 'Pending verification' check(status in ('Pending verification','Confirmed','Reversed')),currency text not null,amount numeric(20,6) not null check(amount>0),fee numeric(20,6) not null default 0 check(fee>=0 and fee<=amount),
 method text not null check(length(method) between 1 and 100),reference text not null default '',received_at timestamptz not null,confirmed_at timestamptz,details jsonb not null default '{}',snapshot jsonb,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(id,workspace_id),
 foreign key(client_id,workspace_id) references public.clients(id,workspace_id),foreign key(profile_id,workspace_id) references public.business_profiles(id,workspace_id),
 check((status='Pending verification' and confirmed_at is null and snapshot is null) or (status<>'Pending verification' and confirmed_at is not null and snapshot is not null))
);
create unique index payment_reference_once on public.payments(workspace_id,profile_id,lower(btrim(reference))) where length(btrim(reference))>0;
create table public.payment_allocations(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id),created_by uuid not null references public.profiles(id),payment_id uuid not null,invoice_id uuid not null,amount numeric(20,6) not null check(amount>0),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(payment_id,invoice_id),unique(id,workspace_id),
 foreign key(payment_id,workspace_id) references public.payments(id,workspace_id),foreign key(invoice_id,workspace_id) references public.commercial_documents(id,workspace_id)
);
create table public.payment_refunds(
 id uuid primary key,workspace_id uuid not null references public.workspaces(id),created_by uuid not null references public.profiles(id),payment_id uuid not null,name text not null default 'Refund record',amount numeric(20,6) not null check(amount>0),currency text not null,date date not null,
 reason text not null check(length(btrim(reason)) between 1 and 2000),reference text not null default '',is_reversal boolean not null default false,details jsonb not null default '{}',
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(id,workspace_id),foreign key(payment_id,workspace_id) references public.payments(id,workspace_id)
);
create table public.business_expenses(
 id uuid primary key,workspace_id uuid not null references public.workspaces(id),created_by uuid not null references public.profiles(id),name text not null check(length(name) between 1 and 180),category text not null check(length(category) between 1 and 100),currency text not null,amount numeric(20,6) not null check(amount>0),
 date date not null,paid_date date,status text not null default 'Unpaid' check(status in ('Unpaid','Paid','Reversed')),client_id uuid,project_id uuid,details jsonb not null default '{}',decision_reason text,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(id,workspace_id),foreign key(client_id,workspace_id) references public.clients(id,workspace_id),foreign key(project_id,workspace_id) references public.projects(id,workspace_id),check(status<>'Paid' or paid_date is not null)
);
do $$declare t text;begin foreach t in array array['payments','payment_allocations','payment_refunds','business_expenses'] loop
 execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select on public.%I to authenticated',t);
 execute format('create policy business_owner_read on public.%I for select to authenticated using(hamid_private.is_owner(workspace_id))',t);
 execute format('create index %I on public.%I(workspace_id,created_at desc,id)',t||'_workspace_index',t);execute format('create index %I on public.%I(created_by)',t||'_creator_index',t);
 execute format('create trigger business_prepare before insert or update on public.%I for each row execute function hamid_private.business_prepare()',t);execute format('create trigger business_change after insert or update or delete on public.%I for each row execute function hamid_private.business_change()',t);
end loop;end $$;
create index payments_client on public.payments(client_id,workspace_id,received_at);
create index payments_profile on public.payments(profile_id,workspace_id);
create index allocations_invoice on public.payment_allocations(invoice_id,workspace_id);
create index refunds_payment on public.payment_refunds(payment_id,workspace_id);
create index expenses_client on public.business_expenses(client_id,workspace_id);
create index expenses_project on public.business_expenses(project_id,workspace_id);
create index expenses_date on public.business_expenses(workspace_id,date,status);
create function hamid_private.cash_immutable() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='DELETE' then raise exception 'Financial history cannot be deleted' using errcode='23514';end if;
 if tg_table_name='payment_refunds' then raise exception 'Refund evidence is immutable' using errcode='23514';end if;
 if tg_table_name='payments' and old.status<>'Pending verification' and (to_jsonb(new)-array['status','updated_at']) is distinct from (to_jsonb(old)-array['status','updated_at']) then raise exception 'Confirmed payment facts are immutable' using errcode='23514';end if;
 if tg_table_name='business_expenses' and old.status<>'Unpaid' and (to_jsonb(new)-array['status','decision_reason','updated_at']) is distinct from (to_jsonb(old)-array['status','decision_reason','updated_at']) then raise exception 'Paid expense facts are immutable' using errcode='23514';end if;return new;
end $$;
create trigger cash_immutable before update or delete on public.payments for each row execute function hamid_private.cash_immutable();
create trigger cash_immutable before update or delete on public.payment_refunds for each row execute function hamid_private.cash_immutable();
create trigger cash_immutable before update or delete on public.business_expenses for each row execute function hamid_private.cash_immutable();
create or replace function hamid_private.invoice_balance(target uuid) returns numeric language sql stable security definer set search_path='' as $$
 select case when d.status='Issued' then d.grand_total-coalesce((select sum(grand_total) from public.commercial_documents where kind='credit_note' and source_id=d.id and status='Issued'),0)-coalesce((select sum(amount) from public.payment_allocations where invoice_id=d.id),0) else 0 end from public.commercial_documents d where d.id=target and d.kind='invoice';
$$;
create function hamid_private.payment_remaining(target uuid) returns numeric language sql stable security definer set search_path='' as $$
 select p.amount-coalesce((select sum(amount) from public.payment_refunds where payment_id=p.id),0)-coalesce((select sum(amount) from public.payment_allocations where payment_id=p.id),0) from public.payments p where p.id=target and p.status='Confirmed';
$$;
-- Even privileged internal transitions cannot void an allocated invoice.
create function hamid_private.invoice_void_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin if new.status='Voided' and exists(select 1 from public.payment_allocations where invoice_id=new.id) then raise exception 'Release payment allocations before voiding this invoice' using errcode='23514';end if;return new;end $$;
create trigger invoice_void_guard before update on public.commercial_documents for each row execute function hamid_private.invoice_void_guard();
alter function public.hamid_business_command(uuid,bigint,uuid,jsonb) set schema hamid_private;
alter function hamid_private.hamid_business_command(uuid,bigint,uuid,jsonb) rename to business_commercial_command;
create function public.hamid_business_command(p_workspace uuid,p_revision bigint,p_operation uuid,p_command jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare cmd text:=p_command->>'action';r jsonb:=p_command->'record';receipt jsonb;target uuid:=coalesce((r->>'id')::uuid,(p_command->>'id')::uuid);p public.payments;d public.commercial_documents;e public.business_expenses;x jsonb;v_amount numeric;v_fee numeric;v_total numeric;v_existing numeric;v_refunded numeric;v_id uuid;v_seen uuid[]:='{}';v_date date;
begin
 if cmd not in ('save_payment','confirm_payment','allocate_payment','refund_payment','save_expenses','expense_transition') then return hamid_private.business_commercial_command(p_workspace,p_revision,p_operation,p_command);end if;
 receipt:=hamid_private.business_begin(p_workspace,p_revision,p_operation);if receipt is not null then return receipt;end if;
 if cmd='save_payment' then
  perform hamid_private.business_ref('clients',(r->>'clientId')::uuid,p_workspace);perform hamid_private.business_ref('business_profiles',(r->>'profileId')::uuid,p_workspace);
  v_amount:=hamid_private.business_money((r->>'amount')::numeric,r->>'currency');v_fee:=hamid_private.business_money((r->>'fee')::numeric,r->>'currency',true);
  if v_fee>v_amount or (r->>'receivedAt')::timestamptz>clock_timestamp()+interval '5 minutes' then raise exception 'Check payment amount, fee and received time' using errcode='23514';end if;
  if exists(select 1 from public.payments where id=target and (workspace_id<>p_workspace or status<>'Pending verification')) then raise exception 'Only a pending payment can be edited' using errcode='23514';end if;
  insert into public.payments(id,workspace_id,created_by,client_id,profile_id,name,currency,amount,fee,method,reference,received_at,details)
  values(target,p_workspace,auth.uid(),(r->>'clientId')::uuid,(r->>'profileId')::uuid,'Payment · '||(r->>'method'),r->>'currency',v_amount,v_fee,r->>'method',coalesce(r->>'reference',''),(r->>'receivedAt')::timestamptz,jsonb_build_object('notes',r->>'notes'))
  on conflict(id) do update set client_id=excluded.client_id,profile_id=excluded.profile_id,name=excluded.name,currency=excluded.currency,amount=excluded.amount,fee=excluded.fee,method=excluded.method,reference=excluded.reference,received_at=excluded.received_at,details=excluded.details;
 elsif cmd='save_expenses' then
  perform hamid_private.business_ref('clients',(r->>'clientId')::uuid,p_workspace);perform hamid_private.business_ref('projects',(r->>'projectId')::uuid,p_workspace);
  v_amount:=hamid_private.business_money((r->>'amount')::numeric,r->>'currency');
  if exists(select 1 from public.business_expenses where id=target and (workspace_id<>p_workspace or status<>'Unpaid')) then raise exception 'Only an unpaid expense is editable' using errcode='23514';end if;
  if r->>'clientId' is not null and r->>'projectId' is not null and not exists(select 1 from public.projects where id=(r->>'projectId')::uuid and client_id=(r->>'clientId')::uuid) then raise exception 'Expense project belongs to another client' using errcode='23503';end if;
  insert into public.business_expenses(id,workspace_id,created_by,name,category,currency,amount,date,client_id,project_id,details) values(target,p_workspace,auth.uid(),r->>'name',r->>'category',r->>'currency',v_amount,(r->>'date')::date,(r->>'clientId')::uuid,(r->>'projectId')::uuid,r->'details')
  on conflict(id) do update set name=excluded.name,category=excluded.category,currency=excluded.currency,amount=excluded.amount,date=excluded.date,client_id=excluded.client_id,project_id=excluded.project_id,details=excluded.details;
 elsif cmd='expense_transition' then
  select * into e from public.business_expenses where id=target and workspace_id=p_workspace for update;
  if not found or length(btrim(coalesce(p_command->>'reason','')))=0 then raise exception 'Expense and reason required' using errcode='23514';end if;
  v_date:=(p_command->>'date')::date;
  if e.status='Unpaid' and p_command->>'status'='Paid' and v_date<=current_date then update public.business_expenses set status='Paid',paid_date=v_date,decision_reason=p_command->>'reason' where id=target;
  elsif e.status='Paid' and p_command->>'status'='Reversed' then update public.business_expenses set status='Reversed',decision_reason=p_command->>'reason' where id=target;
  else raise exception 'Invalid expense transition or future paid date' using errcode='23514';end if;
 else
  select * into p from public.payments where id=target and workspace_id=p_workspace for update;
  if not found or p_command->'confirmed' is distinct from 'true'::jsonb then raise exception 'Explicit payment review required' using errcode='23514';end if;
  if cmd='confirm_payment' then
   if p.status<>'Pending verification' then raise exception 'Payment is already verified or reversed' using errcode='23514';end if;
   update public.payments set status='Confirmed',confirmed_at=clock_timestamp(),snapshot=jsonb_build_object('sender',(select jsonb_build_object('name',name,'details',details) from public.business_profiles where id=p.profile_id),'client',(select jsonb_build_object('name',name,'details',details) from public.clients where id=p.client_id),'amount',p.amount::text,'fee',p.fee::text,'currency',p.currency,'method',p.method,'reference',p.reference,'receivedAt',p.received_at,'id',p.id) where id=target;
  elsif p.status<>'Confirmed' then raise exception 'Confirm received funds before allocating or recording a refund' using errcode='23514';
  elsif cmd='allocate_payment' then
   if jsonb_typeof(p_command->'allocations') is distinct from 'array' or jsonb_array_length(p_command->'allocations')>100 then raise exception 'Invalid allocations' using errcode='22023';end if;
   v_total:=0;
   -- Replace the allocation set atomically. A failed validation restores the previous set.
   delete from public.payment_allocations where payment_id=target;
   for x in select value from jsonb_array_elements(p_command->'allocations') loop
    v_id:=(x->>'invoiceId')::uuid;if v_id=any(v_seen) then raise exception 'Duplicate invoice allocation' using errcode='23514';end if;v_seen:=array_append(v_seen,v_id);
    select * into d from public.commercial_documents where id=v_id and workspace_id=p_workspace and kind='invoice' and status='Issued' for update;
    if not found or d.client_id<>p.client_id or d.profile_id<>p.profile_id or d.currency<>p.currency then raise exception 'Allocation must match invoice client, sender and currency' using errcode='23503';end if;
    v_amount:=hamid_private.business_money((x->>'amount')::numeric,p.currency);
    if v_amount>hamid_private.invoice_balance(v_id) then raise exception 'Allocation exceeds invoice outstanding' using errcode='23514';end if;
    insert into public.payment_allocations(workspace_id,created_by,payment_id,invoice_id,amount) values(p_workspace,auth.uid(),target,v_id,v_amount);v_total:=v_total+v_amount;
   end loop;
   if hamid_private.payment_remaining(target)<0 then raise exception 'Allocations exceed verified cash remaining after refunds' using errcode='23514';end if;
  elsif cmd='refund_payment' then
   v_amount:=hamid_private.business_money((p_command->>'amount')::numeric,p.currency);
   select coalesce(sum(amount),0) into v_refunded from public.payment_refunds where payment_id=target;
   if v_amount>p.amount-v_refunded or length(btrim(coalesce(p_command->>'reason','')))=0 or (p_command->>'date')::date>current_date then raise exception 'Check refund amount, date and reason' using errcode='23514';end if;
   if (p_command->>'reverse')::boolean then
    if v_amount<>p.amount-v_refunded then raise exception 'A reversal must cover all remaining funds' using errcode='23514';end if;
    delete from public.payment_allocations where payment_id=target;
   else
    for x in select value from jsonb_array_elements(coalesce(p_command->'releases','[]')) loop
     v_id:=(x->>'invoiceId')::uuid;if v_id=any(v_seen) then raise exception 'Duplicate allocation release' using errcode='23514';end if;v_seen:=array_append(v_seen,v_id);
     v_existing:=null;select amount into v_existing from public.payment_allocations where payment_id=target and invoice_id=v_id;
     v_fee:=hamid_private.business_money((x->>'amount')::numeric,p.currency);
     if v_existing is null or v_fee>v_existing then raise exception 'Release exceeds current allocation' using errcode='23514';end if;
     if v_fee=v_existing then delete from public.payment_allocations where payment_id=target and invoice_id=v_id;else update public.payment_allocations set amount=amount-v_fee where payment_id=target and invoice_id=v_id;end if;
    end loop;
   end if;
   if hamid_private.payment_remaining(target)<v_amount then raise exception 'Release sufficient allocations before recording this refund' using errcode='23514';end if;
   insert into public.payment_refunds(id,workspace_id,created_by,payment_id,amount,currency,date,reason,reference,is_reversal) values((p_command->>'newId')::uuid,p_workspace,auth.uid(),target,v_amount,p.currency,(p_command->>'date')::date,p_command->>'reason',coalesce(p_command->>'reference',''),(p_command->>'reverse')::boolean);
   if (p_command->>'reverse')::boolean then update public.payments set status='Reversed' where id=target;end if;
  end if;
 end if;
 receipt:=jsonb_build_object('saved',true,'id',target);insert into hamid_private.business_receipts(workspace_id,id,result) values(p_workspace,p_operation,receipt);return receipt;
end $$;
-- Scoped aggregates. Cash, pipeline, contract values and invoice balances are separate measures.
create function hamid_private.business_report(w uuid,f jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;from_date date:=coalesce(nullif(f->>'from','')::date,date_trunc('month',current_date)::date);to_date date:=coalesce(nullif(f->>'to','')::date,current_date);zone text:=coalesce((select timezone from public.business_settings where workspace_id=w),'Asia/Karachi');cid uuid:=(f->>'clientId')::uuid;pid uuid:=(f->>'projectId')::uuid;
begin
 if from_date>to_date or to_date-from_date>3660 then raise exception 'Choose a valid reporting period of at most ten years' using errcode='22023';end if;
 with currencies as(
 select currency from public.opportunities where workspace_id=w union select currency from public.commercial_documents where workspace_id=w union select currency from public.payments where workspace_id=w union select currency from public.business_expenses where workspace_id=w
 ), totals as(select c.currency,
 coalesce((select sum(amount) from public.opportunities where workspace_id=w and currency=c.currency and stage not in ('Won','Lost') and (cid is null or client_id=cid)),0) pipeline,
 coalesce((select sum(base_contract_value+coalesce((select sum(amount) from public.project_change_requests where project_id=p.id and status='Accepted'),0)) from public.projects p where p.workspace_id=w and p.contract_currency=c.currency and (cid is null or p.client_id=cid) and (pid is null or p.id=pid)),0) contracted,
 coalesce((select sum(case when kind='credit_note' then -grand_total else grand_total end) from public.commercial_documents where workspace_id=w and currency=c.currency and kind in ('invoice','credit_note') and status='Issued' and date between from_date and to_date and (cid is null or client_id=cid) and (pid is null or project_id=pid)),0) invoiced,
 coalesce((select sum(amount) from public.payments p where p.workspace_id=w and p.currency=c.currency and status in ('Confirmed','Reversed') and (received_at at time zone zone)::date between from_date and to_date and (cid is null or p.client_id=cid) and (pid is null or exists(select 1 from public.payment_allocations a join public.commercial_documents d on d.id=a.invoice_id where a.payment_id=p.id and d.project_id=pid))),0) received,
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
-- Extend the paginated reader, retaining the CRM reader and its validated filters.
alter function public.hamid_business_read(uuid,text,uuid,integer,text,jsonb,text) set schema hamid_private;
alter function hamid_private.hamid_business_read(uuid,text,uuid,integer,text,jsonb,text) rename to business_commercial_read;
create function public.hamid_business_read(p_workspace uuid,p_resource text,p_id uuid default null,p_page integer default 0,p_query text default '',p_filters jsonb default '{}',p_sort text default 'recent') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;v_rows jsonb;v_detail jsonb:='{}';t text;v_total integer;v_order text;v_row jsonb;v_out jsonb:='[]';v_balance numeric;v_refunds numeric;v_alloc numeric;
begin
 if not hamid_private.is_owner(p_workspace) then raise exception 'Business access denied' using errcode='42501';end if;
 if p_page is null or p_page not between 0 and 10000 or length(p_query)>180 or p_sort not in ('recent','name','amount') then raise exception 'Invalid list request' using errcode='22023';end if;
 if p_resource in ('payments','expenses','dashboard','revenue') then
  result:=hamid_private.business_commercial_read(p_workspace,'profiles',null,0,'','{}','recent');
  result:=result||jsonb_build_object('rows','[]'::jsonb,'total',0,'page',p_page,'next',null,'detail','{}'::jsonb);
  t:=case p_resource when 'payments' then 'payments' when 'expenses' then 'business_expenses' end;
  if t is not null then
   v_order:=case p_sort when 'name' then 'name,' when 'amount' then 'amount desc,' else '' end||'created_at desc,id';
   execute format('select count(*) from public.%I x where workspace_id=$1 and ($2::uuid is null or id=$2) and ($3='''' or lower(to_jsonb(x)::text) like ''%%''||lower($3)||''%%'') and ($4->>''clientId'' is null or client_id=($4->>''clientId'')::uuid) and ($4->>''currency'' is null or currency=$4->>''currency'') and ($4->>''status'' is null or status=$4->>''status'')',t) into v_total using p_workspace,p_id,p_query,p_filters;
   execute format('select coalesce(jsonb_agg(hamid_private.business_json(to_jsonb(q))),''[]''::jsonb) from (select * from public.%I x where workspace_id=$1 and ($2::uuid is null or id=$2) and ($3='''' or lower(to_jsonb(x)::text) like ''%%''||lower($3)||''%%'') and ($4->>''clientId'' is null or client_id=($4->>''clientId'')::uuid) and ($4->>''currency'' is null or currency=$4->>''currency'') and ($4->>''status'' is null or status=$4->>''status'') order by %s limit 50 offset $5) q',t,v_order) into v_rows using p_workspace,p_id,p_query,p_filters,p_page*50;
   result:=result||jsonb_build_object('rows',v_rows,'total',v_total,'next',case when v_total>(p_page+1)*50 then (p_page+1)::text end);
  else result:=result||jsonb_build_object('summary',hamid_private.business_report(p_workspace,p_filters));end if;
 else result:=hamid_private.business_commercial_read(p_workspace,p_resource,p_id,p_page,p_query,p_filters,p_sort);end if;
 if p_resource='invoices' then
  for v_row in select value from jsonb_array_elements(result->'rows') loop
   v_balance:=hamid_private.invoice_balance((v_row->>'id')::uuid);
   v_out:=v_out||jsonb_build_array(v_row||jsonb_build_object('balance',v_balance::text,'paymentState',case when v_row->>'status'<>'Issued' then v_row->>'status' when v_balance=0 then 'Settled' when v_balance<(v_row->>'grand_total')::numeric then 'Part paid / credited' else 'Unpaid' end,'overdue',v_balance>0 and (v_row->>'due_date')::date<(clock_timestamp() at time zone (result->'settings'->>'timezone'))::date));
  end loop;result:=jsonb_set(result,'{rows}',v_out);
 end if;
 if p_resource='payments' then
  for v_row in select value from jsonb_array_elements(result->'rows') loop
   select coalesce(sum(amount),0) into v_refunds from public.payment_refunds where payment_id=(v_row->>'id')::uuid;
   select coalesce(sum(amount),0) into v_alloc from public.payment_allocations where payment_id=(v_row->>'id')::uuid;
   v_out:=v_out||jsonb_build_array(v_row||jsonb_build_object('refunded',v_refunds::text,'allocated',v_alloc::text,'unapplied',case when v_row->>'status'='Confirmed' then ((v_row->>'amount')::numeric-v_refunds-v_alloc)::text else '0' end));
  end loop;result:=jsonb_set(result,'{rows}',v_out);
  if p_id is not null then
   v_detail:=jsonb_build_object('allocations',coalesce((select jsonb_agg(hamid_private.business_json(to_jsonb(a))) from public.payment_allocations a where payment_id=p_id and workspace_id=p_workspace),'[]'::jsonb),'refunds',coalesce((select jsonb_agg(hamid_private.business_json(to_jsonb(r)) order by created_at) from public.payment_refunds r where payment_id=p_id and workspace_id=p_workspace),'[]'::jsonb),'invoices',coalesce((select jsonb_agg(hamid_private.business_json(to_jsonb(d))||jsonb_build_object('balance',hamid_private.invoice_balance(d.id)::text)) from public.commercial_documents d join public.payments p on p.id=p_id and p.workspace_id=d.workspace_id and p.client_id=d.client_id and p.profile_id=d.profile_id and p.currency=d.currency where d.workspace_id=p_workspace and d.kind='invoice' and d.status='Issued'),'[]'::jsonb));result:=jsonb_set(result,'{detail}',v_detail);
  end if;
 end if;
 if p_resource='clients' and p_id is not null then result:=jsonb_set(result,'{summary}',hamid_private.business_report(p_workspace,jsonb_build_object('clientId',p_id,'from',current_date-3650,'to',current_date)));end if;
 return result;
end $$;
revoke all on all functions in schema hamid_private from public,anon,authenticated;grant execute on function hamid_private.is_owner(uuid) to authenticated;
revoke all on function public.hamid_business_read(uuid,text,uuid,integer,text,jsonb,text),public.hamid_business_command(uuid,bigint,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.hamid_business_read(uuid,text,uuid,integer,text,jsonb,text),public.hamid_business_command(uuid,bigint,uuid,jsonb) to authenticated;
commit;
