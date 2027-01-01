(() => {
  const form=document.getElementById('listing-form');
  const {make,model,category}=form.elements;
  const english=()=>document.documentElement.lang==='en';
  const generations={
    volkswagen:{golf:[2004,2009,2013,2020,2026,0,['V','VI','VII','VIII']]},
    audi:{a4:[2005,2008,2016,2020,2025,1,['B7','B8','B9','B9 facelift']]},
    bmw:{seria3:[2005,2012,2019,2023,2026,2,['E90','F30','G20','G20 facelift']]},
    mercedesbenz:{cclass:[2007,2011,2014,2021,2026,3,['W204','W204 facelift','W205','W206']]}
  };
  const catalogue=Object.entries(vehicleModels);
  function findMake(name){
    const key=normalize(name);
    return catalogue.find(([brand])=>normalize(brand)===({vw:'volkswagen',mercedes:'mercedesbenz'}[key]||key));
  }
  function options(field,id,values){
    const list=document.createElement('datalist');
    list.id=id;
    field.setAttribute('list',id);
    field.after(list);
    const update=items=>list.replaceChildren(...items.map(value=>new Option(value,value)));
    update(values);
    return update;
  }
  options(make,'seller-brands',catalogue.map(([name])=>name));
  const models=options(model,'seller-models',[]);
  const yearField=document.createElement('label');
  yearField.className='full-field seller-year';
  yearField.innerHTML='Viti i veturës<select name="vehicleYear"><option value="">Pa vit të caktuar</option></select>';
  const year=yearField.querySelector('select');
  for(let y=new Date().getFullYear();y>=1886;y--)year.add(new Option(String(y),String(y)));
  model.closest('label').after(yearField);
  function mount(after){
    const box=document.createElement('div');
    box.className='vehicle-preview full-field';
    box.hidden=true;
    box.setAttribute('aria-live','polite');
    after.after(box);
    return box;
  }
  const details=window.vehicleFields('seller',model.closest('label'),update);
  const seller=mount(yearField);
  const years=/\b(?:18|19|20)\d{2}\b/g;
  function render(box,brand='',name='',y=''){
    const signature=JSON.stringify([brand,name,y,english()]);
    if(box.dataset.preview===signature&&box.querySelector('canvas'))return;
    box.dataset.preview=signature;
    box.replaceChildren();
    box.hidden=!brand||!name;
    if(box.hidden)return;
    const entry=findMake(brand);
    const make=entry?.[0]||brand;
    const model=entry?.[1].find(m=>normalize(m)===normalize(name))||name;
    const visual=document.createElement('div'),copy=document.createElement('div');
    const title=document.createElement('strong'),note=document.createElement('small');
    title.textContent=make+' '+model+(y?' · '+y:'');
    visual.className='vehicle-render';
    copy.append(title,note);box.append(visual,copy);
    const spec=generations[normalize(make)]?.[normalize(model)];
    const generation=spec&&y&&+y>=spec[0]&&+y<=spec[4]
      ?spec[6][spec.slice(0,4).filter(start=>+y>=start).length-1]+' · ':'';
    const layout=window.drawVehicle(visual,make,model,y);
    note.textContent=generation+(layout.label==='model'
      ?(english()?'Model illustration · year may vary':'Ilustrim i modelit · viti mund të ndryshojë')
      :(english()?'Body style diagram':'Skemë orientuese e karrocerisë'));
  }
  let oldMake='',delay;
  function update(){
    clearTimeout(delay);
    const brand=make.value.trim(),name=model.value.trim();
    oldMake=brand;
    models(findMake(brand)?.[1]||[]);
    const service=category.value==='Pajisje servisi';
    yearField.hidden=service;
    details.sync(findMake(brand)?.[0]||brand,service?'':name);
    // Numbers such as Peugeot 2008 are model names, not fitment years.
    const exactModel=findMake(brand)?.[1].find(m=>normalize(name)===normalize(m));
    const numberedModel=findMake(brand)?.[1].find(m=>/^\d{4}$/.test(m)&&name.startsWith(m+' '));
    const fitment=numberedModel?name.slice(numberedModel.length):name;
    const dates=exactModel?[]:fitment.match(years)||[];
    year.disabled=service||dates.length>0;
    if(dates.length)year.value=dates.length===1?dates[0]:'';
    if(!name)year.value='';
    if(service||!name||!brand)return render(seller);
    render(seller,brand,details.selected(exactModel||numberedModel||name.replace(years,'').replace(/[,·– -]+$/,'').trim()),year.value);
  }
  make.addEventListener('input',()=>{
    if(normalize(oldMake)!==normalize(make.value)){model.value='';year.value=''}
    update();
  });
  model.addEventListener('input',()=>{clearTimeout(delay);if(!model.value.trim())return update();delay=setTimeout(update,180)});
  for(const field of [make,model,year,category])field.addEventListener('change',update);
  form.addEventListener('reset',()=>queueMicrotask(update));
  window.restoreSellerVehicle=item=>{
    year.value=item.vehicleYear||'';
    if(year.value&&model.value.endsWith(' · '+year.value))model.value=model.value.slice(0,-7);
    const brand=findMake(make.value)?.[0]||make.value;
    const full=model.value;
    const data=window.vehicleOptions.parse(brand,full);
    if(window.vehicleOptions.choices(brand,data.base).length)model.value=data.base;
    update();
    if(model.value!==full){
      details.restore(brand,full);
      render(seller,brand,full,year.value);
    }
  };
  window.sellerFitment=()=>{
    update();
    const name=details.selected(model.value.trim());
    return !year.disabled&&year.value&&name?name+' · '+year.value:name;
  };

  update();
})();
