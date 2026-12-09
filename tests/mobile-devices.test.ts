import test from 'node:test';import assert from 'node:assert/strict';import { testDatabase } from './helpers/database';
test('mobile devices are owner-scoped, rotate tokens, revoke on logout and reject forged/cross-workspace registrations',async()=>{const db=await testDatabase(),owner=crypto.randomUUID(),stranger=crypto.randomUUID(),installation=crypto.randomUUID();try{
  await db.query("insert into auth.users(id,email) values($1,'mobile-owner@test.invalid'),($2,'mobile-stranger@test.invalid')",[owner,stranger]);
  const workspace=(await db.query<{id:string}>("select public.hamid_provision_founder($1,'Native owner') id",[owner])).rows[0].id;
  const other=(await db.query<{id:string}>("select public.hamid_provision_founder($1,'Other owner') id",[stranger])).rows[0].id;
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);await db.exec('set role authenticated');
  await db.query("select public.hamid_mobile_device_command($1,$2,'register',$3,'android')",[workspace,installation,'ExpoPushToken[fixture0123456789]']);
  await db.query("select public.hamid_mobile_device_command($1,$2,'register',$3,'android')",[workspace,installation,'ExpoPushToken[rotated0123456789]']);
  const rows=(await db.query<{expo_push_token:string}>('select expo_push_token from public.mobile_devices')).rows;assert.equal(rows.length,1);assert.equal(rows[0].expo_push_token,'ExpoPushToken[rotated0123456789]');
  await assert.rejects(db.query("select public.hamid_mobile_device_command($1,$2,'register','bad-token','android')",[workspace,installation]),/Invalid/);
  await assert.rejects(db.exec('delete from public.mobile_devices'),/permission denied/);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[stranger]);assert.equal((await db.exec('select * from public.mobile_devices'))[0].rows.length,0);
  await assert.rejects(db.query("select public.hamid_mobile_device_command($1,$2,'register',$3,'android')",[workspace,installation,'ExpoPushToken[fixture0123456789]']),/denied/);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);await db.query("select public.hamid_mobile_device_command($1,$2,'unregister')",[workspace,installation]);assert.equal((await db.exec('select * from public.mobile_devices'))[0].rows.length,0);
  await db.exec('reset role;set role anon');await assert.rejects(db.query("select public.hamid_mobile_device_command($1,$2,'register',$3,'android')",[other,installation,'ExpoPushToken[fixture0123456789]']),/permission denied/);
}finally{await db.close();}});
