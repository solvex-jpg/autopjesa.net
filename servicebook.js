// Private service history, available to every signed-in customer.
(() => {
  const headerButton = document.createElement('button');
  headerButton.type = 'button';
  headerButton.id = 'site-servicebook-header';
  headerButton.className = 'site-servicebook-header';
  headerButton.setAttribute('aria-label', 'Makina ime');
  headerButton.setAttribute('aria-haspopup', 'dialog');
  headerButton.title = 'Makina ime';
  headerButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 9 2-5h10l2 5M3 10l2-1h14l2 1v7H3zM6 17v3M18 17v3M6 13h2M16 13h2"/></svg>';
  document.getElementById('cart-button').before(headerButton);
  const dialog = document.createElement('dialog');
  dialog.id = 'site-servicebook-dialog';
  headerButton.setAttribute('aria-controls', dialog.id);
  dialog.className = 'site-parts-dialog site-servicebook-dialog';
  dialog.setAttribute('aria-labelledby','site-servicebook-title');
  dialog.innerHTML = '<div class="site-parts-dialog-head"><h2 id="site-servicebook-title">Garazhi im · Serviset</h2><button type="button" aria-label="Mbyll">×</button></div><p class="site-servicebook-status" role="status"></p><div class="site-servicebook-content"></div>';
  document.body.append(dialog);
  const content = dialog.querySelector('.site-servicebook-content');
  const status = dialog.querySelector('.site-servicebook-status');
  let state, selectedId, pending = false, version = 0;
  dialog.querySelector('button').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{ version++; headerButton.focus(); });
  async function api(path='',body) {
    const response=await fetch('/api/servicebook'+path,body===undefined ? {cache:'no-store'} : {
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
    });
    const data=await response.json();
    if(!response.ok) throw Error(data.error || 'Ditari nuk u ngarkua.');
    return data;
  }
  const element = (tag,text,className) => {
    const node=document.createElement(tag);
    if(text!==undefined) node.textContent=text;
    if(className) node.className=className;
    return node;
  };
  function button(text,click) {
    const node=element('button',text);
    node.type='button';
    node.addEventListener('click',click);
    return node;
  }
  function field(form,label,name,type='text',value='') {
    const wrapper=element('label',label);
    const input=element(type==='textarea' ? 'textarea' : 'input');
    if(type!=='textarea') input.type=type;
    input.name=name;
    input.value=value;
    input.required=type!=='textarea';
    if(type==='number') { input.min='0'; input.max='3000000'; input.step='1'; }
    if(type==='text') input.maxLength=160;
    wrapper.append(input); form.append(wrapper);
    return input;
  }
  function bindSubmit(form, path, payload) {
    form.addEventListener('submit', async event=>{
      event.preventDefault();
      const submit=form.querySelector('[type=submit]');
      submit.disabled=true; status.textContent='';
      const ticket=version;
      try {
        const result=await api(path,await payload());
        if(path==='/vehicles') selectedId=result.id;
        if(ticket!==version) return;
        await refresh();
        status.textContent='Të dhënat u ruajtën në databazë.';
        if(path==='/vehicles') {
          const vehicle=state.vehicles.find(item=>item.id===selectedId);
          if(vehicle) { applyVehicle(vehicle,true);dialog.close(); }
        }
      } catch(error) { if(ticket===version) status.textContent=error.message; }
      finally { submit.disabled=false; }
    });
  }
  function submit(form,text) {
    const node=element('button',text);
    node.type='submit';form.append(node);
  }
  async function refresh() {
    const ticket=version;
    const data=await api();
    if(ticket!==version) return;
    state=data; render();
  }
  async function open() {
    const ticket=++version;
    status.textContent='Duke ngarkuar…';
    content.replaceChildren();
    try {
      const data=await api();
      if(ticket!==version) return;
      state=data; status.textContent='';render();
      if(!dialog.open) dialog.showModal();
    } catch(error) {
      if(error.message.includes('Hyr në llogari')) { pending=true;openAuth('login');toast(error.message); }
      else toast(error.message);
    }
  }
  window.openVehicleService=id=>{selectedId=id;return open()};
  headerButton.addEventListener('click',open);
  function render() {
    content.replaceChildren();
    if(state.vehicles.length) {
      const label=element('label','Zgjidh veturën');
      const select=element('select');
      select.setAttribute('aria-label','Zgjidh veturën');
      for(const vehicle of state.vehicles) select.append(new Option(vehicle.make+' '+vehicle.model+' · '+vehicle.year,vehicle.id));
      if(!state.vehicles.some(item=>item.id===selectedId)) selectedId=state.selectedVehicleId || state.vehicles[0].id;
      select.value=selectedId;
      select.addEventListener('change',()=>{selectedId=select.value;render();});
      label.append(select);content.append(label);
      renderVehicle(state.vehicles.find(item=>item.id===selectedId));
    } else content.append(element('p','Ende nuk ke veturë të regjistruar në ditar.'));
    if(state.active) {
      const details=element('details');
      details.append(element('summary','+ Shto veturë'));
      const form=element('form',undefined,'site-servicebook-form');
      field(form,'Marka','make').maxLength=80;
      field(form,'Modeli','model').maxLength=100;
      const year=field(form,'Viti','year','number');
      year.min='1886';year.max=String(new Date().getFullYear()+1);
      field(form,'Kilometrat aktualë','mileage','number');
      submit(form,'Ruaj veturën');
      bindSubmit(form,'/vehicles',()=>({make:form.elements.make.value.trim(),model:form.elements.model.value.trim(),year:Number(form.elements.year.value),mileage:Number(form.elements.mileage.value)}));
      details.append(form);content.append(details);
    }
  }
  function renderVehicle(vehicle) {
    const summary=element('div',undefined,'site-servicebook-summary');
    summary.append(element('h3',vehicle.make+' '+vehicle.model));
    summary.append(element('p','Kilometrat aktualë: '+vehicle.mileage.toLocaleString('sq-XK')+' km'));
    const latest=vehicle.services[0];
    if(latest) {
      const remaining=latest.next_mileage-vehicle.mileage;
      summary.append(element('strong',remaining>0
        ? 'Servisi i ardhshëm: '+latest.next_mileage.toLocaleString('sq-XK')+' km · edhe '+remaining.toLocaleString('sq-XK')+' km'
        : 'Servisi ka arritur afatin e shënuar: '+latest.next_mileage.toLocaleString('sq-XK')+' km'));
    }
    summary.append(button('Shfaq pjesët për këtë veturë',async()=>{
      try {
        await api('/preference',{vehicleId:vehicle.id});
        applyVehicle(vehicle,true);
        dialog.close();
      } catch(error) { status.textContent=error.message; }
    }));
    content.append(summary);
    const car={...vehicle,make:({vw:'Volkswagen',mercedes:'Mercedes-Benz'})[normalize(vehicle.make)]||vehicle.make};
    const terms=(latest?.parts||'').split(/[,;\n]/).filter(x=>x.trim()).map(x=>window.listingSearch(x.trim()));
    const suggestions=listings.filter(x=>x.status!=='sold'&&!x.adminHidden&&stockCount(x)>0&&!(x.pausedUntil>Date.now())&&
      matchesGarageVehicle(x,car)&&(!x.vehicleYear||Number(x.vehicleYear)===Number(car.year))&&(!terms.length||terms.some(matches=>matches(x)))).slice(0,3);
    if(suggestions.length){
      content.append(element('h3','Pjesë të sugjeruara'),element('small','Sipas të dhënave të postimit. Konfirmo kodin OEM me shitësin.'));
      for(const part of suggestions)content.append(button(part.title+' · '+fmt(part.price),()=>{dialog.close();openDetail(part.id)}));
    }
    if(state.active) {
      const odometer=element('form',undefined,'site-servicebook-form');
      const input=field(odometer,'Përditëso kilometrat aktualë','mileage','number',String(vehicle.mileage));
      input.min=String(vehicle.mileage);
      submit(odometer,'Ruaj kilometrat');
      bindSubmit(odometer,'/mileage',()=>({vehicleId:vehicle.id,mileage:Number(input.value)}));
      content.append(odometer);
      const details=element('details');
      details.append(element('summary','+ Shëno servis'));
      const form=element('form',undefined,'site-servicebook-form');
      const now=new Date(),today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
      field(form,'Data e servisit','serviceDate','date',today).max=today;
      field(form,'Kilometrat kur u krye servisi','mileage','number',String(vehicle.mileage));
      field(form,'Servisi i ardhshëm në km','nextMileage','number');
      const typeLabel=element('label','Lloji i servisit');
      const typeSelect=element('select');
      typeSelect.name='serviceType';
      const serviceTypes={oil:'Ndërrim vaji',filters:'Filtra',brakes:'Frena',tires:'Goma dhe disqe',battery:'Bateri',fluids:'Lëngje të automjetit',repair:'Riparim',other:'Tjetër'};
      for(const [key,label] of Object.entries(serviceTypes)) typeSelect.append(new Option(label,key));
      typeLabel.append(typeSelect);form.prepend(typeLabel);
      const oil=field(form,'Vaji i vendosur (marka, lloji, sasia)','oil');
      oil.placeholder='P.sh. Castrol 5W-30 · 5 L';
      typeSelect.addEventListener('change',()=>{
        oil.required=typeSelect.value==='oil';
        oil.parentElement.firstChild.textContent=oil.required ? 'Vaji i vendosur (marka, lloji, sasia)' : 'Vaji (opsionale për këtë servis)';
      });
      for(const [key,label] of [['oilFilter','Filtri i vajit'],['airFilter','Filtri i ajrit'],['fuelFilter','Filtri i karburantit'],['cabinFilter','Filtri i kabinës']]) {
        const wrapper=element('label',label+' – a u ndërrua?');
        const select=element('select');select.name=key;select.required=true;
        select.append(new Option('Zgjidh',''),new Option('Po','yes'),new Option('Jo','no'));
        wrapper.append(select);form.append(wrapper);
      }
      field(form,'Shënime (opsionale)','notes','textarea').maxLength=1000;
      field(form,'Pjesët e ndërruara','parts').required=false;
      const due=field(form,'Data e servisit të ardhshëm (opsionale)','dueDate','date');due.required=false;
      const reminder=field(form,'Më njofto në datën e caktuar ose kur mbeten 500 km','reminder','checkbox');
      reminder.required=false;reminder.checked=true;
      const invoice=field(form,'Foto e faturës private (opsionale)','invoice','file');
      invoice.required=false;invoice.accept='image/png,image/jpeg,image/webp';
      submit(form,'Ruaj servisin');
      bindSubmit(form,'/services',async()=>({
        parts:form.elements.parts.value,dueDate:due.value,reminder:reminder.checked,
        invoice:await window.garageInvoice(invoice.files[0]),
        vehicleId:vehicle.id,serviceDate:form.elements.serviceDate.value,serviceType:form.elements.serviceType.value,
        mileage:Number(form.elements.mileage.value),nextMileage:Number(form.elements.nextMileage.value),
        oil:form.elements.oil.value.trim(),notes:form.elements.notes.value.trim(),
        ...Object.fromEntries(['oilFilter','airFilter','fuelFilter','cabinFilter'].map(key=>[key,form.elements[key].value==='yes']))
      }));
      details.append(form);content.append(details);
    }
    content.append(element('h3','Historiku i serviseve'));
    if(!vehicle.services.length) content.append(element('p','Ende nuk është shënuar ndonjë servis.'));
    for(const service of vehicle.services) {
      const entry=element('article',undefined,'site-servicebook-entry');
      entry.append(element('strong',service.service_date+' · '+service.mileage.toLocaleString('sq-XK')+' km'));
      const labels={oil:'Ndërrim vaji',filters:'Filtra',brakes:'Frena',tires:'Goma dhe disqe',battery:'Bateri',fluids:'Lëngje të automjetit',repair:'Riparim',other:'Tjetër'};
      entry.append(element('p','Lloji: '+(labels[service.service_type] || 'Servis')));
      if(service.oil) entry.append(element('p','Vaji: '+service.oil));
      entry.append(element('p','Servisi i ardhshëm: '+service.next_mileage.toLocaleString('sq-XK')+' km'));
      for(const [key,label] of [['oil_filter','Filtri i vajit'],['air_filter','Filtri i ajrit'],['fuel_filter','Filtri i karburantit'],['cabin_filter','Filtri i kabinës']])
        entry.append(element('span',label+': '+(service[key] ? 'Ndërruar' : 'Nuk është ndërruar')));
      if(service.parts)entry.append(element('p','Pjesët: '+service.parts));
      if(service.dueDate)entry.append(element('p','Afati: '+service.dueDate));
      if(service.invoice){
        const link=element('a','Shkarko faturën');link.href=service.invoice;link.download='servis-'+service.service_date+'.jpg';entry.append(link);
      }
      const query=service.parts||({oil:'vaj',filters:'filtër',brakes:'frena',battery:'bateri',tires:'goma'})[service.service_type];
      if(query)entry.append(button('Kërko pjesë për këtë servis',()=>{
        applyVehicle(vehicle,true);dialog.close();document.getElementById('search-input').value=query.split(/[,;\n]/)[0];document.getElementById('search-form').requestSubmit();
      }));
      if(service.notes) entry.append(element('p',service.notes));
      content.append(entry);
    }
  }
  let autoVehicle=null;
  function applyVehicle(vehicle,scroll=false) {
    const makeSelect=document.getElementById('vehicle-make');
    const modelSelect=document.getElementById('vehicle-model');
    const yearSelect=document.getElementById('vehicle-year');
    const aliases={vw:'volkswagen',mercedes:'mercedesbenz'};
    const wanted=aliases[normalize(vehicle.make)] || normalize(vehicle.make);
    const makeOption=Array.from(makeSelect.options).find(option=>normalize(option.value)===wanted);
    const make=makeOption?.value || vehicle.make;
    if(!makeOption) makeSelect.add(new Option(make,make));
    makeSelect.value=make;
    makeSelect.dispatchEvent(new Event('change'));
    const modelOption=Array.from(modelSelect.options).find(option=>normalize(option.value)===normalize(vehicle.model));
    const model=modelOption?.value || vehicle.model;
    if(!modelOption) modelSelect.add(new Option(model,model));
    modelSelect.disabled=false;modelSelect.value=model;
    window.restoreVehicleFields?.(make,model);
    const year=String(vehicle.year);
    if(!Array.from(yearSelect.options).some(option=>option.value===year)) yearSelect.add(new Option(year,year));
    yearSelect.value=year;
    vehicleFilter={make,model,year};
    autoVehicle=vehicleFilter;
    document.getElementById('vehicle-selection-label').textContent='Pjesë për '+make+' '+model+' · '+year;
    document.getElementById('vehicle-clear').hidden=false;
    if(scroll) {
      searchTerm='';conditionFilter='';
      document.getElementById('search-input').value='';
      document.getElementById('condition-filter').value='';
      setFilter('Të gjitha');
      document.getElementById('njoftimet').scrollIntoView({behavior:'smooth',block:'start'});
    } else renderListings();
  }
  async function restoreVehicle() {
    const ticket=version;
    try {
      const data=await api();
      if(ticket!==version) return;
      const vehicle=data.vehicles.find(item=>item.id===data.selectedVehicleId);
      if(vehicle) applyVehicle(vehicle);
    } catch {}
  }
  window.addEventListener('autopjesa-session-changed',()=>{
    version++;dialog.close();content.replaceChildren();state=null;selectedId=null;
    if(autoVehicle && vehicleFilter===autoVehicle) document.getElementById('vehicle-clear').click();
    autoVehicle=null;
    if(currentUser()) restoreVehicle();
    if(pending && currentUser()) { pending=false;open(); }
  });
  restoreVehicle();
})();
