(() => {
  const models={
    "Volkswagen": {"Golf":"h","Passat":"s","Polo":"a","Tiguan":"u","Touareg":"x","Touran":"m","T-Roc":"u","T-Cross":"u","Arteon":"f","Caddy":"v","ID.3":"h","ID.4":"u"},
    "BMW": {"Seria 1":"h","Seria 2":"c","Seria 3":"s","Seria 4":"f","Seria 5":"l","Seria 6":"f","Seria 7":"l","X1":"u","X2":"u","X3":"x","X4":"u","X5":"x","X6":"x","X7":"b","i3":"h","i4":"f"},
    "Mercedes-Benz": {"A-Class":"h","B-Class":"m","C-Class":"s","CLA":"f","CLS":"f","E-Class":"l","S-Class":"l","GLA":"u","GLB":"u","GLC":"x","GLE":"x","GLS":"b","Vito":"v","Sprinter":"v","EQC":"x"},
    "Audi": {"A1":"a","A3":"h","A4":"s","A5":"f","A6":"l","A7":"f","A8":"l","Q2":"u","Q3":"u","Q4":"u","Q5":"x","Q7":"b","Q8":"x","TT":"c","e-tron":"x"},
    "Opel": {"Astra":"h","Corsa":"a","Insignia":"f","Zafira":"m","Mokka":"u","Crossland":"u","Grandland":"x","Meriva":"m","Combo":"v"},
    "Toyota": {"Aygo":"a","Yaris":"a","Corolla":"h","Camry":"l","Avensis":"s","Prius":"f","RAV4":"x","C-HR":"u","Land Cruiser":"b","Hilux":"p","Proace":"v"},
    "Ford": {"Ka":"a","Fiesta":"a","Focus":"h","Mondeo":"l","Fusion":"m","Kuga":"x","Puma":"u","EcoSport":"u","Edge":"x","Ranger":"p","Transit":"v"},
    "Renault": {"Twingo":"a","Clio":"a","Megane":"h","Laguna":"s","Talisman":"l","Scenic":"m","Captur":"u","Kadjar":"x","Austral":"x","Koleos":"x","Kangoo":"v","Trafic":"v"},
    "Peugeot": {"108":"a","206":"a","207":"a","208":"a","301":"s","307":"h","308":"h","407":"s","508":"l","2008":"u","3008":"x","5008":"x","Partner":"v","Rifter":"m"},
    "Skoda": {"Citigo":"a","Fabia":"h","Rapid":"s","Scala":"h","Octavia":"s","Superb":"l","Kamiq":"u","Karoq":"x","Kodiaq":"b","Enyaq":"x","Roomster":"m"},
    "Honda": {"Jazz":"h","Civic":"f","Accord":"l","CR-V":"x","HR-V":"u","FR-V":"m","Insight":"f","CR-Z":"c","Pilot":"b"},
    "Hyundai": {"i10":"a","i20":"h","i30":"h","i40":"s","Elantra":"s","Sonata":"l","Kona":"u","Tucson":"x","Santa Fe":"b","Ioniq":"f"},
    "Kia": {"Picanto":"a","Rio":"h","Ceed":"h","Optima":"l","Stinger":"f","Sportage":"x","Sorento":"b","Niro":"u","EV6":"u","Carens":"m"},
    "Nissan": {"Micra":"a","Note":"m","Juke":"u","Qashqai":"u","X-Trail":"x","Primera":"s","Almera":"s","Leaf":"h","Navara":"p","Patrol":"b"},
    "Mazda": {"Mazda 2":"h","Mazda 3":"h","Mazda 6":"l","CX-3":"u","CX-30":"u","CX-5":"x","CX-60":"x","CX-9":"b","MX-5":"c"},
    "Volvo": {"S40":"s","S60":"s","S80":"l","S90":"l","V40":"h","V60":"w","V90":"w","XC40":"u","XC60":"x","XC90":"b","C30":"h","C70":"c"},
    "Fiat": {"500":"a","Panda":"a","Punto":"a","Grande Punto":"h","500L":"m","500X":"u","Tipo":"h","Doblo":"v","Ducato":"v","Fiorino":"v"},
    "Citroën": {"C1":"a","C2":"a","C3":"h","C4":"h","C5":"s","C3 Aircross":"u","C4 Cactus":"u","C5 Aircross":"x","Berlingo":"v"},
    "Dacia": {"Logan":"s","Sandero":"h","Duster":"x","Jogger":"w","Spring":"a","Lodgy":"m","Dokker":"v"},
    "SEAT": {"Mii":"a","Ibiza":"h","Cordoba":"s","Leon":"h","Toledo":"s","Arona":"u","Ateca":"x","Tarraco":"b","Alhambra":"m"},
    "Mitsubishi": {"Colt":"h","Lancer":"s","Carisma":"h","Galant":"l","ASX":"u","Eclipse Cross":"u","Outlander":"x","Pajero":"b","L200":"p"},
    "Suzuki": {"Alto":"a","Swift":"h","Baleno":"h","Ignis":"a","SX4":"u","S-Cross":"u","Vitara":"x","Jimny":"b"},
    "Chevrolet": {"Spark":"a","Aveo":"h","Cruze":"s","Orlando":"m","Captiva":"x","Trax":"u","Malibu":"l","Camaro":"c"},
    "Lexus": {"CT":"h","IS":"s","ES":"l","GS":"l","LS":"l","UX":"u","NX":"x","RX":"x","GX":"b","LX":"b"},
    "Porsche": {"911":"c","718 Boxster":"c","718 Cayman":"c","Taycan":"f","Panamera":"f","Macan":"u","Cayenne":"x"},
    "Land Rover": {"Defender":"b","Discovery":"b","Discovery Sport":"x","Freelander":"x","Range Rover":"b","Range Rover Evoque":"u","Range Rover Sport":"x","Range Rover Velar":"x"},
    "Jeep": {"Renegade":"b","Compass":"u","Cherokee":"x","Grand Cherokee":"b","Wrangler":"b","Gladiator":"p","Avenger":"u"},
    "Subaru": {"Impreza":"h","Legacy":"s","Outback":"w","Forester":"x","XV":"u","Crosstrek":"u","WRX":"s","BRZ":"c"},
    "MINI": {"Cooper":"a","Clubman":"w","Countryman":"u","Paceman":"u","Cabrio":"a"},
    "Alfa Romeo": {"159":"s","MiTo":"a","Giulietta":"h","Giulia":"s","Stelvio":"x","Tonale":"u","Brera":"c"},
    "Chrysler": {"300C":"l","Voyager":"m","Pacifica":"m","PT Cruiser":"m","Sebring":"s"},
    "Dodge": {"Caliber":"h","Journey":"x","Durango":"b","Ram":"p","Charger":"l","Challenger":"c"},
    "Smart": {"Fortwo":"a","Forfour":"a","Roadster":"c"},
    "Isuzu": {"D-Max":"p","Trooper":"b","MU-X":"b","Rodeo":"x"},
    "Jaguar": {"X-Type":"s","XE":"s","XF":"l","XJ":"l","E-Pace":"u","F-Pace":"x","I-Pace":"u","F-Type":"c"},
    "Cupra": {"Formentor":"u","Leon":"h","Ateca":"x","Born":"h","Tavascan":"u"}
  };
  // Studio sheets use one pixel coordinate system. Row bounds, wheel centres,
  // tyre radius, front and rear lamps and mirror are measured per illustration.
  const poses=[
    [42,378,200,712,296,65,72,226,813,183,339,155],
    [406,716,188,694,635,62,68,567,823,543,344,508],
    [740,1045,178,691,968,63,75,904,821,870,355,833],
    [1080,1374,178,680,1300,63,81,1235,811,1205,353,1166],
    [1403,1753,177,695,1672,69,65,1578,821,1545,345,1513],
    [56,353,185,686,278,60,66,218,834,181,319,154],
    [369,706,198,690,628,67,76,542,809,508,333,477],
    [722,1040,218,685,965,59,114,894,768,858,334,830],
    [1072,1376,165,681,1295,62,56,1224,825,1202,339,1165],
    [1418,1727,174,696,1644,63,64,1584,832,1554,334,1521],
    [10,344,258,665,273,57,177,188,713,175,368,127],
    [359,707,214,692,643,54,100,536,811,524,258,475],
    [720,1053,188,679,978,65,78,866,839,865,293,815],
    [1061,1410,185,680,1333,69,85,1234,797,1217,356,1156],
    [1425,1769,196,693,1690,62,90,1612,802,1578,319,1549],
    [44,322,221,674,243,64,122,181,806,171,388,138],
    [390,677,190,686,596,62,77,531,824,516,347,480],
    [723,1045,198,695,961,65,94,877,811,850,357,817],
    [1074,1384,229,693,1310,55,138,1246,759,1202,352,1182],
    [1414,1748,182,695,1664,65,66,1576,824,1553,335,1515],
    [62,368,174,677,293,60,74,224,823,202,330,172],
    [416,728,168,672,651,61,80,579,816,555,331,522],
    [768,1076,174,680,997,62,82,930,826,907,342,865],
    [1110,1415,168,685,1336,63,79,1265,829,1245,341,1206],
    [1455,1754,159,691,1674,63,73,1608,828,1585,332,1547],
    [33,337,210,724,260,63,99,195,805,150,364,131],
    [346,673,206,726,597,65,96,524,816,474,337,450],
    [681,1020,187,712,944,69,81,848,822,816,338,787],
    [1027,1356,169,697,1288,56,82,1200,835,1178,273,1144],
    [1371,1763,156,702,1695,51,71,1601,844,1595,204,1536]
  ];
  // Actual upper silhouettes: bonnet, windscreen, roof and rear glass.
  const upper=[
    [165,117,77,85],[517,476,439,481],[848,804,769,811],[1185,1140,1104,1146],
    [1522,1471,1427,1435],[161,121,82,120],[486,439,395,404],[839,798,758,770],
    [1177,1134,1097,1135],[1528,1483,1446,1456],[140,79,52,138],[463,429,376,373],
    [822,790,747,820],[1180,1098,1073,1072],[1548,1490,1449,1452],[147,98,72,114],
    [486,452,414,450],[827,789,737,749],[1187,1139,1107,1124],[1528,1483,1437,1450],
    [175,131,93,134],[530,480,442,488],[878,836,798,843],
    [1219,1175,1137,1181],[1566,1519,1483,1525],
    [140,88,56,67],[458,403,361,383],[797,740,694,712],
    [1144,1075,1037,1038],[1545,1474,1389,1387]
  ];
  const specific={
    'Volkswagen Golf':0,'Audi A4':1,'BMW Seria 3':2,'Mercedes-Benz C-Class':3,
    'BMW X5':4,'Volkswagen Passat':5,'Volkswagen Tiguan':6,'Volkswagen Polo':7,
    'BMW Seria 5':8,'Audi A6':9,'Fiat 500':10,'Ford Transit':11,'Toyota Hilux':12,
    'Land Rover Defender':13,'Volkswagen Touran':14,'Porsche 911':15,'Audi A7':16,
    'Mercedes-Benz GLC':17,'Renault Clio':18,'Audi Q7':19,
    'Mercedes-Benz S-Class':24,'Mercedes-Benz A-Class':25,'Mercedes-Benz B-Class':26,
    'Mercedes-Benz GLE':27,'Mercedes-Benz Vito':28,'Mercedes-Benz Sprinter':29
  };
  // Prefer a related model of the same make to a different brand.
  const related={
    'Mercedes-Benz':{CLA:3,CLS:22,GLA:17,GLB:17,GLS:27,EQC:17},
    BMW:{'Seria 2':2,'Seria 4':2,'Seria 6':8,'Seria 7':8,i4:2,X1:4,X2:4,X3:4,X4:4,X6:4,X7:4},
    Audi:{A5:16,A8:1,Q2:19,Q3:19,Q4:19,Q5:19,Q8:19,'e-tron':19},
    Volkswagen:{Touareg:6,'T-Roc':6,'T-Cross':6,Arteon:5,'ID.3':0,'ID.4':6}
  };
  const profiles={a:7,h:0,s:5,l:5,f:16,c:15,u:6,x:6,b:19,w:9,p:12,m:14,v:11};
  const sheets=new Map();
  const motion=matchMedia('(prefers-reduced-motion:reduce)');
  function loadSheet(id){
    if(!sheets.has(id)){
      const img=new Image();
      img.src='assets/studio-'+id+'.png';
      sheets.set(id,img.decode().then(()=>img).catch(error=>{sheets.delete(id);throw error}));
    }
    return sheets.get(id);
  }
  function studio(make,model,year){
    if(/^(mercedes([ -]?benz)?|benz)$/i.test(make.trim())){
      make='Mercedes-Benz';
      const shorthand=model.toLowerCase().replace(/[^a-z0-9]/g,'');
      model=Object.keys(models[make]).find(name=>name.toLowerCase().replace('-','')===shorthand)||
        (/^e(clas|klasse|klas|\d{3}.*)?$/.test(shorthand)?'E-Class':model);
    }
    const key=make+' '+model;
    const type=models[make]?.[model]||'s';
    const productionYear=Number(year)||2018;
    const eClass=key==='Mercedes-Benz E-Class';
    const exact=eClass?(productionYear<2009?20:productionYear<2016?21:productionYear<2023?22:23):specific[key];
    const index=exact??(Object.hasOwn(related[make]||{},model)?related[make][model]:undefined)
      ??(make==='Mercedes-Benz'?22:profiles[type]??profiles.s);
    const [top,bottom,front,rear,axle,r,hx,hy,tx,ty,mx,my]=poses[index];
    const [bonnet,glass,roof,tail]=upper[index];
    const scale=Math.min(2.1,692/(bottom-top));
    const left=(1902-887*scale)/2,base=745-(axle+r)*scale;
    const point=(x,y)=>[left+x*scale,base+y*scale];
    // Interpolate from the part map's standard reference points to the
    // corresponding axle, lamp and mirror positions on each body style.
    function remap(x,y){
      const anchors=[[0,hx-45],[145,hx],[391,front],[667,mx],[1505,rear],[1765,tx],[1902,tx+45]];
      const j=anchors.findIndex(([v])=>v>=x);
      const [x1,q1]=anchors[Math.max(0,j-1)], [x2,q2]=anchors[j>0?j:1];
      const u=q1+(q2-q1)*(x-x1)/(x2-x1);
      if(y<=140)return point(index===12?Math.min(u,front+310):u,roof+6);
      if(y<245){
        if(x<700)return point(mx,glass+5);
        if(x<1500)return point(u,(my+roof)/2);
        if(index===12)return point(front+365,roof+44);
        return point(rear+30,tail+14);
      }
      if(x<560&&y<=315)return point(u,bonnet+5);
      if(x===650&&y===280)return point(mx,my);
      if(y>=410&&x<=195)return point(u,hy+(y-427)*.46);
      if(x>=1700)return point(u,ty+(y-360)*.46);
      return point(u,axle+(y-595)*(y<595?(axle-my)/297:r/150));
    }
    return {index,top,bottom,front,rear,axle,r,hx,hy,tx,ty,scale,left,base,remap,
      label:exact===undefined?'body':'model',year:Number(year)||0};
  }
  window.drawVehicle=(mount,make,model,year,animate=true)=>{
    const layout=studio(make,model,year);
    const {index,top,bottom,front,rear,axle,r,hx,hy,tx,ty,scale,left,base}=layout;
    const canvas=document.createElement('canvas');
    canvas.width=1522;canvas.height=662;
    canvas.className='car-illustration';
    canvas.setAttribute('aria-hidden','true');
    mount.replaceChildren(canvas);
    const ctx=canvas.getContext('2d');
    const stage=mount.closest('.map-stage');
    stage?.classList.toggle('arriving',animate&&!motion.matches);
    const ready=()=>{if(canvas.isConnected)stage?.classList.remove('arriving')};
    const draw=img=>{
      if(!canvas.isConnected)return;
      const initial=performance.now();
      // Clip each wheel to its own axle, independent of the painted body.
      function spin(x,travel){
        if(!travel)return;
        ctx.save();
        ctx.translate(x,axle);
        ctx.beginPath();ctx.arc(0,0,r*.88,0,Math.PI*2);ctx.clip();
        ctx.rotate(travel/r);
        ctx.drawImage(img,x-r,axle-r,2*r,2*r,-r,-r,2*r,2*r);
        ctx.restore();
      }
      function softLight(x,y,rx,ry,color,opacity){
        ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
        const glow=ctx.createRadialGradient(0,0,0,0,0,1);
        glow.addColorStop(0,color);glow.addColorStop(1,'transparent');
        ctx.globalAlpha=opacity;ctx.fillStyle=glow;ctx.fillRect(-1,-1,2,2);ctx.restore();
      }
      function frame(now){
        if(!canvas.isConnected)return;
        const t=motion.matches||!animate?2:Math.max(0,(now-initial)/1000);
        const travel=515*Math.pow(1-Math.min(1,t/1.08),3);
        const settle=t>.59&&t<1.19?Math.sin((t-.59)*10.47)*(1.19-t)*4:0;
        ctx.setTransform(canvas.width/1902,0,0,canvas.height/827,0,0);
        ctx.fillStyle='#090c11';ctx.fillRect(0,0,1902,827);
        ctx.save();
        ctx.translate(left+travel*scale,base);ctx.scale(scale,scale);
        ctx.globalCompositeOperation='lighten';
        ctx.drawImage(img,0,top,887,bottom-top,0,top+settle,887,bottom-top);
        ctx.globalCompositeOperation='source-over';
        spin(front,travel);spin(rear,travel);
        ctx.globalCompositeOperation='screen';
        const light=Math.min(1,Math.max(0,(t-.72)*5));
        const flash=Math.exp(-Math.pow((t-1.01)/.16,2));
        const warm=layout.year>0&&layout.year<2011;
        softLight(hx,hy,66,19,warm?'#ffe4ac':'#b8e6ff',light*.56+flash*.36);
        softLight(hx,hy,138,3,warm?'#fff6d4':'#d4f6ff',light*.32+flash*.47);
        softLight(hx-48,hy+8,99,36,warm?'#ffbc67':'#67bdff',light*.19);
        softLight(tx,ty,56,23,'#ff2e15',.25+.57*Math.exp(-Math.pow((t-.72)/.22,2)));
        softLight(front,axle+r+9,199,6,'#8abde0',.22);
        softLight(rear,axle+r+9,199,6,'#8abde0',.22);
        ctx.restore();
        if(t>=.9)ready();
        if(t<1.4)requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    };
    loadSheet(Math.floor(index/5)).then(draw).catch(()=>{
      if(!canvas.isConnected)return;
      ready();
      mount.textContent=document.documentElement.lang==='en'?'Illustration unavailable':'Ilustrimi nuk u ngarkua';
    });
    return layout;
  };
})();
