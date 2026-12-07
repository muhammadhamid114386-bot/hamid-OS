-- Reuse the existing minute job. Individual schedules and workflows still require explicit activation.
update hamid_private.worker_control set business=true,updated_at=clock_timestamp() where singleton;
select hamid_private.phase04_tick() initial_business_check;
select jobname,schedule,active from cron.job where jobname='hamid-phase04-minute';
