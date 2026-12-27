(() => {
  const form=document.getElementById('listing-form'), input=form.elements.photo;
  const tr=(sq,en)=>window.getSiteLanguage?.()==='en'?en:sq;
  const preview=document.createElement('div');
  preview.className='full-field ap-crop-preview';
  preview.hidden=true;
  preview.innerHTML='<img alt=""><button type="button" data-edit></button><button type="button" data-clear></button>';
  input.closest('label').after(preview);
  const dialog=document.createElement('dialog');
  dialog.id='ap-photo-crop';
  dialog.setAttribute('aria-labelledby','crop-heading');
  dialog.innerHTML=`<header><h2 id="crop-heading"></h2><strong>1 : 1</strong></header>
    <p id="crop-guide"></p>
    <div class="crop-stage"><canvas width="1000" height="1000" tabindex="0" aria-describedby="crop-guide"></canvas></div>
    <div class="crop-controls"><button type="button" data-minus>−</button><input type="range" min="100" max="400" step="1" value="100"><button type="button" data-plus>+</button><output>100%</output></div>
    <footer><button type="button" data-cancel></button><button type="button" data-apply></button></footer>`;
  document.body.append(dialog);
  const find=selector=>dialog.querySelector(selector);
  const canvas=find('canvas'),ctx=canvas.getContext('2d'),slider=find('input');
  const error=document.getElementById('listing-error');
  let source,selected,accepted,drag,version=0,loading=false;
  let x,y,side;
  const clamp=(value,max)=>Math.max(0,Math.min(value,max));
  function draw(){
    side=Math.min(source.naturalWidth,source.naturalHeight)*100/Number(slider.value);
    x=clamp(x,source.naturalWidth-side);
    y=clamp(y,source.naturalHeight-side);
    ctx.fillStyle='#f3f4f2';ctx.fillRect(0,0,1000,1000);
    ctx.drawImage(source,x,y,side,side,0,0,1000,1000);
    find('output').value=slider.value+'%';
    find('[data-minus]').disabled=slider.value==='100';
    find('[data-plus]').disabled=slider.value==='400';
  }
  function zoom(){
    const next=Math.min(source.naturalWidth,source.naturalHeight)*100/Number(slider.value);
    x+=(side-next)/2;y+=(side-next)/2;draw();
  }
  slider.oninput=zoom;
  for(const [name,direction] of [['minus',-1],['plus',1]]){
    find('[data-'+name+']').onclick=()=>{slider.value=Number(slider.value)+direction*10;zoom()};
  }
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,left:e.clientX,top:e.clientY,x,y};
  };
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const scale=side/canvas.getBoundingClientRect().width;
    x=drag.x-(e.clientX-drag.left)*scale;y=drag.y-(e.clientY-drag.top)*scale;draw();
  };
  canvas.onlostpointercapture=()=>{drag=null};
  canvas.onkeydown=e=>{
    const delta={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
    if(!delta)return;
    e.preventDefault();x+=delta[0]*side/50;y+=delta[1]*side/50;draw();
  };
  function reset(){
    version++;loading=false;accepted=null;selected=null;source=null;drag=null;
    input.value='';preview.hidden=true;preview.querySelector('img').removeAttribute('src');
    if(dialog.open)dialog.close();
    ctx.clearRect(0,0,1000,1000);
  }
  function accept(){
    accepted={x,y,zoom:slider.value,url:canvas.toDataURL('image/jpeg',.82)};
    preview.querySelector('img').src=accepted.url;
    preview.querySelector('[data-edit]').textContent=tr('Rregullo prerjen','Adjust crop');
    preview.querySelector('[data-clear]').textContent=tr('Hiq foton','Remove photo');
    preview.hidden=false;
    if(dialog.open)dialog.close();
  }
  function open(){
    find('h2').textContent=tr('Përshtat foton','Crop photo');
    find('p').textContent=tr('Lëvize foton me gisht, maus ose shigjeta. Zmadhoje për të zgjedhur çfarë do të duket.','Drag the photo or use the arrow keys. Zoom to frame your product.');
    canvas.setAttribute('aria-label',tr('Pozicioni i fotos','Photo position'));
    slider.setAttribute('aria-label',tr('Zmadhimi','Zoom'));
    find('[data-minus]').ariaLabel=tr('Zvogëlo','Zoom out');
    find('[data-plus]').ariaLabel=tr('Zmadho','Zoom in');
    find('[data-apply]').textContent=tr('Përdor foton','Use photo');
    find('[data-cancel]').textContent=tr('Anulo','Cancel');
    if(accepted){x=accepted.x;y=accepted.y;slider.value=accepted.zoom}
    draw();dialog.showModal();
  }
  function cancel(){if(accepted)dialog.close();else reset()}
  dialog.oncancel=e=>{e.preventDefault();cancel()};
  dialog.addEventListener('keydown',e=>{if(e.key==='Escape')e.stopPropagation()});
  find('[data-cancel]').onclick=cancel;
  find('[data-apply]').onclick=accept;
  preview.querySelector('[data-edit]').onclick=open;
  preview.querySelector('[data-clear]').onclick=reset;
  form.addEventListener('reset',reset);
  input.addEventListener('change',async()=>{
    const file=input.files[0],ticket=++version;
    accepted=null;source=null;preview.hidden=true;error.textContent='';
    if(!file){reset();return}
    if(!file.type.startsWith('image/')||file.size>8*1024*1024){
      reset();error.textContent=tr('Zgjidh një fotografi deri në 8 MB.','Choose a photo up to 8 MB.');return;
    }
    selected=file;loading=true;
    const url=URL.createObjectURL(file),image=new Image();
    try{
      image.src=url;await image.decode();
      if(ticket!==version)return;
      source=image;loading=false;
      slider.value=100;
      x=Math.max(0,(image.naturalWidth-image.naturalHeight)/2);
      y=Math.max(0,(image.naturalHeight-image.naturalWidth)/2);
      if(image.naturalWidth===image.naturalHeight){draw();accept()}else open();
    }catch{
      if(ticket===version){reset();error.textContent=tr('Fotografia nuk mund të hapet.','Could not open photo.')}
    }finally{URL.revokeObjectURL(url)}
  });
  form.addEventListener('submit',e=>{
    if(loading||dialog.open){e.preventDefault();e.stopImmediatePropagation();error.textContent=tr('Prit derisa të përfundojë përpunimi i fotos.','Wait for the photo to finish processing.')}
  },true);
  window.croppedListingPhoto=()=>selected&&selected===input.files[0]?accepted?.url:null;
})();
