'use strict';
const {randomUUID}=require('node:crypto');
const day=86400000;
function live(event,now=Date.now()){
  return !event.ordered && (event.end>now || (event.buyerEmail && event.end+day>now));
}
function current(state,item,now=Date.now()){
  return state.events?.find(e=>e.listingId===item.id && e.sellerEmail===item.email && live(e,now));
}
function guard(state,item,email,request){
  const e=current(state,item);
  if(e?.kind!=='auction')return null;
  if(e.end>Date.now() || !email || email!==e.buyerEmail || request.quantity!==1 || request.couponCode || request.offerId!==undefined)
    return {error:'auction_locked',message:'Kjo pjesë është rezervuar për fituesin e ankandit.'};
  if(request.expectedPrice!=null && request.expectedPrice!==e.amount)
    return {error:'price_changed',message:'Kontrollo përsëri çmimin e ankandit.'};
  return {price:e.amount,auctionId:e.id};
}
function notify(state,userEmail,item,message){
  state.notifications.push({id:randomUUID(),userEmail,type:'update',listing_id:item.id,title:item.title,message,created:Date.now(),read:false});
}
function level(state,email){
  const completed=(state.orders||[]).filter(o=>o.sellerStatuses?.[email]==='E përfunduar' ||
    (o.buyerEmail===email && o.status==='E përfunduar')).length;
  const tiers=[[50,'Diamond'],[20,'Gold'],[5,'Silver'],[0,'Bronze']];
  const i=tiers.findIndex(([min])=>completed>=min);
  return {completed,name:tiers[i][1],next:tiers[i-1]?.[0]||null};
}
function rewardInvitation(state,order,accounts){
  const buyer=accounts.find(a=>a.email===order.buyerEmail);
  if(!buyer?.invitedBy || order.status!=='E përfunduar')return;
  const sponsor=accounts.find(a=>a.id===buyer.invitedBy);
  if(!sponsor || sponsor.id===buyer.id || order.sellerEmails.includes(sponsor.email))return;
  state.referralWins ||= {};
  if(state.referralWins[buyer.id])return;
  state.referralWins[buyer.id]=sponsor.id;
  state.rewards ||= {};
  const reward=state.rewards[sponsor.id] ||= {};
  reward.boostUntil=Math.max(Date.now(),reward.boostUntil||0)+day;
  state.notifications.push({id:randomUUID(),userEmail:sponsor.email,type:'update',message:'Ftesa jote fitoi 24 orë për story-t në krye.',created:Date.now(),read:false});
}
function handle({request,response,url,state,email,body,json,writeAppState,readAccounts,availableStock,notifySubscribers}){
  const send=(code,data)=>json(response,code,data);
  const fail=(message,code=400)=>send(code,{message});
  const now=Date.now();
  state.events=(state.events||[]).filter(e=>live(e,now));
  if(request.method==='GET'){
    const viewer=email && readAccounts().find(a=>a.email===email);
    const events=state.events.map(e=>{
      const x=state.listings.find(p=>p.id===e.listingId && p.email===e.sellerEmail && p.status!=='sold' && Number(p.quantity??1)>0);
      if(!x)return null;
      const leading=!!email && email===e.buyerEmail;
      return {id:e.id,kind:e.kind,listingId:x.id,title:x.title,end:e.end,own:email===x.email,
        price:x.price,percent:e.percent,amount:e.amount,bids:e.bids,leading,claimUntil:e.end+day,
        nextBid:e.bids?Math.round(e.amount*100+1)/100:e.amount};
    }).filter(Boolean);
    return send(200,{events,level:viewer?level(state,email):null,
      referrals:viewer?Object.values(state.referralWins||{}).filter(id=>id===viewer.id).length:0});
  }
  if(request.method!=='POST'||!email)return fail('Hyr në llogari.',401);
  const item=state.listings.find(x=>x.id===body.listingId && x.status!=='sold');
  if(!item || !(Number(item.quantity??1)>0) || !(Number(item.price)>0))return fail('Produkti nuk është në stok.',409);
  const e=current(state,item,now);
  if(body.action==='bid'){
    if(!e || e.kind!=='auction' || e.id!==body.id || e.end<=now)return fail('Ankandi ka përfunduar.',409);
    if(email===item.email || email===e.buyerEmail)return fail('Nuk mund të ofertosh në këtë moment.',403);
    const amount=body.amount;
    if(!Number.isFinite(amount)||amount>1000000||Math.round(amount*100)/100!==amount||amount<e.amount||(e.bids && amount===e.amount))
      return fail('Shuma duhet të tejkalojë ofertën e fundit.',409);
    if(e.buyerEmail)notify(state,e.buyerEmail,item,'U tejkalua oferta jote për '+item.title);
    e.amount=amount;e.bids++;e.buyerEmail=email;
    notify(state,item.email,item,'Ofertë e re në ankand · '+amount.toFixed(2)+' €');
  }else{
    if(email!==item.email)return fail('Vetëm shitësi mund ta bëjë këtë.',403);
    if(e || !['flash','auction'].includes(body.action)||![1,6,12,24,48].includes(body.hours))return fail('Kontrollo kohën ose ofertën aktive.',409);
    const event={id:randomUUID(),kind:body.action,listingId:item.id,sellerEmail:email,end:now+body.hours*3600000};
    if(body.action==='flash'){
      if(!Number.isInteger(body.percent)||body.percent<1||body.percent>90||Math.round(item.price*(100-body.percent))<1)return fail('Zgjidh zbritje nga 1% deri në 90%.');
      event.percent=body.percent;
      notifySubscribers(state,email,{type:'discount',listing_id:item.id,title:item.title,message:'Flash −'+body.percent+'% · '+item.title},{includeWatchers:true});
    }else{
      if(Number(item.quantity??1)!==1||availableStock(state,item)!==1 ||
        state.listingOffers?.some(o=>o.listingId===item.id && o.status==='accepted'))return fail('Ankandi kërkon një copë pa rezervim ose ofertë të pranuar.');
      if(!Number.isFinite(body.amount)||body.amount<0.01||body.amount>1000000||Math.round(body.amount*100)/100!==body.amount)return fail('Çmimi fillestar nuk është i vlefshëm.');
      event.amount=body.amount;event.bids=0;
    }
    state.events.push(event);
  }
  writeAppState(state);
  return send(200,{ok:true});
}
module.exports={handle,live,current,guard,level,rewardInvitation};
