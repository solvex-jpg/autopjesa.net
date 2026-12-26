'use strict';

// Only this module writes to data/media. Neither file paths nor user-supplied
// attachment IDs are exposed by the public listings or static file server.
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const mediaRoot = path.join(__dirname, 'data', 'media');
const storagePath = id => path.join(mediaRoot, id);
const member = (thread, email) => thread.sellerEmail === email || thread.buyerEmail === email;
const otherParty = (thread, email) => thread.sellerEmail === email ? thread.buyerEmail : thread.sellerEmail;
const day = 86400000;
const labels = { image: 'një foto', video: 'një video', audio: 'një mesazh zanor' };

function saveAsset(state, writeAppState, bytes, metadata, key = "id") {
  const id = randomUUID();
  fs.mkdirSync(mediaRoot, { recursive: true, mode: 0o700 });
  fs.writeFileSync(storagePath(id), bytes, { flag: 'wx', mode: 0o600 });
  metadata[key] = id;
  try { writeAppState(state); }
  catch (error) { fs.rmSync(storagePath(id), { force: true }); throw error; }
  return id;
}

function notify(state, thread, message, name) {
  (state.notifications ||= []).push({
    id: randomUUID(), userEmail: otherParty(thread, message.senderEmail), sellerEmail: thread.sellerEmail,
    type: 'chat', chat_id: thread.id, created: message.created, read: false,
    message: name + ' të dërgoi ' + (labels[message.kind] || 'një mesazh') + ' · ' + thread.listingTitle
  });
}

function addOrderChats(state, order, accountDisplayName) {
  const threads = state.mediaThreads ||= [];
  const buyer = order.buyerEmail, context = 'order:' + order.id;
  for (const seller of new Set(order.items.map(item => item.sellerEmail))) {
    if (!seller || seller === buyer || threads.some(t => t.context === context && t.sellerEmail === seller)) continue;
    const items = order.items.filter(item => item.sellerEmail === seller);
    const listingTitle = 'Kërkesë porosie · ' + items.map(item => item.title).join(', ');
    const details = items.map(item => item.quantity + ' × ' + item.title + ' (' + (item.price * item.quantity).toFixed(2) + ' €)').join(', ');
    const text = 'Përshëndetje, dëshiroj të porosis ' + details + '. Ju lutem më konfirmoni disponueshmërinë dhe mënyrën e dorëzimit.';
    const message = { id: randomUUID(), senderEmail: buyer, text, created: Date.now() };
    const thread = { id: randomUUID(), buyerEmail: buyer, sellerEmail: seller, context, listingTitle, messages: [message] };
    threads.push(thread);
    notify(state, thread, message, accountDisplayName(buyer));
  }
}

function migrateMedia(state, from, to) {
  for (const spin of state.mediaSpins || []) if (spin.owner === from) spin.owner = to;
  for (const thread of state.mediaThreads || []) {
    if (!member(thread, from)) continue;
    if (thread.buyerEmail === from) thread.buyerEmail = to;
    if (thread.sellerEmail === from) thread.sellerEmail = to;
    if (thread.context === 'seller:' + from) thread.context = 'seller:' + to;
    for (const message of thread.messages) if (message.senderEmail === from) message.senderEmail = to;
  }
}

// Read SOF dimensions from the JPEG emitted by the canvas encoder. Checking
// the browser's reported dimensions alone would let a custom client bypass 4:4.
function squareFrame(value) {
  const prefix = 'data:image/jpeg;base64,';
  if (typeof value !== 'string' || !value.startsWith(prefix) || value.length > 600000) return false;
  const data = Buffer.from(value.slice(prefix.length), 'base64');
  if (data.length < 16 || data.readUInt16BE() !== 0xffd8 || data.readUInt16BE(data.length - 2) !== 0xffd9) return false;
  for (let p = 2; p + 9 < data.length && data[p] === 0xff;) {
    const marker = data[p + 1], length = data.readUInt16BE(p + 2);
    if (length < 2 || p + 2 + length > data.length) return false;
    if (marker === 0xc0 || marker === 0xc2) {
      const size = data.readUInt16BE(p + 5);
      return size > 0 && size <= 1000 && size === data.readUInt16BE(p + 7);
    }
    p += 2 + length;
  }
  return false;
}

function mp4Duration(data, start = 0, end = data.length, inMovie = false) {
  for (let p = start; p + 8 <= end;) {
    const size = data.readUInt32BE(p), tag = data.toString('ascii', p + 4, p + 8);
    if (size < 8 || p + size > end) return NaN;
    if (tag === 'moov' && !inMovie) return mp4Duration(data, p + 8, p + size, true);
    if (tag === 'mvhd' && inMovie && size >= 28) {
      const long = data[p + 8] === 1;
      if (long && size < 40) return NaN;
      const scale = data.readUInt32BE(p + (long ? 28 : 20));
      const ticks = long ? Number(data.readBigUInt64BE(p + 32)) : data.readUInt32BE(p + 24);
      return ticks / scale;
    }
    p += size;
  }
  return NaN;
}

function webmDuration(data) {
  // TimecodeScale and Duration live in Segment.Info, before the first cluster.
  const info = data.indexOf(Buffer.from('1549a966', 'hex'));
  if (info < 0) return NaN;
  const header = data.subarray(info + 4, info + 4096);
  const unit = header.indexOf(Buffer.from('2ad7b1', 'hex'));
  const duration = header.indexOf(Buffer.from('4489', 'hex'));
  let scale = 1000000;
  if (unit !== -1) {
    const len = header[unit + 3] - 128;
    if (!(len > 0 && len <= 6 && unit + 4 + len <= header.length)) return NaN;
    scale = header.readUIntBE(unit + 4, len);
  }
  if (duration < 0) return NaN;
  const len = header[duration + 2] - 128, at = duration + 3;
  if (at + len > header.length) return NaN;
  const ticks = len === 4 ? header.readFloatBE(at) : len === 8 ? header.readDoubleBE(at) : NaN;
  return ticks * scale / 1e9;
}

function parseAttachment(data, validatedImageData) {
  if (typeof data !== 'string') return null;
  const match = /^data:(image\/jpeg|video\/(?:mp4|quicktime|webm)|audio\/(?:webm|mp4|ogg));base64,([\w+/]+={0,2})$/.exec(data);
  if (!match) return null;
  const [, mime, payload] = match, bytes = Buffer.from(payload, 'base64'), kind = mime.split('/')[0];
  if (bytes.length < 16 || bytes.length > 3145728 || bytes.toString('base64') !== payload) return null;
  if (kind === 'image') {
    if (!validatedImageData(data) || bytes.readUInt16BE(bytes.length - 2) !== 0xffd9) return null;
  } else {
    const webm = mime.endsWith('/webm');
    const valid = webm ? bytes.readUInt32BE(0) === 0x1a45dfa3
      : mime === 'audio/ogg' ? bytes.toString('ascii', 0, 4) === 'OggS' : bytes.toString('ascii', 4, 8) === 'ftyp';
    if (!valid) return null;
    if (kind === 'video') {
      const duration = webm ? webmDuration(bytes) : mp4Duration(bytes);
      if (!(duration > 0 && duration <= 15)) return null;
    }
  }
  return { bytes, kind, mime };
}

function streamAsset(request, response, message) {
  const bytes = fs.readFileSync(storagePath(message.asset));
  const headers = {
    'Content-Type': message.mime, 'Cache-Control': 'private, no-store', 'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'none'; sandbox"
  };
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers?.range || '');
  const start = Number(range?.[1] || 0), end = Math.min(Number(range?.[2] || bytes.length - 1), bytes.length - 1);
  if (start > end) {
    response.writeHead(416, { ...headers, 'Content-Range': 'bytes */' + bytes.length });
    return response.end();
  }
  if (range) headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + bytes.length;
  response.writeHead(range ? 206 : 200, { ...headers, 'Content-Length': end + 1 - start });
  return response.end(bytes.subarray(start, end + 1));
}

function publicMessage({ id, text, created, senderEmail, kind }) {
  return { id, text, created, senderEmail, kind };
}

function handleMedia({ request, response, url, state, email, body, json, writeAppState, readAccounts, validatedImageData, containsProfanity }) {
  const route = url.pathname.replace(/^\/api\/media-tools\//, ''), get = request.method === 'GET';
  const post = request.method === 'POST', id = get ? url.searchParams.get('id') : body.id;
  const fail = (status = 404, error = 'unavailable') => json(response, status, { error });
  const reply = result => json(response, 200, result);
  const spins = state.mediaSpins ||= [], threads = state.mediaThreads ||= [];
  if (get && route === 'spin') {
    const spin = spins.find(entry => entry.id === id);
    if (!spin || !(spin.owner === email || state.listings.some(item => item.id === spin.listingId &&
        item.email === spin.owner && item.spin === id && item.status !== 'sold'))) return fail();
    if (!fs.existsSync(storagePath(spin.id))) return fail();
    return reply({ frames: JSON.parse(fs.readFileSync(storagePath(spin.id), 'utf8')) });
  }
  if (!email) return fail(401, 'auth');
  if (get && route === 'asset') {
    const thread = threads.find(entry => entry.id === id && member(entry, email));
    const message = thread?.messages.find(entry => entry.id === url.searchParams.get('message'));
    if (!message?.asset || !fs.existsSync(storagePath(message.asset))) return fail();
    return streamAsset(request, response, message);
  }
  if (get && route === 'messages') {
    const thread = threads.find(entry => entry.id === id && member(entry, email));
    if (!thread) return fail();
    const after = url.searchParams.get('after');
    const start = after ? thread.messages.findIndex(entry => entry.id === after) + 1 : 0;
    return reply({ messages: thread.messages.slice(start).map(publicMessage) });
  }

  const accounts = new Map(readAccounts().map(user => [user.email, user]));
  const me = accounts.get(email);
  if (!me) return fail(401, 'auth');
  const display = address => accounts.get(address)?.businessName || accounts.get(address)?.name || 'AUTOPJESA.NET';
  function summary(thread) {
    const { id, buyerEmail, sellerEmail, context, listingTitle, messages } = thread;
    return { id, buyerEmail, sellerEmail, context, listingTitle, name: display(otherParty(thread, email)),
      latest: messages.length ? publicMessage(messages.at(-1)) : null };
  }
  if (get && route === 'threads') return reply({ threads: threads.filter(thread => member(thread, email)).map(summary) });
  if (!post) return fail();
  if (route === 'spin') {
    const { listingId, frames } = body;
    if (typeof listingId !== 'string' || !listingId || listingId.length > 180 ||
        state.listings.some(item => item.id === listingId && item.email !== email)) return fail(403, 'owner');
    if (!Array.isArray(frames) || frames.length < 4 || frames.length > 16 ||
        !frames.every(frame => squareFrame(frame) && validatedImageData(frame, 450000))) return fail(400, 'frames');
    const created = Date.now();
    if (spins.filter(entry => entry.owner === email && created - entry.created < day).length >= 120) return fail(429, 'rate');
    const active = new Set(state.listings.map(item => item.spin));
    const stale = spins.filter(entry => created - entry.created >= day && !active.has(entry.id));
    state.mediaSpins = spins.filter(entry => !stale.includes(entry));
    const spin = { owner: email, created, listingId };
    state.mediaSpins.push(spin);
    saveAsset(state, writeAppState, JSON.stringify(frames), spin);
    for (const entry of stale) fs.rmSync(storagePath(entry.id), { force: true });
    return reply({ id: spin.id });
  }
  if (!['thread', 'message'].includes(route)) return fail();
  let thread;
  if (id) {
    thread = threads.find(entry => entry.id === id && member(entry, email));
    if (!thread) return fail();
  } else {
    const sellerEmail = body.sellerEmail, context = body.context;
    if (!accounts.has(sellerEmail) || sellerEmail === email || typeof context !== 'string') return fail();
    thread = threads.find(t => t.buyerEmail === email && t.sellerEmail === sellerEmail && t.context === context);
    if (!thread) {
      const direct = context === 'seller:' + sellerEmail;
      const listing = state.listings.find(item => item.id === context && item.email === sellerEmail && item.status !== 'sold');
      if (!direct && (!listing || context.startsWith('order:'))) return fail();
      thread = { buyerEmail: email, sellerEmail, context, listingTitle: listing?.title || 'Bisedë me shitësin', messages: [] };
    }
  }
  if (route === 'thread') return reply({ thread: summary(thread), messages: thread.messages.map(publicMessage) });
  if (Number(me.profanityBlockedUntil) > Date.now()) return fail(403, 'blocked');
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text && !body.data || text.length > 2000) return fail(400, 'invalid');
  if (text && containsProfanity(text)) return fail(422, 'language');
  const created = Date.now();
  let rate = 0, uploads = 0;
  for (const t of threads) {
    if (!member(t, email)) continue;
    for (let i = t.messages.length - 1; i >= 0 && created - t.messages[i].created < 3600000; i--) {
      const m = t.messages[i];
      if (m.senderEmail !== email) continue;
      if (created - m.created < 60000) rate++;
      if (m.asset) uploads++;
    }
  }
  if (rate >= 60 || (body.data && uploads >= 60)) return fail(429, 'rate');
  const attachment = body.data && parseAttachment(body.data, validatedImageData);
  if (body.data && !attachment) return fail(400, 'media');
  if (!thread.id) { thread.id = randomUUID(); threads.push(thread); }
  const message = { id: randomUUID(), created, text, senderEmail: email };
  if (attachment) { message.kind = attachment.kind; message.mime = attachment.mime; }
  thread.messages.push(message);
  if(email===thread.buyerEmail && created-(thread.lastAway||0)>=12*3600000){
    const local=new Intl.DateTimeFormat('en-GB',{weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Europe/Belgrade'}).formatToParts(new Date(created));
    const {weekday,hour,minute}=Object.fromEntries(local.map(p=>[p.type,p.value]));
    const schedule=accounts.get(thread.sellerEmail)?.workHours?.[weekday.toLowerCase()];
    const now=hour+':'+minute;
    if(schedule?.closed||(schedule?.open&&schedule.close&&(now<schedule.open||now>=schedule.close))){
      thread.lastAway=created;
      thread.messages.push({id:randomUUID(),created:created+1,senderEmail:thread.sellerEmail,
        text:'Përgjigje automatike · Aktualisht jemi jashtë orarit të punës. Mesazhi yt u pranua.'});
    }
  }
  notify(state, thread, message, display(email));
  if (attachment) saveAsset(state, writeAppState, attachment.bytes, message, 'asset');
  else writeAppState(state);
  return reply({ thread: summary(thread), message: publicMessage(message) });
}

module.exports = { squareFrame, handleMedia, migrateMedia, addOrderChats };
