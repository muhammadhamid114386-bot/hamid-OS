begin;
alter table public.project_milestones add constraint milestone_workspace_unique unique(id,workspace_id);
create table public.planning_settings (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id),user_id uuid not null references public.profiles(id),
 values jsonb not null default '{"workdays":[1,2,3,4,5],"focusMinutes":50,"breakMinutes":10,"defaultMinutes":30,"bufferPercent":10,"deepStart":"09:00","deepEnd":"12:00","timezone":"Asia/Karachi"}',
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(workspace_id,user_id)
);
create table public.task_intelligence (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id),task_id uuid not null,
 pinned boolean not null default false,needs_review boolean not null default false,milestone_id uuid,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(task_id),
 foreign key(task_id,workspace_id) references public.tasks(id,workspace_id) on delete cascade,
 foreign key(milestone_id,workspace_id) references public.project_milestones(id,workspace_id) on delete set null (milestone_id)
);
create table public.daily_plans (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id),user_id uuid not null references public.profiles(id),
 plan_date date not null,timezone text not null,revision integer not null default 1,capacity integer not null check(capacity between 0 and 1440),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(workspace_id,user_id,plan_date),unique(id,workspace_id)
);
create table public.daily_plan_blocks (
 id uuid primary key,workspace_id uuid not null references public.workspaces(id),plan_id uuid not null,task_id uuid,
 kind text not null check(kind in ('task','break','fixed')),title text not null check(length(title) between 1 and 180),
 starts_at timestamptz not null,ends_at timestamptz not null,locked boolean not null default false,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 foreign key(plan_id,workspace_id) references public.daily_plans(id,workspace_id) on delete cascade,
 foreign key(task_id,workspace_id) references public.tasks(id,workspace_id) on delete restrict,
 check(ends_at>=starts_at+interval '1 minute' and ends_at<=starts_at+interval '8 hours'),check((kind='task')=(task_id is not null))
);
create index plans_workspace_date on public.daily_plans(workspace_id,plan_date desc);
create index blocks_scope on public.daily_plan_blocks(workspace_id,plan_id,starts_at);
create index blocks_task on public.daily_plan_blocks(task_id) where task_id is not null;
create index traits_scope on public.task_intelligence(workspace_id,task_id);
create index traits_milestone on public.task_intelligence(milestone_id) where milestone_id is not null;
create function hamid_private.check_task_milestone() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='tasks' then
  update public.task_intelligence i set milestone_id=null where i.task_id=new.id and i.milestone_id is not null and not exists(select 1 from public.project_milestones m where m.id=i.milestone_id and m.project_id=new.project_id and m.workspace_id=new.workspace_id);
 elsif new.milestone_id is not null and not exists(select 1 from public.project_milestones m join public.tasks t on t.project_id=m.project_id and t.workspace_id=m.workspace_id where t.id=new.task_id and m.id=new.milestone_id and m.workspace_id=new.workspace_id) then raise exception 'Milestone is outside task project' using errcode='23503';end if;
 return new;
end $$;
create trigger check_task_milestone before insert or update on public.task_intelligence for each row execute function hamid_private.check_task_milestone();
create trigger clear_task_milestone after update of project_id on public.tasks for each row execute function hamid_private.check_task_milestone();
create function hamid_private.intelligence_changed() returns trigger language plpgsql security definer set search_path='' as $$
begin update public.workspaces set data_revision=data_revision+1,updated_at=clock_timestamp() where id=case when tg_op='DELETE' then old.workspace_id else new.workspace_id end;return case when tg_op='DELETE' then old else new end;end $$;
-- Deleting a task preserves the historical plan as a fixed entry with no dangling task reference.
create function hamid_private.detach_planned_task() returns trigger language plpgsql security definer set search_path='' as $$
begin update public.daily_plan_blocks set task_id=null,kind='fixed',title='Removed task' where task_id=old.id;return old;end $$;
create trigger detach_planned_task before delete on public.tasks for each row execute function hamid_private.detach_planned_task();
do $$ declare t text; begin
 foreach t in array array['planning_settings','task_intelligence','daily_plans','daily_plan_blocks'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy owner_read on public.%I for select to authenticated using (hamid_private.is_owner(workspace_id))',t);
  execute format('create trigger prepare_record before insert or update on public.%I for each row execute function hamid_private.prepare_record()',t);
  execute format('create trigger record_change after insert or update or delete on public.%I for each row execute function hamid_private.intelligence_changed()',t);
 end loop;
end $$;
create function public.hamid_planner_command(p_workspace uuid,p_revision bigint,p_operation uuid,p_command jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare rev bigint; receipt jsonb; cmd text:=p_command->>'action'; s jsonb; p jsonb; b jsonb; previous jsonb; target uuid; task uuid; d date; zone text; work_start timestamptz; work_end timestamptz; start_time timestamptz; end_time timestamptz; prior_end timestamptz; cap integer; used numeric:=0; settings jsonb; prefs jsonb; old_plan public.daily_plans; old_block public.daily_plan_blocks; record_task public.tasks;
begin
 if not hamid_private.is_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 select data_revision into rev from public.workspaces where id=p_workspace for update;
 select result into receipt from hamid_private.operation_receipts where workspace_id=p_workspace and id=p_operation;
 if receipt is not null then return receipt;end if;
 if p_revision is null or rev<>p_revision then raise exception 'Workspace changed' using errcode='40001';end if;
 if cmd='settings' then
  s:=p_command->'settings';
  if jsonb_typeof(s)<>'object' or exists(select 1 from jsonb_object_keys(s) k where k not in ('workdays','focusMinutes','breakMinutes','defaultMinutes','bufferPercent','deepStart','deepEnd','timezone')) or jsonb_typeof(s->'workdays')<>'array' or jsonb_array_length(s->'workdays') not between 1 and 7 or not exists(select 1 from pg_timezone_names where name=s->>'timezone') then raise exception 'Invalid planning settings' using errcode='22023';end if;
  foreach zone in array array['focusMinutes','breakMinutes','defaultMinutes','bufferPercent','deepStart','deepEnd','timezone','workdays'] loop if s->zone is null or s->zone='null'::jsonb then raise exception 'Missing settings' using errcode='22023';end if;end loop;
  if (s->>'focusMinutes')::integer not between 15 and 120 or (s->>'breakMinutes')::integer not between 0 and 30 or (s->>'defaultMinutes')::integer not between 5 and 240 or (s->>'bufferPercent')::integer not between 0 and 40 or s->>'deepStart' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or s->>'deepEnd' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or exists(select 1 from jsonb_array_elements(s->'workdays') n where n::text::integer not between 0 and 6) then raise exception 'Invalid planning limits' using errcode='22023';end if;
  insert into public.planning_settings(workspace_id,user_id,values) values(p_workspace,auth.uid(),s) on conflict(workspace_id,user_id) do update set values=excluded.values;
 elsif cmd='trait' then
  task:=(p_command->>'taskId')::uuid;
  if not exists(select 1 from public.tasks where id=task and workspace_id=p_workspace and archived_at is null) then raise exception 'Task unavailable' using errcode='42501';end if;
  if p_command->>'milestoneId' is not null and not exists(select 1 from public.project_milestones m join public.tasks t on t.project_id=m.project_id and t.workspace_id=m.workspace_id where t.id=task and m.id=(p_command->>'milestoneId')::uuid and m.workspace_id=p_workspace) then raise exception 'Milestone is outside task project' using errcode='23503';end if;
  insert into public.task_intelligence(workspace_id,task_id,pinned,needs_review,milestone_id) values(p_workspace,task,(p_command->>'pinned')::boolean,(p_command->>'needsReview')::boolean,(p_command->>'milestoneId')::uuid) on conflict(task_id) do update set pinned=excluded.pinned,needs_review=excluded.needs_review,milestone_id=case when p_command ? 'milestoneId' then excluded.milestone_id else public.task_intelligence.milestone_id end;
 elsif cmd='accept' then
  d:=(p_command->>'date')::date;
  select values into s from public.planning_settings where workspace_id=p_workspace and user_id=auth.uid();
  s:=coalesce(s,'{"workdays":[1,2,3,4,5],"bufferPercent":10,"timezone":"Asia/Karachi"}'::jsonb);zone:=s->>'timezone';
  select values into prefs from public.user_preferences where workspace_id=p_workspace and user_id=auth.uid();
  work_start:=(d+coalesce(prefs->>'workStart','09:00')::time) at time zone zone;
  work_end:=((d+case when coalesce(prefs->>'workEnd','17:00')<=coalesce(prefs->>'workStart','09:00') then 1 else 0 end)+coalesce(prefs->>'workEnd','17:00')::time) at time zone zone;
  cap:=floor(coalesce((prefs->>'capacity')::numeric,6)*60*(1-(s->>'bufferPercent')::numeric/100));
  if d<(clock_timestamp() at time zone zone)::date or not (s->'workdays') @> to_jsonb(array[extract(dow from d)::integer]) or jsonb_typeof(p_command->'blocks')<>'array' or jsonb_array_length(p_command->'blocks')>100 or jsonb_typeof(p_command->'unlockIds')<>'array' then raise exception 'Invalid plan date or blocks' using errcode='22023';end if;
  select * into old_plan from public.daily_plans where workspace_id=p_workspace and user_id=auth.uid() and plan_date=d;
  for old_block in select * from public.daily_plan_blocks where plan_id=old_plan.id and locked loop
   if not (p_command->'unlockIds') @> to_jsonb(array[old_block.id::text]) and not exists(select 1 from jsonb_array_elements(p_command->'blocks') v where (v->>'id')::uuid=old_block.id and (v->>'taskId')::uuid is not distinct from old_block.task_id and v->>'kind'=old_block.kind and v->>'title'=old_block.title and (v->>'start')::timestamptz=old_block.starts_at and (v->>'end')::timestamptz=old_block.ends_at and (v->>'locked')::boolean) then raise exception 'Unlock commitment before changing it' using errcode='23514';end if;
  end loop;
  prior_end:=work_start;
  for b in select value from jsonb_array_elements(p_command->'blocks') order by (value->>'start')::timestamptz loop
   start_time:=(b->>'start')::timestamptz;end_time:=(b->>'end')::timestamptz;task:=(b->>'taskId')::uuid;
   if start_time is null or end_time is null or start_time<prior_end or end_time>work_end or end_time<start_time+interval '1 minute' or end_time>start_time+interval '8 hours' or b->>'kind' is null or b->>'kind' not in ('task','fixed','break') or b->>'title' is null or length(b->>'title') not between 1 and 180 or b->>'id' is null or b->>'locked' is null then raise exception 'Overlapping or invalid time blocks' using errcode='23514';end if;
   if exists(select 1 from public.daily_plan_blocks x join public.daily_plans y on y.id=x.plan_id where x.workspace_id=p_workspace and y.plan_date<>d and x.starts_at<end_time and x.ends_at>start_time) then raise exception 'Another accepted plan overlaps' using errcode='23514';end if;
   if b->>'kind'='task' then
    select * into record_task from public.tasks where id=task and workspace_id=p_workspace and archived_at is null;
    if not found then raise exception 'Task unavailable' using errcode='42501';end if;
    if record_task.status in ('Done','Blocked') and not exists(select 1 from public.daily_plan_blocks where id=(b->>'id')::uuid and plan_id=old_plan.id and task_id=task and starts_at=start_time and ends_at=end_time) then raise exception 'Task is not ready' using errcode='23514';end if;
    if exists(select 1 from public.task_intelligence i join public.project_milestones m on m.id=i.milestone_id join public.project_milestones prior on prior.project_id=m.project_id and prior.position<m.position and prior.status<>'Completed' where i.task_id=task) and not exists(select 1 from public.daily_plan_blocks where id=(b->>'id')::uuid and plan_id=old_plan.id and task_id=task and starts_at=start_time and ends_at=end_time) then raise exception 'Earlier milestone is pending' using errcode='23514';end if;
    if record_task.estimated_minutes=0 and not coalesce((p_command->>'acknowledgeAssumptions')::boolean,false) then raise exception 'Confirm unknown estimates' using errcode='23514';end if;
    if coalesce(record_task.due_at,(record_task.due_date+time '23:59:59') at time zone 'Asia/Karachi')>clock_timestamp() and end_time>coalesce(record_task.due_at,(record_task.due_date+time '23:59:59') at time zone 'Asia/Karachi') then raise exception 'Plan misses task deadline' using errcode='23514';end if;
   elsif task is not null then raise exception 'Invalid task reference' using errcode='23514';end if;
   if b->>'kind'<>'break' then used:=used+extract(epoch from (end_time-start_time))/60;end if;prior_end:=end_time;
  end loop;
  if used>cap then raise exception 'Plan exceeds capacity' using errcode='23514';end if;
  insert into public.daily_plans(workspace_id,user_id,plan_date,timezone,capacity) values(p_workspace,auth.uid(),d,zone,cap) on conflict(workspace_id,user_id,plan_date) do update set timezone=excluded.timezone,capacity=excluded.capacity,revision=public.daily_plans.revision+1 returning id into target;
  delete from public.daily_plan_blocks where plan_id=target;
  for b in select value from jsonb_array_elements(p_command->'blocks') loop
   insert into public.daily_plan_blocks(id,workspace_id,plan_id,task_id,kind,title,starts_at,ends_at,locked) values((b->>'id')::uuid,p_workspace,target,(b->>'taskId')::uuid,b->>'kind',b->>'title',(b->>'start')::timestamptz,(b->>'end')::timestamptz,(b->>'locked')::boolean);
  end loop;
 else raise exception 'Unsupported planner command' using errcode='22023';end if;
 receipt:=jsonb_build_object('saved',true,'id',target);insert into hamid_private.operation_receipts(workspace_id,id,kind,result) values(p_workspace,p_operation,'edit',receipt);return receipt;
end $$;
alter function public.hamid_intelligence_snapshot(uuid,bigint) set schema hamid_private;
alter function hamid_private.hamid_intelligence_snapshot(uuid,bigint) rename to recurrence_snapshot;
revoke all on function hamid_private.recurrence_snapshot(uuid,bigint) from public,anon,authenticated;
create function public.hamid_intelligence_snapshot(p_workspace uuid,p_revision bigint) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare base jsonb;
begin
 base:=hamid_private.recurrence_snapshot(p_workspace,p_revision);
 return base||jsonb_build_object('planningSettings',(select values from public.planning_settings where workspace_id=p_workspace and user_id=auth.uid()),'traits',coalesce((select jsonb_object_agg(task_id::text,jsonb_build_object('pinned',pinned,'needsReview',needs_review,'milestoneId',milestone_id)) from public.task_intelligence where workspace_id=p_workspace),'{}'::jsonb),
 'plans',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'date',p.plan_date,'revision',p.revision,'timezone',p.timezone,'capacity',p.capacity,'updatedAt',p.updated_at,'blocks',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'taskId',b.task_id,'kind',b.kind,'title',b.title,'start',b.starts_at,'end',b.ends_at,'locked',b.locked) order by b.starts_at) from public.daily_plan_blocks b where plan_id=p.id),'[]'::jsonb))) from (select * from public.daily_plans where workspace_id=p_workspace and user_id=auth.uid() order by plan_date desc limit 90) p),'[]'::jsonb));
end $$;
revoke all on function hamid_private.detach_planned_task() from public,anon,authenticated;
revoke all on function hamid_private.intelligence_changed() from public,anon,authenticated;
revoke all on function hamid_private.check_task_milestone() from public,anon,authenticated;
revoke all on function public.hamid_planner_command(uuid,bigint,uuid,jsonb),public.hamid_intelligence_snapshot(uuid,bigint) from public,anon,authenticated;
grant execute on function public.hamid_planner_command(uuid,bigint,uuid,jsonb),public.hamid_intelligence_snapshot(uuid,bigint) to authenticated;
commit;
