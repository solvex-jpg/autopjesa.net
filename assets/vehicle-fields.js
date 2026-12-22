(() => {
  const {choices,parse}=window.vehicleOptions;
  const golf=[
    ['GTI|GTD|Cabriolet','1.1|1.5 D|1.6 D|1.6 TD|1.6 GTI|1.8 GTI'],
    ['GTI|GTD|G60|Syncro','1.3|1.6|1.6 D|1.6 TD|1.8'],
    ['GTI|VR6|Variant|Cabriolet','1.4|1.6|1.8|1.9 D|1.9 TD|1.9 TDI|2.0|2.8 VR6'],
    ['GTI|R32|Variant|4Motion','1.4|1.6|1.8 T|1.9 SDI|1.9 TDI|2.0|3.2 VR6'],
    ['GTI|R32|Variant|4Motion','1.4 TSI|1.6 FSI|1.9 TDI|2.0 TDI|2.0 TFSI|3.2 VR6'],
    ['GTI|GTD|R|Variant|Cabriolet','1.2 TSI|1.4 TSI|1.6 TDI|2.0 TDI|2.0 TSI'],
    ['GTI|GTD|GTE|R|R-Line|Variant|Alltrack','1.0 TSI|1.2 TSI|1.4 TSI|1.5 TSI|1.6 TDI|2.0 TDI|2.0 TSI'],
    ['GTI|GTD|GTE|R|R-Line|Variant|Alltrack','1.0 TSI|1.5 TSI|1.5 eTSI|2.0 TDI|2.0 TSI']
  ];
  const audiOptions={
    A1:['Sportback|S line','1.0 TFSI|1.2 TFSI|1.4 TFSI|1.6 TDI'],
    A3:['Sportback|Limousine|Cabriolet|S line|quattro','1.6 TDI|1.9 TDI|2.0 TDI|1.4 TFSI|1.5 TFSI|2.0 TFSI'],
    A4:['Limousine|Avant|allroad|S line|quattro','1.8 T|1.9 TDI|2.0 TDI|2.5 TDI|2.7 TDI|3.0 TDI|2.0 TFSI'],
    A5:['Sportback|Coupé|Cabriolet|S line|quattro','2.0 TDI|3.0 TDI|2.0 TFSI'],
    A6:['Limousine|Avant|allroad|S line|quattro','1.9 TDI|2.0 TDI|2.5 TDI|2.7 TDI|3.0 TDI|3.0 TFSI'],
    A7:['Sportback|S line|quattro','3.0 TDI|3.0 TFSI'],
    A8:['L|quattro','3.0 TDI|4.2 TDI|4.0 TFSI'],
    Q2:['S line|quattro','1.0 TFSI|1.5 TFSI|1.6 TDI|2.0 TDI'],
    Q3:['Sportback|S line|quattro','1.4 TFSI|1.5 TFSI|2.0 TFSI|2.0 TDI'],
    Q5:['Sportback|S line|quattro','2.0 TDI|3.0 TDI|2.0 TFSI'],
    Q7:['S line|quattro','3.0 TDI|4.2 TDI|3.0 TFSI'],
    Q8:['S line|quattro','3.0 TDI|3.0 TFSI'],
    TT:['Coupé|Roadster','1.8 T|2.0 TFSI|3.2 VR6']
  };
  function suggestions(make,base,code){
    if(make==='Audi'){
      if(base.includes('e-tron')||base==='Q4')return ['quattro|S line',''];
      const [body,engines]=audiOptions[base]||['',''];
      if(base==='A3'&&code==='8L')return ['quattro','1.6|1.8 T|1.9 TDI'];
      if(base==='A4'&&code==='B5')return ['Limousine|Avant|quattro','1.6|1.8 T|1.9 TDI|2.5 TDI'];
      if(base==='A5'&&code==='B10')return ['Limousine|Avant|S line|quattro','2.0 TDI|2.0 TFSI'];
      return [body,engines.split('|').filter(v=>!(/^(8Y|8V|B8|B9|C7|C8|C9)$/.test(code)&&/^(1.9|2.5|1.8 T$)/.test(v))).join('|')];
    }
    if(base==='Golf')return golf[+code-1]||[0,1].map(i=>[...new Set(golf.flatMap(row=>row[i].split('|')))].join('|'));
    return ({
      'Volkswagen Passat':['Variant|Alltrack|R-Line|4Motion','1.9 TDI|1.6 TDI|2.0 TDI|1.5 TSI'],
      'BMW Seria 3':['Touring|M Sport|xDrive','318d|320d|330d|320i|330i'],
      'BMW Seria 5':['Touring|M Sport|xDrive','520d|525d|530d|535d|530i'],
      'Mercedes-Benz E-Class':['Avantgarde|Elegance|AMG Line|4MATIC','E 200|E 220 CDI|E 220 d|E 350'],
      'Mercedes-Benz C-Class':['Avantgarde|Elegance|AMG Line|4MATIC','C 180|C 200|C 220 CDI|C 220 d'],
      'Skoda Octavia':['Combi|RS|Scout','1.6 TDI|1.9 TDI|2.0 TDI|1.5 TSI']
    })[make+' '+base]||['',''];
  }
  window.vehicleFields=(prefix,after,changed)=>{
    const row=document.createElement('div');
    row.className='vehicle-details full-field';
    row.hidden=true;
    after.after(row);
    const fields=['generation','version','engine'].map((id,i)=>{
      const label=document.createElement('label'),caption=document.createElement('span');
      const field=document.createElement(i?'input':'select');
      field.id=prefix+'-'+id;
      label.append(caption,field);
      if(i){
        field.maxLength=19;
        const list=document.createElement('datalist');
        list.id=field.id+'-choices';
        field.setAttribute('list',list.id);
        label.append(list);
      }
      row.append(label);
      return field;
    });
    const [generation,version,engine]=fields;
    let current='',make='',base='';
    function translate(){
      const en=document.documentElement.lang==='en';
      const labels=en?['Generation / code','Version','Engine']:['Gjenerata / kodi','Versioni','Motori'];
      fields.forEach((f,i)=>{
        f.previousElementSibling.textContent=labels[i];
        if(i)f.placeholder=en?'Optional':'Opsionale';
      });
      if(generation.options.length)generation.options[0].textContent=en?'All generations':'Të gjitha';
    }
    new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    function hints(){
      const values=suggestions(make,base,parse(make,generation.value).code);
      [version,engine].forEach((el,i)=>el.nextElementSibling.replaceChildren(...values[i].split('|').filter(Boolean).map(s=>new Option(s,s))));
    }
    generation.onchange=()=>{version.value=engine.value='';hints();changed()};
    version.onchange=engine.onchange=changed;
    function sync(brand,value,reset=false){
      const identity=brand+'|'+value;
      if(!reset&&current===identity)return;
      current=identity;
      make=brand;
      const data=parse(make,value);
      base=data.base;
      const list=choices(make,base);
      row.hidden=!list.length||data.details.length>2||data.details.some(s=>s.length>21);
      generation.replaceChildren(new Option('',''),...list.map(s=>new Option(s,s)));
      generation.value=data.code?data.name:'';
      version.value=engine.value='';
      for(const detail of data.details){
        if(detail.startsWith('⚙ '))engine.value=detail.slice(2);
        else version.value=detail;
      }
      hints();translate();
    }
    const clean=field=>field.value.trim().replace(/[·⚙]/g,' ').replace(/\s+/g,' ');
    const selected=fallback=>row.hidden?fallback:[generation.value||base,clean(version),clean(engine)&&'⚙ '+clean(engine)].filter(Boolean).join(' · ');
    function restore(brand,full){
      sync(brand,full,true);
      current=brand+'|'+base;
    }
    return {sync,selected,restore};
  };
  const id=s=>document.getElementById('vehicle-'+s);
  const make=id('make'),model=id('model');
  const buyer=window.vehicleFields('buyer',id('search'),()=>id('year').dispatchEvent(new Event('change')));
  window.restoreVehicleFields=(brand,value)=>{
    const data=parse(brand,value);
    if(Array.from(model.options).some(o=>o.value===data.base)){
      model.value=data.base;
      buyer.restore(brand,value);
    }
  };
  window.selectedVehicleModel=()=>buyer.selected(model.value);
  make.addEventListener('change',()=>buyer.sync(make.value,'',true));
  model.addEventListener('change',()=>buyer.sync(make.value,model.value,true));
  id('clear').addEventListener('click',()=>buyer.sync('','',true));
})();
