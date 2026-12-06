begin;
alter function public.hamid_planner_command(uuid,bigint,uuid,jsonb) set schema hamid_private;
alter function hamid_private.hamid_planner_command(uuid,bigint,uuid,jsonb) rename to planner_command_base;
revoke all on function hamid_private.planner_command_base(uuid,bigint,uuid,jsonb) from public,anon,authenticated;
create function public.hamid_planner_command(p_workspace uuid,p_revision bigint,p_operation uuid,p_command jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare receipt jsonb;limit_minutes integer;used numeric;
begin
 if not hamid_private.is_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 perform 1 from public.workspaces where id=p_workspace for update;
 select result into receipt from hamid_private.operation_receipts where workspace_id=p_workspace and id=p_operation;if receipt is not null then return receipt;end if;
 receipt:=hamid_private.planner_command_base(p_workspace,p_revision,p_operation,p_command);
 if p_command->>'action'='accept' and p_command ? 'availableMinutes' then
  limit_minutes:=(p_command->>'availableMinutes')::integer;
  if limit_minutes is null or limit_minutes not between 15 and 1440 then raise exception 'Invalid available minutes' using errcode='22023';end if;
  select coalesce(sum(extract(epoch from ((b->>'end')::timestamptz-(b->>'start')::timestamptz))/60),0) into used from jsonb_array_elements(p_command->'blocks') b where b->>'kind'<>'break';
  if used>limit_minutes then raise exception 'Plan exceeds requested availability' using errcode='23514';end if;
  update public.daily_plans set capacity=least(capacity,limit_minutes) where workspace_id=p_workspace and user_id=auth.uid() and plan_date=(p_command->>'date')::date;
 end if;
 return receipt;
end $$;
create function public.hamid_approve_intelligence(p_workspace uuid,p_revision bigint,p_operation uuid,p_feature text,p_command jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare receipt jsonb;
begin
 if not hamid_private.is_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 if p_feature='planner' and p_command->>'action'='accept' then receipt:=public.hamid_planner_command(p_workspace,p_revision,p_operation,p_command);
 elsif p_feature='recurrence' and p_command->>'action'='create' and (p_command->>'id')::uuid=p_operation then receipt:=public.hamid_recurrence_command(p_workspace,p_revision,p_operation,p_command);
 else raise exception 'Unsupported approved action' using errcode='22023';end if;
 update hamid_private.operation_receipts set kind='assistant' where workspace_id=p_workspace and id=p_operation;return receipt;
end $$;
revoke all on function public.hamid_planner_command(uuid,bigint,uuid,jsonb),public.hamid_approve_intelligence(uuid,bigint,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.hamid_planner_command(uuid,bigint,uuid,jsonb),public.hamid_approve_intelligence(uuid,bigint,uuid,text,jsonb) to authenticated;
commit;
