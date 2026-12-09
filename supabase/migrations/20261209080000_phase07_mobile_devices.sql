begin;
create table public.mobile_devices (
  user_id uuid not null references auth.users(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  installation_id uuid not null,
  expo_push_token text not null check (expo_push_token ~ '^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{10,200}\]$'),
  platform text not null check (platform in ('android','ios')),
  updated_at timestamptz not null default now(),
  primary key(user_id,installation_id)
);
alter table public.mobile_devices enable row level security;
create policy mobile_devices_owner_read on public.mobile_devices for select to authenticated using(user_id=auth.uid() and hamid_private.is_owner(workspace_id));
revoke all on public.mobile_devices from public,anon,authenticated;
grant select on public.mobile_devices to authenticated;
create index mobile_devices_workspace on public.mobile_devices(workspace_id,user_id);
create function public.hamid_mobile_device_command(p_workspace uuid,p_installation uuid,p_action text,p_token text default null,p_platform text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not hamid_private.is_owner(p_workspace) then raise exception 'Private workspace access denied' using errcode='42501'; end if;
  if p_action='unregister' then
    delete from public.mobile_devices where user_id=auth.uid() and workspace_id=p_workspace and installation_id=p_installation;
  elsif p_action='register' then
    if p_token is null or p_token !~ '^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{10,200}\]$' or p_platform not in ('android','ios') or p_platform is null then raise exception 'Invalid device registration' using errcode='22023'; end if;
    if (select count(*) from public.mobile_devices where user_id=auth.uid()) >= 12 and not exists(select 1 from public.mobile_devices where user_id=auth.uid() and installation_id=p_installation) then raise exception 'Remove an old device before registering another' using errcode='22023'; end if;
    insert into public.mobile_devices(user_id,workspace_id,installation_id,expo_push_token,platform)
    values(auth.uid(),p_workspace,p_installation,p_token,p_platform)
    on conflict(user_id,installation_id) do update set workspace_id=excluded.workspace_id,expo_push_token=excluded.expo_push_token,platform=excluded.platform,updated_at=now();
  else raise exception 'Unknown device action' using errcode='22023'; end if;
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.hamid_mobile_device_command(uuid,uuid,text,text,text) from public,anon;
grant execute on function public.hamid_mobile_device_command(uuid,uuid,text,text,text) to authenticated;
comment on table public.mobile_devices is 'Private native device registrations. Remote delivery requires separately configured Expo/FCM/APNs credentials and receipt handling; registering a token is not proof of delivery.';
commit;
