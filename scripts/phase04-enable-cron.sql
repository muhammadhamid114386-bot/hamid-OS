-- Operator rollout after migration, API, browser and security checks. No public worker endpoint.
begin;
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;
do $$begin
 if not exists(select 1 from cron.job where jobname='hamid-phase04-minute') then
  perform cron.schedule('hamid-phase04-minute','* * * * *','select hamid_private.phase04_tick();');
 else
  perform cron.alter_job((select jobid from cron.job where jobname='hamid-phase04-minute'),schedule:='* * * * *',command:='select hamid_private.phase04_tick();',active:=true);
 end if;
end $$;
update hamid_private.worker_control set enabled=true,recurrence=true,reminders=true,workflows=true,updated_at=clock_timestamp() where singleton;
commit;
select hamid_private.phase04_tick() as initial_check;
