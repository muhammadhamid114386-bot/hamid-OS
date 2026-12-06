begin;
create table public.workflow_rules (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id),created_by uuid not null references public.profiles(id),name text not null check(length(name) between 1 and 100),
 config jsonb not null,enabled boolean not null default false,activated_at timestamptz not null default clock_timestamp(),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(id,workspace_id)
);
create table public.workflow_events (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id),source_key text not null,kind text not null,
 subject_id uuid,subject_type text not null check(subject_type in ('task','milestone','project','schedule')),project_id uuid,target_rule_id uuid,payload jsonb not null default '{}',
 origin text not null check(origin in ('user','recurrence','workflow','schedule')),depth integer not null default 0 check(depth between 0 and 1),
 occurred_at timestamptz not null default clock_timestamp(),processed_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(workspace_id,source_key),unique(id,workspace_id),foreign key(target_rule_id,workspace_id) references public.workflow_rules(id,workspace_id) on delete cascade
);
create table public.workflow_runs (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id),rule_id uuid not null,event_id uuid,source_key text not null,trigger_kind text not null,
 status text not null default 'running' check(status in ('running','completed','skipped','failed')),attempts integer not null default 0 check(attempts between 0 and 3),reason text,action_count integer not null default 0,
 started_at timestamptz not null default clock_timestamp(),finished_at timestamptz,retry_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(rule_id,source_key),unique(id,workspace_id),foreign key(rule_id,workspace_id) references public.workflow_rules(id,workspace_id),foreign key(event_id,workspace_id) references public.workflow_events(id,workspace_id) on delete set null(event_id)
);
create table public.workflow_action_executions (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id),run_id uuid not null,action_index integer not null check(action_index between 0 and 2),action_type text not null,result_id uuid,status text not null check(status in ('completed','skipped')),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(run_id,action_index),foreign key(run_id,workspace_id) references public.workflow_runs(id,workspace_id) on delete cascade
);
create index workflows_scope on public.workflow_rules(workspace_id,enabled);
create index workflow_queue on public.workflow_events(occurred_at,id) where processed_at is null and depth=0;
create index workflow_event_scope on public.workflow_events(workspace_id,occurred_at desc);
create index workflow_target on public.workflow_events(target_rule_id) where target_rule_id is not null;
create index workflow_history on public.workflow_runs(workspace_id,started_at desc,id);
create index workflow_event_runs on public.workflow_runs(event_id) where event_id is not null;
create index workflow_retries on public.workflow_runs(retry_at) where status='failed' and attempts<3;
create index workflow_actions_scope on public.workflow_action_executions(workspace_id,run_id);
create table hamid_private.workflow_task_checks(task_id uuid primary key references public.tasks(id) on delete cascade,checked_at timestamptz not null);
do $$ declare t text;begin foreach t in array array['workflow_rules','workflow_events','workflow_runs','workflow_action_executions'] loop
 execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select on public.%I to authenticated',t);
 execute format('create policy owner_read on public.%I for select to authenticated using (hamid_private.is_owner(workspace_id))',t);
 execute format('create trigger prepare_record before insert or update on public.%I for each row execute function hamid_private.prepare_record()',t);
 execute format('create trigger record_change after insert or update or delete on public.%I for each row execute function hamid_private.intelligence_changed()',t);
end loop;end $$;
create function hamid_private.validate_workflow(w uuid,c jsonb) returns void language plpgsql set search_path='' as $$
declare a jsonb;v text;task_trigger boolean:=coalesce(c->>'trigger' not in ('milestone_completed','project_progress','schedule_daily','schedule_weekly'),false);
begin
 if jsonb_typeof(c)<>'object' or c->>'trigger' is null or c->>'trigger' not in ('task_created','task_completed','task_reopened','status_changed','due_soon','overdue','milestone_completed','project_progress','schedule_daily','schedule_weekly','recurring_generated') or exists(select 1 from jsonb_object_keys(c) k where k not in ('trigger','conditions','actions','time','timezone','weekday','threshold','toStatus')) then raise exception 'Unsupported workflow trigger' using errcode='22023';end if;
 if jsonb_typeof(c->'conditions') is distinct from 'object' or exists(select 1 from jsonb_object_keys(c->'conditions') k where k not in ('priority','projectId','status','overdue','milestoneReady','dueWithinMinutes')) or jsonb_typeof(c->'actions') is distinct from 'array' or jsonb_array_length(c->'actions') not between 1 and 3 then raise exception 'Invalid conditions or action count' using errcode='22023';end if;
 if c->>'time' is null or c->>'time' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or not exists(select 1 from pg_timezone_names where name=c->>'timezone') or (c->>'weekday') is null or (c->>'weekday')::integer not between 0 and 6 or (c->>'threshold') is null or (c->>'threshold')::integer not between 1 and 100 or c->>'toStatus' is null or c->>'toStatus' not in ('Any','Backlog','To do','In progress','Blocked','Done') then raise exception 'Invalid schedule or threshold' using errcode='22023';end if;
 if c->'conditions' ? 'projectId' and not exists(select 1 from public.projects where id=(c->'conditions'->>'projectId')::uuid and workspace_id=w and archived_at is null) then raise exception 'Project unavailable' using errcode='23503';end if;
 if (c->'conditions' ? 'priority' and coalesce(c->'conditions'->>'priority','') not in ('Urgent','High','Medium','Low')) or (c->'conditions' ? 'status' and coalesce(c->'conditions'->>'status','') not in ('Backlog','To do','In progress','Blocked','Done')) or (c->'conditions' ? 'dueWithinMinutes' and coalesce((c->'conditions'->>'dueWithinMinutes')::integer,0) not between 15 and 2880) then raise exception 'Invalid task condition' using errcode='22023';end if;
 foreach v in array array['overdue','milestoneReady'] loop if c->'conditions' ? v and jsonb_typeof(c->'conditions'->v) is distinct from 'boolean' then raise exception 'Invalid boolean condition' using errcode='22023';end if;end loop;
 if not task_trigger and exists(select 1 from jsonb_object_keys(c->'conditions') k where k<>'projectId') then raise exception 'Task condition needs a task trigger' using errcode='22023';end if;
 for a in select value from jsonb_array_elements(c->'actions') loop
  if jsonb_typeof(a)<>'object' or a->>'type' is null or a->>'type' not in ('notify','flag','follow_up','status','review','planning') then raise exception 'Unsupported workflow action' using errcode='22023';end if;
  if exists(select 1 from jsonb_object_keys(a) k where k not in ('type','message','needsReview','title','minutes','priority','category','projectId','dueInDays','status','confirmed')) then raise exception 'Unsupported action field' using errcode='22023';end if;
  if a->>'type'='notify' and length(btrim(coalesce(a->>'message',''))) not between 1 and 180 then raise exception 'Enter notification text' using errcode='22023';end if;
  if a->>'type' in ('flag','status') and not task_trigger then raise exception 'Task action needs a task trigger' using errcode='22023';end if;
  if a->>'type'='flag' and jsonb_typeof(a->'needsReview') is distinct from 'boolean' then raise exception 'Invalid review flag' using errcode='22023';end if;
  if a->>'type'='status' and (coalesce(a->>'status','') not in ('To do','In progress','Blocked') or a->'confirmed' is distinct from 'true'::jsonb) then raise exception 'Explicit safe status authorization required' using errcode='22023';end if;
  if a->>'type'='follow_up' then
   if length(btrim(coalesce(a->>'title',''))) not between 1 and 180 or (a->>'minutes') is null or (a->>'minutes')::integer not between 0 and 480 or coalesce(a->>'priority','') not in ('Urgent','High','Medium','Low') or coalesce(a->>'category','') not in ('Development','Design','Client work','Outreach','Planning') or (a ? 'dueInDays' and coalesce((a->>'dueInDays')::integer,-1) not between 0 and 30) then raise exception 'Invalid follow-up template' using errcode='22023';end if;
   if nullif(a->>'projectId','') is not null and not exists(select 1 from public.projects where id=(a->>'projectId')::uuid and workspace_id=w and archived_at is null) then raise exception 'Follow-up project unavailable' using errcode='23503';end if;
  end if;
 end loop;
end $$;
create function public.hamid_workflow_command(p_workspace uuid,p_revision bigint,p_operation uuid,p_command jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare rev bigint;receipt jsonb;target uuid:=(p_command->>'id')::uuid;cmd text:=p_command->>'action';enabled_now boolean:=(p_command->>'enabled')::boolean;
begin
 if not hamid_private.is_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 select data_revision into rev from public.workspaces where id=p_workspace for update;select result into receipt from hamid_private.operation_receipts where workspace_id=p_workspace and id=p_operation;if receipt is not null then return receipt;end if;
 if p_revision is null or rev<>p_revision then raise exception 'Workspace changed' using errcode='40001';end if;
 if target is null or enabled_now is null or (enabled_now and p_command->'confirmed' is distinct from 'true'::jsonb) then raise exception 'Explicit activation required' using errcode='22023';end if;
 if exists(select 1 from public.workflow_rules where id=target and workspace_id<>p_workspace) then raise exception 'Rule unavailable' using errcode='42501';end if;
 if cmd='save' then
  perform hamid_private.validate_workflow(p_workspace,p_command->'config');
  if length(btrim(coalesce(p_command->>'name',''))) not between 1 and 100 or (not exists(select 1 from public.workflow_rules where id=target) and (select count(*) from public.workflow_rules where workspace_id=p_workspace)>=50) then raise exception 'Invalid workflow name or rule limit' using errcode='23514';end if;
  insert into public.workflow_rules(id,workspace_id,created_by,name,config,enabled,activated_at) values(target,p_workspace,auth.uid(),p_command->>'name',p_command->'config',enabled_now,clock_timestamp()) on conflict(id) do update set name=excluded.name,config=excluded.config,enabled=excluded.enabled,activated_at=clock_timestamp();
 elsif cmd='set_enabled' then
  update public.workflow_rules set enabled=enabled_now,activated_at=case when enabled_now and not enabled then clock_timestamp() else activated_at end where id=target and workspace_id=p_workspace;if not found then raise exception 'Rule unavailable' using errcode='42501';end if;
 else raise exception 'Unsupported workflow command' using errcode='22023';end if;
 receipt:=jsonb_build_object('saved',true,'id',target);insert into hamid_private.operation_receipts(workspace_id,id,kind,result) values(p_workspace,p_operation,'edit',receipt);return receipt;
end $$;
create function hamid_private.capture_workflow_event() returns trigger language plpgsql security definer set search_path='' as $$
declare kind_name text;origin_name text:=coalesce(nullif(current_setting('hamid.workflow_origin',true),''),'user');info jsonb;key_base text;pr uuid;before_progress numeric;after_progress numeric;total integer;done_count integer;
begin
 if not exists(select 1 from public.workflow_rules where workspace_id=new.workspace_id and enabled) then return new;end if;
 key_base:=tg_table_name||':'||new.id||':'||new.updated_at::text;
 if tg_table_name='tasks' then
  pr:=new.project_id;if origin_name<>'workflow' and new.recurrence_rule_id is not null and tg_op='INSERT' then origin_name:='recurrence';end if;
  info:=jsonb_build_object('status',new.status,'epoch',new.notification_epoch);
  kind_name:=case when tg_op='INSERT' then 'task_created' when old.status<>'Done' and new.status='Done' then 'task_completed' when old.status='Done' and new.status<>'Done' then 'task_reopened' else null end;
  if kind_name is not null then insert into public.workflow_events(workspace_id,source_key,kind,subject_id,subject_type,project_id,payload,origin,depth) values(new.workspace_id,key_base||':'||kind_name,kind_name,new.id,'task',pr,info,origin_name,case when origin_name='workflow' then 1 else 0 end) on conflict do nothing;end if;
  if tg_op='UPDATE' and old.status<>new.status then insert into public.workflow_events(workspace_id,source_key,kind,subject_id,subject_type,project_id,payload,origin,depth) values(new.workspace_id,key_base||':status_changed','status_changed',new.id,'task',pr,info,origin_name,case when origin_name='workflow' then 1 else 0 end) on conflict do nothing;end if;
  if tg_op='INSERT' and new.recurrence_rule_id is not null then insert into public.workflow_events(workspace_id,source_key,kind,subject_id,subject_type,project_id,payload,origin,depth) values(new.workspace_id,key_base||':recurring_generated','recurring_generated',new.id,'task',pr,info,origin_name,case when origin_name='workflow' then 1 else 0 end) on conflict do nothing;end if;
  if pr is not null and tg_op='UPDATE' and (old.status='Done') is distinct from (new.status='Done') then
   select count(*),count(*) filter(where status='Done') into total,done_count from public.tasks where project_id=pr and archived_at is null;
   if total>0 then after_progress:=done_count::numeric*100/total;before_progress:=(done_count+case when old.status='Done' then 1 else -1 end)::numeric*100/total;
    insert into public.workflow_events(workspace_id,source_key,kind,subject_id,subject_type,project_id,payload,origin,depth) values(new.workspace_id,key_base||':project_progress','project_progress',pr,'project',pr,jsonb_build_object('before',before_progress,'after',after_progress),origin_name,case when origin_name='workflow' then 1 else 0 end) on conflict do nothing;
   end if;
  end if;
 elsif new.status='Completed' and (tg_op='INSERT' or old.status<>'Completed') then
  insert into public.workflow_events(workspace_id,source_key,kind,subject_id,subject_type,project_id,origin,depth) values(new.workspace_id,key_base||':milestone_completed','milestone_completed',new.id,'milestone',new.project_id,origin_name,case when origin_name='workflow' then 1 else 0 end) on conflict do nothing;
 end if;
 return new;
end $$;
create trigger workflow_event after insert or update on public.tasks for each row execute function hamid_private.capture_workflow_event();
create trigger workflow_event after insert or update on public.project_milestones for each row execute function hamid_private.capture_workflow_event();
create function hamid_private.workflow_matches(c jsonb,e public.workflow_events,p_now timestamptz) returns boolean language plpgsql stable set search_path='' as $$
declare t public.tasks;condition jsonb:=c->'conditions';due_time timestamptz;ready boolean;
begin
 if c->>'trigger'<>e.kind or e.depth<>0 or e.origin='workflow' then return false;end if;
 if condition ? 'projectId' and (condition->>'projectId')::uuid is distinct from e.project_id then return false;end if;
 if e.kind='project_progress' and not ((e.payload->>'before')::numeric<(c->>'threshold')::numeric and (e.payload->>'after')::numeric>=(c->>'threshold')::numeric) then return false;end if;
 if e.subject_type='task' then
  select * into t from public.tasks where id=e.subject_id and workspace_id=e.workspace_id and archived_at is null;if not found then return false;end if;
  if e.kind='task_completed' and t.status<>'Done' then return false;end if;
  if e.kind='task_reopened' and t.status='Done' then return false;end if;
  if e.kind='status_changed' and ((c->>'toStatus'<>'Any' and c->>'toStatus'<>t.status) or t.status<>e.payload->>'status') then return false;end if;
  if condition ? 'priority' and condition->>'priority'<>t.priority then return false;end if;
  if condition ? 'status' and condition->>'status'<>t.status then return false;end if;
  due_time:=coalesce(t.due_at,(t.due_date+time '23:59:59') at time zone 'Asia/Karachi');
  if e.kind='overdue' and (t.status='Done' or due_time is null or due_time>=p_now) then return false;end if;
  if e.kind='due_soon' and (t.status='Done' or due_time is null or due_time<p_now or due_time>p_now+coalesce((condition->>'dueWithinMinutes')::integer,2880)*interval '1 minute') then return false;end if;
  if condition ? 'overdue' and (condition->>'overdue')::boolean is distinct from coalesce(due_time<p_now,false) then return false;end if;
  if condition ? 'dueWithinMinutes' and (due_time is null or due_time<p_now or due_time>p_now+(condition->>'dueWithinMinutes')::integer*interval '1 minute') then return false;end if;
  if condition ? 'milestoneReady' then
   ready:=not exists(select 1 from public.task_intelligence i join public.project_milestones m on m.id=i.milestone_id join public.project_milestones prior on prior.project_id=m.project_id and prior.position<m.position and prior.status<>'Completed' where i.task_id=t.id);
   if ready is distinct from (condition->>'milestoneReady')::boolean then return false;end if;
  end if;
 elsif e.subject_type='milestone' and not exists(select 1 from public.project_milestones where id=e.subject_id and workspace_id=e.workspace_id and status='Completed') then return false;
 elsif e.subject_type='project' and not exists(select 1 from public.projects where id=e.subject_id and workspace_id=e.workspace_id and archived_at is null) then return false;end if;
 return true;
end $$;
create function hamid_private.generate_workflow_events(p_now timestamptz) returns void language plpgsql security definer set search_path='' as $$
declare t record;r public.workflow_rules;d date;scheduled timestamptz;kind_name text;
begin
 for t in select x.* from public.tasks x join public.workspaces w on w.id=x.workspace_id left join hamid_private.workflow_task_checks c on c.task_id=x.id where x.status<>'Done' and x.archived_at is null and hamid_private.owner_active(w.id,w.owner_id) and exists(select 1 from public.workflow_rules source_rule where source_rule.workspace_id=w.id and source_rule.enabled and source_rule.config->>'trigger' in ('due_soon','overdue')) order by c.checked_at nulls first,x.id limit 200 loop
  kind_name:=case when coalesce(t.due_at,(t.due_date+time '23:59:59') at time zone 'Asia/Karachi')<p_now then 'overdue' when coalesce(t.due_at,(t.due_date+time '23:59:59') at time zone 'Asia/Karachi')<=p_now+interval '2 days' then 'due_soon' else null end;
  if kind_name is not null then
   for r in select * from public.workflow_rules where workspace_id=t.workspace_id and enabled and config->>'trigger'=kind_name loop
    if kind_name='overdue' or coalesce(t.due_at,(t.due_date+time '23:59:59') at time zone 'Asia/Karachi')<=p_now+coalesce((r.config->'conditions'->>'dueWithinMinutes')::integer,2880)*interval '1 minute' then
     insert into public.workflow_events(workspace_id,source_key,kind,subject_id,subject_type,project_id,target_rule_id,payload,origin) values(t.workspace_id,kind_name||':'||r.id||':'||t.id||':'||t.notification_epoch,kind_name,t.id,'task',t.project_id,r.id,jsonb_build_object('epoch',t.notification_epoch,'status',t.status),'schedule') on conflict do nothing;
    end if;
   end loop;
  end if;
  insert into hamid_private.workflow_task_checks values(t.id,p_now) on conflict(task_id) do update set checked_at=excluded.checked_at;
 end loop;
 for r in select source_rule.* from public.workflow_rules source_rule where source_rule.enabled and source_rule.config->>'trigger' in ('schedule_daily','schedule_weekly') and hamid_private.owner_active(source_rule.workspace_id,source_rule.created_by) order by source_rule.id limit 100 loop
  d:=(p_now at time zone (r.config->>'timezone'))::date;scheduled:=(d+(r.config->>'time')::time) at time zone (r.config->>'timezone');
  if scheduled>=r.activated_at and scheduled<=p_now and (r.config->>'trigger'='schedule_daily' or extract(dow from d)::integer=(r.config->>'weekday')::integer) then
   insert into public.workflow_events(workspace_id,source_key,kind,subject_id,subject_type,target_rule_id,origin,occurred_at) values(r.workspace_id,'schedule:'||r.id||':'||d,r.config->>'trigger',r.id,'schedule',r.id,'schedule',scheduled) on conflict do nothing;
  end if;
 end loop;
end $$;
create function hamid_private.run_workflows(p_now timestamptz default clock_timestamp(),p_limit integer default 50) returns integer language plpgsql security definer set search_path='' as $$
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
      perform hamid_private.emit_reminder(e.workspace_id,actor,'workflow:'||run.id||':'||idx,'workflow',case item->>'type' when 'review' then 'Review your next step' when 'planning' then 'Revisit your daily plan' else item->>'message' end,'Workflow · '||r.name,case when item->>'type'='planning' then '/planner' when item->>'type'='review' then '/today' else '/tasks' end,50,p_now);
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
create function public.hamid_workflow_history(p_workspace uuid,p_before timestamptz default null,p_before_id uuid default null,p_limit integer default 20) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not hamid_private.is_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if p_limit is null or p_limit not between 1 and 50 then raise exception 'Invalid page size' using errcode='22023';end if;
 return coalesce((select jsonb_agg(to_jsonb(r)||jsonb_build_object('actions',coalesce((select jsonb_agg(jsonb_build_object('action_type',a.action_type,'status',a.status,'result_id',a.result_id) order by a.action_index) from public.workflow_action_executions a where a.run_id=r.id),'[]'::jsonb)) order by started_at desc,id desc) from (select * from public.workflow_runs where workspace_id=p_workspace and (p_before is null or (started_at,id)<(p_before,coalesce(p_before_id,'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid))) order by started_at desc,id desc limit p_limit) r),'[]'::jsonb);
end $$;
alter function public.hamid_intelligence_snapshot(uuid,bigint) set schema hamid_private;
alter function hamid_private.hamid_intelligence_snapshot(uuid,bigint) rename to notification_snapshot;
revoke all on function hamid_private.notification_snapshot(uuid,bigint) from public,anon,authenticated;
create function public.hamid_intelligence_snapshot(p_workspace uuid,p_revision bigint) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin return hamid_private.notification_snapshot(p_workspace,p_revision)||jsonb_build_object('workflows',coalesce((select jsonb_agg(to_jsonb(r) order by created_at desc) from public.workflow_rules r where workspace_id=p_workspace),'[]'::jsonb),'workflowRuns',public.hamid_workflow_history(p_workspace));end $$;
revoke all on all functions in schema hamid_private from public,anon,authenticated;
grant execute on function hamid_private.is_owner(uuid) to authenticated;
revoke all on function public.hamid_workflow_command(uuid,bigint,uuid,jsonb),public.hamid_workflow_history(uuid,timestamptz,uuid,integer),public.hamid_intelligence_snapshot(uuid,bigint) from public,anon,authenticated;
grant execute on function public.hamid_workflow_command(uuid,bigint,uuid,jsonb),public.hamid_workflow_history(uuid,timestamptz,uuid,integer),public.hamid_intelligence_snapshot(uuid,bigint) to authenticated;
commit;

