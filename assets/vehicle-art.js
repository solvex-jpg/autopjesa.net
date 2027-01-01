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
  const audiRows=[
    // Audi rows: top, bottom, axles, hub height, radius, lamps, mirror, upper contours.
    [46,369,205,698,283,62,97,213,788,176,348,149,168,116,72,96],
    [403,710,189,679,626,61,81,557,807,531,338,495,515,460,426,467],
    [742,1048,196,692,966,61,90,899,817,870,344,837,858,797,761,794],
    [1090,1388,183,685,1305,62,76,1237,824,1210,339,1178,1199,1142,1109,1144],
    [1430,1730,187,690,1646,63,88,1577,818,1552,345,1523,1539,1482,1452,1497],
    [55,388,228,688,301,65,122,216,781,187,364,156,180,122,80,107],
    [403,740,214,688,652,67,111,561,792,538,360,502,527,472,425,453],
    [754,1091,206,701,997,72,97,905,815,882,353,845,866,813,776,823],
    [1114,1403,196,677,1324,60,98,1262,799,1237,347,1205,1226,1171,1135,1167],
    [1451,1739,177,685,1655,59,78,1590,820,1570,324,1538,1557,1502,1472,1510],
    [51,375,221,711,294,60,120,218,783,187,355,154,178,120,77,109],
    [398,736,222,701,650,65,126,557,790,529,362,498,522,461,422,449],
    [742,1075,207,689,988,67,111,893,789,869,345,839,862,800,762,791],
    [1086,1427,191,704,1336,70,90,1248,816,1217,341,1191,1206,1146,1107,1141],
    [1453,1762,211,695,1678,64,104,1608,776,1576,372,1544,1564,1508,1474,1520],
    [54,373,229,693,291,60,119,222,786,178,359,156,179,122,81,112],
    [396,709,210,681,628,58,98,559,814,524,337,497,518,454,419,455],
    [731,1039,209,683,958,59,95,892,820,854,338,830,851,786,752,792],
    [1064,1360,202,684,1281,58,90,1213,818,1190,333,1155,1176,1118,1084,1121],
    [1383,1735,187,685,1645,67,96,1545,817,1528,327,1486,1509,1447,1405,1439],
    [55,396,229,692,314,59,122,251,786,210,361,188,211,145,105,130],
    [430,727,212,679,652,56,104,589,801,565,340,527,550,487,451,488],
    [751,1055,202,687,975,58,85,907,817,879,332,849,872,806,773,811],
    [1088,1397,203,683,1314,60,99,1244,797,1213,342,1183,1203,1144,1109,1149],
    [1432,1742,193,687,1654,64,92,1585,815,1558,351,1526,1542,1491,1456,1492]
  ];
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
    [1371,1763,156,702,1695,51,71,1601,844,1595,204,1536],
    [35,355,215,702,271,62,104,202,802,167,361,140],
    [382,696,192,682,611,61,86,543,822,514,328,478],
    [718,1039,212,702,954,61,94,881,790,844,340,825],
    [1057,1388,184,688,1305,65,88,1215,807,1186,350,1158],
    [1400,1762,190,693,1688,60,91,1603,806,1585,311,1536],
    [31,369,222,704,296,59,93,223,798,194,362,167],
    [394,716,216,704,639,61,101,558,802,525,333,506],
    [732,1058,213,708,981,61,104,898,795,864,335,841],
    [1078,1401,205,707,1320,62,101,1245,803,1208,338,1189],
    [1422,1744,195,679,1660,59,81,1586,832,1555,315,1525],
    [45,358,187,687,273,61,93,211,817,173,356,148],
    [386,695,181,678,611,61,83,542,817,514,347,481],
    [721,1034,187,684,953,62,96,880,815,859,351,825],
    [1060,1370,197,694,1286,62,87,1218,820,1193,354,1155],
    [1412,1732,190,679,1646,63,88,1573,808,1549,320,1515],
    // The first three Golf generations use the square studio sheet.
    ...[[0,448,279,1025,354,92,83,243,1175,239,571,141],
        [437,866,275,1025,774,91,78,652,1166,605,495,560],
        [851,1254,282,1002,1172,82,87,1063,1162,1025,478,978]]
      .map(row=>row.map(v=>v*887/1254))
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
    [1144,1075,1037,1038],[1545,1474,1389,1387],
    [146,100,61,78],[485,445,403,446],[826,786,742,763],[1164,1112,1073,1096],[1543,1495,1418,1429],
    [169,124,76,90],[505,456,413,428],[844,795,751,767],[1187,1148,1098,1111],[1530,1488,1448,1488],
    [154,107,71,106],[486,450,407,451],[824,784,743,786],[1166,1122,1085,1124],[1522,1484,1438,1480],
    ...[[153,85,10,31],[576,515,440,455],[984,922,853,866]].map(row=>row.map(v=>v*887/1254))
  ];
  audiRows.forEach((row,i)=>{
    poses[50+i]=row.slice(0,12);
    upper[50+i]=row.slice(12);
  });
  const specific={
    'Audi A3':30,'Skoda Octavia':31,'Opel Astra':32,'BMW X3':33,'Volkswagen Caddy':34,'Skoda Superb':44,
    'Volkswagen Golf':0,'Audi A4':1,'BMW Seria 3':2,'Mercedes-Benz C-Class':3,
    'BMW X5':4,'Volkswagen Passat':5,'Volkswagen Tiguan':6,'Volkswagen Polo':7,
    'BMW Seria 5':8,'Audi A6':9,'Fiat 500':10,'Ford Transit':11,'Toyota Hilux':12,
    'Land Rover Defender':13,'Volkswagen Touran':14,'Porsche 911':15,'Audi A7':16,
    'Mercedes-Benz GLC':17,'Renault Clio':18,'Audi Q7':19,
    'Mercedes-Benz S-Class':24,'Mercedes-Benz A-Class':25,'Mercedes-Benz B-Class':26,
    'Mercedes-Benz GLE':27,'Mercedes-Benz Vito':28,'Mercedes-Benz Sprinter':29
  };
  const token=value=>String(value??'').normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g,'');
  const brands=new Map(Object.keys(models).map(make=>[token(make),make]));
  window.golfGeneration=value=>{
    const match=String(value).match(/golf[\s-]*(?:mk[\s-]*)?(viii|vii|vi|iv|v|iii|ii|i|[1-8])(?!\d|[.,]\d|[a-z])/i);
    if(!match)return 0;
    return Number(match[1])||['','I','II','III','IV','V','VI','VII','VIII'].indexOf(match[1].toUpperCase());
  };
  function identify(make,model){
    const alias={vw:'volkswagen',mercedes:'mercedesbenz',benz:'mercedesbenz',mb:'mercedesbenz'};
    const brand=alias[token(make)]||token(make);
    make=brands.get(brand)||String(make||'').trim();
    let code=token(model);
    if(brands.has(brand)&&!Object.keys(models[make]).some(n=>token(n)===code)&&code.startsWith(brand))code=code.slice(brand.length);
    if(make==='Mercedes-Benz'){
      code=code.replace(/^mercedes(benz)?/,'');
      const series=code.match(/^(a|b|c|e|s)(?:class?|klas(?:se|a)?|[0-9]{3}[a-z0-9]*)?$/);
      if(series)code=series[1]+'class';
      code=code.replace(/^(gl[abces]|cla|cls|eqc)\d{3}.*$/,'$1');
    }
    if(make==='Volkswagen')code=code.replace(/^vw/,'').replace(/^golf(i{1,3}|iv|viii|vii|vi|v)$/,'golf');
    if(make==='BMW'){
      code=code.replace(/^(?:serie|series|seria)([1-7])$/,'seria$1')
        .replace(/^([1-7])(?:series|er|\d\d[di].*)?$/,'seria$1');
    }
    const names=brands.has(brand)?Object.keys(models[make]):[];
    const match=names.find(name=>token(name)===code)||names.sort((a,b)=>b.length-a.length).find(name=>{
      const suffix=code.slice(token(name).length);
      return code.startsWith(token(name))&&/^(?:[1-8]|mk[1-8]|gti|tdi|tsi|quattro|avant|variant|sportback|[a-z]\d{2,3}|\d{2}(?:tdi|tfsi|tsi|dci|hdi)).*$/.test(suffix);
    });
    return {make,model:match||String(model||'').trim(),type:match?models[make][match]:'s',known:!!match};
  }
  // Neutral technical drawings use their own geometry, never another car's sprite.
  // Nose, tail, front axle, rear axle, tyre radius, roof height, A and D pillars.
  const outlines={
    a:[95,792,221,666,62,259,395,656],h:[57,830,192,697,63,255,390,659],
    s:[35,852,179,690,62,240,416,604],l:[21,866,169,705,62,235,405,619],
    f:[30,857,175,692,64,228,410,560],c:[59,828,214,671,66,213,445,559],
    u:[55,832,191,693,68,284,383,667],x:[33,854,184,706,72,293,372,676],
    b:[28,859,177,709,73,313,346,741],w:[29,858,177,688,62,251,400,721],
    p:[20,867,153,719,68,289,334,550],m:[52,835,198,687,63,299,346,707],
    v:[23,864,180,700,62,355,270,805],sport:[39,848,184,708,72,270,391,553]
  };
  const shapes={
    'Audi A1':[91,796,222,672,62,254,392,646],
    'Audi A5':[29,858,175,692,63,227,416,557],
    'Audi A8':[20,867,173,706,64,229,404,627],
    'Audi Q2':[69,818,204,681,66,278,390,646],
    'Audi Q3':[48,839,199,695,68,276,390,667],
    'Audi Q4':[43,844,183,701,71,279,382,658],
    'Audi Q8':[32,855,180,704,73,264,391,564],
    'Audi e-tron':[35,852,187,693,70,268,390,661],
    'Audi Q5':[39,848,190,701,71,284,390,671],
    'Audi TT':[83,804,210,675,68,222,419,543],
    'BMW Seria 1':[59,828,187,698,64,246,411,652],
    'BMW Seria 2':[49,838,180,682,62,232,427,550],
    'BMW Seria 4':[37,850,172,688,64,226,426,558],
    'BMW Seria 6':[28,859,173,695,64,224,420,557],
    'BMW Seria 7':[21,866,168,713,65,239,412,631],
    'BMW X1':[48,839,185,693,68,283,381,670],
    'BMW X2':[48,839,186,695,68,268,397,551],
    'BMW X4':[32,855,179,697,69,273,402,558],
    'BMW X6':[34,853,179,699,74,268,398,550],
    'BMW X7':[20,867,174,707,71,299,382,737],
    'Volkswagen Touareg':[35,852,182,705,71,283,379,673],
    'Mercedes-Benz CLA':[35,852,191,687,62,237,396,556],
    'Mercedes-Benz CLS':[26,861,176,696,63,226,415,569],
    'Mercedes-Benz GLA':[55,832,198,686,69,279,386,648],
    'Mercedes-Benz EQC':[42,845,189,695,70,271,396,650],
    'Mercedes-Benz GLB':[41,846,180,708,67,300,369,719],
    'Mercedes-Benz GLS':[22,865,172,708,71,298,372,724],
    'Volkswagen T-Roc':[63,824,203,680,69,276,385,640],
    'Volkswagen T-Cross':[72,815,214,681,65,293,382,663],
    'Volkswagen Arteon':[28,859,181,696,63,231,400,560],
    'Volkswagen ID.3':[67,820,191,689,67,282,355,643],
    'Volkswagen ID.4':[41,846,188,692,70,287,369,663],
    'Toyota Yaris':[88,799,222,671,62,276,386,643],
    'Jeep Wrangler':[40,847,179,692,78,322,363,777],
    'Suzuki Jimny':[100,787,215,659,79,336,365,740],
    'Smart Fortwo':[191,696,286,601,63,304,393,570],
    'MINI Cooper':[98,789,211,680,63,257,363,700]
  };
  // Art direction for the side views, in drawing units (not fitment data).
  // Per model: body width, height, wheelbase, windscreen and rear roof corners.
  const silhouettes={
    Volkswagen:{Golf:[732,259,469,384,669],Passat:[820,246,488,377,609],Polo:[700,253,444,375,660],Tiguan:[788,285,485,375,695],Touran:[785,295,491,330,730],Caddy:[794,324,490,302,773]},
    BMW:{'Seria 3':[813,244,509,407,600],'Seria 5':[837,246,510,398,613],X3:[797,287,498,390,685],X5:[832,295,515,377,703],i3:[688,292,458,320,672],i4:[816,240,492,411,557]},
    'Mercedes-Benz':{'A-Class':[756,249,483,366,655],'B-Class':[765,273,481,344,693],'C-Class':[810,246,496,405,608],'E-Class':[838,251,508,389,625],'S-Class':[850,248,521,393,635],GLC:[807,278,499,381,678],GLE:[828,302,512,372,703],Vito:[830,317,524,298,788],Sprinter:[854,363,514,262,810]},
    Audi:{A3:[757,246,470,389,660],A4:[815,243,485,395,608],A6:[843,244,501,391,611],A7:[848,235,499,410,564],Q7:[843,292,501,370,713]},
    Opel:{Astra:[777,251,480,386,660],Corsa:[692,248,437,387,639],Insignia:[840,239,489,389,562],Zafira:[798,296,489,326,718],Mokka:[739,276,455,374,655],Crossland:[746,289,462,350,690],Grandland:[788,281,476,370,678],Meriva:[752,290,467,335,699],Combo:[778,321,487,316,763]},
    Toyota:{Aygo:[631,257,428,359,639],Corolla:[767,247,471,393,642],Camry:[834,244,483,392,598],Avensis:[811,252,468,380,616],Prius:[803,249,472,394,527],RAV4:[798,290,472,369,705],'C-HR':[766,272,467,382,593],'Land Cruiser':[823,318,490,348,744],Hilux:[846,291,493,347,540],Proace:[831,319,537,284,790]},
    Ford:{Ka:[652,260,422,375,642],Fiesta:[704,250,437,393,641],Focus:[778,251,483,391,651],Mondeo:[832,244,494,385,590],Fusion:[708,276,436,353,704],Kuga:[794,284,476,373,667],Puma:[746,268,462,385,633],EcoSport:[715,292,443,347,694],Edge:[814,292,490,368,674],Ranger:[850,293,516,344,556],Transit:[849,362,522,273,805]},
    Renault:{Twingo:[640,277,451,335,658],Clio:[704,251,448,384,646],Megane:[775,249,474,379,652],Laguna:[810,247,475,376,587],Talisman:[833,248,484,394,605],Scenic:[775,291,481,335,682],Captur:[742,275,464,368,666],Kadjar:[785,283,473,373,672],Austral:[792,280,476,372,680],Koleos:[812,285,472,371,688],Kangoo:[779,322,482,321,766],Trafic:[839,323,523,276,793]},
    Peugeot:{108:[630,253,423,366,641],206:[674,249,428,383,637],207:[706,258,436,388,646],208:[706,246,442,384,653],301:[774,256,466,367,610],307:[748,272,465,351,665],308:[772,244,469,387,671],407:[814,242,470,392,600],508:[826,235,483,404,566],2008:[755,271,462,368,683],3008:[787,282,474,365,673],5008:[804,286,496,352,735],Partner:[775,322,489,309,767],Rifter:[779,317,489,308,754]},
    Skoda:{Citigo:[636,261,440,356,674],Fabia:[708,259,452,370,669],Rapid:[793,253,463,373,623],Scala:[772,258,476,375,688],Octavia:[814,252,469,378,609],Superb:[837,250,501,378,619],Kamiq:[755,275,475,358,690],Karoq:[773,285,471,360,703],Kodiaq:[814,288,493,364,719],Enyaq:[808,278,493,354,675],Roomster:[751,300,481,329,733]},
    Honda:{Jazz:[705,271,447,331,674],Civic:[804,242,480,395,562],Accord:[837,245,486,394,596],'CR-V':[806,286,476,355,695],'HR-V':[764,274,459,372,644],'FR-V':[767,288,466,337,702],Insight:[807,240,473,395,540],'CR-Z':[721,240,435,415,566],Pilot:[841,298,498,357,729]},
    Hyundai:{i10:[651,264,438,352,660],i20:[708,252,451,384,650],i30:[767,254,469,377,667],i40:[820,250,477,383,600],Elantra:[808,242,478,395,581],Sonata:[835,242,486,398,570],Kona:[748,274,465,378,660],Tucson:[792,286,479,367,682],'Santa Fe':[815,298,497,355,727],Ioniq:[792,250,479,372,544]},
    Kia:{Picanto:[642,261,431,361,666],Rio:[711,254,452,376,668],Ceed:[765,253,467,380,664],Optima:[829,246,485,388,597],Stinger:[825,238,503,415,564],Sportage:[791,282,474,372,672],Sorento:[818,294,493,363,726],Niro:[772,270,482,355,684],EV6:[805,260,504,381,618],Carens:[790,285,478,331,700]},
    Nissan:{Micra:[696,254,444,380,636],Note:[715,276,464,335,678],Juke:[737,274,461,381,634],Qashqai:[771,282,468,373,659],'X-Trail':[805,293,479,360,710],Primera:[810,252,479,371,597],Almera:[768,256,462,374,619],Leaf:[783,271,476,358,658],Navara:[845,290,501,348,544],Patrol:[852,321,508,347,751]},
    Mazda:{'Mazda 2':[711,259,450,388,636],'Mazda 3':[784,243,485,411,632],'Mazda 6':[833,245,492,397,590],'CX-3':[752,264,451,395,642],'CX-30':[777,270,474,394,658],'CX-5':[796,287,470,386,675],'CX-60':[813,288,495,413,682],'CX-9':[850,287,496,379,692],'MX-5':[706,219,417,444,539]},
    Volvo:{S40:[779,253,468,381,613],S60:[812,244,499,405,604],S80:[830,248,490,376,624],S90:[846,244,499,398,622],V40:[770,247,466,384,654],V60:[816,249,496,390,712],V90:[844,250,502,384,719],XC40:[771,289,479,363,693],XC60:[807,284,499,386,687],XC90:[834,298,505,366,733],C30:[743,254,468,389,660],C70:[801,237,464,417,578]},
    Fiat:{500:[637,267,405,368,620],Panda:[649,280,418,336,680],Punto:[677,258,438,370,661],'Grande Punto':[714,260,450,371,656],'500L':[751,294,464,320,693],'500X':[752,281,461,370,650],Tipo:[775,258,466,374,660],Doblo:[782,330,489,307,770],Ducato:[849,371,544,245,807],Fiorino:[705,319,454,298,753]},
    Citroën:{C1:[625,256,421,362,642],C2:[655,258,424,376,661],C3:[700,261,447,366,658],C4:[773,264,474,379,618],C5:[826,249,489,380,598],'C3 Aircross':[743,289,466,346,696],'C4 Cactus':[746,265,465,355,678],'C5 Aircross':[793,291,488,360,697],Berlingo:[777,321,490,303,765]},
    Dacia:{Logan:[775,261,467,357,617],Sandero:[715,261,454,372,666],Duster:[767,291,477,356,713],Jogger:[801,284,511,346,752],Spring:[662,274,434,357,674],Lodgy:[792,305,500,318,742],Dokker:[766,324,494,304,767]},
    SEAT:{Mii:[634,259,441,356,671],Ibiza:[714,251,450,377,665],Cordoba:[763,251,448,385,609],Leon:[780,250,478,384,656],Toledo:[791,253,463,376,624],Arona:[737,271,455,362,677],Ateca:[775,282,471,366,694],Tarraco:[819,288,490,360,720],Alhambra:[824,295,499,318,751]},
    Mitsubishi:{Colt:[695,272,457,331,678],Lancer:[797,252,464,383,618],Carisma:[790,250,461,375,615],Galant:[819,243,466,389,611],ASX:[764,286,477,372,680],'Eclipse Cross':[787,284,471,378,637],Outlander:[810,290,474,356,714],Pajero:[807,318,470,338,748],L200:[844,289,484,346,542]},
    Suzuki:{Alto:[636,258,419,355,644],Swift:[672,267,439,355,671],Baleno:[713,263,455,370,644],Ignis:[652,289,440,345,659],SX4:[740,281,449,351,673],'S-Cross':[765,278,466,363,688],Vitara:[747,286,450,352,698]},
    Chevrolet:{Spark:[645,269,430,358,649],Aveo:[712,261,444,374,662],Cruze:[805,253,471,385,606],Orlando:[803,290,486,330,727],Captiva:[805,298,469,359,708],Trax:[750,289,454,350,681],Malibu:[836,247,487,392,594],Camaro:[824,225,489,449,563]},
    Lexus:{CT:[770,250,463,389,661],IS:[805,241,481,402,601],ES:[842,246,491,390,595],GS:[825,246,485,397,615],LS:[854,239,516,407,607],UX:[778,267,464,392,650],NX:[803,283,468,387,651],RX:[827,288,483,381,665],GX:[829,319,486,345,743],LX:[843,319,472,340,747]},
    Porsche:{'911':[788,228,423,406,528],'718 Boxster':[777,221,444,442,534],'718 Cayman':[779,223,445,435,541],Taycan:[840,234,491,403,556],Panamera:[846,239,504,409,561],Macan:[808,276,480,392,632],Cayenne:[834,284,490,383,661]},
    'Land Rover':{Defender:[829,326,517,333,761],Discovery:[835,316,497,339,753],'Discovery Sport':[799,300,480,348,725],Freelander:[783,303,463,350,725],'Range Rover':[845,310,504,352,739],'Range Rover Evoque':[776,281,477,365,666],'Range Rover Sport':[828,296,496,370,705],'Range Rover Velar':[816,279,489,378,691]},
    Jeep:{Renegade:[749,298,456,330,720],Compass:[777,287,469,357,688],Cherokee:[802,287,473,374,672],'Grand Cherokee':[834,302,502,361,714],Gladiator:[854,296,540,335,542],Avenger:[717,276,451,360,689]},
    Subaru:{Impreza:[781,256,470,376,668],Legacy:[824,254,479,386,609],Outback:[829,284,477,360,713],Forester:[805,297,471,343,725],XV:[781,277,470,379,666],Crosstrek:[784,279,473,375,663],WRX:[803,249,473,393,614],BRZ:[761,229,461,440,550]},
    MINI:{Clubman:[763,256,478,356,718],Countryman:[764,279,478,351,707],Paceman:[732,271,456,364,660],Cabrio:[678,251,440,357,637]},
    'Alfa Romeo':{159:[807,240,472,397,607],MiTo:[714,253,446,393,630],Giulietta:[772,248,467,391,645],Giulia:[805,244,491,412,602],Stelvio:[805,286,492,392,663],Tonale:[789,274,465,383,673],Brera:[770,240,447,422,585]},
    Chrysler:{'300C':[849,254,517,382,632],Voyager:[843,302,512,303,752],Pacifica:[846,298,510,317,741],'PT Cruiser':[750,286,466,351,680],Sebring:[821,252,472,387,600]},
    Dodge:{Caliber:[775,274,464,369,686],Journey:[830,291,500,355,732],Durango:[844,304,513,356,733],Ram:[860,298,535,355,545],Charger:[845,247,510,403,604],Challenger:[836,241,494,441,598]},
    Smart:{Forfour:[646,279,452,339,659],Roadster:[662,213,454,421,552]},
    Isuzu:{'D-Max':[847,291,495,350,546],Trooper:[809,323,471,332,749],'MU-X':[820,309,486,348,735],Rodeo:[785,305,465,345,718]},
    Jaguar:{'X-Type':[801,248,465,393,615],XE:[803,241,489,413,596],XF:[843,245,502,406,588],XJ:[852,240,512,411,603],'E-Pace':[776,285,465,372,656],'F-Pace':[810,283,496,390,670],'I-Pace':[807,268,518,343,646],'F-Type':[786,224,465,456,530]},
    Cupra:{Formentor:[774,263,474,383,648],Leon:[782,247,480,387,651],Ateca:[778,279,472,370,689],Born:[762,267,489,345,668],Tavascan:[810,272,490,371,593]}
  };
  for(const [brand,entries] of Object.entries(silhouettes)){
    for(const [model,[length,height,span,wind,tail]] of Object.entries(entries)){
      const type=models[brand][model];
      const nose=(887-length)/2;
      const offset=({h:12,a:9,u:8,p:-6,v:-15,m:7,l:-8,c:-6})[type]||0;
      const front=(887-span)/2+offset;
      shapes[brand+' '+model]=[nose,nose+length,front,front+span,outlines[type][4],height,wind,tail];
    }
  }
  // Generation-specific side profiles where no matching studio frame exists.
  const profiles={
    'BMW Seria 3 E30':[48,839,192,678,57,249,389,626],
    'BMW Seria 3 E36':[42,845,181,689,59,238,385,609],
    'BMW Seria 3 E46':[42,845,177,683,61,244,394,610],
    'BMW Seria 3 F30':[35,852,172,694,63,244,405,598],
    'BMW Seria 3 F34':[28,859,177,691,65,253,392,557],
    'BMW Seria 5 E39':[25,862,179,693,59,243,380,613],
    'BMW Seria 5 E60':[25,862,174,703,61,243,394,607],
    'BMW Seria 5 G60':[16,871,177,709,65,246,405,593],
    'Mercedes-Benz E-Class W124':[23,864,179,678,57,250,368,631],
    'Mercedes-Benz E-Class W210':[22,865,186,681,59,245,370,619],
    'Mercedes-Benz C-Class W202':[39,848,193,677,58,251,369,627],
    'Mercedes-Benz C-Class W203':[38,849,183,682,60,250,387,604],
    'Mercedes-Benz C-Class W206':[30,857,177,689,63,243,406,593],
    'Volkswagen Passat B5':[34,853,185,673,58,249,373,605],
    'Volkswagen Passat B5.5':[34,853,185,673,58,249,373,605],
    'Volkswagen Passat B6':[27,860,191,674,60,251,381,601],
    'Audi A6 C4':[21,866,191,664,56,246,370,624]
  };
  const estates={
    'Volkswagen Golf':[48,839,202,679,63,267,382,724],
    'Volkswagen Passat':[24,863,186,680,61,253,378,736],
    'Skoda Octavia':[28,859,189,675,60,254,384,728],
    'BMW Seria 3':[34,853,173,690,63,249,400,700],
    'BMW Seria 5':[22,865,172,695,63,249,391,718],
    'Mercedes-Benz C-Class':[32,855,179,689,62,250,400,704],
    'Mercedes-Benz E-Class':[19,868,177,697,63,256,384,730]
  };
  function diagramGeometry(key,type,year,profile){
    let dimensions=profiles[profile]||shapes[key];
    if(type==='w'&&estates[key])dimensions=estates[key];
    else if(dimensions&&type==='w')dimensions=[...dimensions.slice(0,7),Math.max(705,dimensions[7])];
    const [nose,end,front,rear,r,height,a,d]=dimensions||outlines[type];
    const old=/ (E30|E36|E39|W124|W202|W210|C4)$/.test(profile);
    const modern=/ (F30|F34|G60|W206)$/.test(profile);
    const axle=height-r+18,roof=18,classic=old||(!modern&&year>0&&year<2000);
    const belt=roof+height*(type==='v'?.44:classic?.39:.345);
    const mx=a-(type==='v'?45:86),my=belt-8;
    const hx=nose+33,hy=Math.min(axle-20,belt+37),tx=end-25,ty=belt+19;
    return {nose,end,a,d,belt,classic,profile,modern,pose:[0,height+36,front,rear,axle,r,hx,hy,tx,ty,mx,my],
      upper:[belt+5,belt-34,roof,roof+30]};
  }
  function renderDiagram(layout){
    const {shape,type,year}=layout;
    const {nose:n,end:e,a,d,belt:b,classic,pose}=shape;
    const [,height,f,rear,y,r,hx,hy,tx,ty,mx,my]=pose;
    const surface=document.createElement('canvas');
    surface.width=1774;surface.height=height*2;
    const c=surface.getContext('2d');c.scale(2,2);
    const line=(path,fill,stroke='#95adc4',width=1)=>{
      const p=new Path2D(path);
      if(fill){c.fillStyle=fill;c.fill(p)}
      if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p)}
    };
    function metal(top,bottom,colors){
      const g=c.createLinearGradient(0,top,0,bottom);
      colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
      return g;
    }
    const van=type==='v',pickup=type==='p',short=['c','a'].includes(type);
    const upright=van||pickup||type==='b'||(classic&&type!=='c');
    const glassEnd=pickup?d+5:Math.min(e-30,d+(upright?21:type==='f'||type==='sport'?187:short?80:119));
    const sill=y+r*.54,hood=mx-34,roof=18;
    const back=pickup?'Q'+(d+28)+' 20 '+(d+28)+' '+b+' H'+(e-5):
      'Q'+(d+40)+' 18 '+(glassEnd+10)+' '+(b-9)+' L'+(e-18)+' '+b;
    const body=metal(roof,sill,['#a8bdcb','#4d6073','#d9e6f0','#839aaf','#33485d','#7e98b2','#223144']);
    line(`M${n} ${sill-17} L${n+6} ${hy} Q${n+16} ${b+11} ${hood} ${b-3} Q${a-36} 17 ${a} 18 Q${(a+d)/2} 12 ${d} 18 ${back} Q${e} ${b+9} ${e} ${ty+19} L${e-3} ${sill-12} Q${e-43} ${sill} ${rear} ${sill} H${f} Z`,body,'#c9e5ff',2);
    const glass=metal(25,b,['#536879','#162332','#080e17','#23374b']);
    const win=`M${hood+21} ${b-6} Q${a-32} 27 ${a+6} 27 L${d-4} 27 Q${d+14} 27 ${glassEnd} ${b-17} Z`;
    line(win,glass,'#e2ecf6',2);
    c.save();c.clip(new Path2D(win));
    const pillar=short?(a+d)/2+24:(a+d)/2-12;
    line(`M${pillar} 19l-15 ${b} M${a+7} 18L${mx} ${b} M${d-19} 20l23 ${b}`,null,'#0b1421',11);
    line(`M${a+58} 20l-86 ${b} M${d-51} 15l-77 ${b}`,null,'#ffffff18',28);
    c.restore();
    line(`M${n+38} ${hy+4} L${e-36} ${ty+7} M${f} ${sill-10}L${rear} ${sill-13}`,null,'#deefffc4',1.6);
    const seam='#1a2a3d';
    for(const x of [mx-21,pillar-12,...(short?[]:[Math.min(glassEnd-14,rear-49)])]){
      line(`M${x} ${b-9}q-10 38 1 ${sill-b} `,null,seam,1.5);
      if(x>mx)line(`M${x-37} ${b+12}h24`,null,seam,4);
    }
    line(`M${mx} ${my+5}q-24 -4 -14 -16q29 -4 30 13Z`,body,seam);
    const slim=!classic&&(shape.modern||year>=2018||!year);
    const bmw=layout.key.startsWith('BMW '),benz=layout.key.startsWith('Mercedes-Benz ');
    const suv=['x','b','u','sport'].includes(type);
    if(bmw){
      line(`M${glassEnd-31} ${b-39}l13 17h-31`,null,'#b7cbd9',3);
      line(`M${f+r+14} ${hy+12}l-10 25h8l14 -25Z`,'#162537',seam);
    }
    if(type==='w'||suv){
      line(`M${a+11} 16q9 -8 24 -8H${d-14}l15 9`,null,'#b1bdcc',4);
      line(`M${d-6} 18l36 1 -11 6`,body,seam);
    }
    line(`M${f+r} ${sill-31} Q${(f+rear)/2} ${sill-7} ${rear-r} ${sill-42}L${rear-r-8} ${sill-18}H${f+r+6}Z`,'#15263b45',null);
    line(`M${f+r} ${sill-7}H${rear-r}`,null,suv?'#0d1721':'#adbed1',suv?10:3);
    if(classic)line(`M${n+7} ${b+61}L${e-3} ${b+53}`,null,'#202b34',6);
    for(const x of [f,rear]){
      c.beginPath();c.arc(x,y,r*1.12,Math.PI,2*Math.PI);
      c.strokeStyle=suv?'#202838':'#8397af';c.lineWidth=suv?9:3;c.stroke();
    }
    line(`M${hx-24} ${hy}l${slim?75:43} -9l-12 ${slim?12:22}h-36Z`,classic?'#ffe2aa':'#d5f5ff','#668da4');
    if(benz&&shape.profile.endsWith(' W210')){
      for(const dx of [0,18]){
        c.beginPath();c.ellipse(hx+dx-13,hy,10,13,.38,0,2*Math.PI);
        c.fillStyle='#e8deb9';c.fill();c.strokeStyle=seam;c.lineWidth=2;c.stroke();
      }
    }
    if(bmw&&slim)line(`M${hx-12} ${hy}l6 5h9l5 -6m4 0l6 5h9l5 -7`,null,'#ffffff',2);
    line(`M${tx+20} ${ty-10}l-57 1l14 13h43Z`,'#b92224','#ffb2a7');
    line(`M${tx+16} ${ty-7}h-41l9 6h32`,null,'#ff6d54',2);
    if(benz)line(`M${n+7} ${sill-29}h37l13 12`,null,'#c4d2e3',2);
    line(`M${n+9} ${sill-23}l46 -2l8 11h-52Z`,'#121e2e',seam);
    for(const x of [f,rear]){
      c.save();c.translate(x,y);
      const circle=(size,fill,stroke,width)=>{
        c.beginPath();c.arc(0,0,r*size,0,2*Math.PI);c.fillStyle=fill;c.fill();
        if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
      };
      circle(1.07,'#050910','#516272',3);
      circle(.97,'#0d131d','#293644',4);
      circle(.76,'#151e29','#a8bccc',3);
      circle(.55,'#3c4957','#596c81',2);
      const alloy=metal(-r,r,['#cfe8f9','#63778d','#effaff']);
      const count=classic?12:slim?10:7;
      for(let i=0;i<count;i++){
        c.rotate(2*Math.PI/count);
        line(`M-6 1 L-4 ${-r*.73} L4 ${-r*.74} L7 1Z`,alloy,'#17212b');
      }
      circle(.21,'#253748','#b1c5d7',2);circle(.1,'#91a8c0');c.restore();
    }
    return surface;
  }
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
  // Explicit generation wins over year. Body variants use separate artwork.
  function audiProfile(model,code,year,text){
    const wagon=/\b(avant|allroad|kombi|estate)\b/i.test(text);
    const saloon=/\b(sedan|limousine|limuzin[eë]?)\b/i.test(text);
    const coupe=/\bcoup[eé]/i.test(text);
    if(wagon)return {type:'w',index:({A4:52,A6:58})[model]};
    if(model==='A3'&&saloon)return {type:'s',index:73};
    if(model==='A5'&&coupe)return {type:'c',index:74};
    if(/\b(cabriolet|roadster)\b/i.test(text))return {type:'c'};
    if(/^Q[345]$/.test(model)&&/sportback/i.test(text))return {type:'sport'};
    const y=year||Infinity;
    switch(model){
      case 'A3':return {index:({'8L':70,'8P':65,'8V':50,'8Y':30})[code||(y<2003?'8L':y<2013?'8P':y<2020?'8V':'8Y')]};
      case 'A4':return {index:({B5:71,B6:66,B7:67,B8:51,B9:1})[code||(y<2001?'B5':y<2005?'B6':y<2008?'B7':y<2016?'B8':'B9')]};
      case 'A6':return {index:({C5:72,C6:68,C7:53,C8:9,C9:9})[code||(y<2004?'C5':y<2011?'C6':y<2018?'C7':'C8')]};
      case 'Q7':return {index:(code?code==='4L':y<2015)?69:19};
      default:return {index:({A1:60,A5:54,A7:16,A8:59,Q2:61,Q3:55,Q4:62,Q5:56,Q8:57,TT:64,'e-tron':63})[model]};
    }
  }
  function studio(make,model,year){
    // Resolve aliases before matching codes, including free text entered by sellers.
    const brand=identify(make,'').make;
    const options=window.vehicleOptions;
    let branch=options?.parse(brand,model);
    if(branch&&!branch.code){
      const words=String(model||'').trim().split(/[ ,·]+/);
      for(let count=Math.min(words.length,5);count>1;count--){
        const typed=options.parse(brand,words.slice(0,count).join(' '));
        if(typed.code){branch=typed;break}
      }
    }
    const identified=identify(brand,branch?.base||model);
    const bodyKey=identified.make+' '+identified.model;
    let key=bodyKey;
    const productionYear=Number(year)||0;
    let type=identified.type;
    if(['BMW X2','BMW X4','BMW X6','Audi Q8','Cupra Tavascan'].includes(key))type='sport';
    if(key==='Mercedes-Benz A-Class'&&productionYear&&productionYear<2012)type='m';
    if(key==='BMW Seria 4')type='c';
    const code=branch?.code||'';
    const wagon=/\b(avant|variant|touring|caravan|estate|kombi|combi|alltrack)\b/i.test(model)
      || (identified.make==='BMW'&&/^(E91|F31|G21|E61|F11|G31|G61)$/.test(code))
      || (key==='Volkswagen Passat'&&code==='B9');
    if(identified.make==='BMW'&&/^(E82|E88|E92|E93)$/.test(code))type='c';
    if(key==='BMW Seria 3'&&code==='F34')type='f';
    if(key==='BMW Seria 2'&&/^(F45|F46|U06)$/.test(code))type='m';
    if(key==='BMW Seria 2'&&code==='F44')type='f';
    if(key==='BMW Seria 4'&&/^(F36|G26)$/.test(code))type='f';
    if(key==='Mercedes-Benz A-Class'&&code)type=code==='V177'?'s':/^(W168|W169)$/.test(code)?'m':'h';
    if(identified.make==='Mercedes-Benz'&&/^(C253|C254|C292|C167)$/.test(code))type='sport';
    if(/\b(cabriolet|cabrio|coupe|coupé)(?:\s|$)/i.test(model))type='c';
    if(wagon)type='w';
    const y=productionYear;
    let index=specific[key];
    if(key==='Mercedes-Benz E-Class')index=y&&y<2009?20:y&&y<2016?21:y>=2023?23:22;
    if(key==='Volkswagen Golf'){
      const explicit=window.golfGeneration(model);
      const gen=explicit||(!y?7:y<1984?1:y<1992?2:y<1998?3:y<2004?4:y<2009?5:y<2013?6:y<2020?7:8);
      index=[null,45,46,47,35,36,37,0,38][gen];
      if(explicit)key+=' '+gen;
    }
    if(y){
      if(key==='Volkswagen Passat'&&y<2015)index=39;
      if(key==='BMW Seria 3'&&y<2012)index=40;
      if(key==='BMW Seria 5'&&y<2011)index=41;
      if(key==='Mercedes-Benz C-Class'&&y<2014)index=42;

    }
    if(branch?.code&&branch.base!=='Golf'){
      const series={
        'Mercedes-Benz E-Class':{W211:20,W212:21,W213:22,W214:23},
        'Mercedes-Benz C-Class':{W204:42,W205:3},
        'Volkswagen Passat':{B7:39,B8:5},
        'BMW Seria 3':{E90:40,G20:2},
        'BMW Seria 5':{F10:41,G30:8}
      };
      if(series[key])index=series[key][branch.code];
      key+=' '+branch.code;
    }
    if(!identified.known||wagon||type!==identified.type)index=undefined;
    if(identified.make==='Audi'&&identified.known){
      const profile=audiProfile(identified.model,branch?.code,productionYear,model);
      type=profile.type||type;
      index=profile.index;
    }
    // Use the same silhouette for a year-only search and a matching chassis code.
    let profile=key;
    if(y&&!code&&type===identified.type){
      const generations={
        'BMW Seria 3':y<1991?'E30':y<1998?'E36':y<2005?'E46':y>=2012&&y<2019?'F30':'',
        'BMW Seria 5':y<2004?'E39':y<2010?'E60':y<2017?'F10':y>=2024?'G60':'',
        'Mercedes-Benz E-Class':y<1996?'W124':y<2002?'W210':'',
        'Mercedes-Benz C-Class':y<2000?'W202':y<2007?'W203':y>=2022?'W206':'',
        'Volkswagen Passat':y<2005?'B5':y<2011?'B6':''
      };
      const inferred=generations[bodyKey];
      if(inferred){
        profile=bodyKey+' '+inferred;
        index=inferred==='F10'?41:undefined;
      }
    }
    const shape=index===undefined?diagramGeometry(bodyKey,type,productionYear,profile):null;
    const [top,bottom,front,rear,axle,r,hx,hy,tx,ty,mx,my]=shape?.pose||poses[index];
    const [bonnet,glass,roof,tail]=shape?.upper||upper[index];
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
      if(y<=140)return point(type==='p'?Math.min(u,front+310):u,roof+6);
      if(y<245){
        if(x<700)return point(mx,glass+5);
        if(x<1500)return point(u,(my+roof)/2);
        if(type==='p')return point(front+365,roof+44);
        return point(rear+30,tail+14);
      }
      if(x<560&&y<=315)return point(u,bonnet+5);
      if(x===650&&y===280)return point(mx,my);
      if(y>=410&&x<=195)return point(u,hy+(y-427)*.46);
      if(x>=1700)return point(u,ty+(y-360)*.46);
      return point(u,axle+(y-595)*(y<595?(axle-my)/297:r/150));
    }
    return {index,top,bottom,front,rear,axle,r,hx,hy,tx,ty,scale,left,base,remap,
      label:shape?'body':'model',shape,key,type,year:productionYear,
      stamp:JSON.stringify([key,type,productionYear,index])};
  }
  window.vehicleLayout=studio;
  window.drawVehicle=(mount,make,model,year,animate=true)=>{
    const layout=studio(make,model,year);
    const {index,top,bottom,front,rear,axle,r,hx,hy,tx,ty,scale,left,base}=layout;
    const density=layout.shape?2:index>=45&&index<48?1254/887:1;
    mount.dataset.vehicle=layout.key;
    mount.dataset.illustration=layout.label;
    const canvas=document.createElement('canvas');
    // Cap the backing store to the visible stage on small screens.
    const width=mount.clientWidth;
    canvas.width=width?Math.min(1902,Math.max(760,Math.round(width*Math.min(devicePixelRatio||1,2)))):1522;
    canvas.height=Math.round(canvas.width*827/1902);
    canvas.className='car-illustration';
    canvas.setAttribute('aria-hidden','true');
    mount.replaceChildren(canvas);
    const ctx=canvas.getContext('2d');
    const stage=mount.closest('.map-stage');
    stage?.classList.toggle('arriving',animate&&!motion.matches);
    const ready=()=>{if(canvas.isConnected)stage?.classList.remove('arriving')};
    const draw=img=>{
      if(!canvas.isConnected)return;
      let initial;
      // Clip each wheel to its own axle, independent of the painted body.
      function spin(x,travel,settle){
        if(!travel)return;
        ctx.save();
        ctx.translate(x,axle+settle);
        ctx.beginPath();ctx.arc(0,0,r*.88,0,Math.PI*2);ctx.clip();
        ctx.rotate(travel/r);
        ctx.drawImage(img,(x-r)*density,(axle-r)*density,2*r*density,2*r*density,-r,-r,2*r,2*r);
        ctx.restore();
      }
      function softLight(x,y,rx,ry,color,opacity){
        ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
        const glow=ctx.createRadialGradient(0,0,0,0,0,1);
        glow.addColorStop(0,color);glow.addColorStop(1,'transparent');
        ctx.globalAlpha=opacity;ctx.fillStyle=glow;ctx.fillRect(-1,-1,2,2);ctx.restore();
      }
      const badge=layout.key.split(' ')[0];
      const duration=.68;
      function frame(now){
        if(!canvas.isConnected)return;
        initial??=now;
        const t=motion.matches||!animate||mount.closest('[hidden]')?2:Math.max(0,(now-initial)/(1000*duration));
        const progress=Math.min(1,t/1.08);
        // Roll to rest without clipping half the car at the stage edge.
        const travel=145*(1-progress)**3*(1+2*progress);
        canvas.style.opacity=String(Math.min(1,.12+progress*4.4));
        const settle=t>.59&&t<1.19?Math.sin((t-.59)*10.47)*(1.19-t)*4:0;
        ctx.setTransform(canvas.width/1902,0,0,canvas.height/827,0,0);
        ctx.fillStyle='#090c11';ctx.fillRect(0,0,1902,827);
        ctx.save();
        ctx.translate(left+travel*scale,base);ctx.scale(scale,scale);
        ctx.save();
        if(index>=45&&index<48){
          // Isolate the adjacent roof and tyres where the sheet rows overlap.
          const cut=index===45?[[0,0],[1254,0],[1254,448],[910,448],[870,430],[415,430],[390,448],[0,448]]:
            index===46?[[0,451],[390,451],[430,437],[880,437],[910,451],[1254,451],[1254,866],[910,866],[875,845],[410,845],[380,866],[0,866]]:
            [[0,868],[395,868],[430,851],[878,851],[915,868],[1254,868],[1254,1254],[0,1254]];
          ctx.beginPath();
          for(const [x,y] of cut)ctx.lineTo(x/density,y/density+settle);
          ctx.closePath();ctx.clip();
        }
        ctx.globalCompositeOperation='lighten';
        ctx.drawImage(img,0,top*density,887*density,(bottom-top)*density,0,top+settle,887,bottom-top);
        ctx.restore();
        spin(front,travel,settle);spin(rear,travel,settle);
        ctx.globalCompositeOperation='screen';
        const light=Math.min(1,Math.max(0,(t-.72)*5));
        const flash=Math.exp(-Math.pow((t-1.01)/.16,2));
        const warm=layout.year>0&&layout.year<2011;
        if(!warm&&['BMW','Mercedes-Benz','Volkswagen'].includes(badge)){
          const pulse=Math.min(1,Math.max(0,(t-.64)*5));
          if(badge==='BMW'){
            for(const dx of [-10,10]){
              ctx.save();ctx.strokeStyle='#e6f6ff';ctx.globalAlpha=pulse*.84;
              ctx.lineWidth=2;ctx.beginPath();ctx.arc(hx+dx,hy+settle,7,.1,Math.PI-.1);ctx.stroke();ctx.restore();
            }
          }else{
            ctx.save();ctx.strokeStyle='#d9f5ff';ctx.lineCap='round';ctx.lineWidth=2;
            ctx.globalAlpha=pulse*.92;ctx.beginPath();ctx.moveTo(hx-17,hy+settle);
            ctx.lineTo(hx-17+38*pulse,hy+settle-(badge==='Mercedes-Benz'?9:3)*pulse);ctx.stroke();ctx.restore();
          }
        }
        softLight(hx,hy,66,19,warm?'#ffe4ac':'#b8e6ff',light*.56+flash*.36);
        softLight(hx,hy,138,3,warm?'#fff6d4':'#d4f6ff',light*.32+flash*.47);
        softLight(hx-48,hy+8,99,36,warm?'#ffbc67':'#67bdff',light*.19);
        softLight(tx,ty,56,23,'#ff2e15',.25+.57*Math.exp(-Math.pow((t-.72)/.22,2)));
        softLight(front,axle+r+9,199,6,'#8abde0',.22);
        softLight(rear,axle+r+9,199,6,'#8abde0',.22);
        ctx.restore();
        if(t>=1.08)ready();
        if(t<1.4)requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    };
    const source=layout.shape?Promise.resolve().then(()=>renderDiagram(layout)):loadSheet(Math.floor(index/5));
    source.then(draw).catch(()=>{
      if(!canvas.isConnected)return;
      ready();
      mount.textContent=document.documentElement.lang==='en'?'Illustration unavailable':'Ilustrimi nuk u ngarkua';
    });
    return layout;
  };
})();
