begin;
select set_config('request.jwt.claim.sub',(select id::text from auth.users where email='muhammadhamid4386@gmail.com'),true);
set local role authenticated;
do $$declare w uuid;r bigint;op uuid:=gen_random_uuid();t uuid;d date:=date_trunc('week',current_date+7)::date;c jsonb;s jsonb;begin
 select id into strict w from public.workspaces where owner_id=auth.uid() and type='personal';
 insert into public.tasks(workspace_id,title) values(w,'Rollback approval verification') returning id into t;
 select data_revision into r from public.workspaces where id=w;
 c:=jsonb_build_object('action','accept','date',d,'blocks',jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'taskId',t,'kind','task','title','Rollback approval verification','start',(d+time '09:00') at time zone 'Asia/Karachi','end',(d+time '09:30') at time zone 'Asia/Karachi','locked',false)),'unlockIds','[]'::jsonb,'acknowledgeAssumptions',true,'availableMinutes',30);
 perform public.hamid_approve_intelligence(w,r,op,'planner',c);perform public.hamid_approve_intelligence(w,r,op,'planner',c);
 s:=public.hamid_workspace_snapshot(w);if not s->'appliedActionIds' @> to_jsonb(array[op::text]) then raise exception 'Assistant receipt unavailable';end if;
 select data_revision into r from public.workspaces where id=w;
 perform public.hamid_reflection_command(w,r,gen_random_uuid(),jsonb_build_object('action','save','date',current_date,'notes','Rollback reflection verification','carryForward',jsonb_build_array(t)));
 if not exists(select 1 from public.daily_reflections where workspace_id=w and notes='Rollback reflection verification') then raise exception 'Reflection missing';end if;
 select data_revision into r from public.workspaces where id=w;s:=public.hamid_intelligence_snapshot(w,r);
 if not s ? 'focusHours' or not s ? 'reflections' then raise exception 'Insight snapshot missing';end if;
end $$;
rollback;
select 'Approval and review hosted checks passed; all fixtures rolled back' result;
