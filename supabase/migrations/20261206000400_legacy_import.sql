begin;
-- One transaction covers both ordinary records and explicitly selected legacy focus logs.
create function public.hamid_import_workspace(p_workspace uuid,p_revision bigint,p_operation uuid,p_changes jsonb,p_sessions jsonb default '[]') returns jsonb language plpgsql security definer set search_path='' as $$
declare receipt jsonb; r jsonb; target uuid; task uuid; seconds numeric; stamp timestamptz; revision bigint;
begin
 if not hamid_private.is_owner(p_workspace) then raise exception 'Private workspace access denied' using errcode='42501';end if;
 perform 1 from public.workspaces where id=p_workspace for update;
 select result into receipt from hamid_private.operation_receipts where workspace_id=p_workspace and id=p_operation;
 if receipt is not null then return receipt||jsonb_build_object('duplicate',true);end if;
 if jsonb_typeof(p_sessions)<>'array' or jsonb_array_length(p_sessions)>200 then raise exception 'Invalid legacy focus logs' using errcode='22023';end if;
 perform public.hamid_commit_workspace(p_workspace,p_revision,p_operation,p_changes,'import');
 for r in select value from jsonb_array_elements(p_sessions) loop
  target:=(r->>'id')::uuid; task:=nullif(r->>'taskId','')::uuid;
  if exists(select 1 from public.focus_sessions where id=target and workspace_id<>p_workspace) then raise exception 'Unauthorized record' using errcode='42501';end if;
  if exists(select 1 from public.focus_sessions where id=target and workspace_id=p_workspace) then continue;end if;
  seconds:=(r->>'minutes')::numeric*60;
  if seconds is null or seconds<=0 or seconds>21600 or r->>'date' is null then raise exception 'Review the legacy focus duration and date' using errcode='22023';end if;
  if task is not null and not exists(select 1 from public.tasks where id=task and workspace_id=p_workspace) then raise exception 'Unavailable focus task' using errcode='23503';end if;
  -- Legacy storage recorded a date and minutes only. This placeholder is never presented as a precise timer start.
  stamp:=((r->>'date')::date+time '12:00') at time zone 'Asia/Karachi';
  insert into public.focus_sessions(id,workspace_id,user_id,task_id,status,started_at,ended_at,planned_seconds,duration_seconds,source,recorded_date)
  values(target,p_workspace,auth.uid(),task,'stopped',stamp,stamp+seconds*interval '1 second',greatest(60,ceil(seconds)::integer),seconds,'legacy_import',(r->>'date')::date);
 end loop;
 select data_revision into revision from public.workspaces where id=p_workspace;
 receipt:=jsonb_build_object('revision',revision,'duplicate',false);
 update hamid_private.operation_receipts set result=receipt where workspace_id=p_workspace and id=p_operation;
 return receipt;
end $$;
revoke all on function public.hamid_import_workspace(uuid,bigint,uuid,jsonb,jsonb) from public,anon;
grant execute on function public.hamid_import_workspace(uuid,bigint,uuid,jsonb,jsonb) to authenticated;
commit;
