'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const importer=require('./assets/seller-import');
test('Marketplace integration in an isolated data directory',async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'autopjesa-test-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.mkdirSync(path.join(root,'assets'));
  for(const name of [...fs.readdirSync(__dirname).filter(x=>x.endsWith('-api.js')),'server.js','index.html','assets/seller-import.js','assets/content-policy.js','assets/listing-search.js']){
    fs.copyFileSync(path.join(__dirname,name),path.join(root,name));
  }
  const original=http.Server.prototype.listen;
  let server;
  try{
    http.Server.prototype.listen=function(){server=this;return original.call(this,0,'127.0.0.1')};
    require(path.join(root,'server.js'));
  }finally{http.Server.prototype.listen=original}
  await new Promise(r=>server.once('listening',r));
  t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port;
  const cookies={};
  async function call(user,route,body,status=200,method=body?'POST':'GET'){
    const res=await fetch(base+'/api/'+route,{method,headers:{cookie:cookies[user]||'','content-type':'application/json'},body:JSON.stringify(body)});
    if(res.headers.get('set-cookie'))cookies[user]=res.headers.get('set-cookie').split(';')[0];
    const data=await res.json();
    assert.equal(res.status,status,route+' '+(data.message||data.error||res.status));return data;
  }
  for(const name of ['Shop','Buyer','Other'])await call(name,'auth/register',{name,email:name.toLowerCase()+'@example.test',phone:'044000000',password:'test-test-109'},201);
  await call('Guest','rewards/visit',{},401);
  const first=await call('Shop','rewards/visit',{points:999});
  assert.equal(first.points,10);
  assert.equal((await call('Shop','rewards/visit',{})).credited,false);
  assert.equal((await call('Buyer','rewards/visit',{})).points,10);
  const file=path.join(root,'data','app-state.json');
  const state=JSON.parse(fs.readFileSync(file));
  Object.assign(state.rewards[first.accountId],{points:90,lastDay:'2000-01-01'});
  fs.writeFileSync(file,JSON.stringify(state));
  const bonus=await call('Shop','rewards/visit',{});
  assert.equal(bonus.earned,true);
  const listing={businessPackageId:bonus.weeks[0].id,id:'test-part',email:'shop@example.test',seller:'Shop',title:'Disk frenash',make:'Volkswagen',category:'Frena',model:'Golf 7',oem:'5Q0615301',city:'Prishtinë',quantity:1,price:100,warrantyMonths:6,deliveryMethod:'both',shippingPrice:3};
  const stock=async quantity=>call('Shop','listings',{listings:[{...listing,quantity}]},200,'PATCH');
  const quantity=async user=>(await call(user,'listings')).listings[0].quantity;
  const settings=x=>call('Shop','seller-tools',x,200,'PATCH');
  await settings({action:'profile',slug:'auto-leka',bio:'Pjesë'});
  await stock(1);
  assert.equal((await call('Buyer','listings')).listings[0].rewardUntil,bonus.weeks[0].expiresAt);
  assert.equal((await call('Shop','rewards/visit',{})).weeks[0].used,1);
  assert.equal((await fetch(base+'/dyqani/auto-leka')).status,200);
  assert.equal((await call('','seller-tools/shop?slug=auto-leka')).items.length,1);
  const listingId=listing.id;
  for(const kind of ['fit','hold']){
    const {request}=await call('Buyer','buyer-tools',{kind,action:'create',listingId,vehicle:{make:'VW',model:'Golf 7',year:'2016'}},201);
    await call('Other','buyer-tools',{action:'approve',id:request.id},404);
    await call('Shop','buyer-tools',{action:'approve',id:request.id});
  }
  assert.equal(await quantity('Other'),0);assert.equal(await quantity('Buyer'),1);
  const buy=(who,item={},status=201)=>call(who,'orders',{items:[{listingId,quantity:1,...item}]},status);
  await buy('Other',{},400);
  const {order}=await buy('Buyer');
  assert.equal(await quantity('Buyer'),0);
  for(let i=0;i<2;i++)await call('Shop','orders/'+order.id,{status:'E refuzuar'},200,'PATCH');
  assert.equal(await quantity('Other'),1);
  await stock(6);
  await settings({action:'volume',listingId,minimum:2,percent:15});
  await settings({action:'coupon',code:'SAVE20',percent:20});
  await buy('Buyer',{couponCode:'UNKNOWN'},409);
  assert.equal((await buy('Buyer',{quantity:2,couponCode:'SAVE20'})).order.total,160);
  assert.equal((await buy('Other',{quantity:2})).order.total,170);
  const req=await call('Buyer','wanted',{...listing,autoMatch:true},201);
  assert.equal(req.sellerCount,1);
  const {offer}=await call('Shop','wanted/offers',{requestId:req.id,listingId,priceEUR:77},201);
  const {dealId}=await call('Buyer','wanted/choose',{requestId:req.id,offerId:offer.id});
  const deal=await buy('Buyer',{offerId:dealId});
  assert.equal(deal.order.total,77);assert.equal(deal.order.items[0].wantedTerms.warrantyMonths,6);
  await buy('Buyer',{offerId:dealId},409);
  const {thread}=await call('Buyer','media-tools/message',{context:listingId,sellerEmail:listing.email,text:'Përshëndetje'});
  await call('Other','media-tools/messages?id='+thread.id,undefined,404);
  assert.equal((await call('Shop','media-tools/messages?id='+thread.id)).messages[0].text,'Përshëndetje');
  const rows=importer.records(importer.csv(importer.template(false)));
  const payload={rows,batch:'batch-1234'};
  assert.equal((await call('Shop','seller-tools/import',payload,201)).items.length,1);
  await call('Shop','seller-tools/import',payload,409);
  const notifications=(await call('Shop','notifications')).notifications;
  for(const type of ['stock_low','chat','order','wanted-match'])assert(notifications.some(n=>n.type===type),type);
  assert.equal(Buffer.from((await call('Shop','push')).publicKey,'base64url').length,65);
  await call('Shop','push/subscribe',{endpoint:'http://localhost/'},400);
  assert.equal((await fetch(base+'/data/push-private.pem')).status,404);
  // Intercept every non-local request. No device is contacted by the test.
  const realFetch=global.fetch, deliveries=[];
  t.after(()=>{global.fetch=realFetch});
  global.fetch=async (url,options)=>{
    if(String(url).startsWith(base+'/'))return realFetch(url,options);
    deliveries.push({url,options});return new Response(null,{status:201});
  };
  const endpoint='https://web.push.apple.com/test-device';
  await call('Shop','push/subscribe',{endpoint});
  await call('Buyer','media-tools/message',{id:thread.id,text:'A ka garanci?'});
  assert.equal(deliveries.length,1);
  assert.equal(deliveries[0].url,endpoint);
  assert.match(deliveries[0].options.headers.Authorization,/^vapid t=/);
  assert.equal(deliveries[0].options.body,undefined);
  assert.match((await call('Shop','push/latest',{endpoint})).message,/mesazh/);
  await call('Other','push/latest',{endpoint},403);
  await call('Shop','push/unsubscribe',{endpoint});
  await call('Buyer','media-tools/message',{id:thread.id,text:'Faleminderit!'});
  assert.equal(deliveries.length,1);
  const frame='data:image/jpeg;base64,'+Buffer.from([255,216,255,192,0,11,8,0,8,0,8,1,1,17,0,255,217]).toString('base64');
  await call('Shop','media-tools/spin',{listingId,frames:[frame]},400);
  const spin=await call('Shop','media-tools/spin',{listingId,frames:Array(4).fill(frame)});
  await call('Other','media-tools/spin?id='+spin.id,undefined,404);
  await call('Shop','listings',{listings:[{...listing,spin:spin.id}]},200,'PATCH');
  assert.equal((await call('Other','media-tools/spin?id='+spin.id)).frames.length,4);
  const {message}=await call('Buyer','media-tools/message',{id:thread.id,data:frame});
  const asset=base+'/api/media-tools/asset?id='+thread.id+'&message='+message.id;
  assert.equal((await fetch(asset,{headers:{cookie:cookies.Other}})).status,404);
  assert.equal((await fetch(asset,{headers:{cookie:cookies.Shop}})).status,200);
});

test('Search matches Albanian accents, word order, aliases and exact numeric tokens', () => {
  const search = require('./assets/listing-search');
  const part = {title:'Pasqyrë e majtë',make:'Volkswagen',model:'Golf 6',city:'Pejë',oem:'AB-123'};
  for (const query of ['VW pasqyre', 'peje golf 6', 'AB123', 'golf6', 'Pasqyrë për Golf']) {
    assert.ok(search(query)(part),query);
  }
  for (const query of ['Golf 3','Audi','Golf 60']) assert.ok(!search(query)(part),query);
  assert.ok(search('205/55 r16')({title:'Katër goma Michelin 205/55 R16'}));
});

test('Visit points follow Kosovo midnight, repeat and respect paid plans',()=>{
  const {visit}=require('./rewards-api');
  const start=Date.parse('2026-01-01T22:59Z'), day=86400000;
  let {state}=visit(null,start);
  assert.equal(visit(state,start+30000).result.credited,false);
  state=visit(state,start+60000).state;
  assert.equal(state.points,20);
  for(let i=2;i<9;i++) state=visit(state,start+day*i*2).state;
  const now=start+day*20, paidUntil=now+day;
  const bonus=visit(state,now,paidUntil);
  assert.equal(bonus.result.points,0);
  assert.equal(bonus.result.weeks[0].activatedAt,paidUntil);
  assert.equal(bonus.result.weeks[0].expiresAt,paidUntil+day*7);
  assert.equal(visit(bonus.state,now).result.earned,false);
  assert.equal(visit(bonus.state,now+day).result.points,10);
  assert.equal(visit(bonus.state,paidUntil+day*7).result.weeks.length,0);
});
