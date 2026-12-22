import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,copyFileSync,readdirSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Server} from 'node:http';
import {createRequire} from 'node:module';
import {accounts} from './netlify/functions/accounts.mjs';
import codes from './login-codes-api.js';

function isolatedMail(t) {
  const mail = [];
  const originalKey = process.env.BREVO_API_KEY;
  const originalFile = process.env.BREVO_API_KEY_FILE;
  delete process.env.BREVO_API_KEY_FILE;
  process.env.BREVO_API_KEY = 'only-for-mocked-mail';
  t.after(() => {
    if (originalKey === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = originalKey;
    if (originalFile === undefined) delete process.env.BREVO_API_KEY_FILE;
    else process.env.BREVO_API_KEY_FILE = originalFile;
  });
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url !== 'https://api.brevo.com/v3/smtp/email' || options.headers['api-key'] !== 'only-for-mocked-mail')
      throw Error('Unexpected transport');
    const message = JSON.parse(options.body);
    mail.push(message);
    return mail.reject ? new Response(null,{status:403}) : Response.json({messageId:'mock'},{status:201});
  });
  return mail;
}

test('Private mail credential file must be readable and never reaches the client',async t=>{
  const mail=isolatedMail(t);
  const dir=mkdtempSync(join(tmpdir(),'ap-mail-'));
  t.after(()=>rmSync(dir,{force:true,recursive:true}));
  const user={id:'test',email:'buyer@example.test',twoFactor:true};
  const run=()=>codes.authorize(codes.memoryStore(),user,{password:'test'},null,()=>true);
  process.env.BREVO_API_KEY_FILE=join(dir,'brevo.key');
  assert.equal((await run()).status,503);
  assert.equal(mail.length,0);
  delete process.env.BREVO_API_KEY;
  writeFileSync(process.env.BREVO_API_KEY_FILE,'only-for-mocked-mail\n',{mode:0o600});
  const response=await run();
  assert.equal(response.status,202);
  assert.equal(mail.length,1);
  assert.ok(!JSON.stringify([response,mail]).includes('only-for-mocked-mail'));
});

function blobStore() {
  const values = new Map(); let counter = 0;
  return {
    get: key => structuredClone(values.get(key)?.data),
    getWithMetadata: key => structuredClone(values.get(key)),
    setJSON(key,data,options={}) {
      const old = values.get(key);
      if (options.onlyIfNew && old || options.onlyIfMatch && old?.etag !== options.onlyIfMatch) return {modified:false};
      values.set(key,{data:structuredClone(data),etag:String(++counter)});
      return {modified:true};
    },
    delete:key=>values.delete(key)
  };
}

async function nodeServer(t) {
  const root = mkdtempSync(join(tmpdir(),'ap-factor-'));
  t.after(()=>rmSync(root,{force:true,recursive:true}));
  mkdirSync(join(root,'assets'));
  for (const file of [...readdirSync('.').filter(n=>n.endsWith('-api.js')),'server.js','index.html','assets/seller-import.js','assets/content-policy.js','assets/listing-search.js','assets/vehicle-options.js']) {
    copyFileSync(file,join(root,file));
  }
  const listen = Server.prototype.listen;
  let server;
  Server.prototype.listen = function() { server=this; return listen.call(this,0,'127.0.0.1'); };
  try { createRequire(import.meta.url)(join(root,'server.js')); }
  finally { Server.prototype.listen = listen; }
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>server.close());
  const actualFetch = fetch;
  return (route,options)=>actualFetch('http://127.0.0.1:'+server.address().port+'/api/auth/'+route,options);
}

function latest(mail) {
  const message=mail.at(-1);
  assert.equal(message.sender.email,'noreply@autopjesa.net');
  assert.deepEqual(message.to,[{email:'buyer@example.test'}]);
  return message.textContent.match(/\b[0-9]{6}\b/)[0];
}

for (const name of ['Node','Netlify']) test(name + ' — opt-in, sign-in, session rotation and opt-out',async t=>{
  const storage=blobStore();
  const api = name==='Node' ? await nodeServer(t) :
    (route,options)=>accounts(new Request('https://example.test/api/auth/'+route,options),storage);
  const mail=isolatedMail(t);
  const email='buyer@example.test',password='test-account-only';
  const profile={email,name:'Buyer',phone:'01234567'};
  async function call(route,payload,cookie='',method=payload?'POST':'GET') {
    const response=await api(route,{method,headers:{'content-type':'application/json',cookie},body:JSON.stringify(payload)});
    const data=await response.json();
    return {status:response.status, cookie:response.headers.get('set-cookie')?.split(';')[0],data};
  }
  const user=async cookie=>(await call('me',undefined,cookie)).data.user;
  const first=await call('register',{...profile,password});
  assert.equal(first.status,201);
  const another=await call('login',{email,password});
  assert.ok(another.cookie);
  assert.equal(mail.length,0);
  const attempt=await call('profile',{...profile,twoFactor:true},first.cookie,'PATCH');
  assert.ok(!attempt.data.user.twoFactor);
  assert.equal((await call('2fa',{enabled:true,password:'wrong'},first.cookie)).status,401);
  assert.equal((await call('2fa',{enabled:true,email:'other@example.test',password},first.cookie)).status,409);
  assert.equal(mail.length,0);
  delete process.env.BREVO_API_KEY;
  assert.equal((await call('2fa',{enabled:true,password},first.cookie)).status,503);
  assert.ok(!(await user(first.cookie)).twoFactor);
  process.env.BREVO_API_KEY='only-for-mocked-mail';
  const opt=await call('2fa',{enabled:true,password},first.cookie);
  assert.equal(opt.status,202);
  assert.equal(opt.data.user,undefined);
  assert.equal(opt.cookie,undefined);
  assert.ok(!(await user(first.cookie)).twoFactor);
  const confirm={enabled:true,challengeId:opt.data.challengeId,code:latest(mail)};
  assert.equal((await call('login',{email,challengeId:confirm.challengeId,code:confirm.code})).status,401);
  assert.equal((await call('2fa',confirm,another.cookie)).status,401);
  const enabled=await call('2fa',confirm,first.cookie);
  assert.ok(enabled.data.user.twoFactor);
  assert.equal(enabled.data.user.factorVersion,undefined);
  assert.equal(await user(another.cookie),null);
  assert.equal(await user(first.cookie),null);
  assert.ok((await user(enabled.cookie)).twoFactor);
  assert.ok((await call('profile',{...profile,twoFactor:false},enabled.cookie,'PATCH')).data.user.twoFactor);
  assert.ok((await call('profile',{...profile,email:'new@example.test'},enabled.cookie,'PATCH')).status>=400);
  await call('logout',{},enabled.cookie);
  assert.equal((await call('login',{email,password:'wrong'})).status,401);
  assert.equal(mail.length,1);
  delete process.env.BREVO_API_KEY;
  const unavailable=await call('login',{email,password});
  assert.equal(unavailable.status,503);
  assert.equal(unavailable.cookie,undefined);
  process.env.BREVO_API_KEY='only-for-mocked-mail';
  const login=await call('login',{email,password});
  assert.equal(login.status,202);
  assert.equal(login.cookie,undefined);
  assert.equal(await user(''),null);
  assert.deepEqual(Object.keys(login.data).sort(),['challengeId','expiresIn','retryAfter','verificationRequired']);
  const challengeId=login.data.challengeId,code=latest(mail);
  const bad=await call('login',{email,challengeId,code:code==='123456'?'654321':'123456'});
  assert.equal(bad.status,401);
  assert.equal(bad.cookie,undefined);
  assert.equal((await call('login',{email,challengeId,resend:true})).status,429);
  const results=await Promise.all([call('login',{email,challengeId,code}),call('login',{email,challengeId,code})]);
  assert.equal(results.filter(r=>r.status===200 && r.cookie).length,1);
  assert.equal((await call('login',{email,challengeId,code})).status,401);
  const session=results.find(r=>r.cookie).cookie;
  assert.ok((await user(session)).twoFactor);
  const disable=await call('2fa',{enabled:false,password},session);
  assert.equal(disable.status,202);
  const off=await call('2fa',{enabled:false,challengeId:disable.data.challengeId,code:latest(mail)},session);
  assert.equal(off.data.user.twoFactor,false);
  assert.equal(await user(session),null);
  assert.ok((await call('login',{email,password})).cookie);
  assert.equal(mail.length,3);
});

test('Codes expire, resending rotates the proof, and failures are bounded',async t=>{
  const mail=isolatedMail(t);
  let now=Date.now();
  t.mock.method(Date,'now',()=>now);
  const account={id:'1',email:'buyer@example.test',twoFactor:true};
  const store=codes.memoryStore();
  const run=body=>codes.authorize(store,account,body,null,()=>true);
  const one=await run({password:'test'});
  const old={challengeId:one.data.challengeId,code:latest(mail)};
  now+=61000;
  const two=await run({challengeId:old.challengeId,resend:true});
  assert.equal(two.status,202);
  assert.notEqual(two.data.challengeId,old.challengeId);
  assert.equal((await run(old)).status,401);
  now+=300001;
  assert.equal((await run({challengeId:two.data.challengeId,code:latest(mail)})).status,401);
  const three=await run({password:'test'});
  const challengeId=three.data.challengeId,code=latest(mail);
  for (let i=1;i<=5;i++) {
    assert.equal((await run({challengeId,code:code==='000000'?'111111':'000000'})).status,i===5?429:401);
  }
  assert.equal((await run({challengeId,code})).status,429);
  assert.equal((await run({password:'test'})).status,429);
  now+=16*60000;
  mail.reject=true;
  const result=await run({password:'test'});
  assert.equal(result.status,503);
  assert.equal(result.data.challengeId,undefined);
  assert.equal(result.data.code,undefined);
});

test('A failed resend preserves the original code and its account binding',async t=>{
  const mail=isolatedMail(t);
  let now=Date.now();
  t.mock.method(Date,'now',()=>now);
  const store=codes.memoryStore();
  const account={id:'1',email:'buyer@example.test',twoFactor:true,factorVersion:'current'};
  const run=(body,user=account)=>codes.authorize(store,user,body,null,()=>true);
  const login=await run({password:'test'});
  const proof={challengeId:login.data.challengeId,code:latest(mail)};
  now+=61000;
  mail.reject=true;
  assert.equal((await run({challengeId:proof.challengeId,resend:true})).status,503);
  assert.equal((await run(proof,{...account,factorVersion:'changed'})).status,401);
  assert.equal((await run(proof,{...account,id:'2'})).status,401);
  assert.equal(await run(proof),null);
  assert.equal((await run(proof)).status,401);
});

test('A new code cannot reset the per-address delivery limit',async t=>{
  const mail=isolatedMail(t);
  let now=Date.now();
  t.mock.method(Date,'now',()=>now);
  const store=codes.memoryStore();
  const account={id:'1',email:'buyer@example.test',twoFactor:true};
  const start=()=>codes.authorize(store,account,{password:'test'},null,()=>true);
  for (let i=0;i<5;i++) {
    assert.equal((await start()).status,202);
    now+=61000;
  }
  assert.equal((await start()).status,429);
  assert.equal(mail.length,5);
  now+=15*60000;
  assert.equal((await start()).status,202);
});
