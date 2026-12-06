begin;
create function public.hamid_focus_transition(p_workspace uuid,p_action text,p_operation uuid,p_session uuid default null,p_task uuid default null,p_planned integer default 1500) returns jsonb language plpgsql security definer set search_path = '' as $$
declare f public.focus_sessions%rowtype; receipt jsonb; before_revision bigint; after_revision bigint; stamp timestamptz:=clock_timestamp(); elapsed numeric; segment_start timestamptz; segment_end timestamptz; boundary timestamptz; expired boolean:=false; was_running boolean:=false; sessions jsonb; activity jsonb;
begin
  if not hamid_private.is_owner(p_workspace) then raise exception 'Private workspace access denied' using errcode='42501'; end if;
  if p_action not in ('start','pause','resume','stop','heartbeat') then raise exception 'Invalid focus action' using errcode='22023'; end if;
  select data_revision into before_revision from public.workspaces where id=p_workspace for update;
  select result into receipt from hamid_private.operation_receipts where workspace_id=p_workspace and id=p_operation;
  if receipt is not null then return receipt; end if;
  if p_action='start' then
    if p_planned is null or p_planned<60 or p_planned>21600 then raise exception 'Invalid focus duration' using errcode='22023'; end if;
    if exists(select 1 from public.focus_sessions where user_id=auth.uid() and status in ('running','paused')) then raise exception 'A focus session is already open; resume or stop it first' using errcode='40001'; end if;
    if p_task is not null and not exists(select 1 from public.tasks where id=p_task and workspace_id=p_workspace and archived_at is null) then raise exception 'Task is unavailable' using errcode='23503'; end if;
    insert into public.focus_sessions(workspace_id,user_id,task_id,planned_seconds,status,started_at,running_since,lease_until)
    values(p_workspace,auth.uid(),p_task,p_planned,'running',stamp,stamp,stamp+interval '120 seconds') returning * into f;
  else
    select * into f from public.focus_sessions where id=p_session and workspace_id=p_workspace and user_id=auth.uid() for update;
    if f.id is null then raise exception 'Focus session is unavailable' using errcode='42501'; end if;
    was_running:=f.status='running';
    if f.status='running' then
      expired:=f.lease_until<stamp;
      elapsed:=greatest(0,least(extract(epoch from least(stamp,f.lease_until)-f.running_since),f.planned_seconds-f.duration_seconds));
      segment_start:=f.running_since; segment_end:=segment_start+elapsed*interval '1 second';
      while segment_start<segment_end loop
        boundary:=least(segment_end,(((segment_start at time zone 'Asia/Karachi')::date+1)::timestamp at time zone 'Asia/Karachi'));
        insert into public.focus_segments(workspace_id,session_id,started_at,ended_at,duration_seconds) values(p_workspace,f.id,segment_start,boundary,extract(epoch from boundary-segment_start));
        segment_start:=boundary;
      end loop;
      f.duration_seconds:=f.duration_seconds+elapsed;
      f.running_since:=null; f.lease_until:=null;
      if f.duration_seconds>=f.planned_seconds then f.status:='completed'; f.ended_at:=stamp;
      else f.status:='paused'; end if;
    end if;
    if p_action='stop' and f.status not in ('completed','stopped') then
      f.status:='stopped'; f.ended_at:=stamp;
    elsif p_action='resume' and f.status='paused' then
      f.status:='running'; f.running_since:=stamp; f.lease_until:=stamp+interval '120 seconds';
    elsif p_action='heartbeat' and was_running and not expired and f.status='paused' then
      f.status:='running'; f.running_since:=stamp; f.lease_until:=stamp+interval '120 seconds';
    end if;
    update public.focus_sessions set status=f.status,ended_at=f.ended_at,duration_seconds=f.duration_seconds,running_since=f.running_since,lease_until=f.lease_until where id=f.id returning * into f;
  end if;
  select data_revision into after_revision from public.workspaces where id=p_workspace;
  select coalesce(jsonb_agg(to_jsonb(s)||jsonb_build_object('days',case when s.source='legacy_import' then jsonb_build_object(s.recorded_date::text,s.duration_seconds) else coalesce((select jsonb_object_agg(d.day,d.seconds) from (select (g.started_at at time zone 'Asia/Karachi')::date::text as day,sum(g.duration_seconds) as seconds from public.focus_segments g where g.session_id=s.id and g.workspace_id=p_workspace group by 1) d),'{}') end) order by s.started_at desc),'[]') into sessions from public.focus_sessions s where s.workspace_id=p_workspace and s.user_id=auth.uid();
  select coalesce(jsonb_agg(to_jsonb(a) order by a.created_at desc),'[]') into activity from (select * from public.activity_events where workspace_id=p_workspace order by created_at desc limit 60) a;
  receipt:=jsonb_build_object('baseRevision',before_revision,'revision',after_revision,'serverNow',stamp,'focus',to_jsonb(f),'sessions',sessions,'activity',activity);
  insert into hamid_private.operation_receipts(workspace_id,id,kind,result) values(p_workspace,p_operation,'focus',receipt);
  return receipt;
end $$;
revoke all on function public.hamid_focus_transition(uuid,text,uuid,uuid,uuid,integer) from public,anon;
grant execute on function public.hamid_focus_transition(uuid,text,uuid,uuid,uuid,integer) to authenticated;
commit;
