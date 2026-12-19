'use strict';

const { randomUUID } = require('node:crypto');

function inStock(listing) {
  return listing.status !== 'sold' && (listing.quantity == null || listing.quantity === '' || Number(listing.quantity) >= 1);
}

function pricePoint(item, at) {
  return { at, price: Math.round(Number(item.price) * 100) / 100 };
}

function legacyPoints(item) {
  if (!Number.isFinite(Number(item.price))) return [];
  const points = [];
  if (Number.isFinite(Number(item.discountFrom)) && Number(item.discountFrom) > Number(item.price)) {
    points.push(pricePoint({ price: item.discountFrom }, null));
  }
  points.push(pricePoint(item, null));
  return points;
}

function prunePricing(state, sellerEmail, ownIds) {
  for (const key of ['priceHistories', 'restockWatches']) {
    state[key] = (state[key] || []).filter(entry => entry.sellerEmail !== sellerEmail || ownIds.has(entry.listingId));
  }
}

function recordPricing(state, listing, previous) {
  const alerted = new Set();
  const listingId = listing.id, sellerEmail = listing.email, now = Date.now();
  const matches = entry => entry.listingId === listingId && entry.sellerEmail === sellerEmail;
  state.priceHistories ||= [];
  let history = state.priceHistories.find(matches);
  if (!history) {
    history = { listingId, sellerEmail, points: previous ? legacyPoints(previous) : [] };
    state.priceHistories.push(history);
  }
  const point = pricePoint(listing, now);
  if (Number.isFinite(point.price) && point.price !== history.points.at(-1)?.price) {
    history.points.push(point);
    if (history.points.length > 365) history.points.shift();
  }
  if (!previous || inStock(previous) || !inStock(listing)) return alerted;
  state.restockWatches = (state.restockWatches || []).filter(entry => {
    if (!matches(entry)) return true;
    if (entry.userEmail !== sellerEmail && !alerted.has(entry.userEmail)) {
      alerted.add(entry.userEmail);
      const priceLabel = Number.isFinite(point.price) ? ' · ' + point.price.toFixed(2) + ' €' : '';
      state.notifications.push({
        id: randomUUID(), userEmail: entry.userEmail, sellerEmail, type: 'restock', listing_id: listingId,
        title: listing.title, message: 'Përsëri në stok: ' + listing.title + priceLabel,
        created: now, read: false
      });
    }
    return false;
  });
  return alerted;
}

function handlePricing({ request, response, url, state, email, body, json, writeAppState }) {
  const read = request.method === 'GET';
  const watches = state.restockWatches || [];
  if (read && url.pathname === '/api/pricing/sold') {
    const seller = url.searchParams.get('seller');
    const watching = new Set(watches.filter(watch => email && watch.userEmail === email && watch.sellerEmail === seller)
      .map(watch => watch.listingId));
    const sold = state.listings.filter(item => seller && item.email === seller && item.status === 'sold')
      .map(item => ({ id: item.id, title: item.title, price: item.price, watching: watching.has(item.id) }));
    return json(response, 200, { sold });
  }
  if (!((read && url.pathname === '/api/pricing') || (request.method === 'POST' && url.pathname === '/api/pricing/restock'))) {
    return json(response, 404, { error: 'Kërkesa nuk u gjet.' });
  }
  const listingId = read ? url.searchParams.get('listing') : body?.listingId;
  const listing = state.listings.find(item => item.id === listingId);
  if (!listing) return json(response, 404, { error: 'Ky postim nuk është më në dispozicion.' });
  const matches = entry => entry.listingId === listingId && entry.sellerEmail === listing.email;
  const mine = entry => matches(entry) && entry.userEmail === email;
  if (read) {
    const history = (state.priceHistories || []).find(matches);
    const points = history?.points.length ? history.points : legacyPoints(listing);
    return json(response, 200, { points, inStock: inStock(listing), watching: Boolean(email && watches.some(mine)) });
  }
  if (!email) return json(response, 401, { error: 'Hyr në llogari për njoftimet e stokut.' });
  if (email === listing.email || typeof body.watching !== 'boolean') {
    return json(response, 400, { error: 'Nuk mund të aktivizosh këtë njoftim.' });
  }
  if (body.watching && inStock(listing)) return json(response, 409, { error: 'Pjesa është në stok. Rifresko postimin.' });
  state.restockWatches = watches.filter(entry => !mine(entry));
  if (body.watching) state.restockWatches.push({ listingId, userEmail: email, sellerEmail: listing.email });
  writeAppState(state);
  return json(response, 200, { watching: body.watching });
}

module.exports = { handlePricing, recordPricing, prunePricing };
