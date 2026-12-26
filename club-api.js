'use strict';
const garage=require('./garage-api');
const {canViewReports,customerReport}=require('./reports-api');
const {randomUUID}=require('node:crypto');
const {current}=require('./events-api');
const {allowsInventoryChange}=require('./buyer-tools-api');
const clean=(s,n=500)=>typeof s==='string'?s.trim().slice(0,n):'';
const completed=(o,seller)=>o.sellerStatuses?.[seller]==='E përfunduar';
function points(state,email){
  return (state.orders||[]).filter(o=>o.buyerEmail===email && o.status==='E përfunduar').length*10;
}
function trust(state,seller){
  const orders=(state.orders||[]).filter(o=>o.sellerEmails.includes(seller.email));
  const reviews=(state.reviews||[]).filter(r=>r.sellerId===seller.id&&!r.hidden);
  return {sales:orders.filter(o=>completed(o,seller.email)).length,refused:orders.filter(o=>o.sellerStatuses?.[seller.email]==='E refuzuar').length,
    count:reviews.length,stars:reviews.length?reviews.reduce((n,r)=>n+r.stars,0)/reviews.length:0};
}
const isAdmin=a=>!!a && (process.env.AUTOPJESA_ADMIN_IDS||'').split(',').map(x=>x.trim()).includes(a.id);
function handle(ctx){
  const {request,response,url,state,email,body,json,writeAppState,readAccounts,readOrders,validatedImageData,containsProfanity}=ctx;
  const send=(status,data)=>json(response,status,data);
  const fail=(message,status=400)=>send(status,{message});
  const users=readAccounts(),me=users.find(u=>u.email===email),admin=isAdmin(me);
  const user=id=>users.find(u=>u.id===id), byEmail=address=>users.find(u=>u.email===address);
  const path=url.pathname.slice('/api/club'.length),now=Date.now(),get=request.method==='GET';
  const shop=state.club ||= {staff:[],cases:[],slots:[],banners:[],codes:[],covers:{}};
  const reviews=state.reviews ||= [],orders=state.orders||[];
  const save=(extra={})=>{writeAppState(state);return send(200,{ok:true,...extra})};
  const notify=(to,message)=>state.notifications.push({id:randomUUID(),type:'update',message,userEmail:to,created:now,read:false});
  const listingId=get?url.searchParams.get('id'):body.listingId;
  const item=state.listings.find(x=>x.id===listingId);
  const seller=item && byEmail(item.email);
  const paid=(u,plan)=>u && readOrders().some(o=>o.sellerEmail===u.email&&o.plan===plan&&o.status==='paid'&&
    Number(o.paidAt||o.createdAt)+Number(o.durationDays)*86400000>now);
  if(path==='/ads' && get){
    const ads=shop.banners.filter(b=>b.approved&&paid(user(b.owner),b.plan))
      .map(b=>({username:user(b.owner).username,title:b.title,photo:b.photo,vip:b.plan==='vip'})).sort((a,b)=>b.vip-a.vip);
    return send(200,{ads});
  }
  if(path==='/reviews'){
    if(!seller||item.adminHidden)return fail('Produkti nuk u gjet.',404);
    const eligible=!!me && seller.id!==me.id && orders.some(o=>o.buyerEmail===email && completed(o,item.email) &&
      o.items.some(line=>line.listingId===listingId && line.sellerEmail===item.email));
    const list=reviews.filter(r=>r.listingId===listingId && r.sellerId===seller.id);
    const own=list.find(r=>r.author===me?.id);
    if(get)return send(200,{eligible,posted:!!own,trust:trust(state,seller),reviews:list.filter(r=>!r.hidden).map(r=>({
      author:user(r.author)?.username||'blerës',text:r.text,stars:r.stars,photo:r.photo,created:r.created,own:r===own
    }))});
    if(!eligible)return fail('Komento pasi të përfundojë blerja.',403);
    if(own)return fail('E ke vlerësuar këtë produkt.',409);
    const text=clean(body.text,800),photo=body.photo?validatedImageData(body.photo,450000):'';
    if((body.photo&&!require('./media-tools-api').squareFrame(photo))||!text||containsProfanity(text)||!Number.isInteger(body.stars)||body.stars<1||body.stars>5||photo===null)return fail('Kontrollo komentin, yjet dhe fotografinë.');
    reviews.unshift({id:randomUUID(),listingId,author:me.id,sellerId:seller.id,stars:body.stars,text,photo,created:now});
    notify(item.email,'Vlerësim i ri për '+item.title+' · '+body.stars+' ★');
    return save();
  }
  if(!me)return fail('Hyr në llogari.',401);
  const access=(id,role)=>id===me.id || shop.staff.some(r=>r.owner===id&&r.member===me.id&&r.role===role);
  if(path==='/calendar'){
    if(!seller||!item.installationAvailable)return fail('Montimi nuk ofrohet.');
    const date=get?url.searchParams.get('date'):body.date;
    if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)return fail('Data nuk është e vlefshme.');
    const busy=shop.slots.filter(s=>s.owner===seller.id&&s.date===date&&s.status!=='declined').map(s=>s.time);
    if(get)return send(200,{busy});
    const time=body.time;
    const today=new Intl.DateTimeFormat('sv-SE',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Belgrade'}).format(now);
    if(seller===me||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||date+' '+time<=today)return fail('Zgjidh një orar në të ardhmen.');
    if(busy.includes(time))return fail('Ky orar është zënë.',409);
    const slot={id:randomUUID(),owner:seller.id,customer:me.id,listingId,date,time,partTitle:item.title,customerName:me.name,
      customerPhone:me.phone,note:clean(body.note),status:'pending',created:now};
    shop.slots.push(slot);
    notify(seller.email,'Kërkesë për termin · '+date+' '+time);
    return save({slot});
  }
  if(path==='/slot'&&!get){
    const slot=shop.slots.find(s=>s.id===body.id);
    if(!slot||!access(slot.owner,'schedule')||slot.status!=='pending'||!['accepted','declined'].includes(body.status))return fail('Nuk mund të ndryshohet termini.',403);
    slot.status=body.status;
    notify(user(slot.customer).email,(body.status==='accepted'?'Termini u pranua':'Termini u refuzua')+' · '+slot.date+' '+slot.time);
    return save();
  }
  const reports=!me.blocked && (admin || canViewReports(me));
  if(path==='/reports'){
    if(!reports)return fail('Pa qasje.',403);
    if(!get)return fail('Vetëm për lexim.',405);
    return send(200,customerReport(users,state,readOrders(),now));
  }
  if(path==='/report-message' && request.method==='POST'){
    const {source,threadId,messageId}=body;
    if(!['story','chat'].includes(source)||!threadId||!messageId)return fail('Të dhëna të pasakta.');
    const story=source==='story';
    const thread=(story?state.storyConversations:state.mediaThreads)?.find(t=>t.id===threadId);
    if(!thread||![thread.buyerEmail,thread.sellerEmail].includes(email))return fail('Pa qasje.',403);
    const message=(story?state.storyMessages:thread.messages)?.find(m=>m.id===messageId&&(!story||m.conversationId===thread.id));
    const sender=byEmail(email===thread.buyerEmail?thread.sellerEmail:thread.buyerEmail);
    if(!sender||sender.id===me.id||message?.senderEmail!==sender.email)return fail('Mesazhi nuk u gjet.',404);
    const flags=shop.messageReports ||= [];
    if(flags.some(f=>f.messageId===messageId&&f.source===source&&f.reporter===me.id))return send(200,{ok:true});
    if(flags.filter(f=>f.reporter===me.id&&f.created>now-3600000).length>=30)return fail('Provo përsëri më vonë.',429);
    flags.push({id:randomUUID(),source,messageId,reporter:me.id,sender:sender.id,created:now,
      sentAt:message.created,text:message.text||'',attachment:!!message.kind,closed:false});
    return save();
  }
  if(path==='/pause'&&!get){
    if(!Number.isSafeInteger(body.until)||body.until!==0&&(body.until<=now||body.until>now+366*86400000))return fail('Zgjidh afatin e pushimit brenda vitit.');
    (state.pauses ||= {})[email]=body.until;return save();
  }
  if(path==='/unschedule'&&!get){
    const index=(state.scheduledParts||[]).findIndex(x=>x.email===email&&x.id===body.id);
    if(index<0)return fail('Postimi nuk u gjet.',404);
    const [item]=state.scheduledParts.splice(index,1);
    for(const w of state.rewards?.[me.id]?.weeks||[])w.posts=w.posts.filter(id=>id!==item.id);
    return save();
  }
  if(path==='/admin'){
    if(!admin||me.blocked)return fail('Pa qasje.',403);
    if(get)return send(200,{
      ...garage.stats(state),users:users.map(u=>({id:u.id,username:u.username,email:u.email,type:u.accountType,blocked:!!u.blocked})),
      messageReports:(shop.messageReports||[]).map(f=>({id:f.id,source:f.source,
        sender:user(f.sender)?.username,reporter:user(f.reporter)?.username,sentAt:f.sentAt,
        text:f.text,attachment:f.attachment,closed:f.closed})).reverse(),
      listings:state.listings.map(x=>({id:x.id,title:x.title,hidden:!!x.adminHidden})),
      payments:readOrders().map(({reference,amountCents,status,plan})=>({reference,amountCents,status,plan})),
      ads:shop.banners,cases:shop.cases,orders:orders.length,reports:state.listingReports.length,
      comments:reviews.map(({id,text,hidden,photo})=>({id,text,hidden,photo}))
    });
    const {kind,id}=body;
    if(kind==='account'){
      const target=user(id);
      if(!target||isAdmin(target))return fail('Llogaria nuk mund të ndryshohet.');
      target.blocked=!target.blocked;
      ctx.writeAccounts(users);
      if(target.blocked)ctx.logoutAll(target.email);
      garage.audit(state,me.username,kind,id,target.blocked?'Bllokim':'Zhbllokim');
      return save();
    }
    const entry=({messageReport:shop.messageReports,listing:state.listings,ad:shop.banners,comment:reviews,cases:shop.cases})[kind];
    const row=Array.isArray(entry)&&entry.find(x=>x.id===id);
    if(!row)return fail('Nuk u gjet.',404);
    if(kind==='cases'||kind==='messageReport')row.closed=!row.closed;
    else if(kind==='ad')row.approved=!row.approved;
    else if(kind==='listing')row.adminHidden=!row.adminHidden;
    else row.hidden=!row.hidden;
    garage.audit(state,me.username,kind,id,kind==='ad'?(row.approved?'Miratuar':'Hequr'):['cases','messageReport'].includes(kind)?(row.closed?'Mbyllur':'Rihapur'):(row.adminHidden||row.hidden?'Fshehur':'Shfaqur'));
    return save();
  }
  if(path==='/mine'&&get){
    const own=orders.filter(o=>o.buyerEmail===email);
    const products=state.listings.filter(x=>x.status!=='sold'&&byEmail(x.email)&&access(byEmail(x.email).id,'stock'));
    return send(200,{admin,reports,until:state.pauses?.[email]||0,queue:(state.scheduledParts||[]).filter(x=>x.email===email).map(({id,title,publishAt})=>({id,title,publishAt})),points:points(state,email),business:me.accountType==='business',
      purchases:own.flatMap(o=>o.items.map(x=>({orderId:o.id,id:x.listingId,title:x.title,completed:completed(o,x.sellerEmail)}))),
      staff:shop.staff.filter(x=>x.owner===me.id).map(x=>({...x,name:user(x.member)?.username})),
      stock:products.map(x=>({id:x.id,title:x.title,quantity:x.quantity??1,code:shop.codes.find(c=>c.id===x.id&&c.owner===byEmail(x.email).id)?.code||''})),
      cases:shop.cases.filter(x=>[x.owner,x.customer].includes(me.id)),
      slots:shop.slots.filter(s=>s.customer===me.id||access(s.owner,'schedule')).map(s=>({...s,manage:access(s.owner,'schedule')})),
      ads:shop.banners.filter(x=>x.owner===me.id).map(x=>({title:x.title,plan:x.plan,approved:x.approved,paid:paid(me,x.plan)}))
    });
  }
  if(get||request.method!=='POST')return fail('Nuk u gjet.',404);
  if(path==='/case'){
    const text=clean(body.text);
    if(!text||containsProfanity(text))return fail('Kontrollo mesazhin.');
    let row=shop.cases.find(x=>x.id===body.id);
    if(!row){
      const order=orders.find(o=>o.id===body.orderId&&o.buyerEmail===email);
      const line=order?.items.find(l=>l.listingId===listingId);
      if(!line||body.id)return fail('Porosia nuk u gjet.',403);
      row={id:randomUUID(),title:line.title,orderId:order.id,customer:me.id,owner:byEmail(line.sellerEmail).id,messages:[]};
      shop.cases.push(row);
    }
    if(row.closed||![row.customer,row.owner].includes(me.id)&&!admin)return fail('Pa qasje.',403);
    row.messages.push({name:me.username,text,at:now});
    for(const id of [row.customer,row.owner])if(id!==me.id)notify(user(id).email,'Mesazh te ankesat · '+row.title);
    return save();
  }
  if(path==='/stock'){
    if(!seller||!access(seller.id,'stock'))return fail('Pa qasje në stok.',403);
    const code=clean(body.code,80);
    if(!/^[\w.-]{3,80}$/.test(code)||!Number.isInteger(body.quantity)||body.quantity<0||body.quantity>100000)return fail('Kontrollo barkodin dhe sasinë.');
    if(shop.codes.some(c=>c.owner===seller.id&&c.id!==item.id&&c.code===code))return fail('Ky kod përdoret nga një produkt tjetër.',409);
    const before={...item};
    if(current(state,item)||!allowsInventoryChange(state,item.email,[{...item,quantity:body.quantity}],'PATCH'))return fail('Kontrollo rezervimet dhe ofertat aktive.',409);
    shop.codes=shop.codes.filter(c=>c.id!==item.id||c.owner!==seller.id);
    shop.codes.push({id:item.id,owner:seller.id,code});
    item.quantity=body.quantity;
    ctx.recordPricing(state,item,before);
    ctx.stockAlert(state,item,before);
    return save();
  }
  if(path==='/staff'&&me.accountType==='business'){
    const member=users.find(a=>a.username===body.username);
    if(!member||member===me||!['stock','schedule','remove'].includes(body.role))return fail('Kontrollo emrin dhe rolin.');
    shop.staff=shop.staff.filter(x=>x.owner!==me.id||x.member!==member.id);
    if(body.role!=='remove')shop.staff.push({owner:me.id,member:member.id,role:body.role});
    return save();
  }
  if(path==='/cover'||path==='/ad'){
    const photo=validatedImageData(body.photo,450000);
    if(!photo)return fail('Zgjidh një fotografi.');
    if(path==='/cover')shop.covers[me.id]=photo;
    else{
      const title=clean(body.title,90);
      if(!title||containsProfanity(title)||!['banner','vip'].includes(body.plan)||me.accountType!=='business')return fail('Kontrollo reklamën dhe llogarinë e biznesit.');
      shop.banners=shop.banners.filter(x=>x.owner!==me.id||x.plan!==body.plan);
      shop.banners.push({id:randomUUID(),title,photo,owner:me.id,plan:body.plan,approved:false});
    }
    return save();
  }
  return fail('Pa qasje.',403);
}
module.exports={handle,trust,isAdmin};
