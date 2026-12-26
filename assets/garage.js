(()=>{
  const root=new URL('ocr/',document.currentScript.src).href;
  window.garageLabel=x=>{
    const paused=x.pausedUntil>Date.now()?'<p class="garage-note">Pushim deri më '+new Date(x.pausedUntil).toLocaleString('sq-XK')+'</p>':'';
    return paused+(Array.isArray(x.bundle?.parts)?'<p class="garage-note"><b>Paketë · Kurse '+fmt(x.bundle.regular-x.price)+'</b><br>'+safe(x.bundle.parts.join(' + '))+'</p>':'');
  };
  window.citySales=rows=>{
    if(!rows?.length)return '';
    const pins={prishtine:[174,115],mitrovice:[124,64],peje:[42,129],prizren:[100,221],gjakove:[51,186],ferizaj:[168,184],gjilan:[223,165],podujeve:[182,46],vushtrri:[143,85],suhareke:[117,190],lipjan:[164,145],drenas:[125,127],istog:[67,97],kline:[81,133],rahovec:[84,177],skenderaj:[103,98],decan:[35,151],kamenice:[250,142],kacanik:[177,217],malisheve:[108,160],viti:[208,193],fushekosove:[154,123]};
    let dots='',list='';
    rows.forEach((row,i)=>{
      const point=pins[normalize(row.name).replace(/[^a-z]/g,'')];
      if(point){
        const [x,y]=point;
        dots+='<circle cx="'+x+'" cy="'+y+'" r="'+(6+5*Math.sqrt(row.units/rows[0].units))+'" fill="#22766d"><title>'+safe(row.name)+' · '+row.units+'</title></circle><text x="'+x+'" y="'+(y+3)+'" text-anchor="middle" fill="white" font-size="9">'+(i+1)+'</text>';
      }
      list+='<article>'+ (i+1)+'. '+safe(row.name.charAt(0).toUpperCase()+row.name.slice(1))+' · '+row.units+' copë · '+fmt(row.total)+'</article>';
    });
    return '<small>Porosi të përfunduara · Vendndodhje të përafërta. Lista përfshin edhe qytetet jashtë hartës.</small><svg role="img" aria-label="Harta skematike e shitjeve" viewBox="0 0 290 270" style="display:block;width:100%;max-width:370px;height:auto;margin:auto"><path fill="#98bcb333" stroke="#82a49e" d="M15 126 42 94 72 83 92 43 124 12 155 52 191 20 224 74 219 98 277 140 249 185 201 207 174 249 143 224 123 260 82 224 35 197Z"/>'+dots+'</svg>'+list;
  };
  async function canvasFor(file,size){
    if(file.size>16000000)throw Error('Zgjidh foto deri në 16 MB.');
    const image=await createImageBitmap(file);
    const scale=Math.min(1,size/Math.max(image.width,image.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
    const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,0,0,canvas.width,canvas.height);image.close();return canvas;
  }
  window.garageInvoice=async file=>{
    if(!file)return '';
    const canvas=await canvasFor(file,1500);
    for(const quality of [.85,.7,.5]){
      const src=canvas.toDataURL('image/jpeg',quality);
      if(src.length<795000)return src;
    }
    throw Error('Provo një foto më të vogël të faturës.');
  };
  async function readCode(file){
    const canvas=await canvasFor(file,1900);
    if(window.BarcodeDetector){
      try{
        const code=(await new BarcodeDetector().detect(canvas))[0]?.rawValue;
        if(code&&/^[\w .-]{3,40}$/.test(code))return code;
      }catch{}
    }
    if(!window.Tesseract)await new Promise((resolve,reject)=>{
      const s=document.createElement('script');s.src=root+'tesseract.min.js';s.onload=resolve;s.onerror=reject;document.head.append(s);
    });
    const worker=await Tesseract.createWorker('eng',1,{workerPath:root+'worker.min.js',corePath:root+'core.wasm.js',langPath:root.slice(0,-1),workerBlobURL:false});
    try{
      await worker.setParameters({tessedit_pageseg_mode:'7',tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.- '});
      const {data}=await worker.recognize(canvas);
      return data.text.replace(/[^a-z0-9]/gi,'').slice(0,40).toUpperCase();
    }finally{await worker.terminate()}
  }
  document.getElementById('read-oem').onclick=e=>{
    e.preventDefault();
    const dialog=document.createElement('dialog');
    dialog.className='site-parts-dialog garage-scan';
    dialog.innerHTML='<div class="site-parts-dialog-head"><h2>Skano kodin OEM</h2><button aria-label="Mbyll">×</button></div><p>Fotografo vetëm rreshtin me kodin ose barkodin. Fotoja mbetet në pajisjen tënde.</p><input type="file" accept="image/*" aria-label="Foto e kodit"><p role="status"></p><form><label>Kontrollo ose shkruaj kodin<input required maxlength="40" name="code" placeholder="5Q0615301"></label><button class="primary">Kërko pjesën</button></form>';
    document.body.append(dialog);dialog.onclose=()=>dialog.remove();dialog.querySelector('button').onclick=()=>dialog.close();
    const file=dialog.querySelector('input'),form=dialog.querySelector('form'),status=dialog.querySelector('[role=status]');
    file.onchange=async()=>{
      if(!file.files.length)return;
      status.textContent='Po lexohet kodi…';file.disabled=true;
      try{
        const code=await readCode(file.files[0]);
        if(!code)throw Error();
        form.elements.code.value=code;status.textContent='Verifiko kodin para kërkimit.';
      }catch{status.textContent='Kodi nuk u lexua. Provo një foto më të afërt ose shkruaje vetë.'}
      finally{file.disabled=false}
    };
    form.onsubmit=event=>{
      event.preventDefault();dialog.close();
      document.getElementById('search-input').value=form.elements.code.value.trim();
      document.getElementById('search-form').requestSubmit();
    };
    dialog.showModal();
  };
})();
