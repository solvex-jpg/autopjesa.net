'use strict';

const WANTED_STORAGE_KEY = 'autopjese-wanted-requests-v1';
let wantedRequests = (() => {
  if(location.protocol!=='file:')return [];
  try { return JSON.parse(localStorage.getItem(WANTED_STORAGE_KEY) || '[]'); }
  catch { return []; }
})();

function saveWantedLocally() {
  if(location.protocol!=='file:')return;
  try { localStorage.setItem(WANTED_STORAGE_KEY, JSON.stringify(wantedRequests)); }
  catch { toast('Kërkesa nuk u ruajt. Provo përsëri.'); }
}

const quoteSort=new Map();
const urgentRequest=item=>!item.closed&&item.urgentUntil>Date.now();
const withPost=(offer,units=1)=>['post','both'].includes(offer.deliveryMethod)&&offer.shippingPrice!=null
  ? Math.round((offer.priceEUR*units+Number(offer.shippingPrice))*100)/100 : null;
function quoteComparison(item,offers){
  if(offers.length<2)return '';
  const options=[['price','Çmimi i pjesës'],['post','Totali me postë'],['warranty','Garancia më e gjatë']];
  return `<section class="quote-summary"><label>Krahaso ofertat<select data-quote-sort="${safe(item.id)}">${options.map(([k,title])=>`<option value="${k}" ${quoteSort.get(item.id)===k?'selected':''}>${title}</option>`).join('')}</select></label>
    <div><table><thead><tr><th>Shitësi</th><th>Çmimi për copë</th><th>Me postë</th><th>Garancia</th></tr></thead><tbody>${offers.map(o=>`<tr><th>${safe(o.sellerName)}${o.verified?' ✓':''}${!o.valid?' · Joaktive':''}</th><td>${fmt(o.priceEUR)}</td><td>${withPost(o,item.units)==null?(o.deliveryMethod==='pickup'?'Në servis':'Pa çmim'):fmt(withPost(o,item.units))}</td><td>${o.warrantyMonths?Number(o.warrantyMonths)+' muaj':'Pa garanci'}</td></tr>`).join('')}</tbody></table></div><small>Totali me postë përfshin dërgesën. Montimi llogaritet veç.</small></section>`;
}
document.getElementById('wanted-request-grid').addEventListener('change',event=>{
  const field=event.target.closest('[data-quote-sort]');
  if(!field)return;
  quoteSort.set(field.dataset.quoteSort,field.value);
  renderWantedRequests();
  document.querySelector('[data-quote-sort="'+CSS.escape(field.dataset.quoteSort)+'"]')?.focus({preventScroll:true});
});
let intent='all',saleCount=0;
const requestFormFields=document.getElementById('wanted-form').elements;
requestFormFields.category.innerHTML=document.getElementById('listing-form').elements.category.innerHTML;
requestFormFields.bidHours.onchange=()=>{
  requestFormFields.days.closest('label').hidden=!!Number(requestFormFields.bidHours.value);
};
function setIntent(next){
  intent=next;
  document.querySelectorAll('[data-intent]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.intent===next)));
  document.getElementById('wanted-board').hidden=next==='sale';
  document.getElementById('stock-filter').hidden=next==='wanted';
}
document.querySelectorAll('[data-intent]').forEach(b=>b.onclick=()=>{
  if(b.dataset.intent==='wanted'&&window.photoMatches)clearListingFilters();
  setIntent(b.dataset.intent);
  renderWantedRequests();
});
window.resetIntent=()=>setIntent('all');
window.updateIntentResults=count=>{saleCount=count;renderWantedRequests()};
saleCount=Number(document.getElementById('listing-count').textContent);
document.querySelectorAll('a[href="#wanted-board"]').forEach(a=>a.addEventListener('click',()=>{
  if(intent==='sale'){setIntent('all');renderWantedRequests()}
}));
function requestMatches(row,search){
  if(!matchesPartCategory(row)||!search(row)||!compatibleWithVehicle(row))return false;
  if(vehicleFilter?.year&&row.year&&String(vehicleFilter.year)!==String(row.year))return false;
  if(conditionFilter&&row.preference&&row.preference!==conditionFilter)return false;
  if(priceRangeFilter){
    const [low,high]=priceRangeFilter.replace('+','').split('-').map(Number);
    if(!row.budget||row.budget<low||(high&&(low?row.budget>=high:row.budget>high)))return false;
  }
  return !window.photoMatches;
}
async function requestPhoto(file){
  if(!file?.size)return '';
  const src=await photoAsData(file,true);
  const image=new Image();
  image.src=src;
  await image.decode();
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=320;
  canvas.getContext('2d').drawImage(image,0,0,320,320);
  return canvas.toDataURL('image/jpeg',.74);
}
function renderWantedRequests() {
  const grid = document.getElementById('wanted-request-grid');
  const empty = document.getElementById('wanted-empty');
  const user = currentUser();
  const search=window.listingSearch(searchTerm);
  const visible = wantedRequests.filter(item => requestMatches(item,search)&&
    (item.email===user?.email||!item.offerUntil||item.offerUntil>Date.now()||item.offers?.length)&&Date.now() - Number(item.created || 0) < 30 * 86400000)
    .sort((a, b) => Number(urgentRequest(b))-Number(urgentRequest(a))||Number(b.created) - Number(a.created));
  const order=document.getElementById('sort-button').value;
  if(order==='old')visible.reverse();
  if(order==='cheap'||order==='dear')visible.sort((a,b)=>Number(!a.budget)-Number(!b.budget)||(a.budget-b.budget)*(order==='cheap'?1:-1));
  const sales=intent==='wanted'?0:saleCount;
  document.getElementById('listing-grid').hidden=!sales;
  document.getElementById('empty-state').hidden=intent==='wanted'||sales>0||(intent==='all'&&visible.length>0);
  document.getElementById('listing-count').textContent=sales+(intent==='sale'?0:visible.length);
  empty.hidden = visible.length > 0;
  empty.querySelector('b').textContent=wantedRequests.length?'Nuk u gjetën kërkesa':'Nuk ka kërkesa aktive';
  empty.querySelector('small').textContent=wantedRequests.length?'Provo të ndryshosh filtrat.':'Bëhu i pari që tregon çfarë pjese po kërkon.';
  const expanded=new Set([...grid.querySelectorAll('[data-wanted-offers]:not([hidden])')].map(node=>node.dataset.wantedOffers));
  grid.innerHTML = visible.map(item => {
    const fitment = [item.make, item.model, item.year].filter(Boolean).join(' · ');
    const own = user?.email === item.email;
    const offers = Array.isArray(item.offers) ? item.offers : [];
    const offerCount = Number(item.offerCount ?? offers.length) || 0;
    const ownOffers = offers.filter(offer => offer.sellerEmail === user?.email);
    const bidding=item.bidUntil&&!item.closed&&Date.now()<item.bidUntil;
    const auction=item.bidUntil?`<div class="bid-summary"><b>Ankand i kundërt · ${item.closed?'Mbyllur':bidding?'Aktiv':'Afati përfundoi'}</b><span>${item.bestPrice?'Më e ulëta: '+fmt(item.bestPrice):'Pa oferta aktive'} · ${offerCount} oferta</span><small>Çmimi i pjesës pa postë e montim · Afati ${safe(new Date(item.bidUntil).toLocaleString('sq-AL',{dateStyle:'short',timeStyle:'short'}))}</small></div>`:'';
    let actions = own
      ? `<button type="button" data-wanted-toggle="${safe(item.id)}">Shiko ofertat (${offerCount})</button><button class="wanted-delete" type="button" data-wanted-delete="${safe(item.id)}">Hiqe kërkesën</button>`
      : `<button class="wanted-chat" type="button" data-wanted-chat="${safe(item.email)}" data-wanted-name="${safe(item.name)}">Bisedo</button>${ownOffers.length ? `<button type="button" data-wanted-toggle="${safe(item.id)}">Oferta ime (${ownOffers.length})</button>` : `<button class="wanted-send-offer" type="button" data-wanted-offer="${safe(item.id)}">Dërgo ofertë</button>`}`;
    if(!own&&item.bidUntil){
      actions=ownOffers.length?'<button type="button" data-wanted-toggle="'+safe(item.id)+'">Oferta ime</button>':'';
      if(bidding&&item.bestPrice!==0.01)actions+='<button type="button" class="wanted-send-offer" data-wanted-offer="'+safe(item.id)+'">'+(ownOffers.length?'Ule ofertën':'Ofro çmim')+'</button>';
    }
    if(!own&&item.offerUntil<=Date.now()&&!item.bidUntil)actions=ownOffers.length?'<button type="button" data-wanted-toggle="'+safe(item.id)+'">Oferta ime</button>':'';
    const mode=quoteSort.get(item.id);
    const rank=o=>mode==='post'?withPost(o,item.units)??Infinity:mode==='warranty'?-(o.warrantyMonths||0):o.priceEUR;
    const visibleOffers=own?[...offers].sort((a,b)=>Number(b.valid)-Number(a.valid)||rank(a)-rank(b)||a.priceEUR-b.priceEUR):ownOffers;
    const offerCards = visibleOffers.length ? visibleOffers.map(offer => `<article class="wanted-offer-card"><div><b>${safe(offer.productTitle)}</b><small>${safe(offer.sellerName)}${offer.verified?' · ✓ Biznes i verifikuar':''} · ${safe(offer.condition || 'Gjendja nuk është shënuar')}${offer.deliveryMethod ? ` · ${safe(deliveryName(offer.deliveryMethod))}` : ''}</small><small>Garancia · ${Number(offer.warrantyMonths)||0} muaj ${offer.shippingPrice!=null&&offer.deliveryMethod!=='pickup'?' · Posta '+fmt(offer.shippingPrice):''}</small>${offer.installationAvailable ? `<small>Montimi në servis: +${fmt(offer.installationPrice)}</small>` : ''}${offer.message ? `<p>${safe(offer.message)}</p>` : ''}</div><strong>${fmt(offer.priceEUR)}</strong><button type="button" class="wanted-chat" data-wanted-chat="${safe(offer.sellerEmail)}" data-wanted-name="${safe(offer.sellerName)}" data-wanted-listing="${safe(offer.listingId)}">Bisedo</button><button type="button" class="wanted-product-link" data-offer-listing="${safe(offer.listingId)}">Shiko pjesën</button>${own&&offer.ordered?'<small>Porositur</small>':own&&offer.accepted?'<button data-deal="'+safe(offer.dealId)+'">Vazhdo me porosinë</button>':own&&offer.valid&&!item.closed?'<button data-choose="'+safe(offer.id)+'">Zgjidh ofertën</button>':''}</article>`).join('') : own ? '<p class="wanted-no-offers">Ende nuk ke oferta. Shitësit mund të të dërgojnë ofertë për pjesën që po kërkon.</p>' : '';
    return `<article class="wanted-request-card" data-request-id="${safe(item.id)}" tabindex="-1">${item.reference?'<img class="request-photo" loading="lazy" src="'+safe(item.reference)+'" alt="">':'<span class="wanted-request-icon" aria-hidden="true">⌕</span>'}<div class="wanted-request-copy"><span class="intent-label wanted">Kërkohet</span>${urgentRequest(item)?'<strong class="quote-urgent">Urgjente</strong>':''}<b>${safe(item.title)}</b><small>${Number(item.units)||1} copë${item.budget?' · Deri '+fmt(item.budget)+' për copë':''}${item.preference?' · '+safe(item.preference):''}${item.offerUntil&&!item.bidUntil?(item.offerUntil<=Date.now()?' · Afati përfundoi':' · Deri më '+safe(new Date(item.offerUntil).toLocaleString(window.getSiteLocale(),{dateStyle:'short',timeStyle:'short'}))):''}</small><small>${safe(item.category)} · ${safe(fitment)} · ${safe(item.city)} · ${safe(timeAgo(item.created))}</small>${item.description ? `<p>${safe(item.description)}</p>` : ''}${own&&item.autoMatch?'<small>Shitës të njoftuar · '+Number(item.sellerCount||0)+'</small>':item.suggested?'<small>Përputhet me stokun tënd</small>':''}${auction}<div class="wanted-request-actions">${actions}</div>${offerCards ? `<div class="wanted-offer-list" data-wanted-offers="${safe(item.id)}" ${expanded.has(item.id)?'':'hidden'}>${own?quoteComparison(item,visibleOffers):''}${offerCards}</div>` : ''}</div></article>`;
  }).join('');
}

function deliveryName(method) {
  return ({ post: 'Me postë', pickup: 'Marrje në servis', both: 'Postë ose servis' })[method] || method;
}

function openWantedOffer(requestId) {
  const user = currentUser();
  if (!user) {
    toast('Hyr në llogari për të dërguar ofertë.');
    openAuth('login');
    return;
  }
  const request = wantedRequests.find(item => item.id === requestId);
  if (!request || request.email === user.email) return;
  const products = listings.filter(item => item.email === user.email && item.status !== 'sold'&&stockCount(item)>=(request.units||1));
  if (!products.length) {
    toast('Për ofertë duhet të kesh sasinë e kërkuar në stok.');
    return;
  }
  const select = document.getElementById('wanted-offer-product');
  select.innerHTML = products.map(item => `<option value="${safe(item.id)}">${safe(item.title)} · ${fmt(item.price)}</option>`).join('');
  document.getElementById('wanted-offer-form').reset();
  select.value = products.find(x=>x.id===request.suggested)?.id||products[0].id;
  document.getElementById('wanted-offer-form').dataset.requestId = requestId;
  document.getElementById('wanted-offer-error').textContent = '';
  updateWantedOfferProduct();
  showModal('wanted-offer-modal');
}

function updateWantedOfferProduct() {
  const form = document.getElementById('wanted-offer-form');
  const item = listings.find(entry => entry.id === form.elements.listingId.value && entry.email === currentUser()?.email && entry.status !== 'sold');
  if (!item) return;
  const req=wantedRequests.find(row=>row.id===form.dataset.requestId);
  const max=req?.bestPrice?Math.min(Number(item.price),(Math.round(req.bestPrice*100)-1)/100):Number(item.price);
  form.elements.price.max=max.toFixed(2);
  form.elements.price.value=req?.bidUntil?'':max.toFixed(2);
  form.elements.price.placeholder='Deri '+max.toFixed(2)+' €';
  document.getElementById('wanted-offer-product-info').textContent = `${req?.units||1} copë · Ofro çmimin për copë · ${item.condition || 'Gjendja nuk është shënuar'} · ${deliveryName(item.deliveryMethod || '')}${item.installationAvailable ? ` · Montim +${fmt(item.installationPrice)}` : ''}`;
}

let wantedVersion=0;
async function refreshWantedRequests() {
  if(location.protocol==='file:')return;
  const version=++wantedVersion;
  try {
    const response = await fetch('/api/wanted', { credentials: 'same-origin', cache: 'no-store' });
    if (!response.ok) throw new Error('API unavailable');
    const data = await response.json();
    if(version!==wantedVersion)return;
    wantedRequests = Array.isArray(data.requests) ? data.requests : [];
    saveWantedLocally();
    document.getElementById('wanted-board-note').textContent = 'Kërkesat aktive qëndrojnë në faqe për 30 ditë. Biseda bëhet përmes AUTOPJESA.NET.';
    renderWantedRequests();
  } catch {
    document.getElementById('wanted-board-note').textContent = 'Në këtë version kërkesat ruhen në këtë shfletues. Për t’i parë të gjithë, serveri duhet të jetë aktiv.';
  }
}

document.getElementById('wanted-create').addEventListener('click', () => {
  if (!currentUser()) {
    toast('Hyr ose krijo llogari për të publikuar kërkesë.');
    openAuth('register','wanted');
    return;
  }
  const requestForm=document.getElementById('wanted-form');
  requestForm.reset();
  const fields=requestForm.elements;
  fields.autoMatch.disabled=false;
  fields.bidHours.onchange();
  const vehicle=vehicleFilter;
  if(vehicle){
    fields.make.value=vehicle.make;
    fields.model.value=vehicle.model.split(' · ')[0];
    fields.year.value=vehicle.year||'';
  }
  if([...fields.category.options].some(o=>o.value===activeFilter))fields.category.value=activeFilter;
  fields.preference.value=conditionFilter;
  fields.title.value=document.getElementById('search-input').value.trim().slice(0,90);
  document.getElementById('wanted-error').textContent = '';
  showModal('wanted-modal');
});

document.getElementById('wanted-form').addEventListener('submit', async event => {
  event.preventDefault();
  const user = currentUser();
  const form = event.currentTarget;
  const data = new FormData(form);
  const error = document.getElementById('wanted-error');
  const submit = form.querySelector('[type="submit"]');
  if (!user) {
    closeModals();
    openAuth('register','wanted');
    return;
  }
  const title = String(data.get('title') || '').trim();
  const description = String(data.get('description') || '').trim();
  const make = String(data.get('make') || '').trim();
  const model = String(data.get('model') || '').trim();
  if (containsProfanity(`${title} ${description} ${make} ${model}`)) {
    const locked = recordProfanityStrike(user);
    error.textContent = locked ? 'Llogaria u bllokua për 24 orë.' : 'Kërkesa përmban fjalë fyese. Hiqi para publikimit.';
    return;
  }
  const request = {
    id: crypto.randomUUID(), title, description, make, model, bidHours:Number(data.get('bidHours')), urgent:data.has('urgent'), autoMatch:data.has('autoMatch')||data.has('urgent'), oem:String(data.get('oem')||'').trim(),
    units:Number(data.get('units')),budget:data.get('budget')?Number(data.get('budget')):null,
    preference:data.get('preference'),days:Number(data.get('days')),
    category: String(data.get('category') || '').trim(),
    year: String(data.get('year') || '').trim(), city: String(data.get('city') || '').trim(),
    name: user.accountType === 'business' && user.businessName ? user.businessName : user.name,
    email: user.email, created: Date.now()
  };
  if(request.bidHours&&location.protocol==='file:'){error.textContent='Për ankand hape www.autopjesa.net.';return}
  submit.disabled = true;
  error.textContent = '';
  try {
    request.reference=await requestPhoto(data.get('reference'));
    request.offerUntil=request.created+(request.bidHours||request.days*24)*3600000;
    if(request.urgent)request.urgentUntil=request.created+86400000;
    if(location.protocol==='file:'){wantedRequests.unshift(request);saveWantedLocally();toast('Kërkesa u ruajt vetëm në këtë pajisje.');}
    else {
    const response=await fetch('/api/wanted',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)});
    const result=await response.json();
    if(!response.ok)throw Error(result.message||'Kërkesa nuk u ruajt.');
    wantedRequests=result.requests;
    toast(request.autoMatch?'Shitës të njoftuar · '+result.sellerCount:'Kërkesa u publikua.');
    }
  } catch(e) {
    error.textContent=e.message;return;
  } finally {
    submit.disabled = false;
  }
  clearListingFilters();
  setIntent('wanted');
  renderWantedRequests();
  closeModals();
  document.getElementById('wanted-board').scrollIntoView({ behavior: 'smooth', block: 'center' });
});

document.getElementById('wanted-request-grid').addEventListener('click', async event => {
  const choice=event.target.closest('[data-choose],[data-deal]');
  if(choice){
    if(choice.dataset.deal)return window.openListingOffers(choice.dataset.deal);
    if(!confirm('Ta zgjedhësh këtë ofertë dhe ta mbyllësh kërkesën për oferta të tjera?'))return;
    choice.disabled=true;
    try{
      const requestId=choice.closest('[data-request-id]').dataset.requestId;
      const res=await fetch('/api/wanted/choose',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestId,offerId:choice.dataset.choose})});
      const result=await res.json();
      if(!res.ok)throw Error(result.message||'Oferta nuk është aktive.');
      await refreshWantedRequests();
      window.openListingOffers(result.dealId);
    }catch(e){toast(e.message)}finally{choice.disabled=false}
    return;
  }
  const chat = event.target.closest('[data-wanted-chat]');
  if (chat) {
    openChat(chat.dataset.wantedChat, chat.dataset.wantedName, chat.dataset.wantedListing || '');
    return;
  }
  const product = event.target.closest('[data-offer-listing]');
  if (product) { closeModals(); openDetail(product.dataset.offerListing); return; }
  const offerButton = event.target.closest('[data-wanted-offer]');
  if (offerButton) { openWantedOffer(offerButton.dataset.wantedOffer); return; }
  const toggleOffers = event.target.closest('[data-wanted-toggle]');
  if (toggleOffers) {
    const panel = document.querySelector(`[data-wanted-offers="${CSS.escape(toggleOffers.dataset.wantedToggle)}"]`);
    if (panel) panel.hidden = !panel.hidden;
    return;
  }
  const remove = event.target.closest('[data-wanted-delete]');
  if (!remove) return;
  const user = currentUser();
  if(location.protocol!=='file:'){
    try{
      const response=await fetch('/api/wanted/remove',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestId:remove.dataset.wantedDelete})});
      const result=await response.json();
      if(!response.ok)throw Error(result.message||'Kërkesa nuk u hoq.');
      wantedRequests=result.requests;renderWantedRequests();
    }catch(e){toast(e.message)}
    return;
  }
  wantedRequests = wantedRequests.filter(item => !(item.id === remove.dataset.wantedDelete && item.email === user?.email));
  saveWantedLocally();
  renderWantedRequests();

});

document.getElementById('wanted-offer-product').addEventListener('change', updateWantedOfferProduct);
document.getElementById('wanted-offer-form').addEventListener('submit', async event => {
  event.preventDefault();
  const user = currentUser();
  const form = event.currentTarget;
  const data = new FormData(form);
  const error = document.getElementById('wanted-offer-error');
  const submit = form.querySelector('[type="submit"]');
  const request = wantedRequests.find(item => item.id === form.dataset.requestId);
  const product = listings.find(item => item.id === String(data.get('listingId')) && item.email === user?.email && item.status !== 'sold');
  const message = String(data.get('message') || '').trim();
  if (!user || !request || !product) { error.textContent = 'Njoftimi ose produkti nuk është më i disponueshëm.'; return; }
  if (containsProfanity(message)) {
    const locked = recordProfanityStrike(user);
    error.textContent = locked ? 'Llogaria u bllokua për 24 orë.' : 'Mesazhi përmban fjalë fyese. Hiqi para dërgimit.';
    return;
  }
  const offer = {
    id: crypto.randomUUID(), requestId: request.id, listingId: product.id,
    productTitle: product.title, sellerEmail: user.email,
    sellerName: user.accountType === 'business' && user.businessName ? user.businessName : user.name,
    condition: product.condition || '', deliveryMethod: product.deliveryMethod || '',
    installationAvailable: Boolean(product.installationAvailable),
    installationPrice: Number(product.installationPrice) || 0,
    priceEUR: Number(data.get('price')), message, created: Date.now()
  };
  if (!Number.isFinite(offer.priceEUR) || offer.priceEUR <= 0) { error.textContent = 'Vendos një çmim të vlefshëm.'; return; }
  submit.disabled = true;
  error.textContent = '';
  let apiFailure = '';
  try {
    const response = await fetch('/api/wanted/offers', {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ requestId: request.id, listingId: product.id, priceEUR: offer.priceEUR, message })
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      if (result.error === 'seller_product_not_found') apiFailure = 'Pjesa nuk është më në shitje. Sinkronizo njoftimet e tua me serverin dhe provo përsëri.';
      else apiFailure = result.error === 'own_request' ? 'Nuk mund t’i dërgosh ofertë kërkesës sate.' : 'Oferta nuk u pranua nga serveri. Rifresko faqen dhe provo përsëri.';
      apiFailure=result.message||apiFailure;throw new Error(apiFailure);
    }
    await refreshWantedRequests();
    toast('Oferta u dërgua te blerësi.');
  } catch {
    if (apiFailure||location.protocol!=='file:') {
      error.textContent=apiFailure||'Nuk u konfirmua oferta. Kontrollo lidhjen dhe rifresko kërkesat.';
      if(request.bidUntil)await refreshWantedRequests();
      return;
    }
    request.offers = Array.isArray(request.offers) ? request.offers : [];
    request.offers.push(offer);
    request.offerCount = request.offers.length;
    saveWantedLocally();
    renderWantedRequests();
    toast('Oferta u ruajt në këtë shfletues; serveri nuk është aktiv për shpërndarje.');
  } finally { submit.disabled = false; }
  closeModals();
});

renderWantedRequests();
refreshWantedRequests();
window.addEventListener('autopjese-data-synced', () => refreshWantedRequests());

let wantedViewer=currentUser()?.email;
window.addEventListener('autopjese:account-change',()=>{
  if(location.protocol==='file:'||wantedViewer===currentUser()?.email)return;
  wantedViewer=currentUser()?.email;wantedRequests=[];renderWantedRequests();refreshWantedRequests();
});

if(location.protocol!=='file:')setInterval(()=>{
  if(!document.hidden&&wantedRequests.some(item=>item.bidUntil&&!item.closed&&item.bidUntil>Date.now()-30000)&&document.getElementById('wanted-board').getBoundingClientRect().top<innerHeight&&document.getElementById('wanted-board').getBoundingClientRect().bottom>0)refreshWantedRequests();
},20000);
