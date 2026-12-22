// Stories use server sessions; image uploads and expiry are enforced by the API.
(() => {
  const section = document.createElement('section');
  section.className = 'site-stories shell';
  section.setAttribute('aria-labelledby', 'site-stories-title');
  section.innerHTML = '<div class="site-stories-heading"><div><span class="site-kicker">TË REJAT NGA SHITËSIT</span><h2 id="site-stories-title">Story</h2></div><button type="button" class="site-story-add">+ Shto story</button></div><div class="site-story-list"></div><p class="site-story-notice" role="status"></p>';
  section.id = 'site-stories';
  document.querySelector('.site-discover').after(section);
  const list = section.querySelector('.site-story-list');
  const streak = document.createElement('div');
  streak.className = 'ap-streak';
  list.before(streak);
  window.mountStoryCollect?.(streak);
  const notice = section.querySelector('.site-story-notice');
  let stories = [], activeId = null, returnFocus = null;
  const composer = document.createElement('dialog');
  composer.className = 'site-parts-dialog site-story-composer';
  composer.setAttribute('aria-labelledby', 'site-story-compose-title');
  composer.innerHTML = '<div class="site-parts-dialog-head"><h2 id="site-story-compose-title">Publiko story</h2><button type="button" data-story-close aria-label="Mbyll">×</button></div><p>Story normal shfaqet për 24 orë. Me pako aktive mund ta ruash si Highlight.</p><form><label>Fotografia<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required></label><img class="site-story-preview" alt="Pamja paraprake e story" hidden><label>Përshkrimi<textarea name="caption" maxlength="300" rows="3" placeholder="Çfarë ka të re?"></textarea></label><label class="site-highlight-option" hidden><span><input type="checkbox" name="highlight"> Ruaje si Highlight</span><small class="site-highlight-plan"></small></label><p class="site-story-error" role="alert"></p><button type="submit">Publiko për 24 orë</button></form>';
  const viewer = document.createElement('dialog');
  const storyDuration = 11000;
  let playbackTimer = null;
  viewer.className = 'site-story-viewer';
  viewer.setAttribute('aria-label', 'Shiko story');
  viewer.innerHTML = '<div class="site-story-backdrop-image" aria-hidden="true"></div><div class="site-story-view-head"><span class="site-story-avatar" aria-hidden="true"></span><div><strong></strong><small></small></div><button type="button" data-story-close aria-label="Mbyll story">×</button></div><img alt=""><p class="site-story-caption"></p><div class="site-story-view-actions"><button type="button" data-story-prev aria-label="Story e mëparshme">←</button><span></span><button type="button" data-story-next aria-label="Story tjetër">→</button><button type="button" data-story-delete>Fshije story-n</button></div><p class="site-story-error" role="alert"></p>';
  const progress = document.createElement('div');
  progress.className = 'site-story-progress';
  progress.setAttribute('aria-hidden', 'true');
  progress.innerHTML = '<span></span>';
  viewer.prepend(progress);
  const subscriptionButton = document.createElement('button');
  subscriptionButton.type = 'button';
  subscriptionButton.innerHTML = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 10a7 7 0 0 1 14 0v5l2 3H3l2-3zM10 21h4"/></svg>';
  viewer.querySelector('[data-story-close]').before(subscriptionButton);
  subscriptionButton.addEventListener('click', () => {
    const story = stories.find(item => item.id === activeId);
    if (!story || story.own || story.demo) return;
    viewer.close();
    window.openSellerSubscription('', story.seller, story.id);
  });
  viewer.addEventListener('close', () => clearTimeout(playbackTimer));
  function startPlayback() {
    clearTimeout(playbackTimer);
    const bar = progress.querySelector('[data-story-running]');
    bar.style.animation = 'none';
    void bar.offsetWidth;
    bar.style.animation = 'site-story-elapse ' + storyDuration + 'ms linear forwards';
    playbackTimer = setTimeout(() => {
      if (!viewer.open) return;
      const index = stories.findIndex(story => story.id === activeId);
      const next = stories.slice(index + 1).find(story => story.expiresAt > Date.now());
      if (next) openStory(next.id);
      else viewer.close();
    }, storyDuration);
  }
  document.body.append(composer, viewer);
  for (const dialog of [composer, viewer]) {
    dialog.querySelector('[data-story-close]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => { if (returnFocus?.isConnected) returnFocus.focus(); });
  }
  async function api(path, body) {
    const response = await fetch('/api/' + path, body === undefined ? {cache:'no-store'} : {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.error || 'Story nuk u ngarkua.');
    return data;
  }
  function demoStories() {
    const now = Date.now();
    return [
      {id:'demo-brakes', seller:'DEMO · Frenat', caption:'Pamje testuese e story-ve — njoftim shembull, jo shitje reale.', photo:'/assets/part-brakes.svg', created:now, expiresAt:now+86400000, demo:true},
      {id:'demo-alternator', seller:'DEMO · Alternatori', caption:'Shembull për të parë si hapet dhe ndërrohet story.', photo:'/assets/part-alternator.svg', created:now, expiresAt:now+86400000, demo:true},
      {id:'demo-wheel', seller:'DEMO · Fellnet', caption:'Story demonstrimi për testim. Ky nuk është postim i një shitësi real.', photo:'/assets/part-wheel.svg', created:now, expiresAt:now+86400000, demo:true}
    ];
  }
  function render() {
    stories = stories.filter(story => story.expiresAt > Date.now());
    list.replaceChildren();
    for (const story of stories) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'site-story-bubble';
      const image = document.createElement(story.demo ? 'i' : 'img');
      if (story.demo) {
        image.className='ap-part';
        image.dataset.art=story.id.slice(5);
        image.setAttribute('aria-hidden','true');
      } else {
        image.src = story.photo;
        image.alt = '';
      }
      const name = document.createElement('span');
      name.textContent = (story.boostUntil > Date.now() ? '↑ ' : story.highlight ? '★ ' : '') + (story.own ? 'Story im' : story.demo ? story.seller.replace('DEMO · ','') : story.seller);
      button.setAttribute('aria-label', 'Shiko story: ' + story.seller);
      button.append(image, name);
      button.addEventListener('click', () => { returnFocus = button; openStory(story.id); });
      list.append(button);
    }
    notice.textContent = stories.some(story => story.demo)
      ? 'Shembuj nga katalogu'
      : stories.length ? '' : 'Ende nuk ka story. Publiko të parën.';
    if (viewer.open) {
      if (!stories.some(story => story.id === activeId)) {
        viewer.close();
        notice.textContent = 'Story nuk është më e disponueshme.';
      } else openStory(activeId, false);
    }
  }
  async function load() {
    try {
      stories = (await api('stories')).stories;
      if (!stories.length) stories = demoStories();
      render();
      return true;
    }
    catch (error) { stories = demoStories(); render(); notice.textContent = '3 story DEMO për testim · serveri i story-ve nuk u lidh.'; return false; }
  }
  window.openNotifiedStory = async function (id) {
    const english = window.getSiteLanguage?.() === 'en';
    if (!await load()) {
      toast(english ? 'Could not load the story. Try again.' : 'Story nuk u ngarkua. Provo përsëri.');
      return;
    }
    if (!stories.some(story => story.id === id && !story.demo && story.expiresAt > Date.now())) {
      toast(english ? 'This story has expired or was deleted.' : 'Kjo story ka skaduar ose është fshirë.');
      return;
    }
    returnFocus = document.getElementById('site-notifications-header');
    openStory(id);
  };
  function openStory(id, restartPlayback = true) {
    const story = stories.find(item => item.id === id && item.expiresAt > Date.now());
    if (!story) return;
    activeId = id;
    const index = stories.indexOf(story);
    viewer.querySelector('.site-story-avatar').textContent = story.seller.trim().slice(0,1).toUpperCase();
    viewer.querySelector('.site-story-backdrop-image').style.backgroundImage = story.demo ? 'none' : 'url("' + story.photo + '")';
    if (restartPlayback) {
      progress.replaceChildren();
      stories.forEach((_, position) => {
        const segment = document.createElement('span');
        const fill = document.createElement('i');
        if (position < index) fill.style.transform = 'scaleX(1)';
        if (position === index) fill.dataset.storyRunning = '';
        segment.append(fill);
        progress.append(segment);
      });
    }

    viewer.querySelector('strong').textContent = story.seller;
    viewer.querySelector('small').textContent = (story.highlight ? 'Highlight · deri më ' : 'Deri më ') + new Date(story.expiresAt).toLocaleString('sq-XK');
    const image = viewer.querySelector('img');
    image.hidden = Boolean(story.demo);
    viewer.querySelector('.ap-story-art')?.remove();
    if (story.demo) {
      const art = document.createElement('span');
      art.className = 'ap-part ap-story-art';
      art.dataset.art = story.id.slice(5);
      art.setAttribute('role','img');
      art.setAttribute('aria-label',story.seller);
      image.after(art);
    } else {
      image.src = story.photo;
      image.alt = story.caption || 'Fotografi nga ' + story.seller;
    }
    viewer.querySelector('.site-story-caption').textContent = story.caption;
    viewer.querySelector('.site-story-view-actions span').textContent = (index + 1) + ' / ' + stories.length;
    viewer.querySelector('[data-story-prev]').disabled = index === 0;
    viewer.querySelector('[data-story-next]').disabled = index === stories.length - 1;
    viewer.querySelector('[data-story-delete]').hidden = !story.own;
    viewer.querySelector('[data-story-contact]').hidden = story.own || story.demo;
    subscriptionButton.hidden = story.own || story.demo || typeof window.openSellerSubscription !== 'function';
    subscriptionButton.title = window.getSiteLanguage?.() === 'en' ? 'Subscribe or manage seller alerts' : 'Abonohu ose ndrysho njoftimet nga shitësi';
    subscriptionButton.setAttribute('aria-label', subscriptionButton.title);
    viewer.querySelector('.site-story-error').textContent = '';
    if (!viewer.open) viewer.showModal();
    if (restartPlayback) startPlayback();
  }
  function move(direction) {
    const index = stories.findIndex(story => story.id === activeId);
    const story = stories[index + direction];
    if (story) openStory(story.id);
  }
  viewer.querySelector('[data-story-prev]').textContent = '';
  viewer.querySelector('[data-story-next]').textContent = '';
  viewer.querySelector('[data-story-prev]').addEventListener('click', () => move(-1));
  viewer.querySelector('[data-story-next]').addEventListener('click', () => move(1));
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); move(-1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); move(1); }
  });
  viewer.querySelector('[data-story-delete]').addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await api('stories/delete', {id:activeId});
      viewer.close();
      await load();
    } catch (error) { viewer.querySelector('.site-story-error').textContent = error.message; }
    finally { button.disabled = false; }
  });
  let pendingStory = false;
  window.openStoryComposer = async function (trigger) {
    returnFocus = trigger || section.querySelector('.site-story-add');
    try {
      const {user} = await api('session');
      if (!user) {
        pendingStory = true;
        openAuth('login');
        toast('Hyr në llogari për të publikuar story.');
        return;
      }
      pendingStory = false;
      const plan = await api('story-package');
      const option = composer.querySelector('.site-highlight-option');
      option.hidden = !plan.tier;
      composer.querySelector('input[name="highlight"]').checked = false;
      composer.querySelector('.site-highlight-plan').textContent = plan.tier === 'middle'
        ? 'Pakoja e mesme · deri në 10 Highlight'
        : 'Pakoja më e lartë · Highlight pa kufi';
      composer.querySelector('button[type="submit"]').textContent = 'Publiko për 24 orë';
      composer.querySelector('.site-story-error').textContent = '';
      if (!composer.open) composer.showModal();
    } catch (error) { notice.textContent = error.message; }
  };
  section.querySelector('.site-story-add').addEventListener('click', event => window.openStoryComposer(event.currentTarget));
  window.addEventListener('autopjesa-session-changed', () => {
    if (pendingStory && currentUser()) window.openStoryComposer(returnFocus);
  });


  const form = composer.querySelector('form');
  form.elements.highlight.addEventListener('change', () => {
    form.querySelector('button[type="submit"]').textContent = form.elements.highlight.checked ? 'Publiko si Highlight' : 'Publiko për 24 orë';
  });

  let previewUrl;
  const preview = composer.querySelector('img');
  function clearPreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    preview.removeAttribute('src');
    preview.hidden = true;
  }
  form.elements.photo.addEventListener('change', () => {
    clearPreview();
    const file = form.elements.photo.files[0];
    if (!file) return;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
      composer.querySelector('.site-story-error').textContent = 'Zgjidh JPG, PNG ose WebP deri në 8 MB.';
      form.elements.photo.value = '';
      return;
    }
    composer.querySelector('.site-story-error').textContent = '';
    previewUrl = URL.createObjectURL(file);
    preview.src = previewUrl;
    preview.hidden = false;
  });
  composer.addEventListener('close', () => { if (!form.querySelector('[type=submit]').disabled) { form.reset(); clearPreview(); } });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = form.querySelector('[type=submit]');
    const error = composer.querySelector('.site-story-error');
    const file = form.elements.photo.files[0];
    if (!file) { error.textContent = 'Zgjidh një fotografi.'; return; }
    submit.disabled = true;
    error.textContent = '';
    try {
      const photo = await photoAsData(file);
      const isHighlight = form.elements.highlight.checked;
      await api('stories', {photo, caption:form.elements.caption.value.trim(), highlight:isHighlight});
      form.reset();
      clearPreview();
      composer.close();
      await load();
      toast(isHighlight ? 'Highlight u publikua gjatë pakos aktive.' : 'Story u publikua për 24 orë.');
    } catch (err) { error.textContent = err.message; }
    finally { submit.disabled = false; }
  });
  const contact = document.createElement('button');
  contact.type = 'button';
  contact.dataset.storyContact = '';
  contact.className = 'site-story-contact';
  contact.innerHTML = '<span>Shkruaji shitësit…</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21 3-6 18-4-8-8-4 18-6ZM11 13l10-10"/></svg>';
  viewer.querySelector('.site-story-view-actions').before(contact);
  const inboxButton = document.createElement('button');
  inboxButton.type = 'button';
  inboxButton.className = 'site-story-inbox-button';
  inboxButton.textContent = 'Mesazhet e story-ve';
  section.querySelector('.site-story-add').before(inboxButton);
  const menuInboxButton = inboxButton.cloneNode(true);
  document.getElementById('chat-inbox-modal').querySelector('h2').after(menuInboxButton);
  const chat = document.createElement('dialog');
  chat.className = 'site-parts-dialog site-story-chat';
  chat.setAttribute('aria-labelledby', 'site-story-chat-title');
  chat.innerHTML = '<div class="site-parts-dialog-head"><h2 id="site-story-chat-title">Mesazhet e story-ve</h2><button type="button" aria-label="Mbyll bisedën" data-chat-close>×</button></div><button type="button" data-chat-back hidden>← Të gjitha bisedat</button><p class="site-story-chat-context"></p><div class="site-story-chat-list"></div><form hidden><label>Mesazhi<textarea name="text" required maxlength="2000" rows="2" placeholder="Shkruaj mesazhin…"></textarea></label><button type="submit">Dërgo →</button></form><p role="status" class="site-story-chat-status"></p>';
  document.body.append(chat);
  const chatList = chat.querySelector('.site-story-chat-list');
  const chatForm = chat.querySelector('form');
  const chatStatus = chat.querySelector('.site-story-chat-status');
  let chatConversation = null, chatStory = null, chatVersion = 0, pendingContact = null;
  chat.querySelector('[data-chat-close]').addEventListener('click', () => chat.close());
  chat.addEventListener('close', () => { chatVersion++; });
  window.openStoryInbox = openInbox;
  async function openInbox() {
    viewer.close();
    closeModals();
    chatConversation = null;
    chatStory = null;
    const version = ++chatVersion;
    chatForm.hidden = true;
    chat.querySelector('[data-chat-back]').hidden = true;
    chat.querySelector('h2').textContent = 'Mesazhet e story-ve';
    chat.querySelector('.site-story-chat-context').textContent = '';
    chatStatus.textContent = '';
    chatList.replaceChildren();
    try {
      const result = await api('story-conversations');
      if (version !== chatVersion) return;
      for (const thread of result.conversations) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'site-story-thread';
        const name = document.createElement('strong');
        name.textContent = thread.name;
        const snippet = document.createElement('small');
        snippet.textContent = thread.lastMessage || 'Bisedë nga story';
        button.append(name, snippet);
        button.addEventListener('click', () => openThread(thread));
        chatList.append(button);
      }
      if (!result.conversations.length) chatStatus.textContent = 'Ende nuk ke mesazhe nga story-t.';
      if (!chat.open) chat.showModal();
    } catch (error) {
      if (error.message.includes('Hyr në llogari')) { openAuth('login'); toast(error.message); }
      else notice.textContent = error.message;
    }
  }
  async function refreshMessages() {
    if (!chatConversation) return;
    const version = chatVersion, id = chatConversation;
    const data = await api('story-messages?conversation=' + encodeURIComponent(id));
    if (version !== chatVersion || id !== chatConversation || !chat.open) return;
    const nearBottom = chatList.scrollHeight-chatList.scrollTop-chatList.clientHeight < 70;
    const previous = chatList.lastElementChild?.dataset.messageId;
    chatList.replaceChildren();
    for (const message of data.messages) {
      const bubble = document.createElement('div');
      bubble.className = 'site-story-message' + (message.own ? ' own' : '');
      bubble.dataset.messageId = message.id;
      const text = document.createElement('p');
      text.textContent = message.text;
      const time = document.createElement('small');
      time.textContent = new Date(message.created).toLocaleString('sq-XK');
      bubble.append(text,time);
      if(!message.own&&window.messageReportButton)bubble.append(window.messageReportButton('story',id,message.id));
      chatList.append(bubble);
    }
    if (nearBottom || previous !== chatList.lastElementChild?.dataset.messageId) chatList.scrollTop = chatList.scrollHeight;
  }
  function setupThread(name, caption) {
    chatVersion++;
    chatForm.reset();
    chatForm.hidden = false;
    chat.querySelector('[data-chat-back]').hidden = false;
    chat.querySelector('h2').textContent = name;
    chat.querySelector('.site-story-chat-context').textContent = caption || 'Bisedë nga story';
    chatList.replaceChildren();
    chatStatus.textContent = '';
    if (!chat.open) chat.showModal();
  }
  async function openThread(thread) {
    chatStory = null;
    chatConversation = thread.id;
    setupThread(thread.name, thread.caption);
    try { await refreshMessages(); }
    catch (error) { chatStatus.textContent = error.message; }
  }
  async function writeToSeller(story) {
    viewer.close();
    try {
      const {user} = await api('session');
      if (!user) { pendingContact = story; openAuth('login'); toast('Hyr në llogari për t’i shkruar shitësit.'); return; }
      chatStory = story.id;
      chatConversation = null;
      setupThread(story.seller, story.caption);
      chatForm.elements.text.focus();
    } catch (error) { notice.textContent = error.message; }
  }
  contact.addEventListener('click', () => {
    const story = stories.find(item => item.id === activeId);
    if (story) writeToSeller(story);
  });
  inboxButton.addEventListener('click', openInbox);
  menuInboxButton.addEventListener('click', openInbox);
  chat.querySelector('[data-chat-back]').addEventListener('click', openInbox);
  chatForm.addEventListener('submit', async event => {
    event.preventDefault();
    const text = chatForm.elements.text.value.trim();
    if (!text) return;
    const button = chatForm.querySelector('button');
    const version = chatVersion;
    button.disabled = true;
    chatStatus.textContent = '';
    try {
      const result = await api('story-messages', {text, conversationId:chatConversation || '', storyId:chatStory || ''});
      if (version !== chatVersion) return;
      chatConversation = result.conversationId;
      chatStory = null;
      chatForm.reset();
      await refreshMessages();
      chatStatus.textContent = 'Mesazhi u dërgua.';
    } catch (error) { if (version === chatVersion) chatStatus.textContent = error.message; }
    finally { button.disabled = false; }
  });
  window.addEventListener('autopjesa-session-changed', () => {
    chatVersion++;
    chat.close();
    if (pendingContact && currentUser()) {
      const story = pendingContact;
      pendingContact = null;
      writeToSeller(story);
    }
  });
  setInterval(() => {
    if (chat.open && chatConversation && !document.hidden)
      refreshMessages().catch(error => { chatStatus.textContent = error.message; });
  }, 10000);

  window.addEventListener('story-boost-earned', load);
  window.addEventListener('focus', load);
  window.addEventListener('autopjesa-session-changed', load);
  setInterval(() => { if (!document.hidden) load(); }, 60000);
  load();
})();
