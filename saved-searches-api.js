'use strict';

const { randomUUID } = require('node:crypto');

const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const compact = value => normalize(value).replaceAll(' ', '');

function criteriaFrom(input) {
  const fields = {};
  for (const field of ['query','make','model','category','city','condition','year','stock']) {
    const value = input[field] ?? '';
    if (typeof value !== 'string' || value.length > (field === 'query' ? 120 : 80)) return null;
    fields[field] = value.trim().replace(/\s+/g, ' ');
  }
  if (!['', 'E re', 'E përdorur'].includes(fields.condition) ||
      !['all', 'empty', 'available'].includes(fields.stock) ||
      (fields.year && !/^(18|19|20)\d{2}$/.test(fields.year))) return null;
  for (const field of ['minPrice','maxPrice']) {
    const value = input[field];
    if (value == null || value === '') fields[field] = null;
    else if (!['number','string'].includes(typeof value) || !/^\d{1,9}(\.\d{1,2})?$/.test(String(value))) return null;
    else fields[field] = Number(value);
  }
  if (fields.maxPrice !== null && fields.maxPrice < fields.minPrice) return null;
  if (![fields.query, fields.make, fields.model, fields.category, fields.city, fields.condition, fields.year].some(normalize)
      && fields.maxPrice === null && !fields.minPrice) return null;
  return fields;
}

function matches(item, filter) {
  if (!item || item.status === 'sold') return false;
  const price = Number(item.price), inStock = Number(item.quantity ?? 1) > 0;
  if (filter.stock !== 'all' && (filter.stock === 'available') !== inStock) return false;
  if (!Number.isFinite(price) || (filter.minPrice != null && price < filter.minPrice) ||
      (filter.maxPrice != null && price > filter.maxPrice)) return false;
  for (const field of ['category','condition','city']) {
    if (filter[field] && compact(item[field]) !== compact(filter[field])) return false;
  }
  const make = compact(item.make), wanted = compact(filter.make);
  const aliases = { volkswagen: ['volkswagen','vw'], mercedesbenz: ['mercedesbenz','mercedes'] };
  if (wanted && make !== 'tedryshme' && !(aliases[wanted] || [wanted]).some(value => make.includes(value))) return false;
  const fitment = [item.model, item.title].join(' ');
  if (filter.model && !compact(fitment).includes(compact(filter.model))) return false;
  if (filter.year) {
    const years = (String(item.model || '').match(/(?:19|20)\d{2}/g) || []).map(Number);
    if (years.length && (Number(filter.year) < Math.min(...years) || Number(filter.year) > Math.max(...years))) return false;
  }
  if (!filter.query) return true;
  const text = normalize([item.title, item.category, item.make, item.model, item.oem, item.city, item.description].join(' '));
  const terms = normalize(filter.query).split(' ').filter(term => term && term !== 'per');
  return terms.length > 0 && terms.every(term => /^\d+$/.test(term) ? text.split(' ').includes(term)
    : text.includes(term) || compact(item.oem).includes(term));
}

function notifySearchMatches(state, listing, previous, firstNotice) {
  if (!state.savedSearches?.length || listing.status === 'sold') return;
  const notified = new Set(state.notifications.slice(firstNotice).map(entry => entry.userEmail));
  for (const search of state.savedSearches) {
    if (search.paused || search.userEmail === listing.email || notified.has(search.userEmail) ||
        !matches(listing, search.filters) || matches(previous, search.filters)) continue;
    notified.add(search.userEmail);
    state.notifications.push({
      id: randomUUID(), userEmail: search.userEmail, sellerEmail: listing.email, created: Date.now(),
      listing_id: listing.id, type: 'search', title: listing.title, read: false,
      message: 'Përputhet me kërkimin tënd: ' + listing.title + ' · ' + Number(listing.price).toFixed(2) + ' €'
    });
  }
}

function handleSearches({request, response, url, state, email, body, json, writeAppState}) {
  const reply = (status, data) => json(response, status, data);
  const error = (status, message) => reply(status, {error: message});
  const route = url.pathname, method = request.method;
  const root = '/api/saved-searches';
  state.savedSearches ||= [];
  const mine = state.savedSearches.filter(search => search.userEmail === email);
  if (route === root && method === 'GET') {
    return reply(200, {searches: mine.map(({id, filters, paused}) => ({id, filters, paused}))});
  }
  const id = method === 'GET' ? url.searchParams.get('id') : body.id;
  const entry = mine.find(search => search.id === id);
  if (route === root + '/matches' && method === 'GET' && entry) {
    const items = state.listings.filter(item => item.email !== email && matches(item, entry.filters))
      .sort((first, second) => second.created - first.created)
      .map(({id, title, price, city, quantity}) => ({id, title, price, city, quantity: quantity ?? 1}));
    return reply(200, {items});
  }
  if (route !== root || !['POST','DELETE','PATCH'].includes(method) || (method !== 'POST' && !entry)) {
    return error(404, 'Kërkimi nuk u gjet.');
  }
  if (method === 'DELETE') state.savedSearches = state.savedSearches.filter(search => search !== entry);
  else if (method === 'PATCH' && typeof body.paused === 'boolean') entry.paused = body.paused;
  else {
    const filters = body.filters && criteriaFrom(body.filters);
    if (!filters) return error(400, 'Zgjidh të paktën një kriter dhe kontrollo kufijtë e çmimit.');
    if (mine.some(search => (method === 'POST' || search !== entry) &&
        JSON.stringify(search.filters).toLowerCase() === JSON.stringify(filters).toLowerCase())) {
      return error(409, 'Këtë kërkim e ke ruajtur tashmë.');
    }
    if (method === 'POST') {
      if (mine.length >= 30) return error(409, 'Mund të ruash deri në 30 kërkime. Hiq një kërkim më parë.');
      state.savedSearches.unshift({id: randomUUID(), userEmail: email, filters, paused: false});
    } else entry.filters = filters;
  }
  writeAppState(state);
  return reply(200, {saved: true});
}

module.exports = { handleSearches, notifySearchMatches };
