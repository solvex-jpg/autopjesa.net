// Generation or chassis identifiers. Single-series cars retain their platform code.
(() => {
  const codes={
    Volkswagen:'Golf:1 2 3 4 5 6 7 8|Passat:B1 B2 B3 B4 B5 B5.5 B6 B7 B8 B9|Polo:86 86C 6N 6N2 9N 6R 6C AW|Tiguan:5N AD1 CT1|Touareg:7L 7P CR|Touran:1T 5T|T-Roc:A11|T-Cross:C11|Arteon:3H|Caddy:14 9K 2K SA SB|ID.3:E1|ID.4:E2',
    BMW:'Seria 1:E81 E82 E87 E88 F20 F21 F40 F70|Seria 2:F22 F23 F44 F45 F46 G42 U06|Seria 3:E21 E30 E36 E46 E90 E91 E92 E93 F30 F31 F34 G20 G21|Seria 4:F32 F33 F36 G22 G23 G26|Seria 5:E12 E28 E34 E39 E60 E61 F10 F11 G30 G31 G60 G61|Seria 6:E24 E63 E64 F06 F12 F13 G32|Seria 7:E23 E32 E38 E65 E66 F01 F02 G11 G12 G70|X1:E84 F48 U11|X2:F39 U10|X3:E83 F25 G01 G45|X4:F26 G02|X5:E53 E70 F15 G05|X6:E71 F16 G06|X7:G07|i3:I01|i4:G26',
    'Mercedes-Benz':'A-Class:W168 W169 W176 W177 V177|B-Class:W245 W246 W247|C-Class:W202 W203 W204 W205 W206|CLA:C117 C118 C174|CLS:C219 C218 C257|E-Class:W124 W210 W211 W212 W213 W214|S-Class:W116 W126 W140 W220 W221 W222 W223|GLA:X156 H247|GLB:X247|GLC:X253 C253 X254 C254|GLE:W166 C292 V167 C167|GLS:X166 X167|Vito:W638 W639 W447|Sprinter:W901 W906 W907 W910|EQC:N293',
    Audi:'A1:8X GB|A3:8L 8P 8V 8Y|A4:B5 B6 B7 B8 B9|A5:8T F5 B10|A6:C4 C5 C6 C7 C8 C9|A7:4G 4K|A8:D2 D3 D4 D5|Q2:GA|Q3:8U F3|Q4:F4|Q5:8R FY GU|Q7:4L 4M|Q8:4M|TT:8N 8J FV|e-tron:GE',
    Opel:'Astra:F G H J K L|Corsa:A B C D E F|Insignia:A B|Zafira:A B C Life|Mokka:A B|Crossland:X|Grandland:A B|Meriva:A B|Combo:B C D E',
    Toyota:'Aygo:AB10 AB40 X|Yaris:XP10 XP90 XP130 XP210|Corolla:E90 E100 E110 E120 E150 E170 E210|Camry:XV20 XV30 XV40 XV50 XV70 XV80|Avensis:T22 T25 T27|Prius:XW10 XW20 XW30 XW50 XW60|RAV4:XA10 XA20 XA30 XA40 XA50|C-HR:AX10 AX20|Land Cruiser:J70 J80 J90 J100 J120 J150 J200 J250 J300|Hilux:N140 N70 N80|Proace:1 2',
    Ford:'Ka:1 2 3|Fiesta:Mk1 Mk2 Mk3 Mk4 Mk5 Mk6 Mk7 Mk8|Focus:Mk1 Mk2 Mk3 Mk4|Mondeo:Mk1 Mk2 Mk3 Mk4 Mk5|Fusion:JU|Kuga:1 2 3|Puma:1 2|EcoSport:1 2|Edge:1 2|Ranger:PJ PK T6 T6.2|Transit:Mk5 Mk6 Mk7 Mk8',
    Renault:'Twingo:1 2 3|Clio:1 2 3 4 5 6|Megane:1 2 3 4|Laguna:1 2 3|Talisman:L2M|Scenic:1 2 3 4 E-Tech|Captur:1 2|Kadjar:HA|Austral:HH|Koleos:1 2|Kangoo:1 2 3|Trafic:1 2 3',
    Peugeot:'108:1|206:1 Plus|207:1|208:1 2|301:1|307:1|308:1 2 3|407:1|508:1 2|2008:1 2|3008:1 2 3|5008:1 2 3|Partner:1 2 3|Rifter:1',
    Skoda:'Citigo:AA|Fabia:6Y 5J NJ PJ|Rapid:NH|Scala:NW|Octavia:1U 1Z 5E NX|Superb:3U 3T 3V 3Y|Kamiq:NW|Karoq:NU|Kodiaq:1 2|Enyaq:5A|Roomster:5J',
    Honda:'Jazz:GD GE GK GR|Civic:5 6 7 8 9 10 11|Accord:5 6 7 8 9 10 11|CR-V:1 2 3 4 5 6|HR-V:1 2 3|FR-V:BE|Insight:1 2 3|CR-Z:ZF|Pilot:1 2 3 4',
    Hyundai:'i10:PA IA AC3|i20:PB GB BC3|i30:FD GD PD|i40:VF|Elantra:XD HD MD AD CN7|Sonata:EF NF YF LF DN8|Kona:OS SX2|Tucson:JM LM TL NX4|Santa Fe:SM CM DM TM MX5|Ioniq:AE',
    Kia:'Picanto:SA TA JA|Rio:DC JB UB YB|Ceed:ED JD CD|Optima:MG TF JF|Stinger:CK|Sportage:NB KM SL QL NQ5|Sorento:BL XM UM MQ4|Niro:DE SG2|EV6:CV|Carens:1 2 3 4',
    Nissan:'Micra:K10 K11 K12 K13 K14|Note:E11 E12 E13|Juke:F15 F16|Qashqai:J10 J11 J12|X-Trail:T30 T31 T32 T33|Primera:P10 P11 P12|Almera:N15 N16|Leaf:ZE0 ZE1|Navara:D21 D22 D40 D23|Patrol:Y60 Y61 Y62 Y63',
    Mazda:'Mazda 2:DY DE DJ|Mazda 3:BK BL BM BP|Mazda 6:GG GH GJ GL|CX-3:DK|CX-30:DM|CX-5:KE KF|CX-60:KH|CX-9:TB TC|MX-5:NA NB NC ND',
    Volvo:'S40:1 2|S60:1 2 3|S80:1 2|S90:1 2|V40:1 2|V60:1 2|V90:1 2|XC40:1|XC60:1 2|XC90:1 2|C30:1|C70:1 2',
    Fiat:'Panda:141 169 319|Punto:176 188 199|Grande Punto:199|500:110 312 332|500L:351|500X:334|Tipo:160 356|Doblo:223 263 K9|Ducato:230 244 250 290|Fiorino:225',
    Citroën:'C1:1 2|C2:1|C3:1 2 3 4|C4:1 2 3|C5:1 2|C3 Aircross:1 2|C4 Cactus:1|C5 Aircross:1 2|Berlingo:1 2 3',
    Dacia:'Logan:1 2 3|Sandero:1 2 3|Duster:1 2 3|Jogger:1|Spring:1|Lodgy:1|Dokker:1',
    SEAT:'Mii:AA|Ibiza:021A 6K 6L 6J KJ|Cordoba:6K 6L|Leon:1M 1P 5F KL|Toledo:1L 1M 5P KG|Arona:KJ|Ateca:KH|Tarraco:KN|Alhambra:7M 7N',
    Mitsubishi:'Colt:5 6 7|Lancer:CK CS CY|Carisma:DA|Galant:7 8 9|ASX:1 2|Eclipse Cross:GK|Outlander:1 2 3 4|Pajero:1 2 3 4|L200:3 4 5 6',
    Suzuki:'Alto:5 6 7 8 9|Swift:ZC11 ZC72 ZC83|Baleno:1 2|Ignis:1 2 3|SX4:1 2|S-Cross:1 2|Vitara:1 2 3 4|Jimny:1 2 3 4',
    Chevrolet:'Spark:M200 M300 M400|Aveo:T200 T250 T300|Cruze:J300 J400|Orlando:1 2|Captiva:1 2|Trax:1 2|Malibu:7 8 9|Camaro:1 2 3 4 5 6',
    Lexus:'CT:A10|IS:XE10 XE20 XE30|ES:XV40 XV60 XZ10|GS:S140 S160 S190 L10|LS:XF10 XF20 XF30 XF40 XF50|UX:ZA10|NX:AZ10 AZ20|RX:1 2 3 4 5|GX:J120 J150 J250|LX:J80 J100 J200 J310',
    Porsche:'718 Boxster:982|718 Cayman:982|911:930 964 993 996 997 991 992|Taycan:Y1A|Panamera:970 971 976|Macan:95B XAB|Cayenne:955 957 958 9Y0',
    'Land Rover':'Defender:90 110 130 L663|Discovery:1 2 3 4 5|Discovery Sport:L550|Freelander:1 2|Range Rover:P38 L322 L405 L460|Range Rover Evoque:L538 L551|Range Rover Sport:L320 L494 L461|Range Rover Velar:L560',
    Jeep:'Renegade:BU|Compass:MK MP|Cherokee:XJ KJ KK KL|Grand Cherokee:ZJ WJ WK WK2 WL|Wrangler:YJ TJ JK JL|Gladiator:JT|Avenger:1',
    Subaru:'Impreza:1 2 3 4 5 6|Legacy:1 2 3 4 5 6 7|Outback:1 2 3 4 5 6|Forester:SF SG SH SJ SK SL|XV:GP GT|Crosstrek:1 2 3|WRX:VA VB|BRZ:ZC6 ZD8',
    MINI:'Cooper:R50 R53 R56 F56 F66 J01|Clubman:R55 F54|Countryman:R60 F60 U25|Paceman:R61|Cabrio:R52 R57 F57 F67',
    'Alfa Romeo':'MiTo:955|Giulietta:940|159:939|Giulia:952|Stelvio:949|Tonale:965|Brera:939',
    Chrysler:'300C:LX LD|Voyager:AS GS RG RT|Pacifica:CS RU|PT Cruiser:PT|Sebring:1 2 3',
    Dodge:'Caliber:PM|Journey:JC|Durango:1 2 3|Ram:2 3 4 5|Charger:6 7 8|Challenger:1 2 3',
    Smart:'Fortwo:450 451 453|Forfour:454 453|Roadster:452',
    Isuzu:'D-Max:1 2 3|Trooper:1 2|MU-X:1 2|Rodeo:1 2',
    Jaguar:'X-Type:X400|XE:X760|XF:X250 X260|XJ:X300 X308 X350 X351|E-Pace:X540|F-Pace:X761|I-Pace:X590|F-Type:X152',
    Cupra:'Formentor:KM|Leon:KL|Ateca:KH|Born:K1|Tavascan:1'
  };
  const groups=new Map(), exact=new Map();
  const lower=s=>String(s||'').trim().toLowerCase();
  const key=(make,model)=>lower(make)+'/'+lower(model);
  for(const [make,list] of Object.entries(codes)){
    for(const item of list.split('|')){
      const [base,values]=item.split(':'), names=values.split(' ').map(code=>base+' '+code);
      groups.set(key(make,base),names);
      for(const name of names)exact.set(key(make,name),{base,name,code:name.slice(base.length+1)});
    }
  }
  function parse(make,text){
    const [name,...details]=String(text||'').split(' · ');
    return {...(exact.get(key(make,name))||{base:name,name,code:''}),details};
  }
  const choices=(make,base)=>groups.get(key(make,base))||[];
  const words=s=>lower(s).replace(/(\d),(?=\d)/g,'$1.').replace(/[^\p{L}\d.]+/gu,' ').trim();
  function matches(make,query,item){
    const {name,code,details}=parse(make,query);
    const listing=[item.model,item.title].map(words);
    const contains=term=>listing.some(text=>(' '+text+' ').includes(' '+words(term)+' '));
    if(!details.every(contains))return false;
    if(!code){
      // A1 and X1 must not match A10, X10 or a substring of another model.
      const compact=words(name).replaceAll(' ','');
      return contains(name)||listing.some(text=>{
        const tokens=text.split(' ');
        return tokens.some((_,start)=>{
          let joined='';
          for(let j=start;j<tokens.length&&joined.length<compact.length;j++){
            joined+=tokens[j];
            if(joined===compact)return true;
            if(compact==='golf'&&/^golf(?:mk)?(?:[1-8]|i{1,3}|iv|vi{0,3})$/.test(joined))return true;
          }
          return false;
        });
      });
    }
    if(/^Golf [1-8]$/.test(name)){
      const roman=['','i','ii','iii','iv','v','vi','vii','viii'][+code];
      return listing.some(s=>new RegExp('\\bgolf *(?:mk *)?(?:'+code+'|'+roman+')(?![a-z0-9]|[.]\\d)').test(s));
    }
    return contains(name);
  }
  function years(model){
    const value=String(model||'').replace(/^2008(?=\s|$)/,'');
    return (value.match(/\b(?:19|20)\d{2}\b/g)||[]).map(Number);
  }
  const api={choices,parse,matches,years};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else window.vehicleOptions=api;
})();
