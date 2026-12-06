-- Operator-only integration verification. All fixtures and worker writes roll back.
begin;
select set_config('request.jwt.claim.sub',(select id::text from auth.users where email='muhammadhamid4386@gmail.com'),true);
select set_config('hamid.test_workspace',(select id::text from public.workspaces where owner_id=auth.uid() and type='personal'),true);
set local role authenticated;
do $$ declare w uuid:=current_setting('hamid.test_workspace')::uuid; r uuid:=gen_random_uuid(); rev bigint; result jsonb; denied boolean:=false;
begin
 select data_revision into rev from public.workspaces where id=w;
 perform public.hamid_recurrence_command(w,rev,gen_random_uuid(),jsonb_build_object('action','create','id',r,'enabled',true,'config',jsonb_build_object('frequency','daily','interval',1,'weekdays',jsonb_build_array(1,2,3,4,5),'monthDay',1,'monthPolicy','last_day','yearMonth',1,'startsOn',(current_date-2)::text,'time','00:00','timezone','Asia/Karachi','catchUpDays',2,'maxOccurrences',3),'template',jsonb_build_object('title','Rollback recurrence verification','description','','priority','High','category','Planning','minutes',15,'tags','[]'::jsonb,'checklist',jsonb_build_array('Verify'))));
 perform set_config('hamid.test_rule',r::text,true);
 begin perform hamid_private.run_recurrence(); exception when insufficient_privilege then denied:=true; end;
 if not denied then raise exception 'Public worker execution accepted'; end if;
end $$;
reset role;
select hamid_private.run_recurrence(clock_timestamp()+interval '1 day');
select hamid_private.run_recurrence(clock_timestamp()+interval '1 day');
do $$ declare n integer; begin
 select count(*) into n from public.tasks where recurrence_rule_id=current_setting('hamid.test_rule')::uuid;
 if n<>3 then raise exception 'Expected 3 bounded occurrences, received %',n; end if;
 if exists(select 1 from public.recurrence_rules where id=current_setting('hamid.test_rule')::uuid and last_error is not null) then raise exception 'Recurrence worker failed'; end if;
end $$;
rollback;
select 'Recurrence hosted checks passed; all fixtures rolled back' as result;
