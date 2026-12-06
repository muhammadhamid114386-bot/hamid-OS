begin;
alter function hamid_private.run_recurrence(timestamptz,integer) rename to run_recurrence_base;
create function hamid_private.run_recurrence(p_now timestamptz default clock_timestamp(),p_limit integer default 50) returns integer language plpgsql security definer set search_path='' as $$
declare prior_origin text:=coalesce(current_setting('hamid.recurrence_origin',true),'');n integer;
begin
 perform set_config('hamid.recurrence_origin','generation',true);n:=hamid_private.run_recurrence_base(p_now,p_limit);perform set_config('hamid.recurrence_origin',prior_origin,true);return n;
exception when others then perform set_config('hamid.recurrence_origin',prior_origin,true);raise;
end $$;
create function hamid_private.checklist_occurrence_override() returns trigger language plpgsql security definer set search_path='' as $$
declare parent uuid:=case when tg_op='DELETE' then old.task_id else new.task_id end;t public.tasks;
begin
 if current_setting('hamid.recurrence_origin',true) is distinct from 'generation' and (tg_op<>'UPDATE' or (new.title,new.is_completed,new.position) is distinct from (old.title,old.is_completed,old.position)) then
  select * into t from public.tasks where id=parent;
  if t.recurrence_rule_id is not null then insert into public.recurrence_exceptions(workspace_id,rule_id,occurrence_key,action) values(t.workspace_id,t.recurrence_rule_id,t.occurrence_key,'override') on conflict(rule_id,occurrence_key) do update set action=case when public.recurrence_exceptions.action='skip' then 'skip' else 'override' end;end if;
 end if;return case when tg_op='DELETE' then old else new end;
end $$;
create trigger checklist_occurrence_override after insert or update or delete on public.subtasks for each row execute function hamid_private.checklist_occurrence_override();
revoke all on function hamid_private.run_recurrence(timestamptz,integer),hamid_private.checklist_occurrence_override() from public,anon,authenticated;
-- Recurrence future edits replace untouched pending occurrences; completed/customized history stays.
alter function public.hamid_recurrence_command(uuid,bigint,uuid,jsonb) set schema hamid_private;
alter function hamid_private.hamid_recurrence_command(uuid,bigint,uuid,jsonb) rename to recurrence_command_base;
revoke all on function hamid_private.recurrence_command_base(uuid,bigint,uuid,jsonb) from public,anon,authenticated;
create function public.hamid_recurrence_command(p_workspace uuid,p_revision bigint,p_operation uuid,p_command jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare receipt jsonb;ids uuid[];replacement uuid;cutoff date;
begin
 if not hamid_private.is_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 perform 1 from public.workspaces where id=p_workspace for update;select result into receipt from hamid_private.operation_receipts where workspace_id=p_workspace and id=p_operation;if receipt is not null then return receipt;end if;
 if p_command->>'action'='replace_future' then
  cutoff:=(p_command->'config'->>'startsOn')::date;replacement:=(p_command->>'replacementId')::uuid;
  select array_agg(t.id) into ids from public.tasks t where t.workspace_id=p_workspace and t.recurrence_rule_id=(p_command->>'id')::uuid and t.occurrence_key>=cutoff and t.status<>'Done' and t.archived_at is null and not exists(select 1 from public.recurrence_exceptions e where e.rule_id=t.recurrence_rule_id and e.occurrence_key=t.occurrence_key);
 end if;
 receipt:=hamid_private.recurrence_command_base(p_workspace,p_revision,p_operation,p_command);
 if ids is not null then
  delete from public.recurrence_exceptions e where rule_id=replacement and occurrence_key in(select occurrence_key from public.tasks where id=any(ids));
  update public.tasks set archived_at=clock_timestamp() where id=any(ids);
 end if;
 return receipt;
end $$;
revoke all on function public.hamid_recurrence_command(uuid,bigint,uuid,jsonb) from public,anon,authenticated;grant execute on function public.hamid_recurrence_command(uuid,bigint,uuid,jsonb) to authenticated;
-- The SQL planner independently enforces project readiness, including direct authenticated RPC calls.
alter function public.hamid_planner_command(uuid,bigint,uuid,jsonb) set schema hamid_private;
alter function hamid_private.hamid_planner_command(uuid,bigint,uuid,jsonb) rename to availability_planner_command;
revoke all on function hamid_private.availability_planner_command(uuid,bigint,uuid,jsonb) from public,anon,authenticated;
create function public.hamid_planner_command(p_workspace uuid,p_revision bigint,p_operation uuid,p_command jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare receipt jsonb;b jsonb;task public.tasks;old_plan public.daily_plans;
begin
 if not hamid_private.is_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 perform 1 from public.workspaces where id=p_workspace for update;select result into receipt from hamid_private.operation_receipts where workspace_id=p_workspace and id=p_operation;if receipt is not null then return receipt;end if;
 if p_command->>'action'='accept' then
  select * into old_plan from public.daily_plans where workspace_id=p_workspace and user_id=auth.uid() and plan_date=(p_command->>'date')::date;
  for b in select value from jsonb_array_elements(p_command->'blocks') where value->>'kind'='task' loop
   select * into task from public.tasks where id=(b->>'taskId')::uuid and workspace_id=p_workspace;
   if task.project_id is not null and exists(select 1 from public.projects where id=task.project_id and (archived_at is not null or status<>'Active')) and not exists(select 1 from public.daily_plan_blocks where plan_id=old_plan.id and id=(b->>'id')::uuid and starts_at=(b->>'start')::timestamptz and ends_at=(b->>'end')::timestamptz and task_id=task.id) then raise exception 'Project is not ready for planning' using errcode='23514';end if;
  end loop;
 end if;
 return hamid_private.availability_planner_command(p_workspace,p_revision,p_operation,p_command);
end $$;
revoke all on function public.hamid_planner_command(uuid,bigint,uuid,jsonb) from public,anon,authenticated;grant execute on function public.hamid_planner_command(uuid,bigint,uuid,jsonb) to authenticated;
create index if not exists recurrence_creator on public.recurrence_rules(created_by);
create index if not exists recurrence_project on public.recurrence_rules(project_id,workspace_id);
create index if not exists planning_settings_user on public.planning_settings(user_id);
create index if not exists daily_plans_user on public.daily_plans(user_id);
create index if not exists notification_preferences_user on public.notification_preferences(user_id);
create index if not exists reminder_events_user on public.reminder_events(user_id);
create index if not exists notification_actions_user on public.notification_actions(user_id);
create index if not exists workflow_rules_creator on public.workflow_rules(created_by);
create index if not exists daily_reflections_user on public.daily_reflections(user_id);
commit;
