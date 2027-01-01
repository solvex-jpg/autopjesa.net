(() => {
  if (location.protocol === 'file:') return;
  const tr = (sq, en) => window.getSiteLanguage?.() === 'en' ? en : sq;
  const menu = document.createElement('button');
  menu.type = 'button';
  menu.id = 'account-menu-listing-offers';
  document.getElementById('account-menu-orders').before(menu);
  const dialog = document.createElement('dialog');
  dialog.className = 'site-parts-dialog deal-dialog';
  dialog.setAttribute('aria-labelledby', 'deal-heading');
  dialog.innerHTML = '<div class="site-parts-dialog-head"><h2 id="deal-heading"></h2><button type="button">×</button></div><p class="deal-message" role="status"></p><div class="deal-list"></div>';
  document.body.append(dialog);
  const heading = dialog.querySelector('h2');
  const dismiss = dialog.querySelector('button');
  const message = dialog.querySelector('.deal-message');
  const list = dialog.querySelector('.deal-list');
  let session, version = 0;
  function updateMenu() {
    const email = currentUser()?.email;
    if (session !== email) {
      version++;
      dialog.close();
      list.replaceChildren();
      session = email;
    }
    menu.hidden = !email;
    menu.innerHTML = `⇄ <span>${tr('Ofertat e mia', 'My offers')}<small>${tr('Ofertat e dërguara dhe të marra', 'Sent and received offers')}</small></span><b>→</b>`;
  }
  updateMenu();
  window.addEventListener('autopjese:account-change', updateMenu);
  new MutationObserver(updateMenu).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  dismiss.onclick = () => dialog.close();
  menu.onclick = () => show({});
  window.openListingOffers = offerId => show({ offerId });

  async function request(path, payload) {
    const response = await fetch('/api/offers' + path, payload
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }
      : { cache: 'no-store' });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || tr('Ofertat nuk u ngarkuan.', 'Could not load offers.'));
    return data;
  }

  function priceForm(price, counter = false) {
    const maximum = (Math.round(price * 100) - (counter ? 0 : 1)) / 100;
    return `<form class="deal-form">
      <label>${tr('Çmimi për një copë (€)', 'Price for one unit (€)')}
        <input type="number" name="amount" required min="0.01" max="${maximum}" step="0.01" inputmode="decimal" placeholder="0.00">
      </label>
      <button class="deal-primary" type="submit">${counter ? tr('Dërgo kundërofertën', 'Send counteroffer') : tr('Dërgo ofertën', 'Send offer')}</button>
    </form>`;
  }
  function offerCard(offer) {
    const labels = {
      pending: offer.myTurn ? tr('Në pritje të përgjigjes tënde', 'Your turn') : tr('Në pritje të përgjigjes', 'Awaiting reply'),
      declined: tr('E refuzuar', 'Declined'), accepted: tr('E pranuar', 'Accepted'),
      ordered: tr('E porositur', 'Ordered'), unavailable: tr('Nuk vlen më', 'No longer available')
    };
    const card = document.createElement('article');
    card.className = 'deal-card';
    const respond = offer.status === 'pending' && offer.myTurn;
    const buy = offer.status === 'accepted' && offer.buyer;
    const when = new Date(offer.updated).toLocaleString(window.getSiteLocale(), { dateStyle: 'medium', timeStyle: 'short' });
    card.innerHTML = `
      <div class="deal-context"><span>${offer.buyer ? tr('Shitësi', 'Seller') : tr('Blerësi', 'Buyer')}: ${safe(offer.partner)}</span><time>${when}</time></div>
      <h3>${safe(offer.title)}</h3>
      <div class="deal-terms"><strong>${offer.units>1?offer.units+" × "+fmt(offer.amount)+" = ":""}${fmt(offer.amount*(offer.units||1))}</strong><small>${tr('Çmimi në postim', 'List price')}: ${fmt(offer.listPrice)}</small></div>
      <span class="deal-state${respond || buy ? ' actionable' : ''}">${labels[offer.status]}</span>
      ${respond ? `<div class="deal-actions">
        <button type="button" class="deal-primary" data-action="accept">${tr('Prano', 'Accept')} · ${fmt(offer.amount)}</button>
        <button type="button" data-action="counter">${tr('Kundërofertë', 'Counteroffer')}</button>
        <button type="button" data-action="decline">${tr('Refuzo', 'Decline')}</button>
      </div><div class="deal-counter" hidden>${priceForm(offer.listPrice, true)}</div>` : ''}
      ${buy ? `<button type="button" class="deal-primary deal-order" data-action="order">${tr('Porosit','Order')} ${offer.units||1} × ${fmt(offer.amount)} · ${fmt(offer.amount*(offer.units||1))}</button>` : ''}`;
    return card;
  }
  async function show({ item, offerId }) {
    if (!currentUser()) return openAuth('login');
    document.getElementById('account-menu').hidden = true;
    document.getElementById('account-button').setAttribute('aria-expanded', 'false');
    const ticket = ++version;
    const current = () => ticket === version && dialog.open;
    const buyer = item && item.email !== currentUser().email;
    heading.textContent = buyer ? tr('Bëj ofertë', 'Make an offer') : item ? tr('Ofertat për këtë pjesë', 'Offers on this part') : tr('Ofertat e mia', 'My offers');
    dismiss.setAttribute('aria-label', tr('Mbyll', 'Close'));
    message.textContent = tr('Duke ngarkuar…', 'Loading…');
    list.replaceChildren();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    const retry = () => show({ item, offerId });
    const report = error => {
      if (!current()) return;
      const reload = document.createElement('button');
      reload.type = 'button';
      reload.textContent = tr('Rifresko', 'Refresh');
      reload.onclick = retry;
      message.replaceChildren(error.message + ' ', reload);
      dialog.scrollTop = 0;
    };
    async function submit(action, offer, amount) {
      const controls = list.querySelectorAll('input,button');
      controls.forEach(control => control.disabled = true);
      try {
        if (action === 'order') {
          const order = await placeCustomerOrders(offer.listingId, offer.id, offer.units);
          if (current() && order) dialog.close();
          return;
        }
        const result = await request('', { action, amount, listingId: item?.id, id: offer?.id, revision: offer?.revision });
        if (current()) await show({ item, offerId: result.offer.id });
      } catch (error) { report(error); }
      finally { controls.forEach(control => control.disabled = false); }
    }
    try {
      const { offers } = await request(item ? '?listingId=' + encodeURIComponent(item.id) : '');
      if (!current()) return;
      const selected = offers.find(offer => offer.id === offerId);
      if (selected) offers.unshift(...offers.splice(offers.indexOf(selected), 1));
      const create = buyer && !offers.some(offer => ['pending', 'accepted'].includes(offer.status));
      message.textContent = create || offers.length
        ? tr('Çmimi vlen për një copë, pa postë dhe montim. Pas pranimit, blerësi konfirmon porosinë këtu.', 'The price covers one unit, excluding delivery and fitting. Once accepted, the buyer confirms the order here.')
        : tr('Ende nuk ka oferta.', 'No offers yet.');
      if (create) {
        const formCard = document.createElement('article');
        formCard.className = 'deal-card';
        formCard.innerHTML = `<h3>${safe(item.title)}</h3><small>${tr('Çmimi në postim', 'List price')}: ${fmt(item.price)} · ${safe(item.seller)}</small>${priceForm(item.price)}`;
        formCard.querySelector('form').onsubmit = event => {
          event.preventDefault();
          submit('create', null, event.currentTarget.elements.amount.valueAsNumber);
        };
        list.append(formCard);
      }
      for (const offer of offers) {
        const card = offerCard(offer);
        if (offer === selected) card.classList.add('deal-selected');
        card.onclick = event => {
          const button = event.target.closest('[data-action]');
          if (!button) return;
          const action = button.dataset.action;
          if (action === 'counter') {
            const counter = card.querySelector('.deal-counter');
            counter.hidden = !counter.hidden;
            button.setAttribute('aria-expanded', String(!counter.hidden));
            if (!counter.hidden) counter.querySelector('input').focus();
          } else submit(action, offer);
        };
        card.onsubmit = event => {
          event.preventDefault();
          submit('counter', offer, event.target.elements.amount.valueAsNumber);
        };
        list.append(card);
      }
    } catch (error) { report(error); }
  }

  const original = window.openDetail;
  window.openDetail = function (id) {
    original(id);
    const item = listings.find(entry => entry.id === id);
    if (!item?.email || item.status === 'sold' || stockCount(item) < 1 || Number(item.price) <= 0.01 || String(id).startsWith('demo-')) return;
    const own = item.email === currentUser()?.email;
    const anchor = document.querySelector(own ? '#detail-content .detail-edit-button' : '#detail-content .purchase-start');
    if (!anchor) return;
    const button = document.createElement('button');
    button.className = 'deal-start';
    button.type = 'button';
    button.textContent = own ? tr('Shiko ofertat', 'View offers') : tr('Bëj ofertë', 'Make an offer');
    button.onclick = () => show({ item });
    anchor.after(button);
  };
})();
