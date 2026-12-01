// Menu as a list card (Gal, Dec 1): the SCREEN ADAPTER for the Menu tab, on the same pattern as Home, Rewards and About.
// Row 1 is where the menu comes from (a question with the answers on the right). The rows under it follow the answer:
// the web page's address, the PDF, or, when it's built here, the Top banner and one row per category. A category opens
// its items in the third column (Vision's own items screen with its inline item editor: categories and items, two
// levels, like Vision). Categories drag to reorder, the trash can takes one off, and "Add a category" adds a new one or
// puts one back. With website ordering the menu starts as the ordering website, which Online ordering already set up.
import { esc } from '../journey-copy.js';
import { safeURL } from '../journey-model.js';
import './menu-list.css';

const PAGE = '#app-shell .app-page[data-page="menu"]';
const SOURCE = 'source', WEB = 'web', PDF = 'pdf', HERO = 'hero', NEW_CAT = 'new:category';
const SWATCH = ['#8a6a4a', '#b4585e', '#7a6bb0', '#5f8a6a', '#c08a3e', '#4a6f8a'];
const svg = (d, size = 14) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
const ICON = {
  source: svg('<path d="M12 6.5C10.2 5 7.6 4.5 4 4.5v13c3.6 0 6.2.5 8 2 1.8-1.5 4.4-2 8-2v-13c-3.6 0-6.2.5-8 2z"/><path d="M12 6.5v13"/>'),
  site: svg('<path d="M6 2.5L3.5 6.5V20a1.5 1.5 0 001.5 1.5h14a1.5 1.5 0 001.5-1.5V6.5L18 2.5z"/><path d="M3.5 6.5h17M16 10.5a4 4 0 01-8 0"/>', 18),
  web: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 010 18 15 15 0 010-18z"/>', 18),
  pdf: svg('<path d="M14 2.5H7a2 2 0 00-2 2v15a2 2 0 002 2h10a2 2 0 002-2V7.5z"/><path d="M14 2.5v5h5M9 13h6M9 17h4"/>', 18),
  manual: svg('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>', 18),
  photo: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-9 8"/>', 18),
  none: svg('<rect x="3" y="5" width="18" height="14" rx="2"/>', 18),
};
const CHIP = { [SOURCE]: ICON.source, [WEB]: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 010 18 15 15 0 010-18z"/>'), [PDF]: svg('<path d="M14 2.5H7a2 2 0 00-2 2v15a2 2 0 002 2h10a2 2 0 002-2V7.5z"/><path d="M14 2.5v5h5"/>'), [HERO]: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-9 8"/>') };
const host = url => String(url || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
const catKey = id => `cat:${id}`;
const idOf = key => String(key).slice(4);
const uid = () => `cat-${Math.random().toString(36).slice(2, 8)}`;
const opt = (action, value, icon, title, sub, on) => `<button type="button" class="jf-qopt" data-j-action="${action}" data-value="${esc(value)}" id="jf-mn-${esc(action)}-${esc(value)}" aria-pressed="${!!on}"><span class="jf-qopt-ic" aria-hidden="true">${icon}</span><span><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="jf-qopt-r" aria-hidden="true"></span></button>`;

export function createMenuAdapter({ ctx, model }) {
  const s = model.state;
  const m = () => ctx.menuState;
  // Categories taken off, so "Add a category" can put one back as it was (Gal, Dec 1).
  const removed = [];
  // The web page address, kept while "My ordering website" borrows the same web view.
  let pageStash = null;

  function source() {
    const menu = m();
    if (s.order.kind === 'native') return 'native';
    if (menu.orderSite) return 'site';
    return ['webview', 'pdf', 'manual'].includes(menu.approach) ? menu.approach : null;
  }
  const changed = () => { ctx.refreshMenuEditor?.(); ctx.renderMenuPhone?.(); ctx.markDirty?.(); };

  function setSource(value, { quiet = false } = {}) {
    const menu = m(), was = source();
    if (!value || value === was || value === 'native') return;
    if (was === 'webview') pageStash = { url: menu.webview.url, connected: menu.webview.connected };
    menu.orderSite = value === 'site';
    menu.approach = value === 'site' ? 'webview' : value;
    menu.integration = null;
    if (value === 'site') { const url = safeURL(s.order.url) ? s.order.url : ''; menu.webview.url = url; menu.webview.connected = !!url; }
    else if (value === 'webview') { menu.webview.url = pageStash?.url || ''; menu.webview.connected = !!pageStash?.connected; }
    if (value === 'manual') menu.manual.started = true;
    menu.manual.activeCat = null;
    menu.manual.activeItem = null;
    if (quiet) { ctx.refreshMenuEditor?.(); ctx.renderMenuPhone?.(); } else changed();
  }
  // The menu follows the ordering choice: an ordering website it no longer uses stops being the menu, and website
  // ordering already answers where the menu is (Gal, Dec 1), so a menu with no source starts as that website.
  function normalize() {
    const menu = m();
    if (s.order.kind === 'native') return;
    if (menu.approach === 'ordering') { menu.approach = null; ctx.renderMenuPhone?.(); }
    if (menu.orderSite && s.order.kind !== 'website') {
      menu.orderSite = false; menu.approach = null; menu.webview.url = ''; menu.webview.connected = false;
      ctx.renderMenuPhone?.();
    }
    if (!menu.approach && s.order.kind === 'website') setSource('site', { quiet: true });
    if (menu.orderSite) {
      const url = safeURL(s.order.url) ? s.order.url : '';
      if (menu.webview.url !== url || menu.webview.connected !== !!url) { menu.webview.url = url; menu.webview.connected = !!url; ctx.renderMenuPhone?.(); }
    }
  }

  const cats = () => m().manual.categories;
  const catById = id => cats().find(cat => cat.id === id);
  const catName = cat => String(cat?.name || '').trim() || 'New category';
  const itemsWhat = cat => cat.items.length ? `${cat.items.length} ${cat.items.length === 1 ? 'item' : 'items'}` : 'No items yet';
  function sourceWhat(src) {
    const menu = m();
    if (src === 'native') return 'From your online ordering';
    if (src === 'site') return safeURL(s.order.url) ? `Your ordering website · ${host(s.order.url)}` : 'Your ordering website · not added yet';
    if (src === 'webview') return 'A menu web page';
    if (src === 'pdf') return 'A PDF';
    if (src === 'manual') return `Built here · ${cats().length} ${cats().length === 1 ? 'category' : 'categories'}`;
    return menu.approach ? '' : 'Not chosen yet';
  }

  function rows() {
    normalize();
    const src = source(), menu = m();
    const fixed = { pinned: true, unnumbered: true, editable: true, removable: false, locked: false };
    const list = [{ key: SOURCE, name: 'Menu source', what: sourceWhat(src), question: 'Where does your menu come from?', chip: CHIP[SOURCE], ...fixed }];
    if (src === 'webview') list.push({ key: WEB, name: 'Your menu web page', what: menu.webview.connected ? host(menu.webview.url) : 'Add its address', question: 'What’s your menu’s web address?', chip: CHIP[WEB], ...fixed });
    if (src === 'pdf') list.push({ key: PDF, name: 'Your PDF menu', what: menu.pdf.uploaded ? menu.pdf.name || 'Your PDF' : 'Upload your PDF', question: 'Upload your menu PDF', chip: CHIP[PDF], ...fixed });
    if (src === 'manual') {
      list.push({ key: HERO, name: 'Top banner', what: menu.manual.hero === null ? 'No photo yet · optional' : 'With a photo', question: 'Want a photo at the top of your menu?', chip: CHIP[HERO], ...fixed });
      cats().forEach(cat => list.push({ key: catKey(cat.id), name: catName(cat), what: itemsWhat(cat), question: `What’s in ${catName(cat)}?`,
        pinned: false, unnumbered: false, editable: true, removable: true, locked: false }));
    }
    return list;
  }

  // The answers under "Where does your menu come from?", with what's next under the picked one (like Online ordering).
  function sourceBody() {
    const src = source(), menu = m();
    if (src === 'native') return `<p class="jf-qhint">Your menu comes from your online ordering. Members see it in your Order tab.</p><button type="button" class="jf-qlink" data-j-action="task" data-value="order" id="jf-mn-go-order">Go to Online ordering</button>`;
    // Quiet (not blue): the walk's Next, or Done, is the one blue button on screen.
    const go = (action, value, text, id) => `<button type="button" class="br-button jf-mn-next" data-j-action="${action}" data-value="${esc(value)}" id="${id}">${esc(text)} →</button>`;
    const status = {
      site: safeURL(s.order.url)
        ? `<p class="jf-qok">✓ Members see ${esc(host(s.order.url))} as your menu</p>`
        : `<p class="jf-qhint">Add your website’s address on the Online ordering screen first.</p><button type="button" class="jf-qlink" data-j-action="task" data-value="order" id="jf-mn-go-order">Go to Online ordering</button>`,
      webview: menu.webview.connected
        ? `<p class="jf-qok">✓ ${esc(host(menu.webview.url))}</p><button type="button" class="jf-qlink" data-j-action="lc-row" data-value="${WEB}" id="jf-mn-web-change">Change the address</button>`
        : go('lc-row', WEB, 'Add its address', 'jf-mn-web-go'),
      pdf: menu.pdf.uploaded
        ? `<p class="jf-qok">✓ ${esc(menu.pdf.name || 'Your PDF')}</p><button type="button" class="jf-qlink" data-j-action="lc-row" data-value="${PDF}" id="jf-mn-pdf-change">Replace it</button>`
        : go('lc-row', PDF, 'Upload your PDF', 'jf-mn-pdf-go'),
      manual: cats().length
        ? `<p class="jf-qok">✓ ${cats().length} ${cats().length === 1 ? 'category' : 'categories'} · click one in your list to add its items</p>`
        : go('menu-first', NEW_CAT, 'Add your first category', 'jf-mn-first'),
    };
    const choices = [
      ...(s.order.kind === 'website' ? [['site', ICON.site, 'My ordering website', safeURL(s.order.url) ? `${host(s.order.url)}, from Online ordering` : 'The address from Online ordering']] : []),
      ['webview', ICON.web, 'A menu web page', 'Your menu’s page on your website, shown in the app'],
      ['pdf', ICON.pdf, 'A PDF', 'Upload your menu as a PDF. View only'],
      ['manual', ICON.manual, 'Build it here', 'Add categories and items yourself. View only'],
    ];
    return `<div class="jf-qopts">${choices.map(([value, icon, title, sub]) => opt('menu-src', value, icon, title, sub, src === value)
      + (src === value ? `<div class="jf-oo-status jf-mn-status">${status[value]}</div>` : '')).join('')}</div>`;
  }
  function heroBody() {
    const on = m().manual.hero !== null;
    return `<div class="jf-qopts">${opt('menu-hero', 'photo', ICON.photo, on ? 'A photo' : 'Add a photo', on ? 'A sample photo · click to try another' : 'A wide photo above your categories', on)}${opt('menu-hero', 'none', ICON.none, 'No photo', 'A plain banner with your menu’s title', !on)}</div>`;
  }
  function setHero(value) {
    const menu = m();
    if (value === 'none') { if (menu.manual.hero !== null) ctx.setMenuHero?.(null); return; }
    // Vision's own Set / Replace: the next sample photo, with its toast.
    document.getElementById('ms-hero-set')?.click();
  }

  function panel(key) {
    if (key === SOURCE || key === HERO) return { open: () => { model.show('menu'); return null; }, fields: () => '', bind: () => null };
    if (key === WEB || key === PDF) return { open: () => { model.show('menu'); return ctx.openMenuGuided?.(key === WEB ? 'webview' : 'pdf') || null; }, fields: () => '', bind: () => null };
    const cat = String(key).startsWith('cat:') && catById(idOf(key));
    if (!cat) return null;
    return {
      withEditor: true,
      open: () => { model.show('menu'); return ctx.openMenuGuided?.('build-items', cat.id) || null; },
      fields: () => `<div class="ws-fields"><div class="ws-field ws-text"><label for="jf-mn-cat">Category name</label><input id="jf-mn-cat" type="text" maxlength="30" value="${esc(cat.name)}" placeholder="e.g. Breakfast"></div></div>`,
      bind(fieldsHost) {
        const input = fieldsHost.querySelector('#jf-mn-cat');
        const on = () => {
          cat.name = input.value;
          const title = document.getElementById('jf-l3-title');
          if (title) title.textContent = catName(cat);
          changed();
        };
        input?.addEventListener('input', on);
        // A new category starts with its name box ready to type in.
        if (input && !cat.name) setTimeout(() => { if (input.isConnected) input.focus(); }, 120);
        return () => {
          input?.removeEventListener('input', on);
          // Leaving the category takes its "Editing" marks off the phone.
          const menu = m();
          if (menu.manual.activeCat === cat.id) { menu.manual.activeCat = null; menu.manual.activeItem = null; ctx.renderMenuPhone?.(); }
        };
      },
    };
  }

  function addable() {
    if (source() !== 'manual') return [];
    return [{ key: NEW_CAT, name: 'A new category', what: 'Name it, then add its items', group: '', locked: false },
      ...removed.map(({ cat }) => ({ key: `back:${cat.id}`, name: catName(cat), what: `${itemsWhat(cat)} · put it back`, group: 'Categories you took off', locked: false }))];
  }
  function commit(key) {
    const menu = m();
    if (key === NEW_CAT) {
      const cat = { id: uid(), name: '', color: SWATCH[cats().length % SWATCH.length], hero: false, items: [] };
      menu.manual.categories.push(cat);
      menu.manual.started = true;
      changed();
      return catKey(cat.id);
    }
    if (String(key).startsWith('back:')) {
      const at = removed.findIndex(entry => entry.cat.id === key.slice(5));
      if (at < 0) return null;
      const [{ cat, index }] = removed.splice(at, 1);
      menu.manual.categories.splice(Math.min(index, cats().length), 0, cat);
      changed();
      return catKey(cat.id);
    }
    return null;
  }
  function remove(key) {
    const menu = m(), id = idOf(key), index = cats().findIndex(cat => cat.id === id);
    if (index < 0) return;
    const [cat] = menu.manual.categories.splice(index, 1);
    removed.push({ cat, index });
    if (menu.manual.activeCat === id) { menu.manual.activeCat = null; menu.manual.activeItem = null; }
    changed();
  }
  function reorder(keys) {
    const order = keys.filter(key => String(key).startsWith('cat:')).map(idOf);
    m().manual.categories.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    changed();
  }

  function valid() {
    const src = source(), menu = m();
    if (src === 'native') return s.order.connected ? { ok: true } : { ok: false, key: SOURCE, message: 'Your menu comes from online ordering. Connect your provider so Members see it.', short: 'Connect your ordering', action: 'Show me' };
    if (!src) return { ok: false, key: SOURCE, message: 'Members need a menu here. Choose where it comes from.', short: 'Choose where your menu comes from', action: 'Choose it' };
    if (src === 'site' && !safeURL(s.order.url)) return { ok: false, key: SOURCE, message: 'Your menu is your ordering website. Add its address on the Online ordering screen first.', short: 'Add your ordering website', action: 'Show me' };
    if (src === 'webview' && !(menu.webview.connected && safeURL(menu.webview.url))) return { ok: false, key: WEB, message: 'Add your menu’s web address so Members can open it.', short: 'Add the address', action: 'Add it' };
    if (src === 'pdf' && !menu.pdf.uploaded) return { ok: false, key: PDF, message: 'Upload your menu PDF so Members can open it.', short: 'Upload your PDF', action: 'Upload it' };
    if (src === 'manual') {
      if (!cats().length) return { ok: false, message: 'Your menu is empty. Add a category, then its first item.' };
      const unnamed = cats().find(cat => !String(cat.name || '').trim());
      if (unnamed) return { ok: false, key: catKey(unnamed.id), message: 'A category has no name yet. Give it one so Members know what’s in it.', short: 'Give it a name', action: 'Name it' };
      if (!cats().some(cat => cat.items.length)) { const first = cats()[0]; return { ok: false, key: catKey(first.id), message: `${catName(first)} has no items yet. Add its first item.`, short: 'Add its first item', action: 'Add one' }; }
    }
    return model.valid('menu') ? { ok: true } : { ok: false, message: model.reason('menu') };
  }

  return {
    screen: 'menu',
    home: 'menu',
    get noun() { return model.label('menu') || 'Menu'; },
    get title() { return `This is your ${model.label('menu') || 'Menu'}`; },
    get intro() {
      const src = source();
      if (src === 'manual') return 'Members see these categories from top to bottom. Drag ⠿ to change the order, or click one to add its items.';
      if (src) return `Members open your menu from ${model.navigation().tabs.includes('menu') ? 'the Menu tab' : 'its tile in More'}. Click a row to change it.`;
      return 'Choose where your menu comes from. Your phone shows it the way Members will.';
    },
    walkWhy: 'Answer each question on the right. Your phone shows your menu the way Members will.',
    itemNoun: ['category', 'categories'],
    addLabel: 'Add a category',
    groups: ['', 'Categories you took off'],
    // "Add a category" adds one straight away; it opens a list only when there's a category to put back.
    directAdd: true,
    addQuestion: () => cats().length ? 'Want another category?' : 'Add your first category',
    addHint: () => removed.length ? `A new one, or put back ${removed.map(({ cat }) => catName(cat)).slice(-2).join(', ')}` : 'Name it, then add its items',
    previewable: false,
    rows,
    target(key) {
      if (key === HERO) return `${PAGE} .pm-hero`;
      if (String(key).startsWith('cat:')) return `${PAGE} .pm-cat[data-cat="${idOf(key)}"]`;
      return `${PAGE} #pm-render`;
    },
    reorder,
    addable,
    lockNote: () => null,
    preview: () => null,
    clearPreview: () => {},
    previewKey: () => null,
    commit,
    remove,
    undoRemove: key => { commit(`back:${idOf(key)}`); },
    panel,
    valid,
    walk(key) {
      const row = rows().find(r => r.key === key);
      if (!row) return null;
      if (key === SOURCE) return { kind: 'html', title: row.question, why: source() ? 'Change it any time. What you add to each one is kept.' : 'Pick one. Your phone shows it right away.', body: sourceBody(), more: false };
      if (key === HERO) return { kind: 'html', title: row.question, why: 'It sits above your categories. It’s optional.', body: heroBody(), more: false };
      return { kind: 'panel', title: row.question, why: '' };
    },
    setSource,
    setHero,
    // Run on every render, so the phone, More and Review agree before the Menu screen is ever opened.
    sync: normalize,
  };
}
