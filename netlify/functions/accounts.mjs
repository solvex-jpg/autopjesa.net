import {profile,usernameFor} from '../profiles.mjs';
import {storyRoute} from '../stories.mjs';
import rewards from '../../rewards-api.js';
import codes from '../../login-codes-api.js';
import { getStore } from '@netlify/blobs';
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const hash = value => createHash('sha256').update(value).digest('hex');
const ttl = 7 * 86400;
const cookie = (token, age) => '__Host-ap_session=' + token + '; Secure; HttpOnly; Path=/; SameSite=Lax; Max-Age=' + age;
const reply = (status, data, session) => Response.json(data, {status, headers:{
  'Cache-Control':'private, no-store', ...(session ? {'Set-Cookie':session} : {})
}});
const fail = (status, error, message) => reply(status,{error,message});
const clean = (value, size) => typeof value === 'string' ? value.trim().slice(0,size) : '';
const profileFields = ['location','profilePhoto','businessLogo','socials','workHours','devices','profanityStrikes','profanityBlockedUntil'];
const safe = ({passwordHash,passwordSalt,factorVersion,...user}) => user;

export const config = {
  path: ['/api/seller-tools/shop','/api/session','/api/story-package','/api/stories','/api/stories/delete','/api/story-photo','/api/rewards/collect','/api/rewards/visit','/api/auth/register','/api/auth/login','/api/auth/2fa','/api/auth/logout','/api/auth/me','/api/auth/profile','/api/account-data'],
  rateLimit: { windowLimit: 90, windowSize: 60, aggregateBy: ['ip'] }
};

export default async function handler(req) {
  try {
    const production = process.env.CONTEXT === 'production' || new URL(req.url).hostname === 'autopjesanet.netlify.app';
    const store = getStore({name: production ? 'accounts-v1' : 'accounts-preview-v1', consistency:'strong'});
    return await accounts(req, store);
  } catch {
    return fail(503,'storage_unavailable','Shërbimi i llogarive nuk është i disponueshëm. Provo përsëri.');
  }
}

export async function accounts(req, store) {
  const { pathname, origin } = new URL(req.url);
  const route = req.method + ' ' + pathname;
  const read = key => store.get(key,{type:'json'});
  const token = req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-ap_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  const sessionKey = token && 'sessions/' + hash(token);
  let body = {};
  if (req.method !== 'GET') {
    if (req.headers.has('origin') && req.headers.get('origin') !== origin) return fail(403,'origin');
    if (!/^application\/json(?:;|$)/i.test(req.headers.get('content-type') || '')) return fail(415,'content_type');
    const raw = await req.text();
    if (raw.length > (route === 'POST /api/stories' ? 2100000 : ['PATCH','PUT'].includes(req.method) ? 5000000 : 8192)) return fail(413,'too_large');
    try { body = JSON.parse(raw); } catch { return fail(400,'invalid_json'); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(400,'invalid_request');
  }
  if (route === 'GET /api/seller-tools/shop') {
    const data = await profile(store,new URL(req.url).searchParams.get('username')?.toLowerCase());
    return data ? reply(200,data) : fail(404,'missing_shop');
  }
  if (route === 'POST /api/auth/logout') {
    if (sessionKey) await store.delete(sessionKey);
    return reply(200,{ok:true},cookie('',0));
  }
  const signIn = async (account,key,status=200) => {
    account.username = await usernameFor(store,key,account);
    const next = randomBytes(32).toString('hex');
    await store.setJSON('sessions/' + hash(next),{key,expires:Date.now()+ttl*1000,factorVersion:account.factorVersion});
    return reply(status,{user:safe(account)},cookie(next,ttl));
  };
  const checkPassword = async (account,password) => {
    const candidate = await derive(password,account.passwordSalt,64);
    return timingSafeEqual(candidate,Buffer.from(account.passwordHash,'hex'));
  };
  const email = clean(body.email,320).toLowerCase();
  const name = clean(body.name,100), phone = clean(body.phone,40);
  const businessName = clean(body.businessName,120);
  if (route === 'POST /api/auth/register' || route === 'POST /api/auth/login') {
    const key = 'users/' + hash(email);
    const password = typeof body.password === 'string' ? body.password : '';
    const register = pathname.endsWith('/register');
    let account;
    if (register) {
      const accountType = body.accountType === 'business' ? 'business' : 'private';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || name.length < 2 || phone.length < 5 || password.length < 8 || (accountType === 'business' && !businessName))
        return fail(400,'invalid_registration','Kontrollo emrin, email-in, telefonin dhe fjalëkalimin.');
      const passwordSalt = randomBytes(16).toString('hex');
      const passwordHash = (await derive(password,passwordSalt,64)).toString('hex');
      account = {id:randomUUID(),name,email,phone,accountType,businessName:accountType === 'business' ? businessName : '',passwordSalt,passwordHash,createdAt:Date.now(),devices:[]};
      const result = await store.setJSON(key,account,{onlyIfNew:true});
      if (!result.modified) return fail(409,'email_exists','Ky email ka një llogari. Hyr në llogari.');
    } else {
      account = await read(key);
      if (!account && body.challengeId === undefined) await derive(password,'missing',64);
      const check = await codes.authorize(store,account,body,null,value=>checkPassword(account,value));
      if (check) return reply(check.status,check.data);
    }
    return signIn(account,key,register ? 201 : 200);
  }
  const session = sessionKey && await read(sessionKey);
  if (session && session.expires <= Date.now()) await store.delete(sessionKey);
  const writingProfile = route === 'PATCH /api/auth/profile' || route === 'POST /api/auth/2fa';
  const active = session && session.expires > Date.now();
  const snapshot = active && writingProfile && await store.getWithMetadata(session.key,{type:'json'});
  const account = active && (writingProfile ? snapshot?.data : await read(session.key));
  const user = account && !account.blocked && account.factorVersion === session.factorVersion ? account : null;
  if (route === 'GET /api/session' || route === 'GET /api/auth/me') {
    if (user) user.username = await usernameFor(store,session.key,user);
    return reply(200,{user:user ? safe(user) : null});
  }
  if (route === 'GET /api/story-package') return reply(200,{tier:null});
  if (['GET /api/stories','GET /api/story-photo','POST /api/stories','POST /api/stories/delete'].includes(route))
    return storyRoute({route,store,user,body,url:new URL(req.url),reply,fail});
  if (!user) return fail(401,'not_signed_in');
  if (route === 'POST /api/auth/2fa') {
    const check = await codes.authorize(store,user,body,sessionKey,value=>checkPassword(user,value));
    if (check) return reply(check.status,check.data);
    if (!(await read(sessionKey))) return fail(401,'not_signed_in');
    user.twoFactor = body.enabled;
    user.factorVersion = randomUUID();
    const result = await store.setJSON(session.key,user,{onlyIfMatch:snapshot.etag});
    if (!result.modified) return fail(409,'account_changed','Llogaria ka ndryshuar. Provo përsëri.');
    await store.delete(sessionKey);
    return signIn(user,session.key);
  }
  const collect = route === 'POST /api/rewards/collect';
  if (collect || route === 'GET /api/rewards/visit' || route === 'POST /api/rewards/visit') {
    const key = 'rewards/' + user.id;
    for (let attempt = 0; attempt < 3; attempt++) {
      const old = await store.getWithMetadata(key,{type:'json'});
      const award = rewards.visit(old?.data,Date.now(),collect);
      if (!award.result.credited || (await store.setJSON(key,award.state,old ? {onlyIfMatch:old.etag} : {onlyIfNew:true})).modified)
        return reply(200,{...award.result,accountId:user.id});
    }
    return fail(503,'retry');
  }
  if (route === 'PATCH /api/auth/profile') {
    if (email !== user.email || name.length < 2 || phone.length < 5 || (user.accountType === 'business' && !businessName)) return fail(400,'invalid_profile');
    user.username = await usernameFor(store,session.key,user);
    Object.assign(user,{name,phone,businessName});
    for (const field of profileFields) if (Object.hasOwn(body,field)) user[field] = body[field];
    // A delayed profile sync must not undo a simultaneous 2FA change.
    const result = await store.setJSON(session.key,user,{onlyIfMatch:snapshot.etag});
    if (!result.modified) return fail(409,'account_changed','Rifresko profilin dhe provo përsëri.');
    return reply(200,{user:safe(user)});
  }
  const dataKey = 'private/' + user.id;
  if (route === 'GET /api/account-data') return reply(200,{data:await read(dataKey) || {}});
  if (route === 'PUT /api/account-data' && body.data && typeof body.data === 'object') {
    await store.setJSON(dataKey,body.data);
    return reply(200,{ok:true});
  }
  return fail(405,'method_not_allowed');
}
