// More as a list card (Gal, Nov 29): the SCREEN ADAPTER the list card engine renders.
// Rows: the screen's name and its layout (pinned, not pages), then the pages Members find in More, in the phone's order.
// A page opens ONE panel beside the card (Gal's pick after the design debate): the tile on top (name, line under it, icon)
// and, below it, what's on the page: Vision's real editor where it has one (About Us, Our Story, Contact Us, Refer a
// Friend, Profile), My QR's Member code switch, or a note for pages whose content comes from Hub or another step. Activity
// is built in and has nothing to set up.
// In guided setup two things take over the card's column with their own way back to More: "A page of your own" (name it, then add what's
// on it; nothing is created until it has a name) and Refer a Friend (its offer comes from a Gift in Hub, so it's added only
// once the merchant picks one).
import { esc } from '../journey-copy.js';
import { openSectionPanel, closeSectionPanels } from './section-panels.js';
import { createHubAdapter } from './hub-list.js';
import { createMenuAdapter } from './menu-list.js';
import { sampleWhat } from './sample-details.js';
import './more-list.css';

const PAGE = '#app-shell .app-page[data-page="more"]';
const NAME_KEY = 'screen-name';
const LAYOUT_KEY = 'layout';
const NEW_PAGE = 'new:page';
const BUILTIN = ['about', 'story', 'contact', 'referral', 'account'];
const ACTIVITY_NOTE = 'Your Members’ orders, visits and rewards. Nothing to set up.';
const HUB = ['gifts', 'point-shop', 'share-credit'];
const SCREENS = ['home', 'rewards', 'menu', 'locations'];
const WHAT = {
  about: 'Your story, a photo and buttons', story: 'How it all started', contact: 'Phone, email and feedback',
  referral: 'Members invite friends, and both get a Gift', account: 'The Member’s profile and shortcuts', activity: 'Orders, visits and rewards. Nothing to set up',
  qr: 'The code Members show at the counter', gifts: 'The Member’s Gifts, from Hub', 'point-shop': 'Rewards to buy with points, from Hub',
  'share-credit': 'Send credit to a friend, from Hub', home: 'Opens your Home', rewards: 'Opens your Rewards', menu: 'Opens your Menu', locations: 'Opens your Locations',
};
const GROUPS = ['New page', 'Pages with your content', 'Ready-made pages', 'Your other screens'];
const groupOf = key => ['about', 'story', 'contact', 'referral'].includes(key) ? GROUPS[1] : SCREENS.includes(key) ? GROUPS[3] : GROUPS[2];
const LAYOUTS = [['grid', 'Grid', 'Two tiles in a row'], ['list', 'List', 'One page per row'], ['bubbles', 'Bubbles', 'Round icons, three in a row']];
const LAYOUT_ICON = '<svg viewBox="0 0 20 20" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true" focusable="false"><rect x="3" y="3" width="6" height="6" rx="1.5"/><rect x="11" y="3" width="6" height="6" rx="1.5"/><rect x="3" y="11" width="6" height="6" rx="1.5"/><rect x="11" y="11" width="6" height="6" rx="1.5"/></svg>';
const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const PAGE_ICON = svg('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>');
// Icons a merchant can put on a tile (same weight and style as Vision's tile icons).
const ICONS = {
  star: ['Star', svg('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>')],
  heart: ['Heart', svg('<path d="M12 20.5C7 17 3 14 3 9.8 3 7 5.2 5 8 5c1.6 0 3.1.9 4 2.3C12.9 5.9 14.4 5 16 5c2.8 0 5 2 5 4.8 0 4.2-4 7.2-9 10.7z"/>')],
  gift: ['Gift', svg('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M4 12h16v9H4zM12 8v13"/><path d="M12 8c-1.4-3.6-6-3.4-6-.9 0 2 3 1.4 6 .9zM12 8c1.4-3.6 6-3.4 6-.9 0 2-3 1.4-6 .9z"/>')],
  cup: ['Coffee', svg('<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3"/>')],
  food: ['Food', svg('<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 1-3 4-3 7h3v11"/>')],
  calendar: ['Calendar', svg('<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>')],
  chat: ['Chat', svg('<path d="M4 5h16v11H9l-5 4z"/>')],
  info: ['Info', svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>')],
  people: ['People', svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2.2.8 3.5 2.8 3.5 5.5"/>')],
  page: ['Page', PAGE_ICON],
};
// Gifts from Hub a referral can give (sample Hub data in this prototype). Both the Member and their friend get it.
const REFERRAL_GIFTS = [
  ['coffee', 'A free coffee', 'Give a free coffee. Get a free coffee.', 'Both get a free coffee'],
  ['dessert', 'A free dessert', 'Give a dessert. Get a dessert.', 'Both get a free dessert'],
  ['ten', '$10 off the next order', 'Give $10. Get $10.', 'Both get $10 off'],
];
const IDEAS = ['Catering', 'Gift cards', 'Events', 'Our team', 'Careers'];
// Little pictures for the "Add a page" tiles (Gal, Dec 1): each page as a Member would see it, in one quiet palette.
const ART = (() => {
  const P = '#7c5cd6', L = '#d9cdee', W = '#fff';
  const frame = body => `<svg viewBox="0 0 120 72" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false"><rect width="120" height="72" fill="#efe6f8"/>${body}</svg>`;
  const sheet = (inner, y = 8, h = 56) => `<rect x="34" y="${y}" width="52" height="${h}" rx="6" fill="${W}"/>${inner}`;
  const bar = (x, y, w, c = L, h = 4) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${c}"/>`;
  return {
    'new:page': frame(`<rect x="38" y="10" width="44" height="52" rx="7" fill="none" stroke="${P}" stroke-width="2" stroke-dasharray="4 4"/><path d="M60 29v14M53 36h14" stroke="${P}" stroke-width="3" stroke-linecap="round"/>`),
    about: frame(sheet(`<rect x="40" y="14" width="40" height="18" rx="3" fill="${L}"/>${bar(40, 38, 40)}${bar(40, 45, 28)}${bar(40, 53, 22, P, 6)}`)),
    story: frame(sheet(`${bar(40, 15, 28, P, 5)}${bar(40, 25, 40)}${bar(40, 32, 36)}${bar(40, 39, 40)}<rect x="40" y="47" width="40" height="11" rx="3" fill="${L}"/>`)),
    contact: frame(sheet([0, 1, 2].map(i => `<circle cx="45" cy="${22 + i * 15}" r="5" fill="${P}"/>${bar(54, 18 + i * 15, 26)}${bar(54, 25 + i * 15, 18)}`).join(''))),
    referral: frame(`<circle cx="30" cy="30" r="10" fill="${L}"/><circle cx="90" cy="30" r="10" fill="${L}"/><rect x="47" y="34" width="26" height="22" rx="3" fill="${P}"/><rect x="44" y="27" width="32" height="9" rx="3" fill="${W}"/><path d="M60 27v29" stroke="#efe6f8" stroke-width="3"/>`),
    account: frame(sheet(`<circle cx="60" cy="25" r="9" fill="${P}"/>${bar(48, 39, 24)}<rect x="40" y="47" width="40" height="5" rx="2.5" fill="${L}"/><rect x="40" y="55" width="40" height="5" rx="2.5" fill="${L}"/>`)),
    activity: frame(sheet([0, 1, 2].map(i => `${bar(40, 16 + i * 11, 22)}${bar(68, 16 + i * 11, 12)}`).join('') + bar(40, 52, 40, P, 7))),
    gifts: frame(`<rect x="32" y="14" width="38" height="44" rx="6" fill="${W}" transform="rotate(-6 51 36)"/><rect x="50" y="12" width="38" height="46" rx="6" fill="${W}"/><circle cx="69" cy="28" r="7" fill="${P}"/>${bar(57, 42, 24)}${bar(57, 49, 16)}`),
    'point-shop': frame([[34, 10], [62, 10], [34, 40], [62, 40]].map(([x, y]) => `<rect x="${x}" y="${y}" width="24" height="20" rx="4" fill="${W}"/><rect x="${x + 4}" y="${y + 4}" width="16" height="8" rx="2" fill="${L}"/>${bar(x + 5, y + 14, 12, P, 3)}`).join('')),
    'share-credit': frame(`<circle cx="40" cy="36" r="14" fill="${P}"/><circle cx="80" cy="36" r="14" fill="${W}"/><path d="M56 36h8m-3-4 4 4-4 4" stroke="${P}" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
    qr: frame(sheet(`<rect x="44" y="16" width="32" height="32" rx="3" fill="${L}"/><rect x="48" y="20" width="9" height="9" fill="${P}"/><rect x="63" y="20" width="9" height="9" fill="${P}"/><rect x="48" y="35" width="9" height="9" fill="${P}"/><rect x="62" y="34" width="4" height="4" fill="${P}"/><rect x="68" y="40" width="4" height="4" fill="${P}"/>${bar(46, 54, 28)}`)),
    phone: frame(`<rect x="37" y="3" width="46" height="66" rx="10" fill="${W}"/><rect x="46" y="9" width="28" height="5" rx="2.5" fill="${L}"/><rect x="46" y="58" width="28" height="5" rx="2.5" fill="${L}"/>`),
    page: frame(sheet(`${bar(40, 15, 26, P, 5)}${bar(40, 26, 40)}${bar(40, 33, 34)}<rect x="40" y="42" width="40" height="14" rx="3" fill="${L}"/>`)),
  };
})();

const grid = () => document.querySelector(`${PAGE} .more-grid`);
const tileOf = key => grid()?.querySelector(`.more-tile[data-tile-key="${CSS.escape(key)}"], .more-tile[data-member-page="${CSS.escape(key)}"]`) || null;
const customPages = () => window.getCustomPages?.() || [];
const drill = key => key ? document.querySelector(`.cp-detail[data-detail="${CSS.escape(key)}"]`) : null;
const hideVisionToast = () => document.getElementById('toast-hint')?.classList.remove('show');
const full = () => document.body.classList.contains('jf-full');

export function createMoreAdapter({ ctx, model, rerender }) {
  const s = model.state;
  const markDirty = () => document.dispatchEvent(new CustomEvent('como:draft-dirty', { detail: { scope: 'content' } }));
  const tileName = key => tileOf(key)?.querySelector('.t-name')?.textContent.trim() || model.label(key);
  const kindOf = key => key.startsWith('cpage-') ? 'custom' : BUILTIN.includes(key) ? 'builtin' : key === 'qr' ? 'qr' : key === 'activity' ? 'activity' : 'tile';
  const setMore = list => { s.more = list; s.moreOrder = list; s.confirmed = s.confirmed.filter(page => page !== 'more'); };

  /* ---------- screen name and layout (pinned rows) ---------- */
  const screenName = () => document.querySelector('#bottom-nav .nav-item[data-nav="more"] span')?.textContent.trim() || model.label('more') || 'More';
  function applyName(value) {
    const clean = String(value || '').trim() || 'More';
    model.renameTab('more', clean);
    const head = document.querySelector(`${PAGE} .app-top-header .brand-text .name`);
    if (head) head.textContent = clean.toUpperCase();
  }
  const layout = () => document.body.classList.contains('more-bubbles') ? 'bubbles' : document.body.classList.contains('more-list') ? 'list' : 'grid';
  // Vision has Grid and List (#more-layout-group); Bubbles is new, so it joins Vision's control for the Full editor too.
  function ensureBubblesOption() {
    const group = document.getElementById('more-layout-group');
    if (!group || group.querySelector('[data-more-layout="bubbles"]')) return;
    const option = Object.assign(document.createElement('div'), { className: 'cp-radio', textContent: 'Bubbles' });
    option.dataset.moreLayout = 'bubbles';
    group.append(option);
    group.addEventListener('click', event => {
      const picked = event.target.closest('[data-more-layout]');
      if (!picked) return;
      const bubbles = picked.dataset.moreLayout === 'bubbles';
      document.body.classList.toggle('more-bubbles', bubbles);
      if (bubbles) { document.body.classList.remove('more-list'); group.querySelectorAll('[data-more-layout]').forEach(o => o.classList.toggle('active', o === picked)); markDirty(); }
    });
  }
  function applyLayout(value) {
    ensureBubblesOption();
    document.querySelector(`#more-layout-group [data-more-layout="${value}"]`)?.click();
    document.body.classList.toggle('more-bubbles', value === 'bubbles');
    if (value === 'bubbles') document.body.classList.remove('more-list');
  }
  const layoutFields = () => `<div class="jf-ml-layouts" role="group" aria-label="Layout of More">${LAYOUTS.map(([value, title, sub]) => `
      <button type="button" class="jf-ml-layout" data-ml-layout="${value}" aria-pressed="${layout() === value}">
        <span class="jf-ml-art is-${value}" aria-hidden="true">${'<i></i>'.repeat(value === 'bubbles' ? 6 : value === 'list' ? 3 : 4)}</span>
        <b>${title}</b><small>${sub}</small></button>`).join('')}</div>`;

  /* ---------- the tile: name, the line under it, icon ---------- */
  function setLabel(key, part, value) {
    s.moreLabels ||= {};
    const own = { ...(s.moreLabels[key] || {}) };
    if (String(value).trim()) own[part] = value; else delete own[part];
    s.moreLabels = { ...s.moreLabels, [key]: own };
    model.render();
    markDirty();
  }
  // A page of your own is named once: its tile name IS the page's name (Vision renames both).
  function renamePage(key, value) {
    const input = drill(key)?.querySelector('.pg-name');
    if (!input) return;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  const currentIcon = key => s.moreLabels?.[key]?.icon || null;
  function tileFields(key, below = '') {
    const sub = tileOf(key)?.querySelector('.t-sub')?.textContent || '';
    const icon = currentIcon(key);
    return `<p class="jf-ml-h">On the tile in ${esc(screenName())}</p>
      <div class="ws-fields">
        <div class="ws-field ws-text"><label for="jf-ml-name">Name</label><input id="jf-ml-name" type="text" maxlength="24" value="${esc(tileName(key))}" placeholder="${esc(model.label(key))}"><small class="jf-ml-count" aria-hidden="true">${tileName(key).length}/24</small></div>
        <div class="ws-field ws-text"><label for="jf-ml-sub">Line under the name</label><input id="jf-ml-sub" type="text" maxlength="40" value="${esc(sub)}" placeholder="Optional"></div>
        <div class="ws-field"><span class="jf-ml-label" id="jf-ml-icons-label">Icon</span><div class="jf-ml-icons" role="group" aria-labelledby="jf-ml-icons-label">
          <button type="button" class="jf-ml-icon is-keep" data-ml-icon="" aria-pressed="${!icon}" title="Keep its icon">${tileOf(key)?.querySelector('.t-ic')?.dataset.jfIcon || tileOf(key)?.querySelector('.t-ic')?.innerHTML || PAGE_ICON}</button>
          ${Object.entries(ICONS).map(([id, [label, art]]) => `<button type="button" class="jf-ml-icon" data-ml-icon="${id}" aria-pressed="${icon === art}" aria-label="${label}" title="${label}">${art}</button>`).join('')}</div></div>
      </div>${below ? `<p class="jf-ml-h jf-ml-h-page">On the page</p>${below}` : ''}`;
  }
  function bindTile(host, key) {
    const custom = kindOf(key) === 'custom';
    const name = host.querySelector('#jf-ml-name'), sub = host.querySelector('#jf-ml-sub'), count = host.querySelector('.jf-ml-count');
    const onName = () => { if (count) count.textContent = `${name.value.length}/24`; if (custom) renamePage(key, name.value); else setLabel(key, 'name', name.value); };
    const onSub = () => setLabel(key, 'sub', sub.value);
    const onIcon = event => {
      const pick = event.target.closest('[data-ml-icon]');
      if (!pick) return;
      setLabel(key, 'icon', pick.dataset.mlIcon ? ICONS[pick.dataset.mlIcon][1] : '');
      host.querySelectorAll('[data-ml-icon]').forEach(b => b.setAttribute('aria-pressed', String(b === pick)));
    };
    name?.addEventListener('input', onName); sub?.addEventListener('input', onSub); host.addEventListener('click', onIcon);
    return () => { name?.removeEventListener('input', onName); sub?.removeEventListener('input', onSub); host.removeEventListener('click', onIcon); };
  }

  /* ---------- hover preview: the tile appears where it will land, dashed ---------- */
  let pv = null;
  function clearPreview() {
    if (!pv) return;
    const p = pv;
    pv = null;
    p.el.classList.remove('jf-more-preview');
    if (p.clone) { p.el.remove(); return; }
    if (p.wasHidden) p.el.classList.add('hidden-slot');
    if (p.next?.parentNode) p.next.parentNode.insertBefore(p.el, p.next);
  }
  // The new tile goes right after the last page in More, which is where Add puts it.
  function placeAfterPages(el) {
    const pages = model.morePages(), last = [...pages].reverse().map(tileOf).find(Boolean);
    if (last) last.after(el); else grid()?.prepend(el);
  }
  function newTile(name, icon = PAGE_ICON) {
    const el = grid()?.querySelector('.more-tile')?.cloneNode(true);
    if (!el) return null;
    el.removeAttribute('onclick'); el.removeAttribute('data-tile-key'); el.removeAttribute('data-member-page');
    el.classList.remove('hidden-slot', 'jf-pf-target');
    el.querySelector('.t-name').textContent = name;
    el.querySelector('.t-sub').textContent = 'A page of your own';
    const ic = el.querySelector('.t-ic');
    if (ic) ic.innerHTML = icon;
    el.inert = true;
    return el;
  }
  function preview(key) {
    clearPreview();
    if (!grid()) return null;
    let el;
    if (key === NEW_PAGE) {
      el = newTile('Your new page');
      if (!el) return null;
      pv = { key, el, clone: true };
    } else {
      el = tileOf(key);
      if (!el) return null;
      pv = { key, el, wasHidden: el.classList.contains('hidden-slot'), next: el.nextSibling };
      el.classList.remove('hidden-slot');
    }
    placeAfterPages(el);
    el.classList.add('jf-more-preview');
    el.scrollIntoView({ block: 'nearest' });
    return el;
  }

  /* ---------- Full editor: keep More in L2, even before a page exists ---------- */
  const editRow = key => document.getElementById(`jf-lc-row-${key}`)?.click();
  function addPanel(value) {
    const referral = value === 'referral';
    const name = referral ? 'Refer a Friend' : 'New page';
    const field = referral
      ? `<label for="jf-ml-gift">Gift for the Member and their friend</label>
         <select class="cp-input-text" id="jf-ml-gift" required><option value="">Choose a Gift from Hub</option>${REFERRAL_GIFTS.map(([id, label]) => `<option value="${id}" ${s.referralGift === id ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select>`
      : `<label for="jf-pf-name">Page name</label><input id="jf-pf-name" type="text" maxlength="24" required pattern=".*\\S.*" placeholder="e.g. Catering">`;
    // Close through the list engine so a previously selected row loses its active state.
    document.getElementById('jf-sp-close')?.click();
    openSectionPanel({
      key: `add:${value}`, name, noun: screenName(), mode: 'edit',
      panel: {
        open: () => { model.show('more'); },
        fields: () => `<form class="jf-ml-add ws-fields"><div class="ws-field ws-text">${field}</div>
          <button class="br-button br-primary" type="submit">${referral ? 'Add Refer a Friend' : 'Create page'}</button></form>`,
        bind(host) {
          const form = host.querySelector('form');
          const submit = event => {
            event.preventDefault();
            const input = form.querySelector('input, select').value.trim();
            if (!input) return;
            const key = referral ? commit('referral') : window.createCustomPage?.(input, { source: 'more' });
            if (!key) return;
            if (referral) applyReferral(input);
            else model.mutate(() => setMore([...model.morePages().filter(k => k !== key), key]));
            closeSectionPanels();
            rerender();
            editRow(key);
          };
          form.addEventListener('submit', submit);
          return () => form.removeEventListener('submit', submit);
        },
      },
      onClose: () => document.getElementById('jf-lc-add')?.focus(),
    });
    return referral ? 'jf-ml-gift' : 'jf-pf-name';
  }

  // A Menu without its own tab borrows the native source editor in L3. Its categories already open items in L4.
  let menu;
  function menuPanel() {
    menu ||= createMenuAdapter({ ctx, model });
    const source = ctx.menuState.orderSite ? 'site' : ctx.menuState.approach;
    const choices = [['webview', 'A menu web page'], ['pdf', 'A PDF'], ['manual', 'Build it here']];
    if (s.order.kind === 'website') choices.unshift(['site', 'My ordering website']);
    return {
      withEditor: true,
      open() {
        model.show('menu');
        if (!source || source === 'site') return null;
        return ctx.openMenuGuided?.(source === 'manual' ? 'build-categories' : source);
      },
      fields: () => tileFields('menu', `<div class="ws-field"><label for="jf-ml-menu">Menu source</label>
        <select id="jf-ml-menu" class="cp-input-text"><option value="" disabled ${!source ? 'selected' : ''}>Choose a source</option>${choices.map(([id, label]) => `<option value="${id}" ${source === id ? 'selected' : ''}>${label}</option>`).join('')}</select></div>`),
      bind(host) {
        const off = bindTile(host, 'menu'), select = host.querySelector('#jf-ml-menu');
        const change = () => {
          menu.setSource(select.value);
          document.getElementById('jf-sp-close')?.click();
          editRow('menu');
          document.getElementById('jf-ml-menu')?.focus();
        };
        select.addEventListener('change', change);
        return () => { off(); select.removeEventListener('change', change); };
      },
    };
  }

  // Use the same field bindings as a standalone Hub page, but one level deeper.
  function bindParts(host, key, adapter) {
    const off = bindTile(host, key);
    let detail, unbind;
    const open = event => {
      const button = event.target.closest('[data-ml-part]');
      if (!button) return;
      const part = adapter.panel(button.dataset.mlPart);
      unbind?.();
      detail ||= Object.assign(document.createElement('div'), { className: 'cp-detail' });
      detail.innerHTML = `<div class="cp-detail-header"><button type="button" class="cp-back" data-jf-sp="l4-done" aria-label="Back to ${esc(tileName(key))}">${svg('<path d="m15 6-6 6 6 6"/>')}</button><div class="cp-detail-title">${esc(button.textContent)}</div></div>${part.fields()}`;
      unbind = part.bind(detail);
      window.openL4Panel(detail);
      detail.querySelector('.cp-back').focus({ preventScroll: true });
    };
    host.addEventListener('click', open);
    return () => { off(); host.removeEventListener('click', open); unbind?.(); detail?.remove(); };
  }

  /* ---------- guided flows that take over the card's column ---------- */
  let flow = null; // { kind: 'page' | 'referral', key, step, name, gift, panelClosed }
  const flowPage = () => flow?.key ? customPages().find(page => page.key === flow.key) : null;
  function markTile(key) {
    document.querySelectorAll('.jf-pf-target').forEach(el => el.classList.remove('jf-pf-target'));
    if (key) tileOf(key)?.classList.add('jf-pf-target');
  }
  function sectionCount(key) { return drill(key)?.querySelectorAll('.pg-section-list > .cp-widget-row').length || 0; }
  // The card counts the page's sections, so it redraws when Vision adds or deletes one in the editor beside it.
  const watched = new WeakSet();
  function watchSections(key) {
    const list = drill(key)?.querySelector('.pg-section-list');
    if (!list || watched.has(list)) return;
    watched.add(list);
    new MutationObserver(() => { if (flow?.key === key) rerender(); }).observe(list, { childList: true });
  }
  function openPageEditor() {
    const page = flowPage();
    if (!page) return;
    watchSections(page.key);
    model.show(page.key);
    flow.panelClosed = !openSectionPanel({
      key: `pf:${page.key}`, name: page.name, noun: 'Your page', mode: 'edit', index: 0, total: 0,
      panel: { open: () => { const node = drill(page.key); node?.classList.add('jf-pf-hosted'); return node; }, fields: () => '', bind: () => null },
      onDone: () => {}, onRemove: () => {}, onNext: () => {}, onBack: () => {},
      onClose: reason => { if (reason === 'user' && flow) { flow.panelClosed = true; rerender(); } },
    });
  }
  // Step 1 before the page exists: a stand-in tile on the phone carries the name as it's typed.
  let ghost = null;
  function showGhost() {
    ghost?.remove();
    ghost = newTile(flow.name || 'Your new page');
    if (!ghost) return;
    ghost.classList.add('jf-pf-target');
    placeAfterPages(ghost);
    ghost.scrollIntoView({ block: 'nearest' });
  }
  function dropGhost() { ghost?.remove(); ghost = null; }
  function showStep() {
    document.body.classList.add('jf-pf-on');
    if (flow.kind === 'referral') { closeSectionPanels(); model.show('referral'); markTile(null); dropGhost(); return; }
    if (flow.step === 1) {
      closeSectionPanels();
      model.show('more');
      if (flowPage()) { dropGhost(); markTile(flow.key); } else { markTile(null); showGhost(); }
    } else { dropGhost(); markTile(null); openPageEditor(); }
  }
  function endFlow() {
    if (!flow) return null;
    const key = flow.key;
    flow = null;
    closeSectionPanels();
    markTile(null);
    dropGhost();
    document.body.classList.remove('jf-pf-on');
    model.show('more');
    return key;
  }
  // The page is made only now, with its name (Vision's own create flow, then straight back to More).
  function createPage() {
    const before = new Set(customPages().map(page => page.key));
    window.createPageFlow?.({ source: 'more' });
    const key = customPages().find(page => !before.has(page.key))?.key;
    ctx.goToStep?.('more');
    hideVisionToast();
    if (!key) return null;
    renamePage(key, flow.name.trim());
    if (!s.more.includes(key)) model.mutate(() => setMore([...model.morePages(), key]));
    return key;
  }
  function startFlow(value, step = 1) {
    clearPreview();
    if (full()) {
      if (value === NEW_PAGE || !model.morePages().includes(value)) return addPanel(value);
      editRow(value);
      return 'jf-l3-title';
    }
    if (value === 'referral') {
      flow = { kind: 'referral', key: 'referral', step: 1, gift: s.referralGift || null };
      showStep();
      return 'jf-q-title';
    }
    if (value === NEW_PAGE) flow = { kind: 'page', key: null, step: 1, name: '' };
    else flow = { kind: 'page', key: value, step, name: customPages().find(page => page.key === value)?.name || '' };
    showStep();
    return flow.step === 1 ? 'jf-pf-name' : 'jf-q-title';
  }
  // Refer a Friend says exactly what the chosen Gift is, on the tile and on the page.
  function applyReferral(id) {
    const [, gift, headline, line] = REFERRAL_GIFTS.find(([key]) => key === id);
    const editor = () => document.querySelector('.cp-detail[data-detail="bp-referral"]');
    const set = (path, value) => { const input = editor()?.querySelector(`[data-bp-field="${path}"]`); if (input) { input.value = value; input.dispatchEvent(new Event('input', { bubbles: true })); } };
    set('headline', headline);
    set('description', `Invite a friend with your link. When they join and make their first visit, you both get ${gift.toLowerCase()}.`);
    set('termsText', `${gift} for you and your friend, after their first purchase. One Gift per friend. The Gift comes from ${s.business?.name || 'us'} through the app.`);
    // Vision's page also has fixed example lines ("Sample offer", "Their $10 credit…"): they follow the Gift too.
    const page = document.querySelector('#app-shell .app-page[data-page="referral"]');
    const text = (selector, value) => { const el = page?.querySelector(selector); if (el) el.textContent = value; };
    text('.px-referral-hero .px-sample-label', 'From your Gifts in Hub');
    text('.px-referral-steps li:nth-child(2) small, ol li:nth-child(2) small', `Their ${gift.toLowerCase()} is waiting in the app.`);
    text('.px-referral-steps li:nth-child(3) small, ol li:nth-child(3) small', 'Yours arrives after their first purchase.');
    text('.px-referral-stats span:nth-child(2) strong', '4');
    text('.px-referral-stats span:nth-child(2) small', 'Gifts earned');
    s.referralGift = id;
    setLabel('referral', 'sub', line);
  }
  document.addEventListener('input', event => {
    if (flow?.kind !== 'page' || event.target.id !== 'jf-pf-name') return;
    flow.name = event.target.value;
    if (flowPage()) renamePage(flow.key, flow.name);
    else if (ghost) ghost.querySelector('.t-name').textContent = flow.name || 'Your new page';
    const next = document.getElementById('jf-q-forward');
    if (next) next.disabled = !flow.name.trim();
  });
  function flowAction(action, value) {
    if (action === 'pf-edit') return startFlow(value, 2);
    if (action === 'pf-referral') return startFlow('referral');
    if (!flow) return null;
    if (action === 'pf-gift') { flow.gift = value; return `jf-pf-gift-${value}`; }
    if (action === 'pf-referral-done') {
      const added = !model.morePages().includes('referral');
      if (flow.gift === 'none') { endFlow(); return 'jf-lc-add'; }
      if (added) commit('referral');
      applyReferral(flow.gift);
      const gift = REFERRAL_GIFTS.find(([key]) => key === flow.gift)[1].toLowerCase();
      endFlow();
      ctx.showToast?.(added ? `Refer a Friend is in ${screenName()}. A Member and their friend both get ${gift}.` : `Refer a Friend now gives ${gift}.`, { variant: 'success' });
      return 'jf-lc-row-referral';
    }
    if (action === 'pf-idea') {
      flow.name = value;
      if (flowPage()) renamePage(flow.key, value); else showGhost();
      return 'jf-pf-name';
    }
    if (action === 'pf-next') {
      if (!flow.name.trim()) return 'jf-pf-name';
      if (!flowPage()) flow.key = createPage();
      if (!flow.key) return 'jf-q-title';
      flow.step = 2; showStep(); return 'jf-q-title';
    }
    if (action === 'pf-back') { flow.step = 1; showStep(); return 'jf-pf-name'; }
    if (action === 'pf-panel') { openPageEditor(); return 'jf-l3-title'; }
    if (action === 'pf-exit' || action === 'pf-done') {
      const name = flowPage()?.name;
      const key = endFlow();
      if (action === 'pf-done' && name) ctx.showToast?.(`“${name}” is in ${screenName()}`, { variant: 'success' });
      return key ? `jf-lc-row-${key.replace(/[^\w-]/g, '_')}` : 'jf-lc-add';
    }
    return null;
  }
  const crumb = (label, kicker, step, total) => `<nav class="jf-pf-crumb" aria-label="Where you are"><button type="button" class="jf-pf-back" data-j-action="pf-exit" id="jf-pf-back"><span aria-hidden="true">‹</span> ${esc(screenName())}</button><span aria-hidden="true">›</span><b>${esc(label)}</b></nav>
      <div class="jf-qhead"><span>${esc(kicker)}${total > 1 ? ` · step ${step} of ${total}` : ''}</span>${total > 1 ? `<span class="jf-qdots" aria-hidden="true">${Array.from({ length: total }, (_, i) => `<i class="${i + 1 < step ? 'done' : i + 1 === step ? 'on' : ''}"></i>`).join('')}</span>` : ''}</div>`;
  function referralCard() {
    const picked = flow.gift, present = model.morePages().includes('referral');
    const opt = (id, title, sub, icon) => `<button type="button" class="jf-qopt" data-j-action="pf-gift" data-value="${id}" id="jf-pf-gift-${id}" aria-pressed="${picked === id}"><span class="jf-qopt-ic" aria-hidden="true">${icon}</span><span><b>${esc(title)}</b><small>${esc(sub)}</small></span><span class="jf-qopt-r" aria-hidden="true"></span></button>`;
    const label = picked === 'none' ? (present ? 'Keep it as it is' : 'Leave it out') : present ? 'Use this Gift' : 'Add Refer a Friend';
    return `<div class="jf-qcard jf-pf">
        ${crumb('Refer a Friend', 'Refer a Friend', 1, 1)}
        <h2 class="jf-qtitle" id="jf-q-title" tabindex="-1">What do Members get for bringing a friend?</h2>
        <p class="jf-qwhy">The page promises exactly this, so Members always get what it says. Gifts come from Hub.</p>
        <div class="jf-qopts">${REFERRAL_GIFTS.map(([id, title]) => opt(id, title, 'For the Member and their friend · from your Gifts in Hub', ICONS.gift[1])).join('')}
          ${opt('none', 'We don’t reward referrals yet', present ? 'Keep the page as it is' : 'Leave Refer a Friend out of your app', ICONS.info[1])}</div>
        <div class="jf-qfoot"><span></span><button type="button" class="br-button br-primary" data-j-action="pf-referral-done" id="jf-q-forward" ${picked ? '' : 'disabled'}>${label}</button></div></div>`;
  }
  function flowCard() {
    if (full() || !flow) return '';
    if (flow.kind === 'referral') return referralCard();
    const page = flowPage();
    if (flow.key && !page) { endFlow(); return ''; }
    const name = page?.name || flow.name, step = flow.step, count = page ? sectionCount(page.key) : 0;
    const at = page ? model.morePages().indexOf(page.key) + 1 : 0;
    const body = step === 1
      ? `<div class="ws-fields"><div class="ws-field ws-text"><label for="jf-pf-name">Page name</label><input id="jf-pf-name" type="text" maxlength="24" value="${esc(name)}" placeholder="e.g. Catering"></div></div>
        <p class="jf-field-label">Ideas</p><div class="jf-pf-ideas">${IDEAS.map(idea => `<button type="button" class="jf-pf-idea" data-j-action="pf-idea" data-value="${esc(idea)}" aria-pressed="${name === idea}">${esc(idea)}</button>`).join('')}</div>`
      : `<p class="jf-pf-where">Members find it in ${esc(screenName())}, tile ${at}.</p>
        <p class="jf-pf-count ${count ? 'is-ok' : ''}" role="status">${count ? `✓ ${count} ${count === 1 ? 'section' : 'sections'} on this page` : 'No sections yet. Add one on the right.'}</p>
        ${flow.panelClosed ? '<button type="button" class="br-button jf-pf-reopen" data-j-action="pf-panel" id="jf-pf-reopen">Open the page editor</button>' : ''}`;
    const foot = step === 1
      ? `<span></span><button type="button" class="br-button br-primary" data-j-action="pf-next" id="jf-q-forward" ${name.trim() ? '' : 'disabled'}>Next: what’s on it</button>`
      : `<button type="button" class="jf-qback" data-j-action="pf-back">Back</button><button type="button" class="br-button br-primary" data-j-action="pf-done" id="jf-q-forward" ${count ? '' : 'disabled'}>Done · back to ${esc(screenName())}</button>`;
    return `<div class="jf-qcard jf-pf">
        ${crumb(name || 'New page', page && !flow.created ? name : 'Your new page', step, 2)}
        <h2 class="jf-qtitle" id="jf-q-title" tabindex="-1">${step === 1 ? 'What’s this page called?' : `What should Members see on ${esc(name)}?`}</h2>
        <p class="jf-qwhy">${step === 1 ? `Members tap its tile in ${esc(screenName())} to open it. The name shows on the tile and at the top of the page. Nothing is added until you go on.` : 'Add sections in the editor on the right: text, a photo banner or promo cards. Your phone shows the page as you build it.'}</p>
        ${body}
        <div class="jf-qfoot">${foot}</div></div>`;
  }

  /* ---------- rows ---------- */
  function rows() {
    ensureBubblesOption();
    const forced = model.navigation().overflow;
    const name = { key: NAME_KEY, name: 'Screen name', what: `“${screenName()}” on the menu bar`, question: 'What should this screen be called?', pinned: true, unnumbered: true, locked: false, removable: false, editable: true };
    const current = LAYOUTS.find(([value]) => value === layout());
    const lay = { key: LAYOUT_KEY, name: 'Layout', what: `${current[1]}: ${current[2].toLowerCase()}`, question: 'How should your pages look?', pinned: true, unnumbered: true, chip: LAYOUT_ICON, locked: false, removable: false, editable: true };
    const pages = model.morePages().map(key => {
      const kind = kindOf(key);
      const count = kind === 'custom' ? sectionCount(key) : 0;
      return { key, name: tileName(key), pinned: false, locked: false, editable: true, removable: !forced.includes(key), sample: sampleWhat(key).length > 0,
        chip: tileOf(key)?.querySelector('.t-ic')?.innerHTML || '',
        what: kind === 'custom' ? `Your own page · ${count} ${count === 1 ? 'section' : 'sections'}` : WHAT[key] || '',
        question: kind === 'custom' ? 'What’s on this page?' : `What should Members see on ${tileName(key)}?` };
    });
    return [name, lay, ...pages];
  }

  function panel(key) {
    if (key === NAME_KEY) return {
      open: () => { model.show('more'); return null; },
      fields: () => `<div class="ws-fields"><div class="ws-field ws-text"><label for="jf-ml-screen">Screen name</label><input id="jf-ml-screen" type="text" maxlength="12" value="${esc(screenName())}" placeholder="More"><small class="jf-ml-count" aria-hidden="true">${screenName().length}/12</small></div><p class="ws-note">Members see it on the menu bar. Short names fit best.</p></div>`,
      bind: host => {
        const input = host.querySelector('#jf-ml-screen'), count = host.querySelector('.jf-ml-count');
        const on = () => { if (count) count.textContent = `${input.value.length}/12`; applyName(input.value); };
        input?.addEventListener('input', on);
        return () => input?.removeEventListener('input', on);
      },
    };
    if (key === LAYOUT_KEY) return {
      open: () => { model.show('more'); return null; },
      fields: layoutFields,
      bind(host) {
        const onClick = event => {
          const option = event.target.closest('[data-ml-layout]');
          if (!option) return;
          applyLayout(option.dataset.mlLayout);
          host.querySelectorAll('[data-ml-layout]').forEach(o => o.setAttribute('aria-pressed', String(o === option)));
          rerender();
        };
        host.addEventListener('click', onClick);
        return () => host.removeEventListener('click', onClick);
      },
    };
    if (!model.morePages().includes(key)) return null;
    const kind = kindOf(key);
    if (full() && HUB.includes(key)) {
      const adapter = createHubAdapter({ ctx, model, page: key });
      return {
        open: () => { model.show(key); },
        fields: () => tileFields(key, `<div class="jf-hub-opts">${adapter.rows().filter(row => row.editable).map(row =>
          `<button type="button" class="jf-hub-opt" data-ml-part="${esc(row.key)}">${esc(row.name)}</button>`).join('')}</div>`),
        bind: host => bindParts(host, key, adapter),
      };
    }
    if (kind === 'builtin') {
      const gift = key === 'referral' && REFERRAL_GIFTS.find(([id]) => id === s.referralGift);
      const nested = full() && key === 'referral';
      const reward = key === 'referral' ? `<p class="jf-ml-reward"><span>${gift ? `Members and their friend both get <b>${esc(gift[1].toLowerCase())}</b>, from your Gifts in Hub.` : 'No Gift is linked yet, so the offer on this page is sample text.'}</span> <button type="button" class="jf-qlink" ${nested ? 'data-ml-part="offer"' : 'data-j-action="pf-referral"'} id="jf-ml-reward">${gift ? 'Change the Gift' : 'Choose a Gift'}</button></p>` : '';
      return {
        withEditor: true,
        // Vision's real page editor, whole, under the tile's fields (the About Us list card narrows the same editor; not here).
        open() {
          window.openBuiltInPageEditor?.(key);
          const node = document.querySelector(`.cp-detail[data-detail="bp-${key}"]`);
          node?.classList.remove('jf-bp-focus');
          return node;
        },
        fields: () => tileFields(key, reward),
        bind: host => nested ? bindParts(host, key, createHubAdapter({ ctx, model, page: key, referral: {
          gifts: REFERRAL_GIFTS,
          apply(id) {
            applyReferral(id);
            const [, name, , line] = REFERRAL_GIFTS.find(([value]) => value === id);
            host.querySelector('#jf-ml-sub').value = line;
            host.querySelector('.jf-ml-reward span').textContent = `Members and their friend both get ${name.toLowerCase()}, from your Gifts in Hub.`;
            host.querySelector('#jf-ml-reward').textContent = 'Change the Gift';
          },
        } })) : bindTile(host, key),
      };
    }
    if (kind === 'qr') return {
      open: () => { model.show('more'); window.openModal?.('qr'); return null; },
      fields: () => tileFields(key, `<div class="ws-fields"><label class="jf-ml-switch"><input type="checkbox" id="jf-ml-qr" ${s.qrHideCode ? '' : 'checked'}><span><b>Show the Member code under the QR code</b><small>Staff can type it in when the scanner can’t read the QR code. The code comes from Hub.</small></span></label></div>`),
      bind(host) {
        const off = bindTile(host, key), box = host.querySelector('#jf-ml-qr');
        const on = () => { s.qrHideCode = !box.checked; document.body.classList.toggle('jf-qr-nocode', s.qrHideCode); markDirty(); };
        box?.addEventListener('change', on);
        // Leaving My QR (next question, another page, Done) takes its sheet off the phone.
        return () => { off(); box?.removeEventListener('change', on); if (document.querySelector('.phone-modal.open[data-modal="qr"]')) window.closeModal?.(); };
      },
    };
    // Activity: a built-in page with no settings (Dec 10). The phone opens it; the panel only says so.
    if (kind === 'activity') return {
      open: () => { model.show('activity'); return null; },
      fields: () => full() ? tileFields(key, `<p class="ws-note">${esc(ACTIVITY_NOTE)}</p>`) : `<p class="ws-note">${esc(ACTIVITY_NOTE)}</p>`,
      bind: host => full() ? bindTile(host, key) : null,
    };
    if (kind === 'custom' && full()) return {
      withEditor: true,
      open: () => { model.show(key); return drill(key); },
      fields: () => tileFields(key),
      bind: host => bindTile(host, key),
    };
    if (kind === 'custom') return {
      open: () => { model.show(key); return null; },
      fields: () => tileFields(key, `<p class="ws-note">${sectionCount(key)} ${sectionCount(key) === 1 ? 'section' : 'sections'} on this page.</p><button type="button" class="br-button" data-j-action="pf-edit" data-value="${esc(key)}" id="jf-ml-edit-page">Edit what’s on this page</button>`),
      bind: host => bindTile(host, key),
    };
    const note = HUB.includes(key) ? 'What’s on it comes from Hub, so it stays up to date by itself.' : `It opens your ${esc(model.label(key))} screen, which you set up in its own step.`;
    // Menu only in More (no Menu tab, e.g. with website ordering): it is set up from here (Gal, Dec 1).
    if (full() && key === 'menu' && !model.navigation().tabs.includes('menu')) return menuPanel();
    if (key === 'menu' && !model.navigation().tabs.includes('menu')) return {
      open: () => { model.show('menu'); return null; },
      fields: () => tileFields(key, `<p class="ws-note">${model.valid('menu') ? 'Members open your menu from this tile.' : 'Your menu needs a source before Members can open it.'}</p><button type="button" class="br-button" data-j-action="child" data-value="menu" id="jf-ml-menu">${model.valid('menu') ? 'Change your Menu' : 'Set up your Menu'} →</button>`),
      bind: host => bindTile(host, key),
    };
    return {
      open: () => { model.show('more'); return null; },
      fields: () => tileFields(key, `<p class="ws-note">${note}</p>`),
      bind: host => bindTile(host, key),
    };
  }

  function addable() {
    const pages = model.morePages(), tabs = model.navigation().tabs;
    const keys = [...new Set([...Object.keys(WHAT), ...customPages().map(page => page.key)])].filter(key => !pages.includes(key) && tileOf(key) && (key !== 'menu' || s.order.kind !== 'native'));
    return [{ key: NEW_PAGE, name: 'A page of your own', what: 'Catering, gift cards, events… you name it', group: GROUPS[0], locked: false, flow: true },
      ...keys.map(key => ({ key, name: tileName(key), what: tabs.includes(key) ? 'Also in your menu bar' : key.startsWith('cpage-') ? 'Your own page' : WHAT[key], group: key.startsWith('cpage-') ? GROUPS[1] : groupOf(key), locked: false, flow: key === 'referral' }))];
  }
  function commit(key) {
    clearPreview();
    if (key === NEW_PAGE || !tileOf(key)) return null;
    model.mutate(() => {
      if (model.navigation().tabs.includes(key)) s.moreTabs = [...new Set([...s.moreTabs, key])];
      // Always last, where its preview showed it (a starter page that was hidden behind its tab would otherwise jump to the top).
      setMore([...model.morePages().filter(item => item !== key), key]);
    });
    return key;
  }
  let lastRemoved = null;
  function remove(key) {
    clearPreview();
    lastRemoved = { key, more: [...model.morePages()], tabs: [...s.moreTabs] };
    model.mutate(() => { s.moreTabs = s.moreTabs.filter(item => item !== key); setMore(model.morePages().filter(item => item !== key)); });
  }
  // Undo puts the page back exactly where it was.
  function undoRemove(key) {
    if (lastRemoved?.key !== key) return;
    const { more, tabs } = lastRemoved;
    lastRemoved = null;
    model.mutate(() => { s.moreTabs = tabs; setMore(more); });
  }
  function reorder(keys) {
    const pages = model.morePages();
    model.mutate(() => { s.moreOrder = keys.filter(key => pages.includes(key)); });
  }
  function valid() {
    const pages = model.morePages();
    if (!pages.length) return { ok: false, message: `${screenName()} is empty. Add a page, or take it out of your menu bar in Setup.` };
    const bad = pages.find(key => !model.valid(key));
    if (bad) return { ok: false, key: bad, message: bad.startsWith('cpage-') ? `${tileName(bad)} is empty. Add a section to it, or remove it.` : `${tileName(bad)}: ${model.reason(bad)}` };
    return { ok: true };
  }

  return {
    screen: 'more',
    home: 'more',
    rename: applyName,
    // Refer a Friend as its own tab asks the same question (guided/hub-list.js).
    applyReferral,
    referralGifts: REFERRAL_GIFTS,
    get noun() { return screenName(); },
    get title() { return `These are your ${screenName()} pages`; },
    intro: 'Members find these pages when they tap More. Drag to change the order; click one to set it up on the right.',
    itemNoun: ['page', 'pages'],
    addLabel: 'Add a page',
    groups: GROUPS,
    // Tiles sit two or three to a row, so each badge sits on its tile.
    pinsOnItems: true,
    rows,
    // The "Add a page" tiles (Gal, Dec 1): a picture of the page; your other screens get a little phone with their icon.
    thumb(key) {
      if (ART[key]) return ART[key];
      const icon = tileOf(key)?.querySelector('.t-ic')?.innerHTML || PAGE_ICON;
      return `${key.startsWith('cpage-') ? ART.page : ART.phone}<span class="jf-art-ic" aria-hidden="true">${icon}</span>`;
    },
    // A page with its own content needs a look before it is ready; screens and Hub pages are already set up elsewhere.
    needsSetup: key => ['builtin', 'custom'].includes(kindOf(key)) || (key === 'menu' && !model.navigation().tabs.includes('menu') && !model.valid('menu')),
    // Adding a page puts its tile on More and nudges "Set up" in the list; it doesn't take the next column by itself.
    quietAdd: true,
    target(key) {
      if (key === NAME_KEY) return `#bottom-nav .nav-item[data-nav="more"]`;
      if (key === LAYOUT_KEY) return `${PAGE} .more-grid`;
      if (key === NEW_PAGE) return `${PAGE} .more-tile.jf-more-preview`;
      return `${PAGE} .more-grid .more-tile[data-tile-key="${key}"], ${PAGE} .more-grid .more-tile[data-member-page="${key}"]`;
    },
    reorder,
    addable,
    lockNote: () => null,
    preview,
    clearPreview,
    previewKey: () => pv?.key ?? null,
    commit,
    remove,
    undoRemove,
    panel,
    valid,
    startFlow,
    flowAction,
    flowCard,
    inFlow: () => !!flow,
    flowStatus: () => flow ? `${screenName()} › ${flow.kind === 'referral' ? 'Refer a Friend' : flowPage()?.name || flow.name || 'New page'}` : null,
    leave: () => { endFlow(); },
  };
}
