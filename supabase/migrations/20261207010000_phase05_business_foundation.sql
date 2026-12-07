begin;
create table public.business_settings(workspace_id uuid primary key references public.workspaces(id),revision bigint not null default 0,currency text not null default 'USD',timezone text not null default 'Asia/Karachi',enabled boolean not null default true,updated_at timestamptz not null default now());
create table hamid_private.business_receipts(workspace_id uuid not null references public.workspaces(id),id uuid not null,result jsonb not null,created_at timestamptz not null default now(),primary key(workspace_id,id));
create table public.financial_audit_events(id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id),actor_id uuid references public.profiles(id),entity_type text not null,entity_id uuid,action text not null,metadata jsonb not null default '{}',created_at timestamptz not null default clock_timestamp());
create index business_audit_workspace on public.financial_audit_events(workspace_id,created_at desc,id);
create index business_audit_actor on public.financial_audit_events(actor_id);
create table public.business_profiles(id uuid primary key,workspace_id uuid not null references public.workspaces(id),created_by uuid not null references public.profiles(id),name text not null check(length(btrim(name)) between 1 and 120),currency text not null,prefix text not null check(prefix ~ '^[A-Z][A-Z0-9-]{0,14}$'),active boolean not null default true,details jsonb not null default '{}',created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(id,workspace_id));
create table public.clients(id uuid primary key,workspace_id uuid not null references public.workspaces(id),created_by uuid not null references public.profiles(id),name text not null check(length(btrim(name)) between 1 and 180),kind text not null check(kind in ('Company','Person')),status text not null check(status in ('Active','On hold','Archived')),details jsonb not null default '{}',created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(id,workspace_id));
create unique index client_email_identity on public.clients(workspace_id,lower(btrim(details->>'email'))) where coalesce(btrim(details->>'email'),'')<>'';
create table public.client_contacts(id uuid primary key,workspace_id uuid not null references public.workspaces(id),created_by uuid not null references public.profiles(id),client_id uuid not null,name text not null check(length(btrim(name)) between 1 and 180),details jsonb not null default '{}',created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(id,workspace_id),foreign key(client_id,workspace_id) references public.clients(id,workspace_id));
create table public.service_catalog(id uuid primary key,workspace_id uuid not null references public.workspaces(id),created_by uuid not null references public.profiles(id),name text not null check(length(btrim(name)) between 1 and 180),category text not null check(length(category) between 1 and 100),billing_model text not null check(billing_model in ('Fixed price','Hourly','Milestone-based','Monthly retainer','Annual retainer','Custom')),currency text not null,amount numeric(20,6) check(amount>=0 and amount<1000000000000),active boolean not null default true,details jsonb not null default '{}',created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(id,workspace_id));
create table public.opportunities(id uuid primary key,workspace_id uuid not null references public.workspaces(id),created_by uuid not null references public.profiles(id),name text not null check(length(btrim(name)) between 1 and 180),stage text not null check(stage in ('New Lead','Contacted','Qualified','Proposal Sent','Negotiation','Won','Lost')),currency text not null,amount numeric(20,6) not null default 0 check(amount>=0 and amount<1000000000000),priority text not null default 'Medium' check(priority in ('High','Medium','Low')),follow_up_at timestamptz,last_interaction_at timestamptz,client_id uuid,converted_at timestamptz,lost_at timestamptz,details jsonb not null default '{}',created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(id,workspace_id),foreign key(client_id,workspace_id) references public.clients(id,workspace_id),check(stage<>'Lost' or coalesce(length(btrim(details->>'lostReason')),0)>0));
create table public.crm_activities(id uuid primary key,workspace_id uuid not null references public.workspaces(id),created_by uuid not null references public.profiles(id),lead_id uuid,client_id uuid,name text not null check(length(name) between 1 and 4000),type text not null check(type in ('WhatsApp','Email','Call','Meeting','LinkedIn','Proposal','Internal note','Follow-up')),occurred_at timestamptz not null,follow_up_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(id,workspace_id),foreign key(lead_id,workspace_id) references public.opportunities(id,workspace_id),foreign key(client_id,workspace_id) references public.clients(id,workspace_id),check(lead_id is not null or client_id is not null));
create function hamid_private.currency_units(c text) returns integer language plpgsql immutable set search_path='' as $$begin case c when 'JPY' then return 0;when 'KWD','BHD' then return 3;when 'USD','PKR','EUR','GBP','AED','SAR','CAD','AUD' then return 2;else raise exception 'Unsupported currency' using errcode='22023';end case;end $$;
create function hamid_private.business_money(v numeric,c text,allow_zero boolean default false) returns numeric language plpgsql immutable set search_path='' as $$begin if v is null or v::text in ('NaN','Infinity','-Infinity') or v<0 or (not allow_zero and v=0) or v>=1000000000000 or round(v,hamid_private.currency_units(c))<>v then raise exception 'Invalid amount or currency precision' using errcode='22023';end if;return v;end $$;
create function hamid_private.business_json(r jsonb) returns jsonb language plpgsql immutable set search_path='' as $$declare k text;begin foreach k in array array['amount','fee','subtotal','discount_total','tax_total','grand_total','quantity','unit_price','line_discount','tax_rate','line_total','contract_value','base_contract_value','discount_rate'] loop if r ? k and r->k<>'null'::jsonb then r:=jsonb_set(r,array[k],to_jsonb(r->>k));end if;end loop;return r;end $$;
create function hamid_private.business_prepare() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='UPDATE' and (new.id,new.workspace_id,new.created_by,new.created_at) is distinct from (old.id,old.workspace_id,old.created_by,old.created_at) then raise exception 'Business ownership is immutable' using errcode='23514';end if;
 if to_jsonb(new) ? 'currency' then perform hamid_private.currency_units(to_jsonb(new)->>'currency');end if;
 if to_jsonb(new) ? 'details' and (jsonb_typeof(to_jsonb(new)->'details')<>'object' or octet_length((to_jsonb(new)->'details')::text)>60000) then raise exception 'Invalid details' using errcode='22023';end if;
 new.updated_at:=clock_timestamp();return new;
end $$;
create function hamid_private.business_change() returns trigger language plpgsql security definer set search_path='' as $$
declare r jsonb:=case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;w uuid:=(r->>'workspace_id')::uuid;
begin
 update public.business_settings set revision=revision+1,updated_at=clock_timestamp() where workspace_id=w;
 insert into public.financial_audit_events(workspace_id,actor_id,entity_type,entity_id,action,metadata) values(w,auth.uid(),tg_table_name,(r->>'id')::uuid,lower(tg_op),jsonb_build_object('name',coalesce(r->>'name','Record'),'status',coalesce(r->>'status',r->>'stage'),'amount',r->>'amount','currency',r->>'currency'));
 return case when tg_op='DELETE' then old else new end;
end $$;
create function hamid_private.business_begin(w uuid,rev bigint,op uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare current_revision bigint;receipt jsonb;is_enabled boolean;
begin
 if not hamid_private.is_owner(w) then raise exception 'Business access denied' using errcode='42501';end if;
 insert into public.business_settings(workspace_id) values(w) on conflict do nothing;
 select revision,enabled into current_revision,is_enabled from public.business_settings where workspace_id=w for update;
 if not is_enabled then raise exception 'Business features are paused' using errcode='42501';end if;
 select result into receipt from hamid_private.business_receipts where workspace_id=w and id=op;if receipt is not null then return receipt;end if;
 if rev is null or current_revision<>rev then raise exception 'Business records changed; review your draft' using errcode='40001';end if;
 return null;
end $$;
create function hamid_private.business_ref(t text,target uuid,w uuid) returns void language plpgsql stable security definer set search_path='' as $$declare ok boolean;begin
 if target is null then return;end if;
 if t not in ('clients','opportunities','service_catalog','business_profiles','projects','commercial_documents','payments','project_change_requests','business_recurring','client_documents') then raise exception 'Invalid reference type' using errcode='22023';end if;
 execute format('select exists(select 1 from public.%I where id=$1 and workspace_id=$2)',t) into ok using target,w;
 if not ok then raise exception 'Linked record is outside this workspace' using errcode='23503';end if;
end $$;
do $$declare t text;begin
 foreach t in array array['business_profiles','clients','client_contacts','service_catalog','opportunities','crm_activities'] loop
  execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select on public.%I to authenticated',t);
  execute format('create policy business_owner_read on public.%I for select to authenticated using(hamid_private.is_owner(workspace_id))',t);
  execute format('create index %I on public.%I(workspace_id,created_at desc,id)',t||'_workspace_index',t);execute format('create index %I on public.%I(created_by)',t||'_creator_index',t);
  execute format('create trigger business_prepare before insert or update on public.%I for each row execute function hamid_private.business_prepare()',t);execute format('create trigger business_change after insert or update or delete on public.%I for each row execute function hamid_private.business_change()',t);
 end loop;
 foreach t in array array['business_settings','financial_audit_events'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select on public.%I to authenticated',t);execute format('create policy business_owner_read on public.%I for select to authenticated using(hamid_private.is_owner(workspace_id))',t);end loop;
end $$;
create index contacts_client on public.client_contacts(client_id,workspace_id);
create index leads_client on public.opportunities(client_id,workspace_id);
create index leads_follow_up on public.opportunities(workspace_id,follow_up_at) where stage not in ('Won','Lost');
create index crm_lead on public.crm_activities(lead_id,workspace_id,occurred_at desc);
create index crm_client on public.crm_activities(client_id,workspace_id,occurred_at desc);
create function public.hamid_business_command(p_workspace uuid,p_revision bigint,p_operation uuid,p_command jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare receipt jsonb;cmd text:=p_command->>'action';r jsonb:=p_command->'record';target uuid:=(r->>'id')::uuid;d jsonb:=coalesce(r->'details','{}');lead public.opportunities;client uuid;linked uuid;summary text;new_task uuid;channel text;
begin
 receipt:=hamid_private.business_begin(p_workspace,p_revision,p_operation);if receipt is not null then return receipt;end if;
 if octet_length(p_command::text)>128000 then raise exception 'Command too large' using errcode='22023';end if;
 if cmd='settings' then
  perform hamid_private.currency_units(p_command->>'currency');if not exists(select 1 from pg_timezone_names where name=p_command->>'timezone') then raise exception 'Invalid timezone' using errcode='22023';end if;
  update public.business_settings set currency=p_command->>'currency',timezone=p_command->>'timezone',revision=revision+1 where workspace_id=p_workspace;
 elsif cmd='save_profiles' then
  if exists(select 1 from public.business_profiles where id=target and workspace_id<>p_workspace) then raise exception 'Profile unavailable' using errcode='42501';end if;
  insert into public.business_profiles(id,workspace_id,created_by,name,currency,prefix,active,details) values(target,p_workspace,auth.uid(),r->>'name',r->>'currency',r->>'prefix',(r->>'active')::boolean,d) on conflict(id) do update set name=excluded.name,currency=excluded.currency,prefix=excluded.prefix,active=excluded.active,details=excluded.details;
 elsif cmd='save_clients' then
  if exists(select 1 from public.clients where id=target and workspace_id<>p_workspace) then raise exception 'Client unavailable' using errcode='42501';end if;
  insert into public.clients(id,workspace_id,created_by,name,kind,status,details) values(target,p_workspace,auth.uid(),r->>'name',r->>'kind',r->>'status',d) on conflict(id) do update set name=excluded.name,kind=excluded.kind,status=excluded.status,details=excluded.details;
 elsif cmd='save_contacts' then
  perform hamid_private.business_ref('clients',(r->>'clientId')::uuid,p_workspace);
  if exists(select 1 from public.client_contacts where id=target and (workspace_id<>p_workspace or client_id<>(r->>'clientId')::uuid)) then raise exception 'Contact unavailable' using errcode='42501';end if;
  insert into public.client_contacts(id,workspace_id,created_by,client_id,name,details) values(target,p_workspace,auth.uid(),(r->>'clientId')::uuid,r->>'name',d) on conflict(id) do update set name=excluded.name,details=excluded.details;
 elsif cmd='save_services' then
  if exists(select 1 from public.service_catalog where id=target and workspace_id<>p_workspace) then raise exception 'Service unavailable' using errcode='42501';end if;
  if r->>'amount' is not null then perform hamid_private.business_money((r->>'amount')::numeric,r->>'currency',true);end if;
  insert into public.service_catalog(id,workspace_id,created_by,name,category,billing_model,currency,amount,active,details) values(target,p_workspace,auth.uid(),r->>'name',r->>'category',r->>'billingModel',r->>'currency',(r->>'amount')::numeric,(r->>'active')::boolean,d) on conflict(id) do update set name=excluded.name,category=excluded.category,billing_model=excluded.billing_model,currency=excluded.currency,amount=excluded.amount,active=excluded.active,details=excluded.details;
 elsif cmd='save_leads' then
  if exists(select 1 from public.opportunities where id=target and workspace_id<>p_workspace) then raise exception 'Lead unavailable' using errcode='42501';end if;
  perform hamid_private.business_money((r->>'amount')::numeric,r->>'currency',true);
  for linked in select value::uuid from jsonb_array_elements_text(coalesce(d->'serviceIds','[]')) loop perform hamid_private.business_ref('service_catalog',linked,p_workspace);end loop;
  insert into public.opportunities(id,workspace_id,created_by,name,stage,currency,amount,priority,follow_up_at,details,lost_at) values(target,p_workspace,auth.uid(),r->>'name',r->>'stage',r->>'currency',(r->>'amount')::numeric,r->>'priority',(r->>'followUp')::timestamptz,d,case when r->>'stage'='Lost' then clock_timestamp() end) on conflict(id) do update set name=excluded.name,stage=excluded.stage,currency=excluded.currency,amount=excluded.amount,priority=excluded.priority,follow_up_at=excluded.follow_up_at,details=excluded.details,lost_at=case when excluded.stage='Lost' then coalesce(public.opportunities.lost_at,clock_timestamp()) end;
 elsif cmd='convert_lead' then
  select * into lead from public.opportunities where id=(p_command->>'id')::uuid and workspace_id=p_workspace for update;if not found then raise exception 'Lead unavailable' using errcode='42501';end if;
  if lead.client_id is not null then client:=lead.client_id;
  elsif nullif(p_command->>'clientId','') is not null then client:=(p_command->>'clientId')::uuid;perform hamid_private.business_ref('clients',client,p_workspace);
  else
   client:=(p_command->>'newClientId')::uuid;
   if coalesce(btrim(lead.details->>'email'),'')<>'' and exists(select 1 from public.clients where workspace_id=p_workspace and lower(btrim(details->>'email'))=lower(btrim(lead.details->>'email'))) then raise exception 'A client with this email exists; explicitly select it' using errcode='23505';end if;
   insert into public.clients(id,workspace_id,created_by,name,kind,status,details) values(client,p_workspace,auth.uid(),lead.name,'Company','Active',lead.details);
  end if;
  update public.opportunities set stage='Won',client_id=client,converted_at=coalesce(converted_at,clock_timestamp()) where id=lead.id;target:=client;
 elsif cmd='interaction' then
  target:=(p_command->>'id')::uuid;perform hamid_private.business_ref('clients',(p_command->>'clientId')::uuid,p_workspace);perform hamid_private.business_ref('opportunities',(p_command->>'leadId')::uuid,p_workspace);
  if p_command->>'leadId' is not null and p_command->>'clientId' is not null and exists(select 1 from public.opportunities where id=(p_command->>'leadId')::uuid and client_id is not null and client_id<>(p_command->>'clientId')::uuid) then raise exception 'Contact history belongs to another client' using errcode='23503';end if;
  insert into public.crm_activities(id,workspace_id,created_by,lead_id,client_id,name,type,occurred_at,follow_up_at) values(target,p_workspace,auth.uid(),(p_command->>'leadId')::uuid,(p_command->>'clientId')::uuid,p_command->>'summary',p_command->>'type',(p_command->>'occurredAt')::timestamptz,(p_command->>'followUp')::timestamptz);
  if p_command->>'leadId' is not null then update public.opportunities set last_interaction_at=greatest(coalesce(last_interaction_at,'-infinity'),(p_command->>'occurredAt')::timestamptz),follow_up_at=(p_command->>'followUp')::timestamptz,stage=coalesce(p_command->>'stage',stage) where id=(p_command->>'leadId')::uuid;end if;
  if coalesce((p_command->>'createTask')::boolean,false) then
   insert into public.tasks(workspace_id,created_by,title,description,category,due_at,due_date) values(p_workspace,auth.uid(),'Follow up: '||left(p_command->>'summary',140),'Manually recorded interaction follow-up','Client work',(p_command->>'followUp')::timestamptz,((p_command->>'followUp')::timestamptz at time zone 'Asia/Karachi')::date) returning id into new_task;
  end if;
 else raise exception 'Unsupported business command' using errcode='22023';end if;
 receipt:=jsonb_build_object('id',target,'taskId',new_task,'saved',true);insert into hamid_private.business_receipts(workspace_id,id,result) values(p_workspace,p_operation,receipt);return receipt;
end $$;
create function public.hamid_business_read(p_workspace uuid,p_resource text,p_id uuid default null,p_page integer default 0,p_query text default '',p_filters jsonb default '{}',p_sort text default 'recent') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare t text;rows jsonb;detail jsonb:='{}';summary jsonb:='{}';rev bigint;is_enabled boolean;total integer;ordering text;where_sql text;
begin
 if not hamid_private.is_owner(p_workspace) then raise exception 'Business access denied' using errcode='42501';end if;
 if p_page is null or p_page not between 0 and 10000 or length(p_query)>180 or p_sort not in ('recent','name','amount') then raise exception 'Invalid list request' using errcode='22023';end if;
 select revision,enabled into rev,is_enabled from public.business_settings where workspace_id=p_workspace;
 t:=case p_resource when 'profiles' then 'business_profiles' when 'clients' then 'clients' when 'contacts' then 'client_contacts' when 'services' then 'service_catalog' when 'leads' then 'opportunities' when 'activity' then 'financial_audit_events' else null end;
 if t is null then raise exception 'Unknown business resource' using errcode='22023';end if;
 ordering:=case p_sort when 'name' then 'coalesce(to_jsonb(x)->>''name'','''') asc,' when 'amount' then 'coalesce((to_jsonb(x)->>''amount'')::numeric,0) desc,' else '' end||'created_at desc,id';
 where_sql:=' workspace_id=$1 and ($2::uuid is null or id=$2) and ($3='''' or lower(to_jsonb(x)::text) like ''%''||lower($3)||''%'') and ($4->>''stage'' is null or to_jsonb(x)->>''stage''=$4->>''stage'') and ($4->>''status'' is null or to_jsonb(x)->>''status''=$4->>''status'') and ($4->>''country'' is null or to_jsonb(x)->''details''->>''country''=$4->>''country'') and ($4->>''source'' is null or to_jsonb(x)->''details''->>''source''=$4->>''source'') and ($4->>''category'' is null or coalesce(to_jsonb(x)->>''category'',to_jsonb(x)->''details''->>''category'')=$4->>''category'') and ($4->>''clientId'' is null or to_jsonb(x)->>''client_id''=$4->>''clientId'') and ($4->>''kind'' is null or to_jsonb(x)->>''kind''=$4->>''kind'') and ($4->>''currency'' is null or to_jsonb(x)->>''currency''=$4->>''currency'') and ($4->>''serviceId'' is null or (to_jsonb(x)->''details''->''serviceIds'') @> to_jsonb(array[$4->>''serviceId''])) and ($4->>''minValue'' is null or (to_jsonb(x)->>''amount'')::numeric>=($4->>''minValue'')::numeric) and ($4->>''maxValue'' is null or (to_jsonb(x)->>''amount'')::numeric<=($4->>''maxValue'')::numeric) and ($4->>''createdFrom'' is null or created_at>=($4->>''createdFrom'')::date) and ($4->>''createdTo'' is null or created_at<($4->>''createdTo'')::date+1) and (coalesce(($4->>''followUpDue'')::boolean,false)=false or ((to_jsonb(x)->>''follow_up_at'')::timestamptz<=clock_timestamp() and to_jsonb(x)->>''stage'' not in (''Won'',''Lost'')))';
 execute format('select count(*) from public.%I x where %s',t,where_sql) into total using p_workspace,p_id,p_query,p_filters;
 execute format('select coalesce(jsonb_agg(hamid_private.business_json(to_jsonb(q))),''[]''::jsonb) from (select * from public.%I x where %s order by %s limit 50 offset $5) q',t,where_sql,ordering) into rows using p_workspace,p_id,p_query,p_filters,p_page*50;
 if p_id is not null and p_resource='leads' then detail:=jsonb_build_object('interactions',coalesce((select jsonb_agg(to_jsonb(a) order by occurred_at desc) from (select * from public.crm_activities where lead_id=p_id and workspace_id=p_workspace order by occurred_at desc limit 30) a),'[]'::jsonb),'duplicates',coalesce((select jsonb_agg(to_jsonb(c)) from public.clients c join public.opportunities l on l.id=p_id and l.workspace_id=c.workspace_id where c.workspace_id=p_workspace and ((coalesce(l.details->>'email','')<>'' and lower(c.details->>'email')=lower(l.details->>'email')) or lower(c.name)=lower(l.name))),'[]'::jsonb));end if;
 if p_id is not null and p_resource='clients' then detail:=jsonb_build_object('contacts',coalesce((select jsonb_agg(to_jsonb(c)) from public.client_contacts c where client_id=p_id and workspace_id=p_workspace),'[]'::jsonb),'interactions',coalesce((select jsonb_agg(to_jsonb(a) order by occurred_at desc) from (select a.* from public.crm_activities a where a.workspace_id=p_workspace and (a.client_id=p_id or a.lead_id in(select id from public.opportunities where client_id=p_id and workspace_id=p_workspace)) order by occurred_at desc limit 30) a),'[]'::jsonb));end if;
 return jsonb_build_object('revision',coalesce(rev,0),'enabled',coalesce(is_enabled,true),'rows',rows,'total',total,'page',p_page,'next',case when total>(p_page+1)*50 then (p_page+1)::text end,'settings',coalesce((select jsonb_build_object('currency',currency,'timezone',timezone) from public.business_settings where workspace_id=p_workspace),'{"currency":"USD","timezone":"Asia/Karachi"}'),'summary',summary,'detail',detail,'options',jsonb_build_object('profiles',coalesce((select jsonb_agg(hamid_private.business_json(to_jsonb(x))) from (select * from public.business_profiles where workspace_id=p_workspace order by name limit 100) x),'[]'::jsonb),'clients',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,name,status,details from public.clients where workspace_id=p_workspace order by name limit 200) x),'[]'::jsonb),'services',coalesce((select jsonb_agg(hamid_private.business_json(to_jsonb(x))) from (select * from public.service_catalog where workspace_id=p_workspace order by name limit 200) x),'[]'::jsonb),'projects','[]'::jsonb));
end $$;
revoke all on all functions in schema hamid_private from public,anon,authenticated;grant execute on function hamid_private.is_owner(uuid) to authenticated;
revoke all on hamid_private.business_receipts from public,anon,authenticated;
revoke all on function public.hamid_business_command(uuid,bigint,uuid,jsonb),public.hamid_business_read(uuid,text,uuid,integer,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.hamid_business_command(uuid,bigint,uuid,jsonb),public.hamid_business_read(uuid,text,uuid,integer,text,jsonb,text) to authenticated;
commit;
