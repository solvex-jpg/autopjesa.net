(() => {
  if (location.protocol === 'file:') return;
  const translate = (sq, en) => window.getSiteLanguage?.() === 'en' ? en : sq;
  const create = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const stats = create('button');
  stats.id = 'account-menu-insights';
  stats.type = 'button';
  stats.innerHTML = '<svg class="insights-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3v18h18M8 16v-4m5 4V6m5 10V9"/></svg><span></span><b>→</b>';
  document.getElementById('account-menu-finances').after(stats);
  const ranking = create('button', 'insights-rank-trigger');
  ranking.type = 'button';
  ranking.innerHTML = '<svg class="insights-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v5a6 6 0 0 1-12 0V3Zm0 2H2v2a5 5 0 0 0 5 5m11-7h4v2a5 5 0 0 1-5 5M12 14v6m-5 1h10"/></svg><span></span>';
  document.querySelector('.site-garage-actions')?.append(ranking);
  const dialog = create('dialog', 'site-parts-dialog insights-dialog');
  dialog.setAttribute('aria-labelledby', 'insights-title');
  dialog.innerHTML = '<div class="site-parts-dialog-head"><h2 id="insights-title"></h2><button type="button">×</button></div><div class="insights-body" aria-live="polite"></div>';
  document.body.append(dialog);
  const content = dialog.querySelector('.insights-body');
  const closeButton = dialog.querySelector('button');
  closeButton.addEventListener('click', () => dialog.close());
  for (const button of [stats, ranking]) button.setAttribute('aria-haspopup', 'dialog');

  function labels() {
    stats.querySelector('span').replaceChildren(translate('Statistikat e mia', 'My statistics'),
      create('small', '', translate('Shikimet, ruajtjet dhe vizitat', 'Views, saves and profile visits')));
    ranking.querySelector('span').textContent = translate('Shitësi i muajit', 'Seller of the month');
    closeButton.setAttribute('aria-label', translate('Mbyll', 'Close'));
  }
  labels();
  new MutationObserver(labels).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  let pending = Promise.resolve();
  function record(event) {
    pending = pending.then(() => fetch('/api/insights/track', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(event), keepalive: true
    })).then(async response=>{
      if(event.type!=='favorite'||!event.active||!currentUser()?.email)return;
      if(response.ok&&(await response.json()).recorded)toast(translate('Do të njoftohesh kur shitësi ul çmimin.','You’ll be notified when the seller lowers the price.'));
    }).catch(() => {});
  }

  document.addEventListener('click',event=>{
    const control=event.target.closest('[data-chat-listing],[data-buy-direct],[data-cart-add],[data-purchase]');
    if(!control)return;
    const {chatListing,buyDirect,cartAdd,purchase}=control.dataset;
    record({type:'interest',listingId:chatListing||buyDirect||cartAdd||purchase});
  },true);
  const originalDetail = window.openDetail;
  window.openDetail = function (id, ...args) {
    const result = originalDetail.call(this, id, ...args);
    const item = listings.find(part => part.id === id);
    if (item?.email && item.email !== currentUser()?.email && item.status !== 'sold') {
      record({ type: 'view', listingId: id });
    }
    return result;
  };
  const originalProfile = window.openSellerProfile;
  window.openSellerProfile = function (sellerEmail, ...args) {
    const result = originalProfile.call(this, sellerEmail, ...args);
    if (sellerEmail && sellerEmail !== currentUser()?.email) record({ type: 'profile', sellerEmail });
    return result;
  };
  window.addEventListener('autopjesa:favorite-change', event => {
    const { listingId, active } = event.detail;
    record({ type: 'favorite', listingId, active });
  });

  function renderStats(data) {
    const totals = create('div', 'insights-totals');
    for (const [value, label] of [
      [data.viewers, translate('Shikues unikë të pjesëve', 'Unique listing viewers')],
      [data.favorites, translate('Ruajtje aktive', 'Active saves')],
      [data.profiles, translate('Vizitorë unikë të profilit', 'Unique profile visitors')]
    ]) {
      const cell = create('div');
      cell.append(create('strong', '', value), create('span', '', label));
      totals.append(cell);
    }
    content.replaceChildren(totals);
    if (!data.parts.length) {
      content.append(create('p', 'insights-note', translate('Publiko një pjesë për të parë statistikat e saj.', 'Publish a listing to see its statistics.')));
      return;
    }
    const table = create('table', 'insights-parts');
    const head = table.createTHead().insertRow();
    for (const label of [translate('Postimi', 'Listing'), translate('Shikues', 'Viewers'), translate('Ruajtje', 'Saves'),translate('Klikime','Clicks')]) {
      const header = create('th', '', label);
      header.scope = 'col';
      head.append(header);
    }
    const sort=create('select','insight-sort');
    sort.setAttribute('aria-label',translate('Rendit statistikat','Sort statistics'));
    for(const [key,label] of [['views',translate('Më të shikuarat','Most viewed')],['favorites',translate('Më të ruajturat','Most saved')],['interest',translate('Më të klikuarat','Most clicked')]]){
      sort.add(new Option(label,key));
    }
    content.append(sort);
    const rows = table.createTBody();
    function drawRows(){
    rows.replaceChildren();
    for (const part of [...data.parts].sort((a,b)=>b[sort.value]-a[sort.value])) {
      const row = rows.insertRow();
      const title = create('th', '', part.title);
      title.scope = 'row';
      if (part.sold) title.append(create('small', '', translate('Shitur', 'Sold')));
      row.append(title, create('td', '', part.views), create('td', '', part.favorites),create('td','',part.interest));
    }
    }
    sort.onchange=drawRows;
    drawRows();
    content.append(create('p','insights-note',translate('Klikime unike për bisedë, shportë ose blerje.', 'Unique clicks on chat, cart or purchase.')));
    content.append(table, create('p', 'insights-note', translate(
      'Çdo llogari ose shfletues pa hyrje numërohet një herë. Shikimet e tua nuk përfshihen. Ruajtjet tregojnë sa herë pjesët janë aktualisht në të preferuarat.',
      'Each account or signed-out browser counts once. Your own views are excluded. Saves count listings currently held in favorites.'
    )));
  }

  function renderRanking(data) {
    const month = new Date(data.asOf).toLocaleDateString(window.getSiteLocale?.() || 'sq-XK', {
      year: 'numeric', month: 'long', timeZone: 'Europe/Belgrade'
    });
    const switcher=create('button','insights-rank-trigger',data.weekly?translate('Shitësi i muajit','Seller of the month'):translate('Top 10 i javës','Weekly top 10'));
    switcher.type='button';
    switcher.onclick=()=>show(data.weekly?'ranking':'ranking?period=week');
    dialog.querySelector('h2').textContent=data.weekly?translate('Top 10 i javës','Weekly top 10'):ranking.textContent;
    content.replaceChildren(switcher,create('p', 'insights-month', data.weekly?translate('7 ditët e fundit','Last 7 days'):month));
    if (!data.leaders.length && data.weekly) {
      content.append(create('p','insights-note',translate('Ende pa shitje të përfunduara këtë javë.','No completed sales this week.')));return;
    }
    if (!data.leaders.length) {
      content.append(create('p', 'insights-note', translate(
        'Ende nuk ka porosi të përfunduara këtë muaj. Renditja hapet pas shitjes së parë.',
        'No orders have been completed this month. Rankings start with the first sale.'
      )));
      return;
    }
    const rows = create('ol', 'insights-leaders');
    for (const [index, seller] of data.leaders.entries()) {
      const item = create('li');
      const part = seller.listingId && listings.find(listing => listing.id === seller.listingId);
      const row = create(part?.email ? 'button' : 'div', 'insights-leader');
      if (part?.email) {
        row.type = 'button';
        row.addEventListener('click', () => { dialog.close(); window.openSellerProfile(part.email, seller.name); });
      }
      const identity = create('span');
      const rating = seller.reviews
        ? '★ ' + seller.average.toFixed(1) + ' (' + seller.reviews + ')'
        : translate('Pa vlerësime', 'No ratings');
      identity.append(create('strong', '', seller.name), create('small', '', rating));
      const orders = create('span');
      orders.append(create('strong', '', seller.orders), create('small', '', translate('porosi', seller.orders === 1 ? 'order' : 'orders')));
      row.append(create('span', 'insights-place', index + 1), identity, orders);
      item.append(row);
      rows.append(item);
    }
    content.append(rows, create('p', 'insights-note', translate(
      'Renditja bazohet te porositë e përfunduara gjatë periudhës. Në rast barazimi, vendos mesatarja e të gjitha vlerësimeve nga blerësit, pastaj numri i vlerësimeve.',
      'Ranked by completed orders in this period. Ties are broken by the all-time average buyer rating, then the number of ratings.'
    )));
  }

  let version = 0;
  async function show(view) {
    const ticket = ++version;
    const mine = view === 'mine';
    dialog.querySelector('h2').textContent = mine ? translate('Statistikat e mia', 'My statistics') : ranking.textContent;
    content.textContent = translate('Duke ngarkuar…', 'Loading…');
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    try {
      const response = await fetch('/api/insights/' + view, { cache: 'no-store' });
      if (ticket !== version) return;
      if (response.status === 401) { dialog.close(); openAuth('login'); return; }
      if (!response.ok) throw Error();
      const data = await response.json();
      if (ticket === version) (mine ? renderStats : renderRanking)(data);
    } catch {
      if (ticket !== version) return;
      const retry = create('button', '', translate('Provo përsëri', 'Try again'));
      retry.type = 'button';
      retry.addEventListener('click', () => show(view));
      content.replaceChildren(create('p', 'insights-note', translate('Nuk u ngarkuan të dhënat.', 'Could not load data.')), retry);
    }
  }
  stats.addEventListener('click', () => {
    document.getElementById('account-menu').hidden = true;
    document.getElementById('account-button').setAttribute('aria-expanded', 'false');
    show('mine');
  });
  ranking.addEventListener('click', () => show('ranking'));
  let account;
  function syncAccount() {
    const email = currentUser()?.email;
    stats.hidden = !email;
    if (account !== email) {
      account = email;
      version++;
      if (dialog.open) dialog.close();
      content.replaceChildren();
    }
  }
  syncAccount();
  window.addEventListener('autopjese:account-change', syncAccount);
})();
