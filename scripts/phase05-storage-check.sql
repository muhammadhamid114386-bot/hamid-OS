-- Storage policy test, including an isolated metadata-only object. Full rollback; no blob is uploaded.
begin;
select set_config('request.jwt.claim.sub',(select id::text from auth.users where email='muhammadhamid4386@gmail.com'),true);
set local role authenticated;
do $$
declare w uuid;p uuid:=gen_random_uuid();d uuid:=gen_random_uuid();obj text;rev bigint;original_user text:=auth.uid()::text;n integer;
begin
 select id into strict w from public.workspaces where owner_id=auth.uid() and type='personal';
 rev:=(public.hamid_business_read(w,'profiles')->>'revision')::bigint;
 perform public.hamid_business_command(w,rev,gen_random_uuid(),jsonb_build_object('action','save_profiles','record',jsonb_build_object('id',p,'name','Rollback storage identity','currency','USD','prefix','STORAGE','active',true,'details','{}'::jsonb)));
 rev:=(public.hamid_business_read(w,'profiles')->>'revision')::bigint;
 perform public.hamid_business_command(w,rev,gen_random_uuid(),jsonb_build_object('action','reserve_document','record',jsonb_build_object('id',d,'entityType','profile','entityId',p,'name','rollback.txt','contentType','text/plain','size',4,'sha256',repeat('a',64))));
 obj:=w::text||'/'||d::text||'.txt';
 insert into storage.objects(bucket_id,name,metadata) values('hamid-business',obj,jsonb_build_object('size',4,'mimetype','text/plain'));
 rev:=(public.hamid_business_read(w,'profiles')->>'revision')::bigint;
 perform public.hamid_business_command(w,rev,gen_random_uuid(),jsonb_build_object('action','finish_document','id',d,'state','Ready'));
 select count(*) into n from storage.objects where bucket_id='hamid-business' and name=obj;if n<>1 then raise exception 'Owner storage read failed';end if;
 begin update storage.objects set name=obj||'.replacement' where bucket_id='hamid-business' and name=obj;get diagnostics n=row_count;if n<>0 then raise exception 'Storage replacement unexpectedly allowed';end if;exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 select count(*) into n from storage.objects where bucket_id='hamid-business' and name=obj;if n<>0 then raise exception 'Cross-owner object leak';end if;
 begin insert into storage.objects(bucket_id,name,metadata) values('hamid-business',w::text||'/'||gen_random_uuid()::text||'.txt','{}');raise exception 'Cross-owner insert allowed';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',original_user,true);
end $$;
reset role;
rollback;
select public as must_be_false from storage.buckets where id='hamid-business';
select 'Storage owner / stranger / replacement policies passed; metadata fixture rolled back' result;
