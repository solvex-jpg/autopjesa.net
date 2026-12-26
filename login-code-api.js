'use strict';
const {randomBytes,randomInt,createHash,timingSafeEqual}=require('node:crypto');
const hash=value=>createHash('sha256').update(value).digest('hex');
const fail=(status,error,message)=>({status,data:{error,message}});
const expired=()=>fail(401,'expired','Kodi ka skaduar ose është përdorur. Hyr përsëri.');
const unavailable=()=>fail(503,'mail_unavailable','Kodi nuk u dërgua. Provo përsëri më vonë.');
const configured=()=>Boolean(process.env.RESEND_API_KEY?.trim() && process.env.AUTOPJESA_MAIL_FROM?.trim());

async function send(email,code,recovery=false){
  return mail(email,{
    subject:recovery?'Rikthimi i fjalëkalimit në AUTOPJESA.NET':'Kodi i hyrjes në AUTOPJESA.NET',
      text:recovery?'Kodi për ndryshimin e fjalëkalimit është '+code+'. Vlen 5 minuta. Nëse nuk e kërkove ti, shpërfille mesazhin. Mos ia trego askujt.':'Kodi yt i hyrjes është '+code+'. Vlen për 5 minuta. Mos ia trego askujt. Nëse nuk e kërkove ti, ndrysho fjalëkalimin.'
  });
}
function deviceName(agent=''){
  const os=['Android','iPhone','iPad','Windows','Macintosh','Linux'].find(x=>agent.includes(x))||'';
  const browser=/Edg\//.test(agent)?'Edge':/Firefox|FxiOS/.test(agent)?'Firefox':/Chrome|CriOS/.test(agent)?'Chrome':/Safari/.test(agent)?'Safari':'';
  return [browser,os].filter(Boolean).join(' · ')||'Shfletues i panjohur';
}
function accountAlert(email,field){
  const what=field==='password'?'Fjalëkalimi':'Emaili';
  return mail(email,{subject:what+' i llogarisë u ndryshua në AUTOPJESA.NET',
    text:what+' i llogarisë tënde u ndryshua. Nëse nuk ishe ti, kontakto menjëherë administratën e AUTOPJESA.NET. Mos ia jep askujt kodin tënd.'});
}
function notifyDevice(email,agent){
  const device=deviceName(agent);
  const time=new Intl.DateTimeFormat('sq-AL',{timeZone:'Europe/Belgrade',dateStyle:'medium',timeStyle:'short'}).format(new Date());
  return mail(email,{subject:'Hyrje nga një shfletues i ri në AUTOPJESA.NET',
    text:'U krye një hyrje në llogarinë tënde nga '+device+' më '+time+' (ora e Kosovës). Nëse ishe ti, nuk kërkohet asnjë veprim. Përndryshe, hap www.autopjesa.net dhe përdor “Ke harruar fjalëkalimin?” për të ndryshuar fjalëkalimin dhe për të mbyllur sesionet aktive. Mos ia trego askujt kodin e hyrjes.'});
}
async function mail(email,{subject,text}){
  if(!configured()||!/^([^\s@,;<>]+)@[^\s@,;<>]+$/.test(email))throw Error('mail unavailable');
  const response=await fetch('https://api.resend.com/emails',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
    headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({from:process.env.AUTOPJESA_MAIL_FROM,to:[email],subject,text})
  });
  if(!response.ok||!(await response.json()).id)throw Error('mail unavailable');
}

// One record per account. Conditional writes prevent concurrent reuse.
function memoryStore(){
  const records=new Map();
  return {
    getWithMetadata:key=>records.get(key),
    setJSON(key,data,opts){
      const current=records.get(key);
      if(opts.onlyIfNew?current:current?.etag!==opts.onlyIfMatch)return {modified:false};
      records.set(key,{data,etag:randomBytes(16).toString('hex')});
      return {modified:true};
    }
  };
}
async function challenge(store,account,action,body,deliver=send,now=Date.now(),recovery=false){
  if(!account?.id||account.blocked)return expired();
  const key=(recovery?'recovery/':'login-codes/')+hash(account.id+'|'+account.email+'|'+account.passwordSalt);
  const record=await store.getWithMetadata(key,{type:'json'});
  const old=record?.data;
  const save=async data=>(await store.setJSON(key,data,record?{onlyIfMatch:record.etag}:{onlyIfNew:true})).modified;
  const token=body.challenge;
  if(action!=='login'){
    if(typeof token!=='string'||token.length!==64||!old?.proof||old.proof!==hash(token)||now>=old.until)return expired();
    if(action==='verify'){
      if(now>=old.expires)return fail(401,'expired','Kodi skadoi. Kërko një kod të ri.');
      const valid=typeof body.code==='string'&&/^\d{6}$/.test(body.code)&&
        timingSafeEqual(Buffer.from(old.digest,'hex'),Buffer.from(hash(token+body.code),'hex'));
      const remaining=old.remaining-1;
      if(!await save(valid||!remaining?{sent:old.sent,verified:valid}:{...old,remaining}))return expired();
      if(valid)return {verified:true};
      return fail(401,'invalid_code',remaining?'Kodi nuk është i saktë.':'Nuk ka më tentativa. Hyr përsëri.');
    }
    if(action!=='resend')return expired();
  }
  const sent=(old?.sent||[]).filter(time=>time>now-15*60_000);
  if(sent.length>=5)return fail(429,'limited','Prit 15 minuta para se të kërkosh kod të ri.');
  if(!old?.verified&&sent.length&&now-sent.at(-1)<60000)return fail(429,'limited','Prit një minutë para se të kërkosh kod të ri.');
  const next=randomBytes(32).toString('hex'),code=String(randomInt(1000000)).padStart(6,'0');
  if(!await save({proof:hash(next),digest:hash(next+code),sent:[...sent,now],remaining:5,
    expires:now+300000,until:now+900000}))return expired();
  try{await deliver(account.email,code,recovery)}catch{return unavailable()}
  return {status:202,data:{requiresTwoFactor:true,challenge:next}};
}

async function recover(store,account,body){
  if(body.action==='request'){
    if(!configured())return unavailable();
    // Return the same response shape even for absent, locked or throttled accounts.
    const result=await challenge(store,account,'login',{},send,Date.now(),true);
    return {status:202,data:{challenge:result.data.challenge||randomBytes(32).toString('hex')}};
  }
  if(body.action!=='reset'||typeof body.newPassword!=='string'||body.newPassword.length<8||body.newPassword.length>256)
    return fail(400,'invalid_password','Përdor 8 deri në 256 karaktere për fjalëkalimin e ri.');
  const result=await challenge(store,account,'verify',body,send,Date.now(),true);
  return result.verified?result:fail(401,'invalid_reset','Kodi është i pasaktë ose ka skaduar. Kërko kod të ri nëse është e nevojshme.');
}
module.exports={challenge,memoryStore,recover,notifyDevice,deviceName,accountAlert};
