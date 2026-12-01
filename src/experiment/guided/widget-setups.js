// "Finish your <section>" cards: a few proxy fields per Home section, each driving Vision's real control,
// so the phone changes exactly as if the merchant had used Vision's own panel.

const $ = (selector, root = document) => root.querySelector(selector);
const detail = key => $(`.cp-detail[data-detail="${key}"]`);
// Dynamic sections (promo / divider / image) are found through their row: toggle key -> row -> drill key.
const drillOf = instanceKey => $(`[data-widget-toggle="${instanceKey}"]`)?.closest('.cp-widget-row')?.querySelector('[data-drill]')?.dataset.drill || instanceKey;
const instanceDetail = instanceKey => detail(drillOf(instanceKey));
// A promo drill's id prefix ('pc', 'pcw', 'pc3'), read from its card list id.
const promoIdp = drillKey => detail(drillKey)?.querySelector('.pc-items-list')?.id.replace(/-items-list$/, '');
const promoInput = (drillKey, suffix) => { const idp = promoIdp(drillKey); return idp ? document.getElementById(idp + suffix) : null; };

// Per-item editors (promo cards, reels) edit "the open item". Clicking the first item's row picks it; we then close
// only the panels that click opened (a section panel the merchant already had open stays open).
function openFirstItem(listSelector) {
  const row = $(`${listSelector} .pc-item`);
  if (!row) return;
  const body = document.body.classList, hadL3 = body.contains('l3-open'), hadL4 = body.contains('l4-open');
  row.click();
  if (!hadL3) window.closeL3Panel?.(); else if (!hadL4) window.closeL4Panel?.();
}
const promoPrepare = instanceKey => { const idp = promoIdp(drillOf(instanceKey)); if (idp) openFirstItem(`#${idp}-items-list`); };

const promoCardFields = (drillKey, { button = true, action = false } = {}) => [
  { label: 'Headline', type: 'text', find: k => promoInput(drillKey(k), '-edit-headline') },
  { label: 'Description', type: 'text', multiline: true, find: k => promoInput(drillKey(k), '-edit-desc') },
  ...(action ? [{ label: 'Tap action', type: 'segment', find: k => promoInput(drillKey(k), '-edit-action'), options: [['none', 'Nothing'], ['menu', 'Open menu'], ['rewards', 'Open Rewards']] }] : []),
  ...(button ? [{ label: 'Button text', type: 'text', find: k => promoInput(drillKey(k), '-edit-btn-text') }] : []),
  { label: 'Image', type: 'media', find: k => promoInput(drillKey(k), '-edit-image-file'), thumbs: k => { const img = promoInput(drillKey(k), '-edit-image-preview'); return img?.style.display !== 'none' && img?.src ? [img.src] : []; } },
];
const social = ([network, label]) => ({ label, type: 'text', placeholder: `https://${network}.com/yourbusiness`, find: () => $(`.cp-detail[data-detail="social"] .cp-social-item[data-social="${network}"] .cp-social-link input`) });
const blockHeading = key => ({ label: 'Section heading', type: 'text', find: () => detail(key)?.querySelector('.jf-block-title') });
const reelThumbs = () => [...document.querySelectorAll('#reels-stack .reels-frame')].map(frame =>
  frame.querySelector('video')?.getAttribute('poster') || (frame.querySelector('.reels-image')?.style.backgroundImage.match(/url\("?(.*?)"?\)/) || [])[1] || '');

export const WIDGET_SETUPS = [
  { key: 'menu-reels', name: 'Menu reels', group: 'Show off your food', needsNative: false,
    blurb: 'Short videos of your dishes at the top of Home. Members tap to watch, then order.',
    note: 'The label shows on Home. The other fields edit your first reel, which Members see when they tap it.',
    prepare: () => openFirstItem('#mr-items-list'),
    fields: [
      // The Home chip is what Members see before they tap; the reel's own fields only show inside the reel (QA D7).
      { label: 'Label on Home', type: 'text', find: () => $('#mr-chip-label') },
      { label: 'Title', type: 'text', find: () => $('#mr-item-title-input') },
      { label: 'Subtitle', type: 'text', find: () => $('#mr-item-subtitle') },
      // One thumb per live reel ('' = no media yet). "Add" opens Vision's own reel editor (upload, poster, timing live there).
      { label: 'Reel media', type: 'media', action: 'Add reel', find: () => $('#mr-add-btn'), thumbs: reelThumbs },
      { label: 'CTA label', type: 'text', find: () => $('#mr-item-cta-label') },
    ] },
  { key: 'profile', name: 'Profile and loyalty', group: 'Rewards', needsNative: false,
    blurb: 'A greeting and the Member’s points balance at the top of Home.',
    fields: [
      // Greeting text is a contenteditable box in Vision (it can hold member variables like {firstName}).
      { label: 'Greeting text', type: 'text', find: () => $('.cp-detail[data-detail="profile"] [data-bind-text=".greet-row .hello"]') },
      { label: 'Progress style', type: 'segment', find: () => $('.cp-detail[data-detail="profile"] [data-bind-radio="loyalty-layout"]')?.parentElement, attr: 'data-value', options: [['ring', 'Ring'], ['bar', 'Bar'], ['minimal', 'Minimal']] },
      { label: '"Show QR code" button', type: 'toggle', find: () => $('.cp-detail[data-detail="profile"] [data-bind=".loyalty-card .lc-card-btn"]') },
    ] },
  { key: 'promo-cards', name: 'Featured promotions', group: 'Show off your food', needsNative: false,
    blurb: 'Swipeable cards for Deals and news, each with its own button.',
    note: 'These fields edit your first card.',
    prepare: promoPrepare,
    fields: promoCardFields(() => 'promo-cards') },
  { key: 'social', name: 'Social links', group: 'Show off your food', needsNative: false,
    blurb: 'Your Instagram, TikTok and Facebook in one row, so Members can follow you.',
    // Vision keeps these URLs for the live app; the preview phone shows the icons only.
    fields: [['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['facebook', 'Facebook']].map(social) },
  { key: 'promo-webview', name: 'Order online card', group: 'Ordering', needsNative: false,
    blurb: 'A big card that sends Members to your online ordering.',
    prepare: promoPrepare,
    fields: promoCardFields(() => 'promo-webview') },
  { key: 'order-again', name: 'Order Again', group: 'Ordering · needs in-app ordering', needsNative: true,
    blurb: 'A returning Member’s last order, ready to reorder in one tap.',
    fields: [
      { label: 'Eyebrow', type: 'text', find: () => $('#oa-eyebrow-input') },
      { label: 'Button label', type: 'text', find: () => $('#oa-btn-input') },
      { label: 'Show item image', type: 'toggle', find: () => $('#oa-toggle-image') },
      { label: 'Show order date + location', type: 'toggle', find: () => $('#oa-toggle-meta') },
    ] },
  { key: 'top-items', name: 'Top Items', group: 'Ordering · needs in-app ordering', needsNative: true,
    blurb: 'Your most popular dishes, pulled from your ordering menu.',
    fields: [
      { label: 'Section title', type: 'text', find: () => $('#ti-title-input') },
      { label: 'Show price', type: 'toggle', find: () => $('#ti-toggle-price') },
      { label: 'Show "See all" link', type: 'toggle', find: () => $('#ti-toggle-see-all') },
    ] },
  { key: 'menu-categories', name: 'Menu categories', group: 'Ordering · needs in-app ordering', needsNative: true,
    blurb: 'Your menu categories as photo tiles, so Members jump straight to what they want.',
    fields: [
      { label: 'Section title', type: 'text', find: () => $('#mc-title-input') },
      { label: 'Columns', type: 'segment', find: () => $('#mc-cols-group'), attr: 'data-mc-cols', options: [['2', '2'], ['3', '3']] },
      { label: 'Show item count on tile', type: 'toggle', find: () => $('#mc-toggle-count') },
    ] },
  { key: 'jf-shop', name: 'Point Shop', group: 'Rewards', needsNative: false,
    blurb: 'What Members can get with their points, right on Home.',
    fields: [blockHeading('jf-shop'), { label: 'Layout', type: 'segment', find: () => detail('jf-shop')?.querySelector('.jf-block-layout'), options: [['cards', 'Cards'], ['list', 'List']] }] },
  { key: 'jf-gifts', name: 'Gifts & Deals', group: 'Rewards', needsNative: false,
    blurb: 'The Gifts and Deals a Member can use right now.',
    fields: [blockHeading('jf-gifts'), { label: 'Layout', type: 'segment', find: () => detail('jf-gifts')?.querySelector('.jf-block-layout'), options: [['cards', 'Cards'], ['list', 'List']] }] },
  { key: 'jf-punch', name: 'Punch Card', group: 'Rewards', needsNative: false,
    blurb: 'A Member’s stamps toward a free item.',
    fields: [blockHeading('jf-punch')] },
  { key: 'promo', create: 'promo', name: 'Promo cards', group: 'Your own content', needsNative: false,
    blurb: 'A new set of cards for an offer or news, with a photo and a tap action.',
    prepare: promoPrepare,
    // Vision hides and clears "Button text" while Tap action is Nothing, so it stays in the full editor.
    fields: promoCardFields(drillOf, { button: false, action: true }) },
  { key: 'image', create: 'image', name: 'Image banner', group: 'Your own content', needsNative: false,
    blurb: 'One big photo with an optional tap action, for a season or a launch.',
    fields: [
      { label: 'Image', type: 'media', find: k => instanceDetail(k)?.querySelector('.hb-file'), thumbs: k => { const img = instanceDetail(k)?.querySelector('.hb-preview'); return img?.style.display !== 'none' && img?.getAttribute('src') ? [img.src] : []; } },
      { label: 'Headline', type: 'text', find: k => instanceDetail(k)?.querySelector('.hb-head') },
      { label: 'Tap action', type: 'segment', find: k => instanceDetail(k)?.querySelector('.hb-action'), options: [['none', 'Nothing'], ['menu', 'Open menu'], ['rewards', 'Open Rewards']] },
    ] },
  { key: 'divider', create: 'divider', name: 'Text divider', group: 'Your own content', needsNative: false,
    blurb: 'A short heading that splits Home into parts, like “This week”.',
    fields: [
      { label: 'Label', type: 'text', find: k => instanceDetail(k)?.querySelector('.dv-label') },
      { label: 'Alignment', type: 'segment', find: k => instanceDetail(k)?.querySelector('[data-dv-align]')?.parentElement, attr: 'data-dv-align', options: [['center', 'Center'], ['left', 'Left'], ['right', 'Right']] },
      { label: 'Show lines', type: 'toggle', find: k => instanceDetail(k)?.querySelector('.dv-lines') },
    ] },
];

const INSTANCE_PREFIX = { promo: /^promo-cards-\d+$/, image: /^image-banner-\d+$/, divider: /^text-divider-\d+$/ };
// Accepts a stock key ('top-items'), an add-menu kind ('divider') or a created instance key ('text-divider-4').
export function setupFor(key) {
  return WIDGET_SETUPS.find(s => s.key === key) || WIDGET_SETUPS.find(s => s.create && INSTANCE_PREFIX[s.create].test(key)) || null;
}

// Adds a new instance through Vision's "+ Add Section" menu and returns its key (e.g. 'image-banner-5').
// Vision opens the new section's panel; pass { keepPanel: true } to leave it open.
export function addSection(kind, { keepPanel = false } = {}) {
  const before = new Set([...document.querySelectorAll('[data-widget-toggle]')].map(t => t.dataset.widgetToggle));
  $('#add-widget-btn')?.click();
  $(`#add-widget-menu [data-add="${kind}"]`)?.click();
  const key = [...document.querySelectorAll('[data-widget-toggle]')].map(t => t.dataset.widgetToggle).find(k => !before.has(k)) || null;
  if (key && !keepPanel) { window.closeL3Panel?.(); if (kind === 'promo') window.closeDrill?.('cp-home'); }
  return key;
}

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const optionsOf = field => field.options.map(([value, label]) => ({ value, label }));

// `setup` overrides the WIDGET_SETUPS entry (e.g. a section-level subset); pass the same object to bindSetupFields.
export function renderSetupFields(key, setup = setupFor(key)) {
  if (!setup) return '';
  const field = (f, i) => {
    const id = `ws-${setup.key}-${i}`;
    if (f.type === 'text') {
      const control = f.multiline ? `<textarea id="${id}" rows="2" data-ws-i="${i}"></textarea>` : `<input id="${id}" type="text" data-ws-i="${i}" placeholder="${esc(f.placeholder)}">`;
      return `<div class="ws-field ws-text"><label for="${id}">${esc(f.label)}</label>${control}</div>`;
    }
    if (f.type === 'toggle') return `<div class="ws-field ws-toggle"><span id="${id}-l">${esc(f.label)}</span><button type="button" class="ws-switch" role="switch" aria-checked="false" aria-labelledby="${id}-l" data-ws-i="${i}"></button></div>`;
    if (f.type === 'segment') return `<div class="ws-field ws-segment"><span id="${id}-l">${esc(f.label)}</span><div class="ws-seg" role="group" aria-labelledby="${id}-l">${optionsOf(f).map(o => `<button type="button" aria-pressed="false" data-ws-i="${i}" data-value="${esc(o.value)}">${esc(o.label)}</button>`).join('')}</div></div>`;
    // media: a real file input gets a proxy upload; anything else (e.g. "Add reel") is clicked through.
    return `<div class="ws-field ws-media"><span>${esc(f.label)}</span><div class="ws-thumbs" data-ws-thumbs="${i}"></div><button type="button" class="ws-media-btn" data-ws-i="${i}">${esc(f.action || 'Upload a photo')}</button><input type="file" hidden data-ws-file="${i}"></div>`;
  };
  return `<div class="ws-fields" data-ws-key="${esc(setup.key)}">${setup.note ? `<p class="ws-note">${esc(setup.note)}</p>` : ''}${setup.fields.map(field).join('')}</div>`;
}

// Vision's contenteditable text boxes store member variables as tokens; read them back as {key} like Vision does.
const readText = el => !el.isContentEditable ? el.value : [...el.childNodes].map(n => n.classList?.contains('var-token') ? `{${n.dataset.key}}` : n.textContent).join('').replace(/\u200B/g, '');
const writeText = (el, value) => { if (el.isContentEditable) el.textContent = value; else el.value = value; };
const fire = (el, ...types) => types.forEach(type => el.dispatchEvent(new Event(type, { bubbles: true })));

// Wires the proxies rendered by renderSetupFields to Vision's controls. `key` is the stock key or, for created
// sections, the instance key returned by addSection. Returns an unbind function.
export function bindSetupFields(container, key, setup = setupFor(key)) {
  if (!setup) return () => {};
  setup.prepare?.(key);
  const real = i => setup.fields[i].find(key);

  // Real -> proxy. Skips the proxy being typed in.
  function sync() {
    setup.fields.forEach((f, i) => {
      const el = real(i);
      if (f.type === 'text') {
        const proxy = container.querySelector(`[data-ws-i="${i}"]`);
        if (proxy && el && document.activeElement !== proxy) proxy.value = readText(el);
      } else if (f.type === 'toggle') {
        container.querySelector(`[data-ws-i="${i}"]`)?.setAttribute('aria-checked', String(!!el?.classList.contains('on')));
      } else if (f.type === 'segment') {
        const current = el?.tagName === 'SELECT' ? el.value : el?.querySelector('.active')?.getAttribute(f.attr);
        container.querySelectorAll(`[data-ws-i="${i}"]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === current)));
      } else if (f.thumbs) {
        const box = container.querySelector(`[data-ws-thumbs="${i}"]`);
        const html = f.thumbs(key).map(src => (src ? `<img src="${esc(src)}" alt="">` : '<span class="ws-thumb-empty"></span>')).join('');
        if (box && box.innerHTML !== html) box.innerHTML = html;
      }
    });
    container.querySelectorAll('[data-ws-file]').forEach(input => {
      const el = real(Number(input.dataset.wsFile));
      if (el?.accept) input.accept = el.accept;
    });
  }

  const onInput = event => {
    const proxy = event.target.closest?.('[data-ws-i]');
    if (!proxy || proxy.tagName === 'BUTTON') return;
    const el = real(Number(proxy.dataset.wsI));
    if (!el) return;
    writeText(el, proxy.value);
    fire(el, 'input', 'change');
  };
  const onClick = event => {
    const proxy = event.target.closest?.('button[data-ws-i]');
    if (!proxy) return;
    const i = Number(proxy.dataset.wsI), f = setup.fields[i], el = real(i);
    if (!el) return;
    if (f.type === 'toggle') el.click();
    else if (f.type === 'segment') {
      if (el.tagName === 'SELECT') { el.value = proxy.dataset.value; fire(el, 'input', 'change'); }
      else el.querySelector(`[${f.attr}="${proxy.dataset.value}"]`)?.click();
    } else if (f.type === 'media') {
      if (el.type === 'file') container.querySelector(`[data-ws-file="${i}"]`)?.click();
      else el.click();
    }
    sync();
  };
  const onFile = event => {
    const input = event.target.closest?.('[data-ws-file]');
    const el = input && real(Number(input.dataset.wsFile));
    if (!el || !input.files?.length) return;
    el.files = input.files;
    fire(el, 'change');
  };
  // Vision calls markDirty after most edits; that (and any real input) is our cue to re-read.
  // A card that has left the page unbinds itself.
  const onDirty = () => (container.isConnected ? sync() : unbind());
  const onOutside = event => { if (!container.contains(event.target)) onDirty(); };

  container.addEventListener('input', onInput);
  container.addEventListener('click', onClick);
  container.addEventListener('change', onFile);
  document.addEventListener('como:draft-dirty', onDirty);
  document.addEventListener('input', onOutside, true);
  function unbind() {
    container.removeEventListener('input', onInput);
    container.removeEventListener('click', onClick);
    container.removeEventListener('change', onFile);
    document.removeEventListener('como:draft-dirty', onDirty);
    document.removeEventListener('input', onOutside, true);
  }
  sync();
  return unbind;
}
