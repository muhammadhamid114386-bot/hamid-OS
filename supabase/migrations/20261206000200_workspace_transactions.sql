begin;
create function hamid_private.check_version(p_table text,p_id uuid,p_workspace uuid,p_expected timestamptz) returns void language plpgsql security definer set search_path = '' as $$
declare w uuid; stamp timestamptz;
begin
  if p_table not in ('tasks','projects','goals') then raise exception 'Invalid entity' using errcode='22023'; end if;
  execute format('select workspace_id,updated_at from public.%I where id=$1',p_table) into w,stamp using p_id;
  if w is not null and w<>p_workspace then raise exception 'Unauthorized record' using errcode='42501'; end if;
  if (w is null and p_expected is not null) or (w is not null and (p_expected is null or stamp<>p_expected)) then raise exception 'Record changed on another device; review before saving' using errcode='40001'; end if;
end $$;
revoke all on function hamid_private.check_version(text,uuid,uuid,timestamptz) from public;

create function public.hamid_commit_workspace(p_workspace uuid,p_revision bigint,p_operation uuid,p_changes jsonb,p_kind text default 'edit') returns jsonb language plpgsql security definer set search_path = '' as $$
declare revision bigint; receipt jsonb; entry jsonb; r jsonb; item jsonb; target uuid; parent uuid; seq integer; table_name text; total integer:=0;
begin
  if not hamid_private.is_owner(p_workspace) then raise exception 'Private workspace access denied' using errcode='42501'; end if;
  select data_revision into revision from public.workspaces where id=p_workspace for update;
  select result into receipt from hamid_private.operation_receipts where workspace_id=p_workspace and id=p_operation;
  if receipt is not null then return receipt||jsonb_build_object('duplicate',true); end if;
  if p_revision is null or revision<>p_revision then raise exception 'Workspace changed on another device; refresh and review before saving' using errcode='40001'; end if;
  if p_kind not in ('edit','assistant','import') or jsonb_typeof(p_changes)<>'object' then raise exception 'Invalid changes' using errcode='22023'; end if;
  if exists(select 1 from jsonb_object_keys(p_changes) k where k not in ('projects','tasks','goals','preferences','reminders')) then raise exception 'Unsupported changes' using errcode='22023'; end if;
  foreach table_name in array array['projects','tasks','goals'] loop
    total:=total+jsonb_array_length(coalesce(p_changes->table_name->'upsert','[]'))+jsonb_array_length(coalesce(p_changes->table_name->'delete','[]'));
  end loop;
  if total>200 then raise exception 'Too many changes in one request' using errcode='22023'; end if;
  -- Parents are saved before their children; every record checks its original timestamp.
  for entry in select value from jsonb_array_elements(coalesce(p_changes->'projects'->'upsert','[]')) loop
    r:=entry->'record'; target:=(r->>'id')::uuid;
    if p_kind='import' and exists(select 1 from public.projects where id=target and workspace_id=p_workspace) then continue; end if;
    perform hamid_private.check_version('projects',target,p_workspace,(entry->>'expectedUpdatedAt')::timestamptz);
    insert into public.projects(id,workspace_id,created_by,name,description,category,status,start_date,target_date,notes,archived_at)
    values(target,p_workspace,auth.uid(),r->>'name',coalesce(r->>'description',''),r->>'category',r->>'status',nullif(r->>'start','')::date,nullif(r->>'target','')::date,coalesce(r->>'notes',''),(r->>'archivedAt')::timestamptz)
    on conflict(id) do update set name=excluded.name,description=excluded.description,category=excluded.category,status=excluded.status,start_date=excluded.start_date,target_date=excluded.target_date,notes=excluded.notes,archived_at=excluded.archived_at;
    if jsonb_array_length(coalesce(r->'milestones','[]'))>100 then raise exception 'Too many milestones' using errcode='22023'; end if;
    delete from public.project_milestones where project_id=target and workspace_id=p_workspace and id not in (select (m->>'id')::uuid from jsonb_array_elements(coalesce(r->'milestones','[]')) m);
    seq:=0;
    for item in select value from jsonb_array_elements(coalesce(r->'milestones','[]')) loop
      if exists(select 1 from public.project_milestones where id=(item->>'id')::uuid and (workspace_id<>p_workspace or project_id<>target)) then raise exception 'Unauthorized milestone' using errcode='42501'; end if;
      insert into public.project_milestones(id,workspace_id,project_id,title,status,due_date,position) values((item->>'id')::uuid,p_workspace,target,item->>'title',case when (item->>'done')::boolean then 'Completed' else 'Pending' end,nullif(item->>'due','')::date,seq)
      on conflict(id) do update set title=excluded.title,status=excluded.status,due_date=excluded.due_date,position=excluded.position;
      seq:=seq+1;
    end loop;
  end loop;
  for entry in select value from jsonb_array_elements(coalesce(p_changes->'tasks'->'upsert','[]')) loop
    r:=entry->'record'; target:=(r->>'id')::uuid; parent:=nullif(r->>'projectId','')::uuid;
    if p_kind='import' and exists(select 1 from public.tasks where id=target and workspace_id=p_workspace) then continue; end if;
    perform hamid_private.check_version('tasks',target,p_workspace,(entry->>'expectedUpdatedAt')::timestamptz);
    if parent is not null and not exists(select 1 from public.projects where id=parent and workspace_id=p_workspace) then raise exception 'Project is not available in this workspace' using errcode='23503'; end if;
    if parent is not null and exists(select 1 from public.projects where id=parent and archived_at is not null) and not exists(select 1 from public.tasks where id=target and project_id=parent) then raise exception 'Project is archived' using errcode='23514'; end if;
    insert into public.tasks(id,workspace_id,created_by,project_id,title,description,status,priority,due_date,due_at,estimated_minutes,category,tags,repeat,visibility,completed_at,archived_at)
    values(target,p_workspace,auth.uid(),parent,r->>'title',coalesce(r->>'description',''),r->>'status',r->>'priority',nullif(r->>'due','')::date,(r->>'dueAt')::timestamptz,(r->>'minutes')::integer,r->>'category',array(select jsonb_array_elements_text(coalesce(r->'tags','[]'))),coalesce(r->>'repeat','Never'),'personal',(r->>'completedAt')::timestamptz,(r->>'archivedAt')::timestamptz)
    on conflict(id) do update set project_id=excluded.project_id,title=excluded.title,description=excluded.description,status=excluded.status,priority=excluded.priority,due_date=excluded.due_date,due_at=excluded.due_at,estimated_minutes=excluded.estimated_minutes,category=excluded.category,tags=excluded.tags,repeat=excluded.repeat,archived_at=excluded.archived_at;
    if jsonb_array_length(coalesce(r->'checklist','[]'))>100 then raise exception 'Too many subtasks' using errcode='22023'; end if;
    delete from public.subtasks where task_id=target and workspace_id=p_workspace and id not in (select (c->>'id')::uuid from jsonb_array_elements(coalesce(r->'checklist','[]')) c);
    seq:=0;
    for item in select value from jsonb_array_elements(coalesce(r->'checklist','[]')) loop
      if exists(select 1 from public.subtasks where id=(item->>'id')::uuid and (workspace_id<>p_workspace or task_id<>target)) then raise exception 'Unauthorized subtask' using errcode='42501'; end if;
      insert into public.subtasks(id,workspace_id,task_id,title,is_completed,position) values((item->>'id')::uuid,p_workspace,target,item->>'title',(item->>'done')::boolean,seq)
      on conflict(id) do update set title=excluded.title,is_completed=excluded.is_completed,position=excluded.position;
      seq:=seq+1;
    end loop;
  end loop;
  for entry in select value from jsonb_array_elements(coalesce(p_changes->'goals'->'upsert','[]')) loop
    r:=entry->'record'; target:=(r->>'id')::uuid;
    if p_kind='import' and exists(select 1 from public.goals where id=target and workspace_id=p_workspace) then continue; end if;
    perform hamid_private.check_version('goals',target,p_workspace,(entry->>'expectedUpdatedAt')::timestamptz);
    insert into public.goals(id,workspace_id,created_by,title,description,category,current_value,target_value,unit,target_date)
    values(target,p_workspace,auth.uid(),r->>'name',coalesce(r->>'description',''),r->>'category',(r->>'current')::numeric,(r->>'target')::numeric,r->>'unit',nullif(r->>'deadline','')::date)
    on conflict(id) do update set title=excluded.title,description=excluded.description,category=excluded.category,current_value=excluded.current_value,target_value=excluded.target_value,unit=excluded.unit,target_date=excluded.target_date;
  end loop;
  foreach table_name in array array['tasks','projects','goals'] loop
    for entry in select value from jsonb_array_elements(coalesce(p_changes->table_name->'delete','[]')) loop
      target:=(entry->>'id')::uuid;
      perform hamid_private.check_version(table_name,target,p_workspace,(entry->>'expectedUpdatedAt')::timestamptz);
      if table_name='projects' then
        update public.projects set archived_at=clock_timestamp() where id=target and workspace_id=p_workspace;
      elsif table_name='tasks' then
        update public.focus_sessions set task_id=null where task_id=target and workspace_id=p_workspace;
        delete from public.tasks where id=target and workspace_id=p_workspace;
      else delete from public.goals where id=target and workspace_id=p_workspace;
      end if;
    end loop;
  end loop;
  if p_changes ? 'preferences' then
    if jsonb_typeof(p_changes->'preferences')<>'object' or exists(select 1 from jsonb_object_keys(p_changes->'preferences') k where k not in ('mood','weather','reducedMotion','intensity','capacity','workStart','workEnd','weekStart','defaultView','reminders','fixedAtmosphere','effectsIntensity','speakBriefing','voiceGreeting','speechLanguage','speechVoice','speechRate','speechVolume','aiEnabled','detailedPlanning')) then raise exception 'Invalid preferences' using errcode='22023'; end if;
    update public.user_preferences set values=values||(p_changes->'preferences') where user_id=auth.uid() and workspace_id=p_workspace;
  end if;
  for r in select value from jsonb_array_elements(coalesce(p_changes->'reminders','[]')) loop
    target:=null; parent:=null;
    if split_part(r->>'key',':',1)='task' then target:=split_part(r->>'key',':',2)::uuid;
    elsif split_part(r->>'key',':',1) in ('project','milestone') then parent:=split_part(r->>'key',':',2)::uuid;
    else raise exception 'Invalid reminder' using errcode='22023'; end if;
    insert into public.reminder_state(workspace_id,user_id,reminder_key,task_id,project_id,action,until_at)
    values(p_workspace,auth.uid(),r->>'key',target,parent,r->>'action',to_timestamp((r->>'until')::numeric/1000))
    on conflict(user_id,workspace_id,reminder_key) do update set action=excluded.action,until_at=excluded.until_at;
  end loop;
  select data_revision into revision from public.workspaces where id=p_workspace;
  receipt:=jsonb_build_object('revision',revision,'duplicate',false);
  insert into hamid_private.operation_receipts(workspace_id,id,kind,result) values(p_workspace,p_operation,p_kind,receipt);
  return receipt;
end $$;
revoke all on function public.hamid_commit_workspace(uuid,bigint,uuid,jsonb,text) from public,anon;
grant execute on function public.hamid_commit_workspace(uuid,bigint,uuid,jsonb,text) to authenticated;

-- STABLE reads use one PostgreSQL query snapshot. Subsequent pages must match its revision.
create function public.hamid_workspace_snapshot(p_workspace uuid,p_after uuid default null,p_limit integer default 250,p_revision bigint default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb; revision bigint;
begin
  if not hamid_private.is_owner(p_workspace) then raise exception 'Private workspace access denied' using errcode='42501'; end if;
  select data_revision into revision from public.workspaces where id=p_workspace;
  if p_revision is not null and p_revision<>revision then raise exception 'Workspace changed while loading; retry' using errcode='40001'; end if;
  if p_limit is null or p_limit<1 or p_limit>250 then raise exception 'Invalid page size' using errcode='22023'; end if;
  select jsonb_build_object(
    'revision',revision,'serverNow',now(),
    'profile',(select to_jsonb(p) from public.profiles p where p.id=auth.uid()),
    'workspace',(select to_jsonb(w) from public.workspaces w where w.id=p_workspace),
    'tasks',coalesce((select jsonb_agg(to_jsonb(t)||jsonb_build_object('subtasks',coalesce((select jsonb_agg(to_jsonb(s) order by s.position) from public.subtasks s where s.task_id=t.id and s.workspace_id=p_workspace),'[]')) order by t.id) from (select * from public.tasks where workspace_id=p_workspace and archived_at is null and (p_after is null or id>p_after) order by id limit p_limit) t),'[]'),
    'projects',case when p_after is null then coalesce((select jsonb_agg(to_jsonb(p)||jsonb_build_object('milestones',coalesce((select jsonb_agg(to_jsonb(m) order by m.position) from public.project_milestones m where m.project_id=p.id and m.workspace_id=p_workspace),'[]')) order by p.created_at) from public.projects p where p.workspace_id=p_workspace),'[]') else '[]'::jsonb end,
    'goals',case when p_after is null then coalesce((select jsonb_agg(to_jsonb(g) order by g.created_at) from public.goals g where g.workspace_id=p_workspace and g.status<>'Archived'),'[]') else '[]'::jsonb end,
    'activity',case when p_after is null then coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at desc) from (select * from public.activity_events where workspace_id=p_workspace order by created_at desc limit 60) a),'[]') else '[]'::jsonb end,
    'preferences',case when p_after is null then coalesce((select values from public.user_preferences where user_id=auth.uid() and workspace_id=p_workspace),'{}') else '{}'::jsonb end,
    'reminders',case when p_after is null then coalesce((select jsonb_agg(to_jsonb(r)) from public.reminder_state r where r.workspace_id=p_workspace and r.user_id=auth.uid() and r.until_at>now()),'[]') else '[]'::jsonb end,
    'sessions',case when p_after is null then coalesce((select jsonb_agg(to_jsonb(f)||jsonb_build_object('days',case when f.source='legacy_import' then jsonb_build_object(f.recorded_date::text,f.duration_seconds) else coalesce((select jsonb_object_agg(d.day,d.seconds) from (select (s.started_at at time zone 'Asia/Karachi')::date::text as day,sum(s.duration_seconds) as seconds from public.focus_segments s where s.session_id=f.id and s.workspace_id=p_workspace group by 1) d),'{}') end) order by f.started_at desc) from public.focus_sessions f where f.workspace_id=p_workspace and f.user_id=auth.uid()),'[]') else '[]'::jsonb end,
    'appliedActionIds',case when p_after is null then coalesce((select jsonb_agg(id::text) from (select id from hamid_private.operation_receipts where workspace_id=p_workspace and kind='assistant' order by created_at desc limit 500) r),'[]') else '[]'::jsonb end
  ) into result;
  return result;
end $$;
revoke all on function public.hamid_workspace_snapshot(uuid,uuid,integer,bigint) from public,anon;
grant execute on function public.hamid_workspace_snapshot(uuid,uuid,integer,bigint) to authenticated;
commit;
