'use strict';

const { randomUUID } = require('node:crypto');
const {validatedImageData}=require('./image-api');
const day = 86400000;
const clean = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const words = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^0-9a-z]+/g, ' ').trim();
const compact = value => words(value).replaceAll(' ', '');
const makeName = value => {
  const make = compact(value);
  if (make === 'vw') return 'volkswagen';
  if (['mercedesbenz', 'mercedes', 'benz'].includes(make)) return 'mercedes';
  return make;
};
const numberInStock = listing => listing && listing.status !== 'sold' && Number.isSafeInteger(Number(listing.quantity ?? 1))
  ? Math.max(0, Number(listing.quantity ?? 1)) : 0;
const activeHold = (row, now) => row.kind === 'hold' && row.status === 'approved' && row.expiresAt > now;
const liveRequest = row => row.created > Date.now() - 30 * day;
const notify = (state, userEmail, fields) => {
  (state.notifications ||= []).push({ id: randomUUID(), userEmail, created: Date.now(), read: false, ...fields });
};

// A hold always covers one unit. Its owner can check out that unit; other
// buyers and anonymous visitors only see the remaining inventory.
function availableStock(state, listing, email, now = Date.now()) {
  const count = numberInStock(listing);
  if (!count) return 0;
  const held = (state.buyerRequests || []).filter(row => row.listingId === listing.id &&
    row.sellerEmail === listing.email && row.buyerEmail !== email && activeHold(row, now)).length;
  return Math.max(0, count - held);
}

function consumeReservation(state, listing, email, quantity) {
  if (!(quantity > 0)) return;
  const now = Date.now();
  const hold = state.buyerRequests?.find(row => row.listingId === listing.id && row.sellerEmail === listing.email &&
    row.buyerEmail === email && activeHold(row, now));
  if (hold) Object.assign(hold, { status: 'ordered', updated: now });
}

function allowsInventoryChange(state, email, next, method) {
  const items = new Map(next.map(listing => [listing.id, listing]));
  const holds = new Map(), now = Date.now();
  for (const row of state.buyerRequests || []) {
    if (row.sellerEmail !== email || !activeHold(row, now)) continue;
    if (method === 'PATCH' && !items.has(row.listingId)) continue;
    holds.set(row.listingId, (holds.get(row.listingId) || 0) + 1);
  }
  return [...holds].every(([id, count]) => numberInStock(items.get(id)) >= count);
}

function categoryKey(value) {
  const key = words(value);
  if (/^(gom|fell?ne|disqe)/.test(key)) return 'wheel';
  if (/^(ndric|drit|fener)/.test(key)) return 'light';
  if (/^(elektr|bater|alternator)/.test(key)) return 'electric';
  if (/^(amortiz|pezull)/.test(key)) return 'suspension';
  if (/^fren/.test(key)) return 'brakes';
  return compact(key).replace(/i$/, '');
}

function matchesWanted(item, wanted) {
  const oem = compact(wanted.oem), productCode = compact(item.oem);
  if (oem && productCode) return oem === productCode;
  const make = makeName(item.make), targetMake = makeName(wanted.make);
  const universal = ['tedryshme','universal','universale'].includes(make);
  if (targetMake && !universal && make !== targetMake) return false;
  const vehicle = [item.model, item.title].join(' ');
  if (wanted.model && !universal && !compact(vehicle).includes(compact(wanted.model))) return false;
  const years = (String(item.model || '').match(/\b(?:19|20)\d\d\b/g) || []).map(Number);
  if (wanted.year && years.length && (Number(wanted.year) < Math.min(...years) || Number(wanted.year) > Math.max(...years))) return false;
  if (wanted.category && categoryKey(wanted.category) !== categoryKey(item.category)) return false;
  const ignored = new Set(words([wanted.make, wanted.model, wanted.year, 'per dhe nga nje kam kerkoj dua bmw vw audi'].join(' ')).split(' '));
  const requested = words(wanted.title).split(' ').filter(word => word.length >= 3 && !ignored.has(word));
  const product = words([item.title, item.oem, item.description].join(' ')).split(' ');
  return !requested.length || requested.some(term => product.some(word =>
    word === term || (term.length >= 4 && word.slice(0,4) === term.slice(0,4))));
}

// A seller gets one notice per opt-in request even when several products
// match it, or an identical listing is saved repeatedly.
function matchWanted(state, listing, specific) {
  if (!listing?.email || !numberInStock(listing)) return;
  for (const wanted of specific ? [specific] : state.wantedRequests || []) {
    if (!wanted.autoMatch || wanted.offerUntil<=Date.now() || (wanted.bidUntil&&Date.now()>=wanted.bidUntil) || wanted.acceptedId || !liveRequest(wanted) || wanted.email === listing.email) continue;
    const matches = wanted.matches ||= [];
    if (matches.some(match => match.sellerEmail === listing.email)) continue;
    if (!matchesWanted(listing, wanted) || availableStock(state, listing, wanted.email)<(wanted.units||1) || (wanted.preference&&listing.condition&&listing.condition!==wanted.preference)) continue;
    matches.push({ sellerEmail: listing.email, listingId: listing.id });
    notify(state, listing.email, { type: 'wanted-match', wanted_id: wanted.id,
      message: (wanted.urgentUntil>Date.now()?'Urgjente · ':'')+'Një blerës po kërkon ' + wanted.title + '. Mund t’i ofrosh ' + listing.title + '.' });
  }
}

function bestBid(state,wanted,offers){
  const byId=new Map(state.listings.map(p=>[p.id,p]));
  return offers.filter(o=>{
    const p=byId.get(o.listingId);
    return p?.email===o.sellerEmail&&Number(p.price)>=o.priceEUR&&availableStock(state,p,wanted.email)>=(wanted.units||1);
  }).sort((a,b)=>a.priceEUR-b.priceEUR)[0];
}

function wantedView(state, email) {
  const active = state.wantedRequests.filter(liveRequest);
  const byId = new Map(state.listings.map(item => [item.id,item]));
  return active.flatMap(wanted => {
    const { matches = [], ...publicFields } = wanted;
    const own = email === wanted.email;
    const offers = state.wantedOffers.filter(row => row.requestId === wanted.id);
    const mine = own ? offers : offers.filter(row => row.sellerEmail === email);
    if ((wanted.acceptedId||wanted.offerUntil<=Date.now()) && !own && !mine.length) return [];
    // Never expose the list of shops matched to a request or competing quotes.
    delete publicFields.acceptedId;
    const match = matches.find(row => row.sellerEmail === email);
    return [{
      ...publicFields, ...(wanted.bidUntil?{bestPrice:bestBid(state,wanted,offers)?.priceEUR??null}:{}), closed: Boolean(wanted.acceptedId), offerCount: offers.length,
      ...(own ? { sellerCount: matches.length } : match ? { suggested: match.listingId } : {}),
      offers: mine.map(offer => {
        const listing = byId.get(offer.listingId);
        const accepted = wanted.acceptedId === offer.id;
        const deal = accepted && state.listingOffers?.find(row => row.id === offer.dealId);
        const valid = listing?.email === offer.sellerEmail && availableStock(state, listing, wanted.email) >= (wanted.units||1) &&
          Number(listing.price) >= offer.priceEUR;
        return { ...offer, verified:state.sellerVerifications?.some(v=>v.sellerEmail===offer.sellerEmail&&v.status==='verified')||false, accepted, ordered: deal?.status === 'ordered', valid };
      })
    }];
  });
}

function buildWanted(source, email, name, id = randomUUID()) {
  const entry = {
    id, email, name, created: Date.now(), autoMatch: source?.autoMatch === true,
    title: clean(source?.title, 90), description: clean(source?.description, 500),
    make: clean(source?.make, 50), model: clean(source?.model, 60), category: clean(source?.category, 50),
    year: clean(source?.year, 4), city: clean(source?.city, 50), oem: clean(source?.oem, 40).toUpperCase()
  };
  entry.units=source?.units??1;
  entry.preference=source?.preference??'';
  const days=source?.days??30;
  if(!Number.isInteger(entry.units)||entry.units<1||entry.units>100||![1,3,7,14,30].includes(days)||!['','E re','E përdorur'].includes(entry.preference))return null;
  if(source?.budget!=null){
    const amount=source.budget;
    if(!Number.isFinite(amount)||amount<=0||amount>1000000||Math.round(amount*100)/100!==amount)return null;
    entry.budget=amount;
  }
  if(source?.reference){
    if(typeof source.reference!=='string'||!validatedImageData(source.reference,100000))return null;
    entry.reference=source.reference;
  }
  entry.offerUntil=entry.created+days*day;
  if(source?.urgent===true){entry.urgentUntil=entry.created+day;entry.autoMatch=true}
  if(source?.bidHours){
    if(![24,48,72].includes(source.bidHours))return null;
    entry.bidUntil=entry.created+source.bidHours*3600000;
    entry.offerUntil=entry.bidUntil;
  }
  if (!entry.title || !entry.city || !entry.category || !entry.make ||
    (entry.year && !/^(18|19|20)\d\d$/.test(entry.year))) return null;
  return entry;
}

function handleWanted({ request, response, url, state, email, body, json, writeAppState, accountDisplayName }) {
  const path = url.pathname, method = request.method;
  const fail = (code, error, message) => json(response, code, { error, message });
  state.wantedRequests ||= [];
  state.wantedOffers ||= [];
  if (path === '/api/wanted' && method === 'GET') return json(response, 200, { requests: wantedView(state, email) });
  if (!email) return fail(401, 'not_signed_in', 'Hyr në llogari për të vazhduar.');
  if (path === '/api/wanted' && (method === 'POST' || method === 'PUT')) {
    const name = accountDisplayName(email);
    const mine = state.wantedRequests.filter(item => item.email === email && liveRequest(item));
    let added = [];
    if (method === 'POST') {
      const entry = buildWanted(body, email, name);
      if (!entry) return fail(400, 'invalid_request', 'Plotëso pjesën, kategorinë, markën, qytetin dhe kontrollo vitin.');
      if (mine.length >= 100) return fail(409, 'limit', 'Ke 100 kërkesa aktive. Hiq një kërkesë për të shtuar një tjetër.');
      added.push(entry);
      state.wantedRequests.push(entry);
    } else {
      // Older clients send their own board as one snapshot. Preserve server
      // timestamps, offers and match history for all existing records.
      if (!Array.isArray(body.requests) || body.requests.length > 100) return fail(400,'invalid_requests','Kontrollo kërkesat.');
      const ids = new Set();
      for (const candidate of body.requests) {
        const id = clean(candidate?.id, 80);
        const current = state.wantedRequests.find(entry => entry.id === id);
        if (!id || ids.has(id) || (current && current.email !== email)) return fail(409,'invalid_id','Kërkesë e pavlefshme.');
        ids.add(id);
        if (!current) {
          const entry = buildWanted(candidate,email,name,id);
          if (!entry) return fail(400,'invalid_request','Kontrollo të dhënat e kërkesës.');
          added.push(entry);
        }
      }
      state.wantedRequests = state.wantedRequests.filter(row => row.email !== email || ids.has(row.id)).concat(added);
      const kept = new Set(state.wantedRequests.map(entry => entry.id));
      state.wantedOffers = state.wantedOffers.filter(row => kept.has(row.requestId));
    }
    for (const entry of added) {
      if (entry.autoMatch) for (const listing of state.listings) matchWanted(state, listing, entry);
    }
    writeAppState(state);
    return json(response, method === 'POST' ? 201 : 200, { requests:wantedView(state,email), id:added[0]?.id, sellerCount:added[0]?.matches?.length || 0 });
  }
  if (method !== 'POST') return fail(405, 'invalid_method', 'Veprim i pavlefshëm.');
  const wanted = state.wantedRequests.find(row => row.id === body.requestId && liveRequest(row));
  if (!wanted) return fail(404,'request_not_found','Kërkesa ka skaduar ose është hequr.');
  if (path === '/api/wanted/remove') {
    if (wanted.email !== email) return fail(403, 'not_owner','Kjo kërkesë nuk është e jotja.');
    state.wantedRequests = state.wantedRequests.filter(row => row !== wanted);
    state.wantedOffers = state.wantedOffers.filter(row => row.requestId !== wanted.id);
    writeAppState(state);
    return json(response, 200, { requests:wantedView(state,email) });
  }
  if (path === '/api/wanted/offers') {
    if(wanted.offerUntil<=Date.now())return fail(409,'expired','Afati i ofertave përfundoi.');
    if (wanted.email === email) return fail(403, 'own_request', 'Nuk mund t’i bësh ofertë vetes.');
    if (wanted.acceptedId) return fail(409,'closed','Blerësi ka zgjedhur një ofertë.');
    const product = state.listings.find(item => item.id === body.listingId && item.email === email);
    if (!product || availableStock(state, product, wanted.email) < (wanted.units||1)) return fail(409, 'seller_product_not_found', 'Pjesa nuk është në stok.');
    const priceEUR = Number(body.priceEUR);
    if (!(priceEUR > 0 && priceEUR <= Number(product.price) && priceEUR <= 1000000 && Math.round(priceEUR * 100) / 100 === priceEUR)) {
      return fail(400, 'invalid_offer', 'Oferta duhet të jetë pozitive dhe të mos e tejkalojë çmimin e postimit.');
    }
    const bids=state.wantedOffers.filter(row=>row.requestId===wanted.id);
    const prior=bids.find(row=>row.sellerEmail===email&&(wanted.bidUntil||row.listingId===product.id));
    let leader;
    if(wanted.bidUntil){
      if(Date.now()>=wanted.bidUntil)return fail(409,'expired','Ka përfunduar afati për uljen e çmimit.');
      leader=bestBid(state,wanted,bids);
      if(leader&&priceEUR>=leader.priceEUR)return fail(409,'outbid','Vendos një çmim nën '+leader.priceEUR.toFixed(2)+' € për pjesën, pa postë dhe montim.');
    }else if(prior)return fail(409,'duplicate_offer','Ke dërguar ofertë për këtë pjesë.');
    const offer = {
      id: randomUUID(), requestId: wanted.id, listingId: product.id, sellerEmail: email, sellerName: accountDisplayName(email),
      productTitle: clean(product.title,120), condition: clean(product.condition,30),
      warrantyMonths: Math.max(0,Math.floor(Number(product.warrantyMonths) || 0)),
      deliveryMethod: clean(product.deliveryMethod,20), shippingPrice: product.shippingPrice == null ? null : Math.max(0,Number(product.shippingPrice) || 0),
      installationAvailable: Boolean(product.installationAvailable), installationPrice: Math.max(0, Number(product.installationPrice) || 0),
      priceEUR, message: clean(body.message,300), created: Date.now()
    };
    if(prior)state.wantedOffers.splice(state.wantedOffers.indexOf(prior),1);
    state.wantedOffers.push(offer);
    if(leader&&leader.sellerEmail!==email)notify(state,leader.sellerEmail,{type:'wanted-offer',wanted_id:wanted.id,
      message:'Një shitës ofroi '+priceEUR.toFixed(2)+' € për '+wanted.title+'. Mund ta ulësh ofertën deri në përfundim të ankandit.'});
    notify(state, wanted.email, {type:'wanted-offer', wanted_id:wanted.id,
      message: offer.sellerName + ' ofroi ' + offer.productTitle + ' për ' + priceEUR.toFixed(2) + ' €.'});
    writeAppState(state);
    return json(response, 201, {offer});
  }
  if (path === '/api/wanted/choose') {
    if (wanted.email !== email) return fail(403,'not_owner','Kjo kërkesë nuk është e jotja.');
    const offer = state.wantedOffers.find(row => row.requestId === wanted.id && row.id === body.offerId);
    if (!offer) return fail(404,'missing_offer','Oferta nuk u gjet.');
    if (wanted.acceptedId) return fail(409,'closed','Ke zgjedhur tashmë një ofertë.');
    const listing = state.listings.find(item => item.id === offer.listingId && item.email === offer.sellerEmail);
    if (!listing || availableStock(state,listing,email)<(wanted.units||1) || !(Number(listing.price) >= offer.priceEUR)) {
      return fail(409,'unavailable','Oferta ose stoku ka ndryshuar. Rifresko kërkesat.');
    }
    const now = Date.now();
    const { warrantyMonths, deliveryMethod, shippingPrice, installationAvailable, installationPrice } = offer;
    const deal = {
      id: randomUUID(), listingId: listing.id, title: listing.title, listPrice: Number(listing.price),
      buyerEmail: email, sellerEmail: listing.email, buyerName: accountDisplayName(email), sellerName: accountDisplayName(listing.email),
      created: now, updated: now, proposedBy: 'seller', status: 'accepted', amount: offer.priceEUR, revision: 1,
      units:wanted.units||1, wantedTerms: { warrantyMonths, deliveryMethod, shippingPrice, installationAvailable, installationPrice }
    };
    (state.listingOffers ||= []).push(deal);
    wanted.acceptedId = offer.id;
    offer.dealId = deal.id;
    notify(state, listing.email, { type:'wanted-chosen', wanted_id:wanted.id, message: deal.buyerName + ' zgjodhi ofertën tënde për ' + listing.title + '.' });
    writeAppState(state);
    return json(response, 200, { dealId: deal.id });
  }
  return fail(404,'not_found','Adresa nuk u gjet.');
}

const signature = item => JSON.stringify([item.title,item.make,item.model,item.oem,item.category]);
function requestStatus(row, listing) {
  if (!['pending','approved'].includes(row.status)) return row.status;
  if (row.expiresAt && row.expiresAt <= Date.now()) return 'expired';
  if (!listing || listing.email !== row.sellerEmail || listing.status === 'sold' ||
    (row.kind === 'fit' && row.signature !== signature(listing))) return 'unavailable';
  return row.status;
}

function handleBuyerTools(context) {
  const { request, response, url, state, email, body, json, writeAppState, accountDisplayName } = context;
  if (url.pathname.startsWith('/api/wanted')) return handleWanted(context);
  const fail = (code, message) => json(response,code,{error:message});
  if (!email) return fail(401,'Hyr në llogari për të vazhduar.');
  if (url.pathname !== '/api/buyer-tools') return fail(404,'Adresa nuk u gjet.');
  const rows = state.buyerRequests ||= [];
  const items = new Map(state.listings.map(item => [item.id,item]));
  const mine = row => row.buyerEmail === email || row.sellerEmail === email;
  function view(row) {
    const { id, listingId, kind, title, vehicle, created, updated, expiresAt, reply } = row;
    const buyer = row.buyerEmail === email;
    return { id, listingId, kind, title, vehicle, created, updated, expiresAt, reply,
      buyer, partner: buyer ? row.sellerName : row.buyerName, status: requestStatus(row,items.get(listingId)) };
  }
  if (request.method === 'GET') {
    const listingId = url.searchParams.get('listingId');
    const visible = rows.filter(row => mine(row) && (!listingId || row.listingId === listingId));
    return json(response,200,{ requests:visible.map(view).sort((a,b) => b.updated - a.updated) });
  }
  if (request.method !== 'POST') return fail(405,'Veprim i pavlefshëm.');
  const now = Date.now(), create = body.action === 'create';
  let row = create ? null : rows.find(entry => entry.id === body.id && mine(entry));
  if (!create && !row) return fail(404,'Kërkesa nuk u gjet.');
  const listing = items.get(create ? body.listingId : row.listingId);
  let notice;
  if (create) {
    if (!['hold','fit'].includes(body.kind) || !listing?.email || listing.status === 'sold') return fail(404,'Pjesa nuk u gjet.');
    if (listing.email === email) return fail(403,'Nuk mund t’i dërgosh kërkesë vetes.');
    if (body.kind === 'hold' && availableStock(state,listing,email) < 1) return fail(409,'Nuk ka pjesë të lira për rezervim.');
    if (rows.filter(entry => entry.buyerEmail === email && entry.created > now - 3600000).length >= 30) return fail(429,'Ke dërguar shumë kërkesa. Provo më vonë.');
    const vehicle = body.kind === 'fit' ? {
      make:clean(body.vehicle?.make,50), model:clean(body.vehicle?.model,60), year:clean(body.vehicle?.year,4),
      engine:clean(body.vehicle?.engine,50), oem:clean(body.vehicle?.oem,40)
    } : null;
    if (vehicle && (!vehicle.make || !vehicle.model || !/^(18|19|20)\d\d$/.test(vehicle.year))) return fail(400,'Plotëso markën, modelin dhe vitin.');
    if (rows.some(entry => entry.buyerEmail === email && entry.listingId === listing.id && entry.kind === body.kind &&
      (body.kind === 'hold' || JSON.stringify(entry.vehicle) === JSON.stringify(vehicle)) &&
      ['pending','approved'].includes(requestStatus(entry,listing)))) return fail(409,'Ke një kërkesë aktive për këtë pjesë.');
    row = {
      id:randomUUID(), kind:body.kind, listingId:listing.id, title:listing.title, signature:signature(listing),
      buyerEmail:email, buyerName:accountDisplayName(email), sellerEmail:listing.email, sellerName:accountDisplayName(listing.email),
      vehicle, status:'pending', created:now, updated:now, expiresAt:now + 7*day
    };
    rows.push(row);
    notice = row.buyerName + (vehicle ? ' kërkon konfirmim të përputhjes për ' : ' kërkon rezervim 24 orësh për ') + row.title + '.';
  } else {
    const status = requestStatus(row, listing);
    if (body.action === 'cancel') {
      if (email !== row.buyerEmail || !(status === 'pending' || (status === 'approved' && row.kind === 'hold'))) return fail(403,'Nuk mund ta anulosh këtë kërkesë.');
      row.status = 'cancelled';
      if (status === 'approved') matchWanted(state,listing);
      notice = row.buyerName + ' anuloi kërkesën për ' + row.title + '.';
    } else {
      if (!['approve','decline'].includes(body.action) || email !== row.sellerEmail) return fail(403,'Vetëm shitësi mund të përgjigjet.');
      if (status !== 'pending') return fail(409,'Kërkesa nuk është më në pritje.');
      const approve = body.action === 'approve', hold = row.kind === 'hold';
      if (approve && hold && require('./events-api').current(state,listing)?.kind==='auction')return fail(409,'Pjesa është në ankand.');
      if (approve && hold && availableStock(state,listing) < 1) return fail(409,'Nuk ka më stok për rezervim.');
      row.status = approve ? 'approved' : 'declined';
      row.reply = clean(body.reply,220);
      row.expiresAt = approve && hold ? now + day : null;
      notice = row.sellerName + (approve ? hold ? ' rezervoi për 24 orë ' : ' konfirmoi përputhjen për ' : ' refuzoi kërkesën për ') + row.title + '.';
    }
    row.updated = now;
  }
  notify(state, email === row.sellerEmail ? row.buyerEmail : row.sellerEmail, {
    type: 'buyer-request', buyer_request_id:row.id, listing_id:row.listingId, message:notice
  });
  writeAppState(state);
  return json(response,create ? 201 : 200,{request:view(row)});
}

module.exports = { handleBuyerTools, matchWanted, availableStock, consumeReservation, allowsInventoryChange };
