// Local vector assemblies. Coordinates are relative to each component's centre.
(() => {
  const steel='#c2d3e1',dark='#243448',ink='#091420',orange='#ff814b',ice='#82ddff';
  const p=(d,fill=dark,stroke=steel,w=2)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
  const l=(d,color=steel,w=2)=>p(d,'none',color,w);
  const c=(x,y,r,f=dark,s=steel,w=2)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'"/>';
  const r=(x,y,w,h,f=dark,s=steel,a=4)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+a+'" fill="'+f+'" stroke="'+s+'" stroke-width="2"/>';
  const g=(body,t='',cls='')=>'<g transform="'+t+'" class="'+cls+'">'+body+'</g>';
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const radial=(n,shape)=>repeat(n,i=>g(shape,'rotate('+360*i/n+')'));
  const spin=body=>g(body,'','ap-spin'), pulse=body=>g(body,'','ap-pulse');
  const at=(x,y,body,s=1)=>g(body,'translate('+x+' '+y+') scale('+s+')');
  const dial=c(0,0,15)+spin(radial(6,l('M0 -7v-6',orange,3)))+c(0,0,4,ink);
  const hub=c(0,0,15,'#53667a',steel,1)+radial(5,c(0,-10.8,2.3,ink,'#91a4b5',.6)+c(0,-10.8,1.35,steel,ink,.4))+c(0,0,6,ink,steel,1)+c(0,0,4,dark,ink,1);
  const drill=repeat(3,i=>c(i*2-2,-24-i*5,.95,ink,'#e9f4ff',.28));
  const rotor=c(0,2,41,ink,'#657486',.8)+c(0,0,41,'#53667a',steel,.7)
    +repeat(8,i=>c(0,0,21+i*2.55,'none','#15243450',.28))
    +spin(radial(14,drill+l('M3 -22L9 -36','#22303d',.65))+c(0,0,19,dark,ink,1)+hub);
  const caliper=p('M21 -26L27 -31Q42 -27 46 -9L46 10Q44 25 27 31L21 26L24 14V-13Z','#d44d23','#ff9874',1)
    +l('M27 -28Q41 -20 42 -7V8Q41 20 27 28','#81190d',2)
    +r(26,-16,12,32,orange,'#a3240d',3)+l('M30 -10V10M34 -6V6','#fff3e7',1)
    +repeat(2,i=>c(32,i?21:-21,2,steel,ink,.7));
  const spoke=p('M-5 -7L-10 -31L-6 -32L0 -16L6 -32L10 -31L5 -7Z',steel,'#243243',.65)+l('M-8 -30L0 -10L8 -30','#495766',1);
  const wheel=c(0,0,45,ink,'#697482',.7)+c(0,0,41,'none','#354150',.6)
    +c(0,0,34,dark,steel,1.7)+at(0,0,rotor+caliper,.68)
    +spin(radial(64,l('M-1 -43L1 -45','#586573',.8))+radial(5,spoke)+at(0,0,hub,.65));
  const spring=g(l('M-16 -35Q-26 -31 -15 -27L16 -20Q26 -17 16 -14L-16 -9Q-25 -6 -16 -2L17 4Q26 8 17 11L-17 17Q-25 21 -15 24L17 30Q23 32 15 35',orange,5),'','ap-compress');
  const strut=r(-6,-42,12,68,steel)+r(-11,6,22,34)+c(0,40,7)+r(-25,-41,50,6)+spring;
  const fan=spin(radial(9,p('M0 -5Q-15 -12 -7 -29Q2 -26 3 -7Z','#6b8ca1',ice,1.4))+c(0,0,6,orange));
  const piston=g(r(-6,0,12,38,'#8ba3b6')+c(0,35,9)+p('M-23 -31H23V1L14 7H-14L-23 1Z','#506880')+l('M-22 -25H22M-22 -19H22',orange,3)+c(0,-6,6,ink),'','ap-stroke');
  // Inline four. Cylinders 1 and 4 move opposite 2 and 3.
  const crankUnit=r(-13,-34,26,74,ink,'#74899d',1)
    +g(c(0,0,11,dark,'#8597a9',.8)+c(0,-8,4,orange,ink,1),'translate(0 27)','crank-disc')
    +g(p('M-3 0L-2 6L-3 26H3L2 6L3 0Z',steel,ink,.6)+c(0,26,4.5,dark,steel,1)+c(0,26,2,orange,ink,.65),'translate(0 1)','crank-rod')
    +g(p('M-11 -16H11V3L6 6H-6L-11 3Z',steel,'#849aae',.7)+l('M-11 -12H11M-11 -9H11',ink,1.3)+c(0,0,3.5,dark,ink,.6)+c(0,0,2,steel,ink,.5),'translate(0 1)','crank-head');
  const engine=r(-62,-39,124,84,dark,steel,5)+repeat(4,i=>at((i-1.5)*29,0,crankUnit))
    +r(-64,-45,128,9,'#53667a',steel,2)+repeat(8,i=>c(i*16-56,-40.5,1.7,ink,steel,.55));
  // Sample the crank circle and solve for the wrist pin on the cylinder axis.
  const cycle=repeatFrames();
  function repeatFrames(){
    const frames={head:[],rod:[],disc:[]};
    for(let i=0;i<=64;i++){
      const a=i*Math.PI/32,x=8*Math.sin(a),y=27-8*Math.cos(a)-Math.sqrt(26**2-x*x);
      const move='translateY('+y+'px)';
      frames.head.push({transform:move});
      frames.rod.push({transform:move+' rotate('+(-Math.asin(x/26))+'rad)'});
      frames.disc.push({transform:'translateY(27px) rotate('+a+'rad)'});
    }
    return frames;
  }
  window.animateCrank=root=>{
    if(!root.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    for(const [part,frames] of Object.entries(cycle)){
      root.querySelectorAll('.crank-'+part).forEach((node,i)=>{
        node.animate(frames,{duration:1650,iterations:Infinity,delay:i===1||i===2?-825:0});
      });
    }
  };
  const gear=spin(c(0,0,21)+radial(12,r(-3,-25,6,7,steel,steel,1))+c(0,0,10,ink,orange));
  const vanes=repeat(12,i=>l('M'+(i*7-38)+' -24v48',i%2?steel:orange,3));
  const filter=r(-47,-30,94,60)+vanes;
  const beam=g(p('M-15 -9L-73 -28V28L-15 9Z','#84dfff44','none')+l('M-24 0H-71','#bcf5ff',1),'','ap-beam');
  const lamp=p('M-48 -13Q-46 -24 -17 -25L53 -21L41 11Q37 23 9 24L-34 20Q-47 18 -48 -13Z','#53667a',steel,1.2)
    +p('M-44 -11Q-43 -21 -15 -21L48 -18L37 11Q29 21 10 20L-32 17Q-42 16 -44 -11Z',ink,dark,1)
    +repeat(6,i=>l('M'+(17+4*i)+' -11l-6 17','#53667a',2))
    +repeat(2,i=>at(i?6:-22,0,c(0,0,16,'#53667a',steel,.6)+c(0,0,13,ink,dark,.7)
      +c(0,0,10,'#153859',ice,1)+pulse(c(0,0,8,ice,'#e0faff',.6)+c(0,0,5,'#fff','#fff',.5))
      +l('M-7 -4Q-3 -10 4 -7','#efffff',1.4),i?.65:1))
    +g(l('M-38 6L-32 14L-8 16L0 12H24L40 -13',ice,2.6),'','ap-led')
    +l('M-39 -14Q-34 -20 -12 -19L43 -16','#fff',.8);
  const door=p('M-44 34L-47 -4L-20 -34H43L47 8L39 34Z')+p('M-37 -6L-16 -29H36V-6Z','#244863',ice)+l('M-44 1H44M-40 26H36')+pulse(r(15,6,17,4,orange,orange));
  const screen=r(-51,-33,102,66)+r(-45,-27,90,54,ink,ice);
  const dash=screen+repeat(2,i=>at(i?23:-23,0,c(0,0,18)+radial(12,l('M0 -15v3'))+g(l('M0 0L-10 -10',orange,3),'','ap-needle')+c(0,0,3,orange)));
  const vents=r(-51,-22,102,44)+repeat(5,i=>l('M-44 '+(i*8-16)+'h88',i===2?orange:steel,3));
  const seat=p('M-37 -30Q-20 -39 -15 -21L-5 12Q37 5 39 18V28H-19Q-28 26 -29 13Z')+r(-38,-45,22,14)+l('M-25 35H35M-22 -19L-12 17H27',orange,3);
  const handle=r(-46,-13,92,26,ink)+p('M-39 -3L-23 -9H37L39 5L-25 6Z','#728ba1')+l('M-28 0H29',orange,3);
  const glass=p('M-51 23L-37 -25Q0 -31 37 -25L51 23Q0 30 -51 23Z','#193a51',ice)+l('M-19 -15L-35 12M-8 -15L-23 12','#789fb5',3);
  const mirror=p('M-44 25L-32 4Q-51 -29 9 -26Q45 -23 45 1Q44 20 -14 15Z')+p('M-27 5Q-41 -20 6 -19Q37 -19 38 0Q34 12 -25 7Z','#344d64',ice)+l('M-25 12H29',orange,3);
  const roof=p('M-62 15L-28 -14Q0 -24 33 -15L62 15Z')+l('M-47 12L-24 -9H27L49 12',ice);
  const grille=r(-52,-20,104,40)+repeat(12,i=>l('M'+(i*8-44)+' -14v28','#8da4b7',3));
  const bumper=p('M-58 -15L-23 -9H23L58 -15L52 17H-52Z')+l('M-50 7H-36M36 7H50',orange,4)+r(-25,-3,50,14,ink);
  const bar=p('M-50 -12L-25 -7L46 -21L51 -10L-7 24H-20Z')+c(-43,-5,8)+c(44,-15,8)+c(-13,17,9,ink,orange);
  const battery=r(-47,-29,94,63)+r(-50,-29,100,10)+r(-37,-37,14,8)+r(23,-37,14,8,orange,orange)+pulse(p('M4 -11L-12 9H-1L-5 24L13 2H3Z',orange,orange))+l('M-36 0h12M24 0h12M30 -6V6');
  const plug=r(-27,-28,54,45)+repeat(5,i=>l('M'+(i*10-20)+' 18v14',orange,4))+l('M-17 -16H17M-17 -7H17');
  const roll=c(0,0,34)+radial(10,c(0,-25,5,ink,orange))+c(0,0,16,ink);
  const steering=g(c(0,0,39,'none',steel,8)+l('M-36 -8L0 0L36 -8M0 0V36',steel,8)+r(-15,-12,30,26)+c(0,0,6,ink,orange),'','ap-steer');
  const mat=p('M-34 -33H35L45 32H-45Z')+repeat(7,i=>l('M'+(i*9-27)+' -24v46','#667c91',3));
  const lock=c(0,0,26)+c(0,-5,7,orange,orange)+l('M0 0V13',orange,6);
  const bulb=c(0,-10,23,ink,ice)+r(-11,13,22,19)+pulse(l('M-6 11L-10 -13L0 -6L10 -13L6 11',orange,3))+l('M-15 19H15M-15 26H15');
  const wire=l('M-56 15C-15 15 -30 -20 3 -20S25 22 56 22',orange,5)+r(-60,4,18,22)+r(42,11,18,22);
  const parts=[
    [engine,p('M-2 -32H49V-13H28A35 35 0 1 1 -2 -32Z')+fan, l('M-34 -24H30Q60 -18 38 6L4 33Q-10 41 -23 23L-47 -5Q-55 -21 -34 -24Z',orange,5)+at(-33,-9,dial)+at(30,-9,dial)+at(-6,22,dial),l('M-28 -43V32M28 -43V32')+piston,engine,r(-35,-22,70,44)+fan,filter+l('M-56 -31V31M56 -31V31',steel,6),r(-8,-39,16,56)+r(-15,-16,30,18)+l('M0 18v12M0 30l-10 12M0 30l10 12',orange,3),r(-55,-32,110,64)+at(-23,0,gear)+at(24,0,gear,.84),rotor+radial(10,l('M0 -9v-12',orange,3))],
    [rotor+caliper,rotor,repeat(2,i=>at(i?20:-20,0,r(-11,-27,22,54,'#913e26',orange)+l('M-5 -18v36')))+r(-3,-38,6,76,steel),rotor+caliper,r(-40,-7,80,23)+r(-29,-32,45,24)+l('M-51 5H-39M39 5H53',orange,6),plug+repeat(4,i=>l('M'+(i*12-18)+' -28v-14',orange,4))],
    [door,door,bumper,l('M-55 -9Q0 -19 55 -9M-34 -10L-25 14M34 -10L25 14',orange,6),r(-59,-7,118,14)],
    [battery,battery,grille+dial,r(-39,-17,73,34)+r(-21,-32,50,15)+at(-34,0,dial),c(0,0,22)+pulse(c(0,0,31,'none',orange)),wire,plug],
    [wheel,wheel,wheel,spin(radial(5,c(0,-18,7,steel,orange))),wheel+c(0,0,22),r(-34,-14,68,28)+l('M0 -14v-22',orange,7)],
    [filter,r(-23,-34,46,68)+at(0,0,vanes,.49),filter,r(-21,-25,42,50)+l('M0 -39V-25M0 25V39',orange,6),filter],
    [beam+lamp,beam+lamp,p('M-46 -21H40L49 18H-27Z')+pulse(l('M-32 -10H27L35 8H-18','#ff583d',6)),bulb,beam+c(2,0,26,ink,ice)+pulse(c(2,0,17,ice))],
    [strut,strut,spring,bar,bar,spin(roll),l('M-54 -20V0Q-54 14 -38 14H38Q54 14 54 0V-20',orange,7)],
    [bumper,bumper,grille,grille+c(0,0,15,ink,orange),r(-44,-14,88,28,steel)+l('M-32 0H31',dark,5)],
    [roof,roof,bar,lock],
    [glass,glass,door,glass+l('M-38 -9H38M-40 2H40M-42 13H42',orange),glass+g(l('M-32 21L2 -9L21 -13',orange,4),'','ap-wipe')],
    [mirror,mirror,g(mirror,'scale(-1 1)'),mirror,mirror],
    [door,door,g(door,'scale(-1 1)'),handle,handle+at(25,0,lock,.4),r(-39,-35,78,70)+l('M-30 -26L30 26M30 -26L-30 26',orange,3)+dial],
    [roof,roof,glass+r(-26,-16,52,32,ink,orange),p('M-27 11L16 -24L26 11Z'),roof+l('M-37 -15H35',orange,4)],
    [door,p('M-49 26A49 49 0 0 1 49 26H36A36 36 0 0 0 -36 26Z'),r(-60,-8,120,16),l('M-59 0H59',orange,5),l('M-42 20A42 42 0 0 1 42 20',steel,9)],
    [glass+bumper,glass+bumper,bumper,l('M-48 7L-40 -7H47',orange,6),r(-44,-15,75,30)+c(31,0,16,ink),r(-34,-22,68,44)+c(0,0,17,ink,ice)+c(0,0,8),c(0,0,19)+pulse(c(0,0,29,'none',orange))],
    [steering,steering,steering+pulse(l('M-32 -7H-17M17 -7H32',orange,6)),steering+pulse(c(0,0,19,steel,orange)),g(r(-8,-39,16,78)+c(0,0,13),'rotate(40)'),repeat(2,i=>at(i?20:-20,0,l('M0 -32V-8',steel,6)+r(-13,-8,26,37)+l('M-6 0V21M6 0V21',orange,3)))],
    [dash,dash,dash,r(-46,-26,92,52)+handle,mirror],
    [screen+dial,screen+pulse(l('M-31 12L-7 -8L7 3L27 -16',ice,4)),screen+l('M-28 19L-12 -9L11 4L30 -18',orange,4),vents+at(-32,0,dial)+at(32,0,dial),at(-30,0,dial)+dial+at(30,0,dial),fan,vents],
    [handle,l('M-23 31H23M0 30V-12',steel,8)+c(0,-19,17)+l('M-8 -26V-12M8 -26V-12M0 -26V-12M-8 -19H8',orange),g(handle,'rotate(-22)'),r(-39,-23,78,46,dark,steel,16),vents,r(-26,-13,52,26,ink)+r(-19,-7,38,8,orange)],
    [seat,seat,g(seat,'scale(-1 1)'),r(-25,-18,50,31)+l('M-14 14V33M14 14V33',steel,5),seat,seat+pulse(l('M-10 20H27M-19 -16L-14 10',orange,4))],
    [door,door,handle,r(-27,-18,54,36)+l('M-14 6L-6 -6H13V6Z',orange,3),c(0,0,33)+pulse(c(0,0,22,ink,orange))+c(0,0,10)],
    [at(-26,0,seat,.72)+at(26,0,seat,.72),repeat(3,i=>at(i*38-38,0,r(-17,-26,34,52)+r(-11,-35,22,12)+r(-17,11,34,15))),g(r(-6,-44,12,88)+r(-11,7,22,21,orange),'rotate(36)'),l('M-18 20V-15H18V20',orange,7),bulb,roof],
    [mat,mat,r(-51,-22,102,44)+handle,mat+repeat(5,i=>l('M-35 '+(i*10-20)+'h70',steel)),wheel,l('M-26 -28H26M0 -28L34 0L0 28L-34 0ZM-27 28H27',steel,5)+l('M-45 0H45',orange,4),mat]
  ];
  window.partMotionDrawing=(group,item)=>'<svg class="ap-assembly" viewBox="-76 -52 152 104" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+parts[group][item]+'</svg>';
})();
