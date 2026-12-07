begin;
alter table public.reminder_events drop constraint reminder_events_href_check;
alter table public.reminder_events add constraint reminder_events_href_check check(href ~ '^/(tasks|projects|planner|today|analytics|settings|business)(/|\?|$)');
alter table public.workflow_events drop constraint workflow_events_subject_type_check;
alter table public.workflow_events add constraint workflow_events_subject_type_check check(subject_type in ('task','milestone','project','schedule','business'));
alter table hamid_private.worker_control add column business boolean not null default false;
create table public.business_recurring(
 id uuid primary key,workspace_id uuid not null references public.workspaces(id),created_by uuid not null references public.profiles(id),name text not null check(length(name) between 1 and 180),kind text not null check(kind in ('Retainer','Expense')),
 currency text not null,amount numeric(20,6) not null check(amount>0),profile_id uuid,client_id uuid,project_id uuid,category text not null default 'Recurring',
 starts_on date not null,next_due date not null,ends_on date,cadence text not null check(cadence in ('Monthly','Annual')),anchor_day integer not null check(anchor_day between 1 and 31),anchor_month integer not null check(anchor_month between 1 and 12),enabled boolean not null default false,
 details jsonb not null default '{}',last_error text,last_run_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(id,workspace_id),
 foreign key(profile_id,workspace_id) references public.business_profiles(id,workspace_id),foreign key(client_id,workspace_id) references public.clients(id,workspace_id),foreign key(project_id,workspace_id) references public.projects(id,workspace_id),
 check(ends_on is null or ends_on>=starts_on),check(next_due>=starts_on),check(kind<>'Retainer' or (profile_id is not null and client_id is not null))
);
create table public.business_recurring_runs(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id),created_by uuid not null references public.profiles(id),recurring_id uuid not null,occurrence date not null,
 name text not null default 'Scheduled business draft',status text not null check(status in ('Drafted','Failed')),attempts integer not null default 0 check(attempts between 0 and 3),error text,result_id uuid,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(recurring_id,occurrence),unique(id,workspace_id),foreign key(recurring_id,workspace_id) references public.business_recurring(id,workspace_id)
);
do $$declare t text;begin foreach t in array array['business_recurring','business_recurring_runs'] loop
 execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select on public.%I to authenticated',t);
 execute format('create policy business_owner_read on public.%I for select to authenticated using(hamid_private.is_owner(workspace_id))',t);
 execute format('create index %I on public.%I(workspace_id,created_at desc,id)',t||'_workspace_index',t);execute format('create index %I on public.%I(created_by)',t||'_creator_index',t);
 execute format('create trigger business_prepare before insert or update on public.%I for each row execute function hamid_private.business_prepare()',t);execute format('create trigger business_change after insert or update or delete on public.%I for each row execute function hamid_private.business_change()',t);
end loop;end $$;
create index recurring_profile on public.business_recurring(profile_id,workspace_id);create index recurring_client on public.business_recurring(client_id,workspace_id);create index recurring_project on public.business_recurring(project_id,workspace_id);create index recurring_due on public.business_recurring(next_due) where enabled;
create function hamid_private.business_next_date(d date,cadence text,anchor_day integer,anchor_month integer) returns date language plpgsql immutable set search_path='' as $$
declare first_day date;begin
 first_day:=case cadence when 'Monthly' then (date_trunc('month',d)+interval '1 month')::date else make_date(extract(year from d)::integer+1,anchor_month,1) end;
 return first_day+least(anchor_day,extract(day from first_day+interval '1 month - 1 day')::integer)-1;
end $$;

create function hamid_private.run_business_recurring(p_now timestamptz default clock_timestamp()) returns integer language plpgsql security definer set search_path='' as $$
declare r public.business_recurring;v_run public.business_recurring_runs;v_today date;v_id uuid;v_next date;v_units integer;v_total integer:=0;v_error text;v_origin text:=coalesce(current_setting('hamid.workflow_origin',true),'');
begin
 for r in select x.* from public.business_recurring x join public.business_settings b on b.workspace_id=x.workspace_id and b.enabled where x.enabled and x.next_due<=(p_now at time zone b.timezone)::date and (x.ends_on is null or x.next_due<=x.ends_on) and hamid_private.owner_active(x.workspace_id,x.created_by) order by next_due,id limit 20 for update of x skip locked loop
  select (p_now at time zone timezone)::date into v_today from public.business_settings where workspace_id=r.workspace_id for update;
  if v_today-r.next_due>31 then update public.business_recurring set enabled=false,last_error='catch_up_review_required' where id=r.id;continue;end if;
  insert into public.business_recurring_runs(workspace_id,created_by,recurring_id,occurrence,status) values(r.workspace_id,r.created_by,r.id,r.next_due,'Failed') on conflict do nothing;
  select * into v_run from public.business_recurring_runs where recurring_id=r.id and occurrence=r.next_due for update;
  if v_run.status='Drafted' or v_run.attempts>=3 then continue;end if;
  begin
   perform set_config('hamid.workflow_origin','workflow',true);v_id:=gen_random_uuid();v_units:=hamid_private.currency_units(r.currency);
   if r.kind='Retainer' then
    if not exists(select 1 from public.business_profiles where id=r.profile_id and workspace_id=r.workspace_id and active) or not exists(select 1 from public.clients where id=r.client_id and workspace_id=r.workspace_id and status<>'Archived') then raise exception 'Inactive business identity or client' using errcode='23514';end if;
    insert into public.commercial_documents(id,workspace_id,created_by,kind,name,profile_id,client_id,project_id,root_id,currency,date,invoice_type,subtotal,grand_total,details)
    values(v_id,r.workspace_id,r.created_by,'invoice',r.name||' · recurring draft',r.profile_id,r.client_id,r.project_id,v_id,r.currency,r.next_due,'Retainer',r.amount,r.amount,r.details);
    insert into public.commercial_items(id,workspace_id,created_by,document_id,description,quantity,unit,unit_price,line_discount,tax_rate,line_total,position) values(gen_random_uuid(),r.workspace_id,r.created_by,v_id,r.name||' · '||r.next_due,1,'period',r.amount,0,0,r.amount,0);
   else
    insert into public.business_expenses(id,workspace_id,created_by,name,category,currency,amount,date,client_id,project_id,details) values(v_id,r.workspace_id,r.created_by,r.name,r.category,r.currency,r.amount,r.next_due,r.client_id,r.project_id,r.details);
   end if;
   v_next:=hamid_private.business_next_date(r.next_due,r.cadence,r.anchor_day,r.anchor_month);
   update public.business_recurring_runs set status='Drafted',attempts=attempts+1,result_id=v_id,error=null where id=v_run.id;
   update public.business_recurring set next_due=v_next,last_error=null,last_run_at=p_now,enabled=case when ends_on is not null and v_next>ends_on then false else enabled end where id=r.id;
   perform hamid_private.emit_reminder(r.workspace_id,r.created_by,'business-recurring:'||v_run.id,'workflow','Review scheduled business draft',r.name,case r.kind when 'Retainer' then '/business/invoices/'||v_id else '/business/expenses' end,55,p_now);
   v_total:=v_total+1;perform set_config('hamid.workflow_origin',v_origin,true);
  exception when others then
   v_error:=sqlstate;perform set_config('hamid.workflow_origin',v_origin,true);
   update public.business_recurring_runs set status='Failed',attempts=attempts+1,error=v_error where id=v_run.id;update public.business_recurring set last_error=v_error,last_run_at=p_now where id=r.id;
  end;
 end loop;return v_total;
end $$;
alter function hamid_private.phase04_tick() rename to personal_phase04_tick;
create function hamid_private.phase04_tick() returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;v_count integer:=0;v_error text;v_flags hamid_private.worker_control;
begin
 if not pg_try_advisory_xact_lock(6040000) then return jsonb_build_object('skipped','already_running');end if;
 result:=hamid_private.personal_phase04_tick();select * into v_flags from hamid_private.worker_control where singleton;
 if v_flags.enabled and v_flags.business then
  begin v_count:=hamid_private.run_business_recurring();exception when others then v_error:=sqlstate;end;
  update hamid_private.worker_runs set details=details||jsonb_build_object('businessDrafts',v_count,'businessError',v_error),errors=errors+case when v_error is null then 0 else 1 end,status=case when v_error is null then status else 'partial_failure' end where id=(result->>'id')::bigint;
 end if;return result||jsonb_build_object('businessDrafts',v_count,'businessError',v_error);
end $$;
alter function public.hamid_business_read(uuid,text,uuid,integer,text,jsonb,text) set schema hamid_private;
alter function hamid_private.hamid_business_read(uuid,text,uuid,integer,text,jsonb,text) rename to business_file_read;
create function public.hamid_business_read(p_workspace uuid,p_resource text,p_id uuid default null,p_page integer default 0,p_query text default '',p_filters jsonb default '{}',p_sort text default 'recent') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;v_rows jsonb;v_total integer;
begin
 if p_resource<>'retainers' then return hamid_private.business_file_read(p_workspace,p_resource,p_id,p_page,p_query,p_filters,p_sort);end if;
 if not hamid_private.is_owner(p_workspace) then raise exception 'Business access denied' using errcode='42501';end if;
 if p_page is null or p_page not between 0 and 10000 or length(p_query)>180 then raise exception 'Invalid recurring list' using errcode='22023';end if;
 result:=hamid_private.business_file_read(p_workspace,'profiles');
 select count(*) into v_total from public.business_recurring where workspace_id=p_workspace and (p_id is null or id=p_id) and (p_query='' or name ilike '%'||p_query||'%');
 select coalesce(jsonb_agg(hamid_private.business_json(to_jsonb(x))),'[]') into v_rows from(select * from public.business_recurring where workspace_id=p_workspace and (p_id is null or id=p_id) and (p_query='' or name ilike '%'||p_query||'%') order by created_at desc,id limit 50 offset p_page*50) x;
 return result||jsonb_build_object('rows',v_rows,'total',v_total,'page',p_page,'next',case when v_total>(p_page+1)*50 then (p_page+1)::text end,'detail',jsonb_build_object('runs',coalesce((select jsonb_agg(hamid_private.business_json(to_jsonb(x))) from(select * from public.business_recurring_runs where workspace_id=p_workspace and (p_id is null or recurring_id=p_id) order by created_at desc limit 30) x),'[]'::jsonb)),'summary',jsonb_build_object('workerEnabled',coalesce((select enabled and business from hamid_private.worker_control where singleton),false)));
end $$;
revoke all on all functions in schema hamid_private from public,anon,authenticated;grant execute on function hamid_private.is_owner(uuid) to authenticated;
revoke all on function public.hamid_business_command(uuid,bigint,uuid,jsonb),public.hamid_business_read(uuid,text,uuid,integer,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.hamid_business_command(uuid,bigint,uuid,jsonb),public.hamid_business_read(uuid,text,uuid,integer,text,jsonb,text) to authenticated;

alter function public.hamid_business_command(uuid,bigint,uuid,jsonb) set schema hamid_private;
alter function hamid_private.hamid_business_command(uuid,bigint,uuid,jsonb) rename to business_file_command;
create function public.hamid_business_command(p_workspace uuid,p_revision bigint,p_operation uuid,p_command jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare cmd text:=p_command->>'action';r jsonb:=p_command->'record';receipt jsonb;target uuid:=(r->>'id')::uuid;rule public.business_recurring;
begin
 if cmd not in ('save_recurring','retry_recurring') then return hamid_private.business_file_command(p_workspace,p_revision,p_operation,p_command);end if;
 receipt:=hamid_private.business_begin(p_workspace,p_revision,p_operation);if receipt is not null then return receipt;end if;
 if cmd='save_recurring' then
  perform hamid_private.business_ref('clients',(r->>'clientId')::uuid,p_workspace);perform hamid_private.business_ref('business_profiles',(r->>'profileId')::uuid,p_workspace);perform hamid_private.business_ref('projects',(r->>'projectId')::uuid,p_workspace);perform hamid_private.business_money((r->>'amount')::numeric,r->>'currency');
  if (r->>'enabled')::boolean and p_command->'confirmed' is distinct from 'true'::jsonb then raise exception 'Explicit recurring draft activation required' using errcode='23514';end if;
  if exists(select 1 from public.business_recurring where id=target and workspace_id<>p_workspace) then raise exception 'Schedule unavailable' using errcode='42501';end if;
  if (r->>'nextDue')::date<current_date or (r->>'startsOn')::date>(r->>'nextDue')::date then raise exception 'Choose a current or future next due date' using errcode='23514';end if;
  if r->>'projectId' is not null and r->>'clientId' is not null and not exists(select 1 from public.projects where id=(r->>'projectId')::uuid and client_id=(r->>'clientId')::uuid) then raise exception 'Project client differs' using errcode='23503';end if;
  insert into public.business_recurring(id,workspace_id,created_by,name,kind,currency,amount,profile_id,client_id,project_id,category,starts_on,next_due,ends_on,cadence,anchor_day,anchor_month,enabled,details)
  values(target,p_workspace,auth.uid(),r->>'name',r->>'kind',r->>'currency',(r->>'amount')::numeric,(r->>'profileId')::uuid,(r->>'clientId')::uuid,(r->>'projectId')::uuid,r->>'category',(r->>'startsOn')::date,(r->>'nextDue')::date,nullif(r->>'endsOn','')::date,r->>'cadence',extract(day from (r->>'startsOn')::date),extract(month from (r->>'startsOn')::date),(r->>'enabled')::boolean,r->'details')
  on conflict(id) do update set name=excluded.name,kind=excluded.kind,currency=excluded.currency,amount=excluded.amount,profile_id=excluded.profile_id,client_id=excluded.client_id,project_id=excluded.project_id,category=excluded.category,starts_on=excluded.starts_on,next_due=excluded.next_due,ends_on=excluded.ends_on,cadence=excluded.cadence,anchor_day=excluded.anchor_day,anchor_month=excluded.anchor_month,enabled=excluded.enabled,details=excluded.details,last_error=null;
 else
  target:=(p_command->>'id')::uuid;select * into rule from public.business_recurring where id=target and workspace_id=p_workspace for update;if not found or p_command->'confirmed' is distinct from 'true'::jsonb then raise exception 'Review the schedule before retrying' using errcode='23514';end if;
  update public.business_recurring_runs set attempts=0,error=null where recurring_id=target and status='Failed';update public.business_recurring set last_error=null where id=target;
 end if;
 receipt:=jsonb_build_object('saved',true,'id',target);insert into hamid_private.business_receipts(workspace_id,id,result) values(p_workspace,p_operation,receipt);return receipt;
end $$;
create function hamid_private.capture_business_workflow() returns trigger language plpgsql security definer set search_path='' as $$
declare v_kind text;v_project uuid;v_origin text:=coalesce(nullif(current_setting('hamid.workflow_origin',true),''),'user');v_stamp text;v_payload jsonb;
begin
 if v_origin='workflow' then return new;end if;
 if tg_table_name='opportunities' and tg_op='INSERT' then v_kind:='business_lead_created';
 elsif tg_table_name='commercial_documents' and tg_op='UPDATE' and (to_jsonb(new)->>'status') is distinct from (to_jsonb(old)->>'status') then
  if (to_jsonb(new)->>'kind')='quote' and (to_jsonb(new)->>'status')='Issued' then v_kind:='business_quote_issued';elsif (to_jsonb(new)->>'kind')='quote' and (to_jsonb(new)->>'status')='Accepted' then v_kind:='business_quote_accepted';elsif (to_jsonb(new)->>'kind')='invoice' and (to_jsonb(new)->>'status')='Issued' then v_kind:='business_invoice_issued';end if;v_project:=new.project_id;
 elsif tg_table_name='payments' and tg_op='UPDATE' and (to_jsonb(new)->>'status')='Confirmed' and (to_jsonb(old)->>'status')='Pending verification' then v_kind:='business_payment_confirmed';
 elsif tg_table_name='projects' and tg_op='UPDATE' and (to_jsonb(new)->>'kind')='client' and (to_jsonb(new)->>'status')='Completed' and (to_jsonb(old)->>'status')<>'Completed' then v_kind:='business_project_completed';v_project:=new.id;
 end if;
 if v_kind is not null then
  v_stamp:=coalesce(to_jsonb(new)->>'issued_at',to_jsonb(new)->>'confirmed_at',to_jsonb(new)->>'updated_at');
  v_payload:=jsonb_build_object('table',tg_table_name,'status',coalesce(to_jsonb(new)->>'status',to_jsonb(new)->>'stage'));
  insert into public.workflow_events(workspace_id,source_key,kind,subject_id,subject_type,project_id,payload,origin) values(new.workspace_id,v_kind||':'||new.id||':'||v_stamp,v_kind,new.id,'business',v_project,v_payload,'user') on conflict do nothing;
 end if;return new;
end $$;
create trigger business_workflow_capture after insert or update on public.opportunities for each row execute function hamid_private.capture_business_workflow();
create trigger business_workflow_capture after update on public.commercial_documents for each row execute function hamid_private.capture_business_workflow();
create trigger business_workflow_capture after update on public.payments for each row execute function hamid_private.capture_business_workflow();
create trigger business_workflow_capture after update on public.projects for each row execute function hamid_private.capture_business_workflow();
alter function hamid_private.validate_workflow(uuid,jsonb) rename to validate_personal_workflow;
create function hamid_private.validate_workflow(w uuid,c jsonb) returns void language plpgsql set search_path='' as $$
declare a jsonb;translated jsonb:='[]';business boolean:=coalesce(c->>'trigger' like 'business_%',false);
begin
 if business and c->>'trigger' not in ('business_lead_created','business_lead_followup_due','business_quote_issued','business_quote_expiring','business_quote_accepted','business_invoice_issued','business_invoice_due','business_invoice_overdue','business_payment_confirmed','business_project_completed','business_retainer_due') then raise exception 'Unsupported business trigger' using errcode='22023';end if;
 for a in select value from jsonb_array_elements(c->'actions') loop
  if a->>'type' in ('invoice_draft','payment_followup') then
   if not business or (a->>'type'='invoice_draft' and c->>'trigger'<>'business_quote_accepted') or (a->>'type'='payment_followup' and c->>'trigger' not in ('business_invoice_due','business_invoice_overdue')) then raise exception 'Draft action does not match this trigger' using errcode='22023';end if;
   if exists(select 1 from jsonb_object_keys(a) k where k not in ('type','message')) or (a->>'type'='payment_followup' and length(btrim(coalesce(a->>'message',''))) not between 1 and 1000) then raise exception 'Invalid internal follow-up draft' using errcode='22023';end if;
   translated:=translated||jsonb_build_array(jsonb_build_object('type','review'));
  else translated:=translated||jsonb_build_array(a);end if;
 end loop;
 perform hamid_private.validate_personal_workflow(w,c||jsonb_build_object('trigger',case when business then 'project_progress' else c->>'trigger' end,'actions',translated));
end $$;
alter function hamid_private.workflow_matches(jsonb,public.workflow_events,timestamptz) rename to personal_workflow_matches;
create function hamid_private.workflow_matches(c jsonb,e public.workflow_events,p_now timestamptz) returns boolean language plpgsql stable security definer set search_path='' as $$
declare v_status text;v_follow timestamptz;v_balance numeric;v_due date;v_zone text:=coalesce((select timezone from public.business_settings where workspace_id=e.workspace_id),'Asia/Karachi');v_today date;
begin
 if e.subject_type<>'business' then return hamid_private.personal_workflow_matches(c,e,p_now);end if;
 if c->'conditions' ? 'projectId' and c->'conditions'->>'projectId' is distinct from e.project_id::text then return false;end if;
 if not coalesce((select enabled from public.business_settings where workspace_id=e.workspace_id),false) then return false;end if;
 v_today:=(p_now at time zone v_zone)::date;
 if e.kind like 'business_quote_%' or e.kind like 'business_invoice_%' then
  select status,due_date into v_status,v_due from public.commercial_documents where id=e.subject_id and workspace_id=e.workspace_id;
  if not found then return false;end if;
  if e.kind='business_quote_accepted' then return v_status='Accepted';end if;
  if v_status<>'Issued' then return false;end if;
  if e.kind='business_quote_expiring' then return v_due between v_today and v_today+3;end if;
  if e.kind in ('business_invoice_due','business_invoice_overdue') then
   v_balance:=hamid_private.invoice_balance(e.subject_id);return v_balance>0 and case e.kind when 'business_invoice_due' then v_due between v_today and v_today+3 else v_due<v_today end;
  end if;
 elsif e.kind in ('business_lead_created','business_lead_followup_due') then
  select stage,follow_up_at into v_status,v_follow from public.opportunities where id=e.subject_id and workspace_id=e.workspace_id;return found and v_status not in ('Won','Lost') and (e.kind='business_lead_created' or v_follow<=p_now and v_follow::text=e.payload->>'followUp');
 elsif e.kind='business_payment_confirmed' then return exists(select 1 from public.payments where id=e.subject_id and workspace_id=e.workspace_id and status='Confirmed');
 elsif e.kind='business_project_completed' then return exists(select 1 from public.projects where id=e.subject_id and workspace_id=e.workspace_id and status='Completed');
 elsif e.kind='business_retainer_due' then return exists(select 1 from public.business_recurring where id=e.subject_id and workspace_id=e.workspace_id and enabled and next_due<=v_today+3);
 end if;return true;
end $$;
create function hamid_private.business_workflow_action(a jsonb,e public.workflow_events,actor uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;source public.commercial_documents;v_date date:=(clock_timestamp() at time zone 'Asia/Karachi')::date;
begin
 perform 1 from public.business_settings where workspace_id=e.workspace_id and enabled for update;if not found then raise exception 'Business paused' using errcode='42501';end if;
 if a->>'type'='invoice_draft' then
  select * into source from public.commercial_documents where id=e.subject_id and workspace_id=e.workspace_id and kind='quote' and status='Accepted';
  if not found then return null;end if;
  if exists(select 1 from public.commercial_documents where source_id=source.id and kind='invoice' and status<>'Voided') then return null;end if;
  v_id:=gen_random_uuid();
  insert into public.commercial_documents(id,workspace_id,created_by,kind,name,profile_id,client_id,project_id,source_id,root_id,currency,date,discount_rate,subtotal,discount_total,tax_total,grand_total,details)
  values(v_id,e.workspace_id,actor,'invoice','Workflow invoice draft',source.profile_id,source.client_id,(select id from public.projects where quote_id=source.id),source.id,v_id,source.currency,v_date,source.discount_rate,source.subtotal,source.discount_total,source.tax_total,source.grand_total,source.details);
  insert into public.commercial_items(id,workspace_id,created_by,document_id,service_id,description,quantity,unit,unit_price,line_discount,tax_rate,line_total,position) select gen_random_uuid(),e.workspace_id,actor,v_id,service_id,description,quantity,unit,unit_price,line_discount,tax_rate,line_total,position from public.commercial_items where document_id=source.id;
 elsif a->>'type'='payment_followup' then
  select * into source from public.commercial_documents where id=e.subject_id and workspace_id=e.workspace_id and kind='invoice' and status='Issued';
  if not found or hamid_private.invoice_balance(source.id)<=0 then return null;end if;
  insert into public.crm_activities(id,workspace_id,created_by,client_id,name,type,occurred_at) values(gen_random_uuid(),e.workspace_id,actor,source.client_id,'Draft only · '||source.name||E'\n'||(a->>'message'),'Internal note',clock_timestamp()) returning id into v_id;
 end if;return v_id;
end $$;
alter function hamid_private.generate_workflow_events(timestamptz) rename to generate_personal_workflow_events;
create function hamid_private.generate_workflow_events(p_now timestamptz) returns void language plpgsql security definer set search_path='' as $$
declare s record;r public.workflow_rules;v_date date;v_kind text;v_key text;
begin
 perform hamid_private.generate_personal_workflow_events(p_now);
 for r in select x.* from public.workflow_rules x join public.business_settings b on b.workspace_id=x.workspace_id and b.enabled where x.enabled and x.config->>'trigger' in ('business_lead_followup_due','business_quote_expiring','business_invoice_due','business_invoice_overdue','business_retainer_due') and hamid_private.owner_active(x.workspace_id,x.created_by) order by x.id limit 100 loop
  v_date:=(p_now at time zone (r.config->>'timezone'))::date;v_kind:=r.config->>'trigger';
  for s in
   select id,follow_up_at::text stamp,null::uuid project_id,jsonb_build_object('followUp',follow_up_at::text) payload from public.opportunities where workspace_id=r.workspace_id and v_kind='business_lead_followup_due' and stage not in ('Won','Lost') and follow_up_at<=p_now
   union all select d.id,d.due_date::text,d.project_id,'{}' from public.commercial_documents d where d.workspace_id=r.workspace_id and d.status='Issued' and ((v_kind='business_quote_expiring' and d.kind='quote' and d.due_date between v_date and v_date+3) or (d.kind='invoice' and hamid_private.invoice_balance(d.id)>0 and ((v_kind='business_invoice_due' and d.due_date between v_date and v_date+3) or (v_kind='business_invoice_overdue' and d.due_date<v_date))))
   union all select id,next_due::text,project_id,'{}' from public.business_recurring where workspace_id=r.workspace_id and v_kind='business_retainer_due' and enabled and kind='Retainer' and next_due<=v_date+3
   order by stamp,id limit 100 loop
   v_key:=v_kind||':'||r.id||':'||s.id||':'||s.stamp;
   insert into public.workflow_events(workspace_id,source_key,kind,subject_id,subject_type,project_id,target_rule_id,payload,origin,occurred_at) values(r.workspace_id,v_key,v_kind,s.id,'business',s.project_id,r.id,s.payload,'schedule',p_now) on conflict do nothing;
  end loop;
 end loop;
end $$;
-- Existing workflow runner is extended below without introducing another queue.

-- Shared runner extension
create or replace function hamid_private.run_workflows(p_now timestamptz default clock_timestamp(),p_limit integer default 50) returns integer language plpgsql security definer set search_path='' as $$
declare e public.workflow_events;r public.workflow_rules;run public.workflow_runs;item jsonb;idx integer;total integer:=0;result_id uuid;pr uuid;actor uuid;old_origin text:=coalesce(current_setting('hamid.workflow_origin',true),'');all_done boolean;skipped boolean;
begin
 if not pg_try_advisory_xact_lock(6040501) then return 0;end if;
 perform hamid_private.generate_workflow_events(p_now);
 for e in select * from public.workflow_events where processed_at is null and depth=0 and origin<>'workflow' order by occurred_at,id limit 100 for update skip locked loop
  select owner_id into actor from public.workspaces where id=e.workspace_id;
  if not hamid_private.owner_active(e.workspace_id,actor) then continue;end if;
  all_done:=true;
  for r in select * from public.workflow_rules where workspace_id=e.workspace_id and enabled and activated_at<=e.occurred_at and config->>'trigger'=e.kind and (e.target_rule_id is null or id=e.target_rule_id) order by id loop
   if total>=least(greatest(p_limit,1),50) then all_done:=false;exit;end if;
   insert into public.workflow_runs(workspace_id,rule_id,event_id,source_key,trigger_kind) values(e.workspace_id,r.id,e.id,e.source_key,e.kind) on conflict(rule_id,source_key) do nothing;
   select * into run from public.workflow_runs where rule_id=r.id and source_key=e.source_key for update;
   if run.status in ('completed','skipped') or run.attempts>=3 then continue;end if;
   if run.retry_at>p_now then all_done:=false;continue;end if;
   if not hamid_private.workflow_matches(r.config,e,p_now) then update public.workflow_runs set status='skipped',reason='condition_not_met_or_source_changed',finished_at=p_now where id=run.id;continue;end if;
   total:=total+1;
   begin
    perform hamid_private.validate_workflow(e.workspace_id,r.config);perform set_config('hamid.workflow_origin','workflow',true);idx:=0;
    for item in select value from jsonb_array_elements(r.config->'actions') loop
     result_id:=null;skipped:=false;
     if item->>'type' in ('notify','review','planning') then
      perform hamid_private.emit_reminder(e.workspace_id,actor,'workflow:'||run.id||':'||idx,'workflow',case item->>'type' when 'review' then 'Review your next step' when 'planning' then 'Revisit your daily plan' else item->>'message' end,'Workflow · '||r.name,case when item->>'type'='planning' then '/planner' when item->>'type'='review' then '/today' else case when e.subject_type='business' then '/business' else '/tasks' end end,50,p_now);
     elsif item->>'type' in ('invoice_draft','payment_followup') then
 result_id:=hamid_private.business_workflow_action(item,e,actor);skipped:=result_id is null;
 elsif item->>'type'='flag' then
      insert into public.task_intelligence(workspace_id,task_id,needs_review) values(e.workspace_id,e.subject_id,(item->>'needsReview')::boolean) on conflict(task_id) do update set needs_review=excluded.needs_review;
     elsif item->>'type'='status' then
      update public.tasks set status=item->>'status' where id=e.subject_id and workspace_id=e.workspace_id and status<>'Done' and archived_at is null;skipped:=not found;
     elsif item->>'type'='follow_up' then
      if (select count(*) from public.workflow_action_executions where workspace_id=e.workspace_id and action_type='follow_up' and status='completed' and (created_at at time zone 'Asia/Karachi')::date=(p_now at time zone 'Asia/Karachi')::date)>=50 then raise exception 'Daily follow-up limit' using errcode='54000';end if;
      pr:=case when item ? 'projectId' then nullif(item->>'projectId','')::uuid else e.project_id end;
      if pr is not null and not exists(select 1 from public.projects where id=pr and workspace_id=e.workspace_id and archived_at is null) then raise exception 'Project unavailable' using errcode='23503';end if;
      insert into public.tasks(workspace_id,created_by,project_id,title,status,priority,estimated_minutes,category,due_date) values(e.workspace_id,actor,pr,item->>'title','To do',item->>'priority',(item->>'minutes')::integer,item->>'category',case when item ? 'dueInDays' then (p_now at time zone 'Asia/Karachi')::date+(item->>'dueInDays')::integer else null end) returning id into result_id;
     end if;
     insert into public.workflow_action_executions(workspace_id,run_id,action_index,action_type,result_id,status) values(e.workspace_id,run.id,idx,item->>'type',result_id,case when skipped then 'skipped' else 'completed' end) on conflict(run_id,action_index) do nothing;
     idx:=idx+1;
    end loop;
    perform set_config('hamid.workflow_origin',old_origin,true);
    update public.workflow_runs set status='completed',attempts=attempts+1,action_count=idx,reason=null,finished_at=p_now,retry_at=null where id=run.id;
   exception when others then
    perform set_config('hamid.workflow_origin',old_origin,true);
    update public.workflow_runs set status='failed',attempts=attempts+1,reason=sqlstate,finished_at=p_now,retry_at=case when attempts<2 then p_now+case when attempts=0 then interval '1 minute' else interval '5 minutes' end else null end where id=run.id;
    if run.attempts<2 then all_done:=false;end if;
   end;
  end loop;
  if all_done then update public.workflow_events set processed_at=p_now where id=e.id;end if;
 end loop;
 return total;
end $$;

revoke all on all functions in schema hamid_private from public,anon,authenticated;grant execute on function hamid_private.is_owner(uuid) to authenticated;
commit;
