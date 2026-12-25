(() => {
  const invite=new URLSearchParams(location.search).get('invite');
  if(invite && /^[a-z0-9-]{2,48}$/.test(invite))sessionStorage.setItem('ap-invite',invite);
  const request = async (path, options = {}) => {
    const response = await fetch(path, { credentials: 'same-origin', ...options, headers: { 'content-type': 'application/json', ...(options.headers || {}) } }).catch(() => { throw new Error('Nuk u lidhëm me serverin. Kontrollo internetin dhe provo përsëri.'); });
    const result = await response.json().catch(() => null);
    if (!result || typeof result !== 'object' || (response.ok && ['/api/auth/register','/api/auth/login'].includes(path) && !result.user?.email && !(path==='/api/auth/login' && response.status===202 && result.requiresTwoFactor && /^[a-f0-9]{64}$/.test(result.challenge)))) {
      throw new Error('Serveri i llogarive nuk u përgjigj. Provo përsëri.');
    }
    if (!response.ok) throw Object.assign(new Error(result.message || 'Lidhja me serverin dështoi.'), { status: response.status, code: result.error });
    return result;
  };
  const body = value => JSON.stringify(value);
  const privateKeys = ['autopjese-chats-v1', 'autopjese-appointments-v1', 'autopjese-cart-v1', 'autopjese-orders-v1', 'autopjese-business-promotion-requests'];
  const accountDataFor = email => Object.fromEntries(privateKeys.map(key => {
    let value;
    try { value = JSON.parse(localStorage.getItem(key) || '[]'); } catch { value = []; }
    if (Array.isArray(value)) value = value.filter(item => key === 'autopjese-chats-v1' ? item.buyerEmail === email || item.sellerEmail === email : key === 'autopjese-appointments-v1' ? item.sellerEmail === email || item.customerEmail === email : key === 'autopjese-cart-v1' || key === 'autopjese-orders-v1' ? item.buyerEmail === email : item.sellerEmail === email);
    return [key, value];
  }));
  const putAccountData = (email, data = accountDataFor(email)) => request('/api/account-data', { method: 'PUT', body: body({ data }) });
  let accountDataTimer;
  const scheduleAccountDataSync = () => {
    clearTimeout(accountDataTimer);
    accountDataTimer = setTimeout(() => {
      const user = currentUser();
      if (user) putAccountData(user.email).catch(() => {});
    }, 350);
  };
  let listingRevision = 0;
  const syncAccountData = async user => {
    const snapshot = listingRevision;
    const [remote, remoteListings] = await Promise.all([request('/api/account-data').catch(() => ({ data: {} })), request('/api/listings').catch(() => null)]);
    if (currentUser()?.email !== user.email) return;
    const localData = accountDataFor(user.email), hasRemoteData = Object.values(remote.data || {}).some(value => Array.isArray(value) && value.length);
    if (hasRemoteData) {
      for (const key of privateKeys) if (Object.hasOwn(remote.data, key)) {
        const value = remote.data[key];
        originalSetItem.call(localStorage, key, JSON.stringify(value));
        if (key === 'autopjese-chats-v1') chats = value;
        if (key === 'autopjese-appointments-v1') appointments = value;
        if (key === 'autopjese-cart-v1') cart = value;
        if (key === 'autopjese-orders-v1') customerOrders = value;
      }
    } else if (Object.values(localData).some(value => Array.isArray(value) && value.length)) {
      await putAccountData(user.email, localData).catch(() => {});
    }
    if (currentUser()?.email !== user.email) return;
    if (Array.isArray(remoteListings?.listings) && snapshot === listingRevision) {
      const stored = new Map(remoteListings.listings.map(item => [item.id, item]));
      const local = new Map([...(savedListings || []), ...listings].filter(item => item.email === user.email).map(item => [item.id,item]));
      const missing = [...local.values()].filter(item => !stored.has(item.id));
      listings = [...listings.filter(item => !item.email), ...missing, ...stored.values()];
      if (missing.length) saveListings(missing).catch(() => toast('Disa postime lokale nuk u sinkronizuan.'));
      try { localStorage.setItem(STORAGE.listings, JSON.stringify(listings)); } catch {}
    }
    renderAccount(); renderListings(); renderCustomerOrders();
    window.dispatchEvent(new Event('autopjese-data-synced'));
  };
  const originalSetItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) {
    originalSetItem.call(this, key, value);
    if (this === localStorage && privateKeys.includes(String(key))) scheduleAccountDataSync();
  };
  const saveListings = items => request('/api/listings', { method:'PATCH', body:body({listings:items}) });
  if (location.protocol !== 'file:') window.saveMarketPart = async item => {
    await saveListings([item]);
    listingRevision++;
    if (String(item.businessPackageId).startsWith('reward-')) {
      const saved = await request('/api/listings?id='+encodeURIComponent(item.id)).catch(()=>null);
      if (saved?.listings?.length) {
        item.rewardUntil = saved.listings[0].rewardUntil;
        item.businessPackageId = saved.listings[0].businessPackageId;
      }
    }
  };
  const setSignedInUser = user => {
    users = users.filter(item => item.email !== user.email).concat(user);
    currentEmail = user.email;
    sessionStorage.setItem('autopjese-session', user.email);
    try { localStorage.setItem(STORAGE.users, JSON.stringify(users)); } catch {}
    renderAccount();
    window.visitRewards?.(user);
  };
  const finishLogin = user => {
    setSignedInUser(user);
    syncAccountData(user).catch(() => {});
    closeModals();
    toast('U lidhe me sukses. Llogaria ruhet në server.');
    if (['#shporta','#financat'].includes(location.hash)) openLinkedPage();
    else if (!user.location) openLocationSetup(); else continueAfterLocation();
  };

  const auth=document.getElementById('auth-form');
  const verify=document.getElementById('verification-form');
  const codeInput=document.getElementById('verification-code');
  const resend=document.getElementById('resend-code');
  const verifyError=document.getElementById('verification-error');
  const tr=(sq,en)=>document.documentElement.lang==='en'?en:sq;
  const login=data=>request('/api/auth/login',{method:'POST',body:body(data)});
  // Use elapsed time so switching tabs does not extend the wait.
  function resendControl(button,form){
    let until=0,timer;
    function refresh(){
      clearTimeout(timer);
      const seconds=Math.max(0,Math.ceil((until-Date.now())/1000));
      button.disabled=seconds>0||form.querySelector('[type=submit]').disabled;
      button.textContent=tr('Dërgo kod të ri','Send a new code')+(seconds?' ('+seconds+' s)':'');
      if(seconds)timer=setTimeout(refresh,1000);
    }
    return {refresh,start(){until=Date.now()+60000;refresh()}};
  }
  const loginWait=resendControl(resend,verify);
  function promptCode(email,challenge){
    loginWait.start();
    pendingLogin={email,challenge};
    auth.hidden=true;
    auth.elements.password.value='';
    verify.reset();
    verifyError.textContent='';
    document.getElementById('verification-step').hidden=false;
    document.getElementById('auth-privacy-note').hidden=true;
    document.getElementById('verification-copy').textContent=tr(
      'Shkruaj kodin që dërguam në '+email+'. Vlen për 5 minuta.',
      'Enter the code sent to '+email+'. It expires in 5 minutes.');
    codeInput.focus();
  }
  auth.addEventListener('submit',async event=>{
    event.preventDefault();
    const submit=document.getElementById('auth-submit'),error=document.getElementById('auth-error');
    if(submit.disabled)return;
    const form=new FormData(auth),email=String(form.get('email')).trim().toLowerCase(),password=form.get('password');
    submit.disabled=true;
    error.textContent='';
    try{
      if(authMode==='register'){
        const data={email,password,name:form.get('name'),phone:form.get('phone'),accountType:form.get('accountType'),
          businessName:form.get('businessName'),invite:sessionStorage.getItem('ap-invite')};
        const {user}=await request('/api/auth/register',{method:'POST',body:body(data)});
        sessionStorage.removeItem('ap-invite');
        auth.reset();
        setSignedInUser(user);
        syncAccountData(user).catch(()=>{});
        closeModals();
        toast('Llogaria u krijua dhe u ruajt në server.');
        openLocationSetup();
        return;
      }
      const result=await login({email,password});
      if(!result.requiresTwoFactor)throw new Error('Verifikimi me email nuk është i disponueshëm.');
      if(authMode==='login')promptCode(email,result.challenge);
    }catch(err){error.textContent=err.message}
    finally{submit.disabled=false}
  });
  async function complete(action){
    const current=pendingLogin,submit=verify.querySelector('button[type="submit"]');
    if(!current||submit.disabled||(action==='resend'&&resend.disabled))return;
    submit.disabled=resend.disabled=true;
    verifyError.textContent='';
    try{
      const result=await login({...current,action,code:action==='verify'?codeInput.value.trim():undefined});
      if(current!==pendingLogin)return;
      if(action==='resend'){
        promptCode(current.email,result.challenge);
        toast(tr('Kodi i ri u dërgua me email.','A new code was sent by email.'));
        return;
      }
      pendingLogin=null;
      auth.reset();verify.reset();
      finishLogin(result.user);
    }catch(err){
      if(current===pendingLogin){verifyError.textContent=err.message;codeInput.select()}
    }finally{submit.disabled=false;loginWait.refresh()}
  }
  verify.addEventListener('submit',event=>{event.preventDefault();complete('verify')});
  resend.addEventListener('click',()=>complete('resend'));
  document.getElementById('verification-back').addEventListener('click',()=>openAuth('login',pendingPublish));

  const recovery=document.getElementById('recover-form');
  const fields=recovery.elements, recoverSubmit=recovery.querySelector('[type=submit]');
  const recoverError=document.getElementById('recover-error'), renew=document.getElementById('recover-resend');
  const recoveryWait=resendControl(renew,recovery);
  let resetState;
  function recoveryStep(challenge){
    resetState={challenge,sentAt:challenge?Date.now():0};
    if(challenge)recoveryWait.start();
    fields.email.readOnly=Boolean(challenge);
    fields.code.disabled=fields.newPassword.disabled=renew.hidden=document.getElementById('recover-details').hidden=!challenge;
    fields.code.value='';
    recoverError.textContent='';
    recoverSubmit.textContent=challenge?tr('Ndrysho fjalëkalimin','Change password'):tr('Dërgo kodin me email','Email me a code');
    document.getElementById('recover-copy').textContent=challenge?
      tr('Nëse llogaria ekziston, kontrollo emailin. Kodi vlen 5 minuta.','If the account exists, check your email. The code expires in 5 minutes.'):
      tr('Shkruaj emailin e llogarisë.','Enter your account email.');
    (challenge?fields.code:fields.email).focus();
  }
  document.getElementById('forgot-password').onclick=()=>{
    recovery.reset();
    fields.email.value=auth.elements.email.value;
    auth.elements.password.value='';
    auth.hidden=true;
    recovery.hidden=false;
    document.getElementById('auth-title').textContent=tr('Rikthe fjalëkalimin','Reset password');
    recoveryStep();
  };
  function backToLogin(){
    resetState=null;
    auth.elements.email.value=fields.email.value;
    recovery.reset();
    openAuth('login',pendingPublish);
  }
  document.getElementById('recover-back').onclick=backToLogin;
  async function recover(reset){
    if(recoverSubmit.disabled)return;
    if(!reset&&resetState?.sentAt&&Date.now()-resetState.sentAt<60000){
      recoverError.textContent=tr('Prit një minutë para se të kërkosh kod të ri.','Wait one minute before requesting another code.');
      return;
    }
    const state=resetState;
    const data={email:fields.email.value.trim(),action:reset?'reset':'request'};
    if(reset)Object.assign(data,{challenge:state.challenge,code:fields.code.value,newPassword:fields.newPassword.value});
    recoverSubmit.disabled=renew.disabled=true;
    recoverError.textContent='';
    try{
      const result=await request('/api/auth/recovery',{method:'POST',body:body(data)});
      if(recovery.hidden||resetState!==state)return;
      if(reset&&result.ok){
        backToLogin();
        toast(tr('Fjalëkalimi u ndryshua. Hyr përsëri.','Password changed. Sign in again.'));
      }else if(result.challenge)recoveryStep(result.challenge);
      else throw Error(tr('Provo përsëri.','Try again.'));
    }catch(err){recoverError.textContent=err.message}
    finally{recoverSubmit.disabled=false;recoveryWait.refresh()}
  }
  recovery.onsubmit=event=>{event.preventDefault();recover(Boolean(resetState?.challenge))};
  renew.onclick=()=>recover(false);

  const previousSaveUsers = saveUsers;
  let profileSyncTimer;
  saveUsers = function () {
    previousSaveUsers();
    clearTimeout(profileSyncTimer);
    profileSyncTimer = setTimeout(() => {
      const user = currentUser();
      if (user) request('/api/auth/profile', { method: 'PATCH', body: body({...user,twoFactor:undefined}) }).then(result => {
        if (result.user && currentUser()?.email === result.user.email) {
          users = users.map(item => item.email === result.user.email ? result.user : item);
          try { localStorage.setItem(STORAGE.users, JSON.stringify(users)); } catch {}
        }
      }).catch(() => {});
    }, 250);
  };

  document.getElementById('account-menu-logout').addEventListener('click', () => { request('/api/auth/logout', { method: 'POST', body: '{}' }).catch(() => {}); }, true);
  // Resolve shared links only after checking the server session.
  function openLinkedPage() {
    const hash = location.hash;
    if (hash === '#kycje' || hash === '#regjistrim') {
      history.replaceState(null, '', location.pathname + location.search + '#kryefaqja');
      if (!currentUser()) openAuth(hash === '#kycje' ? 'login' : 'register');
      else document.getElementById('account-button').click();
    } else if (hash === '#shporta' || hash === '#financat') {
      if (!currentUser()) openAuth('login');
      else if (hash === '#shporta') openCustomerOrders();
      else openFinancePage();
    }
  }
  window.addEventListener('hashchange', () => {
    if (['#kycje','#regjistrim'].includes(location.hash)) openLinkedPage();
  });
  request('/api/auth/me').then(({ user }) => {
    if (!user) {
      if (currentEmail) { currentEmail = ''; sessionStorage.removeItem('autopjese-session'); renderAccount(); }
      request('/api/listings').then(result => {
        if (currentUser() || !Array.isArray(result.listings)) return;
        listings = [...listings.filter(item => !item.email), ...result.listings];
        renderListings();
      }).catch(() => {});
      return;
    }
    setSignedInUser(user);
    touchDevice(user);
    renderAccount();
    syncAccountData(user).catch(() => {});
  }).catch(() => {}).finally(openLinkedPage);
})();
