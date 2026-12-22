'use strict';
const target = 21, days = 5, msDay = 86400000;
const localDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone:'Europe/Belgrade', year:'numeric', month:'2-digit', day:'2-digit'
});

// Compare calendar days in Kosovo, including the 23- and 25-hour days around DST.
function visit(previous = {}, now = Date.now(), collect = false) {
  const today = localDate.format(now);
  const gap = (Date.parse(today) - Date.parse(previous.lastCollect)) / msDay;
  const credited = collect && (!previous.lastCollect || gap > 0);
  let count = gap === 0 || gap === 1 ? previous.count || 0 : 0;
  if (credited) count = count % target + 1;
  if (!credited && gap === 1 && count === target) count = 0;
  const earned = credited && count === target;
  const boostUntil = earned ? Math.max(now,previous.boostUntil||0) + days * msDay : previous.boostUntil > now ? previous.boostUntil : 0;
  // Preserve previously awarded Plus subscriptions through their expiry.
  const weeks = (previous.weeks || []).filter(w => w.expiresAt > now);
  const state = {...previous, count, boostUntil, weeks, lastCollect:credited ? today : previous.lastCollect};
  return {state,result:{target,days,count,credited,earned,boostUntil,today,collected:state.lastCollect === today,
    weeks:weeks.map(({posts,...week})=>({...week,used:posts.length}))}};
}
function rankStories(stories, now) {
  return stories.sort((a,b)=>Number(b.boostUntil > now)-Number(a.boostUntil > now) || b.created-a.created);
}
module.exports = {visit,rankStories};
