-- Reversible rollback: keep rules, occurrences, accepted plans, reflections and execution history.
begin;
update hamid_private.worker_control set enabled=false,updated_at=clock_timestamp() where singleton;
do $$begin if exists(select 1 from pg_namespace where nspname='cron') then
 perform cron.alter_job(jobid,active:=false) from cron.job where jobname='hamid-phase04-minute';
end if;end $$;
commit;
