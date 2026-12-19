// The browser parses files locally. Both the preview and the API validate the same fields.
(function (root, build) {
  const api = build();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.apSellerImport = api;
})(globalThis, () => {
  'use strict';
  const maxRows = 300, maxBytes = 4 * 1024 * 1024;
  const categories = ['Motor','Frena','Karroceri','Elektrike','Goma & disqe','Goma','Fellne','Filtra','Ndriçim','Amortizatorë','Pajisje servisi','Tjetër'];
  const english = ['Engine','Brakes','Bodywork','Electrical','Tyres & rims','Tyres','Rims','Filters','Lighting','Shock absorbers','Workshop equipment','Other'];
  const aliases = {
    title: ['Titulli','Emri','Produkt','Produkti','Title','Name','Product'],
    category: ['Kategoria','Category'], make: ['Marka','Brand','Make'], model: ['Modeli','Model'],
    oem: ['OEM','Kodi OEM','OEM code'], condition: ['Gjendja','Condition'], price: ['Çmimi','Price','Price EUR','Çmimi EUR'],
    quantity: ['Sasia','Stoku','Quantity','Stock','Qty'], city: ['Qyteti','City'], description: ['Përshkrimi','Description'],
    deliveryMethod: ['Dërgesa','Dorëzimi','Delivery','Delivery method'], shippingPrice: ['Posta','Çmimi i postës','Shipping','Shipping price']
  };
  const clean = s => String(s ?? '').trim();
  const normalize = s => clean(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g,'');
  const fields = new Map(Object.entries(aliases).flatMap(([key, names]) => [key, ...names].map(name => [normalize(name), key])));
  const money = s => /^\d{1,7}([,.]\d{1,2})?$/.test(clean(s)) ? Number(clean(s).replace(',','.')) : NaN;
  function validate(row) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) return { error: 'row' };
    const item = {};
    for (const [key, max] of Object.entries({ title: 120, make: 50, model: 80, oem: 40, city: 50, description: 600 })) {
      if (row[key] != null && !['string','number'].includes(typeof row[key])) return { error: key };
      item[key] = clean(row[key]);
      if (item[key].length > max || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(item[key])) return { error: key };
    }
    item.oem = item.oem.toUpperCase();
    const category = normalize(row.category);
    item.category = categories.find((name,i) => [normalize(name), normalize(english[i])].includes(category));
    if (!item.category) return { error: 'category' };
    if (!item.make && item.category === 'Pajisje servisi') item.make = 'Të ndryshme';
    for (const key of ['title','make','city']) if (!item[key]) return { error: key };
    const condition = normalize(row.condition);
    if (!['ere','eperdorur','new','used'].includes(condition)) return { error: 'condition' };
    item.condition = ['ere','new'].includes(condition) ? 'E re' : 'E përdorur';
    item.price = money(row.price);
    if (!Number.isFinite(item.price) || item.price > 1000000) return { error: 'price' };
    if (!/^\d{1,4}$/.test(clean(row.quantity))) return { error: 'quantity' };
    item.quantity = Number(row.quantity);
    const delivery = normalize(row.deliveryMethod);
    if (['pickup','servis','marrjeneservis',''].includes(delivery)) item.deliveryMethod = 'pickup';
    else if (['post','poste','meposte','shipping'].includes(delivery)) item.deliveryMethod = 'post';
    else if (['tedyja','tedyjat','both'].includes(delivery)) item.deliveryMethod = 'both';
    else return { error: 'deliveryMethod' };
    item.shippingPrice = item.deliveryMethod === 'pickup' ? null : money(row.shippingPrice);
    if (item.shippingPrice !== null && (!Number.isFinite(item.shippingPrice) || item.shippingPrice > 1000000)) return { error: 'shippingPrice' };
    return { item };
  }
  function csv(text) {
    text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const first = text.split('\n', 1)[0], delimiter = [';', '\t', ','].sort((a,b) => first.split(b).length - first.split(a).length)[0];
    let row = [], cell = '', quoted = false;
    const rows = [];
    for (let i = 0; i <= text.length; i++) {
      const ch = text[i] ?? '\n';
      if (ch === '"') {
        if (quoted && text[i+1] === '"') { cell += '"'; i++; }
        else if (quoted || !cell) quoted = !quoted;
        else throw Error('file');
      } else if (!quoted && (ch === delimiter || ch === '\n')) {
        row.push(cell); cell = '';
        if (row.length > 100) throw Error('columns');
        if (ch === '\n') {
          if (row.some(clean)) rows.push(row);
          if (rows.length > maxRows + 1) throw Error('limit');
          row = [];
        }
      } else cell += ch;
    }
    if (quoted) throw Error('file');
    return rows;
  }
  function records(rows) {
    if (rows.length < 2) throw Error('empty');
    if (rows.length > maxRows + 1) throw Error('limit');
    const headers = rows[0].map(name => fields.get(normalize(name)));
    const known = headers.filter(Boolean);
    if (new Set(known).size !== known.length || ['title','category','condition','price','quantity','city'].some(k => !known.includes(k))) throw Error('columns');
    return rows.slice(1).map(row => Object.fromEntries(known.map(key => [key, row[headers.indexOf(key)] ?? ''])));
  }
  function template(en) {
    const names = en ? Object.keys(aliases) : Object.values(aliases).map(arr => arr[0]);
    return '\uFEFF' + names.join(';') + '\r\n' +
      (en ? 'Front brake disc;Brakes;Volkswagen;Golf 7;5Q0615301;New;55;8;Prishtinë;Front axle;both;3'
          : 'Disk frenash;Frena;Volkswagen;Golf 7;5Q0615301;E re;55;8;Prishtinë;Boshti i përparmë;Të dyja;3') + '\r\n';
  }

  // XLSX is a ZIP archive. Only decompress the first worksheet and the shared-string table.
  async function xlsx(buffer) {
    const view = new DataView(buffer), bytes = new Uint8Array(buffer), decoder = new TextDecoder();
    const u16 = p => view.getUint16(p,true), u32 = p => view.getUint32(p,true);
    let end = bytes.length - 22;
    while (end >= Math.max(0,bytes.length-65557) && u32(end) !== 0x06054b50) end--;
    if (end < 0 || u32(end) !== 0x06054b50 || u16(end+10) > 2048) throw Error('file');
    const files = new Map();
    for (let i = 0, p = u32(end+16); i < u16(end+10); i++) {
      if (u32(p) !== 0x02014b50) throw Error('file');
      const name = decoder.decode(bytes.subarray(p+46,p+46+u16(p+28)));
      files.set(name, { method:u16(p+10), size:u32(p+20), length:u32(p+24), local:u32(p+42) });
      p += 46 + u16(p+28) + u16(p+30) + u16(p+32);
    }
    const sheet = [...files.keys()].filter(k => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort((a,b) => a.localeCompare(b,'en',{numeric:true}))[0];
    if (!sheet) throw Error('file');
    async function xml(name) {
      const f = files.get(name);
      if (!f || f.length > maxBytes || ![0,8].includes(f.method) || u32(f.local) !== 0x04034b50) throw Error('file');
      const start = f.local + 30 + u16(f.local+26) + u16(f.local+28);
      if (start + f.size > bytes.length) throw Error('file');
      let stream = new Blob([bytes.subarray(start,start+f.size)]).stream();
      if (f.method === 8) {
        if (!globalThis.DecompressionStream) throw Error('unsupported');
        stream = stream.pipeThrough(new DecompressionStream('deflate-raw'));
      }
      const reader = stream.getReader();
      let length = 0, text = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        length += value.length;
        if (length > maxBytes || length > f.length) { await reader.cancel(); throw Error('file'); }
        text += decoder.decode(value, { stream:true });
      }
      text += decoder.decode();
      if (length !== f.length || /<!DOCTYPE|<!ENTITY/i.test(text)) throw Error('file');
      const doc = new DOMParser().parseFromString(text,'application/xml');
      if (doc.querySelector('parsererror')) throw Error('file');
      return doc;
    }
    const shared = files.has('xl/sharedStrings.xml') ? [...(await xml('xl/sharedStrings.xml')).querySelectorAll('si')].map(s => s.textContent) : [];
    const doc = await xml(sheet), rows = [];
    for (const node of doc.querySelectorAll('sheetData > row')) {
      const row = [];
      for (const cell of node.querySelectorAll('c')) {
        const col = (cell.getAttribute('r') || '').match(/^[A-Z]+/)?.[0];
        const n = col ? [...col].reduce((v,s) => v*26 + s.charCodeAt(0)-64,0)-1 : row.length;
        if (n > 99) throw Error('columns');
        if (cell.querySelector('f') || cell.getAttribute('t') === 'e') throw Error('formula');
        const raw = cell.querySelector('v')?.textContent ?? '', type = cell.getAttribute('t');
        row[n] = type === 's' ? shared[Number(raw)] ?? '' : type === 'inlineStr' ? cell.querySelector('is')?.textContent ?? '' : raw;
      }
      if (row.some(clean)) rows.push(row);
      if (rows.length > maxRows + 1) throw Error('limit');
    }
    return rows;
  }
  async function parse(file) {
    if (!file.size || file.size > maxBytes) throw Error('size');
    if (/\.xlsx$/i.test(file.name)) return records(await xlsx(await file.arrayBuffer()));
    if (/\.csv$/i.test(file.name)) return records(csv(await file.text()));
    throw Error('file');
  }
  return { parse, csv, records, validate, template, categories, english, aliases, maxRows };
});
