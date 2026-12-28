import { initMemberActions } from './memberActions.js';
import { checkScreenChange } from './screenRules.js';
import { memberCopy, memberRenderer } from './multiLanguage.js';

const ANALYTICS_KEY = 'como-app-builder-analytics:v1';
const SCREEN_DEFS = {
  rewards: { label: 'Rewards', description: 'Gifts, Points Shop, and loyalty progress' },
  locations: { label: 'Locations', description: 'Branches, hours, directions, and contact' },
  menu: { label: 'Menu', description: 'A polished menu that inherits your global brand' },
  more: { label: 'More', description: 'Profile, orders, referral, support, and brand story' },
};

const DEFAULT_SCREENS = Object.fromEntries(Object.keys(SCREEN_DEFS).map((key) => [key, true]));

export function initProductExperience(ctx) {
  const { markDirty, showToast } = ctx;
  const screenState = { ...DEFAULT_SCREENS };
  let previewState = 'returning';
  let brandSource = 'manual';

  function track(event, detail = {}) {
    const record = { event, detail, at: new Date().toISOString() };
    try {
      const existing = JSON.parse(localStorage.getItem(ANALYTICS_KEY) || '[]');
      localStorage.setItem(ANALYTICS_KEY, JSON.stringify([...existing.slice(-99), record]));
    } catch {
      // Analytics must never interrupt the merchant workflow.
    }
    document.dispatchEvent(new CustomEvent('como:analytics', { detail: record }));
  }

  function setSwitchState(button, enabled) {
    button.classList.toggle('on', enabled);
    button.setAttribute('aria-checked', String(enabled));
    const value = button.querySelector('.px-screen-switch-value');
    if (value) value.textContent = enabled ? 'Included' : 'Not in app';
  }

  function applyScreenVisibility(key, enabled, options = {}) {
    if (!(key in screenState)) return false;
    const blocked = checkScreenChange(screenState, key, enabled);
    if (blocked === 'required') return false;
    if (blocked === 'limit') {
      document.dispatchEvent(new CustomEvent('como:screenlimit', { detail: { key } }));
      return false;
    }
    screenState[key] = !!enabled;
    document.body.classList.toggle(`screen-${key}-off`, !enabled);
    document.querySelectorAll(`[data-screen-toggle="${key}"]`).forEach((button) => setSwitchState(button, !!enabled));
    document.querySelectorAll(`.nav-item[data-nav="${key}"]`).forEach((item) => {
      item.hidden = !enabled;
      item.setAttribute('aria-hidden', String(!enabled));
    });
    // A hidden screen must leave the preview too, not just the tab strip.
    if (!enabled) {
      let wasActive = false;
      const target = ctx.resolveAppScreen?.(key) || key;
      document.querySelectorAll(`.app-page[data-page="${target}"]`).forEach((pageEl) => {
        if (pageEl.classList.contains('active')) wasActive = true;
        pageEl.classList.remove('active');
      });
      if (wasActive) window.showPhonePage?.('home');
    }
    const side = document.querySelector(`.side-item[data-step="${key}"]`);
    side?.classList.toggle('screen-off', !enabled);
    side?.setAttribute('data-screen-state', enabled ? 'included' : 'not-in-app');
    if (options.dirty !== false) {
      markDirty?.('screens');
      track('screen_visibility_changed', { screen: key, included: !!enabled });
    }
    document.dispatchEvent(new CustomEvent('como:screenstate', { detail: { key, enabled: !!enabled } }));
    return true;
  }

  function createScreenControls() {
    Object.entries(SCREEN_DEFS).forEach(([key, definition]) => {
      if (key === 'rewards') return;
      const page = document.getElementById(`cp-${key}`);
      if (!page || page.querySelector(`[data-screen-toggle="${key}"]`)) return;
      const control = document.createElement('button');
      control.type = 'button';
      control.className = 'px-screen-switch on';
      control.dataset.screenToggle = key;
      control.setAttribute('role', 'switch');
      control.setAttribute('aria-checked', 'true');
      control.innerHTML = `<span class="px-screen-switch-copy"><strong>Include ${definition.label}</strong><small>${definition.description}</small></span><span class="px-screen-switch-value">Included</span><span class="px-switch-track" aria-hidden="true"><i></i></span>`;
      const anchor = page.querySelector('.cp-section, .ms-screen');
      const master = page.querySelector('.cp-master');
      if (master) {
        const firstSection = master.querySelector('.cp-section');
        master.insertBefore(control, firstSection || null);
      } else {
        page.insertBefore(control, anchor || page.firstChild);
      }
      control.addEventListener('click', () => applyScreenVisibility(key, !screenState[key]));
    });
  }

  function seedToggle(selector, enabled = true) {
    const toggle = document.querySelector(selector);
    if (toggle && toggle.classList.contains('on') !== enabled) toggle.click();
  }

  function seedOpinionatedScreens() {
    ['gifts', 'points', 'punch'].forEach((key) => seedToggle(`#cp-rewards [data-rw-key="${key}"] + .toggle`, true));
    seedToggle('#cp-locations .toggle', true);
    document.querySelectorAll('#cp-more .cp-toggle-row .toggle').forEach((toggle, index) => {
      const recommended = index <= 6 || index === 8;
      if (toggle.classList.contains('on') !== recommended) toggle.click();
    });

    if (ctx.menuState) {
      ctx.menuState.approach = 'manual';
      ctx.menuState.integration = null;
      ctx.menuState.manual.started = true;
      ctx.menuState.screen = 'build-categories';
      ctx.renderMenuPhone?.();
    }
  }

  function createSimpleMenuControls() {
    const page = document.getElementById('cp-menu');
    if (!page || page.querySelector('.px-menu-simple')) return;
    const panel = document.createElement('div');
    panel.className = 'px-menu-simple';
    panel.innerHTML = `
      <h3>Menu</h3>
      <p>Como supplies the mobile layout. Your menu data and global brand do the rest.</p>
      <div class="px-menu-preview-note"><strong>Proven menu screen</strong><span>Categories, item cards, dietary information, and member pricing are already designed.</span></div>
      <fieldset><legend>Layout</legend><div class="px-menu-layouts"><button type="button" class="active" data-px-menu-layout="grid">Visual cards</button><button type="button" data-px-menu-layout="list">Compact list</button></div></fieldset>
      <label class="px-simple-check"><input type="checkbox" id="px-menu-hero" checked /> <span><strong>Show menu hero</strong><small>Uses the global accent and one approved image treatment.</small></span></label>
      <div class="px-menu-ordering-state" id="px-menu-ordering-state"></div>
      <button class="px-advanced-link" type="button" id="px-menu-advanced">Advanced menu source setup</button>`;
    page.insertBefore(panel, page.firstChild);

    panel.querySelectorAll('[data-px-menu-layout]').forEach((button) => {
      button.addEventListener('click', () => {
        const layout = button.dataset.pxMenuLayout;
        panel.querySelectorAll('[data-px-menu-layout]').forEach((candidate) => candidate.classList.toggle('active', candidate === button));
        ctx.menuState?.manual?.categories?.forEach((category) => category.items.forEach((item) => { item.layout = layout === 'grid' ? 'card' : 'row'; }));
        ctx.renderMenuPhone?.();
        markDirty?.('menu');
      });
    });
    panel.querySelector('#px-menu-hero')?.addEventListener('change', (event) => {
      if (ctx.menuState?.manual) ctx.menuState.manual.hero = event.target.checked ? 0 : null;
      ctx.renderMenuPhone?.();
      markDirty?.('menu');
    });
    panel.querySelector('#px-menu-advanced')?.addEventListener('click', () => {
      page.classList.toggle('px-show-advanced');
      const expanded = page.classList.contains('px-show-advanced');
      panel.querySelector('#px-menu-advanced').textContent = expanded ? 'Hide advanced setup' : 'Advanced menu source setup';
      track('advanced_menu_toggled', { expanded });
    });
  }

  function updateMenuOrderingState() {
    const state = document.getElementById('px-menu-ordering-state');
    if (!state) return;
    const connected = ctx.isOrderingConnected?.() === true;
    state.innerHTML = connected
      ? '<span class="ok">Connected</span><strong>Live ordering menu</strong><small>Menu, prices, and availability sync from your provider.</small>'
      : '<span class="sample">Sample</span><strong>Previewing a prepared menu</strong><small>Connect ordering when you want live prices and checkout.</small><button type="button" data-connect-menu-ordering>Connect ordering</button>';
    state.querySelector('[data-connect-menu-ordering]')?.addEventListener('click', () => window.openSettings?.('online-ordering', 'chooser'));
  }

  function field(id, value, eventName = 'input') {
    const element = document.getElementById(id);
    if (!element) return;
    element.value = value;
    element.dispatchEvent(new Event(eventName, { bubbles: true }));
  }

  function choose(selector) {
    const element = document.querySelector(selector);
    if (element && !element.classList.contains('selected')) element.click();
  }

  function createPreviewStateControl() {
    const preview = document.getElementById('preview-area');
    if (!preview || preview.querySelector('.px-preview-state')) return;
    const control = document.createElement('div');
    control.className = 'px-preview-state';
    control.innerHTML = '<span class="px-preview-label">Previewing</span><span class="px-preview-toggle"><button type="button" data-member-state="guest">Guest</button><button class="active" type="button" data-member-state="returning">Returning member</button></span>';
    preview.appendChild(control);
    control.querySelectorAll('[data-member-state]').forEach((button) => {
      button.addEventListener('click', () => setPreviewState(button.dataset.memberState));
    });
  }

  function setPreviewState(next, options = {}) {
    previewState = next === 'guest' ? 'guest' : 'returning';
    document.body.dataset.memberPreview = previewState;
    document.querySelector('.greet-row')?.classList.toggle('is-guest', previewState === 'guest');
    document.querySelectorAll('.px-preview-state [data-member-state]').forEach((button) => button.classList.toggle('active', button.dataset.memberState === previewState));
    document.querySelectorAll('[data-bind-radio="member-state"]').forEach((radio) => radio.classList.toggle('active', (radio.dataset.value === 'guest') === (previewState === 'guest')));
    if (options.dirty !== false) track('preview_member_state_changed', { state: previewState });
  }

  function ensureSampleLabels() {
    const home = document.querySelector('.app-page[data-page="home"]');
    if (home && !home.querySelector('.px-home-sample')) {
      const label = document.createElement('span');
      label.className = 'px-sample-label px-home-sample';
      label.textContent = 'Sample member';
      home.querySelector('.app-top-header')?.after(label);
    }
    // Only the provider-fed widgets carry sample data. Menu Reels is excluded:
    // its media is the merchant's own upload, so it is never a placeholder.
    document.querySelectorAll('.oa-widget, .ti-widget, .mc-widget').forEach((widget) => {
      if (widget.querySelector('.px-ordering-sample-label')) return;
      const label = document.createElement('span');
      label.className = 'px-ordering-sample-label';
      label.textContent = 'Sample until connected';
      widget.prepend(label);
    });
  }

  function syncOrderingExperience() {
    const connected = ctx.isOrderingConnected?.() === true;
    const orderingFocus = ctx.state?.goal === 'ordering' || document.body.classList.contains('focus-ordering');
    const banner = document.getElementById('px-ordering-dependency');
    if (banner) banner.hidden = !orderingFocus || connected;
    document.body.classList.toggle('px-ordering-sample', orderingFocus && !connected);
    updateMenuOrderingState();
  }

  document.getElementById('px-connect-ordering')?.addEventListener('click', () => window.openSettings?.('online-ordering', 'chooser'));
  document.addEventListener('como:ordering', syncOrderingExperience);
  document.addEventListener('como:focus-changed', () => requestAnimationFrame(syncOrderingExperience));

  document.getElementById('px-request-font')?.addEventListener('click', () => {
    window.openSettings?.('app-submission', 'overview');
    showToast?.('Custom font added to the native app launch checklist', { variant: 'success' });
  });

  document.querySelectorAll('#more-layout-group [data-more-layout]').forEach((option) => {
    option.addEventListener('click', () => {
      document.querySelectorAll('#more-layout-group [data-more-layout]').forEach((o) => o.classList.toggle('active', o === option));
      document.body.classList.toggle('more-list', option.dataset.moreLayout === 'list');
      markDirty?.('more');
    });
  });

  const qrOverlay = document.getElementById('qr-preview-overlay');
  function setQrOverlay(open) {
    if (!qrOverlay) return;
    qrOverlay.classList.toggle('open', open);
    qrOverlay.setAttribute('aria-hidden', String(!open));
  }
  document.getElementById('top-qr-btn')?.addEventListener('click', () => {
    setQrOverlay(true);
    track('phone_preview_qr_opened');
  });
  document.getElementById('qr-preview-close')?.addEventListener('click', () => setQrOverlay(false));
  qrOverlay?.addEventListener('click', (event) => { if (event.target === qrOverlay) setQrOverlay(false); });

  const SCREEN_KEYS = ['home', 'rewards', 'locations', 'menu', 'more'];

  function screenOrder() {
    const list = document.getElementById('side-screen-list');
    return [...(list?.querySelectorAll('.side-step[data-step]') || [])].map((item) => item.dataset.step);
  }

  // The sidebar is the source of truth for screen order; the phone nav mirrors it.
  function syncScreenOrder() {
    const nav = document.getElementById('bottom-nav');
    const list = document.getElementById('side-screen-list');
    screenOrder().forEach((key, index) => {
      const navItem = nav?.querySelector(`.nav-item[data-nav="${key}"]`);
      if (navItem) nav.appendChild(navItem);
      const number = list?.querySelector(`.side-step[data-step="${key}"] .step-dot .n`);
      if (number) number.textContent = String(index + 4);
    });
    document.querySelectorAll('.side-step[data-step]').forEach((item, index) => {
      const number = item.querySelector('.step-dot .n');
      if (number) number.textContent = String(index + 1);
    });
    ctx.syncGuidedScreenOrder?.(screenOrder());
  }

  let dragKey = null;
  function initScreenReorder() {
    const list = document.getElementById('side-screen-list');
    if (!list) return;
    list.querySelectorAll('.side-step[data-step]').forEach((item) => {
      const key = item.dataset.step;
      if (item.dataset.reorderWired === 'true') return;
      item.dataset.reorderWired = 'true';
      item.draggable = true;
      item.addEventListener('dragstart', (event) => {
        dragKey = key;
        item.classList.add('dragging');
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', key);
      });
      item.addEventListener('dragend', () => {
        dragKey = null;
        item.classList.remove('dragging');
        list.querySelectorAll('.drop-target').forEach((el) => el.classList.remove('drop-target'));
      });
      item.addEventListener('dragover', (event) => {
        if (!dragKey || dragKey === key) return;
        event.preventDefault();
        item.classList.add('drop-target');
      });
      item.addEventListener('dragleave', () => item.classList.remove('drop-target'));
      item.addEventListener('drop', (event) => {
        event.preventDefault();
        item.classList.remove('drop-target');
        const moved = list.querySelector(`.side-step[data-step="${dragKey}"]`);
        if (!moved || moved === item) return;
        const isAfter = moved.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_FOLLOWING;
        item.insertAdjacentElement(isAfter ? 'afterend' : 'beforebegin', moved);
        syncScreenOrder();
        markDirty?.('screens');
        track('screens_reordered', { order: screenOrder() });
      });
    });
  }

  function applyScreenName(key, value, original, title) {
    const clean = (value || '').trim() || original;
    memberCopy(ctx, `tab:${key}`, clean);
    const navLabel = document.querySelector(`#bottom-nav .nav-item[data-nav="${key}"] span`);
    if (navLabel) navLabel.textContent = clean;
    const sideLabel = document.querySelector(`.side-step[data-step="${key}"] .side-lbl`);
    if (sideLabel) {
      const first = sideLabel.firstChild;
      if (first && first.nodeType === Node.TEXT_NODE) first.nodeValue = clean;
      else sideLabel.prepend(document.createTextNode(clean));
      let reference = sideLabel.querySelector('.side-lbl-orig');
      if (clean !== original) {
        if (!reference) {
          reference = document.createElement('span');
          reference.className = 'side-lbl-orig';
          sideLabel.appendChild(reference);
        }
        reference.textContent = original;
      } else if (reference) {
        reference.remove();
      }
    }
    title.textContent = clean;
    if (title._renameBtn) title.appendChild(title._renameBtn);
    const side = document.querySelector(`.side-step[data-step="${key}"]`);
    side?.setAttribute('aria-label', clean);
    if (navLabel) navLabel.parentElement.dataset.customName = clean;
    ctx.renameGuidedScreen?.(key, clean);
    document.dispatchEvent(new CustomEvent('como:screenname', { detail: { key, name: clean } }));
    markDirty?.('screens');
    track('screen_renamed', { screen: key, name: clean });
  }

  function startRename(key, title, original) {
    const current = title.textContent.trim();
    const input = document.createElement('input');
    input.className = 'px-rename-input';
    input.value = current;
    input.maxLength = 24;
    input.setAttribute('aria-label', `Rename ${original}`);
    title.textContent = '';
    title.appendChild(input);
    input.focus();
    input.select();
    let done = false;
    const commit = () => {
      if (done) return;
      done = true;
      if (ctx.multiLanguage && ctx.multiLanguage.locale() !== 'en') {
        title.textContent = current;
        if (title._renameBtn) title.appendChild(title._renameBtn);
        ctx.refreshMultiLanguage?.();
        return;
      }
      applyScreenName(key, input.value, original, title);
    };
    input.addEventListener('blur', commit);
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); input.blur(); }
      if (event.key === 'Escape') { input.value = current; input.blur(); }
    });
  }

  function initScreenRenaming() {
    SCREEN_KEYS.forEach((key) => {
      const title = document.querySelector(`#cp-${key} .cp-page-title`);
      if (!title || title._renameBtn) return;
      const original = title.textContent.trim();
      memberCopy(ctx, `tab:${key}`, document.querySelector(`#bottom-nav [data-nav="${key}"] span`)?.textContent || original);
      memberRenderer(ctx, () => {
        const label = document.querySelector(`#bottom-nav [data-nav="${key}"] span`);
        if (label && ctx.multiLanguage) label.textContent = memberCopy(ctx, `tab:${key}`, ctx.memberSources.get(`tab:${key}`) || original);
      });
      title.classList.add('px-renamable');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'px-rename-btn';
      button.title = `Rename ${original}`;
      button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>';
      button.addEventListener('click', () => startRename(key, title, original));
      title._renameBtn = button;
      title.appendChild(button);
    });
  }

  function wireMobileWayfinding() {
    document.querySelectorAll('.side-item').forEach((button) => {
      const label = button.querySelector('.side-lbl')?.textContent?.trim();
      if (label && !button.getAttribute('aria-label')) button.setAttribute('aria-label', label);
    });
    document.addEventListener('como:navchange', () => {
      if (!window.matchMedia('(max-width: 767.98px)').matches) return;
      const active = document.querySelector('.side-nav .side-item.active');
      active?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  }

  document.getElementById('px-retake-tour')?.addEventListener('click', () => {
    document.getElementById('account-menu')?.classList.remove('open');
    window.startAppBuilderTour?.();
    track('tour_restarted');
  });

  document.getElementById('px-open-device-preview')?.addEventListener('click', () => {
    window.setResponsiveView?.('preview');
    document.getElementById('preview-area')?.scrollIntoView({ block: 'nearest' });
    track('full_preview_opened');
  });
  document.getElementById('px-device-reviewed')?.addEventListener('change', (event) => {
    document.body.dataset.deviceReviewed = String(event.target.checked);
    markDirty?.('launch-checklist');
    track('device_review_changed', { complete: event.target.checked });
  });
  document.getElementById('px-restore-published')?.addEventListener('click', () => {
    const restored = ctx.restorePublishedDraft?.();
    showToast?.(restored ? 'Last published version restored as your draft' : 'No published version is available yet', { variant: restored ? 'success' : 'error' });
  });

  initMemberActions({ showToast });
  document.querySelectorAll('.app-page [role="button"][onclick]').forEach((element) => {
    element.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        element.click();
      }
    });
  });
  createScreenControls();
  initScreenReorder();
  initScreenRenaming();
  createSimpleMenuControls();
  createPreviewStateControl();
  ensureSampleLabels();
  seedOpinionatedScreens();
  wireMobileWayfinding();
  Object.entries(DEFAULT_SCREENS).forEach(([key, enabled]) => applyScreenVisibility(key, enabled, { dirty: false }));
  setPreviewState('returning', { dirty: false });
  syncOrderingExperience();

  function exportProductExperience() {
    return {
      screenState: { ...screenState }, previewState, brandSource,
      screenOrder: screenOrder(),
      screenNames: Object.fromEntries([...document.querySelectorAll('#bottom-nav [data-nav]')].map((item) => [item.dataset.nav, item.querySelector('span')?.textContent])),
      deviceReviewed: document.getElementById('px-device-reviewed')?.checked || false,
      menuSimple: {
        layout: document.querySelector('[data-px-menu-layout].active')?.dataset.pxMenuLayout || 'grid',
        hero: document.getElementById('px-menu-hero')?.checked !== false,
      },
    };
  }

  function importProductExperience(saved = {}) {
    Object.keys(screenState).filter((key) => key !== 'rewards').forEach((key) => { screenState[key] = false; });
    Object.entries({ ...DEFAULT_SCREENS, ...(saved.screenState || {}) }).forEach(([key, enabled]) => applyScreenVisibility(key, enabled, { dirty: false }));
    setPreviewState(saved.previewState, { dirty: false });
    brandSource = saved.brandSource || 'manual';
    document.body.dataset.brandSource = brandSource;
    document.body.dataset.brandImported = String(brandSource !== 'manual');
    const deviceReviewed = document.getElementById('px-device-reviewed');
    if (deviceReviewed) deviceReviewed.checked = !!saved.deviceReviewed;
    document.body.dataset.deviceReviewed = String(!!saved.deviceReviewed);
    const menuLayout = saved.menuSimple?.layout === 'list' ? 'list' : 'grid';
    document.querySelector(`[data-px-menu-layout="${menuLayout}"]`)?.click();
    const menuHero = document.getElementById('px-menu-hero');
    if (menuHero && typeof saved.menuSimple?.hero === 'boolean' && menuHero.checked !== saved.menuSimple.hero) {
      menuHero.checked = saved.menuSimple.hero;
      menuHero.dispatchEvent(new Event('change', { bubbles: true }));
    }
    syncOrderingExperience();
    (saved.screenOrder || []).forEach((key) => {
      const item = document.querySelector(`#side-screen-list [data-step="${key}"]`);
      if (item) item.parentElement.appendChild(item);
    });
    Object.entries(saved.screenNames || {}).forEach(([key, value]) => {
      const title = document.querySelector(`#cp-${key} .cp-page-title`);
      if (title) applyScreenName(key, value, SCREEN_DEFS[key]?.label || value, title);
    });
    syncScreenOrder();
  }

  return {
    track, screenState, getScreenState: (key) => screenState[key] !== false,
    refreshScreenNavigation: () => { initScreenReorder(); initScreenRenaming(); syncScreenOrder(); },
    renameAppScreen: (key, value) => {
      const title = document.querySelector(`#cp-${key} .cp-page-title`);
      if (title) applyScreenName(key, value, SCREEN_DEFS[key]?.label || value, title);
    },
    applyScreenVisibility, exportProductExperience, importProductExperience,
  };
}
