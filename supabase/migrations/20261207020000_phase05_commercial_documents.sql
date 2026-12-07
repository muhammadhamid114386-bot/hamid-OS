begin;
create table public.commercial_documents(
 id uuid primary key,workspace_id uuid not null references public.workspaces(id),created_by uuid not null references public.profiles(id),kind text not null check(kind in ('quote','invoice','credit_note')),
 name text not null default 'Untitled draft',profile_id uuid not null,client_id uuid not null,project_id uuid,lead_id uuid,source_id uuid,root_id uuid not null,version integer not null default 1 check(version>0),previous_id uuid,
 status text not null default 'Draft' check(status in ('Draft','Issued','Accepted','Rejected','Expired','Superseded','Voided')),document_number text,currency text not null,date date not null,due_date date,invoice_type text not null default 'Standard' check(invoice_type in ('Standard','Deposit','Milestone','Final','Retainer')),
 discount_rate numeric(9,6) not null default 0 check(discount_rate between 0 and 100),subtotal numeric(20,6) not null default 0,discount_total numeric(20,6) not null default 0,tax_total numeric(20,6) not null default 0,grand_total numeric(20,6) not null default 0 check(grand_total>=0 and grand_total<1000000000000),
 details jsonb not null default '{}',snapshot jsonb,issued_at timestamptz,accepted_at timestamptz,voided_at timestamptz,decision_reason text,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(id,workspace_id),unique(root_id,version),unique(profile_id,document_number),
 foreign key(profile_id,workspace_id) references public.business_profiles(id,workspace_id),foreign key(client_id,workspace_id) references public.clients(id,workspace_id),
 foreign key(project_id,workspace_id) references public.projects(id,workspace_id),foreign key(lead_id,workspace_id) references public.opportunities(id,workspace_id),foreign key(source_id,workspace_id) references public.commercial_documents(id,workspace_id),
 foreign key(root_id,workspace_id) references public.commercial_documents(id,workspace_id),foreign key(previous_id,workspace_id) references public.commercial_documents(id,workspace_id),
 check((status='Draft' and issued_at is null and document_number is null and snapshot is null) or (status<>'Draft' and issued_at is not null and document_number is not null and snapshot is not null)),
 check(kind='quote' or status in ('Draft','Issued','Voided')),check(due_date is null or due_date>=date)
);
create unique index quote_one_accepted_version on public.commercial_documents(root_id) where kind='quote' and status='Accepted';
create table public.commercial_items(
 id uuid primary key,workspace_id uuid not null references public.workspaces(id),created_by uuid not null references public.profiles(id),document_id uuid not null,service_id uuid,description text not null check(length(description) between 1 and 8000),quantity numeric(18,6) not null check(quantity>0 and quantity<=1000000),unit text not null check(length(unit) between 1 and 30),unit_price numeric(20,6) not null check(unit_price>=0),line_discount numeric(20,6) not null check(line_discount>=0),tax_rate numeric(9,6) not null check(tax_rate between 0 and 100),line_total numeric(20,6) not null,position integer not null check(position>=0),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(id,workspace_id),unique(document_id,position),foreign key(document_id,workspace_id) references public.commercial_documents(id,workspace_id),foreign key(service_id,workspace_id) references public.service_catalog(id,workspace_id)
);
create table hamid_private.document_sequences(workspace_id uuid not null references public.workspaces(id),profile_id uuid not null,kind text not null,year integer not null,next_value bigint not null check(next_value>0),primary key(workspace_id,profile_id,kind,year));
alter table public.projects add column kind text not null default 'personal' check(kind in ('personal','internal','client','team'));
alter table public.projects add column client_id uuid;
alter table public.projects add column quote_id uuid;
alter table public.projects add column contract_currency text;
alter table public.projects add column base_contract_value numeric(20,6);
alter table public.projects add constraint project_client_scope foreign key(client_id,workspace_id) references public.clients(id,workspace_id);
alter table public.projects add constraint project_quote_scope foreign key(quote_id,workspace_id) references public.commercial_documents(id,workspace_id);
alter table public.projects add constraint client_project_has_client check((kind='client')=(client_id is not null));
create unique index project_one_quote on public.projects(quote_id) where quote_id is not null;
create table public.project_change_requests(
 id uuid primary key,workspace_id uuid not null references public.workspaces(id),created_by uuid not null references public.profiles(id),project_id uuid not null,name text not null check(length(name) between 1 and 180),
 status text not null default 'Draft' check(status in ('Draft','Proposed','Accepted','Rejected')),currency text not null,amount numeric(20,6) not null check(amount>=0),estimated_minutes integer not null default 0 check(estimated_minutes between 0 and 100000),deadline date,details jsonb not null default '{}',approved_at timestamptz,approval_reason text,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(id,workspace_id),foreign key(project_id,workspace_id) references public.projects(id,workspace_id)
);
do $$declare t text;begin foreach t in array array['commercial_documents','commercial_items','project_change_requests'] loop
 execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select on public.%I to authenticated',t);
 execute format('create policy business_owner_read on public.%I for select to authenticated using(hamid_private.is_owner(workspace_id))',t);
 execute format('create index %I on public.%I(workspace_id,created_at desc,id)',t||'_workspace_index',t);execute format('create index %I on public.%I(created_by)',t||'_creator_index',t);
 execute format('create trigger business_prepare before insert or update on public.%I for each row execute function hamid_private.business_prepare()',t);execute format('create trigger business_change after insert or update or delete on public.%I for each row execute function hamid_private.business_change()',t);
end loop;end $$;
create index commercial_client on public.commercial_documents(client_id,workspace_id,status);
create index commercial_profile on public.commercial_documents(profile_id,workspace_id);
create index commercial_project on public.commercial_documents(project_id,workspace_id);
create index commercial_source on public.commercial_documents(source_id,workspace_id);
create index commercial_previous on public.commercial_documents(previous_id,workspace_id);
create index commercial_lead on public.commercial_documents(lead_id,workspace_id);
create index commercial_due on public.commercial_documents(workspace_id,kind,due_date,status);
create index items_document on public.commercial_items(document_id,workspace_id,position);
create index items_service on public.commercial_items(service_id,workspace_id);
create index changes_project on public.project_change_requests(project_id,workspace_id,status);
create index projects_client on public.projects(client_id,workspace_id) where client_id is not null;
create function hamid_private.calculate_commercial(c text,items jsonb,rate numeric) returns jsonb language plpgsql immutable set search_path='' as $$
declare x jsonb;units integer:=hamid_private.currency_units(c);gross numeric;discount numeric;invoice_discount numeric;net numeric;tax numeric;total numeric;subtotal numeric:=0;discounts numeric:=0;taxes numeric:=0;grand numeric:=0;output jsonb:='[]';
begin
 if rate is null or rate<0 or rate>100 or jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items) not between 1 and 100 then raise exception 'Invalid document inputs' using errcode='22023';end if;
 for x in select value from jsonb_array_elements(items) loop
  if length(coalesce(x->>'description','')) not between 1 and 8000 or length(coalesce(x->>'unit','')) not between 1 and 30 or coalesce((x->>'quantity')::numeric,0)<=0 or (x->>'quantity')::numeric>1000000 or coalesce((x->>'unitPrice')::numeric,-1)<0 or coalesce((x->>'taxRate')::numeric,-1) not between 0 and 100 then raise exception 'Invalid line item' using errcode='22023';end if;
  if scale((x->>'quantity')::numeric)>6 or scale((x->>'unitPrice')::numeric)>6 or scale((x->>'taxRate')::numeric)>6 or scale(rate)>6 then raise exception 'Use at most six decimal places for pricing inputs' using errcode='22023';end if;
  gross:=round((x->>'quantity')::numeric*(x->>'unitPrice')::numeric,units);discount:=hamid_private.business_money((x->>'lineDiscount')::numeric,c,true);
  if discount>gross then raise exception 'Line discount exceeds subtotal' using errcode='22023';end if;
  invoice_discount:=round((gross-discount)*rate/100,units);net:=gross-discount-invoice_discount;tax:=round(net*(x->>'taxRate')::numeric/100,units);total:=net+tax;
  perform hamid_private.business_money(total,c,true);
  output:=output||jsonb_build_array(x||jsonb_build_object('gross',gross::text,'discount',(discount+invoice_discount)::text,'net',net::text,'tax',tax::text,'total',total::text));
  subtotal:=subtotal+gross;discounts:=discounts+discount+invoice_discount;taxes:=taxes+tax;grand:=grand+total;
 end loop;
 perform hamid_private.business_money(grand,c,true);
 return jsonb_build_object('currency',c,'items',output,'subtotal',subtotal::text,'discountTotal',discounts::text,'taxTotal',taxes::text,'grandTotal',grand::text);
end $$;
create function hamid_private.document_immutable() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='DELETE' then raise exception 'Commercial history cannot be deleted' using errcode='23514';end if;
 if old.status<>'Draft' and (to_jsonb(new)-array['status','accepted_at','voided_at','updated_at','decision_reason']) is distinct from (to_jsonb(old)-array['status','accepted_at','voided_at','updated_at','decision_reason']) then raise exception 'Issued commercial snapshot is immutable' using errcode='23514';end if;return new;
end $$;
create trigger document_immutable before update or delete on public.commercial_documents for each row execute function hamid_private.document_immutable();
create function hamid_private.item_immutable() returns trigger language plpgsql security definer set search_path='' as $$
declare doc uuid:=case when tg_op='DELETE' then old.document_id else new.document_id end;
begin if not exists(select 1 from public.commercial_documents where id=doc and status='Draft') then raise exception 'Issued line items are immutable' using errcode='23514';end if;return case when tg_op='DELETE' then old else new end;end $$;
create trigger item_immutable before insert or update or delete on public.commercial_items for each row execute function hamid_private.item_immutable();
create function hamid_private.project_business_link() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.client_id is not null and not exists(select 1 from public.clients where id=new.client_id and workspace_id=new.workspace_id) then raise exception 'Project client outside workspace' using errcode='23503';end if;
 if new.quote_id is not null and not exists(select 1 from public.commercial_documents where id=new.quote_id and kind='quote' and workspace_id=new.workspace_id and client_id=new.client_id and status in ('Accepted','Superseded') and currency=new.contract_currency) then raise exception 'Project quote not authorized' using errcode='23503';end if;
 if new.contract_currency is not null then perform hamid_private.business_money(new.base_contract_value,new.contract_currency,true);end if;return new;
end $$;
create trigger project_business_link before insert or update on public.projects for each row execute function hamid_private.project_business_link();
create function hamid_private.invoice_balance(target uuid) returns numeric language sql stable security definer set search_path='' as $$
 select case when d.status='Issued' then d.grand_total-coalesce((select sum(grand_total) from public.commercial_documents where kind='credit_note' and source_id=d.id and status='Issued'),0) else 0 end from public.commercial_documents d where d.id=target and d.kind='invoice';
$$;
alter function public.hamid_business_command(uuid,bigint,uuid,jsonb) set schema hamid_private;
alter function hamid_private.hamid_business_command(uuid,bigint,uuid,jsonb) rename to business_crm_command;
revoke all on function hamid_private.business_crm_command(uuid,bigint,uuid,jsonb) from public,anon,authenticated;
create function public.hamid_business_command(p_workspace uuid,p_revision bigint,p_operation uuid,p_command jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare cmd text:=p_command->>'action';receipt jsonb;r jsonb:=p_command->'record';target uuid:=(p_command->'record'->>'id')::uuid;doc public.commercial_documents;source public.commercial_documents;profile public.business_profiles;client public.clients;calc jsonb;x jsonb;seq bigint;number text;v_year integer;item_position integer;project public.projects;change public.project_change_requests;mid uuid;remaining_value numeric;today date;
begin
 if cmd not in ('save_draft','document_transition','revise_document','quote_project','link_project','save_change','change_transition') then return hamid_private.business_crm_command(p_workspace,p_revision,p_operation,p_command);end if;
 receipt:=hamid_private.business_begin(p_workspace,p_revision,p_operation);if receipt is not null then return receipt;end if;
 select (clock_timestamp() at time zone timezone)::date into today from public.business_settings where workspace_id=p_workspace;
 if cmd='save_draft' then
  perform hamid_private.business_ref('business_profiles',(r->>'profileId')::uuid,p_workspace);perform hamid_private.business_ref('clients',(r->>'clientId')::uuid,p_workspace);perform hamid_private.business_ref('projects',(r->>'projectId')::uuid,p_workspace);perform hamid_private.business_ref('opportunities',(r->>'leadId')::uuid,p_workspace);perform hamid_private.business_ref('commercial_documents',(r->>'sourceId')::uuid,p_workspace);
  select * into doc from public.commercial_documents where id=target;
  if found and (doc.workspace_id<>p_workspace or doc.status<>'Draft' or doc.kind<>r->>'kind') then raise exception 'Only an authorized draft can be edited' using errcode='42501';end if;
  if not exists(select 1 from public.business_profiles where id=(r->>'profileId')::uuid and active) or not exists(select 1 from public.clients where id=(r->>'clientId')::uuid and status<>'Archived') then raise exception 'Sender or client is inactive' using errcode='23514';end if;
  if r->>'projectId' is not null and not exists(select 1 from public.projects where id=(r->>'projectId')::uuid and workspace_id=p_workspace and kind='client' and client_id=(r->>'clientId')::uuid and archived_at is null) then raise exception 'Project is not linked to this client' using errcode='23503';end if;
  if r->>'sourceId' is not null then
   select * into source from public.commercial_documents where id=(r->>'sourceId')::uuid;
   if source.client_id<>(r->>'clientId')::uuid or source.profile_id<>(r->>'profileId')::uuid or source.currency<>r->>'currency' then raise exception 'Source document client, issuer and currency must match' using errcode='23503';end if;
   if (r->>'kind'='invoice' and (source.kind<>'quote' or source.status not in ('Accepted','Superseded'))) or (r->>'kind'='credit_note' and (source.kind<>'invoice' or source.status<>'Issued')) then raise exception 'Source document is not eligible' using errcode='23514';end if;
   if r->>'kind'='invoice' and r->>'projectId' is not null and not exists(select 1 from public.projects p join public.commercial_documents q on q.id=p.quote_id where p.id=(r->>'projectId')::uuid and q.root_id=source.root_id) then raise exception 'Source quote does not match this delivery project' using errcode='23503';end if;
  elsif r->>'kind'='credit_note' then raise exception 'Credit note needs an issued invoice' using errcode='23514';end if;
  calc:=hamid_private.calculate_commercial(r->>'currency',r->'items',(r->>'discountRate')::numeric);
  for x in select value from jsonb_array_elements(r->'items') loop perform hamid_private.business_ref('service_catalog',(x->>'serviceId')::uuid,p_workspace);end loop;
  insert into public.commercial_documents(id,workspace_id,created_by,kind,name,profile_id,client_id,project_id,lead_id,source_id,root_id,currency,date,due_date,discount_rate,subtotal,discount_total,tax_total,grand_total,details,invoice_type)
  values(target,p_workspace,auth.uid(),r->>'kind',initcap(r->>'kind')||' draft',(r->>'profileId')::uuid,(r->>'clientId')::uuid,(r->>'projectId')::uuid,(r->>'leadId')::uuid,(r->>'sourceId')::uuid,target,r->>'currency',(r->>'date')::date,nullif(r->>'dueDate','')::date,(r->>'discountRate')::numeric,(calc->>'subtotal')::numeric,(calc->>'discountTotal')::numeric,(calc->>'taxTotal')::numeric,(calc->>'grandTotal')::numeric,r->'details',r->>'invoiceType')
  on conflict(id) do update set profile_id=excluded.profile_id,client_id=excluded.client_id,project_id=excluded.project_id,lead_id=excluded.lead_id,source_id=excluded.source_id,currency=excluded.currency,date=excluded.date,due_date=excluded.due_date,discount_rate=excluded.discount_rate,subtotal=excluded.subtotal,discount_total=excluded.discount_total,tax_total=excluded.tax_total,grand_total=excluded.grand_total,details=excluded.details,invoice_type=excluded.invoice_type;
  delete from public.commercial_items where document_id=target;item_position:=0;
  for x in select value from jsonb_array_elements(calc->'items') loop
   insert into public.commercial_items(id,workspace_id,created_by,document_id,service_id,description,quantity,unit,unit_price,line_discount,tax_rate,line_total,position) values((x->>'id')::uuid,p_workspace,auth.uid(),target,(x->>'serviceId')::uuid,x->>'description',(x->>'quantity')::numeric,x->>'unit',(x->>'unitPrice')::numeric,(x->>'lineDiscount')::numeric,(x->>'taxRate')::numeric,(x->>'total')::numeric,item_position);item_position:=item_position+1;
  end loop;
 elsif cmd='document_transition' then
  target:=(p_command->>'id')::uuid;select * into doc from public.commercial_documents where id=target and workspace_id=p_workspace for update;if not found then raise exception 'Document unavailable' using errcode='42501';end if;
  if p_command->'confirmed' is distinct from 'true'::jsonb then raise exception 'Explicit document approval required' using errcode='22023';end if;
  if p_command->>'status'='Issued' and doc.status='Draft' then
   select * into profile from public.business_profiles where id=doc.profile_id and workspace_id=p_workspace;select * into client from public.clients where id=doc.client_id and workspace_id=p_workspace;
   if not profile.active or client.status='Archived' or coalesce(profile.details->>'email','')='' or coalesce(profile.details->>'address','')='' then raise exception 'Add genuine sender email and billing address before issuing' using errcode='23514';end if;
   if doc.kind='credit_note' and doc.grand_total>hamid_private.invoice_balance(doc.source_id) then raise exception 'Credit exceeds invoice outstanding balance' using errcode='23514';end if;
   if doc.kind='invoice' and doc.source_id is not null then
    select * into source from public.commercial_documents where id=doc.source_id;
    select coalesce((select grand_total from public.commercial_documents where root_id=source.root_id and status='Accepted'),source.grand_total)+coalesce((select sum(amount) from public.project_change_requests where project_id=doc.project_id and status='Accepted' and currency=doc.currency),0)-coalesce((select sum(d.grand_total-coalesce((select sum(c.grand_total) from public.commercial_documents c where c.source_id=d.id and c.kind='credit_note' and c.status='Issued'),0)) from public.commercial_documents d where d.kind='invoice' and d.source_id in(select id from public.commercial_documents where root_id=source.root_id) and d.status='Issued'),0) into remaining_value;
    if doc.grand_total>remaining_value then raise exception 'Invoice exceeds remaining accepted quote and amendments' using errcode='23514';end if;
   end if;
   v_year:=extract(year from doc.date)::integer;
   insert into hamid_private.document_sequences(workspace_id,profile_id,kind,year,next_value) values(p_workspace,doc.profile_id,doc.kind,v_year,1) on conflict(workspace_id,profile_id,kind,year) do update set next_value=hamid_private.document_sequences.next_value+1 returning next_value into seq;
   number:=profile.prefix||'-'||case doc.kind when 'quote' then 'Q' when 'invoice' then 'INV' else 'CN' end||'-'||v_year||'-'||lpad(seq::text,5,'0');
   select jsonb_agg(jsonb_build_object('id',i.id,'serviceId',i.service_id,'description',i.description,'quantity',i.quantity::text,'unit',i.unit,'unitPrice',i.unit_price::text,'lineDiscount',i.line_discount::text,'taxRate',i.tax_rate::text) order by i.position) into x from public.commercial_items i where document_id=doc.id;
   calc:=hamid_private.calculate_commercial(doc.currency,x,doc.discount_rate);
   update public.commercial_documents set status='Issued',document_number=number,name=number,issued_at=clock_timestamp(),snapshot=jsonb_build_object('number',number,'kind',doc.kind,'date',doc.date,'dueDate',doc.due_date,'currency',doc.currency,'invoiceType',doc.invoice_type,'sender',jsonb_build_object('id',profile.id,'name',profile.name,'details',profile.details),'client',jsonb_build_object('id',client.id,'name',client.name,'details',client.details),'details',doc.details,'calculation',calc) where id=target;
  elsif doc.kind='quote' and p_command->>'status' in ('Accepted','Rejected','Expired') and doc.status='Issued' then
   if p_command->>'status'='Accepted' and doc.due_date<today then raise exception 'Expired quote cannot be accepted; revise it first' using errcode='23514';end if;
   if p_command->>'status'='Accepted' and length(btrim(coalesce(p_command->>'reason','')))=0 then raise exception 'Record the internal acceptance evidence' using errcode='22023';end if;
   if p_command->>'status'='Accepted' then update public.commercial_documents set status='Superseded',decision_reason='Replaced by accepted revision '||doc.version where root_id=doc.root_id and status='Accepted';end if;
   update public.commercial_documents set status=p_command->>'status',accepted_at=case when p_command->>'status'='Accepted' then clock_timestamp() end,decision_reason=p_command->>'reason' where id=target;
  elsif p_command->>'status'='Voided' and doc.kind='invoice' and doc.status='Issued' then
   if length(btrim(coalesce(p_command->>'reason','')))=0 or exists(select 1 from public.commercial_documents where source_id=doc.id and kind='credit_note' and status='Issued') then raise exception 'Enter a reason; invoices with issued credits cannot be voided' using errcode='23514';end if;
   update public.commercial_documents set status='Voided',voided_at=clock_timestamp(),decision_reason=p_command->>'reason' where id=target;
  else raise exception 'Invalid document state transition' using errcode='23514';end if;
 elsif cmd='revise_document' then
  select * into doc from public.commercial_documents where id=(p_command->>'id')::uuid and workspace_id=p_workspace and kind='quote';if not found or doc.status='Draft' then raise exception 'Choose an issued quote to revise' using errcode='23514';end if;
  target:=(p_command->>'newId')::uuid;
  insert into public.commercial_documents(id,workspace_id,created_by,kind,name,profile_id,client_id,project_id,lead_id,source_id,root_id,version,previous_id,currency,date,due_date,discount_rate,subtotal,discount_total,tax_total,grand_total,details,invoice_type)
  values(target,p_workspace,auth.uid(),'quote','Quote revision draft',doc.profile_id,doc.client_id,doc.project_id,doc.lead_id,doc.source_id,doc.root_id,(select max(version)+1 from public.commercial_documents where root_id=doc.root_id),doc.id,doc.currency,today,greatest(doc.due_date,today),doc.discount_rate,doc.subtotal,doc.discount_total,doc.tax_total,doc.grand_total,doc.details,doc.invoice_type);
  insert into public.commercial_items(id,workspace_id,created_by,document_id,service_id,description,quantity,unit,unit_price,line_discount,tax_rate,line_total,position) select gen_random_uuid(),p_workspace,auth.uid(),target,service_id,description,quantity,unit,unit_price,line_discount,tax_rate,line_total,position from public.commercial_items where document_id=doc.id;
 elsif cmd='quote_project' then
  select * into doc from public.commercial_documents where id=(p_command->>'id')::uuid and workspace_id=p_workspace and kind='quote' and status='Accepted' for update;if not found then raise exception 'An accepted quote is required' using errcode='23514';end if;
  select * into project from public.projects where quote_id=doc.id and workspace_id=p_workspace;
  if found then target:=project.id;else
   target:=(p_command->>'projectId')::uuid;
   insert into public.projects(id,workspace_id,created_by,name,description,category,kind,client_id,quote_id,contract_currency,base_contract_value,target_date)
   values(target,p_workspace,auth.uid(),p_command->>'name',coalesce(doc.details->>'scope',''),'Client work','client',doc.client_id,doc.id,doc.currency,doc.grand_total,nullif(p_command->>'target','')::date);
   item_position:=0;for x in select value from jsonb_array_elements(coalesce(p_command->'milestones','[]')) loop insert into public.project_milestones(workspace_id,project_id,title,position) values(p_workspace,target,x#>>'{}',item_position);item_position:=item_position+1;end loop;
  end if;
 elsif cmd='link_project' then
  target:=(p_command->>'id')::uuid;perform hamid_private.business_ref('projects',target,p_workspace);perform hamid_private.business_ref('clients',(p_command->>'clientId')::uuid,p_workspace);perform hamid_private.business_money((p_command->>'amount')::numeric,p_command->>'currency',true);
  if exists(select 1 from public.projects where id=target and quote_id is not null) then raise exception 'Accepted-quote project value changes require an amendment' using errcode='23514';end if;
  if p_command->>'kind' not in ('personal','internal','client') or ((p_command->>'kind'='client') is distinct from (p_command->>'clientId' is not null)) then raise exception 'Client projects require a client' using errcode='23514';end if;
  update public.projects set kind=p_command->>'kind',client_id=(p_command->>'clientId')::uuid,contract_currency=case when p_command->>'kind'='personal' then null else p_command->>'currency' end,base_contract_value=case when p_command->>'kind'='personal' then null else (p_command->>'amount')::numeric end where id=target;
  update public.business_settings set revision=revision+1 where workspace_id=p_workspace;
  insert into public.financial_audit_events(workspace_id,actor_id,entity_type,entity_id,action,metadata) values(p_workspace,auth.uid(),'projects',target,'linked',jsonb_build_object('kind',p_command->>'kind','clientId',p_command->>'clientId'));
 elsif cmd='save_change' then
  perform hamid_private.business_ref('projects',(r->>'projectId')::uuid,p_workspace);perform hamid_private.business_money((r->>'amount')::numeric,r->>'currency',true);
  select * into project from public.projects where id=(r->>'projectId')::uuid and kind='client' and contract_currency=r->>'currency';if not found then raise exception 'Change currency must match the client project' using errcode='23514';end if;
  if exists(select 1 from public.project_change_requests where id=target and (workspace_id<>p_workspace or status<>'Draft')) then raise exception 'Only a draft change request is editable' using errcode='23514';end if;
  insert into public.project_change_requests(id,workspace_id,created_by,project_id,name,currency,amount,estimated_minutes,deadline,details) values(target,p_workspace,auth.uid(),project.id,r->>'name',r->>'currency',(r->>'amount')::numeric,(r->>'minutes')::integer,nullif(r->>'deadline','')::date,r->'details') on conflict(id) do update set name=excluded.name,amount=excluded.amount,estimated_minutes=excluded.estimated_minutes,deadline=excluded.deadline,details=excluded.details;
 elsif cmd='change_transition' then
  target:=(p_command->>'id')::uuid;select * into change from public.project_change_requests where id=target and workspace_id=p_workspace for update;if not found or p_command->'confirmed' is distinct from 'true'::jsonb or length(btrim(coalesce(p_command->>'reason','')))=0 then raise exception 'Change approval required' using errcode='23514';end if;
  if not ((change.status='Draft' and p_command->>'status'='Proposed') or (change.status='Proposed' and p_command->>'status' in ('Accepted','Rejected'))) then raise exception 'Invalid scope-change transition' using errcode='23514';end if;
  update public.project_change_requests set status=p_command->>'status',approval_reason=p_command->>'reason',approved_at=case when p_command->>'status'='Accepted' then clock_timestamp() end where id=target;
  if p_command->>'status'='Accepted' then
   for x in select value from jsonb_array_elements(coalesce(p_command->'tasks','[]')) loop insert into public.tasks(workspace_id,created_by,project_id,title,category) values(p_workspace,auth.uid(),change.project_id,x#>>'{}','Client work');end loop;
   if change.deadline is not null then update public.projects set target_date=greatest(coalesce(target_date,change.deadline),change.deadline) where id=change.project_id;end if;
  end if;
 end if;
 receipt:=jsonb_build_object('saved',true,'id',target);insert into hamid_private.business_receipts(workspace_id,id,result) values(p_workspace,p_operation,receipt);return receipt;
end $$;
revoke all on all functions in schema hamid_private from public,anon,authenticated;grant execute on function hamid_private.is_owner(uuid) to authenticated;
revoke all on hamid_private.document_sequences from public,anon,authenticated;
revoke all on function public.hamid_business_command(uuid,bigint,uuid,jsonb) from public,anon,authenticated;grant execute on function public.hamid_business_command(uuid,bigint,uuid,jsonb) to authenticated;
-- Commercial read extension
create or replace function public.hamid_business_read(p_workspace uuid,p_resource text,p_id uuid default null,p_page integer default 0,p_query text default '',p_filters jsonb default '{}',p_sort text default 'recent') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare t text;rows jsonb;detail jsonb:='{}';summary jsonb:='{}';rev bigint;is_enabled boolean;total integer;ordering text;where_sql text;
begin
 if not hamid_private.is_owner(p_workspace) then raise exception 'Business access denied' using errcode='42501';end if;
 if p_page is null or p_page not between 0 and 10000 or length(p_query)>180 or p_sort not in ('recent','name','amount') then raise exception 'Invalid list request' using errcode='22023';end if;
 select revision,enabled into rev,is_enabled from public.business_settings where workspace_id=p_workspace;
 t:=case p_resource when 'profiles' then 'business_profiles' when 'clients' then 'clients' when 'contacts' then 'client_contacts' when 'services' then 'service_catalog' when 'leads' then 'opportunities' when 'activity' then 'financial_audit_events' when 'quotes' then 'commercial_documents' when 'invoices' then 'commercial_documents' when 'credits' then 'commercial_documents' when 'projects' then 'projects' when 'changes' then 'project_change_requests' else null end;
 if t is null then raise exception 'Unknown business resource' using errcode='22023';end if;
 if p_resource in ('quotes','invoices','credits') then p_filters:=p_filters||jsonb_build_object('kind',case p_resource when 'quotes' then 'quote' when 'invoices' then 'invoice' else 'credit_note' end);end if;
 ordering:=case p_sort when 'name' then 'coalesce(to_jsonb(x)->>''name'','''') asc,' when 'amount' then 'coalesce((to_jsonb(x)->>''amount'')::numeric,0) desc,' else '' end||'created_at desc,id';
 where_sql:=' workspace_id=$1 and ($2::uuid is null or id=$2) and ($3='''' or lower(to_jsonb(x)::text) like ''%''||lower($3)||''%'') and ($4->>''stage'' is null or to_jsonb(x)->>''stage''=$4->>''stage'') and ($4->>''status'' is null or to_jsonb(x)->>''status''=$4->>''status'') and ($4->>''country'' is null or to_jsonb(x)->''details''->>''country''=$4->>''country'') and ($4->>''source'' is null or to_jsonb(x)->''details''->>''source''=$4->>''source'') and ($4->>''category'' is null or coalesce(to_jsonb(x)->>''category'',to_jsonb(x)->''details''->>''category'')=$4->>''category'') and ($4->>''clientId'' is null or to_jsonb(x)->>''client_id''=$4->>''clientId'') and ($4->>''kind'' is null or to_jsonb(x)->>''kind''=$4->>''kind'') and ($4->>''currency'' is null or to_jsonb(x)->>''currency''=$4->>''currency'') and ($4->>''serviceId'' is null or (to_jsonb(x)->''details''->''serviceIds'') @> to_jsonb(array[$4->>''serviceId''])) and ($4->>''minValue'' is null or (to_jsonb(x)->>''amount'')::numeric>=($4->>''minValue'')::numeric) and ($4->>''maxValue'' is null or (to_jsonb(x)->>''amount'')::numeric<=($4->>''maxValue'')::numeric) and ($4->>''createdFrom'' is null or created_at>=($4->>''createdFrom'')::date) and ($4->>''createdTo'' is null or created_at<($4->>''createdTo'')::date+1) and (coalesce(($4->>''followUpDue'')::boolean,false)=false or ((to_jsonb(x)->>''follow_up_at'')::timestamptz<=clock_timestamp() and to_jsonb(x)->>''stage'' not in (''Won'',''Lost'')))';
 execute format('select count(*) from public.%I x where %s',t,where_sql) into total using p_workspace,p_id,p_query,p_filters;
 execute format('select coalesce(jsonb_agg(hamid_private.business_json(to_jsonb(q))),''[]''::jsonb) from (select * from public.%I x where %s order by %s limit 50 offset $5) q',t,where_sql,ordering) into rows using p_workspace,p_id,p_query,p_filters,p_page*50;
 if p_id is not null and p_resource='leads' then detail:=jsonb_build_object('interactions',coalesce((select jsonb_agg(to_jsonb(a) order by occurred_at desc) from (select * from public.crm_activities where lead_id=p_id and workspace_id=p_workspace order by occurred_at desc limit 30) a),'[]'::jsonb),'duplicates',coalesce((select jsonb_agg(to_jsonb(c)) from public.clients c join public.opportunities l on l.id=p_id and l.workspace_id=c.workspace_id where c.workspace_id=p_workspace and ((coalesce(l.details->>'email','')<>'' and lower(c.details->>'email')=lower(l.details->>'email')) or lower(c.name)=lower(l.name))),'[]'::jsonb));end if;
 if p_id is not null and p_resource='clients' then detail:=jsonb_build_object('contacts',coalesce((select jsonb_agg(to_jsonb(c)) from public.client_contacts c where client_id=p_id and workspace_id=p_workspace),'[]'::jsonb),'interactions',coalesce((select jsonb_agg(to_jsonb(a) order by occurred_at desc) from (select a.* from public.crm_activities a where a.workspace_id=p_workspace and (a.client_id=p_id or a.lead_id in(select id from public.opportunities where client_id=p_id and workspace_id=p_workspace)) order by occurred_at desc limit 30) a),'[]'::jsonb));end if;
 if p_id is not null and p_resource in ('quotes','invoices','credits') then
detail:=jsonb_build_object('items',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'serviceId',i.service_id,'description',i.description,'quantity',i.quantity::text,'unit',i.unit,'unitPrice',i.unit_price::text,'lineDiscount',i.line_discount::text,'taxRate',i.tax_rate::text) order by i.position) from public.commercial_items i where i.document_id=p_id and i.workspace_id=p_workspace),'[]'::jsonb),'revisions',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'name',d.name,'version',d.version,'status',d.status) order by d.version) from public.commercial_documents d join public.commercial_documents current on current.id=p_id where d.root_id=current.root_id and d.workspace_id=p_workspace),'[]'::jsonb),'linkedProject',(select id from public.projects where quote_id=p_id and workspace_id=p_workspace));
end if;
if p_id is not null and p_resource='projects' then
detail:=jsonb_build_object('milestones',coalesce((select jsonb_agg(to_jsonb(m) order by position) from public.project_milestones m where project_id=p_id and workspace_id=p_workspace),'[]'::jsonb),'tasks',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,title,status,due_date from public.tasks where project_id=p_id and workspace_id=p_workspace order by created_at desc limit 100) t),'[]'::jsonb),'changes',coalesce((select jsonb_agg(hamid_private.business_json(to_jsonb(c)) order by created_at desc) from public.project_change_requests c where project_id=p_id and workspace_id=p_workspace),'[]'::jsonb));
end if;
return jsonb_build_object('revision',coalesce(rev,0),'enabled',coalesce(is_enabled,true),'rows',rows,'total',total,'page',p_page,'next',case when total>(p_page+1)*50 then (p_page+1)::text end,'settings',coalesce((select jsonb_build_object('currency',currency,'timezone',timezone) from public.business_settings where workspace_id=p_workspace),'{"currency":"USD","timezone":"Asia/Karachi"}'),'summary',summary,'detail',detail,'options',jsonb_build_object('profiles',coalesce((select jsonb_agg(hamid_private.business_json(to_jsonb(x))) from (select * from public.business_profiles where workspace_id=p_workspace order by name limit 100) x),'[]'::jsonb),'clients',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,name,status,details from public.clients where workspace_id=p_workspace order by name limit 200) x),'[]'::jsonb),'services',coalesce((select jsonb_agg(hamid_private.business_json(to_jsonb(x))) from (select * from public.service_catalog where workspace_id=p_workspace order by name limit 200) x),'[]'::jsonb),'projects',coalesce((select jsonb_agg(hamid_private.business_json(to_jsonb(x))) from (select id,name,kind,client_id,quote_id,contract_currency,base_contract_value from public.projects where workspace_id=p_workspace and archived_at is null order by name limit 200) x),'[]'::jsonb)));
end $$;
commit;
