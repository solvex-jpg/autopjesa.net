(() => {
  const byId = id => document.getElementById(id);
  const find = selector => document.querySelector(selector);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const icon = path => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
  const nav = byId('ap-nav');
  const menu = byId('menu-toggle');
  menu.innerHTML = icon('M3 6h18M3 12h18M3 18h18');
  menu.setAttribute('aria-controls', nav.id);
  function toggleMenu(open) {
    nav.classList.toggle('mobile-open',open);
    menu.setAttribute('aria-expanded',String(open));
    menu.setAttribute('aria-label',open ? 'Mbyll menunë' : 'Hap menunë');
    if (open) {
      byId('account-menu').hidden = true;
      byId('account-button').setAttribute('aria-expanded','false');
    }
  }
  toggleMenu(false);
  menu.onclick = () => toggleMenu(!nav.classList.contains('mobile-open'));
  document.addEventListener('click',event => {
    if (!menu.contains(event.target) && (!nav.contains(event.target) || event.target.closest('a,#hero-publish'))) toggleMenu(false);
  });
  document.addEventListener('keydown',event => {
    if (event.key === 'Escape' && nav.classList.contains('mobile-open')) {
      toggleMenu(false);
      menu.focus();
    }
  });
  const utilities = document.createElement('div');
  utilities.className = 'ap-utilities';
  const actions = find('.nav-actions');
  utilities.append(find('.theme-control'),byId('language-toggle'),byId('site-servicebook-header'));
  const compact = matchMedia('(max-width: 760px)');
  function moveTools() {
    toggleMenu(false);
    if (compact.matches) nav.append(utilities);
    else actions.prepend(utilities);
  }
  moveTools();
  compact.addEventListener('change',moveTools);
  find('.account-chevron').innerHTML = icon('m6 9 6 6 6-6');
  byId('publish-button').setAttribute('aria-label','Publiko pjesë');
  byId('account-button').setAttribute('aria-label','Llogaria ime');
  byId('account-button').querySelector('.line-icon').setAttribute('aria-hidden','true');
  byId('publish-button').querySelector('span').innerHTML = icon('M5 12h14M12 5v14');
  byId('assistant-launcher').querySelector('.assistant-launcher-icon').innerHTML = icon('M20 15a3 3 0 0 1-3 3H9l-5 3V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3ZM8 9h8m-8 4h5');
  const catalog = byId('njoftimet');
  const filters = find('.parts-step');
  const other = [byId('afer-meje'),byId('wanted-board'),find('.promoted-business')];
  catalog.append(...other.filter(Boolean));
  find('.promoted-business').id = 'auto-pjesa';
  const extraFilters = document.createElement('div');
  extraFilters.className = 'ap-refine';
  extraFilters.append(byId('condition-filter'),byId('price-range-filter'),byId('stock-filter'));
  filters.querySelector('.filters').after(extraFilters);
  const saved = filters.querySelector('.search-watch-tools');
  if (saved) extraFilters.append(saved);
  const gallery = find('.hero');
  const picture = gallery.querySelector('.ap-cover-image');
  const dots = gallery.querySelector('.ap-frames');
  const pause = gallery.querySelector('[data-pause]');
  const slides = gallery.querySelector('.ap-slides');
  const positions = [
    ['Turbo',1,50,50], ['Frenat',1.36,52,54], ['Alternatori',1.63,11,74],
    ['Fellnet',1.37,56,0], ['Motori',1.41,100,23], ['Ndriçimi',1.5,95,91]
  ];
  let selected = 0, timer, visible = true, paused = motion.matches, hovering = false;
  const markers = positions.map(([label], index) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('aria-label',label);
    dot.onclick = () => show(index);
    dots.append(dot);
    return dot;
  });
  function schedule() {
    clearTimeout(timer);
    if (!visible || paused || document.hidden || hovering) return;
    timer = setTimeout(()=>show(selected+1),6000);
  }
  function show(index) {
    selected = (index + positions.length) % positions.length;
    gallery.dataset.turbo = String(selected === 0);
    const [, scale, x, y] = positions[selected];
    picture.style.transform = 'translate(' + (1-scale)*x + '%, ' + (1-scale)*y + '%) scale(' + scale + ')';
    markers.forEach((marker,position) => marker.setAttribute('aria-current',String(position === selected)));
    schedule();
  }
  function togglePause(value) {
    paused = value;
    pause.innerHTML = paused ? icon('m8 5 11 7-11 7Z') : icon('M9 6v12m6-12v12');
    pause.setAttribute('aria-label',paused ? 'Vazhdo lëvizjen' : 'Ndalo lëvizjen');
    pause.setAttribute('aria-pressed',String(paused));
    schedule();
  }
  pause.onclick = () => togglePause(!paused);
  gallery.querySelectorAll('[data-direction]').forEach(control => {
    control.onclick = () => show(selected + Number(control.dataset.direction));
  });
  let start;
  gallery.addEventListener('touchstart',event => {
    start = event.target.closest('a,button,input') || event.touches.length !== 1 ? null : event.touches[0];
  },{passive:true});
  gallery.addEventListener('touchend',event => {
    if (!start) return;
    const end = event.changedTouches[0], distance = start.clientX - end.clientX;
    if (Math.abs(distance)>48 && Math.abs(distance)>Math.abs(start.clientY-end.clientY)*1.5) show(selected + Math.sign(distance));
    start = null;
  },{passive:true});
  slides.addEventListener('mouseenter',()=>{hovering=true;schedule();});
  slides.addEventListener('mouseleave',()=>{hovering=false;schedule();});
  slides.addEventListener('keydown',event=>{
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    show(selected + (event.key === 'ArrowRight' ? 1 : -1));
    markers[selected].focus({preventScroll:true});
  });
  gallery.addEventListener('touchcancel',()=>{start=null;});
  document.addEventListener('visibilitychange',schedule);
  motion.addEventListener('change',()=>{togglePause(motion.matches);show(0);});
  new IntersectionObserver(([section]) => {
    visible = section.isIntersecting;
    byId('assistant-launcher').classList.toggle('ap-quiet',visible);
    schedule();
  }).observe(gallery);
  new IntersectionObserver(([entry]) => {
    byId('assistant-launcher').classList.toggle('ap-over-diagram', entry.isIntersecting);
  }).observe(byId('car-parts-panel'));
  show(0);
  togglePause(paused);
})();
