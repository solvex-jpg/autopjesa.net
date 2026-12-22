(() => {
  if (location.protocol === 'file:') return;
  const endpoint = '/api/saved-searches';
  const toolbar = document.createElement('div');
  toolbar.className = 'search-watch-tools';
  toolbar.innerHTML = '<button type="button" data-save-search><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 20V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v15l-7-4z"/><path d="M9 9h6m-3-3v6"/></svg>Ruaj kërkimin</button><button type="button" data-my-searches>Kërkimet e mia</button>';
  document.querySelector('.filters').after(toolbar);
  const dialog = document.createElement('dialog');
  dialog.className = 'site-parts-dialog search-watch';
  dialog.setAttribute('aria-labelledby','search-watch-title');
  dialog.innerHTML = '<div class="site-parts-dialog-head"><h2 id="search-watch-title"></h2><button type="button" aria-label="Mbyll">×</button></div><p role="status"></p><div class="search-watch-body"></div>';
  document.body.append(dialog);
  const title = dialog.querySelector('h2'), status = dialog.querySelector('p'), body = dialog.querySelector('.search-watch-body');
  let version = 0;
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.addEventListener('close', () => { version++; body.replaceChildren(); });
  window.addEventListener('autopjese:account-change', () => {
    if (dialog.open && dialog.dataset.owner !== currentUser()?.email) dialog.close();
  });

  function screen(heading, help) {
    const user = currentUser();
    if (!user) { openAuth('login'); return; }
    title.textContent = heading;
    status.textContent = help;
    body.replaceChildren();
    dialog.dataset.owner = user.email;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    return ++version;
  }

  function button(label, callback, className = '') {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = label;
    element.className = className;
    element.onclick = callback;
    return element;
  }

  async function request(path = '', method = 'GET', data) {
    const response = await fetch(endpoint + path, {
      method, cache:'no-store', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)
    });
    const result = await response.json();
    if (response.status === 401) {
      dialog.close();
      openAuth('login');
    }
    if (!response.ok) throw new Error(result.error || 'Kërkimi nuk u ruajt.');
    return result;
  }
  function failed(error, ticket) {
    if (ticket !== version || !dialog.open) return;
    status.textContent = error instanceof TypeError ? 'Nuk u lidhëm me serverin. Provo përsëri.' : error.message;
    dialog.scrollTop = 0;
  }

  function currentFilters() {
    const range = {'0-50':[0,50], '50-100':[50,99.99], '100-250':[100,249.99], '250+':[250,null]}[priceRangeFilter] || [];
    return {
      query:document.getElementById('search-input').value.trim(),
      category:activeFilter === 'Të gjitha' ? '' : activeFilter, condition:conditionFilter,
      make:document.getElementById('vehicle-make').value, model:window.selectedVehicleModel(),
      year:document.getElementById('vehicle-year').value,
      minPrice:range[0], maxPrice:range[1], stock:stockFilter === 'empty' ? 'empty' : 'available'
    };
  }
  function describe(filters) {
    const price = [filters.minPrice ? 'nga ' + fmt(filters.minPrice) : '', filters.maxPrice != null ? 'deri në ' + fmt(filters.maxPrice) : ''].filter(Boolean).join(' ');
    return [filters.query, filters.category, [filters.make,filters.model,filters.year].filter(Boolean).join(' '),
      filters.city, filters.condition, price, {available:'Në stok',empty:'Pa stok',all:'Çdo stok'}[filters.stock]].filter(Boolean).join(' · ');
  }

  function editor(entry) {
    const ticket = screen(entry ? 'Ndrysho kërkimin' : 'Ruaj kërkimin',
      'Te zilja do të njoftohesh kur një pjesë nga cilido shitës përputhet me këto kritere.');
    if (!ticket) return;
    const filters = entry?.filters || currentFilters();
    const form = document.createElement('form');
    form.innerHTML = [
      '<label class="wide">Pjesa ose kodi OEM<input name="query" maxlength="120" placeholder="p.sh. Alternator për Golf 7"></label>',
      '<label>Marka<select name="make"></select></label>',
      '<label>Modeli<input name="model" maxlength="80" placeholder="p.sh. Golf 7" list="watch-models"></label>',
      '<datalist id="watch-models"></datalist>',
      '<label>Viti<select name="year"></select></label>',
      '<label>Kategoria<select name="category"></select></label>',
      '<label>Gjendja<select name="condition"></select></label>',
      '<label>Qyteti<select name="city"></select></label>',
      '<label>Çmimi nga (€)<input name="minPrice" type="number" min="0" max="999999999" step="0.01" placeholder="0"></label>',
      '<label>Çmimi deri në (€)<input name="maxPrice" type="number" min="0" max="999999999" step="0.01" placeholder="Pa kufi"></label>',
      '<label class="wide">Disponueshmëria<select name="stock"><option value="available">Vetëm në stok</option><option value="all">Çdo stok</option><option value="empty">Pa stok</option></select></label>',
      '<div class="wide"><button type="submit" class="primary"></button></div>'
    ].join('');
    const fields = form.elements;
    for (const [key,selector,any] of [
      ['make','#vehicle-make','Çdo markë'],['year','#vehicle-year','Çdo vit'],
      ['city','#listing-form [name="city"]','Çdo qytet'],['category','#listing-form [name="category"]','Çdo kategori'],
      ['condition','#condition-filter','Çdo gjendje']
    ]) {
      fields[key].append(new Option(any,''));
      for (const option of document.querySelector(selector).options) {
        if (option.value) fields[key].append(new Option(option.text,option.value));
      }
    }
    for (const [key,value] of Object.entries(filters)) fields[key].value = value ?? '';
    function models() {
      const items = vehicleModels[fields.make.value] || [];
      form.querySelector('datalist').replaceChildren(...items.flatMap(model=>[model,...window.vehicleOptions.choices(fields.make.value,model)]).map(model => new Option(model,model)));
    }
    models();
    fields.make.onchange = () => { fields.model.value = ''; models(); };
    const save = form.querySelector('button');
    save.textContent = entry ? 'Ruaj ndryshimet' : 'Ruaj kërkimin';
    save.before(button('Kërkimet e mia', () => showSearches()));
    form.onsubmit = async event => {
      event.preventDefault();
      save.disabled = true;
      try {
        await request('', entry ? 'PATCH' : 'POST', {id:entry?.id, filters:Object.fromEntries(new FormData(form))});
        if (ticket === version && dialog.open) showSearches('Kërkimi u ruajt.');
      } catch (error) { failed(error,ticket); save.disabled = false; }
    };
    body.append(form);
    fields.query.focus();
  }
  async function showSearches(message) {
    const ticket = screen('Kërkimet e mia', 'Duke ngarkuar…');
    if (!ticket) return;
    body.append(button('＋ Ruaj kërkim të ri', () => editor(), 'primary'));
    try {
      const { searches } = await request();
      if (ticket !== version || !dialog.open) return;
      status.textContent = message || (searches.length ? 'Zgjidh një kërkim për të parë pjesët që përputhen.' : 'Ende nuk ke kërkime të ruajtura.');
      for (const entry of searches) {
        const row = document.createElement('article');
        const label = document.createElement('small');
        label.textContent = entry.paused ? 'Njoftimet janë ndalur' : 'Njoftimet janë aktive';
        row.append(label, button(describe(entry.filters) + ' →', () => results(entry), 'search-link'));
        const actions = document.createElement('div');
        const change = async (method, data, success) => {
          actions.querySelectorAll('button').forEach(control => control.disabled = true);
          try {
            await request('',method,{id:entry.id,...data});
            if (ticket === version && dialog.open) showSearches(success);
          } catch (error) {
            failed(error,ticket);
            actions.querySelectorAll('button').forEach(control => control.disabled = false);
          }
        };
        const remove = button('Fshi', () => {
          if (remove.dataset.confirm) return change('DELETE',{},'Kërkimi u fshi.');
          remove.dataset.confirm = 'yes';
          remove.textContent = 'Konfirmo fshirjen';
        });
        actions.append(button('Ndrysho',()=>editor(entry)),
          button(entry.paused ? 'Rifillo njoftimet' : 'Ndalo njoftimet',()=>change('PATCH',{paused:!entry.paused})),remove);
        row.append(actions);
        body.append(row);
      }
    } catch (error) { failed(error,ticket); }
  }
  async function results(entry) {
    const ticket = screen('Pjesët që përputhen', describe(entry.filters));
    if (!ticket) return;
    body.append(button('← Kërkimet e mia',()=>showSearches()));
    try {
      const {items} = await request('/matches?id='+encodeURIComponent(entry.id));
      if (ticket !== version || !dialog.open) return;
      if (!items.length) {
        const empty = document.createElement('p');
        empty.textContent = 'Nuk ka ende pjesë që përputhen.';
        body.append(empty,button('Ndrysho kërkimin',()=>editor(entry)));
      }
      for (const item of items) {
        const open = button(item.title, async () => {
          dialog.close();
          try { await window.openMarketListing(item.id); }
          catch { toast('Postimi nuk u hap. Provo përsëri.'); }
        }, 'search-result');
        const detail = document.createElement('small');
        detail.textContent = [fmt(item.price), item.city, item.quantity > 0 ? 'Në stok' : 'Pa stok'].filter(Boolean).join(' · ');
        open.append(detail);
        body.append(open);
      }
    } catch (error) { failed(error,ticket); }
  }
  toolbar.querySelector('[data-save-search]').onclick = () => editor();
  toolbar.querySelector('[data-my-searches]').onclick = () => showSearches();
  const inbox = document.querySelector('.site-notifications-dialog');
  if (inbox) inbox.querySelector('.site-notifications-list').before(button('Kërkimet e mia', () => {
    inbox.close();
    showSearches();
  }));
})();
