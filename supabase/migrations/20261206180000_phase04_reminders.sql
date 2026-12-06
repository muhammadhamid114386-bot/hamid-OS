begin;
alter table public.tasks add column notification_epoch integer not null default 0;
create function hamid_private.notification_epoch() returns trigger language plpgsql set search_path='' as $$
begin new.notification_epoch:=old.notification_epoch+case when (new.due_date,new.due_at,new.priority,new.status='Done',new.archived_at is null) is distinct from (old.due_date,old.due_at,old.priority,old.status='Done',old.archived_at is null) then 1 else 0 end;return new;end $$;
create trigger notification_epoch before update on public.tasks for each row execute function hamid_private.notification_epoch();
create table public.notification_preferences (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id),user_id uuid not null references public.profiles(id),
 values jsonb not null default '{"dueSoon":true,"dueToday":true,"overdue":true,"priority":true,"plans":true,"reviews":true,"milestones":true,"recurrence":true,"browser":false,"quiet":false,"quietFrom":"22:00","quietUntil":"07:00","dailyReview":"18:00","weeklyReview":"17:00","weeklyDay":5}',
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(workspace_id,user_id)
);
create table public.reminder_events (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id),user_id uuid not null references public.profiles(id),logical_key text not null check(length(logical_key)<=240),
 kind text not null check(kind in ('overdue','today','upcoming','priority','active','milestone','project','plan','review','recurrence','workflow')),
 title text not null check(length(title) between 1 and 180),detail text not null check(length(detail)<=300),href text not null check(href ~ '^/(tasks|projects|planner|today|analytics|settings)(/|\?|$)'),
 task_id uuid,project_id uuid,milestone_id uuid,plan_id uuid,task_epoch integer,
 score integer not null default 0,status text not null default 'pending' check(status in ('pending','delivered','snoozed','dismissed','cancelled')),
 scheduled_at timestamptz not null,delivered_at timestamptz,read_at timestamptz,snoozed_until timestamptz,browser_claimed_at timestamptz,expires_at timestamptz,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(workspace_id,user_id,logical_key),
 foreign key(task_id,workspace_id) references public.tasks(id,workspace_id) on delete set null(task_id),
 foreign key(project_id,workspace_id) references public.projects(id,workspace_id) on delete set null(project_id),
 foreign key(milestone_id,workspace_id) references public.project_milestones(id,workspace_id) on delete set null(milestone_id),
 foreign key(plan_id,workspace_id) references public.daily_plans(id,workspace_id) on delete set null(plan_id)
);
create table public.notification_actions (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id),event_id uuid not null,user_id uuid not null references public.profiles(id),
 action text not null check(action in ('read','snooze','dismiss','browser_claim')),until_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
alter table public.reminder_events add constraint reminder_scope_unique unique(id,workspace_id);
alter table public.notification_actions add constraint notification_event_scope foreign key(event_id,workspace_id) references public.reminder_events(id,workspace_id) on delete cascade;
create index reminder_inbox on public.reminder_events(workspace_id,user_id,status,score desc,scheduled_at);
create index reminder_task on public.reminder_events(task_id) where task_id is not null;
create index reminder_project on public.reminder_events(project_id) where project_id is not null;
create index reminder_milestone on public.reminder_events(milestone_id) where milestone_id is not null;
create index reminder_plan on public.reminder_events(plan_id) where plan_id is not null;
create index notification_history on public.notification_actions(workspace_id,event_id,created_at desc);
create table hamid_private.task_reminder_checks (task_id uuid primary key references public.tasks(id) on delete cascade,checked_at timestamptz not null);
do $$ declare t text; begin
 foreach t in array array['notification_preferences','reminder_events','notification_actions'] loop
  execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select on public.%I to authenticated',t);
  execute format('create policy owner_read on public.%I for select to authenticated using (hamid_private.is_owner(workspace_id))',t);
  execute format('create trigger prepare_record before insert or update on public.%I for each row execute function hamid_private.prepare_record()',t);
  execute format('create trigger record_change after insert or update or delete on public.%I for each row execute function hamid_private.intelligence_changed()',t);
 end loop;
end $$;
create function hamid_private.quiet_now(s jsonb,p_now timestamptz) returns boolean language sql immutable set search_path='' as $$
 select coalesce((s->>'quiet')::boolean,false) and case when s->>'quietFrom'<s->>'quietUntil' then to_char(p_now at time zone 'Asia/Karachi','HH24:MI')>=s->>'quietFrom' and to_char(p_now at time zone 'Asia/Karachi','HH24:MI')<s->>'quietUntil' else to_char(p_now at time zone 'Asia/Karachi','HH24:MI')>=s->>'quietFrom' or to_char(p_now at time zone 'Asia/Karachi','HH24:MI')<s->>'quietUntil' end;
$$;
create function hamid_private.emit_reminder(w uuid,u uuid,k text,kind_name text,title_text text,detail_text text,link text,rank integer,p_now timestamptz,task uuid default null,project uuid default null,milestone uuid default null,plan uuid default null,epoch integer default null,expiry timestamptz default null) returns void language sql security definer set search_path='' as $$
 insert into public.reminder_events(workspace_id,user_id,logical_key,kind,title,detail,href,score,scheduled_at,task_id,project_id,milestone_id,plan_id,task_epoch,expires_at)
 values(w,u,k,kind_name,left(title_text,180),left(detail_text,300),link,rank,p_now,task,project,milestone,plan,epoch,expiry)
 on conflict(workspace_id,user_id,logical_key) do update set title=excluded.title,detail=excluded.detail,score=excluded.score where (public.reminder_events.title,public.reminder_events.detail,public.reminder_events.score) is distinct from (excluded.title,excluded.detail,excluded.score);
$$;
create function hamid_private.run_reminders(p_now timestamptz default clock_timestamp(),p_limit integer default 200) returns integer language plpgsql security definer set search_path='' as $$
declare t record;r record;s jsonb;k text;kind_name text;description text;enabled boolean;today date:=(p_now at time zone 'Asia/Karachi')::date;total integer:=0;master boolean;cutoff timestamptz;
begin
 if not pg_try_advisory_xact_lock(6040401) then return 0;end if;
 for t in select x.*,w.owner_id from public.tasks x join public.workspaces w on w.id=x.workspace_id left join hamid_private.task_reminder_checks c on c.task_id=x.id where hamid_private.owner_active(w.id,w.owner_id) and (x.status<>'Done' or exists(select 1 from public.reminder_events n where n.task_id=x.id and n.status in ('pending','delivered','snoozed'))) order by c.checked_at nulls first,x.id limit least(greatest(p_limit,1),200) loop
  select coalesce((p.values->>'reminders')::boolean,true),coalesce(n.values,'{}'::jsonb) into master,s from public.user_preferences p left join public.notification_preferences n on n.workspace_id=p.workspace_id and n.user_id=p.user_id where p.workspace_id=t.workspace_id and p.user_id=t.owner_id;
  cutoff:=coalesce(t.due_at,(t.due_date+time '23:59:59') at time zone 'Asia/Karachi');kind_name:=null;
  if t.status<>'Done' and t.archived_at is null and coalesce(master,true) then
   kind_name:=case when cutoff<p_now then 'overdue' when t.due_date=today then 'today' when t.due_date<=today+2 then 'upcoming' when t.priority in ('Urgent','High') then 'priority' when t.status='In progress' then 'active' else null end;
   enabled:=coalesce((s->>case kind_name when 'overdue' then 'overdue' when 'today' then 'dueToday' when 'upcoming' then 'dueSoon' else 'priority' end)::boolean,true);
   if not enabled then kind_name:=null;end if;
  end if;
  k:='task:'||t.id||':'||t.notification_epoch||':'||coalesce(kind_name,'none');
  update public.reminder_events set status='cancelled' where task_id=t.id and kind in ('overdue','today','upcoming','priority','active') and logical_key<>k and status in ('pending','delivered','snoozed');
  if kind_name is not null then
   description:=case kind_name when 'overdue' then 'Overdue · '||t.due_date::text when 'today' then 'Due today' when 'upcoming' then 'Due '||t.due_date::text when 'priority' then t.priority||' priority' else 'Currently in progress' end||case when t.status='Blocked' then ' · Blocked' else '' end;
   perform hamid_private.emit_reminder(t.workspace_id,t.owner_id,k,kind_name,t.title,description,'/tasks',case kind_name when 'overdue' then 100 when 'today' then 80 when 'upcoming' then 60 else 40 end,p_now,t.id,t.project_id,null,null,t.notification_epoch);
  end if;
  if t.recurrence_rule_id is not null and t.created_at>=p_now-interval '24 hours' and t.status<>'Done' and t.archived_at is null and coalesce(master,true) and coalesce((s->>'recurrence')::boolean,true) then
   perform hamid_private.emit_reminder(t.workspace_id,t.owner_id,'recurrence:'||t.id,'recurrence',t.title,'Recurring occurrence is ready','/tasks',45,p_now,t.id,t.project_id,null,null,t.notification_epoch,p_now+interval '24 hours');
  end if;
  insert into hamid_private.task_reminder_checks values(t.id,p_now) on conflict(task_id) do update set checked_at=excluded.checked_at;total:=total+1;
 end loop;
 -- Cancel stale references in one bounded pass, while retaining the event and action history.
 update public.reminder_events e set status='cancelled' where id in (select n.id from public.reminder_events n where n.status in ('pending','delivered','snoozed') and (n.expires_at<=p_now or (n.task_id is not null and not exists(select 1 from public.tasks source_task where source_task.id=n.task_id and source_task.status<>'Done' and source_task.archived_at is null and source_task.notification_epoch=n.task_epoch)) or (n.milestone_id is not null and not exists(select 1 from public.project_milestones m where m.id=n.milestone_id and m.status<>'Completed' and n.logical_key='milestone:'||m.id||':'||m.due_date::text)) or (n.project_id is not null and not exists(select 1 from public.projects p where p.id=n.project_id and p.status='Active' and p.archived_at is null)) or (n.kind='plan' and not exists(select 1 from public.daily_plan_blocks b where b.id=split_part(n.logical_key,':',2)::uuid and b.plan_id=n.plan_id))) limit 300);
 for r in select w.id,w.owner_id,coalesce(n.values,'{}'::jsonb) settings from public.workspaces w join public.user_preferences p on p.workspace_id=w.id and p.user_id=w.owner_id left join public.notification_preferences n on n.workspace_id=w.id and n.user_id=w.owner_id where hamid_private.owner_active(w.id,w.owner_id) and coalesce((p.values->>'reminders')::boolean,true) order by w.id limit 20 loop
  s:=r.settings;
  if coalesce((s->>'plans')::boolean,true) then
   for t in select b.*,p.plan_date from public.daily_plan_blocks b join public.daily_plans p on p.id=b.plan_id where b.workspace_id=r.id and b.kind<>'break' and b.starts_at between p_now and p_now+interval '15 minutes' order by b.starts_at limit 30 loop
    perform hamid_private.emit_reminder(r.id,r.owner_id,'plan:'||t.id||':'||t.starts_at::text,'plan',t.title,'Your next time block starts soon','/planner',90,p_now,t.task_id,null,null,t.plan_id,(select notification_epoch from public.tasks where id=t.task_id),t.ends_at);
   end loop;
  end if;
  if coalesce((s->>'milestones')::boolean,true) then
   for t in select m.*,p.name from public.project_milestones m join public.projects p on p.id=m.project_id where m.workspace_id=r.id and m.status='Pending' and m.due_date<=today+2 and p.status='Active' and p.archived_at is null order by m.due_date,m.id limit 50 loop
    perform hamid_private.emit_reminder(r.id,r.owner_id,'milestone:'||t.id||':'||t.due_date::text,'milestone',t.title,'Milestone · '||t.name||' · due '||t.due_date::text,'/projects/'||t.project_id,70,p_now,null,t.project_id,t.id);
   end loop;
  end if;
  if coalesce((s->>'reviews')::boolean,true) then
   if to_char(p_now at time zone 'Asia/Karachi','HH24:MI')>=coalesce(s->>'dailyReview','18:00') then perform hamid_private.emit_reminder(r.id,r.owner_id,'daily-review:'||today::text,'review','Review your day','Completed work, focus time and tomorrow’s carry-forward','/today',35,p_now,null,null,null,null,null,(today+1+time '00:00') at time zone 'Asia/Karachi');end if;
   if extract(dow from today)::integer=coalesce((s->>'weeklyDay')::integer,5) and to_char(p_now at time zone 'Asia/Karachi','HH24:MI')>=coalesce(s->>'weeklyReview','17:00') then perform hamid_private.emit_reminder(r.id,r.owner_id,'weekly-review:'||today::text,'review','Review your week','See real output, focus time and deadline outcomes','/analytics',35,p_now,null,null,null,null,null,(today+7+time '00:00') at time zone 'Asia/Karachi');end if;
  end if;
 end loop;
 update public.reminder_events e set status='delivered',delivered_at=p_now,read_at=null,browser_claimed_at=null,snoozed_until=null where id in (select x.id from public.reminder_events x join public.user_preferences p on p.workspace_id=x.workspace_id and p.user_id=x.user_id left join public.notification_preferences n on n.workspace_id=x.workspace_id and n.user_id=x.user_id where hamid_private.owner_active(x.workspace_id,x.user_id) and coalesce((p.values->>'reminders')::boolean,true) and not coalesce(hamid_private.quiet_now(n.values,p_now),false) and ((x.status='pending' and x.scheduled_at<=p_now) or (x.status='snoozed' and x.snoozed_until<=p_now)) order by x.scheduled_at limit 300);
 return total;
end $$;
create function public.hamid_notification_command(p_workspace uuid,p_revision bigint,p_operation uuid,p_command jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare rev bigint;receipt jsonb;cmd text:=p_command->>'action';target uuid:=(p_command->>'id')::uuid;until_time timestamptz;settings jsonb;v text;ids jsonb:='[]'::jsonb;r public.reminder_events;
begin
 if not hamid_private.is_owner(p_workspace) then raise exception 'Access denied' using errcode='42501';end if;
 select data_revision into rev from public.workspaces where id=p_workspace for update;
 select result into receipt from hamid_private.operation_receipts where workspace_id=p_workspace and id=p_operation;if receipt is not null then return receipt;end if;
 if p_revision is null or rev<>p_revision then raise exception 'Workspace changed' using errcode='40001';end if;
 if cmd='settings' then
  settings:=p_command->'settings';
  if jsonb_typeof(settings)<>'object' or exists(select 1 from jsonb_object_keys(settings) k where k not in ('dueSoon','dueToday','overdue','priority','plans','reviews','milestones','recurrence','browser','quiet','quietFrom','quietUntil','dailyReview','weeklyReview','weeklyDay')) then raise exception 'Invalid notification preferences' using errcode='22023';end if;
  foreach v in array array['dueSoon','dueToday','overdue','priority','plans','reviews','milestones','recurrence','browser','quiet'] loop if jsonb_typeof(settings->v) is distinct from 'boolean' then raise exception 'Invalid notification toggle' using errcode='22023';end if;end loop;
  foreach v in array array['quietFrom','quietUntil','dailyReview','weeklyReview'] loop if settings->>v is null or settings->>v !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Invalid reminder time' using errcode='22023';end if;end loop;
  if (settings->>'weeklyDay') is null or (settings->>'weeklyDay')::integer not between 0 and 6 then raise exception 'Invalid review weekday' using errcode='22023';end if;
  insert into public.notification_preferences(workspace_id,user_id,values) values(p_workspace,auth.uid(),settings) on conflict(workspace_id,user_id) do update set values=excluded.values;
 elsif cmd='read_all' then
  for r in select * from public.reminder_events where workspace_id=p_workspace and user_id=auth.uid() and status='delivered' and read_at is null limit 300 loop
   update public.reminder_events set read_at=clock_timestamp() where id=r.id;
   insert into public.notification_actions(workspace_id,event_id,user_id,action) values(p_workspace,r.id,auth.uid(),'read');
  end loop;
 elsif cmd='browser_claim' then
  select values into settings from public.notification_preferences where workspace_id=p_workspace and user_id=auth.uid();
  if coalesce((settings->>'browser')::boolean,false) and not coalesce(hamid_private.quiet_now(settings,clock_timestamp()),false) and coalesce((select (values->>'reminders')::boolean from public.user_preferences where workspace_id=p_workspace and user_id=auth.uid()),true) then
   for r in select * from public.reminder_events where workspace_id=p_workspace and user_id=auth.uid() and status='delivered' and read_at is null and browser_claimed_at is null order by score desc,scheduled_at limit 5 for update skip locked loop
    update public.reminder_events set browser_claimed_at=clock_timestamp() where id=r.id;ids:=ids||to_jsonb(r.id::text);
    insert into public.notification_actions(workspace_id,event_id,user_id,action) values(p_workspace,r.id,auth.uid(),'browser_claim');
   end loop;
  end if;
 elsif cmd in ('read','snooze','dismiss') then
  select * into r from public.reminder_events where id=target and workspace_id=p_workspace and user_id=auth.uid() for update;
  if not found then raise exception 'Notification unavailable' using errcode='42501';end if;
  if cmd='snooze' then until_time:=(p_command->>'until')::timestamptz;if until_time is null or until_time<clock_timestamp()+interval '1 minute' or until_time>clock_timestamp()+interval '30 days' then raise exception 'Invalid snooze time' using errcode='22023';end if;end if;
  if r.status='cancelled' and cmd<>'read' then raise exception 'Notification is no longer current' using errcode='23514';end if;
  update public.reminder_events set status=case cmd when 'snooze' then 'snoozed' when 'dismiss' then 'dismissed' else status end,read_at=coalesce(read_at,clock_timestamp()),snoozed_until=case when cmd='snooze' then until_time else snoozed_until end where id=target;
  insert into public.notification_actions(workspace_id,event_id,user_id,action,until_at) values(p_workspace,target,auth.uid(),cmd,until_time);
 else raise exception 'Unsupported notification command' using errcode='22023';end if;
 receipt:=jsonb_build_object('saved',true,'browserBatch',ids);insert into hamid_private.operation_receipts(workspace_id,id,kind,result) values(p_workspace,p_operation,'edit',receipt);return receipt;
end $$;
create function hamid_private.cancel_deleted_notifications() returns trigger language plpgsql security definer set search_path='' as $$
begin update public.reminder_events set status='cancelled' where task_id=old.id and status in ('pending','delivered','snoozed');return old;end $$;
create trigger cancel_deleted_notifications before delete on public.tasks for each row execute function hamid_private.cancel_deleted_notifications();
alter function public.hamid_intelligence_snapshot(uuid,bigint) set schema hamid_private;
alter function hamid_private.hamid_intelligence_snapshot(uuid,bigint) rename to planner_snapshot;
revoke all on function hamid_private.planner_snapshot(uuid,bigint) from public,anon,authenticated;
create function public.hamid_intelligence_snapshot(p_workspace uuid,p_revision bigint) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin return hamid_private.planner_snapshot(p_workspace,p_revision)||jsonb_build_object('notificationSettings',(select values from public.notification_preferences where workspace_id=p_workspace and user_id=auth.uid()),'notifications',coalesce((select jsonb_agg(to_jsonb(x) order by score desc,created_at desc) from (select * from public.reminder_events where workspace_id=p_workspace and user_id=auth.uid() order by case when status='delivered' then 0 when status='snoozed' then 1 else 2 end,created_at desc limit 200) x),'[]'::jsonb),'unreadCount',(select count(*) from public.reminder_events where workspace_id=p_workspace and user_id=auth.uid() and status='delivered' and read_at is null));end $$;
revoke all on all functions in schema hamid_private from public,anon,authenticated;
grant execute on function hamid_private.is_owner(uuid) to authenticated;
revoke all on function public.hamid_notification_command(uuid,bigint,uuid,jsonb),public.hamid_intelligence_snapshot(uuid,bigint) from public,anon,authenticated;
grant execute on function public.hamid_notification_command(uuid,bigint,uuid,jsonb),public.hamid_intelligence_snapshot(uuid,bigint) to authenticated;
commit;

