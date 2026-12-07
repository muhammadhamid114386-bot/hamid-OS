begin;
create table public.client_documents(
 id uuid primary key,workspace_id uuid not null references public.workspaces(id),created_by uuid not null references public.profiles(id),name text not null check(length(name) between 1 and 180),entity_type text not null check(entity_type in ('client','lead','project','quote','invoice','payment','expense','profile')),
 entity_id uuid not null,client_id uuid,project_id uuid,object_path text not null unique,content_type text not null check(content_type in ('application/pdf','image/png','image/jpeg','text/plain')),size_bytes integer not null check(size_bytes between 1 and 3145728),sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),state text not null default 'Pending' check(state in ('Pending','Ready','Failed')),details jsonb not null default '{}',
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(id,workspace_id),foreign key(client_id,workspace_id) references public.clients(id,workspace_id),foreign key(project_id,workspace_id) references public.projects(id,workspace_id),
 check(object_path=workspace_id::text||'/'||id::text||case content_type when 'application/pdf' then '.pdf' when 'image/png' then '.png' when 'image/jpeg' then '.jpg' else '.txt' end)
);
alter table public.client_documents enable row level security;revoke all on public.client_documents from public,anon,authenticated;grant select on public.client_documents to authenticated;
create policy business_owner_read on public.client_documents for select to authenticated using(hamid_private.is_owner(workspace_id));
create index documents_workspace on public.client_documents(workspace_id,created_at desc,id);create index documents_creator on public.client_documents(created_by);create index documents_entity on public.client_documents(workspace_id,entity_type,entity_id);create index documents_client on public.client_documents(client_id,workspace_id);create index documents_project on public.client_documents(project_id,workspace_id);
create trigger business_prepare before insert or update on public.client_documents for each row execute function hamid_private.business_prepare();
create trigger business_change after insert or update or delete on public.client_documents for each row execute function hamid_private.business_change();
create function hamid_private.document_metadata_guard() returns trigger language plpgsql set search_path='' as $$
begin if tg_op='DELETE' or old.state='Ready' or (to_jsonb(new)-array['state','updated_at']) is distinct from (to_jsonb(old)-array['state','updated_at']) then raise exception 'Private file evidence cannot be replaced; upload a new file' using errcode='23514';end if;return new;end $$;
create trigger document_metadata_guard before update or delete on public.client_documents for each row execute function hamid_private.document_metadata_guard();
-- Storage is installed on hosted Supabase. Local PostgreSQL financial tests do not emulate its HTTP server.
do $$begin if to_regclass('storage.buckets') is not null then
 insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('hamid-business','hamid-business',false,3145728,array['application/pdf','image/png','image/jpeg','text/plain']) on conflict(id) do update set public=false,file_size_limit=3145728,allowed_mime_types=excluded.allowed_mime_types;
 execute $policy$create policy hamid_business_download on storage.objects for select to authenticated using(bucket_id='hamid-business' and exists(select 1 from public.client_documents d where d.object_path=storage.objects.name and d.state in ('Pending','Ready','Failed') and hamid_private.is_owner(d.workspace_id)))$policy$;
 execute $policy$create policy hamid_business_upload on storage.objects for insert to authenticated with check(bucket_id='hamid-business' and exists(select 1 from public.client_documents d where d.object_path=storage.objects.name and d.state='Pending' and d.created_by=auth.uid() and hamid_private.is_owner(d.workspace_id)))$policy$;
 execute $policy$create policy hamid_business_cleanup on storage.objects for delete to authenticated using(bucket_id='hamid-business' and exists(select 1 from public.client_documents d where d.object_path=storage.objects.name and d.state in ('Pending','Failed') and hamid_private.is_owner(d.workspace_id)))$policy$;
end if;end $$;
create function hamid_private.profile_logo_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.details->>'logoDocumentId' is not null and not exists(select 1 from public.client_documents where id=(new.details->>'logoDocumentId')::uuid and workspace_id=new.workspace_id and entity_type='profile' and entity_id=new.id and state='Ready' and content_type in ('image/png','image/jpeg')) then raise exception 'Choose a ready logo attached to this sender profile' using errcode='23503';end if;return new;
end $$;
create trigger profile_logo_guard before insert or update on public.business_profiles for each row execute function hamid_private.profile_logo_guard();
alter function public.hamid_business_command(uuid,bigint,uuid,jsonb) set schema hamid_private;
alter function hamid_private.hamid_business_command(uuid,bigint,uuid,jsonb) rename to business_cash_command;
create function public.hamid_business_command(p_workspace uuid,p_revision bigint,p_operation uuid,p_command jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare cmd text:=p_command->>'action';r jsonb:=p_command->'record';receipt jsonb;v_id uuid:=(r->>'id')::uuid;v_entity uuid:=(r->>'entityId')::uuid;v_kind text:=r->>'entityType';v_table text;v_client uuid;v_project uuid;v_doc public.client_documents;v_exists boolean;v_path text;
begin
 if cmd not in ('reserve_document','finish_document') then return hamid_private.business_cash_command(p_workspace,p_revision,p_operation,p_command);end if;
 receipt:=hamid_private.business_begin(p_workspace,p_revision,p_operation);if receipt is not null then return receipt;end if;
 if cmd='reserve_document' then
  v_table:=case v_kind when 'client' then 'clients' when 'lead' then 'opportunities' when 'project' then 'projects' when 'quote' then 'commercial_documents' when 'invoice' then 'commercial_documents' when 'payment' then 'payments' when 'expense' then 'business_expenses' when 'profile' then 'business_profiles' end;
  if v_table is null then raise exception 'Unsupported attachment entity' using errcode='22023';end if;
  execute format('select exists(select 1 from public.%I where id=$1 and workspace_id=$2)',v_table) into v_exists using v_entity,p_workspace;if not v_exists then raise exception 'Attachment record outside workspace' using errcode='23503';end if;
  if v_kind='client' then v_client:=v_entity;
  elsif v_kind='project' then v_project:=v_entity;select client_id into v_client from public.projects where id=v_entity;
  elsif v_kind in ('quote','invoice') then select client_id,project_id into v_client,v_project from public.commercial_documents where id=v_entity and kind=v_kind;if not found then raise exception 'Attachment kind mismatch' using errcode='23503';end if;
  elsif v_kind='lead' then select client_id into v_client from public.opportunities where id=v_entity;
  elsif v_kind='payment' then select client_id into v_client from public.payments where id=v_entity;
  elsif v_kind='expense' then select client_id,project_id into v_client,v_project from public.business_expenses where id=v_entity;end if;
  v_path:=p_workspace::text||'/'||v_id::text||case r->>'contentType' when 'application/pdf' then '.pdf' when 'image/png' then '.png' when 'image/jpeg' then '.jpg' when 'text/plain' then '.txt' end;
  if r->>'name' ~ '[/\\]' then raise exception 'Use a safe file name' using errcode='22023';end if;
  insert into public.client_documents(id,workspace_id,created_by,name,entity_type,entity_id,client_id,project_id,object_path,content_type,size_bytes,sha256) values(v_id,p_workspace,auth.uid(),r->>'name',v_kind,v_entity,v_client,v_project,v_path,r->>'contentType',(r->>'size')::integer,r->>'sha256');
 else
  v_id:=(p_command->>'id')::uuid;select * into v_doc from public.client_documents where id=v_id and workspace_id=p_workspace for update;if not found or v_doc.state<>'Pending' then raise exception 'Upload reservation unavailable' using errcode='23514';end if;
  if p_command->>'state'='Ready' then
   if to_regclass('storage.objects') is null then raise exception 'Storage service unavailable' using errcode='55000';end if;
   execute 'select exists(select 1 from storage.objects where bucket_id=''hamid-business'' and name=$1 and coalesce((metadata->>''size'')::bigint,-1)=$2 and metadata->>''mimetype''=$3)' into v_exists using v_doc.object_path,v_doc.size_bytes,v_doc.content_type;
   if not v_exists then raise exception 'Upload has not finished or metadata differs' using errcode='23514';end if;
  elsif p_command->>'state'<>'Failed' then raise exception 'Invalid upload state' using errcode='22023';end if;
  update public.client_documents set state=p_command->>'state' where id=v_id;
 end if;
 receipt:=jsonb_build_object('saved',true,'id',v_id,'path',v_path);insert into hamid_private.business_receipts(workspace_id,id,result) values(p_workspace,p_operation,receipt);return receipt;
end $$;
alter function public.hamid_business_read(uuid,text,uuid,integer,text,jsonb,text) set schema hamid_private;
alter function hamid_private.hamid_business_read(uuid,text,uuid,integer,text,jsonb,text) rename to business_cash_read;
create function public.hamid_business_read(p_workspace uuid,p_resource text,p_id uuid default null,p_page integer default 0,p_query text default '',p_filters jsonb default '{}',p_sort text default 'recent') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;v_rows jsonb;v_total integer;
begin
 if p_resource<>'documents' then return hamid_private.business_cash_read(p_workspace,p_resource,p_id,p_page,p_query,p_filters,p_sort);end if;
 if not hamid_private.is_owner(p_workspace) then raise exception 'Business access denied' using errcode='42501';end if;
 if p_page is null or p_page not between 0 and 10000 or length(p_query)>180 then raise exception 'Invalid document list' using errcode='22023';end if;
 result:=hamid_private.business_cash_read(p_workspace,'profiles');
 select count(*) into v_total from public.client_documents where workspace_id=p_workspace and (p_id is null or id=p_id) and (p_query='' or name ilike '%'||p_query||'%') and (p_filters->>'clientId' is null or client_id=(p_filters->>'clientId')::uuid) and (p_filters->>'entityType' is null or entity_type=p_filters->>'entityType') and (p_filters->>'entityId' is null or entity_id=(p_filters->>'entityId')::uuid);
 select coalesce(jsonb_agg(to_jsonb(d)),'[]') into v_rows from (select * from public.client_documents where workspace_id=p_workspace and (p_id is null or id=p_id) and (p_query='' or name ilike '%'||p_query||'%') and (p_filters->>'clientId' is null or client_id=(p_filters->>'clientId')::uuid) and (p_filters->>'entityType' is null or entity_type=p_filters->>'entityType') and (p_filters->>'entityId' is null or entity_id=(p_filters->>'entityId')::uuid) order by created_at desc,id limit 50 offset p_page*50) d;
 return result||jsonb_build_object('rows',v_rows,'total',v_total,'page',p_page,'next',case when v_total>(p_page+1)*50 then (p_page+1)::text end,'detail','{}'::jsonb);
end $$;
revoke all on all functions in schema hamid_private from public,anon,authenticated;grant execute on function hamid_private.is_owner(uuid) to authenticated;
revoke all on function public.hamid_business_command(uuid,bigint,uuid,jsonb),public.hamid_business_read(uuid,text,uuid,integer,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.hamid_business_command(uuid,bigint,uuid,jsonb),public.hamid_business_read(uuid,text,uuid,integer,text,jsonb,text) to authenticated;
commit;
