begin;
create table public.daily_reflections (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id),user_id uuid not null references public.profiles(id),reflection_date date not null,
 notes text not null default '' check(length(notes)<=2000),carry_forward uuid[] not null default '{}' check(cardinality(carry_forward)<=50),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(workspace_id,user_id,reflection_date)
);
create index reflection_scope on public.daily_reflections(workspace_id,reflection_date desc);
alter table public.daily_reflections enable row level security;revoke all on public.daily_reflections from public,anon,authenticated;grant select on public.daily_reflections to authenticated;
create policy owner_read on public.daily_reflections for select to authenticated using(hamid_private.is_owner(workspace_id));
create trigger prepare_record before insert or update on public.daily_reflections for each row execute function hamid_private.prepare_record();
create trigger record_change after insert or update or delete on public.daily_reflections for each row execute function hamid_private.intelligence_changed();
create function public.hamid_reflection_command(p_workspace uuid,p_revision bigint,p_operation uuid,p_command jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare rev bigint;receipt jsonb;ids uuid[];d date:=(p_command->>'date')::date;
begin
 if not hamid_private.is_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 select data_revision into rev from public.workspaces where id=p_workspace for update;select result into receipt from hamid_private.operation_receipts where workspace_id=p_workspace and id=p_operation;if receipt is not null then return receipt;end if;
 if p_revision is null or rev<>p_revision then raise exception 'Workspace changed' using errcode='40001';end if;
 if p_command->>'action' is distinct from 'save' or d is null or d>(clock_timestamp() at time zone 'Asia/Karachi')::date or length(coalesce(p_command->>'notes',''))>2000 or jsonb_typeof(p_command->'carryForward') is distinct from 'array' or jsonb_array_length(p_command->'carryForward')>50 then raise exception 'Invalid reflection' using errcode='22023';end if;
 ids:=array(select distinct value::uuid from jsonb_array_elements_text(p_command->'carryForward'));
 if exists(select 1 from unnest(ids) target where not exists(select 1 from public.tasks where id=target and workspace_id=p_workspace and archived_at is null and status<>'Done')) then raise exception 'Carry-forward task unavailable' using errcode='23503';end if;
 insert into public.daily_reflections(workspace_id,user_id,reflection_date,notes,carry_forward) values(p_workspace,auth.uid(),d,coalesce(p_command->>'notes',''),ids) on conflict(workspace_id,user_id,reflection_date) do update set notes=excluded.notes,carry_forward=excluded.carry_forward;
 receipt:=jsonb_build_object('saved',true);insert into hamid_private.operation_receipts(workspace_id,id,kind,result) values(p_workspace,p_operation,'edit',receipt);return receipt;
end $$;
alter function public.hamid_intelligence_snapshot(uuid,bigint) set schema hamid_private;
alter function hamid_private.hamid_intelligence_snapshot(uuid,bigint) rename to workflow_snapshot;
revoke all on function hamid_private.workflow_snapshot(uuid,bigint) from public,anon,authenticated;
create function public.hamid_intelligence_snapshot(p_workspace uuid,p_revision bigint) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin return hamid_private.workflow_snapshot(p_workspace,p_revision)||jsonb_build_object('reflections',coalesce((select jsonb_agg(to_jsonb(x) order by reflection_date desc) from (select * from public.daily_reflections where workspace_id=p_workspace and user_id=auth.uid() order by reflection_date desc limit 90) x),'[]'::jsonb),
 'milestoneCompletions',coalesce((select jsonb_agg(jsonb_build_object('id',id,'at',completed_at)) from public.project_milestones where workspace_id=p_workspace and status='Completed' and completed_at is not null),'[]'::jsonb),
 'focusHours',coalesce((select jsonb_agg(jsonb_build_object('date',bucket_date,'hour',bucket_hour,'seconds',seconds) order by bucket_date,bucket_hour) from (select (hour_start at time zone 'Asia/Karachi')::date bucket_date,extract(hour from hour_start at time zone 'Asia/Karachi')::integer bucket_hour,sum(least(s.duration_seconds,extract(epoch from (s.ended_at-s.started_at)))*extract(epoch from (least(s.ended_at,hour_start+interval '1 hour')-greatest(s.started_at,hour_start)))/extract(epoch from (s.ended_at-s.started_at))) seconds from public.focus_segments s join public.focus_sessions f on f.id=s.session_id cross join lateral generate_series(date_trunc('hour',s.started_at),s.ended_at-interval '1 microsecond',interval '1 hour') hour_start where s.workspace_id=p_workspace and f.user_id=auth.uid() and f.source='timer' and f.status in ('completed','stopped') and s.ended_at>s.started_at and s.duration_seconds>0 group by 1,2) buckets),'[]'::jsonb));end $$;
revoke all on function public.hamid_reflection_command(uuid,bigint,uuid,jsonb),public.hamid_intelligence_snapshot(uuid,bigint) from public,anon,authenticated;
grant execute on function public.hamid_reflection_command(uuid,bigint,uuid,jsonb),public.hamid_intelligence_snapshot(uuid,bigint) to authenticated;
commit;

