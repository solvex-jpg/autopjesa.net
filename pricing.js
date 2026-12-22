(() => {
  const local = location.protocol === 'file:';

  async function api(path, payload) {
    const response = await fetch('/api/pricing' + path, payload === undefined ? { cache: 'no-store' } : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    });
    const data = await response.json();
    if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status });
    return data;
  }

  function node(tag, text, className) {
    const element = document.createElement(tag);
    if (text != null) element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  function restockControl(item, watching) {
    const wrap = node('div', null, 'pricing-restock');
    const button = node('button'), status = node('small');
    button.type = 'button';
    status.setAttribute('role', 'status');
    function update(active) {
      button.textContent = active ? 'Anulo njoftimin e stokut' : 'Më njofto kur të kthehet në stok';
      button.setAttribute('aria-pressed', String(active));
    }
    update(watching);
    button.addEventListener('click', async () => {
      if (!currentUser()) { openAuth('login'); return; }
      button.disabled = true;
      try {
        const result = await api('/restock', { listingId: item.id, watching: !watching });
        watching = result.watching;
        update(watching);
        status.textContent = watching ? 'Njoftimi u aktivizua. Do ta marrësh te zilja.' : 'Njoftimi u anulua.';
      } catch (error) {
        if (error.status === 401) openAuth('login');
        else status.textContent = error.status ? error.message : 'Ndryshimi nuk u ruajt. Provo përsëri.';
      } finally { button.disabled = false; }
    });
    wrap.append(button, status);
    return wrap;
  }

  function pointDate(point) {
    return point.at ? new Date(point.at).toLocaleString(window.getSiteLocale(), { dateStyle: 'medium', timeStyle: 'short' }) : 'Pa datë të regjistruar';
  }

  function priceChart(points) {
    const low = Math.min(...points.map(point => point.price));
    const high = Math.max(...points.map(point => point.price));
    const graph = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    graph.setAttribute('viewBox', '0 0 330 80');
    graph.setAttribute('aria-hidden', 'true');
    const coordinates = points.map((point, index) => ({
      x: 6 + 318 * index / (points.length - 1),
      y: 73 - 66 * (point.price - low) / (high - low || 1)
    }));
    const line = document.createElementNS(graph.namespaceURI, 'polyline');
    line.setAttribute('points', coordinates.map(point => point.x + ',' + point.y).join(' '));
    graph.append(line);
    coordinates.forEach((point, index) => {
      if (coordinates.length > 30 && index !== 0 && index !== coordinates.length - 1) return;
      const circle = document.createElementNS(graph.namespaceURI, 'circle');
      circle.setAttribute('cx', point.x);
      circle.setAttribute('cy', point.y);
      circle.setAttribute('r', '3');
      const title = document.createElementNS(graph.namespaceURI, 'title');
      title.textContent = pointDate(points[index]) + ' · ' + fmt(points[index].price);
      circle.append(title);
      graph.append(circle);
    });
    const caption = node('div', null, 'pricing-range');
    caption.append(node('span', 'Më i ulëti: ' + fmt(low)), node('span', 'Më i larti: ' + fmt(high)));
    const log = node('ol');
    for (const point of points.slice().reverse()) {
      const entry = node('li');
      entry.append(node('span', pointDate(point)), node('strong', fmt(point.price)));
      log.append(entry);
    }
    return [caption, graph, log];
  }

  function renderHistory(container, data, item) {
    const days=data.days||90,cutoff=Date.now()-days*86400000;
    const history=data.points.filter(point=>Number.isFinite(point.price));
    const points=history.filter(point=>point.at>=cutoff);
    const prior=history.filter(p=>p.at<cutoff).at(-1);
    if(prior)points.unshift({...prior,at:cutoff});
    const details = node('details', null, 'pricing-history');
    const summary = node('summary', 'Historiku i çmimit');
    details.append(summary);
    details.open=!!data.days;
    const range=node('select');range.setAttribute('aria-label','Periudha');
    for(const n of [30,90,365])range.add(new Option(n+' ditë',String(n),false,n===days));
    range.onchange=()=>renderHistory(container,{...data,days:Number(range.value)},item);
    details.append(range);
    if (points.length > 1) {
      const change = points.at(-1).price - points[0].price;
      const label = node('span', (change > 0 ? '+' : '') + fmt(change));
      if (change < 0) label.className = 'pricing-lower';
      summary.append(label);
      details.append(...priceChart(points));
    } else details.append(node('p', 'Nuk ka ende ndryshime të regjistruara.'));
    container.replaceChildren(details);
    if (!local && !data.inStock && item.email && item.email !== currentUser()?.email) {
      container.prepend(restockControl(item, data.watching));
    }
  }

  const originalDetail = window.openDetail;
  window.openDetail = function (id) {
    originalDetail.call(this, id);
    const item = listings.find(part => part.id === id);
    const anchor = document.querySelector('#detail-content .stock-badge') || document.querySelector('#detail-content .detail-price');
    if (!item || !anchor) return;
    const container = node('div', null, 'pricing-detail');
    anchor.after(container);
    if (local || !item.email) {
      renderHistory(container, { points: [{ price: Number(item.price) }], inStock: true }, item);
      return;
    }
    api('?listing=' + encodeURIComponent(id)).then(data => {
      if (container.isConnected) renderHistory(container, data, item);
    }).catch(() => {
      container.textContent = 'Historiku i çmimit nuk u ngarkua.';
    });
  };

  const originalProfile = window.openSellerProfile;
  window.openSellerProfile = function (email, ...args) {
    originalProfile.call(this, email, ...args);
    if (local || !email || email === currentUser()?.email) return;
    const section = document.querySelector('#seller-profile-content .seller-profile-sold-section');
    if (!section) return;
    api('/sold?seller=' + encodeURIComponent(email)).then(data => {
      if (!section.isConnected) return;
      const sold = data.sold.filter(item => !containsProfanity(item.title));
      const count = document.querySelector('#seller-profile-content .seller-profile-stats span:nth-child(2) b');
      if (count) count.textContent = sold.length;
      const list = node('div', null, 'seller-profile-listings pricing-sold-list');
      for (const item of sold) {
        const row = node('article');
        row.append(node('strong', item.title), node('small', fmt(item.price)), restockControl(item, item.watching));
        list.append(row);
      }
      const heading = section.querySelector('h3');
      section.replaceChildren(heading, sold.length ? list : node('p', 'Ky shitës nuk ka produkte të shitura.', 'seller-profile-empty'));
    }).catch(() => {
      if (section.isConnected) section.append(node('p', 'Njoftimet e stokut nuk u ngarkuan.', 'seller-profile-empty'));
    });
  };
})();
