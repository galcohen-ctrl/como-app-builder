/**
 * Settings modal — opened from the sidebar gear via the account popover.
 *
 * Owns two things:
 *  - the generic modal shell (rail navigation, search, header/footer wiring)
 *  - the Online ordering connect wizard, whose state is shared with the Menu
 *    builder through `ctx.ordering` and the `como:ordering` DOM event.
 */

import { makeReviewPhone, phoneSnapshot } from './reviewGallery.js';

const PROVIDERS = [
  { id: 'deliverect', name: 'Deliverect', mark: 'D', color: '#0fa47f', desc: 'Detected for this business', long: 'Deliverect ordering', longDesc: 'Menus, availability, checkout, and orders', recommended: true },
  { id: 'olo', name: 'Olo', mark: 'O', color: '#12508f', desc: 'Restaurant ordering', long: 'Olo ordering', longDesc: 'Menus, checkout, and orders' },
  { id: 'ordering-co', name: 'Ordering.co', mark: 'Oc', color: '#7c3aed', desc: 'Branded online ordering', long: 'Ordering.co', longDesc: 'Menus, checkout, and orders' },
  { id: 'doordash', name: 'DoorDash', mark: 'DD', color: '#e8321a', desc: 'Marketplace & Drive delivery', long: 'DoorDash — Marketplace', longDesc: 'Marketplace menu feed + Drive delivery' },
  { id: 'uber-eats', name: 'Uber Eats', mark: 'UE', color: '#06c167', desc: 'Marketplace delivery', long: 'Uber Eats — Marketplace', longDesc: 'Marketplace menu feed + delivery' },
  { id: 'flipdish', name: 'Flipdish', mark: 'Fd', color: '#e8a33d', desc: 'Branded web & app ordering', long: 'Flipdish — Branded Ordering', longDesc: 'Branded ordering API · menu & checkout' },
];

const SYNC_ROWS = ['Menus & categories', 'Items, photos & prices', 'Modifier groups & allergens', 'Locations, hours & prep times'];

export function initSettingsModal(ctx) {
  const { showToast, markDirty } = ctx;

  const overlay = document.getElementById('settings-modal');
  if (!overlay) return {};

  const rail = document.getElementById('sm-rail');
  const searchInput = document.getElementById('sm-search-input');
  const titleEl = document.getElementById('sm-title');
  const subEl = document.getElementById('sm-sub');
  const backBtn = document.getElementById('sm-back');
  const primaryBtn = document.getElementById('sm-primary');
  const navs = [...overlay.querySelectorAll('.sm-nav')];
  const panes = [...overlay.querySelectorAll('.sm-pane')];

  /** Shared ordering state — the Menu builder reads this to decide what to render. */
  const ordering = {
    connected: false,
    provider: PROVIDERS[0],
    locations: { downtown: true, riverside: true, northpark: false },
    allergens: true,
    tracking: true,
    tipping: true,
  };

  function announceOrdering(reason) {
    document.dispatchEvent(new CustomEvent('como:ordering', { detail: { ordering, reason } }));
  }

  /* ---------------------------------------------------------------- header */

  const modalEl = overlay.querySelector('.sm-modal');

  function isLiveAppMode() {
    const params = new URLSearchParams(location.search);
    return params.get('flow') === 'edit' || (!params.has('flow') && params.get('existing') === '1');
  }

  function activeStepEl() {
    const pane = panes.find(p => p.classList.contains('active'));
    if (!pane) return null;
    if (pane.dataset.smPane === 'app-submission' && isLiveAppMode()) return pane;
    return pane.querySelector('.sm-oo-step.active, .sm-submission-step.active') || pane;
  }

  function syncHeader() {
    const el = activeStepEl();
    if (!el) return;
    titleEl.innerHTML = el.dataset.smTitle || '';
    subEl.innerHTML = el.dataset.smSub || '';
    primaryBtn.innerHTML = el.dataset.smPrimary || 'Save changes';
    const busy = el.dataset.smPrimaryBusy === 'true';
    primaryBtn.classList.toggle('busy', busy);
    primaryBtn.disabled = busy;
    backBtn.classList.toggle('show', !!el.dataset.smBack);
    backBtn.dataset.target = el.dataset.smBack || '';
  }

  /* ------------------------------------------------------------ navigation */

  function showPane(key) {
    panes.forEach(p => p.classList.toggle('active', p.dataset.smPane === key));
    navs.forEach(n => n.classList.toggle('active', n.dataset.smNav === key));
    document.getElementById('sm-body').scrollTop = 0;
    modalEl?.classList.toggle('is-live-wide', key === 'app-submission' && isLiveAppMode());
    if (key === 'app-submission') {
      if (isLiveAppMode()) renderLiveSubmission();
      else renderSubmissionState();
    } else {
      clearLivePhones();
    }
    if (key === 'app-details') {
      const live = isLiveAppMode();
      const pane = overlay.querySelector('[data-sm-pane="app-details"]');
      if (pane) {
        const card = pane.querySelector('[data-app-details-live-card]');
        const fields = pane.querySelector('[data-app-details-store-fields]');
        const kw = pane.querySelector('[data-app-details-keywords-field]');
        const label = pane.querySelector('[data-app-details-listing-label]');
        if (card) card.hidden = !live;
        if (fields) fields.hidden = live;
        if (kw) kw.hidden = live;
        if (label) label.textContent = live ? 'Store classification' : 'Store listing';
        pane.dataset.smSub = live
          ? 'Store classification and locked app identifiers. Edit your listing and launch assets in App submission.'
          : 'What shoppers read on your App Store and Google Play listing before they download.';
        ['sm-bundle-ios', 'sm-bundle-android'].forEach(id => {
          const input = document.getElementById(id);
          if (input) input.readOnly = live;
        });
      }
    }
    syncHeader();
  }

  navs.forEach(n => n.addEventListener('click', () => showPane(n.dataset.smNav)));

  overlay.querySelectorAll('[data-sm-goto]').forEach(btn => {
    btn.addEventListener('click', () => showPane(btn.dataset.smGoto));
  });

  /* ---------------------------------------------------------------- search */

  searchInput.addEventListener('input', () => {
    const q = searchInput.value.trim().toLowerCase();
    navs.forEach(n => {
      const label = n.textContent.trim().toLowerCase();
      n.classList.toggle('no-match', !!q && !label.includes(q));
    });
    rail.querySelectorAll('.sm-group').forEach(g => {
      const any = [...g.querySelectorAll('.sm-nav')].some(n => !n.classList.contains('no-match'));
      g.classList.toggle('no-match', !any);
    });
    const anyVisible = navs.some(n => !n.classList.contains('no-match'));
    rail.classList.toggle('searching-empty', !anyVisible);
  });

  /* ----------------------------------------------------------- open/close */

  function open(pane, step) {
    overlay.classList.add('open');
    showPane(pane || 'general');
    if (pane === 'app-submission') {
      if (isLiveAppMode()) renderLiveSubmission();
      else goSubmissionStep(step || 'overview');
    } else if (step) gotoStep(step);
    closeAccountMenu();
  }
  function close() {
    overlay.classList.remove('open');
    comboEl?.classList.remove('open');
    clearLivePhones?.();
  }
  overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
  document.getElementById('sm-close').addEventListener('click', close);
  document.getElementById('sm-cancel').addEventListener('click', () => {
    const pane = panes.find(p => p.classList.contains('active'));
    if (pane?.dataset.smPane === 'app-submission' && isLiveAppMode() && liveState.view === 'question') {
      returnToReview(liveState.editKey);
      return;
    }
    if (pane?.dataset.smPane === 'app-submission' && isLiveAppMode() && liveState.view === 'confirm') {
      returnToReview();
      return;
    }
    close();
  });
  overlay.querySelector('.sm-help')?.addEventListener('click', () => {
    window.open('https://www.como.com/help', '_blank', 'noopener,noreferrer');
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay.classList.contains('open')) { close(); return; }
    if ((e.metaKey || e.ctrlKey) && e.key === ',') {
      e.preventDefault();
      overlay.classList.contains('open') ? close() : open('general');
    }
  });

  /* -------------------------------------------- sidebar gear + account menu */

  const gearBtn = document.getElementById('side-settings-btn');
  const accountMenu = document.getElementById('account-menu');

  function closeAccountMenu() {
    if (!accountMenu) return;
    accountMenu.classList.remove('open');
    gearBtn.classList.remove('popover-open');
  }
  if (gearBtn && accountMenu) {
    gearBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !accountMenu.classList.contains('open');
      accountMenu.classList.toggle('open', willOpen);
      gearBtn.classList.toggle('popover-open', willOpen);
    });
    document.addEventListener('click', (e) => {
      if (!accountMenu.contains(e.target)) closeAccountMenu();
    });
    accountMenu.querySelectorAll('.am-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        const key = item.dataset.am;
        const paneFor = { settings: 'general', billing: 'billing', team: 'team' };
        if (paneFor[key]) { open(paneFor[key]); return; }
        closeAccountMenu();
        const messages = {
          language: 'Language picker — not part of the P1 prototype',
          help: 'Help Center would open in a new tab',
          'whats-new': '3 new releases · changelog would open here',
          logout: 'Sign-out is out of scope for this prototype',
        };
        if (messages[key]) showToast(messages[key]);
      });
    });
  }

  /* ------------------------------------------------ App submission guide */

  const submissionPane = overlay.querySelector('[data-sm-pane="app-submission"]');
  const submissionSteps = submissionPane ? [...submissionPane.querySelectorAll('.sm-submission-step')] : [];
  const submissionNav = submissionPane ? [...submissionPane.querySelectorAll('[data-submission-nav]')] : [];
  const submissionState = {
    step: 'overview',
    accounts: { apple: true, google: false },
    listing: false,
    listingAssets: { icon: false, screens: false },
    privacy: false,
    testing: false,
    prepared: { apple: false, google: false },
  };
  const SUBMISSION_ORDER = ['overview', 'accounts', 'listing', 'privacy', 'testing', 'submit', 'history'];

  function submissionReady() {
    return submissionState.accounts.apple
      && submissionState.accounts.google
      && submissionState.listing
      && submissionState.privacy
      && submissionState.testing;
  }

  function storeRemaining(store) {
    return [
      submissionState.accounts[store],
      submissionState.listing,
      submissionState.privacy,
      submissionState.testing,
    ].filter(value => !value).length;
  }

  function stageReady(key) {
    if (key === 'accounts') return submissionState.accounts.apple && submissionState.accounts.google;
    if (key === 'listing' || key === 'privacy' || key === 'testing') return submissionState[key];
    if (key === 'submit') return submissionState.prepared.apple || submissionState.prepared.google;
    return false;
  }

  function renderSubmissionState() {
    if (!submissionPane) return;
    const completedGates = [
      submissionState.accounts.apple,
      submissionState.accounts.google,
      submissionState.listing,
      submissionState.privacy,
      submissionState.testing,
    ].filter(Boolean).length;
    const percent = completedGates * 20;
    const progress = submissionPane.querySelector('[data-submission-progress]');
    if (progress) {
      progress.style.setProperty('--progress', `${percent * 3.6}deg`);
      progress.setAttribute('aria-label', `${completedGates} of 5 setup gates ready`);
      progress.querySelector('strong').textContent = `${percent}%`;
    }

    ['apple', 'google'].forEach(store => {
      const remaining = storeRemaining(store);
      const status = submissionPane.querySelector(`[data-store-status="${store}"]`);
      if (status) {
        status.textContent = submissionState.prepared[store]
          ? 'Ready for review'
          : remaining ? `${remaining} to do` : 'Ready';
        status.className = `sm-status ${remaining ? 'warn' : 'ok'}`;
      }
      const card = submissionPane.querySelector(`[data-store-card="${store}"]`);
      if (card) {
        card.querySelectorAll('[data-gate-row]').forEach(row => {
          const gate = row.dataset.gateRow;
          const ready = gate === 'accounts' ? submissionState.accounts[store] : submissionState[gate];
          row.classList.toggle('done', !!ready);
          row.querySelector('span').textContent = ready ? '✓' : String(['accounts', 'listing', 'privacy', 'testing'].indexOf(gate) + 1);
        });
      }
    });

    submissionNav.forEach(item => {
      const key = item.dataset.submissionNav;
      item.classList.toggle('active', key === submissionState.step);
      item.classList.toggle('done', stageReady(key));
      if (key === submissionState.step) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    });

    const railStatus = overlay.querySelector('[data-submission-rail-status]');
    const remainingStages = ['accounts', 'listing', 'privacy', 'testing'].filter(key => !stageReady(key)).length;
    if (railStatus) {
      railStatus.textContent = submissionReady() ? 'Ready' : `${remainingStages} to do`;
      railStatus.classList.toggle('ready', submissionReady());
    }

    const submitStep = submissionPane.querySelector('[data-submission-step="submit"]');
    if (submitStep) {
      const ready = submissionReady();
      submitStep.dataset.smPrimaryBusy = ready ? 'false' : 'true';
      submitStep.dataset.smPrimary = ready ? 'Prepare submission summary' : 'Complete setup first';
      const note = submitStep.querySelector('[data-ready-note]');
      if (note) {
        note.classList.toggle('ok', ready);
        note.classList.toggle('info', !ready);
        note.querySelector('div').innerHTML = ready
          ? '<b>All setup gates are ready.</b> Review the stores and release choices below before asking Como to prepare the submission.'
          : '<b>Setup is not ready yet.</b> Complete developer access, listing, privacy, and native testing before preparing a request.';
      }
    }
  }

  function goSubmissionStep(next) {
    if (!submissionPane || !SUBMISSION_ORDER.includes(next)) return;
    submissionState.step = next;
    submissionSteps.forEach(item => item.classList.toggle('active', item.dataset.submissionStep === next));
    renderSubmissionState();
    syncHeader();
    document.getElementById('sm-body').scrollTop = 0;
    requestAnimationFrame(() => {
      const active = submissionPane.querySelector('.sm-submission-step.active');
      const focusTarget = active?.querySelector('input, textarea, select, button, a');
      if (focusTarget) focusTarget.focus({ preventScroll: true });
    });
  }

  function validateListing() {
    const fields = ['sm-listing-name', 'sm-listing-subtitle', 'sm-listing-description', 'sm-listing-keywords'];
    let firstInvalid = null;
    fields.forEach(id => {
      const input = document.getElementById(id);
      const valid = !!input.value.trim();
      input.setAttribute('aria-invalid', String(!valid));
      if (!valid && !firstInvalid) firstInvalid = input;
    });
    const valid = !firstInvalid && submissionState.listingAssets.icon && submissionState.listingAssets.screens;
    const error = submissionPane.querySelector('[data-listing-error]');
    error.hidden = valid;
    if (!valid) (firstInvalid || submissionPane.querySelector('[data-listing-asset]:not(.added)'))?.focus();
    submissionState.listing = valid;
    return valid;
  }

  function validatePrivacy() {
    const url = document.getElementById('sm-privacy-url');
    const checks = [...submissionPane.querySelectorAll('[data-privacy-check]')];
    let validUrl = false;
    try { validUrl = /^https?:$/.test(new URL(url.value).protocol); } catch { validUrl = false; }
    const valid = validUrl && checks.every(check => check.checked);
    url.setAttribute('aria-invalid', String(!validUrl));
    submissionPane.querySelector('[data-privacy-error]').hidden = valid;
    if (!valid) (validUrl ? checks.find(check => !check.checked) : url)?.focus();
    submissionState.privacy = valid;
    return valid;
  }

  function validateTesting() {
    const checks = [...submissionPane.querySelectorAll('[data-test-check]')];
    const valid = checks.every(check => check.checked);
    submissionPane.querySelector('[data-testing-error]').hidden = valid;
    if (!valid) checks.find(check => !check.checked)?.focus();
    submissionState.testing = valid;
    return valid;
  }

  if (submissionPane) {
    submissionNav.forEach(item => item.addEventListener('click', () => goSubmissionStep(item.dataset.submissionNav)));
    submissionPane.querySelectorAll('[data-submission-goto]').forEach(item => {
      item.addEventListener('click', () => goSubmissionStep(item.dataset.submissionGoto));
    });
    submissionPane.querySelector('[data-submission-review]').addEventListener('click', () => {
      showToast('Review request drafted · a CSM would follow up before anything is submitted', { variant: 'success' });
    });
    submissionPane.querySelector('[data-connect-account="google"]').addEventListener('click', (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      button.textContent = 'Checking access…';
      setTimeout(() => {
        submissionState.accounts.google = true;
        button.hidden = true;
        submissionPane.querySelector('[data-account-status="google"]').hidden = false;
        submissionPane.querySelector('[data-account-card="google"]').classList.add('ready');
        renderSubmissionState();
        syncHeader();
        markDirty('submission');
        showToast('Google delegated access marked ready for this prototype', { variant: 'success' });
      }, 450);
    });
    submissionPane.querySelectorAll('[data-listing-asset]').forEach(button => {
      button.addEventListener('click', () => {
        const key = button.dataset.listingAsset;
        submissionState.listingAssets[key] = true;
        button.classList.add('added');
        button.querySelector(`[data-asset-state="${key}"]`).textContent = 'Ready';
        button.setAttribute('aria-pressed', 'true');
        markDirty('submission');
      });
    });
    submissionPane.querySelectorAll('#sm-listing-name, #sm-listing-subtitle').forEach(input => {
      const counter = submissionPane.querySelector(`[data-count-for="${input.id}"]`);
      const update = () => { counter.textContent = String(input.value.length); };
      input.addEventListener('input', update);
      update();
    });
    submissionPane.querySelectorAll('input, textarea, select').forEach(input => {
      input.addEventListener('input', () => markDirty('submission'));
      input.addEventListener('change', () => markDirty('submission'));
    });
    submissionPane.querySelector('[data-open-test-links]').addEventListener('click', () => {
      showToast('Native test links would open for iOS and Android');
    });
    submissionPane.querySelector('[data-cancel-submission]').addEventListener('click', () => {
      submissionPane.querySelector('[data-submission-confirmation]').hidden = true;
      primaryBtn.focus();
    });
    submissionPane.querySelector('[data-confirm-submission]').addEventListener('click', () => {
      const selected = [...submissionPane.querySelectorAll('[data-submit-store]:checked')].map(input => input.dataset.submitStore);
      if (!selected.length) {
        showToast('Choose at least one store to prepare', { variant: 'error' });
        return;
      }
      const history = submissionPane.querySelector('[data-submission-history]');
      selected.forEach(store => {
        submissionState.prepared[store] = true;
        const label = store === 'apple' ? 'Apple iOS 3.5.0 (221)' : 'Google Android 3.5.0 (221)';
        const mark = store === 'apple' ? 'A' : 'G';
        history.insertAdjacentHTML('afterbegin', `<div class="sm-rows-row"><span class="sm-store-mark ${store}" aria-hidden="true">${mark}</span><div class="sm-rows-text"><div class="sm-rows-name">${label}</div><div class="sm-rows-sub">Prepared just now · waiting for merchant and Como review</div></div><span class="sm-status warn">Ready for review</span></div>`);
      });
      submissionPane.querySelector('[data-submission-confirmation]').hidden = true;
      markDirty('submission');
      renderSubmissionState();
      goSubmissionStep('history');
      showToast(`${selected.length === 2 ? 'Apple and Google requests' : 'Store request'} prepared · nothing was submitted externally`, { variant: 'success' });
    });
    if (submissionPane) {
      const firstWrap = submissionPane.querySelector('[data-submission-mode="first"]');
      const liveWrapEl = submissionPane.querySelector('[data-submission-mode="live"]');
      if (firstWrap) firstWrap.hidden = isLiveAppMode();
      if (liveWrapEl) liveWrapEl.hidden = !isLiveAppMode();
    }
    if (!isLiveAppMode()) renderSubmissionState();
  }

  /* ------------------------------------ Live app updates (existing app) */

  const LIVE_SCREENS = [
    { key: 'home', label: 'Home' },
    { key: 'rewards', label: 'Rewards' },
    { key: 'locations', label: 'Locations' },
    { key: 'menu', label: 'Menu' },
  ];
  let liveShotPayload = null;
  let livePhoneFrames = [];
  let livePhoneObserver = null;

  function sendLivePhonePayload(frame) {
    if (liveShotPayload) {
      frame.contentWindow?.postMessage({ type: 'como:review:update', payload: liveShotPayload }, location.origin);
    }
  }

  function sizeLivePhone(wrapper) {
    const width = wrapper.getBoundingClientRect().width;
    if (width) wrapper.style.setProperty('--review-scale', String(width / 360));
  }

  function clearLivePhones() {
    livePhoneObserver?.disconnect();
    livePhoneObserver = null;
    livePhoneFrames = [];
    liveWrap?.querySelectorAll('[data-live-mini-shots], [data-live-q-shots]').forEach(el => {
      el.replaceChildren();
      delete el.dataset.mounted;
    });
  }

  function mountRealShots(container, showLabels = true) {
    if (!container || container.dataset.mounted === '1') return;
    if (!document.getElementById('device-frame')) return;
    try { liveShotPayload = phoneSnapshot(ctx); } catch { return; }
    container.dataset.mounted = '1';
    container.replaceChildren();
    if (!livePhoneObserver) {
      livePhoneObserver = new ResizeObserver(entries => {
        entries.forEach(entry => sizeLivePhone(entry.target));
      });
    }
    LIVE_SCREENS.forEach(screen => {
      const item = document.createElement('div');
      item.className = 'sm-real-shot';
      const wrapper = document.createElement('div');
      wrapper.className = 'review-phone-wrap';
      wrapper.inert = true;
      const frame = makeReviewPhone(screen, wrapper, sendLivePhonePayload);
      livePhoneFrames.push(frame);
      item.append(wrapper);
      if (showLabels) {
        const cap = document.createElement('span');
        cap.textContent = screen.label;
        item.append(cap);
      }
      container.append(item);
      livePhoneObserver.observe(wrapper);
      requestAnimationFrame(() => sizeLivePhone(wrapper));
    });
  }

  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.data?.type !== 'como:review:ready') return;
    const frame = livePhoneFrames.find(item => item.contentWindow === event.source);
    if (frame) sendLivePhonePayload(frame);
  });

  const liveWrap = submissionPane?.querySelector('[data-submission-mode="live"]');
  const liveSpecs = {
    name: {
      label: 'App name', kind: 'listing', type: 'text', max: 30, previewLabel: 'On your store page',
      question: 'What should your app be called?',
      tip: 'Shown at the top of your App Store and Google Play listing. Up to 30 characters.',
      validate: v => v.trim() ? '' : 'Enter an app name.',
    },
    subtitle: {
      label: 'Subtitle', kind: 'listing', type: 'text', max: 30, previewLabel: 'Under your app name',
      question: 'What short line sits under your app name?',
      tip: 'Shown under your app name in the App Store. Keep it under 30 characters.',
      validate: v => v.trim() ? '' : 'Enter a short subtitle.',
    },
    short: {
      label: 'Google Play short description', kind: 'listing', type: 'text', max: 80, previewLabel: 'Google Play listing',
      question: 'How should you sum up your app on Google Play?',
      tip: 'Shown above the fold on Google Play before shoppers tap to read more (up to 80 characters).',
      validate: v => v.trim() ? '' : 'Enter a short description for Google Play.',
    },
    description: {
      label: 'Store description', kind: 'listing', type: 'textarea', max: 4000, previewLabel: 'On your store page',
      question: 'How would you describe your app?',
      tip: 'Lead with what Members get — rewards, ordering, and member perks. Store listing review only, no new build.',
      validate: v => v.trim().length >= 10 ? '' : 'Write at least a short sentence describing your app.',
    },
    keywords: {
      label: 'Private App Store keywords', kind: 'listing', type: 'text', max: 100, previewLabel: 'App Store search (private)',
      question: 'Which search keywords should Apple use?',
      tip: 'Comma-separated words shoppers might search for. Hidden from Members; App Store only.',
      validate: () => '',
    },
    support: {
      label: 'Support email', kind: 'listing', type: 'email', previewLabel: 'Support & privacy section',
      question: 'Where should Members email for support?',
      tip: 'Shown publicly on your store listing and inside the app.',
      validate: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Enter a valid email address.',
    },
    website: {
      label: 'Support page', kind: 'listing', type: 'url', previewLabel: 'Support & privacy section',
      question: 'Where can Members get help online?',
      tip: 'A public page with your contact details or FAQs.',
      validate: v => { try { return /^https?:$/.test(new URL(v.trim()).protocol) ? '' : 'Start the link with https://'; } catch { return 'Enter a full link starting with https://'; } },
    },
    privacy: {
      label: 'Privacy policy', kind: 'listing', type: 'url', previewLabel: 'Support & privacy section',
      question: 'Where is your privacy policy?',
      tip: 'A public link explaining how your business handles Member data — must open without signing in.',
      validate: v => { try { return /^https?:$/.test(new URL(v.trim()).protocol) ? '' : 'Start the link with https://'; } catch { return 'Enter a full link starting with https://'; } },
    },
    shortName: {
      label: 'Name on the phone', kind: 'build', type: 'text', max: 12, previewLabel: 'On the Member’s phone home screen',
      question: 'What name should appear under your app icon?',
      tip: 'Keep it short (up to 12 characters) so phones don’t truncate it. Changing the packaged name needs a new app build.',
      validate: v => v.trim() ? '' : 'Enter a short name for the phone home screen.',
    },
    screenshots: {
      label: 'Store screenshots', kind: 'listing', type: 'toggle', previewLabel: 'On your store page',
      question: 'Update your store screenshots?',
      tip: 'Simulates uploading a refreshed 4-screen set for the selected store. Listing review only — no new app build.',
      baseMeta: 'Using your current 4 store screenshots (Home, Rewards, Locations, Menu).',
      changedMeta: 'New 4-screenshot set queued for Como to review.',
      actionLabel: 'Use refreshed set (demo)',
    },
    banner: {
      label: 'Google Play feature graphic', kind: 'listing', type: 'toggle', previewLabel: 'Google Play top banner',
      question: 'Replace your Google Play feature graphic?',
      tip: 'The wide banner shown at the top of your Google Play listing. No new app build required.',
      baseMeta: 'velvet-play-banner.png · 1024 × 500 PNG.',
      changedMeta: 'velvet-play-banner-v2.png queued for review.',
      actionLabel: 'Replace banner (demo)',
    },
    icon: {
      label: 'Device app icon', kind: 'build', type: 'toggle', previewLabel: 'On the Member’s phone home screen',
      question: 'Replace your app icon?',
      tip: 'Shown on every Member’s phone home screen and in both stores. Packaged inside the app — requires Como’s submission team and a new app build.',
      baseMeta: 'velvet-bistro-icon.png · 1024 × 1024 PNG.',
      changedMeta: 'velvet-bistro-icon-v2.png queued · needs new app build.',
      actionLabel: 'Replace app icon (demo)',
    },
    splash: {
      label: 'Opening screen', kind: 'build', type: 'toggle', previewLabel: 'When Members open your app',
      question: 'Replace your opening screen?',
      tip: 'Shown briefly when Members launch your app. Packaged inside the app — requires Como’s submission team and a new app build.',
      baseMeta: 'velvet-splash.png · Default logo on dark background.',
      changedMeta: 'velvet-splash-v2.png queued · needs new app build.',
      actionLabel: 'Replace opening screen (demo)',
    },
    pushIcon: {
      label: 'Notification icon', kind: 'build', type: 'toggle', previewLabel: 'Lock screen notification',
      question: 'Replace your notification icon?',
      tip: 'Shown next to push alerts on Android. Packaged inside the app — requires a new app build.',
      baseMeta: 'velvet-push-icon.png · 600 × 600 monochrome PNG.',
      changedMeta: 'velvet-push-icon-v2.png queued · needs new app build.',
      actionLabel: 'Replace notification icon (demo)',
    },
  };

  function seedLiveValues() {
    return {
      name: (document.getElementById('sm-app-name')?.value || 'Velvet Bistro Rewards').trim(),
      subtitle: (document.getElementById('sm-store-sub')?.value || 'Rewards, menu & ordering').trim(),
      short: 'Earn points and order ahead at Velvet Bistro.',
      description: (document.getElementById('sm-store-desc')?.value || 'Collect Stars every time you eat with us, unlock rewards you actually want, and order ahead so your table is ready when you are.').trim(),
      keywords: (document.getElementById('sm-store-keywords')?.value || 'loyalty, rewards, restaurant, order ahead, bistro').trim(),
      support: (document.querySelector('[data-sm-pane="general"] input[type="email"]')?.value || 'hello@velvetbistro.com').trim(),
      website: 'https://velvetbistro.com/support',
      privacy: 'https://velvetbistro.com/privacy',
      shortName: 'Velvet',
      screenshots: false,
      banner: false,
      icon: false,
      splash: false,
      pushIcon: false,
    };
  }

  const initialSeed = seedLiveValues();
  const liveState = {
    view: 'review', // 'review' | 'question' | 'confirm'
    previewStore: 'apple',
    baseline: { ...initialSeed },
    draft: { ...initialSeed },
    editKey: null,
    tempValue: null,
    inReview: false,
    sentAt: '',
    sentItems: [],
  };

  function liveChanges() {
    return Object.entries(liveSpecs)
      .filter(([key]) => liveState.draft[key] !== liveState.baseline[key])
      .map(([key, spec]) => ({ key, label: spec.label, kind: spec.kind }));
  }

  function getSubmissionBadge() {
    if (!isLiveAppMode()) return null;
    const changes = liveChanges();
    if (changes.length) return { text: `${changes.length} to send`, tone: 'warn' };
    if (liveState.inReview) return { text: 'In review', tone: 'in-review' };
    return null;
  }

  function emitSubmissionBadge() {
    const badge = getSubmissionBadge();
    const railStatus = overlay.querySelector('[data-submission-rail-status]');
    if (railStatus && isLiveAppMode()) {
      railStatus.hidden = !badge;
      railStatus.textContent = badge ? badge.text : '';
      railStatus.classList.remove('ready', 'in-review');
      if (badge?.tone === 'in-review') railStatus.classList.add('in-review');
    }
    document.dispatchEvent(new CustomEvent('como:submission-badge', { detail: { badge } }));
  }

  function escapeLive(text) {
    return String(text || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function renderLiveList(listEl, items) {
    if (!listEl) return;
    listEl.innerHTML = items.map(item => `<li><span>${escapeLive(item.label)}</span><span class="sm-inline-kind ${item.kind === 'build' ? 'is-build' : 'is-listing'}">${item.kind === 'build' ? 'Needs new build' : 'Store listing'}</span></li>`).join('');
  }

  function initialsOf(name) {
    return String(name || '').split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || 'VB';
  }

  function renderQuestionPreview(key, value) {
    const name = key === 'name' ? value : liveState.draft.name;
    const subtitle = key === 'subtitle' ? value : liveState.draft.subtitle;
    const short = key === 'short' ? value : liveState.draft.short;
    const desc = key === 'description' ? value : liveState.draft.description;
    const shortName = key === 'shortName' ? value : liveState.draft.shortName;
    const iconChanged = key === 'icon' ? value : liveState.draft.icon;
    const splashChanged = key === 'splash' ? value : liveState.draft.splash;
    const pushChanged = key === 'pushIcon' ? value : liveState.draft.pushIcon;
    const bannerChanged = key === 'banner' ? value : liveState.draft.banner;
    const shotsChanged = key === 'screenshots' ? value : liveState.draft.screenshots;
    const initials = initialsOf(name);

    if (key === 'icon' || key === 'shortName') {
      return `<div class="sm-q-home-phone">
        <div class="sm-q-home-grid">
          <div class="sm-q-home-tile"><i>☀</i><span>Weather</span></div>
          <div class="sm-q-home-tile is-app${iconChanged ? ' is-changed' : ''}${key === 'icon' || key === 'shortName' ? ' sm-q-focus' : ''}"><i>${escapeLive(initials)}</i><span>${escapeLive(shortName || 'App')}</span></div>
          <div class="sm-q-home-tile"><i>✎</i><span>Notes</span></div>
          <div class="sm-q-home-tile"><i>◉</i><span>Camera</span></div>
        </div>
        <div class="sm-q-home-dock"><i></i><i></i><i></i><i></i></div>
      </div>`;
    }
    if (key === 'splash') {
      return `<div class="sm-q-opening-phone sm-q-focus${splashChanged ? ' is-changed' : ''}">
        <span class="sm-store-big-icon${iconChanged ? ' is-changed' : ''}">${escapeLive(initials)}</span>
        <strong style="font-size:13px">${escapeLive(name)}</strong>
        <small style="opacity:.8;font-size:10.5px">${splashChanged ? 'Updated opening screen' : 'Default opening screen'}</small>
      </div>`;
    }
    if (key === 'pushIcon') {
      return `<div class="sm-q-card">
        <div class="sm-mini-notif sm-q-focus">
          <span class="sm-mini-notif-ic${pushChanged ? ' is-changed' : ''}">${escapeLive(initials)}</span>
          <div><strong>${escapeLive(name)}</strong><small>Your Gift is ready.</small></div>
        </div>
      </div>`;
    }
    if (key === 'banner') {
      return `<div class="sm-q-card">
        <div class="sm-mini-banner sm-q-focus${bannerChanged ? ' is-changed' : ''}">
          <span class="sm-mini-app-ic${iconChanged ? ' is-changed' : ''}">${escapeLive(initials)}</span>
          <b>${escapeLive(name)}</b>
        </div>
      </div>`;
    }
    if (key === 'keywords') {
      return `<div class="sm-q-card">
        <div class="sm-extra-head"><span>App Store search terms</span></div>
        <div class="sm-q-focus" style="padding:10px;border-radius:9px;background:#f3f4fa;font-size:12.5px;color:#3d3a55">${escapeLive(value || 'No keywords yet')}</div>
      </div>`;
    }
    return `<div class="sm-q-card">
      <div class="sm-store-identity" style="margin-bottom:12px">
        <span class="sm-store-big-icon${iconChanged ? ' is-changed' : ''}" style="width:44px;height:44px;font-size:15px">${escapeLive(initials)}</span>
        <div class="sm-store-id-text">
          <h4 class="${key === 'name' ? 'sm-q-focus' : ''}" style="margin:0;font-size:15px;padding:1px 3px">${escapeLive(name || 'Your app name')}</h4>
          <small class="${key === 'subtitle' ? 'sm-q-focus' : ''}" style="padding:1px 3px">${escapeLive(subtitle || 'Add a subtitle')}</small>
        </div>
        <span class="sm-store-download" style="font-size:11.5px;padding:4px 11px">${liveState.previewStore === 'google' ? 'Install' : 'Open'}</span>
      </div>
      ${key === 'screenshots' ? `<div class="sm-live-real-shots is-q-shots sm-q-focus${shotsChanged ? ' is-changed' : ''}" data-live-q-shots></div>` : ''}
      ${key === 'short' ? `<p class="sm-q-focus" style="margin:0 0 8px;padding:4px;font-size:12.5px;font-weight:700">${escapeLive(short || 'Short description')}</p>` : ''}
      ${key === 'description' ? `<p class="sm-q-focus" style="margin:0 0 8px;padding:5px;font-size:12px;line-height:1.48;color:#45445a">${escapeLive(desc || 'Add a description')}</p>` : ''}
      ${['support', 'website', 'privacy'].includes(key) ? `<div class="sm-support-row sm-q-focus" style="grid-template-columns:110px minmax(0,1fr);margin:0"><b>${escapeLive(liveSpecs[key].label)}</b><span>${escapeLive(value || 'Missing')}</span></div>` : ''}
    </div>`;
  }

  function openLiveQuestion(key) {
    if (!liveSpecs[key]) return;
    liveState.view = 'question';
    liveState.editKey = key;
    liveState.tempValue = liveState.draft[key];
    document.getElementById('sm-body').scrollTop = 0;
    renderLiveSubmission();
    requestAnimationFrame(() => {
      liveWrap?.querySelector('[data-live-q-control] input, [data-live-q-control] textarea, [data-live-q-control] button')?.focus();
    });
  }

  function renderLiveQuestion() {
    const key = liveState.editKey;
    const spec = liveSpecs[key];
    const qEl = liveWrap?.querySelector('[data-live-q-editor]');
    if (!qEl || !spec) return;

    const badge = qEl.querySelector('[data-live-q-badge]');
    badge.textContent = spec.kind === 'build' ? 'Needs new app build' : 'Store listing · no new build';
    badge.className = `sm-kind-badge ${spec.kind === 'build' ? 'is-build' : 'is-listing'}`;
    qEl.querySelector('[data-live-q-title]').textContent = spec.question;
    qEl.querySelector('[data-live-q-tip]').textContent = spec.tip;
    qEl.querySelector('[data-live-q-preview-label]').textContent = spec.previewLabel;
    const errorEl = qEl.querySelector('[data-live-q-error]');
    errorEl.hidden = true;

    const controlBox = qEl.querySelector('[data-live-q-control]');
    const stage = qEl.querySelector('[data-live-q-stage]');
    const updateStage = () => {
      stage.innerHTML = renderQuestionPreview(key, liveState.tempValue);
      if (key === 'screenshots') {
        const qShots = stage.querySelector('[data-live-q-shots]');
        mountRealShots(qShots, false);
      }
    };

    if (spec.type === 'toggle') {
      const changed = !!liveState.tempValue;
      controlBox.innerHTML = `<div class="sm-upload sm-live-upload${changed ? ' is-changed' : ''}">
        <div class="sm-upload-text">
          <div class="sm-upload-name">${escapeLive(spec.label)}</div>
          <div class="sm-upload-meta">${escapeLive(changed ? spec.changedMeta : spec.baseMeta)}</div>
        </div>
        <button class="sm-banner-btn" type="button" data-live-q-toggle>${changed ? 'Undo replacement' : escapeLive(spec.actionLabel)}</button>
      </div>`;
      controlBox.querySelector('[data-live-q-toggle]').addEventListener('click', () => {
        liveState.tempValue = !liveState.tempValue;
        renderLiveQuestion();
      });
    } else if (spec.type === 'textarea') {
      controlBox.innerHTML = `<div class="sm-field">
        <textarea class="sm-textarea" rows="6" maxlength="${spec.max}" data-live-q-input>${escapeLive(liveState.tempValue)}</textarea>
        <div class="sm-hint"><span data-live-q-count>${String(liveState.tempValue || '').length}</span>/${spec.max.toLocaleString()} characters</div>
      </div>`;
    } else {
      controlBox.innerHTML = `<div class="sm-field">
        <input class="sm-input" type="${spec.type}" ${spec.max ? `maxlength="${spec.max}"` : ''} value="${escapeLive(liveState.tempValue)}" data-live-q-input>
        ${spec.max ? `<div class="sm-hint"><span data-live-q-count>${String(liveState.tempValue || '').length}</span>/${spec.max} characters</div>` : ''}
      </div>`;
    }

    const input = controlBox.querySelector('[data-live-q-input]');
    if (input) {
      input.addEventListener('input', () => {
        liveState.tempValue = input.value;
        errorEl.hidden = true;
        const count = controlBox.querySelector('[data-live-q-count]');
        if (count) count.textContent = String(input.value.length);
        updateStage();
      });
    }
    updateStage();
  }

  function returnToReview(focusKey) {
    liveWrap?.querySelector('[data-live-q-stage]')?.replaceChildren();
    liveState.view = 'review';
    liveState.editKey = null;
    liveState.tempValue = null;
    renderLiveSubmission();
    if (focusKey) {
      requestAnimationFrame(() => liveWrap?.querySelector(`[data-live-edit="${focusKey}"]`)?.focus());
    }
  }

  function renderLiveSubmission() {
    if (!liveWrap || !submissionPane) return;
    const firstWrap = submissionPane.querySelector('[data-submission-mode="first"]');
    if (firstWrap) firstWrap.hidden = true;
    liveWrap.hidden = false;

    const d = liveState.draft;
    const initials = initialsOf(d.name);
    const isGoogle = liveState.previewStore === 'google';

    const headerName = liveWrap.querySelector('[data-live-header-name]');
    if (headerName) headerName.textContent = d.name;
    const headerIcon = liveWrap.querySelector('[data-live-icon-badge]');
    if (headerIcon) {
      headerIcon.textContent = initials;
      headerIcon.classList.toggle('is-changed', !!d.icon);
    }

    const sheet = liveWrap.querySelector('[data-live-store-sheet]');
    sheet?.classList.toggle('is-google', isGoogle);
    liveWrap.querySelectorAll('[data-live-preview-store]').forEach(btn => {
      const active = btn.dataset.livePreviewStore === liveState.previewStore;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    Object.keys(liveSpecs).forEach(key => {
      const el = liveWrap.querySelector(`[data-live-val="${key}"]`);
      if (el) el.textContent = d[key];
      const focusEl = liveWrap.querySelector(`[data-live-focus="${key}"]`);
      if (focusEl) focusEl.classList.toggle('is-dirty', d[key] !== liveState.baseline[key]);
    });

    const prevIcon = liveWrap.querySelector('[data-live-preview-icon]');
    if (prevIcon) { prevIcon.textContent = initials; prevIcon.classList.toggle('is-changed', !!d.icon); }
    const caption = liveWrap.querySelector('[data-live-store-caption]');
    if (caption) caption.textContent = `${isGoogle ? 'Google Play' : 'App Store'} · ${d.name}`;
    const dl = liveWrap.querySelector('[data-live-download-pill]');
    if (dl) dl.textContent = isGoogle ? 'Install' : 'Open';
    const shotsLabel = liveWrap.querySelector('[data-live-shots-label]');
    if (shotsLabel) shotsLabel.textContent = `${isGoogle ? 'Google Play' : 'App Store'} screenshots`;
    liveWrap.querySelector('[data-live-mini-shots]')?.classList.toggle('is-changed', !!d.screenshots);
    const notifName = liveWrap.querySelector('[data-live-notif-name]');
    if (notifName) notifName.textContent = d.name;
    const bannerName = liveWrap.querySelector('[data-live-banner-name]');
    if (bannerName) bannerName.textContent = d.name;
    const pushIc = liveWrap.querySelector('[data-live-push-preview]');
    if (pushIc) { pushIc.textContent = initials; pushIc.classList.toggle('is-changed', !!d.pushIcon); }
    const labelIc = liveWrap.querySelector('[data-live-label-icon]');
    if (labelIc) { labelIc.textContent = initials; labelIc.classList.toggle('is-changed', !!d.icon); }
    const splashPrev = liveWrap.querySelector('[data-live-splash-preview]');
    splashPrev?.classList.toggle('is-changed', !!d.splash);
    const splashCap = liveWrap.querySelector('[data-live-splash-caption]');
    if (splashCap) splashCap.textContent = d.splash ? 'Updated' : 'Default logo';
    liveWrap.querySelector('[data-live-banner-preview]')?.classList.toggle('is-changed', !!d.banner);

    const changes = liveChanges();
    const hasBuild = changes.some(item => item.kind === 'build');
    const pendingPill = liveWrap.querySelector('[data-live-pending-pill]');
    const pendingHint = liveWrap.querySelector('[data-live-pending-hint]');
    if (pendingPill) {
      pendingPill.textContent = changes.length ? `${changes.length} changed` : 'No changes yet';
      pendingPill.classList.toggle('has-changes', changes.length > 0);
    }
    if (pendingHint) {
      pendingHint.textContent = changes.length
        ? (hasBuild ? 'Includes a new app build change.' : 'Store listing update only — no new build.')
        : 'Click any pencil to edit a detail.';
    }

    const banner = liveWrap.querySelector('[data-live-status-banner]');
    if (banner) {
      banner.hidden = !liveState.inReview || liveState.view !== 'review';
      if (liveState.inReview) {
        banner.querySelector('[data-live-sent-time]').textContent = liveState.sentAt;
        banner.querySelector('[data-live-sent-list]').innerHTML = liveState.sentItems
          .map(item => `<span class="sm-live-sent-chip">${escapeLive(item.label)} · ${item.kind === 'build' ? 'New build' : 'Listing'}</span>`).join('');
      }
    }

    const reviewEl = liveWrap.querySelector('[data-live-review]');
    const qEl = liveWrap.querySelector('[data-live-q-editor]');
    const confirmEl = liveWrap.querySelector('[data-live-confirm]');
    if (reviewEl) reviewEl.hidden = liveState.view !== 'review';
    if (qEl) qEl.hidden = liveState.view !== 'question';
    if (confirmEl) confirmEl.hidden = liveState.view !== 'confirm';

    if (overlay.classList.contains('open') && submissionPane.classList.contains('active')) {
      if (liveState.view === 'review') mountRealShots(liveWrap.querySelector('[data-live-mini-shots]'), true);
    }

    if (liveState.view === 'question' && liveState.editKey) {
      const spec = liveSpecs[liveState.editKey];
      renderLiveQuestion();
      submissionPane.dataset.smTitle = `Edit ${spec.label.toLowerCase()}`;
      submissionPane.dataset.smSub = spec.kind === 'build'
        ? 'This item is packaged inside the app — changing it requires a new app build.'
        : 'Save & return updates your draft only. Nothing goes live until you send to Como.';
      submissionPane.dataset.smPrimary = 'Save & return';
      submissionPane.dataset.smPrimaryBusy = 'false';
      submissionPane.dataset.smBack = 'live-review';
    } else if (liveState.view === 'confirm') {
      renderLiveList(confirmEl?.querySelector('[data-live-confirm-list]'), changes);
      const confirmKind = confirmEl?.querySelector('[data-live-confirm-kind]');
      if (confirmKind) {
        confirmKind.textContent = hasBuild ? 'Includes new app build' : 'Store listing only';
        confirmKind.className = `sm-kind-badge ${hasBuild ? 'is-build' : 'is-listing'}`;
      }
      submissionPane.dataset.smTitle = 'Review store update';
      submissionPane.dataset.smSub = 'Nothing goes live until Como reviews these changes and updates the stores.';
      submissionPane.dataset.smPrimary = 'Confirm & send to Como';
      submissionPane.dataset.smPrimaryBusy = 'false';
      submissionPane.dataset.smBack = 'live-review';
    } else {
      submissionPane.dataset.smTitle = 'Update for the stores';
      submissionPane.dataset.smSub = 'Select any pencil to update a detail. Your live app stays available to Members.';
      submissionPane.dataset.smPrimary = changes.length
        ? (hasBuild ? 'Send update to Como' : 'Send listing update to Como')
        : 'No changes to send';
      submissionPane.dataset.smPrimaryBusy = changes.length ? 'false' : 'true';
      submissionPane.dataset.smBack = '';
    }

    emitSubmissionBadge();
    syncHeader();
  }

  if (liveWrap) {
    liveWrap.querySelectorAll('[data-live-edit]').forEach(btn => {
      btn.addEventListener('click', () => openLiveQuestion(btn.dataset.liveEdit));
    });
    liveWrap.querySelectorAll('[data-live-preview-store]').forEach(btn => {
      btn.addEventListener('click', () => {
        liveState.previewStore = btn.dataset.livePreviewStore;
        renderLiveSubmission();
      });
    });
    liveWrap.querySelector('[data-live-edit-again]')?.addEventListener('click', () => {
      liveState.view = 'review';
      renderLiveSubmission();
      liveWrap.querySelector('[data-live-edit="name"]')?.focus();
    });
    if (isLiveAppMode()) renderLiveSubmission();
  }

  /* ------------------------------------------------- Online ordering wizard */

  const ooPane = document.getElementById('sm-oo-pane');
  const ooSteps = [...ooPane.querySelectorAll('.sm-oo-step')];
  const comboEl = document.getElementById('sm-provider-combo');
  const comboBtn = document.getElementById('sm-provider-btn');
  const comboList = document.getElementById('sm-provider-list');

  const STEP_LABELS = ['Connect', 'Approve locations', 'Settings'];

  function renderSteppers(current) {
    ooPane.querySelectorAll('[data-oo-stepper]').forEach(bar => {
      const active = Number(bar.dataset.ooStepper);
      bar.innerHTML = STEP_LABELS.map((label, i) => {
        const n = i + 1;
        const state = n < active ? 'done' : n === active ? 'active' : '';
        const inner = n < active
          ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>'
          : n;
        return `<span class="sm-step ${state}"><span class="n">${inner}</span>${label}</span>`
          + (n < STEP_LABELS.length ? '<span class="sm-step-sep">›</span>' : '');
      }).join('');
    });
    void current;
  }

  let step = 'chooser';
  function gotoStep(next) {
    step = next;
    ooSteps.forEach(s => s.classList.toggle('active', s.dataset.ooStep === next));
    renderSteppers();
    syncHeader();
    document.getElementById('sm-body').scrollTop = 0;
    if (next === 'syncing') runSync();
  }

  /* provider combo */
  function renderProviders() {
    comboList.innerHTML = PROVIDERS.map(p => `
      <div class="sm-provider${chosen && chosen.id === p.id ? ' sel' : ''}" data-provider="${p.id}">
        <span class="sm-logo" style="background:${p.color}">${p.mark}</span>
        <span class="sm-provider-text">
          <span class="sm-provider-name">${p.name}</span>
          <span class="sm-provider-desc">${p.desc}</span>
        </span>
        ${p.recommended ? '<span class="sm-pill">Recommended</span>' : ''}
        <svg class="tick" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
      </div>`).join('');
    comboList.querySelectorAll('.sm-provider').forEach(row => {
      row.addEventListener('click', () => {
        setProvider(PROVIDERS.find(p => p.id === row.dataset.provider));
        comboEl.classList.remove('open');
      });
    });
  }

  let chosen = null;
  function clearProvider() {
    chosen = null;
    comboBtn.querySelector('[data-provider-placeholder]').hidden = false;
    comboBtn.querySelector('[data-provider-logo]').hidden = true;
    comboBtn.querySelector('[data-provider-selected]').hidden = true;
    renderProviders();
  }

  function setProvider(p) {
    chosen = p;
    ordering.provider = p;
    comboBtn.querySelector('[data-provider-placeholder]').hidden = true;
    const logo = comboBtn.querySelector('[data-provider-logo]');
    logo.hidden = false;
    logo.textContent = p.mark;
    logo.style.background = p.color;
    logo.style.width = '30px';
    logo.style.height = '30px';
    logo.style.fontSize = '11.5px';
    const sel = comboBtn.querySelector('[data-provider-selected]');
    sel.hidden = false;
    sel.querySelector('.sel-name').textContent = p.name;
    sel.querySelector('.sel-desc').textContent = p.desc;

    ooPane.querySelector('[data-keys-logo]').textContent = p.mark;
    ooPane.querySelector('[data-keys-logo]').style.background = p.color;
    ooPane.querySelector('[data-keys-name]').textContent = p.long;
    ooPane.querySelector('[data-keys-desc]').textContent = p.longDesc;
    ooPane.querySelector('[data-sync-provider]').textContent = p.name;
    ooPane.querySelectorAll('[data-admin-provider]').forEach(el => { el.textContent = p.name; });
    renderProviders();
  }

  comboBtn.addEventListener('click', (e) => { e.stopPropagation(); comboEl.classList.toggle('open'); });
  document.addEventListener('click', (e) => { if (!comboEl.contains(e.target)) comboEl.classList.remove('open'); });
  renderProviders();
  setProvider(PROVIDERS[0]);

  document.getElementById('sm-oo-contact')?.addEventListener('click', () => {
    ordering.salesRequested = true;
    markDirty('ordering-handoff');
    showToast('Ordering specialist requested · your CSM will follow up', { variant: 'success' });
    document.getElementById('sm-oo-contact').textContent = 'Specialist requested';
    document.getElementById('sm-oo-contact').disabled = true;
  });

  document.getElementById('sm-provider-change').addEventListener('click', () => gotoStep('chooser'));

  /* API key reveal */
  const keyInput = document.getElementById('sm-oo-key');
  document.getElementById('sm-oo-key-reveal').addEventListener('click', () => {
    keyInput.type = keyInput.type === 'password' ? 'text' : 'password';
  });

  /* sync animation */
  let syncTimers = [];
  function resetSync() {
    syncTimers.forEach(clearTimeout);
    syncTimers = [];
    ooPane.querySelectorAll('.sm-sync-row').forEach((row, i) => {
      row.className = 'sm-sync-row';
      row.querySelector('.name').textContent = SYNC_ROWS[i];
      row.querySelector('.state').textContent = 'Waiting';
    });
  }
  function runSync(onDone) {
    resetSync();
    const rows = [...ooPane.querySelectorAll('.sm-sync-row')];
    rows.forEach((row, i) => {
      syncTimers.push(setTimeout(() => {
        row.classList.add('busy');
        row.querySelector('.state').textContent = 'Syncing…';
      }, i * 700 + 120));
      syncTimers.push(setTimeout(() => {
        row.classList.remove('busy');
        row.classList.add('done');
        row.querySelector('.state').textContent = 'Done';
        if (i === rows.length - 1) {
          syncTimers.push(setTimeout(() => {
            if (onDone) onDone(); else gotoStep('locations');
          }, 450));
        }
      }, i * 700 + 700));
    });
  }

  /* locations */
  const locEls = [...ooPane.querySelectorAll('.sm-loc')];
  function refreshLocCount() {
    const on = locEls.filter(l => l.classList.contains('on')).length;
    document.getElementById('sm-loc-on').textContent = on;
    document.getElementById('sm-live-locs').textContent = on;
    locEls.forEach(l => { ordering.locations[l.dataset.loc] = l.classList.contains('on'); });
  }
  locEls.forEach(loc => {
    const tick = loc.querySelector('[data-loc-tick]');
    if (tick && !loc.classList.contains('closed')) {
      tick.addEventListener('click', () => {
        const on = !loc.classList.contains('on');
        loc.classList.toggle('on', on);
        tick.classList.toggle('on', on);
        if (!on) loc.classList.remove('expanded');
        refreshLocCount();
        markDirty();
      });
    }
    const hoursBtn = loc.querySelector('[data-loc-hours]');
    if (hoursBtn) {
      hoursBtn.addEventListener('click', () => {
        const expanded = loc.classList.toggle('expanded');
        hoursBtn.textContent = expanded ? 'Hide hours' : 'Edit hours';
      });
    }
    loc.querySelectorAll('.sm-chip').forEach(chip => {
      chip.addEventListener('click', () => { chip.classList.toggle('on'); markDirty(); });
    });
  });
  document.getElementById('sm-loc-select-all').addEventListener('click', () => {
    locEls.filter(l => !l.classList.contains('closed')).forEach(l => {
      l.classList.add('on');
      l.querySelector('[data-loc-tick]').classList.add('on');
    });
    refreshLocCount();
    markDirty();
  });

  /* admin */
  ooPane.querySelectorAll('[data-oo-bind]').forEach(t => {
    t.addEventListener('click', () => {
      ordering[t.dataset.ooBind] = t.classList.contains('on');
      announceOrdering('settings');
    });
  });

  const resyncBtn = document.getElementById('sm-resync');
  resyncBtn.addEventListener('click', () => {
    if (resyncBtn.classList.contains('busy')) return;
    resyncBtn.classList.add('busy');
    document.getElementById('sm-last-sync').textContent = 'syncing…';
    setTimeout(() => {
      resyncBtn.classList.remove('busy');
      document.getElementById('sm-last-sync').textContent = 'just now';
      showToast('Menu re-synced from ' + ordering.provider.name, { variant: 'success' });
      announceOrdering('resync');
    }, 1500);
  });

  document.getElementById('sm-oo-disconnect').addEventListener('click', () => {
    ordering.connected = false;
    clearProvider();
    resetSync();
    gotoStep('chooser');
    announceOrdering('disconnect');
    showToast('Disconnected from ' + ordering.provider.name + ' — the Menu tab is empty again');
    markDirty();
  });

  /* ------------------------------------------------------- footer + back */

  backBtn.addEventListener('click', () => {
    const target = backBtn.dataset.target;
    const pane = panes.find(p => p.classList.contains('active'));
    if (!target) return;
    if (pane?.dataset.smPane === 'app-submission') {
      if (isLiveAppMode() && target === 'live-review') {
        returnToReview(liveState.editKey);
      } else {
        goSubmissionStep(target);
      }
    } else gotoStep(target);
  });

  primaryBtn.addEventListener('click', () => {
    const pane = panes.find(p => p.classList.contains('active'));
    if (!pane) return;

    if (pane.dataset.smPane === 'app-submission') {
      if (isLiveAppMode()) {
        if (liveState.view === 'question' && liveState.editKey) {
          const key = liveState.editKey;
          const spec = liveSpecs[key];
          const error = spec.type === 'toggle' ? '' : spec.validate(String(liveState.tempValue ?? ''));
          if (error) {
            const errorEl = liveWrap?.querySelector('[data-live-q-error]');
            if (errorEl) { errorEl.textContent = error; errorEl.hidden = false; }
            liveWrap?.querySelector('[data-live-q-input]')?.focus();
            return;
          }
          liveState.draft[key] = spec.type === 'toggle' ? !!liveState.tempValue : String(liveState.tempValue ?? '').trim();
          markDirty('submission');
          returnToReview(key);
          return;
        }
        const changes = liveChanges();
        if (!changes.length) {
          showToast('Click any pencil to make a change first');
          return;
        }
        if (liveState.view === 'review') {
          liveState.view = 'confirm';
          document.getElementById('sm-body').scrollTop = 0;
          renderLiveSubmission();
          return;
        }
        const now = new Date();
        const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        liveState.inReview = true;
        liveState.sentAt = `today at ${time}`;
        liveState.sentItems = changes.map(item => ({ ...item }));
        liveState.baseline = { ...liveState.draft };
        const hasBuild = liveState.sentItems.some(item => item.kind === 'build');
        const history = liveWrap?.querySelector('[data-live-history]');
        if (history) {
          history.insertAdjacentHTML(
            'afterbegin',
            `<div class="sm-live-history-row"><span><strong>${hasBuild ? 'Listing + new app build' : 'Store listing update'}</strong><small>Sent ${liveState.sentAt} · ${liveState.sentItems.length} ${liveState.sentItems.length === 1 ? 'change' : 'changes'}</small></span><span class="sm-status warn">In review</span></div>`,
          );
        }
        liveState.view = 'review';
        document.getElementById('sm-body').scrollTop = 0;
        renderLiveSubmission();
        showToast('Sent to Como for review · your live app stays available', { variant: 'success' });
        return;
      }
      if (submissionState.step === 'overview') {
        goSubmissionStep('accounts');
      } else if (submissionState.step === 'accounts') {
        if (!submissionState.accounts.apple || !submissionState.accounts.google) {
          showToast('Connect both merchant-owned developer accounts to continue', { variant: 'error' });
          submissionPane.querySelector('[data-connect-account="google"]:not([hidden])')?.focus();
          return;
        }
        goSubmissionStep('listing');
      } else if (submissionState.step === 'listing') {
        if (!validateListing()) return;
        renderSubmissionState();
        goSubmissionStep('privacy');
      } else if (submissionState.step === 'privacy') {
        if (!validatePrivacy()) return;
        renderSubmissionState();
        goSubmissionStep('testing');
      } else if (submissionState.step === 'testing') {
        if (!validateTesting()) return;
        renderSubmissionState();
        goSubmissionStep('submit');
        showToast('Native test candidate approved for submission preparation', { variant: 'success' });
      } else if (submissionState.step === 'submit') {
        if (!submissionReady()) {
          showToast('Complete every setup gate before preparing a submission', { variant: 'error' });
          return;
        }
        const selected = submissionPane.querySelectorAll('[data-submit-store]:checked');
        if (!selected.length) {
          showToast('Choose at least one store to prepare', { variant: 'error' });
          submissionPane.querySelector('[data-submit-store]')?.focus();
          return;
        }
        const confirmation = submissionPane.querySelector('[data-submission-confirmation]');
        confirmation.hidden = false;
        confirmation.querySelector('[data-confirm-submission]').focus();
      } else if (submissionState.step === 'history') {
        close();
      }
      return;
    }

    if (pane.dataset.smPane !== 'online-ordering') {
      showToast('Saved · ' + (pane.dataset.smTitle || 'Settings').replace(/&amp;/g, '&'), { variant: 'success' });
      markDirty();
      close();
      return;
    }

    if (step === 'chooser') {
      if (!chosen) { showToast('Pick an ordering provider to continue', { variant: 'error' }); return; }
      gotoStep('locations');
    } else if (step === 'keys') {
      const account = document.getElementById('sm-oo-account').value.trim();
      const key = keyInput.value.trim();
      if (!account || !key) { showToast('Add both an account ID and a production API key', { variant: 'error' }); return; }
      gotoStep('syncing');
    } else if (step === 'locations') {
      refreshLocCount();
      if (!locEls.some(l => l.classList.contains('on'))) {
        showToast('Approve at least one location to keep going', { variant: 'error' });
        return;
      }
      ordering.connected = true;
      announceOrdering('connected');
      gotoStep('admin');
      showToast(ordering.provider.name + ' connected · menu is live in the app', { variant: 'success' });
    } else if (step === 'admin') {
      ordering.connected = true;
      announceOrdering('saved');
      markDirty();
      close();
      showToast('Online ordering settings saved', { variant: 'success' });
    }
  });

  /* -------------------------------------------------------------- startup */

  renderSteppers();
  refreshLocCount();
  syncHeader();

  function exportOrderingState() {
    return {
      ...ordering,
      provider: ordering.provider?.id || PROVIDERS[0].id,
      locations: { ...ordering.locations },
    };
  }

  function importOrderingState(saved = {}) {
    if (!saved || typeof saved !== 'object') return;
    const provider = PROVIDERS.find((item) => item.id === (saved.provider?.id || saved.provider)) || PROVIDERS[0];
    Object.assign(ordering, saved, { provider, locations: { ...ordering.locations, ...(saved.locations || {}) } });
    setProvider(provider);
    locEls.forEach((location) => {
      const enabled = !!ordering.locations[location.dataset.loc];
      location.classList.toggle('on', enabled);
      location.querySelector('[data-loc-tick]')?.classList.toggle('on', enabled);
    });
    ooPane.querySelectorAll('[data-oo-bind]').forEach((toggle) => {
      toggle.classList.toggle('on', ordering[toggle.dataset.ooBind] !== false);
    });
    refreshLocCount();
    if (ordering.connected) gotoStep('admin');
    announceOrdering('restored');
  }

  const api = {
    ordering,
    openSettings: open,
    closeSettings: close,
    gotoOrderingStep: (s) => { showPane('online-ordering'); gotoStep(s || 'chooser'); },
    isOrderingConnected: () => ordering.connected,
    exportOrderingState,
    importOrderingState,
  };
  window.openSettings = open;
  window.isOrderingConnected = () => ordering.connected;
  window.getSubmissionBadge = getSubmissionBadge;
  return api;
}
