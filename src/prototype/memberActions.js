export function initMemberActions({ showToast, showPage = (key) => window.showPhonePage?.(key) }) {
  document.addEventListener('click', (event) => {
    const pageLink = event.target.closest('[data-member-page]');
    if (pageLink) showPage(pageLink.dataset.memberPage);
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
    // Guest Sign in: welcome → code → "Nice to meet you" (new Members only). Back steps through them, then leaves.
    const page = event.target.closest('.px-login-page');
    if (!page) return;
    const show = (view) => {
      page.dataset.loginView = view;
      page.querySelectorAll('.px-login-view').forEach((section) => { section.hidden = section.dataset.view !== view; });
    };
    const go = event.target.closest('[data-login-go]');
    if (go) {
      const sent = page.querySelector('[data-login-sent]');
      if (sent) sent.textContent = document.getElementById('login-input')?.value.trim() || 'you@example.com';
      show(go.dataset.loginGo);
      return;
    }
    if (event.target.closest('[data-login-back]')) {
      const view = page.dataset.loginView;
      if (view === 'join') show('code');
      else if (view === 'code') show('welcome');
      else showPage('home');
      return;
    }
    if (event.target.closest('[data-login-done]')) {
      show('welcome');
      window.myAccount?.setMemberState?.('returning');
      const m = window.journeyExperiment?.model;
      if (m?.show) m.show('home'); else showPage('home');
      showToast?.("You're in. Your points start with your next order.", { variant: 'success' });
    }
  });
  document.addEventListener('submit', (event) => {
    if (!event.target.matches('.member-credit-form')) return;
    event.preventDefault();
    if (!event.target.reportValidity()) return;
    event.target.querySelector('.member-credit-result').textContent = 'Preview ready. No credits have been transferred.';
  });
}