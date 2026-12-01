// Review translations as a screens list (Gal picked "A · Screen by screen" on Nov 30; mock-up in
// mockups/translation-2026-11-29). Replaces what the translation step (a FORM_TASK, ui.task === 'translation') shows:
//  · a list card (the list engine's look) with the merchant's screens and "N of M texts" for the language being added;
//  · a screen opens its texts in a panel beside the card (the side panel look): the main-language text, then a box for the
//    translation. An empty box keeps the main language, which is what Members see until there's a translation;
//  · the phone shows that screen in the language being added, numbers beside the phone match the panel, and the text
//    being edited is outlined (Home's "before log in" texts switch the preview to a guest for as long as they're edited);
//  · finishing confirms the step through journey.js's own accept-translations action.
// No automatic translation (Gal, Nov 30). Saving goes through journey.js's existing [data-j-translation] input handler.
// journey.js calls card() where it used to call translationTask(), and routes every "tr2-*" action to action().
import { LANGUAGE_CATALOG } from '../../prototype/languageState.js';
import './translation-list.css';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plain = value => String(value ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const idOf = key => String(key).replace(/[^\w-]/g, '_');
const visible = el => !!el && el.isConnected && el.getClientRects().length > 0;
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const icon = (d, size = 16) => `<svg viewBox="0 0 20 20" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
const CHECK = icon('<path d="m5 10.5 3.2 3.2L15 7"/>', 12);
const CHEV = icon('<path d="m8 5 5 5-5 5"/>', 14);
const CLOSE = icon('<path d="M5.5 5.5l9 9M14.5 5.5l-9 9"/>', 14);

// Merchant words for each text (today's step showed the editor's labels, like "Value 1 title" or "My Gifts · desc").
const PART = { headline: 'Heading', description: 'Text under the heading', buttonText: 'Button', termsText: 'Fine print', termsLink: 'Link to the terms',
  quoteText: 'Founder quote', quoteName: 'Quote, name', quoteRole: 'Quote, role', feedbackHeading: 'Feedback heading', feedbackButton: 'Feedback button',
  sectionHeading: 'Section heading', sectionP1: 'Paragraph 1', sectionP2: 'Paragraph 2', cta1: 'Button 1', cta2: 'Button 2', valuesHeading: 'Core values heading' };
const CONTACT_ROWS = ['Call us row', 'Email us row', 'Visit row'];
const TILES = { gifts: 'My Gifts', points: 'Point Shop', punch: 'Punch Card' };
const BOUND = { '.greet-row .hello': 'Greeting', '.guest-state .g-title': 'Greeting before log in', '.guest-state .g-sub': 'Line under it, before log in' };
const isGuest = field => field.key.includes('.guest-state');

export function createTranslationList({ ctx, model, ui, render, languages, localeName, nextTaskAfter }) {
  const st = { open: null, done: new Set(), ring: null, scrollTo: null, guest: false, keep: null };
  const nativeName = code => LANGUAGE_CATALOG.find(language => language.code === code)?.native || localeName(code);
  const main = () => model.main();
  // The main language comes first while some of its texts are missing (as in today's step), then each added language.
  const targets = () => [...(model.missingMain().length ? [main()] : []), ...languages().filter(code => code !== main())];
  const lang = () => {
    const list = targets();
    if (!list.includes(ui.translationLocale)) ui.translationLocale = list[0];
    return ui.translationLocale;
  };
  const pageName = page => page === 'custom' ? 'Your own pages' : model.label(page);
  // Same order as today's step: the menu bar's screens first, then the other pages, each in its own order.
  function screens() {
    const tabs = model.navigation().tabs, order = [...tabs, ...model.screens().map(screen => screen.key)];
    const rank = page => { const i = order.indexOf(page); return i < 0 ? 99 : i; };
    const list = [];
    model.fields().map((field, i) => [field, i]).sort((a, b) => rank(a[0].page) - rank(b[0].page) || a[1] - b[1]).forEach(([field]) => {
      let screen = list.find(item => item.page === field.page);
      if (!screen) list.push(screen = { page: field.page, name: pageName(field.page), menu: tabs.includes(field.page), fields: [] });
      screen.fields.push(field);
    });
    return list;
  }
  const has = (field, code) => !!plain(model.text(field.key, code));
  const count = (fields, code) => fields.filter(field => has(field, code)).length;
  function nameOf(field) {
    const key = field.key;
    if (key.startsWith('bound:') && BOUND[key.slice(6)]) return BOUND[key.slice(6)];
    if (/^journey:\w+:title$/.test(key)) return 'Section heading';
    let m = key.match(/^reward:(\w+):(headline|desc)$/);
    if (m) return `${TILES[m[1]] || 'Rewards tile'}${m[2] === 'desc' ? ', small line' : ''}`;
    m = key.match(/^builtin:\w+:values\.(\d)\.(title|desc)$/);
    if (m) return `Core value ${+m[1] + 1}${m[2] === 'desc' ? ', text' : ''}`;
    m = key.match(/^builtin:\w+:direct\.(\d)\.(title|value)$/);
    if (m) return `${CONTACT_ROWS[+m[1]] || 'Contact row'}${m[2] === 'value' ? ', small line' : ''}`;
    m = key.match(/^builtin:\w+:(\w+)$/);
    if (m && PART[m[1]]) return PART[m[1]];
    return plain(field.label).replace(/ · desc$/i, ', small line').replace(/ · headline$/i, '') || 'Text';
  }

  // ---------- The phone ----------
  // Where a text is on the phone: its bound element, else the deepest element on the open screen showing that text (the
  // translation, or the main-language text Members see while the box is empty).
  function findOnPhone(field, code) {
    const shell = document.getElementById('app-shell');
    if (!shell) return null;
    if (field.key.startsWith('bound:')) { try { return [...shell.querySelectorAll(field.key.slice(6))].find(visible) || null; } catch { return null; } }
    const page = shell.querySelector('.app-page.active');
    if (!page) return null;
    const wants = [model.text(field.key, code), model.text(field.key, model.locale()), field.source, model.text(field.key, main())].map(plain).filter(Boolean);
    const all = [...page.querySelectorAll('*')].filter(el => !el.closest('#jf-tr2-pins'));
    for (const want of wants) {
      const hits = all.filter(el => plain(el.textContent) === want && visible(el));
      const deepest = hits.filter(el => !hits.some(other => other !== el && el.contains(other)));
      if (deepest.length) return deepest[0];
    }
    return null;
  }
  // Home's "before log in" texts only show to a guest: the preview switches to a guest while one is edited, and back after.
  function setGuest(on) {
    if (on === st.guest) return;
    document.querySelector(`#preview-area .px-preview-state [data-member-state="${on ? 'guest' : 'returning'}"]`)?.click();
    st.guest = on;
  }
  // The step is on screen (journey.js only hides the surface when it moves on to the editor; it doesn't empty it).
  const active = () => document.body.dataset.bridgeStage === 'task' && !!document.querySelector('#bridge-surface:not([hidden]) .jf-tr2');
  const openScreen = () => st.open ? screens().find(screen => screen.page === st.open) || null : null;
  const showPage = page => { if (document.querySelector('#app-shell .app-page.active')?.dataset.page !== page) model.show(page === 'custom' ? 'more' : page); };

  function sync() {
    if (!active()) { cleanup(); return; }
    const screen = openScreen(), code = lang();
    const ringField = screen?.fields.find(field => field.key === st.ring) || null;
    if (screen) showPage(screen.page);
    setGuest(!!ringField && isGuest(ringField));
    document.querySelectorAll('.jf-tr2-editing').forEach(el => el.classList.remove('jf-tr2-editing'));
    const ringEl = ringField && findOnPhone(ringField, code);
    if (ringEl) {
      ringEl.classList.add('jf-tr2-editing');
      if (st.scrollTo === ringField.key) ringEl.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' });
    }
    st.scrollTo = null;
    // A text the phone doesn't show (a hidden part, like a Founder quote that's switched off) says so in its row.
    screen?.fields.forEach(field => {
      const note = document.getElementById(`jf-tr2-where-${idOf(field.key)}`);
      if (note) note.hidden = field.key.startsWith('bound:') || !!findOnPhone(field, code);
    });
    syncPins();
    restoreScroll();
  }
  // Numbers beside the phone, level with each text (the list engine's pins); on each text's corner when there's no room.
  function syncPins() {
    const stage = document.getElementById('device-stage'), screen = active() && openScreen();
    let layer = document.getElementById('jf-tr2-pins');
    if (!stage || !screen) { layer?.remove(); return; }
    if (!layer) { layer = document.createElement('div'); layer.id = 'jf-tr2-pins'; layer.setAttribute('aria-hidden', 'true'); stage.append(layer); }
    const box = stage.getBoundingClientRect(), scale = box.width / (stage.offsetWidth || 1);
    const shell = document.getElementById('app-shell').getBoundingClientRect();
    const floor = Math.min(document.getElementById('bottom-nav')?.getBoundingClientRect().top || shell.bottom, shell.bottom);
    const area = document.getElementById('preview-area')?.getBoundingClientRect();
    const frame = document.getElementById('device-frame')?.getBoundingClientRect() || box;
    const beside = !!area && frame.left - area.left >= 52;
    layer.classList.toggle('is-beside', beside);
    const code = lang();
    let last = -Infinity;
    const html = screen.fields.map((field, i) => {
      const el = (!isGuest(field) || st.guest) && findOnPhone(field, code);
      if (!el) return '';
      const r = el.getBoundingClientRect(), top = Math.max(r.top, shell.top), bottom = Math.min(r.bottom, floor);
      if (bottom - top < 10) return '';
      const kind = `${has(field, code) ? 'is-ok' : ''} ${st.ring === field.key ? 'is-on' : ''}`, mark = has(field, code) ? CHECK : i + 1;
      if (beside) {
        const y = Math.max((top + Math.min((bottom - top) / 2, 14) - box.top) / scale, last + 26);
        last = y;
        return `<span class="jf-pin ${kind}" style="top:${y.toFixed(1)}px">${mark}</span>`;
      }
      const x = (Math.max(r.left - 10, shell.left + 2) - box.left) / scale, y = (Math.max(top - 9, shell.top + 2) - box.top) / scale;
      return `<span class="jf-pin ${kind}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px">${mark}</span>`;
    }).join('');
    if (layer.innerHTML !== html) layer.innerHTML = html;
  }
  function cleanup() {
    document.getElementById('jf-tr2-pins')?.remove();
    document.querySelectorAll('.jf-tr2-editing').forEach(el => el.classList.remove('jf-tr2-editing'));
    setGuest(false);
    st.open = null; st.ring = null;
  }
  // journey.js rebuilds the step on every render: the panel and the card keep their scroll position.
  function keepScroll() {
    const panel = document.getElementById('jf-tr2-pbody'), body = document.getElementById('jf-tr2-body');
    st.keep = { page: st.open, panel: panel?.scrollTop || 0, body: body?.scrollTop || 0, had: !!(panel || body) };
  }
  function restoreScroll() {
    const keep = st.keep;
    st.keep = null;
    if (!keep?.had) return;
    const panel = document.getElementById('jf-tr2-pbody'), body = document.getElementById('jf-tr2-body');
    if (panel && keep.page === st.open) panel.scrollTop = keep.panel;
    if (body) body.scrollTop = keep.body;
    document.activeElement?.closest?.('.jf-tr2-text')?.scrollIntoView({ block: 'nearest' });
  }

  // ---------- The card and the panel ----------
  function langSeg(code) {
    const list = targets();
    if (list.length < 2) return '';
    return `<div class="jf-tr2-langs" role="group" aria-label="Language">${list.map(other => {
      const all = screens().flatMap(screen => screen.fields);
      return `<button type="button" id="jf-tr2-lang-${other}" data-j-action="tr2-lang" data-value="${other}" aria-pressed="${other === code}"><span lang="${other}" dir="auto">${esc(nativeName(other))}</span><small data-tr2-lang="${other}">${count(all, other)} of ${all.length}</small></button>`;
    }).join('')}</div>`;
  }
  const ring = (done, total) => `<span class="jf-tr2-ring ${done === total ? 'is-ok' : ''}" style="--p:${total ? done / total : 0}" aria-hidden="true">${done === total ? CHECK : ''}</span>`;
  const subFor = (done, total, code) => {
    const L = localeName(code), M = localeName(main());
    return done === total ? `All ${total} ${total === 1 ? 'text' : 'texts'} in ${L}` : done ? `${done} of ${total} texts in ${L}` : `${total} ${total === 1 ? 'text' : 'texts'}, in ${code === main() ? 'another language' : M} for now`;
  };
  function listCard(list, code, open) {
    const L = localeName(code), M = localeName(main()), isMain = code === main();
    const all = list.flatMap(screen => screen.fields), done = count(all, code), at = open ? list.indexOf(open) : -1;
    const row = screen => {
      const n = count(screen.fields, code), total = screen.fields.length, on = open === screen;
      return `<li class="jf-lc-row jf-tr2-row ${on ? 'is-open' : ''}" data-tr2-row="${esc(screen.page)}">
        <button type="button" class="jf-lc-main jf-tr2-main" id="jf-tr2-row-${idOf(screen.page)}" data-j-action="tr2-open" data-value="${esc(screen.page)}" data-tr2-page="${esc(screen.page)}" ${on ? 'aria-current="true"' : ''}>
          ${ring(n, total)}<span class="jf-lc-text"><b>${esc(screen.name)}</b><small>${on ? 'Its texts are open on the right' : subFor(n, total, code)}</small></span>${CHEV}</button></li>`;
    };
    const menu = list.filter(screen => screen.menu), other = list.filter(screen => !screen.menu);
    const groups = menu.length && other.length
      ? `<li class="jf-tr2-group">In your menu bar</li>${menu.map(row).join('')}<li class="jf-tr2-group">Other pages</li>${other.map(row).join('')}`
      : list.map(row).join('');
    const foot = open
      ? `<div class="jf-lc-foot is-walk"><span class="jf-lc-prog">${esc(open.name)} is open on the right</span><button type="button" class="jf-qlink" id="jf-tr2-close" data-j-action="tr2-close">Close</button></div>`
      : `<div class="jf-lc-foot"><button type="button" class="br-button br-primary" id="jf-tr2-walk" data-j-action="tr2-walk">${list[0] ? `Start with ${esc(list[0].name)}` : 'Start'}</button>${isMain ? '' : `<button type="button" class="jf-qlink" id="jf-tr2-keep" data-j-action="tr2-keep">Keep ${esc(M)} for the rest for now</button>`}</div>`;
    return `<div class="jf-qcard jf-lc jf-tr2-card"><div class="jf-lc-body" id="jf-tr2-body">
        <div class="jf-qhead"><span id="jf-tr2-total">${open ? `Checking screen ${at + 1} of ${list.length}` : `${esc(L)} · ${done} of ${all.length} texts`}</span></div>
        ${langSeg(code)}
        <h2 class="jf-qtitle" id="jf-tr2-title" tabindex="-1">${isMain ? `Finish your ${esc(L)} texts` : `Your app in ${esc(L)}`}</h2>
        <p class="jf-qwhy">${isMain ? `Some texts aren’t in ${esc(L)}, your main language, yet. Add them so every Member can read them.` : `You added ${esc(L)} in Setup. <b>Leave a box empty and Members see your ${esc(M)}</b>, so nothing looks broken.`}</p>
        <ol class="jf-lc-list jf-tr2-list" aria-labelledby="jf-tr2-title">${groups}</ol>
        <p class="jf-tr2-fyi">${CHECK}<span>Menus and buttons from Como are already in ${esc(L)}.</span></p>
        <p class="jf-tr2-fyi is-quiet"><span>Hub content and text inside PDFs or images aren’t translated here.</span></p>
      </div>${foot}</div>`;
  }
  function doneCard(list, code, codes) {
    const L = localeName(code), M = localeName(main());
    const all = list.flatMap(screen => screen.fields), done = count(all, code), rest = all.length - done;
    const nextLang = codes.find(other => other !== code && !st.done.has(other));
    const next = nextTaskAfter('translation'), mainMissing = model.missingMain().length > 0;
    const primary = nextLang
      ? `<button type="button" class="br-button br-primary" id="jf-tr2-finish" data-j-action="tr2-lang" data-value="${nextLang}">Next: ${esc(localeName(nextLang))} →</button>`
      : `<button type="button" class="br-button br-primary" id="jf-tr2-finish" data-j-action="accept-translations" ${mainMissing ? `disabled title="Add the missing ${esc(M)} texts first."` : ''}>Done · ${next ? `next: ${esc(next.label)}` : 'review your app'}</button>`;
    return `<div class="jf-qcard jf-lc jf-tr2-card"><div class="jf-lc-body" id="jf-tr2-body">
        <span class="jf-tr2-done-ck" aria-hidden="true">${icon('<path d="m5 10.5 3.2 3.2L15 7"/>', 20)}</span>
        ${langSeg(code)}
        <h2 class="jf-qtitle" id="jf-tr2-title" tabindex="-1">${esc(L)} is set</h2>
        <p class="jf-qwhy">${done} of ${all.length} texts are in ${esc(L)}.${rest && code !== main() ? ` The other ${rest} show in ${esc(M)}. Add them anytime, before or after launch.` : ''}</p>
        <ol class="jf-tr2-summary">${list.map(screen => { const n = count(screen.fields, code), total = screen.fields.length; return `<li>${ring(n, total)}<span>${esc(screen.name)}</span><small>${n === total ? `All in ${esc(L)}` : `${total - n} in ${esc(code === main() ? 'another language' : M)}`}</small></li>`; }).join('')}</ol>
      </div><div class="jf-lc-foot">${primary}<button type="button" class="jf-qlink" id="jf-tr2-back" data-j-action="tr2-back">Back to the list</button></div></div>`;
  }
  function panel(list, screen, code) {
    const at = list.indexOf(screen), last = at === list.length - 1, L = localeName(code), M = localeName(main());
    const rows = screen.fields.map((field, j) => {
      const id = idOf(field.key), ok = has(field, code), source = plain(field.source);
      return `<li class="jf-tr2-text ${st.ring === field.key ? 'is-on' : ''}" data-tr2-key="${esc(field.key)}">
        <span class="jf-legend-num jf-lc-num ${ok ? 'is-ok' : ''}" data-tr2-num="${esc(field.key)}" data-n="${j + 1}" aria-hidden="true">${ok ? CHECK : j + 1}</span>
        <div class="jf-tr2-tcol"><label for="jf-tr2-in-${id}"><small>${esc(nameOf(field))}</small><span class="jf-tr2-src" lang="${main()}" dir="auto">${esc(source)}</span></label>
          <textarea id="jf-tr2-in-${id}" rows="${Math.min(4, Math.max(1, Math.ceil(source.length / 30)))}" dir="auto" lang="${code}" data-j-translation="${esc(field.key)}" data-j-page="${esc(field.page)}" data-tr2-key="${esc(field.key)}" placeholder="${code === main() ? `Type the ${esc(L)} text` : `Shows in ${esc(M)} for now`}">${esc(model.text(field.key, code))}</textarea>
          <small class="jf-tr2-where" id="jf-tr2-where-${id}" hidden>Not showing in your app right now</small></div></li>`;
    }).join('');
    return `<section class="jf-tr2-panel" aria-labelledby="jf-tr2-ptitle">
      <header class="jf-sp-head"><button type="button" class="jf-sp-x" id="jf-tr2-x" data-j-action="tr2-close" aria-label="Close ${esc(screen.name)}">${CLOSE}</button>
        <div class="jf-sp-titles"><span class="jf-sp-line">Screen ${at + 1} of ${list.length}${screen.menu ? '' : ' · other page'}</span><h2 class="jf-sp-title" id="jf-tr2-ptitle" tabindex="-1">${esc(screen.name)} in ${esc(L)}</h2></div></header>
      <div class="jf-tr2-pbody" id="jf-tr2-pbody"><p class="jf-tr2-tip">Type the ${esc(L)} under each ${esc(M)} text. The numbers match your phone.${code === main() ? '' : ` Leave a box empty and Members see the ${esc(M)}.`}</p>
        <ol class="jf-tr2-texts">${rows}</ol></div>
      <footer class="jf-sp-foot"><button type="button" class="jf-sp-back" id="jf-tr2-prev" data-j-action="tr2-prev">${at === 0 ? 'Close' : 'Back'}</button>
        <button type="button" class="br-button br-primary jf-sp-primary" id="jf-tr2-next" data-j-action="tr2-next">${last ? `Finish ${esc(L)}` : `Next: ${esc(list[at + 1].name)} →`}</button></footer></section>`;
  }
  function card() {
    ui.trMode = 'list'; // today's one-by-one phone sync (syncTranslationPhone) stands down
    if (ui.languageFocus === 'jf-task-title') ui.languageFocus = 'jf-tr2-title';
    keepScroll();
    requestAnimationFrame(sync);
    const code = lang(), codes = targets(), list = screens();
    if (!list.length) {
      return `<div class="jf-tr2"><div class="jf-tr2-col"><div class="jf-qcard jf-lc jf-tr2-card"><div class="jf-lc-body" id="jf-tr2-body"><h2 class="jf-qtitle" id="jf-tr2-title" tabindex="-1">Nothing to translate yet</h2><p class="jf-qwhy">There’s no text of yours to translate yet.</p></div>
        <div class="jf-lc-foot"><button type="button" class="br-button br-primary" id="jf-tr2-finish" data-j-action="accept-translations">Done</button></div></div></div></div>`;
    }
    const open = st.done.has(code) ? null : list.find(screen => screen.page === st.open) || null;
    if (!open) st.open = null;
    return `<div class="jf-tr2 ${open ? 'is-open' : ''}"><div class="jf-tr2-col">${st.done.has(code) ? doneCard(list, code, codes) : listCard(list, code, open)}</div>${open ? panel(list, open, code) : ''}</div>`;
  }

  // ---------- Actions (journey.js routes every "tr2-*" click here, then renders) ----------
  function openPage(page) {
    const screen = screens().find(item => item.page === page);
    if (!screen) return;
    st.open = page; st.ring = null;
    ctx.multiLanguage.setLocale(lang());
    showPage(page);
    const first = screen.fields.find(field => !has(field, lang()));
    ui.languageFocus = first ? `jf-tr2-in-${idOf(first.key)}` : 'jf-tr2-ptitle';
  }
  function close() {
    const page = st.open;
    st.open = null; st.ring = null;
    ui.languageFocus = page ? `jf-tr2-row-${idOf(page)}` : 'jf-tr2-title';
  }
  function action(name, value) {
    const list = screens(), at = list.findIndex(screen => screen.page === st.open);
    if (name === 'tr2-open') { if (st.open === value) close(); else openPage(value); }
    else if (name === 'tr2-walk') { const code = lang(); openPage((list.find(screen => count(screen.fields, code) < screen.fields.length) || list[0])?.page); }
    else if (name === 'tr2-next') {
      if (at >= 0 && at < list.length - 1) openPage(list[at + 1].page);
      else { st.done.add(lang()); st.open = null; st.ring = null; showPage(list[0].page); ui.languageFocus = 'jf-tr2-title'; }
    } else if (name === 'tr2-prev') { if (at > 0) openPage(list[at - 1].page); else close(); }
    else if (name === 'tr2-close') close();
    else if (name === 'tr2-keep') { st.done.add(lang()); st.open = null; st.ring = null; if (list[0]) showPage(list[0].page); ui.languageFocus = 'jf-tr2-title'; }
    else if (name === 'tr2-back') { st.done.delete(lang()); ui.languageFocus = 'jf-tr2-walk'; }
    else if (name === 'tr2-lang' && targets().includes(value)) {
      const fromDone = st.done.has(lang());
      ui.translationLocale = value;
      ctx.multiLanguage.setLocale(value);
      st.ring = null;
      ui.languageFocus = fromDone ? 'jf-tr2-title' : `jf-tr2-lang-${value}`;
    }
  }

  // ---------- Live updates while typing, pointing and scrolling ----------
  // After journey.js's input handler has saved the text (it runs after this one), refresh the numbers in place.
  function paint() {
    const code = lang(), list = screens();
    list.forEach(screen => {
      screen.fields.forEach(field => {
        const num = document.querySelector(`[data-tr2-num="${CSS.escape(field.key)}"]`);
        if (!num) return;
        const ok = has(field, code);
        if (num.classList.contains('is-ok') !== ok) { num.classList.toggle('is-ok', ok); num.innerHTML = ok ? CHECK : num.dataset.n; }
      });
      const row = document.querySelector(`[data-tr2-row="${CSS.escape(screen.page)}"]`);
      if (!row) return;
      const n = count(screen.fields, code), total = screen.fields.length, dot = row.querySelector('.jf-tr2-ring');
      dot.outerHTML = ring(n, total);
      if (st.open !== screen.page) row.querySelector('.jf-lc-text small').textContent = subFor(n, total, code);
    });
    const all = list.flatMap(screen => screen.fields);
    document.querySelectorAll('[data-tr2-lang]').forEach(el => { el.textContent = `${count(all, el.dataset.tr2Lang)} of ${all.length}`; });
    const total = document.getElementById('jf-tr2-total');
    if (total && !st.open) total.textContent = `${localeName(code)} · ${count(all, code)} of ${all.length} texts`;
  }
  function point(key, scroll) {
    if (!active() || !st.open || st.ring === key) return;
    st.ring = key;
    if (scroll) st.scrollTo = key;
    document.querySelectorAll('.jf-tr2-text').forEach(row => row.classList.toggle('is-on', row.dataset.tr2Key === key));
    // After journey.js's own focus handler, which can repaint the phone's page (and drop the outline).
    requestAnimationFrame(sync);
  }
  document.addEventListener('input', event => {
    if (!event.target.closest?.('.jf-tr2 [data-j-translation]')) return;
    requestAnimationFrame(() => { paint(); sync(); });
  });
  document.addEventListener('focusin', event => {
    const key = event.target.closest?.('.jf-tr2-panel [data-tr2-key]')?.dataset.tr2Key;
    if (key) point(key, true);
  });
  document.addEventListener('pointerover', event => {
    if (!active()) return;
    const key = event.target.closest?.('.jf-tr2-text')?.dataset.tr2Key;
    if (key) { point(key, true); return; }
    // With no screen open, pointing at a row shows that screen on the phone.
    const page = !st.open && event.target.closest?.('.jf-tr2 [data-tr2-page]')?.dataset.tr2Page;
    if (page) showPage(page);
  });
  addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || !active() || !st.open || document.querySelector('dialog[open]')) return;
    event.preventDefault();
    close();
    render();
  });
  // Vision repaints a page's content on every edit: the outline and the numbers follow the new nodes.
  let phoneFrame = 0;
  const phone = document.getElementById('app-shell');
  if (phone) new MutationObserver(() => {
    if (phoneFrame || !st.open || !active()) return;
    phoneFrame = requestAnimationFrame(() => { phoneFrame = 0; sync(); });
  }).observe(phone, { childList: true, subtree: true });
  let pinFrame = 0;
  const pinsSoon = () => { if (pinFrame || !document.getElementById('jf-tr2-pins')) return; pinFrame = requestAnimationFrame(() => { pinFrame = 0; syncPins(); }); };
  document.addEventListener('scroll', pinsSoon, true);
  addEventListener('resize', pinsSoon);
  // Leaving the step any way (Done, the screens list, Overview, Pause here) leaves nothing on the phone.
  const surface = document.getElementById('bridge-surface');
  const leaving = new MutationObserver(() => { if (!active() && (st.open || st.guest || document.getElementById('jf-tr2-pins') || document.querySelector('.jf-tr2-editing'))) cleanup(); });
  if (surface) leaving.observe(surface, { childList: true, attributes: true, attributeFilter: ['hidden'] });
  leaving.observe(document.body, { attributes: true, attributeFilter: ['data-bridge-stage'] });

  return { card, action };
}
