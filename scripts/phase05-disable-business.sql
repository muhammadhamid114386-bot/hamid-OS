-- Operator rollback: preserve all records and keep personal productivity running.
begin;
update hamid_private.worker_control set business=false,updated_at=clock_timestamp() where singleton;
update public.business_settings set enabled=false,revision=revision+1,updated_at=clock_timestamp();
update public.workflow_rules set enabled=false where config->>'trigger' like 'business_%';
commit;
-- Revert the Vercel app deployment separately. Do not drop tables or reset the database.
