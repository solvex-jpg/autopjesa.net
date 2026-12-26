(() => {
  if(location.protocol==='file:')return;
  const el=id=>document.getElementById(id);
  const tr=(sq,en)=>document.documentElement.lang==='en'?en:sq;
  async function api(path,method='GET',body){
    const res=await fetch('/api/'+path,{method,cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    if(!res.ok)throw Error('Kërkesa nuk u krye.');
    return res.json();
  }
  let deviceVersion=0;
  window.renderDeviceSettings=async function(user=currentUser(),id){
    if(!user)return;
    const ticket=++deviceVersion;
    const box=el('device-list'),count=el('device-count');
    box.replaceChildren();
    count.textContent=tr('Po kontrolloj hyrjet…','Checking sessions…');
    try{
      const {devices}=await api('auth/sessions',id?'POST':'GET',id?{id}:undefined);
      if(ticket!==deviceVersion||user.email!==currentUser()?.email)return;
      count.textContent=tr('Sesione aktive','Active sessions')+' · '+devices.length;
      box.innerHTML=devices.sort((a,b)=>Number(b.current)-Number(a.current)||b.started-a.started).map(row=>
        `<div class="device-row"><span class="device-icon">${row.current?'⌂':'▣'}</span><span class="device-info"><b>${safe(row.label)}</b><small>${row.current?tr('Kjo pajisje','This device'):tr('Hyrje','Signed in')} · ${new Date(row.started).toLocaleString(window.getSiteLocale())}</small></span>${row.current?'':'<button type="button" data-close-session="'+safe(row.id)+'">'+tr('Çkyç','Sign out')+'</button>'}</div>`).join('');
      if(id)toast(tr('Sesioni u mbyll.','Session ended.'));
    }catch{
      if(ticket===deviceVersion)count.textContent=tr('Nuk u verifikuan sesionet. Rihap llogarinë.','Unable to check sessions. Reopen settings.');
    }
  };
  el('device-list').addEventListener('click',event=>{
    const btn=event.target.closest('[data-close-session]');
    if(btn&&confirm(tr('Ta çkyçësh këtë sesion?','End this session?')))renderDeviceSettings(currentUser(),btn.dataset.closeSession);
  });

  let version=0;
  const original=window.renderAccountFinances;
  window.renderAccountFinances=function(user=currentUser()){
    original(user);
    const ticket=++version;
    el('cost-summary')?.remove();
    if(!user||el('finance-page').hidden)return;
    const start=financeRangeStart();
    const sold=listings.filter(p=>p.email===user.email&&p.status==='sold'&&new Date(p.soldAt||p.created)>=start);
    if(!sold.length)return;
    const box=document.createElement('details');
    box.id='cost-summary';
    el('sold-products').before(box);
    box.innerHTML='<summary>Fitimi i periudhës</summary><p>Po ngarkohet…</p>';
    const active=()=>ticket===version&&currentUser()?.email===user.email&&box.isConnected;
    function draw({costs=[]}){
      if(!active())return;
      const byId=new Map(costs.map(row=>[row.id,row]));
      let profit=0,missing=0;
      const rows=sold.map(p=>{
        const cost=byId.get(p.id);
        const net=Number(p.price)-(cost?.supply||0)-(cost?.expense||0);
        if(!cost)missing++;else profit+=net;
        return `<form data-cost="${safe(p.id)}"><strong>${safe(p.title)} · ${fmt(p.price)}</strong><label>Furnizimi (€)<input name="supply" type="number" required min="0" max="1000000" step=".01" value="${cost?.supply??''}"></label><label>Shpenzime (€)<input name="expense" type="number" required min="0" max="1000000" step=".01" value="${cost?.expense??0}"></label><button>Ruaj</button><output>${cost?fmt(net):'Pa kosto të regjistruar'}</output></form>`;
      });
      box.innerHTML='<summary>Fitimi për '+(sold.length-missing)+' nga '+sold.length+' shitje · '+(missing===sold.length?'—':fmt(profit))+'</summary><p>Çmimi i shitjes minus furnizimi dhe shpenzimet. Shitjet pa kosto nuk përfshihen.</p>'+rows.join('');
    }
    api('seller-tools').then(draw).catch(()=>box.querySelector('p').textContent='Kostot nuk u ngarkuan.');
    box.onsubmit=async e=>{
      e.preventDefault();
      const form=e.target,btn=form.querySelector('button');
      if(!active()||box.querySelector('button:disabled'))return;
      btn.disabled=true;
      try{
        const fields=new FormData(form);
        const data=await api('seller-tools','PATCH',{action:'cost',listingId:form.dataset.cost,supply:Number(fields.get('supply')),expense:Number(fields.get('expense'))});
        if(!active())return;
        const drafts=[...box.querySelectorAll('form')].filter(f=>f!==form).map(f=>[f.dataset.cost,new FormData(f)]);
        draw(data);
        for(const [id,values] of drafts){
          const row=[...box.querySelectorAll('form')].find(f=>f.dataset.cost===id);
          for(const [name,value] of values)row.elements[name].value=value;
        }
        toast('Kostoja u ruajt.');
      }catch{btn.disabled=false;toast('Kostoja nuk u ruajt. Provo përsëri.')}
    };
  };
  let owner=currentUser()?.email;
  addEventListener('autopjese:account-change',()=>{
    if(owner===currentUser()?.email)return;
    owner=currentUser()?.email;
    deviceVersion++;
    el('cost-summary')?.remove();el('device-list').replaceChildren()});
})();
