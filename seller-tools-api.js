'use strict';

const events = require('./events-api');
const { randomUUID } = require('node:crypto');
const importer = require('./assets/seller-import');
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const codePattern = /^[A-Z0-9][A-Z0-9_-]{2,23}$/;
const promotionLimits = { plus: 30, premium: 50, elite: 100 };
const getSettings = (state, email) => state.sellerTools?.find(entry => entry.email === email);
const defaults = email => ({ email, slug: '', bio: '', threshold: 5, coupons: [], tiers: [] });
const codeOf = value => typeof value === 'string' ? value.trim().toUpperCase() : '';
const active = item => item.status !== 'sold';
const itemCount = item => Number(item.quantity ?? 1);
const hasExpired = coupon => coupon.expiresAt != null && coupon.expiresAt <= Date.now();

// Rank the previous full calendar month in Kosovo by completed orders,
 // breaking ties with buyer ratings. Do not publish sales or buyer data.
function sellerOfMonth(state, now=new Date()){
  const calendar=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Belgrade',year:'numeric',month:'2-digit'});
  const [month,year]=calendar.format(now).split('/').map(Number);
  const previous=calendar.format(new Date(Date.UTC(year,month-2,15)));
  const scores=new Map();
  for(const order of state.orders||[]){
    for(const [seller,at] of Object.entries(order.sellerCompletedAt||{})){
      if(!Number.isFinite(at)||seller===order.buyerEmail||order.sellerStatuses?.[seller]!=='E përfunduar'||calendar.format(at)!==previous)continue;
      if(!scores.has(seller))scores.set(seller,{orders:0,stars:0,count:0,buyers:new Set()});
      const score=scores.get(seller);
      score.orders++;score.buyers.add(order.buyerEmail);
    }
  }
  for(const r of state.sellerRatings||[]){
    const s=scores.get(r.sellerEmail);
    if(s?.buyers.has(r.buyerEmail)){s.stars+=Number(r.stars);s.count++}
  }
  const ranked=[...scores].filter(([,s])=>s.count&&s.stars/s.count>=4)
    .sort(([,a],[,b])=>b.orders-a.orders||b.stars/b.count-a.stars/a.count||b.count-a.count);
  return ranked[0]?.[0];
}

function decorate(state, listing, result) {
  delete result.sellerOfMonth;
  result.sellerVerified=state.sellerVerifications?.some(v=>v.sellerEmail===listing.email&&v.status==='verified')||false;
  delete result.shopSlug;
  delete result.volumeDeal;
  const settings = getSettings(state, listing.email);
  if (!settings) return;
  if (settings.slug) result.shopSlug = settings.slug;
  const tier = settings.tiers.find(item => item.listingId === listing.id);
  if (tier) result.volumeDeal = { minimum: tier.minimum, percent: tier.percent };
}

function alertStock(state, listing, before) {
  if (!listing.email || !active(listing)) return;
  const threshold = getSettings(state, listing.email)?.threshold ?? 5;
  const current = itemCount(listing), prior = before && active(before) ? itemCount(before) : Infinity;
  if (current > threshold || (prior <= threshold && !(current === 0 && prior > 0))) return;
  const message = current === 0 ? 'Stoku u mbarua për ' + listing.title + '.'
    : 'Stok i ulët për ' + listing.title + ' · ' + current + ' në stok.';
  state.notifications ||= [];
  state.notifications.push({
    id: randomUUID(), userEmail: listing.email, sellerEmail: listing.email, listing_id: listing.id,
    type: 'stock_low', title: listing.title, message, created: Date.now(), read: false
  });
}

// The cart sends only the selected code and a price expectation. All rules come from the seller's record.
function price(state, listing, requested,buyerEmail) {
  const settings = getSettings(state, listing.email);
  const code = codeOf(requested.couponCode);
  const coupon = code && settings?.coupons.find(entry => entry.code === code && (!entry.customer || entry.customer===buyerEmail) && !hasExpired(entry));
  if (requested.couponCode != null && !coupon) {
    return { error: 'invalid_coupon', message: 'Kuponi nuk vlen më për këtë shitës. Kontrollo kodin ose hiqe nga shporta.' };
  }
  const tier = settings?.tiers.find(rule => rule.listingId === listing.id && rule.minimum <= Number(requested.quantity));
  const flash=events.current(state,listing)?.percent || 0;
  const reduction = Math.max(coupon?.percent || 0, tier?.percent || 0,flash);
  const original = Math.round((Number(listing.price) || 0) * 100);
  const unit = Math.round(original * (100 - reduction) / 100);
  if (requested.expectedPrice != null && (!Number.isFinite(requested.expectedPrice) || Math.round(requested.expectedPrice * 100) !== unit)) {
    return { error: 'price_changed', message: 'Çmimi ka ndryshuar. Rifresko faqen dhe kontrollo totalin para porosisë.' };
  }
  const result = { price: unit / 100 };
  if (reduction) {
    result.originalPrice = original / 100;
    result.discountPercent = reduction;
    result.discountType = flash===reduction?'flash':tier?.percent === reduction ? 'volume' : 'coupon';
    if (result.discountType === 'coupon') result.couponCode = coupon.code;
  }
  return result;
}

function settingsView(state, settings) {
  const products = state.listings.filter(item => item.email === settings.email && active(item))
    .map(({ id, title, quantity, price }) => ({ id, title, quantity: Number(quantity ?? 1), price: Number(price) || 0 }));
  const own = new Set(products.map(item => item.id));
  const { slug, bio, threshold, coupons, tiers } = settings;
  return { costs:settings.costs||[], slug, bio, threshold, coupons, tiers: tiers.filter(tier => own.has(tier.listingId)), products };
}

function handle(ctx) {
  const { request, response, url, state, email, body, json, writeAppState, readAccounts, validatedImageData,
    recordPricing, createListingNotifications, notifySearchMatches, readOrders, accountDisplayName } = ctx;
  const route = url.pathname.slice('/api/seller-tools'.length);
  const send = (status, data) => json(response, status, data);
  const fail = (error, status = 400, extra = {}) => send(status, { error, ...extra });
  state.sellerTools ||= [];
  if (request.method === 'GET' && route === '/shop') {
    const slug = url.searchParams.get('slug');
    const username = url.searchParams.get('username')?.toLowerCase();
    const accounts = readAccounts();
    const owner = username && accounts.find(a=>a.username===username);
    const shop = username ? owner && (state.sellerTools.find(entry=>entry.email===owner.email) || defaults(owner.email))
      : slug && state.sellerTools.find(entry => entry.slug === slug);
    if (!shop) return fail('missing_shop', 404);
    const seller = accounts.find(user => user.email === shop.email);
    if (!seller) return fail('missing_shop', 404);
    const items = state.listings.filter(item => item.email === shop.email && !item.adminHidden && active(item)).map(item => {
      const { id, title, category, condition, make, model, city, price, created } = item;
      const result = { id, title, category, condition, make, model, city, price, created, quantity: ctx.availableStock(state,item,email),
        photo: validatedImageData(item.photo) || '' };
      decorate(state, item, result);
      return result;
    }).sort((a,b) => Number(b.created) - Number(a.created));
    return send(200, { verified:state.sellerVerifications?.some(v=>v.sellerEmail===seller.email && v.status==='verified')||false,
      cover:state.club?.covers?.[seller.id]||'',trust:require('./club-api').trust(state,seller),level:events.level(state,seller.email),slug:shop.slug, username:seller.username, name:seller.businessName || (username ? seller.name.trim().split(/\s+/)[0] : seller.name), bio: shop.bio,
      logo: validatedImageData(seller.businessLogo || seller.profilePhoto) || '', items });
  }
  if (!email) return fail('not_signed_in', 401);
  const account = readAccounts().find(user => user.email === email);
  if (!account) return fail('not_signed_in', 401);
  const saved = getSettings(state, email);
  const settings = saved || defaults(email);
  if (request.method === 'GET' && route === '') return send(200, settingsView(state, settings));
  if (request.method === 'POST' && route === '/quote') {
    const item = state.listings.find(part => part.id === body.listingId && active(part));
    if (!item || item.email === email || itemCount(item) < 1) return fail('unavailable_item', 409);
    const quantity = body.quantity;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100 || quantity > ctx.availableStock(state,item,email)) return fail('invalid_quantity');
    const auction=events.guard(state,item,email,body);
    if(auction)return auction.error?send(409,auction):send(200,{quote:auction});
    const code = codeOf(body.couponCode);
    if (!code) return send(200, { quote: price(state,item,{quantity},email) });
    if (!codePattern.test(code)) return fail('invalid_coupon');
    const quote = price(state, item, { quantity, couponCode: code },email);
    if (quote.error) return fail(quote.error);
    const seller = getSettings(state, item.email);
    const coupon = seller.coupons.find(entry => entry.code === code);
    const listing = { price: Number(item.price) || 0 };
    decorate(state, item, listing);
    return send(200, { quote, coupon, listing });
  }
  if (request.method === 'POST' && route === '/import') {
    if (!Array.isArray(body.rows) || body.rows.length < 1 || body.rows.length > importer.maxRows) return fail('limit');
    const own = state.listings.filter(item => item.email === email);
    if (own.length + body.rows.length > 1000) return fail('listing_limit');
    const batch = body.batch;
    if (typeof batch !== 'string' || !/^[a-zA-Z0-9-]{8,60}$/.test(batch)) return fail('invalid_batch');
    if (settings.batches?.includes(batch)) return fail('already_imported', 409);
    const plan = readOrders().filter(order => order.sellerEmail === email && order.status === 'paid' &&
      Object.hasOwn(promotionLimits, order.plan) &&
      Number(order.paidAt || order.createdAt) + Number(order.durationDays) * 86400000 > Date.now())
      .sort((a,b) => Number(b.paidAt || b.createdAt) - Number(a.paidAt || a.createdAt))[0];
    if (plan && own.filter(item => item.businessPackageId === plan.id).length + body.rows.length > promotionLimits[plan.plan]) {
      return fail('plan_limit', 409);
    }
    const items = [];
    for (const [index, row] of body.rows.entries()) {
      const parsed = importer.validate(row);
      if (parsed.error) return fail('invalid_row', 400, { row: index + 2, field: parsed.error });
      if (ctx.containsProfanity([parsed.item.title,parsed.item.description].join(' '))) return fail('invalid_row',400,{row:index+2,field:'title'});
      items.push({ ...parsed.item, id: randomUUID(), email, seller: account.businessName || account.name,
        photo: '', video: '', warrantyMonths: 0, returnsAccepted: false, currency: 'EUR', installationAvailable: false,
        installationPrice: 0, businessPackageId: plan?.id || '', created: Date.now() });
    }
    settings.batches = [...(settings.batches || []), batch].slice(-100);
    if (!saved) state.sellerTools.push(settings);
    state.listings.unshift(...items);
    for (const item of items) {
      const first = state.notifications.length;
      const restocked = recordPricing(state, item, null);
      createListingNotifications(state, item, null, restocked);
      notifySearchMatches(state, item, null, first);
      alertStock(state, item, null);
      ctx.matchWanted(state,item);
    }
    writeAppState(state);
    return send(201, { items: items.map(item => {
      const result = { ...item };
      decorate(state, item, result);
      return result;
    }) });
  }
  if (request.method !== 'PATCH' || route !== '') return fail('not_found', 404);
  if (body.action === 'profile') {
    const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : '';
    if (slug.length < 2 || slug.length > 60 || !slugPattern.test(slug)) return fail('invalid_slug');
    if (state.sellerTools.some(entry => entry.email !== email && entry.slug === slug)) return fail('slug_taken', 409);
    if (typeof body.bio !== 'string' || body.bio.length > 300) return fail('invalid_bio');
    settings.slug = slug;
    settings.bio = body.bio.trim();
  } else if(body.action==='cost'){
    if(!state.listings.some(item=>item.email===email&&item.id===body.listingId))return fail('missing_listing',404);
    if(![body.supply,body.expense].every(v=>Number.isFinite(v)&&v>=0&&v<=1000000&&Math.round(v*100)/100===v))return fail('invalid_cost');
    settings.costs=(settings.costs||[]).filter(row=>row.id!==body.listingId);
    settings.costs.push({id:body.listingId,supply:body.supply,expense:body.expense});
  } else if (body.action === 'threshold') {
    if (!Number.isInteger(body.threshold) || body.threshold < 0 || body.threshold > 9999) return fail('invalid_threshold');
    settings.threshold = body.threshold;
  } else if (body.action === 'coupon' || body.action === 'remove_coupon') {
    const code = codeOf(body.code);
    if (!codePattern.test(code)) return fail('invalid_code');
    const coupons = settings.coupons.filter(entry => entry.code !== code);
    if (body.action === 'coupon') {
      if (coupons.length >= 50) return fail('coupon_limit');
      if (!Number.isInteger(body.percent) || body.percent < 1 || body.percent > 90) return fail('invalid_percent');
      const expiresAt = body.expiresAt ?? null;
      if (expiresAt !== null && (!Number.isSafeInteger(expiresAt) || expiresAt <= Date.now() || expiresAt > 8640000000000000)) return fail('invalid_date');
      const username=String(body.customer||'').trim().replace(/^@/,'').toLowerCase();
      const customer=username && readAccounts().find(a=>a.username===username);
      if(username && !customer)return fail('invalid_customer');
      coupons.push({ code, percent: body.percent, expiresAt, ...(customer?{customer:customer.email,username}:{}) });
    }
    settings.coupons = coupons;
  } else if (body.action === 'volume' || body.action === 'remove_volume') {
    const product = state.listings.find(item => item.id === body.listingId && item.email === email && active(item));
    if (!product) return fail('not_owner', 403);
    const tiers = settings.tiers.filter(tier => tier.listingId !== product.id);
    if (body.action === 'volume') {
      if (!Number.isInteger(body.percent) || body.percent < 1 || body.percent > 90) return fail('invalid_percent');
      if (!Number.isInteger(body.minimum) || body.minimum < 2 || body.minimum > 100) return fail('invalid_minimum');
      tiers.push({ listingId: product.id, percent: body.percent, minimum: body.minimum });
    }
    settings.tiers = tiers;
  } else return fail('invalid_request');
  if (!saved) state.sellerTools.push(settings);
  writeAppState(state);
  return send(200, settingsView(state, settings));
}

module.exports = { handle, sellerOfMonth, decorate, alertStock, price };
