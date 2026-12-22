'use strict';

function canViewReports(user) {
  const ids = (process.env.AUTOPJESA_REPORT_IDS || '').split(',').map(id => id.trim()).filter(Boolean);
  return Boolean(user && !user.blocked && ids.includes(user.id));
}

function customerReport(users, state, payments, now) {
  const accounts = new Map(users.map(user => [user.email, {
    username: user.username, name: user.businessName || user.name,
    business: user.accountType === 'business', blocked: Boolean(user.blocked),
    posts: 0, sold: 0, hidden: 0, promoted: 0, plans: [], expired: false, pending: false
  }]));
  const promotions = new Map((state.listingPromotions || []).map(p => [p.listingId, p]));
  for (const item of state.listings) {
    const row = accounts.get(item.email);
    if (!row) continue;
    row.posts++;
    if (item.status === 'sold') row.sold++;
    else if (item.adminHidden) row.hidden++;
    const promo = promotions.get(item.id);
    if (promo?.status !== 'paid' || promo.sellerEmail !== item.email || !(promo.startsAt <= now)) continue;
    if (promo.expiresAt <= now) row.expired = true;
    else if (promo.expiresAt > now && item.status !== 'sold' && !item.adminHidden) row.promoted++;
  }
  for (const order of payments) {
    const row = accounts.get(order.sellerEmail);
    if (!row || order.test || (order.test == null && process.env.PAYMENT_TEST === '1')) continue;
    if (order.status === 'pending') row.pending = true;
    const start = Number(order.paidAt || order.createdAt);
    const end = start + Number(order.durationDays) * 86400000;
    if (order.status !== 'paid' || !(start > 0 && start <= now && end > start) || !(order.amountCents > 0)) continue;
    if (end <= now) row.expired = true;
    else row.plans.push({plan: order.plan, expiresAt: end});
  }
  const rows = Array.from(accounts.values());
  for (const row of rows) {
    row.paid = row.plans.length > 0 || row.promoted > 0;
    row.active = row.posts - row.sold - row.hidden;
  }
  return {rows, generatedAt: now};
}

module.exports = {canViewReports, customerReport};
