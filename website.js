(() => {
  const categories = [
    ['Motor','Motori','engine'], ['Frena','Frenat','brakes'], ['Goma & disqe','Goma & fellne','wheel'],
    ['Elektrike','Elektrika','alternator'], ['Ndriçim','Ndriçimi','headlight'], ['Karroceri','Karroceria','mirror']
  ];
  const discover = document.createElement('section');
  discover.className = 'site-discover shell';
  discover.setAttribute('aria-labelledby','site-discover-title');
  discover.innerHTML = '<div class="site-discover-intro"><h2 id="site-discover-title">Kategoritë</h2><a href="#rezultatet">Shiko të gjitha <span aria-hidden="true">↗</span></a></div><div class="ap-categories"></div>';
  for (const [category, label, art] of categories) {
    const link = document.createElement('a');
    link.href = '#rezultatet';
    link.dataset.category = category;
    link.innerHTML = '<span class="ap-part" aria-hidden="true" data-art="'+art+'"></span><strong>'+label+'</strong>';
    link.addEventListener('click', () => setFilter(category));
    discover.querySelector('.ap-categories').append(link);
  }
  discover.querySelector('.site-discover-intro a').addEventListener('click', clearListingFilters);
  document.querySelector('.hero').after(discover);
})();

(() => {
  const icons = new Map([
    ['Të gjitha|All', 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z'],
    ['Motor|Engine', 'M6 8h4l2-2h5l2 3v2h3v6h-3l-2 3H9l-3-4H3v-5h3z M2 9v9 M10 3h6 M13 3v3'],
    ['Frena|Brakes', 'M20 14a8 8 0 1 1-7-10 M13 4h5l3 3v7h-5l-3-3z M10 12h.01 M12 16h.01 M7 9h.01'],
    ['Karroceri|Bodywork|Body', 'M3 16v-5l3-2 2-4h8l3 4 2 2v5H3z M6 16v3 M18 16v3 M6 12h2 M16 12h2 M6 9h13'],
    ['Elektrike|Electrical', 'M13 2 5 14h6l-1 8 9-12h-6z'],
    ['Goma & disqe|Goma dhe disqe|Tires & rims|Tires and rims', 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0z M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0z M12 6v12 M6 12h12'],
    ['Goma|Tires', 'M7 3h10l3 4v10l-3 4H7l-3-4V7z M9 3v18 M15 3v18 M4 8l5 3 6-3 5 3 M4 14l5 3 6-3 5 3'],
    ['Fellne|Rims', 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0z M12 12V2 M12 12l9 3 M12 12l5 8 M12 12l-5 8 M12 12l-9 3'],
    ['Filtra|Filters', 'M3 4h18v4l-7 7v5l-4 2v-7L3 8z M3 8h18'],
    ['Ndriçim|Lighting', 'M4 7h4a5 5 0 0 1 0 10H4z M16 8l5-2 M16 12h6 M16 16l5 2'],
    ['Amortizatorë|Shock absorbers|Pezullimi|Suspension', 'M12 2v3 M12 19v3 M8 5h8l-8 4h8l-8 5h8l-8 5h8 M12 5v14'],
    ['Pajisje servisi|Workshop equipment|Service equipment', 'M14 6a5 5 0 0 0-6 6l-5 5a2.8 2.8 0 0 0 4 4l5-5a6 6 0 0 0 7-8l-4 4-3-3 4-4Z'],
    ['Tjetër|Other', 'M4 12h1 M11.5 12h1 M19 12h1']
  ].flatMap(([names, path]) => names.split('|').map(name => [name, path])));
  const targets = '[data-site-category], .filter-chip, .listing-category';
  const ns = 'http://www.w3.org/2000/svg';
  function decorate(element) {
    if (element.querySelector('.site-part-icon')) return;
    const category = element.dataset.siteCategory || element.dataset.filter ||
      element.textContent.split(' · ')[0].trim();
    const icon = document.createElementNS(ns, 'svg');
    icon.classList.add('site-part-icon');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', icons.get(category) || icons.get('Tjetër'));
    icon.append(path);
    const oldIcon = element.matches('[data-site-category]') && element.querySelector('span[aria-hidden="true"]');
    if (oldIcon) oldIcon.replaceWith(icon);
    else element.prepend(icon);
  }
  document.querySelectorAll(targets).forEach(decorate);
  const observer = new MutationObserver(records => {
    for (const {addedNodes} of records) {
      for (const node of addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        if (node.matches(targets)) decorate(node);
        node.querySelectorAll(targets).forEach(decorate);
      }
    }
  });
  observer.observe(document.body, {childList:true, subtree:true});
})();

// Keep every model year available, including when the calendar year changes.
const vehicleYears = document.getElementById('vehicle-year');
if (vehicleYears) {
  vehicleYears.length = 1;
  for (let year = new Date().getFullYear(); year >= 1886; year--) {
    vehicleYears.add(new Option(String(year),String(year)));
  }
}

// Reviews in this standalone website are private to the current browser.
const renderPartDetails = openDetail;
openDetail = function (id) {
  renderPartDetails(id);
  const content = document.getElementById('detail-content');
  if (!listings.some(listing => listing.id === id)) return;
  const storageKey = 'autopjese-part-rating-v1:' + id;
  const section = document.createElement('section');
  section.className = 'site-part-rating';
  section.innerHTML = '<h3 id="site-part-rating-title"></h3><div class="site-rating-stars" role="group" aria-labelledby="site-part-rating-title"></div><p class="site-rating-status" role="status"></p>';
  const heading = section.querySelector('h3');
  const stars = section.querySelector('.site-rating-stars');
  const status = section.querySelector('.site-rating-status');
  const english = window.getSiteLanguage?.() === 'en';
  heading.textContent = english ? 'Your rating' : 'Vlerësimi yt';
  let rating = 0;
  try {
    const saved = Number(localStorage.getItem(storageKey));
    if (Number.isInteger(saved) && saved >= 1 && saved <= 5) rating = saved;
  } catch {}

  const buttons = Array.from({length:5}, (_, i) => {
    const button = document.createElement('button');
    const value = i + 1;
    button.type = 'button';
    button.setAttribute('aria-label', english ? `Rate ${value} out of 5` : `Vlerëso ${value} nga 5`);
    button.addEventListener('click', () => {
      try {
        localStorage.setItem(storageKey, String(value));
      } catch {
        status.textContent = english ? 'Rating could not be saved.' : 'Vlerësimi nuk u ruajt.';
        return;
      }
      rating = value;
      updateRating();
    });
    stars.append(button);
    return button;
  });

  function updateRating() {
    buttons.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i + 1 === rating));
      button.textContent = i < rating ? '★' : '☆';
    });
    status.textContent = rating
      ? (english ? `${rating}/5 · Saved in this browser` : `${rating}/5 · Ruajtur në këtë shfletues`)
      : (english ? 'Choose from 1 to 5 stars.' : 'Zgjidh nga 1 deri në 5 yje.');
  }
  updateRating();
  content.querySelector('.detail-price').after(section);
};

// Garage, saved listings and comparison are website-only controls.
(() => {
  const grid = document.getElementById('listing-grid');
  const finder = document.querySelector('.vehicle-finder');
  const [make, model, year] = ['make', 'model', 'year'].map(key => document.getElementById('vehicle-' + key));
  const guestKey = 'autopjese-favorites-v1';
  function favoriteKey() {
    const email = currentUser()?.email;
    return email ? guestKey + ':' + email : guestKey;
  }
  let savedKey = favoriteKey();
  const garageKey = 'autopjese-garage-v1';
  function readSetting(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  }
  function saveSetting(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch { toast('Nuk u ruajt në këtë shfletues.'); return false; }
  }
  function savedParts() {
    const stored = readSetting(savedKey, []);
    return new Set(Array.isArray(stored) ? stored : []);
  }
  let favorites = savedParts();
  const garageListKey=()=>garageKey+':cars:'+savedKey;
  function readCars(){
    const old=readSetting(garageKey,null), cars=readSetting(garageListKey(),old?[old]:[]);
    return Array.isArray(cars)?cars.filter(c=>c?.make&&c.model):[];
  }
  let cars=readCars(), garage=cars[0];
  window.preferredVehicle=()=>garage;
  const comparison = new Set();
  const toolbar = document.createElement('section');
  toolbar.className = 'site-garage';
  toolbar.innerHTML = '<div><strong>Makina ime</strong><p class="site-garage-summary"></p></div><div class="site-garage-actions"><button type="button" data-action="save">Ruaj makinën</button><button type="button" data-action="apply">Shfaq pjesët</button><button type="button" data-action="saved"></button><button type="button" data-action="compare"></button></div>';
  finder.before(toolbar);
  document.querySelector('.hero').after(finder);
  const summary = toolbar.querySelector('.site-garage-summary');
  const picker=document.createElement('select');
  picker.setAttribute('aria-label','Garazhi im');
  const removeCar=document.createElement('button');
  removeCar.type='button';removeCar.textContent='Hiq makinën';
  summary.after(picker,removeCar);
  picker.onchange=()=>{garage=cars[Number(picker.value)];refresh();renderListings()};
  removeCar.onclick=()=>{
    const rest=cars.filter(c=>c!==garage);
    if(saveSetting(garageListKey(),rest)){cars=rest;garage=cars[0];refresh();renderListings()}
  };
  const action = key => toolbar.querySelector('[data-action="' + key + '"]');
  const dialog = document.createElement('dialog');
  dialog.className = 'site-parts-dialog';
  dialog.setAttribute('aria-labelledby', 'site-parts-dialog-title');
  dialog.innerHTML = '<div class="site-parts-dialog-head"><h2 id="site-parts-dialog-title"></h2><button type="button" aria-label="Mbyll">×</button></div><div class="site-parts-dialog-content"></div>';
  document.body.append(dialog);
  const dialogContent = dialog.querySelector('.site-parts-dialog-content');
  dialog.querySelector('button').addEventListener('click', () => dialog.close());

  const available = id => listings.find(part => part.id === id && part.status !== 'sold');
  function refresh() {
    picker.hidden=!cars.length;removeCar.hidden=!cars.length;
    picker.replaceChildren(...cars.map((c,i)=>new Option([c.make,c.model,c.year].filter(Boolean).join(' · '),String(i),false,c===garage)));
    summary.hidden=!!cars.length;
    summary.textContent = garage?.make && garage?.model
      ? [garage.make, garage.model, garage.year].filter(Boolean).join(' · ')
      : 'Ruaje makinën për kërkimin e radhës.';
    action('apply').disabled = !garage?.make || !garage?.model;
    action('saved').textContent = '♡ Të ruajturat (' + Array.from(favorites).filter(available).length + ')';
    action('compare').textContent = 'Krahaso (' + comparison.size + '/4)';
    action('compare').disabled = comparison.size < 2;
    for (const button of grid.querySelectorAll('[data-fav]')) {
      const selected = favorites.has(button.dataset.fav);
      button.classList.toggle('liked', selected);
      button.setAttribute('aria-pressed', String(selected));
      button.setAttribute('aria-label', selected ? 'Hiqe nga të ruajturat' : 'Ruaj njoftimin');
    }
    for (const card of grid.querySelectorAll('[data-detail]')) {
      let button = card.querySelector('.site-compare-toggle');
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'site-compare-toggle';
        button.addEventListener('click', event => {
          event.stopPropagation();
          const id = card.dataset.detail;
          if (comparison.has(id)) comparison.delete(id);
          else if (comparison.size === 0) {
            comparison.add(id);
            const listing = available(id), code = String(listing?.oem || '').replace(/[^a-z0-9]/gi, '').toUpperCase();
            if (code) {
              const match = listings.find(item => item.id !== id && item.status !== 'sold' && String(item.oem || '').replace(/[^a-z0-9]/gi, '').toUpperCase() === code);
              if (match) { comparison.add(match.id); toast('U shtuan dy pjesë me të njëjtin kod OEM.'); }
            }
          }
          else if (comparison.size < 4) comparison.add(id);
          else { toast('Hiq njërën pjesë për të shtuar një tjetër.'); return; }
          refresh();
        });
        card.querySelector('.listing-content').append(button);
      }
      const selected = comparison.has(card.dataset.detail);
      button.textContent = selected ? '✓ Në krahasim' : '+ Krahaso';
      button.setAttribute('aria-pressed', String(selected));
    }
  }

  grid.addEventListener('click', event => {
    const button = event.target.closest('[data-fav]');
    if (!button) return;
    event.stopPropagation();
    const next = new Set(favorites);
    if (next.has(button.dataset.fav)) next.delete(button.dataset.fav);
    else next.add(button.dataset.fav);
    if (saveSetting(savedKey, Array.from(next))) {
      favorites = next;
      window.dispatchEvent(new CustomEvent('autopjesa:favorite-change', { detail: { listingId: button.dataset.fav, active: next.has(button.dataset.fav) } }));
    }
    refresh();
  });
  action('save').addEventListener('click', () => {
    if (!make.value || !model.value) { toast('Zgjidh markën dhe modelin e makinës.'); make.focus(); return; }
    const next = {make:make.value, model:window.selectedVehicleModel(), year:year.value};
    const updated=[next,...cars.filter(c=>c.make!==next.make||c.model!==next.model||c.year!==next.year)];
    if (saveSetting(garageListKey(), updated)) { cars=updated;garage = next; refresh();renderListings(); toast('Makina u ruajt.'); }
  });
  action('apply').addEventListener('click', () => {
    make.value = garage.make;
    make.dispatchEvent(new Event('change'));
    window.restoreVehicleFields(garage.make,garage.model);
    year.value = garage.year || '';
    document.getElementById('vehicle-search').click();
  });

  function showDialog(title) {
    dialog.querySelector('h2').textContent = title;
    if (!dialog.open) dialog.showModal();
  }
  function saving(part) {
    const before=Number(part.discountFrom), now=Number(part.price);
    return Number.isFinite(before)&&now>=0&&before>now?before-now:0;
  }
  function showSaved() {
    dialogContent.replaceChildren();
    const parts = Array.from(favorites, available).filter(Boolean).sort((a,b)=>saving(b)-saving(a));
    if (!parts.length) dialogContent.textContent = 'Shtyp zemrën te një pjesë për ta ruajtur këtu.';
    for (const part of parts) {
      const row = document.createElement('div');
      row.className = 'site-saved-row';
      const open = document.createElement('button');
      open.textContent = part.title + ' · ' + fmt(part.price);
      if(saving(part)){
        const badge=document.createElement('span');
        badge.className='saved-offer';
        const old=document.createElement('s');
        old.textContent=fmt(part.discountFrom);
        badge.append(old,(document.documentElement.lang==='en'?'Save ':'Kursen ')+fmt(saving(part)));
        open.append(badge);
      }
      open.addEventListener('click', () => { dialog.close(); openDetail(part.id); });
      const remove = document.createElement('button');
      remove.textContent = 'Hiqe';
      remove.addEventListener('click', () => {
        const next = Array.from(favorites).filter(id => id !== part.id);
        if (saveSetting(savedKey, next)) {
          favorites = new Set(next);
          window.dispatchEvent(new CustomEvent('autopjesa:favorite-change', { detail: { listingId: part.id, active: false } }));
          refresh(); showSaved();
        }
      });
      row.append(open, remove);
      dialogContent.append(row);
    }
    showDialog('Pjesët e ruajtura');
  }
  action('saved').addEventListener('click', showSaved);
  action('compare').addEventListener('click', () => {
    const parts = Array.from(comparison, available).filter(Boolean);
    if (parts.length < 2) {
      for (const id of comparison) if (!available(id)) comparison.delete(id);
      refresh();
      toast('Njëra pjesë nuk është më në dispozicion.');
      return;
    }
    const rows = [
      ['Shitësi', part => part.seller],
      ['Çmimi për copë', part => fmt(part.price)],
      ['Stoku', part => stockCount(part) ? stockCount(part) + ' copë' : 'Pa stok'],
      ['Gjendja', part => part.condition],
      ['Kodi OEM', part => part.oem],
      ['Marka dhe modeli', part => [part.make, part.model].filter(Boolean).join(' · ')],
      ['Garancia', part => Number(part.warrantyMonths) ? Number(part.warrantyMonths) + ' muaj' : 'Pa garanci'],
      ['Qyteti', part => part.city]
    ];
    if (vehicleFilter) rows.push(['Filtri i makinës', part => compatibleWithVehicle(part) ? 'Përputhet me filtrin' : 'Nuk përputhet me filtrin']);
    dialogContent.innerHTML = '<table class="site-compare-table"><thead><tr><th scope="col">Pjesa</th>' +
      parts.map(part => '<th scope="col">' + safe(part.title) + '</th>').join('') +
      '</tr></thead><tbody>' + rows.map(([label, value]) => '<tr><th scope="row">' + safe(label) + '</th>' +
        parts.map(part => '<td>' + safe(value(part) || '—') + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
    const table = dialogContent.querySelector('table');
    const wrap=document.createElement('div');
    wrap.style.overflowX='auto';table.before(wrap);wrap.append(table);
    if(parts.length===3)table.style.minWidth='600px';
    const costRows = ['Marrja', 'Montimi', 'Totali për 1 copë'].map((label, index) => {
      const row = table.tBodies[0].insertRow(index + 2);
      const header = document.createElement('th');
      header.scope = 'row';
      header.textContent = label;
      row.append(header);
      return row;
    });
    const [deliveryRow, installationRow, totalRow] = costRows;
    totalRow.className = 'site-comparison-totals';
    const fee = value => value != null && value !== '' && Number.isFinite(Number(value)) && Number(value) >= 0
      ? Math.round(Number(value) * 100) : null;
    const feeLabel = cents => cents === null ? 'Çmimi mungon' : cents === 0 ? 'Falas' : '+' + fmt(cents / 100);
    for (const part of parts) {
      const deliveryCell = deliveryRow.insertCell(), installationCell = installationRow.insertCell(), total = totalRow.insertCell();
      const method = document.createElement('select');
      method.className = 'site-comparison-method';
      method.setAttribute('aria-label', 'Marrja: ' + part.title + ' · ' + part.seller);
      const shipping = fee(part.shippingPrice);
      if (['pickup', 'both'].includes(part.deliveryMethod)) method.add(new Option('Në servis', 'pickup'));
      if (['post', 'both'].includes(part.deliveryMethod)) method.add(new Option('Me postë', 'post'));
      if (method.length === 2) deliveryCell.append(method);
      else deliveryCell.textContent = method.options[0]?.label || 'E paspecifikuar';
      const shippingInfo = document.createElement('small');
      deliveryCell.append(shippingInfo);
      const installation = document.createElement('input');
      installation.type = 'checkbox';
      const labor = fee(part.installationPrice);
      if (part.installationAvailable) {
        const label = document.createElement('label');
        label.className = 'site-comparison-install';
        installation.setAttribute('aria-label', 'Përfshi montimin: ' + part.title + ' · ' + part.seller);
        label.append(installation, feeLabel(labor));
        installationCell.append(label);
      } else installationCell.textContent = 'Nuk ofrohet';
      total.setAttribute('aria-live', 'polite');
      function updateCost() {
        const postage = method.value === 'post' ? shipping : 0;
        shippingInfo.textContent = method.value === 'post' ? feeLabel(postage) : '';
        const costs = [fee(part.price), postage, installation.checked ? labor : 0];
        total.textContent = costs.includes(null) ? 'Pyet shitësin' : fmt(costs.reduce((sum, cost) => sum + cost, 0) / 100);
        if (!method.length) {
          const note = document.createElement('small');
          note.textContent = 'Pa postë';
          total.append(note);
        }
      }
      installation.addEventListener('change', updateCost);
      method.addEventListener('change', updateCost);
      updateCost();
    }
    const clear = document.createElement('button');
    clear.className = 'site-clear-comparison';
    clear.textContent = 'Pastro krahasimin';
    clear.addEventListener('click', () => { comparison.clear(); refresh(); dialog.close(); });
    dialogContent.append(clear);
    showDialog('Krahaso pjesët');
  });
  window.addEventListener('autopjese:account-change', () => {
    const nextKey = favoriteKey();
    if (nextKey === savedKey) return;
    savedKey = nextKey;
    cars=readCars();garage=cars[0];
    favorites = savedParts();
    comparison.clear();
    renderListings();
    if (dialog.open) dialog.close();
    refresh();
  });
  window.addEventListener('storage', event => {
    if (event.key !== savedKey) return;
    favorites = savedParts();
    refresh();
  });
  new MutationObserver(refresh).observe(grid, {childList:true});
  refresh();
})();

// Choose the publication type before opening its existing editor.
(() => {
  const chooser = document.createElement('dialog');
  chooser.className = 'site-parts-dialog site-publish-chooser';
  chooser.setAttribute('aria-labelledby', 'site-publish-title');
  chooser.innerHTML = '<div class="site-parts-dialog-head"><h2 id="site-publish-title">Çfarë dëshiron të publikosh?</h2><button type="button" data-publish-close aria-label="Mbyll">×</button></div><div class="site-publish-options"><button type="button" data-publish-kind="post"><span class="site-publish-number" aria-hidden="true">01</span><strong>Shitet</strong><small>Dua të shes një pjesë</small><span aria-hidden="true">→</span></button><button type="button" data-publish-kind="wanted"><span class="site-publish-number" aria-hidden="true">02</span><strong>Kërkohet</strong><small>Dua të blej një pjesë</small><span aria-hidden="true">→</span></button><button type="button" data-publish-kind="story"><strong>Story</strong><small>24 h</small><span aria-hidden="true">→</span></button></div>';
  document.body.append(chooser);
  let trigger;
  chooser.querySelector('[data-publish-close]').addEventListener('click', () => chooser.close());
  chooser.addEventListener('close', () => { if (trigger?.isConnected) trigger.focus(); });
  document.addEventListener('click', event => {
    const button = event.target.closest('#publish-button,#hero-publish,#empty-publish,#account-menu-publish,[data-app-tab="publish"]');
    if (!button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    trigger = button;
    document.getElementById('account-menu').hidden = true;
    closeModals();
    if (!chooser.open) chooser.showModal();
  }, true);
  chooser.addEventListener('click', event => {
    const option = event.target.closest('[data-publish-kind]');
    if (!option) return;
    if (option.dataset.publishKind === 'story' && !window.openStoryComposer) {
      toast('Për story, hape website-in me serverin lokal.');
      return;
    }
    chooser.close();
    if (option.dataset.publishKind === 'post') publishAction();
    else if(option.dataset.publishKind==='wanted') document.getElementById('wanted-create').click();
    else window.openStoryComposer(trigger);
  });
})();

// Show a clear name for each header icon on hover and keyboard focus.
(() => {
  const names = {
    'theme-trigger':['Pamja','Appearance'],
    'language-toggle':['Gjuha','Language'],
    'cart-button':['Shporta','Cart'],
    'account-button':['Llogaria ime','My account'],
    'publish-button':['Publiko','Publish'],
    'menu-toggle':['Menuja','Menu'],
    'site-servicebook-header':['Makina ime','My car'],
    'site-notifications-header':['Njoftimet','Notifications']
  };
  const hint = document.createElement('div');
  hint.id = 'site-header-icon-hint';
  hint.className = 'site-header-icon-hint';
  hint.setAttribute('role','tooltip');
  hint.hidden = true;
  document.body.append(hint);
  let active = null;
  function hide() {
    if(active) {
      const ids=(active.getAttribute('aria-describedby') || '').split(' ').filter(id=>id && id!==hint.id);
      if(ids.length) active.setAttribute('aria-describedby',ids.join(' '));
      else active.removeAttribute('aria-describedby');
    }
    active=null;hint.hidden=true;
  }
  function show(button) {
    hide();
    active=button;
    hint.textContent=names[button.id][window.getSiteLanguage?.()==='en' ? 1 : 0];
    // Avoid displaying a second, browser-generated tooltip over this one.
    button.removeAttribute('title');
    const ids=(button.getAttribute('aria-describedby') || '').split(' ').filter(Boolean);
    button.setAttribute('aria-describedby',[...ids,hint.id].join(' '));
    hint.hidden=false;
    const rect=button.getBoundingClientRect();
    hint.style.left=Math.max(8,Math.min(innerWidth-hint.offsetWidth-8,rect.left+(rect.width-hint.offsetWidth)/2))+'px';
    hint.style.top=(rect.bottom+8+hint.offsetHeight>innerHeight ? Math.max(8,rect.top-hint.offsetHeight-8) : rect.bottom+8)+'px';
  }
  function target(event) {
    const button=event.target.closest('button');
    return button && names[button.id] ? button : null;
  }
  document.addEventListener('pointerover',event=>{
    const button=target(event);
    if(button && button!==active) show(button);
  });
  document.addEventListener('pointerout',event=>{
    if(active && !active.contains(event.relatedTarget)) hide();
  });
  document.addEventListener('focusin',event=>{const button=target(event);if(button) show(button);});
  document.addEventListener('focusout',hide);
  document.addEventListener('keydown',event=>{if(event.key==='Escape') hide();});
  window.addEventListener('scroll',hide,true);
  window.addEventListener('resize',hide);
})();
