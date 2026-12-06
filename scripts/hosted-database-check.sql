-- Operator verification. Every fixture write is rolled back; never seeds production.
begin;
select set_config('hamid.test_owner',(select id::text from auth.users where email='muhammadhamid4386@gmail.com'),true);
select set_config('request.jwt.claim.sub',current_setting('hamid.test_owner'),true);
set local role authenticated;
do $$
declare w uuid; p uuid; t uuid; g uuid; s jsonb; f jsonb; stamp timestamptz; denied boolean:=false;
begin
 select id into strict w from public.workspaces where owner_id=auth.uid() and type='personal';
 insert into public.projects(workspace_id,name) values(w,'Rollback verification project') returning id into p;
 insert into public.tasks(workspace_id,project_id,title) values(w,p,'Rollback verification task') returning id,updated_at into t,stamp;
 insert into public.subtasks(workspace_id,task_id,title,position) values(w,t,'Rollback verification step',0);
 insert into public.goals(workspace_id,title,target_value,unit,category) values(w,'Rollback verification goal',1,'checks','Professional') returning id into g;
 update public.tasks set status='Done' where id=t;
 if not exists(select 1 from public.tasks where id=t and completed_at is not null) then raise exception 'Completion timestamp failed';end if;
 update public.tasks set status='To do' where id=t;
 if exists(select 1 from public.tasks where id=t and completed_at is not null) then raise exception 'Reopening timestamp failed';end if;
 s:=public.hamid_workspace_snapshot(w);
 if jsonb_array_length(s->'tasks')<1 then raise exception 'Snapshot failed';end if;
 begin perform public.hamid_commit_workspace(w,-1,gen_random_uuid(),'{}');exception when serialization_failure then denied:=true;end;
 if not denied then raise exception 'Stale revision was accepted';end if;
 f:=public.hamid_focus_transition(w,'start',gen_random_uuid(),null,t,60);
 perform pg_sleep(0.05);
 f:=public.hamid_focus_transition(w,'pause',gen_random_uuid(),(f->'focus'->>'id')::uuid);
 if (f->'focus'->>'duration_seconds')::numeric<=0 or (f->'focus'->>'duration_seconds')::numeric>=60 then raise exception 'Actual focus duration failed';end if;
 denied:=false;
 begin update public.focus_sessions set duration_seconds=60 where id=(f->'focus'->>'id')::uuid;exception when insufficient_privilege then denied:=true;end;
 if not denied then raise exception 'Direct timer forgery accepted';end if;
 denied:=false;
 begin update public.workspace_memberships set role='admin' where workspace_id=w;exception when insufficient_privilege then denied:=true;end;
 if not denied then raise exception 'Membership mutation accepted';end if;
 perform set_config('hamid.test_task',t::text,true);
 perform set_config('hamid.test_workspace',w::text,true);
 delete from public.goals where id=g;
end $$;
select set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
do $$ declare changed integer; denied boolean:=false;begin
 if exists(select 1 from public.tasks where id=current_setting('hamid.test_task')::uuid) then raise exception 'Foreign read leaked';end if;
 update public.tasks set title='Foreign overwrite' where id=current_setting('hamid.test_task')::uuid;
 get diagnostics changed=row_count;if changed<>0 then raise exception 'Foreign update accepted';end if;
 begin perform public.hamid_workspace_snapshot(current_setting('hamid.test_workspace')::uuid);exception when insufficient_privilege then denied:=true;end;
 if not denied then raise exception 'Foreign RPC snapshot leaked';end if;
end $$;
set local role anon;
do $$ declare denied boolean:=false;begin
 begin perform 1 from public.tasks;exception when insufficient_privilege then denied:=true;end;
 if not denied then raise exception 'Anonymous access accepted';end if;
end $$;
rollback;
select 'Hosted ownership, CRUD, RLS, conflict, focus and role checks passed. Fixture writes rolled back.' as verification;

