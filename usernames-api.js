'use strict';
const reserved = new Set('api assets dyqani admin login register logout auth account settings profile autopjesa www support help contact mail static css2 netlify'.split(' '));
function valid(value) {
  return typeof value === 'string' && value.length >= 2 && value.length <= 48 &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && !reserved.has(value);
}
function candidate(account,n=1) {
  const label = account.businessName || account.name.trim().split(/\s+/)[0];
  const slug = label.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[^a-z0-9]+/g,'-').slice(0,36).replace(/^-|-$/g,'');
  return (valid(slug) ? slug : 'user')+(n===1?'':'-'+n);
}
function assign(accounts) {
  const used = new Set(accounts.map(a=>a.username).filter(valid));
  let changed = false;
  for (const a of accounts) {
    if (valid(a.username)) continue;
    let n=1;
    while (used.has(candidate(a,n))) n++;
    a.username=candidate(a,n);
    used.add(a.username);
    changed=true;
  }
  return changed;
}
module.exports={valid,candidate,assign};
