'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { isDeepStrictEqual } = require('node:util');
const { handleOffers, consumeOffer } = require('./offers-api');
const { handleInsights, migrateInsights } = require('./insights-api');
const { handlePricing, recordPricing, prunePricing } = require('./pricing-api');
const { handleSearches, notifySearchMatches } = require('./saved-searches-api');

const ROOT = __dirname;
const DATA_FILE = path.join(ROOT, 'data', 'payments.json');
const ACCOUNT_FILE = path.join(ROOT, 'data', 'accounts.json');
const APP_STATE_FILE = path.join(ROOT, 'data', 'app-state.json');
const SESSION_FILE = path.join(ROOT, 'data', 'sessions.json');
const sessions = new Map();
const loginCodes=require('./login-code-api');
const codeStore=loginCodes.memoryStore();
const ACCOUNT_DATA_KEYS = new Set(['autopjese-chats-v1', 'autopjese-appointments-v1', 'autopjese-cart-v1', 'autopjese-orders-v1', 'autopjese-business-promotion-requests', 'autopjese-promotion-requests']);
loadEnvFile();
const PORT = Number(process.env.PORT) || 8787;
const HOST = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
const PRICE_EUR = {
  banner:{7:14.99}, vip:{7:34.99},
  plus: { 7: 6.99, 14: 10.99, 21: 15.49, 30: 19.99 },
  premium: { 7: 17.99, 14: 29.99, 21: 39.99, 30: 49.99 },
  elite: { 7: 34.99, 14: 59.99, 21: 79.99, 30: 99.99 },
};
const POST_LIMIT = { banner:0, vip:0, plus: 30, premium: 50, elite: 100 };

function loadEnvFile() {
  try {
    for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (match && !Object.hasOwn(process.env, match[1])) {
        process.env[match[1]] = match[2].replace(/^(["'])(.*)\1$/, '$2');
      }
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

function readOrders() {
  try {
    const value = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    return Array.isArray(value) ? value : [];
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

function writeOrders(orders) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  const temporary = `${DATA_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(orders, null, 2), { mode: 0o600 });
  fs.renameSync(temporary, DATA_FILE);
}

const usernames = require('./usernames-api');
function readAccounts() {
  try {
    const value = JSON.parse(fs.readFileSync(ACCOUNT_FILE, 'utf8'));
    if (Array.isArray(value) && usernames.assign(value)) writeAccounts(value);
    return Array.isArray(value) ? value : [];
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

function writeAccounts(accounts) {
  fs.mkdirSync(path.dirname(ACCOUNT_FILE), { recursive: true });
  const temporary = `${ACCOUNT_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(accounts, null, 2), { mode: 0o600 });
  fs.renameSync(temporary, ACCOUNT_FILE);
}

function publicAccount(account) {
  const { passwordSalt, passwordHash, invitedBy, ...safeAccount } = account;
  return {...safeAccount,twoFactor:true};
}

function sessionKey(request) {
  const raw=String(request.headers.cookie||'').split(';').map(k=>k.trim()).find(k=>k.startsWith('autopjese_session='));
  return crypto.createHash('sha256').update(raw?.slice('autopjese_session='.length)||'').digest('hex');
}

function sessionCookie(request) {
  const token = String(request.headers.cookie || '').split(';').map(part => part.trim()).find(part => part.startsWith('autopjese_session='))?.slice('autopjese_session='.length);
  if (!token) return null;
  const key = crypto.createHash('sha256').update(token).digest('hex'), session = sessions.get(key);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) { sessions.delete(key); writeSessions(); return null; }
  return session.email;
}

// A browser marker never grants access or replaces the login challenge.
function startSession(response, account, request, registration=false) {
  const token = crypto.randomBytes(32).toString('base64url');
  sessions.set(crypto.createHash('sha256').update(token).digest('hex'), { id:crypto.randomUUID(), label:loginCodes.deviceName(request.headers['user-agent']), started:Date.now(), email: account.email, expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000 });
  writeSessions();
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  const name='ap_browser_'+crypto.createHash('sha256').update(account.id).digest('hex').slice(0,16);
  const marker=String(request.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1)||'';
  const sign=value=>crypto.createHmac('sha256',account.passwordHash).update('browser:'+account.email+':'+value).digest('hex');
  const [nonce,until,proof]=marker.split('.');
  const known=/^[a-f0-9]{32}$/.test(nonce)&&Number(until)>Date.now()&&safeEqual(sign(nonce+'.'+until),proof);
  const value=crypto.randomBytes(16).toString('hex')+'.'+(Date.now()+180*86400000);
  const attrs='; HttpOnly; SameSite=Lax; Path=/'+secure;
  response.setHeader('set-cookie', [
    'autopjese_session='+token+attrs+'; Max-Age=2592000',
    name+'='+value+'.'+sign(value)+attrs+'; Max-Age=15552000'
  ]);
  if(!registration&&!known)loginCodes.notifyDevice(account.email,request.headers['user-agent'])
    .catch(()=>console.warn('Could not deliver new browser alert'));

}

function writeSessions() {
  fs.mkdirSync(path.dirname(SESSION_FILE), { recursive: true });
  const temporary = `${SESSION_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(Object.fromEntries(sessions)), { mode: 0o600 });
  fs.renameSync(temporary, SESSION_FILE);
}

try {
  const savedSessions = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
  for (const [key, value] of Object.entries(savedSessions)) if (value?.email && Number(value.expiresAt) > Date.now()) sessions.set(key, value);
  if (Object.keys(savedSessions).length !== sessions.size) writeSessions();
} catch (error) {
  if (error.code !== 'ENOENT') console.error('Could not load persisted sessions:', error.message);
}

function passwordHash(password, salt) {
  return crypto.pbkdf2Sync(String(password), salt, 210000, 32, 'sha256').toString('hex');
}

function readAppState() {
  try {
    const state = JSON.parse(fs.readFileSync(APP_STATE_FILE, 'utf8'));
    state.wantedRequests ||= []; state.sellerRatings ||= []; state.listingReports ||= []; state.sellerVerifications ||= [];
    for (const key of ['stories','storyConversations','storyMessages','sellerFollows','listingWatches','notifications','servicebookVehicles','servicebookEntries']) state[key] ||= [];
    state.vehiclePreferences ||= {};
    return push.watch(state);
  }
  catch (error) {
    if (error.code === 'ENOENT') return { listings: [], wantedRequests: [], accounts: {}, sellerRatings: [], listingReports: [], sellerVerifications: [], stories: [], storyConversations: [], storyMessages: [], sellerFollows: [], listingWatches: [], notifications: [], servicebookVehicles: [], servicebookEntries: [], vehiclePreferences: {} };
    throw error;
  }
}

const {validatedImageData} = require('./image-api');

function activeStoryPackage(email, now = Date.now()) {
  return readOrders().filter(order => order.sellerEmail === email && order.status === 'paid' && ['premium','elite'].includes(order.plan))
    .map(order => ({ order, expiresAt: Number(order.paidAt || order.createdAt) + Number(order.durationDays || 0) * 86400000 }))
    .filter(item => item.expiresAt > now).sort((a,b) => b.expiresAt - a.expiresAt)[0] || null;
}

function accountDisplayName(email) {
  const account = readAccounts().find(item => item.email === email);
  return account?.businessName || account?.name || 'Shitës';
}

const allTopics = { listing: true, story: true, discount: true, sale: true };
const legacyTopics = { listing: true, story: false, discount: true, sale: false };

function subscriptionTopics(follow) {
  return follow ? follow.topics || legacyTopics : allTopics;
}

function notifySubscribers(state, sellerEmail, event, { includeWatchers = false, manual = false, excluded = [] } = {}) {
  const recipients = new Set();
  for (const follow of state.sellerFollows) {
    if (follow.sellerEmail !== sellerEmail) continue;
    if (subscriptionTopics(follow)[event.type] || (!follow.topics && event.type === 'update')) recipients.add(follow.userEmail);
  }
  if (includeWatchers) {
    for (const watch of state.listingWatches) {
      if (watch.listingId === event.listing_id) recipients.add(watch.userEmail);
    }
  }
  if(event.type==='discount')for(const row of state.favoriteAlerts||[]){
    if(row.listingId===event.listing_id && row.sellerEmail===sellerEmail) recipients.add(row.userEmail);
  }
  recipients.delete(sellerEmail);
  for (const email of excluded) recipients.delete(email);
  const created = Date.now();
  const total = recipients.size;
  if (manual) {
    for (const notice of state.notifications) {
      if (notice.sellerEmail === sellerEmail && notice.listing_id === event.listing_id &&
          notice.type === event.type && notice.created > created - 3600000) recipients.delete(notice.userEmail);
    }
  }
  for (const userEmail of recipients) {
    state.notifications.push({ id: crypto.randomUUID(), userEmail, sellerEmail, ...event, created, read: false });
  }
  return { sent: recipients.size, skipped: total - recipients.size };
}

function listingEvent(listing, type, oldPrice) {
  const name = accountDisplayName(listing.email);
  const price = Number(listing.price).toFixed(2) + ' €';
  const messages = {
    listing: `${name} publikoi një pjesë: ${listing.title}`,
    update: `${name} përditësoi pjesën: ${listing.title}`,
    discount: `${name} uli çmimin për ${listing.title} nga ${Number(oldPrice).toFixed(2)} € në ${price}.`,
    sale: `${name} ofron për shitje: ${listing.title} · ${price}`
  };
  return { type, listing_id: listing.id, title: listing.title, message: messages[type] };
}

function createListingNotifications(state, listing, previous, excluded) {
  const wasActive = previous && previous.status !== 'sold';
  const oldPrice = Number(previous?.price), price = Number(listing.price);
  const discounted = wasActive && Number.isFinite(oldPrice) && Number.isFinite(price) && price >= 0 && price < oldPrice;
  if (wasActive && oldPrice === price) {
    if (previous.discountFrom) listing.discountFrom = previous.discountFrom;
    const changed = Object.keys({ ...listing, ...previous }).some(key =>
      !['promotion', 'updatedAt'].includes(key) && !isDeepStrictEqual(listing[key], previous[key]));
    if (!changed) return;
  }
  if (listing.status === 'sold') return;
  if (discounted) listing.discountFrom = oldPrice;
  const type = !wasActive ? 'listing' : discounted ? 'discount' : 'update';
  notifySubscribers(state, listing.email, listingEvent(listing, type, oldPrice), { includeWatchers: Boolean(previous), excluded });
}

function announceListing(state, email, body, response) {
  const { listingId, type } = body;
  if (!['listing', 'discount', 'sale'].includes(type)) return json(response, 400, { error: 'Zgjidh llojin e njoftimit.' });
  const listing = state.listings.find(item => item.id === listingId && item.email === email && item.status !== 'sold');
  if (!listing) return json(response, 404, { error: 'Nuk u gjet një postim aktiv i yti.' });
  if (Number(listing.quantity ?? 1) <= 0) return json(response, 400, { error: 'Kjo pjesë nuk ka stok.' });
  if (type === 'discount' && !(listing.discountFrom > Number(listing.price))) {
    return json(response, 400, { error: 'Ule çmimin te postimi para se të njoftosh për zbritje.' });
  }
  const now = Date.now();
  state.announcements = (state.announcements || []).filter(item => item.created > now - 86400000);
  const recent = state.announcements.filter(item => item.sellerEmail === email);
  if (recent.some(item => item.listingId === listingId && item.type === type)) {
    return json(response, 429, { error: 'Këtë njoftim mund ta dërgosh vetëm një herë në 24 orë.' });
  }
  if (recent.filter(item => item.created > now - 3600000).length >= 10) {
    return json(response, 429, { error: 'Ke arritur kufirin prej 10 njoftimesh në orë.' });
  }
  const event = listingEvent(listing, type, listing.discountFrom);
  const result = notifySubscribers(state, email, event, { manual: true });
  if (result.sent) {
    state.announcements.push({ sellerEmail: email, listingId, type, created: now });
    writeAppState(state);
  }
  return json(response, 200, result);
}

function notificationPreferences(state, email, params, save, response) {
  const { listingId, storyId, subscriptionId, watchPart, followSeller, topics } = params;
  if ([listingId, storyId, subscriptionId].filter(Boolean).length > 1) return json(response, 400, { error: 'Zgjidh një abonim të vetëm.' });
  const subscription = subscriptionId && state.sellerFollows.find(item => item.userEmail === email && item.subscriptionId === subscriptionId);
  if (subscriptionId && !subscription) return json(response, 404, { error: 'Abonimi nuk u gjet.' });
  const listing = listingId && state.listings.find(item => item.id === listingId);
  if (listingId && !listing) return json(response, 404, { error: 'Postimi nuk u gjet.' });
  const story = storyId && state.stories.find(item => item.id === storyId && item.expiresAt > Date.now());
  if (storyId && !story) return json(response, 404, { error: 'Story nuk është më e disponueshme.' });
  const sellerEmail = subscription?.sellerEmail || story?.sellerEmail || listing?.email || String(params.sellerEmail || '').trim().toLowerCase();
  const isSeller = item => item.userEmail === email && item.sellerEmail === sellerEmail;
  const isWatched = item => item.userEmail === email && item.listingId === listingId;
  let follow = state.sellerFollows.find(isSeller);
  if (!sellerEmail || (!listing && !follow && !readAccounts().some(account => account.email === sellerEmail))) {
    return json(response, 404, { error: 'Shitësi nuk u gjet.' });
  }
  const own = sellerEmail === email;
  if (save) {
    if (own) return json(response, 400, { error: 'Nuk mund të abonohesh te vetja.' });
    if ((watchPart !== undefined && (!listing || typeof watchPart !== 'boolean')) ||
        (followSeller === undefined && watchPart === undefined) ||
        (followSeller !== undefined && typeof followSeller !== 'boolean')) {
      return json(response, 400, { error: 'Zgjidh njoftimet që dëshiron.' });
    }
    if (followSeller !== undefined) {
      const selected = topics === undefined ? subscriptionTopics(follow) : topics;
      const keys = Object.keys(allTopics);
      if (followSeller && (!selected || keys.some(key => typeof selected[key] !== 'boolean') || !keys.some(key => selected[key]))) {
        return json(response, 400, { error: 'Zgjidh të paktën një lloj njoftimi ose anulo abonimin.' });
      }
      state.sellerFollows = state.sellerFollows.filter(item => !isSeller(item));
      follow = followSeller ? {
        subscriptionId: follow?.subscriptionId || crypto.randomUUID(), userEmail: email, sellerEmail,
        topics: Object.fromEntries(keys.map(key => [key, selected[key]]))
      } : null;
      if (follow) state.sellerFollows.push(follow);
    }
    if (watchPart !== undefined) {
      state.listingWatches = state.listingWatches.filter(item => !isWatched(item));
      if (watchPart) state.listingWatches.push({ userEmail: email, listingId });
    }
    writeAppState(state);
  }
  return json(response, 200, { subscriptionId: follow?.subscriptionId, followSeller: Boolean(follow), topics: subscriptionTopics(follow), watchPart: state.listingWatches.some(isWatched), own });
}

function activeListingPromotion(state, listingId, now = Date.now()) {
  const promotion = (state.listingPromotions || []).find(item => item.listingId === listingId);
  if (!promotion || promotion.status !== 'paid' || Number(promotion.startsAt) > now || Number(promotion.expiresAt) <= now) return null;
  return { status: 'paid', startsAt: promotion.startsAt, expiresAt: promotion.expiresAt };
}

function writeAppState(state) {
  fs.mkdirSync(path.dirname(APP_STATE_FILE), { recursive: true });
  const temporary = `${APP_STATE_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(state), { mode: 0o600 });
  fs.renameSync(temporary, APP_STATE_FILE);
  push.dispatch(state, readAppState, writeAppState, sessions);
}

function json(response, status, body) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  response.end(JSON.stringify(body));
}

function readBody(request, maxBytes = 8192) {
  return new Promise((resolve, reject) => {
    let body = '';
    let tooLarge = false;
    request.on('data', chunk => {
      if (tooLarge) return;
      body += chunk;
      if (Buffer.byteLength(body) > maxBytes) {
        tooLarge = true;
        reject(Object.assign(new Error('Request too large'), { statusCode: 413 }));
      }
    });
    request.on('end', () => {
      if (tooLarge) return;
      try { resolve(JSON.parse(body || '{}')); }
      catch { reject(Object.assign(new Error('Invalid JSON'), { statusCode: 400 })); }
    });
    request.on('error', reject);
  });
}

function payseraConfigured() {
  return Boolean(process.env.PAYSERA_PROJECT_ID && process.env.PAYSERA_PROJECT_PASSWORD && process.env.PAYMENT_PUBLIC_URL);
}

function paymentSetupStatus() {
  const missing = [];
  if (!process.env.PAYSERA_PROJECT_ID) missing.push('PAYSERA_PROJECT_ID');
  if (!process.env.PAYSERA_PROJECT_PASSWORD) missing.push('PAYSERA_PROJECT_PASSWORD');
  if (!process.env.PAYMENT_PUBLIC_URL) missing.push('PAYMENT_PUBLIC_URL');
  return { configured: missing.length === 0, mode: process.env.PAYMENT_TEST === '1' ? 'test' : 'live', missing };
}

function publicBaseUrl() {
  const base = new URL(process.env.PAYMENT_PUBLIC_URL);
  if (base.protocol !== 'https:' && !(process.env.PAYMENT_TEST === '1' && ['localhost', '127.0.0.1'].includes(base.hostname))) {
    throw new Error('PAYMENT_PUBLIC_URL must use HTTPS.');
  }
  return base.origin;
}

function createPayseraUrl(order, baseUrl) {
  const parameters = {
    projectid: process.env.PAYSERA_PROJECT_ID,
    orderid: order.id,
    accepturl: `${baseUrl}/?paymentResult=success&orderId=${encodeURIComponent(order.id)}&token=${encodeURIComponent(order.clientToken)}`,
    cancelurl: `${baseUrl}/?paymentResult=cancel&orderId=${encodeURIComponent(order.id)}&token=${encodeURIComponent(order.clientToken)}`,
    callbackurl: `${baseUrl}/api/paysera/callback`,
    version: '1.8',
    amount: String(order.amountCents),
    currency: 'EUR',
    payment: 'card',
    country: 'XK',
    lang: 'ALB',
    paytext: `AUTOPJESA ${order.plan.toUpperCase()} promotion [order_nr]`,
    p_email: order.sellerEmail,
  };
  if (process.env.PAYMENT_TEST === '1') parameters.test = '1';
  const encoded = Buffer.from(new URLSearchParams(parameters).toString(), 'utf8').toString('base64').replace(/\//g, '_').replace(/\+/g, '-');
  const sign = crypto.createHash('md5').update(encoded + process.env.PAYSERA_PROJECT_PASSWORD).digest('hex');
  return `https://www.paysera.com/pay/?${new URLSearchParams({ data: encoded, sign })}`;
}

function safeEqual(a, b) {
  const first = Buffer.from(String(a || ''), 'utf8');
  const second = Buffer.from(String(b || ''), 'utf8');
  return first.length === second.length && crypto.timingSafeEqual(first, second);
}

function decodePayseraData(encoded) {
  const normalized = String(encoded).replace(/_/g, '/').replace(/-/g, '+');
  return new URLSearchParams(Buffer.from(normalized, 'base64').toString('utf8'));
}

async function handleCallback(request, response, url) {
  if (!payseraConfigured()) return json(response, 503, { error: 'payment_not_configured' });
  let params = url.searchParams;
  if (request.method === 'POST') {
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
      size += chunk.length;
      if (size > 8192) return json(response, 413, { error: 'request_too_large' });
      chunks.push(chunk);
    }
    const raw = Buffer.concat(chunks).toString('utf8');
    if (String(request.headers['content-type'] || '').includes('application/json')) {
      try { params = new URLSearchParams(JSON.parse(raw)); }
      catch { return json(response, 400, { error: 'invalid_callback' }); }
    } else {
      params = new URLSearchParams(raw);
    }
  }
  const data = params.get('data'), signature = params.get('ss1') || params.get('sign');
  if (!data || !signature) return json(response, 400, { error: 'missing_signature' });
  const expected = crypto.createHash('md5').update(data + process.env.PAYSERA_PROJECT_PASSWORD).digest('hex');
  if (!safeEqual(signature.toLowerCase(), expected.toLowerCase())) return json(response, 400, { error: 'invalid_signature' });

  let callback;
  try { callback = decodePayseraData(data); }
  catch { return json(response, 400, { error: 'invalid_callback_data' }); }
  if (callback.get('projectid') !== String(process.env.PAYSERA_PROJECT_ID)) return json(response, 400, { error: 'wrong_project' });
  const orders = readOrders();
  const order = orders.find(item => item.id === callback.get('orderid'));
  if (!order) return json(response, 404, { error: 'order_not_found' });
  const paidAmount = callback.get('payamount') || callback.get('amount');
  const paidCurrency = callback.get('paycurrency') || callback.get('currency');
  if (paidAmount !== String(order.amountCents) || paidCurrency !== 'EUR') return json(response, 400, { error: 'amount_mismatch' });
  const status = callback.get('status');
  order.gatewayStatus = status;
  order.callbackReceivedAt = Date.now();
  if (status === '1' || status === '3') {
    order.status = 'paid';
    order.paidAt ||= Date.now();
  } else if (order.status !== 'paid') {
    order.status = status === '0' ? 'not_paid' : 'pending';
  }
  writeOrders(orders);
  response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
  response.end('OK');
}

const { handleBuyerTools, availableStock, consumeReservation, allowsInventoryChange, matchWanted } = require('./buyer-tools-api');
const sellerTools = require('./seller-tools-api');
const { handleMedia, migrateMedia, addOrderChats } = require('./media-tools-api');
const { containsProfanity } = require('./assets/content-policy');
const push = require('./push-api');
const {visit,rankStories} = require('./rewards-api');
const events = require('./events-api');
const garage=require('./garage-api');
const club=require('./club-api');
function logoutAll(email){
  for (const [key,session] of sessions) if(session.email===email)sessions.delete(key);
  writeSessions();
}
const marketplaceRoutes = new Map([
  ['club',club.handle],
  ['events',events.handle],
  ['seller-tools', sellerTools.handle], ['wanted', handleBuyerTools], ['media-tools', handleMedia], ['push', push.handle],
  ['buyer-tools', handleBuyerTools],
  ['offers', handleOffers], ['pricing', handlePricing],
  ['insights', handleInsights], ['saved-searches', handleSearches]
]);

async function handleApi(request, response, url) {
  const collect = url.pathname === '/api/rewards/collect' && request.method === 'POST';
  if (collect || (url.pathname === '/api/rewards/visit' && ['POST','GET'].includes(request.method))) {
    if (collect && (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] || '') ||
        request.headers['sec-fetch-site'] === 'cross-site')) return json(response,403,{error:'invalid_request'});
    const email = sessionCookie(request);
    const account = email && readAccounts().find(a => a.email === email);
    if (!account) return json(response,401,{error:'not_signed_in'});
    const state = readAppState();
    state.rewards ||= {};
    const award = visit(state.rewards[account.id],Date.now(),collect);
    if (award.result.credited) {
      state.rewards[account.id] = award.state;
      writeAppState(state);
    }
    return json(response,200,{...award.result,accountId:account.id});
  }
  const section = url.pathname.split('/')[2];
  const handleSection = marketplaceRoutes.get(section);
  if (handleSection) {
    const email = sessionCookie(request);
    if (!email && (['offers','saved-searches','buyer-tools','push'].includes(section) || request.method !== 'GET')) {
      return json(response, 401, { error: 'Hyr në llogari për të vazhduar.' });
    }
    let body = {};
    if (request.method !== 'GET') {
      const sizes = {club:700000,'media-tools': 10 * 1024 * 1024, 'seller-tools': 1024 * 1024, wanted: 256 * 1024 };
      try { body = await readBody(request, sizes[section] || 8192); }
      catch (error) { return json(response, error.statusCode || 400, { error: 'Kërkesë e pavlefshme.' }); }
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return json(response, 400, { error: 'Kërkesë e pavlefshme.' });
      }
    }
    const state = readAppState();
    return handleSection({ request, response, url, state, email, body, json, writeAppState, accountDisplayName,
      readAccounts, readOrders, validatedImageData, recordPricing, notifySearchMatches, createListingNotifications,
      containsProfanity, matchWanted, availableStock, notifySubscribers, writeAccounts, logoutAll, stockAlert:sellerTools.alertStock });
  }
  if (url.pathname === '/api/health' && request.method === 'GET') {
    return json(response, 200, { ok: true, payments: paymentSetupStatus() });
  }

  if (url.pathname === '/api/session' && request.method === 'GET') {
    const email = sessionCookie(request), user = email && readAccounts().find(item => item.email === email);
    return json(response, 200, { user: user ? { name: user.name, email: user.email, phone: user.phone, accountType: user.accountType, businessName: user.businessName } : null });
  }

  if (url.pathname === '/api/story-package' && request.method === 'GET') {
    const email = sessionCookie(request), paid = email && activeStoryPackage(email), tier = paid?.order.plan === 'elite' ? 'highest' : paid ? 'middle' : null;
    return json(response, 200, { tier, highlightLimit: tier === 'middle' ? 10 : null, expiresAt: paid?.expiresAt || null });
  }

  if (url.pathname === '/api/stories' && request.method === 'GET') {
    const state = readAppState(), now = Date.now(), email = sessionCookie(request);
    state.stories = state.stories.filter(item => Number(item.expiresAt) > now);
    const boosts = new Map(readAccounts().map(a=>[a.email,state.rewards?.[a.id]?.boostUntil || 0]));
    const stories = state.stories.map(item => ({ id: item.id, caption: item.caption, photo: item.photo, created: item.created, expiresAt: item.expiresAt, highlight: Boolean(item.highlight), seller: item.sellerName, boostUntil: boosts.get(item.sellerEmail) || 0, own: item.sellerEmail === email }));
    return json(response, 200, { stories:rankStories(stories,now) });
  }

  if (url.pathname === '/api/stories' && request.method === 'POST') {
    const email = sessionCookie(request);
    if (!email) return json(response, 401, { error: 'Hyr në llogari për të publikuar story.' });
    let body;
    try { body = await readBody(request, 2 * 1024 * 1024); }
    catch (error) { return json(response, error.statusCode || 400, { error: 'invalid_story' }); }
    const photo = validatedImageData(body.photo), caption = String(body.caption || '').trim().slice(0, 300), highlight = body.highlight === true;
    if (!photo) return json(response, 400, { error: 'Fotografia duhet të jetë JPG, PNG ose WebP dhe deri në 1.5 MB.' });
    const state = readAppState(), now = Date.now();
    state.stories = state.stories.filter(item => Number(item.expiresAt) > now);
    const packageInfo = activeStoryPackage(email), tier = packageInfo?.order.plan === 'elite' ? 'highest' : packageInfo ? 'middle' : null;
    const activeStories = state.stories.filter(item => item.sellerEmail === email);
    if (highlight && !tier) return json(response, 403, { error: 'Highlight kërkon pakon Premium ose Elite aktive.' });
    if (highlight && tier === 'middle' && activeStories.filter(item => item.highlight).length >= 10) return json(response, 429, { error: 'Pakoja Premium lejon deri në 10 Highlight aktive.' });
    if (!highlight && tier !== 'highest' && activeStories.filter(item => !item.highlight).length >= 5) return json(response, 429, { error: 'Mund të kesh deri në 5 story aktive. Prit skadimin ose fshije njërën.' });
    const id = crypto.randomUUID(), account = readAccounts().find(item => item.email === email);
    state.stories.push({ id, sellerEmail: email, sellerName: account?.businessName || account?.name || 'Shitës', caption, photo, created: now, expiresAt: highlight ? packageInfo.expiresAt : now + 86400000, highlight });
    const sellerName = account?.businessName || account?.name || 'Shitës';
    notifySubscribers(state, email, { type: 'story', story_id: id, title: caption || 'Story', message: `${sellerName} publikoi një story${caption ? ': ' + caption : '.'}` });
    writeAppState(state);
    return json(response, 201, { id });
  }

  if (url.pathname === '/api/stories/delete' && request.method === 'POST') {
    const email = sessionCookie(request);
    if (!email) return json(response, 401, { error: 'Hyr në llogari për të fshirë story.' });
    let body;
    try { body = await readBody(request, 4096); }
    catch (error) { return json(response, error.statusCode || 400, { error: 'invalid_request' }); }
    const state = readAppState(), before = state.stories.length;
    state.stories = state.stories.filter(item => !(item.id === String(body.id || '') && item.sellerEmail === email));
    if (state.stories.length === before) return json(response, 404, { error: 'Story nuk u gjet.' });
    writeAppState(state);
    return json(response, 200, { deleted: true });
  }

  if (url.pathname === '/api/story-conversations' && request.method === 'GET') {
    const email = sessionCookie(request);
    if (!email) return json(response, 401, { error: 'Hyr në llogari për mesazhet e story-ve.' });
    const state = readAppState(), conversations = state.storyConversations.filter(item => item.buyerEmail === email || item.sellerEmail === email).map(item => {
      const last = state.storyMessages.filter(message => message.conversationId === item.id).sort((a,b) => b.created - a.created)[0];
      return { id: item.id, caption: item.caption, name: item.buyerEmail === email ? item.sellerName : item.buyerName, lastMessage: last?.text || '' };
    }).sort((a,b) => {
      const at = state.storyMessages.filter(message => message.conversationId === a.id).reduce((max,message)=>Math.max(max,message.created),0);
      const bt = state.storyMessages.filter(message => message.conversationId === b.id).reduce((max,message)=>Math.max(max,message.created),0);
      return bt-at;
    });
    return json(response, 200, { conversations });
  }

  if (url.pathname === '/api/story-messages' && request.method === 'GET') {
    const email = sessionCookie(request);
    if (!email) return json(response, 401, { error: 'Hyr në llogari për mesazhet e story-ve.' });
    const id = url.searchParams.get('conversation') || '', state = readAppState(), conversation = state.storyConversations.find(item => item.id === id && [item.buyerEmail,item.sellerEmail].includes(email));
    if (!conversation) return json(response, 404, { error: 'Biseda nuk u gjet.' });
    return json(response, 200, { messages: state.storyMessages.filter(item => item.conversationId === id).sort((a,b)=>a.created-b.created).map(item=>({ id:item.id, text:item.text, created:item.created, own:item.senderEmail===email })) });
  }

  if (url.pathname === '/api/story-messages' && request.method === 'POST') {
    const email = sessionCookie(request);
    if (!email) return json(response, 401, { error: 'Hyr në llogari për të dërguar mesazh.' });
    let body;
    try { body = await readBody(request, 8192); }
    catch (error) { return json(response, error.statusCode || 400, { error: 'invalid_request' }); }
    const textValue = String(body.text || '').trim(), now = Date.now();
    if (!textValue || textValue.length > 2000) return json(response, 400, { error: 'Mesazhi duhet të ketë 1–2000 karaktere.' });
    const state = readAppState(); let conversation = null;
    if (body.conversationId) conversation = state.storyConversations.find(item => item.id === body.conversationId && [item.buyerEmail,item.sellerEmail].includes(email));
    else {
      const story = state.stories.find(item => item.id === body.storyId && item.expiresAt > now);
      if (!story) return json(response, 404, { error: 'Story nuk është më e disponueshme.' });
      if (story.sellerEmail === email) return json(response, 400, { error: 'Nuk mund t’i shkruash vetes.' });
      conversation = state.storyConversations.find(item => item.storyId === story.id && item.buyerEmail === email);
      if (!conversation) {
        const buyer = readAccounts().find(item => item.email === email);
        conversation = { id: crypto.randomUUID(), storyId: story.id, buyerEmail: email, buyerName: buyer?.businessName || buyer?.name || 'Blerës', sellerEmail: story.sellerEmail, sellerName: story.sellerName, caption: story.caption, created: now };
        state.storyConversations.push(conversation);
      }
    }
    if (!conversation) return json(response, 404, { error: 'Biseda nuk u gjet.' });
    const minuteAgo = now - 60000;
    if (state.storyMessages.filter(item => item.senderEmail === email && item.created > minuteAgo).length >= 30) return json(response, 429, { error: 'Prit pak para se të dërgosh mesazhe të tjera.' });
    if (containsProfanity(textValue)) return json(response, 400, { error: 'Mesazhi përmban fjalë fyese.' });
    state.notifications.push({ id: crypto.randomUUID(), userEmail: conversation.sellerEmail === email ? conversation.buyerEmail : conversation.sellerEmail,
      type: 'message', conversation_id: conversation.id, message: 'Ke një mesazh të ri në bisedat e story-ve.', created: now, read: false });
    state.storyMessages.push({ id: crypto.randomUUID(), conversationId: conversation.id, senderEmail: email, text: textValue, created: now });
    writeAppState(state);
    return json(response, 201, { conversationId: conversation.id });
  }

  if (url.pathname === '/api/servicebook' && request.method === 'GET') {
    const email = sessionCookie(request);
    if (!email) return json(response, 401, { error: 'Hyr në llogari për të parë veturën dhe serviset e tua.' });
    const state = readAppState(), vehicles = state.servicebookVehicles.filter(item => item.ownerEmail === email).map(vehicle => ({ ...vehicle, services: state.servicebookEntries.filter(item => item.vehicleId === vehicle.id).sort((a,b)=>b.service_date.localeCompare(a.service_date)) }));
    return json(response, 200, { active: true, vehicles, selectedVehicleId: state.vehiclePreferences[email] || vehicles[0]?.id || null });
  }

  if (url.pathname.startsWith('/api/servicebook/') && request.method === 'POST') {
    const email = sessionCookie(request);
    if (!email) return json(response, 401, { error: 'Hyr në llogari për të ruajtur ditarin e servisit.' });
    let body;
    try { body = await readBody(request, 900000); }
    catch (error) { return json(response, error.statusCode || 400, { error: 'invalid_request' }); }
    const state = readAppState(), route = url.pathname.slice('/api/servicebook/'.length), asInt = (value,min=0,max=3000000)=>Number.isInteger(value)&&value>=min&&value<=max;
    if (route === 'vehicles') {
      const year = Number(body.year), mileage = Number(body.mileage), make = String(body.make || '').trim().slice(0,80), model = String(body.model || '').trim().slice(0,100);
      if (!make || !model || !asInt(year,1886,new Date().getFullYear()+1) || !asInt(mileage)) return json(response, 400, { error: 'Kontrollo markën, modelin, vitin dhe kilometrat.' });
      const vehicle = { id:crypto.randomUUID(), ownerEmail:email, make, model, year, mileage };
      state.servicebookVehicles.push(vehicle); state.vehiclePreferences[email]=vehicle.id; writeAppState(state);
      return json(response, 201, { id:vehicle.id });
    }
    const vehicle = state.servicebookVehicles.find(item => item.id === body.vehicleId && item.ownerEmail === email);
    if (!vehicle) return json(response, 404, { error: 'Vetura nuk u gjet.' });
    if (route === 'preference') { state.vehiclePreferences[email]=vehicle.id; writeAppState(state); return json(response,200,{saved:true}); }
    if (route === 'mileage') {
      const mileage=Number(body.mileage); if (!asInt(mileage,vehicle.mileage)) return json(response,400,{error:'Kilometrat nuk janë të vlefshëm.'});
      vehicle.mileage=mileage; writeAppState(state); return json(response,200,{saved:true});
    }
    if (route === 'services') {
      const serviceDate=String(body.serviceDate||''), mileage=Number(body.mileage), nextMileage=Number(body.nextMileage), type=String(body.serviceType||'oil');
      const day=Date.parse(serviceDate+'T00:00:00Z'), today=new Date(); today.setUTCHours(0,0,0,0);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(serviceDate)||!Number.isFinite(day)||day>today.getTime()||!asInt(mileage)||!asInt(nextMileage,1)||nextMileage<=mileage) return json(response,400,{error:'Kontrollo datën dhe kilometrat e servisit.'});
      if (!['oil','filters','brakes','tires','battery','fluids','repair','other'].includes(type)) return json(response,400,{error:'Zgjidh llojin e servisit.'});
      if (type==='oil'&&!String(body.oil||'').trim()) return json(response,400,{error:'Shkruaj vajin e përdorur.'});
      const filters=['oilFilter','airFilter','fuelFilter','cabinFilter'];
      if (filters.some(key=>typeof body[key]!=='boolean')) return json(response,400,{error:'Shëno po ose jo për secilin filtër.'});
      const entry={id:crypto.randomUUID(),vehicleId:vehicle.id,service_date:serviceDate,mileage,next_mileage:nextMileage,oil:String(body.oil||'').slice(0,160),oil_filter:body.oilFilter?1:0,air_filter:body.airFilter?1:0,fuel_filter:body.fuelFilter?1:0,cabin_filter:body.cabinFilter?1:0,notes:String(body.notes||'').slice(0,1000),service_type:type};
      entry.parts=String(body.parts||'').trim().slice(0,160);
      entry.reminder=body.reminder===true;
      entry.dueDate=String(body.dueDate||'');
      if(entry.dueDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(entry.dueDate)||!Number.isFinite(Date.parse(entry.dueDate))||entry.dueDate<=serviceDate))return json(response,400,{error:'Kontrollo datën e servisit të ardhshëm.'});
      if(body.invoice){
        entry.invoice=validatedImageData(body.invoice,600000);
        if(!entry.invoice)return json(response,400,{error:'Fotografia e faturës është e pavlefshme ose shumë e madhe.'});
      }
      state.servicebookEntries.push(entry); vehicle.mileage=Math.max(vehicle.mileage,mileage); writeAppState(state); return json(response,201,{saved:true});
    }
    return json(response,404,{error:'Rruga nuk u gjet.'});
  }

  if (url.pathname.startsWith('/api/notifications')) {
    const email = sessionCookie(request);
    if (!email) return json(response, 401, { error: 'Hyr në llogari për njoftimet.' });
    const save = request.method === 'POST';
    let body = {};
    if (save) {
      try { body = await readBody(request); }
      catch (error) { return json(response, error.statusCode || 400, { error: 'Kërkesa nuk është e vlefshme.' }); }
      if (!body || typeof body !== 'object' || Array.isArray(body)) return json(response, 400, { error: 'Kërkesa nuk është e vlefshme.' });
    }
    const state = readAppState();
    if (url.pathname === '/api/notifications' && request.method === 'GET') {
      const notifications = state.notifications.filter(item => item.userEmail === email)
        .sort((first, second) => second.created - first.created).slice(0, 100)
        .map(({ userEmail, sellerEmail, ...notice }) => notice);
      return json(response, 200, { notifications, unread: notifications.filter(item => !item.read).length });
    }
    if (url.pathname === '/api/notifications/subscriptions' && request.method === 'GET') {
      const names = new Map(readAccounts().map(account => [account.email, account.businessName || account.name]));
      const follows = state.sellerFollows.filter(item => item.userEmail === email);
      if (follows.some(item => !item.subscriptionId)) {
        for (const item of follows) item.subscriptionId ||= crypto.randomUUID();
        writeAppState(state);
      }
      const subscriptions = follows.map(item => ({
        subscriptionId: item.subscriptionId, sellerName: names.get(item.sellerEmail) || 'Shitës', topics: subscriptionTopics(item)
      }));
      return json(response, 200, { subscriptions });
    }
    if (url.pathname === '/api/notifications/read' && save) {
      if (!Array.isArray(body.ids) || body.ids.length > 100 || body.ids.some(id => typeof id !== 'string')) return json(response, 400, { error: 'invalid_ids' });
      const ids = new Set(body.ids);
      for (const notification of state.notifications) if (notification.userEmail === email && ids.has(notification.id)) notification.read = true;
      writeAppState(state);
      return json(response, 200, { saved: true });
    }
    if (url.pathname === '/api/notifications/preferences' && (save || request.method === 'GET')) {
      const params = save ? body : {
        listingId: url.searchParams.get('listing'), storyId: url.searchParams.get('story'),
        sellerEmail: url.searchParams.get('sellerEmail'), subscriptionId: url.searchParams.get('subscriptionId')
      };
      return notificationPreferences(state, email, params, save, response);
    }
    if (url.pathname === '/api/notifications/announce' && save) return announceListing(state, email, body, response);
    return json(response, 404, { error: 'Rruga nuk u gjet.' });
  }

  if (url.pathname === '/api/seller-verification' && request.method === 'GET') {
    const sellerEmail = String(url.searchParams.get('sellerEmail') || sessionCookie(request) || '').trim().toLowerCase();
    if (!sellerEmail) return json(response, 400, { error: 'seller_required' });
    const state = readAppState(), account = readAccounts().find(item => item.email === sellerEmail);
    const requestEntry = (state.sellerVerifications || []).find(item => item.sellerEmail === sellerEmail);
    return json(response, 200, { status: requestEntry?.status || 'none', verified: requestEntry?.status === 'verified', businessName: account?.businessName || '' });
  }

  if (url.pathname === '/api/seller-verification' && request.method === 'POST') {
    const email = sessionCookie(request);
    if (!email) return json(response, 401, { error: 'not_signed_in' });
    const account = readAccounts().find(item => item.email === email);
    if (!account || account.accountType !== 'business') return json(response, 403, { error: 'business_account_required' });
    let body;
    try { body = await readBody(request, 4096); }
    catch (error) { return json(response, error.statusCode || 400, { error: 'invalid_request' }); }
    const registrationNumber = String(body.registrationNumber || '').trim().slice(0, 80), website = String(body.website || '').trim().slice(0, 200);
    if (registrationNumber.length < 3 || website && !/^https:\/\//i.test(website)) return json(response, 400, { error: 'invalid_verification_details' });
    const state = readAppState(); state.sellerVerifications ||= [];
    const previous = state.sellerVerifications.find(item => item.sellerEmail === email);
    if (previous?.status === 'verified') return json(response, 200, { status: 'verified', verified: true });
    const entry = { sellerEmail: email, businessName: String(account.businessName || '').slice(0, 120), registrationNumber, website, status: 'pending', submittedAt: Date.now(), reviewedAt: null };
    if (previous) Object.assign(previous, entry); else state.sellerVerifications.push(entry);
    writeAppState(state);
    return json(response, 201, { status: 'pending', verified: false });
  }

  if (url.pathname === '/api/reports' && request.method === 'POST') {
    const email = sessionCookie(request);
    if (!email) return json(response, 401, { error: 'not_signed_in' });
    let body;
    try { body = await readBody(request, 4096); }
    catch (error) { return json(response, error.statusCode || 400, { error: 'invalid_request' }); }
    const targetType = body.targetType === 'seller' ? 'seller' : 'listing';
    const listingId = String(body.listingId || '').slice(0, 100), sellerEmail = String(body.sellerEmail || '').trim().toLowerCase();
    const reason = String(body.reason || ''), details = String(body.details || '').trim().slice(0, 600);
    const listingReasons = ['suspicious', 'incorrect', 'counterfeit', 'inappropriate', 'other'];
    const sellerReasons = ['scam', 'fake_profile', 'harassment', 'counterfeit_seller', 'other'];
    if (!((targetType === 'seller' && sellerEmail && sellerReasons.includes(reason)) || (targetType === 'listing' && listingId && listingReasons.includes(reason)))) return json(response, 400, { error: 'invalid_report' });
    const state = readAppState();
    const listing = targetType === 'listing' ? (state.listings || []).find(item => item.id === listingId && item.status !== 'sold') : null;
    if (targetType === 'listing' && !listing) return json(response, 404, { error: 'listing_not_found' });
    if (targetType === 'seller' && !readAccounts().some(item => item.email === sellerEmail)) return json(response, 404, { error: 'seller_not_found' });
    if ((targetType === 'seller' ? sellerEmail : listing.email) === email) return json(response, 403, { error: 'cannot_report_self' });
    state.listingReports ||= [];
    if (state.listingReports.some(item => item.reporterEmail === email && item.status === 'pending' && (targetType === 'seller' ? item.targetType === 'seller' && item.sellerEmail === sellerEmail : (item.targetType || 'listing') === 'listing' && item.listingId === listingId))) return json(response, 409, { error: 'already_reported' });
    const seller = targetType === 'seller' ? readAccounts().find(item => item.email === sellerEmail) : null;
    const report = { id: crypto.randomUUID(), targetType, listingId: targetType === 'listing' ? listingId : null, listingTitle: targetType === 'listing' ? String(listing.title || '').slice(0, 120) : '', sellerEmail: targetType === 'seller' ? sellerEmail : listing.email || '', sellerName: targetType === 'seller' ? String(seller?.businessName || seller?.name || '').slice(0, 120) : '', reporterEmail: email, reason, details, status: 'pending', createdAt: Date.now() };
    state.listingReports.push(report); writeAppState(state);
    return json(response, 201, { ok: true, id: report.id });
  }

  if (url.pathname === '/api/moderation' && request.method === 'GET') {
    const email = sessionCookie(request), admins = String(process.env.AUTOPJESA_ADMIN_EMAILS || '').split(',').map(value => value.trim().toLowerCase()).filter(Boolean);
    if (!email || (!admins.includes(email) && !club.isAdmin(readAccounts().find(x=>x.email===email)))) return json(response, 403, { error: 'admin_only' });
    const state = readAppState();
    return json(response, 200, { reports: state.listingReports || [], verifications: (state.sellerVerifications || []).map(({ registrationNumber, ...item }) => item), promotions: state.listingPromotions || [], promotionCandidates: (state.listings || []).filter(item => item.status !== 'sold').map(item => ({ id:item.id,title:item.title,seller:item.seller,email:item.email })) });
  }

  if (url.pathname === '/api/moderation' && request.method === 'PATCH') {
    const email = sessionCookie(request), admins = String(process.env.AUTOPJESA_ADMIN_EMAILS || '').split(',').map(value => value.trim().toLowerCase()).filter(Boolean);
    if (!email || (!admins.includes(email) && !club.isAdmin(readAccounts().find(x=>x.email===email)))) return json(response, 403, { error: 'admin_only' });
    let body;
    try { body = await readBody(request, 4096); }
    catch (error) { return json(response, error.statusCode || 400, { error: 'invalid_request' }); }
    const state = readAppState(), status = String(body.status || ''), kind = String(body.kind || ''), id = String(body.id || '');
    if (kind === 'verification') {
      const entry = (state.sellerVerifications || []).find(item => item.sellerEmail === id);
      if (!entry || !['verified', 'rejected', 'pending'].includes(status)) return json(response, 400, { error: 'invalid_moderation_action' });
      entry.status = status; entry.reviewedAt = Date.now(); entry.reviewedBy = email;
    } else if (kind === 'report') {
      const entry = (state.listingReports || []).find(item => item.id === id);
      if (!entry || !['reviewed', 'dismissed'].includes(status)) return json(response, 400, { error: 'invalid_moderation_action' });
      entry.status = status; entry.reviewedAt = Date.now(); entry.reviewedBy = email;
    } else if (kind === 'promotion') {
      const listing = (state.listings || []).find(item => item.id === id && item.status !== 'sold');
      const durationDays = Number(body.durationDays), paymentReference = String(body.paymentReference || '').trim().slice(0,120);
      if (!listing || ![7,14,21,30].includes(durationDays) || paymentReference.length < 3) return json(response,400,{error:'invalid_promotion'});
      const now = Date.now(); state.listingPromotions ||= [];
      const entry = { listingId:id, sellerEmail:listing.email, status:'paid', startsAt:now, expiresAt:now+durationDays*86400000, paymentReference, activatedBy:email };
      const existing=state.listingPromotions.find(item=>item.listingId===id);
      if(existing)Object.assign(existing,entry);else state.listingPromotions.push(entry);
    } else return json(response, 400, { error: 'invalid_moderation_action' });
    garage.audit(state,email,kind,id,kind==='promotion'?'Promovim':status);
    writeAppState(state);
    return json(response, 200, { ok: true });
  }

  if (url.pathname === '/api/seller-ratings' && request.method === 'GET') {
    const sellerEmail = String(url.searchParams.get('sellerEmail') || '').trim().toLowerCase();
    if (!sellerEmail) return json(response, 400, { error: 'seller_required' });
    const state = readAppState(), ratings = state.sellerRatings.filter(item => item.sellerEmail === sellerEmail);
    const email = sessionCookie(request), canRate = Boolean(email && email !== sellerEmail && (state.orders || []).some(order => order.buyerEmail === email && order.sellerStatuses?.[sellerEmail] === 'E përfunduar' && order.items?.some(item => item.sellerEmail === sellerEmail)));
    const ownRating = ratings.find(item => item.buyerEmail === email)?.stars || 0;
    return json(response, 200, { average: ratings.length ? ratings.reduce((sum, item) => sum + item.stars, 0) / ratings.length : 0, count: ratings.length, ownRating, canRate });
  }

  if (url.pathname === '/api/seller-ratings' && request.method === 'POST') {
    const email = sessionCookie(request);
    if (!email) return json(response, 401, { error: 'not_signed_in' });
    let body;
    try { body = await readBody(request, 4096); }
    catch (error) { return json(response, error.statusCode || 400, { error: 'invalid_request' }); }
    const sellerEmail = String(body.sellerEmail || '').trim().toLowerCase(), stars = Number(body.stars);
    if (!sellerEmail || sellerEmail === email || !Number.isInteger(stars) || stars < 1 || stars > 5) return json(response, 400, { error: 'invalid_rating' });
    const state = readAppState(), eligible = (state.orders || []).some(order => order.buyerEmail === email && order.sellerStatuses?.[sellerEmail] === 'E përfunduar' && order.items?.some(item => item.sellerEmail === sellerEmail));
    if (!eligible) return json(response, 403, { error: 'completed_purchase_required' });
    state.sellerRatings ||= [];
    const existing = state.sellerRatings.find(item => item.sellerEmail === sellerEmail && item.buyerEmail === email);
    if (existing) { existing.stars = stars; existing.updated = Date.now(); }
    else state.sellerRatings.push({ sellerEmail, buyerEmail: email, stars, created: Date.now() });
    writeAppState(state);
    const ratings = state.sellerRatings.filter(item => item.sellerEmail === sellerEmail);
    return json(response, 200, { average: ratings.reduce((sum, item) => sum + item.stars, 0) / ratings.length, count: ratings.length, ownRating: stars, canRate: true });
  }

  if (url.pathname === '/api/listings' && request.method === 'GET') {
    const state = readAppState(), email = sessionCookie(request);
    const id = url.searchParams.get('id');
    const listings = state.listings.filter(item => (!id || item.id === id) && (item.email === email || (!item.adminHidden && item.status !== 'sold')));
    const monthlySeller=sellerTools.sellerOfMonth(state);
    const handles = new Map();
    const rewardWeeks = new Map();
    for (const account of readAccounts()) {
      handles.set(account.email,account.username);
      for (const week of state.rewards?.[account.id]?.weeks || []) {
        if (week.activatedAt <= Date.now() && week.expiresAt > Date.now())
          rewardWeeks.set(week.id,{week,email:account.email});
      }
    }
    return json(response, 200, { listings: listings.map(item => {
      const result = { ...item, promotion: activeListingPromotion(state,item.id) };
      result.pausedUntil=state.pauses?.[item.email]>Date.now()?state.pauses[item.email]:0;
      result.sellerUsername = handles.get(item.email);
      delete result.rewardUntil;
      const award = rewardWeeks.get(item.businessPackageId);
      if (award?.email === item.email && award && award.week.posts.includes(item.id)) result.rewardUntil = award.week.expiresAt;
      sellerTools.decorate(state, item, result);
      result.sellerOfMonth=Boolean(monthlySeller&&monthlySeller===item.email);
      if (item.email !== email) {
        delete result.invoiceBuyerEmail;
        result.quantity = availableStock(state, item, email);
      }
      return result;
    }) });
  }

  if (url.pathname === '/api/listings' && ['PUT','PATCH'].includes(request.method)) {
    const email = sessionCookie(request);
    if (!email) return json(response, 401, { error: 'not_signed_in' });
    let body;
    try { body = await readBody(request, 20 * 1024 * 1024); }
    catch (error) { return json(response, error.statusCode || 400, { error: 'invalid_request' }); }
    if (!Array.isArray(body?.listings) || body.listings.length > 1000) return json(response, 400, { error: 'invalid_listings' });
    const own = body.listings.filter(item => item && item.email === email && typeof item.id === 'string' && typeof item.title === 'string')
      .map(({ discountFrom, promotion, shopSlug, volumeDeal, sellerVerified, sellerOfMonth, ...item }) => ({ ...item, title: item.title.slice(0, 120) }));
    if (request.method === 'PATCH' && (!own.length || own.length !== body.listings.length)) {
      return json(response, 400, { error: 'invalid_listing_owner', message: 'Postimi nuk i përket llogarisë tënde.' });
    }
    if (own.some(item => item.price !== undefined && (!['number', 'string'].includes(typeof item.price) ||
        !String(item.price).trim() || !Number.isFinite(Number(item.price)) || Number(item.price) < 0))) {
      return json(response, 400, { error: 'invalid_listing_price' });
    }
    for (const item of own) {
      const quantity = Number(item.quantity ?? 1);
      if (!['number','string'].includes(typeof (item.quantity ?? 1)) || !String(item.quantity ?? 1).trim() ||
          !Number.isInteger(quantity) || quantity < 0 || quantity > 9999) {
        return json(response, 400, { error: 'invalid_quantity', message: 'Kontrollo sasinë në stok.' });
      }
      if (item.quantity != null) item.quantity = quantity;
      for (const field of ['shippingPrice', 'installationPrice']) {
        if (item[field] == null) continue;
        if (!['number','string'].includes(typeof item[field]) || !String(item[field]).trim() ||
            !Number.isFinite(Number(item[field])) || Number(item[field]) < 0 || Number(item[field]) > 1000000) {
          return json(response, 400, { error: 'invalid_fee', message: 'Kontrollo çmimin e postës dhe montimit.' });
        }
        item[field] = Math.round(Number(item[field]) * 100) / 100;
      }
    }
    const state = readAppState(), previous = state.listings.filter(item => item.email === email), previousById = new Map(previous.map(item => [item.id,item]));
    for(const item of own){
      delete item.pausedUntil;
      if(item.bundle){
        const b=item.bundle;
        if(!Array.isArray(b.parts)||b.parts.length<2||b.parts.length>20||b.parts.some(x=>typeof x!=='string'||!x.trim()||x.length>80||containsProfanity(x))||
          !Number.isFinite(b.regular)||b.regular>1000000||!(b.regular>Number(item.price)))return json(response,400,{error:'invalid_bundle',message:'Shëno të paktën dy pjesë dhe çmim pakete më të ulët se totali i zakonshëm.'});
        item.bundle={parts:b.parts,regular:b.regular};
      }
    }
    if (own.some(item => containsProfanity([item.title,item.make,item.model,item.description].join(' ')))) return json(response, 400, {error:'invalid_text',message:'Postimi përmban fjalë fyese.'});
    if (own.some(item => item.spin && !state.mediaSpins?.some(spin => spin.id === item.spin && spin.listingId === item.id && spin.owner === email))) return json(response, 400, {error:'invalid_spin'});
    for (const prior of previous) {
      const active=events.current(state,prior);
      if(!active)continue;
      const next=own.find(x=>x.id===prior.id);
      if (!next && request.method==='PATCH') continue;
      if(!next || next.status==='sold' || Number(next.price)!==Number(prior.price) ||
        (active.kind==='auction' && (Number(next.quantity??1)!==1 || next.title!==prior.title || next.description!==prior.description)))
        return json(response,409,{error:'event_active',message:'Prit përfundimin e ofertës ose ankandit.'});
    }
    if (!allowsInventoryChange(state, email, own, request.method)) {
      return json(response, 409, { error: 'reserved_stock', message: 'Ruaj sasinë e rezervuar deri në skadimin e rezervimit.' });
    }
    for (const row of previous) if (row.adminHidden && request.method==='PUT' && !own.some(x=>x.id===row.id))
      return json(response,409,{error:'listing_moderated'});
    const account = readAccounts().find(a => a.email === email);
    const weeks = state.rewards?.[account?.id]?.weeks || [];
    for (const item of own) {
      item.adminHidden=!!previousById.get(item.id)?.adminHidden;
      delete item.rewardUntil;
      const old = previousById.get(item.id);
      if (String(old?.businessPackageId).startsWith('reward-')) item.businessPackageId = old.businessPackageId;
      if (!String(item.businessPackageId).startsWith('reward-') || old?.businessPackageId === item.businessPackageId) continue;
      const week = weeks.find(w => w.id === item.businessPackageId && w.activatedAt <= Date.now() && Date.now() < w.expiresAt);
      if (!week || old || (!week.posts.includes(item.id) && week.posts.length >= week.postLimit)) {
        item.businessPackageId = old?.businessPackageId || '';
      } else if (!week.posts.includes(item.id)) week.posts.push(item.id);
    }
    const ownIds = new Set(own.map(item => item.id));
    if (ownIds.has('') || ownIds.size !== own.length || state.listings.some(item => item.email !== email && ownIds.has(item.id))) {
      return json(response, 409, { error: 'invalid_listing_id' });
    }
    const queue=state.scheduledParts ||= [];
    if(own.some(x=>queue.some(y=>y.id===x.id)))return json(response,409,{error:'scheduled_id'});
    if(own.some(x=>x.publishAt)){
      const x=own[0];
      if(request.method!=='PATCH'||own.length!==1||previousById.has(x.id)||!Number.isSafeInteger(x.publishAt)||x.publishAt<=Date.now()||x.publishAt>Date.now()+31536000000||queue.filter(y=>y.email===email).length+previous.length>=1000)
        return json(response,400,{error:'invalid_schedule',message:'Zgjidh datë në të ardhmen brenda një viti për postim të ri.'});
      queue.push(x);writeAppState(state);return json(response,200,{scheduled:true});
    }
    if (request.method === 'PATCH') {
      const kept = previous.filter(item => !ownIds.has(item.id));
      if (kept.length + own.length > 1000) return json(response, 400, { error: 'invalid_listings' });
      state.listings = [...state.listings.filter(item => !ownIds.has(item.id)), ...own];
    } else {
      state.listingWatches = state.listingWatches.filter(watch => !previousById.has(watch.listingId) || ownIds.has(watch.listingId));
      state.listings = [...state.listings.filter(item => item.email !== email), ...own];
      prunePricing(state, email, ownIds);
    }
    for (const item of own) {
      const before = previousById.get(item.id) || null;
      const firstNotice = state.notifications.length;
      const restocked = recordPricing(state, item, before);
      createListingNotifications(state, item, before, restocked);
      notifySearchMatches(state, item, before, firstNotice);
      sellerTools.alertStock(state, item, before);
      matchWanted(state, item);
    }
    writeAppState(state);
    return json(response, 200, { saved: own.length });
  }

  if (url.pathname === '/api/orders' && request.method === 'GET') {
    const email = sessionCookie(request);
    if (!email) return json(response, 401, { error: 'not_signed_in' });
    const state = readAppState(), orders = Array.isArray(state.orders) ? state.orders : [];
    const visible = orders.filter(order => order.buyerEmail === email || order.sellerEmails?.includes(email)).map(order => {
      if (order.buyerEmail === email) return { ...order, sellerItems: order.items };
      const sellerItems = order.items.filter(item => item.sellerEmail === email);
      return { ...order, shipments: {[email]:order.shipments?.[email]}, items: sellerItems, sellerItems, sellers: [...new Set(sellerItems.map(item => item.seller))], sellerEmails: [email], total: sellerItems.reduce((sum, item) => sum + Number(item.price || 0) * (Number(item.quantity) || 1), 0), sellerStatus: order.sellerStatuses?.[email] || 'Në pritje të shitësit' };
    });
    return json(response, 200, { orders: visible });
  }

  if (url.pathname === '/api/orders' && request.method === 'POST') {
    const email = sessionCookie(request);
    if (!email) return json(response, 401, { error: 'not_signed_in' });
    let body;
    try { body = await readBody(request, 256 * 1024); }
    catch (error) { return json(response, error.statusCode || 400, { error: 'invalid_request' }); }
    if (!Array.isArray(body.items) || !body.items.length || body.items.length > 50) return json(response, 400, { error: 'invalid_order' });
    const state = readAppState(), canonical = new Map(state.listings.map(item => [item.id, item]));
    const items = [];
    for (const requested of body.items) {
      const listing = canonical.get(String(requested?.listingId || ''));
      const quantity = Number(requested?.quantity);
      if(listing&&state.pauses?.[listing.email]>Date.now())return json(response,409,{error:'paused',message:'Shitësi është me pushim dhe përkohësisht nuk pranon porosi.'});
      if (!listing || listing.adminHidden || listing.status === 'sold' || !listing.email || listing.email === email ||
          !Number.isInteger(quantity) || quantity < 1 || quantity > 100 || quantity > availableStock(state, listing, email) ||
          items.some(item => item.listingId === listing.id)) {
        return json(response, 400, { error: 'unavailable_item', message: 'Një pjesë nuk është më në dispozicion. Rifresko shportën.' });
      }
      const auction=events.guard(state,listing,email,requested);
      if(auction?.error)return json(response,409,auction);
      const deal = requested.offerId !== undefined ? consumeOffer(state, email, listing, requested.offerId, quantity) : null;
      if (requested.offerId !== undefined && !deal) return json(response, 409, { error: 'invalid_offer', message: 'Oferta nuk vlen më. Rifresko ofertat.' });
      const quote = auction || deal || sellerTools.price(state, listing, requested,email);
      if (quote.error) return json(response, 409, quote);
      items.push({ listingId: listing.id, title: listing.title, seller: listing.seller, sellerEmail: listing.email, price: Number(listing.price) || 0, ...quote, photo: listing.photo || '', city: listing.city || '', quantity });
    }
    const sellerEmails = [...new Set(items.map(item => item.sellerEmail))];
    const order = { id: crypto.randomUUID(), buyerEmail: email, items, sellerEmails, sellers: [...new Set(items.map(item => item.seller))], total: items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0) / 100, status: 'Në pritje të shitësit', sellerStatuses: {}, created: Date.now() };
    state.orders = Array.isArray(state.orders) ? state.orders : [];
    // Only deduct after every line and offer has passed validation.
    for (const item of items) {
      const listing = canonical.get(item.listingId), before = { ...listing };
      listing.quantity = Number(listing.quantity ?? 1) - item.quantity;
      if(item.auctionId) state.events.find(e=>e.id===item.auctionId).ordered=true;
      consumeReservation(state, listing, email, item.quantity);
      sellerTools.alertStock(state, listing, before);
      recordPricing(state, listing, before);
    }
    order.stockDeducted = true;
    state.orders.unshift(order);
    addOrderChats(state, order, accountDisplayName);
    for (const seller of sellerEmails) state.notifications.push({ id: crypto.randomUUID(), userEmail: seller, type: 'order', order_id: order.id,
      message: 'Ke një porosi të re për ' + items.find(item => item.sellerEmail === seller).title, created: Date.now(), read: false });
    writeAppState(state);
    return json(response, 201, { order });
  }

  if (url.pathname.startsWith('/api/orders/') && request.method === 'PATCH') {
    const email = sessionCookie(request);
    if (!email) return json(response, 401, { error: 'not_signed_in' });
    let body;
    try { body = await readBody(request, 4096); }
    catch (error) { return json(response, error.statusCode || 400, { error: 'invalid_request' }); }
    const allowed = new Set(['E pranuar', 'E dërguar', 'E përfunduar', 'E refuzuar']);
    if (!allowed.has(body.status)) return json(response, 400, { error: 'invalid_status' });
    const state = readAppState(), id = decodeURIComponent(url.pathname.slice('/api/orders/'.length)), order = (state.orders || []).find(item => item.id === id);
    if (!order || !order.sellerEmails?.includes(email)) return json(response, 404, { error: 'order_not_found' });
    order.sellerStatuses ||= {};
    const previousStatus = order.sellerStatuses[email];
    if (['E refuzuar', 'E përfunduar'].includes(previousStatus) && previousStatus !== body.status) {
      return json(response, 409, { error: 'order_closed' });
    }
    if(body.shipment!=null){
      const {carrier,code}=body.shipment;
      if(body.status!=='E dërguar'||typeof carrier!=='string'||typeof code!=='string'||
        !/^[\p{L}\d .&'’-]{2,48}$/u.test(carrier.trim())||!/^[A-Za-z0-9-]{4,48}$/.test(code.trim())){
        return json(response,400,{error:'invalid_shipment',message:'Kontrollo emrin e postës dhe kodin e gjurmimit.'});
      }
      order.shipments||={};
      order.shipments[email]={carrier:carrier.trim(),code:code.trim()};
    }
    if(body.status==='E refuzuar'&&order.shipments)delete order.shipments[email];
    // Legacy orders never deducted stock. Each seller restores only their own lines once.
    if (order.stockDeducted && body.status === 'E refuzuar' && previousStatus !== body.status) {
      for (const item of order.items.filter(line => line.sellerEmail === email)) {
        const listing = state.listings.find(entry => entry.id === item.listingId && entry.email === email);
        if (!listing) continue;
        const before = { ...listing };
        listing.quantity = Number(listing.quantity ?? 1) + item.quantity;
        const first = state.notifications.length;
        const alerted = recordPricing(state, listing, before);
        createListingNotifications(state, listing, before, alerted);
        notifySearchMatches(state, listing, before, first);
        sellerTools.alertStock(state, listing, before);
        matchWanted(state, listing);
      }
    }
    if (previousStatus !== body.status) state.notifications.push({id: crypto.randomUUID(), userEmail:order.buyerEmail, type:'order', order_id:order.id,
      message:accountDisplayName(email) + ' · Porosia ' + order.id.slice(0,8) + ' · ' + body.status,created:Date.now(),read:false});
    order.sellerStatuses[email] = body.status;
    order.sellerCompletedAt ||= {};
    if (body.status === 'E përfunduar') order.sellerCompletedAt[email] ||= Date.now();
    const statuses = order.sellerEmails.map(seller => order.sellerStatuses[seller] || 'Në pritje të shitësit');
    order.status = statuses.every(status => status === 'E përfunduar') ? 'E përfunduar' : statuses.some(status => status === 'E refuzuar') ? 'E refuzuar' : statuses.some(status => status === 'E dërguar') ? 'E dërguar' : statuses.some(status => status === 'E pranuar') ? 'E pranuar' : 'Në pritje të shitësit';
    if (order.status==='E përfunduar') events.rewardInvitation(state,order,readAccounts());
    writeAppState(state);
    return json(response, 200, { order: { ...order, shipments:{[email]:order.shipments?.[email]}, sellerItems: order.items.filter(item => item.sellerEmail === email), sellerStatus: order.sellerStatuses[email] } });
  }

  if (url.pathname === '/api/account-data' && request.method === 'GET') {
    const email = sessionCookie(request);
    if (!email) return json(response, 401, { error: 'not_signed_in' });
    const state = readAppState();
    return json(response, 200, { data: state.accounts[email] || {} });
  }

  if (url.pathname === '/api/account-data' && request.method === 'PUT') {
    const email = sessionCookie(request);
    if (!email) return json(response, 401, { error: 'not_signed_in' });
    let body;
    try { body = await readBody(request, 5 * 1024 * 1024); }
    catch (error) { return json(response, error.statusCode || 400, { error: 'invalid_request' }); }
    if (!body.data || typeof body.data !== 'object' || Array.isArray(body.data)) return json(response, 400, { error: 'invalid_account_data' });
    const safeData = {};
    for (const [key, value] of Object.entries(body.data)) if (ACCOUNT_DATA_KEYS.has(key)) safeData[key] = value;
    const state = readAppState();
    state.accounts[email] = { ...(state.accounts[email] || {}), ...safeData };
    writeAppState(state);
    return json(response, 200, { saved: Object.keys(safeData).length });
  }

  if (url.pathname === '/api/auth/register' && request.method === 'POST') {
    let body;
    try { body = await readBody(request, 16384); }
    catch (error) { return json(response, error.statusCode || 400, { error: 'invalid_request' }); }
    const name = String(body.name || '').trim().slice(0, 100);
    const email = String(body.email || '').trim().toLowerCase();
    const phone = String(body.phone || '').trim().slice(0, 40);
    const password = String(body.password || '');
    const accountType = body.accountType === 'business' ? 'business' : 'private';
    const businessName = accountType === 'business' ? String(body.businessName || '').trim().slice(0, 120) : '';
    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || phone.length < 5 || accountType === 'business' && !businessName) {
      return json(response, 400, { error: 'invalid_registration', message: 'Kontrollo emrin, email-in, telefonin dhe fjalëkalimin.' });
    }
    const accounts = readAccounts();
    if (accounts.some(account => account.email === email)) return json(response, 409, { error: 'email_exists', message: 'Ky email ka një llogari. Hyr në llogari.' });
    if(String(process.env.AUTOPJESA_ADMIN_EMAILS||'').toLowerCase().split(',').map(v=>v.trim()).includes(email))
      return json(response,403,{error:'reserved_email'});
    const passwordSalt = crypto.randomBytes(16).toString('hex');
    const account = { id: crypto.randomUUID(), name, email, phone, accountType, businessName, passwordSalt, passwordHash: passwordHash(password, passwordSalt), createdAt: Date.now(), devices: [] };
    const sponsor=accounts.find(a=>a.username===body.invite);
    if(sponsor && sponsor.phone.replace(/\D/g,'')!==phone.replace(/\D/g,'')) account.invitedBy=sponsor.id;
    accounts.push(account);
    usernames.assign(accounts);
    writeAccounts(accounts);
    startSession(response, account, request, true);
    return json(response, 201, { user: publicAccount(account) });
  }

  if (url.pathname === '/api/auth/recovery' && request.method === 'POST') {
    let body;
    try { body = await readBody(request,8192); }
    catch { return json(response,400,{error:'invalid_request'}); }
    const email=String(body?.email||'').trim().toLowerCase();
    const account=readAccounts().find(item=>item.email===email);
    const result=await loginCodes.recover(codeStore,account,body||{});
    if(!result.verified)return json(response,result.status,result.data);
    const accounts=readAccounts();
    const active=accounts.find(a=>a.id===account.id&&a.email===email&&!a.blocked&&a.passwordSalt===account.passwordSalt);
    if(!active)return json(response,409,{error:'account_changed'});
    active.passwordSalt=crypto.randomBytes(16).toString('hex');
    active.passwordHash=passwordHash(body.newPassword,active.passwordSalt);
    active.devices=[];
    for(const [token,session] of sessions)if(session.email===email)sessions.delete(token);
    writeSessions();
    writeAccounts(accounts);
    loginCodes.accountAlert(email,'password').catch(()=>console.warn('Password alert delivery failed'));
    return json(response,200,{ok:true});
  }

  if (url.pathname === '/api/auth/login' && request.method === 'POST') {
    let body;
    try { body = await readBody(request, 8192); }
    catch (error) { return json(response, error.statusCode || 400, { error: 'invalid_request' }); }
    const email = String(body.email || '').trim().toLowerCase(), password = String(body.password || '');
    const account = readAccounts().find(item => item.email === email);
    if(body.action==='verify'||body.action==='resend'){
      const result=await loginCodes.challenge(codeStore,account,body.action,body);
      if(!result.verified)return json(response,result.status,result.data);
    }else{
      if (!account || account.blocked || !safeEqual(passwordHash(password, account.passwordSalt), account.passwordHash)) return json(response, 401, { error: 'invalid_credentials', message: 'Email-i ose fjalëkalimi nuk është i saktë.' });
      const result=await loginCodes.challenge(codeStore,account,'login',body);
      return json(response,result.status,result.data);
    }
    startSession(response, account, request);
    return json(response, 200, { user: publicAccount(account) });
  }

  if (url.pathname === '/api/auth/me' && request.method === 'GET') {
    const email = sessionCookie(request);
    const account = email && readAccounts().find(item => item.email === email);
    if (!account) return json(response, 200, { user: null });
    return json(response, 200, { user: publicAccount(account) });
  }

  if(url.pathname==='/api/auth/sessions'&&['GET','POST'].includes(request.method)){
    const email=sessionCookie(request);
    if(!email)return json(response,401,{error:'not_signed_in'});
    const current=sessionKey(request);
    if(request.method==='POST'){
      let body;
      try{body=await readBody(request,1024)}catch{return json(response,400,{error:'invalid_request'})}
      const target=[...sessions].find(([key,row])=>key!==current&&row.email===email&&row.id&&row.id===body?.id);
      if(!target)return json(response,404,{error:'session_missing',message:'Sesioni nuk është aktiv.'});
      sessions.delete(target[0]);
      writeSessions();
      push.forget(target[0],readAppState,writeAppState);
    }
    let changed=false;
    const devices=[];
    for(const [key,row] of sessions){
      if(row.email!==email||row.expiresAt<=Date.now())continue;
      if(!row.id){row.id=crypto.randomUUID();changed=true}
      devices.push({id:row.id,current:key===current,label:row.label||'Shfletues',started:row.started||row.expiresAt-30*86400000});
    }
    if(changed)writeSessions();
    return json(response,200,{devices});
  }

  if (url.pathname === '/api/auth/logout' && request.method === 'POST') {
    const token = String(request.headers.cookie || '').split(';').map(part => part.trim()).find(part => part.startsWith('autopjese_session='))?.slice('autopjese_session='.length);
    if (token) {
      const key = crypto.createHash('sha256').update(token).digest('hex');
      sessions.delete(key);
      writeSessions();
      push.forget(key, readAppState, writeAppState);
    }
    response.setHeader('set-cookie', 'autopjese_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
    return json(response, 200, { ok: true });
  }

  if (url.pathname === '/api/auth/profile' && request.method === 'PATCH') {
    const email = sessionCookie(request);
    if (!email) return json(response, 401, { error: 'not_signed_in' });
    let body;
    try { body = await readBody(request, 5 * 1024 * 1024); }
    catch (error) { return json(response, error.statusCode || 400, { error: 'invalid_request' }); }
    const accounts = readAccounts(), account = accounts.find(item => item.email === email);
    if (!account) return json(response, 401, { error: 'not_signed_in' });
    const name = String(body.name || '').trim().slice(0, 100), phone = String(body.phone || '').trim().slice(0, 40), businessName = account.accountType === 'business' ? String(body.businessName || '').trim().slice(0, 120) : account.businessName;
    const newEmail = String(body.email || '').trim().toLowerCase();
    if (name.length < 2 || phone.length < 5 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail) || account.accountType === 'business' && !businessName) return json(response, 400, { error: 'invalid_profile' });
    if (newEmail!==email && String(process.env.AUTOPJESA_ADMIN_EMAILS||'').toLowerCase().split(',').map(v=>v.trim()).includes(newEmail))return json(response,403,{error:'reserved_email'});
    if (accounts.some(item => item !== account && item.email === newEmail)) return json(response, 409, { error: 'email_exists' });
    account.name = name; account.phone = phone; account.email = newEmail; account.businessName = businessName;
    for (const key of ['location', 'profilePhoto', 'businessLogo', 'socials', 'workHours', 'devices', 'profanityStrikes', 'profanityBlockedUntil']) {
      if (Object.hasOwn(body, key)) account[key] = body[key];
    }
    if (newEmail !== email) {
      for (const [token, session] of sessions) if (session.email === email) sessions.set(token, { ...session, email: newEmail });
      writeSessions();
      const state = readAppState();
      state.listings = state.listings.map(item => item.email === email ? { ...item, email: newEmail, seller: name } : item);
      for(const seller of state.sellerTools||[])for(const coupon of seller.coupons||[])if(coupon.customer===email)coupon.customer=newEmail;
      for (const promo of state.listingPromotions || []) if (promo.sellerEmail === email) promo.sellerEmail = newEmail;
      const payments = readOrders();
      if (payments.some(order => order.sellerEmail === email)) {
        for (const order of payments) if (order.sellerEmail === email) order.sellerEmail = newEmail;
        writeOrders(payments);
      }
      for(const v of state.servicebookVehicles)if(v.ownerEmail===email)v.ownerEmail=newEmail;
      for(const item of state.scheduledParts||[])if(item.email===email)item.email=newEmail;
      for(const map of [state.pauses,state.vehiclePreferences])if(map&&Object.hasOwn(map,email)){map[newEmail]=map[email];delete map[email]}
      migrateInsights(state, email, newEmail);
      migrateMedia(state, email, newEmail);
      for (const wanted of state.wantedRequests) {
        for (const match of wanted.matches || []) if (match.sellerEmail === email) match.sellerEmail = newEmail;
      }
      for (const rows of [state.sellerFollows, state.listingWatches, state.notifications, state.announcements || [], state.stories,
          state.sellerTools || [], state.buyerRequests || [], state.wantedOffers || [], state.wantedRequests, state.pushSubscriptions || [],
          state.storyConversations, state.storyMessages, state.savedSearches || [], state.restockWatches || [], state.priceHistories || [], state.listingOffers || [], state.buyerRequests || [], state.events || [], state.favoriteAlerts || []]) {
        for (const row of rows) {
          if (row.email === email) row.email = newEmail;
          if (row.senderEmail === email) row.senderEmail = newEmail;
          if (row.userEmail === email) row.userEmail = newEmail;
          if (row.sellerEmail === email) row.sellerEmail = newEmail;
          if (row.buyerEmail === email) row.buyerEmail = newEmail;
        }
      }
      state.orders = (state.orders || []).map(order => ({ ...order,
        buyerEmail: order.buyerEmail === email ? newEmail : order.buyerEmail,
        sellerEmails: (order.sellerEmails || []).map(value => value === email ? newEmail : value),
        items: (order.items || []).map(item => ({ ...item, sellerEmail: item.sellerEmail === email ? newEmail : item.sellerEmail })),
        sellerStatuses: Object.fromEntries(Object.entries(order.sellerStatuses || {}).map(([key, value]) => [key === email ? newEmail : key, value])),
        shipments: Object.fromEntries(Object.entries(order.shipments || {}).map(([key,value])=>[key===email?newEmail:key,value])),
        sellerCompletedAt: Object.fromEntries(Object.entries(order.sellerCompletedAt || {}).map(([key, value]) => [key === email ? newEmail : key, value])),
      }));
      if (state.accounts[email]) {
        const oldData = state.accounts[email];
        for (const rows of Object.values(oldData)) if (Array.isArray(rows)) for (const row of rows) {
          for (const key of ['buyerEmail', 'sellerEmail', 'customerEmail', 'senderEmail', 'email']) if (row[key] === email) row[key] = newEmail;
        }
        state.accounts[newEmail] = { ...(state.accounts[newEmail] || {}), ...oldData };
        delete state.accounts[email];
      }
      writeAppState(state);
    }
    writeAccounts(accounts);
    if(newEmail!==email)loginCodes.accountAlert(email,'email').catch(()=>console.warn('Address alert delivery failed'));
    return json(response, 200, { user: publicAccount(account) });
  }

  if (url.pathname === '/api/payments/config' && request.method === 'GET') {
    const setup = paymentSetupStatus();
    return json(response, setup.configured ? 200 : 503, setup);
  }

  if (url.pathname === '/api/payments/create' && request.method === 'POST') {
    if (!payseraConfigured()) return json(response, 503, { error: 'payment_not_configured', message: 'Pagesat me kartelë nuk janë aktivizuar ende. Duhet të konfigurohen kredencialet Paysera dhe adresa publike HTTPS.' });
    const sessionEmail = sessionCookie(request);
    if (!sessionEmail) return json(response, 401, { error: 'not_signed_in', message: 'Hyr në llogari para se të blesh promovimin.' });
    let body;
    try { body = await readBody(request); }
    catch (error) { return json(response, error.statusCode || 400, { error: error.message }); }
    const plan = String(body.plan || ''), durationDays = Number(body.durationDays), account = readAccounts().find(item => item.email === sessionEmail), sellerEmail = sessionEmail;
    if (!account) return json(response, 401, { error: 'not_signed_in' });
    if (['vip','banner'].includes(plan) && !readAppState().club?.banners.some(b=>b.owner===account.id&&b.plan===plan&&b.approved))
      return json(response,403,{message:'Reklama duhet miratuar para pagesës.'});
    if (!Object.hasOwn(PRICE_EUR,plan) || !PRICE_EUR[plan][durationDays]) {
      return json(response, 400, { error: 'invalid_package' });
    }
    let baseUrl;
    try { baseUrl = publicBaseUrl(); }
    catch (error) { return json(response, 503, { error: 'invalid_payment_url', message: error.message }); }
    const id = crypto.randomUUID().replace(/-/g, '');
    const order = {
      id,
      reference: `AP-${id.slice(0, 10).toUpperCase()}`,
      test: process.env.PAYMENT_TEST === '1',
      clientToken: crypto.randomBytes(24).toString('base64url'),
      sellerEmail,
      sellerName: String(account.businessName || account.name).slice(0, 120),
      plan,
      durationDays,
      postLimit: POST_LIMIT[plan],
      amountCents: Math.round(PRICE_EUR[plan][durationDays] * 100),
      currency: 'EUR',
      status: 'pending',
      createdAt: Date.now(),
    };
    const orders = readOrders();
    orders.push(order);
    writeOrders(orders);
    return json(response, 200, {
      paymentUrl: createPayseraUrl(order, baseUrl),
      orderId: order.id,
      clientToken: order.clientToken,
      reference: order.reference,
    });
  }

  if (url.pathname === '/api/paysera/callback' && ['GET', 'POST'].includes(request.method)) {
    try { return await handleCallback(request, response, url); }
    catch (error) { return json(response, 500, { error: 'callback_processing_error' }); }
  }

  if (url.pathname === '/api/payments/status' && request.method === 'GET') {
    const order = readOrders().find(item => item.id === url.searchParams.get('orderId'));
    if (!order || !safeEqual(order.clientToken, url.searchParams.get('token'))) return json(response, 404, { error: 'order_not_found' });
    return json(response, 200, {
      orderId: order.id,
      reference: order.reference,
      sellerEmail: order.sellerEmail,
      plan: order.plan,
      durationDays: order.durationDays,
      postLimit: order.postLimit,
      amountCents: order.amountCents,
      currency: order.currency,
      status: order.status,
      paidAt: order.paidAt || null,
    });
  }
  return json(response, 404, { error: 'not_found' });
}

const MIME = { '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
function serveStatic(request, response, url) {
  let pathname;
  try { pathname = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname); }
  catch { response.writeHead(400); return response.end('Bad request'); }
  if (/^\/dyqani\/[a-z0-9-]{2,60}\/?$/.test(pathname)) pathname = '/index.html';
  const handle = pathname.match(/^\/([a-z0-9-]+)\/?$/i)?.[1]?.toLowerCase();
  if (usernames.valid(handle)) pathname = '/index.html';
  const publicFiles = new Set(['/logo-autopjese.png', '/parts-scroll.svg', '/sw.js', '/manifest.webmanifest', '/index.html', '/app.js', '/auth-backend.js', '/style.css', '/modern.css', '/website.css', '/website.js', '/stories.js', '/servicebook.js', '/notifications.js', '/seller-alerts.js', '/language.js', '/payment-ui.js', '/promotion-invoices.js', '/order-tracking.js', '/wanted-board.js', '/trust-safety.js']);
  for (const feature of marketplaceRoutes.keys()) {
    publicFiles.add('/' + feature + '.js');
    publicFiles.add('/' + feature + '.css');
  }
  const isAsset = pathname.startsWith('/assets/') && !pathname.split('/').includes('..');
  if (!publicFiles.has(pathname) && !isAsset) { response.writeHead(404); return response.end('Not found'); }
  const filePath = path.resolve(ROOT, `.${pathname}`);
  if (!filePath.startsWith(`${ROOT}${path.sep}`)) { response.writeHead(404); return response.end('Not found'); }
  fs.readFile(filePath, (error, contents) => {
    if (error) { response.writeHead(404); return response.end('Not found'); }
    response.writeHead(200, { 'content-type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin' });
    response.end(contents);
  });
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
    if (url.pathname.startsWith('/api/')) return await handleApi(request, response, url);
    if (request.method !== 'GET' && request.method !== 'HEAD') { response.writeHead(405); return response.end('Method not allowed'); }
    if (request.method === 'HEAD') { response.writeHead(200); return response.end(); }
    return serveStatic(request, response, url);
  } catch (error) {
    console.error('Request failed:', error);
    if (!response.headersSent) json(response, 500, { error: 'internal_server_error', message: 'Ndodhi një gabim në server.' });
    else response.destroy();
  }
});
function maintenance(){
  try{
    const state=readAppState();
    if(garage.update(state,state.scheduledParts?.length?readAccounts():[],item=>{
      const first=state.notifications.length;
      const alerted=recordPricing(state,item,null);createListingNotifications(state,item,null,alerted);
      notifySearchMatches(state,item,null,first);sellerTools.alertStock(state,item,null);matchWanted(state,item);
    }))writeAppState(state);
  }catch(error){console.error('Garage maintenance',error.message)}
}
function snapshot(){
  try{garage.backup(path.dirname(APP_STATE_FILE))}catch(error){console.error('Daily backup failed',error.message)}
}
server.once('listening',()=>{
  snapshot();maintenance();
  const tasks=[setInterval(maintenance,30000),setInterval(snapshot,3600000)];
  tasks.forEach(t=>t.unref());
  server.once('close',()=>tasks.forEach(clearInterval));
});
server.listen(PORT, HOST, () => console.log(`AUTOPJESA running at http://${HOST}:${PORT}`));
