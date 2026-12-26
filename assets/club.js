(() => {
  const {el,icon,tr}=window.apUI;
  const request=window.clubRequest=async (path,body)=>{
    const res=await fetch('/api/club'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
    const data=await res.json().catch(()=>null);
    if(!res.ok||!data)throw Error(data?.message||'Shërbimi kërkon lidhje me serverin AUTOPJESA.');
    return data;
  };
  window.messageReportButton=(source,threadId,messageId)=>{
    const button=document.createElement('button');
    button.type='button';
    button.className='message-report';
    button.textContent=tr('Raporto','Report');
    button.onclick=async()=>{
      if(!confirm(tr('T’i dërgohen administratës teksti i këtij mesazhi, koha dhe emrat e përdoruesve? Pjesa tjetër e bisedës dhe skedarët nuk dërgohen.',
        'Share this message text, time and usernames with administrators? Other messages and files stay private.')))return;
      button.disabled=true;
      try{
        await request('/report-message',{source,threadId,messageId});
        button.textContent=tr('U raportua','Reported');
        toast(tr('Raportimi u dërgua.','Report sent.'));
      }catch(e){button.disabled=false;toast(e.message)}
    };
    return button;
  };
  const trust=window.trustSummary=t=>[t.sales+' shitje të përfunduara',t.refused+' të refuzuara',t.count?t.stars.toFixed(1)+' ★ ('+t.count+')':'Pa vlerësime produktesh'].join(' · ');
  const inputPhoto='<input type="file" name="photo" accept="image/jpeg,image/png,image/webp">';
  async function photo(file,square){
    if(!file?.size)return '';
    if(file.size>8*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Përdor JPG, PNG ose WebP deri në 8 MB.');
    const im=await createImageBitmap(file);
    try{
      if(square&&im.width!==im.height)throw Error('Fotoja e komentit duhet të jetë katrore (4:4).');
      const c=document.createElement('canvas'),ratio=Math.min(1,(square?840:1200)/Math.max(im.width,im.height));
      c.width=Math.max(1,Math.round(im.width*ratio));c.height=Math.max(1,Math.round(im.height*ratio));
      c.getContext('2d').drawImage(im,0,0,c.width,c.height);
      for(const quality of [.85,.7,.5]){
        const data=c.toDataURL('image/jpeg',quality);
        if(data.length<=600000)return data;
      }
      throw Error('Zgjidh një foto më të vogël.');
    }finally{im.close()}
  }
  const dialog=(title)=>{
    const d=document.createElement('dialog');
    d.className='ap-panel club';
    d.innerHTML='<header><h2>'+safe(title)+'</h2><button type="button" aria-label="Mbyll">×</button></header><div class="ap-body"></div>';
    d.querySelector('button').onclick=()=>d.close();
    d.onclose=()=>d.remove();document.body.append(d);d.showModal();
    return {d,box:d.querySelector('.ap-body')};
  };
  async function reviews(box,id){
    box.textContent='Po ngarkohen komentet…';
    try{
      const data=await request('/reviews?id='+encodeURIComponent(id));
      box.innerHTML='<h3>Komentet për produktin ('+data.reviews.length+')</h3><small>Historiku i shitësit · '+trust(data.trust)+'</small>'+
        data.reviews.map(r=>'<article><b>@'+safe(r.author)+' · '+'★'.repeat(r.stars)+'</b><small>Blerje e verifikuar · '+new Date(r.created).toLocaleDateString('sq')+'</small><p>'+safe(r.text)+'</p>'+
          (r.photo?'<img class="club-review-photo" loading="lazy" alt="Fotografi e produktit nga blerësi" src="'+safe(r.photo)+'">':'')+'</article>').join('')+
        (data.posted?'<small>E ke vlerësuar këtë produkt.</small>':!data.eligible?'<small>Mund të komentosh pas përfundimit të blerjes.</small>':
        '<form><fieldset><legend>Vlerësimi yt</legend>'+[1,2,3,4,5].map(n=>'<label><input type="radio" name="stars" required value="'+n+'">'+n+' ★</label>').join('')+'</fieldset>'+
        '<label>Komenti<textarea name="text" rows="3" maxlength="800" required placeholder="Si ishte produkti?"></textarea></label><label>Foto katrore 4:4 (opsionale)'+inputPhoto+'</label><img class="club-review-photo" alt="Parapamja" hidden><button class="primary">Publiko komentin</button><small role="status"></small></form>');
      const form=box.querySelector('form');if(!form)return;
      const preview=form.querySelector('img'),note=form.querySelector('small');
      form.elements.photo.onchange=async()=>{
        preview.hidden=true;note.textContent='';
        try{const src=await photo(form.elements.photo.files[0],true);if(src){preview.src=src;preview.hidden=false}}
        catch(e){note.textContent=e.message}
      };
      form.onsubmit=async e=>{
        e.preventDefault();const f=new FormData(form),btn=form.querySelector('button');btn.disabled=true;
        try{
          await request('/reviews',{listingId:id,text:f.get('text'),stars:Number(f.get('stars')),photo:await photo(f.get('photo'),true)});
          await reviews(box,id);
        }catch(err){note.textContent=err.message;btn.disabled=false}
      };
    }catch(e){box.textContent=e.message}
  }
  const oldDetail=window.openDetail;
  window.openDetail=function(id,...args){
    const result=oldDetail.call(this,id,...args);
    const x=listings.find(p=>p.id===id);
    if(x?.email){
      const box=document.createElement('section');box.className='club club-reviews';
      el('detail-content').append(box);reviews(box,id);
      if(vehicleFilter?.make){
        const info=document.createElement('p');
        info.className='club-match';
        const missing=vehicleFilter.year&&!window.vehicleOptions.years(x.model).length;
        const label=!compatibleWithVehicle(x)?tr('Nuk përputhet me filtrin','Outside your filter'):missing?tr('Viti mungon te postimi','Year missing from listing'):tr('Përputhet me filtrat','Matches your filters');
        info.textContent=label+' · '+[vehicleFilter.make,vehicleFilter.model,vehicleFilter.year].filter(Boolean).join(' ')+'. '+tr('Konfirmo me shitësin vitin dhe kodin OEM','Confirm the year and OEM code with the seller')+(x.oem?' ('+x.oem+')':'')+'.';
        box.before(info);
      }
    }
    return result;
  };
  const booking=el('appointment-form');
  const slots=document.createElement('div');slots.className='club-times';
  booking.elements.time.closest('label').after(slots);
  booking.elements.date.addEventListener('change',async()=>{
    const date=booking.elements.date.value,id=booking.elements.listingId.value;
    slots.replaceChildren();booking.elements.time.value='';
    if(!date)return;
    try{
      const {busy}=await request('/calendar?id='+encodeURIComponent(id)+'&date='+date);
      if(booking.elements.date.value!==date||booking.elements.listingId.value!==id)return;
      slots.textContent='Orët orientuese · konfirmohen nga servisi';
      for(const hour of new Set([...Array.from({length:10},(_,i)=>String(i+8).padStart(2,'0')+':00'),...busy].sort())){
        const b=document.createElement('button');b.type='button';b.disabled=busy.includes(hour);
        b.textContent=hour+(b.disabled?' · Zënë':'');b.onclick=()=>booking.elements.time.value=hour;slots.append(b);
      }
    }catch(e){slots.textContent=e.message}
  });
  booking.onreset=()=>slots.replaceChildren();

  const menu=document.createElement('button');
  menu.innerHTML=icon('M4 3h16v18H4zM8 8h8M8 12h8M8 16h4')+'<span>Qendra ime<small>Komentet, pikët, ankesat dhe biznesi</small></span><b>→</b>';
  el('account-menu-settings').before(menu);
  const submit='<button class="primary">Ruaj</button>';
  const img=src=>src?'<img class="club-preview" alt="Foto" src="'+safe(src)+'">':'';
  const btn=(action,id,text)=>'<button type="button" data-action="'+action+'" data-id="'+safe(id)+'">'+safe(text)+'</button>';
  const caseList=rows=>rows.map(x=>'<article><strong>'+safe(x.title)+'</strong><small>Porosia '+safe(x.orderId.slice(0,8))+'</small>'+x.messages.map(m=>'<p><b>@'+safe(m.name)+'</b> '+safe(m.text)+'</p>').join('')+
    (x.closed?'<small>E mbyllur</small>':'<form data-path="case"><input type="hidden" name="id" value="'+safe(x.id)+'"><label>Përgjigju<textarea name="text" required maxlength="500"></textarea></label><button class="primary">Dërgo</button></form>')+'</article>').join('');
  function drawCalendar(parent,slots){
    const cal=document.createElement('div');parent.prepend(cal);
    cal.className='club-calendar';
    const now=new Date(),cursor=new Date(now.getFullYear(),now.getMonth(),1);
    const key=date=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
    function draw(){
      cal.innerHTML='<div class="ap-line"><button type="button" aria-label="Muaji i kaluar">‹</button><b>'+cursor.toLocaleDateString('sq',{month:'long',year:'numeric'})+'</b><button type="button" aria-label="Muaji tjetër">›</button></div><div class="club-days"></div><small role="status"></small>';
      cal.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{cursor.setMonth(cursor.getMonth()+(i?1:-1));draw()});
      const grid=cal.querySelector('.club-days');
      for(const day of ['Hë','Ma','Më','En','Pr','Sh','Di'])grid.insertAdjacentHTML('beforeend','<small>'+day+'</small>');
      const date=new Date(cursor);
      for(let i=0;i<(date.getDay()+6)%7;i++)grid.append(document.createElement('span'));
      while(date.getMonth()===cursor.getMonth()){
        const label=key(date),button=document.createElement('button'),list=slots.filter(x=>x.date===label&&x.status!=='declined');
        button.type='button';button.textContent=date.getDate();button.title=label;
        if(list.length)button.className='busy';
        if(label===key(now))button.setAttribute('aria-current','date');
        button.onclick=()=>{cal.querySelector('[role=status]').textContent=label+' · '+(list.length?list.map(x=>x.time+' '+x.partTitle).join(' · '):'Pa rezervime')};
        grid.append(button);date.setDate(date.getDate()+1);
      }
    }
    draw();
  }
  function drawReports(root,{rows,generatedAt}){
    const paid=rows.filter(r=>r.paid).length;
    const total=k=>rows.reduce((n,r)=>n+r[k],0);
    const metrics=[
      [tr('Klientë','Customers'),rows.length],
      [tr('Postime','Listings'),total('posts')],
      [tr('Me pagesë','Paid'),paid],
      [tr('Pa pagesë','Free'),rows.length-paid]
    ];
    const label=tr('Kërko emrin ose @username','Search name or @username');
    root.innerHTML='<div class="report-stats">'+metrics.map(([label,n])=>'<div>'+label+'<strong>'+n+'</strong></div>').join('')+'</div>'+
      '<small>'+tr('Me pagesë përfshin pakot, reklamat dhe promovimet aktive të paguara.','Paid includes active paid packages, ads and promotions.')+'</small>'+
      '<div class="report-filters"><input type="search" aria-label="'+label+'" placeholder="'+label+'"><select aria-label="'+tr('Pagesa','Payment')+'">'+
      [tr('Të gjithë','Everyone'),metrics[2][0],metrics[3][0],tr('Biznese','Businesses'),tr('Privatë','Individuals')].map((v,i)=>'<option value="'+i+'">'+v+'</option>').join('')+
      '</select><button type="button" data-tab="reports">'+tr('Rifresko','Refresh')+'</button></div>'+
      '<small aria-live="polite"></small><div class="report-table"><table><thead><tr>'+
      [tr('Klienti','Customer'),metrics[1][0],tr('Statusi dhe afati','Status and expiry')].map(v=>'<th>'+v+'</th>').join('')+
      '</tr></thead><tbody></tbody></table></div>';
    const search=root.querySelector('input'),filter=root.querySelector('select');
    const date=t=>new Date(t).toLocaleDateString('en-GB',{timeZone:'Europe/Belgrade'});
    rows.sort((a,b)=>b.posts-a.posts||String(a.username).localeCompare(b.username));
    function render(){
      const query=search.value.trim().toLowerCase();
      const found=rows.filter(r=>[true,r.paid,!r.paid,r.business,!r.business][filter.value] &&
        (r.name+' @'+r.username).toLowerCase().includes(query));
      root.querySelector('[aria-live]').textContent=found.length+' / '+rows.length+' · '+tr('Përditësuar më ','Updated ')+date(generatedAt)+' '+new Date(generatedAt).toLocaleTimeString();
      root.querySelector('tbody').innerHTML=found.map(r=>{
        const details=r.plans.map(p=>safe(p.plan)+' · '+date(p.expiresAt));
        if(r.promoted)details.push(r.promoted+tr(' të promovuara',' promoted'));
        if(!r.paid&&r.expired)details.push(tr('Ka skaduar','Expired'));
        if(r.pending)details.push(tr('Pagesë në pritje','Payment pending'));
        return '<tr><td><strong>'+safe(r.name)+'</strong><small>@'+safe(r.username)+' · '+(r.business?tr('Biznes','Business'):tr('Privat','Individual'))+(r.blocked?tr(' · Bllokuar',' · Blocked'):'')+'</small></td>'+
          '<td><strong>'+r.posts+'</strong><small>'+r.active+tr(' aktive · ',' active · ')+r.sold+tr(' të shitura',' sold')+(r.hidden?' · '+r.hidden+tr(' të fshehura',' hidden'):'')+'</small></td>'+
          '<td><span data-paid="'+r.paid+'">'+metrics[r.paid?2:3][0]+'</span>'+details.map(v=>'<small>'+v+'</small>').join('')+'</td></tr>';
      }).join('')||'<tr><td colspan="3">'+tr('Nuk u gjet asnjë klient.','No customers found.')+'</td></tr>';
    }
    search.oninput=filter.onchange=render;
    render();
  }
  menu.onclick=async()=>{
    el('account-menu').hidden=true;
    const {d,box}=dialog(tr('Qendra ime','My dashboard'));
    let tab='orders',data,admin;
    const sections={
      reports:[tr('Admin · Klientët','Admin · Customers'),()=> ''],
      orders:['Blerjet',()=>'<div class="club-points"><b>'+data.points+' pikë</b><small>10 pikë për çdo porosi të përfunduar</small></div>'+
        (data.purchases.map((p,i)=>'<article><strong>'+safe(p.title)+'</strong><small>Porosia '+safe(p.orderId.slice(0,8))+'</small>'+
        (p.completed?btn('review',i,'Komento me foto'):'')+btn('complaint',i,'Hap ankesë')+'</article>').join('')||'Ende pa blerje.')],
      cases:['Ankesat',()=>caseList(data.cases)||'Nuk ke ankesa të hapura.'],
      calendar:['Terminet',()=>data.slots.slice().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).map(x=>'<article><b>'+safe(x.date+' · '+x.time)+'</b>'+safe(x.partTitle)+'<small>'+safe(x.customerName)+' · '+({accepted:'Pranuar',declined:'Refuzuar',pending:'Në pritje'})[x.status]+'</small>'+
        (x.manage&&x.status==='pending'?btn('accepted',x.id,'Prano')+btn('declined',x.id,'Refuzo'):'')+'</article>').join('')||'Ende pa termine.'],
      planning:['Planifikimi',()=>'<h3>Pushimet e dyqanit</h3>'+
        (data.until>Date.now()?'<article>Porositë janë ndalur deri më '+new Date(data.until).toLocaleString('sq-XK')+btn('resume','','Rihap dyqanin')+'</article>':'<p>Dyqani pranon porosi.</p>')+
        '<form data-path="pause"><label>Ndalo porositë deri më<input required type="datetime-local" name="until"></label><button class="primary">Ruaj pushimet</button></form>'+
        '<h3>Postimet e planifikuara</h3>'+((data.queue||[]).map(x=>'<article>'+safe(x.title)+'<small>'+new Date(x.publishAt).toLocaleString('sq-XK')+'</small>'+btn('unschedule',x.id,'Anulo publikimin')+'</article>').join('')||'<p>Zgjidh orën te formulari i publikimit.</p>')],
      stock:['Barkodet',()=>data.stock.length?'<form data-path="stock"><label>Barkodi<input required name="code" minlength="3" maxlength="80" placeholder="Skano ose shkruaj kodin"></label>'+btn('scan','','Lexo kodin nga fotoja')+
        '<input type="file" hidden accept="image/*" capture="environment" name="scan"><label>Produkti<select name="listingId">'+data.stock.map(x=>'<option value="'+safe(x.id)+'">'+safe(x.title)+' · '+x.quantity+'</option>').join('')+'</select></label><label>Sasia në stok<input name="quantity" type="number" min="0" max="100000" required></label>'+submit+'</form>':'Nuk ka produkte të menaxhueshme.'],
      shop:['Profili',()=>'<form data-path="cover"><label>Fotoja e ballinës së profilit'+inputPhoto+'</label>'+submit+'</form><p>Logon mund ta ndryshosh te cilësimet e llogarisë dhe përshkrimin te Dyqani im.</p>'],
      staff:['Stafi',()=>'<form data-path="staff"><label>Përdoruesi<input name="username" placeholder="@username" required></label><label>Kompetenca<select name="role"><option value="stock">Menaxhim stoku</option><option value="schedule">Menaxhim terminesh</option></select></label>'+submit+'</form>'+data.staff.map(r=>'<article>@'+safe(r.name)+' · '+(r.role==='stock'?'Stoku':'Terminet')+btn('remove',r.name,'Hiq qasjen')+'</article>').join('')],
      ads:['Reklamat',()=>'<form data-path="ad"><label>Pakoja për 7 ditë<select name="plan"><option value="banner">Banner · 14,99 €</option><option value="vip">VIP · 34,99 €</option></select></label><small>VIP ka përparësi në ballinë. Pagesa bëhet pas miratimit. Ridërgimi zëvendëson reklamën e kësaj pakoje dhe kërkon miratim të ri.</small><label>Titulli<input name="title" required maxlength="90"></label><label>Foto horizontale'+inputPhoto+'</label><button class="primary">Dërgo për miratim</button></form>'+data.ads.map(x=>'<article>'+safe(x.title)+' · '+x.plan.toUpperCase()+' '+(!x.approved?'Në shqyrtim':x.paid?'Aktive':btn('pay',x.plan,'Vazhdo me pagesën · '+(x.plan==='vip'?'34,99':'14,99')+' €'))+'</article>').join('')],
      admin:['Administrimi',()=>adminPanel(admin)]
    };
    function adminPanel(a){
      const section=(title,html)=>'<details><summary>'+title+'</summary>'+(html||'<p>Pa të dhëna.</p>')+'</details>';
      return '<b>'+a.users.length+' llogari · '+a.listings.length+' produkte · '+a.orders+' porosi</b>'+
      section('Shitjet sipas qytetit të shitësit',window.citySales(a.cities))+
      section('Dublikate të mundshme',(a.duplicates||[]).map(group=>'<article>'+safe(group[0].seller)+' · '+safe(group[0].title)+group.map(x=>'<small>'+safe(x.id)+'</small>').join('')+'</article>').join(''))+
      section('Historiku i administrimit',(a.history||[]).map(x=>'<article>'+safe(x.actor)+' · '+safe(x.action)+'<small>'+new Date(x.at).toLocaleString('sq-XK')+' · '+safe(x.kind)+' · '+safe(x.id)+'</small></article>').join(''))+
      section('Përdorues dhe biznese',a.users.map(x=>'<article>@'+safe(x.username)+' · '+(x.type==='business'?'Biznes':'Privat')+'<span>'+safe(x.email)+'</span>'+btn('account',x.id,x.blocked?'Zhblloko':'Blloko')+'</article>').join(''))+
      section('Mesazhe të raportuara ('+(a.messageReports||[]).filter(x=>!x.closed).length+' të hapura)',(a.messageReports||[]).map(x=>
        '<article><strong>@'+safe(x.sender||'—')+' → @'+safe(x.reporter||'—')+'</strong><small>'+
        (x.source==='story'?'Story':'Chat')+' · '+new Date(x.sentAt).toLocaleString('sq-XK')+' · '+(x.closed?'Mbyllur':'Hapur')+
        '</small><p>'+safe(x.text)+'</p>'+(x.attachment?'<small>Skedari nuk është ndarë.</small>':'')+
        btn('messageReport',x.id,x.closed?'Rihap':'Mbyll raportimin')+'</article>').join(''))+
      section('Postimet',a.listings.map(x=>'<article>'+safe(x.title)+btn('listing',x.id,x.hidden?'Shfaq':'Fshih')+'</article>').join(''))+
      section('Komente',a.comments.map(x=>'<article>'+safe(x.text)+img(x.photo)+btn('comment',x.id,x.hidden?'Shfaq':'Fshih')+'</article>').join(''))+
      section('Reklama',a.ads.map(x=>'<article>'+safe(x.title)+' · '+safe(x.plan)+img(x.photo)+btn('ad',x.id,x.approved?'Pezullo':'Mirato')+'</article>').join(''))+
      section('Pagesat',a.payments.map(x=>'<p>'+safe(x.reference)+' · '+safe(x.plan)+' · '+fmt(x.amountCents/100)+' · '+safe(x.status)+'</p>').join(''))+
      section('Ankesat',a.cases.map(x=>caseList([x])+btn('cases',x.id,x.closed?'Rihap':'Mbyll ankesën')).join(''))+
      section('Raportime dhe verifikime ('+a.reports+')',btn('moderation','','Hap moderimin'));
    }
    async function show(){
      data=await request('/mine');
      if(tab==='admin')admin=await request('/admin');
      const keys=Object.keys(sections).filter(k=>k==='reports'?data.reports:k==='admin'?data.admin:['staff','ads'].includes(k)?data.business:true);
      if(!keys.includes(tab))tab='orders';
      box.innerHTML='<nav>'+keys.map(k=>'<button data-tab="'+k+'" aria-pressed="'+(k===tab)+'">'+sections[k][0]+'</button>').join('')+'</nav><small role="status"></small><div class="club-page">'+sections[tab][1]()+'</div>';
      if(tab==='reports'){
        const root=box.querySelector('.club-page');
        root.textContent=tr('Po ngarkohen klientët…','Loading customers…');
        drawReports(root,await request('/reports'));
      }
      if(tab==='calendar')drawCalendar(box.querySelector('.club-page'),data.slots);
      if(tab==='stock'&&data.stock.length){
        const f=box.querySelector('form').elements;
        f.listingId.onchange=()=>{const item=data.stock[f.listingId.selectedIndex];f.code.value=item.code;f.quantity.value=item.quantity};
        f.listingId.onchange();
        f.code.oninput=()=>{const i=data.stock.findIndex(x=>x.code&&x.code===f.code.value);if(i>=0){f.listingId.selectedIndex=i;f.listingId.onchange()}};
        f.scan.onchange=async()=>{
          const file=f.scan.files[0];if(!file)return;
          try{
            const bitmap=await createImageBitmap(file);
            const [hit]=await new BarcodeDetector().detect(bitmap);bitmap.close();
            if(!hit)throw Error('Kodi nuk u lexua. Shkruaje manualisht.');
            f.code.value=hit.rawValue;f.code.oninput();
          }catch(e){message(e.message)}
        };
      }
    }
    function message(text){const out=box.querySelector('[role=status]');if(out){out.textContent=text;out.scrollIntoView({block:'nearest'})}else box.textContent=text}
    box.onclick=async e=>{
      const b=e.target.closest('button');if(!b)return;
      const {action,id}=b.dataset;
      try{
        if(b.dataset.tab){tab=b.dataset.tab;return await show()}
        if(!action)return;
        if(action==='review'){const modal=dialog(data.purchases[id].title);return reviews(modal.box,data.purchases[id].id)}
        if(action==='complaint'){
          const p=data.purchases[id];
          b.parentElement.innerHTML='<form data-path="case"><input type="hidden" name="orderId" value="'+safe(p.orderId)+'"><input type="hidden" name="listingId" value="'+safe(p.id)+'"><label>Ankesë për '+safe(p.title)+'<textarea name="text" required maxlength="500"></textarea></label><button class="primary">Dërgo ankesën</button></form>';return;
        }
        if(action==='scan'){if(!window.BarcodeDetector)return message('Ky shfletues nuk mbështet kamerën për barkode. Shkruaj kodin ose përdor skaner USB.');return box.querySelector('[name=scan]').click()}
        if(action==='moderation'){d.close();window.openAccountSettings();return}
        b.disabled=true;
        if(action==='pay'){
          const res=await fetch('/api/payments/create',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({plan:id,durationDays:7})});
          const result=await res.json();if(!res.ok)throw Error(result.message||'Pagesa nuk është aktive.');
          location.assign(result.paymentUrl);return;
        }
        if(action==='resume')await request('/pause',{until:0});
        else if(action==='unschedule'){if(!confirm('Të hiqet postimi i planifikuar?')){b.disabled=false;return}await request('/unschedule',{id})}
        else if(action==='remove')await request('/staff',{username:id,role:'remove'});
        else if(['accepted','declined'].includes(action))await request('/slot',{id,status:action});
        else if(tab==='admin')await request('/admin',{id,kind:action});
        await show();
      }catch(err){b.disabled=false;message(err.message)}
    };
    box.onsubmit=async e=>{
      e.preventDefault();const form=e.target,btn=form.querySelector('button.primary'),path=form.dataset.path;
      btn.disabled=true;
      try{
        const values=Object.fromEntries(new FormData(form));delete values.scan;
        if(values.username)values.username=values.username.trim().replace(/^@/,'').toLowerCase();
        if(values.photo)values.photo=await photo(values.photo,false);
        if(path==='pause')values.until=new Date(values.until).getTime();
        if(path==='stock')values.quantity=Number(values.quantity);
        await request('/'+path,values);
        if(path==='case'&&tab!=='admin')tab='cases';
        if(path==='stock')window.refreshMarketStock();
        await show();message('U ruajt me sukses.');
      }catch(err){btn.disabled=false;message(err.message)}
    };
    try{await show()}catch(e){message(e.message)}
  };
  window.addEventListener('autopjese:account-change',()=>{if(!currentUser())document.querySelectorAll('dialog.club').forEach(d=>d.close())});
  if(location.protocol!=='file:')request('/ads').then(({ads})=>{
    if(!ads.length)return;
    const section=document.createElement('section');section.className='club-ads shell';
    for(const a of ads){
      const link=document.createElement('a');link.href='/'+encodeURIComponent(a.username);
      link.innerHTML=img(a.photo)+'<span><small>'+(a.vip?'VIP · ':'')+'E sponsorizuar</small>'+safe(a.title)+'</span>';section.append(link);
    }
    document.querySelector('.hero').after(section);
  }).catch(()=>{});
})();

// A draft always stays in the editor until the seller reviews and submits it.
(() => {
  const form=document.getElementById('listing-form'),field=form?.elements.description;
  if(!field)return;
  const button=document.createElement('button');
  button.type='button';button.className='club-draft';button.textContent='Gjenero përshkrimin';
  const preview=document.createElement('div');preview.hidden=true;
  field.after(button,preview);
  button.onclick=async()=>{
    const f=new FormData(form),get=k=>String(f.get(k)||'').trim();
    if(!get('title'))return toast('Shkruaj fillimisht emrin e produktit.');
    const facts=[get('title'),[get('make'),get('model')].filter(Boolean).join(' '),get('condition'),get('oem')?'OEM '+get('oem'):''].filter(Boolean).join(' · ');
    let draft=facts+'. Përpara porosisë, kontrollo përputhshmërinë me veturën dhe kodin e pjesës.',ai=false;
    button.disabled=true;button.textContent='Po përgatitet…';
    try{
      if(window.LanguageModel && await LanguageModel.availability()==='available'){
        const model=await LanguageModel.create();
        try{
          const result=await model.prompt('Shkruaj në shqip një përshkrim deri në 350 karaktere për një pjesë makine. Mos shpik garanci, gjendje apo përputhshmëri. Përdor vetëm këto të dhëna: '+facts);
          if(result.trim() && !containsProfanity(result)){draft=result.trim().slice(0,500);ai=true}
        }finally{model.destroy()}
      }
    }catch{}finally{button.disabled=false;button.textContent='Gjenero përshkrimin'}
    if(get('title')!==new FormData(form).get('title')?.trim())return;
    preview.hidden=false;
    preview.innerHTML='<small>'+(ai?'Draft me AI · Kontrollo faktet':'Draft nga të dhënat e produktit · AI lokale nuk është aktive')+'</small><p></p><button class="club-draft" type="button">Përdor përshkrimin</button>';
    preview.querySelector('p').textContent=draft;
    preview.querySelector('button').onclick=()=>{field.value=draft;field.dispatchEvent(new Event('input',{bubbles:true}));preview.hidden=true};
  };
  form.addEventListener('reset',()=>preview.hidden=true);
})();
