import test from 'node:test';
import assert from 'node:assert/strict';
import {accounts} from './netlify/functions/accounts.mjs';

test('Registration, duplicate emails, login on another device and session isolation', async t => {
  const entries = new Map();
  const store = {
    getWithMetadata:key => entries.has(key)?{data:structuredClone(entries.get(key)),etag:'test'}:null,
    list:({prefix})=>({blobs:[...entries.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key}))}),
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
  assert.equal(user.username,'test-shop');
  const profile=await (await send('seller-tools/shop?username=test-shop')).json();
  assert.deepEqual(profile,{username:'test-shop',name:'Test Shop',logo:'',items:[],bio:''});
  const another=await send('auth/register',{...data,email:'other@example.test'});
  assert.equal((await another.json()).user.username,'test-shop-2');
  assert.equal((await send('seller-tools/shop?username=missing')).status,404);
  assert.equal(user.email,'test@example.test');
  assert.equal((await send('auth/register',{...data,email:user.email})).status,409);
  assert.equal((await send('auth/login',{...data,password:'bad'})).status,401);
  const prev={RESEND_API_KEY:process.env.RESEND_API_KEY,AUTOPJESA_MAIL_FROM:process.env.AUTOPJESA_MAIL_FROM};
  t.after(()=>{for(const [key,value] of Object.entries(prev)){
    if(value===undefined)delete process.env[key];else process.env[key]=value;
  }});
  process.env.RESEND_API_KEY='local-test';
  process.env.AUTOPJESA_MAIL_FROM='sender@example.test';
  let message;
  t.mock.method(global,'fetch',async(url,options)=>{
    assert.equal(url,'https://api.resend.com/emails');
    message=JSON.parse(options.body);
    return Response.json({id:'test'});
  });
  const pending=await send('auth/login',data);
  assert.equal(pending.status,202);
  assert.equal(pending.headers.get('set-cookie'),null);
  const {challenge}=await pending.json();
  assert.deepEqual(message.to,[user.email]);
  const code=message.text.match(/\b\d{6}\b/)[0];
  const second=await send('auth/login',{email:data.email,action:'verify',challenge,code});
  assert.equal(second.status,200);
  const cookie = second.headers.get('set-cookie').split(';')[0];
  assert.equal((await (await send('auth/me',undefined,cookie)).json()).user.id,user.id);
  assert.equal((await send('account-data',undefined)).status,401);
  assert.equal((await send('rewards/visit',{})).status,401);
  assert.equal((await (await send('rewards/visit',{},cookie)).json()).count,0);
  const claim=await (await send('rewards/collect',{},cookie)).json();
  assert.equal(claim.count,1);
  assert.equal((await (await send('rewards/collect',{},first.headers.get('set-cookie').split(';')[0])).json()).credited,false);
  const photo='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const {id}=await (await send('stories',{photo},cookie)).json();
  assert.ok(id);
  entries.set('rewards/'+user.id,{count:20,lastCollect:new Date(Date.parse(claim.today)-86400000).toISOString().slice(0,10)});
  const bonus=await (await send('rewards/collect',{},cookie)).json();
  assert.equal(bonus.earned,true);
  entries.set('stories/other',[{id:'other',created:Date.now()+1,expiresAt:Date.now()+10000}]);
  const feed=await (await send('stories')).json();
  assert.equal(feed.stories[0].id,id);
  assert.equal(feed.stories[0].boostUntil,bonus.boostUntil);
  assert.equal((await send('story-photo?id='+id)).headers.get('content-type'),'image/png');
  assert.equal((await send('stories/delete',{id:'other'},cookie)).status,404);
  assert.equal((await send('stories/delete',{id},cookie)).status,200);
  assert.equal((await send('story-photo?id='+id)).status,404);
  assert.equal((await send('auth/logout',{},cookie)).status,200);
  assert.equal((await (await send('auth/me',undefined,cookie)).json()).user,null);
  assert.equal((await (await send('auth/me',undefined,first.headers.get('set-cookie').split(';')[0])).json()).user.id,user.id);
  const pendingReset=await send('auth/recovery',{email:user.email,action:'request'});
  assert.equal(pendingReset.status,202);
  const reset={action:'reset',email:user.email,newPassword:'a-new-test-password',challenge:(await pendingReset.json()).challenge,
    code:message.text.match(/\b\d{6}\b/)[0]};
  assert.equal((await send('auth/recovery',reset)).status,200);
  assert.equal((await send('auth/recovery',reset)).status,401);
  assert.equal((await (await send('auth/me',undefined,cookie)).json()).user,null);
  assert.equal((await send('auth/login',data)).status,401);
  assert.equal((await send('auth/login',{...data,password:reset.newPassword})).status,202);

});

test('Live location is scoped to the visible account form and never overwrites manual input',async()=>{
  const {readFileSync}=await import('node:fs');
  const {runInNewContext}=await import('node:vm');
  const elements=new Map(),watches=[],cleared=[];
  class Element extends EventTarget {
    value='';textContent='';dataset={};form=new EventTarget();
    classList={contains:()=>this.open};
    setAttribute(k,v){this[k]=v}
  }
  const el=id=>{
    if(!elements.has(id))elements.set(id,new Element());
    return elements.get(id);
  };
  const document=Object.assign(new EventTarget(),{getElementById:el,documentElement:el('html'),hidden:false});
  const window=Object.assign(new EventTarget(),{isSecureContext:true});
  class MutationObserver {
    constructor(fn){this.fn=fn}
    observe(target){target.change=this.fn}
  }
  const geolocation={
    watchPosition(ok,error,options){watches.push({ok,error,options});return watches.length-1},
    clearWatch(id){cleared.push(id)}
  };
  let account={id:1};
  runInNewContext(readFileSync(new URL('./assets/live-location.js',import.meta.url),'utf8'),
    {window,document,MutationObserver,navigator:{geolocation},currentUser:()=>account});
  const input=el('location-setup-input'), modal=el('location-modal'), toggle=el('use-current-location');
  const position={coords:{latitude:42.5,longitude:21.1,accuracy:7}};
  assert.equal(watches.length,0);
  modal.open=true;
  window.startLocationSetup();
  assert.equal(watches[0].options.maximumAge,0);
  watches[0].ok(position);
  assert.equal(input.value,'42.500000, 21.100000');
  watches[0].ok({coords:{...position.coords,longitude:21.2}});
  assert.equal(input.value,'42.500000, 21.200000');
  assert.match(el('location-form-note').textContent,/7 m/);
  assert.equal(account.location,undefined);
  input.value='Prishtinë';
  input.dispatchEvent(new Event('input'));
  watches[0].ok(position);
  assert.equal(input.value,'Prishtinë');
  toggle.dispatchEvent(new Event('click'));
  watches[1].error({code:1});
  assert.match(el('location-form-note').textContent,/refuzua/);
  assert.equal(input.value,'Prishtinë');
  window.startLocationSetup();
  document.hidden=true;document.dispatchEvent(new Event('visibilitychange'));
  document.hidden=false;
  window.startLocationSetup();
  modal.open=false;modal.change();
  watches[3].ok(position);
  assert.equal(input.value,'');
  modal.open=true;
  window.startLocationSetup();
  account={id:2};watches[4].ok(position);
  assert.equal(input.value,'');
  window.startLocationSetup();
  toggle.dispatchEvent(new Event('click'));
  window.startLocationSetup();
  input.form.dispatchEvent(new Event('submit'));
  window.startLocationSetup();
  el('account-menu-logout').dispatchEvent(new Event('click'));
  assert.deepEqual(cleared,[0,1,2,3,4,5,6,7]);
});
