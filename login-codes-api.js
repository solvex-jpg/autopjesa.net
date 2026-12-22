'use strict';

// Only the server creates, delivers and consumes sign-in challenges.
// One active challenge per account. Neither the code nor the proof token
// is stored in the account, a log, a URL or the browser's persistent storage.
const { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { isAbsolute } = require('node:path');
const ttl = 5 * 60_000;
const cooldown = 60_000;
const windowMs = 15 * 60_000;
const limit = 5;
const digest = value => createHash('sha256').update(value).digest('hex');
const failure = (status, error, message) => ({ status, data: { error, message } });
const expired = () => failure(401, 'expired_challenge', 'Kodi ka skaduar ose është përdorur. Kthehu dhe provo përsëri.');
const unavailable = () => failure(503, 'delivery_unavailable', 'Kodi nuk mund të dërgohet tani. Provo përsëri më vonë.');
const busy = () => failure(409, 'challenge_changed', 'Kërkesa ka ndryshuar. Përdor kodin më të fundit.');
const limited = () => failure(429, 'too_many_attempts', 'Ke arritur kufirin e provave. Provo përsëri pas 15 minutash.');
const actions = {
  login: 'hyrjen në llogari',
  enable: 'aktivizimin e verifikimit me dy hapa',
  disable: 'çaktivizimin e verifikimit me dy hapa'
};

// A private file outside the web root can provide the credential on a VPS.
// Never fall back to a different key if a configured file becomes unavailable.
function deliveryKey() {
  const path = process.env.BREVO_API_KEY_FILE;
  if (!path) return process.env.BREVO_API_KEY?.trim();
  if (!isAbsolute(path)) return;
  try { return readFileSync(path, 'utf8').trim(); }
  catch { return; }
}

async function send(email, code, action, key) {
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
    headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Autopjesa.net', email: 'noreply@autopjesa.net' },
      to: [{ email }], subject: 'Autopjesa.net — Kodi për ' + actions[action],
      textContent: 'Kodi për ' + actions[action] + ' është ' + code +
        '.\n\nKodi vlen për 5 minuta dhe mund të përdoret vetëm një herë. Mos ia jep askujt.' +
        '\n\nNëse nuk e kërkove këtë kod, mos e përdor. Kontrollo sigurinë e llogarisë tënde.\nAutopjesa.net'
    })
  });
  if (response.status !== 201 || !(await response.json()).messageId) throw new Error('delivery_failed');
}

// Single-process Node backend. A restart intentionally expires outstanding codes.
// Netlify uses the same interface with strongly consistent reads and conditional writes.
function memoryStore() {
  const entries = new Map();
  let revision = 0;
  return {
    getWithMetadata(key) { return entries.get(key); },
    setJSON(key, data, conditions) {
      const old = entries.get(key);
      if (conditions.onlyIfNew ? old : (!old || old.etag !== conditions.onlyIfMatch)) return {modified:false};
      if (!old && entries.size >= 10000) {
        for (const [k, entry] of entries) if (entry.data.resetAt <= Date.now() && !(entry.data.until > Date.now())) entries.delete(k);
        if (entries.size >= 10000) return {modified:false};
      }
      entries.set(key, { data, etag: String(++revision) });
      return {modified:true};
    }
  };
}

// The caller has verified the password on the first request. Further requests
// must present the random token bound to that proof and the same account state.
async function step(store, account, action, body, binding = '') {
  const email = account.email;
  if (!Object.hasOwn(actions, action) || email.length > 254 || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)) {
    return failure(400,'invalid_address','Kontrollo adresën e emailit.');
  }
  const key = 'login-codes/' + digest(email);
  const scope = digest(JSON.stringify([action, account.id, email, account.passwordHash, account.factorVersion, binding]));
  const old = await store.getWithMetadata(key, { type: 'json' });
  const now = Date.now();
  const state = old?.data || {};
  const window = state.resetAt > now ? { resetAt:state.resetAt, sent:state.sent, failed:state.failed }
    : { resetAt:now + windowMs, sent:0, failed:0 };
  const save = async data => (await store.setJSON(key, data, old ? {onlyIfMatch:old.etag} : {onlyIfNew:true})).modified;
  const token = body.challengeId;
  // Key the short code with a random 256-bit proof kept only by this browser.
  // A stored record alone is insufficient to enumerate the six-digit code.
  const tag = (proof, code) => createHmac('sha256', proof).update(scope).update(code).digest('hex');
  if (token !== undefined) {
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token) || state.proof !== digest(token)
        || state.scope !== scope || state.until <= now) return expired();
    if (state.tries >= limit || window.failed >= limit) return limited();
    if (body.resend !== true) {
      const code = body.code;
      if (typeof code !== 'string' || !/^[0-9]{6}$/.test(code)
          || !timingSafeEqual(Buffer.from(state.tag, 'hex'), Buffer.from(tag(token, code), 'hex'))) {
        const tries = state.tries + 1;
        if (!await save({...state, ...window, tries, failed:window.failed+1})) return busy();
        return tries >= limit || window.failed+1 >= limit ? limited()
          : failure(401, 'wrong_code', 'Kodi nuk është i saktë. Provo përsëri.');
      }
      // Consume before creating a session. Concurrent requests cannot both win.
      if (!await save({...window, failed:0})) return busy();
      return null;
    }
  } else if (body.resend || body.code !== undefined) return expired();
  const apiKey = deliveryKey();
  if (!apiKey) return unavailable();
  if (window.failed >= limit || window.sent >= limit) return limited();
  if (state.sentAt + cooldown > now) {
    const seconds = Math.ceil((state.sentAt + cooldown - now)/1000);
    return failure(429, 'send_cooldown', 'Prit edhe ' + seconds + ' sekonda për një kod të ri.');
  }
  const proof = randomBytes(32).toString('hex');
  const code = String(randomInt(1000000)).padStart(6, '0');
  const next = {...window, sent:window.sent+1, sentAt:now, scope, proof:digest(proof),
    tag:tag(proof, code), until:now+ttl, tries:token ? state.tries : 0};
  if (!await save(next)) return busy();
  try { await send(email, code, action, apiKey); }
  catch {
    // A failed resend must not invalidate a previously delivered code.
    const current = await store.getWithMetadata(key,{type:'json'});
    if (current?.data.proof === next.proof) {
      await store.setJSON(key, {...state, ...window, sent:next.sent, sentAt:now}, {onlyIfMatch:current.etag});
    }
    return unavailable();
  }
  return {status:202, data:{verificationRequired:true, challengeId:proof, expiresIn:ttl/1000, retryAfter:cooldown/1000}};
}

// A null sessionKey means sign-in. A change in settings is bound to the
// authenticated session, requires a fresh password and verifies the inbox first.
async function authorize(store, account, body, sessionKey, matchesPassword) {
  const denied = () => failure(401, 'invalid_credentials', 'Email-i ose fjalëkalimi nuk është i saktë.');
  if (!account || account.blocked) return denied();
  const settings = sessionKey !== null;
  if (settings && (!sessionKey || typeof body.enabled !== 'boolean' || body.enabled === !!account.twoFactor ||
      (body.email !== undefined && body.email !== account.email)))
    return failure(409, 'invalid_change', 'Rifresko cilësimet e llogarisë.');
  if (body.challengeId === undefined) {
    if (typeof body.password !== 'string' || !await matchesPassword(body.password)) return denied();
    if (!settings && !account.twoFactor) return null;
  } else if (!settings && !account.twoFactor) return expired();
  const action = settings ? (body.enabled ? 'enable' : 'disable') : 'login';
  return step(store, account, action, body, sessionKey || '');
}

module.exports = { authorize, memoryStore };
