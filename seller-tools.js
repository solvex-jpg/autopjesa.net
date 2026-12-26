(() => {
  if(location.protocol==='file:')return;
  const {el,icon,tr}=window.apUI;
  const labels={invalid_customer:"Emri i përdoruesit nuk u gjet.",missing_shop:tr('Ky profil nuk ekziston.','This profile does not exist.'),invalid_coupon:'Kuponi nuk vlen për këtë shitës.',invalid_slug:'Përdor 2–60 shkronja të vogla, numra ose viza.',slug_taken:'Kjo adresë është zënë.',invalid_code:'Kodi kërkon 3–24 shkronja, numra, _ ose -.',missing_shop:'Dyqani nuk u gjet.',invalid_quantity:'Sasia nuk është në dispozicion.',invalid_expiry:'Zgjidh një datë të ardhshme.',invalid_row:'Kontrollo rreshtin',unavailable_item:'Pjesa nuk është më në dispozicion.',already_imported:'Ky import është kryer.',promotion_limit:'Është arritur kufiri i pakos.'};
  async function api(path='',body,method=body?'POST':'GET'){
    const res=await fetch('/api/seller-tools'+path,{method,cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const data=await res.json();
    if(!res.ok)throw Error((labels[data.error]||data.message||'Kontrollo të dhënat dhe provo përsëri.')+(data.row?' '+data.row+' · '+data.field:''));
    return data;
  }
  function panel(title){
    const d=document.createElement('dialog');
    d.className='ap-panel';
    d.innerHTML=`<header><h2>${safe(title)}</h2><button type="button" aria-label="Mbyll">×</button></header><div class="ap-body"></div><p role="status"></p>`;
    d.querySelector('button').onclick=()=>d.close();
    d.onclose=()=>d.remove();
    document.body.append(d);d.showModal();
    return {d,body:d.querySelector('.ap-body'),status:d.querySelector('p')};
  }
  const profileLink=document.createElement('button');
  profileLink.type='button';
  profileLink.id='ap-my-profile';
  el('account-menu-settings').before(profileLink);
  function updateProfileLink(){
    const handle=currentUser()?.username;
    profileLink.hidden=!handle;
    if(!handle)return;
    profileLink.innerHTML=icon('M12 2a5 5 0 1 0 0 10 5 5 0 1 0 0-10M3 22v-2c0-3 4-5 9-5s9 2 9 5v2')+
      '<span>'+tr('Profili im publik','My public profile')+'<small>www.autopjesa.net/'+safe(handle)+'</small></span><b>↗</b>';
  }
  profileLink.onclick=()=>{const handle=currentUser()?.username;if(handle)location.assign('/'+encodeURIComponent(handle))};
  addEventListener('autopjese:account-change',updateProfileLink);
  new MutationObserver(updateProfileLink).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  updateProfileLink();
  const menu=document.createElement('button');
  menu.type='button';
  menu.innerHTML=icon('M3 10v11h18V10M2 10l2-7h16l2 7c0 4-5 4-5 0 0 4-5 4-5 0 0 4-5 4-5 0 0 4-5 4-5 0M9 21v-6h6v6')+'<span>Dyqani im<small>Stoku, importi dhe zbritjet</small></span><b>→</b>';
  el('account-menu-my-listings').after(menu);
  menu.hidden=!currentUser();
  addEventListener('autopjese:account-change',()=>menu.hidden=!currentUser());
  menu.onclick=async()=>{
    el('account-menu').hidden=true;
    if(!currentUser())return openAuth('login');
    const {d,body,status}=panel('Dyqani im');
    const importer=window.apSellerImport;
    const rate='<label>Zbritja në %<input required type="number" min="1" max="90" name="percent" placeholder="10"></label>';
    const submit='<button class="primary">Ruaj</button>';
    let rows,batch;
    function draw(data,section='profile'){
      const {products,coupons,tiers,threshold,slug,bio}=data;
      const low=products.filter(p=>p.quantity<=threshold);
      const remove=(action,key,val)=>`<button type="button" data-remove="${action}" data-key="${key}" data-val="${safe(val)}">Hiq</button>`;
      body.innerHTML=`<nav>${[['profile','Profili'],['threshold','Stoku · '+low.length],['coupon','Kuponët'],['volume','Sasia'],['import','Importo']].map(([key,title])=>`<button type="button" data-tab="${key}">${title}</button>`).join('')}</nav>
      <form data-name="profile"><label>Adresa e dyqanit<input name="slug" value="${safe(slug)}" required minlength="2" maxlength="60" placeholder="auto-leka"></label>
      ${slug?`<a href="/dyqani/${safe(slug)}">${safe(location.host)}/dyqani/${safe(slug)} ↗</a>`:'<small>Shembull · /dyqani/auto-leka</small>'}
      <label>Përshkrimi<textarea rows="4" name="bio" maxlength="300">${safe(bio)}</textarea></label>${submit}</form>
      <form data-name="threshold"><label>Më njofto kur stoku bie në këtë sasi ose më pak<input type="number" min="0" max="9999" name="threshold" required value="${threshold}"></label>${submit}
      ${low.map(p=>`<div class="ap-line">${safe(p.title)}<b>${p.quantity} copë</b></div>`).join('')||'<small>Nuk ka produkte me stok të ulët.</small>'}</form>
      <form data-name="coupon"><label>Vetëm për klientin (opsionale)<input name="customer" placeholder="@username"></label><label>Kodi i kuponit<input name="code" placeholder="AUTO10" minlength="3" maxlength="24" required></label>${rate}<label>Vlen deri më (opsionale)<input name="expiry" type="date"></label>${submit}
      ${coupons.map(c=>`<div class="ap-line">${safe(c.code)} ${c.username?"@"+safe(c.username):""} · −${c.percent}% ${c.expiresAt?new Date(c.expiresAt).toLocaleDateString('sq'):''} ${remove('remove_coupon','code',c.code)}</div>`).join('')}</form>
      <form data-name="volume">${products.length?`<label>Produkti<select name="listingId">${products.map(p=>`<option value="${safe(p.id)}">${safe(p.title)} · ${fmt(p.price)}</option>`).join('')}</select></label><label>Sasia minimale<input name="minimum" required type="number" value="2" min="2" max="100"></label>${rate}<small>Kur vlen edhe kuponi, aplikohet zbritja më e madhe.</small>${submit}`:'<small>Publiko një pjesë për të shtuar zbritje.</small>'}
      ${tiers.map(t=>`<div class="ap-line">${safe(products.find(p=>p.id===t.listingId)?.title)} · ${t.minimum}+ · −${t.percent}% ${remove('remove_volume','listingId',t.listingId)}</div>`).join('')}</form>
      <form data-name="import"><b>Importo nga Excel ose CSV</b><small>Deri në 300 produkte · 4 MB. Kontrollo të dhënat para publikimit. Fotot mund t’i shtosh më pas.</small><a download="autopjesa.csv" href="data:text/csv;charset=utf-8,${encodeURIComponent(importer.template(document.documentElement.lang==='en'))}">Shkarko shembullin CSV ↓</a><input required type="file" accept=".csv,.xlsx"><div class="ap-preview"></div><button class="primary" disabled>Publiko produktet</button></form>`;
      function tab(key){
        status.textContent='';
        body.querySelectorAll('form').forEach(f=>f.hidden=f.dataset.name!==key);
        body.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===key));
      }
      tab(section);
      body.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
      body.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>save({action:b.dataset.remove,[b.dataset.key]:b.dataset.val},b.closest('form').dataset.name,b));
      body.querySelector('[type=file]').onchange=async e=>{
        const f=e.target.form,preview=f.querySelector('.ap-preview'),file=e.target.files[0];
        f.querySelector('button').disabled=true;preview.replaceChildren();status.textContent='';
        if(!file)return;
        try{
          const parsed=await importer.parse(file);
          if(file!==e.target.files[0])return;
          const cards=parsed.map((row,i)=>{
            const {error,item}=importer.validate(row);
            if(error)throw Error('Rreshti '+(i+2)+' · '+error);
            return `<div class="ap-line">${safe(item.title)}<b>${item.quantity} × ${fmt(item.price)}</b></div>`;
          });
          rows=parsed;batch=crypto.randomUUID();preview.innerHTML=cards.join('');
          f.querySelector('button').disabled=false;
          status.textContent=rows.length+' produkte gati për publikim.';
        }catch(err){status.textContent=err.message.startsWith('Rreshti')?err.message:'Skedari nuk u lexua. Kontrollo madhësinë dhe kolonat sipas shembullit.'}
      };
    }
    async function save(data,key,b){
      b.disabled=true;
      try{
        if(key==='import'){
          const result=await api('/import',{rows,batch});
          draw(await api(),'threshold');status.textContent=result.items.length+' produkte u publikuan.';
        }else{
          draw(await api('',data,'PATCH'),key);status.textContent='Ndryshimet u ruajtën.';
        }
        window.refreshMarketStock();
      }catch(e){status.textContent=e.message;b.disabled=false}
    }
    body.onsubmit=e=>{
      e.preventDefault();
      const f=e.target,action=f.dataset.name,data={action,...Object.fromEntries(new FormData(f))};
      for(const k of ['percent','minimum','threshold'])if(k in data)data[k]=Number(data[k]);
      if(data.expiry)data.expiresAt=new Date(data.expiry+'T23:59:59').getTime();
      save(data,action,f.querySelector('.primary'));
    };
    try{draw(await api())}catch(e){status.textContent=e.message}
  };
  window.prepareOrder=items=>new Promise(resolve=>{
    const {d,body,status}=panel('Kontrollo porosinë');
    d.addEventListener('close',()=>resolve(false));
    const buyer=currentUser()?.email;
    body.innerHTML=items.map((line,i)=>{
      const x=listings.find(p=>p.id===line.listingId);
      return `<div class="ap-quote"><div class="ap-line"><span>${line.quantity} × ${safe(x?.title)}<small>${safe(x?.seller)}</small></span><b></b></div><input aria-label="Kuponi për ${safe(x?.title)}" placeholder="Kodi i kuponit (opsional)" maxlength="24" data-index="${i}"></div>`;
    }).join('')+'<div class="ap-line"><strong>Totali i pjesëve</strong><strong id="ap-total">…</strong></div><small>Posta dhe montimi llogariten veçmas. Pjesët shiten nga shitësit e listuar. AUTOPJESA.NET nuk merr përgjegjësi për pjesët.</small><button class="primary" disabled>Konfirmo porosinë</button>';
    const confirm=body.querySelector('button'),inputs=[...body.querySelectorAll('input')];
    let version=0,timer;
    async function calculate(){
      const token=++version;confirm.disabled=true;status.textContent='Duke kontrolluar çmimet…';
      try{
        const codes=inputs.map(i=>i.value.trim());
        const prices=await Promise.all(items.map((x,i)=>api('/quote',{listingId:x.listingId,quantity:x.quantity,couponCode:codes[i]})));
        if(token!==version||!d.open)return;
        let sum=0;
        prices.forEach(({quote},i)=>{
          const line=items[i];
          line.expectedPrice=quote.price;
          if(codes[i])line.couponCode=codes[i];else delete line.couponCode;
          const subtotal=Math.round(quote.price*100)*line.quantity;sum+=subtotal;
          inputs[i].previousElementSibling.querySelector('b').textContent=(quote.discountPercent?'−'+quote.discountPercent+'% · ':'')+fmt(subtotal/100);
        });
        body.querySelector('#ap-total').textContent=fmt(sum/100);status.textContent='';confirm.disabled=false;
      }catch(e){if(token===version)status.textContent=e.message}
    }
    body.oninput=()=>{version++;clearTimeout(timer);confirm.disabled=true;body.querySelector('#ap-total').textContent='…';timer=setTimeout(calculate,350)};
    confirm.onclick=()=>{resolve(currentUser()?.email===buyer);d.close()};
    calculate();
  });
  const original=window.openDetail;
  window.openDetail=function(id){
    original(id);
    const x=listings.find(p=>p.id===id), anchor=document.querySelector('#detail-content .purchase-start, #detail-content .detail-edit-button');
    if(!anchor||!x)return;
    if(x.shopSlug)anchor.insertAdjacentHTML('beforebegin',`<a class="ap-shop-link" href="/dyqani/${safe(x.shopSlug)}">Dyqani · ${safe(x.seller)} ↗</a>`);
    if(x.volumeDeal)anchor.insertAdjacentHTML('beforebegin',`<div class="ap-volume">${Number(x.volumeDeal.minimum)}+ copë · −${Number(x.volumeDeal.percent)}%</div>`);
  };
  if(window.initialShopSlug || window.initialUsername){
    const {d,body,status}=panel(window.initialUsername?tr('Profili publik','Public profile'):'Dyqani');
    d.classList.add('ap-storefront');
    const title=document.title;
    d.addEventListener('close',()=>{history.replaceState(null,'','/');document.title=title});
    status.textContent=tr('Duke hapur profilin…','Loading profile…');
    const query=window.initialUsername?'username='+encodeURIComponent(window.initialUsername):'slug='+encodeURIComponent(window.initialShopSlug);
    api('/shop?'+query).then(shop=>{
      status.textContent='';
      d.querySelector('h2').textContent=shop.name;document.title=shop.name+' · AUTOPJESA.NET';
      body.innerHTML=`<p>${safe(shop.bio)}</p><div class="ap-shop-grid">${shop.items.map(p=>`<button data-id="${safe(p.id)}">${p.photo?`<img src="${safe(p.photo)}" alt="">`:icon('M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10')}<b>${safe(p.title)}</b><small>${p.quantity} në stok · ${safe(p.city)}</small><strong>${fmt(p.price)}</strong></button>`).join('')||'Ende nuk ka produkte.'}</div>`;
      const tools=document.createElement('div');
      tools.className='shop-filter';
      tools.innerHTML='<input type="search" placeholder="Kërko në dyqan" aria-label="Kërko në dyqan"><select aria-label="Rendit produktet"><option value="0">Më të rejat</option><option value="1">Më të lirat</option><option value="-1">Më të shtrenjtat</option></select><output></output>';
      const grid=body.querySelector('.ap-shop-grid');
      const items=[...grid.querySelectorAll('[data-id]')].map((node,i)=>({node,item:shop.items[i],i}));
      function arrange(){
        const term=normalize(tools.querySelector('input').value);
        const dir=Number(tools.querySelector('select').value);
        let count=0;
        for(const {node,item} of items.sort((a,b)=>dir*(a.item.price-b.item.price)||a.i-b.i)){
          node.hidden=!normalize(item.title+' '+item.city).includes(term);
          if(!node.hidden)count++;
          grid.append(node);
        }
        tools.querySelector('output').textContent=count+tr(' produkte',' products');
      }
      if(items.length){grid.before(tools);tools.oninput=arrange;arrange()}
      if(shop.username){
        const address='www.autopjesa.net/'+shop.username;
        const row=document.createElement('div');
        row.className='ap-public-address';
        row.innerHTML=(shop.logo?'<img alt="" src="'+safe(shop.logo)+'">':'<b>'+safe(shop.name.slice(0,1).toUpperCase())+'</b>')+
          '<div><strong>@'+safe(shop.username)+'</strong><a href="/'+safe(shop.username)+'">'+safe(address)+'</a></div>'+
          '<button type="button">'+tr('Kopjo linkun','Copy link')+'</button>';
        row.querySelector('button').onclick=async()=>{
          try {await navigator.clipboard.writeText('https://'+address);status.textContent=tr('Linku u kopjua.','Link copied.')}
          catch {status.textContent='https://'+address}
        };
        if(shop.verified){
          const badge=document.createElement('span');badge.className='business-verified-badge';badge.textContent='✓ '+tr('Biznes i verifikuar','Verified business');row.append(badge);
        }
        const qr=document.createElement('button');
        qr.type='button';qr.textContent='QR Code';
        qr.onclick=()=>window.showProfileQR(shop.username);
        row.append(qr);
        if(shop.level)row.querySelector('strong').append(' · '+shop.level.name);
        body.prepend(row);
        if(shop.cover){const cover=document.createElement('img');cover.className='club-cover';cover.src=shop.cover;cover.alt='';body.prepend(cover)}
        if(shop.trust)row.insertAdjacentHTML('afterend','<small>'+window.trustSummary(shop.trust)+'</small>');
      }
      body.onclick=e=>{const b=e.target.closest('[data-id]');if(b){d.close();window.openMarketListing(b.dataset.id).catch(()=>toast('Pjesa nuk u hap.'))}};
    }).catch(e=>status.textContent=e.message);
  }
  let lastUser=currentUser()?.email;
  addEventListener('autopjese:account-change',()=>{
    if(lastUser===currentUser()?.email)return;
    lastUser=currentUser()?.email;
    document.querySelectorAll('.ap-panel:not(.ap-storefront)').forEach(d=>d.close());
  });
})();
