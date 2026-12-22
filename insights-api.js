'use strict';

const crypto = require('node:crypto');
const calendarMonth = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric', month: '2-digit', timeZone: 'Europe/Belgrade'
});
const guestWindows = new Map();

function token(state, value) {
  return crypto.createHmac('sha256', state.insightKey).update(value).digest('base64url');
}

function visitorKey(state, request, response, email, target) {
  state.insightKey ||= crypto.randomBytes(32).toString('base64url');
  if (email) return token(state, 'user:' + email);
  const cookie = /(?:^|;\s*)ap_visitor=([\w-]{22})\.([\w-]{43})(?:;|$)/.exec(request.headers.cookie || '');
  if (cookie && cookie[2] === token(state, 'cookie:' + cookie[1])) return token(state, 'guest:' + cookie[1]);

  const now = Date.now();
  const source = token(state, JSON.stringify([request.socket.remoteAddress, request.headers['user-agent'], target]));
  for (const [key, entry] of guestWindows) if (entry.expires <= now) guestWindows.delete(key);
  const entry = guestWindows.get(source) || { count: 0, expires: now + 600000 };
  if (entry.count >= 10 || guestWindows.size >= 10000) return null;
  entry.count++;
  guestWindows.set(source, entry);
  const id = crypto.randomBytes(16).toString('base64url');
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  const signed = id + '.' + token(state, 'cookie:' + id);
  response.setHeader('set-cookie', 'ap_visitor=' + signed + '; HttpOnly; SameSite=Lax; Path=/api/insights; Max-Age=31536000' + secure);
  return token(state, 'guest:' + id);
}

function track({ request, response, state, email, body, json, writeAppState }) {
  if (!['profile', 'view', 'favorite','interest'].includes(body?.type) ||
      (body.type === 'favorite' && typeof body.active !== 'boolean')) {
    return json(response, 400, { error: 'invalid_event' });
  }
  const profile = body.type === 'profile';
  const listing = !profile && state.listings.find(item => item.id === body.listingId);
  const sellerEmail = profile ? body.sellerEmail : listing?.email;
  if (!sellerEmail || typeof sellerEmail !== 'string' || sellerEmail === email ||
      (profile && !state.listings.some(item => item.email === sellerEmail) &&
        !(state.orders || []).some(order => order.sellerEmails?.includes(sellerEmail))) ||
      (!profile && listing.status === 'sold' && (body.type !== 'favorite' || body.active))) {
    return json(response, 200, { recorded: false });
  }
  const listingId = profile ? null : listing.id;
  const visitor = visitorKey(state, request, response, email, listingId || sellerEmail);
  if (!visitor) return json(response, 200, { recorded: false });
  state.insights ||= [];
  let row = state.insights.find(item => item.visitor === visitor &&
    item.sellerEmail === sellerEmail && item.listingId === listingId);
  const field = profile ? 'view' : body.type;
  const next = field !== 'favorite' || body.active;
  if (Boolean(row?.[field]) !== next) {
    if (!row) {
      row = { visitor, sellerEmail, listingId };
      state.insights.push(row);
    }
    if(email && field==='favorite'){
      state.favoriteAlerts=(state.favoriteAlerts||[]).filter(x=>x.userEmail!==email || x.listingId!==listing.id);
      if(next)state.favoriteAlerts.push({userEmail:email,sellerEmail,listingId:listing.id});
    }
    row[field] = next;
    if (!row.view && !row.favorite && !row.interest) state.insights.splice(state.insights.indexOf(row), 1);
    writeAppState(state);
  }
  return json(response, 200, { recorded: true });
}

function myInsights(state, email) {
  const parts = new Map(state.listings.filter(item => item.email === email).map(item => [
    item.id, { id: item.id, title: item.title, sold: item.status === 'sold', views: 0, favorites: 0, interest:0 }
  ]));
  const viewers = new Set();
  let profiles = 0, favorites = 0;
  for (const row of state.insights || []) {
    if (row.sellerEmail !== email) continue;
    if (row.listingId === null) { if (row.view) profiles++; continue; }
    const part = parts.get(row.listingId);
    if (!part) continue;
    if (row.view) {
      viewers.add(row.visitor);
      part.views++;
    }
    if(row.interest)part.interest++;
    if (row.favorite) {
      part.favorites++;
      favorites++;
    }
  }
  return {
    profiles, viewers: viewers.size, favorites,
    parts: [...parts.values()].sort((first, second) => second.views - first.views || second.favorites - first.favorites)
  };
}

function monthlyRanking(state, accountDisplayName, weekly) {
  const asOf = Date.now(), month = calendarMonth.format(asOf);
  const sellers = new Map();
  for (const order of state.orders || []) {
    const participants = new Set((order.items || []).map(item => item.sellerEmail));
    for (const sellerEmail of participants) {
      if (!sellerEmail || sellerEmail === order.buyerEmail || order.sellerStatuses?.[sellerEmail] !== 'E përfunduar') continue;
      const completed = Number(order.sellerCompletedAt?.[sellerEmail] || order.created);
      if (!Number.isFinite(completed) || completed > asOf || (weekly ? completed < asOf - 7*86400000 : calendarMonth.format(completed) !== month)) continue;
      if (!sellers.has(sellerEmail)) sellers.set(sellerEmail, { orders: 0, stars: 0, reviews: 0 });
      sellers.get(sellerEmail).orders++;
    }
  }
  for (const rating of state.sellerRatings || []) {
    const seller = sellers.get(rating.sellerEmail);
    if (!seller || rating.buyerEmail === rating.sellerEmail || !(rating.stars >= 1 && rating.stars <= 5)) continue;
    seller.stars += Number(rating.stars);
    seller.reviews++;
  }
  const ranked = [...sellers].map(([sellerEmail, seller]) => ({
    sellerEmail, orders: seller.orders, reviews: seller.reviews,
    average: seller.reviews ? seller.stars / seller.reviews : 0
  })).sort((first, second) => second.orders - first.orders || second.average - first.average ||
    second.reviews - first.reviews);
  const leaders = ranked.slice(0, 10).map(({sellerEmail, ...stats}) => ({
    ...stats, name: accountDisplayName(sellerEmail),
    listingId: state.listings.find(item => item.email === sellerEmail && item.status !== 'sold')?.id || null
  }));
  return { asOf, leaders, weekly };
}

function migrateInsights(state, oldEmail, newEmail) {
  if (state.insightKey) {
    const previous = token(state, 'user:' + oldEmail), next = token(state, 'user:' + newEmail);
    for (const item of state.insights || []) {
      if (item.sellerEmail === oldEmail) item.sellerEmail = newEmail;
      if (item.visitor === previous) item.visitor = next;
    }
  }
  for (const rating of state.sellerRatings || []) {
    if (rating.sellerEmail === oldEmail) rating.sellerEmail = newEmail;
    if (rating.buyerEmail === oldEmail) rating.buyerEmail = newEmail;
  }
}

function handleInsights(context) {
  const { request, response, url, state, email, json, accountDisplayName } = context;
  if (url.pathname === '/api/insights/track' && request.method === 'POST') return track(context);
  if (url.pathname === '/api/insights/ranking' && request.method === 'GET') {
    return json(response, 200, monthlyRanking(state, accountDisplayName, url.searchParams.get('period')==='week'));
  }
  if (url.pathname === '/api/insights/mine' && request.method === 'GET') {
    if (!email) return json(response, 401, { error: 'not_signed_in' });
    return json(response, 200, myInsights(state, email));
  }
  return json(response, 404, { error: 'not_found' });
}

module.exports = { handleInsights, migrateInsights };
