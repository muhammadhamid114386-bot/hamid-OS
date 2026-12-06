-- Operator integration test: worker enablement and every fixture/write are rolled back.
begin;
update hamid_private.worker_control set enabled=true,recurrence=true,reminders=true,workflows=true where singleton;
do $$declare r jsonb;begin r:=hamid_private.phase04_tick();if (r->>'errors')::integer<>0 then raise exception 'Central worker failed: %',r->'details';end if;end $$;
select set_config('request.jwt.claim.sub',(select id::text from auth.users where email='muhammadhamid4386@gmail.com'),true);
set local role authenticated;
do $$declare w uuid;denied boolean:=false;s jsonb;begin
 select id into strict w from public.workspaces where owner_id=auth.uid() and type='personal';s:=public.hamid_intelligence_health(w);if not (s->>'enabled')::boolean then raise exception 'Health status failed';end if;
 begin perform hamid_private.phase04_tick();exception when insufficient_privilege then denied:=true;end;if not denied then raise exception 'Public worker accepted';end if;
end $$;
rollback;
select 'Central worker hosted checks passed; all writes rolled back' result;
