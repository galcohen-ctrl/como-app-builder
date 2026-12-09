// Every page a merchant can put in the menu bar gets the same guided step (Gal, Dec 2): "This is your X page", its parts
// top to bottom, and one quick question. Three SCREEN ADAPTERS for the list card engine (see about-list.js):
// - Hub pages (My Gifts, Point Shop, Share Credit, Refer a Friend): parts whose content comes from Hub say so ("From Hub")
//   and link to Hub; the page title and intro line are the merchant's; one question each.
// - Account (was Profile): the rows Members see, some switchable, some always there (Sign out, Delete account, Terms).
// - A page of your own: starts with a Top banner (photo, heading, a few lines) so the merchant only fills it in.
import { esc } from '../journey-copy.js';
import './hub-list.css';

const has = value => String(value ?? '').trim().length > 0;
const TITLE_KEY = '__title';
const OFF = 'jf-hub-off';

// Page title and intro line, the row every one of these pages starts with.
function titleRow(name, intro) {
  return { key: TITLE_KEY, name: 'Page title', what: `“${name}” · ${intro}`, question: 'What should this page be called?', pinned: true, unnumbered: true, locked: false, removable: false, editable: true };
}
function titlePanel({ model, page, get, set }) {
  return {
    open: () => { model.show(page); return null; },
    fields: () => { const { title, intro } = get(); return `<div class="ws-fields">
      <div class="ws-field ws-text"><label for="jf-hub-title">Page title</label><input id="jf-hub-title" type="text" maxlength="24" value="${esc(title)}"></div>
      <div class="ws-field ws-text"><label for="jf-hub-intro">Line under it</label><input id="jf-hub-intro" type="text" maxlength="48" value="${esc(intro)}"></div>
      <p class="ws-note">Members see both at the top of the page.</p></div>`; },
    bind(host) {
      const title = host.querySelector('#jf-hub-title'), intro = host.querySelector('#jf-hub-intro');
      const on = () => set({ title: title.value, intro: intro.value });
      title?.addEventListener('input', on); intro?.addEventListener('input', on);
      return () => { title?.removeEventListener('input', on); intro?.removeEventListener('input', on); };
    },
  };
}
// A part whose content lives in Hub: what it shows, and the way to change it.
function hubPanel({ ctx, model, page, what }) {
  return {
    open: () => { model.show(page); return null; },
    fields: () => `<div class="ws-fields"><p class="ws-note">${esc(what)} It comes from Hub, so change it there and the app follows.</p>
      <button type="button" class="jf-hub-edit" data-hub-edit>Edit in Hub <span aria-hidden="true">↗</span></button></div>`,
    bind(host) {
      const button = host.querySelector('[data-hub-edit]');
      const on = () => ctx.showToast?.('In the live Builder this opens Hub in a new tab.');
      button?.addEventListener('click', on);
      return () => button?.removeEventListener('click', on);
    },
  };
}
// The page's header line (title + intro), kept per page in the journey state.
function headerCopy({ s, page, defaults }) {
  const head = () => document.querySelector(`#app-shell .app-page[data-page="${page}"] .px-phone-page-head > div`);
  const get = () => ({ ...defaults, ...(s.hubCopy?.[page] || {}) });
  const paint = () => {
    const el = head(), { title, intro } = get();
    if (!el) return;
    el.querySelector('strong').textContent = has(title) ? title : defaults.title;
    const line = el.querySelector('span');
    if (line) { line.textContent = intro; line.hidden = !has(intro); }
  };
  const set = value => { s.hubCopy = { ...(s.hubCopy || {}), [page]: { ...get(), ...value } }; paint(); };
  return { get, set, paint };
}

/* ------------------------------------------------------------------ Hub pages */

const HUB = {
  gifts: {
    title: 'My Gifts', intro: 'Rewards ready to enjoy',
    parts: [
      { key: 'summary', name: 'Gifts waiting', what: 'How many Gifts the Member has', sel: '.px-gift-hero', hub: true, removable: true },
      { key: 'tabs', name: 'Gift tabs', sel: '.px-filter-row', question: 'Which tabs should Members see?', removable: false },
      { key: 'list', name: 'Gift list', what: 'Each Gift with its Use button', sel: '.px-gift-list', hub: true },
    ],
  },
  'point-shop': {
    title: 'Points Shop', intro: 'Turn points into something good',
    parts: [
      { key: 'balance', name: 'Points balance', what: 'The Member’s points and how close the next reward is', sel: '.px-points-wallet', hub: true, removable: true },
      { key: 'how', name: '“How points work” link', sel: '.px-section-head > button', question: 'What should the points link say?', removable: true },
      { key: 'rewards', name: 'Rewards to choose', what: 'Each reward and what it costs in points', sel: '.px-shop-grid', hub: true },
    ],
  },
  'share-credit': {
    title: 'Share Credit', intro: 'A little treat, from you',
    parts: [
      { key: 'balance', name: 'Credit balance', what: 'How much credit the Member can share', sel: '.member-credit-balance', hub: true },
      { key: 'message', name: 'Heading and text', sel: '.member-story-content > h1, .member-story-content > p', question: 'What should the page say?', removable: true },
      { key: 'amounts', name: 'Quick amounts', sel: '.member-credit-amounts', question: 'Which amounts can Members pick with one tap?', removable: false },
      { key: 'form', name: 'Send form', what: 'Their email, the amount and an optional note · always shown', sel: '.member-credit-form', fixed: true },
    ],
  },
  referral: {
    title: 'Refer a Friend', intro: 'Share something worth returning to',
    parts: [
      { key: 'offer', name: 'The offer', sel: '.px-referral-hero', question: 'Which Gift do the Member and their friend get?', removable: false },
      { key: 'how', name: 'How it works', what: 'Three short steps', sel: '.px-how-it-works', fixed: true, removable: true },
      { key: 'stats', name: 'Friends joined', what: 'How many friends joined and what the Member earned', sel: '.px-referral-stats', hub: true, removable: true },
    ],
  },
};
const GIFT_TABS = [['used', 'Used'], ['expired', 'Expired']];

export function createHubAdapter({ ctx, model, page, referral }) {
  const s = model.state, def = HUB[page], PAGE = `#app-shell .app-page[data-page="${page}"]`;
  const copy = headerCopy({ s, page, defaults: { title: def.title, intro: def.intro } });
  const off = () => (s.hubOff ||= {})[page] ||= [];
  const els = part => [...document.querySelectorAll(def.parts.find(p => p.key === part).sel.split(',').map(sel => `${PAGE} ${sel.trim()}`).join(','))];

  // Phone parts get data-jf-part so the outline and badges know what a row stands for.
  function tag() { def.parts.forEach(p => els(p.key).forEach(el => { el.dataset.jfPart = p.key; el.classList.toggle(OFF, off().includes(p.key)); })); }

  // The one question of each page drives the phone straight away.
  const gifts = () => ({ used: true, expired: true, ...(s.hubGiftTabs || {}) });
  function paintGifts() {
    const tabs = gifts(), row = document.querySelector(`${PAGE} .px-filter-row`);
    if (!row) return;
    const [, used, expired] = row.querySelectorAll('button');
    if (used) used.hidden = !tabs.used;
    if (expired) expired.hidden = !tabs.expired;
    row.classList.toggle(OFF, !tabs.used && !tabs.expired);
  }
  const amounts = () => s.hubAmounts || [10, 25, 50];
  function paintAmounts() {
    document.querySelectorAll(`${PAGE} [data-credit-amount]`).forEach((button, i) => { const n = amounts()[i]; button.dataset.creditAmount = n; button.textContent = n; });
  }
  const shareCopy = () => ({ heading: 'Make their day.', text: 'Share some of your credit with someone you love.', ...(s.hubShareCopy || {}) });
  function paintShare() {
    const { heading, text } = shareCopy(), h = document.querySelector(`${PAGE} .member-story-content > h1`), p = document.querySelector(`${PAGE} .member-story-content > p`);
    if (h) h.textContent = heading;
    if (p) p.textContent = text;
  }
  const howLabel = () => s.hubHowLabel || 'How points work';
  function paintHow() { const b = document.querySelector(`${PAGE} .px-section-head > button`); if (b) b.textContent = howLabel(); }
  function paint() {
    copy.paint();
    if (page === 'gifts') paintGifts();
    if (page === 'share-credit') { paintAmounts(); paintShare(); }
    if (page === 'point-shop') paintHow();
    tag();
  }

  const offerName = () => referral?.gifts?.find(([id]) => id === s.referralGift)?.[1];
  function whatOf(p) {
    if (p.what) return p.what;
    if (p.key === 'tabs') { const t = gifts(), on = ['Available', ...GIFT_TABS.filter(([k]) => t[k]).map(([, n]) => n)]; return on.length > 1 ? on.join(' · ') : 'Available only, no tabs'; }
    if (p.key === 'how') return `A link: “${howLabel()}”`;
    if (p.key === 'message') return `“${shareCopy().heading}”`;
    if (p.key === 'amounts') return `${amounts().join(' · ')} credits`;
    if (p.key === 'offer') return offerName() ? `Both get ${offerName().toLowerCase()} · a Gift from Hub` : 'Choose a Gift from Hub';
    return '';
  }

  function rows() {
    paint();
    const { title, intro } = copy.get();
    return [titleRow(title, intro), ...def.parts.filter(p => !off().includes(p.key)).map(p => ({
      key: p.key, name: p.name, what: whatOf(p), question: p.question || p.name, hub: !!p.hub,
      pinned: false, locked: false, editable: !p.fixed, removable: !!p.removable,
    }))];
  }

  const field = (id, label, value, type = 'text', extra = '') => `<div class="ws-field ws-text"><label for="${id}">${label}</label><input id="${id}" type="${type}" value="${esc(value)}" ${extra}></div>`;
  function questionPanel(part) {
    const show = () => { model.show(page); return null; };
    const live = (host, handler) => { const on = event => handler(event, host); host.addEventListener('input', on); host.addEventListener('click', on); return () => { host.removeEventListener('input', on); host.removeEventListener('click', on); }; };
    if (part === 'tabs') return { open: show,
      fields: () => `<div class="ws-fields"><p class="ws-note">Available is always there. Used and Expired help Members find a Gift they already had.</p>
        ${GIFT_TABS.map(([k, n]) => `<div class="ws-field ws-toggle"><span id="jf-hub-tab-${k}-l">${n}</span><button type="button" class="ws-switch" role="switch" id="jf-hub-tab-${k}" data-hub-tab="${k}" aria-checked="${gifts()[k]}" aria-labelledby="jf-hub-tab-${k}-l"></button></div>`).join('')}</div>`,
      bind: host => live(host, event => {
        const sw = event.type === 'click' && event.target.closest('[data-hub-tab]');
        if (!sw) return;
        const on = sw.getAttribute('aria-checked') !== 'true';
        sw.setAttribute('aria-checked', String(on));
        s.hubGiftTabs = { ...gifts(), [sw.dataset.hubTab]: on };
        paintGifts();
      }) };
    if (part === 'how') return { open: show,
      fields: () => `<div class="ws-fields">${field('jf-hub-how', 'Link text', howLabel(), 'text', 'maxlength="24"')}<p class="ws-note">It opens how your points work, as set in Hub.</p></div>`,
      bind: host => live(host, event => { if (event.type === 'input' && event.target.id === 'jf-hub-how') { s.hubHowLabel = event.target.value || 'How points work'; paintHow(); } }) };
    if (part === 'message') return { open: show,
      fields: () => { const c = shareCopy(); return `<div class="ws-fields">${field('jf-hub-share-h', 'Heading', c.heading, 'text', 'maxlength="40"')}<div class="ws-field ws-text"><label for="jf-hub-share-p">Text</label><textarea id="jf-hub-share-p" rows="2" maxlength="120">${esc(c.text)}</textarea></div></div>`; },
      bind: host => live(host, event => {
        if (event.type !== 'input') return;
        if (event.target.id === 'jf-hub-share-h') s.hubShareCopy = { ...shareCopy(), heading: event.target.value };
        else if (event.target.id === 'jf-hub-share-p') s.hubShareCopy = { ...shareCopy(), text: event.target.value };
        else return;
        paintShare();
      }) };
    if (part === 'amounts') return { open: show,
      fields: () => `<div class="ws-fields"><div class="jf-hub-amounts">${amounts().map((n, i) => field(`jf-hub-amount-${i}`, `Amount ${i + 1}`, n, 'number', 'min="1" max="999"')).join('')}</div><p class="ws-note">Members can still type any amount up to their balance.</p></div>`,
      bind: host => live(host, event => {
        const m = event.type === 'input' && /^jf-hub-amount-(\d)$/.exec(event.target.id);
        if (!m) return;
        const n = Math.max(1, Math.min(999, Math.round(Number(event.target.value) || 0)));
        if (!event.target.value) return;
        const next = [...amounts()]; next[Number(m[1])] = n; s.hubAmounts = next;
        paintAmounts();
      }) };
    if (part === 'offer') return { open: show,
      fields: () => `<div class="ws-fields"><p class="ws-note">The Member and their friend both get it. These are Gifts from your Hub.</p><div class="jf-hub-opts" role="group" aria-label="Gift for both">
        ${(referral?.gifts || []).map(([id, name]) => `<button type="button" class="jf-hub-opt" id="jf-hub-offer-${id}" data-hub-offer="${id}" aria-pressed="${s.referralGift === id}">${esc(name)}</button>`).join('')}</div></div>`,
      bind: host => live(host, event => {
        const opt = event.type === 'click' && event.target.closest('[data-hub-offer]');
        if (!opt) return;
        referral?.apply(opt.dataset.hubOffer);
        host.querySelectorAll('[data-hub-offer]').forEach(o => o.setAttribute('aria-pressed', String(o === opt)));
        tag();
      }) };
    return null;
  }

  function panel(part) {
    if (part === TITLE_KEY) return titlePanel({ model, page, get: copy.get, set: copy.set });
    const p = def.parts.find(item => item.key === part);
    if (!p || p.fixed) return null;
    return p.hub ? hubPanel({ ctx, model, page, what: `${p.what}.` }) : questionPanel(part);
  }
  const setOff = (part, value) => { s.hubOff = { ...(s.hubOff || {}), [page]: value ? [...new Set([...off(), part])] : off().filter(k => k !== part) }; tag(); };

  return {
    screen: page,
    home: page,
    get noun() { return copy.get().title || def.title; },
    get title() { return `This is your ${copy.get().title || def.title} page`; },
    intro: 'Members see these parts from top to bottom. Parts marked From Hub show what’s in Hub; click a part to see or change it.',
    itemNoun: ['part', 'parts'],
    addLabel: 'Add a part',
    addHint: () => 'Put back a part you took off',
    groups: ['Parts you can add'],
    sortable: false,
    previewable: false,
    rows,
    target: part => part === TITLE_KEY ? `${PAGE} .px-phone-page-head > div` : `${PAGE} [data-jf-part="${part}"]`,
    reorder: () => {},
    addable: () => def.parts.filter(p => off().includes(p.key)).map(p => ({ key: p.key, name: p.name, what: whatOf(p), group: 'Parts you can add', locked: false })),
    lockNote: () => null,
    preview: () => null,
    clearPreview: () => {},
    previewKey: () => null,
    commit: part => { setOff(part, false); return part; },
    remove: part => setOff(part, true),
    undoRemove: part => setOff(part, false),
    panel,
    valid() {
      if (page === 'referral' && !s.referralGift) return { ok: false, key: 'offer', message: 'Choose which Gift from Hub the Member and their friend get.', short: 'Choose the Gift', action: 'Choose it' };
      return { ok: true };
    },
  };
}

/* -------------------------------------------------------------------- Account */

// Rows Members see on Account. `toggle` drives Vision's own Account switches (builtinPages.js); the rest are phone rows.
const ACCOUNT = [
  { key: 'card', name: 'Membership card', what: 'Name, tier and points balance', sel: '.px-membership-card', hub: true },
  { key: 'profile', name: 'Edit profile', what: 'Name, email, phone and birthday', sel: '.px-profile-actions button[data-phone-action="Edit profile opened"]', toggle: 'settings' },
  { key: 'gifts', name: 'Gifts and Point Shop', what: 'Shortcuts to the Member’s Gifts and points', sel: '.px-profile-actions button[onclick*="gifts"], .px-membership-balance > button', toggle: 'gifts' },
  { key: 'orders', name: 'Order history', what: 'Past orders and Order again', sel: '.px-profile-actions button[onclick*="orders"]', toggle: 'orders', needs: 'ordering' },
  { key: 'notifications', name: 'Notifications', what: 'Messages, rewards and order updates', sel: '.px-profile-list .inbox-entry' },
  { key: 'language', name: 'Language', what: 'Members pick one of your app languages', sel: '.jf-acc-language', needs: 'languages' },
  { key: 'terms', name: 'Terms and privacy', what: 'Your terms and privacy policy', sel: '.jf-acc-terms', hub: true, always: true },
  { key: 'signout', name: 'Sign out', what: 'Always shown', sel: '.px-sign-out', always: true },
  { key: 'delete', name: 'Delete account', what: 'Always shown · Apple requires it', sel: '.jf-acc-delete', always: true },
];

export function createAccountAdapter({ ctx, model }) {
  const s = model.state, page = 'account', PAGE = `#app-shell .app-page[data-page="${page}"]`;
  const copy = headerCopy({ s, page, defaults: { title: 'Account', intro: 'Membership and preferences' } });
  const off = () => s.accountOff ||= [];
  const allowed = row => row.needs === 'ordering' ? !!s.order?.offered : row.needs === 'languages' ? ctx.multiLanguage.locales().length > 1 : true;
  const shown = row => allowed(row) && (row.always || !off().includes(row.key));

  // Vision's base Account omits MVP-only decisions (such as Delete account), so shape it once.
  function prepare() {
    const root = document.querySelector(PAGE);
    if (!root || root.dataset.jfAccount) return;
    root.dataset.jfAccount = '1';
    const rows = [...root.querySelectorAll('.px-profile-list > button')];
    const byText = text => rows.find(b => b.querySelector('strong')?.textContent.trim().startsWith(text));
    byText('Language')?.classList.add('jf-acc-language');
    byText('Privacy')?.classList.add('jf-acc-terms');
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'px-sign-out jf-acc-delete';
    del.dataset.phoneAction = 'Delete account opened';
    del.textContent = 'Delete account';
    root.querySelector('.px-sign-out:not(.jf-acc-delete)')?.after(del);
  }
  const els = row => [...document.querySelectorAll(row.sel.split(',').map(sel => `${PAGE} ${sel.trim()}`).join(','))];
  function paint() {
    prepare();
    copy.paint();
    const toggles = Object.fromEntries(ACCOUNT.filter(r => r.toggle).map(r => [r.toggle, shown(r)]));
    const current = window.exportBuiltInPages?.().pages?.account || {};
    if (Object.entries(toggles).some(([k, v]) => current[k] !== v) || current.payments) window.importBuiltInPages?.({ pages: { account: { ...toggles, payments: false } } });
    ACCOUNT.forEach(row => els(row).forEach(el => { el.dataset.jfPart = row.key; if (!row.toggle) el.classList.toggle(OFF, !shown(row)); }));
    // "Use points" on the card follows Gifts and Point Shop too.
    document.querySelector(`${PAGE} .px-membership-balance > button`)?.classList.toggle(OFF, !shown(ACCOUNT[2]));
  }
  const setOff = (key, value) => { s.accountOff = value ? [...new Set([...off(), key])] : off().filter(k => k !== key); paint(); };

  function rows() {
    paint();
    const { title, intro } = copy.get();
    return [titleRow(title, intro), ...ACCOUNT.filter(shown).map(r => ({
      key: r.key, name: r.name, what: r.hub ? r.what : r.what, question: r.name, hub: !!r.hub,
      pinned: false, locked: false, editable: !!r.hub, removable: !r.always && !r.hub,
    }))];
  }
  return {
    screen: page,
    home: page,
    get noun() { return copy.get().title || 'Account'; },
    get title() { return `This is your ${copy.get().title || 'Account'} page`; },
    intro: 'Members open it from their picture at the top of the app, and from the menu bar if you put it there. Take off a row Members don’t need; the last three are always there.',
    itemNoun: ['row', 'rows'],
    addLabel: 'Add a row',
    addHint: () => 'Put back a row you took off',
    groups: ['Rows you can add'],
    sortable: false,
    previewable: false,
    rows,
    target: key => key === TITLE_KEY ? `${PAGE} .px-phone-page-head > div` : `${PAGE} [data-jf-part="${key}"]`,
    reorder: () => {},
    addable: () => ACCOUNT.filter(r => allowed(r) && !shown(r)).map(r => ({ key: r.key, name: r.name, what: r.what, group: 'Rows you can add', locked: false })),
    lockNote: () => (s.order?.offered ? null : 'Order history shows once Members can order in the app.'),
    preview: () => null,
    clearPreview: () => {},
    previewKey: () => null,
    commit: key => { setOff(key, false); return key; },
    remove: key => setOff(key, true),
    undoRemove: key => setOff(key, false),
    panel(key) {
      if (key === TITLE_KEY) return titlePanel({ model, page, get: copy.get, set: copy.set });
      const row = ACCOUNT.find(r => r.key === key);
      return row?.hub ? hubPanel({ ctx, model, page, what: `${row.what}.` }) : null;
    },
    valid: () => ({ ok: true }),
  };
}

/* ---------------------------------------------------------- A page of your own */

const TEXT_SAMPLE = 'Write what Members should read here.';
export function createCustomPageAdapter({ ctx, model, page }) {
  const s = model.state, PAGE = `#app-shell .app-page[data-page="${page}"]`;
  const sections = () => window.customPageSections?.(page) || [];
  const starter = () => (s.cpageStarter ||= {})[page];
  const name = () => window.getCustomPages?.().find(p => p.key === page)?.name || 'Your page';
  const stash = {};
  // A new page starts with a Top banner so the merchant only fills it in (Gal, Dec 2): a photo and heading, then a few lines.
  function seed() {
    if (starter() || sections().length) return;
    const image = window.addCustomPageSection?.(page, 'image', { heading: name() });
    const text = window.addCustomPageSection?.(page, 'text', { heading: '', body: TEXT_SAMPLE });
    s.cpageStarter = { ...(s.cpageStarter || {}), [page]: { image, text } };
  }
  // The starter's two sections read as one part, the Top banner, while both are still there.
  const isTop = () => { const st = starter(), keys = sections().map(x => x.key); return !!st && keys[0] === st.image && keys[1] === st.text; };
  const drillOf = key => document.querySelector(`.cp-detail[data-detail="imgbanner-${key.replace('image-banner-', '')}"]`);
  const setInput = (input, value) => { if (!input || input.value === value) return; input.value = value; input.dispatchEvent(new Event('input', { bubbles: true })); };
  const kindName = { image: 'Photo banner', text: 'Text', promo: 'Promo cards', divider: 'Divider' };

  function rows() {
    seed();
    const list = sections(), top = isTop();
    const out = [];
    list.forEach((sec, i) => {
      if (top && i === 1) return;
      if (top && i === 0) {
        const body = sections()[1]?.data.body;
        out.push({ key: 'top', name: 'Top banner', what: has(body) && body !== TEXT_SAMPLE ? 'A photo, a heading and a few lines' : 'Add a photo and write a few lines', question: 'What should Members see first?', editable: true, removable: true });
        return;
      }
      const kind = sec.data.type;
      const what = kind === 'image' ? (has(sec.data.heading) ? `“${sec.data.heading}”` : 'A photo') : kind === 'text' ? (has(sec.data.heading) ? `“${sec.data.heading}”` : 'A heading and a few lines') : '';
      out.push({ key: sec.key, name: kindName[kind] || 'Section', what, question: kind === 'text' ? 'What should Members read?' : 'Which photo?', editable: kind === 'image' || kind === 'text', removable: true });
    });
    return out.map(r => ({ pinned: false, locked: false, ...r }));
  }
  const keysOf = key => key === 'top' ? [starter().image, starter().text] : [key];

  function photoField(imageKey) {
    const drill = drillOf(imageKey), src = drill?.querySelector('.hb-preview')?.getAttribute('src');
    return `<div class="ws-field"><span>Photo</span><div class="ws-thumbs">${src ? `<img src="${esc(src)}" alt="">` : ''}</div><button type="button" class="ws-media-btn" data-cp-photo="${esc(imageKey)}">${src ? 'Change photo' : 'Choose a photo'}</button></div>`;
  }
  function fieldsFor(key) {
    const list = sections(), byKey = k => list.find(x => x.key === k);
    const parts = [];
    for (const k of keysOf(key)) {
      const sec = byKey(k);
      if (!sec) continue;
      if (sec.data.type === 'image') parts.push(photoField(k), `<div class="ws-field ws-text"><label for="jf-cp-h-${k}">Heading</label><input id="jf-cp-h-${k}" type="text" maxlength="40" data-cp-head="${esc(k)}" value="${esc(drillOf(k)?.querySelector('.hb-head')?.value || '')}"></div>`);
      if (sec.data.type === 'text') {
        if (key !== 'top') parts.push(`<div class="ws-field ws-text"><label for="jf-cp-th-${k}">Heading</label><input id="jf-cp-th-${k}" type="text" maxlength="40" data-cp-text="heading" data-cp-key="${esc(k)}" value="${esc(sec.data.heading || '')}"></div>`);
        const body = sec.data.body === TEXT_SAMPLE ? '' : sec.data.body || '';
        parts.push(`<div class="ws-field ws-text"><label for="jf-cp-tb-${k}">${key === 'top' ? 'A few lines' : 'Text'}</label><textarea id="jf-cp-tb-${k}" rows="3" maxlength="400" placeholder="${TEXT_SAMPLE}" data-cp-text="body" data-cp-key="${esc(k)}">${esc(body)}</textarea></div>`);
      }
    }
    return `<div class="ws-fields">${parts.join('')}</div>`;
  }
  function bindFields(host) {
    const onInput = event => {
      const t = event.target;
      if (t.dataset.cpHead) setInput(drillOf(t.dataset.cpHead)?.querySelector('.hb-head'), t.value);
      if (t.dataset.cpText) {
        const sec = sections().find(x => x.key === t.dataset.cpKey);
        setInput(sec?.row.querySelector(`[data-inline="${t.dataset.cpText}"]`), t.dataset.cpText === 'body' && !has(t.value) ? TEXT_SAMPLE : t.value);
      }
    };
    const onClick = event => {
      const b = event.target.closest('[data-cp-photo]');
      if (!b) return;
      const drill = drillOf(b.dataset.cpPhoto), file = drill?.querySelector('.hb-file'), preview = drill?.querySelector('.hb-preview');
      if (!file) return;
      // When Vision has read the photo, the panel shows it too.
      const watch = new MutationObserver(() => { const src = preview.getAttribute('src'); if (!src) return; watch.disconnect(); b.textContent = 'Change photo'; b.previousElementSibling.innerHTML = `<img src="${esc(src)}" alt="">`; });
      watch.observe(preview, { attributes: true, attributeFilter: ['src'] });
      file.click();
    };
    host.addEventListener('input', onInput);
    host.addEventListener('click', onClick);
    return () => { host.removeEventListener('input', onInput); host.removeEventListener('click', onClick); };
  }

  return {
    screen: page,
    home: page,
    get noun() { return name(); },
    get title() { return `This is your ${name()} page`; },
    intro: 'It starts with a Top banner. Fill it in, then add more parts if you need them.',
    itemNoun: ['part', 'parts'],
    addLabel: 'Add a part',
    addHint: () => 'A photo banner or more text',
    groups: ['Parts you can add'],
    sortable: false,
    previewable: false,
    rows,
    target: key => keysOf(key).map(k => `${PAGE} [data-widget="${k}"]`).join(', '),
    reorder: () => {},
    addable: () => [{ key: 'add-image', name: 'Photo banner', what: 'A photo with a heading', group: 'Parts you can add', locked: false }, { key: 'add-text', name: 'Text', what: 'A heading and a few lines', group: 'Parts you can add', locked: false }],
    lockNote: () => null,
    preview: () => null,
    clearPreview: () => {},
    previewKey: () => null,
    commit(key) {
      if (key === 'add-image') return window.addCustomPageSection?.(page, 'image', { heading: '' });
      if (key === 'add-text') return window.addCustomPageSection?.(page, 'text', { heading: 'A short heading', body: TEXT_SAMPLE });
      return null;
    },
    remove(key) {
      stash[key] = keysOf(key).map(k => window.removeCustomPageSection?.(page, k)).filter(Boolean);
      if (key === 'top') s.cpageStarter = { ...(s.cpageStarter || {}), [page]: { removed: true } };
    },
    undoRemove(key) {
      const added = (stash[key] || []).map(saved => window.addCustomPageSection?.(page, saved.type, saved));
      if (key === 'top' && added.length === 2) s.cpageStarter = { ...(s.cpageStarter || {}), [page]: { image: added[0], text: added[1] } };
      delete stash[key];
    },
    panel(key) {
      if (key !== 'top' && !sections().some(x => x.key === key)) return null;
      return { open: () => { model.show(page); return null; }, fields: () => fieldsFor(key), bind: bindFields };
    },
    valid() {
      if (model.valid(page)) return { ok: true };
      return rows().some(r => r.key === 'top')
        ? { ok: false, key: 'top', message: 'Members need something to see. Add a photo or write a few lines in the Top banner.', short: 'Fill in the Top banner', action: 'Fill it in' }
        : { ok: false, message: 'This page is empty. Add a photo banner or some text from “Add a part”.' };
    },
  };
}
