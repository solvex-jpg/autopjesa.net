'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const importer=require('./assets/seller-import');
test('Marketplace integration in an isolated data directory',async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'autopjesa-test-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.mkdirSync(path.join(root,'assets'));
  for(const name of [...fs.readdirSync(__dirname).filter(x=>x.endsWith('-api.js')),'server.js','index.html','assets/seller-import.js','assets/content-policy.js','assets/listing-search.js','assets/vehicle-options.js']){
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
  const cookies={},markers={};
  async function call(user,route,body,status=200,method=body?'POST':'GET'){
    const res=await fetch(base+'/api/'+route,{method,headers:{cookie:cookies[user]||'','content-type':'application/json'},body:JSON.stringify(body)});
    const marker=res.headers.get('set-cookie')?.match(/ap_browser_[a-f0-9]+=[^;]+/);
    if(marker)markers[user]=marker[0];
    if(res.headers.get('set-cookie'))cookies[user]=res.headers.get('set-cookie').split(';')[0];
    const data=await res.json();
    assert.equal(res.status,status,route+' '+(data.message||data.error||res.status));return data;
  }
  for(const name of ['Shop','Buyer','Other'])await call(name,'auth/register',{name,email:name.toLowerCase()+'@example.test',phone:'044000000',password:'test-test-109'},201);
  await call('Guest','rewards/collect',{},401);
  assert.equal((await call('Shop','rewards/visit')).count,0);
  const first=await call('Shop','rewards/collect',{count:21});
  assert.equal(first.count,1);
  assert.equal((await call('Shop','rewards/collect',{})).credited,false);
  assert.equal((await call('Buyer','rewards/visit',{})).count,0);
  const photo='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const shopStory=await call('Shop','stories',{photo},201);
  await call('Buyer','stories',{photo},201);
  const file=path.join(root,'data','app-state.json');
  const state=JSON.parse(fs.readFileSync(file));
  const yesterday=new Date(Date.parse(first.today)-86400000).toISOString().slice(0,10);
  Object.assign(state.rewards[first.accountId],{count:20,lastCollect:yesterday,
    weeks:[{id:'reward-old',plan:'plus',activatedAt:Date.now()-1000,expiresAt:Date.now()+86400000,posts:[],postLimit:30}]});
  fs.writeFileSync(file,JSON.stringify(state));
  const bonus=await call('Shop','rewards/collect',{});
  assert.equal(bonus.earned,true);
  assert.equal((await call('Guest','stories')).stories[0].id,shopStory.id);
  assert.equal((await call('Shop','rewards/collect',{})).earned,false);
  const listing={sellerVerified:true,sellerOfMonth:true,businessPackageId:bonus.weeks[0].id,id:'test-part',email:'shop@example.test',seller:'Shop',title:'Disk frenash',make:'Volkswagen',category:'Frena',model:'Golf 7',oem:'5Q0615301',city:'Prishtinë',quantity:1,price:100,warrantyMonths:6,deliveryMethod:'both',shippingPrice:3};
  const stock=async quantity=>call('Shop','listings',{listings:[{...listing,quantity}]},200,'PATCH');
  const quantity=async user=>(await call(user,'listings')).listings[0].quantity;
  const settings=x=>call('Shop','seller-tools',x,200,'PATCH');
  await settings({action:'profile',slug:'auto-leka',bio:'Pjesë'});
  await stock(1);
  const publicPart=(await call('Buyer','listings')).listings[0];
  assert.equal(publicPart.sellerVerified,false);
  assert.equal(publicPart.sellerOfMonth,false);
  const profile=await call('','seller-tools/shop?username=Shop');
  assert.equal(profile.items[0].id,listing.id);
  assert.equal(profile.username,'shop');
  assert.ok(!JSON.stringify(profile).includes('shop@example.test'));
  assert.equal((await fetch(base+'/shop')).status,200);
  assert.equal((await call('','seller-tools/shop?username=buyer')).items.length,0);
  await call('','seller-tools/shop?username=unknown-user',undefined,404);
  const duplicate=await call('Another','auth/register',{name:'Shop Other',phone:'044000000',email:'another@example.test',password:'test-test-109'},201);
  assert.equal(duplicate.user.username,'shop-2');
  assert.equal((await call('','seller-tools/shop?username=shop-2')).name,'Shop');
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
  await settings({action:'cost',listingId,supply:45,expense:3});
  assert.equal((await call('Shop','seller-tools')).costs[0].supply,45);
  assert.equal((await call('Other','seller-tools')).costs.length,0);
  await call('Other','seller-tools',{action:'cost',listingId,supply:1,expense:1},404,'PATCH');
  const reverseBid=await call('Buyer','wanted',{...listing,bidHours:24},201);
  const sendBid=(user,id,priceEUR,status=201)=>call(user,'wanted/offers',{requestId:reverseBid.id,listingId:id,priceEUR},status);
  const opening=await sendBid('Shop',listingId,85);
  await sendBid('Shop',listingId,86,409);
  await sendBid('Buyer',listingId,81,403);
  const rival={...listing,email:'other@example.test',id:'rival-bid-item',businessPackageId:'',seller:'Other'};
  await call('Other','listings',{listings:[rival]},200,'PATCH');
  await sendBid('Other',rival.id,85,409);
  await sendBid('Other',rival.id,84);
  await sendBid('Shop',listingId,82);
  const visibleBid=(await call('Other','wanted')).requests.find(x=>x.id===reverseBid.id);
  assert.equal(visibleBid.bestPrice,82);
  assert.equal(visibleBid.offers.length,1);
  assert.equal(visibleBid.offerCount,2);
  await call('Buyer','wanted/choose',{requestId:reverseBid.id,offerId:opening.offer.id},404);
  const expire=JSON.parse(fs.readFileSync(file));
  expire.wantedRequests.find(x=>x.id===reverseBid.id).bidUntil=Date.now()-100;
  fs.writeFileSync(file,JSON.stringify(expire));
  await sendBid('Shop',listingId,80,409);
  await call('Buyer','wanted/remove',{requestId:reverseBid.id});
  await call('Other','listings',{listings:[]},200,'PUT');
  for(const invalid of [{units:0},{units:101},{days:5},{preference:'bad'},{budget:-1},{reference:'bad'}]){
    await call('Buyer','wanted',{...listing,...invalid},400);
  }
  await stock(3);
  const req=await call('Buyer','wanted',{...listing,urgent:true,units:2,budget:80,days:7,preference:'E re'},201);
  const urgent=req.requests.find(r=>r.id===req.id);
  assert.equal(urgent.urgentUntil-urgent.created,86400000);
  assert.equal(urgent.autoMatch,true);
  assert.equal(urgent.offerUntil-urgent.created,7*86400000);
  assert.equal(urgent.budget,80);
  assert.equal(urgent.units,2);
  assert.equal(urgent.preference,'E re');
  assert.equal(req.sellerCount,1);
  const {offer}=await call('Shop','wanted/offers',{requestId:req.id,listingId,priceEUR:77},201);
  const {dealId}=await call('Buyer','wanted/choose',{requestId:req.id,offerId:offer.id});
  await buy('Buyer',{offerId:dealId},409);
  const deal=await buy('Buyer',{offerId:dealId,quantity:2});
  assert.equal(deal.order.total,154);assert.equal(deal.order.items[0].wantedTerms.warrantyMonths,6);
  await buy('Buyer',{offerId:dealId},409);
  const closedWeek=Object.fromEntries('mon tue wed thu fri sat sun'.split(' ').map(day=>[day,{closed:true}]));
  await call('Shop','auth/profile',{name:'Shop',email:listing.email,phone:'044000000',workHours:closedWeek},200,'PATCH');
  const {thread}=await call('Buyer','media-tools/message',{context:listingId,sellerEmail:listing.email,text:'Përshëndetje'});
  await call('Other','media-tools/messages?id='+thread.id,undefined,404);
  assert.equal((await call('Shop','media-tools/messages?id='+thread.id)).messages[0].text,'Përshëndetje');
  await call('Buyer','media-tools/message',{id:thread.id,text:'A ka stok?'});
  const replies=(await call('Buyer','media-tools/messages?id='+thread.id)).messages.filter(m=>m.text.startsWith('Përgjigje automatike'));
  assert.equal(replies.length,1);
  const incoming=(await call('Shop','media-tools/messages?id='+thread.id)).messages[0];
  const flag={source:'chat',threadId:thread.id,messageId:incoming.id,text:'forged'};
  await call('Guest','club/report-message',flag,401);
  await call('Other','club/report-message',flag,403);
  await call('Buyer','club/report-message',flag,404);
  await call('Shop','club/report-message',flag);
  await call('Shop','club/report-message',flag);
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
  const car=await call('Buyer','servicebook/vehicles',{make:'VW',model:'Golf',year:2015,mileage:101000},201);
  const service={vehicleId:car.id,serviceDate:'2025-01-01',mileage:101000,nextMileage:101450,parts:'Frena',invoice:photo,reminder:true,serviceType:'brakes',oilFilter:false,airFilter:false,fuelFilter:false,cabinFilter:false};
  await call('Buyer','servicebook/services',service,201);
  assert.equal((await call('Buyer','servicebook')).vehicles[0].services[0].invoice,photo);
  assert.equal((await call('Other','servicebook')).vehicles.length,0);
  const newPart=id=>({...listing,id,businessPackageId:'',price:100,quantity:1});
  const plan={...newPart('planned'),bundle:{parts:['Disk','Filtër'],regular:145},publishAt:Date.now()+60000};
  await call('Shop','listings',{listings:[plan]},200,'PATCH');
  assert.equal((await call('Other','listings?id=planned')).listings.length,0);
  assert.equal((await call('Shop','club/mine')).queue.length,1);
  await call('Other','club/unschedule',{id:plan.id},404);
  await call('Shop','club/unschedule',{id:plan.id});
  await call('Shop','listings',{listings:[{...plan,price:155}]},400,'PATCH');
  await call('Shop','club/pause',{until:Date.now()+90000});
  await call('Buyer','orders',{items:[{listingId:listing.id,quantity:1}]},409);
  await call('Shop','club/pause',{until:0});
  assert.equal((await call('Shop','club/mine')).until,0);
  await call('Shop','listings',{listings:[newPart('auction'),newPart('flash')]},200,'PATCH');
  await call('Invitee','auth/register',{name:'Guest',email:'guest@example.test',phone:'045123456',password:'test-test-109',invite:'buyer'},201);
  await call('Other','insights/track',{type:'favorite',listingId:'flash',active:true});
  for(let i=0;i<2;i++)await call('Other','insights/track',{type:'interest',listingId:'flash'});
  const stats=(await call('Shop','insights/mine')).parts.find(p=>p.id==='flash');
  assert.equal(stats.interest,1);
  assert.equal(stats.favorites,1);
  await call('Shop','events',{listingId:'flash',action:'flash',percent:25,hours:6});
  const snapshot=()=>JSON.parse(fs.readFileSync(file));
  assert.ok(snapshot().notifications.some(n=>n.type==='discount' && n.listing_id==='flash' && n.userEmail==='other@example.test'));
  await call('Other','insights/track',{type:'favorite',listingId:'flash',active:false});
  assert.equal(snapshot().favoriteAlerts.some(f=>f.listingId==='flash'&&f.userEmail==='other@example.test'),false);
  const purchase=(who,id,price,code=201)=>call(who,'orders',{items:[{listingId:id,quantity:1,expectedPrice:price}]},code);
  assert.equal((await purchase('Buyer','flash',75)).order.total,75);
  await call('Other','events',{listingId:'auction',action:'auction',amount:10,hours:1},403);
  await call('Shop','events',{listingId:'auction',action:'auction',amount:10,hours:1});
  const auction=(await call('Buyer','events')).events.find(e=>e.kind==='auction');
  const bid=(who,amount,code=200)=>call(who,'events',{listingId:'auction',action:'bid',id:auction.id,amount},code);
  await bid('Shop',10,403);
  await bid('Buyer',10);
  await bid('Invitee',10,409);
  await bid('Invitee',15);
  await purchase('Invitee','auction',15,409);
  await call('Shop','listings',{listings:[{...newPart('auction'),price:3}]},409,'PATCH');
  const ended=snapshot();
  ended.events.find(e=>e.id===auction.id).end=Date.now()-1000;
  fs.writeFileSync(file,JSON.stringify(ended));
  await bid('Buyer',20,409);
  await purchase('Buyer','auction',15,409);
  const win=await purchase('Invitee','auction',15);
  assert.equal(win.order.total,15);
  const ship={status:'E dërguar',shipment:{carrier:'Test Post',code:'AA123456'}};
  await call('Other','orders/'+win.order.id,ship,404,'PATCH');
  await call('Shop','orders/'+win.order.id,{...ship,shipment:{carrier:'Post',code:'<bad>'}},400,'PATCH');
  await call('Shop','orders/'+win.order.id,ship,200,'PATCH');
  const sent=(await call('Invitee','orders')).orders.find(o=>o.id===win.order.id);
  assert.deepEqual(sent.shipments[listing.email],ship.shipment);
  for(let i=0;i<2;i++)await call('Shop','orders/'+win.order.id,{status:'E përfunduar'},200,'PATCH');
  assert.equal((await call('Buyer','events')).referrals,1);
  const until=(await call('Buyer','rewards/visit')).boostUntil;
  assert.ok(until>Date.now()+86000000 && until<=Date.now()+86400000);
  assert.equal((await call('Invitee','events')).level.completed,1);
  assert.equal((await call('Buyer','insights/ranking?period=week')).leaders[0].orders,1);
  const review={listingId:'auction',text:'Pjesa është si në foto.',stars:5,photo:frame};
  await call('Guest','club/reviews',review,401);
  await call('Buyer','club/reviews',review,403);
  await call('Shop','club/reviews',review,403);
  await call('Invitee','club/reviews',{...review,photo:'bad'},400);
  await call('Invitee','club/reviews',review);
  await call('Invitee','club/reviews',review,409);
  const publicReview=await call('Guest','club/reviews?id=auction');
  assert.equal(publicReview.reviews[0].photo,frame);
  assert.equal(publicReview.trust.stars,5);
  assert.ok(!JSON.stringify(publicReview).includes('@example.test'));
  assert.equal((await call('Invitee','club/mine')).points,10);
  const complaint={orderId:win.order.id,listingId:'auction',text:'Kam një pyetje për kthimin.'};
  await call('Other','club/case',complaint,403);
  await call('Invitee','club/case',complaint);
  const issue=(await call('Shop','club/mine')).cases[0];
  await call('Shop','club/case',{id:issue.id,text:'Po, mund ta ktheni.'});
  assert.equal((await call('Other','club/mine')).cases.length,0);
  await call('Buyer','club/admin',undefined,403);
  const business=await call('Business','auth/register',{email:'garage@example.test',name:'Auto',businessName:'Garage',accountType:'business',phone:'044556677',password:'test-test-109'},201);
  const product={...newPart('lamp'),email:'garage@example.test',installationAvailable:true};
  await call('Business','listings',{listings:[product]},200,'PATCH');
  const slot={listingId:'lamp',time:'11:00',date:'2098-01-01'};
  const booking=await call('Buyer','club/calendar',slot);
  await call('Other','club/calendar',slot,409);
  const stockChange={listingId:'lamp',quantity:3,code:'12345678'};
  await call('Buyer','club/stock',stockChange,403);
  await call('Business','club/staff',{username:'buyer',role:'stock'});
  await call('Buyer','club/stock',stockChange);
  const approve={id:booking.slot.id,status:'accepted'};
  await call('Buyer','club/slot',approve,403);
  await call('Business','club/staff',{username:'other',role:'schedule'});
  await call('Other','club/slot',approve);
  await call('Other','club/stock',stockChange,403);
  await call('Business','seller-tools',{action:'coupon',code:'SAVE20',percent:20,customer:'buyer'},200,'PATCH');
  const quote={listingId:'lamp',couponCode:'SAVE20',quantity:1};
  await call('Other','seller-tools/quote',quote,400);
  assert.equal((await call('Buyer','seller-tools/quote',quote)).quote.price,80);
  await call('Business','club/ad',{title:'Auto Garage',photo:frame,plan:'vip'});
  await call('Business','club/cover',{photo:frame});
  assert.equal((await call('Guest','seller-tools/shop?username=garage')).cover,frame);
  await call('Guest','club/reports',undefined,401);
  await call('Buyer','club/reports',undefined,403);
  const originalReports=process.env.AUTOPJESA_REPORT_IDS;
  try {
    process.env.AUTOPJESA_REPORT_IDS=business.user.id;
    assert.equal((await call('Business','club/mine')).reports,true);
    const report=await call('Business','club/reports');
    assert.ok(report.rows.length>=4);
    assert.ok(report.rows.some(row=>row.name==='Garage'&&row.business));
    assert.ok(report.rows.every(row=>!('email' in row)&&!('passwordHash' in row)&&!('phone' in row)));
    await call('Business','club/reports',{},405);
    await call('Business','club/admin',undefined,403);
    await call('Buyer','club/reports',undefined,403);
  }finally{
    if(originalReports===undefined)delete process.env.AUTOPJESA_REPORT_IDS;
    else process.env.AUTOPJESA_REPORT_IDS=originalReports;
  }
  const prev=process.env.AUTOPJESA_ADMIN_IDS;
  try{
    process.env.AUTOPJESA_ADMIN_IDS=business.user.id;
    const panel=await call('Business','club/admin');
    assert.equal(panel.users.some(u=>u.email==='garage@example.test'),true);
    assert.equal(panel.users.some(u=>'passwordHash' in u || 'passwordSalt' in u || 'password' in u),false);
    assert.equal(panel.messageReports.length,1);
    assert.equal(panel.messageReports[0].text,'Përshëndetje');
    assert.equal(JSON.stringify(panel.messageReports).includes('Faleminderit!'),false);
    await call('Business','club/admin',{kind:'messageReport',id:panel.messageReports[0].id});
    assert.equal((await call('Business','club/admin')).messageReports[0].closed,true);
    await call('Business','club/admin',{kind:'ad',id:panel.ads[0].id});
    assert.equal((await call('Guest','club/ads')).ads.length,0);
    await call('Business','club/admin',{kind:'comment',id:panel.comments[0].id});
    assert.equal((await call('Guest','club/reviews?id=auction')).reviews.length,0);
  }finally{if(prev===undefined)delete process.env.AUTOPJESA_ADMIN_IDS;else process.env.AUTOPJESA_ADMIN_IDS=prev}
  const originalFetch=global.fetch;
  const emails=[];
  t.mock.method(global,'fetch',async(url,options)=>{
    if(url!=='https://api.resend.com/emails')return originalFetch(url,options);
    emails.push(JSON.parse(options.body));
    return Response.json({id:'mock'});
  });
  const oldKey=process.env.RESEND_API_KEY,oldFrom=process.env.AUTOPJESA_MAIL_FROM;
  process.env.RESEND_API_KEY='test';
  process.env.AUTOPJESA_MAIL_FROM='test@example.test';
  t.after(()=>{
    for(const [name,value] of Object.entries({RESEND_API_KEY:oldKey,AUTOPJESA_MAIL_FROM:oldFrom})){
      if(value===undefined)delete process.env[name];else process.env[name]=value;
    }
  });
  const signInProfile={name:'Login',phone:'123456789',email:'login@example.test',password:'test-example'};
  await call('Login','auth/register',signInProfile,201);
  assert.equal(emails.length,0);
  await call('Login','auth/profile',{...signInProfile,twoFactor:false},200,'PATCH');
  await call('Fresh','auth/login',{...signInProfile,password:'wrong'},401);
  assert.equal(emails.length,0);
  const result=await call('Fresh','auth/login',signInProfile,202);
  assert.equal(result.user,undefined);
  assert.equal(result.code,undefined);
  assert.equal(cookies.Fresh,undefined);
  assert.equal((await call('Fresh','auth/me')).user,null);
  assert.deepEqual(emails[0].to,[signInProfile.email]);
  const proof={challenge:result.challenge,action:'verify',email:signInProfile.email,code:emails[0].text.match(/\b\d{6}\b/)[0]};
  await call('Fresh','auth/login',{...proof,code:'bad'},401);
  assert.equal(cookies.Fresh,undefined);
  assert.equal((await call('Fresh','auth/login',proof)).user.email,signInProfile.email);
  assert.ok(cookies.Fresh);
  assert.match(emails[1].subject,/shfletues i ri/);
  assert.ok(markers.Fresh);
  const activeSessions=(await call('Fresh','auth/sessions')).devices;
  assert.equal(activeSessions.length,2);
  const target=activeSessions.find(x=>!x.current);
  await call('Other','auth/sessions',{id:target.id},404);
  await call('Fresh','auth/sessions',{id:activeSessions.find(x=>x.current).id},404);
  assert.equal((await call('Fresh','auth/sessions',{id:target.id})).devices.length,1);
  assert.equal((await call('Login','auth/me')).user,null);
  await call('Replay','auth/login',proof,401);
  assert.equal(cookies.Replay,undefined);
  const again=await call('NextDevice','auth/login',signInProfile,202);
  assert.notEqual(again.challenge,result.challenge);
  assert.equal(emails.length,3);
  assert.equal(cookies.NextDevice,undefined);
  const email=signInProfile.email;
  const loginCode=emails[2].text.match(/\b\d{6}\b/)[0];
  const unknown=await call('Guest','auth/recovery',{action:'request',email:'unknown@example.test'},202);
  assert.ok(unknown.challenge);
  assert.equal(emails.length,3);
  const pending=await call('Guest','auth/recovery',{action:'request',email},202);
  const reset={email,action:'reset',newPassword:'changed-password',challenge:pending.challenge,code:emails[3].text.match(/\b\d{6}\b/)[0]};
  await call('Guest','auth/recovery',{...reset,challenge:again.challenge,code:loginCode},401);
  await call('Guest','auth/login',{email,action:'verify',code:reset.code,challenge:pending.challenge},401);
  await call('Guest','auth/recovery',reset);
  assert.match(emails.at(-1).subject,/Fjalëkalimi/);
  await call('Guest','auth/recovery',reset,401);
  assert.equal((await call('Fresh','auth/me')).user,null);
  assert.equal((await call('Login','auth/me')).user,null);
  await call('NextDevice','auth/login',{email,action:'verify',challenge:again.challenge,code:loginCode},401);
  await call('Fresh','auth/login',signInProfile,401);
  const changed={email,password:reset.newPassword};
  const fresh=await call('Fresh','auth/login',changed,202);
  cookies.Fresh=markers.Fresh;
  const verifyLast=challenge=>call('Fresh','auth/login',{email,action:'verify',challenge,code:emails.at(-1).text.match(/\b\d{6}\b/)[0]});
  await verifyLast(fresh.challenge);
  assert.match(emails.at(-1).subject,/shfletues i ri/);
  cookies.Fresh=markers.Fresh;
  const known=await call('Fresh','auth/login',changed,202);
  const count=emails.length;
  await verifyLast(known.challenge);
  assert.equal(emails.length,count);
  await call('Fresh','auth/profile',{...signInProfile,email:'new-address@example.test'},200,'PATCH');
  assert.deepEqual(emails.at(-1).to,[email]);
  assert.match(emails.at(-1).subject,/Emaili/);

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

test('Collect needs 21 consecutive Kosovo days and ranks stories for exactly 5 days',()=>{
  const {visit,rankStories}=require('./rewards-api');
  const day=86400000, start=Date.parse('2026-03-15T12:00Z');
  let state;
  for(let i=0;i<21;i++){
    const now=start+i*day;
    const claim=visit(state,now,true);
    assert.equal(claim.result.count,i+1);
    assert.equal(claim.result.earned,i===20);
    state=claim.state;
    assert.equal(visit(state,now,true).result.credited,false);
  }
  assert.equal(state.boostUntil,start+25*day);
  const stories=[{created:2},{created:1,boostUntil:state.boostUntil}];
  assert.equal(rankStories(stories,state.boostUntil-1)[0].created,1);
  assert.equal(rankStories(stories,state.boostUntil)[0].created,2);
  assert.equal(visit(state,start+21*day,true).result.count,1);
  assert.equal(visit(state,start+25*day).result.boostUntil,0);
  const first=visit(undefined,Date.parse('2026-01-01T22:59Z'),true);
  const second=visit(first.state,Date.parse('2026-01-01T23:00Z'),true);
  assert.equal(second.result.count,2);
  assert.equal(visit(second.state,Date.parse('2026-01-04T01:00Z')).result.count,0);
  assert.equal(visit(second.state,Date.parse('2026-01-04T01:00Z'),true).result.count,1);
});

test('Existing accounts get stable and unique public names',()=>{
  const {assign}=require('./usernames-api');
  const users=[{name:'Qëndrim Test'},{name:'Qendrim'},{name:'Admin'},{businessName:'Auto Pjesë',name:'Owner'}];
  assert.equal(assign(users),true);
  assert.deepEqual(users.map(x=>x.username),['qendrim','qendrim-2','user','auto-pjese']);
  users[0].name='Renamed';
  assert.equal(assign(users),false);
  assert.equal(users[0].username,'qendrim');
});

test('Customer report separates paid plans, promotions, expired, test and pending payments',()=>{
  const {customerReport}=require('./reports-api');
  const now=Date.now(), users=['shop','free','ad','test'].map(email=>({email,username:email}));
  const order={status:'paid',test:false,paidAt:now-1000,durationDays:7,amountCents:700,plan:'plus'};
  const listings=[{email:'ad',id:'1'},{email:'shop',id:'2',status:'sold'},{email:'shop',id:'3',adminHidden:true}];
  const listingPromotions=[{sellerEmail:'ad',listingId:'1',startsAt:now-1000,expiresAt:now+1000,status:'paid'}];
  const {rows}=customerReport(users,{listings,listingPromotions},[
    {...order,sellerEmail:'shop'},{...order,sellerEmail:'free',paidAt:now-7*86400000},
    {...order,sellerEmail:'free',status:'pending'},{...order,sellerEmail:'test',test:true}
  ],now);
  assert.deepEqual(rows.map(r=>r.paid),[true,false,true,false]);
  assert.deepEqual(rows.map(r=>r.posts),[2,0,1,0]);
  assert.deepEqual(rows.map(r=>r.active),[0,0,1,0]);
  assert.equal(rows[1].expired&&rows[1].pending,true);
  assert.equal(rows[2].promoted,1);
});

test('Story moderation requires a received message in the specified conversation',()=>{
  const {handle}=require('./club-api');
  const state={listings:[],storyConversations:[{id:'a',buyerEmail:'a',sellerEmail:'b'}],
    storyMessages:[{id:'1',conversationId:'a',senderEmail:'a',text:'one'},{id:'2',conversationId:'b',senderEmail:'a',text:'two'}]};
  const flag=messageId=>handle({state,email:'b',url:{pathname:'/api/club/report-message'},request:{method:'POST'},
    body:{source:'story',threadId:'a',messageId},json:(_,status)=>status,writeAppState(){},
    readAccounts:()=>['a','b'].map(id=>({id,email:id}))});
  assert.equal(flag('2'),404);
  assert.equal(flag('1'),200);
  assert.deepEqual(state.club.messageReports.map(x=>x.text),['one']);
});

test('All selectable vehicles resolve without borrowing another model illustration',()=>{
  const vm=require('node:vm');
  const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
  const catalogue=vm.runInNewContext('('+read('app.js').split('const vehicleModels=')[1].split(';')[0]+')');
  const scope={window:{},matchMedia:()=>({matches:true})};
  vm.runInNewContext(read('assets/vehicle-art.js'),scope);
  scope.window.vehicleOptions=require('./assets/vehicle-options');
  const layout=scope.window.vehicleLayout, sprites=new Map(), silhouettes=new Map();
  for(const [make,models] of Object.entries(catalogue))for(const model of models){
    const variants=scope.window.vehicleOptions.choices(make,model);
    assert.ok(variants.length,make+' '+model);
    for(const variant of variants){
      const selected=layout(make,variant);
      assert.equal(selected.key,make+' '+variant);
      if(selected.shape){
        const signature=JSON.stringify(selected.shape.pose);
        const family=make+' '+model;
        assert.equal(silhouettes.get(signature)||family,family,variant);
        silhouettes.set(signature,family);
      }
      for(const [x,y] of [[145,427],[391,595],[1505,602],[650,280],[1765,380],[960,114]]){
        const [u,v]=selected.remap(x,y);
        assert.ok(u>=0&&u<=1902&&v>=0&&v<=827,selected.key+' '+[x,y]);
      }
      assert.ok(scope.window.vehicleOptions.matches(make,variant,{model:variant}));
    }
    for(const y of [1979,1989,1997,2001,2005,2007,2010,2014,2020,2025]){
      const car=layout(make,model,y);
      assert.equal(car.key,make+' '+model);
      if(car.label==='model'){
        const family=car.key.replace(/^Volkswagen Golf [1-8]$/,"Volkswagen Golf");
        assert.equal(sprites.get(car.index)||family,family);
        sprites.set(car.index,family);
      }else assert.equal(car.index,undefined);
      for(const x of [145,391,667,1505,1765]){
        const [a,b]=car.remap(x,427);
        assert.ok(a>0&&a<1902&&b>0&&b<827,car.key);
      }
    }
  }
  assert.deepEqual([2008,2013,2020,2025].map(y=>layout('Mercedes','E 220 CDI',y).index),[20,21,22,23]);
  assert.equal(layout('Mercedes-Benz','E Klas',2020).index,22);
  assert.equal(layout('BMW','320d',2021).index,2);
  assert.equal(layout('VW','Golf 7').index,0);
  assert.deepEqual([2001,2006,2010,2015,2023].map(y=>layout('VW','Golf',y).index),[35,36,37,0,38]);
  assert.equal(layout('VW','Golf VI').index,37);
  assert.equal(layout('Škoda','Octavia').index,31);
  assert.equal(layout('Audi','A3').index,30);
  assert.equal(layout('Mercedes','C 220',2011).index,42);
  assert.equal(layout('Audi','A4',2010).index,51);
  assert.equal(sprites.size,68);
  assert.equal(layout('BMW','Seria 3 F31').type,'w');
  assert.equal(layout('BMW','Seria 3 E92').type,'c');
  assert.equal(layout('VW','Golf 6 · Variant').type,'w');
  assert.equal(layout('Skoda','Octavia · Combi').type,'w');
  assert.equal(layout('Mercedes','E-Class W212 AMG',2024).index,21);
  assert.equal(layout('BMW','Seria 3 F30 M Sport').shape.profile,'BMW Seria 3 F30');
  assert.deepEqual(layout('BMW','Seria 3',2015).shape.pose,layout('BMW','Seria 3 F30').shape.pose);
  assert.deepEqual(layout('Mercedes-Benz','C-Class',2024).shape.pose,layout('Mercedes-Benz','C-Class W206').shape.pose);
  assert.notDeepEqual(layout('Volkswagen','Passat B6').shape.pose,layout('Volkswagen','Passat B5').shape.pose);
  const audi=(model,y)=>layout('Audi',model,y).index;
  assert.deepEqual(['8L','8P','8V','8Y'].map(c=>audi('A3 '+c,2024)),[70,65,50,30]);
  assert.deepEqual([5,6,7,8,9].map(n=>audi('A4 B'+n)),[71,66,67,51,1]);
  assert.deepEqual([5,6,7,8].map(n=>audi('A6 C'+n)),[72,68,53,9]);
  assert.equal(audi('A4 B8 Avant'),52);
  assert.equal(audi('A4 B7 S line'),67);
  assert.equal(audi('A6 C8 · Avant'),58);
  assert.equal(audi('A3 8V · Limousine'),73);
  assert.equal(audi('A5 · Coupé'),74);
  assert.equal(audi('Q7 4L'),69);
  for(const m of catalogue.Audi)assert.equal(layout('Audi',m).label,'model',m);
  for(let i=10;i<=14;i++){
    const png=fs.readFileSync(path.join(__dirname,'assets','studio-'+i+'.png'));
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[887,1774]);
  }
  assert.deepEqual(Array.from({length:8},(_,i)=>layout('VW','Golf '+(i+1),2018).index),[45,46,47,35,36,37,0,38]);
  assert.equal(scope.window.golfGeneration('Golf 1.9 TDI'),0);
  assert.equal(scope.window.golfGeneration('Golf 6, 2009–2012'),6);
  assert.equal(layout('VW','Golf II').index,46);
  assert.deepEqual([4,5,6,7,8].map(n=>layout('VW','Golf '+n).front),[222,216,213,200,205]);
  const app=read('app.js');
  vm.runInNewContext(app.slice(app.indexOf('function normalize(s='),app.indexOf('const businessPromotionStorage')),scope);
  for(let n=1;n<=8;n++){
    scope.vehicleFilter={make:'Volkswagen',model:'Golf '+n};
    assert.ok(scope.window.vehicleOptions.choices("Volkswagen","Golf").includes(scope.vehicleFilter.model));
    for(let m=1;m<=8;m++)assert.equal(scope.compatibleWithVehicle({make:'VW',model:'Golf '+m}),m===n);
    assert.equal(scope.compatibleWithVehicle({make:'VW',model:'Golf 1.9 TDI'}),false);
  }
  for(const index of sprites.keys())assert.ok(fs.existsSync(path.join(__dirname,'assets','studio-'+Math.floor(index/5)+'.png')));
  assert.equal(layout('Audi','A4 Avant').type,'w');
  assert.equal(layout('Toyota','Unknown').index,undefined);
  assert.equal(layout('Peugeot','2008').type,'u');
});

test('Generation, version and engine are independent search terms',()=>{
  const {matches,years}=require('./assets/vehicle-options');
  const golf={model:'Golf 7 · GTI · ⚙ 2.0 TSI · 2016'};
  for(const query of ['Golf','Golf 7','Golf 7 · GTI','Golf · ⚙ 2.0 TSI','Golf 7 · GTI · ⚙ 2.0 TSI']){
    assert.ok(matches('Volkswagen',query,golf),query);
  }
  for(const query of ['Golf 6','Golf 7 · GTD','Golf 7 · ⚙ 2.0 TDI'])assert.equal(matches('Volkswagen',query,golf),false);
  assert.ok(matches('Volkswagen','Golf 7',{model:'Golf VII'}));
  assert.ok(matches('Volkswagen','Golf',{model:'Golf7'}));
  assert.ok(matches('Mercedes-Benz','E-Class',{model:'E Class W213'}));
  assert.equal(matches('BMW','X1',{model:'X10'}),false);
  assert.equal(matches('Audi','A1',{model:'A10'}),false);
  assert.ok(matches('Mercedes-Benz','E-Class W212',{model:'E-Class W212, 2013'}));
  assert.equal(matches('Volkswagen','Passat B5',{model:'Passat B5.5'}),false);
  assert.deepEqual(years('2008 2 · 2021'),[2021]);
});

test('Email sign-in codes expire, rotate, limit guesses and can only be consumed once',async()=>{
  const {challenge,memoryStore}=require('./login-code-api');
  const user={id:'test',email:'customer@example.test',twoFactor:false};
  const store=memoryStore(),messages=[];
  const run=(action,body,ms=0)=>challenge(store,user,action,body,(to,code)=>messages.push({to,code}),ms);
  const first=await run('login',{});
  assert.equal(first.status,202);
  assert.equal(messages[0].to,user.email);
  const body={challenge:first.data.challenge,code:messages[0].code};
  assert.equal((await run('resend',body,30000)).status,429);
  const fresh=await run('resend',body,60000);
  assert.equal((await run('verify',body,61000)).status,401);
  const args={challenge:fresh.data.challenge,code:messages[1].code};
  const concurrent=await Promise.all([run('verify',args,62000),run('verify',args,62000)]);
  assert.equal(concurrent.filter(x=>x.verified).length,1);
  const third=await run('login',{},130000);
  assert.equal((await run('verify',{challenge:third.data.challenge,code:messages[2].code},430000)).status,401);
  const fourth=await run('login',{},440000);
  for(let i=0;i<5;i++)assert.equal((await run('verify',{challenge:fourth.data.challenge,code:'bad'},441000)).status,401);
  assert.equal((await run('verify',{challenge:fourth.data.challenge,code:messages[3].code},442000)).status,401);
  assert.equal((await challenge(memoryStore(),user,'login',{},async()=>{throw Error('offline')})).status,503);
});

test('Scheduled publishing and per-service reminders fire once, and the dashboard counts completed sales only',()=>{
  const garage=require('./garage-api');
  const item={title:'Frena',email:'a',publishAt:500,id:'1'};
  const state={listings:[],notifications:[],scheduledParts:[item],servicebookVehicles:[{id:'car',ownerEmail:'b',mileage:501}],servicebookEntries:[{vehicleId:'car',reminder:true,next_mileage:1000}]};
  const calls=[],tick=t=>garage.update(state,[{email:'a'}],x=>calls.push(x.id),t);
  tick(499);assert.deepEqual(calls,[]);tick(500);tick(501);assert.deepEqual(calls,['1']);
  assert.equal(state.notifications.length,1);assert.equal(state.notifications[0].userEmail,'b');
  state.listings.push({...item,id:'2'});
  state.orders=[{sellerStatuses:{a:'E përfunduar'},items:[{city:'Pejë',sellerEmail:'a',price:7,quantity:2},{sellerEmail:'b',price:4,quantity:3}]}];
  garage.audit(state,'test','listing','1','Fshehur');
  const stats=garage.stats(state);
  assert.equal(stats.history.length,1);assert.equal(stats.duplicates.length,1);
  assert.equal(stats.cities[0].total,14);
});
test('Daily backups retain seven snapshots and exclude sessions',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ap-copy-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  for(const name of ['accounts','sessions','app-state'])fs.writeFileSync(path.join(dir,name+'.json'),'[]');
  for(let i=1;i<=9;i++)require('./garage-api').backup(dir,Date.UTC(2026,0,i));
  const list=fs.readdirSync(path.join(dir,'backups')).sort();
  assert.equal(list.length,7);
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(dir,'backups',list[0])))),['accounts.json','app-state.json']);
});

test('Monthly seller uses completed orders and ratings from those buyers only',()=>{
  const {sellerOfMonth}=require('./seller-tools-api');
  const now=new Date('2027-01-14T12:00:00Z');
  const state={orders:[{buyerEmail:'buyer',sellerCompletedAt:{shop:Date.parse('2026-12-15T12:00Z')},sellerStatuses:{shop:'E përfunduar'}}],
    sellerRatings:[{sellerEmail:'shop',buyerEmail:'other',stars:5}]};
  assert.equal(sellerOfMonth(state,now),undefined);
  state.sellerRatings.push({sellerEmail:'shop',buyerEmail:'buyer',stars:4});
  assert.equal(sellerOfMonth(state,now),'shop');
  assert.equal(sellerOfMonth(state,new Date('2027-02-01T12:00Z')),undefined);
});
