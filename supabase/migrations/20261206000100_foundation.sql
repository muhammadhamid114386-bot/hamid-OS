-- Additive foundation. Review the hosted schema before applying; never reset production.
begin;
create schema if not exists hamid_private;
revoke all on schema hamid_private from public;
grant usage on schema hamid_private to authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  display_name text not null check (length(display_name) between 1 and 80),
  avatar_url text,
  timezone text not null default 'Asia/Karachi' check (timezone = 'Asia/Karachi'),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.workspaces (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id),
  name text not null check (length(name) between 1 and 120), slug text not null unique,
  type text not null default 'personal' check (type in ('personal','team')),
  data_revision bigint not null default 0 check (data_revision >= 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index workspaces_one_personal_owner on public.workspaces(owner_id) where type = 'personal';
create table public.workspace_memberships (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id),
  user_id uuid not null references public.profiles(id),
  role text not null check (role in ('owner','admin','member','viewer')),
  status text not null default 'active' check (status in ('active','inactive')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(workspace_id,user_id)
);
create table public.projects (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id),
  created_by uuid not null references public.profiles(id) default auth.uid(),
  name text not null check (length(name) between 1 and 100), description text not null default '' check (length(description) <= 10000),
  category text not null default 'Development' check (category in ('Development','Design','Client work','Outreach','Planning')),
  status text not null default 'Active' check (status in ('Active','Paused','Completed')),
  priority text not null default 'Medium' check (priority in ('Urgent','High','Medium','Low')),
  start_date date, target_date date, completed_at timestamptz, archived_at timestamptz,
  notes text not null default '' check (length(notes) <= 50000),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(id,workspace_id), check (target_date is null or start_date is null or target_date >= start_date),
  check ((status = 'Completed') = (completed_at is not null))
);
create table public.tasks (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id),
  created_by uuid not null references public.profiles(id) default auth.uid(), project_id uuid,
  assigned_to uuid references public.profiles(id), title text not null check (length(title) between 1 and 180),
  description text not null default '' check (length(description) <= 10000),
  status text not null default 'To do' check (status in ('Backlog','To do','In progress','Blocked','Done')),
  priority text not null default 'Medium' check (priority in ('Urgent','High','Medium','Low')),
  due_date date, due_at timestamptz, estimated_minutes integer not null default 30 check (estimated_minutes between 0 and 1440),
  category text not null default 'Development' check (category in ('Development','Design','Client work','Outreach','Planning')),
  tags text[] not null default '{}' check (cardinality(tags) <= 30),
  repeat text not null default 'Never' check (repeat in ('Never','Daily','Weekly')),
  visibility text not null default 'personal' check (visibility in ('personal','workspace')),
  completed_at timestamptz, archived_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(id,workspace_id), foreign key(project_id,workspace_id) references public.projects(id,workspace_id) on delete restrict,
  check ((status = 'Done') = (completed_at is not null)),
  check (due_at is null or (due_date is not null and (due_at at time zone 'Asia/Karachi')::date = due_date)),
  check (assigned_to is null or assigned_to = created_by)
);
create table public.subtasks (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id), task_id uuid not null,
  title text not null check (length(title) between 1 and 180), position integer not null check (position >= 0),
  is_completed boolean not null default false, completed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key(task_id,workspace_id) references public.tasks(id,workspace_id) on delete cascade,
  unique(task_id,position) deferrable initially deferred,
  check (is_completed = (completed_at is not null))
);
create table public.project_milestones (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id), project_id uuid not null,
  title text not null check (length(title) between 1 and 180), description text not null default '',
  status text not null default 'Pending' check (status in ('Pending','Completed')), weight numeric not null default 1 check (weight > 0),
  due_date date, position integer not null default 0 check (position >= 0), completed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key(project_id,workspace_id) references public.projects(id,workspace_id) on delete cascade,
  unique(project_id,position) deferrable initially deferred,
  check ((status = 'Completed') = (completed_at is not null))
);
create table public.goals (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id),
  created_by uuid not null default auth.uid() references public.profiles(id),
  title text not null check (length(title) between 1 and 180), description text not null default '',
  category text not null check (category in ('Personal','Professional')),
  current_value numeric not null default 0 check (current_value >= 0), target_value numeric not null check (target_value > 0),
  unit text not null check (length(unit) between 1 and 40), target_date date,
  status text not null default 'Active' check (status in ('Active','Completed','Archived')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(id,workspace_id)
);
create table public.focus_sessions (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id),
  user_id uuid not null references public.profiles(id), task_id uuid,
  status text not null default 'running' check (status in ('running','paused','completed','stopped')),
  started_at timestamptz not null default now(), ended_at timestamptz,
  running_since timestamptz, lease_until timestamptz,
  planned_seconds integer not null default 1500 check (planned_seconds between 60 and 21600),
  duration_seconds numeric(14,6) not null default 0 check (duration_seconds >= 0 and duration_seconds <= planned_seconds),
  source text not null default 'timer' check (source in ('timer','legacy_import')),
  recorded_date date,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key(task_id,workspace_id) references public.tasks(id,workspace_id) on delete restrict,
  unique(id,workspace_id), check ((status = 'running') = (running_since is not null and lease_until is not null)),
  check ((status in ('completed','stopped')) = (ended_at is not null))
);
create unique index focus_one_open_session on public.focus_sessions(user_id) where status in ('running','paused');
create table public.focus_segments (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id), session_id uuid not null,
  started_at timestamptz not null, ended_at timestamptz not null,
  duration_seconds numeric(14,6) not null check (duration_seconds >= 0),
  foreign key(session_id,workspace_id) references public.focus_sessions(id,workspace_id) on delete cascade,
  check (ended_at >= started_at), check ((started_at at time zone 'Asia/Karachi')::date = ((ended_at - interval '1 microsecond') at time zone 'Asia/Karachi')::date or duration_seconds = 0)
);
create table public.activity_events (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id), actor_id uuid not null references public.profiles(id),
  entity_type text not null, entity_id uuid, action text not null,
  metadata jsonb not null default '{}' check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);
create table public.user_preferences (
  user_id uuid primary key references public.profiles(id), workspace_id uuid not null references public.workspaces(id),
  values jsonb not null default '{}' check (jsonb_typeof(values) = 'object' and octet_length(values::text) <= 20000),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.reminder_state (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id), user_id uuid not null references public.profiles(id),
  reminder_key text not null check (length(reminder_key) between 1 and 350),
  task_id uuid, project_id uuid, action text not null check (action in ('snooze','dismiss')), until_at timestamptz not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(user_id,workspace_id,reminder_key),
  foreign key(task_id,workspace_id) references public.tasks(id,workspace_id) on delete cascade,
  foreign key(project_id,workspace_id) references public.projects(id,workspace_id) on delete cascade
);
create table hamid_private.operation_receipts (
  workspace_id uuid not null references public.workspaces(id), id uuid not null, kind text not null,
  result jsonb not null default '{}', created_at timestamptz not null default now(), primary key(workspace_id,id)
);
alter table hamid_private.operation_receipts enable row level security;

create index memberships_user_workspace on public.workspace_memberships(user_id,workspace_id);
create index projects_workspace_active on public.projects(workspace_id,status) where archived_at is null;
create index tasks_workspace_due on public.tasks(workspace_id,due_date) where archived_at is null;
create index tasks_workspace_status on public.tasks(workspace_id,status) where archived_at is null;
create index tasks_workspace_project on public.tasks(workspace_id,project_id);
create index tasks_assigned_user on public.tasks(assigned_to) where assigned_to is not null;
create index subtasks_task on public.subtasks(workspace_id,task_id);
create index milestones_project on public.project_milestones(workspace_id,project_id);
create index focus_user_started on public.focus_sessions(user_id,started_at desc);
create index focus_segments_session on public.focus_segments(workspace_id,session_id);
create index activity_workspace_recent on public.activity_events(workspace_id,created_at desc);

create function hamid_private.is_owner(target uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.workspaces w join public.workspace_memberships m on m.workspace_id=w.id
  where w.id=target and w.type='personal' and w.owner_id=(select auth.uid()) and m.user_id=w.owner_id and m.role='owner' and m.status='active');
$$;
revoke all on function hamid_private.is_owner(uuid) from public;
grant execute on function hamid_private.is_owner(uuid) to authenticated;

alter table public.profiles enable row level security;
revoke all on public.profiles,public.workspaces,public.workspace_memberships from anon,authenticated;
create policy profile_self_read on public.profiles for select to authenticated using (id=(select auth.uid()));
create policy profile_self_update on public.profiles for update to authenticated using (id=(select auth.uid())) with check (id=(select auth.uid()));
grant select on public.profiles to authenticated;
grant update(display_name,avatar_url,timezone) on public.profiles to authenticated;
alter table public.workspaces enable row level security;
create policy workspace_owner_read on public.workspaces for select to authenticated using (hamid_private.is_owner(id));
grant select on public.workspaces to authenticated;
alter table public.workspace_memberships enable row level security;
create policy membership_owner_read on public.workspace_memberships for select to authenticated using (user_id=(select auth.uid()) and hamid_private.is_owner(workspace_id));
grant select on public.workspace_memberships to authenticated;

do $$ declare t text; begin
  foreach t in array array['projects','tasks','subtasks','project_milestones','goals','focus_sessions','focus_segments','activity_events','user_preferences','reminder_state'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from anon, authenticated',t);
    execute format('grant select on public.%I to authenticated',t);
    execute format('create policy owner_read on public.%I for select to authenticated using (hamid_private.is_owner(workspace_id))',t);
  end loop;
  foreach t in array array['projects','tasks','goals'] loop
    execute format('grant insert,update,delete on public.%I to authenticated',t);
    execute format('create policy owner_insert on public.%I for insert to authenticated with check (hamid_private.is_owner(workspace_id) and created_by=(select auth.uid()))',t);
    execute format('create policy owner_update on public.%I for update to authenticated using (hamid_private.is_owner(workspace_id)) with check (hamid_private.is_owner(workspace_id) and created_by=(select auth.uid()))',t);
    execute format('create policy owner_delete on public.%I for delete to authenticated using (hamid_private.is_owner(workspace_id))',t);
  end loop;
  foreach t in array array['subtasks','project_milestones'] loop
    execute format('grant insert,update,delete on public.%I to authenticated',t);
    execute format('create policy owner_insert on public.%I for insert to authenticated with check (hamid_private.is_owner(workspace_id))',t);
    execute format('create policy owner_update on public.%I for update to authenticated using (hamid_private.is_owner(workspace_id)) with check (hamid_private.is_owner(workspace_id))',t);
    execute format('create policy owner_delete on public.%I for delete to authenticated using (hamid_private.is_owner(workspace_id))',t);
  end loop;
end $$;

create function hamid_private.prepare_record() returns trigger language plpgsql set search_path = '' as $$
declare n jsonb:=to_jsonb(new); o jsonb:=case when tg_op='UPDATE' then to_jsonb(old) else '{}'::jsonb end;
begin
  if tg_op='UPDATE' and ((n->'id') is distinct from (o->'id') or (n->'workspace_id') is distinct from (o->'workspace_id') or (n->'created_by') is distinct from (o->'created_by') or (n->'user_id') is distinct from (o->'user_id')) then
    raise exception 'Record ownership is immutable' using errcode='23514';
  end if;
  if tg_table_name='tasks' then
    new.completed_at:=case when new.status<>'Done' then null when tg_op='UPDATE' and old.status='Done' then old.completed_at else coalesce(new.completed_at,clock_timestamp()) end;
  elsif tg_table_name='projects' then
    new.completed_at:=case when new.status<>'Completed' then null when tg_op='UPDATE' and old.status='Completed' then old.completed_at else coalesce(new.completed_at,clock_timestamp()) end;
  elsif tg_table_name='subtasks' then
    new.completed_at:=case when not new.is_completed then null else coalesce(new.completed_at,clock_timestamp()) end;
  elsif tg_table_name='project_milestones' then
    new.completed_at:=case when new.status<>'Completed' then null else coalesce(new.completed_at,clock_timestamp()) end;
  end if;
  new.updated_at:=clock_timestamp();
  return new;
end $$;
create function hamid_private.record_change() returns trigger language plpgsql security definer set search_path = '' as $$
declare row_data jsonb:=case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end; prior jsonb:=case when tg_op='UPDATE' then to_jsonb(old) else '{}'::jsonb end; target uuid:=(row_data->>'workspace_id')::uuid; actor uuid:=(select auth.uid()); action_name text;
begin
  update public.workspaces set data_revision=data_revision+1,updated_at=clock_timestamp() where id=target;
  if actor is not null and tg_table_name not in ('user_preferences','reminder_state') and not (tg_table_name='focus_sessions' and tg_op='UPDATE' and prior->>'status'=row_data->>'status') then
    action_name:=case when tg_op='INSERT' then 'created' when tg_op='DELETE' then 'deleted' when tg_table_name='tasks' and row_data->>'status'='Done' and prior->>'status'<>'Done' then 'completed' when tg_table_name='tasks' and prior->>'status'='Done' and row_data->>'status'<>'Done' then 'reopened' else 'updated' end;
    insert into public.activity_events(workspace_id,actor_id,entity_type,entity_id,action,metadata) values(target,actor,tg_table_name,(row_data->>'id')::uuid,action_name,jsonb_build_object('title',left(coalesce(row_data->>'title',row_data->>'name','Focus session'),180)));
  end if;
  return case when tg_op='DELETE' then old else new end;
end $$;
create trigger prepare_record before insert or update on public.profiles for each row execute function hamid_private.prepare_record();
do $$ declare t text; begin
  foreach t in array array['projects','tasks','subtasks','project_milestones','goals','focus_sessions','user_preferences','reminder_state'] loop
    execute format('create trigger prepare_record before insert or update on public.%I for each row execute function hamid_private.prepare_record()',t);
    execute format('create trigger record_change after insert or update or delete on public.%I for each row execute function hamid_private.record_change()',t);
  end loop;
end $$;

create function public.hamid_provision_founder(p_user_id uuid,p_display_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  if not exists(select 1 from auth.users where id=p_user_id) then raise exception 'Provision a verified Auth user first'; end if;
  insert into public.profiles(id,display_name) values(p_user_id,p_display_name) on conflict(id) do nothing;
  select id into target from public.workspaces where owner_id=p_user_id and type='personal';
  if target is null then
    insert into public.workspaces(owner_id,name,slug) values(p_user_id,'Founder''s Workspace','personal-'||p_user_id::text) returning id into target;
  end if;
  insert into public.workspace_memberships(workspace_id,user_id,role) values(target,p_user_id,'owner') on conflict(workspace_id,user_id) do update set role='owner',status='active';
  insert into public.user_preferences(user_id,workspace_id) values(p_user_id,target) on conflict(user_id) do nothing;
  return target;
end $$;
revoke all on function public.hamid_provision_founder(uuid,text) from public,anon,authenticated;
grant execute on function public.hamid_provision_founder(uuid,text) to service_role;
revoke all on all tables in schema hamid_private from public,anon,authenticated;
revoke all on function hamid_private.prepare_record() from public;
revoke all on function hamid_private.record_change() from public;
commit;
