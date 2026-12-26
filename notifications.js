// Opt-in website notifications: seller activity or updates to one listing.
(() => {
  if(location.protocol==='file:') return;
  const menu=document.getElementById('account-menu-seller-alerts');
  const menuBadge=document.getElementById('seller-alert-count');
  let generation=0, detailGeneration=0;
  const bell=document.createElement('button');
  bell.type='button';bell.id='site-notifications-header';
  bell.className='site-servicebook-header site-notifications-header';
  bell.setAttribute('aria-label','Njoftimet');
  bell.setAttribute('aria-haspopup','dialog');
  bell.title='Njoftimet';
  bell.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10a7 7 0 0 1 14 0v5l2 3H3l2-3zM9 21h6"/></svg><span class="site-notifications-count" hidden></span>';
  document.getElementById('cart-button').before(bell);
  const badge=bell.querySelector('span');
  const dialog=document.createElement('dialog');
  dialog.className='site-parts-dialog site-notifications-dialog';
  dialog.setAttribute('aria-labelledby','site-notifications-title');
  dialog.innerHTML='<div class="site-parts-dialog-head"><h2 id="site-notifications-title">Njoftimet</h2><button type="button" aria-label="Mbyll">×</button></div><p class="site-notifications-status" role="status"></p><button type="button" class="site-notifications-read-all">Shëno si të lexuara</button><div class="site-notifications-list"></div>';
  document.body.append(dialog);
  const status=dialog.querySelector('.site-notifications-status');
  const list=dialog.querySelector('.site-notifications-list');
  const readAll=dialog.querySelector('.site-notifications-read-all');
  let displayed=[];
  dialog.querySelector('button').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>bell.focus());
  async function api(path,body) {
    const response=await fetch('/api/notifications'+path,body===undefined ? {cache:'no-store'} : {
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
    });
    const data=await response.json();
    if(!response.ok) {
      const error=Error(data.error || 'Njoftimet nuk u ngarkuan.');
      error.status=response.status;throw error;
    }
    return data;
  }
  function updateBadge(data) {
    menuBadge.textContent=data.unread>99?'99+':String(data.unread);
    menuBadge.classList.toggle('has-alerts',data.unread>0);
    badge.textContent=data.unread>99 ? '99+' : String(data.unread);
    badge.hidden=!data.unread;
    bell.setAttribute('aria-label',data.unread ? 'Njoftimet: '+data.unread+' të palexuara' : 'Njoftimet');
  }
  async function refreshBadge() {
    const ticket=generation;
    try {const data=await api('');if(ticket===generation)updateBadge(data);}
    catch(error) {if(ticket===generation && error.status===401) updateBadge({unread:0});}
  }
  async function openListing(id) {
    if(!id) {toast('Kjo pjesë nuk është më e disponueshme.');return;}
    const response=await fetch('/api/listings?id='+encodeURIComponent(id),{cache:'no-store'});
    if(!response.ok) throw Error('Lista e pjesëve nuk u ngarkua.');
    const data=await response.json();
    const item=data.listings.find(part=>part.id===id);
    if(item) {listings=[item,...listings.filter(part=>part.id!==id)];renderListings();}
    if(item) openDetail(item.id);
    else toast('Kjo pjesë nuk është më e disponueshme.');
  }
  window.openMarketListing=openListing;
  async function loadInbox() {
    const ticket=generation;
    const version=++inboxVersion;
    readAll.hidden=false;manage.textContent='Abonimet e mia';
    list.replaceChildren();readAll.disabled=true;
    status.textContent='Duke ngarkuar…';
    try {
      const data=await api('');
      if(ticket!==generation||version!==inboxVersion)return;
      displayed=data.notifications;
      updateBadge(data);list.replaceChildren();
      for(const notification of displayed) {
        const button=document.createElement('button');
        button.type='button';button.className='site-notification-item'+(notification.read ? '' : ' unread');
        const text=document.createElement('strong');text.textContent=notification.message;
        const time=document.createElement('small');time.textContent=new Date(notification.created).toLocaleString('sq-XK');
        button.append(text,time);
        button.addEventListener('click',async()=>{
          button.disabled=true;
          try {
            await api('/read',{ids:[notification.id]});
            if(ticket!==generation)return;
            refreshBadge();dialog.close();
            if(notification.type==='service')await window.openVehicleService(notification.vehicleId);
            else if(notification.buyer_request_id) await window.openBuyerRequests(notification.buyer_request_id);
            else if(notification.wanted_id) await window.openWantedRequest(notification.wanted_id);
            else if(notification.chat_id) await window.openMediaChat(notification.chat_id);
            else if(notification.conversation_id) await window.openStoryInbox();
            else if(notification.order_id) openCustomerOrders('orders');
            else if(notification.offer_id) await window.openListingOffers(notification.offer_id);
            else if(notification.story_id) await window.openNotifiedStory(notification.story_id);
            else await openListing(notification.listing_id);
          } catch(error) {if(dialog.open)status.textContent=error.message;else toast(error.message);button.disabled=false;}
        });
        list.append(button);
      }
      readAll.disabled=!data.unread;
      status.textContent=displayed.length ? 'Ofertat, kërkimet e ruajtura dhe të rejat nga shitësit.' : 'Ende nuk ke njoftime. Ruaj një kërkim ose ndiq një shitës.';
      if(!dialog.open)dialog.showModal();
    } catch(error) {
      if(error.status===401) {openAuth('login');toast('Hyr në llogari për njoftimet.');}
      else toast(error.message);
    }
  }
  bell.addEventListener('click',loadInbox);
  menu.addEventListener('click',()=>{document.getElementById('account-menu').hidden=true;loadInbox();});
  readAll.addEventListener('click',async()=>{
    readAll.disabled=true;
    try {await api('/read',{ids:displayed.filter(item=>!item.read).map(item=>item.id)});await loadInbox();}
    catch(error) {status.textContent=error.message;readAll.disabled=false;}
  });

  const topics={listing:'Postime të reja',story:'Story të reja',discount:'Zbritje çmimesh',sale:'Njoftime për shitje'};
  function action(label,handler) {
    const button=document.createElement('button');
    button.type='button';button.textContent=label;button.addEventListener('click',handler);
    return button;
  }
  function panel(title,subtitle) {
    const box=document.createElement('dialog');
    box.className='site-parts-dialog seller-news';box.setAttribute('aria-label',title);
    box.innerHTML='<div class="site-parts-dialog-head"><h2></h2><button type="button" aria-label="Mbyll">×</button></div><strong></strong><div class="seller-news-options"></div><p role="status">Duke ngarkuar…</p><footer></footer>';
    box.querySelector('h2').textContent=title;box.querySelector('strong').textContent=subtitle;
    box.querySelector('button').onclick=()=>box.close();
    box.addEventListener('close',()=>box.remove(),{once:true});
    document.body.append(box);box.showModal();
    return {box,options:box.querySelector('.seller-news-options'),note:box.querySelector('p'),footer:box.querySelector('footer')};
  }
  function setLabel(button,active) {
    button.textContent=active?'✓ Abonuar · Menaxho':'＋ Abonohu te shitësi';
    button.setAttribute('aria-pressed',String(active));
  }
  window.syncSubscriptionButton=async email=>{
    const button=document.querySelector('[data-follow-seller]');
    if(!button || button.dataset.followSeller!==email)return;
    setLabel(button,false);
    if(!currentUser())return;
    try {
      const data=await api('/preferences?sellerEmail='+encodeURIComponent(email));
      if(button.isConnected)setLabel(button,data.followSeller);
    } catch {button.textContent='Menaxho abonimin';}
  };
  window.openSellerSubscription=async (sellerEmail,name,storyId,subscriptionId)=>{
    if(!currentUser()){openAuth('login');return;}
    const target=subscriptionId?{subscriptionId}:storyId?{storyId}:{sellerEmail};
    const query=storyId?{story:storyId}:target;
    const {box,options,note,footer}=panel('Njoftimet nga shitësi',name || 'Shitësi');
    try {
      const data=await api('/preferences?'+new URLSearchParams(query));
      if(!box.open)return;
      if(data.own){note.textContent='Ky është profili yt.';return;}
      note.textContent='Njoftimet do të shfaqen te zilja në AUTOPJESA.NET.';
      const inputs={};
      for(const [key,label] of Object.entries(topics)) {
        const row=document.createElement('label'),input=document.createElement('input');
        input.type='checkbox';input.checked=!data.followSeller || data.topics[key];
        inputs[key]=input;row.append(input,label);options.append(row);
      }
      async function save(followSeller) {
        const selected=Object.fromEntries(Object.entries(inputs).map(([key,input])=>[key,input.checked]));
        if(followSeller&&!Object.values(selected).some(Boolean)){note.textContent='Zgjidh të paktën një lloj njoftimi.';return;}
        const controls=box.querySelectorAll('footer button,input');
        controls.forEach(control=>control.disabled=true);
        try {
          await api('/preferences',{...target,followSeller,topics:selected});
          if(!box.open)return;
          box.close();
          if(sellerEmail) for(const button of document.querySelectorAll('[data-follow-seller], [data-news-email]')) {
            if((button.dataset.followSeller||button.dataset.newsEmail)===sellerEmail)setLabel(button,followSeller);
          }
          if(subscriptionId)await showSubscriptions();
          else toast(followSeller?'Abonimi u ruajt.':'Abonimi u anulua.');
        } catch(error){note.textContent=error.message;controls.forEach(control=>control.disabled=false);}
      }
      if(data.followSeller)footer.append(action('Anulo abonimin',()=>save(false)));
      footer.append(action(data.followSeller?'Ruaj ndryshimet':'Abonohu',()=>save(true)));
    } catch(error){note.textContent=error.message;}
  };
  let inboxVersion=0;
  const manage=action('Abonimet e mia',()=>readAll.hidden?loadInbox():showSubscriptions());
  readAll.after(manage);
  async function showSubscriptions() {
    const ticket=++inboxVersion;
    readAll.hidden=true;manage.textContent='← Kthehu te njoftimet';
    list.replaceChildren();status.textContent='Duke ngarkuar…';
    try {
      const {subscriptions}=await api('/subscriptions');
      if(ticket!==inboxVersion||!dialog.open)return;
      status.textContent=subscriptions.length?'Zgjidh një shitës për të ndryshuar abonimin.':'Ende nuk je abonuar te ndonjë shitës.';
      for(const entry of subscriptions) {
        const button=action(entry.sellerName,()=>window.openSellerSubscription('',entry.sellerName,null,entry.subscriptionId));
        button.className='site-notification-item';
        const detail=document.createElement('small');
        detail.textContent=Object.keys(topics).filter(key=>entry.topics[key]).map(key=>topics[key]).join(' · ');
        button.append(detail);list.append(button);
      }
    } catch(error){status.textContent=error.message;}
  }
  function announce(item) {
    const {box,options,note,footer}=panel('Njofto abonentët',item.title+' · '+fmt(item.price));
    note.textContent='Zbritjet njoftohen automatikisht kur ul çmimin. Mund të ridërgosh një njoftim të të njëjtit lloj pas 24 orësh.';
    for(const [key,label] of [['sale','Në shitje'],['discount','Zbritje'],['listing','Postim']]) {
      const row=document.createElement('label'),input=document.createElement('input');
      input.type='radio';input.name='announcement';input.value=key;input.checked=key==='sale';
      row.append(input,label);options.append(row);
    }
    const send=action('Dërgo njoftimin',async()=>{
      send.disabled=true;
      try {
        const result=await api('/announce',{listingId:item.id,type:options.querySelector(':checked').value});
        if(!box.open)return;
        options.replaceChildren();
        note.textContent=result.sent?'Abonentë të njoftuar: '+result.sent+'.':result.skipped?'Abonentët e kanë marrë tashmë këtë njoftim.':'Nuk ka abonentë për këtë lloj njoftimi.';
        footer.replaceChildren(action('Mbyll',()=>box.close()));
      } catch(error){note.textContent=error.message;send.disabled=false;}
    });
    footer.append(send);
  }
  const originalDetail=openDetail;
  openDetail=function(id) {
    originalDetail(id);
    const item=listings.find(part=>part.id===id);
    if(!item?.email || String(id).startsWith('demo-'))return;
    const content=document.getElementById('detail-content');
    const edit=content.querySelector('.detail-edit-button');
    if(edit){
      const send=action('Njofto abonentët',()=>announce(item));
      send.className='edit-listing-button seller-news-send';edit.after(send);return;
    }
    if(currentUser()?.email===item.email)return;
    const section=document.createElement('section');section.className='site-notification-preferences';
    const subscribe=action('＋ Abonohu te shitësi',()=>window.openSellerSubscription(item.email,item.seller));
    subscribe.dataset.newsEmail=item.email;
    const note=document.createElement('p');note.setAttribute('role','status');
    note.textContent='Merr njoftime për postime, story, zbritje dhe shitje.';
    section.append(subscribe,note);
    const contact=content.querySelector('.seller-contact');
    if(contact)contact.after(section);else content.append(section);
    if(!currentUser())return;
    const ticket=++detailGeneration;
    api('/preferences?listing='+encodeURIComponent(id)).then(data=>{
      if(ticket!==detailGeneration||!section.isConnected)return;
      setLabel(subscribe,data.followSeller);
      const row=document.createElement('label'),watch=document.createElement('input');
      watch.type='checkbox';watch.checked=data.watchPart;
      row.append(watch,'Më njofto për ndryshimet e kësaj pjese');section.append(row);
      watch.onchange=async()=>{
        watch.disabled=true;
        try {await api('/preferences',{listingId:id,watchPart:watch.checked});note.textContent='Zgjedhja u ruajt.';}
        catch(error){watch.checked=!watch.checked;note.textContent=error.message;}
        finally {watch.disabled=false;}
      };
    }).catch(error=>note.textContent=error.message);
  };
  let lastUser;
  function accountChanged() {
    const email=currentUser()?.email||'';
    menu.hidden=!email;
    if(email===lastUser)return;
    lastUser=email;generation++;detailGeneration++;inboxVersion++;
    document.querySelectorAll('dialog.seller-news').forEach(box=>box.close());
    dialog.close();list.replaceChildren();displayed=[];updateBadge({unread:0});
    if(email)refreshBadge();
  }
  menu.querySelector('small').textContent='Postime, story, zbritje dhe shitje';
  window.addEventListener('autopjese:account-change',accountChanged);
  window.addEventListener('autopjesa-session-changed',accountChanged);
  window.addEventListener('focus',refreshBadge);
  setInterval(()=>{if(!document.hidden&&currentUser())refreshBadge();},30000);
  accountChanged();
})();
