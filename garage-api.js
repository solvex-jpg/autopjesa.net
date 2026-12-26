'use strict';
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
const day=86400000;
function audit(state,actor,kind,id,action){
  (state.adminHistory ||= []).unshift({at:Date.now(),actor,kind,id,action});
  state.adminHistory.length=Math.min(state.adminHistory.length,1000);
}
function stats(state){
  const groups=new Map(), cities=new Map();
  for(const item of state.listings){
    if(item.status==='sold'||item.adminHidden)continue;
    const key=JSON.stringify([item.email,item.title,item.make,item.model,item.vehicleYear,item.oem,item.condition,item.price]).toLowerCase().replace(/\s+/g,' ');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push({id:item.id,title:item.title,seller:item.seller});
  }
  for(const order of state.orders||[])for(const item of order.items){
    if(order.sellerStatuses?.[item.sellerEmail]!=='E përfunduar')continue;
    const name=(String(item.city||'').trim()||'Pa qytet').toLowerCase();
    const row=cities.get(name)||{name,units:0,total:0};
    row.units+=item.quantity;row.total+=item.quantity*item.price;cities.set(name,row);
  }
  return {history:state.adminHistory||[],cities:[...cities.values()].sort((a,b)=>b.units-a.units),duplicates:[...groups.values()].filter(x=>x.length>1)};
}
function update(state,users,publish,now=Date.now()){
  let changed=false;
  state.scheduledParts=(state.scheduledParts||[]).filter(item=>{
    if(item.publishAt>now)return true;
    const user=users.find(x=>x.email===item.email);
    if(!user||user.blocked||state.listings.some(x=>x.id===item.id))return true;
    delete item.publishAt;item.created=now;
    state.listings.push(item);publish(item);changed=true;
    return false;
  });
  const latest=new Map();
  for(const entry of state.servicebookEntries){
    const key=entry.vehicleId+'|'+entry.service_type;
    if(!latest.has(key)||latest.get(key).service_date<=entry.service_date)latest.set(key,entry);
  }
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Belgrade'}).format(now);
  for(const e of latest.values()){
    if(e.reminded||!e.reminder)continue;
    const car=state.servicebookVehicles.find(x=>x.id===e.vehicleId);
    if(!car)continue;
    const left=e.next_mileage-car.mileage;
    if(left>500&&(!e.dueDate||e.dueDate>today))continue;
    e.reminded=true;changed=true;
    state.notifications.push({id:randomUUID(),userEmail:car.ownerEmail,type:'service',vehicleId:car.id,created:now,read:false,
      message:car.make+' '+car.model+' · '+(e.parts||'Servisi i ardhshëm')+' · '+(left<=0||e.dueDate&&e.dueDate<=today?'Ka arritur afati.':'Edhe '+left+' km.')});
  }
  return changed;
}
// Daily snapshots of persistent records only. Never copy sessions or secrets from .env.
function backup(dir,now=Date.now()){
  const root=path.join(dir,'backups'),date=new Date(now).toISOString().slice(0,10);
  if(!fs.existsSync(path.join(dir,'accounts.json')))return;
  fs.mkdirSync(root,{recursive:true,mode:0o700});
  const file=path.join(root,date+'.json');
  if(fs.existsSync(file))return;
  const data={};
  for(const name of ['accounts.json','app-state.json','payments.json']){
    const src=path.join(dir,name);
    if(fs.existsSync(src))data[name]=JSON.parse(fs.readFileSync(src,'utf8'));
  }
  fs.writeFileSync(file+'.tmp',JSON.stringify(data),{mode:0o600});
  fs.renameSync(file+'.tmp',file);
  for(const old of fs.readdirSync(root).filter(x=>/^\d{4}-\d\d-\d\d\.json$/.test(x)).sort().slice(0,-7))fs.unlinkSync(path.join(root,old));
}
module.exports={audit,stats,update,backup};
