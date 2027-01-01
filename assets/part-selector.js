(() => {
  const id = name => document.getElementById(name);
  const panel = id('car-parts-panel'), stage = panel.querySelector('.map-stage');
  const legend = [...panel.querySelectorAll('.part-legend button')];
  const lines = stage.querySelector('svg');
  const en = () => document.documentElement.lang === 'en';
  const tr = (sq,eng) => en()?eng:sq;
  const title = id('diagram-car-title');
  const motion = () => partMotionPreference.matches?'instant':'smooth';
  const triggers = [...document.querySelectorAll('[data-open-diagram]')];
  // The coordinates and highlight outlines follow the 1902 × 827 cutaway.
  const areas = {
    'Motor':[305,145,370,414,'M304 364Q324 320 430 339L486 395 391 421 306 447Z'],
    'Frena':[391,684,391,595,'M443 535Q506 582 464 653L439 647 431 551Z'],
    'Karroceri':[996,355,993,383,'M646 323L1064 303 1033 609 633 619Z'],
    'Elektrike':[1676,189,1680,398,'M1625 370H1743V446H1625Z'],
    'Goma & disqe':[1505,602,1505,602,'M1656 595a150 150 0 1 1-300 0 150 150 0 1 1 300 0'],
    'Filtra':[590,151,559,373,'M520 332L598 344V420H517Z'],
    'Ndriçim':[131,439,131,439,'M81 422Q159 381 236 406L195 462 83 454Z'],
    'Amortizatorë':[646,564,427,448,'M406 412H449V484H406Z']
  };
  // Each group has two labels, individual parts with search synonyms and optional map coordinates.
  const groups = [
    ["Motor", "Engine", [["Turbo", "Turbo"], ["Rripi i motorit", "Drive belt"], ["Pistoni", "Piston"], ["Blloku i motorit", "Engine block"], ["Pompa e ujit", "Water pump"], ["Radiatori", "Radiator"], ["Injektori", "Injector"], ["Kambio", "Gearbox"], ["Tufa", "Clutch", "kuplung"]], null],
    ["Frena", "Brakes", [["Disqe frenash", "Brake discs", "disk fren;disq fren;disk i fren"], ["Ferrotat", "Brake pads", "ferrot;pllaka fren;pllakat e fren"], ["Kaliperi", "Caliper", "kaliper"], ["Pompa e frenave", "Brake pump"], ["ABS", "ABS"]], null],
    ["Karroceri", "Bodywork", [["Dera", "Door", "derë;dera;dyer"], ["Parakolpi", "Bumper", "branik"], ["Spoileri", "Spoiler"], ["Pragu", "Sill"]], null],
    ["Elektrike", "Electrical", [["Bateria", "Battery", "akumulator"], ["Alternatori", "Alternator"], ["Starteri", "Starter", "anllaser"], ["Sensorët", "Sensors", "sensor"], ["Instalimi elektrik", "Wiring"], ["Moduli", "Control module", "ecu"]], null],
    ["Goma & disqe", "Tyres & rims", [["Goma", "Tyres", "gomë;goma"], ["Fellne", "Rims", "felne;fellg;felg"], ["Bulona", "Bolts"], ["Kapakë rrotash", "Hubcaps"], ["TPMS", "TPMS"]], null],
    ["Filtra", "Filters", [["Filtër vaji", "Oil filter", "filter vaj;filtri i vajit"], ["Filtër ajri", "Air filter", "filter ajr;filtri i ajrit"], ["Filtër karburanti", "Fuel filter", "filter nafte;filtri i naftes"], ["Filtër kabine", "Cabin filter", "filter poleni;filter klime"]], null],
    ["Ndriçim", "Lighting", [["Feneri", "Headlight", "fener;far i;drite e perparme"], ["Stopi", "Tail light", "stopa;drite e pasme"], ["Llamba", "Bulb", "llambë"], ["Drita e mjegullës", "Fog light", "mjegull"]], null],
    ["Amortizatorë", "Suspension", [["Amortizatori", "Shock absorber"], ["Susta", "Spring", "suste"], ["Krahu i pezullimit", "Control arm"], ["Vilica", "Wishbone"], ["Kushineta", "Bearing"], ["Stabilizatori", "Stabilizer"]], null],
    ["Përpara", "Front end", [["Parakolpi i përparmë", "Front bumper", "branik i perparm;parakolp i perparm;parakolp para"], ["Grila", "Grille", "maske;grile"], ["Emblema", "Badge", "logo"], ["Targa", "Plate"]], [135, 548, 78, 439, 160, 180]],
    ["Kapaku", "Bonnet", [["Kapaku i motorit", "Bonnet", "haube;kapak motori;kapaku motorit"], ["Mentesha e kapakut", "Bonnet hinge"], ["Brava e kapakut", "Bonnet lock"]], [305, 225, 305, 304, 240, 55]],
    ["Xhamat", "Glass", [["Xhami i përparmë", "Windscreen", "parbriz;xhami para"], ["Xhami anësor", "Side window", "xham anesor;xhami i deres"], ["Xhami i pasmë", "Rear glass", "xham i pasem;xhami prapa"], ["Fshirëset", "Wipers", "fshirese;brisac"]], [540, 143, 574, 204, 270, 68]],
    ["Pasqyrat", "Mirrors", [["Pasqyra e majtë", "Left mirror", "pasqyre e majte;pasqyre majtas"], ["Pasqyra e djathtë", "Right mirror", "pasqyre e djathte;pasqyre djathtas"], ["Xhami i pasqyrës", "Mirror glass"], ["Kapaku i pasqyrës", "Mirror cover"]], [692, 326, 650, 280, 100, 70]],
    ["Dyert", "Doors", [["Dera e përparme", "Front door", "dere e perparme;dere para"], ["Dera e pasme", "Rear door", "dere e pasme;dere prapa"], ["Doreza", "Handle", "doreze"], ["Brava", "Door lock", "brave"], ["Mekanizmi i xhamit", "Window regulator", "ngrites xhami"]], [982, 475, 994, 460, 320, 250]],
    ["Çatia", "Roof", [["Tavani", "Roof", "çati;kulm"], ["Panorama", "Sunroof", "shiber;sunroof"], ["Antena", "Antenna"], ["Shinat e çatisë", "Roof rails"]], [1120, 110, 960, 117, 500, 36]],
    ["Anash", "Side panels", [["Parafango", "Fender", "parafang;blatobran"], ["Pragu anësor", "Side sill", "prag"], ["Lista anësore", "Side trim"], ["Plastika e rrotës", "Wheel liner"]], [1322, 590, 1335, 461, 145, 171]],
    ["Prapa", "Rear end", [["Kapaku i bagazhit", "Tailgate", "dera e bagazhit"], ["Parakolpi i pasmë", "Rear bumper", "branik i pasem;parakolp prapa;parakolp i pasem"], ["Spoileri", "Spoiler"], ["Auspuhu", "Exhaust", "shkarkim;marmitë"], ["Kamera e pasme", "Rear camera"], ["Sensor parkimi", "Parking sensor", "parktronic"]], [1754, 397, 1785, 436, 144, 240]],
    ["Drejtimi", "Steering", [["Timoni", "Steering wheel", "timon;vollan"], ["Butonat e timonit", "Steering controls"], ["Airbagu", "Airbag", "airbag"], ["Kolona e timonit", "Steering column"], ["Pedalet", "Pedals", "pedal"]], [316, 628, 316, 620, 176, 215]],
    ["Paneli", "Dashboard", [["Paneli i instrumenteve", "Instrument cluster", "kilometrazh;instrument tabla;ora e vetures"], ["Kroskoti", "Dashboard", "armatur;dashboard"], ["Ndarja e dorezave", "Glove box"], ["Pasqyra e brendshme", "Rearview mirror"]], [125, 199, 129, 205, 160, 252]],
    ["Multimedia", "Multimedia", [["Ekrani", "Display", "monitor"], ["Navigacioni", "Navigation", "gps"], ["Radioja", "Radio", "radio"], ["Klima", "Climate controls", "klime;klimatronik"], ["Ventilatori", "Blower"], ["Grilat e ajrit", "Air vents"]], [241, 408, 260, 412, 135, 170]],
    ["Konsola", "Console", [["Leva e marsheve", "Gear lever", "nderrues;marshi;leva e kambios"], ["Frena e dorës", "Handbrake", "fren dore"], ["Mbështetësja e krahut", "Armrest", "armrest"], ["Konsola qendrore", "Centre console"], ["Porta USB", "USB port", "usb"]], [543, 437, 481, 445, 232, 90]],
    ["Ulëset", "Seats", [["Ulësja e shoferit", "Driver seat", "sedilja e shoferit;ulese shoferi"], ["Ulësja e pasagjerit", "Passenger seat", "sedilja e pasagjerit;ulese pasagjeri"], ["Mbështetësja e kokës", "Headrest"], ["Këllëfët", "Seat covers", "mbulesa;tapiceri"], ["Ngrohja e ulëses", "Seat heater"]], [618, 249, 610, 244, 412, 240]],
    ["Dyert brenda", "Door trim", [["Paneli i derës", "Door card", "tapiceri dere"], ["Doreza e brendshme", "Inside handle"], ["Butoni i xhamit", "Window switch", "buton xhami"], ["Altoparlanti", "Speaker", "autoparlant;zvucnik;boksa"]], [914, 110, 977, 68, 270, 101]],
    ["Prapa brenda", "Rear seats", [["Ulëset e pasme", "Rear seats", "sediljet e pasme;ulese prapa"], ["Rripi i sigurisë", "Seat belt", "rrip sigurimi;rripat e sigurise"], ["ISOFIX", "ISOFIX"], ["Drita e kabinës", "Cabin light"], ["Tavani i brendshëm", "Headliner", "tapiceri tavani"]], [1156, 560, 1153, 561, 430, 340]],
    ["Bagazhi", "Boot", [["Tapeti i bagazhit", "Boot mat"], ["Roleta", "Cargo cover", "perde bagazhi"], ["Rrjeta", "Cargo net"], ["Rrota rezervë", "Spare wheel", "gome rezerve"], ["Krik", "Jack"], ["Tepihët", "Floor mats", "tepih;tapete;patosnica"]], [1623, 408, 1621, 412, 371, 466]]
  ];
  const normalize = str => str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const labels=new Map(), terms=new Map();
  const keys=groups.map(([key,english,parts],i)=>{
    labels.set(key,[legend[i]?.querySelector('b').textContent||key,english]);
    const list=parts.map(([sq,eng,extra=''])=>{
      labels.set(sq,[sq,eng]);
      terms.set(sq,[sq.replace(/(ja|i|a)$/,''),eng,...extra.split(';')].filter(Boolean).map(normalize));
      return sq;
    });
    if(i>=8) terms.set(key,[...list.flatMap(part=>terms.get(part)),...({
      'Pasqyrat':['pasqyr'],'Xhamat':['xham'],'Dyert':['dere','dera','dyer'],'Ulëset':['ules','sedil','karrig'],
      'Paneli':['panel'],'Bagazhi':['bagazh'],'Multimedia':['multimedia'],'Konsola':['konsol'],'Çatia':['cati']
    }[key]||[])]);
    return list;
  });
  const label=key=>key.startsWith('custom:')?key.slice(7):labels.get(key)?.[en()?1:0]||key;
  window.diagramLabel=label;
  window.diagramMatch=(item,key)=>{
    const words=key.startsWith('custom:')?[normalize(label(key))]:terms.get(key);
    if(!words)return false;
    const text=' '+normalize([item.title,item.description,item.oem].filter(Boolean).join(' '));
    return words.some(term=>text.includes(' '+term));
  };
  const tabs=document.createElement('div'), detail=document.createElement('div');
  tabs.className='map-tabs';detail.className='map-detail';detail.hidden=true;
  panel.querySelector('.part-map').before(tabs);
  panel.querySelector('.map-summary').before(detail);
  const extra=document.createElement('div');
  extra.className='map-extra';
  const field=document.createElement('input'),add=document.createElement('button');
  field.type='search';field.maxLength=60;
  add.type='button';
  extra.append(field,add);
  detail.after(extra);
  function addPart(){
    const value=field.value.trim();
    if(!normalize(value)){field.focus();return}
    const key=[...labels.keys()].find(k=>normalize(k)===normalize(value))||'custom:'+value;
    if(expanded>=0)diagramFilters.delete(groups[expanded][0]);
    diagramFilters.add(key);
    field.value='';
    const group=groups.findIndex(([category],i)=>category===key||keys[i].includes(key));
    if(group>=0){
      if(Math.floor(group/8)!==view)draw(Math.floor(group/8));
      showParts(group);
    }else showParts(-1);
    apply();revealPart();
  }
  add.onclick=addPart;
  field.addEventListener('keydown',e=>{
    if(e.key==='Enter'){e.preventDefault();addPart()}
  });
  const list=panel.querySelector('.part-legend'), photo=stage.querySelector('img');
  const originalAlt='Vetura';
  let opener,view=0,pairs=[],expanded=-1;
  function apply(){
    const single=[...diagramFilters][0];
    setFilter(diagramFilters.size===1&&areas[single]?single:'Të gjitha',true);
  }
  // The first description in each row is the region, the rest refine it.
  const locations=[
    ['Nën kapakun e motorit|Under the bonnet','Pranë kolektorit të shkarkimit|By the exhaust manifold','Në anën e rrotullave të motorit|On the pulley side of the engine','Brenda cilindrit të motorit|Inside an engine cylinder','Poshtë kokës së motorit|Below the cylinder head','Në qarkun e ftohjes së motorit|In the engine cooling circuit','Pas grilës së përparme|Behind the front grille','Në sistemin e injektimit të motorit|In the engine injection system','Pranë motorit, te transmisioni|Beside the engine, at the transmission','Mes motorit dhe kambios|Between engine and gearbox'],
    ['Pas fellnes, te rrota|Behind the rim at the wheel','Në qendrën e rrotës, pas fellnes|On the wheel hub behind the rim','Në kaliper, në të dy anët e diskut|In the caliper on either side of the disc','Rreth skajit të diskut të frenave|Around the edge of the brake disc','Në ndarjen e motorit, përpara pedalit|In the engine bay ahead of the brake pedal','Te tubat e frenave në ndarjen e motorit|At the brake lines in the engine bay'],
    ['Në anën e veturës|Along the side of the car',null,'Në skajin e përparmë|At the front of the car','Mbi kapakun e bagazhit|On the tailgate','Poshtë dyerve|Below the doors'],
    ['Në këtë shembull, nën dyshemenë e bagazhit|Under the boot floor in this example',null,'Te rripi i motorit|At the engine drive belt','Te lidhja e motorit me kambion|Where the engine meets the gearbox','Në parakolp, për ndihmë gjatë parkimit|In the bumper for parking assistance','Përgjatë motorit|Around the engine','Te lidhjet elektrike të motorit|At the engine wiring connectors'],
    ['Te rrota e pasme|At the rear wheel','Rreth fellnes|Around the rim','Brenda gomës|Inside the tyre','Në qendër të fellnes|At the centre of the rim','Mbi faqen e jashtme të fellnes|On the outer face of the rim','Brenda gomës, te valvula|Inside the tyre at the valve'],
    ['Te kutia e ajrit të motorit|In the engine airbox','Poshtë ose anash motorit|Below or beside the engine',null,'Në linjën e karburantit, nën veturë|Along the fuel line under the car','Pas ndarjes së dorezave në kabinë|Behind the glove box in the cabin'],
    ['Në pjesën e përparme, pranë grilës|At the front beside the grille',null,'Në skajin e pasmë të veturës|At the rear corner of the car','Brenda fenerit|Inside the headlamp','Poshtë fenerit, në parakolp|In the bumper below the headlamp'],
    ['Mbi rrotë, brenda harkut|Above the wheel inside the arch',null,'Rreth amortizatorit|Around the strut','Poshtë qendrës së rrotës|Below the wheel hub','Mes shasisë dhe rrotës|Between the chassis and wheel','Brenda qendrës së rrotës|Inside the wheel hub','Nën shasi, mes dy rrotave|Under the chassis between the wheels'],
    ['Në ballë të veturës|At the front of the car','Poshtë fenerëve|Below the headlights','Përpara radiatorit|Ahead of the radiator','Në mes të grilës|At the centre of the grille','Mbi parakolpin e përparmë|On the front bumper'],
    ['Mbi ndarjen e motorit|Above the engine bay',null,'Te baza e xhamit të përparmë|At the base of the windscreen','Nën skajin e përparmë të kapakut|Under the front edge of the bonnet'],
    ['Mes kapakut të motorit dhe çatisë|Between bonnet and roof',null,'Në pjesën e sipërme të derës|In the upper part of the door','Mbi bagazh, pas ulëseve të pasme|Above the boot behind the rear seats','Te baza e xhamit të përparmë|At the base of the windscreen'],
    ['Në këndin e derës së përparme|At the front door corner','Në derën e përparme majtas|On the left front door','Në derën e përparme djathtas|On the right front door','Brenda kornizës së pasqyrës|Inside the mirror frame','Në anën e jashtme të pasqyrës|On the outside of the mirror'],
    ['Mes dy rrotave, anash veturës|Between the wheels along the side','Pas rrotës së përparme|Behind the front wheel','Përpara rrotës së pasme|Ahead of the rear wheel','Nën xhamin e derës|Below the door window','Te doreza e jashtme|At the outside handle','Brenda derës, prapa panelit|Inside the door behind the trim'],
    ['Sipër kabinës|Above the cabin',null,'Në mes të çatisë|At the centre of the roof','Në pjesën e pasme të çatisë|At the rear of the roof','Përgjatë skajeve të çatisë|Along the edges of the roof'],
    ['Në pjesën anësore të karrocerisë|On the side of the body','Rreth harkut të rrotës|Around the wheel arch','Poshtë dyerve|Below the doors','Përgjatë derës|Along the door','Brenda harkut të rrotës|Inside the wheel arch'],
    ['Në pjesën e pasme të veturës|At the back of the car','Mes dritave të pasme|Between the tail lights','Poshtë dritave të pasme|Below the tail lights','Në skajin e sipërm të bagazhit|At the upper edge of the tailgate','Nën parakolpin e pasmë|Under the rear bumper','Mbi targën e pasme|Above the rear plate','Në parakolpin e pasmë|In the rear bumper'],
    ['Përpara ulëses së shoferit|In front of the driver seat',null,'Në krahët e timonit|On the steering wheel spokes','Në qendër të timonit|In the centre of the steering wheel','Pas timonit, nën panel|Behind the wheel below the dashboard','Te këmbët e shoferit|In the driver footwell'],
    ['Në pjesën e përparme të kabinës|Across the front of the cabin','Pas timonit|Behind the steering wheel',null,'Përballë pasagjerit të përparmë|In front of the passenger','Sipër, në mes të xhamit të përparmë|At the top centre of the windscreen'],
    ['Në mes të panelit të përparmë|At the centre of the dashboard',null,null,null,'Poshtë ekranit qendror|Below the centre display','Brenda panelit, në anën e pasagjerit|In the dashboard on the passenger side','Në panel, pranë derës|In the dashboard beside the door'],
    ['Mes ulëseve të përparme|Between the front seats',null,'Pranë levës së marsheve|By the gear lever',null,null,'Poshtë komandave të klimës|Below the climate controls'],
    ['Në rreshtin e parë të kabinës|In the front row','Pas timonit|Behind the steering wheel','Pranë shoferit|Beside the driver','Mbi mbështetësen e shpinës|Above the seat back','Mbi sipërfaqen e ulëses|On the seat surface','Nën tapicerinë e ulëses|Under the seat upholstery'],
    ['Në faqen e brendshme të derës|On the inside of the door',null,'Sipër mbështetëses së krahut|Above the armrest','Te mbështetësja e krahut|On the door armrest','Poshtë panelit të derës|At the bottom of the door panel'],
    ['Pas ulëseve të përparme|Behind the front seats',null,'Në anën e ulëses së pasme|Beside the rear seat','Mes bazës dhe shpinës së ulëses|Between the seat base and back','Në tavanin e kabinës|In the cabin ceiling','Në anën e brendshme të çatisë|On the underside of the roof'],
    ['Pas ulëseve të pasme|Behind the rear seats','Mbi dyshemenë e bagazhit|On the boot floor','Mbi hapësirën e bagazhit|Over the luggage area','Në anën e bagazhit|At the side of the boot','Nën dyshemenë e bagazhit|Under the boot floor','Pranë rrotës rezervë|Beside the spare wheel','Te këmbët e pasagjerit|In the passenger footwell']
  ];
  const preview=document.createElement('div');
  preview.className='part-closeup';
  preview.setAttribute('aria-live','polite');
  preview.innerHTML='<button type="button" class="installed-view"><span class="installed-art"></span><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/></svg></button><div class="installed-info"><small></small><b></b><p></p><button type="button" class="closeup-replay"></button></div>';
  const art=preview.querySelector('.installed-art');
  const enlarge=preview.querySelector('.installed-view');
  const replay=preview.querySelector('.closeup-replay');
  const zoom=document.createElement('dialog');
  zoom.className='installation-zoom';
  zoom.setAttribute('aria-labelledby','installed-title');
  zoom.innerHTML='<div><button type="button" class="installed-close">×</button><h3 id="installed-title"></h3><p></p><div class="installed-large"></div><small></small></div>';
  document.body.append(zoom);
  zoom.querySelector('button').onclick=()=>zoom.close();
  zoom.onclose=()=>zoom.querySelector(".installed-large").replaceChildren();
  zoom.onclick=e=>{if(e.target===zoom)zoom.close()};
  let currentPart;
  function openZoom(){
    if(!currentPart)return;
    const {name,where}=currentPart;
    const focus=zoom.querySelector('.installed-large');
    focus.replaceChildren();
    focus.append(art.cloneNode(true));
    window.animateCrank(focus);
    zoom.querySelector('button').setAttribute('aria-label',tr('Mbyll','Close'));
    zoom.querySelector('h3').textContent=name;
    zoom.querySelector('p').textContent=where;
    zoom.querySelector('small').textContent=tr('Ilustrim orientues. Pozicioni mund të ndryshojë sipas modelit.','Reference illustration. Position may vary by model.');
    const from=enlarge.getBoundingClientRect();
    zoom.showModal();
    if(!partMotionPreference.matches&&from.width&&focus.animate){
      const to=focus.getBoundingClientRect();
      if(!to.width||!to.height)return;
      const dx=from.left+from.width/2-to.left-to.width/2;
      const dy=from.top+from.height/2-to.top-to.height/2;
      focus.animate([
        {transform:'translate('+dx+'px,'+dy+'px) scale('+Math.min(1,from.width/to.width)+')',opacity:.45},
        {transform:'none',opacity:1}
      ],{duration:330,easing:'cubic-bezier(.2,.76,.25,1)'});
    }
  }
  enlarge.onclick=()=>openZoom();
  // Preserve the current model's outline while making its panels translucent.
  const xrayFilter=document.createElementNS(lines.namespaceURI,'svg');
  xrayFilter.setAttribute('width','0');
  xrayFilter.setAttribute('height','0');
  xrayFilter.style.position='absolute';
  xrayFilter.setAttribute('aria-hidden','true');
  xrayFilter.innerHTML=`<defs>
    <linearGradient id="ap-aluminium">
      <stop stop-color="#536479"/><stop offset=".22" stop-color="#ffffff"/><stop offset=".54" stop-color="#b8c7d4"/><stop offset=".79" stop-color="#617185"/><stop offset="1" stop-color="#e5ecf5"/>
    </linearGradient>
    <linearGradient id="ap-disc" x2="1" y2=".6">
      <stop stop-color="#536375"/><stop offset=".28" stop-color="#edf5ff"/><stop offset=".56" stop-color="#7d8997"/><stop offset=".86" stop-color="#e4ecf2"/><stop offset="1" stop-color="#647589"/>
    </linearGradient>
    <linearGradient id="ap-enamel" x2=".2" y2="1">
      <stop stop-color="#ffbc8a"/><stop offset=".25" stop-color="#ff622e"/><stop offset=".68" stop-color="#d6390c"/><stop offset="1" stop-color="#762213"/>
    </linearGradient>
    <radialGradient id="ap-graphite" cx=".4" cy=".24" r=".8">
      <stop stop-color="#52687e"/><stop offset="1" stop-color="#101a29"/>
    </radialGradient>
    <filter id="ap-radiograph" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feColorMatrix type="saturate" values="0" result="grey"/>
    <feGaussianBlur in="grey" stdDeviation=".65" result="soft"/>
    <feConvolveMatrix in="soft" order="3" kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1" divisor="1.2" preserveAlpha="true" result="edges"/>
    <feComposite in="edges" in2="grey" operator="arithmetic" k2=".92" k3=".27" result="film"/>
    <feColorMatrix in="film" values=".60 0 0 0 .012  0 .85 0 0 .022  0 0 1 0 .044  0 0 0 1 0"/>
  </filter></defs>`;
  stage.before(xrayFilter);
  const anatomy=document.createElement('div');
  anatomy.className='ap-internals';
  anatomy.setAttribute('aria-hidden','true');
  stage.insertBefore(anatomy,lines);
  const lens=document.createElement('div');
  lens.className='ap-part-lens';
  lens.hidden=true;
  lens.setAttribute('aria-hidden','true');
  stage.insertBefore(lens,lines);
  const sizes=[17,18,26,14,23,14,12,13,15,24,21,12,22,27,18,16,17,16,14,15,24,16,27,23];
  function internalStructure(){
    const stamp=view===2?'cabin':layout.stamp;
    if(anatomy.dataset.model===stamp)return;
    anatomy.dataset.model=stamp;
    anatomy.replaceChildren();
    if(view===2)return;
    // Align the ghosted assemblies to the same axles as the car and pins.
    for(const [group,item,u,v,width] of [
      [0,0,370,414,17],[7,1,391,444,10],[7,1,1505,444,10],
      [1,1,391,595,16],[1,1,1505,595,16],[3,1,1650,407,10],
      [20,1,862,405,18],[20,1,1230,404,17],[0,8,552,525,10]
    ]){
      const [cx,cy]=layout.remap(u,v);
      const layer=document.createElement('span');
      layer.dataset.group=group;
      layer.style.cssText='left:'+cx/19.02+'%;top:'+(cy+114)/10.55+'%;width:'+width+'%';
      if(group===20)layer.style.transform='scaleX(-1)';
      layer.innerHTML=window.partMotionDrawing(group,item);
      anatomy.append(layer);
    }
  }
  let camera;
  function hideDrawing(){
    camera?.cancel();
    stage.classList.remove('is-xray');
    lens.hidden=true;
    lens.dataset.key='';
  }
  replay.onclick=()=>{lens.dataset.key='';locateDrawing();revealPart()};
  function locateDrawing(){
    const ring=lines.querySelector('.part-targets .latest');
    if(!ring||expanded<0||panel.hidden)return hideDrawing();
    const x=Number(ring.getAttribute('cx'))/1902;
    const y=(Number(ring.getAttribute('cy'))+(view===2?190:114))/(view===2?1207:1055);
    const stamp=art.dataset.view+'-'+x+'-'+y;
    if(lens.dataset.key===stamp)return;
    lens.dataset.key=stamp;
    internalStructure();
    for(const node of anatomy.children)node.hidden=Number(node.dataset.group)===expanded;
    lens.hidden=false;
    stage.classList.add('is-xray');
    const item=Number(art.dataset.view.split('-')[1]);
    const width=expanded===4&&item<=2?layout.r*layout.scale*3.3/19.02:sizes[expanded];
    lens.style.width=width+'%';
    lens.style.left=100*x+'%';
    lens.style.top=100*y+'%';
    lens.replaceChildren(art.firstElementChild.cloneNode(true));
    // The new drawing enters only once it is visible, even during vehicle arrival.
    lens.firstElementChild.classList.add('located-part');
    camera?.cancel();
    stage.style.setProperty('--focus-x',100*x+'%');
    stage.style.setProperty('--focus-y',100*y+'%');
    if(!partMotionPreference.matches && stage.animate && !stage.classList.contains('arriving')){
      camera=stage.animate([{transform:'scale(1)'},{transform:'scale(1.27)',offset:.44},{transform:'scale(1.27)',offset:.62},{transform:'scale(1)'}],
        {duration:1380,easing:'ease-in-out'});
    }
  }
  function paintPart(){
    if(expanded<0)return;
    const selected=[...diagramFilters].reverse().find(key=>keys[expanded].includes(key));
    const item=keys[expanded].indexOf(selected)+1;
    const name=label(selected||groups[expanded][0]);
    const description=locations[expanded];
    const where=(description[item]||description[0]).split('|')[en()?1:0];
    currentPart={name,where};
    enlarge.setAttribute('aria-label',tr('Zmadho pamjen në veturë','Enlarge installed view')+' · '+name);
    replay.textContent=tr('Përsërit animacionin','Replay animation');
    preview.querySelector('small').textContent=tr('Rreze X','X-ray view');
    preview.querySelector('b').textContent=name;
    preview.querySelector('p').textContent=where;
    const stamp=expanded+'-'+item+'-'+layout?.index;
    if(art.dataset.view===stamp)return;
    art.dataset.view=stamp;
    art.innerHTML=window.partMotionDrawing(expanded,item);
    window.animateCrank(art);
  }
  function stopZoom(){
    art.getAnimations().forEach(animation=>animation.cancel());
    if(zoom.open)zoom.close();
  }
  function revealPart(){
    stopZoom();
    if(expanded<0||detail.hidden)return;
    const map=stage.closest('.part-map');
    const a=map.getBoundingClientRect(),b=preview.getBoundingClientRect();
    // Keep both the locator and the installed view in sight where space allows.
    const bottomGap=stacked.matches?85:24;
    if(a.top<78||b.bottom>innerHeight-bottomGap){
      const top=Math.max(a.top-85,b.bottom-innerHeight+bottomGap);
      window.scrollBy({top:Math.min(top,b.top-85),behavior:motion()});
    }
    if(partMotionPreference.matches)return;
    for(const animation of art.getAnimations({subtree:true}))animation.currentTime=0;
  }
  const stacked=matchMedia('(max-width:1050px)');
  function placeChoices(){
    if(stacked.matches)list.before(detail);
    else list.after(detail);
  }
  stacked.addEventListener('change',placeChoices);
  placeChoices();
  function togglePart(index,key){
    if(expanded!==index)showParts(index);
    diagramFilters.delete(groups[index][0]);
    if(diagramFilters.has(key))diagramFilters.delete(key);else diagramFilters.add(key);
    apply();
    if(diagramFilters.has(key))revealPart();else stopZoom();
  }
  function showParts(index){
    stopZoom();
    expanded=index;
    if(index<0)hideDrawing();
    detail.replaceChildren();detail.hidden=index<0;
    if(index<0)return;
    const choices=document.createElement('div');
    choices.className='part-choices';
    detail.append(preview,choices);
    const heading=document.createElement('strong');
    heading.textContent=label(groups[index][0]);
    choices.append(heading);
    for(const key of keys[index]){
      const button=document.createElement('button');
      button.type='button';button.textContent=label(key);button.dataset.partKey=key;
      button.addEventListener('click',()=>togglePart(index,key));
      choices.append(button);
    }
  }
  const sideTargets=[
    [[435,390],[300,424],[382,382],[380,393,82,50],[320,455],[170,410,40,86],[384,354],[506,469],[497,500]],
    [[391,595,74],[449,592],[454,597],[557,355],[513,382]],
    [[842,472,192,122],[100,550],[1662,238],[985,618,316,26]],
    [[1682,394],[329,427],[470,432],[132,551],[520,369],[564,351]],
    [[1505,596,151],[1505,596,108],[1505,596],[1505,596,82],[1575,615]],
    [[349,427],[543,368],[1090,610],[661,338]],
    [[145,427,80,34],[1765,360,65,31],[164,420],[109,551]],
    [[401,437],[390,453],[452,638],[334,633],[390,594],[489,622]],
    [[107,547,63,96],[70,459],[67,437],[57,519]],
    [[350,315,180,30],[558,313],[180,373]],
    [[585,225,112,45],[880,231,147,64],[1631,238],[518,303]],
    [[667,298],[667,298],[673,293],[654,299]],
    [[840,479,182,129],[1200,465,148,120],[971,362],[1002,382],[833,402]],
    [[1020,124,263,27],[1075,128,105,25],[1393,134],[946,132,218,23]],
    [[1440,421,126,36],[967,618,326,23],[970,548,245,20],[1499,455,110,43]],
    [[1774,375],[1794,542],[1645,237],[1753,613],[1793,430],[1813,540]]
  ];
  const cabinTargets=[
    [[314,620,88,111],[318,552],[316,620],[216,621],[264,721]],
    [[196,604],[141,377,64,211],[132,192],[110,421]],
    [[268,414,47,76],[271,416],[300,406],[323,467],[163,313],[192,104]],
    [[416,444],[515,464],[685,441,85,43],[550,446,172,50],[325,429]],
    [[613,631,186,111],[611,260,185,112],[783,637],[517,614,119,101],[523,268]],
    [[476,79,191,40],[443,49],[495,87],[359,102]],
    [[1129,416,161,216],[1184,178],[1155,362],[933,409],[936,397,207,170]],
    [[1618,411,163,219],[1471,420,30,189],[1667,141,99,31],[1631,418,111],[1757,412],[334,254,50,99]]
  ];
  const placeLabel=document.createElement('div');
  placeLabel.className='map-location';
  placeLabel.hidden=true;
  stage.after(placeLabel);
  function markParts(){
    const names=[];
    const coords=view===2?cabinTargets:sideTargets;
    for(const pair of pairs){
      const {index,svg,category,pin}=pair;
      const chosen=[...diagramFilters].filter(key=>keys[index].includes(key));
      if(!chosen.length&&pin.getAttribute('aria-pressed')==='true')chosen.push(category);
      names.push(...chosen.map(label));
      const signature=JSON.stringify([expanded===index,chosen]);
      if(signature===pair.signature)continue;
      pair.signature=signature;
      svg.querySelector('.part-targets')?.remove();
      svg.classList.toggle('has-target',Boolean(chosen.length));
      if(!chosen.length){
        svg.querySelector('.map-wire')?.setAttribute('d','M'+pair.origin.join(' ')+' L'+pair.center.slice(0,2).join(' '));
        continue;
      }
      const marks=document.createElementNS(lines.namespaceURI,'g');
      marks.classList.add('part-targets');
      for(const key of chosen){
        const entry=coords[view===2?index-16:index][keys[index].indexOf(key)];
        const [u,v,width=47,height=width]=entry||pair.center;
        const [x,y]=entry&&view!==2?layout.remap(u,v):[u,v];
        // Leave an orange rim visible when a numbered control covers the target.
        const behindPin=Math.hypot(x-pair.origin[0],y-pair.origin[1])<85;
        const rx=behindPin?Math.max(width,105):width;
        const ry=behindPin?Math.max(height,105):height;
        const ring=document.createElementNS(lines.namespaceURI,'ellipse');
        for(const [attr,value] of Object.entries({cx:x,cy:y,rx,ry}))ring.setAttribute(attr,value);
        ring.classList.toggle('latest',expanded===index&&key===chosen.at(-1));
        marks.append(ring);
      }
      svg.append(marks);
      const last=marks.lastElementChild;
      const wire=svg.querySelector('.map-wire');
      if(wire)wire.setAttribute('d','M'+pair.origin.join(' ')+' L'+last.getAttribute('cx')+' '+last.getAttribute('cy'));
    }
    placeLabel.hidden=!names.length;
    placeLabel.textContent=names.join(' · ');
  }
  const modelLayer=document.createElement('div');
  modelLayer.className='map-model';
  modelLayer.setAttribute('role','img');
  stage.insertBefore(modelLayer,anatomy);
  // Callouts are outside the artwork so the entire vehicle stays visible.
  // Order callouts by location, keeping four equal slots above and below the car.
  const pinRows=[
    [[0,7,5,3],[6,1,2,4]],
    [[1,2,5,7],[0,3,4,6]],
    [[1,4,5,7],[2,0,3,6]]
  ];
  function pinPosition(view,i){
    const [top,bottom]=pinRows[view];
    const above=top.includes(i);
    const slot=(above?top:bottom).indexOf(i);
    return [(slot+.5)*1902/4,view===2?(above?-73:900):(above?3:839)];
  }
  // Hit regions use the same axle / roof landmarks as the visible callouts.
  // Each row lists the local group, radii and optional individual part index.
  const surfaces=[
    [[2,440,165],[0,160,91],[3,96,90],[5,80,69],[7,96,68],[1,151,141],[4,164,154],[6,106,66],[6,90,59,1]],
    [[6,174,103],[0,93,148],[7,116,173],[1,202,68],[5,348,56],[4,220,151,0],[4,180,140,1],
     [2,230,76,1],[2,94,76,0],[2,104,70,2],[3,87,65]],
    [[7,212,353],[6,230,374],[4,237,162,0],[4,237,162,1],[1,103,190],
     [5,310,65],[5,270,65,0],[3,184,74],[2,95,106],[0,122,136]]
  ];
  const hint=document.createElement('span');
  hint.className='part-hover-name';
  hint.hidden=true;
  hint.setAttribute('aria-hidden','true');
  stage.append(hint);
  function connectSurfaces(){
    hint.hidden=true;
    const overlay=document.createElementNS(lines.namespaceURI,'g');
    overlay.classList.add('touch-regions');
    const zones=[];
    for(const [group,rx,ry,part] of surfaces[view]){
      const pair=pairs[group];
      const key=keys[pair.index][part];
      const target=(view===2?cabinTargets[group]:sideTargets[pair.index])[part];
      const [x,y]=target&&view!==2?layout.remap(...target):target||pair.center;
      const hit=document.createElementNS(lines.namespaceURI,'ellipse');
      for(const [attr,value] of Object.entries({cx:x,cy:y,rx,ry}))hit.setAttribute(attr,value);
      zones.push({pair,key,x,y,rx,ry,hit});
      overlay.append(hit);
    }
    // Where two targets overlap, prefer the closer centre relative to size.
    function nearest(event){
      const {x,y}=new DOMPoint(event.clientX,event.clientY).matrixTransform(lines.getScreenCTM().inverse());
      let best,score=1.01;
      for(const zone of zones){
        const d=((x-zone.x)/zone.rx)**2+((y-zone.y)/zone.ry)**2;
        if(d<score){score=d;best=zone}
      }
      return best;
    }
    let active;
    function clearHover(){
      active?.pair.highlight(false);
      active?.hit.classList.remove('is-pointed');
      active=null;
      hint.hidden=true;
    }
    overlay.addEventListener('pointermove',event=>{
      if(event.pointerType==='touch')return;
      const zone=nearest(event);
      if(active===zone)return;
      clearHover();
      if(!zone)return;
      active=zone;
      const {pair,key,x,y,hit}=zone;
      hit.classList.add('is-pointed');
      pair.highlight(true);
      hint.textContent=label(key||pair.category);
      hint.style.left=Math.max(25,Math.min(75,x/1902*100))+'%';
      hint.style.top=(view===2?(y+190)/1207:(y+114)/1055)*100+'%';
      hint.hidden=false;
    });
    overlay.addEventListener('pointerleave',clearHover);
    overlay.addEventListener('click',event=>{
      const zone=nearest(event);
      clearHover();
      if(!zone)return;
      if(!zone.key)return zone.pair.pin.click();
      togglePart(zone.pair.index,zone.key);
    });
    lines.append(overlay);
  }
  const replayCar=document.createElement('button');
  replayCar.type='button';
  replayCar.className='car-replay';
  replayCar.innerHTML='<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/></svg><span></span>';
  panel.querySelector('.map-caption').insertBefore(replayCar,id('map-vehicle'));
  let layout;
  function runCar(animate){
    const car=vehicleFilter;
    modelLayer.setAttribute('aria-label',car?[car.make,car.model,car.year].filter(Boolean).join(' '):originalAlt);
    layout=window.drawVehicle(modelLayer,car?.make||'',car?.model||'',car?.year,animate);
    // Keep the model name beside the animation when the heading scrolls away.
    replayCar.title=car?[car.make,car.model,car.year].filter(Boolean).join(' · '):'';
  }
  replayCar.onclick=()=>runCar(true);
  partMotionPreference.addEventListener('change',()=>{
    replayCar.hidden=view===2||partMotionPreference.matches;
    camera?.cancel();
    for(const root of [art,zoom]){
      root.querySelectorAll('.crank-head,.crank-rod,.crank-disc').forEach(node=>node.getAnimations().forEach(a=>a.cancel()));
      if(!partMotionPreference.matches)window.animateCrank(root);
    }
    if(partMotionPreference.matches)for(const node of [art,lens,zoom.querySelector('.installed-large')])
      node.getAnimations().forEach(animation=>animation.cancel());
  });
  function draw(next,changed=false){
    const wasCabin=view===2;
    view=next;
    const cabin=next===2;
    stage.classList.toggle('in-cabin',cabin);
    lines.setAttribute('viewBox',cabin?'0 -190 1902 1207':'0 -114 1902 1055');
    photo.hidden=!cabin;
    modelLayer.hidden=cabin;
    replayCar.hidden=cabin||partMotionPreference.matches;
    replayCar.querySelector('span').textContent=tr('Përsërit','Replay');
    replayCar.setAttribute('aria-label',tr('Përsërit','Replay'));
    if(cabin){
      stage.classList.remove('arriving');
      modelLayer.replaceChildren();
      photo.src='assets/vehicle-cabin.png';
      photo.alt=tr('Kabina e veturës nga lart','Car interior from above');
    }else if(changed||wasCabin||!layout){
      runCar(changed&&!panel.hidden);
    }
    panel.querySelector('.map-caption span').textContent=cabin
      ?tr('Skemë e kabinës','Cabin layout')
      :vehicleFilter?[vehicleFilter.make,vehicleFilter.model.split(' · ')[0],vehicleFilter.year,
        layout.label==='body'?tr('Skemë orientuese','Approximation'):''].filter(Boolean).join(' · ')
        :tr('Skemë orientuese e karrocerisë','Body style diagram');
    lines.replaceChildren();stage.querySelectorAll('.map-pin').forEach(pin=>pin.remove());
    list.replaceChildren();showParts(-1);
    pairs=groups.slice(next*8,next*8+8).map(([category,english,parts,box],i)=>{
    const index=next*8+i;
    const row=legend[i].cloneNode(true);
    row.dataset.carCategory=category;
    row.classList.remove('is-over','part-selected');
    row.querySelector('b').textContent=label(category);
    row.querySelector('small').textContent=parts.slice(0,2).map(p=>p[en()?1:0]).join(', ');
    list.append(row);
    const [,,u,v,w,h]=box||areas[category];
    const [x,y]=pinPosition(next,i);
    const [px,py]=cabin?[u,v]:layout.remap(u,v);
    const outline=box?'M'+(px-w/2)+' '+(py-h/2)+'h'+w+'v'+h+'h-'+w+'Z':w;
    const number=String(i+1).padStart(2,'0');
    const pin=document.createElement('button');
    pin.type='button';pin.className='map-pin';pin.dataset.number=number;
    const badge=document.createElement('span');
    badge.textContent=number;
    const caption=document.createElement('strong');
    caption.textContent=label(category);
    pin.append(badge,caption);
    pin.style.left=x/1902*100+'%';pin.style.top=(cabin?(y+190)/1207:(y+114)/1055)*100+'%';
    pin.style.setProperty('--delay',i*52+'ms');
    pin.dataset.carCategory=category;
    row.type='button';
    const name=row.querySelector('b');
    const arrow=row.querySelector('.legend-arrow');arrow.textContent='+';
    const svg=document.createElementNS('http://www.w3.org/2000/svg','g');
    const area=cabin?outline:'M'+(px-57)+' '+py+'a57 57 0 1 0 114 0a57 57 0 1 0 -114 0';
    svg.innerHTML='<path class="map-area" d="'+area+'"/>'+(x!==px||y!==py?'<path class="map-wire" d="M'+x+' '+y+' L'+px+' '+py+'"/><circle cx="'+px+'" cy="'+py+'" r="10"/>':'');
    lines.append(svg);
    stage.append(pin);
    const pair={row,pin,svg,category,name,arrow,index,origin:[x,y],center:[px,py,72,62]};
    function highlight(value){
      for(const node of [row,pin,svg])node.classList.toggle('is-over',value);
    }
    pair.highlight=highlight;
    for(const element of [row,pin]){
      element.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')highlight(true)});
      element.addEventListener('pointerleave',()=>highlight(false));
      element.addEventListener('focus',()=>highlight(true));
      element.addEventListener('blur',()=>highlight(false));
      element.addEventListener('click',()=>{
        const narrowed=keys[index].some(key=>diagramFilters.has(key));
        const selected=diagramFilters.has(category)||(!diagramFilters.size&&activeFilter===category);
        keys[index].forEach(key=>diagramFilters.delete(key));
        if(selected||narrowed)diagramFilters.delete(category);else diagramFilters.add(category);
        showParts(selected||narrowed?-1:index);
        apply();revealPart();
        if(!partMotionPreference.matches){
          pair.feedback?.cancel();
          pair.feedback=pin.animate([{scale:'1'},{scale:'1.12'},{scale:'1'}],{duration:245,easing:'ease-out'});
        }
      });
    }
    return pair;
  });
    connectSurfaces();
  }
  const views=[['Mekanika','Mechanical'],['Jashtë','Exterior'],['Brenda','Interior']];
  views.forEach((names,index)=>{
    const btn=document.createElement('button');btn.type='button';
    btn.addEventListener('click',()=>{if(view!==index){draw(index);sync()}});
    tabs.append(btn);
  });
  draw(0);
  let displayedVehicle='';
  function sync(count=Number(id('listing-count').textContent)){
    const vehicleKey=JSON.stringify([vehicleFilter?.make,vehicleFilter?.model,vehicleFilter?.year,en()]);
    if(!panel.hidden&&vehicleKey!==displayedVehicle){
      displayedVehicle=vehicleKey;
      const last=expanded;draw(view,true);showParts(last);
    }
    if(expanded>=0&&!diagramFilters.has(groups[expanded][0])&&!keys[expanded].some(k=>diagramFilters.has(k)))showParts(-1);
    paintPart();
    field.placeholder=tr('Pjesë tjetër? Shkruaj emrin…','Another part? Enter its name…');
    field.setAttribute('aria-label',field.placeholder);
    add.textContent=tr('Shto pjesën','Add part');
    const selected=[...diagramFilters].map(label);
    [...tabs.children].forEach((btn,i)=>{
      btn.textContent=views[i][en()?1:0];
      btn.setAttribute('aria-pressed',String(i===view));
    });
    for(const btn of detail.querySelectorAll('button[data-part-key]'))btn.setAttribute('aria-pressed',String(diagramFilters.has(btn.dataset.partKey)));
    for(const {row,pin,svg,category,name,arrow,index} of pairs){
      const on=diagramFilters.size?diagramFilters.has(category)||keys[index].some(k=>diagramFilters.has(k)):category===activeFilter||(category==='Goma & disqe'&&['Goma','Fellne'].includes(activeFilter));
      if(!diagramFilters.size&&activeFilter!=='Të gjitha'&&!selected.length)selected.push(label(activeFilter));
      pin.setAttribute('aria-label',pin.dataset.number+' · '+name.textContent);
      pin.title=name.textContent;
      if(pin.lastElementChild.textContent!==name.textContent)pin.lastElementChild.textContent=name.textContent;
      for(const el of [row,pin,svg])el.classList.toggle('part-selected',on);
      for(const el of [row,pin])el.setAttribute('aria-pressed',String(on));
      if(arrow.textContent!==(on?'✓':'+'))arrow.textContent=on?'✓':'+';
    }
    markParts();
    locateDrawing();
    title.textContent=vehicleFilter?[vehicleFilter.make,vehicleFilter.model,vehicleFilter.year].filter(Boolean).join(' · '):tr('Zgjidh pjesët në veturë','Select parts on the car');
    id('map-vehicle').textContent=vehicleFilter?tr('Ndrysho veturën','Change vehicle'):tr('Zgjidh veturën','Choose vehicle');
    const selection=id('map-selection');
    selection.textContent=diagramFilters.size?'':selected.join(' · ')||tr('Të gjitha pjesët','All parts');
    for(const key of diagramFilters){
      const remove=document.createElement('button');
      remove.type='button';
      remove.textContent=label(key)+' ×';
      remove.setAttribute('aria-label',tr('Hiq ','Remove ')+label(key));
      remove.onclick=()=>{diagramFilters.delete(key);apply()};
      selection.append(remove);
    }
    id('map-reset').hidden=!selected.length;
    id('map-results').querySelector('b').textContent=String(count);
    for(const trigger of triggers)trigger.setAttribute('aria-expanded',String(!panel.hidden));
  }
  // The finder, the saved garage vehicle and the diagram share the applied filter.
  function useFinder(){
    const make=id('vehicle-make').value,model=window.selectedVehicleModel(),year=id('vehicle-year').value;
    if(make===vehicleFilter?.make&&model===vehicleFilter?.model&&year===vehicleFilter?.year)return;
    if(!vehicleFilter&&(!make||!model))return;
    vehicleFilter=make&&model?{make,model,year}:null;
    id('vehicle-clear').hidden=!vehicleFilter;
    id('vehicle-selection-label').textContent=vehicleFilter
      ?tr('Pjesë për ','Parts for ')+make+' '+model+(year?' · '+year:'')
      :tr('Fillo me kategorinë ose filtro sipas makinës','Start with a category or filter by vehicle');
    renderListings();
  }
  for(const key of ['vehicle-make','vehicle-model','vehicle-year']){
    id(key).addEventListener('change',()=>{
      if(!panel.hidden)useFinder();
    });
  }
  window.syncPartDiagram=sync;
  window.openPartDiagram=(byVehicle=false)=>{
    opener=byVehicle?id('vehicle-search'):document.activeElement;
    if(!byVehicle)useFinder();
    displayedVehicle='';
    panel.hidden=false;
    sync();
    title.focus({preventScroll:true});
    panel.scrollIntoView({behavior:motion(),block:'start'});
  };
  for(const trigger of triggers){
    trigger.setAttribute('aria-controls',panel.id);
    trigger.addEventListener('click',event=>{event.preventDefault();window.openPartDiagram()});
  }
  id('map-reset').onclick=()=>{field.value='';showParts(-1);setFilter('Të gjitha')};
  id('map-results').onclick=showListingResults;
  id('map-vehicle').onclick=()=>{
    id('vehicle-make').focus({preventScroll:true});
    id('zgjedh-makinen').scrollIntoView({behavior:motion(),block:'start'});
  };
  function close(){
    stopZoom();panel.hidden=true;sync();
    (opener||id('vehicle-search')).focus({preventScroll:true});
    id('zgjedh-makinen').scrollIntoView({behavior:motion(),block:'start'});
  }
  id('diagram-close').onclick=close;
  panel.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
  new MutationObserver(()=>{const last=expanded;draw(view);showParts(last);sync()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  sync();
})();
