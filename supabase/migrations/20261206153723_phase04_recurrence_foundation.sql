begin;
create table public.recurrence_rules (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by uuid not null references public.profiles(id), project_id uuid,
  template jsonb not null, config jsonb not null, enabled boolean not null default false,
  archived_at timestamptz, generated_count integer not null default 0 check(generated_count>=0), next_date date,
  failure_count integer not null default 0, retry_at timestamptz, last_error text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(id,workspace_id), foreign key(project_id,workspace_id) references public.projects(id,workspace_id)
);
alter table public.tasks add column recurrence_rule_id uuid;
alter table public.tasks add column occurrence_key date;
alter table public.tasks add column original_scheduled_at timestamptz;
alter table public.tasks add constraint task_recurrence_scope foreign key(recurrence_rule_id,workspace_id) references public.recurrence_rules(id,workspace_id);
alter table public.tasks add constraint task_occurrence_unique unique(recurrence_rule_id,occurrence_key);
alter table public.tasks add constraint task_occurrence_complete check((recurrence_rule_id is null and occurrence_key is null and original_scheduled_at is null) or (recurrence_rule_id is not null and occurrence_key is not null and original_scheduled_at is not null));
create table public.recurrence_exceptions (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
  rule_id uuid not null, occurrence_key date not null, action text not null check(action in ('skip','override','reschedule')),
  rescheduled_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(rule_id,occurrence_key), foreign key(rule_id,workspace_id) references public.recurrence_rules(id,workspace_id)
);
create index recurrence_due on public.recurrence_rules(next_date,retry_at) where enabled and archived_at is null;
create index recurrence_workspace on public.recurrence_rules(workspace_id,created_at);
create index recurrence_exception_scope on public.recurrence_exceptions(workspace_id,rule_id);
create table hamid_private.worker_runs (
  id bigint generated always as identity primary key, started_at timestamptz not null default clock_timestamp(), finished_at timestamptz,
  processed integer not null default 0, errors integer not null default 0, status text not null default 'running'
);
create function hamid_private.owner_active(w uuid, u uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.workspaces x join public.workspace_memberships m on m.workspace_id=x.id and m.user_id=x.owner_id where x.id=w and x.owner_id=u and x.type='personal' and m.role='owner' and m.status='active');
$$;
create function hamid_private.validate_recurrence(c jsonb,t jsonb) returns void language plpgsql set search_path='' as $$
declare f text:=c->>'frequency'; n integer:=(c->>'interval')::integer; k text; v jsonb;
begin
 if jsonb_typeof(c)<>'object' or jsonb_typeof(t)<>'object' or f is null or f not in ('daily','weekly','monthly','yearly') or n is null or n<1 or n>(case f when 'daily' then 365 when 'weekly' then 52 when 'monthly' then 12 else 4 end) then raise exception 'Invalid recurrence' using errcode='22023'; end if;
 if exists(select 1 from jsonb_object_keys(c) a where a not in ('frequency','interval','weekdays','monthDay','monthPolicy','yearMonth','startsOn','endsOn','maxOccurrences','time','timezone','catchUpDays')) then raise exception 'Invalid recurrence field' using errcode='22023'; end if;
 if not exists(select 1 from pg_timezone_names where name=c->>'timezone') or c->>'time' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or c->>'startsOn' is null then raise exception 'Invalid calendar or timezone' using errcode='22023'; end if;
 perform (c->>'startsOn')::date;
 if (c->>'endsOn')::date<(c->>'startsOn')::date or (c ? 'maxOccurrences' and (c->>'maxOccurrences')::integer not between 1 and 10000) or (c->>'catchUpDays')::integer not between 0 and 30 or (c->>'monthDay')::integer not in (-1,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31) or c->>'monthPolicy' not in ('last_day','skip') or (c->>'yearMonth')::integer not between 1 and 12 then raise exception 'Invalid recurrence bounds' using errcode='22023'; end if;
 foreach k in array array['time','timezone','catchUpDays','monthDay','monthPolicy','yearMonth','weekdays'] loop if c->k is null or c->k='null'::jsonb then raise exception 'Missing recurrence field' using errcode='22023'; end if; end loop;
 if jsonb_typeof(c->'weekdays')<>'array' or jsonb_array_length(c->'weekdays')>7 or (f='weekly' and jsonb_array_length(c->'weekdays')=0) then raise exception 'Invalid weekdays' using errcode='22023'; end if;
 for v in select value from jsonb_array_elements(c->'weekdays') loop if v::text::integer not between 0 and 6 then raise exception 'Invalid weekday' using errcode='22023'; end if; end loop;
 if length(btrim(coalesce(t->>'title',''))) not between 1 and 180 or length(coalesce(t->>'description',''))>10000 or t->>'priority' is null or t->>'priority' not in ('Urgent','High','Medium','Low') or t->>'category' is null or t->>'category' not in ('Development','Design','Client work','Outreach','Planning') or (t->>'minutes') is null or (t->>'minutes')::integer not between 0 and 1440 or jsonb_typeof(t->'checklist')<>'array' or jsonb_array_length(t->'checklist')>100 or jsonb_typeof(t->'tags')<>'array' or jsonb_array_length(t->'tags')>20 then raise exception 'Invalid template' using errcode='22023'; end if;
 for v in select value from jsonb_array_elements(t->'checklist') loop if jsonb_typeof(v)<>'string' or length(btrim(v#>>'{}')) not between 1 and 180 then raise exception 'Invalid checklist' using errcode='22023'; end if; end loop;
 for v in select value from jsonb_array_elements(t->'tags') loop if jsonb_typeof(v)<>'string' or length(v#>>'{}')>40 then raise exception 'Invalid tag' using errcode='22023'; end if; end loop;
end $$;
create function hamid_private.recurrence_matches(c jsonb,d date) returns boolean language plpgsql immutable set search_path='' as $$
declare s date:=(c->>'startsOn')::date; f text:=c->>'frequency'; n integer:=(c->>'interval')::integer; last_day integer:=extract(day from (date_trunc('month',d)+interval '1 month -1 day')); wanted integer:=(c->>'monthDay')::integer;
begin
 if d<s or (c->>'endsOn' is not null and d>(c->>'endsOn')::date) then return false; end if;
 if f='daily' then return (d-s)%n=0; end if;
 if f='weekly' then return ((d-s+extract(isodow from s)::integer-1)/7)%n=0 and (c->'weekdays') @> to_jsonb(array[extract(dow from d)::integer]); end if;
 if wanted=-1 then wanted:=last_day; elsif c->>'monthPolicy'='last_day' then wanted:=least(wanted,last_day); end if;
 if extract(day from d)::integer<>wanted then return false; end if;
 if f='monthly' then return ((extract(year from d)::integer-extract(year from s)::integer)*12+extract(month from d)::integer-extract(month from s)::integer)%n=0; end if;
 return (extract(year from d)::integer-extract(year from s)::integer)%n=0 and extract(month from d)::integer=(c->>'yearMonth')::integer;
end $$;
create function hamid_private.next_recurrence(c jsonb,d date) returns date language plpgsql immutable set search_path='' as $$
declare i integer; candidate date:=greatest(d,(c->>'startsOn')::date);
begin
 for i in 0..5844 loop
  if c->>'endsOn' is not null and candidate>(c->>'endsOn')::date then return null; end if;
  if hamid_private.recurrence_matches(c,candidate) then return candidate; end if;
  candidate:=candidate+1;
 end loop;
 return null;
end $$;
create function hamid_private.run_recurrence(p_now timestamptz default clock_timestamp(),p_limit integer default 50) returns integer language plpgsql security definer set search_path='' as $$
declare r public.recurrence_rules; d date; at_time timestamptz; ex public.recurrence_exceptions; t uuid; total integer:=0; per_rule integer; day_now date; count_now integer; item jsonb; pos integer; next_day date;
begin
 if not pg_try_advisory_xact_lock(6040201) then return 0; end if;
 for r in select * from public.recurrence_rules where enabled and archived_at is null and next_date is not null and coalesce(retry_at,'-infinity')<=p_now and next_date<=(p_now at time zone (config->>'timezone'))::date order by next_date,id limit least(greatest(p_limit,1),50) for update skip locked loop
  exit when total>=least(greatest(p_limit,1),50);
  if not hamid_private.owner_active(r.workspace_id,r.created_by) then continue; end if;
  begin
   day_now:=(p_now at time zone (r.config->>'timezone'))::date;
   d:=hamid_private.next_recurrence(r.config,greatest(r.next_date,day_now-(r.config->>'catchUpDays')::integer)); per_rule:=0; count_now:=r.generated_count;
   while d is not null and d<=day_now and per_rule<10 and total<least(greatest(p_limit,1),50) loop
    if r.config ? 'maxOccurrences' and count_now>=(r.config->>'maxOccurrences')::integer then d:=null; exit; end if;
    at_time:=(d+(r.config->>'time')::time) at time zone (r.config->>'timezone');
    exit when at_time>p_now;
    select * into ex from public.recurrence_exceptions where rule_id=r.id and occurrence_key=d;
    if ex.action is distinct from 'skip' then
     insert into public.tasks(workspace_id,created_by,project_id,title,description,status,priority,due_date,due_at,estimated_minutes,category,tags,repeat,visibility,recurrence_rule_id,occurrence_key,original_scheduled_at)
     values(r.workspace_id,r.created_by,r.project_id,r.template->>'title',coalesce(r.template->>'description',''),'To do',r.template->>'priority',((coalesce(ex.rescheduled_at,at_time)) at time zone 'Asia/Karachi')::date,coalesce(ex.rescheduled_at,at_time),(r.template->>'minutes')::integer,r.template->>'category',array(select jsonb_array_elements_text(r.template->'tags')),'Never','personal',r.id,d,at_time)
     on conflict(recurrence_rule_id,occurrence_key) do nothing returning id into t;
     if t is not null then
      pos:=0; for item in select value from jsonb_array_elements(r.template->'checklist') loop
       insert into public.subtasks(workspace_id,task_id,title,position) values(r.workspace_id,t,item#>>'{}',pos); pos:=pos+1;
      end loop;
      count_now:=count_now+1; total:=total+1;
     end if;
    end if;
    per_rule:=per_rule+1; d:=hamid_private.next_recurrence(r.config,d+1);
   end loop;
   if r.config ? 'maxOccurrences' and count_now>=(r.config->>'maxOccurrences')::integer then d:=null; end if;
   update public.recurrence_rules set next_date=d,generated_count=count_now,failure_count=0,last_error=null,retry_at=null where id=r.id;
  exception when others then
   update public.recurrence_rules set failure_count=least(failure_count+1,3),retry_at=p_now+interval '15 minutes',last_error=sqlstate,enabled=case when failure_count>=2 then false else enabled end where id=r.id;
  end;
 end loop;
 return total;
end $$;
create function hamid_private.occurrence_exception() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and (new.recurrence_rule_id,new.occurrence_key,new.original_scheduled_at) is distinct from (old.recurrence_rule_id,old.occurrence_key,old.original_scheduled_at) then raise exception 'Occurrence identity is immutable' using errcode='23514'; end if;
 if old.recurrence_rule_id is not null and (tg_op='DELETE' or (new.title,new.description,new.priority,new.due_date,new.due_at,new.estimated_minutes,new.project_id,new.category,new.tags) is distinct from (old.title,old.description,old.priority,old.due_date,old.due_at,old.estimated_minutes,old.project_id,old.category,old.tags)) then
  insert into public.recurrence_exceptions(workspace_id,rule_id,occurrence_key,action) values(old.workspace_id,old.recurrence_rule_id,old.occurrence_key,case when tg_op='DELETE' then 'skip' else 'override' end)
  on conflict(rule_id,occurrence_key) do update set action=excluded.action,updated_at=clock_timestamp();
 end if;
 return case when tg_op='DELETE' then old else new end;
end $$;
create trigger occurrence_exception before update or delete on public.tasks for each row execute function hamid_private.occurrence_exception();
do $$ declare t text; begin
 foreach t in array array['recurrence_rules','recurrence_exceptions'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy owner_read on public.%I for select to authenticated using (hamid_private.is_owner(workspace_id))',t);
  execute format('create trigger prepare_record before insert or update on public.%I for each row execute function hamid_private.prepare_record()',t);
  execute format('create trigger record_change after insert or update or delete on public.%I for each row execute function hamid_private.record_change()',t);
 end loop;
end $$;
create function public.hamid_recurrence_command(p_workspace uuid,p_revision bigint,p_operation uuid,p_command jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare rev bigint; receipt jsonb; cmd text:=p_command->>'action'; target uuid:=(p_command->>'id')::uuid; r public.recurrence_rules; c jsonb:=p_command->'config'; tmpl jsonb:=p_command->'template'; d date; project uuid:=nullif(p_command->>'projectId','')::uuid; at_time timestamptz;
begin
 if not hamid_private.is_owner(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 select data_revision into rev from public.workspaces where id=p_workspace for update;
 select result into receipt from hamid_private.operation_receipts where workspace_id=p_workspace and id=p_operation;
 if receipt is not null then return receipt; end if;
 if rev<>p_revision or p_revision is null then raise exception 'Workspace changed' using errcode='40001'; end if;
 if cmd='create' then
  if (select count(*) from public.recurrence_rules where workspace_id=p_workspace and archived_at is null)>99 then raise exception 'At most 100 live schedules' using errcode='23514'; end if;
  perform hamid_private.validate_recurrence(c,tmpl);
  if project is not null and not exists(select 1 from public.projects where id=project and workspace_id=p_workspace and archived_at is null) then raise exception 'Invalid project' using errcode='23503'; end if;
  insert into public.recurrence_rules(id,workspace_id,created_by,project_id,template,config,enabled,next_date)
  values(target,p_workspace,auth.uid(),project,tmpl,c,coalesce((p_command->>'enabled')::boolean,false),hamid_private.next_recurrence(c,(c->>'startsOn')::date));
 else
  select * into r from public.recurrence_rules where id=target and workspace_id=p_workspace for update;
  if not found then raise exception 'Rule unavailable' using errcode='42501'; end if;
  if cmd in ('pause','resume','stop') then
   if r.archived_at is not null then raise exception 'Series stopped' using errcode='23514'; end if;
   update public.recurrence_rules set enabled=(cmd='resume'),archived_at=case when cmd='stop' then clock_timestamp() else archived_at end,failure_count=0,retry_at=null,last_error=null where id=target;
  elsif cmd='replace_future' then
   perform hamid_private.validate_recurrence(c,tmpl); d:=(c->>'startsOn')::date;
   if d<(clock_timestamp() at time zone (r.config->>'timezone'))::date then raise exception 'Future edits cannot rewrite history' using errcode='23514'; end if;
   if project is not null and not exists(select 1 from public.projects where id=project and workspace_id=p_workspace and archived_at is null) then raise exception 'Invalid project' using errcode='23503'; end if;
   update public.recurrence_rules set config=jsonb_set(config,'{endsOn}',to_jsonb((d-1)::text)),enabled=(r.enabled and next_date<d),next_date=case when next_date<d then next_date else null end where id=target;
   insert into public.recurrence_rules(id,workspace_id,created_by,project_id,template,config,enabled,next_date)
   values((p_command->>'replacementId')::uuid,p_workspace,auth.uid(),project,tmpl,c,r.enabled,hamid_private.next_recurrence(c,d));
   -- Preserve completed and customized occurrences; skip an already existing occurrence on the replacement date.
   insert into public.recurrence_exceptions(workspace_id,rule_id,occurrence_key,action)
   select p_workspace,(p_command->>'replacementId')::uuid,occurrence_key,'skip' from public.tasks where recurrence_rule_id=target and occurrence_key>=d on conflict do nothing;
  elsif cmd='exception' then
   d:=(p_command->>'date')::date;
   if not hamid_private.recurrence_matches(r.config,d) or p_command->>'kind' not in ('skip','reschedule') then raise exception 'Invalid occurrence' using errcode='22023'; end if;
   if exists(select 1 from public.tasks where recurrence_rule_id=target and occurrence_key=d and status='Done') then raise exception 'Completed history is preserved' using errcode='23514'; end if;
   at_time:=(p_command->>'at')::timestamptz;
   if p_command->>'kind'='reschedule' and at_time is null then raise exception 'Choose a time' using errcode='22023'; end if;
   insert into public.recurrence_exceptions(workspace_id,rule_id,occurrence_key,action,rescheduled_at) values(p_workspace,target,d,p_command->>'kind',at_time)
   on conflict(rule_id,occurrence_key) do update set action=excluded.action,rescheduled_at=excluded.rescheduled_at;
   if p_command->>'kind'='skip' then update public.tasks set archived_at=clock_timestamp() where recurrence_rule_id=target and occurrence_key=d;
   else update public.tasks set due_at=at_time,due_date=(at_time at time zone 'Asia/Karachi')::date where recurrence_rule_id=target and occurrence_key=d; end if;
  else raise exception 'Unsupported recurrence command' using errcode='22023'; end if;
 end if;
 insert into hamid_private.operation_receipts(id,workspace_id,kind,result) values(p_operation,p_workspace,'edit',jsonb_build_object('id',target));
 return jsonb_build_object('id',target);
end $$;
create function public.hamid_intelligence_snapshot(p_workspace uuid,p_revision bigint) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not hamid_private.is_owner(p_workspace) then raise exception 'Access denied' using errcode='42501'; end if;
 if not exists(select 1 from public.workspaces where id=p_workspace and data_revision=p_revision) then raise exception 'Workspace changed' using errcode='40001'; end if;
 return jsonb_build_object('rules',coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc) from public.recurrence_rules r where workspace_id=p_workspace),'[]'::jsonb));
end $$;
revoke all on all functions in schema hamid_private from public,anon,authenticated;
revoke insert,update on public.tasks from authenticated;
grant insert(id,workspace_id,created_by,project_id,assigned_to,title,description,status,priority,due_date,due_at,estimated_minutes,category,tags,repeat,visibility,completed_at,archived_at,created_at,updated_at),update(id,workspace_id,created_by,created_at,updated_at,project_id,assigned_to,title,description,status,priority,due_date,due_at,estimated_minutes,category,tags,repeat,visibility,completed_at,archived_at) on public.tasks to authenticated;
-- Preserve the foundation's owner helper permission after the private worker lockdown.
grant execute on function hamid_private.is_owner(uuid) to authenticated;
revoke all on function public.hamid_recurrence_command(uuid,bigint,uuid,jsonb),public.hamid_intelligence_snapshot(uuid,bigint) from public,anon,authenticated;
grant execute on function public.hamid_recurrence_command(uuid,bigint,uuid,jsonb),public.hamid_intelligence_snapshot(uuid,bigint) to authenticated;
commit;




