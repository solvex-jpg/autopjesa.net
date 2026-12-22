(() => {
  const panel = document.createElement('section');
  panel.id = 'ap-rewards';
  document.getElementById('account-menu-publish').before(panel);
  const intro = document.querySelector('.auth-content-head .modal-intro');
  const english = () => document.documentElement.lang === 'en';
  const localDate = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Belgrade'});
  let data, busy=false, failed=false, requestId=0, day=localDate.format(), banner;
  window.visitPackage = email => {
    if (!data || currentUser()?.id !== data.accountId || currentUser()?.email !== email) return null;
    const now = Date.now();
    const week = data.weeks.find(w => w.activatedAt <= now && now < w.expiresAt);
    return week && {...week,sellerEmail:email};
  };
  function draw() {
    const en = english(), user = currentUser();
    const reward = user && data?.accountId === user.id ? data : null;
    const {count=0,target=21,days=5,collected=false,boostUntil=0} = reward || {};
    const title = en ? 'Daily streak' : 'Ditë radhazi';
    const terms = en ? 'Tap Collect for '+target+' consecutive days to put your stories first for '+days+' days.'
      : 'Kliko Collect për '+target+' ditë radhazi që story-t e tua të dalin në krye për '+days+' ditë.';
    if (intro) intro.textContent = terms;
    const expiry = time => new Date(time).toLocaleString(en?'en-GB':'sq-AL',{dateStyle:'short',timeStyle:'short'});
    const active = boostUntil > Date.now();
    const status = failed ? (en?'Connection failed. Try again.':'Lidhja dështoi. Provo përsëri.') :
      active ? (en?'Stories first until ':'Story-t në krye deri më ')+expiry(boostUntil) :
      (en?'Miss a day and you start over.':'Nëse humbet një ditë, rifillon nga zero.');
    const label = busy ? '…' : failed ? (en?'Retry':'Provo sërish') : collected ? (en?'✓ Collected today':'✓ U mblodh sot') : 'Collect';
    const button = '<button type="button" class="ap-collect" '+(busy || (collected && !failed)?'disabled':'')+'>'+label+'</button>';
    const score = reward ? '<output>'+count+' / '+target+'</output>' : '';
    panel.innerHTML = '<strong>'+title+score+'</strong><progress aria-label="'+title+'" max="'+target+'" value="'+count+'"></progress>'+
      '<small>'+terms+'</small><small>'+status+'</small>'+button;
    for (const week of reward?.weeks || []) {
      if (week.expiresAt > Date.now()) {
        const line = document.createElement('small');
        line.textContent = (en?'Free Plus until ':'Plus falas deri më ')+expiry(week.expiresAt);
        panel.append(line);
      }
    }
    if (banner) banner.innerHTML = '<div><strong>'+title+' '+score+'</strong><small>'+(active || failed ? status : terms)+'</small></div>'+button;
  }
  async function sync(user, collect=false) {
    const id = ++requestId;
    busy=true;
    draw();
    try {
      const response = await fetch('/api/rewards/'+(collect?'collect':'visit'),collect ?
        {method:'POST',headers:{'Content-Type':'application/json'},body:'{}'} : {cache:'no-store'});
      if (!response.ok) throw Error();
      const result = await response.json();
      if (result.accountId !== user.id) throw Error();
      if (id !== requestId || currentUser()?.id !== user.id) return;
      data=result;
      failed=false;
      day=localDate.format();
    } catch {
      if (id === requestId) failed=true;
      return;
    } finally {
      if (id === requestId) { busy=false; draw(); }
    }
    if (data.earned) {
      window.dispatchEvent(new Event('story-boost-earned'));
      toast(english()?'Your stories are first for 5 days!':'Story-t e tua do të jenë në krye për 5 ditë!');
    } else if (data.credited) toast((english()?'Day ':'Dita ')+data.count+' / '+data.target+' ✓');
    if (data.weeks.length) { updateSellerPackageSummary(); updateListingPackageLimit(); renderListings(); }
  }
  function claim(event) {
    if (!event.target.closest('.ap-collect') || busy) return;
    const user=currentUser();
    if (!user) return openAuth('login');
    sync(user,!failed);
  }
  panel.addEventListener('click',claim);
  window.visitRewards = user => sync(user);
  window.mountStoryCollect = node => {
    banner=node;
    banner.addEventListener('click',claim);
    draw();
  };
  document.getElementById('account-menu-logout').addEventListener('click',()=>{
    requestId++; data=null; busy=failed=false; queueMicrotask(draw);
  });
  function rollover() {
    if (!document.hidden && !busy && currentUser() && day !== localDate.format()) sync(currentUser());
  }
  setInterval(rollover,15000);
  document.addEventListener('visibilitychange',rollover);
  new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  draw();
})();
