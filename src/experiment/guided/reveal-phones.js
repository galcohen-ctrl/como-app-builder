// Draft reveal: a row of LIVE mini phones, one per screen in the merchant's menu bar (Gal, 2026-11-26 mock-up, frame
// "ready"). It reuses the Review gallery's phones rather than screenshots or copied markup: each phone is the same
// `?review-screen=<key>` iframe (src/main.jsx -> initReviewPhone) fed the same phoneSnapshot() payload, so brand,
// Home sections, language and menu bar always match the current draft.
//
// mountRevealPhones(container, { ctx, screens, onChange }) is idempotent: call it again (e.g. on every journey render)
// and it updates labels/captions in place, adds/removes phones by key, and never reloads an iframe it already has.
// unmountRevealPhones(container) removes the phones and every listener/observer.
//
// screens: [{ key, label, caption?, change?, changeId?, page?, modal? }]
//   key      menu-bar key ('home', 'order', 'rewards', 'locations', 'qr', ...)
//   caption  one line under the name ("From “What brings Members”")
//   change   any truthy value shows a "Change" button; onChange(screen) receives the whole screen object
//   changeId optional DOM id for that button (lets existing checks keep stable ids such as #jf-compare)
//   page     phone page to show (default: key; SHEETS below map sheet tabs to the page they open over)
//   modal    phone sheet to open over the page (default: SHEETS[key])
import { phoneSnapshot } from '../../prototype/reviewGallery.js';

// Menu-bar tabs that open a sheet in the real app instead of a page (journey-model.show(): My QR opens over Home).
const SHEETS = { qr: { page: 'home', modal: 'qr' } };
const PHONE_W = 360;
const PHONE_H = 760;
const UPDATE_EVENTS = ['como:draft-dirty', 'como:screenstate', 'como:branding-changed', 'como:draft-restored'];
const mounts = new WeakMap();

function frameSrc(screen) {
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('review-screen', screen.page || SHEETS[screen.key]?.page || screen.key);
  const modal = screen.modal ?? SHEETS[screen.key]?.modal;
  if (modal) url.searchParams.set('review-modal', modal);
  return url.href;
}

// Look, don't touch (Gal, Nov 29): every phone scrolls and its carousels swipe, but taps do nothing, so a phone never
// changes page or opens a sheet. The frame is same-origin, so its own document swallows clicks and keys.
function lookOnly(frame) {
  const doc = frame.contentDocument;
  if (!doc?.head || doc.documentElement.hasAttribute('data-jf-look-only')) return;
  doc.documentElement.setAttribute('data-jf-look-only', '');
  const stop = event => { event.preventDefault(); event.stopImmediatePropagation(); };
  ['click', 'dblclick', 'auxclick', 'contextmenu', 'submit', 'keydown'].forEach(type => doc.addEventListener(type, stop, true));
  doc.addEventListener('mousedown', event => { if (event.target.closest?.('button, a, input, select, textarea, label, [onclick], [tabindex]')) event.preventDefault(); }, true);
  const style = doc.createElement('style');
  style.textContent = '*, *::before, *::after { cursor: default !important; } :focus, :focus-visible { outline: none !important; }';
  doc.head.append(style);
}

function create(container, ctx) {
  const entries = new Map();
  const mount = { ctx, onChange: null, payload: null, signature: null, scheduled: false, mountedAt: performance.now() };

  const send = (frame) => {
    if (mount.payload) frame.contentWindow?.postMessage({ type: 'como:review:update', payload: mount.payload }, location.origin);
  };

  function size() {
    entries.forEach(({ wrap, screen }) => {
      const scale = Math.min(wrap.clientWidth / PHONE_W, wrap.clientHeight / PHONE_H);
      if (!(scale > 0)) return;
      screen.style.width = `${PHONE_W * scale}px`;
      screen.style.height = `${PHONE_H * scale}px`;
      screen.style.setProperty('--review-scale', String(scale));
    });
  }

  function update() {
    mount.scheduled = false;
    if (!container.isConnected) { teardown(); return; }
    const next = phoneSnapshot(mount.ctx);
    const signature = JSON.stringify(next);
    if (signature === mount.signature) return;
    mount.signature = signature;
    mount.payload = next;
    entries.forEach((entry) => send(entry.frame));
  }

  function schedule() {
    if (mount.scheduled) return;
    mount.scheduled = true;
    requestAnimationFrame(update);
  }

  function onMessage(event) {
    if (event.origin !== location.origin || event.data?.type !== 'como:review:ready') return;
    const entry = [...entries.values()].find((item) => item.frame.contentWindow === event.source);
    if (entry) send(entry.frame);
  }

  function createEntry(item) {
    const article = document.createElement('article');
    article.className = 'reveal-phone';
    article.dataset.revealScreen = item.key;
    const wrap = document.createElement('div');
    wrap.className = 'reveal-phone-wrap';
    const screen = document.createElement('div');
    screen.className = 'reveal-phone-screen';
    screen.setAttribute('role', 'img');
    const frame = document.createElement('iframe');
    frame.className = 'review-phone-frame';
    frame.src = frameSrc(item);
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    frame.tabIndex = -1; // A preview, not a second editor: it scrolls, but it's never a tab stop.
    frame.addEventListener('load', () => { lookOnly(frame); send(frame); });
    screen.append(frame);
    wrap.append(screen);
    const name = document.createElement('b');
    name.className = 'reveal-phone-name';
    const caption = document.createElement('small');
    caption.className = 'reveal-phone-caption';
    const change = document.createElement('button');
    change.type = 'button';
    change.className = 'reveal-phone-change';
    change.textContent = 'Change';
    change.addEventListener('click', () => mount.onChange?.(entries.get(item.key).item));
    article.append(wrap, name, caption, change);
    container.append(article);
    return { article, wrap, screen, frame, name, caption, change, item, src: frame.src };
  }

  function setScreens(screens) {
    const keys = new Set(screens.map((item) => item.key));
    entries.forEach((entry, key) => { if (!keys.has(key)) { entry.article.remove(); entries.delete(key); } });
    screens.forEach((item, index) => {
      let entry = entries.get(item.key);
      if (entry && entry.src !== frameSrc(item)) { entry.article.remove(); entries.delete(item.key); entry = null; }
      if (!entry) { entry = createEntry(item); entries.set(item.key, entry); }
      entry.item = item;
      entry.article.style.order = String(index);
      entry.name.textContent = item.label;
      entry.caption.textContent = item.caption || '';
      entry.caption.hidden = !item.caption;
      entry.caption.title = item.caption || '';
      entry.screen.setAttribute('aria-label', `${item.label} screen, live preview`);
      entry.frame.title = `${item.label} live preview`;
      entry.change.hidden = !item.change;
      entry.change.setAttribute('aria-label', `Change ${item.label}`);
      if (item.changeId) entry.change.id = item.changeId; else entry.change.removeAttribute('id');
    });
    container.style.setProperty('--reveal-count', String(screens.length));
    schedule();
    requestAnimationFrame(size);
  }

  const mutations = new MutationObserver(schedule);
  mutations.observe(document.getElementById('device-frame'), { subtree: true, childList: true, characterData: true, attributes: true });
  mutations.observe(document.body, { attributes: true, attributeFilter: ['style', 'class', 'data-member-preview', 'data-icon-style'] });
  const resize = new ResizeObserver(size);
  resize.observe(container);
  UPDATE_EVENTS.forEach((name) => document.addEventListener(name, schedule));
  window.addEventListener('message', onMessage);

  function teardown() {
    mutations.disconnect();
    resize.disconnect();
    UPDATE_EVENTS.forEach((name) => document.removeEventListener(name, schedule));
    window.removeEventListener('message', onMessage);
    entries.forEach((entry) => entry.article.remove());
    entries.clear();
    container.classList.remove('reveal-phones');
    mounts.delete(container);
  }

  container.classList.add('reveal-phones');
  Object.assign(mount, {
    setScreens,
    teardown,
    refresh: schedule,
    // For checks and the lead: how many phones, and which have received their first payload.
    status: () => ({ phones: entries.size, ready: [...entries.values()].filter((entry) => entry.frame.contentDocument?.body?.dataset.reviewReady === 'true').length, msSinceMount: Math.round(performance.now() - mount.mountedAt) }),
  });
  return mount;
}

export function mountRevealPhones(container, { ctx, screens = [], onChange } = {}) {
  if (!container) return null;
  let mount = mounts.get(container);
  if (!mount) {
    if (!ctx) throw new Error('mountRevealPhones needs the prototype runtime (ctx) the first time');
    mount = create(container, ctx);
    mounts.set(container, mount);
  }
  if (ctx) mount.ctx = ctx;
  mount.onChange = onChange || null;
  mount.setScreens(screens);
  return { refresh: mount.refresh, status: mount.status, unmount: () => unmountRevealPhones(container) };
}

export function unmountRevealPhones(container) {
  mounts.get(container)?.teardown();
}
