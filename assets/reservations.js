(() => {
  if (location.protocol === 'file:') return;
  const button = (label, action) => {
    const node = document.createElement('button');
    node.type = 'button';
    node.textContent = label;
    node.onclick = action;
    return node;
  };
  const dialog = document.createElement('dialog');
  dialog.className = 'site-parts-dialog deal-dialog';
  dialog.setAttribute('aria-labelledby', 'reservation-heading');
  dialog.innerHTML = '<div class="site-parts-dialog-head"><h2 id="reservation-heading">Rezervime dhe përputhje</h2><button type="button" aria-label="Mbyll">×</button></div><p class="deal-message" role="status"></p><div class="deal-list"></div>';
  document.body.append(dialog);
  const list = dialog.querySelector('.deal-list'), message = dialog.querySelector('p');
  dialog.querySelector('button').onclick = () => dialog.close();
  const labels = {pending:'Në pritje të shitësit', approved:'Rezervuar', declined:'Refuzuar', expired:'Skaduar', ordered:'Porositur', cancelled:'Anuluar', unavailable:'E padisponueshme'};
  let version = 0;
  async function show(item, change, focus) {
    const email = currentUser()?.email;
    if (!email) return openAuth('login');
    document.getElementById('account-menu').hidden = true;
    const token = ++version;
    list.replaceChildren();
    message.textContent = 'Duke ngarkuar…';
    if (!dialog.open) dialog.showModal();
    try {
      const api = async body => {
        const response = await fetch('/api/buyer-tools', body ? {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)} : {cache:'no-store'});
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Provo përsëri.');
        return data;
      };
      if (change) await api(change);
      const {requests} = await api();
      if (version !== token || currentUser()?.email !== email) return;
      const rows = requests.filter(r => (!item || r.listingId===item.id) && (!focus || r.id===focus));
      message.textContent = item ? item.title + ' · Pas miratimit, shitësi ruan një copë për ty për 24 orë.' : rows.length ? 'Kërkesat e dërguara dhe të pranuara' : 'Nuk ke rezervime.';
      function action(parent, label, body) {
        const control = button(label, () => show(item, body));
        control.className = 'deal-start';
        parent.append(control);
      }
      if(item){
        const v=vehicleFilter||{};
        const form=document.createElement('form');
        form.className='ap-fit';
        form.innerHTML='<b>A i përshtatet veturës sime?</b>'+[['make','Marka'],['model','Modeli'],['year','Viti'],['engine','Motori'],['oem','Kodi OEM']].map(([name,label],i)=>'<label>'+label+'<input name="'+name+'" value="'+safe(v[name]||'')+'" '+(i<3?'required':'')+' maxlength="'+(i===2?4:40)+'"></label>').join('')+'<button class="deal-start">Pyet shitësin</button>';
        form.onsubmit=e=>{e.preventDefault();show(item,{action:'create',kind:'fit',listingId:item.id,vehicle:Object.fromEntries(new FormData(form))})};
        list.append(form);
      }
      if (item && !rows.some(r => r.kind==='hold' && ['pending','approved'].includes(r.status))) {
        action(list, 'Kërko rezervim për 24 orë', {action:'create',kind:'hold',listingId:item.id});
      }
      for (const row of rows) {
        const card = document.createElement('article');
        card.className = 'deal-card';
        const expiry = row.status === 'approved' && row.kind==='hold' ? ' deri më ' + new Date(row.expiresAt).toLocaleString('sq-AL') : '';
        card.textContent = (row.vehicle?'Përputhja · '+Object.values(row.vehicle).filter(Boolean).join(' ')+' · ':'Rezervim · ') + row.title + ' · ' + (row.buyer ? 'Shitësi' : 'Blerësi') + ' ' + row.partner + ' · ' + (row.vehicle && row.status==='approved'?'Përshtatet':labels[row.status]) + expiry + (row.reply?' · '+row.reply:'');
        if(row.buyer && row.status==='approved')card.append(button('Shiko pjesën',()=>{dialog.close();window.openMarketListing(row.listingId)}));
        if (row.buyer && (row.status==='pending'||(!row.vehicle&&row.status==='approved'))) action(card,'Anulo',{action:'cancel',id:row.id});
        if (!row.buyer && row.status === 'pending') {
          action(card,row.vehicle?'Përshtatet':'Mirato për 24 orë',{action:'approve',id:row.id});
          action(card,row.vehicle?'Nuk përshtatet':'Refuzo',{action:'decline',id:row.id});
        }
        list.append(card);
      }
    } catch (error) {
      if (version === token) message.textContent = error.message;
    }
  }
  let viewer=currentUser()?.email;
  addEventListener('autopjese:account-change',()=>{
    if(viewer===currentUser()?.email)return;
    viewer=currentUser()?.email;version++;dialog.close();list.replaceChildren();
  });
  window.openBuyerRequests=id=>show(null,null,id);
  const menu=button('',()=>show());
  menu.hidden=!currentUser();
  addEventListener('autopjese:account-change',()=>menu.hidden=!currentUser());
  menu.innerHTML='◷ <span>Rezervime dhe përputhje<small>Kërkesat e mia dhe të blerësve</small></span><b>→</b>';
  document.getElementById('account-menu-orders').before(menu);
  const original = window.openDetail;
  window.openDetail = function(id) {
    original(id);
    const item = listings.find(entry => entry.id === id);
    const anchor = document.querySelector('#detail-content .purchase-start');
    if (!anchor || !item?.email || item.email === currentUser()?.email || item.status === 'sold' || stockCount(item) < 1 || String(id).startsWith('demo-')) return;
    const control = button('Kontrollo përputhjen ose rezervo', () => show(item));
    control.className = 'deal-start';
    anchor.after(control);
  };
})();
