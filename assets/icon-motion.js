// Delegate to the icons themselves so new posts, menus and dialogs work as well.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!Element.prototype.animate) return;
  const controls = 'button,a,summary,[role="button"],[role="menuitemradio"],.ap-categories a,#search-form,.site-story-bubble';
  const icons = [
    'svg:not(:root,.map-lines,.car-illustration,.ap-assembly,.touch-regions)', '#theme-icon', '.ap-glyph', '.line-icon', '.account-premium-icon',
    '.account-menu-avatar', '.assistant-avatar', '.ai-assistant-avatar', '.verification-icon',
    '.promo-icon', '.how-icon', '.device-icon', '.nearby-result-icon', '.location-modal-icon',
    '.insights-icon', '.trust-icon', '.wanted-request-icon', '.seller-avatar', '.chat-inbox-avatar',
    '.chat-inbox-arrow', '.seller-alert-arrow', '.legend-arrow', '.nearby-pin', '.delivery-mode-icon',
    '.ap-categories .ap-part', '.site-story-bubble img', '.site-story-bubble .ap-part',
    '.account-menu button > b:last-child', '.site-discover-intro a span', '.modal-close',
    '.ap-frames button', '.seller-rating-stars button', '.site-rating-stars button'
  ].join(',');
  const running = new Map();
  const beats = {
    bell: ['rotate(0deg)','rotate(20deg)','rotate(-16deg)','rotate(11deg)','rotate(-6deg)','rotate(0deg)'],
    heart: ['scale(1)','scale(1.26)','scale(.98)','scale(1.15)','scale(1)'],
    turn: ['rotate(0deg)','rotate(100deg)','rotate(180deg)'],
    wheel: ['rotate(0deg)','rotate(26deg)','rotate(-5deg)','rotate(0deg)'],
    gear: ['rotate(0deg)','rotate(48deg)','rotate(-8deg)','rotate(0deg)'],
    lift: ['translateY(0)','translateY(-4px)','translateY(1px)','translateY(0)'],
    cart: ['translateX(0)','translateX(-2px) rotate(-8deg)','translateX(4px) rotate(4deg)','translateX(0)'],
    arrow: ['translateX(0)','translateX(4px)','translateX(0)'],
    back: ['translateX(0)','translateX(-4px)','translateX(0)'],
    diagonal: ['translate(0,0)','translate(2px,-3px)','translate(0,0)'],
    lens: ['scale(1)','translate(-2px,-2px) scale(1.17)','translate(1px,1px) scale(.96)','scale(1)'],
    shutter: ['scale(1)','scale(.86)','scale(1.17)','scale(1)'],
    chat: ['rotate(0deg)','rotate(-10deg) scale(1.13)','rotate(7deg)','rotate(0deg)'],
    close: ['rotate(0deg)','rotate(90deg)'],
    tap: ['scale(1)','scale(.8)','scale(1.16)','scale(1)'],
    pop: ['scale(1)','scale(1.16)','scale(.97)','scale(1)'],
    enter: ['translateY(3px) scale(.88)','translateY(-1px) scale(1.04)','translateY(0) scale(1)']
  };
  function effect(node, control) {
    const id = control.id;
    if(node.matches('.chat-inbox-arrow,.seller-alert-arrow,.legend-arrow,.account-menu b'))return 'arrow';
    if(node.closest('.account-chevron'))return 'lift';
    if(node.closest('.ap-sponsor,.site-discover-intro'))return 'diagonal';
    if(control.matches('.listing-fav,.seller-rating-stars button,.site-rating-stars button'))return 'heart';
    if(control.matches('.modal-close,[data-close],.site-parts-dialog-head button,.ap-panel header button'))return 'close';
    if(control.matches('[data-direction="-1"],#chat-back'))return 'back';
    if(control.matches('[data-direction="1"],#search-form [type=submit]'))return 'arrow';
    if(control.matches('#publish-button,#hero-publish,#ap-mobile button:nth-child(3),#account-menu-publish'))return 'close';
    if(control.matches('#site-notifications-header,#account-menu-seller-alerts,[class*="bell"]'))return 'bell';
    if(control.matches('#cart-button,#account-menu-orders,#ap-mobile button:last-child,.purchase-start')||node.closest('.delivery-mode-icon'))return 'cart';
    if(control.matches('#assistant-launcher,#search-ai-button,#account-menu-chats,#ap-mobile button:nth-child(4),[class*="chat"]'))return 'chat';
    if(control.matches('#search-form,#ap-mobile button:nth-child(2)'))return 'lens';
    if(id==='ap-camera')return 'shutter';
    if(id==='theme-trigger')return 'turn';
    if(id==='account-menu-settings'||id==='language-toggle')return 'gear';
    if(node.matches('[data-art="wheel"]')||/Goma|Fellne/.test(control.dataset.filter||''))return 'wheel';
    if(node.matches('[data-art="brakes"],[data-art="alternator"]'))return 'gear';
    if(control.matches('.ap-categories a,.filter-chip,.site-story-bubble,#account-button,#menu-toggle,.ap-quick a,.brand,#site-servicebook-header'))return 'lift';
    return 'pop';
  }
  function play(node, name, delay=0) {
    if(reduced.matches||!node.isConnected||!node.getClientRects().length)return;
    running.get(node)?.cancel();
    const frames = beats[name].map(transform=>({transform}));
    const motion=node.animate(frames,{duration:name==='bell'?570:name==='tap'?300:410,
      easing:'cubic-bezier(.26,.65,.35,1)',delay,composite:'add'});
    running.set(node,motion);
    const done=()=>{if(running.get(node)===motion)running.delete(node)};
    motion.onfinish=motion.oncancel=done;
  }
  function targets(control) {
    // Never animate an icon twice when its wrapper also matches.
    if(control.matches('#search-form'))return [...control.querySelectorAll(':scope > svg')];
    if(control.matches(icons))return [control];
    const found=[...control.querySelectorAll(icons)].filter(n=>n.closest(controls)===control);
    return found.filter(n=>!found.some(parent=>parent!==n&&parent.contains(n)));
  }
  function pulse(event){
    if(reduced.matches||!(event.target instanceof Element))return;
    const direct=event.target.closest(icons);
    const control=event.target.closest(controls) || direct;
    if(!control||control.matches(':disabled,[aria-disabled=true]'))return;
    if(event.type==='pointerover'){
      if(event.pointerType==='touch'||(event.relatedTarget instanceof Node&&control.contains(event.relatedTarget)))return;
    }
    if(event.type==='focusin'&&!event.target.matches(':focus-visible'))return;
    for(const node of targets(control)){
      const kind=effect(node,control);
      play(node,event.type==='pointerdown'&&kind==='pop'?'tap':kind);
    }
  }
  for(const type of ['pointerover','pointerdown','focusin'])document.addEventListener(type,pulse,{capture:true,passive:true});
  document.addEventListener('click',e=>{if(e.detail===0)pulse(e)},true);
  reduced.addEventListener('change',()=>{if(reduced.matches)for(const a of running.values())a.cancel()});

  // Isolate text glyphs without disturbing their labels or the accessible button names.
  const glyph=/^(?:[＋+−×✕✦★☆⚙↗↙→←↑↓↻⇄◷▤▦✉€⌕◐☀☾🛒☰✓♡♥🔔]|[\u{1F300}-\u{1FAFF}])\uFE0F?$/u;
  const seen=new WeakSet();
  const observer=new IntersectionObserver(entries=>{
    let index=0;
    for(const entry of entries){
      const node=entry.target;
      if(!entry.isIntersecting)continue;
      observer.unobserve(node);
      if(!running.has(node))play(node,'enter',Math.min(index++*38,190));
    }
  });
  function register(root){
    if(!(root instanceof Element))return;
    const glyphControls='button:not(.modal-close),a,.theme-options [role="menuitemradio"]';
    const buttons=[...root.querySelectorAll(glyphControls)];
    if(root.matches(glyphControls))buttons.push(root);
    for(const button of buttons){
      if(button.closest('.ap-glyph')||button.matches('.ap-frames button'))continue;
      for(const n of [...button.childNodes]){
        if(n.nodeType!==Node.TEXT_NODE)continue;
        const value=n.textContent.trim();
        const part=value.split(/\s+/)[0];
        if(!glyph.test(part))continue;
        const mark=document.createElement('i');
        mark.className='ap-glyph';mark.textContent=part;
        const start=n.textContent.indexOf(part);
        n.replaceWith(n.textContent.slice(0,start),mark,n.textContent.slice(start+part.length));
      }
    }
    const nodes=[...root.querySelectorAll(icons)];
    if(root.matches(icons))nodes.push(root);
    for(const n of nodes){
      if(seen.has(n)||n.closest('defs,filter,.page-loader,.ap-fly,[hidden] svg defs')||n.parentElement?.closest(icons))continue;
      seen.add(n);observer.observe(n);
    }
  }
  register(document.body);
  new MutationObserver(records=>{
    const roots=new Set();
    for(const record of records)for(const n of record.addedNodes){
      if(n.nodeType===1&&n.isConnected)roots.add(n);
      else if(n.nodeType===3&&n.textContent.trim()&&record.target.matches?.('button,a'))roots.add(record.target);
    }
    for(const root of roots)register(root);
  }).observe(document.body,{childList:true,subtree:true});
})();
