'use strict';

const { randomUUID } = require('node:crypto');

function available(listing) {
  return listing?.email && listing.status !== 'sold' && Number(listing.quantity ?? 1) >= 1 &&
    Number.isFinite(Number(listing.price)) && Number(listing.price) > 0;
}

function canUse(offer, listing) {
  return available(listing) && listing.email === offer.sellerEmail && offer.amount <= Number(listing.price);
}

function consumeOffer(state, email, listing, offerId, quantity) {
  const offer = state.listingOffers?.find(entry => entry.id === offerId);
  if (!offer || offer.status !== 'accepted' || offer.buyerEmail !== email || offer.listingId !== listing.id ||
      quantity !== (offer.units||1) || !canUse(offer, listing)) return null;
  offer.status = 'ordered';
  offer.updated = Date.now();
  return { price: offer.amount, offerId: offer.id, ...(offer.wantedTerms ? {wantedTerms:offer.wantedTerms} : {}) };
}

function handleOffers({ request, response, url, state, email, body, json, writeAppState, accountDisplayName }) {
  const offers = state.listingOffers ||= [];
  const byId = new Map(state.listings.map(listing => [listing.id, listing]));
  const mine = offer => offer.buyerEmail === email || offer.sellerEmail === email;
  const active = offer => offer.status === 'pending' || offer.status === 'accepted';
  const view = offer => {
    const listing = byId.get(offer.listingId);
    const buyer = offer.buyerEmail === email;
    return {
      id: offer.id, listingId: offer.listingId, title: offer.title, updated: offer.updated,
      units:offer.units||1, partner: buyer ? offer.sellerName : offer.buyerName, buyer, amount: offer.amount,
      listPrice: Number(listing?.price ?? offer.listPrice), revision: offer.revision,
      status: active(offer) && !canUse(offer, listing) ? 'unavailable' : offer.status,
      myTurn: (offer.proposedBy === 'seller') === buyer
    };
  };
  const fail = (code, message) => json(response, code, { error: message });
  if (url.pathname !== '/api/offers') return fail(404, 'Adresa nuk u gjet.');
  if (request.method === 'GET') {
    const listingId = url.searchParams.get('listingId');
    const visible = offers.filter(offer => mine(offer) && (!listingId || offer.listingId === listingId));
    return json(response, 200, { offers: visible.sort((first, second) => second.updated - first.updated).map(view) });
  }
  if (request.method !== 'POST' || !body || typeof body !== 'object') return fail(400, 'Kërkesë e pavlefshme.');
  const { action, amount } = body;
  const creating = action === 'create';
  let offer = creating ? null : offers.find(entry => entry.id === body.id && mine(entry));
  if (!creating && !offer) return fail(404, 'Oferta nuk u gjet.');
  const listing = byId.get(creating ? body.listingId : offer.listingId);
  if (listing && require('./events-api').current(state,listing)?.kind==='auction')return fail(409,'Pjesa është në ankand.');
  if (!available(listing) || (offer && !canUse(offer, listing))) return fail(409, 'Pjesa ose çmimi ka ndryshuar. Rifresko ofertat.');
  if (creating && listing.email === email) return fail(400, 'Nuk mund të bësh ofertë për pjesën tënde.');
  if (!creating && (offer.status !== 'pending' || offer.revision !== body.revision || !view(offer).myTurn)) {
    return fail(409, 'Oferta ka ndryshuar ose nuk është radha jote. Rifresko ofertat.');
  }
  if (creating || action === 'counter') {
    const cents = typeof amount === 'number' ? Math.round(amount * 100) : 0;
    if (!Number.isSafeInteger(cents) || cents < 1 || amount !== cents / 100 ||
        amount > Number(listing.price) || (creating && amount === Number(listing.price))) {
      return fail(400, 'Kontrollo shumën e ofertës dhe çmimin e postimit.');
    }
    if (offer && offer.amount === amount) return fail(400, 'Vendos një shumë tjetër ose prano ofertën.');
  } else if (!['accept', 'decline'].includes(action)) return fail(400, 'Veprim i pavlefshëm.');
  const now = Date.now();
  if (creating) {
    if (offers.some(entry => entry.listingId === listing.id && entry.sellerEmail === listing.email &&
        entry.buyerEmail === email && active(entry) && canUse(entry, listing))) {
      return fail(409, 'Ke një ofertë aktive për këtë pjesë. Rifresko ofertat.');
    }
    if (offers.filter(entry => entry.buyerEmail === email && entry.created > now - 3600000).length >= 30) {
      return fail(429, 'Ke arritur kufirin e ofertave për këtë orë.');
    }
    offer = {
      id: randomUUID(), listingId: listing.id, title: listing.title, listPrice: Number(listing.price),
      buyerEmail: email, sellerEmail: listing.email, buyerName: accountDisplayName(email),
      sellerName: accountDisplayName(listing.email), status: 'pending', created: now, revision: 0
    };
    offers.push(offer);
  }
  const buyer = offer.buyerEmail === email;
  if (creating || action === 'counter') {
    offer.amount = amount;
    offer.proposedBy = buyer ? 'buyer' : 'seller';
  } else offer.status = action === 'accept' ? 'accepted' : 'declined';
  offer.updated = now;
  offer.revision++;
  const verb = { create: 'bëri ofertë', counter: 'bëri kundërofertë', accept: 'pranoi ofertën', decline: 'refuzoi ofertën' }[action];
  state.notifications.push({
    id: randomUUID(), userEmail: buyer ? offer.sellerEmail : offer.buyerEmail, sellerEmail: offer.sellerEmail,
    type: 'offer', listing_id: offer.listingId, offer_id: offer.id, created: now, read: false,
    message: `${buyer ? offer.buyerName : offer.sellerName} ${verb}: ${offer.title} · ${offer.amount.toFixed(2)} €`
  });
  writeAppState(state);
  return json(response, creating ? 201 : 200, { offer: view(offer) });
}

module.exports = { handleOffers, consumeOffer };
