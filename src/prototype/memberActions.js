export function initMemberActions({ showToast, showPage = (key) => window.showPhonePage?.(key), openModal = (name) => window.openModal?.(name) }) {
  const CHANNEL_META = {
    email: { label: 'Email address', type: 'email', placeholder: 'you@example.com', verifiedLabel: 'Email address' },
    sms: { label: 'Mobile number (SMS)', type: 'tel', placeholder: '+1 (555) 019-2831', verifiedLabel: 'Verified mobile number' },
    whatsapp: { label: 'WhatsApp number', type: 'tel', placeholder: '+1 (555) 019-2831', verifiedLabel: 'Verified WhatsApp number' },
  };
  let resendTimer = null;
  let resendSeconds = 54;

  const stopResendTimer = () => {
    if (resendTimer) { clearInterval(resendTimer); resendTimer = null; }
  };
  const startResendTimer = (page) => {
    stopResendTimer();
    resendSeconds = 54;
    const btn = page?.querySelector('[data-login-resend]');
    if (!btn) return;
    const paint = () => {
      if (resendSeconds > 0) {
        btn.disabled = true;
        btn.textContent = `Resend in 0:${String(resendSeconds).padStart(2, '0')}`;
      } else {
        btn.disabled = false;
        btn.textContent = 'Resend code';
        stopResendTimer();
      }
    };
    paint();
    resendTimer = setInterval(() => { resendSeconds -= 1; paint(); }, 1000);
  };
  const maskDestination = (val, channel) => {
    const clean = (val || '').trim();
    if (!clean) return channel === 'email' ? 'you@example.com' : '+1 (•••) •••-2831';
    if (channel === 'email' && clean.includes('@')) {
      const [local, host] = clean.split('@');
      return `${local.slice(0, 2)}•••@${host}`;
    }
    return clean.length > 4 ? `•••-•••-${clean.slice(-4)}` : clean;
  };
  const setLoginView = (page, view) => {
    page.dataset.loginView = view;
    page.querySelectorAll('.px-login-view').forEach((section) => { section.hidden = section.dataset.view !== view; });
    if (view === 'code') startResendTimer(page);
    else stopResendTimer();
  };

  document.addEventListener('click', (event) => {
    const giftsBack = event.target.closest('[data-gifts-back]');
    if (giftsBack) {
      const target = document.body.dataset.giftsFrom === 'account' ? 'account' : 'rewards';
      showPage(target);
      return;
    }
    const pageLink = event.target.closest('[data-member-page]');
    if (pageLink) showPage(pageLink.dataset.memberPage);
    const giftTab = event.target.closest('[data-gift-tab]');
    if (giftTab) {
      const group = giftTab.closest('.px-filter-row');
      group?.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === giftTab));
      const key = giftTab.dataset.giftTab;
      const pageEl = giftTab.closest('.app-page');
      const list = pageEl?.querySelector('.px-gift-list');
      let empty = pageEl?.querySelector('.px-gift-empty');
      if (list) list.hidden = key !== 'available';
      if (key !== 'available') {
        if (!empty && list) {
          empty = document.createElement('p');
          empty.className = 'px-gift-empty';
          empty.style.cssText = 'text-align:center;color:var(--p-text-muted);font-size:11px;padding:24px 12px;';
          list.after(empty);
        }
        if (empty) {
          empty.hidden = false;
          empty.textContent = key === 'used' ? 'No redeemed Gifts yet.' : 'No expired Gifts yet.';
        }
      } else if (empty) empty.hidden = true;
      return;
    }
    const redeemBtn = event.target.closest('[data-open-gift-redeem]');
    if (redeemBtn) {
      const modal = document.querySelector('[data-modal="gift-redeem"]');
      if (modal) {
        modal.querySelector('#gift-redeem-title').textContent = redeemBtn.dataset.openGiftRedeem;
        modal.querySelector('#gift-redeem-exp').textContent = redeemBtn.dataset.giftExpiry || '';
        modal.querySelector('#gift-redeem-code').textContent = redeemBtn.dataset.giftCode || '12447';
        openModal('gift-redeem');
        modal.classList.add('open');
        modal.setAttribute('aria-hidden', 'false');
      }
      return;
    }
    const styleToggle = event.target.closest('[data-redeem-toggle-style]');
    if (styleToggle) {
      const modal = styleToggle.closest('[data-modal="gift-redeem"]');
      if (modal) {
        const next = modal.dataset.redeemStyle === 'sheet' ? 'modal' : 'sheet';
        modal.dataset.redeemStyle = next;
        styleToggle.textContent = next === 'sheet' ? 'Switch to centered modal' : 'Switch to bottom sheet';
      }
      return;
    }
    const qrToggle = event.target.closest('[data-redeem-toggle-qr]');
    if (qrToggle) {
      const modal = qrToggle.closest('[data-modal="gift-redeem"]');
      if (modal) {
        const next = modal.dataset.redeemQr === 'off' ? 'on' : 'off';
        modal.dataset.redeemQr = next;
        qrToggle.textContent = next === 'off' ? 'Show QR + code' : 'Code-only fallback';
      }
      return;
    }
    const amount = event.target.closest('[data-credit-amount]');
    if (amount) {
      document.getElementById('credit-amount').value = amount.dataset.creditAmount;
      document.querySelectorAll('[data-credit-amount]').forEach((button) => button.setAttribute('aria-pressed', String(button === amount)));
    }
    const action = event.target.closest('[data-phone-action]');
    if (action) showToast?.(action.dataset.phoneAction);
    const copy = event.target.closest('[data-copy-referral]');
    if (copy) {
      navigator.clipboard?.writeText(document.getElementById('px-referral-code')?.textContent || 'FRIEND10').catch(() => {});
      copy.textContent = 'Copied';
      showToast?.('Invite code copied', { variant: 'success' });
    }
    // Guest Sign in (CE-6533 capabilities): method selector → 4-digit OTP → Create account / Guest.
    const page = event.target.closest('.px-login-page');
    if (!page) return;
    if (event.target.closest('[data-login-legal]')) {
      event.preventDefault();
      showToast?.('Opens merchant Terms of Service / Privacy Policy (configured in Hub)');
      return;
    }
    const methodBtn = event.target.closest('[data-login-channel]');
    if (methodBtn && methodBtn.matches('button')) {
      const ch = methodBtn.dataset.loginChannel;
      const meta = CHANNEL_META[ch] || CHANNEL_META.email;
      page.dataset.loginChannel = ch;
      page.querySelectorAll('[data-login-channel]').forEach((b) => {
        if (!b.matches('button')) return;
        const on = b === methodBtn;
        b.classList.toggle('active', on);
        b.setAttribute('aria-checked', String(on));
      });
      const label = page.querySelector('[data-login-input-label]');
      const input = page.querySelector('#login-input');
      const err = page.querySelector('[data-login-error]');
      if (label) label.textContent = meta.label;
      if (input) { input.type = meta.type; input.placeholder = meta.placeholder; input.value = ''; }
      if (err) { err.hidden = true; err.textContent = ''; }
      return;
    }
    if (event.target.closest('[data-login-guest]')) {
      stopResendTimer();
      setLoginView(page, 'welcome');
      window.myAccount?.setMemberState?.('guest');
      showPage('home');
      showToast?.('Continuing as guest (no points or Gifts)');
      return;
    }
    const go = event.target.closest('[data-login-go]');
    if (go) {
      const ch = page.dataset.loginChannel || 'email';
      const inputVal = (document.getElementById('login-input')?.value || '').trim();
      const err = page.querySelector('[data-login-error]');
      if (go.dataset.loginGo === 'code' && inputVal && ch === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inputVal)) {
        if (err) { err.textContent = 'Enter a valid email address.'; err.hidden = false; }
        document.getElementById('login-input')?.focus();
        return;
      }
      if (err) { err.hidden = true; err.textContent = ''; }
      const sent = page.querySelector('[data-login-sent]');
      if (sent) sent.textContent = maskDestination(inputVal, ch);
      const otpErr = page.querySelector('[data-otp-error]');
      if (otpErr) otpErr.hidden = true;
      const verifiedInput = page.querySelector('#login-verified-contact');
      const verifiedLabel = page.querySelector('[data-login-verified-label]');
      if (verifiedInput) verifiedInput.value = inputVal || (ch === 'email' ? 'you@example.com' : '+1 (555) 019-2831');
      if (verifiedLabel) verifiedLabel.innerHTML = `${(CHANNEL_META[ch] || CHANNEL_META.email).verifiedLabel} <span>(verified)</span>`;
      setLoginView(page, go.dataset.loginGo);
      return;
    }
    if (event.target.closest('[data-login-resend]')) {
      startResendTimer(page);
      showToast?.('A new 4-digit code is on its way (simulated)', { variant: 'success' });
      return;
    }
    if (event.target.closest('[data-login-verify]')) {
      const digits = [...page.querySelectorAll('[data-otp-digit]')].map((el) => el.value.trim()).join('');
      const otpErr = page.querySelector('[data-otp-error]');
      if (digits.length < 4 || digits === '0000') {
        if (otpErr) {
          otpErr.textContent = digits === '0000'
            ? 'Invalid or expired code. Enter any other 4 digits to continue.'
            : 'Enter all 4 digits to continue.';
          otpErr.hidden = false;
        }
        return;
      }
      if (otpErr) otpErr.hidden = true;
      setLoginView(page, 'join');
      return;
    }
    if (event.target.closest('[data-login-back]')) {
      const view = page.dataset.loginView;
      if (view === 'join') setLoginView(page, 'code');
      else if (view === 'code') setLoginView(page, 'welcome');
      else showPage('home');
      return;
    }
    if (event.target.closest('[data-login-done]')) {
      const name = (document.getElementById('login-name')?.value || '').trim();
      const accepted = document.getElementById('login-consent-terms')?.checked;
      const joinErr = page.querySelector('[data-join-error]');
      if (!name || !accepted) {
        if (joinErr) joinErr.hidden = false;
        return;
      }
      if (joinErr) joinErr.hidden = true;
      setLoginView(page, 'welcome');
      window.myAccount?.setMemberState?.('returning');
      const m = window.journeyExperiment?.model;
      if (m?.show) m.show('home'); else showPage('home');
      showToast?.("You're in. Your points start with your next order.", { variant: 'success' });
    }
  });
  document.addEventListener('input', (event) => {
    const digit = event.target.closest('[data-otp-digit]');
    if (!digit) return;
    const clean = digit.value.replace(/\D/g, '');
    digit.value = clean.slice(-1);
    const group = digit.closest('.px-login-code');
    const otpErr = digit.closest('.px-login-view')?.querySelector('[data-otp-error]');
    if (otpErr) otpErr.hidden = true;
    if (digit.value && group) {
      const next = group.querySelector(`[data-otp-digit="${Number(digit.dataset.otpDigit) + 1}"]`);
      next?.focus();
    }
  });
  document.addEventListener('keydown', (event) => {
    const digit = event.target.closest?.('[data-otp-digit]');
    if (!digit || event.key !== 'Backspace' || digit.value) return;
    const prev = digit.closest('.px-login-code')?.querySelector(`[data-otp-digit="${Number(digit.dataset.otpDigit) - 1}"]`);
    prev?.focus();
  });
  document.addEventListener('paste', (event) => {
    const digit = event.target.closest?.('[data-otp-digit]');
    if (!digit) return;
    const pasted = (event.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 4);
    if (!pasted) return;
    event.preventDefault();
    const group = digit.closest('.px-login-code');
    pasted.split('').forEach((ch, idx) => {
      const box = group?.querySelector(`[data-otp-digit="${idx}"]`);
      if (box) box.value = ch;
    });
    group?.querySelector(`[data-otp-digit="${Math.min(pasted.length - 1, 3)}"]`)?.focus();
  });
  document.addEventListener('submit', (event) => {
    if (!event.target.matches('.member-credit-form')) return;
    event.preventDefault();
    if (!event.target.reportValidity()) return;
    event.target.querySelector('.member-credit-result').textContent = 'Preview ready. No credits have been transferred.';
  });
}