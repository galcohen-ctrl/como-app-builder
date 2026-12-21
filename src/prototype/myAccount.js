import { SAMPLE_BALANCE, SAMPLE_GIFTS, formatPoints } from './hubSamples.js';
import { LANGUAGE_CATALOG } from './languageState.js';

/*
 * My account (approved design, Dec 10: design-canvas/open-pencil/my-account/my-account-F.prototype.html, header 1
 * compact). A fixed layout the merchant can only show or hide parts of (guided Account step, hub-list.js; switches live
 * in builtinPages.js state.account). Quick edits open a drawer, multi-step flows run as steps inside the drawer, and
 * Personal details is a page pushed inside My account. Activity is its own built-in page (data-page="activity").
 * Public: ctx.renderMyAccount(switches), window.myAccount.
 */

export const ACCOUNT_SWITCHES = { qr: true, progress: true, loyalty: true, gifts: false, wallet: true, referral: true, language: true, help: true, feedback: true };

const GOAL = 1500;
const MEMBER = {
  first: 'Dana', last: 'Levin', initials: 'DL', email: 'dana.levin@gmail.com', cc: '+1', phone: '(555) 019-2831',
  birthday: '1992-03-14', fav: 'Downtown', since: '2023', credit: '$12.50', referral: 'DANA-7K2Q',
};
const ORDERS = [
  { id: '#10482', date: '2026-12-08', when: 'Tue 8 Dec', how: 'Delivery', items: 'Wagyu Ramen, soft-boiled egg, sparkling water', qty: '1×', subtotal: '$18.00', tax: '$1.50', tip: '$2.50', total: '$22.00', status: 'Delivered', courier: 'Jordan M.', earned: 22 },
  { id: '#1042', date: '2026-11-27', when: 'Fri 27 Nov', how: 'Pickup at Downtown', items: 'Truffle burger and fries, cola', qty: '1×', subtotal: '$19.00', tax: '$2.00', tip: '$0.00', total: '$21.00', status: 'Picked up', earned: 21 },
  { id: '#0988', date: '2026-11-14', when: 'Sat 14 Nov', how: 'Delivery', items: 'Family box for 4, 2 brownies', qty: '1×', subtotal: '$51.00', tax: '$4.20', tip: '$6.00', total: '$61.20', status: 'Delivered', courier: 'Alex R.', earned: 61 },
  { id: '#0951', date: '2026-11-01', when: 'Sun 1 Nov', how: 'Pickup at Riverside', items: 'Green bowl, cold brew', qty: '1×', subtotal: '$14.00', tax: '$1.40', tip: '$0.00', total: '$15.40', status: 'Picked up', earned: 15 },
  { id: '#0930', date: '2026-10-23', when: 'Fri 23 Oct', how: 'Pickup at Downtown', items: 'Latte, almond croissant', qty: '1×', subtotal: '$9.00', tax: '$0.90', tip: '$0.00', total: '$9.90', status: 'Picked up', earned: 10 },
  { id: '#0902', date: '2026-10-10', when: 'Sat 10 Oct', how: 'Delivery', items: 'Wagyu ramen', qty: '1×', subtotal: '$15.00', tax: '$1.50', tip: '$0.00', total: '$16.50', status: 'Delivered', courier: 'Maya T.', earned: 17 },
];
const SAMPLE_ADDRESSES = [
  { id: 'addr-1', label: 'Home', line: '91 Orchard St, Apt 4B, New York, NY 10002', isDefault: true },
  { id: 'addr-2', label: 'Work', line: '245 Park Ave, Floor 12, New York, NY 10167', isDefault: false },
];
const SAMPLE_CARDS = [
  { id: 'card-1', brand: 'Visa', last4: '4242', exp: '08/28', isDefault: true },
  { id: 'card-2', brand: 'Mastercard', last4: '8819', exp: '11/27', isDefault: false },
];
const VISITS = [
  { date: '2026-12-03', when: 'Thu 3 Dec', how: 'In store at Downtown', total: '$32.00', earned: 32 },
  { date: '2026-11-22', when: 'Sun 22 Nov', how: 'In store at Riverside', total: '$14.80', earned: 15 },
];
const REWARDS = [
  { date: '2026-12-05', when: 'Sat 5 Dec', name: 'Free dessert', place: 'Downtown' },
  { date: '2026-11-30', when: 'Mon 30 Nov', name: 'Any regular drink', place: 'Downtown', spent: 450 },
];
const BONUS = [
  { date: '2026-12-01', when: 'Tue 1 Dec', label: 'Bonus points', t: 'Double points weekend', pts: 50 },
  { date: '2026-10-03', when: 'Sat 3 Oct', label: 'Points expired', t: 'Points older than 12 months', pts: -20 },
];
const CREDIT_EVENTS = [
  { date: '2026-11-22', when: 'Sun 22 Nov', label: 'Credit used', t: 'In store at Riverside', amt: '−$7.50' },
  { date: '2026-11-11', when: 'Wed 11 Nov', label: 'Credit added', t: 'Refund for order #0960', amt: '+$20.00' },
];
// Sample expiry, so the Activity balance strip shows the "Use them" nudge.
const EXPIRY = { pts: 120, on: '31 Mar 2027' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const EMPTY_BY = { purchases: 'No purchases yet.', points: 'No points activity yet.', rewards: 'No Gifts used or Point Shop items yet.', credit: 'No Credit activity yet.' };

const P = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
const I = {
  chev: '<svg class="ma-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>',
  ext: '<svg class="ma-ext" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 5h5v5M19 5l-8 8M18 14v5H5V6h5"/></svg>',
  back: P('<path d="m15 5-7 7 7 7"/>', 'stroke-width="2.2"'),
  user: P('<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1.2-3.5 4-5 7-5s5.8 1.5 7 5"/>'),
  inbox: P('<path d="M4 13V6h16v7"/><path d="M4 13h5l1 2h4l1-2h5v6H4z"/>'),
  receipt: P('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
  gift: P('<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18M12 9v11M12 9c-1.5-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3.5-2-5 1"/>'),
  wallet: P('<rect x="3.5" y="6" width="17" height="13" rx="2.5"/><path d="M3.5 10h17M16 14.5h1.5"/>'),
  share: P('<circle cx="7" cy="12" r="2.5"/><circle cx="17" cy="6.5" r="2.5"/><circle cx="17" cy="17.5" r="2.5"/><path d="m9.2 10.8 5.6-3M9.2 13.2l5.6 3"/>'),
  globe: P('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.7 2.5 14.3 0 17M12 3.5c-2.5 2.7-2.5 14.3 0 17"/>'),
  pin: P('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'),
  star: P('<path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z"/>'),
  reorder: P('<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7"/><path d="M20 4v4.7h-4.7"/><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.3"/><path d="M4 20v-4.7h4.7"/>'),
  pencil: P('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
  qr: P('<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/>'),
  chat: P('<path d="M5 5h14v10H9l-4 4z"/>'),
  help: P('<circle cx="12" cy="12" r="8.5"/><path d="M9.7 9.5a2.4 2.4 0 1 1 3.3 2.2c-.6.3-1 .8-1 1.5v.5"/><path d="M12 16.8h.01"/>'),
  doc: P('<path d="M7 3h7l4 4v14H7z"/><path d="M10 12h5M10 16h5"/>'),
  download: P('<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14"/>'),
  card: P('<rect x="2.5" y="5.5" width="19" height="13" rx="2"/><path d="M2.5 10h19M6 14.5h4"/>'),
  trash: P('<path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/>'),
};

const esc = (value) => String(value ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function initMyAccount(ctx = {}) {
  const screen = document.querySelector('#device-frame .device-screen');
  const shell = document.getElementById('app-shell');
  const page = () => shell?.querySelector('.app-page[data-page="account"]');
  const loginPage = () => shell?.querySelector('.app-page[data-page="login"]');
  const activityPage = () => shell?.querySelector('.app-page[data-page="activity"]');
  if (!screen || !shell || !page()) return {};

  const S = {
    on: { ...ACCOUNT_SWITCHES },
    prefs: { push: true, email: true, sms: false },
    addresses: SAMPLE_ADDRESSES.map((a) => ({ ...a })),
    cards: SAMPLE_CARDS.map((c) => ({ ...c })),
    pushStack: [],
    notifFilter: 'unread',
    social: { google: true, apple: false, facebook: false },
    stack: [], del: null, pushed: null, activityFrom: 'account', filter: 'all',
  };
  let lastHtml = '';
  let lastActivity = '';

  /* ---------- overlays: drawer, pushed page, toast (they sit over the phone screen) ---------- */
  const layer = document.createElement('div');
  layer.className = 'ma-layer';
  layer.innerHTML = `<section class="ma-push" aria-hidden="true" inert><div class="ma-page-head"><button type="button" class="ma-back" data-ma="pop">${I.back}<span>My account</span></button><h2 data-ma-push-title></h2></div><div class="ma-push-body" data-ma-push-body></div></section>
    <div class="ma-scrim" data-ma="close"></div>
    <div class="ma-sheet" role="dialog" aria-modal="true" aria-labelledby="ma-sheet-title" aria-hidden="true" tabindex="-1" inert><div class="ma-grabber" aria-hidden="true"></div><div data-ma-sheet-body></div></div>
    <div class="ma-toast" role="status" aria-live="polite"></div>`;
  screen.appendChild(layer);
  const push = layer.querySelector('.ma-push');
  const sheet = layer.querySelector('.ma-sheet');

  /* ---------- what the app offers ---------- */
  const model = () => window.journeyExperiment?.model;
  const guest = () => document.body.dataset.memberPreview === 'guest';
  const empty = () => document.body.hasAttribute('data-member-empty');
  const ordering = () => { const m = model(); return m?.hasOrdering ? !!m.hasOrdering() : !!m?.state?.order?.offered; };
  const locales = () => ctx.multiLanguage?.locales?.() || ['en'];
  const multiLang = () => locales().length > 1;
  // Credit shows by itself when the business uses it (no switch). The sample Hub business does.
  const usesCredit = () => model()?.state?.usesCredit !== false;
  const brand = () => document.getElementById('brand-name')?.textContent.trim() || 'Your Business';
  const B = () => `<span data-phone-brand>${esc(brand())}</span>`;
  const shown = (k) => (k === 'language' ? multiLang() && S.on.language : !!S.on[k]);
  const gifts = () => (empty() ? 0 : SAMPLE_GIFTS.length);
  const orders = () => (empty() || !ordering() ? [] : ORDERS);
  // Every event has one type (its label) and the filter chips it belongs to (Dec 10 spec).
  const activity = () => (empty() ? [] : [
    ...orders().map((o) => ({ k: 'order', label: o.how === 'Delivery' ? 'Online order, delivery' : 'Online order, pickup', date: o.date, when: o.when, t: o.items, how: o.how.replace(/^Pickup at /, ''), amt: o.total, pts: o.earned, id: o.id, tags: ['purchases', 'points'] })),
    ...VISITS.map((v) => ({ k: 'visit', label: 'In store', date: v.date, when: v.when, t: 'Visit', how: v.how.replace('In store at ', ''), amt: v.total, pts: v.earned, tags: ['purchases', 'points'] })),
    ...REWARDS.map((r) => ({ k: r.spent ? 'shop' : 'gift', label: r.spent ? 'Point Shop' : 'Gift used', date: r.date, when: r.when, t: r.name, how: r.place, pts: r.spent ? -r.spent : null, tags: r.spent ? ['rewards', 'points'] : ['rewards'] })),
    ...BONUS.map((b) => ({ k: b.pts < 0 ? 'expire' : 'bonus', label: b.label, date: b.date, when: b.when, t: b.t, how: '', pts: b.pts, tags: ['points'] })),
    ...(usesCredit() ? CREDIT_EVENTS : []).map((c) => ({ k: 'credit', label: c.label, date: c.date, when: c.when, t: c.t, how: '', amt: c.amt, tags: ['credit'] })),
  ].sort((a, b) => b.date.localeCompare(a.date)).map((a, i) => ({ ...a, key: `${a.k}-${a.date}-${i}` })));
  const FILTERS = () => [['all', 'All'], ['purchases', 'Purchases'], ['points', 'Points'], ['rewards', 'Rewards'], ...(usesCredit() ? [['credit', 'Credit']] : [])];
  const filtered = () => { const f = FILTERS().some(([k]) => k === S.filter) ? S.filter : 'all'; return f === 'all' ? activity() : activity().filter((a) => a.tags.includes(f)); };
  const ptsTxt = (p) => (p == null ? '' : `${p > 0 ? '+' : '−'}${formatPoints(Math.abs(p))} pts`);
  const pct = () => Math.min(100, Math.round((SAMPLE_BALANCE / GOAL) * 100));
  const toNext = () => Math.max(0, GOAL - SAMPLE_BALANCE);
  const currentLang = () => {
    const code = ctx.multiLanguage?.locale?.() || 'en';
    return LANGUAGE_CATALOG.find((l) => l.code === code)?.native || 'English';
  };

  /* ---------- markup ---------- */
  const row = (icon, title, sub, act, { part = '', end = I.chev, cls = '', extra = '' } = {}) => `<button type="button" class="ma-row ${cls}" data-ma="${act}"${part ? ` data-ma-part="${part}"` : ''}><span class="ma-ic">${I[icon]}</span><span class="ma-tx"><strong>${title}</strong>${sub ? `<small>${sub}</small>` : ''}</span>${extra}${end}</button>`;
  const extras = () => [usesCredit() ? `${esc(MEMBER.credit)} Credit` : '', gifts() ? `${gifts()} Gift${gifts() > 1 ? 's' : ''} ready` : ''].filter(Boolean).join(', ');
  const miniRing = () => {
    const C = 2 * Math.PI * 30, off = C * (1 - pct() / 100);
    return `<div class="ma-ring" data-ma-part="progress" role="img" aria-label="${toNext()} points to your next reward"><svg viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="30" fill="none" stroke="currentColor" stroke-opacity=".22" stroke-width="7"/><circle cx="36" cy="36" r="30" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}"/></svg><span class="ma-ring-in">${toNext()}<small>to go</small></span></div>`;
  };
  function hero() {
    return `<div class="ma-hero"><div class="ma-idrow"><div class="ma-av" aria-hidden="true">${esc(MEMBER.initials)}</div><div class="ma-tx"><strong>${esc(MEMBER.first)} ${esc(MEMBER.last)}</strong><span>Member since ${esc(MEMBER.since)}</span></div><button type="button" class="ma-editchip" data-ma="push:details" data-ma-part="details" aria-label="Edit personal details">${I.pencil}Edit</button></div></div>`;
  }
  function loyaltyBar() {
    const loy = shown('loyalty'), prog = shown('progress'), qr = shown('qr'), showGifts = shown('gifts'), g = gifts();
    if (!loy && !qr) return '';
    return `<div class="ma-summary-bar" data-ma-part="loyalty">
      ${loy ? `<button type="button" class="ma-summary-cell" data-ma="go:rewards"><small>Points balance</small><strong>${formatPoints(SAMPLE_BALANCE)} <span>pts</span></strong>${prog ? `<small>${toNext()} to next reward</small>` : ''}</button>` : ''}
      ${loy && showGifts ? `<button type="button" class="ma-summary-cell ma-summary-div" data-ma="go:gifts"><small>Gifts</small><strong>${g}</strong></button>` : ''}
      ${qr ? `<button type="button" class="ma-summary-qr" data-ma="qr" data-ma-part="qr" aria-label="Show QR code">${I.qr}</button>` : ''}
    </div>`;
  }
  const orderCard = (o) => `<div class="ma-card ma-order"><div class="ma-order-top"><strong>${esc(o.when)}</strong><span class="ma-chip">${esc(o.status)}</span></div><div class="ma-meta">${esc(o.how)}, order ${esc(o.id)}</div><div class="ma-items">${esc(o.items)}</div><div class="ma-order-foot"><span class="ma-pts"><b>${esc(o.total)}</b><span>+${o.earned} points</span></span><span style="display:inline-flex;gap:6px;"><button type="button" class="ma-btn ma-btn-plain ma-btn-sm" data-ma="orderd:${esc(o.id)}">Details</button><button type="button" class="ma-btn ma-btn-soft ma-btn-sm" data-ma="reorder:${esc(o.id)}">Order again</button></span></div></div>`;
  const ACT_ICON = { order: 'receipt', visit: 'pin', gift: 'gift', shop: 'star', bonus: 'star', expire: 'star', credit: 'wallet' };
  // The row is a container: the main area opens the detail drawer, and orders get their own Order again button below the
  // text (no nested buttons). Tapping it adds the order to the basket without opening the drawer.
  const actRow = (a) => {
    const o = a.id ? ORDERS.find((x) => x.id === a.id) : null;
    const reorder = o && ordering() && o.status !== 'Cancelled' ? `<button type="button" class="ma-btn ma-btn-soft ma-btn-sm ma-act-reorder" data-ma="reorder:${esc(o.id)}">${I.reorder}Order again</button>` : '';
    return `<div class="ma-row ma-act"><button type="button" class="ma-act-main" data-ma="actd:${a.key}"><span class="ma-ic">${I[ACT_ICON[a.k]]}</span><span class="ma-tx"><small class="ma-kind">${esc(a.label)}</small><strong>${esc(a.t)}</strong><small>${a.how ? `${esc(a.how)}, ` : ''}${esc(a.when)}</small></span><span class="ma-act-r">${a.amt ? `<b>${esc(a.amt)}</b>` : ''}${a.pts != null ? `<small class="${a.pts < 0 ? 'is-neg' : ''}">${ptsTxt(a.pts)}</small>` : ''}</span>${I.chev}</button>${reorder}</div>`;
  };
  const monthGroups = (list) => {
    const groups = new Map();
    list.forEach((a) => { const [y, m] = a.date.split('-'); const k = `${MONTHS[Number(m) - 1]} ${y}`; groups.set(k, [...(groups.get(k) || []), a]); });
    return [...groups].map(([k, rows]) => `<div class="ma-lbl">${k}</div><div class="ma-list">${rows.map(actRow).join('')}</div>`).join('');
  };
  const noActivity = () => `<div class="ma-card ma-empty"><strong>Nothing here yet</strong><p>Your visits${ordering() ? ', orders' : ''} and rewards show up here.</p>${ordering() ? '<button type="button" class="ma-btn ma-btn-primary ma-btn-sm" data-ma="go:order">Start an order</button>' : ''}</div>`;
  const noOrders = () => '<div class="ma-card ma-empty"><strong>No orders yet</strong><p>Your orders show up here, ready to order again.</p><button type="button" class="ma-btn ma-btn-primary ma-btn-sm" data-ma="go:order">Start an order</button></div>';

  function recent() {
    const all = activity().length ? '<button type="button" class="ma-link" data-ma="activity">All activity</button>' : '';
    if (ordering()) {
      const list = orders().slice(0, 5);
      return `<section data-ma-part="activity"><div class="ma-sec-head"><h2>Recent orders</h2>${all}</div>
        ${list.length ? `<div class="ma-carousel" data-ma-carousel>${list.map(orderCard).join('')}</div>${list.length > 1 ? `<div class="ma-dots" aria-hidden="true">${list.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}` : noOrders()}</section>`;
    }
    return `<section data-ma-part="activity"><div class="ma-sec-head"><h2>Recent activity</h2>${all}</div>
      ${activity().length ? `<div class="ma-list">${activity().slice(0, 3).map(actRow).join('')}</div>` : noActivity()}</section>`;
  }
  function member() {
    const inboxBadge = '<span class="ma-badge" data-inbox-count hidden></span>';
    const settingsRows = [
      `<button type="button" class="ma-row" data-ma="push:notifications" data-ma-part="inbox"><span class="ma-ic">${I.inbox}</span><span class="ma-tx"><strong>Notifications</strong></span>${inboxBadge}${I.chev}</button>`,
      row('receipt', 'Activity', '', 'activity', { part: 'activity' }),
      row('card', 'Payment methods', '', 'push:payments', { part: 'payments' }),
      row('pin', 'Saved addresses', '', 'push:addresses', { part: 'addresses' }),
      shown('wallet') ? row('wallet', 'Wallet pass', '', 'push:wallet', { part: 'wallet' }) : '',
      shown('referral') ? row('share', 'Refer a friend', '', 'push:referral', { part: 'referral' }) : '',
      shown('language') ? row('globe', 'Language', esc(currentLang()), 'sheet:language', { part: 'language' }) : '',
      row('doc', 'Data & Privacy', '', 'push:legal', { part: 'terms' }),
      shown('help') ? row('help', 'Help & support', '', 'push:help', { part: 'help' }) : '',
      shown('feedback') ? row('chat', 'Send feedback', '', 'push:feedback', { part: 'feedback' }) : '',
    ].filter(Boolean).join('');
    return `${hero()}
      <div class="ma-body">
      ${loyaltyBar()}
      ${recent()}
      <div class="ma-sec-head"><h2>Account settings</h2></div>
      <div class="ma-list">${settingsRows}</div>
      <div class="ma-foot-links"><button type="button" class="ma-danger" data-ma="sheet:signout" data-ma-part="signout">Sign out</button></div>
      </div>`;
  }
  // A guest has no My account page: the tab opens Sign in (Gal, Dec 10). Language and Help sit at its foot.
  function loginFoot() {
    const foot = shell.querySelector('[data-ma-login-foot]');
    if (!foot) return;
    const html = `${shown('language') ? `<button type="button" data-ma="sheet:language" data-ma-part="language">${I.globe}<span>${esc(currentLang())}</span></button>` : ''}${shown('help') ? `<button type="button" data-ma="sheet:help" data-ma-part="help">${I.help}<span>Help</span></button>` : ''}`;
    if (foot.dataset.html !== html) { foot.dataset.html = html; foot.innerHTML = html; }
  }

  /* ---------- pushed page: Personal details ---------- */
  const tog = (k, label, sub) => `<div class="ma-row"><span class="ma-tx"><strong>${label}</strong><small>${sub}</small></span><button type="button" class="ma-toggle" role="switch" aria-checked="${S.prefs[k]}" aria-label="${label}" data-ma="pref:${k}"></button></div>`;
  const social = (k, name) => `<div class="ma-row"><span class="ma-tx"><strong>${name}</strong><small>${S.social[k] ? 'Connected' : 'Not connected'}</small></span>${S.social[k] ? `<button type="button" class="ma-btn ma-btn-plain ma-btn-sm ma-danger" data-ma="unlink:${k}">Unlink</button>` : `<button type="button" class="ma-btn ma-btn-soft ma-btn-sm" data-ma="link:${k}">Connect</button>`}</div>`;
  const PAGES = {
    details: { title: 'Personal details', body: () => `
      <div class="ma-list ma-form">
        <label class="ma-field"><span>First name</span><input data-ma-dirty value="${esc(MEMBER.first)}" autocomplete="off"></label>
        <label class="ma-field"><span>Last name</span><input data-ma-dirty value="${esc(MEMBER.last)}" autocomplete="off"></label>
        <div class="ma-field"><span id="ma-mobile-l">Mobile</span><div class="ma-phone-in"><select data-ma-dirty aria-label="Country code"><option>${esc(MEMBER.cc)}</option><option>+44</option><option>+31</option><option>+972</option></select><input data-ma-dirty value="${esc(MEMBER.phone)}" aria-labelledby="ma-mobile-l" autocomplete="off"></div></div>
        <label class="ma-field"><span>Email</span><input data-ma-dirty type="email" value="${esc(MEMBER.email)}" autocomplete="off"></label>
        <label class="ma-field"><span>Birthday</span><input data-ma-dirty type="date" value="${esc(MEMBER.birthday)}"></label>
        <label class="ma-field"><span>Favourite location</span><select data-ma-dirty><option>Choose a location</option><option selected>Downtown</option><option>Riverside</option></select></label>
      </div>
      <p class="ma-note">These fields follow your Hub registration form, so they change per business. Changing email or mobile asks for a code.</p>
      <div class="ma-lbl">What ${B()} sends you</div>
      <div class="ma-list">${tog('push', 'Push notifications', 'Offers, Gifts and order updates')}${tog('email', 'Email', 'News and offers')}${tog('sms', 'SMS', 'Offers by text. Reply STOP any time. Message and data rates may apply.')}</div>
      <div class="ma-lbl">Sign-in methods</div>
      <div class="ma-list">${social('google', 'Google')}${social('apple', 'Apple')}${social('facebook', 'Facebook')}<div class="ma-row"><span class="ma-tx"><strong>Email or mobile code</strong><small>Always on</small></span></div></div>
      <p class="ma-meta ma-accepted">You accepted the ${B()} terms when you joined in ${esc(MEMBER.since)}.</p>
      <div class="ma-savebar" data-ma-savebar hidden><button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="save">Save changes</button></div>` },
    notifications: { title: 'Notifications', body: () => `
      <div class="ma-notif-tabs" role="tablist" aria-label="Filter notifications">
        <button type="button" role="tab" aria-selected="${S.notifFilter === 'unread'}" class="${S.notifFilter === 'unread' ? 'active' : ''}" data-ma="notif-filter:unread">Unread (3)</button>
        <button type="button" role="tab" aria-selected="${S.notifFilter === 'all'}" class="${S.notifFilter === 'all' ? 'active' : ''}" data-ma="notif-filter:all">All</button>
      </div>
      <div class="ma-list">
        <button type="button" class="ma-row" data-ma="inbox-modal"><span class="ma-ic">${I.gift}</span><span class="ma-tx"><strong>A little thank-you, just for you</strong><small>Your complimentary coffee is waiting · 12 min ago</small></span>${I.chev}</button>
        <button type="button" class="ma-row" data-ma="inbox-modal"><span class="ma-ic">${I.star}</span><span class="ma-tx"><strong>Your points are in</strong><small>You earned 120 points on your last visit · 1 hr ago</small></span>${I.chev}</button>
        ${S.notifFilter === 'all' ? `<button type="button" class="ma-row" data-ma="inbox-modal"><span class="ma-ic">${I.receipt}</span><span class="ma-tx"><strong>Always a pleasure to see you</strong><small>Your visit is saved in your account · Yesterday</small></span>${I.chev}</button>` : ''}
      </div>
      <p class="ma-note">Tap any notification to preview the CE-6529 single-item Reel, no-image fallback, no-CTA, or foreground toast.</p>` },
    payments: { title: 'Payment methods', body: () => `
      <p class="ma-note" style="margin-top:0;">Simulated tokenized cards only. Never enter real card details.</p>
      <div class="ma-list">${S.cards.map((c) => `<button type="button" class="ma-row" data-ma="push:card-manage:${esc(c.id)}"><span class="ma-ic">${I.card}</span><span class="ma-tx"><strong>${esc(c.brand)} •••• ${esc(c.last4)}${c.isDefault ? ' · Default' : ''}</strong><small>Expires ${esc(c.exp)}</small></span>${I.chev}</button>`).join('') || '<div class="ma-row"><span class="ma-tx"><small>No saved cards.</small></span></div>'}</div>
      <button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="push:card-add">+ Add a payment method</button>` },
    'card-add': { title: 'Add a payment method', body: () => `
      <p class="ma-note" style="margin-top:0;">Dummy preview only — no real card number is accepted, stored, or sent.</p>
      <div class="ma-card" style="padding:12px;font-size:11.5px;color:var(--p-text-muted);">Production uses your payment provider’s tokenized vault (FreedomPay / GP — CE-5591).</div>
      <button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="card-add-demo">Add sample Visa •••• 1111</button>` },
    'card-manage': { title: 'Manage card', body: (id) => {
      const c = S.cards.find((x) => x.id === id);
      if (!c) return '<p class="ma-note">Card not found.</p>';
      return `<div class="ma-card" style="padding:14px;margin-bottom:10px;"><strong>${esc(c.brand)} •••• ${esc(c.last4)}</strong><p class="ma-meta" style="margin:4px 0 0;">Expires ${esc(c.exp)}${c.isDefault ? ' · Default payment method' : ''}.</p></div>
      ${c.isDefault ? '' : `<button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="card-default:${esc(c.id)}">Set as default</button>`}
      <button type="button" class="ma-btn ma-btn-danger ma-btn-block" data-ma="card-remove-ask:${esc(c.id)}">Remove card</button>`;
    } },
    addresses: { title: 'Saved addresses', body: () => `
      <p class="ma-note" style="margin-top:0;">Choose your default delivery address. Preview data only.</p>
      <div class="ma-list">${S.addresses.map((a) => `<div class="ma-row"><span class="ma-ic">${I.pin}</span><span class="ma-tx"><strong>${esc(a.label)}${a.isDefault ? ' · Default' : ''}</strong><small>${esc(a.line)}</small></span>${a.isDefault ? '' : `<button type="button" class="ma-btn ma-btn-soft ma-btn-sm" data-ma="addr-default:${esc(a.id)}">Default</button>`}</div>`).join('')}</div>
      <button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="push:address-add">+ Add an address</button>` },
    'address-add': { title: 'Add an address', body: () => `
      <p class="ma-note" style="margin-top:0;">Preview only — saved in memory for this session.</p>
      <div class="ma-list ma-form">
        <label class="ma-field"><span>Label (optional)</span><input id="ma-addr-label" placeholder="Home, Work, etc."></label>
        <label class="ma-field"><span>Street address</span><input id="ma-addr-street" placeholder="123 Main St"></label>
        <label class="ma-field"><span>Apt / suite (optional)</span><input id="ma-addr-apt" placeholder="Apt 4B"></label>
        <label class="ma-field"><span>City, State, ZIP</span><input id="ma-addr-city" placeholder="New York, NY 10002"></label>
      </div>
      <button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="addr-save">Save address</button>` },
    legal: { title: 'Data & Privacy', body: () => `
      <p class="ma-note" style="margin-top:0;">Your data and the documents you agreed to.</p>
      <div class="ma-list">${docs(true)}</div>
      <div class="ma-list">${row('download', 'Request a copy of my data', 'We email you a report', 'sheet:report')}${row('trash', 'Deactivate or delete my account', '', 'sheet:delete-choose', { cls: 'ma-danger-row' })}</div>` },
    help: { title: 'Help & support', body: () => `
      <p class="ma-note" style="margin-top:0;">Questions about an order or your points? ${B()} answers these.</p>
      <div class="ma-list ma-form">
        <label class="ma-field"><span>Reason</span><select><option>Order issue</option><option>Missing points or Gift</option><option>Account &amp; login</option><option>Other</option></select></label>
        <label class="ma-field"><span>Message</span><textarea rows="3" placeholder="How can we help?"></textarea></label>
      </div>
      <button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="toast:Message sent (simulated)">Send message</button>
      <div class="ma-lbl">Other ways to reach us</div>
      <div class="ma-list"><button type="button" class="ma-row" data-ma="toast:Opens the phone app"><span class="ma-tx"><strong>Call support</strong><small>+1 (555) 010-0100</small></span></button><button type="button" class="ma-row" data-ma="toast:Opens Instagram DM (simulated)"><span class="ma-tx"><strong>Message us on Instagram</strong><small>@${esc(slug())}</small></span></button></div>` },
    wallet: { title: 'Wallet pass', body: () => `
      <p class="ma-note" style="margin-top:0;">Keep your ${B()} card in your phone's wallet and show it at the till.</p>
      <button type="button" class="ma-btn ma-btn-dark ma-btn-block" data-ma="toast:Opens Apple Wallet">Add to Apple Wallet</button>
      <button type="button" class="ma-btn ma-btn-soft ma-btn-block" data-ma="toast:Opens Google Wallet">Add to Google Wallet</button>` },
    referral: { title: 'Refer a friend', body: () => `
      <p class="ma-note" style="margin-top:0;">Share your code. When a friend joins, you both get a Gift.</p>
      <div class="ma-card ma-code">${esc(MEMBER.referral)}</div>
      <button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="toast:Opens the share sheet">Share invite</button>` },
    feedback: { title: 'Send feedback', body: () => `
      <p class="ma-note" style="margin-top:0;">${B()} reads this. For an order problem, Help is faster.</p>
      <div class="ma-list ma-form"><label class="ma-field"><span>Your message</span><textarea rows="4"></textarea></label></div>
      <button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="toast:Feedback sent">Send</button>` },
    orderd: { title: 'Order details', body: (id) => {
      const o = ORDERS.find((x) => x.id === id) || ORDERS[0];
      if (!o) return '<p class="ma-note">Order not found.</p>';
      const line = (label, val, strong = false) => `<div class="ma-row"><span class="ma-tx">${strong ? `<strong>${label}</strong>` : `<span>${label}</span>`}</span><b class="ma-val">${esc(val)}</b></div>`;
      return `<p class="ma-note" style="margin-top:0;">Order ${esc(o.id)} · ${esc(o.when)} · ${esc(o.how)} · <span class="ma-chip">${esc(o.status)}</span></p>
      <div class="ma-list">
        <div class="ma-row"><span class="ma-tx"><strong>${esc(o.qty || '1×')} ${esc(o.items)}</strong></span><b class="ma-val">${esc(o.subtotal || o.total)}</b></div>
        ${line('Subtotal', o.subtotal || o.total)}
        ${line('Tax', o.tax || '$0.00')}
        ${line('Tip', o.tip || '$0.00')}
        ${line('Total paid', o.total, true)}
      </div>
      ${o.how === 'Delivery' && o.courier ? `<div class="ma-list"><div class="ma-row"><span class="ma-ic">${I.pin}</span><span class="ma-tx"><small>Delivered by</small><strong>${esc(o.courier)}</strong></span></div></div>` : ''}
      <button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="reorder:${esc(o.id)}">Order again</button>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button type="button" class="ma-btn ma-btn-soft" data-ma="toast:Opens receipt preview (simulated)">View receipt</button>
        <button type="button" class="ma-btn ma-btn-soft" data-ma="push:help">Get help</button>
      </div>`;
    } },
  };

  /* ---------- drawers, with steps inside ---------- */
  const head = (title) => `<div class="ma-sheet-head">${S.stack.length > 1 ? `<button type="button" class="ma-back" data-ma="sback">${I.back}<span>Back</span></button>` : ''}</div><h3 id="ma-sheet-title">${title}</h3>`;
  const docs = (all) => `${row('doc', 'Terms of use', '', 'web:Terms of use', { end: I.ext })}${row('doc', 'Privacy policy', '', 'web:Privacy policy', { end: I.ext })}${all ? row('doc', 'Loyalty terms', '', 'web:Loyalty terms', { end: I.ext }) : ''}`;
  const slug = () => brand().toLowerCase().replace(/[^a-z0-9]+/g, '') || 'yourbusiness';
  const DRAWERS = {
    legal: () => `${head('Terms and privacy')}<p>Your data and the documents you agreed to.</p>
      <div class="ma-list">${row('download', 'Get a copy of my data', 'We email you a report', 'step:report')}${row('trash', 'Deactivate or delete my account', '', 'step:delete-choose', { cls: 'ma-danger-row' })}</div>
      <div class="ma-list">${docs(true)}</div>`,
    'legal-guest': () => `${head('Terms and privacy')}<div class="ma-list">${docs(false)}</div>`,
    report: () => `${head('Get a copy of my data')}<p>We'll email a report of the data collected about you since you joined, within 7 days. You can ask once a month.</p>
      <label class="ma-field"><span>Send it to</span><input type="email" value="${esc(MEMBER.email)}" autocomplete="off"></label>
      <button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="done:Report requested. It arrives within 7 days.">Send my report</button>`,
    'delete-choose': () => `${head('Deactivate or delete')}<p>Choose what you want to do.</p>
      <div class="ma-list" role="radiogroup" aria-label="Deactivate or delete">
        <button type="button" class="ma-choice" role="radio" aria-checked="${S.del === 'deactivate'}" data-ma="del:deactivate"><span class="ma-radio"></span><span class="ma-tx"><strong>Deactivate my account</strong><small>Your account pauses and you stop collecting points. Nothing is deleted. You can come back any time by signing in again.</small></span></button>
        <button type="button" class="ma-choice" role="radio" aria-checked="${S.del === 'delete'}" data-ma="del:delete"><span class="ma-radio"></span><span class="ma-tx"><strong>Delete my account and data</strong><small>${B()} removes your account and personal details. If they haven't within 14 days, Como deletes them for them.</small></span></button>
      </div>
      <button type="button" class="ma-btn ma-btn-danger ma-btn-block" data-ma="step:delete-confirm" ${S.del ? '' : 'disabled'}>Continue</button>`,
    'delete-confirm': () => {
      const del = S.del === 'delete', g = gifts();
      const lines = del
        ? [`You lose ${formatPoints(SAMPLE_BALANCE)} points${g ? ` and ${g} Gift${g === 1 ? '' : 's'}` : ''}`, 'Your order history and details are removed', `${B()} stops sending you messages`, `Ask ${B()} first if you want to use your points`]
        : ['Your points and Gifts are kept, but follow the usual expiry rules', "You can't collect or use points while paused", 'Sign in again any time to come back'];
      return `${head(del ? 'Delete your account?' : 'Deactivate your account?')}
      <div class="ma-list">${lines.map((t) => `<div class="ma-row"><span class="ma-tx"><span class="ma-plain">${t}</span></span></div>`).join('')}</div>
      <p>We sent a 4-digit code to ${esc(MEMBER.email.replace(/^(.).*(@.*)$/, '$1•••$2'))} to make sure it's you.</p>
      <div class="ma-code-in">${[1, 2, 3, 4].map((n) => `<input inputmode="numeric" maxlength="1" aria-label="Code digit ${n}">`).join('')}</div>
      <button type="button" class="ma-btn ma-btn-danger ma-btn-block" data-ma="${del ? 'deleted' : 'deactivated'}">${del ? 'Delete my account' : 'Deactivate my account'}</button>
      <button type="button" class="ma-btn ma-btn-plain ma-btn-block" data-ma="close">Keep my account</button>`;
    },
    web: (t) => `<div class="ma-webbar"><button type="button" class="ma-back" data-ma="close">Done</button><span class="ma-url">${t === 'Loyalty terms' ? `${esc(slug())}.com/loyalty-terms` : 'privacy.comosense.com'}</span><span class="ma-webbar-pad"></span></div>
      <div class="ma-doc"><h3 id="ma-sheet-title">${esc(t)}</h3><p class="ma-meta">Web view. The real document loads here from your legal page or Como's.</p>
      <h4>1. Who we are</h4><p>Placeholder text standing in for the legal document.</p><h4>2. What we collect</h4><p>Placeholder text standing in for the legal document.</p><h4>3. Your choices</h4><p>Placeholder text standing in for the legal document.</p></div>`,
    wallet: () => `${head('Wallet pass')}<p>Keep your ${B()} card in your phone's wallet and show it at the till.</p>
      <button type="button" class="ma-btn ma-btn-dark ma-btn-block" data-ma="done:Opens Apple Wallet">Add to Apple Wallet</button>
      <button type="button" class="ma-btn ma-btn-soft ma-btn-block" data-ma="done:Opens Google Wallet">Add to Google Wallet</button>`,
    referral: () => `${head('Refer a friend')}<p>Share your code. When a friend joins, you both get a Gift.</p>
      <div class="ma-card ma-code">${esc(MEMBER.referral)}</div>
      <button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="done:Opens the share sheet">Share invite</button>`,
    language: () => `${head('Language')}<div class="ma-list">${locales().map((code) => { const l = LANGUAGE_CATALOG.find((x) => x.code === code); const on = code === (ctx.multiLanguage?.locale?.() || 'en'); return `<button type="button" class="ma-row" data-ma="lang:${code}" aria-pressed="${on}"><span class="ma-tx"><strong>${esc(l?.native || code)}</strong></span>${on ? '<span class="ma-link">Selected</span>' : ''}</button>`; }).join('')}</div>`,
    help: () => `${head('Help &amp; support')}<p>Questions about an order or your points? ${B()} answers these.</p>
      <label class="ma-field"><span>Reason</span><select><option>Order issue</option><option>Missing points or Gift</option><option>Account &amp; login</option><option>Other</option></select></label>
      <label class="ma-field"><span>Message</span><textarea rows="3" placeholder="How can we help?"></textarea></label>
      <button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="done:Message sent (simulated)">Send message</button>
      <div class="ma-lbl">Other ways to reach us</div>
      <div class="ma-list"><button type="button" class="ma-row" data-ma="done:Opens the phone app"><span class="ma-tx"><strong>Call support</strong><small>+1 (555) 010-0100</small></span></button><button type="button" class="ma-row" data-ma="done:Opens Instagram DM (simulated)"><span class="ma-tx"><strong>Message us on Instagram</strong><small>@${esc(slug())}</small></span></button></div>`,
    addresses: () => `${head('Saved addresses')}<p>Choose your default delivery address. Preview data only.</p>
      <div class="ma-list">${S.addresses.map((a) => `<div class="ma-row"><span class="ma-ic">${I.pin}</span><span class="ma-tx"><strong>${esc(a.label)}${a.isDefault ? ' · Default' : ''}</strong><small>${esc(a.line)}</small></span>${a.isDefault ? '' : `<button type="button" class="ma-btn ma-btn-soft ma-btn-sm" data-ma="addr-default:${esc(a.id)}">Default</button>`}</div>`).join('')}</div>
      <button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="step:address-add">+ Add an address</button>`,
    'address-add': () => `${head('Add an address')}<p>Preview only — saved in memory for this session.</p>
      <label class="ma-field"><span>Label (optional)</span><input id="ma-addr-label" placeholder="Home, Work, etc."></label>
      <label class="ma-field"><span>Street address</span><input id="ma-addr-street" placeholder="123 Main St"></label>
      <label class="ma-field"><span>Apt / suite (optional)</span><input id="ma-addr-apt" placeholder="Apt 4B"></label>
      <label class="ma-field"><span>City, State, ZIP</span><input id="ma-addr-city" placeholder="New York, NY 10002"></label>
      <button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="addr-save">Save address</button>`,
    payments: () => `${head('Payment methods')}<p>Simulated tokenized cards only. Never enter real card details.</p>
      <div class="ma-list">${S.cards.map((c) => `<button type="button" class="ma-row" data-ma="card-manage:${esc(c.id)}"><span class="ma-ic">${I.card}</span><span class="ma-tx"><strong>${esc(c.brand)} •••• ${esc(c.last4)}${c.isDefault ? ' · Default' : ''}</strong><small>Expires ${esc(c.exp)}</small></span>${I.chev}</button>`).join('') || '<div class="ma-row"><span class="ma-tx"><small>No saved cards.</small></span></div>'}</div>
      <button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="step:card-add">+ Add a payment method</button>`,
    'card-add': () => `${head('Add a payment method')}<p>Dummy preview only — no real card number is accepted, stored, or sent.</p>
      <div class="ma-card" style="padding:10px 12px;margin-bottom:8px;font-size:11px;color:var(--p-text-muted);">Production uses your payment provider’s tokenized vault (FreedomPay / GP — CE-5591).</div>
      <button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="card-add-demo">Add sample Visa •••• 1111</button>`,
    'card-manage': (id) => {
      const c = S.cards.find((x) => x.id === id);
      if (!c) return head('Manage card');
      return `${head(`${esc(c.brand)} •••• ${esc(c.last4)}`)}<p>Expires ${esc(c.exp)}${c.isDefault ? ' · Default payment method' : ''}.</p>
      ${c.isDefault ? '' : `<button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="card-default:${esc(c.id)}">Set as default</button>`}
      <button type="button" class="ma-btn ma-btn-danger ma-btn-block" data-ma="card-remove-ask:${esc(c.id)}">Remove card</button>`;
    },
    'card-remove': (id) => {
      const c = S.cards.find((x) => x.id === id);
      return `${head('Remove this card?')}<p>Remove ${esc(c ? `${c.brand} •••• ${c.last4}` : 'this card')} from your saved payment methods?</p>
      <button type="button" class="ma-btn ma-btn-danger ma-btn-block" data-ma="card-remove-confirm:${esc(id)}">Remove card</button>
      <button type="button" class="ma-btn ma-btn-plain ma-btn-block" data-ma="sback">Keep card</button>`;
    },
    orderd: (id) => {
      const o = ORDERS.find((x) => x.id === id) || ORDERS[0];
      if (!o) return head('Order details');
      const line = (label, val, strong = false) => `<div class="ma-row"><span class="ma-tx">${strong ? `<strong>${label}</strong>` : `<span>${label}</span>`}</span><b class="ma-val">${esc(val)}</b></div>`;
      return `${head(`Order ${esc(o.id)}`)}<p class="ma-meta ma-sub">${esc(o.when)} · ${esc(o.how)} · <span class="ma-chip">${esc(o.status)}</span></p>
      <div class="ma-list">
        <div class="ma-row"><span class="ma-tx"><strong>${esc(o.qty || '1×')} ${esc(o.items)}</strong></span><b class="ma-val">${esc(o.subtotal || o.total)}</b></div>
        ${line('Subtotal', o.subtotal || o.total)}
        ${line('Tax', o.tax || '$0.00')}
        ${line('Tip', o.tip || '$0.00')}
        ${line('Total paid', o.total, true)}
      </div>
      ${o.how === 'Delivery' && o.courier ? `<div class="ma-list"><div class="ma-row"><span class="ma-ic">${I.pin}</span><span class="ma-tx"><small>Delivered by</small><strong>${esc(o.courier)}</strong></span></div></div>` : ''}
      <button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="reorder:${esc(o.id)}">Order again</button>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">
        <button type="button" class="ma-btn ma-btn-soft" data-ma="toast:Opens receipt preview (simulated)">View receipt</button>
        <button type="button" class="ma-btn ma-btn-soft" data-ma="step:help">Get help</button>
      </div>`;
    },
    feedback: () => `${head('Send feedback')}<p>${B()} reads this. For an order problem, Help is faster.</p><label class="ma-field"><span>Your message</span><textarea rows="4"></textarea></label><button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="done:Feedback sent">Send</button>`,
    actd: (key) => {
      const a = activity().find((x) => x.key === key);
      if (!a) return head('Activity');
      const o = a.id ? ORDERS.find((x) => x.id === a.id) : null;
      const line = (label, value, cls = '') => `<div class="ma-row"><span class="ma-tx"><strong>${label}</strong></span><b class="ma-val ${cls}">${value}</b></div>`;
      return `${head(esc(a.label))}<p class="ma-meta ma-sub">${esc(a.when)}${a.how ? `, ${esc(a.how)}` : ''}</p>
      <div class="ma-list">${o ? `<div class="ma-row"><span class="ma-tx"><strong>Items</strong><small>${esc(o.items)}</small></span></div><div class="ma-row"><span class="ma-tx"><strong>Order</strong><small>${esc(o.id)}, ${esc(o.status)}</small></span></div>` : `<div class="ma-row"><span class="ma-tx"><strong>${esc(a.t)}</strong></span></div>`}
      ${a.amt ? line('Amount', esc(a.amt)) : ''}${a.pts != null ? line('Points', ptsTxt(a.pts), a.pts < 0 ? '' : 'is-pos') : ''}</div>
      ${o ? `<button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="reorder:${esc(o.id)}">Order again</button>` : ''}
      <p class="ma-meta ma-wrong">Something wrong? <button type="button" class="ma-link" data-ma="step:help">Contact ${B()}</button></p>`;
    },
    signout: () => `${head('Sign out?')}<p>You can keep ordering as a guest. Your points stay on your account.</p>
      <button type="button" class="ma-btn ma-btn-primary ma-btn-block" data-ma="signout">Sign out</button><button type="button" class="ma-btn ma-btn-plain ma-btn-block" data-ma="close">Cancel</button>`,
  };

  /* ---------- render ---------- */
  function syncHero() {
    const on = page()?.classList.contains('active') && !guest() && !S.pushed && shell.scrollTop < (page().querySelector('.ma-hero')?.offsetHeight || 0) - 8;
    screen.classList.toggle('ma-hero-top', !!on);
  }
  function render() {
    const root = page()?.querySelector('[data-ma-root]');
    if (!root) return;
    const html = guest() ? '' : member();
    if (html !== lastHtml) {
      lastHtml = html;
      root.innerHTML = html;
      root.classList.toggle('is-guest', guest());
      window.syncInboxBadges?.();
    }
    renderActivity();
    loginFoot();
    if (S.pushed && PAGES[S.pushed]) layer.querySelector('[data-ma-push-title]').textContent = PAGES[S.pushed].title;
    syncHero();
  }
  // Activity (Dec 10 spec): balance strip, single-select filter chips (Member-side only), rows grouped by month, and a
  // detail drawer per row. The filter goes back to All when the Member leaves the page.
  function renderActivity() {
    const p = activityPage();
    if (!p) return;
    const back = S.activityFrom === 'more' ? esc(model()?.label?.('more') || 'More') : S.activityFrom === 'home' ? 'Home' : 'My account';
    let body;
    if (guest()) {
      body = '<div class="ma-card ma-empty"><strong>Log in to see your activity</strong><p>Your visits, orders and rewards show up here once you log in.</p><button type="button" class="ma-btn ma-btn-primary ma-btn-sm" data-ma="go:login">Join and earn</button></div>';
    } else {
      const strip = `<div class="ma-balstrip"><div><span class="ma-big">${formatPoints(empty() ? 0 : SAMPLE_BALANCE)}</span> points${usesCredit() && !empty() ? `<span class="ma-cr">${esc(MEMBER.credit)} Credit</span>` : ''}</div>${empty() ? '' : `<p>${EXPIRY.pts} points expire on ${esc(EXPIRY.on)}. <button type="button" class="ma-link" data-ma="go:rewards">Use them</button></p>`}</div>`;
      const chips = `<div class="ma-chips" role="tablist" aria-label="Filter activity">${FILTERS().map(([k, l]) => `<button type="button" role="tab" class="ma-chipf" aria-selected="${S.filter === k}" data-ma="filter:${k}">${l}</button>`).join('')}</div>`;
      const list = filtered();
      body = !activity().length ? strip + noActivity()
        : `${strip}${chips}${list.length ? `${monthGroups(list)}<button type="button" class="ma-btn ma-btn-soft ma-btn-block ma-older" data-ma="toast:Loads older activity">Show older activity</button>` : `<div class="ma-card ma-empty"><p class="ma-flat">${EMPTY_BY[S.filter]}</p></div>`}`;
    }
    const html = `<div class="ma-page-head"><button type="button" class="ma-back" data-ma="activity-back">${I.back}<span>${back}</span></button><h2>Activity</h2></div><div class="ma-body ma-activity">${body}</div>`;
    if (html !== lastActivity) { lastActivity = html; p.innerHTML = html; }
  }

  /* ---------- behaviour ---------- */
  let toastTimer;
  function toast(message) {
    if (!message) return;
    const t = layer.querySelector('.ma-toast');
    t.textContent = message;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 1900);
  }
  function go(key) {
    closeSheet(); popPage(true);
    const m = model();
    if (m?.show) m.show(key); else window.showPhonePage?.(key);
  }
  function setOpen(el, open) {
    el.classList.toggle('open', open);
    el.setAttribute('aria-hidden', String(!open));
    el.inert = !open;
  }
  function renderSheet(dir) {
    const [kind, arg] = S.stack[S.stack.length - 1];
    sheet.querySelector('[data-ma-sheet-body]').innerHTML = `<div class="ma-step ${dir === 'back' ? 'is-back' : ''}">${DRAWERS[kind](arg)}</div>`;
    sheet.classList.toggle('is-tall', kind === 'web');
    sheet.scrollTop = 0;
  }
  function openSheet(kind, arg) {
    S.stack = [[kind, arg]];
    renderSheet();
    layer.classList.add('sheet-open');
    setOpen(sheet, true);
    sheet.focus({ preventScroll: true });
  }
  function step(kind, arg) { S.stack.push([kind, arg]); renderSheet(); }
  function closeSheet() {
    if (!S.stack.length) return;
    layer.classList.remove('sheet-open');
    setOpen(sheet, false);
    S.stack = []; S.del = null;
  }
  // The pushed page covers the same area as the app's scroll view, so the menu bar stays put.
  function renderPushed() {
    const entry = S.pushStack[S.pushStack.length - 1];
    if (!entry) return;
    const [key, arg] = entry;
    const def = PAGES[key];
    if (!def) return;
    const prev = S.pushStack.length > 1
      ? PAGES[S.pushStack[S.pushStack.length - 2][0]]?.title || 'Back'
      : S.returnPage === 'home' ? 'Home' : S.returnPage === 'menu' ? 'Order' : 'My account';
    const backSpan = layer.querySelector('.ma-push .ma-back span');
    if (backSpan) backSpan.textContent = prev;
    layer.querySelector('[data-ma-push-title]').textContent = def.title;
    layer.querySelector('[data-ma-push-body]').innerHTML = def.body(arg);
    layer.querySelector('[data-ma-push-body]').scrollTop = 0;
  }
  function pushPage(key, arg = '') {
    const [k, a = arg] = key.includes(':') ? key.split(/:(.*)/s) : [key, arg];
    if (!PAGES[k]) return;
    S.pushed = k;
    S.pushStack.push([k, a]);
    push.style.top = `${shell.offsetTop}px`;
    push.style.height = `${shell.offsetHeight}px`;
    renderPushed();
    setOpen(push, true);
    shell.classList.add('ma-pushed');
    syncHero();
  }
  function popPage(instant = false) {
    if (!S.pushed) return;
    if (!instant && S.pushStack.length > 1) {
      S.pushStack.pop();
      S.pushed = S.pushStack[S.pushStack.length - 1][0];
      renderPushed();
      return;
    }
    const backTo = !instant ? S.returnPage : null;
    S.returnPage = null;
    if (instant) push.classList.add('no-anim');
    setOpen(push, false);
    shell.classList.remove('ma-pushed');
    S.pushed = null;
    S.pushStack = [];
    if (instant) requestAnimationFrame(() => push.classList.remove('no-anim'));
    syncHero();
    if (backTo) window.showPhonePage?.(backTo);
  }
  function setMemberState(state) {
    const button = document.querySelector(`.px-preview-state [data-member-state="${state}"]`);
    if (button) button.click(); else document.body.dataset.memberPreview = state;
    render();
  }
  function openActivity(from, filter = 'all') {
    S.activityFrom = from;
    S.filter = filter;
    lastActivity = '';
    go('activity');
  }

  document.addEventListener('click', (event) => {
    const target = event.target.closest('[data-ma]');
    if (!target || !screen.contains(target) || target.disabled) return;
    const [action, arg = ''] = target.dataset.ma.split(/:(.*)/s);
    if (action === 'inbox') return; // inbox.js opens the shared Inbox sheet (data-inbox-open).
    event.preventDefault();
    if (action === 'go') {
      if (arg === 'gifts') {
        document.body.dataset.giftsFrom = 'account';
        const gb = shell.querySelector('[data-gifts-back]');
        if (gb) gb.textContent = '‹ My account';
      }
      go(arg);
    }
    else if (action === 'qr') { closeSheet(); window.openModal?.('qr'); }
    else if (action === 'push') pushPage(arg);
    else if (action === 'pop') popPage();
    else if (action === 'activity') openActivity('account');
    else if (action === 'activity-back') go(S.activityFrom === 'more' ? 'more' : S.activityFrom === 'home' ? 'home' : 'account');
    else if (action === 'sheet') openSheet(arg);
    else if (action === 'step') step(arg);
    else if (action === 'sback') { S.stack.pop(); renderSheet('back'); }
    else if (action === 'web') step('web', arg);
    else if (action === 'close') closeSheet();
    else if (action === 'done') { closeSheet(); toast(arg); }
    else if (action === 'toast') toast(arg);
    else if (action === 'del') { S.del = arg; renderSheet(); }
    else if (action === 'deleted' || action === 'deactivated') { closeSheet(); setMemberState('guest'); toast(action === 'deleted' ? 'Deletion requested' : 'Account deactivated'); }
    else if (action === 'signout') { closeSheet(); setMemberState('guest'); toast('Signed out'); }
    else if (action === 'pref') { S.prefs[arg] = !S.prefs[arg]; target.setAttribute('aria-checked', String(S.prefs[arg])); }
    else if (action === 'link' || action === 'unlink') {
      S.social[arg] = action === 'link';
      layer.querySelector('[data-ma-push-body]').innerHTML = PAGES.details.body();
      toast(`${arg[0].toUpperCase()}${arg.slice(1)} ${action === 'link' ? 'connected' : 'unlinked'}`);
    } else if (action === 'save') { layer.querySelector('[data-ma-savebar]').hidden = true; toast('Saved. Check your new email for a code'); }
    else if (action === 'reorder') { go('order'); toast(`Order ${arg} added to your basket`); }
    else if (action === 'notif-filter') { S.notifFilter = arg; renderPushed(); }
    else if (action === 'inbox-modal') { window.openModal?.('inbox'); document.querySelector('[data-inbox-open]')?.click(); }
    else if (action === 'orderd') pushPage('orderd', arg);
    else if (action === 'addr-default') {
      S.addresses = S.addresses.map((a) => ({ ...a, isDefault: a.id === arg }));
      const chosen = S.addresses.find((a) => a.id === arg);
      if (chosen) document.dispatchEvent(new CustomEvent('como:address-changed', { detail: { line: chosen.line } }));
      if (S.pushed) renderPushed(); else renderSheet();
      toast('Default address updated (simulated)');
    } else if (action === 'addr-save') {
      const street = layer.querySelector('#ma-addr-street')?.value.trim();
      const city = layer.querySelector('#ma-addr-city')?.value.trim();
      if (!street) { toast('Enter a street address'); return; }
      const label = layer.querySelector('#ma-addr-label')?.value.trim() || 'Saved place';
      const apt = layer.querySelector('#ma-addr-apt')?.value.trim();
      const line = [street, apt, city].filter(Boolean).join(', ');
      S.addresses.push({ id: `addr-${Date.now()}`, label, line, isDefault: false });
      document.dispatchEvent(new CustomEvent('como:address-changed', { detail: { line } }));
      if (S.pushed) popPage(); else { S.stack.pop(); renderSheet('back'); }
      render();
      toast('Address saved for this preview session');
    } else if (action === 'card-manage') pushPage('card-manage', arg);
    else if (action === 'card-default') {
      S.cards = S.cards.map((c) => ({ ...c, isDefault: c.id === arg }));
      if (S.pushed) popPage(); else { S.stack.pop(); renderSheet('back'); }
      render();
      toast('Default card updated (simulated)');
    } else if (action === 'card-add-demo') {
      S.cards.push({ id: `card-${Date.now()}`, brand: 'Visa', last4: '1111', exp: '04/30', isDefault: false });
      if (S.pushed) popPage(); else { S.stack.pop(); renderSheet('back'); }
      render();
      toast('Sample dummy card added (preview only)');
    } else if (action === 'card-remove-ask') openSheet('card-remove', arg);
    else if (action === 'card-remove-confirm') {
      S.cards = S.cards.filter((c) => c.id !== arg);
      closeSheet();
      if (S.pushed) popPage();
      render();
      toast('Card removed (simulated)');
    }
    else if (action === 'actd') { if (S.stack.length) step('actd', arg); else openSheet('actd', arg); }
    else if (action === 'filter') { S.filter = arg; renderActivity(); if (event.detail === 0) activityPage()?.querySelector(`[data-ma="filter:${arg}"]`)?.focus({ preventScroll: true }); }
    else if (action === 'lang') {
      const select = document.querySelector('[data-jf-member-language]');
      if (select) { select.value = arg; select.dispatchEvent(new Event('change', { bubbles: true })); } else ctx.multiLanguage?.setLocale?.(arg);
      closeSheet(); render();
    }
  });
  document.addEventListener('input', (event) => {
    if (event.target.matches?.('[data-ma-dirty]') && push.contains(event.target)) layer.querySelector('[data-ma-savebar]').hidden = false;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (S.stack.length) { closeSheet(); event.preventDefault(); } else if (S.pushed && push.contains(document.activeElement)) { popPage(); event.preventDefault(); }
  });
  document.addEventListener('scroll', (event) => {
    const c = event.target;
    if (c === shell) { syncHero(); return; }
    if (!(c instanceof Element) || !c.matches('[data-ma-carousel]')) return;
    const w = (c.firstElementChild?.getBoundingClientRect().width || 1) + 8;
    const i = Math.round(c.scrollLeft / w);
    c.parentElement.querySelectorAll('.ma-dots i').forEach((dot, j) => dot.classList.toggle('on', j === i));
  }, true);
  // More's Activity tile opens Activity with "More" as its way back.
  document.addEventListener('click', (event) => {
    const tile = event.target.closest('.app-page[data-page="more"] .more-tile[data-tile-key="activity"]');
    if (tile) { S.activityFrom = 'more'; lastActivity = ''; renderActivity(); }
  }, true);

  // Leaving My account closes its drawer and pushed page; showing it re-renders with the latest app setup.
  const watch = (el, onShow, onHide) => el && new MutationObserver(() => (el.classList.contains('active') ? onShow() : onHide())).observe(el, { attributes: true, attributeFilter: ['class'] });
  watch(page(), () => { if (guest()) { loginFoot(); window.showPhonePage?.('login'); loginPage()?.setAttribute('data-from-tab', ''); return; } render(); }, () => { closeSheet(); popPage(true); syncHero(); });
  // Opened from the My account tab, Sign in is the tab's own page, so it has no back arrow on its first screen.
  // Leaving Sign in starts it over next time.
  watch(loginPage(), () => {}, () => {
    const l = loginPage();
    l.removeAttribute('data-from-tab');
    l.dataset.loginView = 'welcome';
    l.querySelectorAll('.px-login-view').forEach((v) => { v.hidden = v.dataset.view !== 'welcome'; });
  });
  watch(activityPage(), renderActivity, () => { S.filter = 'all'; closeSheet(); renderActivity(); });
  new MutationObserver(() => { closeSheet(); popPage(true); if (guest() && page()?.classList.contains('active')) window.showPhonePage?.('login'); render(); }).observe(document.body, { attributes: true, attributeFilter: ['data-member-preview', 'data-member-empty'] });

  function renderMyAccount(switches) {
    if (switches) S.on = { ...ACCOUNT_SWITCHES, ...switches };
    render();
  }
  function openOrderDetails(idxOrId) {
    const o = typeof idxOrId === 'number' ? ORDERS[idxOrId] || ORDERS[0] : ORDERS.find((x) => x.id === idxOrId) || ORDERS[0];
    if (!o) return;
    const active = shell.querySelector('.app-page.active')?.dataset.page;
    S.returnPage = active && active !== 'account' ? active : null;
    if (!page()?.classList.contains('active')) window.showPhonePage?.('account');
    pushPage('orderd', o.id);
  }
  function openSavedAddresses() {
    const active = shell.querySelector('.app-page.active')?.dataset.page;
    S.returnPage = active && active !== 'account' ? active : null;
    if (!page()?.classList.contains('active')) window.showPhonePage?.('account');
    pushPage('addresses');
  }
  window.myAccount = { render: renderMyAccount, setMemberState, state: S, openSheet, pushPage, popPage, closeSheet, openActivity, openOrderDetails, openSavedAddresses };
  window.renderMyAccount = renderMyAccount;
  render();
  return { renderMyAccount };
}
