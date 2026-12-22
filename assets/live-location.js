(() => {
  const el = id => document.getElementById(id);
  const tr = (sq,en) => document.documentElement.lang === 'en' ? en : sq;
  const setup = {
    modal:el('location-modal'), input:el('location-setup-input'),
    button:el('use-current-location'), note:el('location-form-note')
  };
  const profile = {
    modal:el('account-settings-modal'), input:el('profile-location'),
    button:el('profile-use-current-location'), note:el('profile-location-status')
  };
  let running = null;
  function label(view, active) {
    view.button.textContent = active ? tr('Ndalo lokacionin live','Stop live location') :
      tr('Përdor lokacionin live','Use live location');
    view.button.setAttribute('aria-pressed',String(active));
  }
  function stop(message = '') {
    const session = running;
    if (!session) return;
    running = null;
    if (session.id != null) navigator.geolocation.clearWatch(session.id);
    label(session.view,false);
    session.view.note.textContent = message;
    delete session.view.note.dataset.live;
  }
  function start(view) {
    stop();
    const user = currentUser();
    if (!user || !view.modal.classList.contains('open') || document.hidden) return;
    const geo = navigator.geolocation;
    if (!window.isSecureContext || !geo?.watchPosition) {
      view.note.textContent = tr('Lokacioni live nuk është i disponueshëm. Shkruaj qytetin ose adresën.',
        'Live location is unavailable. Enter a city or address.');
      return;
    }
    const session = {view, account:user.id || user.email};
    running = session;
    label(view,true);
    view.note.textContent = tr('Lejo vendndodhjen në pajisje për të marrë koordinatat…',
      'Allow location access on your device to get coordinates…');
    function active() {
      if (running !== session) return false;
      const user = currentUser();
      if (!user || (user.id || user.email) !== session.account || document.hidden || !view.modal.classList.contains('open')) {
        stop();
        return false;
      }
      return true;
    }
    function error(reason) {
      if (!active()) return;
      stop(reason?.code === 1
        ? tr('Leja u refuzua. Shkruaj adresën ose lejo vendndodhjen në cilësimet e shfletuesit.',
          'Permission denied. Enter your address or allow location in browser settings.')
        : tr('Nuk u gjet vendndodhja. Provo përsëri ose shkruaj adresën.',
          'Could not locate you. Retry or enter your address.'));
    }
    function update({coords,timestamp}) {
      if (!active()) return;
      const {latitude,longitude,accuracy} = coords;
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude)>90 || Math.abs(longitude)>180) return error();
      if (view === setup) el('location-error').textContent='';
      view.input.value = latitude.toFixed(6)+', '+longitude.toFixed(6);
      const clock = new Date(timestamp || Date.now()).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'});
      view.note.dataset.live='true';
      view.note.textContent = 'Live · '+clock+(Number.isFinite(accuracy)?' · ±'+Math.ceil(accuracy)+' m':'')+
        tr(' · Ende pa u ruajtur',' · Not saved yet');
    }
    try {
      session.id = geo.watchPosition(update,error,{enableHighAccuracy:true,maximumAge:0,timeout:15000});
      if (session !== running && session.id != null) geo.clearWatch(session.id);
    } catch { error(); }
  }
  function pause(){
    stop(tr('Lokacioni live u ndal. Mund ta rifillosh ose ta ndryshosh adresën.',
      'Live location stopped. Resume or edit your address.'));
  }
  for (const view of [setup,profile]) {
    label(view,false);
    view.button.addEventListener('click',()=>running?.view===view ? pause() : start(view));
    view.input.addEventListener('input',()=>{ if(running?.view===view)stop() });
    view.input.form.addEventListener('submit',()=>{ if(running?.view===view)stop() },true);
    new MutationObserver(()=>{
      if (!view.modal.classList.contains('open')){
        if(running?.view===view)stop();
        view.note.textContent='';
        view.input.value='';
      }
    }).observe(view.modal,{attributes:true,attributeFilter:['class']});
  }
  new MutationObserver(()=>{for(const v of [setup,profile]) label(v,running?.view===v)})
    .observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  window.addEventListener('pagehide',pause);
  el('account-menu-logout').addEventListener('click',()=>stop(),true);
  window.startLocationSetup = () => start(setup);
})();
