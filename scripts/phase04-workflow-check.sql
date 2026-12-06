begin;
select set_config('request.jwt.claim.sub',(select id::text from auth.users where email='muhammadhamid4386@gmail.com'),true);
select set_config('hamid.test_workspace',(select id::text from public.workspaces where owner_id=auth.uid() and type='personal'),true);
set local role authenticated;
do $$ declare w uuid:=current_setting('hamid.test_workspace')::uuid;r bigint;rule uuid:=gen_random_uuid();begin
 select data_revision into r from public.workspaces where id=w;
 perform public.hamid_workflow_command(w,r,gen_random_uuid(),jsonb_build_object('action','save','id',rule,'name','Rollback workflow verification','enabled',true,'confirmed',true,'config',jsonb_build_object('trigger','task_created','conditions',jsonb_build_object('priority','Urgent'),'actions',jsonb_build_array(jsonb_build_object('type','follow_up','title','Rollback follow-up verification','minutes',10,'category','Planning','priority','Low')),'time','18:00','timezone','Asia/Karachi','weekday',5,'threshold',75,'toStatus','Any')));
 perform set_config('hamid.test_rule',rule::text,true);
 insert into public.tasks(workspace_id,title,priority) values(w,'Rollback workflow source','Urgent');
end $$;
reset role;
select hamid_private.run_workflows();
select hamid_private.run_workflows();
do $$begin
 if (select count(*) from public.workflow_runs where rule_id=current_setting('hamid.test_rule')::uuid and status='completed')<>1 then raise exception 'Workflow failed or duplicated';end if;
 if (select count(*) from public.tasks where workspace_id=current_setting('hamid.test_workspace')::uuid and title='Rollback follow-up verification')<>1 then raise exception 'Follow-up failed or duplicated';end if;
 if exists(select 1 from public.workflow_runs r join public.workflow_events e on e.id=r.event_id where e.depth>0) then raise exception 'Workflow loop detected';end if;
end $$;
rollback;
select 'Workflow hosted checks passed; all fixtures rolled back' result;
