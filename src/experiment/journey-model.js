import { bindMemberField, memberCopy, memberRenderer } from '../prototype/multiLanguage.js';
import { LANGUAGE_CATALOG } from '../prototype/languageState.js';
import { copy, esc, fixtureTranslations, LOCALES } from './journey-copy.js';
import { navIcon } from './nav-icons.js';
import { SAMPLE_BALANCE, SAMPLE_GIFTS, SAMPLE_SHOP, formatPoints, giftCardHtml, photoUrl, shopCardHtml } from '../prototype/hubSamples.js';
import { homeTemplate, homeLayoutOf, templateKeys, nativeFallback, ORDER_CARD, NEEDS_NATIVE } from './home-templates.js';

const MORE_ICONS = {
  qr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/></svg>',
  page: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/></svg>',
};
export const PAGES = {
  home: 'Home', rewards: 'Rewards', order: 'Online ordering', locations: 'Locations',
  menu: 'Menu', more: 'More', about: 'About Us', contact: 'Contact Us', qr: 'My QR Code', account: 'My account',
  story: 'Our Story', referral: 'Refer a Friend', activity: 'Activity',
  gifts: 'My Gifts', 'point-shop': 'Point Shop', 'share-credit': 'Share Credit',
};
// Hub tiles Vision adds to More (appScreenSlot.js, which the full journey does not run). Content comes from Hub.
const HUB_MORE = {
  gifts: ['Your gifts in one place', '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M4 12h16v9a1 1 0 01-1 1H5a1 1 0 01-1-1v-9zM12 8v14"/><path d="M12 8c-1.4-3.6-6-3.4-6-.9 0 2 3 1.4 6 .9zM12 8c1.4-3.6 6-3.4 6-.9 0 2-3 1.4-6 .9z"/>'],
  'point-shop': ['Choose your next reward', '<path d="M4 8h16l-1.5 12a2 2 0 01-2 1.7H7.5a2 2 0 01-2-1.7L4 8z"/><path d="M8 8V6a4 4 0 018 0v2"/><path d="M9.5 13l1.5 1.5L15 11"/>'],
  'share-credit': ['Send a little treat', '<path d="M12 20.5C7 17 3 14 3 9.8 3 7 5.2 5 8 5c1.6 0 3.1.9 4 2.3C12.9 5.9 14.4 5 16 5c2.8 0 5 2 5 4.8 0 4.2-4 7.2-9 10.7z"/><path d="M9 12h6M12 9v6"/>'],
};
// More starts with the same pages for everyone (Gal, 2026-11-11), so a merchant never lands on an empty More. Refer a
// Friend isn't one of them (Gal, Nov 29): its offer must come from a Gift in Hub, so it's added only when the merchant picks one.
export const MORE_STARTER = ['about', 'contact', 'qr'];
export const STOCK = { order: ORDER_CARD, points: 'profile', reorder: 'order-again' };
export const HOME_CHOICES = {
  order: ['Order online card', 'A photo and an Order button.'],
  points: ['Points & loyalty progress', 'Points balance and progress to the next reward.'],
  gifts: ['Gifts & Deals', 'Gifts and deals ready to redeem.'],
  shop: ['Point Shop', 'Items Members can buy with points.'],
  punch: ['Punch Card', 'Stamps toward a free item.'],
  reorder: ['Order again', 'Repeat a past order in one tap.'],
};
export const safeURL = value => {
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) && !!url.hostname.includes('.'); }
  catch { return false; }
};

export function createJourney(ctx, changed) {
  const state = {
    origin: 'new', logo: false, color: false, main: null, focus: null, homeAnswered: false,
    extras: [], tabOrder: [], more: [...MORE_STARTER], moreOrder: [], moreTabs: [], moreLabels: {}, navAnswered: false, confirmed: [], translationAccepted: false, translationSources: {},
    order: { offered: null, kind: null, url: '', connected: false, location: '', failure: '', cardPosition: 'bottom' },
    blocks: Object.fromEntries(['gifts', 'shop', 'punch'].map(key => [key, { enabled: false, layout: 'cards', title: copy(key) }])),
    custom: [], memberEmpty: false, notice: '', homeLayout: 'classic',
  };
  const main = () => state.main || 'en';
  const locale = () => ctx.multiLanguage.locale();
  const t = key => copy(key, locale());
  const phone = key => document.querySelector(`.app-page[data-page="${key}"]`);
  const widgetPanels = new Map();
  let busy = false;
  let scheduled = false;
  let navSignature = '';
  let moreSignature = '';
  const initialFields = new Set(ctx.memberFields.keys());
  const fieldPages = new Map();
  initialFields.forEach(input => fieldPages.set(input, inferPage(input, ctx.memberFields.get(input).key)));
  const originalIcons = new Map([...document.querySelectorAll('#bottom-nav .nav-item')].map(node => [node.dataset.nav, node.querySelector('svg')?.outerHTML || '']));
  const menuOriginal = ctx.exportMenuSource();
  const rawTargets = ctx.getAppScreenTargets;
  const systemNodes = new WeakMap();
  const sourceLocales = new Map(Object.keys(ctx.exportMultiLanguage().strings).map(key => [key, 'en']));
  ctx.getMemberSourceLocale = key => {
    if (!sourceLocales.has(key)) sourceLocales.set(key, /^(manual:|page:)/.test(key) ? main() : 'en');
    return sourceLocales.get(key);
  };

  function inferPage(input, key) {
    if (key.startsWith('builtin:')) return key.split(':')[1];
    if (key.startsWith('page:')) return `cpage-${key.split(':')[1]}`;
    if (key.startsWith('text:')) {
      const custom = input.closest('[data-detail^="cpage-"]')?.dataset.detail;
      if (custom) return custom;
    }
    const parent = input.closest('.cp-page')?.id.replace('cp-', '');
    if (parent) return parent;
    if (/reward|rw-|gift|punch/.test(key)) return 'rewards';
    return 'home';
  }
  function mutate(work) {
    busy = true;
    try { work(); } finally { busy = false; }
    render();
    changed();
  }
  function selectedHome() {
    return [
      ...Object.entries(STOCK).filter(([, key]) => document.querySelector(`[data-widget-toggle="${key}"]`)?.classList.contains('on')).map(([key]) => key),
      ...Object.keys(state.blocks).filter(key => state.blocks[key].enabled),
    ];
  }
  // Home sections by their Vision row key (the editor's Home list is the source of truth for order).
  const ROW_OF = { order: ORDER_CARD, points: 'profile', gifts: 'jf-gifts', shop: 'jf-shop', punch: 'jf-punch', reorder: 'order-again', featured: 'top-items' };
  const CHOICE_OF = Object.fromEntries(Object.entries(ROW_OF).map(([choice, row]) => [row, choice]));
  const homeRows = () => [...document.querySelectorAll('#cp-home .cp-widget-row')].filter(row => row.querySelector('[data-widget-toggle]'));
  const rowKeyOf = row => row.querySelector('[data-widget-toggle]').dataset.widgetToggle;
  // In-app-only sections preview while the ordering method is still open; a website link falls back (nativeFallback).
  function sectionAvailable(key) {
    if (NEEDS_NATIVE.includes(key)) return hasOrdering() && state.order.kind !== 'website';
    if (key === ORDER_CARD) return hasOrdering();
    return homeRows().some(row => rowKeyOf(row) === key);
  }
  function currentSections() {
    return homeRows().filter(row => row.querySelector('.toggle')?.classList.contains('on') && row.style.display !== 'none').map(rowKeyOf);
  }
  // Put the given sections in this order among themselves; other rows keep their places. Vision then re-syncs the phone.
  function orderSections(keys) {
    const rows = homeRows().filter(row => keys.includes(rowKeyOf(row)));
    const slots = rows.map(row => { const slot = document.createComment('slot'); row.replaceWith(slot); return slot; });
    keys.map(key => rows.find(row => rowKeyOf(row) === key)).filter(Boolean).forEach((row, i) => slots[i].replaceWith(row));
    ctx.reorderPhoneWidgets?.();
  }
  // Exactly these sections on, in this order (starting looks). Sections the app can't show yet are skipped.
  function setSections(keys) {
    const wanted = (state.order.kind === 'website' ? nativeFallback(keys) : keys).filter(sectionAvailable);
    if (wanted.includes(ORDER_CARD)) ensureOrderCard();
    mutate(() => {
      for (const row of homeRows()) {
        const key = rowKeyOf(row), on = wanted.includes(key), choice = CHOICE_OF[key];
        if (choice && state.blocks[choice]) state.blocks[choice].enabled = on;
        else if (row.querySelector('.toggle')?.classList.contains('on') !== on) setStock(key, on);
      }
    });
    orderSections(wanted);
  }
  // Vision creates the online-ordering promo card on demand; the journey's copy starts with a food photo.
  function ensureOrderCard() {
    if (!document.querySelector(`[data-widget-toggle="${ORDER_CARD}"]`)) window.ensureWebviewPromoInstance?.({ dirty: false, imgData: import.meta.env.BASE_URL + 'reels/reel-ramen.jpg' });
  }
  function setStock(key, on) {
    if (key === ORDER_CARD && on) ensureOrderCard();
    document.body.classList.add('gf-applying-preset');
    ctx.setWidgetOn(key, on);
    document.body.classList.remove('gf-applying-preset');
  }
  function toggleHome(key, on) {
    mutate(() => {
      if (STOCK[key]) setStock(STOCK[key], on);
      else if (state.blocks[key]) state.blocks[key].enabled = on;
      else throw new Error(`Unknown Home section: ${key}`);
    });
  }
  function homeChoices() {
    const benefits = ['points', 'gifts', 'shop', 'punch'];
    if (!hasOrdering()) return benefits;
    return ['order', ...benefits, ...(state.order.kind === 'native' ? ['reorder'] : [])];
  }
  function hasOrdering() { return state.order.offered ?? (state.focus === 'ordering' || !!state.order.kind); }
  function navigation() {
    const core = hasOrdering() ? ['home', 'order', 'rewards'] : ['home', 'rewards'];
    // With online ordering the Order tab is the menu, so there is no Menu tab (Gal, Dec 1).
    const extras = [...new Set(state.extras)].filter(key => !core.includes(key) && !(key === 'menu' && hasOrdering()));
    const needMore = extras.includes('more') || core.length + extras.length > 5;
    const slots = 5 - core.length - (needMore ? 1 : 0);
    const candidates = extras.filter(key => key !== 'more');
    const included = [...core, ...candidates.slice(0, slots), ...(needMore ? ['more'] : [])];
    // Membership is decided by setup. Moving a tab must never change which pages fit.
    const tabs = state.tabOrder.filter(key => included.includes(key));
    tabs.push(...included.filter(key => !tabs.includes(key)));
    return { tabs, overflow: candidates.slice(slots) };
  }
  function moveTab(key, to) {
    const { tabs } = navigation();
    const from = tabs.indexOf(key);
    if (from < 0 || to < 0 || to >= tabs.length || to === from) return;
    tabs.splice(from, 1);
    tabs.splice(to, 0, key);
    mutate(() => { state.tabOrder = tabs; });
    ctx.markDirty('screens');
    ctx.track?.('screens_reordered', { order: tabs });
  }
  function tabLabel(key) {
    const id = `tab:${key}`;
    if (ctx.memberSources.has(id)) return ctx.multiLanguage.get(id) || ctx.memberSources.get(id);
    return key === 'qr' ? t('qrTab') : displayLabel(key);
  }
  function renameTab(key, name) {
    const id = `tab:${key}`;
    if (locale() !== ctx.getMemberSourceLocale(id)) {
      if (!ctx.memberSources.has(id)) memberCopy(ctx, id, displayLabel(key));
      ctx.multiLanguage.set(id, name, locale());
    } else if (document.querySelector(`#cp-${CSS.escape(key)} .cp-page-title`)) {
      ctx.renameAppScreen(key, name);
    } else {
      memberCopy(ctx, id, name);
    }
    ctx.markDirty('screens');
    render();
    changed();
  }
  function morePages() {
    const rank = key => { const index = state.moreOrder.indexOf(key); return index < 0 ? Infinity : index; };
    const { tabs, overflow } = navigation();
    return [...new Set([...overflow, ...state.more])]
      .filter(key => key !== 'more' && (!tabs.includes(key) || state.moreTabs.includes(key)) && !(key === 'menu' && state.order.kind === 'native'))
      .sort((a, b) => rank(a) - rank(b));
  }
  function moreCandidates() {
    // In-app ordering's menu is the Order tab itself, so More doesn't link it again (Gal, Dec 1).
    return [...Object.keys(PAGES).filter(key => !['more', 'order'].includes(key) && (key !== 'menu' || state.order.kind !== 'native')),
      ...(window.getCustomPages?.() || []).map(page => page.key)];
  }
  // More config: a 2-column tile grid that mirrors the phone's More grid (Gal, 2026-11-11). Drag to reorder, × to remove,
  // "+ Add page" for the rest, pencil only on content pages (About, Story, Contact, custom). The journey state is the single source.
  const CONTENT_PAGES = ['about', 'story', 'contact'];
  const isContent = key => CONTENT_PAGES.includes(key) || key.startsWith('cpage-');
  const PENCIL_SVG = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.5 3l4.5 4.5-10 10H2.5v-4.5l10-10z"/><path d="M11 4.5l4.5 4.5"/></svg>';
  let moreDrag = null;
  function moreTileIcon(key) {
    const tile = phone('more')?.querySelector(`.more-grid .more-tile[data-tile-key="${key}"], .more-grid .more-tile[data-member-page="${key}"]`);
    return tile?.querySelector('.t-ic')?.innerHTML || MORE_ICONS[key.startsWith('cpage-') ? 'page' : key] || MORE_ICONS.page;
  }
  function openMorePage(key) {
    if (!isContent(key)) return;
    if (key.startsWith('cpage-')) window.openCustomPage?.(key.replace('cpage-', ''), 'more');
    else window.openBuiltInPageEditor?.(key);
    document.querySelectorAll('.jf-more-tile').forEach(tile => tile.classList.toggle('is-editing', tile.dataset.key === key && !key.startsWith('cpage-')));
  }
  function setMore(list) {
    state.more = list;
    state.moreOrder = list;
    state.confirmed = state.confirmed.filter(page => page !== 'more');
  }
  function syncMoreList() {
    const section = document.querySelector('#cp-more .jf-more-pages');
    if (!section || moreDrag) return;
    const pages = morePages();
    const { overflow } = navigation();
    const editing = document.querySelector('.jf-more-tile.is-editing')?.dataset.key;
    const tiles = pages.map(key => {
      const name = esc(displayLabel(key));
      const forced = overflow.includes(key);
      const content = isContent(key);
      const needs = content && !valid(key);
      return `<li class="jf-more-tile ${content ? 'is-content' : ''} ${key === editing && document.body.classList.contains('l3-open') ? 'is-editing' : ''}" data-key="${esc(key)}" draggable="true" title="${content ? 'Edit this page' : 'Content comes from Hub'}">
        <span class="jf-more-handle" role="button" tabindex="0" aria-label="Reorder ${name}. Hold Alt and press an arrow key." aria-roledescription="drag handle">⠿</span>
        <span class="jf-more-ic">${moreTileIcon(key)}</span>
        <span class="jf-more-name">${name}</span>
        ${needs ? '<span class="jf-more-flag">Needs text</span>' : ''}
        <span class="jf-more-actions">${content ? `<button type="button" class="jf-more-edit" data-jf-more-edit="${esc(key)}" aria-label="Edit ${name}">${PENCIL_SVG}</button>` : ''}
        ${forced ? '' : `<button type="button" class="jf-more-remove" data-jf-more-remove="${esc(key)}" aria-label="Remove ${name} from More">×</button>`}</span>
      </li>`;
    }).join('');
    const available = moreCandidates().filter(key => !pages.includes(key));
    const inTabs = key => navigation().tabs.includes(key);
    const group = (title, keys) => keys.length ? `<div class="jf-more-menu-group" role="presentation">${title}</div>${keys.map(key => `<button type="button" role="menuitem" data-jf-more-add="${esc(key)}"><span class="jf-more-ic">${moreTileIcon(key)}</span>${esc(displayLabel(key))}</button>`).join('')}` : '';
    const menuOpen = section.querySelector('.jf-more-menu')?.hidden === false;
    section.querySelector('.cp-body').innerHTML = `<ul class="jf-more-grid" aria-label="Pages in More">${tiles}
        <li class="jf-more-add-cell"><button type="button" class="jf-more-add" aria-haspopup="menu" aria-expanded="${menuOpen}" ${available.length ? '' : 'disabled'}>＋ Add page</button>
          <div class="jf-more-menu" role="menu" ${menuOpen && available.length ? '' : 'hidden'}>${group('Ready to use', available.filter(key => !isContent(key) && !HUB_MORE[key] && !inTabs(key)))}${group('From Hub', available.filter(key => HUB_MORE[key] && !inTabs(key)))}${group('Add your content', available.filter(key => isContent(key) && !inTabs(key)))}${group('Also in your tab bar', available.filter(inTabs))}</div></li>
      </ul>`;
  }
  function wireMoreGrid(section) {
    section.addEventListener('click', event => {
      const edit = event.target.closest('[data-jf-more-edit]');
      const remove = event.target.closest('[data-jf-more-remove]');
      const add = event.target.closest('[data-jf-more-add]');
      const toggle = event.target.closest('.jf-more-add');
      if (remove) {
        const key = remove.dataset.jfMoreRemove;
        if (document.querySelector('.jf-more-tile.is-editing')?.dataset.key === key) window.closeL3Panel?.();
        mutate(() => { state.moreTabs = state.moreTabs.filter(item => item !== key); setMore(morePages().filter(item => item !== key)); });
        section.querySelector('.jf-more-add')?.focus();
      } else if (add) {
        const key = add.dataset.jfMoreAdd;
        section.querySelector('.jf-more-menu').hidden = true;
        mutate(() => { if (navigation().tabs.includes(key)) state.moreTabs = [...new Set([...state.moreTabs, key])]; setMore([...morePages(), key]); });
        // Like Home sections, adding a content page opens its editor straight away.
        if (isContent(key)) openMorePage(key);
      } else if (toggle) {
        const menu = section.querySelector('.jf-more-menu');
        menu.hidden = !menu.hidden; toggle.setAttribute('aria-expanded', String(!menu.hidden));
        if (!menu.hidden) { menu.scrollIntoView({ block: 'nearest' }); menu.querySelector('button')?.focus({ preventScroll: true }); }
      } else if (edit) openMorePage(edit.dataset.jfMoreEdit);
      else {
        const tile = event.target.closest('.jf-more-tile');
        if (tile && !event.target.closest('.jf-more-handle')) openMorePage(tile.dataset.key);
      }
    });
    document.addEventListener('click', event => {
      const menu = section.querySelector('.jf-more-menu');
      if (menu && !menu.hidden && !event.target.closest('.jf-more-add-cell')) { menu.hidden = true; section.querySelector('.jf-more-add')?.setAttribute('aria-expanded', 'false'); }
    });
    section.addEventListener('keydown', event => {
      if (event.key === 'Escape') { const menu = section.querySelector('.jf-more-menu'); if (menu && !menu.hidden) { menu.hidden = true; section.querySelector('.jf-more-add')?.focus(); } return; }
      const handle = event.target.closest('.jf-more-handle');
      if (!handle || !event.altKey || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const key = handle.closest('.jf-more-tile').dataset.key;
      api.moveMore(key, ['ArrowUp', 'ArrowLeft'].includes(event.key) ? -1 : 1);
      section.querySelector(`.jf-more-tile[data-key="${CSS.escape(key)}"] .jf-more-handle`)?.focus();
    });
    section.addEventListener('dragstart', event => {
      const tile = event.target.closest?.('.jf-more-tile');
      if (!tile) return;
      moreDrag = tile;
      tile.classList.add('is-dragging');
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', tile.dataset.key);
    });
    section.addEventListener('dragover', event => {
      if (!moreDrag) return;
      event.preventDefault();
      const over = event.target.closest?.('.jf-more-tile');
      if (!over || over === moreDrag) return;
      const box = over.getBoundingClientRect();
      const after = event.clientY > box.bottom - box.height / 3 || (event.clientY > box.top + box.height / 3 && event.clientX > box.left + box.width / 2);
      over[after ? 'after' : 'before'](moreDrag);
    });
    const finish = () => {
      if (!moreDrag) return;
      moreDrag.classList.remove('is-dragging');
      const order = [...section.querySelectorAll('.jf-more-tile')].map(tile => tile.dataset.key);
      moreDrag = null;
      mutate(() => { state.moreOrder = order; state.more = [...new Set([...state.more.filter(key => !order.includes(key)), ...order])]; });
    };
    section.addEventListener('drop', event => { if (moreDrag) { event.preventDefault(); finish(); } });
    section.addEventListener('dragend', finish);
  }
  function label(key) {
    const custom = window.getCustomPages?.().find(page => page.key === key);
    if (ctx.memberSources.has(`tab:${key}`)) return tabLabel(key);
    return custom ? ctx.multiLanguage.get(`page:${custom.id}:name`, main()) || custom.name : PAGES[key] || key;
  }
  function displayLabel(key) {
    // A tile renamed in the guided More (Gal, Nov 29), and More itself renamed through its Screen name.
    if (state.moreLabels?.[key]?.name) return state.moreLabels[key].name;
    if (key === 'more' && ctx.memberSources?.get('tab:more')) return ctx.memberSources.get('tab:more');
    const custom = window.getCustomPages?.().find(page => page.key === key);
    return custom ? ctx.multiLanguage.get(`page:${custom.id}:name`) || custom.name : HUB_MORE[key] ? PAGES[key] : PAGES[key] ? (t(key) === key ? PAGES[key] : t(key)) : key;
  }
  function screens() {
    const { tabs } = navigation();
    const keys = [...new Set([...tabs, ...(tabs.includes('more') ? morePages() : []), 'account'])];
    return keys.filter(key => phone(target(key))).map(key => ({ key, label: tabs.includes(key) ? tabLabel(key) : displayLabel(key) }));
  }
  function target(key) { return key === 'order' && state.order.kind === 'native' ? 'menu' : key; }
  ctx.getJourneyScreens = screens;
  ctx.getAppScreenTargets = () => ({ ...(rawTargets?.() || {}), order: target('order') });

  function show(key) {
    // My QR Code in the menu bar opens the QR sheet over the current screen, as in the real app (Gal, 2026-11-26).
    if (key === 'qr' && navigation().tabs.includes('qr')) { window.openModal?.('qr'); return; }
    if (document.querySelector('.phone-modal.open[data-modal="qr"]')) window.closeModal?.();
    ctx.showPhonePage(target(key));
    document.querySelectorAll('#bottom-nav [data-nav]').forEach(node => node.classList.toggle('active', node.dataset.nav === key));
  }
  function putText(key, value, lang = locale()) {
    ctx.multiLanguage.setLocale(lang);
    const virtual = virtualFields().find(field => field.key === key);
    if (virtual) {
      if (lang === ctx.getMemberSourceLocale(key)) virtual.set(value);
      ctx.multiLanguage.set(key, value, lang);
      state.translationAccepted = false;
      render();
      return;
    }
    const field = [...ctx.memberFields].find(([, data]) => data.key === key)?.[0];
    if (field) {
      if (field.isContentEditable) field.textContent = value;
      else field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    } else ctx.multiLanguage.set(key, value, lang);
    state.translationAccepted = false;
    render();
  }
  function text(key, lang = locale()) { return ctx.multiLanguage.raw(key, lang); }

  function setLanguages(primary, extras = []) {
    mutate(() => {
      state.main = primary;
      ctx.multiLanguage.setDefaultLocale(primary);
      ctx.multiLanguage.setLocales([primary, ...extras]);
      ctx.multiLanguage.setLocale(primary);
      state.translationAccepted = false;
    });
  }
  function seedFixtures() {
    const payload = ctx.exportMultiLanguage();
    Object.values(payload.strings).forEach(values => {
      const fixture = fixtureTranslations(values.en || '');
      if (fixture) Object.assign(values, fixture);
    });
    for (const key of ['gifts', 'shop', 'punch']) payload.strings[`journey:${key}:title`] = Object.fromEntries(LOCALES.map(lang => [lang, copy(key, lang)]));
    payload.strings['bound:.greet-row .hello'] = Object.fromEntries(LOCALES.map(lang => [lang, copy('greeting', lang)]));
    ctx.importMultiLanguage(payload);
  }

  function createBlock(key) {
    const element = document.createElement('section');
    element.className = 'jf-hub-widget hidden-slot';
    element.dataset.widget = `jf-${key}`;
    element.dataset.jfBlock = key;
    const home = phone('home');
    const anchor = home.querySelector('[data-empty="home"]');
    anchor.before(element);
    const list = document.querySelector('#cp-home-widgets .cp-body');
    const row = document.createElement('div');
    row.className = 'cp-widget-row off';
    row.innerHTML = `<span class="handle">⠿</span><span class="w-name" data-drill="jf-${key}">${HOME_CHOICES[key][0]}</span><button type="button" class="toggle" role="switch" aria-label="Show ${HOME_CHOICES[key][0]}" data-widget-toggle="jf-${key}"></button><button class="w-edit-icon" type="button" title="Edit section" aria-label="Edit section"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 3l4.5 4.5-10 10H2.5v-4.5l10-10z"/><path d="M11 4.5l4.5 4.5"/></svg></button>`;
    list.insertBefore(row, list.querySelector('.cp-hint-inline'));
    row.querySelector('.toggle').addEventListener('click', event => { event.stopPropagation(); toggleHome(key, !state.blocks[key].enabled); });
    const panel = document.createElement('div');
    panel.className = 'cp-detail';
    panel.dataset.detail = `jf-${key}`;
    panel.innerHTML = `<div class="cp-detail-header"><button class="cp-back" type="button">‹</button><h2 class="cp-detail-title">${HOME_CHOICES[key][0]}</h2></div>
      <p class="cp-page-sub">Hub owns the content and eligibility. These controls change its presentation on Home.</p>
      <div class="cp-field"><label>Section heading</label><input class="cp-input-text jf-block-title" value="${esc(state.blocks[key].title)}"></div>
      <div class="cp-field jf-asks-layout"><label>Layout</label><div class="cp-radio-group jf-block-layout" role="group" aria-label="Layout">${[['cards', key === 'punch' ? 'Full cards' : 'Cards'], ['list', 'List'], ['carousel', 'Swipe row']].map(([v, l]) => `<button type="button" class="cp-radio" data-jf-layout="${v}">${l}</button>`).join('')}</div></div>
      <p class="cp-info">Illustrative Hub content. A Member with no eligible Gifts is a valid Member state, not an unfinished app.</p>`;
    document.getElementById('cp-home').appendChild(panel);
    panel.querySelector('.cp-back').addEventListener('click', () => ctx.closeL3Panel());
    const input = panel.querySelector('input');
    input.addEventListener('input', () => { state.blocks[key].title = input.value; ctx.markDirty(); renderBlocks(); });
    bindMemberField(ctx, input, `journey:${key}:title`, state.blocks[key].title);
    fieldPages.set(input, 'home');
    // Buttons, not a <select>: the native dropdown didn't apply its choice in every browser (Gal, Dec 9).
    panel.querySelector('.jf-block-layout').addEventListener('click', event => {
      const option = event.target.closest('[data-jf-layout]');
      if (!option || state.blocks[key].layout === option.dataset.jfLayout) return;
      state.blocks[key].layout = option.dataset.jfLayout; renderBlocks(); ctx.markDirty();
    });
    widgetPanels.set(key, { element, row, panel });
  }
  // Home punch cards (Dec 9): two sample cards, so the Layout choice shows a real difference. Hub owns the real ones.
  const SAMPLE_PUNCH = [{ name: 'Coffee Punch Card', on: 7, of: 10, prize: 'Free coffee after 10 stamps' }, { name: 'Lunch Punch Card', on: 2, of: 6, prize: 'Free lunch after 6 stamps' }];
  function hubCards(key) {
    // Every layout shows the same Hub items Rewards shows, so Home and Rewards never disagree about a Member's Gifts.
    // No Gifts, no section: CSS hides an empty Gifts section (and the guest's) instead of showing a placeholder.
    if (key === 'gifts') return state.memberEmpty ? '' : SAMPLE_GIFTS.map(giftCardHtml).join('');
    if (key === 'shop') return SAMPLE_SHOP.map(shopCardHtml).join('');
    // Punch Card (Gal, 2026-11-26): full-width cards with one row of round stamps. List makes each a slim progress row.
    return SAMPLE_PUNCH.map((card, i) => {
      const stamps = Array.from({ length: card.of }, (_, i) => `<i class="${i < card.on ? 'on' : ''}"></i>`).join('');
      return `<div class="jf-punch-card"><div class="jf-punch-top"><b>${card.name}</b><span>${card.on} of ${card.of}</span></div><div class="jf-punch-stamps" role="img" aria-label="${card.on} of ${card.of} stamps" style="--stamps: ${card.of}">${stamps}</div><small>${card.prize}</small>${i ? '' : '<small class="jf-punch-join">Join to start collecting</small>'}</div>`;
    }).join('');
  }
  function renderBlocks() {
    widgetPanels.forEach(({ element, row, panel }, key) => {
      const config = state.blocks[key];
      element.classList.toggle('hidden-slot', !config.enabled);
      row.classList.toggle('off', !config.enabled);
      row.classList.toggle('on', config.enabled); // Vision's ghostPreview re-hides a section whose row isn't .on
      const toggle = row.querySelector('.toggle');
      toggle.classList.toggle('on', config.enabled);
      toggle.setAttribute('aria-checked', String(config.enabled));
      panel.querySelectorAll('[data-jf-layout]').forEach(b => { const on = b.dataset.jfLayout === config.layout; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
      const title = memberCopy(ctx, `journey:${key}:title`, config.title);
      const destination = key === 'shop' ? 'point-shop' : 'gifts';
      // "See rewards" sits at the top right, next to the heading, like "View all" on Rewards (Gal, Dec 9).
      // Punch Card has no "See rewards": the card on Home is the whole thing (Gal, Dec 9).
      const link = key === 'punch' ? '' : `<button type="button" data-jf-page="${destination}" data-review-page="${destination}">${t('seeRewards')} ›</button>`;
      const html = `<div class="jf-hub-head"><h3>${esc(title)}</h3>${link}</div><div class="jf-hub-items ${key === 'punch' ? 'punch ' : ''}${config.layout}">${hubCards(key)}</div>`;
      if (element.innerHTML !== html) element.innerHTML = html;
    });
    ctx.updateHomeEmptyState();
  }

  const orderPage = document.createElement('div');
  orderPage.className = 'app-page jf-order-page';
  orderPage.dataset.page = 'order';
  document.getElementById('app-shell').appendChild(orderPage);
  // Full screen (Gal, 2026-11-26): when the Order online card is the only Home section it fills the screen and the merchant
  // picks the button position. Adding a second section turns it back into a normal card, and the editor says so.
  let wasSolo = false;
  function syncHomeLayout() {
    const home = phone('home');
    home.dataset.homeTemplate = state.homeTemplate || '';
    const sections = currentSections();
    const solo = sections.length === 1 && sections[0] === ORDER_CARD;
    if (solo) home.dataset.orderSolo = state.order.cardPosition;
    else delete home.dataset.orderSolo;
    if (wasSolo && !solo && sections.includes(ORDER_CARD) && document.body.dataset.bridgeStage !== 'wizard') {
      ctx.showToast?.('Your Order online card is a normal card again, because Home now has more than one section.');
    }
    wasSolo = solo;
    const panel = document.querySelector(`#cp-home .cp-detail[data-detail="${ORDER_CARD}"], #l3-body .cp-detail[data-detail="${ORDER_CARD}"]`);
    if (panel && !panel.querySelector('.jf-solo-position')) {
      const section = document.createElement('div');
      section.className = 'cp-section open jf-solo-position';
      section.innerHTML = `<div class="cp-head-row">Full screen</div><div class="cp-body"><p class="cp-hint-inline" data-jf-solo-hint></p>
        <div class="cp-field" data-jf-solo-field><label>Button position</label><div class="cp-radio-group" role="radiogroup" aria-label="Button position">${[['top', 'Top'], ['center', 'Center'], ['bottom', 'Bottom']].map(([value, label]) => `<button type="button" class="cp-radio" role="radio" data-jf-solo="${value}">${label}</button>`).join('')}</div></div></div>`;
      panel.querySelector('.cp-detail-header').after(section);
      section.addEventListener('click', event => {
        const option = event.target.closest('[data-jf-solo]');
        if (!option) return;
        state.order.cardPosition = option.dataset.jfSolo; ctx.markDirty(); syncHomeLayout();
      });
    }
    if (panel) {
      panel.querySelector('[data-jf-solo-hint]').textContent = solo ? 'This card is the only section on Home, so it fills the screen.' : 'When this card is the only section on Home, it fills the screen and you can choose where the button sits.';
      panel.querySelector('[data-jf-solo-field]').hidden = !solo;
      panel.querySelectorAll('[data-jf-solo]').forEach(option => { const on = option.dataset.jfSolo === state.order.cardPosition; option.classList.toggle('active', on); option.setAttribute('aria-checked', String(on)); });
    }
    syncBrandHead();
  }
  // Brand header (Gal and Celia, Dec 1; Celia's "Split-Header Hero"): the header, the greeting and the Member's points sit on
  // the brand color at the top of Home, the logo on a white tile so any logo reads. Looks: home-templates.css (.jf-brand-head).
  // Folding (Gal, Dec 1): the big header scrolls away and a compact bar slides in on top: the logo small at the top left, the
  // Member's name and points (a guest gets "Join and earn"), and the profile button at the top right. The bar is its own
  // zero-height sticky layer, so nothing below moves when it appears.
  const SAMPLE_MEMBER = 'Dana';
  function syncBrandHead() {
    const home = phone('home'), on = state.homeLayout === 'brand' && !home.dataset.orderSolo;
    if (home.classList.contains('jf-brand-head') !== on) home.classList.toggle('jf-brand-head', on);
    const header = home.querySelector(':scope > .app-top-header');
    let fold = home.querySelector(':scope > .jf-fold');
    if (on && header && !fold) {
      fold = document.createElement('div');
      fold.className = 'jf-fold';
      fold.setAttribute('aria-hidden', 'true');
      home.prepend(fold);
    }
    if (fold) {
      const mark = header?.querySelector('.brand-mark'), logo = mark?.classList.contains('has-logo') ? mark.style.backgroundImage : '';
      const unit = home.querySelector('.loyalty-card')?.dataset.scheme === 'visits' ? 'visits' : 'pts';
      const points = home.querySelector('.loyalty-card .lc-points b')?.textContent.trim() || '1,240';
      const width = home.querySelector('.loyalty-card .lc-bar span')?.style.width || '83%';
      const profile = header?.querySelector('.icon-btn')?.outerHTML.replace(/\sid="[^"]*"/g, '') || '';
      const html = `<div class="jf-fold-bar"><span class="jf-fold-logo ${logo ? 'has-logo' : ''}" ${logo ? `style="background-image:${logo.replace(/"/g, '&quot;')}"` : ''}>${logo ? '' : esc(mark?.textContent.trim() || '')}</span>
        <span class="jf-fold-mid"><span class="jf-fold-member"><b>${SAMPLE_MEMBER}</b><span>★ ${esc(points)} ${unit}</span></span><span class="jf-fold-track"><span style="width:${esc(width)}"></span></span>
          <span class="jf-fold-guest"><b>Welcome!</b><span class="jf-fold-join">Join and earn</span></span></span>${profile}</div>`;
      if (fold._html !== html) { fold.innerHTML = html; fold._html = html; }
    }
    // Depth (Gal, Dec 1, like her Stickily example): the brand area sits behind Home and the first section floats over its
    // lower edge with a shadow. Marked by class (not measured), so the Review and reveal phones get the same look.
    const greet = home.querySelector(':scope > .greet-row'), card = home.querySelector(':scope > .loyalty-card');
    const end = !on ? null : greet?.classList.contains('is-guest') || card?.classList.contains('hidden-slot') ? greet : card;
    let lift = null;
    for (let node = end?.nextElementSibling; node; node = node.nextElementSibling) {
      if (node.matches('[data-widget]:not(.hidden-slot), [data-jf-preview-of]')) { lift = node; break; }
    }
    home.querySelectorAll(':scope > .jf-head-end, :scope > .jf-head-lift').forEach(node => {
      if (node !== end) node.classList.remove('jf-head-end');
      if (node !== lift) node.classList.remove('jf-head-lift', 'jf-lift-surface');
    });
    if (end && !end.classList.contains('jf-head-end')) end.classList.add('jf-head-end');
    if (lift && !lift.classList.contains('jf-head-lift')) {
      // Sections that are cards already (Gifts & Deals, the Order card) only float; the rest get a card surface to float on.
      lift.classList.add('jf-head-lift');
      if (!lift.matches('.jf-hub-widget, [data-widget="promo-webview"]')) lift.classList.add('jf-lift-surface');
    }
    if (!on && home.classList.contains('is-folded')) home.classList.remove('is-folded');
  }
  document.getElementById('app-shell').addEventListener('scroll', event => {
    const home = phone('home');
    if (!home.classList.contains('jf-brand-head') || !home.classList.contains('active')) return;
    const end = home.querySelector(':scope > .jf-head-end');
    // The bar slides in once half the points block has scrolled under it (a short Home can't scroll the whole block away).
    // The bar takes no room, so this line doesn't move when it folds; a few pixels of slack keep it from flickering.
    const at = end ? end.offsetTop + end.offsetHeight / 2 - 56 : Infinity, top = event.currentTarget.scrollTop;
    const folded = home.classList.contains('is-folded'), fold = folded ? top > at - 8 : top > at;
    if (folded !== fold) home.classList.toggle('is-folded', fold);
  }, { passive: true });
  // Sections on the phone's Home, top to bottom (the editor list's order).
  function includedHomeSections() {
    const enabled = new Set(currentSections()), result = [];
    for (const node of phone('home').children) {
      const key = node.dataset.widget;
      if (enabled.has(key) && !node.classList.contains('hidden-slot') && !result.includes(key)) result.push(key);
    }
    return result;
  }
  function prioritizeHome(sections, focus) {
    const benefits = sections.filter(key => key !== ORDER_CARD);
    if (benefits.includes('profile')) benefits.unshift(...benefits.splice(benefits.indexOf('profile'), 1));
    const order = sections.filter(key => key === ORDER_CARD);
    if (focus === 'ordering') return [...order, ...benefits];
    if (focus === 'balanced' && benefits.length) return [benefits[0], ...order, ...benefits.slice(1)];
    return [...benefits, ...order];
  }
  function renderOrder() {
    const cardRow = document.querySelector(`#cp-home-widgets [data-widget-toggle="${ORDER_CARD}"]`)?.closest('.cp-widget-row');
    if (cardRow) {
      cardRow.style.display = hasOrdering() ? '' : 'none';
      if (!hasOrdering() && cardRow.querySelector('.toggle').classList.contains('on')) setStock(ORDER_CARD, false);
    }
    const html = `<div class="app-top-header"><strong>${t('order')}</strong></div><section class="jf-website">
      <h3>${t('orderOnline')}</h3>${safeURL(state.order.url) ? `<p dir="ltr">${esc(state.order.url)}</p><a href="${esc(state.order.url)}" target="_blank" rel="noopener noreferrer">${t('orderOnline')} ↗</a><small>External website preview. No native order history or auto-authentication is assumed.</small>` : '<p>Your ordering destination has not been configured yet.</p>'}</section>`;
    if (orderPage.innerHTML !== html) orderPage.innerHTML = html;
    // Image banner (Dec 9): "Go to: Order" is offered only to merchants with ordering. Without it, a banner that pointed
    // at Order points at Rewards, and its button text stays the merchant's.
    document.querySelectorAll('select.hb-action').forEach(select => {
      const option = select.querySelector('option[value="order"]');
      if (!option) return;
      option.hidden = option.disabled = !hasOrdering();
      if (!hasOrdering() && select.value === 'order') {
        select.value = 'rewards';
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
  }

  function renderNavigation() {
    const { tabs } = navigation();
    const signature = JSON.stringify([tabs, tabs.map(tabLabel), locale()]);
    if (signature !== navSignature) {
      navSignature = signature;
      const nav = document.getElementById('bottom-nav');
      const active = nav.querySelector('.nav-item.active')?.dataset.nav || document.querySelector('#app-shell .app-page.active')?.dataset.page;
      nav.innerHTML = tabs.map(key => `<button type="button" class="nav-item${key === active ? ' active' : ''}" data-nav="${key}" data-jf-page="${key}" data-review-page="${key}" title="${esc(tabLabel(key))}">${['home', 'rewards'].includes(key) ? originalIcons.get(key) : navIcon(key, 2)}<span>${esc(tabLabel(key))}</span></button>`).join('');
    }
    // More uses Vision's own tile grid; the journey only decides which tiles show and in what order.
    const grid = phone('more').querySelector('.more-grid');
    const pages = morePages();
    // Every possible destination has a tile (hidden unless chosen), so Vision's More tile list can offer all of them.
    const all = [...pages, ...moreCandidates().filter(key => !pages.includes(key))];
    const signatureMore = JSON.stringify([all.map(key => [key, displayLabel(key)]), pages, tabs, locale(), state.moreLabels]);
    if (grid && signatureMore !== moreSignature) {
      moreSignature = signatureMore;
      const keyOf = tile => tile.dataset.tileKey || tile.dataset.memberPage;
      all.forEach(key => {
        let tile = [...grid.querySelectorAll('.more-tile')].find(item => keyOf(item) === key);
        if (!tile) {
          tile = grid.querySelector('.more-tile').cloneNode(true);
          tile.removeAttribute('onclick');
          tile.dataset.tileKey = key;
          tile.querySelector('.t-ic').innerHTML = HUB_MORE[key] ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${HUB_MORE[key][1]}</svg>` : MORE_ICONS[key.startsWith('cpage-') ? 'page' : key] || MORE_ICONS.page;
          tile.querySelector('.t-sub').textContent = HUB_MORE[key]?.[0] || '';
        }
        tile.dataset.jfPage = key;
        tile.dataset.reviewPage = key;
        const name = tile.querySelector('.t-name');
        name.dataset.jfAuthored = '';
        name.textContent = displayLabel(key);
        // The line under the name can be the merchant's own; Vision's or Hub's line comes back when it's cleared.
        const own = state.moreLabels?.[key] || {};
        const sub = tile.querySelector('.t-sub');
        if (sub) { if (!('jfSub' in sub.dataset)) sub.dataset.jfSub = sub.textContent; sub.textContent = own.sub ?? sub.dataset.jfSub; }
        const icon = tile.querySelector('.t-ic');
        if (icon) { if (!('jfIcon' in icon.dataset)) icon.dataset.jfIcon = icon.innerHTML; icon.innerHTML = own.icon || icon.dataset.jfIcon; }
        // A tile's own name is the page's title too, so Members never tap "Treat Shop" and land on "Points Shop".
        const title = phone(key)?.querySelector('.px-phone-page-head strong');
        if (title) { if (!('jfName' in title.dataset)) title.dataset.jfName = title.textContent; title.textContent = own.name || title.dataset.jfName; }
        grid.appendChild(tile);
      });
      grid.querySelectorAll('.more-tile').forEach(tile => tile.classList.toggle('hidden-slot', !pages.includes(keyOf(tile))));
      syncMoreList();
    }
    const account = phone('account');
    let languageControl = account.querySelector('.jf-member-language');
    if (!languageControl) {
      languageControl = document.createElement('label');
      languageControl.className = 'jf-member-language';
      account.appendChild(languageControl);
    }
    const languageHTML = `${t('language')}<select data-jf-member-language>${ctx.multiLanguage.locales().map(code => `<option value="${code}" ${code === locale() ? 'selected' : ''}>${LANGUAGE_CATALOG.find(language => language.code === code).native}</option>`).join('')}</select>`;
    languageControl.hidden = ctx.multiLanguage.locales().length < 2;
    if (languageControl.innerHTML !== languageHTML) languageControl.innerHTML = languageHTML;
  }

  function valid(page) {
    if (page === 'branding') return !!state.logo && !!state.color;
    if (page === 'home') {
      const present = [...phone('home').querySelectorAll('[data-widget]')].some(node => !node.classList.contains('hidden-slot'));
      return present && Object.entries(state.blocks).every(([key, block]) => !block.enabled || text(`journey:${key}:title`, main()).trim());
    }
    if (page === 'order') return state.order.kind === 'native' ? state.order.connected : state.order.kind === 'website' && safeURL(state.order.url);
    if (page === 'menu') {
      if (state.order.kind === 'native') return state.order.connected;
      const menu = ctx.menuState;
      // "My ordering website" (Gal, Dec 1) is the address from Online ordering.
      if (menu.orderSite) return state.order.kind === 'website' && safeURL(state.order.url);
      if (menu.approach === 'pdf') return menu.pdf.uploaded;
      if (menu.approach === 'webview') return menu.webview.connected && safeURL(menu.webview.url);
      if (menu.approach === 'manual') return menu.manual.started && menu.manual.categories.some(category =>
        text(`manual:${category.id}:name`, main()).trim() && category.items.some(item => text(`manual:${item.id}:name`, main()).trim()));
      return false;
    }
    if (page === 'about' || page === 'story') return !!text(`builtin:${page}:description`, main()).trim();
    if (page.startsWith('cpage-')) {
      const record = ctx.exportPages().find(item => `cpage-${item.id}` === page);
      // An empty Photo banner (a new page's Top banner) doesn't count until it has a photo (Gal, Dec 2).
      return !!record?.widgets.some(widget => {
        if (widget.type === 'image') return !!widget.image && widget.image !== 'none';
        if (widget.type !== 'text') return true;
        const content = ctx.multiLanguage.get(`text:${widget.mlId}:body`, main()).trim();
        return !!content && content !== 'Write what Members should read here.';
      });
    }
    if (page === 'more') return morePages().length > 0 && morePages().every(valid);
    return true;
  }
  function reason(page) {
    if (page === 'home') return 'Add a usable section and its main-language heading.';
    if (page === 'order') return !state.order.kind ? 'Choose how Members will order.' : state.order.kind === 'native' ? 'Check your ordering connection.' : 'Add a valid ordering website address.';
    if (page === 'menu') return 'Choose where your menu comes from, and add it.';
    if (page === 'more') return 'Choose destinations and finish their missing content.';
    if (page === 'about' || page === 'story') return 'Write a few lines about you in the Top banner.';
    if (page.startsWith('cpage-')) return 'Add a photo or write a few lines in the Top banner.';
    return 'Finish the linked page content.';
  }
  // Members can always open My account from their picture, even without a tab.
  const taskPages = () => [...new Set([...navigation().tabs, 'account'])];
  function tasks() {
    return [
      { key: 'branding', label: 'Branding', done: !!state.logo && !!state.color && state.confirmed.includes('branding'), valid: !!state.logo && !!state.color },
      ...(!state.main ? [{ key: 'languages', label: 'Choose app languages', done: false }] : []),
      // My QR Code's code comes from Hub; its one guided question is whether the Member code shows under it (Gal, Nov 29).
      ...taskPages().map(key => ({ key, label: label(key), done: valid(key) && state.confirmed.includes(key), valid: valid(key) })),
      ...(ctx.multiLanguage.locales().length > 1 || missingMain().length ? [{ key: 'translation', label: 'Review translations', done: state.translationAccepted && !missingMain().length }] : []),
    ];
  }
  function virtualFields() {
    const result = [...(ctx.memberVirtualFields?.values() || [])].filter(field => field.visible());
    for (const [kind, tile] of Object.entries(ctx.rwTiles)) {
      if (!document.querySelector(`[data-bind="[data-slot-name='rewards-${kind}']"]`)?.classList.contains('on')) continue;
      for (const property of ['headline', 'desc', 'btnText']) result.push({
        key: `reward:${kind}:${property}`, page: 'rewards', label: `${tile.name} · ${property}`,
        set: value => { tile[property] = value; ctx.rwRenderPhone(kind); },
      });
    }
    if (ctx.menuState.approach === 'manual') {
      for (const category of ctx.menuState.manual.categories) {
        result.push({ key: `manual:${category.id}:name`, page: 'menu', label: 'Menu category', set: value => { category.name = value; ctx.renderMenuPhone(); } });
        for (const item of category.items) for (const property of ['name','desc']) result.push({
          key: `manual:${item.id}:${property}`, page: 'menu', label: `${item.name || 'Menu item'} · ${property}`,
          set: value => { item[property] = value; ctx.renderMenuPhone(); },
        });
      }
    }
    return result;
  }
  function fields() {
    const included = new Set(screens().map(screen => screen.key));
    const seen = new Set();
    const actual = [...ctx.memberFields].filter(([input, field]) => {
      if (!input.isConnected || seen.has(field.key) || field.key === 'business.name' || /:(phone|email|address|url)$/i.test(field.key)) return false;
      seen.add(field.key);
      const owner = fieldPages.get(input) || inferPage(input, field.key);
      fieldPages.set(input, owner);
      const detail = input.closest('[data-detail]')?.dataset.detail;
      const block = field.key.startsWith('journey:') ? field.key.split(':')[1] : '';
      if (block && !state.blocks[block]?.enabled) return false;
      const stock = { profile:'profile', social:'social', 'order-again':'order-again', 'top-items':'top-items', 'menu-categories':'menu-categories', [ORDER_CARD]: ORDER_CARD }[detail];
      if (owner === 'home' && stock && !document.querySelector(`[data-widget-toggle="${stock}"]`)?.classList.contains('on')) return false;
      if (owner === 'home' && detail?.startsWith('promo') && !stock && !document.querySelector('[data-widget-toggle="promo-cards"]')?.classList.contains('on')) return false;
      return included.has(owner) || owner === 'custom' && state.custom.length > 0 || ['branding', 'business'].includes(owner);
    }).map(([input, field]) => ({
      input, key: field.key, page: fieldPages.get(input),
      label: input.closest('.cp-field, .gf-fieldset')?.querySelector('label, .gf-field-label')?.textContent.trim() || input.placeholder || field.key,
      source: sourceText(field.key),
    })).filter(field => field.source.trim());
    const known = new Set(actual.map(field => field.key));
    virtualFields().filter(field => included.has(field.page) && !known.has(field.key)).forEach(field =>
      actual.push({ ...field, input: null, source: sourceText(field.key) }));
    return actual.filter(field => field.source.trim());
  }
  function sourceText(key) { return text(key, main()) || text(key, ctx.getMemberSourceLocale(key)) || ctx.multiLanguage.get(key, main()); }
  function missingMain() { return state.main ? fields().filter(field => !text(field.key, main()).trim()) : []; }
  function missingTranslations(lang) { return fields().filter(field => !text(field.key, lang).trim()); }

  // Gifts (Gal, 2026-11-29; drawer Dec 9): tapping a Gift anywhere on the phone opens one drawer with its Hub details
  // (photo, kind, name, valid until, terms). It's read-only in the MVP: no Use, Redeem or ordering actions.
  const drawer = (name, html) => {
    const node = document.createElement('div');
    node.className = 'phone-modal jf-gift-modal jf-drawer';
    node.dataset.modal = name;
    node.innerHTML = `<div class="modal-sheet" role="dialog" aria-modal="true"><button class="modal-close" type="button" onclick="closeModal()" aria-label="Close">✕</button>${html}</div>`;
    (document.querySelector('#device-frame .phone-modal[data-modal="qr"]')?.parentElement || document.querySelector('#device-frame .device-screen'))?.append(node);
    node.addEventListener('click', event => { if (event.target === node) window.closeModal?.(); });
    return node;
  };
  const view = (sheet, name) => sheet.querySelectorAll('.jf-dv').forEach(v => { v.hidden = v.dataset.view !== name; });
  const giftSheet = drawer('gift', `
    <div class="jf-dv" data-view="detail">
      <div class="px-shop-art jf-dv-art" data-jf-gift-art></div>
      <span class="jf-dv-kind" data-jf-gift-kind>Gift</span>
      <div class="jf-dv-title" data-jf-gift-name></div>
      <div class="jf-dv-row"><span>Valid until</span><b data-jf-gift-until></b></div>
      <div class="jf-dv-terms"><span>Terms</span><p data-jf-gift-terms></p></div>
    </div>`);
  // My Gifts: preserve CE-6535 Redeem buttons when present; otherwise open the legacy Gift drawer.
  phone('gifts')?.querySelectorAll('.px-gift-pass > button').forEach(button => {
    if (button.hasAttribute('data-open-gift-redeem')) return;
    button.removeAttribute('data-phone-action');
    button.textContent = 'View';
    button.setAttribute('onclick', "openModal('gift')");
  });
  const giftHero = phone('gifts')?.querySelector('.px-gift-hero p');
  if (giftHero) giftHero.textContent = 'Show a gift at the counter to use it in store.';
  function fillGift(source) {
    const name = source.querySelector('.px-gift-copy strong, b')?.textContent.trim() || '';
    const gift = SAMPLE_GIFTS.find(g => g.name === name) || SAMPLE_GIFTS[Number(source.dataset.giftI) || 0];
    giftSheet.querySelectorAll('[data-jf-gift-kind]').forEach(n => { n.textContent = source.querySelector('.px-gift-kind, small')?.textContent.trim() || gift.kind; });
    giftSheet.querySelectorAll('[data-jf-gift-name]').forEach(n => { n.textContent = name || gift.name; });
    giftSheet.querySelector('[data-jf-gift-until]').textContent = gift.until;
    giftSheet.querySelector('[data-jf-gift-terms]').textContent = gift.terms;
    giftSheet.querySelector('[data-jf-gift-art]').className = `px-shop-art jf-dv-art ${gift.art}`;
    giftSheet.querySelector('[data-jf-gift-art]').style.backgroundImage = photoUrl(gift);
    view(giftSheet, 'detail');
  }

  // Point Shop item (Dec 9): detail → "Use 450 points?" → "It's in your Gifts". The balance is sample Hub data.
  const shopSheet = drawer('shop-item', `
    <div class="jf-dv" data-view="detail">
      <div class="px-shop-art jf-dv-art" data-shop-art></div>
      <span class="jf-dv-kind">Point Shop</span>
      <div class="jf-dv-title" data-shop-name></div>
      <div class="jf-dv-row"><span>Price</span><b data-shop-price></b></div>
      <div class="jf-dv-row"><span>You have</span><b>${formatPoints(SAMPLE_BALANCE)} points</b></div>
      <button class="jf-dv-btn" type="button" data-shop-get></button>
    </div>
    <div class="jf-dv jf-dv-center" data-view="confirm" hidden>
      <div class="jf-dv-title" data-shop-confirm></div>
      <p class="jf-dv-note" data-shop-left></p>
      <button class="jf-dv-btn" type="button" data-shop-yes>Yes, get it</button>
      <button class="jf-dv-btn ghost" type="button" data-shop-no>Not now</button>
    </div>
    <div class="jf-dv jf-dv-center" data-view="done" hidden>
      <div class="jf-dv-check" aria-hidden="true">✓</div>
      <div class="jf-dv-title">It’s in your Gifts</div>
      <p class="jf-dv-note">Show it at the counter to use it.</p>
      <button class="jf-dv-btn" type="button" data-shop-gifts>View my Gifts</button>
      <button class="jf-dv-btn ghost" type="button" onclick="closeModal()">Done</button>
    </div>`);
  function fillShop(source) {
    const name = source.querySelector('strong, b')?.textContent.trim() || '';
    const item = SAMPLE_SHOP.find(i => i.name === name) || SAMPLE_SHOP[Number(source.dataset.jfShop) || 0];
    const short = item.points - SAMPLE_BALANCE;
    shopSheet.querySelector('[data-shop-art]').className = `px-shop-art jf-dv-art ${item.art}`;
    shopSheet.querySelector('[data-shop-art]').style.backgroundImage = photoUrl(item);
    shopSheet.querySelector('[data-shop-name]').textContent = item.name;
    shopSheet.querySelector('[data-shop-price]').textContent = `${formatPoints(item.points)} points`;
    const get = shopSheet.querySelector('[data-shop-get]');
    get.disabled = short > 0;
    get.textContent = short > 0 ? `${formatPoints(short)} points to go` : `Get it for ${formatPoints(item.points)} points`;
    shopSheet.querySelector('[data-shop-confirm]').textContent = `Use ${formatPoints(item.points)} points for ${item.name}?`;
    shopSheet.querySelector('[data-shop-left]').textContent = `You’ll have ${formatPoints(SAMPLE_BALANCE - item.points)} points left.`;
    view(shopSheet, 'detail');
  }
  shopSheet.querySelector('[data-shop-get]').addEventListener('click', () => view(shopSheet, 'confirm'));
  shopSheet.querySelector('[data-shop-yes]').addEventListener('click', () => view(shopSheet, 'done'));
  shopSheet.querySelector('[data-shop-no]').addEventListener('click', () => view(shopSheet, 'detail'));
  shopSheet.querySelector('[data-shop-gifts]').addEventListener('click', () => { window.closeModal?.(); window.showPhonePage?.('gifts'); });
  // Point Shop page: the item card opens the drawer, its button reads "View" (or how many points are missing).
  phone('point-shop')?.querySelectorAll('.px-shop-card > button').forEach(button => {
    button.removeAttribute('data-phone-action');
    if (!button.disabled) button.textContent = 'View';
  });

  // Review's phone snapshots open each drawer as last filled, so they start with the first item.
  const firstGift = phone('gifts')?.querySelector('.px-gift-pass');
  if (firstGift) fillGift(firstGift);
  const firstShop = phone('point-shop')?.querySelector('.px-shop-card');
  if (firstShop) fillShop(firstShop);
  const tapped = target => {
    if (target.closest?.('[data-open-gift-redeem]')) return null;
    const gift = target.closest?.('#device-frame .px-gift-pass, #device-frame [data-jf-gift]');
    if (gift) return () => { fillGift(gift); window.openModal?.('gift'); };
    const item = target.closest?.('#device-frame .px-shop-card:not(.locked), #device-frame [data-jf-shop]');
    if (item && !document.body.matches('[data-member-preview="guest"]')) return () => { fillShop(item); window.openModal?.('shop-item'); };
    if (item) return () => window.showPhonePage?.('login');
    return null;
  };
  document.addEventListener('click', event => {
    const open = tapped(event.target);
    if (!open) return;
    event.preventDefault();
    event.stopPropagation();
    open();
  }, true);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const open = tapped(event.target);
    if (!open) return;
    event.preventDefault();
    open();
  }, true);

  // Rewards' top bar (Gal, Dec 9): always the slim bar Home folds into, and not editable. The Member's name, points and
  // progress, and a present with how many Gifts they can use (none, no present). A guest gets "Join and earn".
  const GIFT_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8c-1.5-3-5-3.5-5-1.2C7 8 9.5 8 12 8zm0 0c1.5-3 5-3.5 5-1.2C17 8 14.5 8 12 8z"/></svg>';
  function syncRewardsPoints() {
    const slot = document.getElementById('rw-points-slot');
    if (!slot) return;
    const card = phone('home')?.querySelector('.loyalty-card');
    const unit = card?.dataset.scheme === 'visits' ? 'visits' : 'pts';
    const points = card?.querySelector('.lc-points b')?.textContent.trim() || '1,240';
    const width = card?.querySelector('.lc-bar span')?.style.width || '83%';
    const gifts = state.memberEmpty ? 0 : SAMPLE_GIFTS.length;
    const present = gifts ? `<button type="button" class="rw-mb-gifts" data-jf-page="gifts" aria-label="${gifts} Gifts to use">${GIFT_ICON}<b>${gifts}</b></button>` : '';
    const html = `<div class="rw-member-bar"><span class="jf-fold-mid"><span class="jf-fold-member"><b>${SAMPLE_MEMBER}</b><span>★ ${esc(points)} ${unit}</span></span><span class="jf-fold-track"><span style="width:${esc(width)}"></span></span>
      <span class="jf-fold-guest"><b>Welcome!</b><span class="jf-fold-join">Join and earn</span></span></span>${present}</div>`;
    if (slot._html !== html) { slot.innerHTML = html; slot._html = html; }
  }
  const rewardsPage = phone('rewards');
  if (rewardsPage) new MutationObserver(() => { if (rewardsPage.classList.contains('active')) syncRewardsPoints(); })
    .observe(rewardsPage, { attributes: true, attributeFilter: ['class'] });

  function render() {
    if (document.querySelector('.brand-mark.has-logo')) state.logo = true;
    document.body.toggleAttribute('data-member-empty', !!state.memberEmpty);
    renderBlocks();
    renderOrder();
    syncHomeLayout();
    syncRewardsPoints();
    ctx.updateHomeEmptyState();
    renderNavigation();
    syncMoreList();
    paintSystemCopy();
    if (state.translationAccepted && fields().some(field => state.translationSources[field.key] !== field.source)) state.translationAccepted = false;
    const available = taskPages();
    state.confirmed = state.confirmed.filter(page => (page === 'branding' || available.includes(page)) && valid(page));
    document.body.classList.toggle('jf-rtl', ['he', 'ar'].includes(locale()));
    ctx.refreshReviewGallery?.();
    // My account follows ordering, languages and Credit (prototype/myAccount.js).
    window.renderMyAccount?.();
  }
  function paintSystemCopy() {
    ctx.memberFields.forEach((field, input) => {
      if (input.dataset.bindText) document.querySelectorAll(input.dataset.bindText).forEach(node => { node.dataset.jfAuthored = 'true'; });
    });
    const root = document.getElementById('app-shell');
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || parent.closest('[data-jf-authored], .custom-app-page, .jf-hub-widget, .jf-more-links, [data-rw-tile], [data-widget^="promo"]')) continue;
      const page = parent.closest('.app-page')?.dataset.page;
      if (['about','story','contact'].includes(page) && !parent.closest('.app-top-header')) continue;
      const previous = systemNodes.get(node);
      const unchanged = previous && node.nodeValue === previous.rendered;
      const source = unchanged ? previous.source : node.nodeValue.trim();
      const leading = unchanged ? previous.leading : node.nodeValue.match(/^\s*/)[0];
      const trailing = unchanged ? previous.trailing : node.nodeValue.match(/\s*$/)[0];
      const fixture = fixtureTranslations(source);
      const points = source.match(/^(\d[\d,]*) points$/);
      if (!fixture && !points) continue;
      const translated = fixture ? fixture[locale()] || fixture.en : `${points[1]} ${t('points')}`;
      const value = `${leading}${translated}${trailing}`;
      if (node.nodeValue !== value) node.nodeValue = value;
      systemNodes.set(node, { source, rendered: value, leading, trailing });
    }
  }
  function queue() {
    if (busy || scheduled) return;
    scheduled = true;
    queueMicrotask(() => { scheduled = false; render(); changed(); });
  }

  for (const key of Object.keys(state.blocks)) createBlock(key);
  ensureOrderCard();
  // Every Home section opens its editor in the third panel, beside the list (Vision opens only some there).
  // Promo cards and Menu Reels already open their own side panels, so they're left alone.
  const OWN_SIDE_PANEL = new Set(['promo-cards', 'menu-reels']);
  document.querySelectorAll('#cp-home .cp-widget-row [data-drill]').forEach(name => {
    const key = name.dataset.drill;
    const detail = document.querySelector(`#cp-home .cp-detail[data-detail="${key}"]`);
    if (detail && !OWN_SIDE_PANEL.has(key)) { detail.dataset.l3 = 'true'; detail.dataset.jfSide = 'true'; }
  });
  // Item editors inside a side-panel section (Top items, Menu categories) open one level further, in the fourth panel.
  const ITEM_EDITORS = { 'ti-item-edit': 'top-items', 'mc-item-edit': 'menu-categories' };
  const l3Body = document.getElementById('l3-body');
  if (l3Body) new MutationObserver(() => {
    for (const [item, parentKey] of Object.entries(ITEM_EDITORS)) {
      const node = l3Body.querySelector(`:scope > .cp-detail.show[data-detail="${item}"]`);
      const parent = document.querySelector(`.cp-detail[data-detail="${parentKey}"][data-jf-side]`);
      if (!node || !parent) continue;
      document.querySelector('#cp-home .cp-master')?.classList.remove('hide');
      window.openL3Panel(parent);
      window.openL4Panel(node);
    }
  }).observe(l3Body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  document.addEventListener('click', event => {
    const back = event.target.closest('.cp-back');
    if (!back) return;
    const detail = back.closest('.cp-detail');
    if (detail?.closest('#l4-body') && ITEM_EDITORS[detail.dataset.detail]) { event.stopImmediatePropagation(); window.closeL4Panel(); return; }
    if (detail?.dataset.jfSide && detail.closest('#l3-body')) window.closeL3Panel();
  }, true);
  ctx.importDraft({ bizName: 'Velvet Bistro', headline: '', focus: null, accent: '#6d28d9', done: [], lock: { free: true, reached: 99 } });
  ctx.applyGoalPreset('blank');
  ctx.setBrand('Velvet Bistro', 'VB', '');
  // About Us starts short, with sample lines in its Top banner so it never blocks the merchant (Gal, Dec 1). They count as
  // "Sample details": flagged on the row and replaced before Review & submit continues.
  ctx.importBuiltInPages({ pages: { about: { headline: 'About us', description: 'There is more to a great meal than what is on the plate. It is the care that goes into it, and the people you share it with.', sectionHeading: '', sectionP1: '', sectionP2: '', showValues: false, showQuote: false, cta1: '', cta2: '' } } });
  ctx.importMenuSource({ ...menuOriginal, approach: null, screen: 'chooser', webview: { ...menuOriginal.webview, url: '', connected: false }, manual: { ...menuOriginal.manual, started: false, categories: [] } });
  seedFixtures();
  memberRenderer(ctx, renderBlocks);
  document.addEventListener('como:draft-dirty', queue);
  document.addEventListener('input', event => { if (event.target.id === 'gf-accent-custom') { state.color = true; queue(); } });
  document.addEventListener('como:pages-changed', queue);
  const moreMaster = document.querySelector('#cp-more .cp-master');
  const moreSection = name => [...moreMaster.querySelectorAll(':scope > .cp-section')].find(section => section.querySelector('.cp-head-row')?.textContent.includes(name));
  moreSection('More tiles')?.classList.add('jf-legacy-more-controls');
  const moreControls = document.createElement('section');
  moreControls.className = 'cp-section open jf-more-pages';
  moreControls.innerHTML = '<div class="cp-head-row">Pages in More</div><div class="cp-body"></div>';
  // Order: pages first, then the optional look (subtitle, grid/list) folded away, then custom pages last.
  const look = document.createElement('details');
  look.className = 'jf-more-look';
  look.innerHTML = '<summary>Page look <small>Subtitle · grid or list</small></summary>';
  [moreSection('Header'), moreSection('Layout')].filter(Boolean).forEach(section => look.appendChild(section));
  const customSection = moreSection('Custom pages');
  customSection?.classList.add('jf-more-custom');
  moreMaster.append(moreControls, look);
  if (customSection) moreMaster.append(customSection);
  wireMoreGrid(moreControls);
  const paintMoreControls = syncMoreList;
  document.addEventListener('como:stepchange', paintMoreControls);
  window.setSlotPage = id => {
    const key = id.startsWith('cpage-') ? id : `cpage-${id}`;
    if (!state.extras.includes(key)) state.extras.push(key);
    render(); changed();
  };
  window.getSlotPageKey = () => navigation().tabs.find(key => key.startsWith('cpage-')) || '';
  window.clearSlotPage = () => {
    const key = window.getSlotPageKey();
    state.extras = state.extras.filter(item => item !== key);
    render(); changed();
  };
  document.addEventListener('como:pages-changed', () => {
    const available = new Set((window.getCustomPages?.() || []).map(page => page.key));
    state.extras = state.extras.filter(key => !key.startsWith('cpage-') || available.has(key));
    state.more = state.more.filter(key => !key.startsWith('cpage-') || available.has(key));
    state.custom = state.custom.filter(page => available.has(page.key));
    document.querySelectorAll('.app-page[data-page="more"] .more-grid .more-tile[data-member-page^="cpage-"]:not(.hidden-slot)').forEach(tile => {
      // Placing a custom page in More adds the tab once. Keeping its content must not undo a later Hide tab.
      if (state.more.includes(tile.dataset.memberPage)) return;
      state.more.push(tile.dataset.memberPage);
      if (!state.extras.includes('more')) state.extras.push('more');
    });
    paintMoreControls();
  });
  document.addEventListener('como:focus-changed', event => {
    if (busy || !['loyalty', 'ordering'].includes(event.detail?.goal)) return;
    // A "Not sure yet" merchant picking a focus from Vision's App focus card gets the journey's own preset (decision 5).
    if (state.focus === 'starter') { const goal = event.detail.goal; queueMicrotask(() => api.setFocus(goal)); return; }
    state.focus = event.detail.goal;
    if (state.order.kind === 'website') {
      document.body.classList.add('gf-applying-preset');
      ctx.setWidgetOn('order-again', false); ctx.setWidgetOn('top-items', false);
      document.body.classList.remove('gf-applying-preset');
    }
    queue();
  });
  document.getElementById('app-shell').addEventListener('click', event => {
    const link = event.target.closest(`[data-jf-page], [data-widget="${ORDER_CARD}"] .pc-card-btn`);
    if (link) { event.preventDefault(); event.stopImmediatePropagation(); show(link.dataset.jfPage || 'order'); }
  }, true);
  document.getElementById('bottom-nav').addEventListener('click', event => {
    const link = event.target.closest('[data-jf-page]');
    if (link) { event.preventDefault(); event.stopImmediatePropagation(); show(link.dataset.jfPage); }
  }, true);
  document.addEventListener('change', event => {
    if (event.target.matches('[data-jf-member-language]')) ctx.multiLanguage.setLocale(event.target.value);
  });
  render();
  const api = {
    state, ctx, main, locale, t, text, putText, mutate, render, show, label, screens,
    navigation, tabLabel, renameTab, moveTab, morePages, moreCandidates, tasks, valid, reason, fields, missingTranslations, missingMain, selectedHome, homeChoices,
    toggleHome, setLanguages, menuOriginal, currentSections, orderSections, setSections, sectionAvailable, ROW_OF, hasOrdering,
    syncHomeLayout, includedHomeSections,
    chooseHome(key) {
      if (!templateKeys(hasOrdering()).includes(key)) throw new Error('This Home is not available with the current ordering choice.');
      if (state.homeTemplate === key) return;
      if (state.homeTemplate) (state.homeVariants ||= {})[state.homeTemplate] = currentSections();
      state.homeTemplate = key;
      state.homeLayout = homeLayoutOf(key);
      setSections(state.homeVariants?.[key] || homeTemplate(key).rows);
      if (state.homeLayout === 'brand') orderSections(['profile', ...currentSections().filter(k => k !== 'profile')]);
      syncHomeLayout();
      state.confirmed = state.confirmed.filter(page => page !== 'home');
      show('home');
    },
    // Branding › Home layout (Gal, Dec 1). The brand header always shows the Member's points, so they stay on and first.
    setHomeLayout(layout) {
      if (state.homeLayout === layout) return;
      mutate(() => {
        state.homeLayout = layout;
        if (layout === 'brand' && !currentSections().includes('profile')) setStock('profile', true);
      });
      if (layout === 'brand') orderSections(['profile', ...currentSections().filter(k => k !== 'profile')]);
      syncHomeLayout();
      ctx.markDirty?.();
    },
    setOrderingOffered(offered) {
      if (state.order.offered === offered) return;
      if (state.homeTemplate) {
        (state.homeVariants ||= {})[state.homeTemplate] = currentSections();
        state.homeTemplate = null;
      }
      mutate(() => {
        state.order.offered = offered;
        setStock(ORDER_CARD, offered);
        state.confirmed = state.confirmed.filter(key => !['home', 'order'].includes(key));
        if (!offered) {
          state.extras = state.extras.filter(key => key !== 'order');
          state.order.kind = null;
          state.order.connected = false;
          for (const key of NEEDS_NATIVE) setStock(key, false);
        } else state.extras = state.extras.filter(key => key !== 'menu');
      });
      if (!offered) api.setFocus('loyalty');
      else if (state.focus) orderSections(prioritizeHome(currentSections(), state.focus));
    },
    setOrderingKind(kind) {
      const priorOrder = currentSections();
      mutate(() => {
        state.order.kind = kind;
        state.order.connected = false;
        if (kind === 'native') ctx.setOrderingMode('native');
      });
      // Vision's ordering mode can apply its own preset; the merchant's sections win (website: in-app-only ones fall back).
      setSections(priorOrder);
    },
    setFocus(focus, keepSections = false) {
      if (state.focus === focus) return;
      const previous = keepSections ? currentSections() : null;
      mutate(() => {
        state.focus = focus;
        // "Not sure yet" = a neutral start: no Home preset, no ordering, no Vision goal. Members' Home starts empty.
        ctx.applyGoalPreset(focus === 'starter' ? 'blank' : focus === 'balanced' ? 'loyalty' : focus);
        setStock(ORDER_CARD, hasOrdering());
        for (const key of ['profile', 'promo-cards', 'social', 'order-again', 'top-items', 'menu-categories', 'menu-reels']) setStock(key, false);
        Object.values(state.blocks).forEach(block => { block.enabled = false; });
        setStock('profile', focus !== 'starter');
        if (focus === 'loyalty') {
          state.blocks.gifts.enabled = true;
          phone('home').querySelector('.loyalty-card')?.after(widgetPanels.get('gifts').element);
        }
        state.homeAnswered = false;
      });
      const ordered = prioritizeHome(previous || currentSections(), focus);
      if (previous) setSections(ordered);
      else orderSections(ordered);
    },
    moveMore(key, direction) {
      const pages = morePages();
      const from = pages.indexOf(key), to = from + direction;
      if (from < 0 || to < 0 || to >= pages.length) return;
      [pages[from], pages[to]] = [pages[to], pages[from]];
      mutate(() => { state.moreOrder = pages; });
    },
    confirm(page) {
      if (!valid(page)) throw new Error(reason(page));
      if (!state.confirmed.includes(page)) state.confirmed.push(page);
      changed();
    },
    // Vision's own Settings › Online ordering connected (or disconnected) the provider: mirror it, keep its provider choice.
    markConnected(on) {
      mutate(() => {
        state.order.connected = on;
        state.order.failure = '';
        if (on) { ctx.menuState.approach = 'ordering'; ctx.renderMenuPhone(); }
      });
    },
    connectNative(success) {
      mutate(() => {
        state.order.connected = success;
        state.order.failure = success ? '' : 'The simulated connection did not complete. Retry or go back.';
        ctx.importOrderingState({ ...ctx.exportOrderingState(), provider: 'deliverect', connected: success });
        ctx.menuState.approach = 'ordering';
        ctx.renderMenuPhone();
      });
    },
    // A complete app with real-looking content. It's the starting point for editing a live app (?flow=edit) and for
    // store submission (?flow=submit, origin 'new'). A live app has real contact details, not Vision's samples, so
    // Review & submit can continue.
    existing({ origin = 'existing', app } = {}) {
      mutate(() => {
        state.origin = origin; state.logo = state.color = true; state.main = 'en'; state.focus = 'loyalty';
        state.extras = ['locations', 'menu', 'more']; state.more = ['about', 'contact'];
        state.navAnswered = state.homeAnswered = true;
        ctx.applyGoalPreset('loyalty');
        state.blocks.gifts.enabled = true;
        ctx.importBuiltInPages({ pages: {
          about: { description: app?.about || 'A neighborhood table for good food and good company. This is illustrative merchant copy.' },
          contact: { direct: [{ value: '+1 (212) 555-0147' }, { value: app?.contact || 'hello@velvetbistro.com' }] },
        } });
        if (app) {
          state.business.name = app.branding;
          ctx.setBrand(app.branding, app.branding.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase(), '');
          ctx.multiLanguage.set('business.name', app.branding);
          ctx.multiLanguage.set('bound:.greet-row .hello', app.home);
          for (const page of ['rewards', 'locations', 'more']) {
            ctx.multiLanguage.set(`bound:.app-page[data-page='${page}'] .app-top-header .brand-text .sub`, app[page]);
          }
        }
        ctx.importMenuSource({ ...menuOriginal, approach: 'manual', screen: 'build-method', manual: { ...menuOriginal.manual, started: true } });
        state.confirmed = ['branding', ...taskPages()];
      });
    },
  };
  return api;
}
