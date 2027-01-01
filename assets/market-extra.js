(() => {
  const el=id=>document.getElementById(id);
  const tr=(sq,en)=>document.documentElement.lang==='en'?en:sq;
  const icon=d=>`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const nav=document.createElement('nav');
  nav.id='ap-mobile';
  nav.setAttribute('aria-label','Navigimi kryesor');
  const actions=[
    ['Kryefaqja','Home','M3 10l9-7 9 7v11h-6v-7H9v7H3Z',()=>home('kryefaqja')],
    ['Kërko','Search','M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',()=>home('search-input')],
    ['Publiko','Sell','M5 12h14M12 5v14',()=>el('publish-button').click()],
    ['Bisedat','Chats','M21 11a9 8 0 0 1-12 7.6L3 21l1.4-5.7A9 8 0 1 1 21 11ZM8 10h8m-8 4h5',()=>currentUser()?openChatInbox():openAuth('login')],
    ['Shporta','Cart','M2 3h3l3 13h11l3-9H6M10 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0Zm10 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z',()=>openCustomerOrders('cart')]
  ];
  function home(id){
    hideFinancePage(true);hideCustomerOrders(true);
    el(id).scrollIntoView({block:id==='search-input'?'center':'start'});
    if(id==='search-input')el(id).focus({preventScroll:true});
  }
  for(const [sq,en,d,click] of actions){
    const b=document.createElement('button');
    b.type='button';b.innerHTML=icon(d)+'<span>'+tr(sq,en)+'</span>';
    b.onclick=()=>{el('account-menu').hidden=true;click()};
    nav.append(b);
  }
  document.body.append(nav);
  function badge(){
    const count=Number(el('cart-count').textContent)||0;
    nav.lastElementChild.dataset.count=count?String(count):'';
  }
  new MutationObserver(badge).observe(el('cart-count'),{childList:true,subtree:true,characterData:true});badge();
  addEventListener('ap:cart-added',()=>{
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const cart=nav.offsetWidth?nav.lastElementChild:el('cart-button');
    const end=cart.getBoundingClientRect(),start=document.querySelector('#detail-content .detail-photo')?.getBoundingClientRect();
    if(!start||!end.width)return;
    const token=document.createElement('div');token.className='ap-fly';token.innerHTML=icon(actions[4][2]);
    document.body.append(token);
    const position=(x,y,s)=>'translate('+(x-20)+'px,'+(y-20)+'px) scale('+s+')';
    token.animate([{transform:position(start.left+start.width/2,Math.max(60,start.top+start.height/2),1.15)},{transform:position(end.left+end.width/2,end.top+end.height/2,.55)}],{duration:490,easing:'cubic-bezier(.3,0,.3,1)'}).onfinish=()=>{
      token.remove();cart.animate([{scale:1},{scale:1.16},{scale:1}],{duration:260});
    };
  });
  window.refreshMarketStock=async()=>{
    const email=currentUser()?.email;
    try{
      const res=await fetch('/api/listings',{cache:'no-store'});
      const data=await res.json();
      if(!res.ok||currentUser()?.email!==email)return;
      listings=[...listings.filter(x=>!x.email),...data.listings];renderListings();
    }catch{toast('Rifresko faqen për të parë stokun e fundit.')}
  };
  const recent=document.createElement('section');
  recent.className='ap-recent';recent.hidden=true;
  el('empty-state').after(recent);
  function historyList(add){
    const key='ap:recent:'+(currentUser()?.email||'guest');
    let ids=[];
    try{
      const saved=JSON.parse(localStorage.getItem(key)||'[]');
      if(Array.isArray(saved))ids=saved;
      if(add===false)ids=[];
      if(typeof add==='string')ids=[add,...ids.filter(x=>x!==add)].slice(0,12);
      if(add!==undefined)localStorage.setItem(key,JSON.stringify(ids));
    }catch{}
    const items=ids.map(id=>listings.find(x=>x.id===id&&x.status!=='sold')).filter(Boolean);
    recent.hidden=!items.length;
    recent.innerHTML=`<header><h3>${tr('Shikuar së fundmi','Recently viewed')}</h3><button type="button">${tr('Pastro historikun','Clear history')}</button></header><div>${items.map(x=>`<button type="button" data-recent="${safe(x.id)}">${demoArt(x)||(x.photo?`<img src="${safe(x.photo)}" alt="">`:icon(actions[1][2]))}<span>${safe(x.title)}<b>${fmt(x.price)}</b></span></button>`).join('')}</div>`;
  }
  recent.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.recent)openDetail(b.dataset.recent);else historyList(false);
  };
  addEventListener('ap:viewed',e=>historyList(e.detail));
  addEventListener('autopjese:account-change',()=>historyList());
  new MutationObserver(()=>historyList()).observe(el('listing-grid'),{childList:true});
  historyList();
  const find=el('wanted-create');
  window.openWantedComposer=()=>find.click();
  find.textContent=tr('Gjeje pjesën për mua','Find my part');
  const request=document.createElement('button');
  request.type='button';request.textContent=find.textContent;
  request.onclick=window.openWantedComposer;el('empty-state').append(request);
  const form=el('wanted-form');
  form.querySelector('[type=submit],button:not([type])').insertAdjacentHTML('beforebegin','<label class="full-field">Kodi OEM (opsional)<input name="oem" maxlength="40" placeholder="p.sh. 5Q0615301"></label><label class="full-field ap-check"><input type="checkbox" name="autoMatch" checked> Njofto shitësit që kanë pjesë të përafërt në stok</label>');
  window.openWantedRequest=async id=>{
    clearListingFilters();await refreshWantedRequests();hideFinancePage(true);hideCustomerOrders(true);
    const card=document.querySelector('[data-request-id="'+CSS.escape(id)+'"]');
    if(!card)return toast('Kërkesa nuk është më aktive.');
    const offers=card.querySelector('.wanted-offer-list');if(offers)offers.hidden=false;
    card.scrollIntoView({block:'center'});card.focus({preventScroll:true});
  };
  window.apUI={el,icon,tr};
})();

// Keep the vehicle picker and seller stories together above the categories.
(()=>{
  const {el,tr}=window.apUI;
  const stories=el('site-stories'),categories=document.querySelector('.site-discover');
  if(stories&&categories)categories.before(stories);
  el('quick-quotes').onclick=event=>{
    event.preventDefault();
    el('wanted-board').scrollIntoView({block:'start'});
    if(currentUser())el('wanted-create').click();
    else el('wanted-create').focus({preventScroll:true});
  };
  const form=el('wanted-form');
  form.elements.urgent.onchange=()=>{
    if(form.elements.urgent.checked)form.elements.autoMatch.checked=true;
    form.elements.autoMatch.disabled=form.elements.urgent.checked;
  };
  const install=document.createElement('button');
  install.type='button';install.className='ap-install';
  install.textContent=tr('Instalo AUTOPJESA','Install AUTOPJESA');
  document.querySelector('.footer-brand')?.append(install);
  let promptEvent;
  const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  install.hidden=!apple||matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  window.addEventListener('beforeinstallprompt',event=>{
    event.preventDefault();promptEvent=event;install.hidden=false;
  });
  window.addEventListener('appinstalled',()=>{install.hidden=true;promptEvent=null});
  install.onclick=async()=>{
    if(!promptEvent)return toast(tr('Në Safari, prek Ndaj dhe pastaj Shto në ekranin kryesor.','In Safari choose Share, then Add to Home Screen.'));
    const event=promptEvent;promptEvent=null;install.hidden=true;
    await event.prompt();
  };
  // Only show public city names, never the visitor's precise position.
  window.nearbyPlot=results=>{
    const cities=[...new Set(results.map(r=>r.item.city).filter(city=>Object.hasOwn(kosovoCityCoordinates,city)))];
    if(!cities.length)return '';
    const occupied=[];
    const pins=cities.map((city,index)=>{
      const [lat,lon]=kosovoCityCoordinates[city];
      const x=Math.round(36+(lon-20.28)*155), y=Math.round(230-(lat-42.2)*233);
      let py=y;
      while(occupied.some(([a,b])=>Math.hypot(a-x,b-py)<35))py+=35;
      occupied.push([x,py]);
      return `<button type="button" title="${safe(city)}" aria-label="${safe(city)}" data-near-city="${safe(city)}" aria-pressed="false" style="left:${x/2.9}%;top:${py/2.7}%">${index+1}</button>`;
    }).join('');
    return `<div class="city-plot"><div><svg viewBox="0 0 290 270" aria-hidden="true"><path fill="#469c8c23" stroke="#559b91" d="M15 126 42 94 72 83 92 43 124 12 155 52 191 20 224 74 219 98 277 140 249 185 201 207 174 249 143 224 123 260 82 224 35 197Z"/></svg>${pins}</div><div><b>${tr('Harta e rezultateve','Results map')}</b><small>${tr('Pozita të përafërta. Prek qytetin për të filtruar.','Approximate positions. Tap a city to filter.')}</small>${cities.map((city,i)=>`<button type="button" data-near-city="${safe(city)}" aria-pressed="false">${i+1} · ${safe(city)}</button>`).join('')}</div></div>`;
  };
  el('nearby-results').addEventListener('click',e=>{
    const button=e.target.closest('[data-near-city]');
    if(!button)return;
    const city=button.getAttribute('aria-pressed')==='true'?'':button.dataset.nearCity;
    for(const b of e.currentTarget.querySelectorAll('[data-near-city]'))b.setAttribute('aria-pressed',String(b.dataset.nearCity===city));
    for(const b of e.currentTarget.querySelectorAll('[data-nearby-listing]')){
      b.hidden=!!city&&listings.find(l=>l.id===b.dataset.nearbyListing)?.city!==city;
    }
  });
})();
