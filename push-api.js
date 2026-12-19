'use strict';
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const file = path.join(__dirname,'data','push-private.pem');
const snapshots = new WeakMap();
let keys;
function credentials() {
  if (keys) return keys;
  fs.mkdirSync(path.dirname(file), {recursive:true});
  if (!fs.existsSync(file)) {
    const {privateKey} = crypto.generateKeyPairSync('ec',{namedCurve:'prime256v1'});
    fs.writeFileSync(file,privateKey.export({format:'pem',type:'pkcs8'}),{flag:'wx',mode:0o600});
  }
  const key = crypto.createPrivateKey(fs.readFileSync(file));
  const {x,y} = crypto.createPublicKey(key).export({format:'jwk'});
  const publicKey = Buffer.concat([Buffer.from([4]),Buffer.from(x,'base64url'),Buffer.from(y,'base64url')]).toString('base64url');
  return keys = {key,publicKey};
}
function endpointOK(endpoint) {
  if (typeof endpoint !== 'string' || endpoint.length>2048) return false;
  try {
    const u=new URL(endpoint);
    return u.protocol==='https:' && !u.username && !u.password && !u.port && !u.hash && u.pathname.length>1 &&
      (['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'].includes(u.hostname) || u.hostname.endsWith('.notify.windows.com'));
  } catch { return false; }
}
function handle({request,response,url,email,state,body,json,writeAppState}) {
  const reply=(code,result)=>json(response,code,result);
  const token=request.headers.cookie.match(/(?:^|;\s*)autopjese_session=([^;]+)/)?.[1];
  if(!token||!email)return reply(401,{error:'auth'});
  const session=crypto.createHash('sha256').update(token).digest('hex');
  const entries=state.pushSubscriptions ||= [];
  if(request.method==='GET' && url.pathname==='/api/push')return reply(200,{publicKey:credentials().publicKey});
  const endpoint=body.endpoint;
  if(request.method!=='POST'||!endpointOK(endpoint)||!request.headers['content-type']?.startsWith('application/json'))return reply(400,{error:'endpoint'});
  const active=entries.some(s=>s.email===email&&s.session===session&&s.endpoint===endpoint);
  switch(url.pathname) {
    case '/api/push/status':return reply(200,{active});
    case '/api/push/subscribe':
      state.pushSubscriptions=entries.filter(s=>s.endpoint!==endpoint&&s.session!==session);
      state.pushSubscriptions.push({email,session,endpoint});
      break;
    case '/api/push/unsubscribe':
      state.pushSubscriptions=entries.filter(s=>s.email!==email||s.endpoint!==endpoint);
      break;
    case '/api/push/latest':{
      if(!active)return reply(403,{error:'inactive'});
      const latest=state.notifications.filter(n=>n.userEmail===email&&!n.read).sort((a,b)=>b.created-a.created)[0];
      return reply(200,{message:latest?.message});
    }
    default:return reply(404,{error:'not_found'});
  }
  writeAppState(state);
  return reply(200,{ok:true});
}
// Only an empty wake-up signal goes to the push service. The worker reads
// the notification via the signed-in session on the same origin.
async function wake(endpoint) {
  const {publicKey,key}=credentials();
  const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
  const claims={aud:new URL(endpoint).origin,exp:Math.floor(Date.now()/1000)+43200};
  if (/^(https:\/\/|mailto:)/.test(process.env.PUSH_CONTACT||'')) claims.sub=process.env.PUSH_CONTACT;
  const jwt=encode({typ:'JWT',alg:'ES256'})+'.'+encode(claims);
  const signature=crypto.sign('sha256',Buffer.from(jwt),{key,dsaEncoding:'ieee-p1363'}).toString('base64url');
  const res=await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),headers:{
    Authorization:'vapid t='+jwt+'.'+signature+', k='+publicKey,TTL:'3600','Content-Length':'0'
  }});
  await res.body?.cancel();
  return res.status;
}
function watch(state){
  snapshots.set(state,new Set(state.notifications.map(n=>n.id)));
  return state;
}
function dispatch(state,read,write,sessions){
  const old=snapshots.get(state);
  if(!old||!state.pushSubscriptions?.length)return;
  const recipients=new Set(state.notifications.filter(n=>!old.has(n.id)&&!n.read).map(n=>n.userEmail));
  for(const sub of state.pushSubscriptions){
    const session=sessions.get(sub.session);
    if(!recipients.has(sub.email)||session?.email!==sub.email||session.expiresAt<=Date.now()||!endpointOK(sub.endpoint))continue;
    wake(sub.endpoint).then(status=>{
      if(status===410||status===404)forget(sub.session,read,write,sub.endpoint);
      else if(status>=400) console.warn('Web Push HTTP',status);
    }).catch(()=>console.warn('Web Push delivery failed'));
  }
}
function forget(session,read,write,endpoint){
  const state=read(), before=state.pushSubscriptions||[];
  state.pushSubscriptions=before.filter(s=>s.session!==session||(endpoint&&endpoint!==s.endpoint));
  if(before.length!==state.pushSubscriptions.length)write(state);
}
module.exports={watch,dispatch,forget,handle};
