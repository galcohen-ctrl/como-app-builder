// Guided section panels (Home Option A, Gal 2026-11-29). The list card never leaves its column; a section's settings open in
// Vision's REAL third panel (L3) beside it, and a single item (a promo card, a reel, a Top Item) in Vision's REAL fourth panel
// (L4). Screen-agnostic: a screen adapter's panel object opens Vision's node; this module adds the header, the guided footer, L4's "Done · back to <section>", the Escape order, focus and the one-time pulse. Vision's node is
// never wrapped or cloned: our parts sit around it (header and footer in #l3-panel). Our own fields appear
// only when Vision has no panel for the section (a Rewards Text block, the screen's name).
import './section-panels.css';

const $ = (selector, root = document) => root.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const bodyHas = name => document.body.classList.contains(name);
// Only touch body classes that actually change: classList.add of a present class still notifies our own observer.
const setBody = (name, on) => { if (bodyHas(name) !== !!on) document.body.classList.toggle(name, !!on); };
const visible = el => !!el && el.isConnected && el.getClientRects().length > 0;
const CLOSE_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
// Item editors whose own back button closes only L4 (and resets Vision's "editing" index). Anything else closes through
// closeL4Panel, so an item editor that Vision would close together with L3 (Top Items' own back) never takes L3 with it.
const L4_BACK = '[id$="-card-back"], #mr-item-back';

let ctx = null;
let ready = false;
let cur = null;           // the open panel: { ...o, token, node, unbind }
let token = 0;
let l4Item = null;        // identity of the item open in L4: { list: <list id>, index }
const hosted = new Map(); // Vision nodes we moved into L3 ourselves -> where they came from
const pulse = { used: false, pending: null, el: null, timer: 0 };

let adjustingAtEscape = false;
export function initSectionPanels(options = {}) {
  ctx = options.ctx || ctx;
  if (ready) return;
  ready = true;
  // Window (not document) so every document-level handler, including the list engine's dropdown, sees Escape first.
  window.addEventListener('keydown', onKeydown);
  // Capture runs before Vision's photo adjust tool, which closes itself (and drops its body class) on the same Escape.
  window.addEventListener('keydown', event => { if (event.key === 'Escape') adjustingAtEscape = bodyHas('ia-adjusting'); }, true);
  document.addEventListener('click', onClick);
  document.addEventListener('click', rememberItem, true);
  document.addEventListener('keydown', onItemKey);
  const observer = new MutationObserver(sync);
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  const l3Body = document.getElementById('l3-body');
  if (l3Body) observer.observe(l3Body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
}

export function currentPanel() {
  return cur ? { key: cur.key, mode: cur.mode } : null;
}

// Opens (or swaps in place) the guided L3 for one section. o = { key, name, noun, panel, mode, index, total, nextName,
// onDone, onRemove, onNext, onBack, onClose }. index is 1-based (the phone number, or the walk position in walk mode).
export function openSectionPanel(o) {
  if (!o?.key || !o.panel || !document.getElementById('l3-body')) return false;
  if (!ready) initSectionPanels();
  if (refreshSame(o)) return true;
  const prev = cur;
  const swapping = !!prev && bodyHas('l3-open');
  const focusWas = document.activeElement?.closest?.('#l3-panel') ? document.activeElement.dataset?.jfSp || 'inside' : '';
  // Unbind the previous "Start here" fields before anything is bound again (A -> B -> A = one update per edit).
  if (prev) unbindFields(prev);
  clearPulse();
  if (prev?.key !== o.key) l4Item = null;
  const mine = { ...o, mode: ['edit', 'setup', 'walk', 'aside'].includes(o.mode) ? o.mode : 'edit', token: ++token, node: null, unbind: null };
  cur = mine;
  // Opening Vision's node can close L3 and L4 on the way (openDrill, openL3Panel); those closes are ours, not the merchant's.
  let node = null;
  if (bodyHas('l4-open')) closeL4Vision();
  try { node = mine.panel.open?.() || null; } catch (error) { console.error(error); }
  if (cur !== mine) return false; // the adapter re-entered openSectionPanel; the newer call wins
  if (node && (!node.isConnected || !node.classList?.contains('cp-detail'))) node = null;
  const l3Body = document.getElementById('l3-body');
  if (node) {
    if (node.parentElement !== l3Body || !node.classList.contains('show') || !bodyHas('l3-open')) {
      // A level-2 drill (Vision opened it in the config list): host the same node in L3, and put it back on close.
      if (node.parentElement !== l3Body && !hosted.has(node)) hosted.set(node, { parent: node.parentElement, next: node.nextSibling });
      window.openL3Panel?.(node);
    }
  } else {
    // Nothing to host (e.g. a Rewards Text block): the L3 shell with only our fields.
    if (bodyHas('l4-open')) window.closeL4Panel?.();
    l3Body.querySelectorAll(':scope > .cp-detail.show').forEach(d => d.classList.remove('show'));
    setBody('l3-open', true);
    document.dispatchEvent(new CustomEvent('como:navchange'));
  }
  mine.node = node;
  for (const [moved, origin] of hosted) if (moved !== node) restoreNode(moved, origin);
  unhideOrphanMasters();
  renderChrome(mine);
  const host = document.getElementById('jf-sp-fields');
  if (host && host.innerHTML.trim()) {
    try { mine.unbind = mine.panel.bind?.(host) || null; } catch (error) { console.error(error); }
  }
  setBody('jf-sp-open', true);
  setBody('jf-sp-shell', !node);
  enhanceRows();
  if (swapping && prev.key !== o.key) swapCue();
  placeFocus(mine, { swapping, sameKey: prev?.key === o.key, focusWas });
  applyPulse();
  sync();
  return true;
}

// The same section asked again while it's open (e.g. a re-render): refresh the header, footer and callbacks only. Re-opening
// Vision's node or re-binding "Start here" would drop the merchant's focus mid-typing.
function refreshSame(o) {
  if (!cur || cur.key !== o.key || !bodyHas('l3-open')) return false;
  if (cur.node ? !(cur.node.isConnected && cur.node.classList.contains('show')) : document.querySelector('#l3-body > .cp-detail.show')) return false;
  Object.assign(cur, o, { mode: ['edit', 'setup', 'walk', 'aside'].includes(o.mode) ? o.mode : 'edit', panel: cur.panel, node: cur.node, unbind: cur.unbind, token: cur.token });
  const set = (id, text) => { const el = document.getElementById(id); if (el && el.textContent !== text) el.textContent = text; };
  set('jf-sp-line', headLine(cur));
  set('jf-l3-title', cur.name);
  document.getElementById('jf-sp-close')?.setAttribute('aria-label', `Close ${cur.name} settings`);
  const foot = document.getElementById('jf-sp-foot'), html = footHTML(cur);
  if (foot && foot.dataset.html !== html) {
    const focused = document.activeElement?.closest?.('#jf-sp-foot')?.dataset.jfSp;
    foot.innerHTML = html;
    foot.dataset.html = html;
    if (focused) foot.querySelector(`[data-jf-sp="${focused}"]`)?.focus({ preventScroll: true });
  }
  if (bodyHas('l4-open')) ensureL4Chrome();
  return true;
}

// Silent: never calls onClose. L4, then L3; unbinds; removes everything this module added and puts moved Vision nodes back.
export function closeSectionPanels() {
  teardown({ closeVision: true });
}

// Once per session: a soft ring that pulses twice on the control leading deeper (first item row, else first drill row).
export function pulseOnce(key) {
  if (pulse.used || !key) return;
  pulse.used = true;
  pulse.pending = key;
  applyPulse();
}

// ---------- Chrome ----------
function headLine(o) {
  if (o.line) return o.line;
  if (o.mode === 'walk') return `Checking ${o.index} of ${o.total}`;
  if (o.mode === 'aside') return `${o.noun} · more settings`;
  if (!o.index) return o.noun;
  return `${o.noun} · section ${o.index}${o.mode === 'setup' ? ' · new' : ''}`;
}
function footHTML(o) {
  const primary = (sp, label, id) => `<button type="button" class="br-button br-primary jf-sp-primary" data-jf-sp="${sp}" id="${id}">${esc(label)}</button>`;
  // Opened from a guided question (Gal, Nov 30): the card's Next is the one blue button, so Done here is quiet.
  if (o.mode === 'aside') return `<span></span><button type="button" class="br-button jf-sp-quiet" data-jf-sp="done" id="jf-sp-done">Done</button>`;
  if (o.mode === 'setup') return `<button type="button" class="jf-sp-link jf-sp-danger" data-jf-sp="remove" id="jf-sp-remove">Remove it</button>${primary('done', o.doneLabel || `Done · back to ${o.noun}`, 'jf-sp-done')}`;
  if (o.mode === 'walk') {
    const last = !o.nextName || o.index >= o.total;
    return `<button type="button" class="jf-sp-back" data-jf-sp="back" id="jf-sp-back">Back</button>${primary('next', o.nextLabel || (last ? `Looks good · ${o.noun} done` : `Next: ${o.nextName} →`), 'jf-sp-next')}`;
  }
  return primary('done', o.doneLabel || 'Done', 'jf-sp-done');
}
function renderChrome(o) {
  const panel = document.getElementById('l3-panel'), l3Body = document.getElementById('l3-body');
  let head = document.getElementById('jf-sp-head');
  if (!head) { head = Object.assign(document.createElement('div'), { id: 'jf-sp-head', className: 'jf-sp-head' }); }
  if (panel.firstElementChild !== head) panel.prepend(head);
  head.innerHTML = `<button type="button" class="jf-sp-x" data-jf-sp="close" id="jf-sp-close" aria-label="Close ${esc(o.name)} settings">${CLOSE_ICON}</button>
    <div class="jf-sp-titles"><small class="jf-sp-line" id="jf-sp-line">${esc(headLine(o))}</small><h2 class="jf-sp-title" id="jf-l3-title" tabindex="-1">${esc(o.name)}</h2></div>`;
  // Vision's own panel is the whole editor (Gal, Nov 29: no "Start here" / "More settings" copies on top of it). Our fields
  // show only when Vision has no panel for the section (a Rewards Text block, the screen's name).
  let start = document.getElementById('jf-sp-start');
  if (!start) start = Object.assign(document.createElement('section'), { id: 'jf-sp-start', className: 'jf-sp-start' });
  start.setAttribute('aria-label', `${o.name} settings`);
  let fields = '';
  // withEditor (More's pages, Gal Nov 29): one panel, the tile's fields on top and Vision's page editor below.
  if (!o.node || o.panel.withEditor) try { fields = String(o.panel.fields?.() || ''); } catch (error) { console.error(error); }
  // A fresh host each time, so nothing bound to the previous section's fields can reach this one.
  start.innerHTML = `<div class="jf-sp-fields" id="jf-sp-fields">${fields}</div>`;
  start.hidden = !fields.trim();
  document.getElementById('jf-sp-more')?.remove();
  if (l3Body.firstElementChild !== start) l3Body.prepend(start);
  let foot = document.getElementById('jf-sp-foot');
  if (!foot) foot = Object.assign(document.createElement('div'), { id: 'jf-sp-foot', className: 'jf-sp-foot' });
  if (panel.lastElementChild !== foot) panel.append(foot);
  foot.innerHTML = foot.dataset.html = footHTML(o);
  l3Body.scrollTop = 0;
}
function removeChrome() {
  ['jf-sp-head', 'jf-sp-start', 'jf-sp-more', 'jf-sp-foot', 'jf-sp-l4line', 'jf-sp-l4foot'].forEach(id => document.getElementById(id)?.remove());
  ['jf-sp-open', 'jf-sp-l4', 'jf-sp-shell'].forEach(name => setBody(name, false));
  markItem(false);
  const l3Body = document.getElementById('l3-body');
  if (l3Body?.classList.contains('jf-sp-swap')) l3Body.classList.remove('jf-sp-swap');
}
// The item open in L4 (a reel, a promo card, a dish) stays marked in L3's list (Gal, Dec 1: the reel wasn't). Changes
// only what differs, because the panel observer watches classes and would otherwise call this again and again.
function markItem(on) {
  const list = on && l4Item?.list && document.getElementById(l4Item.list);
  const rows = list ? [...list.children].filter(r => r.classList.contains('pc-item')) : [];
  const row = rows.length ? rows[Math.min(l4Item.index, rows.length - 1)] : null;
  document.querySelectorAll('.pc-items-list > .pc-item.jf-l4-on').forEach(r => { if (r !== row) { r.classList.remove('jf-l4-on'); r.removeAttribute('aria-current'); } });
  if (row && !row.classList.contains('jf-l4-on')) { row.classList.add('jf-l4-on'); row.setAttribute('aria-current', 'true'); }
}
function swapCue() {
  const l3Body = document.getElementById('l3-body');
  if (reduceMotion() || !l3Body) return;
  l3Body.classList.remove('jf-sp-swap');
  void l3Body.offsetWidth;
  l3Body.classList.add('jf-sp-swap');
  l3Body.addEventListener('animationend', () => l3Body.classList.remove('jf-sp-swap'), { once: true });
}
function announce(text) {
  let live = document.getElementById('jf-sp-live');
  if (!live) { live = Object.assign(document.createElement('div'), { id: 'jf-sp-live', className: 'jf-sp-sr' }); live.setAttribute('aria-live', 'polite'); document.body.append(live); }
  live.textContent = '';
  requestAnimationFrame(() => { live.textContent = text; });
}
function placeFocus(o, { swapping, sameKey, focusWas }) {
  // Walking with Next/Back keeps focus on that button (as in the mock-up) and announces the new section instead.
  if (swapping && !sameKey && o.mode === 'walk' && ['next', 'back'].includes(focusWas)) {
    const button = document.querySelector(`#jf-sp-foot [data-jf-sp="${focusWas}"]`);
    if (button) { button.focus({ preventScroll: true }); announce(`${o.name}. ${headLine(o)}.`); return; }
  }
  if (swapping && sameKey && focusWas && focusWas !== 'close' && document.activeElement?.closest?.('#l3-panel')) return;
  document.getElementById('jf-l3-title')?.focus({ preventScroll: true });
}

// ---------- L4 ----------
// L4 gets a context line on top ("Featured promotions · 2 of 3", since below 1180px L4 replaces L3) and the guided footer.
function ensureL4Chrome() {
  const panel = document.getElementById('l4-panel'), l4Body = document.getElementById('l4-body');
  if (!panel || !l4Body || !cur) return;
  let line = document.getElementById('jf-sp-l4line');
  if (!line) line = Object.assign(document.createElement('p'), { id: 'jf-sp-l4line', className: 'jf-sp-line jf-sp-l4line' });
  if (l4Body.firstElementChild !== line) l4Body.prepend(line);
  const list = l4Item?.list && document.getElementById(l4Item.list);
  const count = list ? [...list.children].filter(r => r.classList.contains('pc-item')).length : 0;
  const text = count ? `${cur.name} · ${Math.min(l4Item.index, count - 1) + 1} of ${count}` : cur.name;
  if (line.textContent !== text) line.textContent = text;
  let foot = document.getElementById('jf-sp-l4foot');
  if (!foot) foot = Object.assign(document.createElement('div'), { id: 'jf-sp-l4foot', className: 'jf-sp-foot jf-sp-l4foot' });
  if (panel.lastElementChild !== foot) panel.append(foot);
  const label = `Done · back to ${cur.name}`;
  if (foot.dataset.label !== label) {
    foot.dataset.label = label;
    foot.innerHTML = `<button type="button" class="br-button br-primary jf-sp-primary" data-jf-sp="l4-done" id="jf-sp-l4-done">${esc(label)}</button>`;
  }
}
function removeL4Chrome() {
  document.getElementById('jf-sp-l4line')?.remove();
  document.getElementById('jf-sp-l4foot')?.remove();
}
function closeL4Vision() {
  const back = $('#l4-body > .cp-detail.show')?.querySelector(`:scope > .cp-detail-header ${L4_BACK}`);
  if (back) back.click();
  if (bodyHas('l4-open')) window.closeL4Panel?.();
}
function closeL4({ focus }) {
  closeL4Vision();
  setBody('jf-sp-l4', false);
  removeL4Chrome();
  markItem(false);
  if (focus) focusItem();
}
// Remembers WHICH item opened L4 (list + position), so focus returns to it even after Vision re-renders the list.
function rememberItem(event) {
  if (!cur || !event.target.closest?.('#l3-body')) return;
  const row = event.target.closest('.pc-items-list > .pc-item');
  if (row && !event.target.closest('.pc-vis, .pc-del, .handle')) {
    const list = row.parentElement;
    l4Item = { list: list.id, index: [...list.children].filter(r => r.classList.contains('pc-item')).indexOf(row) };
    queueMicrotask(sync); // after Vision opened (or re-filled) L4 for this item
    return;
  }
  const add = event.target.closest('.pc-add-btn:not(.cp-preview-btn)');
  const list = add?.parentElement?.querySelector('.pc-items-list');
  if (list?.id) { l4Item = { list: list.id, index: Infinity }; queueMicrotask(sync); }
}
function focusItem() {
  enhanceRows();
  let target = null;
  const list = l4Item?.list && document.getElementById(l4Item.list);
  if (list) {
    const rows = [...list.children].filter(r => r.classList.contains('pc-item'));
    const row = rows[Math.min(l4Item.index, rows.length - 1)];
    target = row?.querySelector('[data-jf-sp-item]') || list.parentElement?.querySelector('.pc-add-btn:not(.cp-preview-btn)');
  }
  if (!visible(target)) target = document.getElementById('jf-l3-title');
  target?.focus({ preventScroll: true });
  target?.scrollIntoView?.({ block: 'nearest' });
}
// Vision's item rows are click-only divs; inside the guided panel their name becomes a keyboard button (Enter / Space).
function enhanceRows() {
  if (!cur) return;
  document.querySelectorAll('#l3-body .pc-items-list > .pc-item > .pc-item-name:not([data-jf-sp-item])').forEach(name => {
    name.dataset.jfSpItem = '';
    name.tabIndex = 0;
    name.setAttribute('role', 'button');
  });
}
function unenhanceRows() {
  document.querySelectorAll('[data-jf-sp-item]').forEach(name => {
    delete name.dataset.jfSpItem;
    name.removeAttribute('tabindex');
    name.removeAttribute('role');
  });
}
function onItemKey(event) {
  if (!['Enter', ' '].includes(event.key) || !event.target.matches?.('[data-jf-sp-item]')) return;
  event.preventDefault();
  event.target.click();
}

// ---------- Events ----------
function onClick(event) {
  const button = event.target.closest?.('[data-jf-sp]');
  if (!button || !cur) return;
  const o = cur, action = button.dataset.jfSp;
  if (action === 'close') { userClose(); return; }
  if (action === 'l4-done') { closeL4({ focus: true }); return; }
  const callback = { done: o.onDone, remove: o.onRemove, next: o.onNext, back: o.onBack }[action];
  callback?.();
  // Done / Remove end the panel; if the engine neither swapped nor closed it, close it quietly.
  if (['done', 'remove'].includes(action) && cur && cur.token === o.token) closeSectionPanels();
}
function userClose() {
  const o = cur;
  if (!o) return;
  teardown({ closeVision: true });
  o.onClose?.('user');
}
function engineDropdownOpen() {
  return !!document.querySelector('#jf-qadd-list:not([hidden]), #jf-cl [role="listbox"]:not([hidden]), #jf-cl [role="menu"]:not([hidden])');
}
function onKeydown(event) {
  if (event.key !== 'Escape' || event.defaultPrevented || !cur) return;
  if (engineDropdownOpen()) return;
  // Vision's photo adjust tool closes itself on Escape without marking it handled.
  if (adjustingAtEscape || bodyHas('ia-adjusting')) return;
  // Something else owns Escape right now (a dialog, the orientation, the product tour).
  if (document.querySelector('#settings-modal.open, #jf-orient, .gf-tour-bubble')) return;
  // Vision pickers and phone sheets without an Escape of their own (the promo Grid size picker, the reels / QR sheets).
  const picker = document.querySelector('.grid-picker');
  if (picker) { event.preventDefault(); picker.remove(); return; }
  if (document.querySelector('.phone-modal.open')) {
    event.preventDefault();
    if (bodyHas('reels-open')) window.closeReelsModal?.();
    window.closeModal?.();
    return;
  }
  event.preventDefault();
  if (bodyHas('l4-open')) { closeL4({ focus: true }); return; }
  userClose();
}

// ---------- Programmatic changes (Vision closing or replacing panels) ----------
function sync() {
  const l3 = bodyHas('l3-open'), l4 = bodyHas('l4-open');
  if (!cur) {
    if (bodyHas('jf-sp-l4') || bodyHas('jf-sp-open')) removeChrome();
    return;
  }
  // Vision closed L3 itself (an instance created or removed, openDrill, its breadcrumb, …): tidy up quietly, no onClose.
  if (!l3) { stepBack(false); return; }
  // Vision deleted the section's own panel (an instance removed): nothing is left to show, so L3 closes too.
  if (cur.node && !cur.node.isConnected) { stepBack(true); return; }
  // Vision put another node in L3 (e.g. a just-created section opening its own panel): step back without closing it.
  if (cur.node ? !cur.node.classList.contains('show') : document.querySelector('#l3-body > .cp-detail.show')) { stepBack(false); return; }
  if (l4) {
    setBody('jf-sp-l4', true);
    ensureL4Chrome();
    markItem(true);
  } else if (bodyHas('jf-sp-l4') || document.getElementById('jf-sp-l4foot')) {
    setBody('jf-sp-l4', false);
    removeL4Chrome();
    markItem(false);
    // L4 closed from Vision's own ‹: focus would be lost in the hidden panel, so return it to the item.
    const active = document.activeElement;
    if (!active || active === document.body || active.closest?.('#l4-panel')) focusItem();
  }
  enhanceRows();
}
// Not onClose (that is the merchant's ✕ / Escape only): an event the list engine can listen to, to re-render its rows.
function stepBack(closeVision) {
  const key = cur?.key;
  teardown({ closeVision });
  document.dispatchEvent(new CustomEvent('jf:section-panel-closed', { detail: { key, reason: 'vision' } }));
}
function unbindFields(o) {
  const unbind = o.unbind;
  o.unbind = null;
  try { unbind?.(); } catch (error) { console.error(error); }
}
function teardown({ closeVision }) {
  const o = cur;
  cur = null;
  token++;
  if (o) unbindFields(o);
  clearPulse();
  pulse.pending = null;
  // Only panels we opened are ours to close; Vision's own L3 (e.g. Branding's "More settings") is left alone.
  if (closeVision && o) {
    if (bodyHas('l4-open')) closeL4Vision();
    if (bodyHas('l3-open')) window.closeL3Panel?.();
  }
  removeChrome();
  for (const [moved, origin] of hosted) restoreNode(moved, origin);
  unhideOrphanMasters();
  unenhanceRows();
  l4Item = null;
}
function restoreNode(node, origin) {
  hosted.delete(node);
  if (!node.isConnected || !origin.parent?.isConnected) return;
  node.classList.remove('show');
  origin.parent.insertBefore(node, origin.next?.parentNode === origin.parent ? origin.next : null);
}
// openDrill hides a page's list (.cp-master) while its drill shows at level 2. Once that drill sits in L3, the page would stay
// blank in Vision's own editor, so its list comes back (as journey-model's item-editor routing already does).
function unhideOrphanMasters() {
  document.querySelectorAll('#config-panel .cp-page').forEach(page => {
    const master = page.querySelector('.cp-master.hide');
    if (master && !page.querySelector('.cp-detail.show')) master.classList.remove('hide');
  });
}

// ---------- Pulse ----------
function pulseTarget(node) {
  if (!node) return null;
  const candidates = [
    node.querySelector('.pc-items-list > .pc-item'),
    node.querySelector('[data-drill], .cp-item'),
    node.querySelector('.cp-section > .cp-head-row'),
  ];
  return candidates.find(visible) || null;
}
function applyPulse() {
  if (!pulse.pending || !cur || cur.key !== pulse.pending) return;
  pulse.pending = null;
  const target = pulseTarget(cur.node);
  if (!target) return;
  const still = reduceMotion();
  target.classList.add('jf-sp-pulse');
  if (still) target.classList.add('jf-sp-pulse-static');
  pulse.el = target;
  pulse.timer = setTimeout(clearPulse, still ? 4000 : 2400);
}
function clearPulse() {
  clearTimeout(pulse.timer);
  pulse.el?.classList.remove('jf-sp-pulse', 'jf-sp-pulse-static');
  pulse.el = null;
}
