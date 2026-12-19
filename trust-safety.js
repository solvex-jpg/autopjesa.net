(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const authFetch = (url, options = {}) => fetch(url, { credentials: 'same-origin', ...options, headers: { 'content-type': 'application/json', ...(options.headers || {}) } });
  const reasonLabels = { suspicious: 'Mashtrim ose njoftim i dyshimtë', incorrect: 'Të dhëna të pasakta për pjesën', counterfeit: 'Dyshim për produkt të falsifikuar', inappropriate: 'Përmbajtje e papërshtatshme', scam: 'Mashtrim nga shitësi', fake_profile: 'Profil ose biznes i rremë', harassment: 'Ngacmim ose sjellje fyese', counterfeit_seller: 'Shitje e përsëritur e produkteve të falsifikuara', other: 'Arsye tjetër' };

  function ensureReportModal() {
    if (document.getElementById('listing-report-modal')) return;
    const modal = document.createElement('section');
    modal.className = 'modal listing-report-modal'; modal.id = 'listing-report-modal'; modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-labelledby', 'listing-report-title');
    modal.innerHTML = `<button class="modal-close" data-report-close aria-label="Mbyll">×</button><span class="trust-icon">⚑</span><h2 id="listing-report-title">Raporto njoftimin</h2><p class="modal-intro">Raporti dërgohet te ekipi i AUTOPJESA.NET për shqyrtim.</p><form id="listing-report-form"><input type="hidden" name="targetType" value="listing"><input type="hidden" name="listingId"><input type="hidden" name="sellerEmail"><label>Arsyeja<select name="reason" required><option value="">Zgjidh arsyen</option></select></label><label>Detaje shtesë <small>(opsionale)</small><textarea name="details" maxlength="600" rows="3" placeholder="Na ndihmon ta shqyrtojmë raportin…"></textarea></label><p class="form-error" id="listing-report-error" aria-live="polite"></p><button class="form-submit" type="submit">Dërgo raportin <span>→</span></button></form>`;
    document.body.append(modal);
    modal.querySelector('[data-report-close]').addEventListener('click', () => window.closeModals?.());
    modal.addEventListener('submit', async event => {
      if (event.target.id !== 'listing-report-form') return;
      event.preventDefault();
      const form = event.target, button = form.querySelector('button[type="submit"]'), error = modal.querySelector('#listing-report-error');
      const data = Object.fromEntries(new FormData(form)); button.disabled = true; error.textContent = '';
      try {
        const response = await authFetch('/api/reports', { method: 'POST', body: JSON.stringify(data) }), result = await response.json();
        if (!response.ok) throw new Error(result.error === 'already_reported' ? 'E ke raportuar tashmë këtë njoftim.' : result.error === 'not_signed_in' ? 'Hyr në llogari për të raportuar njoftimin.' : 'Raporti nuk u dërgua. Provo përsëri.');
        window.closeModals?.(); window.toast?.('Raporti u dërgua për shqyrtim.');
      } catch (errorValue) { error.textContent = errorValue.message || 'Serveri nuk është i lidhur. Raporti nuk u dërgua.'; }
      finally { button.disabled = false; }
    });
  }

  function addReportButton(listingId, sellerEmail) {
    const user = window.currentUser?.(), content = document.getElementById('detail-content');
    if (!user || user.email === sellerEmail || content.querySelector('[data-open-report]')) return;
    const button = document.createElement('button'); button.type = 'button'; button.className = 'listing-report-button'; button.dataset.openReport = listingId; button.textContent = '⚑ Raporto njoftimin';
    content.append(button);
    button.addEventListener('click', () => openReportModal('listing', { listingId }));
  }

  function openReportModal(targetType, { listingId = '', sellerEmail = '' } = {}) {
    ensureReportModal();
    const form = document.getElementById('listing-report-form'), modal = document.getElementById('listing-report-modal'), select = form.elements.reason;
    form.elements.targetType.value = targetType; form.elements.listingId.value = listingId; form.elements.sellerEmail.value = sellerEmail;
    const options = targetType === 'seller' ? ['scam', 'fake_profile', 'harassment', 'counterfeit_seller', 'other'] : ['suspicious', 'incorrect', 'counterfeit', 'inappropriate', 'other'];
    select.innerHTML = `<option value="">Zgjidh arsyen</option>${options.map(value => `<option value="${value}">${reasonLabels[value]}</option>`).join('')}`;
    modal.querySelector('#listing-report-title').textContent = targetType === 'seller' ? 'Raporto shitësin' : 'Raporto njoftimin';
    window.showModal?.('listing-report-modal');
  }

  const originalOpenDetail = window.openDetail;
  if (typeof originalOpenDetail === 'function') window.openDetail = function (id) {
    originalOpenDetail.call(this, id);
    const listing = (typeof listings !== 'undefined' ? listings : []).find(item => item.id === id);
    if (listing) addReportButton(listing.id, listing.email);
  };

  function ensureVerificationEditor() {
    const form = document.getElementById('profile-form'), businessLabel = document.getElementById('settings-business-field');
    if (!form || !businessLabel || document.getElementById('seller-verification-editor')) return;
    const box = document.createElement('fieldset'); box.className = 'seller-verification-editor'; box.id = 'seller-verification-editor';
    box.innerHTML = `<legend>Verifikimi i biznesit</legend><p>Dërgo të dhënat e biznesit për kontroll. Shenja shfaqet vetëm pasi ekipi ta miratojë kërkesën.</p><label>Numri i regjistrimit të biznesit<input name="verificationRegistration" maxlength="80" autocomplete="off" placeholder="p.sh. numri i regjistrimit"></label><label>Faqja e biznesit <small>(opsionale)</small><input name="verificationWebsite" type="url" maxlength="200" placeholder="https://…"></label><div class="verification-actions"><span id="seller-verification-status" aria-live="polite">Nuk është dërguar kërkesë.</span><button type="button" id="seller-verification-submit">Kërko verifikimin</button></div><small class="verification-disclaimer">Kërkesa kalon në shqyrtim manual; dërgimi nuk e verifikon automatikisht llogarinë.</small>`;
    businessLabel.insertAdjacentElement('afterend', box);
    document.getElementById('seller-verification-submit').addEventListener('click', submitVerification);
  }

  async function syncVerificationEditor() {
    ensureVerificationEditor();
    const user = window.currentUser?.(), box = document.getElementById('seller-verification-editor');
    if (!box || !user) return;
    box.hidden = user.accountType !== 'business';
    if (user.accountType !== 'business') return;
    document.getElementById('seller-verification-submit').disabled = false;
    try {
      const response = await authFetch('/api/seller-verification'), data = await response.json();
      if (!response.ok) throw new Error();
      const statusText = { none: 'Nuk është dërguar kërkesë.', pending: 'Në shqyrtim nga ekipi i AUTOPJESA.NET.', verified: 'Biznesi është verifikuar ✓', rejected: 'Kërkesa nuk u miratua. Mund ta dërgosh përsëri.' };
      document.getElementById('seller-verification-status').textContent = statusText[data.status] || statusText.none;
      if (data.status === 'verified') document.getElementById('seller-verification-submit').disabled = true;
    } catch { document.getElementById('seller-verification-status').textContent = 'Lidhu me serverin për të parë statusin.'; }
  }

  async function submitVerification() {
    const user = window.currentUser?.(), form = document.getElementById('profile-form'), status = document.getElementById('seller-verification-status'), button = document.getElementById('seller-verification-submit');
    if (!user || user.accountType !== 'business') return;
    const registrationNumber = form.elements.verificationRegistration.value.trim(), website = form.elements.verificationWebsite.value.trim();
    if (registrationNumber.length < 3) { status.textContent = 'Shkruaj numrin e regjistrimit të biznesit.'; form.elements.verificationRegistration.focus(); return; }
    button.disabled = true; status.textContent = 'Duke dërguar kërkesën…';
    try {
      const response = await authFetch('/api/seller-verification', { method: 'POST', body: JSON.stringify({ registrationNumber, website }) }), data = await response.json();
      if (!response.ok) throw new Error(data.error === 'not_signed_in' ? 'Hyr përsëri dhe provo sërish.' : 'Kërkesa nuk u dërgua. Kontrollo të dhënat.');
      status.textContent = data.verified ? 'Biznesi është verifikuar ✓' : 'Kërkesa u dërgua. Statusi: në shqyrtim.';
      window.toast?.('Kërkesa për verifikim u dërgua.');
    } catch (error) { status.textContent = error.message || 'Serveri nuk është i lidhur; kërkesa nuk u ruajt.'; }
    finally { button.disabled = false; }
  }

  const originalOpenSettings = window.openAccountSettings;
  if (typeof originalOpenSettings === 'function') window.openAccountSettings = function (...args) {
    const result = originalOpenSettings.apply(this, args); syncVerificationEditor(); loadModerationPanel(); return result;
  };

  const originalOpenSellerProfile = window.openSellerProfile;
  if (typeof originalOpenSellerProfile === 'function') window.openSellerProfile = function (email, ...args) {
    const result = originalOpenSellerProfile.call(this, email, ...args); addSellerReportButton(email); addVerifiedSellerBadge(email); return result;
  };
  function addSellerReportButton(email) {
    const user = window.currentUser?.(), identity = document.querySelector('.seller-profile-identity');
    if (!email || !user || user.email === email || !identity || identity.querySelector('[data-open-seller-report]')) return;
    const button = document.createElement('button'); button.type = 'button'; button.className = 'seller-report-button'; button.dataset.openSellerReport = email; button.innerHTML = '<span aria-hidden="true">⚑</span> Raporto shitësin';
    identity.append(button);
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-open-seller-report]');
    if (button) openReportModal('seller', { sellerEmail: button.dataset.openSellerReport });
  });
  async function addVerifiedSellerBadge(email) {
    if (!email) return;
    try {
      const response = await authFetch(`/api/seller-verification?sellerEmail=${encodeURIComponent(email)}`), data = await response.json();
      const identity = document.querySelector('.seller-profile-identity');
      if (response.ok && data.verified && identity && !identity.querySelector('.business-verified-badge')) {
        const badge = document.createElement('span'); badge.className = 'business-verified-badge'; badge.textContent = '✓ Biznes i verifikuar'; identity.append(badge);
      }
    } catch { /* Public profile remains usable while the backend is offline. */ }
  }

  async function loadModerationPanel() {
    const host = document.getElementById('account-settings-modal');
    if (!host) return;
    let panel = document.getElementById('trust-moderation-panel');
    if (!panel) { panel = document.createElement('section'); panel.id = 'trust-moderation-panel'; panel.className = 'trust-moderation-panel'; host.querySelector('.settings-devices')?.insertAdjacentElement('afterend', panel); }
    try {
      const response = await authFetch('/api/moderation');
      if (response.status === 403) { panel.hidden = true; return; }
      const data = await response.json(); if (!response.ok) return;
      panel.hidden = false;
      panel.innerHTML = `<h3>Moderimi</h3><p>Kërkesat për verifikim dhe raportimet e njoftimeve ose shitësve.</p><h4>Biznese për verifikim</h4>${data.verifications.length ? data.verifications.map(item=>`<article class="moderation-item"><b>${esc(item.businessName || item.sellerEmail)}</b><small>${esc(item.sellerEmail)} · ${esc(item.status)}</small><div>${item.status==='pending'?`<button data-moderate="verification" data-id="${esc(item.sellerEmail)}" data-status="verified">Mirato</button><button data-moderate="verification" data-id="${esc(item.sellerEmail)}" data-status="rejected">Refuzo</button>`:''}</div></article>`).join(''):'<small>Nuk ka kërkesa.</small>'}<h4>Raportimet</h4>${data.reports.length ? data.reports.filter(item=>item.status==='pending').map(item=>`<article class="moderation-item"><b>${item.targetType==='seller'?'Shitësi: '+esc(item.sellerName || item.sellerEmail):esc(item.listingTitle)}</b><small>${item.targetType==='seller'?'Profil shitësi':'Njoftim'} · ${esc(item.sellerEmail)} · ${esc(reasonLabels[item.reason] || item.reason)} · raportoi ${esc(item.reporterEmail)}</small><p>${esc(item.details)}</p><div><button data-moderate="report" data-id="${esc(item.id)}" data-status="reviewed">Shëno të shqyrtuar</button><button data-moderate="report" data-id="${esc(item.id)}" data-status="dismissed">Mbyll raportin</button></div></article>`).join('')||'<small>Nuk ka raportime të hapura.</small>':'<small>Nuk ka raportime.</small>'}`;
      const promotionForm = document.createElement('form');
      promotionForm.className = 'moderation-promotion-form';
      promotionForm.innerHTML = `<h4>Aktivizo promovimin e një njoftimi</h4><p>Shënoje të paguar vetëm pasi pagesa të jetë konfirmuar.</p><label>Njoftimi<select name="listingId" required><option value="">Zgjidh njoftimin</option>${data.promotionCandidates.map(item=>`<option value="${esc(item.id)}">${esc(item.title)} · ${esc(item.seller||item.email)}</option>`).join('')}</select></label><label>Kohëzgjatja<select name="durationDays"><option value="7">7 ditë</option><option value="14">14 ditë</option><option value="21">21 ditë</option><option value="30">30 ditë</option></select></label><label>Referenca e pagesës<input name="paymentReference" required minlength="3" maxlength="120" placeholder="Referenca e konfirmuar"></label><button type="submit">Aktivizo promovimin</button><small role="status"></small>`;
      panel.append(promotionForm);
      promotionForm.addEventListener('submit', async event => {
        event.preventDefault(); const submit=promotionForm.querySelector('button'), status=promotionForm.querySelector('[role="status"]'), form=new FormData(promotionForm);
        submit.disabled=true; status.textContent='';
        try {
          const response=await authFetch('/api/moderation',{method:'PATCH',body:JSON.stringify({kind:'promotion',id:form.get('listingId'),durationDays:Number(form.get('durationDays')),paymentReference:form.get('paymentReference')})});
          if(!response.ok)throw new Error('Promovimi nuk u aktivizua. Kontrollo njoftimin dhe referencën.');
          await loadModerationPanel(); window.toast?.('Promovimi u aktivizua.');
        } catch(error) {status.textContent=error.message||'Ndryshimi nuk u ruajt.';submit.disabled=false;}
      });
    } catch { panel.hidden = true; }
  }
  document.addEventListener('click', async event => {
    const button = event.target.closest('[data-moderate]'); if (!button) return;
    button.disabled = true;
    try {
      const response = await authFetch('/api/moderation', { method: 'PATCH', body: JSON.stringify({ kind: button.dataset.moderate, id: button.dataset.id, status: button.dataset.status }) });
      if (!response.ok) throw new Error();
      await loadModerationPanel(); window.toast?.('Vendimi u ruajt.');
    } catch { button.disabled = false; window.toast?.('Ndryshimi nuk u ruajt.'); }
  });
})();
