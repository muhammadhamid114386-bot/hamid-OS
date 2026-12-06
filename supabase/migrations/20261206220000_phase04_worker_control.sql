begin;
create table hamid_private.worker_control (
 singleton boolean primary key default true check(singleton),enabled boolean not null default false,recurrence boolean not null default false,reminders boolean not null default false,workflows boolean not null default false,
 updated_at timestamptz not null default now()
);
insert into hamid_private.worker_control(singleton) values(true);
revoke all on hamid_private.worker_control,hamid_private.worker_runs,hamid_private.task_reminder_checks,hamid_private.workflow_task_checks from public,anon,authenticated;
alter table hamid_private.worker_runs add column details jsonb not null default '{}';
create function hamid_private.phase04_tick() returns jsonb language plpgsql security definer set search_path='' as $$
declare flags hamid_private.worker_control;run_id bigint;total_processed integer:=0;error_count integer:=0;n integer;run_details jsonb:='{}';stamp timestamptz:=clock_timestamp();
begin
 if not pg_try_advisory_xact_lock(6040000) then return jsonb_build_object('skipped','already_running');end if;
 select * into flags from hamid_private.worker_control where singleton;
 if not coalesce(flags.enabled,false) then return jsonb_build_object('skipped','disabled');end if;
 insert into hamid_private.worker_runs default values returning id into run_id;
 if flags.recurrence then begin n:=hamid_private.run_recurrence(stamp,50);total_processed:=total_processed+n;run_details:=run_details||jsonb_build_object('recurrence',n);exception when others then error_count:=error_count+1;run_details:=run_details||jsonb_build_object('recurrence_error',sqlstate);end;end if;
 if flags.workflows then begin n:=hamid_private.run_workflows(stamp,50);total_processed:=total_processed+n;run_details:=run_details||jsonb_build_object('workflows',n);exception when others then error_count:=error_count+1;run_details:=run_details||jsonb_build_object('workflow_error',sqlstate);end;end if;
 if flags.reminders then begin n:=hamid_private.run_reminders(stamp,200);total_processed:=total_processed+n;run_details:=run_details||jsonb_build_object('reminders',n);exception when others then error_count:=error_count+1;run_details:=run_details||jsonb_build_object('reminder_error',sqlstate);end;end if;
 update hamid_private.worker_runs set finished_at=clock_timestamp(),processed=total_processed,errors=error_count,status=case when error_count=0 then 'completed' else 'partial_failure' end,details=run_details where id=run_id;
 -- Bounded operational retention: never delete business tasks, plans or reflections.
 delete from hamid_private.worker_runs where id in(select id from hamid_private.worker_runs where started_at<stamp-interval '30 days' order by id limit 500);
 delete from public.workflow_events where id in(select id from public.workflow_events e where occurred_at<stamp-interval '90 days' and (processed_at is not null or depth>0) and not exists(select 1 from public.workflow_runs r where r.event_id=e.id and r.status='failed' and r.attempts<3) order by occurred_at limit 200);
 delete from public.reminder_events where id in(select id from public.reminder_events where status in ('dismissed','cancelled') and updated_at<stamp-interval '90 days' order by updated_at limit 200);
 return jsonb_build_object('id',run_id,'processed',total_processed,'errors',error_count,'details',run_details);
end $$;
revoke all on function hamid_private.phase04_tick() from public,anon,authenticated;
create function public.hamid_intelligence_health(p_workspace uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare f hamid_private.worker_control;r hamid_private.worker_runs;
begin
 if not hamid_private.is_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 select * into f from hamid_private.worker_control where singleton;select * into r from hamid_private.worker_runs order by id desc limit 1;
 return jsonb_build_object('enabled',f.enabled,'recurrence',f.recurrence,'reminders',f.reminders,'workflows',f.workflows,'lastRunAt',r.finished_at,'lastStatus',r.status,'errors',r.errors,'failedSchedules',(select count(*) from public.recurrence_rules where workspace_id=p_workspace and last_error is not null),'failedWorkflows',(select count(*) from public.workflow_runs where workspace_id=p_workspace and status='failed' and attempts>=3));
end $$;
revoke all on function public.hamid_intelligence_health(uuid) from public,anon,authenticated;grant execute on function public.hamid_intelligence_health(uuid) to authenticated;
alter function public.hamid_intelligence_snapshot(uuid,bigint) set schema hamid_private;
alter function hamid_private.hamid_intelligence_snapshot(uuid,bigint) rename to productivity_snapshot;
revoke all on function hamid_private.productivity_snapshot(uuid,bigint) from public,anon,authenticated;
create function public.hamid_intelligence_snapshot(p_workspace uuid,p_revision bigint) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin return hamid_private.productivity_snapshot(p_workspace,p_revision)||jsonb_build_object('health',public.hamid_intelligence_health(p_workspace));end $$;
revoke all on function public.hamid_intelligence_snapshot(uuid,bigint) from public,anon,authenticated;grant execute on function public.hamid_intelligence_snapshot(uuid,bigint) to authenticated;
commit;
