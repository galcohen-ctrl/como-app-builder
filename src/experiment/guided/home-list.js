// Home list (Option A, Gal 2026-11-29): the screen adapter the list card engine renders Home from.
// Contract: CONTRACTS-home-rewards.md › "Screen adapter". Everything here drives Vision's real rows, toggles and panels;
// the hover preview is phone-only (a copy of the hidden section, or a sample for brand-new kinds), so it changes no state.
import { homeSectionInfo, brandHeadInfo, ORDER_CARD } from '../home-templates.js';
import { setupFor, renderSetupFields, bindSetupFields } from './widget-setups.js';
import './home-list.css';

const PSEUDO = new Set(['cover', 'sample-menu', 'sample-repeat', 'sample-picks']);
const INSTANCE = /^(promo-cards|text-divider|image-banner)-\d+$/;
const PINNED = 'menu-reels';
const LOCK_NOTE = 'Order Again, Top Items and Menu unlock once you connect online ordering.';
const SOLO_WHAT = 'One full-screen photo with an Order button.';
// Phone classes that belong to highlights or old previews; a preview copy never carries them.
const TRANSIENT = ['hidden-slot', 'widget-ghost', 'jf-phone-editing', 'jf-phone-highlight', 'jf-phone-flash', 'jf-phone-appear', 'highlight-target', 'dismissed', 'hidden'];

// One plain line of what Members see, and the walk question, per section.
const COPY = {
  profile: ['A greeting, their points and progress to the next reward.', 'How should Home greet Members?'],
  'jf-gifts': ['The Gifts and Deals they can use today.', 'What should the Gifts & Deals heading say?'],
  'jf-punch': ['Their stamps toward a free item.', 'What should the Punch Card heading say?'],
  'jf-shop': ['What they can get with their points.', 'What should the Point Shop heading say?'],
  [ORDER_CARD]: ['A photo and an Order button that opens online ordering.', 'How should your Order card look?'],
  'promo-cards': ['Swipeable cards with your offers and news.', 'What do you want to promote?'],
  social: ['Links to your Instagram, TikTok and Facebook.', 'Where can Members follow you?'],
  [PINNED]: ['Always at the top. Short videos of your dishes.', 'What should the reels label say?'],
  'order-again': ['Their last order, ready to order again in one tap.', 'How should Order Again look?'],
  'top-items': ['Your most popular dishes.', 'Which dishes should Members see first?'],
  'menu-categories': ['Your menu categories as photo tiles.', 'How should your menu look on Home?'],
};
// Brand-new kinds: [kind, dropdown name, what Members see, walk question, Vision instance prefix].
const NEW = [
  // Featured promotions and Promo cards are the same section (Gal, Nov 30): one name, numbered like Vision when there are several.
  ['promo', 'Featured promotions', 'Swipeable cards with your offers and news.', 'What do you want to promote?', 'promo-cards-'],
  ['divider', 'Text', 'A short heading that splits Home into parts.', 'What should this heading say?', 'text-divider-'],
  ['image', 'Image banner', 'One big photo, with an optional tap action.', 'Which photo should Members see?', 'image-banner-'],
];
const kindOf = key => NEW.find(([, , , , prefix]) => INSTANCE.test(key) && key.startsWith(prefix));
const asset = file => `${import.meta.env?.BASE_URL || '/'}${file}`;

export function createHomeAdapter({ ctx, model } = {}) {
  const $ = (selector, root = document) => root.querySelector(selector);
  const home = () => $('#app-shell .app-page[data-page="home"]');
  const toggleOf = key => $(`#cp-home-widgets [data-widget-toggle="${CSS.escape(key)}"]`);
  const rowOf = key => toggleOf(key)?.closest('.cp-widget-row') || null;
  const visionName = key => rowOf(key)?.querySelector('.w-name')?.textContent.trim() || '';
  const choiceOf = key => Object.entries(model.ROW_OF).find(([, row]) => row === key)?.[0];
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Ordering sections stay samples until ordering is connected; Vision opens provider setup on any click on them (QA D1).
  const isLocked = key => !!rowOf(key)?.matches('.cp-widget-row.cp-oo-widget.locked') && !document.body.classList.contains('oo-connected');
  const isOn = key => model.currentSections().includes(key);
  const brandHead = () => model.state?.homeLayout === 'brand';
  const isSolo = () => { const on = model.currentSections(); return on.length === 1 && on[0] === ORDER_CARD; };
  // The Order online card isn't offered on Homes that never had it, but one the merchant removes here comes back.
  const returnable = new Set();

  function quietToggle(toggle) {
    // Inside Vision's preset guard so bindings.js doesn't open the section's panel on its own.
    document.body.classList.add('gf-applying-preset');
    try { toggle.click(); } finally { document.body.classList.remove('gf-applying-preset'); }
  }
  // Rows carry both classes; Vision's ghost preview hides a section whose row lacks 'on'.
  function syncRowClasses(key) {
    const row = rowOf(key), on = !!toggleOf(key)?.classList.contains('on');
    if (row) { row.classList.toggle('on', on); row.classList.toggle('off', !on); }
  }
  function setStock(key, on) {
    const choice = choiceOf(key);
    if (choice) model.toggleHome(choice, on);
    else { const toggle = toggleOf(key); if (toggle && toggle.classList.contains('on') !== on) quietToggle(toggle); }
    syncRowClasses(key);
  }
  function mute(toastBefore) {
    // The engine says "<name> removed." itself; Vision's own toast would double it.
    const toast = document.getElementById('toast-hint');
    if (toast?.classList.contains('show') && document.getElementById('toast-message')?.textContent !== toastBefore) toast.classList.remove('show');
  }

  const isPromo = key => key === 'promo-cards' || kindOf(key)?.[0] === 'promo';
  function nameOf(key) {
    if (isPromo(key)) {
      // Vision's rule (renumberPromoWidgetLabels): one keeps the plain name; several are numbered in Home's order.
      const same = model.includedHomeSections().filter(isPromo), n = same.indexOf(key);
      return same.length > 1 && n >= 0 ? `Featured promotions ${n + 1}` : 'Featured promotions';
    }
    const kind = kindOf(key);
    if (kind) {
      // Named like the dropdown option the merchant picked; numbered only when Home has more than one of that kind.
      const same = model.includedHomeSections().filter(k => kindOf(k)?.[0] === kind[0]);
      const n = same.indexOf(key);
      return same.length > 1 && n >= 0 ? `${kind[1]} ${n + 1}` : kind[1];
    }
    return homeSectionInfo[key]?.[0] || visionName(key) || key;
  }
  function whatOf(key) {
    if (key === ORDER_CARD && isSolo()) return SOLO_WHAT;
    return COPY[key]?.[0] || kindOf(key)?.[2] || (homeSectionInfo[key]?.[1] ? `Shows ${homeSectionInfo[key][1]}.` : '');
  }
  const questionOf = key => (key === ORDER_CARD && isSolo() ? 'Where should the Order button sit?' : COPY[key]?.[1] || kindOf(key)?.[3] || `How should ${nameOf(key)} look?`);
  const targetOf = key => {
    const page = '#app-shell .app-page[data-page="home"]', k = CSS.escape(key);
    return `${page} > [data-widget="${k}"], ${page} > [data-jf-preview-of="${k}"]`;
  };
  // The order the merchant sees, without the pinned reels (Vision keeps them at the top on its own).
  const sequence = () => api.rows().map(row => row.key).filter(key => key !== PINNED);

  // ---------- Preview: phone-only, no state change ----------
  let current = null; // { key, el, observer, scrollTop }
  function scrollToEl(el) {
    const shell = document.getElementById('app-shell');
    if (!shell || !el?.isConnected) return;
    let top = 0;
    if (getComputedStyle(el).position !== 'absolute') {
      const box = shell.getBoundingClientRect(), r = el.getBoundingClientRect();
      const scale = shell.offsetHeight ? box.height / shell.offsetHeight : 1;
      top = shell.scrollTop + (r.top - box.top) / scale - Math.max(0, (shell.clientHeight - r.height / scale) / 2);
    }
    shell.scrollTo({ top: Math.max(0, top), behavior: reduced() ? 'auto' : 'smooth' });
  }
  function copyOf(node) {
    const copy = node.cloneNode(true);
    copy.classList.remove(...TRANSIENT);
    [copy, ...copy.querySelectorAll('[id], [data-widget]')].forEach(el => { el.removeAttribute('id'); el.removeAttribute('data-widget'); });
    return copy;
  }
  function stockPreview(key) {
    const page = home(), roots = [...page.querySelectorAll(`:scope > [data-widget="${CSS.escape(key)}"]`)];
    if (!roots.length) return null;
    if (roots.length === 1) return copyOf(roots[0]);
    // Grouped sections (Points card = greeting + loyalty card) preview as one outlined block.
    const group = document.createElement('div');
    group.className = 'jf-hl-group';
    roots.forEach(root => group.append(copyOf(root)));
    return group;
  }
  // Realistic samples for brand-new kinds, built from Vision's own phone classes. Vision creates the real one on click.
  function samplePreview(kind) {
    const el = document.createElement('div');
    if (kind === 'promo') {
      Object.assign(el.dataset, { pcDisplay: 'carousel', pcImage: 'cover', pcCta: 'filled', pcCorners: 'rounded' });
      el.className = 'promo-cards-widget';
      el.innerHTML = `<div class="pc-carousel-wrap"><div class="pc-card"><div class="pc-card-img has-upload" style="background-image:url('${asset('reels/reel-poke.jpg')}')"></div>
        <div class="pc-card-body"><div class="pc-card-headline">New poke bowls</div><div class="pc-card-desc">20% off for Members this week</div><button type="button" class="pc-card-btn" tabindex="-1">See the offer →</button></div></div></div>`;
    } else if (kind === 'divider') {
      el.className = 'text-divider align-center';
      el.innerHTML = '<span>This week</span>';
    } else if (kind === 'image') {
      el.className = 'hb-banner';
      el.dataset.hbLayout = 'wide';
      el.innerHTML = `<div class="hb-img" style="background-image:url('${asset('reels/reel-burger.jpg')}')"></div><div class="hb-cap"><div class="hb-h">Our new burger is here</div></div>`;
    } else return null;
    return el;
  }
  function settle(el) {
    // A model render (renderBlocks, syncHomeLayout, reorderPhoneWidgets) never touches the copy; it only has to keep the
    // solo Order card in its normal layout while the preview shows.
    const page = home();
    const observer = new MutationObserver(() => { if (page.hasAttribute('data-order-solo')) page.removeAttribute('data-order-solo'); });
    if (page.hasAttribute('data-order-solo')) {
      page.removeAttribute('data-order-solo');
      observer.observe(page, { attributes: true, attributeFilter: ['data-order-solo'] });
    }
    return observer;
  }
  // The phone can be on another page (its tab bar is live); a preview shows Home, and clearing it goes back there.
  const activePage = () => document.querySelector('#app-shell .app-page.active')?.dataset.page || null;
  function drop({ restoreScroll, restorePage = restoreScroll }) {
    const was = current;
    current = null;
    if (!was) return;
    was.observer.disconnect();
    was.el.remove();
    if (restorePage && was.pageBefore && was.pageBefore !== 'home' && activePage() === 'home') window.showPhonePage?.(was.pageBefore);
    const page = home();
    // Exactly what Vision's syncHomeLayout would set: full screen while the Order card is the only section.
    if (page && isSolo() && !page.hasAttribute('data-order-solo')) page.dataset.orderSolo = model.state.order.cardPosition;
    const shell = document.getElementById('app-shell');
    if (restoreScroll && shell && shell.scrollTop !== was.scrollTop) shell.scrollTo({ top: was.scrollTop, behavior: 'auto' });
  }

  // ---------- Panels ----------
  // Every Home section's editor is a native L3 drill in Vision (data-l3, or Profile / Social), so Vision's own row opener
  // shows it in the third panel and finds it there again later.
  const detailOf = drill => $(`#l3-body .cp-detail[data-detail="${CSS.escape(drill)}"]`) || $(`.cp-detail[data-detail="${CSS.escape(drill)}"]`);
  const drillOf = key => rowOf(key)?.querySelector('[data-drill]')?.dataset.drill || key;
  const radioGroup = (key, name) => {
    const detail = detailOf(drillOf(key)), idp = detail?.querySelector('.pc-items-list')?.id.replace(/-items-list$/, '');
    return idp ? detail.querySelector(`[data-bind-radio="${idp}-${name}"]`)?.parentElement : null;
  };
  const segment = (label, name, options) => ({ label, type: 'segment', attr: 'data-value', find: key => radioGroup(key, name), options });
  const BUTTON_STYLE = segment('Button style', 'cta-style', [['filled', 'Filled'], ['outline', 'Outline'], ['link', 'Link']]);
  // "Start here" = section-level basics only (review finding 7): items (a card, a reel) are edited in L4.
  function sectionSetup(key) {
    const base = setupFor(key);
    if (!base) return null;
    if (key === PINNED) return { ...base, note: 'To change a reel, pick it in the list below.', prepare: undefined, fields: base.fields.filter(f => f.label === 'Label on Home') };
    if (key === ORDER_CARD) {
      const position = { label: 'Button position', type: 'segment', attr: 'data-jf-solo', find: () => detailOf(ORDER_CARD)?.querySelector('[data-jf-solo]')?.parentElement, options: [['top', 'Top'], ['center', 'Center'], ['bottom', 'Bottom']] };
      const photo = segment('Photo', 'image-size', [['cover', 'On top'], ['beside', 'Beside'], ['behind', 'Behind the text']]);
      return { ...base, note: 'To change the photo, text or link, pick the card below.', prepare: undefined, fields: [isSolo() ? position : photo, BUTTON_STYLE] };
    }
    if (key === 'promo-cards' || kindOf(key)?.[0] === 'promo') {
      return { ...base, note: 'To change a card’s photo, text or button, pick the card below.', prepare: undefined,
        fields: [segment('Layout', 'display', [['carousel', 'Carousel'], ['stack', 'Stack'], ['grid', 'Grid']]), BUTTON_STYLE] };
    }
    return base.prepare ? { ...base, prepare: undefined } : base;
  }
  function panelFor(key) {
    if (!rowOf(key) || !detailOf(drillOf(key))) return null;
    return {
      open() {
        const row = rowOf(key), drill = drillOf(key), node = detailOf(drill);
        if (!row || !node) return null;
        // An ordering section before ordering is connected (Gal, Nov 30: every section is customizable): Vision opens
        // provider setup on a row click, so its settings node is shown directly. The phone keeps sample dishes meanwhile.
        if (isLocked(key)) return node;
        window.openWidgetRowConfig?.(row);
        let shown = detailOf(drill);
        // Fallback for a drill Vision would open in its (hidden) config column instead: show it in L3.
        if (!shown?.closest('#l3-body') || !shown.classList.contains('show')) { window.closeDrill?.('cp-home'); window.openL3Panel?.(node); shown = detailOf(drill); }
        return shown?.closest('#l3-body') && shown.classList.contains('show') ? shown : null;
      },
      fields() { const setup = sectionSetup(key); return setup ? renderSetupFields(key, setup) : ''; },
      bind(container) { const setup = sectionSetup(key); return setup && container ? bindSetupFields(container, key, setup) : null; },
    };
  }

  const api = {
    screen: 'home',
    noun: 'Home',
    title: 'This is your Home',
    intro: 'Members see these sections from top to bottom. The numbers match your phone.',
    rows() {
      return model.includedHomeSections().filter(key => !PSEUDO.has(key)).map(key => {
        const locked = isLocked(key);
        // With the brand header (Branding › Home layout) the points are part of the header: always first, not moved or removed here.
        if (key === 'profile' && brandHead()) return { key, name: brandHeadInfo[0], what: 'Always first, in your brand color. It folds into a slim bar as Members scroll.', question: questionOf(key), pinned: true, locked: false, removable: false, editable: !!panelFor(key), brandHead: true };
        return { key, name: nameOf(key), what: whatOf(key), question: questionOf(key), pinned: key === PINNED, locked, removable: !locked, editable: !!panelFor(key) };
      });
    },
    isBrandHead: () => brandHead(),
    target: targetOf,
    reorder(keys) {
      const known = sequence(), wanted = [...new Set(keys)].filter(key => known.includes(key));
      let seq = [...wanted, ...known.filter(key => !wanted.includes(key))];
      if (brandHead() && seq.includes('profile')) seq = ['profile', ...seq.filter(key => key !== 'profile')];
      if (seq.join() === known.join()) return;
      model.orderSections(seq);
      ctx?.markDirty?.();
    },
    addable() {
      const on = new Set(model.currentSections()), seen = new Set(), stock = [];
      document.querySelectorAll('#cp-home-widgets .cp-widget-row [data-widget-toggle]').forEach(toggle => {
        const key = toggle.dataset.widgetToggle;
        if (seen.has(key) || on.has(key) || INSTANCE.test(key) || !model.sectionAvailable(key)) return;
        seen.add(key);
        if (key === ORDER_CARD && !returnable.has(key)) return;
        if (toggle.closest('.cp-widget-row').style.display === 'none') return;
        stock.push({ key, name: nameOf(key), what: COPY[key]?.[0]?.replace(/^Always at the top\. /, '') || whatOf(key), group: 'In your app', locked: isLocked(key) });
      });
      // One "Featured promotions" choice: the stock section while it's off, then a new instance each time (Gal, Nov 30).
      // Only Featured promotions, Text and Image banner can be added more than once; the rest are one per Home.
      const stockPromo = stock.some(o => o.key === 'promo-cards');
      const REPEAT = ['promo-cards', 'new:promo', 'new:divider', 'new:image'];
      return [...stock.filter(o => !o.locked), ...stock.filter(o => o.locked),
        ...NEW.map(([kind, name, what]) => ({ key: `new:${kind}`, name, what, group: 'New section', locked: false }))]
        .filter(o => !(stockPromo && o.key === 'new:promo'))
        .map(o => ({ ...o, tile: o.key === 'promo-cards' || o.key === 'new:promo' ? 'featured' : o.key, repeatable: REPEAT.includes(o.key) }));
    },
    lockNote() { return api.addable().some(option => option.locked) ? LOCK_NOTE : null; },
    preview(key) {
      if (current?.key === key && current.el.isConnected) return current.el;
      const option = api.addable().find(o => o.key === key);
      const page = home();
      const el = option && !option.locked && page ? (key.startsWith('new:') ? samplePreview(key.slice(4)) : stockPreview(key)) : null;
      if (!el) { api.clearPreview(); return null; }
      // Moving from one option to the next keeps the phone's scroll from before the first preview, to restore on clear.
      const scrollTop = current?.scrollTop ?? document.getElementById('app-shell')?.scrollTop ?? 0;
      const pageBefore = current ? current.pageBefore : activePage();
      drop({ restoreScroll: false });
      if (activePage() !== 'home') window.showPhonePage?.('home');
      el.classList.add('jf-hl-preview', 'jf-hl-appear');
      el.dataset.jfPreviewOf = key;
      el.setAttribute('inert', '');
      el.setAttribute('aria-hidden', 'true');
      const tag = document.createElement('span');
      tag.className = 'jf-hl-tag';
      tag.textContent = 'Preview';
      el.append(tag);
      // Lands where commit puts it: Menu reels at the top, everything else after the last section.
      const reels = key === PINNED && page.querySelector(`:scope > [data-widget="${PINNED}"]`);
      if (reels) reels.after(el);
      else if (key === PINNED) page.prepend(el);
      else page.append(el);
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
      // A section that clips its own content (Image banner) keeps the tag inside its corner.
      const style = getComputedStyle(el);
      if (style.overflowX !== 'visible' || style.overflowY !== 'visible') el.classList.add('jf-hl-inset');
      current = { key, el, observer: settle(el), scrollTop, pageBefore };
      scrollToEl(el);
      return el;
    },
    clearPreview() { drop({ restoreScroll: true }); },
    previewKey() { return current?.key || null; },
    commit(key) {
      // What was just added is on Home, so the phone stays on (or goes to) Home.
      drop({ restoreScroll: true, restorePage: false });
      if (activePage() !== 'home') window.showPhonePage?.('home');
      const option = api.addable().find(o => o.key === key);
      if (!option || option.locked) return null;
      const before = sequence();
      let real = key;
      if (key.startsWith('new:')) {
        const kind = key.slice(4);
        const existing = new Set([...document.querySelectorAll('[data-widget-toggle]')].map(t => t.dataset.widgetToggle));
        $(`#add-widget-menu [data-add="${CSS.escape(kind)}"]`)?.click();
        real = [...document.querySelectorAll('#cp-home-widgets [data-widget-toggle]')].map(t => t.dataset.widgetToggle).find(k => !existing.has(k)) || null;
        // Vision opens the new section's editor (promo cards in its hidden config column, the others in L3); the engine opens its own.
        if (kind === 'promo') window.closeDrill?.('cp-home');
        window.closeL4Panel?.();
        window.closeL3Panel?.();
        if (!real) return null;
      } else setStock(key, true);
      if (!isOn(real)) return null;
      syncRowClasses(real);
      if (real === ORDER_CARD) returnable.delete(real);
      // The FULL order, new section last (review finding 2); Menu reels stays pinned at the top on its own.
      if (real !== PINNED) model.orderSections([...before.filter(k => k !== real), real]);
      // Leaves full-screen mode now (with Vision's "normal card again" message) instead of on the next render.
      model.syncHomeLayout?.();
      const el = home()?.querySelector(`:scope > [data-widget="${CSS.escape(real)}"]`);
      if (el) requestAnimationFrame(() => scrollToEl(el));
      return real;
    },
    remove(key) {
      if (!key || isLocked(key) || !rowOf(key) || (key === 'profile' && brandHead())) return;
      const open = detailOf(drillOf(key)), wasOpen = !!open?.classList.contains('show') && !!open.closest('#l3-body') && document.body.classList.contains('l3-open');
      if (INSTANCE.test(key)) {
        const before = document.getElementById('toast-message')?.textContent;
        rowOf(key).querySelector('.w-del')?.click();
        mute(before);
      } else {
        setStock(key, false);
        if (key === ORDER_CARD) returnable.add(key);
      }
      // You can't keep editing what isn't on Home. Vision closes L3 for a deleted promo, not for Text or a quiet toggle.
      if (wasOpen && document.body.classList.contains('l3-open')) window.closeL3Panel?.();
      model.syncHomeLayout?.();
    },
    panel: panelFor,
    // The guided walk (Gal, Nov 30): a stock section is shown or hidden in place, so it keeps its spot in the order.
    show(key, on) {
      if (!key || INSTANCE.test(key) || isLocked(key) || !rowOf(key) || (key === 'profile' && brandHead() && !on)) return false;
      setStock(key, on);
      if (!on && key === ORDER_CARD) returnable.add(key);
      model.syncHomeLayout?.();
      return isOn(key) === on;
    },
    isOn,
    valid() {
      if (model.valid('home')) return { ok: true };
      const rows = api.rows();
      if (!rows.length) return { ok: false, message: 'Home needs at least one section. Add one from “Add a section”.' };
      const missing = rows.find(row => /^jf-(gifts|shop|punch)$/.test(row.key) && !String(model.text(`journey:${row.key.slice(3)}:title`, model.main()) ?? '').trim());
      if (missing) return { ok: false, key: missing.key, message: `${missing.name} needs a heading. Members see it above the section.` };
      return { ok: false, key: rows[0].key, message: 'Members can’t see any section on Home yet.' };
    },
  };
  return api;
}
