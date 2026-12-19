'use strict';
const { randomUUID } = require('node:crypto');
const daily = 10, target = 100, days = 7;
const day = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Belgrade',year:'numeric',month:'2-digit',day:'2-digit'});
function visit(previous, now = Date.now(), paidUntil = 0) {
  const today = day.format(now);
  const credited = !previous || previous.lastDay < today;
  const points = (previous?.points || 0) + (credited ? daily : 0);
  const earned = credited && points >= target;
  const weeks = (previous?.weeks || []).filter(w => w.expiresAt > now);
  if (earned) {
    const activatedAt = Math.max(now, paidUntil, ...weeks.map(w => w.expiresAt));
    weeks.push({id:'reward-'+randomUUID(),plan:'plus',status:'active',source:'visits',postLimit:30,
      durationDays:days,activatedAt,expiresAt:activatedAt+days*86400000,posts:[]});
  }
  const state = {lastDay:credited ? today : previous.lastDay,points:points % target,weeks};
  return {state, result:{daily,target,days,points:state.points,credited,earned,
    weeks:weeks.map(({posts,...week})=>({...week,used:posts.length}))}};
}
module.exports = { visit };
