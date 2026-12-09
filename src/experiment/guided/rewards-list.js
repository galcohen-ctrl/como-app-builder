// Rewards as a list card (Option A, Gal 2026-11-29): the SCREEN ADAPTER the list card engine renders.
// Vision stays the source of truth: the order of rows in #rw-widget-list is the order on the phone, the three
// Hub sections are switched with their own row toggles, and added sections are Vision's real Text / Promo cards /
// Image banner blocks. Hover previews never touch Vision: they only show something on the phone, and clearPreview()
// puts the phone back exactly as it was.
import { esc } from '../journey-copy.js';
import './rewards-list.css';

const PAGE = '#app-shell .app-page[data-page="rewards"]';
const BUILT_IN = {
  gifts: { name: 'My Gifts', what: 'Gifts ready to use. They come from Hub.', question: 'What should the My Gifts card say?' },
  points: { name: 'Point Shop', what: 'What Members can get with their points, from Hub.', question: 'What should the Point Shop card say?' },
  punch: { name: 'Punch Card', what: 'Stamps toward a free item, from Hub.', question: 'What should the Punch Card say?' },
};
const KINDS = {
  text: { name: 'Text', what: 'A heading and a few lines, like how your program works.', question: 'What should Members read here?' },
  promo: { name: 'Featured promotions', what: 'Swipeable cards with your offers and news.', question: 'Which offers or news should these cards show?' },
  image: { name: 'Image banner', what: 'One big photo with an optional tap action.', question: 'Which photo should Members see, and what happens when they tap it?' },
};
const NEW_KINDS = ['text', 'promo', 'image'];

const list = () => document.getElementById('rw-widget-list');
const stage = () => document.getElementById('rewards-stage');
const allRows = () => [...(list()?.children || [])].filter(row => row.matches('.cp-widget-row'));
const builtinOf = row => row.querySelector('[data-rw-key]')?.dataset.rwKey || null;
const keyOf = row => builtinOf(row) || row.dataset.rwBlock || null;
const toggleOf = row => row.querySelector(':scope > .toggle');
// Hub sections are on when their toggle is; added blocks have no toggle and are always on.
const isOn = row => { const toggle = toggleOf(row); return !toggle || toggle.classList.contains('on'); };
const rowOf = key => allRows().find(row => keyOf(row) === String(key)) || null;
const visibleRows = () => allRows().filter(isOn);
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const fire = (el, ...types) => types.forEach(type => el.dispatchEvent(new Event(type, { bubbles: true })));
// Attribute values in selectors below are Vision keys (gifts, 3, promo-cards-4); quote-escape them only.
const q = value => String(value).replace(/["\\]/g, '\\$&');
const detail = key => document.querySelector(`.cp-detail[data-detail="${q(key)}"]`);

// The phone element(s) a list row stands for (layoutRewardsStage's own lookup).
function phoneOf(row, st = stage()) {
  if (!st) return [];
  const key = builtinOf(row);
  if (key) return [...st.querySelectorAll(`[data-rw-tile="${key}"]`)];
  const id = row.dataset.rwBlock;
  const el = st.querySelector(`[data-widget="rw-block-${q(id)}"]`) || st.querySelector(`.promo-cards-widget[data-widget="${q(id)}"]`);
  return el ? [el] : [];
}

/* ---------------------------------------------------------------- preview (phone only) */

// One phone, so one preview at a time across adapter instances.
let pv = null;
let guard = null;

// Phone-only samples of the three new kinds: the same markup Vision renders for a fresh block, with its starting copy.
function sampleFor(kind) {
  const el = document.createElement('div');
  if (kind === 'text') {
    el.className = 'rw-block rw-block-text';
    el.innerHTML = '<div class="rw-block-h">How your loyalty works</div><div class="rw-block-p">Earn a point for every visit. Collect 10 and your next coffee is on us.</div>';
  } else if (kind === 'image') {
    el.className = 'rw-block rw-block-image';
    el.innerHTML = '<div class="rw-block-banner-wrap" data-hb-layout="wide"><div class="rw-block-banner"><span class="rw-block-banner-ph">🖼 Image banner</span></div></div>';
  } else {
    el.className = 'promo-cards-widget';
    Object.assign(el.dataset, { pcDisplay: 'carousel', pcImage: 'cover', pcCta: 'filled', pcCorners: 'rounded' });
    el.innerHTML = '<div class="pc-carousel-wrap"><div class="pc-card"><div class="pc-card-img beef"></div><div class="pc-card-body"><div class="pc-card-headline">New promo</div><div class="pc-card-desc">Describe this offer</div><button class="pc-card-btn" type="button" tabindex="-1">Learn more →</button></div></div></div><div class="pc-dots"></div>';
  }
  el.inert = true;
  el.setAttribute('aria-hidden', 'true');
  return el;
}

function scrollerOf(el) {
  const shell = document.getElementById('app-shell');
  for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
    const overflow = getComputedStyle(node).overflowY;
    if (/(auto|scroll)/.test(overflow) && node.scrollHeight > node.clientHeight) return node;
    if (node === shell) return shell;
  }
  return shell;
}
// Centre the preview in the phone's own scroller only (the editor around it doesn't move). The phone is scaled.
function centre(el, scroller) {
  if (!scroller) return;
  const box = el.getBoundingClientRect(), frame = scroller.getBoundingClientRect();
  const scale = frame.height / (scroller.offsetHeight || frame.height || 1) || 1;
  const delta = ((box.top + box.height / 2) - (frame.top + frame.height / 2)) / scale;
  scroller.scrollTo({ top: scroller.scrollTop + delta, behavior: reduceMotion() ? 'auto' : 'smooth' });
}

// Vision re-lays the stage (reorder, a block edit, a language switch) and re-hides switched-off slots; the preview
// stays last and visible until it is cleared.
function keepPreview() {
  if (!pv) return;
  const st = stage();
  if (!st) return;
  if (st.lastElementChild !== pv.el) st.appendChild(pv.el);
  if (pv.builtin && pv.el.classList.contains('hidden-slot')) pv.el.classList.remove('hidden-slot');
  if (!pv.el.classList.contains('jf-rw-preview')) pv.el.classList.add('jf-rw-preview');
}

function canonicalise(st) {
  const expected = allRows().flatMap(row => phoneOf(row, st));
  const actual = [...st.children].filter(el => expected.includes(el));
  if (expected.some((el, i) => actual[i] !== el)) window.layoutRewardsStage?.();
}

function clear({ keepView = false } = {}) {
  if (!pv) return null;
  const p = pv;
  pv = null;
  guard?.disconnect();
  guard = null;
  const st = stage();
  p.el.classList.remove('jf-rw-preview');
  p.el.removeAttribute('data-jf-rw-preview');
  if (p.builtin) {
    // Restore from the toggle, not a remembered flag (Vision's ghost does the same).
    const row = rowOf(p.key);
    p.el.classList.toggle('hidden-slot', row ? !isOn(row) : p.builtin.wasHidden);
    if (st) {
      if (p.builtin.next && p.builtin.next.parentNode === st) st.insertBefore(p.el, p.builtin.next);
      else if (!p.builtin.next) st.appendChild(p.el);
      canonicalise(st);
    }
  } else p.el.remove();
  if (keepView) return p;
  if (p.view.scroller) p.view.scroller.scrollTop = p.view.top;
  if (p.view.page && document.querySelector('#app-shell .app-page.active')?.dataset.page !== p.view.page) window.showPhonePage?.(p.view.page);
  return null;
}

function show(key) {
  key = String(key);
  // Moving from one option to the next keeps the phone's original view to restore at the very end.
  const previous = clear({ keepView: true });
  const st = stage();
  let el = null, builtin = null;
  if (st && key.startsWith('new:') && NEW_KINDS.includes(key.slice(4))) {
    el = sampleFor(key.slice(4));
    st.appendChild(el);
  } else if (st && BUILT_IN[key]) {
    const row = rowOf(key);
    el = row && !isOn(row) ? st.querySelector(`[data-rw-tile="${key}"]`) : null;
    if (el) {
      builtin = { next: el.nextSibling, wasHidden: el.classList.contains('hidden-slot') };
      st.appendChild(el);
      el.classList.remove('hidden-slot');
    }
  }
  const pageBefore = previous?.view.page ?? document.querySelector('#app-shell .app-page.active')?.dataset.page ?? null;
  if (!el) {
    if (previous) {
      if (previous.view.scroller) previous.view.scroller.scrollTop = previous.view.top;
      if (pageBefore && document.querySelector('#app-shell .app-page.active')?.dataset.page !== pageBefore) window.showPhonePage?.(pageBefore);
    }
    return null;
  }
  el.classList.add('jf-rw-preview');
  el.setAttribute('data-jf-rw-preview', key);
  if (pageBefore !== 'rewards') window.showPhonePage?.('rewards');
  const scroller = scrollerOf(el);
  pv = { key, el, builtin, view: previous?.view || { page: pageBefore, scroller, top: scroller?.scrollTop || 0 } };
  guard = new MutationObserver(keepPreview);
  guard.observe(st, { childList: true });
  guard.observe(el, { attributes: true, attributeFilter: ['class'] });
  requestAnimationFrame(() => { if (pv?.el === el) centre(el, scroller); });
  return el;
}

// Safety net for D2: Vision leaving the Rewards step (sidebar, Overview, Full editor…) never leaves a preview behind.
document.addEventListener('como:stepchange', event => { if (pv && event.detail?.step !== 'rewards') clear(); });

/* ---------------------------------------------------------------- "Start here" fields */

// Proxy fields bound both ways to Vision's real controls (same markup and approach as widget-setups.js).
// `loaded()` guards Vision's shared editors (one panel for all three Hub cards, one for every Image banner):
// a proxy only writes when Vision's panel holds this section.
function renderFields(id, specs, loaded) {
  const field = (f, i) => {
    const fid = `jf-rwl-${id}-${i}`;
    const el = loaded() ? f.find() : null;
    if (f.type === 'text') {
      const value = esc(el ? el.value : f.fallback?.() ?? '');
      return `<div class="ws-field ws-text"><label for="${fid}">${esc(f.label)}</label>${f.multiline
        ? `<textarea id="${fid}" rows="3" data-rwf-i="${i}" placeholder="${esc(f.placeholder || '')}">${value}</textarea>`
        : `<input id="${fid}" type="text" data-rwf-i="${i}" value="${value}" placeholder="${esc(f.placeholder || '')}">`}</div>`;
    }
    if (f.type === 'segment') {
      return `<div class="ws-field ws-segment${f.attr === 'data-rw-layout' ? ' jf-asks-layout' : ''}"><span id="${fid}-l">${esc(f.label)}</span><div class="ws-seg" role="group" aria-labelledby="${fid}-l">${f.options.map(([value, label]) => `<button type="button" aria-pressed="false" data-rwf-i="${i}" data-value="${esc(value)}">${esc(label)}</button>`).join('')}</div></div>`;
    }
    return `<div class="ws-field ws-media"><span>${esc(f.label)}</span><div class="ws-thumbs" data-rwf-thumbs="${i}"></div><button type="button" class="ws-media-btn" data-rwf-i="${i}">${esc(f.action || 'Upload a photo')}</button><input type="file" hidden data-rwf-file="${i}"></div>`;
  };
  return `<div class="ws-fields jf-rw-fields" data-rwf-key="${esc(id)}">${specs.map(field).join('')}</div>`;
}

function bindFields(host, specs, loaded) {
  const real = i => (loaded() ? specs[i].find() : null);
  const segmentValue = (f, el) => (el.tagName === 'SELECT' ? el.value : el.querySelector('.active')?.getAttribute(f.attr));
  function sync() {
    if (!loaded()) return;
    specs.forEach((f, i) => {
      const el = real(i);
      if (!el) return;
      if (f.type === 'text') {
        const proxy = host.querySelector(`[data-rwf-i="${i}"]`);
        if (proxy && document.activeElement !== proxy && proxy.value !== el.value) proxy.value = el.value;
      } else if (f.type === 'segment') {
        const current = segmentValue(f, el);
        host.querySelectorAll(`[data-rwf-i="${i}"]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === current)));
      } else {
        const box = host.querySelector(`[data-rwf-thumbs="${i}"]`);
        const html = (f.thumbs?.() || []).map(src => `<img src="${esc(src)}" alt="">`).join('');
        if (box && box.innerHTML !== html) box.innerHTML = html;
        const file = host.querySelector(`[data-rwf-file="${i}"]`);
        if (file && el.accept) file.accept = el.accept;
      }
    });
  }
  const onInput = event => {
    const proxy = event.target.closest?.('[data-rwf-i]');
    if (!proxy || proxy.tagName === 'BUTTON') return;
    const el = real(Number(proxy.dataset.rwfI));
    if (!el) return;
    el.value = proxy.value;
    fire(el, 'input', 'change');
  };
  const onClick = event => {
    const proxy = event.target.closest?.('button[data-rwf-i]');
    if (!proxy) return;
    const i = Number(proxy.dataset.rwfI), f = specs[i], el = real(i);
    if (!el) return;
    if (f.type === 'segment') {
      if (el.tagName === 'SELECT') { el.value = proxy.dataset.value; fire(el, 'input', 'change'); }
      else el.querySelector(`[${f.attr}="${q(proxy.dataset.value)}"]`)?.click();
    } else if (f.type === 'media') host.querySelector(`[data-rwf-file="${i}"]`)?.click();
    sync();
  };
  const onFile = event => {
    const input = event.target.closest?.('[data-rwf-file]');
    const el = input && real(Number(input.dataset.rwfFile));
    if (!el || !input.files?.length) return;
    el.files = input.files;
    fire(el, 'change');
  };
  // Vision marks the draft dirty after edits and announces panel changes; both are cues to re-read.
  const onOutside = event => { if (!host.isConnected) { unbind(); return; } if (!host.contains(event.target)) sync(); };
  const onCue = () => (host.isConnected ? sync() : unbind());
  host.addEventListener('input', onInput);
  host.addEventListener('click', onClick);
  host.addEventListener('change', onFile);
  document.addEventListener('input', onOutside, true);
  document.addEventListener('change', onOutside, true);
  document.addEventListener('como:draft-dirty', onCue);
  document.addEventListener('como:navchange', onCue);
  let bound = true;
  function unbind() {
    if (!bound) return;
    bound = false;
    host.removeEventListener('input', onInput);
    host.removeEventListener('click', onClick);
    host.removeEventListener('change', onFile);
    document.removeEventListener('input', onOutside, true);
    document.removeEventListener('change', onOutside, true);
    document.removeEventListener('como:draft-dirty', onCue);
    document.removeEventListener('como:navchange', onCue);
  }
  sync();
  return unbind;
}

function makePanel({ id, specs, loaded = () => true, open }) {
  return {
    open,
    fields: () => renderFields(id, specs, loaded),
    bind: host => {
      const container = host.matches?.('.jf-rw-fields') ? host : host.querySelector('.jf-rw-fields') || host;
      return bindFields(container, specs, loaded);
    },
  };
}

/* ---------------------------------------------------------------- the adapter */

export function createRewardsAdapter({ ctx, model }) {
  const markDirty = () => (ctx?.markDirty ? ctx.markDirty() : document.dispatchEvent(new CustomEvent('como:draft-dirty', { detail: { scope: 'content' } })));

  // The screen's own name (Gal, Nov 29): first in the list and the walk, not a section, so no number and no phone badge.
  // Vision renames the tab (renameAppScreen); the "✦ Rewards" heading on the phone follows the same name.
  const NAME_KEY = 'screen-name';
  const screenName = () => document.querySelector('#bottom-nav .nav-item[data-nav="rewards"] span')?.textContent.trim() || 'Rewards';
  function applyName(value) {
    const clean = String(value || '').trim() || 'Rewards';
    (ctx?.renameAppScreen || window.renameAppScreen)?.('rewards', clean);
    const heading = document.querySelector(`${PAGE} .p-section-hd`);
    const text = heading && [...heading.childNodes].reverse().find(node => node.nodeType === Node.TEXT_NODE);
    if (text) text.nodeValue = ` ${clean}`;
    markDirty();
  }
  const nameRow = () => ({ key: NAME_KEY, name: 'Screen name', what: `“${screenName()}” on the tab bar and at the top of the screen`, question: 'What should this screen be called?', pinned: true, unnumbered: true, locked: false, removable: false, editable: true });
  const namePanel = () => ({
    open: () => null,
    fields: () => `<div class="ws-fields"><div class="ws-field ws-text"><label for="jf-rw-name">Screen name</label><input id="jf-rw-name" type="text" maxlength="24" value="${esc(screenName())}" placeholder="Rewards"></div><p class="ws-note">Members see it on the tab bar and at the top of this screen.</p></div>`,
    bind(host) {
      const input = host.querySelector('#jf-rw-name');
      if (!input) return null;
      const onInput = () => applyName(input.value);
      input.addEventListener('input', onInput);
      return () => input.removeEventListener('input', onInput);
    },
  });

  function reorder(keys) {
    const L = list();
    if (!L) return;
    const wanted = [...new Set((keys || []).map(String))];
    const named = allRows().filter(row => wanted.includes(keyOf(row)));
    const ordered = wanted.map(key => named.find(row => keyOf(row) === key)).filter(Boolean);
    // Named rows fill their own slots in the new order; switched-off Hub rows keep their places.
    const slots = named.map(row => { const slot = document.createComment('slot'); row.replaceWith(slot); return slot; });
    ordered.forEach((row, i) => slots[i].replaceWith(row));
    window.layoutRewardsStage?.();
    if (pv) keepPreview();
    markDirty();
  }

  // Hub cards share one Vision editor; it holds this card when its title is the card's name (rwOpenEditor sets both).
  function tilePanel(key, row) {
    const name = ctx?.rwTiles?.[key]?.name;
    const loaded = () => !!name && document.getElementById('rw-edit-title')?.textContent === name;
    const phoneText = sel => () => document.querySelector(`#rewards-stage [data-rw-tile="${key}"] ${sel}`)?.textContent || '';
    return makePanel({
      id: key, loaded,
      specs: [
        ...(key === 'punch' ? [] : [{ type: 'segment', label: 'Layout', attr: 'data-rw-layout', options: [['carousel', 'Swipe row'], ['list', 'List']], find: () => document.getElementById('rw-edit-layout') }]),
        { type: 'text', label: 'Headline', find: () => document.getElementById('rw-edit-headline'), fallback: phoneText('.prog-title') },
        { type: 'text', label: 'Description', multiline: true, find: () => document.getElementById('rw-edit-desc'), fallback: phoneText('.prog-sub') },
      ],
      open: () => {
        // Vision's own path (rwOpenEditor); it refuses a card that is switched off.
        row.querySelector('[data-rw-key]')?.click();
        const node = detail('rw-tile');
        return loaded() && node?.closest('#l3-body') ? node : null;
      },
    });
  }

  // Vision edits a Text block in place in its list, so there's no panel: the "Start here" fields are the editor.
  function textPanel(id) {
    const inline = field => () => list()?.querySelector(`[data-rw-block="${q(id)}"] [data-inline="${field}"]`);
    return makePanel({
      id: `t${id}`,
      specs: [
        { type: 'text', label: 'Heading', placeholder: 'e.g. How our rewards work', find: inline('heading') },
        { type: 'text', label: 'Text', multiline: true, placeholder: 'e.g. Earn 1 point for every AED you spend.', find: inline('body') },
      ],
      open: () => null,
    });
  }

  // A Rewards promo row opens its own card list (L3); each card then opens in Vision's L4.
  function promoPanel(id, row) {
    const drillKey = row.querySelector('[data-drill]')?.dataset.drill || id;
    const drill = () => detail(drillKey);
    const idp = () => drill()?.querySelector('.pc-items-list')?.id.replace(/-items-list$/, '');
    return makePanel({
      id,
      specs: [
        { type: 'text', label: 'Section heading', placeholder: 'e.g. More from us', find: () => drill()?.querySelector('.pc-rw-heading-input') },
        { type: 'segment', label: 'Display', attr: 'data-value', options: [['carousel', 'Carousel'], ['stack', 'Stack'], ['grid', 'Grid']],
          find: () => (idp() ? drill()?.querySelector(`[data-bind-radio="${idp()}-display"]`)?.parentElement : null) },
      ],
      open: () => {
        if (window.openWidgetRowConfig) window.openWidgetRowConfig(row);
        else row.querySelector('[data-drill]')?.click();
        const node = drill();
        return node?.closest('#l3-body') ? node : null;
      },
    });
  }

  // Every Image banner shares Vision's one block editor; it holds this banner while its row is the active one.
  function imagePanel(id, row) {
    const drill = () => detail('rw-block');
    const loaded = () => row.isConnected && row.classList.contains('l3-active');
    return makePanel({
      id: `i${id}`, loaded,
      specs: [
        { type: 'media', label: 'Image', find: () => document.getElementById('rw-block-image-file'),
          thumbs: () => { const img = document.getElementById('rw-block-image-preview'); return img && img.style.display !== 'none' && img.getAttribute('src') ? [img.src] : []; } },
        { type: 'text', label: 'Heading', placeholder: 'Optional', find: () => document.getElementById('rw-block-heading') },
        { type: 'segment', label: 'Tap action', options: [['none', 'Nothing'], ['menu', 'Open menu'], ['gifts', 'Open My Gifts']], find: () => document.getElementById('rw-block-tap-action') },
      ],
      open: () => {
        row.querySelector('.rw-row-head')?.click();
        const node = drill();
        return loaded() && node?.closest('#l3-body') ? node : null;
      },
    });
  }

  function panel(key) {
    if (key === NAME_KEY) return namePanel();
    const row = rowOf(key);
    if (!row || !isOn(row)) return null;
    const builtin = builtinOf(row);
    if (builtin) return BUILT_IN[builtin] ? tilePanel(builtin, row) : null;
    const id = row.dataset.rwBlock, type = row.dataset.rwBlockType;
    if (type === 'text') return textPanel(id);
    if (type === 'promo') return promoPanel(id, row);
    if (type === 'image') return imagePanel(id, row);
    return null;
  }

  function rows() { return [nameRow(), ...sectionRows()]; }
  function sectionRows() {
    const visible = visibleRows();
    const total = {}, seen = {};
    visible.forEach(row => { if (!builtinOf(row)) total[row.dataset.rwBlockType] = (total[row.dataset.rwBlockType] || 0) + 1; });
    return visible.map(row => {
      const key = keyOf(row), builtin = builtinOf(row);
      const base = { key, pinned: false, locked: false, removable: true };
      if (builtin) {
        const info = BUILT_IN[builtin] || { name: row.querySelector('.w-name')?.textContent.trim() || 'Section', what: '', question: '' };
        return { ...base, kind: builtin, name: info.name, what: info.what, question: info.question, editable: panel(key) !== null };
      }
      const type = row.dataset.rwBlockType;
      const info = KINDS[type] || { name: row.querySelector('.w-name')?.textContent.trim() || 'Section', what: '', question: '' };
      seen[type] = (seen[type] || 0) + 1;
      return { ...base, kind: type, name: total[type] > 1 ? `${info.name} ${seen[type]}` : info.name, what: info.what, question: info.question, editable: panel(key) !== null };
    });
  }

  function addable() {
    const off = allRows().filter(row => BUILT_IN[builtinOf(row)] && !isOn(row)).map(row => {
      const key = builtinOf(row);
      return { key, name: BUILT_IN[key].name, what: BUILT_IN[key].what, group: 'In your app', locked: false };
    });
    return [...off, ...NEW_KINDS.map(kind => ({ key: `new:${kind}`, name: KINDS[kind].name, what: KINDS[kind].what, group: 'New section', locked: false, repeatable: true }))];
  }

  function commit(key) {
    key = String(key);
    clear();
    const before = visibleRows().map(keyOf);
    if (BUILT_IN[key]) {
      const row = rowOf(key);
      if (!row) return null;
      if (isOn(row)) return key;
      toggleOf(row)?.click();
      if (!isOn(row)) return null;
      reorder([...before, key]);
      return key;
    }
    const kind = key.startsWith('new:') ? key.slice(4) : null;
    if (!NEW_KINDS.includes(kind)) return null;
    const existing = new Set(allRows().map(row => row.dataset.rwBlock).filter(Boolean));
    const focus = document.activeElement;
    // Vision's own Add Section.
    document.querySelector(`#rw-add-block-menu [data-rw-add="${kind}"]`)?.click();
    const row = allRows().find(item => item.dataset.rwBlock && !existing.has(item.dataset.rwBlock));
    // Vision opens Promo cards and Image banner in its third panel and puts Text in inline edit mode; the list card
    // opens its own panel next, so undo both.
    if (kind !== 'text') { window.closeL4Panel?.(); window.closeL3Panel?.(); }
    row?.classList.remove('editing');
    if (focus?.isConnected && document.activeElement !== focus && list()?.contains(document.activeElement)) focus.focus?.({ preventScroll: true });
    if (!row) return null;
    const realKey = row.dataset.rwBlock;
    reorder([...before, realKey]);
    return realKey;
  }

  function remove(realKey) {
    const key = String(realKey);
    if (pv?.key === key) clear();
    const row = rowOf(key);
    if (!row) return;
    if (BUILT_IN[builtinOf(row)]) {
      // A Hub section is only switched off: it goes back to "In your app".
      if (isOn(row)) toggleOf(row)?.click();
      return;
    }
    // An Image banner's shared editor would otherwise stay open on a deleted block.
    if (row.classList.contains('l3-active')) { window.closeL4Panel?.(); window.closeL3Panel?.(); }
    row.querySelector('.w-del-icon')?.click();
    // The list card says "<name> removed." itself.
    document.getElementById('toast-hint')?.classList.remove('show');
  }

  function valid() {
    const current = sectionRows();
    if (!current.length) return { ok: false, message: 'Rewards is empty. Add at least one section so Members have something to see.' };
    const emptyText = current.find(row => {
      const block = list()?.querySelector(`[data-rw-block="${q(row.key)}"][data-rw-block-type="text"]`);
      return block && ![...block.querySelectorAll('[data-inline]')].some(input => input.value.trim());
    });
    if (emptyText) return { ok: false, key: emptyText.key, message: `${emptyText.name} is empty. Write a heading or a few lines, or remove it.` };
    if (model?.valid && !model.valid('rewards')) return { ok: false, key: current[0].key, message: model.reason?.('rewards') || 'Finish your Rewards sections.' };
    return { ok: true };
  }

  return {
    screen: 'rewards',
    get noun() { return screenName(); },
    get title() { return `These are your ${screenName()}`; },
    intro: 'Members see these sections from top to bottom. Your Gifts, Point Shop and Punch Card come from Hub.',
    rows,
    target(key) {
      key = String(key);
      if (key === NAME_KEY) return `${PAGE} .p-section-hd`;
      if (key.startsWith('new:')) return `${PAGE} [data-jf-rw-preview="${q(key)}"]`;
      if (BUILT_IN[key]) return `${PAGE} [data-slot-name="rewards-${key}"]`;
      if (/^promo-cards-\d+$/.test(key)) return `${PAGE} [data-widget="${key}"]`;
      return `${PAGE} [data-widget="rw-block-${q(key)}"]`;
    },
    reorder,
    addable,
    lockNote: () => null,
    preview: key => show(key),
    clearPreview: () => { clear(); },
    previewKey: () => pv?.key ?? null,
    commit,
    remove,
    panel,
    valid,
    // The guided walk (Gal, Nov 30): the screen's name, and a Hub section shown or hidden in place (it keeps its spot).
    screenName,
    rename: applyName,
    show(key, on) {
      const row = rowOf(key);
      if (!row || !BUILT_IN[builtinOf(row)]) return false;
      if (isOn(row) !== on) toggleOf(row)?.click();
      window.layoutRewardsStage?.();
      markDirty();
      return isOn(row) === on;
    },
    isOn: key => { const row = rowOf(key); return !!row && isOn(row); },
  };
}
