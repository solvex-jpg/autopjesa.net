(() => {
  const bell=document.querySelector('#site-notifications-header'), dialog=document.querySelector('.site-notifications-dialog');
  if(!bell||!dialog)return;
  const box=document.createElement('div');
  box.className='ap-push';
  box.innerHTML='<div><b>Njoftime në këtë pajisje</b><small role="status">Mesazhe, oferta, porosi dhe zbritje</small></div><button type="button" disabled>Aktivizo</button>';
  dialog.querySelector('.site-parts-dialog-head').after(box);
  const button=box.querySelector('button'), info=box.querySelector('small');
  const supported=window.isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
  let reg,sub,key,active,ticket=0;
  async function api(path,endpoint){
    const r=await fetch('/api/push'+path,endpoint?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({endpoint})}:{cache:'no-store'});
    if(!r.ok)throw Error();
    return r.json();
  }
  function render(){
    button.disabled=false;
    button.textContent=active?'Çaktivizo':'Aktivizo';
    info.textContent=active?'Njoftimet janë aktive në këtë pajisje.':'Mesazhe, oferta, porosi dhe zbritje';
  }
  async function update(){
    if(!dialog.open)return;
    const version=++ticket;
    button.disabled=true;
    if(!supported){
      button.hidden=true;
      info.textContent='Kërkohet HTTPS dhe shfletues me Web Push. Në iPhone shtoje faqen në ekranin kryesor dhe hape prej aty.';
      return;
    }
    try{
      await navigator.serviceWorker.register('/sw.js');
      const registration=await navigator.serviceWorker.ready;
      const {publicKey}=await api('');
      const subscription=await registration.pushManager.getSubscription();
      const enabled=subscription&&(await api('/status',subscription.endpoint)).active;
      if(ticket!==version)return;
      reg=registration;sub=subscription;active=enabled;
      key=Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
      render();
    }catch{info.textContent='Njoftimet nuk u ngarkuan. Rihap këtë menu.'}
  }
  new MutationObserver(update).observe(dialog,{attributes:true,attributeFilter:['open']});
  button.onclick=async()=>{
    button.disabled=true;
    try{
      if(active){
        await api('/unsubscribe',sub.endpoint);active=false;
        await sub.unsubscribe();sub=null;
      }else{
        if(await Notification.requestPermission()!=='granted')throw Error();
        if(sub&&String(new Uint8Array(sub.options.applicationServerKey))!==String(key)){await sub.unsubscribe();sub=null}
        sub ||= await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
        await api('/subscribe',sub.endpoint);active=true;
      }
      render();
    }catch{
      render();
      info.textContent=Notification.permission==='denied'?'Lejo njoftimet në cilësimet e shfletuesit.':'Ndryshimi nuk u ruajt. Provo përsëri.';
    }
  };
  navigator.serviceWorker?.addEventListener('message',e=>{if(e.data==='ap:notifications')bell.click()});
  if(new URLSearchParams(location.search).has('njoftime')){
    const show=()=>{if(currentUser()){history.replaceState(null,'',location.pathname);bell.click();removeEventListener('autopjese-data-synced',show)}};
    addEventListener('autopjese-data-synced',show);show();
  }
})();
