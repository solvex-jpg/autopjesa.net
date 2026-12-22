(() => {
  const {el,icon,tr}=window.apUI;
  function dialog(title){
    const d=document.createElement('dialog');
    d.className='ap-panel ap-events';
    d.innerHTML='<header><h2>'+safe(title)+'</h2><button aria-label="Mbyll">×</button></header><div class="ap-body"></div><p role="status"></p>';
    d.querySelector('button').onclick=()=>d.close();
    document.body.append(d);
    d.onclose=()=>d.remove();
    d.showModal();
    return {d,body:d.querySelector('.ap-body'),status:d.querySelector('p')};
  }
  window.showProfileQR=handle=>{
    const {body}=dialog('QR · @'+handle);
    const url='https://www.autopjesa.net/'+handle;
    const qr=qrcode(0,'M');
    qr.addData(url);qr.make();
    const svg=qr.createSvgTag(10,40);
    body.innerHTML='<div class="ap-qr">'+svg+'</div><strong>'+safe(url)+'</strong>';
    const link=document.createElement('a');
    link.download=handle+'.svg';
    link.href='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
    link.textContent=tr('Shkarko për printim','Download for printing');
    body.append(link);
  };
  async function request(payload){
    const res=await fetch('/api/events',payload?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}:{cache:'no-store'});
    if(!res.headers.get('content-type')?.includes('json'))throw Error(tr('Shërbimi i tregut nuk është lidhur.','Marketplace server unavailable.'));
    const data=await res.json();
    if(!res.ok)throw Error(data.message||'Provo përsëri.');
    return data;
  }
  const menu=document.createElement('button');
  menu.innerHTML=icon('M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z')+'<span>Niveli im<small>QR Code · Fto një shok</small></span><b>→</b>';
  el('account-menu-settings').before(menu);
  menu.onclick=async()=>{
    const user=currentUser();
    if(!user?.username)return toast('Hyr përsëri në llogari.');
    el('account-menu').hidden=true;
    const {body,status}=dialog(tr('Niveli im','My level'));
    const link='https://www.autopjesa.net/?invite='+encodeURIComponent(user.username)+'#regjistrim';
    body.innerHTML='<button class="primary" data-qr>QR Code · @'+safe(user.username)+'</button><label>Fto një shok<input readonly value="'+safe(link)+'"></label><button data-copy>Kopjo ftesën</button>';
    body.querySelector('[data-qr]').onclick=()=>window.showProfileQR(user.username);
    body.querySelector('[data-copy]').onclick=async()=>{
      try{await navigator.clipboard.writeText(link);status.textContent='Ftesa u kopjua.'}
      catch{body.querySelector('input').select();status.textContent='Kopjo linkun e zgjedhur.'}
    };
    try{
      const {level,referrals}=await request();
      if(!level)return;
      body.insertAdjacentHTML('afterbegin','<div class="ap-tier"><strong>'+level.name+'</strong><p>'+level.completed+' porosi të përfunduara'+(level.next?' · edhe '+(level.next-level.completed)+' për nivelin tjetër':'')+'</p><small>Bronze 0 · Silver 5 · Gold 20 · Diamond 50</small></div>');
      body.insertAdjacentHTML('beforeend','<small>'+referrals+' ftesa të shpërblyera. Fiton 24 orë me story në krye kur një mik regjistrohet me linkun tënd dhe përfundon një porosi te një shitës tjetër.</small>');
    }catch(e){status.textContent=e.message}
  };
  const trigger=document.createElement('button');
  trigger.type='button';
  trigger.textContent=tr('Ankande & Flash','Auctions & Flash');
  document.querySelector('.site-garage-actions')?.append(trigger);
  trigger.onclick=()=>openEvents();
  let catalog=[];
  function decorate(){
    document.querySelectorAll('#listing-grid [data-detail]').forEach(card=>{
      const event=catalog.find(e=>e.listingId===card.dataset.detail);
      const old=card.querySelector('.ap-sale-chip');
      if(!event){old?.remove();return}
      const chip=old||document.createElement('button');
      chip.className='ap-sale-chip';chip.type='button';
      chip.textContent=event.kind==='flash'?'Flash −'+event.percent+'% · '+fmt(Math.round(event.price*(100-event.percent))/100):'Ankand · '+fmt(event.amount);
      chip.onclick=e=>{e.stopPropagation();openEvents(event.listingId)};
      if(!old)card.append(chip);
    });
  }
  function update(data){catalog=data.events;decorate()}
  new MutationObserver(decorate).observe(el('listing-grid'),{childList:true});
  const reload=()=>request().then(update).catch(()=>{});
  if(location.protocol!=='file:')reload();
  addEventListener('autopjese:account-change',reload);
  const clock=end=>{
    const n=Math.max(0,Math.ceil((end-Date.now())/1000));
    return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,'0')).join(':');
  };
  async function openEvents(selected){
    const {d,body,status}=dialog(tr('Ankande & Flash','Auctions & Flash'));
    const mine=listings.filter(p=>p.email && p.email===currentUser()?.email && p.status!=='sold' && Number(p.quantity??1)>0);
    const feed=document.createElement('div');feed.className='ap-feed';body.append(feed);
    if(mine.length){
      const details=document.createElement('details');
      details.open=!!selected && mine.some(x=>x.id===selected);
      details.innerHTML='<summary>+ Krijo ankand ose zbritje Flash</summary><form><label>Produkti<select name="listingId">'+mine.map(x=>'<option value="'+safe(x.id)+'" '+(x.id===selected?'selected':'')+'>'+safe(x.title)+'</option>').join('')+'</select></label>'+
        '<label>Lloji<select name="action"><option value="flash">Flash</option><option value="auction">Ankand</option></select></label>'+
        '<label>Zbritja (%)<input name="percent" required type="number" min="1" max="90" value="15"></label>'+
        '<label hidden>Çmimi fillestar (€)<input name="amount" disabled required type="number" step="0.01" min="0.01" max="1000000"></label>'+
        '<label>Kohëzgjatja<select name="hours">'+[1,6,12,24,48].map(n=>'<option value="'+n+'">'+n+' orë</option>').join('')+'</select></label>'+
        '<small>Çmimi nuk ndryshohet gjatë fushatës. Ankandi kërkon stok 1. Fituesi ka 24 orë për të porositur.</small><button class="primary">Publiko</button></form>';
      const fields=details.querySelector('form').elements;
      fields.namedItem('action').onchange=e=>{
        for(const key of ['percent','amount']){
          fields[key].disabled=fields[key].parentElement.hidden=(key==='amount')!==(e.target.value==='auction');
        }
      };
      body.prepend(details);
    }
    function paint(events){
      feed.replaceChildren();
      const visible=events.filter(e=>!selected||e.listingId===selected);
      if(!visible.length)feed.textContent='Nuk ka oferta aktive.';
      for(const e of visible){
        const row=document.createElement('article');
        const flash=e.kind==='flash',ended=e.end<=Date.now();
        const amount=flash?fmt(Math.round(e.price*(100-e.percent))/100):fmt(e.amount);
        const when=ended?e.claimUntil:e.end;
        row.innerHTML='<div class="ap-line"><b>'+(flash?'Flash −'+e.percent+'%':'Ankand · '+e.bids+' oferta')+'</b><time data-end="'+when+'">'+clock(when)+'</time></div><button class="ap-item">'+safe(e.title)+' ↗</button><strong>'+amount+'</strong>';
        row.querySelector('.ap-item').onclick=()=>{d.close();window.openMarketListing(e.listingId).catch(()=>toast('Rifresko faqen.'))};
        if(!flash){
          if(ended && e.leading){
            row.insertAdjacentHTML('beforeend','<button class="primary">Fitove · Porosit tani</button>');
            row.querySelector('.primary').onclick=()=>{d.close();placeCustomerOrders(e.listingId)};
          }else if(ended||e.leading||e.own){
            row.insertAdjacentHTML('beforeend','<small>'+(ended?'Në pritje të fituesit':e.leading?'Oferta jote kryeson':'Ankandi yt')+'</small>');
          }else{
            row.insertAdjacentHTML('beforeend','<form><label>Oferta jote (€)<input type="number" name="amount" step="0.01" max="1000000" required min="'+e.nextBid+'" value="'+e.nextBid.toFixed(2)+'"></label><button class="primary">Oferto</button></form>');
            row.querySelector('form').dataset.event=e.id;
          }
        }
        feed.append(row);
      }
    }
    let loading=false;
    async function refresh(){
      if(loading||!d.open)return;
      loading=true;
      try{
        const data=await request();update(data);
        if(!feed.contains(document.activeElement)||feed.querySelector('time[data-end]')?.textContent==='00:00:00')paint(data.events);
      }catch(e){status.textContent=e.message}
      finally{loading=false}
    }
    body.onsubmit=async ev=>{
      ev.preventDefault();
      if(!currentUser()){d.close();openAuth('login');return}
      const form=ev.target,btn=form.querySelector('button'),payload=Object.fromEntries(new FormData(form));
      if(form.dataset.event){
        const item=catalog.find(e=>e.id===form.dataset.event);
        if(!item){status.textContent='Rifresko ankandin.';return}
        Object.assign(payload,{action:'bid',listingId:item.listingId,id:item.id});
      }
      for(const k of ['amount','percent','hours'])if(k in payload)payload[k]=Number(payload[k]);
      btn.disabled=true;
      try{
        await request(payload);
        status.textContent=payload.action==='bid'?'Oferta u regjistrua.':'U publikua.';
        if(form.closest('details'))form.closest('details').open=false;
        selected=payload.listingId;
        const data=await request();update(data);paint(data.events);
      }catch(e){status.textContent=e.message}
      finally{btn.disabled=false}
    };
    let tick=0;
    const timer=setInterval(()=>{
      let expired=false;
      for(const time of feed.querySelectorAll('time')){
        time.textContent=clock(Number(time.dataset.end));
        if(time.textContent==='00:00:00')expired=true;
      }
      if(!document.hidden && (++tick%15===0||expired))refresh();
    },1000);
    d.addEventListener('close',()=>clearInterval(timer));
    await refresh();
  }
  const detail=window.openDetail;
  window.openDetail=function(id,...args){
    const result=detail.call(this,id,...args);
    const item=listings.find(x=>x.id===id);
    const e=catalog.find(x=>x.listingId===id);
    if(item?.email && (e || currentUser()?.email===item.email)){
      const btn=document.createElement('button');
      btn.type='button';btn.className='ap-sale-chip';
      btn.textContent=e?(e.kind==='flash'?'Flash −'+e.percent+'% · Shiko ofertën':'Shiko ankandin'):'Krijo ankand ose zbritje Flash';
      btn.onclick=()=>openEvents(id);
      el('detail-content').prepend(btn);
    }
    return result;
  };
  setInterval(()=>{if(!document.hidden && catalog.some(e=>e.end<=Date.now()))reload()},60000);
})();
