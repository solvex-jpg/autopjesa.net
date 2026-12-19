self.addEventListener('push', event=>event.waitUntil((async()=>{
  let body='Ke njoftime të reja në AUTOPJESA.NET.';
  try {
    const sub=await self.registration.pushManager.getSubscription();
    if(sub){
      const r=await fetch('/api/push/latest',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({endpoint:sub.endpoint})});
      if(r.ok) body=(await r.json()).message||body;
    }
  }catch{}
  await self.registration.showNotification('AUTOPJESA.NET',{body,tag:'autopjesa-updates',icon:'/assets/logo-autopjese.png'});
})()));
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const tabs=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const tab=tabs.find(t=>new URL(t.url).origin===self.location.origin);
    if(!tab)return self.clients.openWindow('/?njoftime=1');
    await tab.focus();
    tab.postMessage('ap:notifications');
  })());
});
