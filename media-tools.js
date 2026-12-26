(() => {
  const {el,icon,tr}=window.apUI;
  const camera=icon('M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z');
  const photo=document.createElement('input'),button=document.createElement('button');
  photo.type='file';photo.accept='image/*';photo.hidden=true;
  button.type='button';button.id='ap-camera';button.innerHTML=camera;
  button.title=tr('Kërkim me foto','Search by photo');button.setAttribute('aria-label',button.title);
  el('search-input').after(button);document.body.append(photo);
  button.onclick=window.openPhotoSearch=()=>photo.click();
  const status=document.createElement('span');
  status.className='photo-progress';status.setAttribute('role','status');status.hidden=true;
  el('search-form').after(status);
  let model;
  async function vision(){
    if(!window.tf)await new Promise((ok,fail)=>{
      const script=document.createElement('script');
      script.onload=ok;script.onerror=fail;script.src='/assets/vision/tf.min.js';document.head.append(script);
    });
    if(!model){
      const base=await tf.loadLayersModel('/assets/vision/model.json');
      model=tf.model({inputs:base.inputs,outputs:base.getLayer('global_average_pooling2d_1').output});
    }
    return async(image,col=0,row=0,nx=1,ny=1)=>{
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=224;
      const ctx=canvas.getContext('2d'),w=image.width/nx,h=image.height/ny;
      ctx.fillStyle='#fff';ctx.fillRect(0,0,224,224);ctx.drawImage(image,col*w,row*h,w,h,0,0,224,224);
      const vector=tf.tidy(()=>{
        const input=tf.browser.fromPixels(canvas).toFloat().div(127.5).sub(1).expandDims(0);
        const out=model.predict(input).flatten();
        return out.div(out.norm().add(1e-8));
      });
      try{return await vector.data()}finally{vector.dispose()}
    };
  }
  const load=async src=>{const im=new Image();im.src=src;await im.decode();return im};
  // Local perceptual descriptor: luminance gradients, shape and colour by tile.
  function descriptor(im,col=0,row=0,cols=1,rows=1,crop=1,flip=false){
    const c=document.createElement('canvas');c.width=c.height=24;
    const ctx=c.getContext('2d'),w=im.width/cols,h=im.height/rows;
    ctx.fillStyle='#fff';ctx.fillRect(0,0,24,24);
    if(flip){ctx.translate(24,0);ctx.scale(-1,1)}
    ctx.drawImage(im,w*(col+(1-crop)/2),h*(row+(1-crop)/2),w*crop,h*crop,0,0,24,24);
    const pixels=ctx.getImageData(0,0,24,24).data;
    const luma=i=>(pixels[i]*.299+pixels[i+1]*.587+pixels[i+2]*.114);
    const out=[];
    for(let y=0;y<24;y+=4)for(let x=0;x<24;x+=4){
      let gx=0,gy=0,r=0,b=0,l=0;
      for(let j=y;j<y+4;j++)for(let i=x;i<x+4;i++){
        const p=4*(24*j+i),v=luma(p);
        if(i)gx+=Math.abs(luma(p-4)-v);
        if(j)gy+=Math.abs(luma(p-96)-v);
        r+=pixels[p]-v;b+=pixels[p+2]-v;l+=v;
      }
      out.push(gx,gy,r*.35,b*.35,l*.32);
    }
    const norm=Math.hypot(...out)||1;
    return out.map(v=>v/norm);
  }
  let searchVersion=0;
  function clear(){searchVersion++;window.photoMatches=null}
  addEventListener('ap:clear-filters',clear);
  el('search-input').addEventListener('input',clear,true);
  photo.onchange=async()=>{
    const file=photo.files[0];photo.value='';
    if(!file)return;
    if(file.size>8*1024*1024)return toast('Fotoja duhet të jetë deri në 8 MB.');
    const url=URL.createObjectURL(file),ticket=++searchVersion;
    button.disabled=true;button.textContent='…';
    status.hidden=false;status.textContent=tr('Po krahasoj foton në pajisjen tënde…','Comparing the photo on your device…');
    try{
      const input=await load(url),atlas=await load('assets/garage-parts.png');
      let embed,features;
      try{embed=await vision();features=await embed(input)}catch{toast('Po përdoret krahasimi bazë i fotove.')}
      const queries=[1,.78].flatMap(crop=>[false,true].map(flip=>descriptor(input,0,0,1,1,crop,flip)));
      const compare=data=>Math.min(...queries.map(query=>data.reduce((sum,v,i)=>sum+(v-query[i])**2,0)));
      const alternate=['brakes','alternator','mirror','engine','wheel','headlight'];
      const coords=[[1,0],[0,1],[2,1],[0,0],[2,0],[1,1]],results=[];
      for(const x of listings){
        if(ticket!==searchVersion)return;
        if(x.status==='sold'||!compatibleWithVehicle(x))continue;
        try{
          const index=Number(x.id.split('-')[1])-1;
          const tile=!x.email&&coords[index];
          const candidate=tile?atlas:x.photo?.startsWith('data:image/')?await load(x.photo):null;
          const data=candidate?descriptor(candidate,...(tile?[...tile,3,2]:[])):null;
          if(!data)continue;
          let distance=compare(data);
          if(tile){
            const references=['assets/part-'+alternate[index]+'.svg'];
            if(alternate[index]==='headlight')references.push('assets/headlights-photo.png','assets/headlights-only.svg');
            for(const src of references){
              try{distance=Math.min(distance,compare(descriptor(await load(src))))}catch{}
            }
          }
          if(x.spin&&Array.isArray(x.spinDescriptors)){
            for(const vector of x.spinDescriptors){
              if(Array.isArray(vector)&&vector.length===180&&vector.every(Number.isFinite))distance=Math.min(distance,compare(vector));
            }
          }
          if(features){
            let vector;
            try{vector=await embed(candidate,...(tile?[...tile,3,2]:[]))}catch{results.push([x.id,distance/(1+distance)]);continue}
            const cosine=vector.reduce((a,b,i)=>a+b*features[i],0);
            distance=.8*(1-cosine)+.2*distance/(1+distance);
          }
          results.push([x.id,distance]);
        }catch{}
      }
      if(ticket!==searchVersion)return;
      if(!results.length)return toast(vehicleFilter?tr('Nuk ka foto për këtë veturë. Ndrysho filtrin e veturës.','No photos for this car. Change the vehicle filter.'):tr('Nuk ka fotografi për krahasim.','No photos to compare.'));
      searchTerm='';el('search-input').value='';
      window.photoMatches=new Map(results.sort((a,b)=>a[1]-b[1]).slice(0,12));
      el('sort-button').value='recent';renderListings();showListingResults();
      toast('Renditur sipas fotos. Verifiko përputhjen me shitësin.');
    }catch{toast('Fotoja nuk u lexua. Provo JPG ose PNG.')}
    finally{status.hidden=true;URL.revokeObjectURL(url);button.disabled=false;button.innerHTML=camera}
  };
  if(location.protocol==='file:')return;
  async function api(route,body){
    const res=await fetch('/api/media-tools/'+route,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
    const data=await res.json();
    if(!res.ok)throw Error(({frames:'Zgjidh 4–16 foto katrore.',media:'Kontrollo formatin, madhësinë dhe kohëzgjatjen e skedarit.',language:'Mesazhi përmban fjalë fyese.',rate:'Ke arritur kufirin. Provo më vonë.',blocked:'Llogaria është bllokuar përkohësisht.'})[data.error]||'Nuk u krye veprimi. Kontrollo lidhjen dhe llogarinë.');
    return data;
  }
  async function jpeg(file,square){
    if(!file.type.startsWith('image/')||file.size>8388608)throw Error('Zgjidh foto deri në 8 MB.');
    const src=URL.createObjectURL(file);
    try{
      const im=await load(src),side=Math.max(im.width,im.height),scale=Math.min(1,800/side);
      if(square&&im.width!==im.height)throw Error('Çdo foto 360° duhet të jetë katrore (4:4).');
      const c=document.createElement('canvas');c.width=Math.round(im.width*scale);c.height=Math.round(im.height*scale);
      c.getContext('2d').drawImage(im,0,0,c.width,c.height);
      return c.toDataURL('image/jpeg',.8);
    }finally{URL.revokeObjectURL(src)}
  }
  el('listing-form').querySelector('.photo-field').insertAdjacentHTML('afterend','<label class="full-field photo-field">Pamja 360° (opsionale)<input id="ap-frames" type="file" multiple accept="image/*"><small>4–16 foto katrore rreth pjesës. Emërtoji 01, 02, 03… sipas këndit.</small></label><label class="ap-check full-field" hidden><input type="checkbox" id="ap-clear-spin"> Hiq pamjen 360°</label>');
  new MutationObserver(()=>{
    if(!el('listing-modal').classList.contains('open'))return;
    el('ap-clear-spin').parentElement.hidden=!listings.find(x=>x.id===editingListingId)?.spin;
  }).observe(el('listing-modal'),{attributes:true,attributeFilter:['class']});
  window.prepareSpin=async updated=>{
    const files=[...el('ap-frames').files].sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
    if(el('ap-clear-spin').checked){delete updated.spin;delete updated.spinDescriptors}
    if(!files.length)return;
    if(files.length<4||files.length>16)throw Error('Ngarko 4–16 fotografi katrore për pamjen 360°.');
    const frames=[];
    for(const file of files)frames.push(await jpeg(file,true));
    updated.spin=(await api('spin',{listingId:updated.id,frames})).id;
    updated.spinDescriptors=[];
    for(const frame of frames){
      const vector=descriptor(await load(frame));
      updated.spinDescriptors.push(vector.map(v=>Number(v.toFixed(4))));
    }
    updated.photo ||= frames[0];
  };
  const detail=window.openDetail;
  window.openDetail=function(id){
    detail(id);
    const item=listings.find(x=>x.id===id),box=document.querySelector('#detail-content .detail-photo');
    if(!item?.spin||!box)return;
    const spin=document.createElement('button');spin.type='button';spin.className='ap-spin';spin.textContent='↻ 360°';
    box.append(spin);
    spin.onclick=async()=>{
      spin.disabled=true;
      try{
        const {frames}=await api('spin?id='+encodeURIComponent(item.spin));
        const viewer=document.createElement('dialog');viewer.className='ap-panel ap-viewer';
        viewer.innerHTML='<header><h2>'+safe(item.title)+'</h2><button aria-label="Mbyll">×</button></header><img alt="Pamje 360°"><input type="range" aria-label="Këndi" min="0" value="0" max="'+(frames.length-1)+'"><small>Rrëshqit mbi foto për ta rrotulluar pjesën</small>';
        document.body.append(viewer);
        const img=viewer.querySelector('img'),range=viewer.querySelector('input');
        range.oninput=()=>img.src=frames[range.value];range.oninput();
        let start,base;
        img.draggable=false;
        img.onpointerdown=e=>{start=e.clientX;base=+range.value;img.setPointerCapture(e.pointerId)};
        img.onpointermove=e=>{if(img.hasPointerCapture(e.pointerId)){range.value=((base+Math.round((e.clientX-start)/img.width*frames.length))%frames.length+frames.length)%frames.length;range.oninput()}};
        viewer.querySelector('button').onclick=()=>viewer.close();viewer.onclose=()=>viewer.remove();viewer.showModal();
      }catch(e){toast(e.message)}finally{spin.disabled=false}
    };
  };
  const form=el('chat-form'),field=form.elements.message,box=el('chat-messages');
  field.required=false;
  document.querySelectorAll('.chat-demo-note').forEach(n=>n.hidden=true);
  form.insertAdjacentHTML('beforebegin','<div class="ap-attachments"><label>＋ Foto / video / audio<input type="file" hidden accept="image/*,video/mp4,video/quicktime,video/webm,audio/webm,audio/mp4,audio/ogg"></label><button type="button">Mikrofoni</button><button type="button" hidden>Hiq</button><small role="status"></small></div>');
  const tools=form.previousElementSibling,file=tools.querySelector('input'),[mic,remove]=tools.querySelectorAll('button'),info=tools.querySelector('small');
  let thread,version=0,attachment,recorder,timer,poll,latest;
  function attach(blob){
    attachment=blob;remove.hidden=!blob;
    info.textContent=blob?(blob.name||'Mesazh zanor'):'Video deri 15 s · Audio/video deri 3 MB';
  }
  function stop(){
    if(recorder?.state==='recording')recorder.stop();
    clearTimeout(timer);clearTimeout(poll);
  }
  const modal=el('chat-modal');
  new MutationObserver(()=>{if(!modal.classList.contains('open')){version++;stop();attach(null);thread=null}}).observe(modal,{attributes:true,attributeFilter:['class']});
  remove.onclick=()=>attach(null);
  file.onchange=()=>{attach(file.files[0]);file.value=''};
  mic.hidden=!window.MediaRecorder||!navigator.mediaDevices?.getUserMedia;
  mic.onclick=async()=>{
    if(recorder?.state==='recording'){recorder.stop();return}
    const ticket=version;
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(ticket!==version){stream.getTracks().forEach(t=>t.stop());return}
      const chunks=[];
      try{recorder=new MediaRecorder(stream)}catch(e){stream.getTracks().forEach(t=>t.stop());throw e}
      const recording=recorder;
      recording.ondataavailable=e=>chunks.push(e.data);
      recording.onstop=()=>{
        stream.getTracks().forEach(t=>t.stop());
        if(ticket===version)attach(new Blob(chunks,{type:recording.mimeType.split(';')[0]}));
        mic.textContent='Mikrofoni';clearTimeout(timer);
      };
      try{recording.start()}catch(e){stream.getTracks().forEach(t=>t.stop());throw e}mic.textContent='Ndalo incizimin';timer=setTimeout(()=>{if(recording.state==='recording')recording.stop()},60000);
    }catch{info.textContent='Lejo mikrofonin për mesazh zanor.'}
  };
  function append(messages){
    for(const m of messages){
      if(box.querySelector('[data-message="'+CSS.escape(m.id)+'"]'))continue;
      latest=m.id;
      const row=document.createElement('div');row.dataset.message=m.id;
      row.className='chat-bubble'+(m.senderEmail===currentUser()?.email?' mine':'');
      if(m.kind){
        const media=document.createElement(m.kind==='image'?'img':m.kind);
        media.controls=true;media.preload='metadata';
        media.src='/api/media-tools/asset?id='+encodeURIComponent(thread.id)+'&message='+encodeURIComponent(m.id);
        row.append(media);
      }
      row.insertAdjacentHTML('beforeend','<p>'+safe(m.text)+'</p><small>'+new Date(m.created).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+'</small>');
      if(m.senderEmail!==currentUser()?.email&&window.messageReportButton)row.append(window.messageReportButton('chat',thread.id,m.id));
      box.append(row);
    }
    if(messages.length)box.scrollTop=box.scrollHeight;
  }
  async function refresh(ticket){
    if(ticket!==version||!modal.classList.contains('open'))return;
    if(thread?.id&&!document.hidden){
      try{
        const result=await api('messages?id='+encodeURIComponent(thread.id)+'&after='+encodeURIComponent(latest||''));
        if(ticket===version)append(result.messages);
      }catch{}
    }
    if(ticket===version)poll=setTimeout(()=>refresh(ticket),4500);
  }
  window.openMediaChat=async(id,sellerEmail,context)=>{
    stop();const ticket=++version;
    try{
      const data=await api('thread',{id,sellerEmail,context});
      if(ticket!==version)return;
      thread=data.thread;latest=null;attach(null);field.value='';
      el('chat-title').textContent=thread.name;el('chat-subtitle').textContent=thread.listingTitle;
      box.replaceChildren();showModal('chat-modal');append(data.messages);
      poll=setTimeout(()=>refresh(ticket),4500);
    }catch(e){toast(e.message)}
  };
  window.showMediaInbox=async()=>{
    closeModals();el('account-menu').hidden=true;
    try{
      const email=currentUser()?.email;
      const {threads}=await api('threads');
      if(currentUser()?.email!==email)return;
      const list=el('chat-inbox-list');
      list.innerHTML=threads.sort((a,b)=>b.latest.created-a.latest.created).map(t=>`<button class="chat-inbox-item" data-thread="${safe(t.id)}"><span class="chat-inbox-avatar">${safe(t.name.slice(0,1))}</span><span class="chat-inbox-copy"><b>${safe(t.name)}</b><small>${safe(t.listingTitle)}</small><em>${safe(t.latest.text||({image:'Foto',audio:'Mesazh zanor',video:'Video'})[t.latest.kind])}</em></span><span>→</span></button>`).join('')||'<p class="chat-empty">Ende nuk ke biseda.</p>';
      const archived=chats.filter(t=>(t.buyerEmail===email||t.sellerEmail===email)&&t.messages?.length);
      if(archived.length){
        const details=document.createElement('details');
        details.className='ap-archive';
        details.innerHTML='<summary>Arkivi i bisedave të mëparshme</summary>';
        for(const t of archived){
          const archive=document.createElement('details');
          const peer=t.buyerEmail===email?t.sellerEmail:t.buyerEmail;
          archive.innerHTML='<summary>'+safe(t.listingTitle)+' · '+safe(peer)+'</summary>'+t.messages.map(m=>'<p><b>'+safe(m.senderEmail===email?'Unë':peer)+'</b> '+safe(m.text)+'</p>').join('');
          const resume=document.createElement('button');resume.textContent='Vazhdo bisedën';resume.type='button';
          resume.onclick=()=>window.openMediaChat('',peer,'seller:'+peer);
          archive.append(resume);details.append(archive);
        }
        list.append(details);
      }
      list.onclick=e=>{const b=e.target.closest('[data-thread]');if(b)window.openMediaChat(b.dataset.thread)};
      showModal('chat-inbox-modal');
    }catch(e){toast(e.message)}
  };
  form.addEventListener('submit',async e=>{
    e.preventDefault();e.stopImmediatePropagation();
    const text=field.value.trim(),submit=form.querySelector('button'),ticket=version;
    if(!thread||submit.disabled||(!text&&!attachment))return;
    if(containsProfanity(text))return recordProfanityStrike(currentUser());
    if(blockRemaining(currentUser()))return toast(blockNotice(currentUser()));
    submit.disabled=true;
    try{
      let data;
      if(attachment){
        if(attachment.type.startsWith('image/'))data=await jpeg(attachment,false);
        else{
          if(attachment.size>3145728)throw Error('Skedari është mbi 3 MB.');
          data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Skedari nuk u lexua.'));reader.readAsDataURL(attachment)});
        }
      }
      if(ticket!==version)return;
      const result=await api('message',{id:thread.id,sellerEmail:thread.sellerEmail,context:thread.context,text,data});
      if(ticket!==version)return;
      thread=result.thread;append([result.message]);field.value='';attach(null);
    }catch(e){info.textContent=e.message}finally{submit.disabled=false}
  },true);
  let lastUser=currentUser()?.email;
  addEventListener('autopjese:account-change',()=>{if(lastUser===currentUser()?.email)return;lastUser=currentUser()?.email;version++;stop();if(modal.classList.contains('open')||el('chat-inbox-modal').classList.contains('open'))closeModals()});
})();
