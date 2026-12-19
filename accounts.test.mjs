import test from 'node:test';
import assert from 'node:assert/strict';
import {accounts} from './netlify/functions/accounts.mjs';

test('Registration, duplicate emails, login on another device and session isolation', async () => {
  const entries = new Map();
  const store = {
    getWithMetadata:key => entries.has(key)?{data:structuredClone(entries.get(key)),etag:'test'}:null,
    get:key => structuredClone(entries.get(key)),
    delete:key => entries.delete(key),
    setJSON(key,data,options) {
      if (options?.onlyIfNew && entries.has(key)) return {modified:false};
      entries.set(key,structuredClone(data));
      return {modified:true};
    }
  };
  const send = (path,body,cookie='',method=body?'POST':'GET') => accounts(new Request('https://example.test/api/'+path,{
    method,headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(body)
  }),store);
  const data = {email:'Test@example.test',name:'Test',password:'test-password',phone:'12345678',accountType:'business',businessName:'Test Shop'};
  assert.equal((await send('auth/register',{})).status,400);
  const first = await send('auth/register',data);
  assert.equal(first.status,201);
  const user = (await first.json()).user;
  assert.equal(user.passwordHash,undefined);
  assert.equal(user.email,'test@example.test');
  assert.equal((await send('auth/register',{...data,email:user.email})).status,409);
  assert.equal((await send('auth/login',{...data,password:'bad'})).status,401);
  const second = await send('auth/login',data);
  assert.equal(second.status,200);
  const cookie = second.headers.get('set-cookie').split(';')[0];
  assert.equal((await (await send('auth/me',undefined,cookie)).json()).user.id,user.id);
  assert.equal((await send('account-data',undefined)).status,401);
  assert.equal((await send('rewards/visit',{})).status,401);
  assert.equal((await (await send('rewards/visit',{},cookie)).json()).points,10);
  assert.equal((await (await send('rewards/visit',{},first.headers.get('set-cookie').split(';')[0])).json()).credited,false);
  assert.equal((await send('auth/logout',{},cookie)).status,200);
  assert.equal((await (await send('auth/me',undefined,cookie)).json()).user,null);
  assert.equal((await (await send('auth/me',undefined,first.headers.get('set-cookie').split(';')[0])).json()).user.id,user.id);
});
