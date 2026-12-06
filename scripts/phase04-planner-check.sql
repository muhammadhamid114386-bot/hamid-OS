begin;
select set_config('request.jwt.claim.sub',(select id::text from auth.users where email='muhammadhamid4386@gmail.com'),true);
set local role authenticated;
do $$ declare w uuid; t uuid; r bigint; op uuid:=gen_random_uuid(); d date:=date_trunc('week',current_date+7)::date; b uuid:=gen_random_uuid(); c jsonb; denied boolean:=false;
begin
 select id into strict w from public.workspaces where owner_id=auth.uid() and type='personal';
 insert into public.tasks(workspace_id,title) values(w,'Rollback planner verification') returning id into t;
 select data_revision into r from public.workspaces where id=w;
 c:=jsonb_build_object('action','accept','date',d,'blocks',jsonb_build_array(jsonb_build_object('id',b,'kind','task','taskId',t,'title','Rollback planner verification','start',d+time '09:00' at time zone 'Asia/Karachi','end',d+time '09:30' at time zone 'Asia/Karachi','locked',true)),'unlockIds','[]'::jsonb,'acknowledgeAssumptions',true);
 perform public.hamid_planner_command(w,r,op,c);perform public.hamid_planner_command(w,r,op,c);
 if (select count(*) from public.daily_plan_blocks where id=b)<>1 then raise exception 'Plan duplicate';end if;
 select data_revision into r from public.workspaces where id=w;
 begin perform public.hamid_planner_command(w,r,gen_random_uuid(),jsonb_set(c,'{blocks}','[]'));exception when check_violation then denied:=true;end;
 if not denied then raise exception 'Locked block removed';end if;
end $$;
rollback;
select 'Planner hosted checks passed; all fixtures rolled back' result;
