(() => {
  const panel = document.createElement('section');
  panel.id = 'ap-rewards';
  document.getElementById('account-menu-publish').before(panel);
  const intro = document.querySelector('.auth-content-head .modal-intro');
  let data, failed = false, timer;
  const english = () => document.documentElement.lang === 'en';
  window.visitPackage = email => {
    if (!data || currentUser()?.id !== data.accountId || currentUser()?.email !== email) return null;
    const now = Date.now();
    const week = data.weeks.find(w => w.activatedAt <= now && now < w.expiresAt);
    return week && {...week,sellerEmail:email};
  };
  function draw() {
    const en = english();
    if (intro) intro.textContent = en
      ? 'Earn 10 points on your first signed-in visit each day. Get 7 free days of Plus for every 100 points.'
      : 'Fito 10 pikë me vizitën e parë të ditës në llogari. Për çdo 100 pikë merr 7 ditë Plus falas.';
    const user = currentUser();
    const reward = user && data?.accountId === user.id ? data : null;
    const {points=0,target=100,daily=10,days=7} = reward || {};
    const title = en ? 'Visit rewards' : 'Pikët e mia';
    let text = en ? '+'+daily+' points daily · '+target+' points for '+days+' free days of Plus'
                  : '+'+daily+' pikë në ditë · '+target+' pikë për '+days+' ditë Plus falas';
    if (!user) text = (en ? 'Sign in to earn 10 points daily. ' : 'Hyr për të fituar 10 pikë në ditë. ') +
      (en ? '100 points unlock a free week of Plus.' : 'Me 100 pikë fiton një javë Plus falas.');
    if (user && failed) text = en ? 'Could not load points. Reload to retry.' : 'Pikët nuk u ngarkuan. Rifresko faqen për të provuar përsëri.';
    const now = Date.now();
    const dates = (reward?.weeks || []).filter(w => w.expiresAt > now).map(w => {
      const queued = w.activatedAt > now;
      const date = new Date(queued ? w.activatedAt : w.expiresAt);
      return '<small>' + (queued ? (en?'Free Plus starts ':'Plus falas fillon më ') : (en?'Free Plus until ':'Plus falas deri më ')) +
        date.toLocaleString(en?'en-GB':'sq-AL',{dateStyle:'short',timeStyle:'short'}) + '</small>';
    });
    panel.innerHTML = '<strong><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C2 8 5 0 9 4l3 4 3-4c4-4 7 4-3 4Z"/></svg>' +
      title + (reward?'<output>'+points+' / '+target+'</output>':'') + '</strong>' +
      (reward?'<progress aria-label="'+title+'" max="'+target+'" value="'+points+'"></progress>':'') +
      '<small>'+text+'</small>'+dates.join('');
    clearTimeout(timer);
    const next = reward?.weeks.flatMap(w=>[w.activatedAt,w.expiresAt]).filter(time=>time>now);
    if (next?.length) timer = setTimeout(refresh,Math.min(2147483647,Math.min(...next)-now+50));
  }
  function refresh() {
    draw();
    updateSellerPackageSummary();
    updateListingPackageLimit();
    renderListings();
  }
  window.visitRewards = async user => {
    try {
      const response = await fetch('/api/rewards/visit',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
      if (!response.ok) throw Error();
      const result = await response.json();
      if (currentUser()?.id !== user.id || result.accountId !== user.id) return;
      data = result;
      failed = false;
    } catch {
      if (currentUser()?.id === user.id) { failed = true; draw(); }
      return;
    }
    refresh();
    if (data.earned) toast(english()?'You earned 7 free days of Plus!':'Fitove 7 ditë Plus falas!');
  };
  document.getElementById('account-menu-logout').addEventListener('click',()=>{ data=null; failed=false; queueMicrotask(draw); });
  new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  draw();
})();
