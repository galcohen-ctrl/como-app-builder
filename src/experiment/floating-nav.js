// Floating "liquid glass" bottom navigation for the phone preview.
// Self-contained: styles live in floating-nav.css, and both are loaded by one
// import line in src/App.jsx (this file pulls in the CSS). Remove that line to
// restore the classic bar.
//
// - Editor: toggles body.nav-glass (default on). ?nav=classic or ?nav=glass in the
//   URL overrides the saved choice for that visit. ?navshrink=1 turns on the
//   optional "icons only while scrolling" behaviour.
// - Adds "Navigation style: Classic / Floating glass" to Branding > Advanced Branding.
// - Review gallery iframes: mirrors the editor's choice onto <html> (their body
//   class is rewritten on every update) and keeps the sliding pill measured.

import './floating-nav.css';

const STYLE_KEY = 'como.navStyle';
const SHRINK_KEY = 'como.navShrink';
const GLASS = 'nav-glass';
const SHRINK = 'nav-glass-shrink';
const DARK_INK = '#1d1d28';

const params = new URLSearchParams(location.search);
const inReviewFrame = params.has('review-screen') && window.parent !== window;
// The editor carries the class on <body>; review iframes carry it on <html>.
const host = () => (inReviewFrame ? document.documentElement : document.body);

function storageGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); } catch { /* private window: session only */ }
}

const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');

// Everything this module attaches, so a hot reload can detach it cleanly.
const cleanups = [];
function observe(Observer, callback, target, options) {
  const observer = new Observer(callback);
  observer.observe(target, options);
  cleanups.push(() => observer.disconnect());
  return observer;
}

/* ---------------- colour helpers ---------------- */

let probe;
function resolveColour(variable, fallback) {
  if (!document.body) return null;
  if (!probe || !probe.isConnected) {
    probe = document.createElement('i');
    probe.setAttribute('aria-hidden', 'true');
    probe.dataset.floatingNavProbe = '';
    probe.style.cssText = 'display:none!important';
    document.body.appendChild(probe);
  }
  probe.style.color = `var(${variable}, ${fallback})`;
  return parseColour(getComputedStyle(probe).color);
}

// A gradient or grain background isn't a colour, so a colour probe would fall back to the inherited text colour and read
// every gradient page as dark. Average the gradient's own colour stops instead (2026-11-26).
function pageColour() {
  const value = document.body ? getComputedStyle(document.body).getPropertyValue('--p-bg') : '';
  if (!/gradient|url\(/.test(value)) return null;
  const stops = [...value.matchAll(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/g)].map((m) => m.slice(1, 4).map(Number))
    .concat([...value.matchAll(/#([0-9a-f]{6})\b/gi)].map((m) => [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16))));
  if (!stops.length) return null;
  return [0, 1, 2].map((i) => Math.round(stops.reduce((sum, stop) => sum + stop[i], 0) / stops.length));
}

function parseColour(value) {
  if (!value) return null;
  let match = value.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/);
  if (match) return match.slice(1, 4).map(Number);
  match = value.match(/color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
  if (match) return match.slice(1, 4).map((part) => Math.round(Number(part) * 255));
  return null;
}

function luminance([r, g, b]) {
  const channel = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const toCss = ([r, g, b]) => `rgb(${r} ${g} ${b})`;

/* ---------------- liquid glass lens ----------------
   An SVG filter used as the capsule's backdrop-filter. A displacement map, drawn for the capsule's exact size, bends
   the content behind it near the rim like a curved lens; red, green and blue bend slightly differently for a faint
   colour fringe. Chromium only (other engines can't run SVG backdrop filters and keep the plain clear glass). */

const SVG_NS = 'http://www.w3.org/2000/svg';
const LENS_SCALE = 26;
const canRefract = /Chrome\//.test(navigator.userAgent)
  && !window.matchMedia?.('(prefers-reduced-transparency: reduce)').matches;

function ensureLensFilter() {
  let svg = document.getElementById('fn-liquid-svg');
  if (svg) return svg;
  svg = document.createElementNS(SVG_NS, 'svg');
  svg.id = 'fn-liquid-svg';
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  const channel = (scale, matrix, name) => `
    <feDisplacementMap in="SourceGraphic" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G" result="d${name}"/>
    <feColorMatrix in="d${name}" type="matrix" values="${matrix}" result="${name}"/>`;
  svg.innerHTML = `<filter id="fn-liquid" x="0" y="0" width="100" height="60" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
      <feImage id="fn-liquid-map" x="0" y="0" width="100" height="60" preserveAspectRatio="none" result="map"/>
      ${channel(LENS_SCALE, '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', 'r')}
      ${channel(LENS_SCALE * 0.96, '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0', 'g')}
      ${channel(LENS_SCALE * 0.92, '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0', 'b')}
      <feBlend in="r" in2="g" mode="screen" result="rg"/>
      <feBlend in="rg" in2="b" mode="screen"/>
    </filter>`;
  document.body.appendChild(svg);
  return svg;
}

// Capsule signed distance: how far inside the rim each pixel is, and which way the rim faces.
function lensMap(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext('2d');
  const image = context.createImageData(width, height);
  const radius = height / 2, cx = width / 2, cy = height / 2, straight = width / 2 - radius;
  // Only a thin band at the rim bends; the middle of the capsule stays perfectly clear.
  const edge = Math.max(8, height * 0.24);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      const px = Math.abs(dx) - straight;
      let nx = 0, ny = Math.sign(dy), inside;
      if (px > 0) {
        const length = Math.hypot(px, dy) || 1;
        inside = radius - length;
        nx = Math.sign(dx) * px / length; ny = dy / length;
      } else inside = radius - Math.abs(dy);
      const t = Math.min(1, Math.max(0, 1 - inside / edge));
      const strength = t * t;
      // Sample from further inside the glass near the rim (R = x shift, G = y shift, 128 = none).
      const i = (y * width + x) * 4;
      image.data[i] = 128 - nx * strength * 127;
      image.data[i + 1] = 128 - ny * strength * 127;
      image.data[i + 2] = 128;
      image.data[i + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

let lensSize = '';
function updateLens(nav) {
  if (!canRefract) { setAttr(nav, 'data-fn-liquid', null); return; }
  const width = nav.offsetWidth, height = nav.offsetHeight;
  if (!width || !height) return;
  const svg = ensureLensFilter();
  const size = `${width}x${height}`;
  if (size !== lensSize) {
    lensSize = size;
    const filter = svg.querySelector('#fn-liquid');
    const map = svg.querySelector('#fn-liquid-map');
    [filter, map].forEach((node) => { node.setAttribute('width', width); node.setAttribute('height', height); });
    map.setAttribute('href', lensMap(width, height));
  }
  setAttr(nav, 'data-fn-liquid', '');
}

/* ---------------- the capsule ---------------- */

function setAttr(el, name, value) {
  if (value == null) { if (el.hasAttribute(name)) el.removeAttribute(name); }
  else if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}
function setVar(el, name, value) {
  if (value == null) { if (el.style.getPropertyValue(name)) el.style.removeProperty(name); }
  else if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value);
}

function clearNav(nav) {
  ['data-fn-tone', 'data-fn-pill', 'data-fn-compact', 'data-fn-liquid'].forEach((name) => setAttr(nav, name, null));
  ['--fn-x', '--fn-w', '--fn-accent-text'].forEach((name) => setVar(nav, name, null));
}

function measure() {
  const nav = document.getElementById('bottom-nav');
  if (!nav) return;
  if (!host()?.classList.contains(GLASS)) { clearNav(nav); return; }

  // The glass is nearly clear, so what shows through is the page: light or dark glass follows the page colour.
  const bar = pageColour() || resolveColour('--p-bg', '#f4f4f7') || resolveColour('--p-nav-bg', '#ffffff') || [255, 255, 255];
  updateLens(nav);
  const dark = luminance(bar) < 0.22;
  setAttr(nav, 'data-fn-tone', dark ? 'dark' : 'light');

  // The active label sits on the glass: keep the brand colour, but nudge it
  // toward the text colour until it reaches 4.5:1 against the bar.
  const accent = resolveColour('--p-accent', '#6d28d9');
  const text = resolveColour('--p-text', dark ? '#ffffff' : DARK_INK) || (dark ? [255, 255, 255] : [29, 29, 40]);
  let accentText = null;
  if (accent && contrast(accent, bar) < 4.5) {
    for (let t = 0.1; t <= 1.001; t += 0.1) {
      const candidate = mix(accent, text, t);
      if (contrast(candidate, bar) >= 4.5 || t > 0.95) { accentText = toCss(candidate); break; }
    }
  }
  setVar(nav, '--fn-accent-text', accentText);

  // Sliding pill: offsets are layout values, so the scaled phone frame and RTL
  // (flex reverses, offsetLeft stays physical) both come out right.
  const active = [...nav.querySelectorAll('.nav-item.active')].find((item) => item.offsetWidth > 0);
  if (!nav.offsetWidth) return;
  if (!active) { setAttr(nav, 'data-fn-pill', 'none'); return; }
  setVar(nav, '--fn-x', `${active.offsetLeft}px`);
  setVar(nav, '--fn-w', `${active.offsetWidth}px`);
  setAttr(nav, 'data-fn-pill', '');
}

let queued = false;
function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; measure(); });
}

/* ---------------- optional: shrink while scrolling ---------------- */

let lastScroll = 0;
let settleTimer;
function onScroll(event) {
  const shell = event.target;
  if (!(shell instanceof Element) || shell.id !== 'app-shell') return;
  const nav = document.getElementById('bottom-nav');
  const enabled = host()?.classList.contains(GLASS) && host()?.classList.contains(SHRINK) && !reducedMotion?.matches;
  if (!nav || !enabled) { if (nav) setAttr(nav, 'data-fn-compact', null); return; }
  const top = shell.scrollTop;
  if (top > lastScroll + 4 && top > 40) setAttr(nav, 'data-fn-compact', '');
  else if (top < lastScroll - 4) setAttr(nav, 'data-fn-compact', null);
  lastScroll = top;
  clearTimeout(settleTimer);
  settleTimer = setTimeout(() => setAttr(nav, 'data-fn-compact', null), 260);
}

/* ---------------- editor: state + Branding control ---------------- */

function urlStyle() {
  const value = params.get('nav');
  if (value === 'classic') return 'classic';
  if (value === 'glass' || value === 'floating') return 'glass';
  return null;
}

const state = {
  style: urlStyle() || (storageGet(STYLE_KEY) === 'classic' ? 'classic' : 'glass'),
  shrink: params.get('navshrink') === '1' || storageGet(SHRINK_KEY) === 'true',
};

function syncReviewFrames() {
  document.querySelectorAll('iframe.review-phone-frame').forEach((frame) => {
    try { frame.contentWindow?.__comoFloatingNav?.sync(); } catch { /* not ready */ }
  });
}

function applyEditorState() {
  document.body.classList.toggle(GLASS, state.style === 'glass');
  document.body.classList.toggle(SHRINK, state.style === 'glass' && state.shrink);
  updateControls();
  schedule();
  syncReviewFrames();
}

function updateControls() {
  document.querySelectorAll('.fn-style-row').forEach((row) => {
    row.querySelectorAll('[data-fn-style]').forEach((button) => {
      const on = button.dataset.fnStyle === state.style;
      button.classList.toggle('active', on);
      button.setAttribute('aria-pressed', String(on));
    });
    const shrink = row.querySelector('.fn-shrink');
    if (shrink) {
      shrink.hidden = state.style !== 'glass';
      shrink.querySelector('input').checked = state.shrink;
    }
  });
}

function buildControl() {
  const row = document.createElement('div');
  row.className = 'fn-style-row';
  row.dataset.commentAnchor = 'branding-navigation-style';
  row.innerHTML = `
    <span class="fn-style-label" id="fn-style-label">Navigation style</span>
    <div class="cp-seg" role="group" aria-labelledby="fn-style-label">
      <button type="button" class="cp-seg-btn" data-fn-style="classic" aria-pressed="false">Classic</button>
      <button type="button" class="cp-seg-btn" data-fn-style="glass" aria-pressed="false">Floating glass</button>
    </div>
    <label class="fn-shrink"><input type="checkbox" data-fn-shrink /> Shrink to icons while scrolling</label>`;
  row.addEventListener('click', (event) => {
    const button = event.target.closest('[data-fn-style]');
    if (!button) return;
    state.style = button.dataset.fnStyle;
    storageSet(STYLE_KEY, state.style);
    applyEditorState();
  });
  row.querySelector('[data-fn-shrink]').addEventListener('change', (event) => {
    state.shrink = event.target.checked;
    storageSet(SHRINK_KEY, String(state.shrink));
    applyEditorState();
  });
  return row;
}

function injectControl() {
  document.querySelectorAll('.branding-tune-section .cp-body').forEach((body) => {
    if (body.querySelector(':scope > .fn-style-row')) return;
    body.appendChild(buildControl());
    updateControls();
  });
}

function initEditor() {
  applyEditorState();

  // Tab changes, reordering, hidden tabs, label renames.
  let observedNav = null;
  let navObserver;
  let resizeObserver;
  const watchNav = () => {
    const nav = document.getElementById('bottom-nav');
    if (!nav || nav === observedNav) return;
    navObserver?.disconnect();
    resizeObserver?.disconnect();
    observedNav = nav;
    navObserver = observe(MutationObserver, schedule, nav, { attributes: true, attributeFilter: ['class', 'hidden', 'style'], subtree: true, childList: true, characterData: true });
    resizeObserver = observe(ResizeObserver, schedule, nav);
    // A language switch flips dir on the phone screen without resizing the bar.
    const screen = nav.closest('.device-screen');
    if (screen) navObserver.observe(screen, { attributes: true, attributeFilter: ['dir', 'lang'] });
    schedule();
  };

  injectControl();
  watchNav();
  let domQueued = false;
  observe(MutationObserver, () => {
    if (domQueued) return;
    domQueued = true;
    requestAnimationFrame(() => { domQueued = false; injectControl(); watchNav(); });
  }, document.body, { childList: true, subtree: true });

  // Theme and accent changes land as inline --p-* properties on <body>.
  observe(MutationObserver, schedule, document.body, { attributes: true, attributeFilter: ['style', 'class', 'data-icon-style'] });

  // Web fonts can change label widths after first paint.
  document.fonts?.ready.then(schedule);
}

/* ---------------- review gallery iframe ---------------- */

function readParent() {
  try {
    const body = window.parent.document.body;
    return { glass: body.classList.contains(GLASS), shrink: body.classList.contains(SHRINK) };
  } catch {
    return { glass: urlStyle() !== 'classic', shrink: false };
  }
}

function initReviewFrame() {
  const sync = () => {
    const { glass, shrink } = readParent();
    document.documentElement.classList.toggle(GLASS, glass);
    document.documentElement.classList.toggle(SHRINK, glass && shrink);
    schedule();
  };
  window.__comoFloatingNav = { sync };
  sync();
  // Each update replaces the phone markup and rewrites the body class.
  const start = () => {
    observe(MutationObserver, schedule, document.body, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'dir'],
    });
    observe(ResizeObserver, schedule, document.body);
    schedule();
  };
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
}

/* ---------------- boot ---------------- */

document.addEventListener('scroll', onScroll, { capture: true, passive: true });

if (inReviewFrame) initReviewFrame();
else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initEditor, { once: true });
else initEditor();

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    document.removeEventListener('scroll', onScroll, { capture: true });
    cleanups.splice(0).forEach((cleanup) => cleanup());
    document.querySelectorAll('.fn-style-row').forEach((row) => row.remove());
    document.getElementById('fn-liquid-svg')?.remove();
  });
}
