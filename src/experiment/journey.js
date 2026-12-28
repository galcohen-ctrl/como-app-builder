import { createJourney, HOME_CHOICES, PAGES, safeURL } from './journey-model.js';
import { LANGUAGE_CATALOG } from '../prototype/languageState.js';
import { phoneSnapshot, submissionFields } from '../prototype/reviewGallery.js';
import { initLiveLaunch } from './live-launch.js';
import { initEditRules } from './editRules.js';
import { initLoyaltyScheme } from './loyaltyScheme.js';
import { esc } from './journey-copy.js';
import { templateKeys, homeTemplate, homeSectionInfo, homeNote, soloCardInfo, brandHeadInfo, homeLook, brightFallback, ORDER_CARD } from './home-templates.js';
import { navIcon } from './nav-icons.js';
import { homeThumb } from './guided/home-thumbs.js';
import { mountRevealPhones, unmountRevealPhones } from './guided/reveal-phones.js';
import { createHomeAdapter } from './guided/home-list.js';
import { createRewardsAdapter } from './guided/rewards-list.js';
import { createMoreAdapter } from './guided/more-list.js';
import { createPageAdapter } from './guided/about-list.js';
import { createMenuAdapter } from './guided/menu-list.js';
import { createHubAdapter, createAccountAdapter, createCustomPageAdapter } from './guided/hub-list.js';
import { createTranslationList } from './guided/translation-list.js';
import { captureSamples, sampleWhat } from './guided/sample-details.js';
import { homeQuestion, rewardsQuestion, tileImg, rowThumb, TILE_IMG } from './guided/walk-questions.js';
import { initSectionPanels, openSectionPanel, closeSectionPanels, currentPanel, pulseOnce } from './guided/section-panels.js';
import { hexToHsl, hslToHex, nudgeColour, problems, TEXT_RATIO, UI_RATIO } from '../prototype/brandingContrast.js';
import './home-templates.css';

export function initFullJourney(ctx, launch) {
  const header = document.getElementById('bridge-header');
  const surface = document.getElementById('bridge-surface');
  const drawer = document.getElementById('bridge-drawer');
  const ui = { stage: 'wizard', question: 'business', logoColors: [], task: null, child: null, tools: false, deep: false, full: false, guideSeen: false, buildStep: 0, error: '', draftURL: '', category: '', item: '', price: '', savedStage: null, modal: false, languageOpen: false, languageQuery: '', languageMessage: '', languageFocus: null, homeReordered: false, homeUndo: null, homeDragKey: null };
  let model;
  let scheduled = false;
  let listsReady = false;
  const refresh = () => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => { scheduled = false; if (model) render(); });
  };
  model = createJourney(ctx, refresh);
  const s = model.state;
  s.business ||= { name: 'Velvet Bistro', type: 'restaurant' };
  const initialsOf = name => name.trim().split(/\s+/).slice(0, 2).map(word => word[0] || '').join('').toUpperCase() || '?';
  const button = (action, text, attrs = '', primary = false) => `<button type="button" class="br-button ${primary ? 'br-primary' : ''}" data-j-action="${action}" ${attrs}>${text}</button>`;
  const heading = (eyebrow, title, sub) => `<p class="br-kicker">${eyebrow}</p><h1 class="br-title" tabindex="-1">${title}</h1>${sub ? `<p class="br-description">${sub}</p>` : ''}`;
  const languages = () => ctx.multiLanguage.locales();
  const localeName = code => LANGUAGE_CATALOG.find(language => language.code === code)?.name || 'Not chosen';
  // Review translations, screen by screen (Gal's pick, Nov 30; built in an isolated copy, see guided/translation-list.js).
  const trList = createTranslationList({ ctx, model, ui, render: () => render(), languages, localeName, nextTaskAfter: key => nextTaskAfter(key) });
  const input = (field, label, value = '', type = 'text', attrs = '') => `<label class="jf-field">${label}<input id="jf-${field}" data-j-field="${field}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
  const textField = (key, label, large = false) => `<label class="jf-field">${label}<small>Editing ${localeName(model.main())}</small>${large
    ? `<textarea id="jf-text-${encodeURIComponent(key)}" data-j-text="${esc(key)}" rows="5">${esc(model.text(key, model.main()))}</textarea>`
    : `<input id="jf-text-${encodeURIComponent(key)}" data-j-text="${esc(key)}" value="${esc(model.text(key, model.main()))}">`}</label>`;

  // Wizard (Celia huddle, 2026-11-11): confirm Hub business details first; the ordering website link is no longer asked
  // here. It is too technical for a first pass and now lives in the Online ordering step later.
  function questions() {
    return ['business', 'language', 'logo', 'offering', 'home', 'navigation'];
  }
  function currentComplete() {
    return {
      business: !!s.business.name.trim(),
      logo: true, language: !!s.main, offering: s.order.offered !== null,
      method: !!s.order.kind || !!s.order.deferred, link: safeURL(s.order.url) || s.order.deferred,
      home: !!s.homeTemplate && model.currentSections().length > 0,
      navigation: true,
    }[ui.question];
  }
  function cards(choices, selected, action) {
    return `<div class="br-section-list">${choices.map(([value, title, description, disabled]) => `<button type="button" class="br-section" data-j-action="${action}" data-value="${value}" aria-pressed="${selected.includes(value)}" ${disabled ? 'disabled' : ''}><span><b>${title}</b><small>${description || ''}</small></span><span class="br-selection">${selected.includes(value) ? '✓' : '+'}</span></button>`).join('')}</div>`;
  }
  const BUSINESS_TYPES = [['restaurant','Restaurant'],['cafe','Café'],['bakery','Bakery'],['bar','Bar'],['quick','Quick service']];
  function businessUI() {
    return `<div class="jf-business-card">
        <p class="jf-business-source"><span class="jf-business-badge">From Hub</span>Check these details. Change anything that looks wrong.</p>
        ${input('business-name', 'Business name', s.business.name, 'text', 'maxlength="40" autocomplete="organization"')}
        <span class="jf-field-label" id="jf-business-type-label">Type of business</span>
        <div class="jf-business-types" role="radiogroup" aria-labelledby="jf-business-type-label">${BUSINESS_TYPES.map(([value, title]) =>
          `<button type="button" role="radio" id="jf-business-${value}" data-j-action="business-type" data-value="${value}" aria-checked="${s.business.type === value}" tabindex="${s.business.type === value ? 0 : -1}">${title}</button>`).join('')}</div>
      </div>`;
  }
  function brandUI() {
    const raw = document.querySelector('.brand-mark.has-logo')?.style.backgroundImage, image = raw && raw !== 'none' ? raw : '';
    // One compact row (Gal, Dec 1): the logo itself, so the merchant sees it landed; replacing it or going back to initials sits beside it.
    return `<div class="jf-logo-row">
        ${image ? `<span class="jf-logo-thumb" style="background-image:${esc(image)}" role="img" aria-label="Your logo"></span>` : `<span class="jf-logo-thumb is-ini" aria-hidden="true">${esc(initialsOf(s.business.name))}</span>`}
        <div class="jf-logo-text"><b>${image ? 'Your logo is in the app' : 'Your logo'}</b><small>${image ? 'It shows on your phone.' : `No logo yet? We’ll use ${esc(initialsOf(s.business.name))}.`} PNG, JPG, WebP or SVG · up to 5 MB</small>
          <div class="jf-logo-acts"><label class="jf-logo-btn">${image ? 'Replace logo' : 'Upload logo'}<input type="file" id="jf-logo-file" data-j-file="logo" accept="image/png,image/jpeg,image/webp,image/svg+xml"></label>
          ${image ? '<button type="button" class="jf-qlink" data-j-action="initials">Use initials instead</button>' : ''}</div></div></div>
      <p class="jf-field-label jf-clr-title">Your brand color <small>On buttons and highlights</small></p>${colorUI()}`;
  }
  // Colors from the logo (Celia's flow): plain swatches, no primary/secondary/tertiary labels, mapped to the one app color.
  async function extractLogoColors(src) {
    const image = new Image();
    image.src = src;
    await image.decode();
    const size = 48, canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0, size, size);
    const data = context.getImageData(0, 0, size, size).data;
    const collect = colorful => {
      const buckets = new Map();
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
        if (a < 128) continue;
        const max = Math.max(r, g, b), min = Math.min(r, g, b), light = (max + min) / 2;
        if (light > 232 || (colorful && (light < 22 || max - min < 30))) continue;
        const key = (r >> 4) << 8 | (g >> 4) << 4 | (b >> 4);
        const bucket = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0 };
        bucket.n++; bucket.r += r; bucket.g += g; bucket.b += b;
        buckets.set(key, bucket);
      }
      // Edge blends between logo colors and the background are small; only colors covering 5%+ of the logo count.
      const total = [...buckets.values()].reduce((sum, bucket) => sum + bucket.n, 0);
      return [...buckets.values()].filter(bucket => bucket.n >= total * 0.05).sort((x, y) => y.n - x.n).map(({ n, r, g, b }) => [r / n, g / n, b / n].map(Math.round));
    };
    const ranked = collect(true).length ? collect(true) : collect(false);
    const picked = [];
    for (const rgb of ranked) {
      if (picked.every(other => Math.hypot(...rgb.map((value, i) => value - other[i])) > 70)) picked.push(rgb);
      if (picked.length === 3) break;
    }
    return picked.map(rgb => `#${rgb.map(value => value.toString(16).padStart(2, '0')).join('')}`);
  }
  function colorUI() {
    const color = getComputedStyle(document.body).getPropertyValue('--p-accent').trim().toLowerCase();
    // Small round swatches in a row (Gal, Dec 1): colors from the logo are just dots (the first is "Suggested"); presets carry a name.
    const swatch = (value, label, text = label) => `<button type="button" class="br-color ${text ? '' : 'is-dot'}" data-j-action="color" data-value="${value}" aria-pressed="${color === value.toLowerCase()}" aria-label="${esc(label)}" title="${esc(label)}"><i style="background:${value}"></i>${text ? `<b>${esc(text)}</b>` : ''}</button>`;
    const fromLogo = ui.logoColors.length ? `<p class="jf-field-label">From your logo</p>
      <div class="br-color-grid jf-logo-colors">${ui.logoColors.map((value, i) => swatch(value, i === 0 ? `Suggested ${value.toUpperCase()}` : value.toUpperCase(), i === 0 ? 'Suggested' : '')).join('')}</div>
      <p class="jf-field-label">Or pick another</p>` : '';
    return `<div class="jf-clr">${fromLogo}<div class="br-color-grid">${[['#6d28d9','Plum'],['#9f1239','Wine'],['#0f766e','Teal']].map(([value,label]) => swatch(value, label)).join('')}
      <label class="br-color jf-custom-color"><input id="jf-color" data-j-field="color" type="color" value="${color}"><b>Any color</b></label></div></div>`;
  }
  // Focused Branding: the essential choices from Vision's Branding editor, driving its real controls.
  const FONT_STYLES = [['default','Device default','','system-ui, sans-serif'],['modern','Modern','DM Sans','"DM Sans", system-ui, sans-serif'],['friendly','Friendly','Nunito','Nunito, "Avenir Next", system-ui, sans-serif'],['elegant','Elegant','Playfair Display','"Playfair Display", Georgia, serif']];
  const SHAPES = [['0','Square'],['1','Soft'],['2','Round']];
  const choiceRow = (label, items) => `<div class="jf-choices" role="group" aria-label="${label}">${items.map(([action, value, title, preview, pressed, id]) =>
    `<button type="button" class="jf-choice" id="${id}" data-j-action="${action}" data-value="${value}" aria-pressed="${pressed}">${preview}<b>${title}</b></button>`).join('')}</div>`;
  function brandingUI() {
    const theme = document.querySelector('[data-brand-theme][data-active="true"]')?.dataset.brandTheme || '';
    const titleFont = document.getElementById('brand-title-family')?.value || '';
    const font = FONT_STYLES.find(([, , family]) => family === titleFont)?.[0] || (titleFont ? '' : 'default');
    const shape = document.getElementById('brand-card-shape')?.value || '1';
    const tagline = document.getElementById('gf-branding-headline')?.value || '';
    return `<h2 class="jf-section-heading">Logo</h2>${brandUI()}
      <h2 class="jf-section-heading">Your brand color</h2>${colorUI()}
      <h2 class="jf-section-heading">Color theme</h2>
      ${choiceRow('Color theme', [['light','Light'],['soft','Soft tint'],['dark','Dark']].map(([value, title]) => ['brand-theme', value, title, `<span class="jf-theme-swatch" data-theme="${value}"><i></i><i></i></span>`, theme === value, `jf-theme-${value}`]))}
      <h2 class="jf-section-heading">Fonts</h2>
      ${choiceRow('Fonts', FONT_STYLES.map(([value, title, , stack]) => ['brand-font', value, title, `<span class="jf-font-sample" style="font-family:${esc(stack)}">Aa</span>`, font === value, `jf-font-${value}`]))}
      <h2 class="jf-section-heading">Button &amp; card style</h2>
      <p class="jf-inline-help">Controls how sharp or rounded cards and buttons look.</p>
      ${choiceRow('Button & card style', SHAPES.map(([value, title]) => ['brand-shape', value, title, `<span class="jf-shape-sample" data-shape="${value}"></span>`, shape === value, `jf-shape-${value}`]))}
      <h2 class="jf-section-heading">Tagline <small>Optional</small></h2>
      <label class="jf-field">One short line under your business name<input id="jf-tagline" data-j-field="tagline" maxlength="60" placeholder="e.g. Fresh food, real rewards" value="${esc(tagline)}"></label>`;
  }
  async function pickFont(role, family) {
    const picker = document.querySelector(`.brand-font-picker[data-font-role="${role}"]`);
    if (!picker) return;
    const want = family || 'Device default';
    if (picker.querySelector('[data-font-panel]').hidden) picker.querySelector('[data-font-open]').click();
    for (let attempt = 0; attempt < 60; attempt++) {
      const option = [...picker.querySelectorAll('.brand-font-option')].find(item => item.textContent === want);
      if (option) { option.click(); return; }
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    picker.querySelector('[data-font-panel]').hidden = true;
  }
  function wizardLanguageUI() {
    const selected = languages();
    return `<div class="jf-lang-tiles" role="group" aria-label="Languages available to Members">
      ${LANGUAGE_CATALOG.map(({code, name, native}) => {
        const primary = code === s.main;
        const canPromote = !primary && selected.includes(code);
        return `<div class="jf-lang-cell"><button type="button" class="jf-lang-tile" id="jf-language-toggle-${code}" data-j-action="language-toggle" data-value="${code}"
          role="checkbox" aria-checked="${selected.includes(code)}" ${primary ? 'aria-disabled="true"' : ''} aria-label="${esc(name)}${primary ? ', primary language' : ''}">
          <span class="jf-lang-native" lang="${code}" dir="auto">${esc(native)}</span>
          <span class="jf-lang-mark" aria-hidden="true">${selected.includes(code) ? '✓' : ''}</span>
          <small>${primary ? 'Primary' : canPromote ? '' : native !== name ? esc(name) : code.toUpperCase()}</small>
        </button>${canPromote ? `<button type="button" class="jf-lang-promote" data-j-action="language-default" data-value="${code}" aria-label="Make ${esc(name)} primary">Make primary</button>` : ''}</div>`;
      }).join('')}
    </div>
    <p class="br-note">The primary language is used for the preview and when a translation is missing.</p>
    <p class="${ui.primaryHint ? 'br-note' : 'visually-hidden'}" role="status" aria-live="polite">${esc(ui.languageMessage)}</p>`;
  }
  function languageUI() {
    const selected = s.main ? languages() : [];
    const query = ui.languageQuery.trim().toLocaleLowerCase();
    const matches = LANGUAGE_CATALOG.filter(language => `${language.name} ${language.native} ${language.code}`.toLocaleLowerCase().includes(query));
    return `<div class="jf-language-picker">
      <span class="jf-field-label" id="jf-language-label">App languages</span>
      <div class="ml-pick">
        <button type="button" class="ml-pick-btn" id="jf-language-trigger" data-j-action="language-open" aria-labelledby="jf-language-label jf-language-summary" aria-haspopup="dialog" aria-expanded="${ui.languageOpen}" aria-controls="jf-language-popover">
          <span class="ml-pick-summary" id="jf-language-summary">${s.main ? `<span class="ml-pick-lead">${localeName(s.main)}<i>Default</i></span>` : '<span class="ml-pick-rest is-hint">Choose app languages</span>'}</span><span aria-hidden="true">⌄</span>
        </button>
        ${selected.length > 1 ? `<div class="jf-language-chips" role="list" aria-label="Additional app languages">${selected.filter(code => code !== s.main).map(code => `<span role="listitem">${localeName(code)}<button type="button" id="jf-language-remove-${code}" data-j-action="language-remove" data-value="${code}" aria-label="Remove ${localeName(code)}">×</button></span>`).join('')}</div>` : ''}
        <div class="ml-pick-pop" id="jf-language-popover" role="dialog" aria-label="Choose app languages" ${ui.languageOpen ? '' : 'hidden'}>
          <label class="ml-pick-search"><input type="search" id="jf-language-search" data-j-field="language-search" value="${esc(ui.languageQuery)}" placeholder="Search languages" aria-label="Search app languages" autocomplete="off"></label>
          <ul class="ml-pick-list" aria-label="Available app languages">${matches.map(language => {
            const on = selected.includes(language.code);
            const isDefault = language.code === s.main;
            const locked = on && selected.length === 1;
            return `<li class="ml-pick-row ${on ? 'is-on' : ''}">
              <button type="button" class="ml-pick-toggle" id="jf-language-toggle-${language.code}" data-j-action="language-toggle" data-value="${language.code}" role="checkbox" aria-checked="${on}" ${locked ? 'aria-disabled="true" title="Keep at least one app language"' : ''}>
                <span class="ml-box" aria-hidden="true">${on ? '✓' : ''}</span><span>${language.name}</span>${language.native !== language.name ? `<span class="ml-pick-native" dir="auto">${language.native}</span>` : ''}
              </button>
              ${isDefault ? '<span class="ml-pick-badge">Default</span>' : on ? `<button type="button" class="ml-pick-make" id="jf-language-default-${language.code}" data-j-action="language-default" data-value="${language.code}" aria-label="Make ${language.name} default">Make default</button>` : ''}
            </li>`;
          }).join('')}</ul>
          ${matches.length ? '' : '<p class="ml-pick-empty">No languages match your search.</p>'}
        </div>
      </div>
      <p class="jf-language-status" role="status" aria-live="polite">${esc(ui.languageMessage)}</p>
      </div><p class="br-note">No automatic translation; missing text uses your default language.</p>`;
  }
  function navigationSelection() {
    return model.navigation().tabs.filter(key => !['home', 'rewards', 'order'].includes(key));
  }
  // The menu bar holds 5 pages in all (Gal, Nov 29): Home, Rewards (and Order) are fixed, so the rest is what's left.
  const navRoom = () => 5 - (model.hasOrdering() ? 3 : 2);
  const navigationIcon = key => navIcon(key);
  const NAV_EXTRA_INFO = { contact: 'Ways to reach you', story: 'How it all started', referral: 'Invite friends to join',
    gifts: 'Gifts ready to redeem', 'point-shop': 'Rewards to buy with points', 'share-credit': 'Send credit to a friend', account: 'Points, details and settings' };
  function navigationUI() {
    const selected = navigationSelection();
    const atMaximum = selected.length >= navRoom();
    const choices = [
      ['locations','Locations','Addresses and opening hours'],
      // With online ordering the Order tab is the menu, so Menu isn't offered as a tab of its own (Gal, Dec 1).
      ...(model.hasOrdering() ? [] : [['menu','Menu','Your menu']]),
      ['more','More','Extra pages in one place'],
      ['about','About Us','Your story'],
      // My QR Code (Gal, 2026-11-26): in the real app this tab opens the QR sheet Members show to earn and redeem.
      ['qr','My QR Code','Members show it to earn and redeem'],
    ];
    // The tiles stay the common picks; every other page More can hold is one dropdown away (Gal, Dec 8). A picked page
    // becomes a checked tile and takes a menu bar slot like any other; unchecking it puts it back in the dropdown.
    const tileKeys = choices.map(([value]) => value);
    selected.filter(key => !tileKeys.includes(key)).forEach(key => choices.push([key,model.label(key),NAV_EXTRA_INFO[key] || 'A page you made']));
    // Every extra page stays in the menu; the ones already in the bar show checked so they can be unticked there too.
    // Activity is reached from My account and More only, never the menu bar (Dec 10).
    const others = [...new Set([...model.moreCandidates(), ...selected])].filter(key => !tileKeys.includes(key) && !['home','rewards','order','menu','activity'].includes(key));
    const hub = ['gifts','point-shop','share-credit','referral'];
    const content = key => ['contact','story'].includes(key) || key.startsWith('cpage-');
    const tabs = model.navigation().tabs;
    const phoneTarget = (value, on) => !on ? '#bottom-nav' : tabs.includes(value) ? `#bottom-nav [data-nav="${value}"]` : '#bottom-nav [data-nav="more"]';
    // The other pages stay optional and out of the way (Gal, Dec 8–9): one quiet link opens an overlay menu that stays open
    // while the merchant ticks several pages; Done, Escape or a click outside closes it. The last row makes a page of their own.
    const open = !!ui.navOthersOpen;
    const otherTile = key => {
      const on = selected.includes(key);
      return `<button type="button" class="jf-nav-other" id="jf-nav-other-${esc(key)}" data-j-action="page-other" data-value="${esc(key)}" role="menuitemcheckbox" aria-checked="${on}" ${!on && atMaximum ? 'disabled' : ''}>
        <span class="jf-navigation-icon">${navigationIcon(key)}</span><span class="jf-nav-other-text"><b>${esc(model.label(key))}</b><span>${esc(NAV_EXTRA_INFO[key] || 'A page you made')}</span></span><span class="jf-nav-other-check" aria-hidden="true"></span></button>`;
    };
    const group = (title, keys) => keys.length ? `<div class="jf-nav-others-group" role="group" aria-label="${esc(title)}"><p class="jf-nav-others-h">${esc(title)}</p><div class="jf-nav-others-grid">${keys.map(otherTile).join('')}</div></div>` : '';
    const picked = others.filter(key => selected.includes(key)).length;
    const custom = ui.navCustom != null
      ? `<div class="jf-nav-custom-form"><label class="jf-field-label" for="jf-nav-custom-name">Name your page</label>
          <div class="jf-nav-custom-row"><input id="jf-nav-custom-name" class="jf-nav-custom-input" data-j-field="nav-custom-name" maxlength="24" placeholder="Catering, Events, Gift cards…" value="${esc(ui.navCustom)}" autocomplete="off">
          <button type="button" class="jf-nav-custom-add" data-j-action="nav-custom-add" ${ui.navCustom.trim() ? '' : 'disabled'}>Add tab</button>
          <button type="button" class="jf-nav-custom-cancel" data-j-action="nav-custom-cancel">Cancel</button></div>
          <p class="br-note">You'll add its content in a later step.</p></div>`
      : `<button type="button" class="jf-nav-other jf-nav-other-custom" id="jf-nav-other-custom" data-j-action="nav-custom" ${atMaximum ? 'disabled' : ''}>
          <span class="jf-navigation-icon" aria-hidden="true">+</span><span class="jf-nav-other-text"><b>A page of your own</b><span>Catering, events, gift cards… you name it</span></span></button>`;
    const dropdown = `<div class="jf-navigation-more${open ? ' is-open' : ''}">
        <button type="button" class="jf-nav-others-toggle" id="jf-nav-others-toggle" data-j-action="nav-others" aria-expanded="${open}" aria-controls="jf-nav-others">
          Or choose a different page${picked ? ` <span class="jf-nav-others-count">${picked} added</span>` : ''} <span class="jf-nav-others-chev" aria-hidden="true">›</span></button>
        ${open ? `<div class="jf-nav-others" id="jf-nav-others" role="menu" aria-label="Other pages">
          ${atMaximum ? '<p class="br-note jf-nav-others-full">Menu bar is full (5/5) — remove a tab above first.</p>' : ''}
          ${group('Ready to use', others.filter(key => !hub.includes(key) && !content(key)))}${group('From Hub', others.filter(key => hub.includes(key)))}${group('Your content', others.filter(content))}
          <div class="jf-nav-others-group"><p class="jf-nav-others-h">Something else</p>${custom}</div>
          <div class="jf-nav-others-foot"><span>${atMaximum ? 'Menu bar full' : `${navRoom() - selected.length} of ${navRoom()} free tab${navRoom() === 1 ? '' : 's'} left`}</span><button type="button" class="jf-nav-others-done" data-j-action="nav-others-done">Done</button></div>
        </div>` : ''}
      </div>`;
    const left = navRoom() - selected.length;
    return `<p class="jf-nav-room" role="status">${atMaximum ? '<b>That’s all 5 tabs.</b> Uncheck a page to swap it for another.' : `You can add <b>${left} more</b>.`}</p>
      <div class="jf-navigation-tiles" role="group" aria-label="Pages to include">${choices.map(([value,title,description]) => {
        const on = selected.includes(value);
        const full = !on && atMaximum, disabled = full;
        return `<button type="button" class="jf-navigation-tile" id="jf-navigation-${value}" data-j-action="page" data-value="${value}" data-j-target="${esc(phoneTarget(value, on))}" role="checkbox" aria-checked="${on}" aria-disabled="${disabled}" ${disabled ? 'disabled' : ''} ${full ? 'title="Your menu bar holds 5 pages. Remove one to add this."' : ''} aria-labelledby="jf-navigation-title-${value}" aria-describedby="jf-navigation-description-${value}">
          <span class="jf-navigation-tile-top"><span class="jf-navigation-icon">${navigationIcon(value)}</span><span class="jf-navigation-check" aria-hidden="true">${on ? '✓' : ''}</span></span>
          <b id="jf-navigation-title-${value}">${esc(title)}</b><span class="jf-navigation-description" id="jf-navigation-description-${value}">${esc(description)}</span>
        </button>`;
      }).join('')}</div>${dropdown}`;
  }
  function applyNavigationChange(value, choice) {
    const selected = navigationSelection();
    const removing = selected.includes(value);
    if (!removing && (choice || selected.length >= navRoom() || (value === 'menu' && model.hasOrdering()))) return;
    const pages = model.morePages();
    const { overflow } = model.navigation();
    // Adding Order can push pages off the bar. Keep those links when editing the remaining visible tabs.
    if (overflow.length) {
      s.more = [...new Set([...s.more, ...overflow])];
      s.moreOrder = pages;
    }
    s.extras = removing ? selected.filter(key => key !== value) : [...selected, value];
    if (choice === 'move' && value !== 'more') {
      if (!s.extras.includes('more')) s.extras.push('more');
      s.more = [...new Set([...s.more, value])];
      s.moreOrder = [...new Set([...pages, value])];
    } else if (choice === 'hide' && value !== 'more' && !pages.includes(value)) {
      // A starter link shadowed by a tab isn't a second placement the merchant chose.
      s.more = s.more.filter(key => key !== value);
      s.moreOrder = s.moreOrder.filter(key => key !== value);
    }
    if (model.morePages().length !== pages.length) s.confirmed = s.confirmed.filter(key => key !== 'more');
    model.render();
    const activePage = document.querySelector('.app-page.active')?.dataset.page;
    const affected = activePage === value || (value === 'more' && pages.includes(activePage));
    if (affected && !model.screens().some(screen => screen.key === activePage)) model.show('home');
  }
  function toggleNavigationPage(value) {
    if (!navigationSelection().includes(value) || (ui.stage === 'wizard' && !s.navAnswered)) {
      applyNavigationChange(value);
      return true;
    }
    const isMore = value === 'more';
    const linked = model.morePages().includes(value);
    const hasMore = model.navigation().tabs.includes('more');
    const help = isMore ? 'Your pages and their order are saved. Add More again to show them.'
      : linked && !hasMore ? 'Your content and link in More stay saved. Move to More also puts More back on your menu bar.'
      : linked ? 'Both choices keep your content and the existing link in More.'
      : `Both options keep your content. Hide tab removes only the tab. Move to More ${hasMore ? 'adds a link in More.' : 'replaces this tab with More and adds a link there.'}`;
    const dialog = document.createElement('dialog');
    dialog.className = 'confirm-box jf-remove-tab';
    dialog.setAttribute('aria-labelledby', 'jf-nav-remove-title');
    dialog.setAttribute('aria-describedby', 'jf-nav-remove-help');
    dialog.innerHTML = `<h2 class="confirm-title" id="jf-nav-remove-title">Remove ${esc(model.label(value))} from the menu bar?</h2>
      <p class="confirm-body" id="jf-nav-remove-help">${help}</p>
      <form method="dialog" class="confirm-actions">
        <button class="br-button" value="cancel" autofocus>Cancel</button>
        <button class="br-button" value="hide">Hide tab</button>
        ${isMore ? '' : '<button class="br-button br-primary" value="move">Move to More</button>'}
      </form>`;
    // Native Escape cancels just the dialog, not the page chooser or the setup panel behind it.
    dialog.addEventListener('keydown', event => { if (event.key === 'Escape') event.stopPropagation(); });
    dialog.addEventListener('click', event => event.stopPropagation());
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (!['hide', 'move'].includes(dialog.returnValue)) return;
      applyNavigationChange(value, dialog.returnValue);
      render();
      const source = document.getElementById(`${ui.navOthersOpen ? 'jf-nav-other' : 'jf-navigation'}-${value}`);
      (source && !source.disabled ? source : document.getElementById('jf-nav-others-toggle'))?.focus();
    });
    document.body.append(dialog);
    dialog.showModal();
    return false;
  }
  // Toggle tiles linked to the phone: hovering/focusing a tile highlights what it controls (data-j-target).
  function tiles(choices, selected, action, label) {
    return `<p class="jf-tile-hint">Point at a tile to see where it appears in your app.</p>
      <div class="jf-navigation-tiles" role="group" aria-label="${esc(label)}">${choices.map(([value, title, description, target]) => {
        const on = selected.includes(value);
        return `<button type="button" class="jf-navigation-tile" data-j-action="${action}" data-value="${value}" data-j-target="${esc(target)}" role="checkbox" aria-checked="${on}">
          <span class="jf-navigation-tile-top"><span class="jf-navigation-icon">${navigationIcon(value)}</span><span class="jf-navigation-check" aria-hidden="true">${on ? '✓' : ''}</span></span>
          <b>${esc(title)}</b><span class="jf-navigation-description">${esc(description)}</span>
        </button>`;
      }).join('')}</div>`;
  }
  const HOME_TARGET = { points: '.loyalty-card[data-widget="profile"]', gifts: '[data-widget="jf-gifts"]', shop: '[data-widget="jf-shop"]', punch: '[data-widget="jf-punch"]', order: `[data-widget="${ORDER_CARD}"]`, reorder: '[data-widget="order-again"]', featured: '[data-widget="top-items"]' };
  const eligibleHomes = () => templateKeys(model.hasOrdering());
  const sectionTarget = row => `#app-shell .app-page[data-page="home"] > [data-widget="${row}"]`;
  // Question 5 (Gal, 2026-11-26): tiles pick the starting Home; a numbered, read-only list says what Members will see, and
  // the same numbers sit beside those sections on the phone. Adding, removing and reordering happen later, in the builder.
  function homeDetails() {
    const keys = eligibleHomes(), key = s.homeTemplate;
    const rows = model.includedHomeSections();
    const info = row => rows.length === 1 && row === ORDER_CARD ? soloCardInfo : row === 'profile' && s.homeLayout === 'brand' ? brandHeadInfo : homeSectionInfo[row] || [row, ''];
    const note = key ? homeNote(key, s.order.kind) : '';
    const logo = document.querySelector('.app-page[data-page="home"] .brand-mark.has-logo')?.style.backgroundImage;
    const brand = { name: s.business.name, initials: initialsOf(s.business.name), logo: logo && logo !== 'none' ? logo : '' };
    const brandPinned = row => row === 'profile' && s.homeLayout === 'brand';
    const undo = ui.homeUndo
      ? `<div class="jf-home-undo" role="status"><span>Switched to <b>${esc(homeTemplate(key).title)}</b> — custom order replaced.</span><button type="button" data-j-action="home-undo">Undo</button></div>`
      : '';
    return `<div class="jf-wf-grid" role="radiogroup" aria-label="Starting Home layout">${keys.map(k => {
        const t = homeTemplate(k), on = key === k;
        return `<button type="button" class="jf-wf-card${on ? ' is-selected' : ''}" id="jf-template-${k}" data-j-action="template" data-value="${k}" role="radio" aria-checked="${on}">
          ${homeThumb(k, brand)}
          <span class="jf-wf-meta"><b>${esc(t.title)}</b><span class="jf-wf-ck" aria-hidden="true">${on ? '✓' : ''}</span></span>
          <small>${esc(t.short)}</small>
        </button>`;
      }).join('')}</div>${undo}
      ${key ? `<section class="jf-legend" aria-labelledby="jf-legend-title"><div class="jf-legend-head"><h2 id="jf-legend-title">Sections on this Home</h2><span>Drag rows (or use ↑ ↓) to reorder</span></div>
        <ol class="jf-legend-list jf-home-drag-list" id="jf-home-drag-list">${rows.map((row, i) => {
          const [name, what] = info(row);
          const locked = brandPinned(row);
          const prevLocked = i > 0 && brandPinned(rows[i - 1]);
          return `<li class="jf-home-drag-item${locked ? ' is-locked' : ''}" ${locked ? '' : 'draggable="true"'} data-section="${esc(row)}" data-j-target="${esc(sectionTarget(row))}">
            <span class="jf-drag-grip" aria-hidden="true">${locked ? '•' : '⋮⋮'}</span>
            <span class="jf-legend-num" aria-hidden="true">${i + 1}</span>
            <span class="jf-legend-text"><b>${esc(name)}${locked ? ' <small class="jf-lock-tag">Header</small>' : ''}</b><span>${esc(what)}</span></span>
            ${locked ? '<span class="jf-move-btns"></span>' : `<span class="jf-move-btns"><button type="button" class="jf-move-btn" data-j-action="home-move" data-value="${esc(row)}" data-dir="-1" aria-label="Move ${esc(name)} up" ${i === 0 || prevLocked ? 'disabled' : ''}>↑</button><button type="button" class="jf-move-btn" data-j-action="home-move" data-value="${esc(row)}" data-dir="1" aria-label="Move ${esc(name)} down" ${i === rows.length - 1 ? 'disabled' : ''}>↓</button></span>`}
          </li>`;
        }).join('')}</ol>
        ${note ? `<p class="jf-legend-note">${esc(note)}</p>` : ''}</section>` : ''}`;
  }
  // The list's numbers beside the phone, level with each section's top; sections scrolled out of view lose their number.
  function syncHomePins() {
    const stage = document.getElementById('device-stage');
    let layer = document.getElementById('jf-home-pins');
    if (!(ui.stage === 'wizard' && ui.question === 'home' && s.homeTemplate) || !stage) { layer?.remove(); return; }
    if (!layer) { layer = document.createElement('div'); layer.id = 'jf-home-pins'; layer.setAttribute('aria-hidden', 'true'); stage.append(layer); }
    const box = stage.getBoundingClientRect(), scale = box.width / (stage.offsetWidth || 1);
    const screen = document.getElementById('app-shell').getBoundingClientRect();
    const floor = document.getElementById('bottom-nav')?.getBoundingClientRect().top || screen.bottom;
    const rows = model.includedHomeSections();
    const html = rows.map((row, i) => {
      // A full-screen card is the whole screen, so its number points at the headline and button instead.
      const solo = rows.length === 1 && row === ORDER_CARD ? ' .pc-card-body' : '';
      const parts = [...document.querySelectorAll(sectionTarget(row) + solo)].filter(el => el.getClientRects().length).map(el => el.getBoundingClientRect());
      if (!parts.length) return '';
      const top = Math.max(Math.min(...parts.map(r => r.top)), screen.top), bottom = Math.min(Math.max(...parts.map(r => r.bottom)), floor);
      if (bottom - top < 18) return '';
      const y = (top + Math.min((bottom - top) / 2, 26) - box.top) / scale;
      return `<span class="jf-pin" style="top:${y.toFixed(1)}px" data-j-target="${esc(sectionTarget(row))}">${i + 1}</span>`;
    }).join('');
    if (layer.innerHTML !== html) layer.innerHTML = html;
  }
  document.getElementById('app-shell')?.addEventListener('scroll', () => requestAnimationFrame(() => { syncHomePins(); syncListPins(); }), { passive: true });
  // Starting-Home looks (Gal, 2026-11-26): picking a Home sets the builder's own Branding controls (logo position and size,
  // "Show business name", app background), so the editor shows the same values. Background tones come from the merchant's
  // app color, or the second color in their logo. Once the merchant changes any of these themselves, Homes stop restyling.
  const fireInput = el => el?.dispatchEvent(new Event('input', { bubbles: true }));
  function applyHomeLook(key) {
    const look = homeLook(key);
    if (!look || s.lookEdited) return;
    const logo = document.querySelector(`.cp-radio[data-bind-radio="logo-position"][data-value="${look.logo}"]`);
    if (logo && !logo.classList.contains('active')) logo.click();
    const size = document.querySelector('.cp-slider[data-bind-slider="logo-size"]');
    if (size && size.value !== String(look.size)) { size.value = String(look.size); fireInput(size); }
    const name = document.querySelector('.toggle[data-bind*="brand-text"]');
    if (name && name.classList.contains('on') !== look.name) name.click();
    const accent = document.getElementById('gf-accent-custom')?.value || '#6d28d9';
    const [h, sat] = hexToHsl(accent) || [260, 60];
    const second = (ui.logoColors || []).map(c => c.toLowerCase()).find(c => /^#[0-9a-f]{6}$/.test(c) && c !== accent.toLowerCase());
    const [h2, s2] = second ? hexToHsl(second) : [(h + 35) % 360, sat];
    const tone = { light: hslToHex(h, Math.min(sat, 30), 97), soft: hslToHex(h, Math.min(sat, 38), 95), glow: hslToHex(h, Math.min(sat, 55), 91),
      second: hslToHex(h2, Math.min(s2, 50), 94), warm: hslToHex((h + 330) % 360, Math.min(sat, 55), 93), white: '#ffffff',
      dark1: hslToHex(h, Math.min(sat, 40), 10), dark2: hslToHex(h, Math.min(sat, 35), 17) };
    const w = (h + 330) % 360;
    const palettes = {
      bright: { cards: '#ffffff', bars: '#ffffff', text: '#1d1d28', muted: '#6b6b7b' },
      dark: { cards: hslToHex(h, Math.min(sat, 28), 19), bars: hslToHex(h, Math.min(sat, 28), 14), text: '#f5f5fa', muted: '#c4c4d4' },
      brand: { cards: '#ffffff', bars: hslToHex(h, Math.min(sat, 45), 97), text: hslToHex(h, Math.min(sat, 40), 14), muted: hslToHex(h, Math.min(sat, 18), 38) },
      warm: { cards: hslToHex(w, Math.min(sat, 55), 98.5), bars: hslToHex(w, Math.min(sat, 55), 98.5), text: hslToHex(w, Math.min(sat, 45), 15), muted: hslToHex(w, Math.min(sat, 18), 38) },
      paper: { cards: hslToHex(h, Math.min(sat, 20), 98.5), bars: '#ffffff', text: hslToHex(h, Math.min(sat, 30), 16), muted: hslToHex(h, Math.min(sat, 12), 40) },
    };
    // Text, small text and icons are nudged to Vision's contrast ratios; a palette that still fails uses the bright fallback.
    const build = (spec, bg) => {
      const backgrounds = [tone[bg.from], tone[bg.to || bg.from]];
      const p = palettes[spec];
      const surfaces = [p.cards, ...backgrounds];
      const palette = { cards: p.cards, bars: p.bars, backgrounds, backgroundIsImage: false, accent,
        text: nudgeColour(p.text, surfaces, TEXT_RATIO), muted: nudgeColour(p.muted, [...surfaces, p.bars], TEXT_RATIO), icon: nudgeColour(accent, [...surfaces, p.bars], UI_RATIO) };
      return { palette, bg, issues: problems(palette).length };
    };
    // Keep the Home's own palette unless the bright one reads better (e.g. a dark accent on the dark menu-board palette).
    // When the merchant's color fails everywhere (a pale yellow on white), the Home keeps its own look.
    const own = build(look.palette, look.bg), fallback = own.issues ? build(brightFallback.palette, brightFallback.bg) : own;
    const chosen = fallback.issues < own.issues ? fallback : own;
    const { bg } = chosen;
    const { palette } = chosen;
    document.querySelector(`#appbg-mode [data-mode="${bg.mode}"]`)?.click();
    const color = (input, value) => { if (input && value && input.value.toLowerCase() !== value.toLowerCase()) { input.value = value; fireInput(input); } };
    color(document.getElementById('appbg-color1'), tone[bg.from]);
    if (bg.to) color(document.getElementById('appbg-color2'), tone[bg.to]);
    const direction = document.getElementById('appbg-direction');
    if (direction && bg.direction && direction.value !== String(bg.direction)) { direction.value = String(bg.direction); fireInput(direction); }
    const strength = document.getElementById('appbg-opacity');
    if (strength && strength.value !== '100') { strength.value = '100'; fireInput(strength); }
    const grain = document.getElementById('appbg-texture');
    if (grain && grain.checked !== !!bg.grain) { grain.checked = !!bg.grain; fireInput(grain); }
    const bind = name => document.querySelector(`input[type="color"][data-bind-color="${name}"]`);
    color(bind('--p-panel'), palette.cards); color(bind('--p-nav-bg'), palette.bars);
    color(bind('--p-text'), palette.text); color(bind('--p-text-muted'), palette.muted); color(bind('--p-icon'), palette.icon);
  }
  const LOOK_CONTROLS = 'input[type="color"][data-bind-color], [data-bind-radio="logo-position"], [data-bind-slider="logo-size"], .toggle[data-bind*="brand-text"], #appbg-mode, [data-bg-direction], #appbg-presets, #appbg-swap, #appbg-color1, #appbg-color2, #appbg-opacity, #appbg-texture, .branding-theme-grid, #appbg-image-zone';
  const markLookEdited = event => {
    if (!event.isTrusted || s.lookEdited) return;
    const row = event.target.closest?.('.cp-color-row');
    if (event.target.closest?.(LOOK_CONTROLS) || row?.querySelector('#appbg-color1, #appbg-color2')) s.lookEdited = true;
  };
  document.addEventListener('click', markLookEdited, true);
  document.addEventListener('input', markLookEdited, true);
  window.addEventListener('resize', () => requestAnimationFrame(() => { syncHomePins(); syncListPins(); }));
  function homeUI() {
    if (ui.stage === 'wizard') {
      return `<div id="jf-home-details">${homeDetails()}</div>`;
    }
    return tiles(model.homeChoices().map(key => [key, ...HOME_CHOICES[key], `.app-page[data-page="home"] ${HOME_TARGET[key]}`]), model.selectedHome(), 'home-block', 'Home sections');
  }
  const REWARD_TILES = [['gifts','Gifts','Gifts ready to redeem.'],['points','Point Shop','Items Members can buy with points.'],['punch','Punch Card','Stamps toward a free item.']];
  const rewardOn = value => !!document.querySelector(`#rw-widget-list [data-bind="[data-slot-name='rewards-${value}']"]`)?.classList.contains('on');
  function rewardsUI() {
    return tiles(REWARD_TILES.map(([value, title, description]) => [value, title, description, `.app-page[data-page="rewards"] [data-slot-name="rewards-${value}"]`]), REWARD_TILES.map(([value]) => value).filter(rewardOn), 'reward', 'Rewards sections');
  }
  // Focused Rewards: content and order of the visible sections plus adding sections, all through Vision's real Rewards list.
  const rewardRows = () => [...(document.getElementById('rw-widget-list')?.children || [])].filter(row => row.matches('.cp-widget-row') && (!row.querySelector(':scope > .toggle') || row.querySelector(':scope > .toggle').classList.contains('on')));
  const rewardRowId = row => row.querySelector('[data-rw-key]') ? `rw-${row.querySelector('[data-rw-key]').dataset.rwKey}` : `blk-${row.dataset.rwBlock}`;
  const ADD_ICONS = { text: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 6h14M5 11h14M5 16h9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>', promo: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="3" y="6" width="12" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M18 8v8M21 10v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>', image: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m6 16 4-4 3 3 2-2 3 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="16" cy="9" r="1.5" fill="currentColor"/></svg>' };
  function rewardsSectionsUI() {
    const rows = rewardRows();
    const textInput = (key, label, large) => { const id = `jf-text-${encodeURIComponent(key)}`; const value = esc(model.text(key, model.main())); return `<label class="jf-field">${label}${large ? `<textarea id="${id}" data-j-text="${esc(key)}" rows="3">${value}</textarea>` : `<input id="${id}" data-j-text="${esc(key)}" value="${value}">`}</label>`; };
    const blockInput = (block, field, label, large) => { const value = esc(document.querySelector(`#rw-widget-list [data-rw-block="${block}"] [data-inline="${field}"]`)?.value || ''); const id = `jf-blk-${block}-${field}`; return `<label class="jf-field">${label}${large ? `<textarea id="${id}" data-j-field="rw-block" data-block="${block}" data-inline="${field}" rows="3">${value}</textarea>` : `<input id="${id}" data-j-field="rw-block" data-block="${block}" data-inline="${field}" value="${value}">`}</label>`; };
    const cards = rows.map((row, i) => {
      const key = row.querySelector('[data-rw-key]')?.dataset.rwKey;
      const block = row.dataset.rwBlock, type = row.dataset.rwBlockType, id = rewardRowId(row);
      const name = esc(key ? ctx.rwTiles[key].name : row.querySelector('.w-name')?.textContent.trim() || 'Section');
      const move = `<span class="jf-section-move">${button('rw-move','↑',`id="jf-move-${id}--1" data-value="${id}" data-dir="-1" aria-label="Move ${name} up" ${i === 0 ? 'disabled' : ''}`)}${button('rw-move','↓',`id="jf-move-${id}-1" data-value="${id}" data-dir="1" aria-label="Move ${name} down" ${i === rows.length - 1 ? 'disabled' : ''}`)}</span>`;
      const body = key ? `${textInput(`reward:${key}:headline`, 'Headline')}${textInput(`reward:${key}:desc`, 'Description')}`
        : type === 'text' ? `${blockInput(block, 'heading', 'Heading')}${blockInput(block, 'body', 'Text', true)}`
        : `<p class="jf-section-note">${type === 'promo' ? 'Cards, images and buttons' : 'Image, layout and tap action'} are set in depth.</p>`;
      return `<li class="jf-section-card" ${key ? `data-j-target="${esc(`.app-page[data-page="rewards"] [data-slot-name="rewards-${key}"]`)}"` : ''}><div class="jf-section-head"><span class="jf-section-index">${i + 1}</span><b>${name}</b>${block ? button('rw-remove','Remove',`data-value="${block}" aria-label="Remove ${name}"`) : ''}${move}</div>${body}</li>`;
    }).join('');
    return `<h2 class="jf-section-heading">Content and order</h2>
      ${rows.length ? `<ol class="jf-section-list">${cards}</ol>` : '<p class="jf-fixed">Turn on at least one section above to edit its content.</p>'}
      <h2 class="jf-section-heading">Add a section</h2>
      <div class="jf-add-row">${choiceRow('Add a section', [['text','Text block'],['promo','Promo cards'],['image','Image banner']].map(([value, title]) => ['rw-add', value, title, `<span class="jf-add-icon">${ADD_ICONS[value]}</span>`, false, `jf-rw-add-${value}`]))}</div>`;
  }
  function linkUI() {
    return `<ol class="jf-connect-steps"><li>Open your online ordering page in a new browser tab.</li><li>Copy the address from the address bar.</li><li>Paste it here and choose <b>Use this link</b>.</li></ol>
      ${input('order-url', 'Ordering website address', ui.draftURL || s.order.url, 'url', 'placeholder="https://your-business.com/order" dir="ltr"')}
      <div class="br-actions">${button('save-order-url','Use this link','',true)}${ui.stage === 'wizard' ? button('defer-order','Add it later') : button('order-change','Change how Members order')}</div>
      ${safeURL(s.order.url) ? `<p class="jf-positive">Saved: ${esc(s.order.url)}</p>` : ''}
      <p class="br-note">A valid address is not proof of reachability or Member auto-authentication. Website ordering does not provide native order history or featured-menu data.</p>`;
  }
  function radioTiles(action, label, choices, picked) {
    return `<div class="jf-navigation-tiles jf-method-tiles" role="radiogroup" aria-label="${label}">${choices.map(([value, icon, title, description], i) => { const on = picked === value; return `<button type="button" class="jf-navigation-tile" id="jf-${action}-${value}" data-j-action="${action}" data-value="${value}" role="radio" aria-labelledby="jf-${action}-${value}-title" aria-describedby="jf-${action}-${value}-desc" aria-checked="${on}" tabindex="${on || !picked && i === 0 ? 0 : -1}">
        <span class="jf-navigation-tile-top"><span class="jf-navigation-icon">${navigationIcon(icon)}</span><span class="jf-navigation-check" aria-hidden="true">${on ? '✓' : ''}</span></span>
        <b id="jf-${action}-${value}-title">${title}</b><span class="jf-navigation-description" id="jf-${action}-${value}-desc">${description}</span></button>`; }).join('')}</div>`;
  }
  function setOffering(want) {
    if (s.order.offered !== want) { ui.homeCustomized = false; ui.homeReordered = false; ui.homeUndo = null; }
    const hadMenu = s.extras.includes('menu');
    model.setOrderingOffered(want);
    if (hadMenu && !s.extras.includes('menu')) ctx.showToast?.('Menu is off your menu bar: with online ordering, your Order tab shows your menu.');
    if (ui.setupView && !eligibleHomes().includes(s.homeTemplate)) { model.chooseHome(eligibleHomes()[0]); applyHomeLook(s.homeTemplate); }
    model.show('home');
    if (want) ui.flash = `#app-shell .app-page[data-page="home"] [data-widget="${ORDER_CARD}"], #bottom-nav [data-nav="order"]`;
  }
  function offeringUI() {
    const picked = s.order.offered === null ? null : s.order.offered ? 'yes' : 'no';
    return `${radioTiles('offering', 'Online ordering', [
      ['yes','order','Yes, offer online ordering','Includes linking to your existing ordering website or in-app ordering.'],
      ['no','loyalty','Continue without ordering','Start with rewards. You can add ordering later.'],
    ], picked)}
      ${ui.stage === 'wizard' ? '<div class="jf-skip-row"><button type="button" class="jf-skip-link" data-j-action="offering-skip">Not sure yet, decide later</button></div>' : ''}`;
  }
  function methodUI() {
    const choices = [['website','web','Ordering website','Members follow your existing website link.'],['native','order','In-app with Deliverect','Members order inside your app.'],['later','later','Not sure yet','Decide later in its own step.']];
    const picked = s.order.kind || (s.order.deferred ? 'later' : null);
    return `${radioTiles('method', 'How Members order', choices, picked)}
      <p class="br-note">${picked === 'website' ? 'You’ll add your ordering link later, in the Online ordering step.' : picked === 'native' ? 'You’ll connect Deliverect later, in the Online ordering step.' : 'You can change this later.'}</p>`;
  }
  // Where the merchant is in the whole job, so the setup questions don't read as the end of it.
  function phaseSteps() {
    const now = ui.stage === 'wizard' ? 0 : ui.stage === 'review' ? 2 : 1;
    return `<ol class="jf-phases" aria-label="Progress">${['Quick setup', 'Customize screens', 'Publish'].map((name, i) => `<li${i === now ? ' aria-current="step"' : ''}>${name}</li>`).join('')}</ol>`;
  }
  function wizard() {
    const q = ui.question;
    const meta = {
      business: ['Confirm your business details', 'We filled these in from Hub.'],
      logo: ['Add your logo and brand color', 'Use your initials or upload a logo. You can change both later.'],
      color: ['Pick your app color', ui.logoColors.length ? 'We found these colors in your logo. Pick one, or choose another.' : 'Watch your brand take shape in the actual app preview.'],
      language: ['Which languages does your app need?', 'Select the languages your Members can use.'],
      offering: ['Do you want Members to order through your app?', 'Choose whether to include ordering alongside rewards.'],
      method: ['How do Members order online?', 'Choose the experience you want to provide.'],
      link: ['Where do Members order?', 'Use your existing ordering website, or finish the link later.'],
      home: ['Pick a starting Home layout', 'Tap any option to preview it on the phone. Drag rows below to reorder anytime.'],
      navigation: ['Choose your menu bar', `Up to 5 tabs. ${model.hasOrdering() ? 'Home, Order and Rewards' : 'Home and Rewards'} are always there.`],
    }[q];
    const content = {
      business: businessUI, logo: brandUI, color: colorUI, language: wizardLanguageUI, link: linkUI, home: homeUI, navigation: navigationUI,
      offering: offeringUI,
      method: methodUI,
    }[q]();
    const steps = questions();
    const qNum = steps.indexOf(q) + 1;
    const isLast = q === 'navigation' && !ui.editingAnswers && !ui.returnToDraft;
    const nextLabel = ui.returnToDraft ? 'Return to my draft' : q === 'home' ? 'Use this Home' : q === 'navigation' ? (ui.editingAnswers ? 'Save answers' : 'Preview & customize →') : 'Continue';
    return `${heading(`Question ${qNum} of ${steps.length}`, meta[0], meta[1])}${content}
      <div class="br-actions">${q === steps[0] || ui.returnToDraft ? '<span></span>' : button('back','Back')}<span class="jf-cta-stack">${button('next',nextLabel,currentComplete() ? '' : 'disabled',true)}${isLast ? '<span class="jf-cta-helper">Next: review &amp; edit each screen</span>' : ''}</span></div>`;
  }
  function plan() {
    const tasks = model.tasks();
    const done = tasks.filter(task => task.done).length;
    const next = tasks.find(task => !task.done);
    const primary = next
      ? button('task', `${done ? 'Continue with' : 'Start with'} ${esc(next.label)}`, `data-value="${next.key}"`, true)
      : button('review', 'Review your app', '', true);
    // Simpler Overview (Celia: "too much information"): the screen list lives in the left panel, so this is just
    // progress, the one next action and the live phones.
    return `${heading('All screens', 'Your app at a glance', 'Every screen, live.')}
      <div class="jf-overview-progress" role="img" aria-label="${done} of ${tasks.length} screens done"><span style="width:${tasks.length ? Math.round(done / tasks.length * 100) : 0}%"></span></div>
      <p class="jf-progress"><b>${done} of ${tasks.length}</b> screens done</p>
      <div class="br-actions jf-plan-actions">${primary}</div>`;
  }
  function pageTextTask(key) {
    if (!s.main) return `<p class="jf-warning">Choose the main app language before writing this page.</p>${button('task','Choose app languages','data-value="languages"',true)}`;
    if (key.startsWith('cpage-')) {
      const record = ctx.exportPages().find(page => `cpage-${page.id}` === key);
      const block = record?.widgets.find(widget => widget.type === 'text');
      return record ? `${textField(`page:${record.id}:name`,'Page title')}${block ? textField(`text:${block.mlId}:body`,'Your page content',true) : '<p>Add content with the page editor.</p>'}` : '<p>This page was removed.</p>';
    }
    if (key === 'about' || key === 'story') return `${textField(`builtin:${key}:headline`,'Heading')}${textField(`builtin:${key}:description`,'Tell Members your story',true)}`;
    return `<p class="jf-fixed">This destination uses its existing app experience. Confirm it here, or open its detailed editor.</p>${button('customize','Customize this destination',`data-value="${key}"`)}`;
  }
  function moreTask() {
    if (ui.child) return `${heading('More · nested page', esc(model.label(ui.child)), 'This content is shared wherever the page is linked. You only configure it once.')}
      ${pageTextTask(ui.child)}<div class="br-actions">${button('child-back','Back to More')}${button('child-done','Use this page',model.valid(ui.child) ? '' : 'disabled',true)}</div>`;
    const selected = model.morePages();
    const tileTarget = key => `.app-page[data-page="more"] .more-tile[data-tile-key="${key}"]`;
    const choices = [['about','About Us','Your story and mission.'],['contact','Contact Us','Ways to reach you.'],['story','Our Story','How it all started.'],['referral','Refer a Friend','Invite friends to join.'],['account',model.label('account'),'The Member account.'],['qr','My QR Code','The Member identifier to scan.'],['menu','Menu','The same menu, linked again.']];
    const cardsHTML = selected.map((key, i) => {
      const name = esc(model.label(key));
      const move = `<span class="jf-section-move">${button('more-move','↑',`id="jf-move-more-${key}--1" data-value="${key}" data-dir="-1" aria-label="Move ${name} up" ${i === 0 ? 'disabled' : ''}`)}${button('more-move','↓',`id="jf-move-more-${key}-1" data-value="${key}" data-dir="1" aria-label="Move ${name} down" ${i === selected.length - 1 ? 'disabled' : ''}`)}</span>`;
      const editable = ['about','story'].includes(key) || key.startsWith('cpage-');
      const body = editable ? pageTextTask(key)
        : key === 'menu' ? `<p class="jf-section-note">${model.valid('menu') ? 'Uses your Menu setup.' : 'The menu still needs a source.'}</p>${button('child','Set up Menu','data-value="menu"')}`
        : '<p class="jf-section-note">Uses its existing app experience. Nothing to fill in.</p>';
      const warn = !model.valid(key) && key !== 'menu' ? `<p class="jf-section-warn">${esc(model.reason(key))}</p>` : '';
      return `<li class="jf-section-card" data-j-target="${esc(tileTarget(key))}" ${editable ? `data-j-show="${key}"` : ''}><div class="jf-section-head"><span class="jf-section-index">${i + 1}</span><b>${name}</b>${move}</div>${warn}${body}</li>`;
    }).join('');
    return `${tiles(choices.map(([key, title, description]) => [key, title, description, tileTarget(key)]), selected, 'more-page', 'Pages in More')}
      <h2 class="jf-section-heading">Content and order</h2>
      ${selected.length ? `<ol class="jf-section-list">${cardsHTML}</ol>` : '<p class="jf-warning">Choose at least one page, or remove More from your selected pages.</p>'}
      <h2 class="jf-section-heading">Add a page</h2>
      <div class="jf-add-page">${input('custom-title','Page name',ui.customTitle || '','text','placeholder="e.g. Catering"')}${button('create-page','Create page')}</div>`;
  }
  function menuTask() {
    const menu = ctx.menuState;
    if (s.order.kind === 'native') return `<p class="jf-fixed">Your native ordering connection supplies the menu. There is no second menu source to configure.</p>${s.order.connected ? '<p class="jf-positive">Demonstration menu connected.</p>' : button('task','Finish the ordering connection','data-value="order"',true)}`;
    if (!menu.approach || ui.menuChoosing) return cards([['webview','Menu website','Use an existing menu webpage.'],['pdf','Upload a PDF','A view-only document, not online ordering.'],['manual','Build a menu here','Add categories and items; view-only.']], menu.approach ? [menu.approach] : [], 'menu-kind') + (ui.menuChoosing ? button('menu-cancel','Keep the current menu approach') : '');
    let content = '';
    if (menu.approach === 'webview') content = `${input('menu-url','Menu website address',ui.menuURL ?? menu.webview.url,'url','placeholder="https://your-business.com/menu" dir="ltr"')}${button('save-menu-url','Use this menu link','',true)}<p class="br-note">The website controls its own language. Embedding and reachability are not guaranteed by saving a URL.</p>`;
    if (menu.approach === 'pdf') content = `<label class="jf-upload">${menu.pdf.uploaded ? 'Replace PDF' : 'Upload your menu PDF'}<input type="file" id="jf-pdf-file" data-j-file="pdf" accept="application/pdf"><small>PDF upload only · up to 20 MB · no automatic translation</small></label>${menu.pdf.uploaded ? `<p class="jf-positive">${esc(menu.pdf.name)} is loaded in the actual Menu preview.</p>` : ''}<p class="br-note">A failed replacement leaves the last valid PDF intact. The same file is shared across app languages.</p>`;
    if (menu.approach === 'manual') content = `<div class="jf-menu-items">${menu.manual.categories.map(category => `<h3>${esc(category.name)}</h3>${category.items.map(item => `<div class="jf-destination"><span>${esc(item.name)} <small>${esc(item.price)}</small></span>${button('remove-item','Remove',`data-category="${category.id}" data-item="${item.id}"`)}</div>`).join('')}`).join('')}</div>
      <h2 class="jf-section-heading">Add an item</h2>${input('category','Category',ui.category,'text','placeholder="Breakfast"')}${input('item','Item name',ui.item)}${input('price','Price (optional)',ui.price,'text','placeholder="$12"')}${button('add-item','Add item','',true)}<p class="br-note">This is the existing manual-menu data and renderer. Images, descriptions and deeper controls remain available through Customize.</p>`;
    return `<p class="jf-fixed">Approach: ${menu.approach === 'webview' ? 'Website' : menu.approach === 'pdf' ? 'Uploaded PDF' : 'Manual menu'} ${button('menu-change','Change approach')}</p>${content}`;
  }
  function orderTask() {
    if (!s.order.kind) return `<p class="jf-fixed">Choose how Members order online. You can change it later.</p>${cards([['website','Ordering website','Members follow your existing website link.'],['native','In-app with Deliverect','Members order inside your app.']], [], 'method')}`;
    if (s.order.kind === 'website') return linkUI();
    return `<p class="jf-warning">Demonstration connection only. No credentials or real provider requests.</p>
      <ol class="jf-connect-steps"><li>Choose the demonstration business/location.</li><li>Connect and verify the menu.</li><li>Return here with the result.</li></ol>
      <label class="jf-field">Location<select id="jf-provider-location" data-j-field="provider-location"><option value="">Choose a location</option><option value="velvet-main" ${s.order.location === 'velvet-main' ? 'selected' : ''}>Velvet Bistro · Main branch (sample)</option></select></label>
      ${s.order.connected ? '<p class="jf-positive">Connected — simulated verification, not a live integration.</p>' : `<div class="br-actions">${button('connect-native','Connect demonstration menu',s.order.location ? '' : 'disabled',true)}${button('connection-fail','Simulate failure')}${button('connection-cancel','Cancel connection')}</div>`}
      ${s.order.failure ? `<p class="jf-warning">${esc(s.order.failure)}</p>` : ''}
      <p class="br-note">Cancel/failure never means connected. No previous orders or no eligible Gifts are legitimate Member states, not merchant setup failures.</p>`;
  }
  // Translation (Gal, 2026-11-18): the "one by one" version from the translation study (v2, first build, task step).
  // One text at a time, grouped by page, with a count of what's left per language. The phone jumps to the screen and
  // outlines the text. "All in a table" keeps the grouped list. No automatic translation in this phase.
  const nativeName = code => LANGUAGE_CATALOG.find(language => language.code === code)?.native || localeName(code);
  const plainText = value => String(value || '').replace(/<[^>]*>/g, '').trim();
  // Texts follow the merchant's screens: tabs first (Home, Rewards…), then More pages, in each screen's own order.
  function trFields() {
    const order = [...model.navigation().tabs, ...model.screens().map(screen => screen.key)];
    const rank = page => { const i = order.indexOf(page); return i < 0 ? 99 : i; };
    return model.fields().map((field, i) => [field, i]).sort((a, b) => rank(a[0].page) - rank(b[0].page) || a[1] - b[1]).map(([field]) => field);
  }
  function translationTargets() { return [...(model.missingMain().length ? [model.main()] : []), ...languages().filter(code => code !== model.main())]; }
  function trStatus(key, lang) {
    if (model.text(key, lang).trim()) return 'done';
    return s.keptMain?.[lang]?.includes(key) ? 'kept' : 'todo';
  }
  function trCounts(fields, lang) { const handled = fields.filter(field => trStatus(field.key, lang) !== 'todo').length; return { handled, total: fields.length }; }
  function trCurrent(fields) {
    const lang = ui.translationLocale;
    ui.trIndex ??= {};
    let index = ui.trIndex[lang];
    if (index == null || index >= fields.length) index = Math.max(0, fields.findIndex(field => trStatus(field.key, lang) === 'todo'));
    ui.trIndex[lang] = index;
    return index;
  }
  function trAdvance(fields) {
    const lang = ui.translationLocale, from = ui.trIndex[lang] ?? 0;
    const order = [...fields.keys()].slice(from + 1).concat([...fields.keys()].slice(0, from + 1));
    const next = order.find(i => trStatus(fields[i].key, lang) === 'todo');
    ui.trIndex[lang] = next ?? Math.min(from + 1, fields.length - 1);
    ui.languageFocus = 'jf-tr-input';
  }
  function translationTask() {
    const targets = translationTargets();
    ui.translationLocale ||= targets[0];
    if (!targets.includes(ui.translationLocale)) ui.translationLocale = targets[0];
    const lang = ui.translationLocale, main = model.main();
    const fields = trFields();
    const mode = ui.trMode || 'one';
    const tabs = `<div class="jf-tr-tabs" role="tablist" aria-label="Languages to review">${targets.map(code => { const { handled, total } = trCounts(fields, code); return `<button type="button" role="tab" id="jf-tr-tab-${code}" data-j-action="tr-lang" data-value="${code}" aria-selected="${code === lang}" dir="auto"><span><b>${esc(nativeName(code))}</b><small>${handled} of ${total}</small></span><i style="--p:${total ? Math.round(handled / total * 100) : 0}%"></i></button>`; }).join('')}</div>`;
    const toggle = `<div class="jf-tr-mode" role="group" aria-label="View">${button('tr-mode', 'One by one', `data-value="one" aria-pressed="${mode === 'one'}"`)}${button('tr-mode', 'All in a table', `data-value="table" aria-pressed="${mode === 'table'}"`)}</div>`;
    const counts = trCounts(fields, lang);
    const remaining = counts.total - counts.handled;
    const allHandled = remaining === 0;
    const mainMissing = model.missingMain().length > 0;
    const finish = `<div class="jf-tr-finish">${remaining && lang !== main ? `<p>Not translating everything now? ${button('tr-keep-all', `Keep ${esc(localeName(main))} for the ${remaining} remaining ${esc(nativeName(lang))} ${remaining === 1 ? 'text' : 'texts'}`, 'id="jf-tr-keep-all"')}</p>` : ''}
      ${allHandled ? button('accept-translations', `Done · ${nextTaskAfter('translation') ? `next: ${esc(nextTaskAfter('translation').label)}` : 'review your app'}`, mainMissing ? 'disabled title="Write the missing main-language texts first."' : '', true) : button('tr-later', `Finish later · ${remaining} left`)}</div>`;
    if (!fields.length) return `${tabs}<p class="jf-fixed">There’s no text of yours to translate yet.</p>${finish}`;
    if (mode === 'table') {
      const grouped = Object.groupBy(fields, field => field.page);
      return `${toggle}${tabs}
        <div class="jf-translation-fields">${Object.entries(grouped).map(([page, list]) => `<h2 class="jf-section-heading">${esc(model.label(page))}</h2>${list.map(field => `<label class="jf-field"><span>${esc(field.label)}</span><small>${esc(plainText(field.source))}</small><textarea rows="2" dir="auto" data-j-translation="${esc(field.key)}" data-j-page="${page}" id="jf-translate-${encodeURIComponent(field.key)}" placeholder="Shows ${esc(localeName(main))} until translated">${esc(model.text(field.key, lang))}</textarea></label>`).join('')}`).join('')}</div>${finish}`;
    }
    const index = trCurrent(fields);
    const field = fields[index];
    const status = trStatus(field.key, lang);
    const chip = { done: '<span class="jf-tr-chip done">Translated</span>', kept: `<span class="jf-tr-chip kept">Kept in ${esc(localeName(main))}</span>`, todo: '<span class="jf-tr-chip todo">Not translated</span>' }[status];
    const pages = Object.entries(Object.groupBy(fields.map((item, i) => ({ ...item, i })), item => item.page));
    return `${toggle}${tabs}
      <section class="jf-tr-card" aria-labelledby="jf-tr-crumb">
        <header class="jf-tr-head"><p id="jf-tr-crumb">${esc(model.label(field.page))} <span aria-hidden="true">›</span> <b>${esc(field.label)}</b></p><span>Text ${index + 1} of ${fields.length}</span></header>
        <div class="jf-tr-source"><p><span class="jf-tr-code">${esc(main.toUpperCase())}</span><b>${esc(localeName(main))}</b> · main</p><p class="jf-tr-source-text" dir="auto">${esc(plainText(field.source))}</p></div>
        <div class="jf-tr-target"><p><span class="jf-tr-code">${esc(lang.toUpperCase())}</span><label for="jf-tr-input"><b>${esc(nativeName(lang))}</b></label>${chip}</p>
          <textarea id="jf-tr-input" rows="3" dir="auto" data-j-translation="${esc(field.key)}" data-j-page="${field.page}" placeholder="Type the ${esc(localeName(lang))} text">${esc(model.text(field.key, lang))}</textarea></div>
        <div class="jf-tr-actions">${button('tr-next', 'Save &amp; next →', model.text(field.key, lang).trim() ? '' : 'disabled', true)}${lang !== main ? button('tr-keep', `Keep ${esc(localeName(main))} for now`) : ''}${button('tr-skip', 'Skip for now')}</div>
      </section>
      <section class="jf-tr-progress" aria-label="Your progress in ${esc(nativeName(lang))}">
        <p class="jf-tr-progress-head"><b>Your progress in ${esc(nativeName(lang))}</b><span>${counts.handled} of ${counts.total}</span></p>
        ${pages.map(([page, list]) => `<div class="jf-tr-row"><span>${esc(model.label(page))}</span><span class="jf-tr-dots">${list.map(item => `<button type="button" class="jf-tr-dot ${trStatus(item.key, lang)} ${item.i === index ? 'current' : ''}" data-j-action="tr-go" data-value="${item.i}" aria-label="${esc(item.label)}: ${trStatus(item.key, lang) === 'done' ? 'translated' : trStatus(item.key, lang) === 'kept' ? 'kept in ' + esc(localeName(main)) : 'to do'}"></button>`).join('')}</span><small>${list.filter(item => trStatus(item.key, lang) !== 'todo').length}/${list.length}</small></div>`).join('')}
        <p class="jf-tr-legend"><span class="done">Translated</span><span class="kept">Kept in ${esc(localeName(main))}</span><span class="todo">To do</span></p>
      </section>
      ${finish}
      <p class="br-note">Hub content, provider menus and text inside PDFs or images aren’t translated here.</p>`;
  }
  // Translation: keep the phone on the text being translated, outlined.
  function syncTranslationPhone() {
    if (ui.stage !== 'task' || ui.task !== 'translation' || (ui.trMode || 'one') !== 'one') return;
    const field = trFields()[ui.trIndex?.[ui.translationLocale] ?? 0];
    if (!field) return;
    if (document.querySelector('.app-page.active')?.dataset.page !== field.page) model.show(field.page === 'custom' ? 'more' : field.page);
    document.querySelectorAll('.jf-phone-editing').forEach(el => el.classList.remove('jf-phone-editing'));
    const selector = field.input?.dataset.bindText;
    if (selector) phoneTargets(selector).forEach(el => el.classList.add('jf-phone-editing'));
  }
  // Screens open in order (Gal, Nov 29): a screen is reachable once every screen above it is through, meaning done, or
  // gone through to its end (e.g. Online ordering saved for later, which is never "done" until it's connected).
  const through = task => task.done || (ui.passed || []).includes(task.key);
  const reachable = (tasks, i) => through(tasks[i]) || tasks.slice(0, i).every(through);
  function nextTaskAfter(key) {
    const tasks = model.tasks();
    const index = tasks.findIndex(item => item.key === key);
    const open = item => !through(item) && item.key !== key;
    return tasks.slice(index + 1).find(open) || tasks.find(open);
  }
  // A guided screen is finished (its last question, "Looks good as is", the walk's last Next): confirm it, say so in a
  // toast, and go straight to the next screen. No summary card in between (Gal, Nov 29).
  function finishTask(key) {
    ui.passed = [...new Set([...(ui.passed || []), key])];
    const valid = model.valid(key);
    if (valid) model.confirm(key);
    ctx.showToast?.(key === 'order' && !valid ? 'Online ordering is saved for later. Your draft keeps a sample Order screen.' : `${model.tasks().find(item => item.key === key)?.label || model.label(key)} done`, { variant: 'success' });
    // Menu opened from its More page goes back to More (Gal, Dec 1).
    if (ui.parentTask && key === ui.task) {
      const parent = ui.parentTask;
      ui.parentTask = null; ui.languageFocus = titleFor(parent);
      const back = () => openTask(parent);
      ui.deep ? morph(back) : back();
      return;
    }
    if (ui.full) { render(); return; }
    const next = nextTaskAfter(key);
    ui.languageFocus = next ? titleFor(next.key) : null;
    const go = () => next ? openTask(next.key) : setStage('review');
    ui.deep ? morph(go) : go();
  }
  // One left panel after the wizard (Celia huddle + Gal, 2026-11-18): no header stepper and no step counters. Setup (the
  // wizard answers) on top, then only the merchant's screens, then Review. Only the current screen opens, with one
  // intro line, a "Now" line saying exactly what to do, its to-dos and one Done button.
  const SCREEN_INTRO = {
    branding: 'Check how your brand looks in the app.', home: 'The first screen Members see.',
    rewards: 'Points, Gifts and Deals. The content comes from Hub.', locations: 'Your branches. The details come from Hub.',
    menu: 'Show Members your menu.', more: 'Extra pages, all in one place.', order: 'How Members order online.',
    qr: 'The code Members show at the counter.', about: 'Tell Members your story.', story: 'Tell Members how it all started.', contact: 'How Members reach you.',
    translation: 'Your screens, one at a time. An empty box keeps your main language.', languages: 'Choose your app languages.',
    gifts: 'Each Member’s Gifts, from Hub, and which tabs they see.', 'point-shop': 'Rewards Members buy with points, from Hub.',
    'share-credit': 'Members send credit to a friend.', referral: 'Members invite friends. Both get a Gift from Hub.',
    account: 'The Member’s details and settings.',
  };
  // Pages whose content comes from Hub or the ordering connection (Gal, Dec 8: any More page can be a tab). As a tab
  // they're a guided step with nothing to fill in: the phone opens the page, the card says where it comes from, then Done.
  // My Gifts, Point Shop, Share Credit and Refer a Friend have their own list step now (guided/hub-list.js, Gal, Dec 2).
  // Activity (was My Orders, Dec 10) can't be a tab: it opens from My account and More only.
  const HUB_STEPS = [];
  function currentScreen() {
    if (ui.stage === 'review') return 'review';
    if (ui.stage === 'task') return ui.task;
    if (ui.stage === 'editor' && ui.deep) return ui.returnTask;
    return null;
  }
  function blocker(key) {
    if (key === 'branding') return !s.logo ? 'Add a logo or use your initials.' : !s.color ? 'Choose an app color.' : '';
    if (['languages', 'navigation'].includes(key)) return '';
    return model.valid(key) ? '' : model.reason(key);
  }
  // Setup answers (Gal from Celia's P4, Nov 30). Setup › Edit used to replay the whole setup; now the middle column lists
  // every answer and one click opens that question beside it (third column), with the app live on the phone.
  const SETUP_ROWS = [
    { key: 'business', title: 'Business details', help: 'We filled these in from Hub.', page: 'home', ui: () => businessUI(),
      sum: () => esc([s.business.name.trim() || 'No name yet', BUSINESS_TYPES.find(([value]) => value === s.business.type)?.[1]].filter(Boolean).join(' · ')) },
    { key: 'language', title: 'App languages', help: 'The languages your Members can use. The primary one is used when a translation is missing.', ui: () => wizardLanguageUI(),
      sum: () => esc(languages().map(code => code === s.main && languages().length > 1 ? `${localeName(code)} (primary)` : localeName(code)).join(' · ')) },
    { key: 'logo', title: 'Logo and color', help: 'Use your initials or upload a logo. Your app color is on buttons and highlights.', page: 'home', ui: () => brandUI(),
      sum: () => { const color = getComputedStyle(document.body).getPropertyValue('--p-accent').trim(); return `${document.querySelector('.brand-mark.has-logo') ? 'Your logo' : `Initials ${esc(initialsOf(s.business.name))}`} · <i class="jf-su-swatch" style="background:${esc(color)}"></i>${esc(color.toUpperCase())}`; } },
    { key: 'offering', title: 'Online ordering', help: 'Whether Members can order through your app, alongside rewards.', page: 'home', ui: () => `${offeringUI()}${s.order.offered ? '<p class="br-note">How Members order (in the app or on your website) is on the <button type="button" class="jf-qlink" data-j-action="task" data-value="order">Online ordering screen</button>.</p>' : ''}`,
      warn: 'Changing this adds or removes the Order tab and changes the sections on your Home.',
      sum: () => s.order.offered ? `Yes · ${{ native: 'in the app', website: 'on your ordering website' }[s.order.kind] || 'how is decided later'}` : 'No, rewards only' },
    { key: 'home', title: 'Home', help: 'What Members see first. It sets the sections your Home starts with.', page: 'home', ui: () => homeDetails(),
      warn: 'Picking another one replaces the sections on your Home. Your other screens stay as they are.',
      sum: () => s.homeTemplate ? esc(homeTemplate(s.homeTemplate).title) : 'Custom Home' },
    { key: 'navigation', title: 'Menu bar', help: 'Your menu bar holds 5 pages. Home and Rewards (and Order, if you offer it) are always there.', ui: () => navigationUI(),
      sum: () => esc(model.navigation().tabs.map(model.tabLabel).join(' · ')) },
  ];
  const setupBack = () => model.tasks().find(task => task.key === ui.returnTask) || model.tasks().find(task => task.key === 'home');
  function setupCard() {
    const back = setupBack();
    const row = r => {
      const open = ui.setupOpen === r.key;
      return `<li><button type="button" class="jf-su-row ${open ? 'is-open' : ''}" id="jf-su-${r.key}" data-j-action="su-open" data-value="${r.key}" ${open ? 'aria-current="true"' : ''}>
        <span class="jf-su-ok" aria-hidden="true">${LC_ICON.check}</span><span class="jf-su-text"><b>${esc(r.title)}</b><small>${open ? 'Change it on the right' : r.sum()}</small></span><span class="jf-wk-chev" aria-hidden="true">›</span></button></li>`;
    };
    return `<div class="jf-qcard jf-lc jf-su"><div class="jf-lc-body">
        <div class="jf-qhead"><span>Setup</span></div>
        <h2 class="jf-qtitle" id="jf-q-title" tabindex="-1">Your setup answers</h2>
        <p class="jf-qwhy">These answers built your app. Change one and only that part of your app changes.</p>
        <ul class="jf-su-list" aria-labelledby="jf-q-title">${SETUP_ROWS.map(row).join('')}</ul></div>
      <div class="jf-lc-foot"><span></span>${button('su-close', `Back to ${esc(back?.label || 'your app')}`, 'id="jf-su-back"')}</div></div>`;
  }
  const setupFields = r => `<div class="jf-su-panel" data-su="${r.key}">${r.warn ? `<p class="jf-su-warn" role="note"><span aria-hidden="true">!</span>${esc(r.warn)}</p>` : ''}<p class="jf-su-help">${esc(r.help)}</p>${r.ui()}</div>`;
  function openSetup() {
    dropPreview(); closeWebPanel(); window.closeL4Panel?.(); window.closeL3Panel?.();
    ui.setupView = true; ui.setupOpen = null; ui.languageFocus = 'jf-q-title';
  }
  function openSetupPanel(key) {
    const r = SETUP_ROWS.find(row => row.key === key);
    if (!r) return;
    ui.setupOpen = key; ui.languageMessage = ''; ui.primaryHint = false;
    if (r.page) model.show(r.page);
    const back = () => { if (ui.setupOpen === key) ui.setupOpen = null; ui.languageFocus = `jf-su-${key}`; render(); };
    openSectionPanel({ key: `setup:${key}`, name: r.title, noun: 'Your setup', mode: 'edit', panel: { open: () => null, fields: () => setupFields(r) }, onDone: back, onClose: back });
  }
  // The question's answers change with each click; the panel's fields follow (focus and caret are restored by render).
  function syncSetupPanel() {
    const r = ui.setupView && SETUP_ROWS.find(row => row.key === ui.setupOpen), host = document.getElementById('jf-sp-fields');
    if (!r || !host || currentPanel()?.key !== `setup:${r.key}`) return;
    const html = setupFields(r);
    if (host.innerHTML !== html && host._last !== html) { host.innerHTML = html; host._last = html; }
  }
  function editorSidebar(tasks) {
    const tabs = model.navigation().tabs;
    const current = ui.setupView ? (ui.setupOpen === 'navigation' ? 'navigation' : 'setup') : currentScreen();
    const row = (key, label, action = 'task') => {
      const icon = key === 'navigation' ? PILL_BAR : navIcon(key);
      const badge = key === 'settings' ? window.getSubmissionBadge?.() : null;
      const badgeHtml = badge ? `<span class="jf-side-badge${badge.tone === 'in-review' ? ' in-review' : ''}" data-j-settings-badge>${esc(badge.text)}</span>` : '';
      return `<button type="button" class="jf-side-row" data-j-action="${action}" data-value="${esc(key)}" aria-label="${esc(label)}" title="${esc(label)}" ${current === key ? 'aria-current="page"' : ''}>${icon}<span class="jf-side-name">${esc(label)}</span>${badgeHtml}</button>`;
    };
    const tab = key => {
      const name = model.tabLabel(key), text = esc(name), id = esc(key);
      return `<div class="jf-rail-tab" data-rail-tab="${id}">
        <button type="button" class="jf-tab-grip" id="jf-grip-${id}" aria-label="Reorder ${text}" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown" title="Drag to reorder, or use Alt and an arrow key">${LC_ICON.grip}</button>
        ${row(key, name)}
        <button type="button" class="jf-tab-rename" id="jf-rename-${id}" data-j-action="rename-tab" data-value="${id}" aria-label="Rename ${text}" title="Rename ${text}">${lcIcon('<path d="m4 12 10-10 4 4-10 10-5 1zM12 4l4 4"/>')}</button>
      </div>`;
    };
    return `<div class="jf-editor-group">
        ${row('setup', 'Setup', 'edit-answers')}
        ${row('branding', 'Branding')}
        ${row('navigation', 'Menu bar', 'edit-menu-bar')}
      </div>
      <nav class="jf-editor-group" aria-label="Screens">
        ${tabs.map(tab).join('')}
      </nav>
      <div class="jf-editor-group">
        ${tabs.includes('account') ? '' : row('account', 'My account')}
        ${row('pages', 'Custom pages')}
        ${tasks.filter(t => t.key === 'translation').map(t => row(t.key, t.label)).join('')}
      </div>
      <div class="jf-side-foot">${row('settings', 'Settings', 'editor-settings')}${s.origin === 'existing' ? '' : row('review', 'Review & submit', 'review')}</div>`;
  }
  function editTabName(button, key) {
    const row = button.closest('[data-rail-tab]');
    const current = model.tabLabel(key);
    const input = document.createElement('input');
    input.className = 'jf-tab-name';
    input.value = current;
    input.maxLength = key === 'more' ? 12 : 24;
    input.setAttribute('aria-label', `Rename ${current}`);
    input.autocomplete = 'off';
    row.append(input);
    input.focus();
    input.select();
    input.addEventListener('blur', () => {
      if (!input.isConnected) return;
      const name = input.value.trim();
      input.remove();
      if (name && name !== current) {
        const adapter = listAdapter(key);
        if (adapter?.rename) adapter.rename(name);
        else model.renameTab(key, name);
        if (ui.returnTask === key && currentPanel()?.key === 'screen-name') {
          const field = document.querySelector('#jf-rw-name, #jf-ml-screen');
          if (field) field.value = name;
        }
      }
    }, { once: true });
  }
  function moveRailTab(key, to) {
    const { tabs } = model.navigation();
    if (to < 0 || to >= tabs.length || tabs[to] === key) return;
    ui.languageFocus = `jf-grip-${key}`;
    model.moveTab(key, to);
    announceList(`${model.tabLabel(key)} moved to position ${to + 1} of ${tabs.length}.`);
  }
  function sidebar() {
    const tasks = model.tasks();
    if (ui.full) return editorSidebar(tasks);
    const current = currentScreen();
    const reviewing = current === 'review';
    const allDone = tasks.every(item => item.done);
    const item = (task, i) => {
      const on = task.key === current && !ui.setupView;
      // No numbers in the screens list (Gal, Nov 30): a tick when done, an empty ring otherwise (filled when current).
      const mark = task.done ? '✓' : '';
      if (!on && !reachable(tasks, i)) return `<li class="jf-side-item is-locked" style="view-transition-name: jf-step-${task.key}" title="Finish the screens above first"><button type="button" class="jf-side-row" disabled><span class="jf-side-mark" aria-hidden="true">${mark}</span><span class="jf-side-name">${esc(task.label)}</span><span class="visually-hidden">, available after the screens above</span></button></li>`;
      const head = `<button type="button" class="jf-side-row" data-j-action="task" data-value="${task.key}" title="${esc(task.label)}" ${on ? 'aria-current="step"' : ''}><span class="jf-side-mark" aria-hidden="true">${mark}</span><span class="jf-side-name">${esc(task.label)}</span>${task.done ? '<span class="visually-hidden">, done</span>' : ''}</button>`;
      if (!on) return `<li class="jf-side-item ${task.done ? 'done' : ''}" style="view-transition-name: jf-step-${task.key}">${head}</li>`;
      return `<li class="jf-side-item current ${task.done ? 'done' : ''}" style="view-transition-name: jf-step-${task.key}">${head}${currentDetail(task.key)}</li>`;
    };
    return `<button type="button" class="jf-side-setup ${ui.setupView ? 'is-current' : ''}" data-j-action="edit-answers" ${ui.setupView ? 'aria-current="page"' : ''}><span class="jf-side-mark done" aria-hidden="true">✓</span><span class="jf-side-name">Setup<small>${ui.setupView ? 'Your answers →' : 'All answered'}</small></span>${ui.setupView ? '' : '<span class="jf-side-edit">Edit</span>'}</button>
      <p class="jf-side-label" id="jf-side-label">Check each screen</p>
      <ol class="jf-side-list" aria-labelledby="jf-side-label">${tasks.map(item).join('')}
        <li class="jf-side-item jf-side-review ${reviewing ? 'current' : ''} ${reviewing || tasks.every(through) ? '' : 'is-locked'}" style="view-transition-name: jf-step-review" ${reviewing || tasks.every(through) ? '' : 'title="Finish every screen first"'}><button type="button" class="jf-side-row" ${reviewing || tasks.every(through) ? 'data-j-action="review"' : 'disabled'} ${reviewing ? 'aria-current="step"' : ''}><span class="jf-side-mark" aria-hidden="true">★</span><span class="jf-side-name">Review &amp; submit</span></button>
          ${reviewing ? `<p class="jf-side-intro">${allDone ? 'Every screen is done. Check the whole app, then continue to submission.' : 'See every screen together. Finish the open screens before you submit.'}</p>` : ''}</li>
      </ol>
      <div class="jf-side-foot"><button type="button" class="jf-side-link" data-j-action="start-over">Start over</button></div>`;
  }
  function currentDetail(key) {
    const intro = SCREEN_INTRO[key] || (key.startsWith('cpage-') ? 'Your own page.' : '');
    // Guided screens: the checklist lives at the top of the second panel; the list only points to it.
    if (guidedStep()) return listAdapter(key) ? `<p class="jf-side-pointer">${esc(listStatus(key))} <span aria-hidden="true">→</span></p>` : QUESTION_SCREENS.includes(key) ? '<p class="jf-side-pointer">A few quick questions <span aria-hidden="true">→</span></p>' : `<p class="jf-side-pointer">Your checklist is next to this list <span aria-hidden="true">→</span></p>`;
    return intro ? `<div class="jf-side-detail"><p class="jf-side-intro">${intro}</p></div>` : '';
  }
  // Checklist card at the top of the second panel (Gal, 2026-11-19, Appcues-style): a clear title with progress, numbered
  // steps (done ones ticked, the current one says exactly what to click), and Done at the bottom. Collapsible.
  function checklistCard() {
    const key = ui.returnTask;
    if (key === 'branding' && model.valid('branding')) {
      const uploaded = !!document.querySelector('.app-page[data-page="home"] .brand-mark.has-logo');
      return `<div class="jf-cl-title"><b id="jf-cl-title">Review your branding</b><small>${uploaded ? 'Your logo' : `Your initials (${esc(initialsOf(s.business.name))})`} and app color are in place. Change them below if you like.</small></div>
        <button type="button" class="br-button br-primary jf-side-done" data-j-action="brand-reviewed">Looks good — continue to Home</button>`;
    }
    const todos = coachItems(key);
    const next = nextItem();
    const following = nextTaskAfter(key);
    const stop = blocker(key);
    const counted = todos.filter(entry => !entry.optional);
    const done = counted.filter(entry => itemDone(key, entry)).length;
    const pct = counted.length ? Math.round(done / counted.length * 100) : 100;
    const label = esc(model.tasks().find(item => item.key === key)?.label || model.label(key));
    const collapsed = !!ui.clCollapsed;
    const editing = document.body.classList.contains('l3-open');
    const step = (entry, i) => {
      // While a panel is open, the step being edited stays highlighted; otherwise the next open step is.
      const isDone = itemDone(key, entry), active = editing && ui.editingItem && todos.some(item => item.id === ui.editingItem) ? entry.id === ui.editingItem : !!next && entry.id === next.id;
      const hint = active ? (editing ? 'Make your changes in the open panel, then close it with ‹.' : (entry.now || `Click “${entry.label || entry.text}” below.`)) : '';
      return `<li class="${isDone ? 'done' : ''} ${active ? 'active' : ''} ${entry.optional ? 'optional' : ''}"><button type="button" data-j-action="coach" data-value="${esc(entry.id)}">
        <span class="jf-cl-mark" aria-hidden="true">${isDone ? '✓' : i + 1}</span>
        <span class="jf-cl-text"><b>${esc(entry.text)}${entry.optional ? ' <small>Optional</small>' : ''}</b>${hint ? `<small>${hint}</small>` : ''}</span>
        ${isDone ? '<span class="visually-hidden">, done</span>' : '<span class="jf-cl-go" aria-hidden="true">›</span>'}</button></li>`;
    };
    // Calm card (Gal, 2026-11-26: the purple version was "too much"): progress shown once (count + thin bar), no ring.
    return `<div class="jf-cl-head">
        <div class="jf-cl-title"><b id="jf-cl-title">Set up ${label}</b><small>${counted.length && done === counted.length ? 'All done. Choose Done to move on.' : esc(SCREEN_INTRO[key] || 'Check each step, then choose Done.')}</small></div>
        ${counted.length ? `<span class="jf-cl-count" aria-label="${done} of ${counted.length} steps done">${done} of ${counted.length}</span>` : ''}
        <button type="button" class="jf-cl-help" data-j-action="page-guide" aria-label="Show me around this page" title="Show me around this page">?</button>
        <button type="button" class="jf-cl-toggle" id="jf-cl-toggle" data-j-action="cl-toggle" aria-expanded="${!collapsed}" aria-controls="jf-cl-body" aria-label="${collapsed ? 'Show checklist' : 'Hide checklist'}"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${collapsed ? 'm4 6 4 4 4-4' : 'm4 10 4-4 4 4'}"/></svg></button>
      </div>
      <div class="jf-cl-bar" aria-hidden="true"><i style="width:${pct}%"></i></div>
      <div id="jf-cl-body" ${collapsed ? 'hidden' : ''}>
        ${todos.length ? `<ol class="jf-cl-steps" aria-labelledby="jf-cl-title">${todos.map(step).join('')}</ol>` : ''}
        ${stop ? `<p class="jf-cl-stop">To finish: ${esc(stop)}</p>` : ''}
      </div>
      <button type="button" class="br-button br-primary jf-side-done" data-j-action="confirm-task" ${stop ? 'disabled' : ''}>Done · ${following ? `next: ${esc(following.label)}` : 'review your app'}</button>`;
  }


  // ---------- Guided questions (Gal, 2026-11-26; mock-up editor-entry-2026-11-26) ----------
  // Each guided screen is a few quick questions in the second panel. Every answer drives Vision's real controls, so the
  // live phone changes at once. "More settings" opens Vision's real third (and fourth) panel beside the card, and closing
  // it returns to the same question. Screens without questions yet keep the checklist card.
  // Branding left this list on Dec 1 (Gal): it is a list screen now, like Home (brandAdapter below).
  const QUESTION_SCREENS = ['order', 'locations', 'qr'];
  ui.q = ui.q || {};
  const qIndex = key => ui.q[key] ?? 0;
  // Vision disables a theme when the app color fails contrast on it (brandingThemes.js); say what would fix it. The option
  // stays focusable (aria-disabled), so keyboard and screen-reader users hear the reason too; clicking it does nothing.
  const THEME_LOCK = { light: 'Needs a darker app color', soft: 'Needs a darker app color', dark: 'Needs a lighter app color' };
  const qOpt = (action, value, icon, title, sub, on, attrs = '') => `<button type="button" class="jf-qopt" data-j-action="${action}" data-value="${esc(value)}" aria-pressed="${!!on}" ${attrs}><span class="jf-qopt-ic" aria-hidden="true">${icon}</span><span><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span><span class="jf-qopt-r" aria-hidden="true"></span></button>`;
  const openVisionPanel = drill => {
    // Same path as clicking the row in Vision's own list (the list is hidden while questions show).
    const name = document.querySelector(`.workspace > .config-column .w-name[data-drill="${drill}"]`);
    if (name) name.click();
  };
  function brandingQuestions() {
    const uploaded = !!document.querySelector('.app-page[data-page="home"] .brand-mark.has-logo');
    const titleFont = document.getElementById('brand-title-family')?.value || '';
    const font = FONT_STYLES.find(([, , family]) => family === titleFont)?.[0] || (titleFont ? '' : 'default');
    // A font the merchant uploaded (Vision names it ComoCustomFont_N and lists it first in the font panel, active).
    const titleStack = document.body.style.getPropertyValue('--p-font-title') || '';
    const customFont = /ComoCustomFont_/.test(titleStack) ? { stack: titleStack, name: ui.customFontName || 'Uploaded font' } : null;
    const cardShape = document.getElementById('brand-card-shape')?.value, buttonShape = document.getElementById('brand-button-shape')?.value;
    const shape = cardShape === buttonShape ? cardShape : '';
    const theme = document.querySelector('[data-brand-theme][data-active="true"]')?.dataset.brandTheme || '';
    const bgMode = document.getElementById('appbg-mode-value')?.value || 'solid';
    const splashCustom = !document.getElementById('launch-upload-result')?.hidden;
    const layout = s.homeLayout === 'brand' ? 'brand' : 'classic';
    return [
      { id: 'logo', label: 'Logo', title: 'Happy with your logo?', why: 'It sits at the top of every screen and on your opening screen.', more: 'brand-logo',
        hl: '.app-page.active .app-top-header .brand-mark, .app-page.active .app-top-header .brand-text',
        body: `<div class="jf-qopts">${qOpt('initials', 'initials', esc(initialsOf(s.business.name)), 'Keep my initials', 'On your app color', !uploaded)}
          <label class="jf-qopt jf-qopt-upload" aria-pressed="${uploaded}"><span class="jf-qopt-ic" aria-hidden="true">↑</span><span><b>${uploaded ? 'Your logo is in the app' : 'Upload my logo'}</b><small>PNG, JPG, WebP or SVG · we’ll suggest colors from it</small></span><span class="jf-qopt-r" aria-hidden="true"></span><input type="file" id="jf-q-logo" data-j-file="logo" accept="image/png,image/jpeg,image/webp,image/svg+xml"></label></div>`,
        summary: uploaded ? 'Your logo' : `Initials (${esc(initialsOf(s.business.name))})` },
      { id: 'font', label: 'Font', title: 'Which font feels like you?', why: 'Used for titles like your business name and “Welcome back!”.', more: 'brand-fonts',
        hl: '.app-page.active .app-top-header .brand-text, .app-page.active .greet-row',
        // "Upload my font" runs Vision's own flow: file picker (WOFF2, OTF, TTF), then the licence consent modal (Gal, Nov 29).
        body: `<div class="jf-qopts jf-qopts-2">${FONT_STYLES.map(([value, title, , stack]) => qOpt('brand-font', value, `<span style="font-family:${esc(stack)}">Aa</span>`, title, '', !customFont && font === value, `id="jf-font-${value}"`)).join('')}
          ${qOpt('q-font-upload', 'upload', customFont ? `<span style="font-family:${esc(customFont.stack)}">Aa</span>` : '↑', customFont ? `Your font: ${esc(customFont.name)}` : 'Upload my font', customFont ? 'Uploaded · pick it again to replace it' : 'WOFF2, OTF or TTF · up to 5 MB · you confirm you hold the licence', !!customFont, 'id="jf-font-upload" style="grid-column: 1 / -1"')}</div>`,
        summary: customFont ? `Your font (${esc(customFont.name)})` : FONT_STYLES.find(([value]) => value === font)?.[1] || 'Custom' },
      // Colors (Celia, Dec 1): brand color and theme; Vision's cards, bars, text and icon colors sit open right under it. The
      // background is its own row (Gal, Dec 1: in one long panel it was confusing), using only the background part of that panel.
      { id: 'colors', label: 'Colors', title: 'Happy with your colors?', why: 'Your brand color is on buttons and highlights. The theme sets your cards and bars.', more: 'brand-colours',
        hl: '.app-page.active .loyalty-card, .app-page.active .jf-hub-widget, #bottom-nav',
        body: `<p class="jf-field-label">Your brand color</p>${colorUI()}<p class="jf-field-label">Theme</p><div class="jf-qopts jf-qopts-3">${[['light', '☀', 'Light'], ['soft', '◐', 'Soft tint'], ['dark', '☾', 'Dark']].map(([value, icon, title]) => { const off = !!document.querySelector(`[data-brand-theme="${value}"]`)?.disabled; return qOpt('brand-theme', value, icon, title, off ? THEME_LOCK[value] : '', theme === value && !off, `id="jf-theme-${value}" ${off ? 'aria-disabled="true"' : ''}`); }).join('')}</div>`,
        summary: getComputedStyle(document.body).getPropertyValue('--p-accent').trim().toUpperCase() },
      { id: 'background', label: 'Background', title: 'And the background?', why: s.homeTemplate ? 'Your Home came with a look of its own. Keep it, or choose another.' : 'Choose what sits behind your screens.', more: 'brand-colours',
        hl: '',
        body: `<div class="jf-qopts jf-qopts-2">${s.homeTemplate ? qOpt('q-bg', 'home', '✦', 'Keep my Home’s look', 'Picked for your Home', !s.lookEdited) : ''}
          ${qOpt('q-bg', 'solid', '■', 'A solid color', 'Clean and simple', s.lookEdited && bgMode === 'solid')}
          ${qOpt('q-bg', 'gradient', '◧', 'A gradient', 'Two colors that blend', s.lookEdited && bgMode === 'gradient')}
          ${qOpt('q-bg', 'image', '▧', 'My own photo', 'Upload it below', bgMode === 'image')}</div>`,
        summary: bgMode === 'image' ? 'Your photo' : !s.lookEdited && s.homeTemplate ? 'From your Home' : bgMode === 'gradient' ? 'Gradient' : 'Solid color' },
      // Home layout (Gal and Celia, Dec 1; Celia's "Home screen layout"): Classic, or the brand header with the points on top.
      { id: 'layout', label: 'Home layout', title: 'How should your Home start?', why: 'Classic keeps a light header. The brand header puts Members’ points at the top, in your brand color.',
        hl: '#app-shell .app-page[data-page="home"] > .app-top-header',
        body: `<div class="jf-layout-opts">${[['classic', 'Classic', 'A light header. The points are a card you can move or remove.'], ['brand', 'Brand header', 'The points at the top, in your brand color. It folds as Members scroll.']].map(([value, title, sub]) => `<button type="button" class="jf-layout-opt" id="jf-layout-${value}" data-j-action="home-layout" data-value="${value}" aria-pressed="${layout === value}"><span class="jf-layout-pic is-${value}" aria-hidden="true"><i></i><b></b><b></b><b></b></span><b>${title}</b><small>${sub}</small></button>`).join('')}</div>`,
        summary: layout === 'brand' ? 'Brand header' : 'Classic' },
      ...(ui.full ? [{ id: 'header', label: 'App header & navigation', title: 'What should your app header show?',
        why: 'Choose your name and tagline at the top, then style the menu bar at the bottom.',
        hl: '.app-page.active .app-top-header, #bottom-nav', body: '', summary: 'Name, tagline and menu bar style' }] : []),
      { id: 'corners', label: 'Button & card style', title: 'Square, soft or round?', why: 'Controls how sharp or rounded cards and buttons look. Pick an icon look below.', more: 'brand-shapes',
        hl: '',
        body: `<div class="jf-qopts jf-qopts-3">${SHAPES.map(([value, title]) => qOpt('brand-shape', value, `<span class="jf-shape-pv" data-shape="${value}"><b></b></span>`, title, '', shape === value, `id="jf-shape-${value}"`)).join('')}</div>`,
        summary: SHAPES.find(([value]) => value === shape)?.[1] || 'Mixed' },
      { id: 'splash', label: 'Opening screen', title: 'Your opening screen', why: 'The first image Members see while your app loads.',
        hl: '',
        body: `${s.origin === 'existing' ? `<div class="jf-build-note"><span class="jf-build-pill">Needs new app build</span><p>Replacing a packaged opening screen won’t go live with <b>Update my app</b>. Your live app stays available while Como handles the store build. <button type="button" class="jf-build-link" data-j-action="open-store-submission">Open App submission</button></p></div>` : ''}<div class="jf-qopts">${qOpt('q-splash', 'default', esc(initialsOf(s.business.name)), 'My logo on my brand color', 'Recommended to start', !splashCustom)}
          ${qOpt('q-splash', 'upload', '▶', splashCustom ? 'Your own image or video' : 'Upload an image, GIF or video', 'Up to 10 MB', splashCustom)}</div>
          <button type="button" class="jf-qlink" data-j-action="q-splash" data-value="play">▶ Preview the app opening</button>`,
        summary: `${splashCustom ? 'Your own' : 'Logo on brand color'}${s.origin === 'existing' ? ' · Needs new app build' : ''}` },
    ];
  }
  // ---------- Branding as a list (Gal, Dec 1) ----------
  // The brand choices are the rows; "Walk me through it" asks the same questions one by one in the third column, with
  // Vision's real brand panel open under each (Celia, Dec 1: nothing folded). A row clicked from the list opens its question
  // with Vision's panel open below. Nothing is added, removed or reordered here.
  const BRAND_DRILL = { logo: 'brand-logo', font: 'brand-fonts', colors: 'brand-colours', background: 'brand-colours', header: 'brand-header', corners: 'brand-shapes', splash: 'brand-launch' };
  // Colors and Background share Vision's Colours panel; each question shows only its own part of it (Gal, Dec 1). The parts are
  // tagged once (from "App background" to "Cards and bars" is the background), and journey.css hides the other part.
  function tagColourParts(key) {
    const panel = document.querySelector('.cp-detail[data-detail="brand-colours"]');
    if (!panel) return;
    if (!panel.dataset.jfParts) {
      let part = 'clr';
      [...panel.children].forEach(el => {
        if (el.classList.contains('cp-detail-header')) return;
        const head = el.classList.contains('cp-subhead') ? el.textContent.trim() : '';
        if (head === 'App background') part = 'bg';
        else if (head === 'Cards and bars') part = 'clr';
        el.classList.add(part === 'bg' ? 'jf-part-bg' : 'jf-part-clr');
      });
      panel.dataset.jfParts = '1';
    }
    const show = key === 'background' ? 'bg' : 'clr';
    if (panel.dataset.jfShow !== show) panel.dataset.jfShow = show;
  }
  // Vision's controls that the question above already asks (brand color, themes, background type, corner sliders, the
  // upload buttons) are hidden under it, so nothing shows twice (Celia, Dec 1). journey.css hides .jf-dup under a question.
  function tagBrandDups() {
    const dup = el => el?.classList.add('jf-dup');
    const colours = document.querySelector('.cp-detail[data-detail="brand-colours"]'), accent = colours?.querySelector('.brand-accent-row');
    // Full keeps the editable hex field and its contrast fix, but "Any color" already opens the picker.
    accent?.classList.toggle('jf-dup', !ui.full);
    accent?.querySelectorAll('.brand-accent-edit, .brand-accent-input').forEach(el => el.classList.toggle('jf-dup', !!ui.full));
    if (accent?.previousElementSibling?.classList.contains('cp-subhead')) dup(accent.previousElementSibling);
    dup(colours?.querySelector('.branding-themes')); dup(colours?.querySelector('#appbg-mode'));
    const shapes = document.querySelector('.cp-detail[data-detail="brand-shapes"]');
    shapes?.querySelectorAll('.brand-shape-control').forEach(el => el.classList.toggle('jf-dup', !ui.full));
    const corners = shapes?.querySelector('.cp-subhead');
    if (corners?.textContent.trim() === 'Corners' || corners?.textContent.trim() === 'Button & card style') dup(corners);
    dup(document.getElementById('gf-logo-zone'));
    // Their "i" tips repeat the file types the question already lists.
    document.querySelectorAll('.cp-detail[data-detail="brand-logo"] .ms-info, .cp-detail[data-detail="brand-launch"] .ms-info').forEach(dup);
    dup(document.querySelector('.cp-detail[data-detail="brand-fonts"] .brand-custom-font'));
    ['launch-upload', 'launch-play', 'launch-reset'].forEach(id => dup(document.getElementById(id)));
  }
  function bindBrandExtras(key) {
    if (!ui.full) return;
    if (key === 'corners') {
      const controls = document.querySelectorAll('.cp-detail[data-detail="brand-shapes"] .brand-shape-control');
      const details = document.createElement('details');
      details.className = 'jf-shape-settings';
      details.innerHTML = '<summary>Set cards and buttons separately</summary>';
      details.open = document.getElementById('brand-card-shape').value !== document.getElementById('brand-button-shape').value;
      controls[0].before(details);
      details.append(...controls);
      return () => details.replaceWith(...controls);
    }
    const header = key === 'header';
    if (!header && key !== 'colors' && key !== 'background') return;
    const panel = document.querySelector(`.cp-detail[data-detail="${BRAND_DRILL[key]}"]`);
    // Borrow the whole body: floating-nav.js would inject another control if just its row left the body.
    const extra = document.querySelector(header ? '.branding-tune-section .cp-body' : '#branding-contrast-callout');
    if (!panel || !extra) return;
    const slot = document.createComment('Branding settings');
    extra.replaceWith(slot);
    panel.append(extra);
    return () => slot.replaceWith(extra);
  }
  function brandChip(id) {
    if (id === 'logo') {
      const mark = document.querySelector('.app-page[data-page="home"] .brand-mark.has-logo');
      const bg = mark?.style.backgroundImage || '';
      return bg && bg !== 'none' ? `<span class="jf-chip-logo" style="background-image:${esc(bg)}"></span>` : `<span class="jf-chip-ini">${esc(initialsOf(s.business.name))}</span>`;
    }
    if (id === 'font') return '<b class="jf-chip-font">Aa</b>';
    if (id === 'colors') return '<span class="jf-chip-sw"></span>';
    if (id === 'background') return '<span class="jf-chip-bg"></span>';
    if (id === 'layout') return `<span class="jf-chip-layout is-${s.homeLayout === 'brand' ? 'brand' : 'classic'}"><span></span></span>`;
    if (id === 'header') return '<svg width="24" height="28" viewBox="0 0 24 28" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="1" width="18" height="26" rx="4"/><path d="M3 8h18M3 21h18M7 24h2m2 0h2m2 0h2"/></svg>';
    if (id === 'corners') {
      const card = document.getElementById('brand-card-shape')?.value || '1';
      return `<span class="jf-shape-pv" data-shape="${esc(card)}"><b></b></span>`;
    }
    return '<span class="jf-chip-play">▶</span>';
  }
  function createBrandAdapter() {
    const item = key => brandingQuestions().find(q => q.id === key);
    return {
      screen: 'branding', home: 'home', noPins: true, noDim: true,
      noun: 'brand', statusLabel: 'Brand',
      title: 'This is your brand',
      intro: 'Members see your brand on every screen. Click one to change it, or let us walk you through it.',
      walkWhy: 'Answer each question on the right. Your phone shows the result.',
      itemNoun: ['choice', 'choices'], sortable: false,
      rows: () => brandingQuestions().map(q => ({ key: q.id, name: q.label, what: q.summary, pinned: true, editable: true, removable: false, locked: false, chip: brandChip(q.id) })),
      target: key => item(key)?.hl || '',
      reorder() {}, addable: () => [], lockNote: () => null, preview: () => null, clearPreview() {}, previewKey: () => null,
      commit: () => null, remove() {},
      panel: key => BRAND_DRILL[key] ? { open: () => { tagBrandDups(); tagColourParts(key); return document.querySelector(`.cp-detail[data-detail="${BRAND_DRILL[key]}"]`); }, fields: () => '', bind: () => bindBrandExtras(key) } : null,
      // Every brand question shows Vision's panel open beneath it, with no "More" fold (Celia, Dec 1).
      unfold: true,
      walk(key) {
        const q = item(key);
        return q && { kind: 'html', title: q.title, why: q.why, body: q.body, more: false };
      },
      valid: () => ({ ok: true }),
    };
  }
  // Uploading a logo, font or splash, or choosing "My own photo", used to open Vision's panel beside the question card.
  // On the Branding list that panel is already under the question: unfold it there instead.
  function brandOpen(drill) {
    if (activeList() !== 'branding') { openVisionPanel(drill); return; }
    const a = listAdapter('branding'), st = listState('branding');
    const key = st.step === 'q' ? walkKeys2(a)[st.qi] : st.open;
    if (key && BRAND_DRILL[key] === drill && currentPanel()?.key === key) {
      if (st.step === 'q' && st.fold) {
        st.fold = false;
        document.body.classList.remove('jf-sp-folded');
        const pq = document.querySelector('#jf-sp-fields .jf-wk-pq.is-walk');
        if (pq) pq.outerHTML = walkFields(a, key);
      }
      return;
    }
    const row = Object.keys(BRAND_DRILL).find(k => BRAND_DRILL[k] === drill);
    if (row) openListPanel(a, row, 'edit');
  }
  // Brand answers change the phone and Vision's controls, so the question above Vision's panel is redrawn on each render
  // (the old question card did the same). A color being dragged in the picker is left alone.
  function syncBrandQuestion() {
    const screen = activeList();
    if (screen !== 'branding' && screen !== 'menu') return;
    const a = listAdapter(screen), st = listState(screen);
    const key = st.step === 'q' ? walkKeys2(a)[st.qi] : st.open;
    if (screen === 'branding' && (key === 'colors' || key === 'background')) tagColourParts(key);
    // Menu redraws only its answer questions (source, Top banner): a category's name box may be mid-typing.
    if (screen === 'menu' && a.walk(key)?.kind !== 'html') return;
    const pq = key && currentPanel()?.key === key ? document.querySelector('#jf-sp-fields .jf-wk-pq') : null;
    if (!pq || (document.activeElement?.type === 'color' && pq.contains(document.activeElement))) return;
    const html = st.step === 'q' ? walkFields(a, key) : walkPanel(a, key)?.fields?.() || '';
    if (!html || pq._src === html) return;
    pq.outerHTML = html;
    const fresh = document.querySelector('#jf-sp-fields .jf-wk-pq');
    if (fresh) fresh._src = html;
  }
  // ---------- List card engine (Home "Option A", Gal 2026-11-29; contracts in CONTRACTS-home-rewards.md) ----------
  // A list screen is one card that never leaves its column: the screen's sections in phone order, numbered like the phone,
  // with drag to reorder, remove, "+ Add a section" (pointing previews, clicking adds) and "Check each section" (a walk
  // through the editable rows). Editing happens in Vision's real side panels (guided/section-panels.js); which sections
  // there are, and how they preview, comes from the screen's adapter (guided/home-list.js, guided/rewards-list.js).
  const LIST_SCREENS = { home: createHomeAdapter({ ctx, model }), rewards: createRewardsAdapter({ ctx, model }),
    // More, and About Us / Our Story / Contact Us as their own tab (Gal, Nov 29).
    more: createMoreAdapter({ ctx, model, rerender: () => render() }),
    ...Object.fromEntries(['about', 'story', 'contact'].map(page => [page, createPageAdapter({ ctx, model, page })])),
    // Menu (Gal, Dec 1): where the menu comes from, then its web page, PDF, or categories.
    menu: createMenuAdapter({ ctx, model }),
    branding: createBrandAdapter() };
  // Every other page the menu bar can hold gets the same kind of step (Gal, Dec 2): the Hub pages, Account, and a page of
  // your own (made when it's first opened, below). Refer a Friend asks More's question: which Gift from Hub both get.
  const referral = { get gifts() { return LIST_SCREENS.more.referralGifts; }, apply: id => LIST_SCREENS.more.applyReferral(id) };
  for (const page of ['gifts', 'point-shop', 'share-credit', 'referral']) LIST_SCREENS[page] = createHubAdapter({ ctx, model, page, referral });
  LIST_SCREENS.account = createAccountAdapter({ ctx, model });
  // Menu opened from a More page goes back to More when it's done.
  LIST_SCREENS.menu.backTo = () => ui.parentTask ? model.label(ui.parentTask) : null;
  listsReady = true;
  // Home and Rewards are a guided walk (Gal, Nov 30): start → one question per section → add more → the list again.
  LIST_SCREENS.home.walk = key => homeQuestion(key, { adapter: LIST_SCREENS.home, ctx, model });
  LIST_SCREENS.rewards.walk = key => rewardsQuestion(key, { adapter: LIST_SCREENS.rewards, ctx, model });
  // More and About Us / Our Story / Contact Us get the same walk (Dec 1): each step is the row's question with its settings.
  for (const key of ['more', 'about', 'story', 'contact']) {
    const a = LIST_SCREENS[key];
    a.walk = rowKey => { const row = a.rows().find(r => r.key === rowKey); return row ? { kind: 'panel', title: row.question || `Your ${row.name}`, why: '' } : null; };
  }
  // The newer pages walk only through what the merchant answers: not fixed rows, and not parts that come from Hub.
  const pageWalk = a => { a.walk = rowKey => { const row = a.rows().find(r => r.key === rowKey); return row?.editable && !row.hub ? { kind: 'panel', title: row.question || `Your ${row.name}`, why: '' } : null; }; return a; };
  ['gifts', 'point-shop', 'share-credit', 'referral', 'account'].forEach(key => pageWalk(LIST_SCREENS[key]));
  const hasAdd = a => a.addable().some(o => !o.locked);
  const listAdapter = key => LIST_SCREENS[key] || (key?.startsWith('cpage-') && window.getCustomPages?.().some(p => p.key === key)
    ? (LIST_SCREENS[key] = pageWalk(createCustomPageAdapter({ ctx, model, page: key }))) : null);
  const cardScreen = key => !!listAdapter(key) || QUESTION_SCREENS.includes(key);
  const activeList = () => ui.stage === 'editor' && ui.deep && !ui.setupView && listAdapter(ui.returnTask) ? ui.returnTask : null;
  ui.list = {};
  // Per-screen card state. A different starting Home (Setup → Edit), or a different way to order (it swaps Order Again and
  // Top Items for the Order online card), is a different list, so Home's walk starts over (Celia's session, Nov 30).
  const listState = key => {
    const sig = key === 'home' ? [s.homeTemplate || '', !!s.order.offered, s.order.kind || '', !!s.order.deferred].join('|') : '';
    if (ui.list[key]?.sig !== sig) ui.list[key] = { sig, walking: false, idx: 0, checked: new Set(), added: new Set(), open: null, dd: false, hover: null, pulsed: !!ui.list[key]?.pulsed, view: 'list', flag: null, previewEl: null, step: 'end', walked: false, keys: null, qi: 0 };
    return ui.list[key];
  };
  const lcId = key => String(key).replace(/[^\w-]/g, '_');
  const walkKeys = a => a.rows().filter(row => row.editable && !row.locked).map(row => row.key);
  const lcIcon = (d, size = 16) => `<svg viewBox="0 0 20 20" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
  const LC_ICON = {
    grip: '<svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true" focusable="false"><circle cx="7.5" cy="5" r="1.4"/><circle cx="12.5" cy="5" r="1.4"/><circle cx="7.5" cy="10" r="1.4"/><circle cx="12.5" cy="10" r="1.4"/><circle cx="7.5" cy="15" r="1.4"/><circle cx="12.5" cy="15" r="1.4"/></svg>',
    remove: lcIcon('<path d="M4 6h12M8 6V4.5h4V6M6 6l.8 10h6.4L14 6M8.5 9v4.5M11.5 9v4.5"/>'),
    plus: lcIcon('<path d="M10 4.5v11M4.5 10h11"/>'),
    chev: lcIcon('<path d="m6 8 4 4 4-4"/>', 14),
    lock: lcIcon('<rect x="4.5" y="9" width="11" height="8" rx="1.8"/><path d="M7 9V6.8a3 3 0 0 1 6 0V9"/>', 13),
    check: lcIcon('<path d="m5 10.5 3.2 3.2L15 7"/>', 12),
  };
  function listStatus(key) {
    const a = listAdapter(key), st = listState(key);
    if (a.flowStatus?.()) return a.flowStatus();
    if (a.walk) {
      const noun = a.statusLabel || a.noun;
      if (st.step === 'q') return `${noun} › ${walkName(a, walkKeys2(a)[st.qi])}`;
      if (st.step === 'add') return `${noun} › Add more`;
      return `Your ${a.noun}`;
    }
    const walk = walkKeys(a);
    if (st.walking && walk.length) return `Checking ${st.idx + 1} of ${walk.length}`;
    const open = st.open && a.rows().find(row => row.key === st.open);
    return open ? `Editing ${open.name}` : `Your ${a.noun} ${(a.itemNoun || ['section', 'sections'])[1]}`;
  }
  function listCard(a) {
    // A screen can hand its column to a flow of its own (More's "A page of your own"), with its own way back.
    const nextUp = a.flowCard && nextTaskAfter(a.screen);
    const flow = a.flowCard?.({ doneButton: a.flowCard && button('lc-skip', ui.full ? 'Done' : nextUp ? `Looks good · Next: ${esc(nextUp.label)} →` : 'Looks good · Review your app', 'id="jf-lc-skip"', true) });
    if (flow) return flow;
    if (a.walk) return walkCard(a);
    const st = listState(a.screen), rows = a.rows(), noun = esc(a.noun);
    const [one, many] = a.itemNoun || ['section', 'sections'];
    const walk = walkKeys(a), walking = st.walking && walk.length > 0, current = walking ? walk[st.idx] : null;
    const movable = rows.filter(row => !row.pinned).length;
    // Sections are numbered like the phone's badges; a row that isn't a section (the screen's name) gets "Aa" instead.
    let count = 0;
    const nums = rows.map(r => r.unnumbered ? null : ++count);
    const row = (r, i) => {
      const id = lcId(r.key), name = esc(r.name), open = st.open === r.key || current === r.key;
      const checked = st.checked.has(r.key) && !open, flagged = st.flag?.key === r.key, added = st.added.has(r.key);
      const sub = flagged ? esc(st.flag.message) : open ? (walking ? esc(r.question) : 'Its settings are open on the right') : r.locked ? 'Sample until ordering is connected' : esc(r.what);
      const inner = `<span class="jf-legend-num jf-lc-num ${checked ? 'is-ok' : ''} ${nums[i] ? '' : 'is-name'}" aria-hidden="true">${checked ? LC_ICON.check : nums[i] || r.chip || 'Aa'}</span>
        <span class="jf-lc-text"><b>${name}${added ? '<span class="jf-lc-new">New</span>' : ''}${r.sample ? '<span class="jf-lc-sample">Sample details</span>' : ''}${r.hub ? '<span class="jf-lc-hub">From Hub</span>' : ''}</b><small>${sub}</small>${checked ? '<span class="visually-hidden">, checked</span>' : ''}</span>`;
      const main = r.editable && !r.locked
        ? `<button type="button" class="jf-lc-main" id="jf-lc-row-${id}" data-j-action="lc-row" data-value="${esc(r.key)}" ${open ? 'aria-current="true"' : ''}>${inner}</button>`
        : `<span class="jf-lc-main is-static">${inner}</span>`;
      const handle = walking || r.pinned || movable < 2 || a.sortable === false ? '<span class="jf-lc-handle-slot"></span>'
        : `<button type="button" class="jf-lc-handle" id="jf-lc-handle-${id}" data-lc-handle="${esc(r.key)}" aria-roledescription="drag handle" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown" aria-label="Reorder ${name}. Hold Alt and press Up or Down Arrow.">${LC_ICON.grip}</button>`;
      const remove = !walking && r.removable && !r.locked ? `<button type="button" class="jf-lc-remove" id="jf-lc-remove-${id}" data-j-action="lc-remove" data-value="${esc(r.key)}" aria-label="Remove ${name} from ${noun}" title="Remove from ${noun}">${LC_ICON.remove}</button>` : '';
      return `<li class="jf-lc-row ${open ? 'is-open' : ''} ${added && !open ? 'is-new' : ''} ${flagged ? 'is-flagged' : ''} ${r.pinned ? 'is-pinned' : ''} ${r.locked ? 'is-locked' : ''}" data-lc-key="${esc(r.key)}" data-j-target="${esc(a.target(r.key))}">${handle}${main}${remove}</li>`;
    };
    const opts = a.addable(), note = a.lockNote();
    const opt = o => {
      const id = `jf-lc-opt-${lcId(o.key)}`;
      return o.locked
        ? `<button type="button" class="jf-lc-opt is-locked" id="${id}" aria-disabled="true" ${note ? 'aria-describedby="jf-lc-dd-lock"' : ''}><b>${LC_ICON.lock}${esc(o.name)}</b><small>${esc(o.what)}</small></button>`
        : `<button type="button" class="jf-lc-opt ${st.hover === o.key ? 'is-previewing' : ''}" id="${id}" data-j-action="lc-add" data-value="${esc(o.key)}" data-lc-preview="${esc(o.key)}"><b>${esc(o.name)}</b><small>${esc(o.what)}</small></button>`;
    };
    const groups = (a.groups || ['In your app', 'New section']).map(group => [group, opts.filter(o => o.group === group)]).filter(([, list]) => list.length);
    const addLabel = esc(a.addLabel || 'Add a section');
    const dropdown = `<div class="jf-lc-add" id="jf-lc-addwrap">
        <button type="button" class="jf-lc-add-btn" id="jf-lc-add" data-j-action="lc-dd" aria-expanded="${st.dd}" aria-controls="jf-lc-dd" ${opts.length ? '' : 'disabled'}>${LC_ICON.plus}<span>${addLabel}</span><i aria-hidden="true">${LC_ICON.chev}</i></button>
        <div class="jf-lc-dd" id="jf-lc-dd" role="group" aria-label="${addLabel}: ${noun}" ${st.dd ? '' : 'hidden'}>
          <p class="jf-lc-dd-hint">Point at one to see it on your phone. Click to add it.</p>
          ${groups.map(([group, list]) => `<p class="jf-lc-dd-group">${group}</p>${list.map(opt).join('')}`).join('')}
          ${note ? `<p class="jf-lc-dd-lock" id="jf-lc-dd-lock">${LC_ICON.lock}<span>${esc(note)}</span></p>` : ''}
        </div></div>`;
    const done = walk.filter(key => st.checked.has(key)).length;
    // Gal, Nov 29: moving on is the main button and names where it goes; checking one by one is the quieter choice (no
    // arrow: it opens the first section beside the card, it doesn't go anywhere). While a panel is open, both stay quiet.
    const following = nextTaskAfter(a.screen);
    const doneLabel = ui.full ? 'Done' : following ? `Looks good · Next: ${esc(following.label)}` : 'Looks good · Review your app';
    const foot = walking
      ? `<div class="jf-lc-foot is-walk"><span class="jf-lc-prog">${done} of ${walk.length} checked</span><button type="button" class="jf-qlink" id="jf-lc-stop" data-j-action="lc-stop">Stop checking</button></div>`
      : ui.full && !a.backTo?.() ? ''
      : `<div class="jf-lc-foot">${button('lc-skip', doneLabel, 'id="jf-lc-skip"', !st.open)}${walk.length && !ui.full ? button('lc-walk', 'Check one by one', 'id="jf-lc-walk"') : ''}</div>`;
    return `<div class="jf-qcard jf-lc ${walking ? 'is-walking' : ''}"><div class="jf-lc-body">
        <div class="jf-qhead"><span>${walking ? `Your ${noun} · checking ${st.idx + 1} of ${walk.length}` : `Your ${noun} · ${count} ${count === 1 ? one : many}`}</span></div>
        <h2 class="jf-qtitle" id="jf-q-title" tabindex="-1">${esc(a.title)}</h2>
        <p class="jf-qwhy">${walking ? `Each ${one} opens on the right, one at a time. This list stays put.` : esc(a.intro)}</p>
        ${st.flag && !rows.some(r => r.key === st.flag.key) ? `<p class="jf-lc-alert" role="alert">${esc(st.flag.message)}</p>` : ''}
        <div class="jf-lc-box"><ol class="jf-lc-list" id="jf-lc-list" aria-labelledby="jf-q-title">${rows.map(row).join('')}</ol>
        ${walking ? '' : dropdown}</div></div>${foot}</div>`;
  }

  // ---------- Guided walk for Home and Rewards (Gal, Nov 30; mockups/home-guided-2026-11-30) ----------
  // start ("This is your Home", read-only) → one question per section (answers drive Vision's real controls; "More …
  // settings" or "Change it" opens Vision's panel beside the card, quietly) → add more (one click adds a section and opens
  // its settings) → the list again (drag to reorder; a row opens its settings beside the card; "+ Add another section" is
  // a pop-over above the button). Skipping is a quiet link; one blue button at a time.
  // The questions follow the list: they refresh whenever the merchant isn't mid-walk, so a section taken off drops its question and one put back asks again.
  const walkKeys2 = a => { const st = listState(a.screen); if (!st.keys || (st.step !== 'q' && st.step !== 'add')) st.keys = a.rows().filter(r => !r.hub && (r.editable || a.walk(r.key))).map(r => r.key); return st.keys; };
  const restoreWalkKey = (a, key, at) => {
    const st = listState(a.screen);
    if (at == null || at < 0 || (st.step !== 'q' && st.step !== 'add') || st.keys.includes(key)) return;
    st.keys.splice(at, 0, key);
    if (st.step === 'q' && at <= st.qi) st.qi++;
  };
  // A small picture of the section instead of a number (Gal, Nov 30); the screen's name gets "Aa". Screens without
  // pictures (Branding, More, About) show the row's own icon, or its first letter (Dec 1).
  const walkMini = (a, r, checked = false) => {
    const tick = checked ? `<i>${LC_ICON.check}</i>` : '';
    if (r.chip) return `<span class="jf-wk-mini is-chip" aria-hidden="true">${r.chip}${tick}</span>`;
    const url = r.unnumbered || !TILE_IMG[a.screen] ? null : rowThumb(a.screen, r.key, r.kind);
    const letter = r.unnumbered || TILE_IMG[a.screen] ? 'Aa' : esc(String(r.name).replace(/^[^\p{L}\p{N}]+/u, '').slice(0, 1).toUpperCase());
    return `<span class="jf-wk-mini ${url ? '' : 'is-name'}" ${url ? `style="background-image:url('${url}')"` : ''} aria-hidden="true">${url ? '' : letter}${tick}</span>`;
  };
  const walkName = (a, key) => a.rows().find(r => r.key === key)?.name || (key === 'screen-name' ? 'Screen name' : { 'jf-punch': 'Punch Card', punch: 'Punch Card', 'jf-gifts': 'Gifts & Deals', 'jf-shop': 'Point Shop' }[key] || 'Section');
  const walkSteps = a => [...walkKeys2(a).map((_, i) => `q${i}`), ...(hasAdd(a) ? ['add'] : [])];
  // Home and Rewards keep the copy Gal and Celia tuned on Nov 30; the other list screens speak about their own things.
  const tuned = a => !!TILE_IMG[a.screen];
  // Home, Rewards and More show their add choices as picture tiles; Branding and About list them as text.
  const pics = a => tuned(a) || !!a.thumb;
  const addWord = a => a.addLabel || 'Add a section';
  const walkAt = st => st.step === 'q' ? `q${st.qi}` : st.step;
  function walkHead(a, label) {
    const st = listState(a.screen), list = walkSteps(a), i = list.indexOf(walkAt(st));
    // One progress tracker at a time (Celia, Nov 30): the dashes show only while walking; the list itself has none.
    if (i < 0) return `<div class="jf-qhead"><span>${esc(label)}</span></div>`;
    return `<div class="jf-qhead"><span>${esc(label)}<span class="visually-hidden">, step ${i + 1} of ${list.length}</span></span><span class="jf-qdots" aria-hidden="true">${list.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'on' : ''}"></i>`).join('')}</span></div>`;
  }
  // The question's answers, for the card and (from the list at the end) for the side panel above Vision's settings.
  function walkOptions(a, key, q) {
    if (q.kind === 'html') return q.body;
    if (q.kind === 'editor') return '';
    const cur = q.get?.(), attrs = value => `data-j-action="wk-set" data-key="${esc(key)}" data-value="${esc(value)}"`;
    if (q.kind === 'name') return `<div class="ws-fields"><div class="ws-field ws-text"><label for="jf-wk-name">Screen name</label><input id="jf-wk-name" type="text" maxlength="12" data-j-field="wk-name" data-key="${esc(key)}" value="${esc(cur)}"><small class="jf-wk-count" aria-hidden="true">${String(cur).length}/12</small></div></div>`;
    if (q.kind === 'toggle') return `<div class="jf-wk-switchrow"><span><b>${esc(q.label)}</b><small>${cur ? 'Members see it on this screen' : 'Hidden. Members won’t see it here'}</small></span><button type="button" class="jf-wk-switch" role="switch" aria-checked="${!!cur}" aria-label="${esc(q.label)}" data-j-action="wk-toggle" data-key="${esc(key)}"><i></i></button></div>`;
    if (q.kind === 'change') {
      const st = listState(a.screen), open = st.step === 'q' && walkKeys2(a)[st.qi] === key ? !st.fold : st.open === key;
      return `${q.warn ? `<p class="jf-wk-warn">${esc(q.warn)}</p>` : ''}<div class="jf-qopts">${[['keep', 'Keep it as it is', 'Members see it as it is on your phone'], ['change', 'Change it', 'Its settings open on the right']].map(([v, t, d]) => qOpt('wk-set', v, '', t, d, open ? v === 'change' : v === 'keep', `data-key="${esc(key)}" id="jf-wk-${v}"`)).join('')}</div>`;
    }
    if (q.kind === 'thumbs') return `<div class="jf-wk-thumbs n${q.options.length}">${q.options.map(([v, t, img]) => `<button type="button" class="jf-wk-thumb" ${attrs(v)} aria-pressed="${cur === v}" id="jf-wk-opt-${esc(v)}"><span class="jf-wk-pic" style="background-image:url('${img}')"></span><b>${esc(t)}</b></button>`).join('')}</div>`;
    return `<div class="jf-qopts">${q.options.map(([v, t, d]) => qOpt('wk-set', v, '', t, d, cur === v, `data-key="${esc(key)}" id="jf-wk-opt-${esc(v)}"`)).join('')}</div>`;
  }
  function walkTiles(a, { pop = false } = {}) {
    const st = listState(a.screen), rows = a.rows();
    let list = a.addable().filter(o => !o.locked).map(o => ({ ...o, id: o.tile || o.key }));
    st.tiles ||= {};
    // On Add more the grid holds still: a one-time section added here keeps its place as an "Added" tile.
    if (!pop) {
      st.tileOrder ||= list.map(o => o.id);
      const byId = new Map(list.map(o => [o.id, o])), extra = list.filter(o => !st.tileOrder.includes(o.id));
      list = [...st.tileOrder.map(id => byId.get(id) || (st.tiles[id] && rows.some(r => r.key === st.tiles[id].last) ? { ...st.tiles[id].option, id, key: st.tiles[id].last, done: true } : null)).filter(Boolean), ...extra];
    }
    // The section being edited beside the card keeps the focus; the other tiles step back (like the menu bar question).
    const editing = !pop && st.open ? Object.entries(st.tiles).find(([, t]) => t.reals.includes(st.open))?.[0] : null;
    const tile = o => {
      const img = tileImg(a.screen, st.tiles[o.id]?.option.key || o.key), added = (st.tiles[o.id]?.reals || []).filter(k => rows.some(r => r.key === k)).length;
      const state = editing ? (o.id === editing ? 'is-editing' : 'is-dim') : o.done ? 'is-added' : '';
      const sub = o.id === editing ? 'Editing it on the right' : o.done ? (a.needsSetup?.(o.key) && !st.checked.has(o.key) ? 'Added · set it up' : 'Added · click to change it') : added && o.repeatable ? `✓ ${added} added · add another` : o.what;
      const badge = o.id === editing ? '<span class="jf-wk-badge is-edit">Editing</span>' : o.done ? `<span class="jf-wk-badge">${LC_ICON.check} Added</span>` : '';
      const action = o.done ? `data-j-action="lc-row" data-value="${esc(o.key)}"` : `data-j-action="lc-add" data-value="${esc(o.key)}" data-lc-preview="${esc(o.key)}"`;
      const pic = a.thumb ? `<span class="jf-wk-pic is-art">${a.thumb(o.key)}${badge}</span>`
        : `<span class="jf-wk-pic ${img ? '' : 'is-blank'}" ${img ? `style="background-image:url('${img}')"` : ''}>${img ? '' : esc(o.name.slice(0, 1))}${badge}</span>`;
      return `<button type="button" class="jf-lc-opt jf-wk-tile ${state} ${st.hover === o.key && !editing ? 'is-previewing' : ''}" id="jf-lc-opt-${lcId(o.id)}" ${action} ${o.id === editing ? 'aria-current="true"' : ''}>
        ${pic}<b>${esc(o.name)}</b>${pop ? '' : `<small>${esc(sub)}</small>`}</button>`;
    };
    const note = a.lockNote();
    const lock = note && !pop ? `<p class="jf-lc-dd-lock">${LC_ICON.lock}<span>${esc(note)}</span></p>` : '';
    // Screens without pictures list their choices as text, grouped like the old menu (Dec 1).
    if (!pics(a)) {
      const line = o => {
        const sub = o.id === editing ? 'Editing it on the right' : o.done ? 'Added · click to change it' : o.what;
        const action = o.done ? `data-j-action="lc-row" data-value="${esc(o.key)}"` : `data-j-action="lc-add" data-value="${esc(o.key)}" data-lc-preview="${esc(o.key)}"`;
        return `<button type="button" class="jf-lc-opt ${editing ? (o.id === editing ? 'is-editing' : 'is-dim') : o.done ? 'is-added' : ''} ${st.hover === o.key && !editing ? 'is-previewing' : ''}" id="jf-lc-opt-${lcId(o.id)}" ${action} ${o.id === editing ? 'aria-current="true"' : ''}><b>${esc(o.name)}${o.done ? `<span class="jf-wk-badge">${LC_ICON.check} Added</span>` : ''}</b><small>${esc(sub || '')}</small></button>`;
      };
      const groups = a.groups ? a.groups.map(g => [g, list.filter(o => o.group === g)]).filter(([, l]) => l.length) : [['', list]];
      const ungrouped = a.groups ? list.filter(o => !a.groups.includes(o.group)) : [];
      return `<div class="jf-wk-opts" id="jf-lc-dd" role="group" aria-label="${esc(addWord(a))}">${groups.map(([g, l]) => `${g ? `<p class="jf-lc-dd-group">${esc(g)}</p>` : ''}${l.map(line).join('')}`).join('')}${ungrouped.map(line).join('')}</div>${lock}`;
    }
    const grouped = a.groups ? [...a.groups.map(g => [g, list.filter(o => o.group === g)]), ['', list.filter(o => !a.groups.includes(o.group))]].filter(([, l]) => l.length) : [['', list]];
    return `<div class="jf-wk-tiles ${editing ? 'is-focusing' : ''}" id="jf-lc-dd" role="group" aria-label="${esc(addWord(a))}">${grouped.map(([g, l]) => `${g ? `<p class="jf-lc-dd-group jf-wk-grp">${esc(g)}</p>` : ''}${l.map(tile).join('')}`).join('')}</div>${lock}`;
  }
  // Footsteps for "Walk me through it" (Gal, Nov 30), not the sliders icon "More" uses.
  const FEET = '<svg viewBox="4.6 2 14.6 19.4" width="20" height="20" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7.6 2.5c1.7 0 2.6 2 2.3 4.6-.2 2.2-1.2 3.6-2.5 3.6S5.1 9.3 5.2 7.1C5.3 4.6 6.1 2.5 7.6 2.5z"/><rect x="5.3" y="11.7" width="4.3" height="3.3" rx="1.65"/><path d="M16.4 8.5c1.5 0 2.4 2 2.3 4.6-.1 2.2-1.1 3.6-2.4 3.6s-2.3-1.4-2.4-3.6c-.2-2.6.9-4.6 2.5-4.6z"/><rect x="14.2" y="17.7" width="4.3" height="3.3" rx="1.65"/></svg>';
  // Home and Rewards (Gal + Celia, Nov 30): the list always stays in the second column. "Walk me through it" asks one
  // question per section in the third column, with that section highlighted in the list and on the phone; the last stop
  // is "Add a section". "Looks good" turns blue once the merchant has walked through.
  // A screen that can't be finished yet says what to do, with a button straight to the part that needs it (Celia, Dec 1).
  function flagAlert(a, flag) {
    const row = flag.key && a.rows().find(r => r.key === flag.key && r.editable && !r.locked);
    return `<div class="jf-lc-alert jf-lc-alert-act" role="alert"><span>${esc(flag.message)}</span>${row ? `<button type="button" class="jf-lc-alert-go" id="jf-lc-alert-go" data-j-action="lc-row" data-value="${esc(row.key)}">${esc(flag.action || `Open ${row.name}`)} →</button>` : ''}</div>`;
  }
  function walkCard(a) {
    const st = listState(a.screen), keys = walkKeys2(a), noun = esc(a.noun);
    if (st.step === 'start') st.step = 'end';
    const walking = st.step === 'q' || st.step === 'add', at = st.step === 'q' ? keys[st.qi] : null, total = keys.length + (hasAdd(a) ? 1 : 0);
    const following = nextTaskAfter(a.screen), back = a.backTo?.(), nextLabel = following ? esc(following.label) : 'Review';
    const title = ui.full ? esc(taskLabel(a.screen)) : !tuned(a) ? esc(a.title) : a.screen === 'rewards' ? `These are your ${noun}` : `This is your ${noun}`;
    const rows = a.rows(), movable = rows.filter(r => !r.pinned).length;
    const anyRemove = rows.some(r => r.removable);
    const row = r => {
      const id = lcId(r.key), open = st.open === r.key, on = r.key === at, flagged = st.flag?.key === r.key, checked = st.checked.has(r.key) && !open && !flagged;
      const handle = r.pinned || movable < 2 || a.sortable === false ? '<span class="jf-lc-handle-slot"></span>'
        : `<button type="button" class="jf-lc-handle" id="jf-lc-handle-${id}" data-lc-handle="${esc(r.key)}" aria-roledescription="drag handle" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown" aria-label="Reorder ${esc(r.name)}. Hold Alt and press Up or Down Arrow.">${LC_ICON.grip}</button>`;
      // A page just added on More (Gal, Dec 1) invites its setup right in the row, until the merchant has looked at it.
      const todo = !open && !on && st.added.has(r.key) && !st.checked.has(r.key) && !!a.needsSetup?.(r.key);
      const sub = open ? 'Its settings are open on the right' : flagged ? `⚠ ${esc(st.flag.short || st.flag.message)}` : todo ? 'New page · set it up' : r.locked ? 'Sample dishes until ordering is connected' : esc(r.what);
      const inner = `${walkMini(a, r, checked)}<span class="jf-lc-text"><b>${esc(r.name)}${st.added.has(r.key) ? '<span class="jf-lc-new">New</span>' : ''}${r.sample ? '<span class="jf-lc-sample">Sample details</span>' : ''}${r.hub ? '<span class="jf-lc-hub">From Hub</span>' : ''}</b><small ${flagged ? 'class="jf-lc-flag"' : ''}>${sub}</small></span>`;
      const tail = todo ? '<span class="jf-wk-setup" aria-hidden="true">Set up</span>' : '<span class="jf-wk-chev" aria-hidden="true">›</span>';
      const main = !r.editable ? `<span class="jf-lc-main is-static">${inner}</span>` : `<button type="button" class="jf-lc-main ${todo ? 'has-todo' : ''}" id="jf-lc-row-${id}" data-j-action="lc-row" data-value="${esc(r.key)}" ${open ? 'aria-current="true"' : ''}>${inner}${tail}</button>`;
      // The trash can (Gal, Dec 1): taking a section off also drops its question; it comes back from "Add a section".
      const trash = r.removable && !r.locked ? `<button type="button" class="jf-lc-remove" id="jf-lc-remove-${id}" data-j-action="wk-remove" data-key="${esc(r.key)}" aria-label="Remove ${esc(r.name)} from ${noun}" title="Remove from ${noun}">${LC_ICON.remove}</button>` : anyRemove ? '<span class="jf-lc-rm-slot"></span>' : '';
      return `<li class="jf-lc-row ${open ? 'is-open' : ''} ${on ? 'is-asked' : ''} ${r.pinned ? 'is-pinned' : ''} ${r.locked ? 'is-locked' : ''}" data-lc-key="${esc(r.key)}" data-j-target="${esc(a.target(r.key))}">${handle}${main}${trash}</li>`;
    };
    const canAdd = hasAdd(a), addOn = st.step === 'add' && !st.open;
    const minutes = Math.max(1, Math.ceil(total * 0.5));
    const picked = a.screen === 'home' && s.homeTemplate ? `You picked <b>${esc(homeTemplate(s.homeTemplate)?.title || 'your Home')}</b>. ` : '';
    const [one] = a.itemNoun || ['section', 'sections'];
    const why = ui.full ? (SCREEN_INTRO[a.screen] || esc(a.intro || '')) : !tuned(a)
      ? (walking ? (a.walkWhy || `Each question is about the highlighted ${esc(one)}. Answer it on the right; your phone shows the result.`) : esc(a.intro || ''))
      : walking ? 'Each question is about the highlighted section. Answer it on the right; your phone shows the result.'
      : st.walked ? 'Happy with it? <b>Drag ⠿ to change the order</b>, or click a section to change it.'
      : `${picked}Members see these sections, top to bottom. <b>Drag ⠿ to change the order</b>, or click a section to change it.`;
    const addText = esc(addWord(a));
    const addSub = tuned(a) ? 'Promotions, photos, text and more' : a.addHint ? esc(a.addHint()) : esc(a.addable().filter(o => !o.locked).slice(0, 3).map(o => o.name).join(', '));
    const popHint = a.previewable === false ? 'Click one to add it.' : 'Point at one to see it on your phone. Click to add it.';
    // The walk is optional help (Celia and Gal, Dec 1): a white button in the footer, above the one blue "Looks good · Next".
    // While walking, the same spot says where the merchant is, with Stop.
    const walkCtl = ui.full || !total ? '' : walking
      ? `<div class="jf-wk-banner is-on" role="status"><span class="jf-wk-feet">${FEET}</span><span class="jf-wk-banner-text"><b>Walking you through your ${noun}</b><small>${st.step === 'q' ? st.qi + 1 : total} of ${total} · ${st.step === 'q' ? esc(walkName(a, at)) : addText}</small></span><button type="button" class="jf-wk-stop" id="jf-wk-stop" data-j-action="wk-stop">Stop</button></div>`
      : `<button type="button" class="jf-wk-footwalk" id="jf-wk-walk" data-j-action="wk-walk"><span class="jf-wk-feet">${FEET}</span><span class="jf-wk-banner-text"><b>${st.walked ? 'Walk me through it again' : 'Walk me through it'}</b><small>${total} question${total === 1 ? '' : 's'} · about ${minutes} min</small></span><span class="jf-wk-footgo" aria-hidden="true">›</span></button>`;
    // Blue unless the walk, a settings panel or a "what to fix" message already has the strong button on screen.
    // In Full editor (?flow=edit), edits save live and "Update my app" is the primary CTA, so top-level screens drop the redundant Done footer.
    const footHtml = ui.full && !back && !walking ? ''
      : `<div class="jf-lc-foot is-walk">${walkCtl}${button('lc-skip', ui.full ? (back ? `Back to ${esc(back)}` : 'Done') : `Looks good · ${back ? `Back to ${esc(back)}` : `Next: ${nextLabel}`} →`, 'id="jf-q-forward"', !walking && !st.open && !st.flag)}</div>`;
    // "Add a section" is a row of the list (Gal, Nov 30), lined up with the sections' pictures.
    const add = canAdd ? `<div class="jf-lc-add jf-wk-addwrap ${addOn ? 'is-on' : ''}" id="jf-lc-addwrap"><button type="button" class="jf-wk-addrow" id="jf-lc-add" data-j-action="lc-dd" aria-expanded="${st.dd}" aria-controls="jf-wk-pop"><span class="jf-wk-mini is-add" aria-hidden="true">${LC_ICON.plus}</span><span class="jf-lc-text"><b>${addText}</b><small>${addOn ? 'Pick one on the right' : addSub}</small></span></button>
          ${st.dd ? `<div class="jf-wk-pop ${pics(a) ? '' : 'is-text'}" id="jf-wk-pop" role="dialog" aria-label="${addText}"><div class="jf-wk-pophead"><b>${addText}</b><button type="button" class="jf-wk-popx" data-j-action="lc-dd" aria-label="Close">✕</button></div><p>${popHint}</p>${walkTiles(a, { pop: true })}</div>` : ''}</div>` : '';
    return `<div class="jf-qcard jf-lc jf-wk ${walking ? 'is-walking' : ''}"><div class="jf-lc-body"><div class="jf-qhead"><span>Your ${noun}</span></div>
        <h2 class="jf-qtitle" id="jf-q-title" tabindex="-1">${title}</h2>
        <p class="jf-qwhy">${why}${a.screen === 'home' && !walking ? ' <button type="button" class="jf-qlink" id="jf-change-layout" data-j-action="change-layout">Change Home layout in Branding</button>' : ''}</p>
        ${st.flag ? flagAlert(a, st.flag) : ''}
        <div class="jf-lc-box"><ol class="jf-lc-list" id="jf-lc-list" aria-labelledby="jf-q-title">${rows.map(row).join('')}</ol>${add}</div></div>
      ${footHtml}</div>`;
  }
  // The walk's third column: the question on top, Vision's real settings folded below it ("More: …" unfolds them).
  function walkFields(a, key) {
    const st = listState(a.screen), q = a.walk(key), name = walkName(a, key);
    if (!q) return '';
    // More and About (Dec 1): the step is the row's question over its own settings; Vision's editor sits open below.
    if (q.kind === 'panel') return `<div class="jf-wk-pq is-walk"><h3 class="jf-wk-pqt">${esc(q.title)}</h3>${q.why ? `<p class="jf-wk-pqw">${esc(q.why)}</p>` : ''}${a.panel(key)?.fields?.() || ''}</div>`;
    const removable = q.removable && a.rows().some(r => r.key === key && r.removable);
    const label = q.moreLabel ? esc(q.moreLabel) : q.moreWhat ? `More: ${esc(q.moreWhat)}` : `More ${esc(name)} settings`;
    const more = q.more && !q.unfold && q.kind !== 'change' && st.hasMore ? `<button type="button" class="jf-qmore-btn jf-wk-fold" id="jf-q-more" data-j-action="wk-fold" data-key="${esc(key)}" aria-expanded="${!st.fold}">${SLIDERS}<span>${label}</span><i aria-hidden="true">${LC_ICON.chev}</i></button>` : '';
    return `<div class="jf-wk-pq is-walk"><h3 class="jf-wk-pqt">${esc(q.title)}</h3><p class="jf-wk-pqw">${esc(q.why)}</p>${walkOptions(a, key, q)}${more}${q.note ? `<p class="jf-wk-note">${esc(q.note)}</p>` : ''}${removable ? `<button type="button" class="jf-wk-take" data-j-action="wk-remove" data-key="${esc(key)}">Take ${esc(name)} off ${esc(a.noun)}</button>` : ''}</div>`;
  }
  const walkAddFields = a => `<div class="jf-wk-pq is-walk"><h3 class="jf-wk-pqt">${esc(a.addQuestion?.() || 'Want to add anything else?')}</h3><p class="jf-wk-pqw">${a.previewable === false ? 'Click one to add it' : 'Point at one to see it on your phone. Click it to add it'}; its settings open here.</p>${walkTiles(a)}</div>`;
  function openWalkStep(a) {
    const st = listState(a.screen), keys = walkKeys2(a), add = hasAdd(a), total = keys.length + (add ? 1 : 0), step = st.step, qi = st.qi;
    const live = () => activeList() === a.screen && st.step === step && (step !== 'q' || st.qi === qi);
    const common = { noun: a.noun, mode: 'walk', total,
      onNext: () => { if (live()) walkAction('wk-next'); }, onBack: () => { if (live()) walkAction('wk-back'); },
      onClose: reason => { if (reason === 'user' && live()) { walkGo(a, 'end'); ui.languageFocus = 'jf-wk-walk'; render(); } } };
    if (step === 'q') {
      const key = keys[qi], base = a.panel(key), next = keys.slice(qi + 1).find(k => a.rows().some(r => r.key === k));
      st.hasMore = !!base?.open; st.open = key; st.mode = 'walk';
      if (a.walk(key)?.kind === 'panel' || a.walk(key)?.unfold || a.unfold) st.fold = false;
      document.body.classList.toggle('jf-sp-folded', st.fold);
      openSectionPanel({ ...common, key, name: walkName(a, key), index: qi + 1, nextName: next ? walkName(a, next) : add ? addWord(a) : null,
        ...(next || add ? {} : { nextLabel: `Finish · back to your ${a.noun}` }), line: `Your ${a.noun} · ${qi + 1} of ${total}`,
        panel: { ...(base || {}), withEditor: true, open: base?.open || (() => null), fields: () => walkFields(a, key), bind: host => base?.bind?.(host) || null } });
    } else {
      st.open = null; st.mode = 'walk';
      document.body.classList.remove('jf-sp-folded');
      openSectionPanel({ ...common, key: `walk-add:${a.screen}`, name: addWord(a), index: total, nextName: null, nextLabel: `Finish · back to your ${a.noun}`, line: `Your ${a.noun} · ${total} of ${total}`,
        panel: { open: () => null, fields: () => walkAddFields(a) } });
    }
  }
  // From the list at the end, a row's panel: its question on top (when it has one worth asking), Vision's settings below.
  function walkPanel(a, key) {
    const base = a.panel(key), q = a.walk(key);
    if (!q || q.kind === 'change' || q.kind === 'name' || q.kind === 'panel') return base;
    // The settings below already ask everything (Points card), so there's no question on top.
    if (q.kind === 'editor') return { ...(base || {}), withEditor: true, open: base?.open || (() => null), fields: () => '' };
    const removable = q.removable && a.rows().some(r => r.key === key && r.removable);
    return { ...(base || {}), withEditor: true, open: base?.open || (() => null),
      fields: () => `<div class="jf-wk-pq"><p class="jf-wk-pqt">${esc(q.title)}</p>${walkOptions(a, key, q)}${removable ? `<button type="button" class="jf-wk-take" data-j-action="wk-remove" data-key="${esc(key)}">Take ${esc(walkName(a, key))} off ${esc(a.noun)}</button>` : ''}</div>`,
      bind: host => base?.bind?.(host) || null };
  }
  function walkGo(a, step, qi = 0) {
    const st = listState(a.screen);
    if (st.step === 'q') st.checked.add(walkKeys2(a)[st.qi]);
    closeListDropdown(a);
    st.step = step; st.qi = qi; st.fold = true;
    if (step === 'q' || step === 'add') { openWalkStep(a); ui.languageFocus = null; return; }
    if (st.open || currentPanel()) closeSectionPanels();
    st.open = null;
    ui.languageFocus = 'jf-q-title';
  }
  // Next / Back skip a section taken off on its own question.
  function walkMove(a, dir) {
    const st = listState(a.screen), keys = walkKeys2(a), here = key => a.rows().some(r => r.key === key);
    if (st.step === 'add') {
      if (dir > 0) { st.walked = true; walkGo(a, 'end'); ui.languageFocus = 'jf-q-forward'; return; }
      for (let i = keys.length - 1; i >= 0; i--) if (here(keys[i])) return walkGo(a, 'q', i);
      return walkGo(a, 'end');
    }
    for (let i = st.qi + dir; i >= 0 && i < keys.length; i += dir) if (here(keys[i])) return walkGo(a, 'q', i);
    if (dir > 0 && hasAdd(a)) walkGo(a, 'add');
    else if (dir > 0) { st.walked = true; walkGo(a, 'end'); ui.languageFocus = 'jf-q-forward'; }
    else { walkGo(a, 'end'); ui.languageFocus = 'jf-wk-walk'; }
  }
  function walkAction(action, value, node) {
    const screen = activeList(), a = listAdapter(screen);
    if (!a?.walk) return;
    const st = listState(screen), keys = walkKeys2(a), key = node?.dataset.key, walking = st.step === 'q' || st.step === 'add';
    if (action === 'wk-walk') {
      if (st.open || currentPanel()) closeSectionPanels();
      st.open = null; st.step = 'end';
      const first = keys.findIndex(k => a.rows().some(r => r.key === k));
      first >= 0 ? walkGo(a, 'q', first) : walkGo(a, 'add');
    }
    else if (action === 'wk-next') walking ? walkMove(a, 1) : null;
    else if (action === 'wk-back') walking ? walkMove(a, -1) : null;
    else if (action === 'wk-stop') { walkGo(a, 'end'); ui.languageFocus = 'jf-wk-walk'; }
    else if (action === 'wk-goto') walkGo(a, value);
    else if (action === 'wk-set' || action === 'wk-toggle') {
      const q = a.walk(key);
      if (!q) return;
      const asked = st.step === 'q' && keys[st.qi] === key;
      if (q.kind === 'change') {
        // In the walk, "Change it" unfolds Vision's real settings under the question; "Keep it" folds them away.
        if (asked) st.fold = value !== 'change';
        else if (value === 'change') { if (st.open !== key) openListPanel(a, key, 'aside'); }
        else if (st.open === key) { closeSectionPanels(); st.open = null; }
      } else if (action === 'wk-toggle') q.set(!q.get());
      else q.set(value);
      ui.languageFocus = node?.id || null;
      const pq = document.querySelector('#jf-sp-fields .jf-wk-pq.is-walk');
      if (asked && pq) pq.outerHTML = walkFields(a, key);
      // The panel (from the list) shows the same answers: keep them in step.
      else if (st.open && st.open === key) requestAnimationFrame(() => document.querySelectorAll(`#jf-sp-start [data-j-action="wk-set"][data-key="${CSS.escape(key)}"]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === q.get?.()))));
    } else if (action === 'wk-fold' || action === 'wk-more') {
      if (st.step === 'q' && keys[st.qi] === key) {
        st.fold = !st.fold;
        const pq = document.querySelector('#jf-sp-fields .jf-wk-pq.is-walk');
        if (pq) pq.outerHTML = walkFields(a, key);
        ui.languageFocus = 'jf-q-more';
      } else { openListPanel(a, key, 'aside'); ui.languageFocus = 'jf-l3-title'; }
    }
    else if (action === 'wk-remove') {
      const name = walkName(a, key), asked = st.step === 'q' && keys[st.qi] === key, at = keys.indexOf(key);
      // A Hub or stock section is only switched off (it keeps its spot and comes back from "Add a section"); the rest are deleted.
      if (a.show?.(key, false)) {
        ctx.showToast?.(`${name} taken off ${a.noun}.`, { actionLabel: 'Undo', onAction: () => { a.show(key, true); restoreWalkKey(a, key, at); render(); } });
        if (!asked && st.open === key) { closeSectionPanels(); st.open = null; }
        ui.languageFocus = 'jf-lc-add';
      } else removeListRow(a, key, at);
      // The section's question goes with it: out of the walk, and the count.
      if (!a.rows().some(r => r.key === key)) {
        st.checked.delete(key);
        if (at >= 0 && walking) {
          keys.splice(at, 1);
          if (st.step === 'q' && at < st.qi) st.qi--;
          else if (asked) { st.qi = at - 1; walkMove(a, 1); }
        }
      }
    }
    render();
  }
  // Menu's own answers (Gal, Dec 1): where the menu comes from, the Top banner photo, and "Add your first category".
  function menuAction(action, value, node) {
    if (activeList() !== 'menu') return;
    const a = listAdapter('menu'), st = listState('menu'), walking = st.step === 'q' || st.step === 'add';
    if (action === 'menu-first') {
      if (walking) { walkGo(a, 'add'); ui.languageFocus = 'jf-l3-title'; render(); }
      else listAction('lc-add', value);
      return;
    }
    if (action === 'menu-src') {
      a.setSource(value);
      st.flag = null;
      // The rows under the source follow the answer, and so do the walk's next questions.
      st.keys = null;
      if (st.step === 'q') openWalkStep(a);
    } else a.setHero(value);
    ui.languageFocus = node?.id || null;
    render();
  }
  // The add menu floats over the card (Gal, Dec 1): it lines up with the list box, opens on the side with more room
  // (below by default) and scrolls inside itself, so the list never stretches.
  function placeAddPop() {
    const pop = document.getElementById('jf-wk-pop'), button = document.getElementById('jf-lc-add'), box = pop?.closest('.jf-lc-box');
    if (!pop || !button || !box) return;
    const b = box.getBoundingClientRect(), r = button.getBoundingClientRect(), card = pop.closest('.jf-qcard').getBoundingClientRect();
    const foot = pop.closest('.jf-qcard').querySelector('.jf-lc-foot')?.getBoundingClientRect();
    const below = Math.max(120, (foot?.top ?? innerHeight) - r.bottom - 10), above = Math.max(120, r.top - Math.max(card.top, 0) - 10);
    pop.style.left = `${b.left}px`; pop.style.width = `${b.width}px`;
    // scrollHeight is the menu's full height whatever its max-height, so scrolling inside it never gets reset.
    const natural = pop.scrollHeight + pop.offsetHeight - pop.clientHeight, up = natural > below && above > below, room = up ? above : below, h = Math.min(natural, room);
    pop.style.maxHeight = `${room}px`;
    pop.style.top = `${up ? r.top - 6 - h : r.bottom + 6}px`;
  }
  addEventListener('resize', placeAddPop);
  document.addEventListener('scroll', event => { if (event.target?.id !== 'jf-wk-pop') placeAddPop(); }, true);
  // Any press outside closes it (the phone swallows clicks, so this listens to the press itself).
  addEventListener('pointerdown', event => {
    const screen = activeList(), st = screen && listState(screen);
    if (!st?.dd || !listAdapter(screen).walk || event.target.closest?.('#jf-lc-addwrap')) return;
    closeListDropdown(listAdapter(screen));
    render();
  }, true);
  document.addEventListener('input', event => {
    const input = event.target;
    if (input.dataset?.jField !== 'wk-name') return;
    const a = listAdapter(activeList()), q = a?.walk?.(input.dataset.key);
    if (!q) return;
    q.set(input.value);
    const count = input.parentElement.querySelector('.jf-wk-count');
    if (count) count.textContent = `${input.value.length}/12`;
  });

  // Opens a row's real panel. Callbacks check that the row is still the open one, so a late click from a swapped-out
  // panel does nothing.
  function openListPanel(a, key, mode, backToHome = null) {
    const st = listState(a.screen), rows = a.rows(), at = rows.findIndex(row => row.key === key), row = rows[at];
    // The walk (Home, Rewards): from the list at the end a row's panel leads with its question; from a question it's Vision's own.
    const panel = row && row.editable && (!row.locked || a.walk) ? (a.walk && mode === 'edit' ? walkPanel(a, key) : a.panel(key)) : null;
    if (!panel) return false;
    const walk = walkKeys(a), w = walk.indexOf(key), walking = mode === 'walk';
    const live = () => activeList() === a.screen && st.open === key;
    // Outside the walk, "section N" matches the phone's badge (rows that aren't sections, like the screen's name, have none).
    const numbered = rows.filter(r => !r.unnumbered);
    const opened = openSectionPanel({ key, name: row.name, noun: a.noun, panel, mode,
      index: walking ? w + 1 : row.unnumbered ? 0 : numbered.indexOf(row) + 1, total: walking ? walk.length : numbered.length,
      nextName: walking ? rows.find(r => r.key === walk[w + 1])?.name : undefined,
      // Branding, More, About and Menu have no numbered sections on the phone, so the line just names the screen (or "new category").
      line: !walking && !tuned(a) ? (mode === 'setup' ? `${a.noun} · new ${(a.itemNoun || ['section'])[0]}` : `Your ${a.noun}`) : undefined,
      doneLabel: backToHome ? 'Back to Home' : a.walk && st.step === 'add' ? `Done · back to ${addWord(a)}` : undefined,
      onDone: () => { if (!live()) return; st.checked.add(key); st.open = null; if (backToHome) return backToHome(); if (a.walk && st.step === 'add') { openWalkStep(a); render(); return; } closeSectionPanels(); ui.languageFocus = a.walk && st.step !== 'end' ? 'jf-q-forward' : `jf-lc-row-${lcId(key)}`; render(); },
      onRemove: () => { if (!live()) return; removeListRow(a, key); if (a.walk && st.step === 'add') openWalkStep(a); render(); },
      onNext: () => { if (!live()) return; stepWalk(a, key, 1); render(); },
      onBack: () => { if (!live()) return; stepWalk(a, key, -1); render(); },
      onClose: reason => {
        if (reason !== 'user' || !live()) return;
        st.open = null;
        if (backToHome) return backToHome();
        if (a.walk && st.step === 'add') { openWalkStep(a); render(); return; }
        if (st.walking) { st.walking = false; ui.languageFocus = 'jf-lc-walk'; } else ui.languageFocus = a.walk && st.step !== 'end' ? 'jf-q-title' : `jf-lc-row-${lcId(key)}`;
        render();
      } });
    st.open = opened ? key : null;
    if (opened) st.mode = mode;
    return opened;
  }
  // A reorder or remove can change the open section's number: the panel refreshes its header in place (same key = no re-bind).
  function refreshListPanel(a) {
    const st = listState(a.screen);
    if (!st.open) return;
    if (!currentPanel()) { st.open = null; st.walking = false; return; }
    if (a.walk && st.step === 'q') { openWalkStep(a); return; }
    openListPanel(a, st.open, st.mode || 'edit');
  }
  function stepWalk(a, key, dir) {
    const st = listState(a.screen), walk = walkKeys(a), i = walk.indexOf(key);
    if (dir > 0) st.checked.add(key);
    const to = i + dir;
    if (to >= 0 && to < walk.length) { st.idx = to; openListPanel(a, walk[to], 'walk'); return; }
    st.walking = false; st.open = null;
    closeSectionPanels();
    if (dir > 0) finishList(a); else ui.languageFocus = 'jf-lc-walk';
  }
  function closeListDropdown(a) {
    const st = listState(a.screen);
    st.dd = false; st.hover = null; st.previewEl = null;
    a.clearPreview();
  }
  function removeListRow(a, key, walkAt = -1) {
    const st = listState(a.screen), rows = a.rows(), at = rows.findIndex(row => row.key === key), row = rows[at];
    if (!row?.removable || row.locked) return;
    if (st.open === key) { closeSectionPanels(); st.open = null; }
    a.clearPreview();
    a.remove(key);
    st.added.delete(key); st.checked.delete(key);
    if (st.flag?.key === key) st.flag = null;
    // Vision's own delete can close the third panel too (Promo cards always does), even for another section.
    refreshListPanel(a);
    // Undo (Gal, Nov 29) where the screen can put the row back exactly as it was.
    const undo = a.undoRemove ? () => { a.undoRemove(key); restoreWalkKey(a, key, walkAt); ui.languageFocus = `jf-lc-row-${lcId(key)}`; render(); } : null;
    ctx.showToast?.(`${row.name} removed.`, undo ? { actionLabel: 'Undo', onAction: undo } : {});
    const after = a.rows(), next = after[Math.min(at, after.length - 1)];
    ui.languageFocus = next?.removable && !next.locked ? `jf-lc-remove-${lcId(next.key)}` : 'jf-lc-add';
  }
  // "Looks good as is" and the last Next: the adapter checks the screen first, so "<Noun> done" never contradicts it.
  function finishList(a) {
    const st = listState(a.screen);
    closeListDropdown(a);
    if (st.open || st.walking) { closeSectionPanels(); st.open = null; st.walking = false; }
    const check = a.valid();
    // Back on a finished walk screen, the merchant sees its list (the end), not the start again.
    if (a.walk) st.step = 'end';
    if (check.ok) { st.view = 'list'; st.flag = null; finishTask(a.screen); return true; }
    const row = check.key && a.rows().find(r => r.key === check.key);
    st.flag = { key: row ? row.key : null, message: check.message || model.reason(a.screen), short: check.short, action: check.action };
    ui.languageFocus = row?.editable && !row.locked ? (check.action ? 'jf-lc-alert-go' : `jf-lc-row-${lcId(row.key)}`) : 'jf-q-title';
  }
  function moveListRow(a, key, dir) {
    const rows = a.rows(), name = rows.find(row => row.key === key)?.name || 'Section';
    const pinned = rows.filter(row => row.pinned).map(row => row.key), movable = rows.filter(row => !row.pinned).map(row => row.key);
    const i = movable.indexOf(key), j = i + dir;
    if (i < 0) return;
    if (j < 0 || j >= movable.length) { announceList(`${name} is already ${dir < 0 ? 'first' : 'last'}.`); return; }
    [movable[i], movable[j]] = [movable[j], movable[i]];
    reorderList(a, [...pinned, ...movable], key);
  }
  function reorderList(a, keys, key) {
    const st = listState(a.screen), name = a.rows().find(row => row.key === key)?.name || 'Section';
    st.flag = null;
    a.reorder(keys);
    refreshListPanel(a);
    const now = a.rows().filter(row => !row.unnumbered).map(row => row.key);
    announceList(`${name} moved to position ${now.indexOf(key) + 1} of ${now.length}.`);
    ui.languageFocus = `jf-lc-handle-${lcId(key)}`;
    render();
  }
  // Same live region as Vision's own drag handles (reordering.js), so moves are read out the same way.
  function announceList(message) {
    let region = document.getElementById('reorder-status');
    if (!region) { region = Object.assign(document.createElement('div'), { id: 'reorder-status', className: 'visually-hidden' }); region.setAttribute('role', 'status'); region.setAttribute('aria-live', 'polite'); document.body.append(region); }
    region.textContent = '';
    requestAnimationFrame(() => { region.textContent = message; });
  }
  function listAction(action, value) {
    const screen = activeList();
    if (!screen) return;
    const a = listAdapter(screen), st = listState(screen);
    if (action !== 'lc-dd') st.flag = null;
    if (action === 'lc-dd' && a.walk && (st.step === 'q' || st.step === 'add')) { walkGo(a, 'add'); ui.languageFocus = 'jf-l3-title'; }
    else if (action === 'lc-dd') {
      // Menu's only addition is a new category (Gal, Dec 1): "Add a category" adds it at once, unless one can be put back.
      const only = a.directAdd && !st.dd ? a.addable().filter(o => !o.locked) : [];
      if (only.length === 1) { listAction('lc-add', only[0].key); return; }
      if (st.dd) closeListDropdown(a);
      // The walk's tiles float over the card (Gal, Dec 1); the button only needs to be in view.
      else { st.dd = true; requestAnimationFrame(() => document.getElementById(a.walk ? 'jf-lc-addwrap' : 'jf-lc-dd')?.scrollIntoView({ block: 'nearest', behavior: 'auto' })); }
      ui.languageFocus = 'jf-lc-add';
    }
    else if (action === 'lc-add') {
      const option = a.addable().find(o => o.key === value);
      if (!option || option.locked) return;
      closeListDropdown(a);
      if (option.flow) {
        if (ui.full) { st.open = null; closeSectionPanels(); }
        // A flow (More's "A page of your own") takes the column, so a walk in progress ends first (Dec 1).
        if (a.walk && (st.step === 'q' || st.step === 'add')) { st.step = 'end'; st.open = null; document.body.classList.remove('jf-sp-folded'); if (currentPanel()) closeSectionPanels(); }
        ui.languageFocus = a.startFlow(value) || 'jf-q-title'; render(); return;
      }
      const real = a.commit(value);
      if (real) {
        if (a.walk) {
          const id = option.tile || option.key;
          st.tiles ||= {};
          st.tiles[id] ||= { option, reals: [] };
          st.tiles[id].reals.push(real); st.tiles[id].last = real;
        }
        st.added.add(real); st.checked.delete(real); st.walking = false;
        if (a.quietAdd) {
          // More (Gal, Dec 1): the page lands on the phone as a tile, and its row in the list asks to be set up; the next columns open only when she clicks it.
          ui.languageFocus = `jf-lc-row-${lcId(real)}`; ui.flash = a.target(real);
          if (st.step === 'add') { const pq = document.querySelector('#jf-sp-fields .jf-wk-pq.is-walk'); if (pq) pq.outerHTML = walkAddFields(a); }
          requestAnimationFrame(() => {
            document.getElementById(`jf-lc-row-${lcId(real)}`)?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
            document.querySelector(a.target(real))?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
          });
        } else {
          const opened = openListPanel(a, real, 'setup');
          if (opened && !st.pulsed) { st.pulsed = true; pulseOnce(real); }
          ui.languageFocus = opened ? 'jf-l3-title' : `jf-lc-row-${lcId(real)}`;
        }
      } else ui.languageFocus = 'jf-lc-add';
    } else if (action === 'lc-row') {
      const row = a.rows().find(r => r.key === value);
      if (!row || !row.editable || (row.locked && !a.walk)) return;
      // The walk's list (and "Added:" links): a row opens its settings beside the card; clicking it again closes them.
      if (a.walk && (st.step === 'q' || st.step === 'add')) {
        const i = walkKeys2(a).indexOf(value);
        if (i >= 0) { walkGo(a, 'q', i); ui.languageFocus = 'jf-l3-title'; }
        // A section added on the last stop keeps the walk there; anything else ends the walk and opens its settings.
        else { if (st.step !== 'add') walkGo(a, 'end'); openListPanel(a, value, st.added.has(value) && !st.checked.has(value) ? 'setup' : 'edit'); ui.languageFocus = 'jf-l3-title'; }
      }
      else if (a.walk || ui.full) {
        closeListDropdown(a);
        if (st.open === value) { closeSectionPanels(); st.open = null; ui.languageFocus = `jf-lc-row-${lcId(value)}`; }
        else { openListPanel(a, value, st.added.has(value) && !st.checked.has(value) ? 'setup' : 'edit'); ui.languageFocus = 'jf-l3-title'; }
      }
      else if (st.walking) { const i = walkKeys(a).indexOf(value); if (i < 0) return; st.idx = i; openListPanel(a, value, 'walk'); }
      else if (st.open === value) { closeSectionPanels(); st.open = null; ui.languageFocus = `jf-lc-row-${lcId(value)}`; }
      else if (st.added.has(value) && !st.checked.has(value)) { closeListDropdown(a); openListPanel(a, value, 'setup'); }
      else {
        // Clicking a row is "Check each section" from that row (Gal, Nov 29): one way through, one blue button at a time.
        const i = walkKeys(a).indexOf(value);
        if (i < 0) return;
        closeListDropdown(a);
        st.walking = true; st.idx = i;
        if (!openListPanel(a, value, 'walk')) st.walking = false;
      }
    } else if (action === 'lc-remove') removeListRow(a, value);
    else if (action === 'lc-walk') {
      const walk = walkKeys(a);
      if (!walk.length) return;
      closeListDropdown(a);
      st.walking = true; st.idx = 0;
      if (!openListPanel(a, walk[0], 'walk')) st.walking = false;
    } else if (action === 'lc-stop') { st.walking = false; st.open = null; closeSectionPanels(); ui.languageFocus = 'jf-lc-walk'; }
    else if (action === 'lc-skip') { if (finishList(a)) return; }
    render();
  }
  // Leaving a list screen any way (sidebar, Overview, Full editor, Pause here, Edit answers, Start over) leaves nothing
  // behind: no preview on the phone, no open panel, no open dropdown (QA D2). Checked and added rows are kept.
  function leaveLists() {
    for (const [key, a] of Object.entries(LIST_SCREENS)) {
      const st = listState(key);
      st.dd = false; st.hover = null; st.previewEl = null; st.open = null; st.walking = false; st.flag = null;
      if (st.step === 'q' || st.step === 'add') st.step = 'end';
      a.clearPreview();
      a.leave?.();
    }
    closeSectionPanels();
    document.getElementById('jf-list-pins')?.remove();
  }
  // Pointing at (or tabbing to) a dropdown option previews it on the phone; it is never added until clicked.
  function previewFromList(key) {
    const screen = activeList();
    if (!screen) return;
    const a = listAdapter(screen), st = listState(screen);
    if ((!st.dd && !(a.walk && st.step === 'add' && !st.open)) || st.hover === key) return;
    st.hover = key;
    a.clearPreview();
    st.previewEl = key ? a.preview(key) : null;
    document.querySelectorAll('#jf-lc-dd .jf-lc-opt').forEach(o => o.classList.toggle('is-previewing', !!key && o.dataset.lcPreview === key));
    requestAnimationFrame(syncListPins);
  }
  document.addEventListener('pointerover', event => {
    const option = event.target.closest?.('#jf-lc-dd .jf-lc-opt');
    if (option) previewFromList(option.dataset.lcPreview || null);
  });
  document.addEventListener('pointerout', event => {
    if (event.target.closest?.('#jf-lc-dd') && !event.relatedTarget?.closest?.('#jf-lc-dd')) previewFromList(null);
  });
  document.addEventListener('focusin', event => {
    const option = event.target.closest?.('#jf-lc-dd .jf-lc-opt');
    if (option) previewFromList(option.dataset.lcPreview || null);
    else if (!event.target.closest?.('#jf-lc-dd')) previewFromList(null);
  });
  document.addEventListener('click', event => {
    const screen = activeList();
    if (!screen || !listState(screen).dd || event.target.closest?.('#jf-lc-addwrap')) return;
    closeListDropdown(listAdapter(screen));
    render();
  });
  // Keyboard: Escape closes the dropdown before anything else sees it (pickers, side panels); arrows move through it;
  // Alt+ArrowUp/Down on a drag handle moves the row, like Vision's own handles.
  addEventListener('keydown', event => {
    if (!event.isComposing && event.target.matches?.('.jf-tab-name') && ['Escape', 'Enter'].includes(event.key)) {
      event.preventDefault(); event.stopImmediatePropagation();
      if (event.key === 'Escape') event.target.value = '';
      const button = event.target.closest('[data-rail-tab]').querySelector('.jf-tab-rename');
      event.target.blur();
      document.getElementById(button.id)?.focus({ preventScroll: true });
      return;
    }
    const tab = event.target.closest?.('[data-rail-tab]');
    if (tab && event.altKey && ['ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault(); event.stopImmediatePropagation();
      const key = tab.dataset.railTab;
      moveRailTab(key, model.navigation().tabs.indexOf(key) + (event.key === 'ArrowUp' ? -1 : 1));
      return;
    }
    const screen = activeList();
    if (!screen) return;
    const a = listAdapter(screen), st = listState(screen);
    if (event.key === 'Escape' && st.dd && !event.defaultPrevented) {
      event.preventDefault(); event.stopImmediatePropagation();
      closeListDropdown(a); ui.languageFocus = 'jf-lc-add'; render();
      return;
    }
    const handle = event.target.closest?.('[data-lc-handle]');
    if (handle && event.altKey && ['ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault(); event.stopImmediatePropagation();
      moveListRow(a, handle.dataset.lcHandle, event.key === 'ArrowUp' ? -1 : 1);
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey || !event.target.closest?.('#jf-lc-addwrap')) return;
    if (!st.dd && event.key === 'ArrowDown' && event.target.id === 'jf-lc-add') {
      event.preventDefault(); st.dd = true; render();
      document.querySelector('#jf-lc-dd .jf-lc-opt')?.focus();
      return;
    }
    if (!st.dd || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const items = [...document.querySelectorAll('#jf-lc-dd .jf-lc-opt')];
    if (!items.length) return;
    const at = items.indexOf(event.target);
    const to = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : event.key === 'ArrowDown' ? (at + 1) % items.length : at <= 0 ? items.length - 1 : at - 1;
    event.preventDefault();
    items[to].focus();
  }, true);
  // Pointer drag on the ⠿ handle: the row follows the pointer, the others make room, and the drop reorders for real.
  let listDrag = null;
  document.addEventListener('pointerdown', event => {
    const handle = event.target.closest?.('#jf-lc-list [data-lc-handle], .jf-tab-grip');
    const tab = handle?.closest('[data-rail-tab]');
    const screen = activeList();
    if (!handle || (!screen && !tab) || event.button !== 0) return;
    const row = tab || handle.closest('.jf-lc-row'), list = row.parentElement;
    const rows = [...list.querySelectorAll(tab ? ':scope > [data-rail-tab]' : ':scope > .jf-lc-row:not(.is-pinned)')];
    const from = rows.indexOf(row);
    if (from < 0) return;
    event.preventDefault();
    handle.focus({ preventScroll: true });
    handle.setPointerCapture?.(event.pointerId);
    listDrag = { screen, list, row, rows, rects: rows.map(r => r.getBoundingClientRect()), from, to: from, startY: event.clientY, id: event.pointerId, moved: false };
  });
  document.addEventListener('pointermove', event => {
    const d = listDrag;
    if (!d || event.pointerId !== d.id) return;
    const dy = event.clientY - d.startY;
    if (!d.moved && Math.abs(dy) < 5) return;
    if (!d.moved) { d.moved = true; d.row.classList.add('is-dragging'); d.list.classList.add('is-sorting'); }
    d.row.style.transform = `translateY(${dy}px)`;
    const own = d.rects[d.from], mid = own.top + own.height / 2 + dy;
    d.to = d.rects.filter((r, i) => i !== d.from && r.top + r.height / 2 < mid).length;
    d.rows.forEach((r, i) => {
      if (i === d.from) return;
      const shift = d.from < d.to && i > d.from && i <= d.to ? -own.height : d.from > d.to && i < d.from && i >= d.to ? own.height : 0;
      r.style.transform = shift ? `translateY(${shift}px)` : '';
    });
  });
  const endListDrag = (event, cancel) => {
    const d = listDrag;
    if (!d || event.pointerId !== d.id) return;
    listDrag = null;
    d.rows.forEach(r => { r.style.transform = ''; });
    d.row.classList.remove('is-dragging'); d.list.classList.remove('is-sorting');
    if (cancel || !d.moved || d.to === d.from || activeList() !== d.screen) return;
    if (d.row.dataset.railTab) { moveRailTab(d.row.dataset.railTab, d.to); return; }
    const a = listAdapter(d.screen), rows = a.rows();
    const movable = rows.filter(row => !row.pinned).map(row => row.key), key = d.row.dataset.lcKey;
    movable.splice(movable.indexOf(key), 1);
    movable.splice(d.to, 0, key);
    reorderList(a, [...rows.filter(row => row.pinned).map(row => row.key), ...movable], key);
  };
  document.addEventListener('pointerup', event => endListDrag(event, false));
  document.addEventListener('pointercancel', event => endListDrag(event, true));
  // After the engine's own keydown listener, so the dropdown's Escape is handled before the panels see it.
  initSectionPanels({ ctx });
  ctx.openCustomPagePanel = options => ui.full && ui.task === 'pages' && !ui.setupView && openSectionPanel(options);
  // Vision closed the open panel by itself (a Promo cards delete, its ‹ on an item, …): the list stops saying it's open.
  document.addEventListener('jf:section-panel-closed', event => {
    const screen = activeList(), st = screen && listState(screen);
    if (!st?.open || st.open !== event.detail?.key) return;
    st.open = null; st.walking = false;
    render();
  });
  // Numbered badges on the live phone, matching the list (the wizard's Q5 pins are wizard-only). Like Q5 they sit beside
  // the phone, level with each section; when the phone has no room beside it (narrow screens, side panels open) they sit
  // on each section's top-left corner instead. A preview gets the next number, dashed.
  function syncListPins() {
    const screen = activeList(), stage = document.getElementById('device-stage');
    let layer = document.getElementById('jf-list-pins');
    const a = screen && listAdapter(screen), st = screen && listState(screen);
    // A screen whose rows open other pages (More) brings the phone back to itself once nothing is open.
    if (a?.home && !st.open && !st.dd && !a.inFlow?.() && document.querySelector('#app-shell .app-page.active')?.dataset.page !== a.home) model.show(a.home);
    const page = a && !a.inFlow?.() ? document.querySelector(`#app-shell .app-page[data-page="${a.home || a.screen}"]`) : null;
    if (!a || a.noPins || st.view !== 'list' || !stage || !page?.classList.contains('active')) { layer?.remove(); return; }
    if (!layer) { layer = document.createElement('div'); layer.id = 'jf-list-pins'; layer.setAttribute('aria-hidden', 'true'); stage.append(layer); }
    const box = stage.getBoundingClientRect(), scale = box.width / (stage.offsetWidth || 1);
    const shell = document.getElementById('app-shell').getBoundingClientRect();
    const floor = Math.min(document.getElementById('bottom-nav')?.getBoundingClientRect().top || shell.bottom, shell.bottom);
    const area = document.getElementById('preview-area')?.getBoundingClientRect();
    const frame = document.getElementById('device-frame')?.getBoundingClientRect() || box;
    // Pins on each item when items sit side by side (More's grid), else beside the phone when there's room. On Home and
    // Rewards the pins are the sections' names, not numbers (Gal, Nov 30: numbers read as steps), so they need more room.
    const tags = !!a.walk;
    const beside = !a.pinsOnItems && !!area && frame.left - area.left >= (tags ? 160 : 52);
    layer.classList.toggle('is-beside', beside);
    const pin = (els, n, kind) => {
      if (tags) n = `<i>${n}</i>`;
      const parts = els.filter(el => el?.isConnected && el.getClientRects().length).map(el => el.getBoundingClientRect()).filter(r => r.width && r.height);
      if (!parts.length) return '';
      const top = Math.max(Math.min(...parts.map(r => r.top)), shell.top), bottom = Math.min(Math.max(...parts.map(r => r.bottom)), floor);
      if (bottom - top < 18) return '';
      if (beside) return `<span class="jf-pin ${kind}" style="top:${((top + Math.min((bottom - top) / 2, 26) - box.top) / scale).toFixed(1)}px">${n}</span>`;
      const x = (Math.max(Math.min(...parts.map(r => r.left)) - 10, shell.left + 2) - box.left) / scale, y = (Math.max(top - 9, shell.top + 2) - box.top) / scale;
      return `<span class="jf-pin ${kind}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px">${n}</span>`;
    };
    const rows = a.rows().filter(r => !r.unnumbered);
    const focus = st.open || (a.walk && st.step === 'q' ? walkKeys2(a)[st.qi] : null);
    // With a panel open the phone sits right and the tags would land on the sections, so only the one in focus keeps its tag.
    let html = rows.map((r, i) => tags && !beside && r.key !== focus ? '' : pin(phoneTargets(a.target(r.key)), tags ? esc(r.name) : i + 1, `${tags ? 'is-tag' : ''} ${tags && r.key === focus ? 'is-on' : ''}`)).join('');
    if (a.previewKey() && st.previewEl) html += pin([st.previewEl], tags ? esc(a.addable().find(o => o.key === a.previewKey())?.name || 'New') : rows.length + 1, `is-preview ${tags ? 'is-tag' : ''}`);
    if (layer.innerHTML !== html) layer.innerHTML = html;
  }
  // Rewards and Locations as question cards (Gal, 2026-11-29). Their content comes from Hub, so the questions cover only
  // what the merchant decides here; every answer drives Vision's real controls (hidden behind the card in question mode).
  const qIcon = d => `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
  const Q_ICON = {
    order: qIcon('<path d="M4.5 7h11l-1 10h-9z"/><path d="M7.5 7V5.5a2.5 2.5 0 0 1 5 0V7"/>'),
    search: qIcon('<circle cx="9" cy="9" r="5"/><path d="m13 13 4 4"/>'),
    filters: qIcon('<rect x="2.5" y="7" width="7" height="6" rx="3"/><rect x="11" y="7" width="6.5" height="6" rx="3"/>'),
    meta: qIcon('<circle cx="10" cy="10" r="6.5"/><path d="M10 6.5V10l2.5 1.5"/>'),
    nav: qIcon('<path d="M16.5 3.5 3.5 9l5.5 2 2 5.5z"/>'),
    web: qIcon('<circle cx="10" cy="10" r="7"/><path d="M3 10h14M10 3c2 2.2 2.8 4.5 2.8 7s-.8 4.8-2.8 7c-2-2.2-2.8-4.5-2.8-7S8 5.2 10 3z"/>'),
    qr: qIcon('<rect x="3.5" y="3.5" width="5" height="5" rx="1"/><rect x="11.5" y="3.5" width="5" height="5" rx="1"/><rect x="3.5" y="11.5" width="5" height="5" rx="1"/><path d="M11.5 11.5h2v2h-2zM15 15h1.5v1.5H15z"/>'),
    code: qIcon('<rect x="3.5" y="3" width="13" height="9" rx="1.5"/><path d="M6 15.5h8M7.5 7.5h5"/>'),
  };
  // Online ordering (Gal, 2026-11-29; mock-up editor-entry frame 8): how Members order, then connect the provider or add the
  // website. The provider's setup is Vision's real Settings › Online ordering, docked beside the card (openOrderingPanel).
  const ORDER_WAYS = [['native', 'order', 'In the app', 'Members order and pay without leaving your app. Works with Deliverect and other providers.'],
    ['website', 'web', 'On my ordering website', 'Your Order tab opens your website inside the app.'],
    ['later', 'meta', 'Decide later', 'Your draft keeps a sample Order screen. Nothing goes live until it’s connected.']];
  // One question that stays put (Gal, Nov 29): the answer's setup opens in the third column beside it (Vision's real
  // provider steps for "In the app", the website panel for "On my ordering website"), and its result shows under the answer.
  function orderQuestions() {
    const kind = s.order.kind, picked = kind || (s.order.deferred ? 'later' : '');
    const docked = document.body.classList.contains('jf-oo-side');
    const connected = kind === 'native' && !!s.order.connected, saved = kind === 'website' && !!safeURL(s.order.url);
    const provider = esc(ui.ooProvider || 'Your provider');
    const places = Object.values(ctx.exportOrderingState?.().locations || {}).filter(Boolean).length;
    const help = s.order.helpAsked ? '<p class="jf-qok" id="jf-oo-help" role="status">✓ A Como ordering specialist will contact you.</p>' : '<button type="button" class="jf-qlink" data-j-action="q-oo-help" id="jf-oo-help">Ask a Como ordering specialist</button>';
    const status = {
      native: connected
        ? `<p class="jf-qok">✓ ${provider} is connected · ${places} ${places === 1 ? 'location takes' : 'locations take'} online orders</p><button type="button" class="jf-qlink" data-j-action="q-oo-connect" data-value="admin" id="jf-oo-review">Review ordering settings</button>`
        : `<p class="jf-qhint">${docked && ui.ooDock === 'vision' ? 'Connect your provider in the panel on the right.' : 'Connect your provider. Its setup opens on the right.'} You’ll need its account ID and API key.</p>
          <div class="jf-qstack">${docked && ui.ooDock === 'vision' ? '' : button('q-oo-connect', 'Connect my provider', 'id="jf-oo-connect"')}${help}</div>`,
      website: saved
        ? `<p class="jf-qok">✓ Your Order tab opens ${esc(s.order.url)}</p><button type="button" class="jf-qlink" data-j-action="q-oo-web" id="jf-oo-web-change">Change the link</button>`
        : docked && ui.ooDock === 'web' ? '<p class="jf-qhint">Add your website address in the panel on the right.</p>' : `<div class="jf-qstack">${button('q-oo-web', 'Add my website', 'id="jf-oo-web-open"')}</div>`,
      later: '<p class="jf-qhint">Your draft keeps a sample Order screen. Come back to it any time from your screens list.</p>',
    }[picked] || '';
    const options = ORDER_WAYS.map(([value, icon, title, sub]) => qOpt('method', value, Q_ICON[icon], title, sub, picked === value, `id="jf-oo-${value}"`)
      + (picked === value && status ? `<div class="jf-oo-status" id="jf-oo-status">${status}</div>` : '')).join('');
    return [{ id: 'how', label: 'How', title: 'How do Members order online?', why: 'You said yes to ordering in setup. This picks how it works.', hl: '', blocked: !picked,
      body: `<div class="jf-qopts">${options}</div>`,
      // While a setup panel is open beside the card, its button is the one blue button; the card's forward stays quiet.
      quiet: docked,
      nextLabel: (kind === 'native' && !connected) || (kind === 'website' && !saved) ? 'Do it later' : '',
      summary: kind === 'native' ? (connected ? `Connected · ${places} ${places === 1 ? 'location' : 'locations'}` : 'Not connected yet') : kind === 'website' ? (saved ? esc(s.order.url) : 'Not added yet') : picked === 'later' ? 'Later' : 'Not chosen' }];
  }
  // "On my ordering website": the address in a panel of its own, docked where the provider's steps dock.
  function openWebPanel() {
    if (ui.ooDock === 'vision') document.getElementById('sm-close')?.click();
    ui.ooDock = 'web';
    document.body.classList.add('jf-oo-side');
    let panel = document.getElementById('jf-oo-web');
    if (!panel) {
      panel = document.createElement('section');
      panel.id = 'jf-oo-web';
      panel.setAttribute('aria-labelledby', 'jf-oo-web-title');
      document.body.append(panel);
    }
    panel.innerHTML = `<header class="jf-oow-head"><div><h2 id="jf-oo-web-title">Your ordering website</h2><p>Members order on your website without leaving the app. Your Order tab opens it.</p></div>
        <button type="button" class="jf-oow-x" data-j-action="q-oo-web-close" aria-label="Close the website panel"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></header>
      <div class="jf-oow-body">
        <label class="jf-oow-label" for="jf-oo-url">Ordering website address</label>
        <input class="jf-oow-input" id="jf-oo-url" type="url" dir="ltr" data-j-field="order-url" value="${esc(ui.draftURL ?? s.order.url ?? '')}" placeholder="https://your-business.com/order" aria-describedby="jf-oo-web-msg">
        <p class="jf-oow-msg" id="jf-oo-web-msg" role="status"></p>
        <p class="jf-oow-hint">Use the full address, starting with https://. Members stay signed in while they order, and your menu and prices stay on your website.</p>
      </div>
      <footer class="jf-oow-foot"><button type="button" class="br-button" data-j-action="q-oo-web-close">Cancel</button>${button('q-oo-url', safeURL(s.order.url) ? 'Update the link' : 'Use this link', 'id="jf-oo-url-save"', true)}</footer>`;
    placeOrderingPanel();
    requestAnimationFrame(() => { placeOrderingPanel(); document.getElementById('jf-oo-url')?.focus({ preventScroll: true }); });
  }
  function closeWebPanel() {
    document.getElementById('jf-oo-web')?.remove();
    if (ui.ooDock !== 'web') return;
    ui.ooDock = null;
    document.body.classList.remove('jf-oo-side');
  }
  function openOrderingPanel(step) {
    closeWebPanel();
    ui.ooDock = 'vision';
    document.body.classList.add('jf-oo-side');
    window.openSettings?.('online-ordering', step);
    document.querySelector('#settings-modal .sm-modal')?.setAttribute('aria-modal', 'false');
    placeOrderingPanel();
    // Keyboard users land in the panel; the page beside it stays usable (accessibility.js treats it as non-modal).
    requestAnimationFrame(() => { placeOrderingPanel(); const modal = document.querySelector('#settings-modal .sm-modal'); if (modal) { modal.tabIndex = -1; modal.focus({ preventScroll: true }); } });
  }
  // The docked dialog covers the third column exactly: from the question card to the phone.
  function placeOrderingPanel() {
    const modal = ui.ooDock === 'web' ? document.getElementById('jf-oo-web') : document.querySelector('#settings-modal .sm-modal');
    if (!modal) return;
    if (!document.body.classList.contains('jf-oo-side')) { modal.style.removeProperty('left'); modal.style.removeProperty('top'); modal.style.removeProperty('width'); modal.style.removeProperty('height'); return; }
    const card = document.querySelector('.workspace > .config-column')?.getBoundingClientRect(), phone = document.getElementById('preview-area')?.getBoundingClientRect();
    if (!card || !phone) return;
    Object.assign(modal.style, { left: `${card.right}px`, top: `${card.top}px`, width: `${Math.max(320, phone.left - card.right)}px`, height: `${card.height}px` });
  }
  const LOC_PARTS = [['search', 'Search branches', 'A search bar at the top', '.search-bar'], ['filters', 'Filter chips', 'Open now, Dine-in, Takeout and more', '.filter-chips'], ['meta', 'Opening hours & distance', 'Under each branch name', '.loc-card .meta'], ['nav', 'Navigate button', 'Opens directions in the Member’s maps app', '.loc-card .nav-btn']];
  const locToggle = sel => [...document.querySelectorAll('#cp-locations .toggle[data-bind]')].find(toggle => toggle.dataset.bind.trim().endsWith(sel));
  function locationsQuestions() {
    const on = LOC_PARTS.filter(([, , , sel]) => locToggle(sel)?.classList.contains('on'));
    return [
      { id: 'show', label: 'Branch cards', title: 'What should Members see for each branch?', why: 'Your branches, addresses and hours come from Hub, sorted by distance. Choose what this screen shows.',
        // Nothing outlined by default (eight outlines read as noise); pointing at an option outlines just that part.
        hl: '',
        body: `<div class="jf-qopts jf-qopts-multi">${LOC_PARTS.map(([value, title, sub, sel]) => qOpt('q-loc', value, Q_ICON[value], title, sub, locToggle(sel)?.classList.contains('on'), `id="jf-loc-${value}" data-j-target="${esc(`.app-page[data-page="locations"] ${sel}`)}"`)).join('')}</div>`,
        summary: on.map(([, title]) => title).join(' · ') || 'Branch list only' },
    ];
  }
  // The heading to focus when a screen opens: question card, checklist card, or a form step's own title.
  const titleFor = key => cardScreen(key) ? 'jf-q-title' : FORM_TASKS.includes(key) ? 'jf-task-title' : 'jf-cl-title';
  // My QR (Gal, Nov 29): only when the merchant put it in the menu bar. One yes/no: the Member code under the QR code.
  function qrQuestions() {
    const show = !s.qrHideCode;
    return [{ id: 'code', label: 'Member code', title: 'Show the Member code under the QR code?', why: 'Members open My QR at the counter to earn and use rewards. Staff can type the code in when the scanner can’t read the QR code.',
      hl: show ? '.phone-modal[data-modal="qr"] .qr-id' : '.phone-modal[data-modal="qr"] .qr-box',
      body: `<div class="jf-qopts">${qOpt('q-qr', 'show', Q_ICON.code, 'Yes, show the code', 'The QR code with the Member’s number under it', show, 'id="jf-qr-show"')}
        ${qOpt('q-qr', 'hide', Q_ICON.qr, 'No, just the QR code', 'A cleaner screen', !show, 'id="jf-qr-hide"')}</div>`,
      summary: show ? 'QR code and Member code' : 'QR code only' }];
  }
  function questionsFor(key) { return ({ branding: brandingQuestions, order: orderQuestions, locations: locationsQuestions, qr: qrQuestions })[key](); }
  function questionCard() {
    const key = ui.returnTask, list = questionsFor(key), label = esc(model.tasks().find(item => item.key === key)?.label || model.label(key));
    const following = nextTaskAfter(key);
    // No summary card after the last question (Gal, Nov 29): finishing goes straight to the next screen, and coming back
    // to a finished screen shows its last question.
    if (qIndex(key) >= list.length) ui.q[key] = list.length - 1;
    const i = qIndex(key), item = list[i], last = i === list.length - 1;
    const nextLabel = item.nextLabel || (ui.full && last ? 'Done' : last ? (following ? `Next: ${esc(following.label)} →` : 'Review your app →') : 'Next');
    const moreName = { logo: 'logo', font: 'font', corners: 'shape and icon' }[item.id] || 'color and background';
    // Celia, Nov 30: "too hidden". The button names what's behind it.
    const moreWhat = { font: 'separate fonts for titles and body text', colors: 'background, card, bar, text and icon colors', background: 'gradient, photo, strength and grain', corners: 'button corners and icon look' }[item.id];
    return `<div class="jf-qcard"><div class="jf-qhead"><span>${label}<span class="visually-hidden">, question ${i + 1} of ${list.length}</span></span><span class="jf-qdots" aria-hidden="true">${list.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'on' : ''}"></i>`).join('')}</span></div>
      <h2 class="jf-qtitle" id="jf-q-title" tabindex="-1">${item.title}</h2><p class="jf-qwhy">${item.why}</p>
      ${item.body}
      ${item.more ? `<button type="button" class="jf-qmore-btn" id="jf-q-more" data-j-action="q-more" data-value="${item.more}"><svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M3 6h9M15 6h2M3 14h3M9 14h8"/><circle cx="13.5" cy="6" r="1.8"/><circle cx="7.5" cy="14" r="1.8"/></svg>${moreWhat ? `More: ${esc(moreWhat)}` : `More ${esc(moreName)} settings`}</button>` : ''}
      <div class="jf-qfoot">${i ? `<button type="button" class="jf-qback" data-j-action="q-step" data-value="${i - 1}">Back</button>` : key === 'branding' ? `<button type="button" class="jf-qskip" id="jf-q-skip" data-j-action="q-finish">Looks good, skip${following ? ` to ${esc(following.label)}` : ''}</button>` : '<span></span>'}${last ? button('q-finish', nextLabel, `id="jf-q-forward" ${item.blocked ? 'disabled' : ''}`, !item.quiet) : button('q-step', nextLabel, `data-value="${i + 1}" id="jf-q-forward" ${item.blocked ? 'disabled' : ''}`, !item.quiet)}</div></div>`;
  }
  function qHighlight() {
    document.querySelectorAll('.jf-phone-editing, .jf-phone-dim, .jf-wk-hidden').forEach(el => el.classList.remove('jf-phone-editing', 'jf-phone-dim', 'jf-wk-hidden'));
    if (!(ui.stage === 'editor' && ui.deep && !ui.setupView && cardScreen(ui.returnTask))) return;
    const adapter = listAdapter(ui.returnTask);
    if (adapter) {
      // A list screen outlines the section whose panel is open (the preview outlines itself, dashed). On a walk question,
      // the section being asked about is outlined and the others fade.
      const st = listState(ui.returnTask), asking = adapter.walk && st.step === 'q' ? walkKeys2(adapter)[st.qi] : null, focus = st.open || asking;
      const found = focus && st.view === 'list' ? phoneTargets(adapter.target(focus)) : [];
      found.forEach(el => el.classList.add('jf-phone-editing'));
      if (asking && !adapter.noDim) adapter.rows().filter(r => r.key !== focus).forEach(r => phoneTargets(adapter.target(r.key)).forEach(el => { if (!found.includes(el)) el.classList.add('jf-phone-dim'); }));
      // A section the merchant just switched off on its own question stays visible, faded and marked Hidden.
      document.querySelectorAll('.jf-wk-hidden').forEach(el => el.classList.remove('jf-wk-hidden'));
      if (asking && adapter.isOn && !adapter.isOn(asking)) { try { document.querySelectorAll(adapter.target(asking)).forEach(el => el.classList.add('jf-wk-hidden')); } catch {} }
      if (st.outlined !== focus) { st.outlined = focus; found[0]?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
      return;
    }
    const list = questionsFor(ui.returnTask), item = list[qIndex(ui.returnTask)];
    if (item?.hl) phoneTargets(item.hl).forEach(el => el.classList.add('jf-phone-editing'));
  }
  // Leaving a guided screen (sidebar, Overview, Full editor, Pause…) closes the docked ordering panel and discards every
  // list screen's preview, open panel and dropdown (leaveLists).
  function dropPreview() { closeOrderingPanel(); leaveLists(); }
  function closeOrderingPanel() {
    if (ui.ooDock === 'web') closeWebPanel();
    else if (document.body.classList.contains('jf-oo-side')) document.getElementById('sm-close')?.click();
  }
  // One-time orientation on the first guided screen, walk-me style in two clicks (Gal, Nov 29): step 1 lights up the
  // screens list (Next), step 2 the card and the phone together (Got it). Spotlights are holes in one dim SVG layer.
  function syncOrientation() {
    let o = document.getElementById('jf-orient');
    const show = ui.stage === 'editor' && ui.deep && !ui.full && cardScreen(ui.returnTask) && !ui.orientSeen;
    document.body.classList.toggle('jf-orienting', show);
    if (!show) { o?.remove(); return; }
    if (!o) { o = document.createElement('div'); o.id = 'jf-orient'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-labelledby', 'jf-orient-title'); document.body.append(o); }
    const box = sel => document.querySelector(sel)?.getBoundingClientRect();
    const head = box('#jf-side-label'), list = box('#jf-task-collapsed .jf-side-list'), card = box('#jf-cl > .jf-qcard') || box('#jf-cl'), phone = box('#device-frame');
    if (!list || !card || !phone) return;
    const side = { left: list.left, right: list.right, top: head ? head.top : list.top, bottom: list.bottom };
    const pad = 6, gap = 14, tipW = 260, W = innerWidth, H = innerHeight, step = ui.orientStep === 1 ? 1 : 0;
    const hole = r => `<rect x="${Math.round(r.left - pad)}" y="${Math.round(r.top - pad)}" width="${Math.round(r.right - r.left + pad * 2)}" height="${Math.round(r.bottom - r.top + pad * 2)}" rx="14"/>`;
    const ring = (n, r) => `<span class="jf-orient-ring" style="left:${Math.round(r.left - pad)}px;top:${Math.round(r.top - pad)}px;width:${Math.round(r.right - r.left + pad * 2)}px;height:${Math.round(r.bottom - r.top + pad * 2)}px"></span>`;
    const tip = (n, title, text, left, top, arrow, acts = '', first = false) => `<div class="jf-orient-tip ${arrow}" style="left:${Math.round(Math.max(8, Math.min(left, W - tipW - 8)))}px;top:${Math.round(Math.max(8, Math.min(top, H - 200)))}px">
        <h2 class="jf-orient-h" ${first ? 'id="jf-orient-title"' : ''}>${title}</h2><p>${text}</p>${acts}</div>`;
    const holes = step ? [card, phone] : [side];
    const dim = `<svg class="jf-orient-dim" width="${W}" height="${H}" aria-hidden="true" focusable="false"><defs><mask id="jf-orient-mask"><rect width="100%" height="100%" fill="white"/><g fill="black">${holes.map(hole).join('')}</g></mask></defs><rect width="100%" height="100%" mask="url(#jf-orient-mask)"/></svg>`;
    const html = step
      ? `${dim}${ring(2, card)}${ring(3, phone)}
        ${tip(2, 'One card per screen', 'A few quick questions, or the screen’s sections to check. Detailed settings open right beside it.', card.left, card.bottom + pad + gap, 'is-below', '', true)}
        ${tip(3, 'Your live app', 'Every answer shows here right away. Nothing is live until you submit.', Math.max(phone.left - pad - gap - tipW, card.right + pad + 8), phone.top + 110, 'is-left',
          `<div class="jf-orient-acts"><span class="jf-orient-step">2 of 2</span>${button('orient-ok', 'Got it', 'id="jf-orient-ok"', true)}</div>`)}`
      : `${dim}${ring(1, side)}
        ${tip(1, 'Your screens', 'This is your App Builder. We’ll go one screen at a time, and your setup answers are already done.', side.left, side.bottom + pad + gap, 'is-below',
          `<div class="jf-orient-acts"><span class="jf-orient-step">1 of 2</span><button type="button" class="jf-orient-skip" data-j-action="orient-ok" id="jf-orient-ok">Skip</button>${button('orient-next', 'Next', 'id="jf-orient-next"', true)}</div>`, true)}`;
    // The bubbles fade in when a step appears, not on every re-render (resize, scroll).
    o.classList.toggle('is-settled', o.dataset.step === String(step));
    o.dataset.step = String(step);
    if (o._html !== html) { o.innerHTML = html; o._html = html; }
    if (!o.contains(document.activeElement)) document.getElementById(step ? 'jf-orient-ok' : 'jf-orient-next')?.focus({ preventScroll: true });
  }

  // Deep editing collapses the focused task into a narrow left panel beside the real page editor.
  function collapsedTask() {
    const key = ui.returnTask;
    const tasks = model.tasks();
    const index = tasks.findIndex(item => item.key === key);
    const label = esc(tasks[index]?.label || model.label(key));
    const expand = '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M4 3v14M9 6l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return `<div class="jf-collapsed-head"><p class="br-kicker">${index >= 0 ? `Step ${index + 1} of ${tasks.length}` : 'Guided setup'}</p>
        <button type="button" class="jf-collapsed-expand" data-j-action="return-task" aria-label="Expand the ${label} step" title="Expand step">${expand}</button></div>
      <h2 class="jf-collapsed-title">${taskTitle(key)}</h2>
      <p class="jf-collapsed-state">${tasks[index]?.done ? '<span class="jf-collapsed-check">✓</span>' : '<span class="jf-collapsed-live"></span>'}Customizing in depth</p>
      <button type="button" class="jf-collapsed-guide" data-j-action="page-guide">Show me around this page</button>
      <div class="jf-collapsed-foot">${button('return-task','Done customizing','',true)}<small>Back to the ${label} step</small></div>`;
  }
  // Guided steps: the checklist lists concrete tasks on Vision's real controls. The next open task's row gets a quiet
  // highlight, and items tick off only from the merchant's own clicks. A short orientation plays the first time.
  const coachKey = row => row.querySelector('[data-widget-toggle]')?.dataset.widgetToggle || row.querySelector('[data-rw-key]')?.dataset.rwKey
    || row.querySelector('[data-drill]')?.dataset.drill || row.dataset.tileKey || row.dataset.rwBlock || '';
  const rowName = row => (row.querySelector('.w-name')?.firstChild?.textContent || row.querySelector('.w-name')?.textContent || '').trim();
  const configRows = () => [...document.querySelectorAll('.workspace > .config-column .cp-widget-row')].filter(row => (row.getClientRects().length || row.classList.contains('jf-folded')) && coachKey(row));
  const rowOn = row => { const toggle = row.querySelector(':scope > .toggle, :scope > .rw-row-head .toggle'); return !toggle || toggle.classList.contains('on'); };
  function coachItems(key) {
    if (key === 'menu') {
      // Menu tasks follow the real menu state (decision 8: website, PDF upload or manual; ordering has its own step).
      const approach = ctx.menuState?.approach;
      const source = { webview: 'Your menu website', pdf: 'A PDF menu', manual: 'Built by hand' }[approach];
      const items = [{ id: 'menu-source', text: source ? `Menu source: ${source}` : 'Choose where your menu comes from', done: () => !!source,
        now: 'Pick where your menu comes from, below.', target: () => visible('#cp-menu > .ms-screen.active[data-ms="chooser"] .ms-options') }];
      if (approach === 'pdf') items.push({ id: 'menu-pdf', text: 'Upload your menu PDF', now: 'Upload your menu PDF below.', done: () => !!ctx.menuState.pdf?.uploaded, target: () => visible('#ms-pdf-drop') });
      if (approach === 'webview') items.push({ id: 'menu-web', text: 'Connect your menu website', now: 'Paste your menu website address below.', done: () => model.valid('menu'), target: () => visible('#ms-webview-connect') });
      if (approach === 'manual') items.push({ id: 'menu-manual', text: 'Add a category and one item', now: 'Add a menu category and one item below.', done: () => model.valid('menu'),
        target: () => visible('#ms-build-scratch') || visible('#ms-new-category') || visible('#ms-add-category') });
      return items;
    }
    if (HUB_STEPS.includes(key)) return [];
    if (PAGE_STEPS.includes(key)) {
      // About Us / Our Story / Contact Us as their own tab: the docked page editor is the whole screen.
      const field = () => visible('#jf-page-host textarea') || visible('#jf-page-host input:not([type="file"])');
      if (key === 'contact') return [{ id: 'page', text: 'Check your contact details', now: 'Check your contact details below.', target: field }];
      return [{ id: 'page', text: model.valid(key) ? 'Check your story' : 'Write your story', now: 'Write a few lines about your business below.', done: () => model.valid(key) && coachDone(key, 'page'), target: () => visible('#jf-page-host textarea') || field() }];
    }
    if (key === 'more') {
      // More: one item per content page (About, Story, Contact, custom). It ticks once the merchant opened it and it has text.
      const pages = model.morePages();
      if (!pages.length) return [{ id: 'more-add', text: 'Add a page with + Add page', done: () => model.morePages().length > 0, target: () => visible('#cp-more .jf-more-add') }];
      return pages.filter(page => ['about', 'story', 'contact'].includes(page) || page.startsWith('cpage-')).map(page => ({
        id: `more-${page}`, text: `${model.valid(page) ? 'Check' : 'Write'} ${model.label(page)}`, label: model.label(page),
        now: `Click the “${model.label(page)}” tile below${model.valid(page) ? ' to check it' : ' and add its text'}.`,
        done: () => coachDone('more', `more-${page}`) && model.valid(page),
        target: () => visible(`#cp-more .jf-more-tile[data-key="${page}"]`) }));
    }
    // Branding: one to-do per thing. "Add" while it is missing, "Check" once it is there (no duplicate required items).
    if (key === 'branding') return [
      ['brand-logo', s.logo ? 'Check your logo' : 'Add your logo', 'Logo', () => s.logo && coachDone(key, 'brand-logo')],
      ['brand-colours', s.color ? 'Check your colours' : 'Choose your colours', 'Colours', () => s.color && coachDone(key, 'brand-colours')],
      ['brand-launch', 'Check the opening screen', 'Opening screen'],
    ].map(([id, text, label, done]) => ({ id, text, label, done, target: () => visible(`.workspace > .config-column .w-name[data-drill="${id}"]`) }));
    const rows = configRows();
    // Ordering widgets stay locked until ordering is connected, so they can't be a step yet.
    const items = rows.filter(row => rowOn(row) && !(row.matches('.cp-oo-widget.locked') && !document.body.classList.contains('oo-connected'))).slice(0, 4).map(row => ({ id: coachKey(row), text: `Check ${rowName(row)}`, label: rowName(row),
      now: `Click “${rowName(row)}” below to check it.`,
      target: () => { const live = configRows().find(item => coachKey(item) === coachKey(row)); return live && (live.querySelector('.w-edit-icon') || live.querySelector('.w-name')); } }));
    const off = rows.find(row => !rowOn(row) && row.querySelector('.toggle'));
    if (off && ['home', 'rewards'].includes(key)) items.push({ id: 'toggle', text: 'Add a section', optional: true, now: 'Want more on this screen? Add a section with “+ Add Section”. Or choose <b>Done</b>.', target: () => visible(key === 'rewards' ? '#rw-add-block-btn' : '#add-widget-btn') });
    return items;
  }
  const coachDone = (key, id) => ui.visited?.has(`${key}:${id}`);
  const itemDone = (key, item) => item.done ? item.done() : coachDone(key, item.id);
  const coachMark = (key, id) => { (ui.visited ||= new Set()).add(`${key}:${id}`); ui.editingItem = id; };
  const nextItem = () => guidedStep() ? coachItems(ui.returnTask).find(item => !itemDone(ui.returnTask, item) && item.target()) : null;
  const rowOf = el => el?.closest('.cp-widget-row') || el;
  // Guided density: on Home and Rewards, switched-off sections leave the list and are offered at the top of Vision's
  // "+ Add Section" menu ("In your app"). Rows stay in Vision's DOM (order and drag untouched); the Full editor is unaffected.
  // Vision's add menu stops click propagation, so "In your app" items are handled in the capture phase.
  document.addEventListener('click', event => {
    const item = event.target.closest?.('.jf-add-existing[data-j-action="turn-on"]');
    if (!item) return;
    event.stopPropagation();
    item.closest('.cp-add-widget-menu')?.classList.remove('open');
    const row = configRows().find(entry => coachKey(entry) === item.dataset.value);
    if (row && !rowOn(row)) { coachMark(ui.returnTask, 'toggle'); row.querySelector('.toggle')?.click(); }
    setTimeout(() => { applyDensity(); markNext(); refresh(); }, 60);
  }, true);
  const addMenuFor = key => document.querySelector(key === 'rewards' ? '#rw-add-block-menu' : '#add-widget-menu');
  function applyDensity() {
    document.querySelectorAll('.jf-folded').forEach(el => el.classList.remove('jf-folded'));
    document.querySelectorAll('.jf-add-existing').forEach(el => el.remove());
    if (ui.stage !== 'editor' || !guidedStep() || !['home', 'rewards'].includes(ui.returnTask)) return;
    const off = configRows().filter(row => row.querySelector('.toggle') && !rowOn(row));
    const menu = addMenuFor(ui.returnTask);
    if (!off.length || !menu) return;
    off.forEach(row => row.classList.add('jf-folded'));
    menu.insertAdjacentHTML('afterbegin', `<div class="jf-add-existing jf-add-group" role="presentation">In your app</div>
      ${off.map(row => `<button type="button" class="jf-add-existing" data-j-action="turn-on" data-value="${esc(coachKey(row))}"><span class="aw-ic">＋</span> ${esc(rowName(row))}</button>`).join('')}
      <div class="jf-add-existing jf-add-group jf-add-new" role="presentation">New section</div>`);
  }
  // Hand-in-hand pointer (Gal, 2026-11-18): on each screen an animated hand glides from the "Now" line to the thing to
  // click, until the merchant's first click on that screen. After that only the calm "Next" chip remains.
  const HAND_SVG = '<svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true" focusable="false"><path d="M10 9.5V4a2 2 0 0 0-4 0v10l-1.6-1.6a2 2 0 0 0-2.8 2.8l3.6 3.6C6.7 20.3 8.4 21 11.2 21H14a8 8 0 0 0 8-8v-2a2 2 0 0 0-4 0v-1a2 2 0 0 0-4 0V9a2 2 0 0 0-4 0Z" fill="#fff" stroke="#1d1b3a" stroke-width="1.5" stroke-linejoin="round"/><path d="M10 9.5V13M14 10v3M18 11v2" fill="none" stroke="#1d1b3a" stroke-width="1.5" stroke-linecap="round"/></svg>';
  let hand = null;
  const hideHand = () => { hand?.remove(); hand = null; };
  function placeHand(target) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (calm || !target || guide.bubble || ui.stage !== 'editor' || !guidedStep() || ui.handDone?.has(ui.returnTask) || document.body.classList.contains('l3-open')) { hideHand(); return; }
    const box = target.getBoundingClientRect();
    if (!box.width) { hideHand(); return; }
    // Fingertip lands just inside the start of the label, low in the row, so the "Next" chip stays readable.
    const x = box.left + Math.min(box.width * 0.4, 16), y = box.top + box.height * 0.72;
    const key = `${ui.returnTask}:${target.closest('[data-key], .cp-widget-row, .w-name')?.textContent?.trim().slice(0, 30) || ''}`;
    if (hand && hand.dataset.key === key) { hand.style.transform = `translate(${x}px, ${y}px)`; return; }
    const from = document.querySelector('#jf-cl .jf-cl-steps li.active')?.getBoundingClientRect();
    if (!hand) { hand = Object.assign(document.createElement('div'), { className: 'jf-hand', innerHTML: `${HAND_SVG}<span class="jf-hand-tap"></span>` }); document.body.append(hand); }
    hand.dataset.key = key;
    hand.classList.remove('is-there');
    hand.style.transition = 'none';
    hand.style.transform = from ? `translate(${from.right - 20}px, ${from.top + from.height / 2}px)` : `translate(${x}px, ${y + 40}px)`;
    void hand.offsetWidth;
    hand.style.transition = '';
    hand.style.transform = `translate(${x}px, ${y}px)`;
    setTimeout(() => hand?.classList.add('is-there'), 900);
  }
  addEventListener('resize', () => { if (hand) markNext(); });
  document.addEventListener('scroll', () => { if (hand) markNext(); }, true);
  document.addEventListener('click', event => {
    if (!event.isTrusted || ui.stage !== 'editor' || !guidedStep()) return;
    if (!event.target.closest?.('.workspace > .config-column, .l3-panel, .l4-panel')) return;
    (ui.handDone ||= new Set()).add(ui.returnTask);
    hideHand();
    if (event.target.closest('#jf-page-host')) { coachMark(ui.returnTask, 'page'); refresh(); }
  }, true);
  document.addEventListener('input', event => {
    if (ui.stage === 'editor' && guidedStep() && event.target.closest?.('#jf-page-host')) { coachMark(ui.returnTask, 'page'); refresh(); }
  });
  function markNext() {
    document.querySelectorAll('.jf-next-row, .jf-next-ready').forEach(el => el.classList.remove('jf-next-row', 'jf-next-ready'));
    if (ui.full || ui.stage !== 'editor' || !guidedStep() || (ui.returnTask === 'branding' && model.valid('branding'))) { hideHand(); return; }
    const next = nextItem();
    const node = next ? rowOf(next.target()) : document.querySelector('#jf-cl .jf-side-done:not([disabled])');
    placeHand(next ? next.target() : null);
    if (!node) return;
    node.classList.add(next ? 'jf-next-row' : 'jf-next-ready');
    // Calm by default: the marker only pings once, when the next thing to do changes. No looping animation.
    const signature = `${ui.returnTask}:${next ? next.id : 'ready'}`;
    if (ui.lastNext !== signature) {
      ui.lastNext = signature;
      node.classList.remove('jf-row-ping'); void node.offsetWidth; node.classList.add('jf-row-ping');
      setTimeout(() => node.classList.remove('jf-row-ping'), 1100);
    }
  }
  function focusItem(id) {
    const target = coachItems(ui.returnTask).find(item => item.id === id)?.target();
    const row = rowOf(target);
    if (!row) return;
    row.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    row.classList.remove('jf-row-ping'); void row.offsetWidth; row.classList.add('jf-row-ping');
    if (target.matches('button, [tabindex]')) target.focus({ preventScroll: true });
  }
  function taskTitle(key) {
    return key === 'translation' ? 'Review your app text' : key === 'branding' ? 'Finish your brand' : key === 'languages' ? 'Choose app languages' : key === 'navigation' ? 'Which pages should be easy to reach?' : `Set up ${esc(model.label(key))}`;
  }
  const morph = update => {
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { update(); return Promise.resolve(); }
    const transition = document.startViewTransition(update);
    transition.ready.catch(() => {});
    return transition.finished.catch(() => {});
  };
  // In-page guide for deep editing: coach marks on the real editor controls, styled like the Vision product tour.
  const guide = { index: 0, steps: [], bubble: null, spot: null };
  const visible = selector => [...document.querySelectorAll(selector)].find(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest('[hidden]'); });
  function guideSteps(mode = 'full') {
    const panel = '.workspace > .config-column';
    const todo = { target: '#jf-cl', title: 'Your checklist', text: 'Each step says what to click. Steps tick off as you do them, and Done takes you to the next screen.' };
    if (mode === 'intro') return [
      todo,
      ui.returnTask === 'branding'
        ? { target: `${panel} .brand-basics`, title: 'Edit on the right', text: 'Click a row, like <b>Logo</b>, to open its settings in the next panel.' }
        : { target: `${panel} .cp-widget-row`, group: true, title: 'Edit on the right', text: 'These are this page’s sections. Click one to open its settings in the next panel. Use a switch to show or hide it.' },
      { target: '#device-frame', title: 'Your app updates live', text: 'Every change shows on the phone right away. When the page looks right, choose <b>Use this page</b>.' },
    ].map(step => ({ ...step, node: step.group ? visible(step.target)?.parentElement : visible(step.target) })).filter(step => step.node);
    const label = esc(model.tasks().find(item => item.key === ui.returnTask)?.label || model.label(ui.returnTask));
    const pageSteps = ui.returnTask === 'branding' ? [
      { target: `${panel} .brand-basics`, title: 'Your brand basics', text: 'Logo, colours and opening screen. Click a row to open its settings in the next panel.' },
      { target: `${panel} .branding-tune-section`, title: 'Advanced branding', text: 'Fine-tune the app header, fonts, and shapes &amp; icons.' },
    ] : [
      { target: `${panel} .cp-widget-row`, group: true, title: 'These are the sections on this page', text: 'They appear on the phone in this order. Use a section’s switch to show or hide it.' },
      { target: `${panel} .cp-widget-row .handle`, title: 'Drag to reorder', text: 'Hold <b>⠿</b> and drag a section up or down. The phone follows as you move it.' },
      { target: `${panel} .cp-widget-row .w-edit-icon`, title: 'Edit a section', text: 'Click the pencil to change a section’s content and look. Its settings open in the next panel.' },
      { target: `${panel} .cp-add-widget-btn`, title: 'Add more sections', text: 'Add text, images, promo cards and more to this page.' },
    ];
    return [
      ...(guidedStep() ? [todo] : []),
      ...pageSteps,
      { target: '#device-frame', title: 'Your app updates live', text: 'Every change shows on the phone right away, so you can try things and see the result.' },
      guidedStep()
        ? { target: '#jf-cl .jf-side-done', title: 'Move on when it looks right', text: 'When this screen looks right, choose <b>Done</b>. Your screens are listed here; you can come back to any of them.' }
        : { target: '#jf-task-collapsed .jf-collapsed-foot .br-button', title: 'Back to your setup', text: `When you are done, choose <b>Done customizing</b> to return to the ${label} step and confirm it.` },
    ].map(step => ({ ...step, node: step.group ? visible(step.target)?.parentElement : visible(step.target) })).filter(step => step.node);
  }
  function endGuide() {
    guide.bubble?.remove(); guide.spot?.remove();
    guide.bubble = guide.spot = null;
  }
  function showGuide(index) {
    endGuide();
    const step = guide.steps[index];
    if (!step || !ui.deep) return;
    if (!step.node.isConnected) step.node = step.group ? visible(step.target)?.parentElement : visible(step.target);
    if (!step.node) return;
    guide.index = index;
    step.node.scrollIntoView({ block: 'nearest' });
    const rect = step.node.getBoundingClientRect();
    guide.spot = Object.assign(document.createElement('div'), { className: 'gf-tour-highlight jf-guide-spot' });
    Object.assign(guide.spot.style, { top: `${rect.top - 4}px`, left: `${rect.left - 4}px`, width: `${rect.width + 8}px`, height: `${rect.height + 8}px` });
    guide.bubble = Object.assign(document.createElement('div'), { className: 'gf-tour-bubble jf-guide-bubble' });
    guide.bubble.setAttribute('role', 'dialog');
    guide.bubble.setAttribute('aria-labelledby', 'jf-guide-title');
    guide.bubble.innerHTML = `<div class="gf-tour-header" id="jf-guide-title">${step.title} <span class="gf-tour-count">${index + 1} / ${guide.steps.length}</span></div>
      <div class="gf-tour-body">${step.text}</div>
      <div class="gf-tour-actions"><button class="gf-tour-exit" type="button" data-j-guide="close">Skip</button>${index > 0 ? '<button class="gf-tour-prev" type="button" data-j-guide="prev">Back</button>' : ''}<button class="gf-tour-next gf-btn primary" type="button" data-j-guide="next">${index < guide.steps.length - 1 ? 'Next →' : 'Got it'}</button></div>
      <div class="gf-tour-dots">${guide.steps.map((_, i) => `<span class="gf-tour-dot${i === index ? ' active' : ''}"></span>`).join('')}</div>`;
    document.body.append(guide.spot, guide.bubble);
    const width = guide.bubble.offsetWidth, height = guide.bubble.offsetHeight, gap = 16, margin = 12;
    const right = innerWidth - rect.right >= width + gap;
    const left = right ? rect.right + gap : rect.left >= width + gap ? rect.left - width - gap : Math.min(rect.right + gap, innerWidth - width - margin);
    const top = Math.max(margin, Math.min(rect.top + rect.height / 2 - height / 2, innerHeight - height - margin));
    Object.assign(guide.bubble.style, { left: `${Math.max(margin, left)}px`, top: `${top}px` });
    guide.bubble.classList.toggle('arrow-right', !right && rect.left >= width + gap);
    guide.bubble.style.setProperty('--gf-arrow-y', `${Math.max(18, Math.min(rect.top + rect.height / 2 - top, height - 18))}px`);
    guide.bubble.querySelector('[data-j-guide="next"]').focus({ preventScroll: true });
  }
  function startGuide(mode) {
    if (!ui.deep) return;
    guide.steps = guideSteps(mode);
    showGuide(0);
  }
  document.addEventListener('click', event => {
    const control = event.target.closest('[data-j-guide]');
    if (!control) return;
    const move = control.dataset.jGuide;
    if (move === 'close' || move === 'next' && guide.index >= guide.steps.length - 1) endGuide();
    else showGuide(guide.index + (move === 'next' ? 1 : -1));
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && guide.bubble) { event.preventDefault(); endGuide(); return; }
    if (event.key === 'Escape' && ui.ooDock === 'web' && document.getElementById('jf-oo-web')) { event.preventDefault(); closeWebPanel(); ui.languageFocus = 'jf-oo-website'; render(); return; }
    if (event.key === 'Escape' && document.getElementById('jf-orient')) { event.preventDefault(); ui.orientSeen = true; ui.languageFocus = 'jf-q-title'; render(); return; }
    if (event.key === 'Escape' && ui.modal && !drawer.hidden) { event.preventDefault(); ui.modal = false; drawer.hidden = true; }
  });
  addEventListener('resize', () => { if (guide.bubble) showGuide(guide.index); });
  addEventListener('resize', () => { placeOrderingPanel(); syncOrientation(); });
  // Font question: after the licence consent Vision applies the uploaded font (as ComoCustomFont_N on the title font); the
  // card shows it as the answer, named after the file, and when the upload started from the card its settings open beside it.
  document.addEventListener('click', event => {
    if (event.target.closest?.('#font-legal-ok')) ui.customFontName = (document.getElementById('font-legal-file')?.textContent || '').replace(/\.(woff2?|otf|ttf)$/i, '').trim();
  }, true);
  let titleFontSeen = document.body.style.getPropertyValue('--p-font-title');
  new MutationObserver(() => {
    const now = document.body.style.getPropertyValue('--p-font-title');
    if (now === titleFontSeen) return;
    titleFontSeen = now;
    if (!/ComoCustomFont_/.test(now)) return;
    // Vision's font pickers only know catalogue fonts; show the uploaded one there too (picking another font relabels them).
    document.querySelectorAll('#brand-title-font-open [data-font-label], #brand-body-font-open [data-font-label]').forEach(label => { label.textContent = `${ui.customFontName || 'Your font'} (uploaded)`; });
    if (ui.stage !== 'editor' || ui.returnTask !== 'branding') return;
    if (ui.fontPending) { ui.fontPending = false; brandOpen('brand-fonts'); }
    render();
  }).observe(document.body, { attributes: true, attributeFilter: ['style'] });
  // Splash question: once the merchant's own image, GIF or video is in, its settings open beside the card (Gal, Nov 29).
  const splashThumb = document.getElementById('launch-upload-thumb');
  if (splashThumb) new MutationObserver(() => {
    if (!ui.splashPending || !splashThumb.childElementCount || ui.returnTask !== 'branding' || ui.stage !== 'editor') return;
    ui.splashPending = false;
    brandOpen('brand-launch');
    render();
  }).observe(splashThumb, { childList: true });
  const settingsOverlay = document.getElementById('settings-modal');
  // Connecting a provider makes Vision re-apply its ordering preset (orderingSetup → applyGoalPreset), which would replace
  // the merchant's Home and the Menu's featured row. Settings remembers both when it opens; connecting puts them back.
  const menuDP = () => document.querySelector('#cp-menu [data-bind="[data-slot-name=\'menu-dp\']"]');
  let settingsWasOpen = false;
  if (settingsOverlay) new MutationObserver(() => {
    const open = settingsOverlay.classList.contains('open');
    if (open && !settingsWasOpen) ui.beforeSettings = { sections: model.currentSections(), dp: !!menuDP()?.classList.contains('on') };
    settingsWasOpen = open;
    if (open || !document.body.classList.contains('jf-oo-side') || ui.ooDock === 'web') return;
    ui.ooDock = null;
    document.body.classList.remove('jf-oo-side');
    placeOrderingPanel();
    settingsOverlay.querySelector('.sm-modal')?.setAttribute('aria-modal', 'true');
    ui.languageFocus = 'jf-q-title';
    render();
  }).observe(settingsOverlay, { attributes: true, attributeFilter: ['class'] });
  const liveDirtyScreens = new Map();
  let liveTrackingArmed = false;

  function activeEditScreen() {
    if (ui.setupView) {
      return ui.setupOpen === 'navigation'
        ? { key: 'navigation', label: 'Menu bar' }
        : { key: 'setup', label: 'Setup' };
    }
    const key = currentScreen() || 'home';
    const labels = {
      home: model.tabLabel?.('home') || 'Home',
      rewards: model.tabLabel?.('rewards') || 'Rewards',
      locations: model.tabLabel?.('locations') || 'Locations',
      menu: model.tabLabel?.('menu') || 'Menu',
      more: model.tabLabel?.('more') || 'More',
      account: 'My account',
      branding: 'Branding',
      pages: 'Custom pages',
      navigation: 'Menu bar',
      translation: 'Translations',
    };
    const label = labels[key] || (key.startsWith('cpage-') ? (model.label?.(key) || 'Custom page') : key.charAt(0).toUpperCase() + key.slice(1));
    return { key, label };
  }

  function refreshUpdateButton() {
    const btn = header.querySelector('[data-j-action="open-live-update"]');
    if (!btn) return;
    const count = liveDirtyScreens.size;
    btn.disabled = count === 0;
    btn.classList.toggle('is-ready', count > 0);
    btn.innerHTML = count
      ? `Update my app <span class="jf-update-count">${count}</span>`
      : 'Up to date';
    btn.setAttribute('aria-label', count ? `Update my app, ${count} ${count === 1 ? 'screen' : 'screens'} changed` : 'App is up to date');
  }

  function openLiveUpdateDialog() {
    if (!liveDirtyScreens.size) return;
    document.getElementById('jf-live-update-dialog')?.remove();
    const screens = [...liveDirtyScreens.entries()].map(([key, label]) => ({ key, label }));
    const subBadge = window.getSubmissionBadge?.();
    const hasUnsentStore = subBadge?.tone === 'warn';
    const dialog = document.createElement('dialog');
    dialog.id = 'jf-live-update-dialog';
    dialog.className = 'jf-update-dialog';
    dialog.setAttribute('aria-labelledby', 'jf-upd-title');
    dialog.innerHTML = `
      <div class="jf-upd-panel" data-upd-step="confirm">
        <header class="jf-upd-head">
          <div>
            <h2 id="jf-upd-title">Publish updates to your live app?</h2>
            <p class="jf-upd-sub">These changes go live immediately in the app — no store resubmission needed.</p>
          </div>
          <button type="button" class="jf-upd-close" data-upd-close aria-label="Close">×</button>
        </header>
        <div class="jf-upd-scope">
          <span class="jf-upd-scope-label">Updated ${screens.length === 1 ? 'screen' : `${screens.length} screens`}</span>
          <div class="jf-upd-chip-row">
            ${screens.map(({ key, label }) => `<span class="jf-upd-chip"><span class="jf-upd-chip-ic">${navIcon(key)}</span>${esc(label)}</span>`).join('')}
          </div>
        </div>
        ${hasUnsentStore ? `<div class="jf-upd-store-note"><div><strong>${esc(subBadge.text)} in App submission</strong><small>Store and build edits stay saved separately and won’t go live here.</small></div><button type="button" class="jf-upd-link" data-upd-open-store>Open</button></div>` : ''}
        <footer class="jf-upd-foot">
          <span class="jf-upd-demo">Demo only</span>
          <div class="jf-upd-actions">
            <button type="button" class="br-btn" data-upd-close>Keep editing</button>
            <button type="button" class="br-btn primary" data-upd-confirm>Update live app</button>
          </div>
        </footer>
      </div>`;

    const close = () => { dialog.close(); dialog.remove(); };
    dialog.addEventListener('click', event => {
      if (event.target === dialog) close();
      else if (event.target.closest('[data-upd-close]')) close();
      else if (event.target.closest('[data-upd-open-store]')) {
        close();
        window.openSettings?.('app-submission');
      } else if (event.target.closest('[data-upd-confirm]')) {
        const panel = dialog.querySelector('.jf-upd-panel');
        panel.dataset.updStep = 'loading';
        panel.innerHTML = `<div class="jf-upd-state">
          <span class="jf-upd-spinner" aria-hidden="true"></span>
          <h2 id="jf-upd-title">Updating your live app…</h2>
          <p class="jf-upd-sub">Sending your ${screens.length === 1 ? 'updated screen' : `${screens.length} updated screens`} to Members’ phones.</p>
        </div>`;
        const delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 80 : 1050;
        setTimeout(() => {
          const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          liveDirtyScreens.clear();
          refreshUpdateButton();
          panel.dataset.updStep = 'done';
          panel.innerHTML = `<div class="jf-upd-state">
            <span class="jf-upd-check" aria-hidden="true">✓</span>
            <h2 id="jf-upd-title">Your app is updated</h2>
            <p class="jf-upd-sub">Live today at ${esc(time)}. Members will see these changes next time they open your app.</p>
            <div class="jf-upd-chips">${screens.map(item => `<span>${esc(item.label)}</span>`).join('')}</div>
            ${hasUnsentStore ? '<p class="jf-upd-demo">Your store/build edits are still saved in Settings → App submission.</p>' : '<p class="jf-upd-demo">Demo only — no real app was updated.</p>'}
            <footer class="jf-upd-foot is-center"><button type="button" class="br-btn primary" data-upd-close autofocus>Back to editor</button></footer>
          </div>`;
        }, delay);
      }
    });
    document.body.append(dialog);
    dialog.showModal();
  }

  document.addEventListener('como:draft-dirty', event => {
    if (!liveTrackingArmed || s.origin !== 'existing') return;
    const scope = event.detail?.scope || 'content';
    if (scope === 'submission' || scope === 'ordering-handoff') return;
    const screen = activeEditScreen();
    if (!liveDirtyScreens.has(screen.key)) {
      liveDirtyScreens.set(screen.key, screen.label);
      refreshUpdateButton();
    }
  });

  function openFirstSubmission() {
    const name = s.business.name.trim() || 'Velvet Bistro';
    const logo = document.querySelector('.app-page .app-top-header .brand-mark.has-logo');
    const logoUrl = /url\(["']?(.*?)["']?\)/.exec(logo?.style.backgroundImage || '')?.[1] || '';
    const styles = getComputedStyle(document.body);
    const launch = ctx.exportLaunchScreen?.();
    const target = `${import.meta.env.BASE_URL}submit/guided.html?from=review&app=${encodeURIComponent(name)}`;
    if (!window.ComoImageTools?.saveDesign) { location.assign(target); return; }
    window.ComoImageTools.saveDesign(name, {
      phone: phoneSnapshot(ctx),
      fields: submissionFields(name),
      logo: logoUrl,
      launch: launch?.kind === 'image' && !launch.animated ? launch.url : '',
      colors: { dark: styles.getPropertyValue('--p-card').trim() || '#292232',
        cream: styles.getPropertyValue('--p-text').trim() || '#ffffff',
        wine: styles.getPropertyValue('--p-accent').trim() || '#6d1f2a' },
    }).then(() => {
      history.replaceState(history.state,'',`${location.pathname}?flow=review`);
      location.assign(target);
    }).catch(error => ctx.showToast?.(error.message, { variant: 'error' }));
  }
  document.addEventListener('como:open-first-submission', () => {
    if (s.origin !== 'existing') openFirstSubmission();
  });
  document.addEventListener('como:submission-badge', event => {
    const btn = document.querySelector('[data-j-action="editor-settings"]');
    if (!btn) return;
    btn.querySelector('[data-j-settings-badge]')?.remove();
    const badge = event.detail?.badge;
    if (!badge) return;
    const pill = document.createElement('span');
    pill.className = `jf-side-badge${badge.tone === 'in-review' ? ' in-review' : ''}`;
    pill.dataset.jSettingsBadge = '';
    pill.textContent = badge.text;
    btn.append(pill);
  });
  document.addEventListener('como:ordering', event => {
    const ordering = event.detail?.ordering;
    if (!ordering) return;
    ui.ooProvider = ordering.provider?.name || ui.ooProvider;
    const kept = ordering.connected && ui.beforeSettings;
    if (kept) queueMicrotask(() => {
      if (ui.beforeSettings !== kept) return;
      ui.beforeSettings = null;
      if (model.currentSections().join() !== kept.sections.join()) model.setSections(kept.sections);
      const dp = menuDP();
      if (dp && dp.classList.contains('on') !== kept.dp) { document.body.classList.add('gf-applying-preset'); dp.click(); document.body.classList.remove('gf-applying-preset'); }
      render();
    });
    if (s.order.kind === 'native' && !!ordering.connected !== !!s.order.connected) { model.markConnected(!!ordering.connected); if (ui.stage === 'editor' && ui.returnTask === 'order') model.show('order'); render(); }
  });
  // Wizard -> first task: a short branded build moment, then a success state that frames the review.
  const BUILD_STEPS = 4;
  function buildingScreen() {
    // Same section names as question 5's list (e.g. "Points card"), in the phone's order.
    const homeNames = model.includedHomeSections().map(row => homeSectionInfo[row]?.[0]).filter(Boolean);
    const items = [
      ['Applying your brand', `${s.business.name} · logo and app color`],
      ['Setting up Home', homeNames.join(' · ') || 'Your Home sections'],
      ['Adding your pages', model.navigation().tabs.map(key => model.label(key)).join(' · ')],
      ['Preparing app languages', languages().map(localeName).join(' · ')],
    ];
    const ready = ui.buildStep >= BUILD_STEPS;
    const tasks = model.tasks();
    return `<div class="jf-build ${ready ? 'is-ready' : ''}" role="status" aria-live="polite">
      <div class="jf-build-mark" aria-hidden="true"><span class="jf-build-ring"></span><span class="jf-build-logo">C</span><span class="jf-build-check">✓</span></div>
      <h1 class="jf-build-title">${ready ? 'Your draft is ready' : 'Preparing your draft'}</h1>
      <p class="jf-build-sub">${ready ? 'Nothing is live.' : 'Putting your choices together…'}</p>
      <ol class="jf-build-list">${items.map(([title, detail], i) => `<li class="${i < ui.buildStep ? 'done' : i === ui.buildStep ? 'active' : ''}"><span class="jf-build-dot"></span><span><b>${title}</b><small>${esc(detail)}</small></span></li>`).join('')}</ol>
    </div>`;
  }
  function startBuilding() {
    ui.buildStep = 0;
    setStage('building');
    // No auto-advance (Gal, 2026-11-19): after the animation the merchant lands on a calm "Your app is ready" screen
    // that explains what happened and what they can do next, and stays there until they choose.
    const toReady = () => { ui.languageFocus = 'jf-ready-title'; morph(() => setStage('ready')); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { ui.buildStep = BUILD_STEPS; render(); setTimeout(toReady, 600); return; }
    const tick = () => {
      if (ui.stage !== 'building') return;
      ui.buildStep += 1;
      if (ui.buildStep >= BUILD_STEPS) { render(); setTimeout(toReady, 900); return; }
      surface.querySelectorAll('.jf-build-list li').forEach((item, i) => { item.classList.toggle('done', i < ui.buildStep); item.classList.toggle('active', i === ui.buildStep); });
      setTimeout(tick, 650);
    };
    setTimeout(tick, 750);
  }
  // Success -> first task: the review-path chips fly into the header stepper while the first task opens.
  function landOnFirstTask() {
    if (!['building', 'ready'].includes(ui.stage) || ui.landing) return;
    ui.landing = true;
    let stagger = document.getElementById('jf-vt-stagger');
    if (!stagger) { stagger = document.createElement('style'); stagger.id = 'jf-vt-stagger'; document.head.append(stagger); }
    stagger.textContent = [...model.tasks().map(item => item.key), 'review'].map((key, i) => `::view-transition-group(jf-step-${key}) { animation-delay: ${i * 70}ms; }`).join('\n');
    document.documentElement.classList.add('jf-landing');
    // The walk-me is drawn inside the update, so the transition captures it as its own top layer (see #jf-orient in
    // journey.css); drawn a frame later, it sits under the sidebar's layers and the left panel flashes bright.
    morph(() => { ui.landing = false; openTask('branding'); syncOrientation(); }).then(() => document.documentElement.classList.remove('jf-landing'));
  }
  // ---------- "Your app is ready" (after the build animation) ----------
  // Draft reveal (Gal, 2026-11-29, mockups/ready-split-2026-11-29): Review's layout. Left, a quiet way back to the
  // answers, then the path: answers done (with what they built) → make each screen your own (the ONE button) → submit
  // later. Right, the whole app as live phones in the preview panel, with "See it on your phone" under them.
  const READY_TICK = '<svg viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="m2.5 6.2 2.2 2.2 4.8-4.9" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const BACK_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M10 3.5 5.5 8l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function readyScreen() {
    const spec = homeTemplate(s.homeTemplate);
    const brandLine = document.querySelector('.app-page[data-page="home"] .brand-mark.has-logo') ? 'Your logo and brand color' : `Your initials (${esc(initialsOf(s.business.name))}) and brand color`;
    // The menu bar exactly as the phone shows it.
    const tabs = [...document.querySelectorAll('#bottom-nav .nav-item span')].map(span => span.textContent.trim()).filter(Boolean);
    const swatch = `<i class="jf-ready-swatch" style="background:${esc(document.getElementById('gf-accent-custom')?.value || '#6d28d9')}"></i>`;
    // Each answer can be changed on its own (Celia, Dec 1: "Change my answers" made her redo all six questions).
    const built = [
      ['Brand', `${swatch}${brandLine}`, 'logo'],
      ['Home', spec ? esc(spec.title) : 'Your Home', 'home'],
      ['Menu bar', tabs.map((tab, i) => `<span class="jf-nb">${esc(tab)}${i < tabs.length - 1 ? ' ·' : ''}</span>`).join(' '), 'navigation'],
      ['Language', languages().map(localeName).map(esc).join(' · '), 'language'],
    ];
    const n = model.tasks().filter(item => !item.done).length;
    return `<div class="jf-ready">
      <button type="button" class="jf-ready-back" id="jf-change-answers" data-j-action="ready-back">${BACK_ICON}Back</button>
      <div class="jf-ready-main">
        <h1 class="jf-ready-title" id="jf-ready-title" tabindex="-1">Your ${esc(s.business.name)} draft is ready</h1>
        <p class="jf-ready-sub">Only you can see it. Nothing is live yet.</p>
        <ol class="jf-ready-path">
          <li class="done"><span class="jf-ready-mark">${READY_TICK}</span><div><h2>Answer a few questions</h2><p>Done. Here’s what we built:</p>
            <ul class="jf-ready-built" aria-label="Built from your answers">${built.map(([name, value, q]) => `<li><b>${name}</b><span>${value}</span><button type="button" class="jf-ready-change" id="jf-ready-change-${q}" data-j-action="revisit" data-value="${q}" aria-label="Change ${name.toLowerCase()}">Change</button></li>`).join('')}</ul></div></li>
          <li class="now" aria-current="step"><span class="jf-ready-mark">2</span><div><h2>Make each screen your own</h2>
            <p>Go deeper on your ${n} ${n === 1 ? 'screen' : 'screens'}: logo, colors, sections and more. About ${Math.max(5, n * 2)} minutes, and you can pause any time.</p>
            ${button('start-review', 'Customize my screens →', 'id="jf-start-review"', true)}</div></li>
          <li class="later"><span class="jf-ready-mark">3</span><div><h2>Submit when you’re ready</h2><p>You decide when it goes live.</p></div></li>
        </ol>
      </div>
    </div>`;
  }
  // Live mini phones on the reveal (reveal-phones.js reuses the Review gallery's phones): one per menu-bar screen, in
  // the bar's order and labels; My QR shows its open sheet. They live in the preview panel, so re-rendering the left
  // column never touches (or reloads) their iframes.
  const revealScreens = () => [...document.querySelectorAll('#bottom-nav .nav-item[data-nav]')].filter(item => !item.hidden).map(item => ({ key: item.dataset.nav, label: item.querySelector('span')?.textContent.trim() || model.label(item.dataset.nav) }));
  let revealHost = null;
  let revealResize = null;
  function syncReveal() {
    if (!(ui.stage === 'ready' && !surface.hidden)) {
      if (revealHost) { unmountRevealPhones(revealHost); revealHost.remove(); revealHost = null; revealResize?.disconnect(); revealResize = null; }
      return;
    }
    const area = document.getElementById('preview-area');
    if (!revealHost) {
      revealHost = document.createElement('section');
      revealHost.id = 'jf-reveal-phones';
      revealHost.setAttribute('aria-label', 'Your app’s screens');
      area.append(revealHost);
      revealResize = new ResizeObserver(fitReveal);
      revealResize.observe(area);
    }
    mountRevealPhones(revealHost, { ctx, screens: revealScreens() });
    fitReveal();
  }
  function syncThemeLocks() {
    const stale = ['light', 'soft', 'dark'].some(v => { const mine = document.getElementById(`jf-theme-${v}`), theirs = document.querySelector(`[data-brand-theme="${v}"]`); return mine && theirs && (mine.getAttribute('aria-disabled') === 'true') !== theirs.disabled; });
    if (!stale) return;
    const card = document.getElementById('jf-cl');
    if (card) card._last = null;
    render();
  }
  // Every phone in one row, as large as the panel allows once "See it on your phone" has its row (capped near Review's size).
  function fitReveal() {
    const area = document.getElementById('preview-area');
    if (!revealHost || !area) return;
    const n = Math.max(1, revealScreens().length);
    const cs = getComputedStyle(area);
    const scan = document.getElementById('jf-scan');
    const gap = parseFloat(getComputedStyle(revealHost).columnGap) || 24;
    const width = area.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const height = area.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - (scan ? scan.offsetHeight + (parseFloat(cs.rowGap) || 0) : 0) - 28;
    const w = Math.min((width - gap * (n - 1)) / n, height * 360 / 760, 260);
    revealHost.style.setProperty('--reveal-w', `${Math.max(80, Math.floor(w))}px`);
  }
  // "See it on your phone" (Gal, 2026-11-26): like other mobile app builders, a code opens the private draft on the
  // merchant's own phone. In this prototype the code is decorative, so tapping it only explains that.
  function fakeQR() {
    const n = 25, cells = [];
    let seed = 7133;
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const finder = (x, y) => [[x, y, 7], [x + 1, y + 1, 5, 'w'], [x + 2, y + 2, 3]];
    const inFinder = (x, y) => [[0, 0], [n - 7, 0], [0, n - 7]].some(([fx, fy]) => x >= fx - 1 && x <= fx + 7 && y >= fy - 1 && y <= fy + 7);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!inFinder(x, y) && rand() > 0.52) cells.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`);
    const finders = [[0, 0], [n - 7, 0], [0, n - 7]].flatMap(([x, y]) => finder(x, y)).map(([x, y, w, white]) => `<rect x="${x}" y="${y}" width="${w}" height="${w}" fill="${white ? '#fff' : 'currentColor'}"/>`).join('');
    return `<svg viewBox="-1 -1 ${n + 2} ${n + 2}" aria-hidden="true" focusable="false"><rect x="-1" y="-1" width="${n + 2}" height="${n + 2}" fill="#fff"/><g fill="currentColor">${cells.join('')}</g>${finders}</svg>`;
  }
  const scanInner = () => `<span class="jf-scan-code">${fakeQR()}</span><span class="jf-scan-text"><b>See it on your phone</b><small>${s.origin === 'existing' ? 'Scan with your phone camera to preview your edits.' : 'Scan with your phone camera. Only you can see this draft.'}</small></span>`;
  function syncScanCard() {
    let card = document.getElementById('jf-scan');
    const show = ui.stage === 'ready' || (s.origin === 'existing' && ui.stage === 'editor') || (!ui.full && document.body.classList.contains('jf-guided'));
    if (!show) { card?.remove(); return; }
    if (!card) {
      card = document.createElement('button');
      card.type = 'button'; card.id = 'jf-scan'; card.dataset.jAction = 'scan-preview';
      document.getElementById('preview-area')?.append(card);
    }
    card.innerHTML = scanInner();
    card.classList.toggle('is-large', ui.stage === 'ready');
  }
  const SLIDERS = '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M3 6h8M15 6h2M3 14h2M9 14h8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="13" cy="6" r="2" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="7" cy="14" r="2" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>';
  const PILL_BAR = '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><rect x="1.75" y="6.25" width="16.5" height="7.5" rx="3.75" fill="none" stroke="currentColor" stroke-width="1.65"/><circle cx="6" cy="10" r="1.25" fill="currentColor"/><circle cx="10" cy="10" r="1.25" fill="currentColor" opacity=".45"/><circle cx="14" cy="10" r="1.25" fill="currentColor" opacity=".45"/></svg>';
  const SCREENS_ICON = '<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><rect x="1.5" y="4.5" width="4.4" height="11" rx="1.3" fill="none" stroke="currentColor" stroke-width="1.55"/><rect x="7.8" y="3" width="4.4" height="14" rx="1.3" fill="none" stroke="currentColor" stroke-width="1.55"/><rect x="14.1" y="4.5" width="4.4" height="11" rx="1.3" fill="none" stroke="currentColor" stroke-width="1.55"/></svg>';
  function task() {
    const key = ui.task;
    if (key === 'more' && ui.child) return moreTask();
    const title = taskTitle(key);
    let content = '';
    if (key === 'branding') content = brandingUI();
    else if (key === 'languages') content = languageUI();
    else if (key === 'navigation') content = navigationUI();
    else if (key === 'translation') content = trList.card();
    else if (key === 'home') {
      content = `${homeUI()}
        <button type="button" class="jf-preview-toggle" data-j-action="empty-member" aria-pressed="${!!s.memberEmpty}">Preview: Member with no eligible Gifts</button>`;
    } else if (key === 'rewards') {
      content = `<p class="jf-fixed">Your loyalty program and its content come from Hub. Choose which sections Members see on this page.</p>${rewardsUI()}${rewardsSectionsUI()}`;
    } else if (key === 'locations') content = '<p class="jf-fixed">Branch names, addresses and hours come from Hub Business Info. Check the real Locations preview; you do not need to configure those details again.</p><p>You can accept this page as it is. Display controls remain available in Customize.</p>';
    else if (key === 'more') content = moreTask();
    else if (key === 'menu') content = menuTask();
    else if (key === 'order') content = orderTask();
    else content = pageTextTask(key);
    const completed = key === 'branding' ? s.logo && s.color : key === 'languages' ? !!s.main : key === 'navigation' ? true : model.valid(key);
    const tasks = model.tasks();
    const index = tasks.findIndex(item => item.key === key);
    const next = nextTaskAfter(key);
    const confirmLabel = `Done · ${next ? `next: ${esc(next.label)}` : 'review your app'}`;
    const kicker = index >= 0 ? esc(tasks[index].label) : 'App basics';
    const deepLink = !['languages','translation','navigation'].includes(key) ? `<span class="jf-deep-link"><small>Optional</small>${button('customize',`${SLIDERS}Customize in depth`,`data-value="${key}" title="${key === 'branding' ? 'Opening screen, header and every brand control.' : 'Every control for this page.'} You come back to this step afterwards."`)}</span>` : '';
    const sub = key === 'navigation' ? 'Your menu bar holds up to 5 pages.' : key === 'translation' ? `Members see ${esc(localeName(model.main()))} wherever there’s no translation.` : key === 'order' ? (s.order.kind === 'website' ? 'Add the link Members use to order on your website. The Order tab opens it.' : s.order.kind === 'native' ? 'Connect your ordering provider so Members can order inside the app.' : 'Choose how Members order online.') : 'Check the preview, change only what you need, then choose Done.';
    return `<div class="jf-task-body">${heading(kicker, title, sub)}
      ${content}</div>${key !== 'translation' ? `<div class="br-actions jf-step-actions"><span></span><span class="jf-step-forward">${deepLink}${button('confirm-task',confirmLabel,completed ? '' : 'disabled',true)}</span></div>` : ''}`;
  }
  function review() {
    const tasks = model.tasks();
    // Example text Vision ships (a 555 phone number, an example.com email, a "$10" offer) can't go to Members (Gal, Nov 29).
    const samples = model.screens().map(page => [page, sampleWhat(page.key)]).filter(([, what]) => what.length);
    const complete = tasks.every(item => item.done) && !samples.length;
    const missing = languages().filter(code => code !== model.main()).map(code => [code, model.missingTranslations(code).length]).filter(([,n])=>n);
    return `${heading('Review your complete app', 'One app. Every included screen.', 'Confirm the whole experience here. This is not a second set of page approvals.')}
      <div class="jf-review-list">${model.screens().map(page => {
        const owner = tasks.some(task => task.key === page.key) ? page.key : 'more';
        const valid = model.valid(page.key);
        const confirmed = s.confirmed.includes(owner);
        const sample = samples.find(([item]) => item.key === page.key)?.[1];
        if (sample) return `<div class="jf-destination"><div><b>${esc(page.label)}</b><small>Replace the sample ${esc(sample.join(' and '))}</small></div><span class="br-state attention">Sample details</span>${button('review-edit','Edit',`data-value="${page.key}"`)}</div>`;
        return `<div class="jf-destination"><div><b>${esc(page.label)}</b><small>${!valid ? model.reason(page.key) : confirmed ? 'Confirmed' : 'Confirm in focused setup'}</small></div><span class="br-state ${!valid ? 'attention' : ''}">${!valid ? 'Needs attention' : confirmed ? 'Ready' : 'Using defaults'}</span>${button('review-edit','Edit',`data-value="${page.key}"`)}</div>`;
      }).join('')}</div>
      ${missing.length ? `<p class="jf-warning">${missing.map(([code,n])=>`${localeName(code)}: ${n} fields use ${localeName(model.main())} fallback`).join('<br>')}. ${s.translationAccepted ? 'Fallback explicitly accepted.' : 'Review translations to accept it or edit the fields.'}</p>` : ''}
      ${samples.length ? `<p class="jf-warning">Members would see sample details: ${samples.map(([page, what]) => `${esc(page.label)} (${esc(what.join(', '))})`).join('; ')}. Replace them before you submit.</p>` : ''}
      ${tasks.some(item => !item.done) ? `<p class="jf-warning">Still to finish: ${tasks.filter(item=>!item.done).map(item=>esc(item.label)).join(', ')}.</p>` : complete ? '<p class="jf-positive">All required page confirmations are complete.</p>' : ''}
      <div class="br-actions">${button('plan','Keep editing')}${button('handoff',s.origin === 'existing' ? 'Continue to update' : 'Continue to app submission',complete ? '' : 'disabled',true)}</div>
      <p class="br-note">Illustrative app and Member data. ${s.origin === 'existing' ? 'Next opens Settings → App submission to review and send store updates.' : 'Next is a clickable demo of the store launch.'} Nothing is submitted, published or sent to Members.</p>`;
  }
  // Setup → Edit: reopens the wizard with the current answers; the last question saves and returns where the merchant was.
  function returnFromAnswers() {
    const from = ui.answersFrom || { stage: 'plan' };
    ui.editingAnswers = false; ui.answersFrom = null; ui.languageOpen = false; ui.languageQuery = '';
    const valid = from.task && model.tasks().some(item => item.key === from.task);
    if (from.stage === 'ready') { ui.languageFocus = 'jf-ready-title'; setStage('ready'); }
    else if (valid && ['editor', 'task'].includes(from.stage)) openTask(from.task);
    else setStage(['review', 'plan'].includes(from.stage) ? from.stage : 'plan');
  }
  function setStage(stage, page = 'home') {
    if (stage !== 'task' && s.origin !== 'existing') ui.full = false;
    ui.setupView = false; ui.setupOpen = null;
    dropPreview();
    undockPage();
    ui.stage = stage;
    ui.deep = false;
    ui.error = '';
    ui.languageOpen = false;
    drawer.hidden = true;
    const gallery = stage === 'generated' || stage === 'plan' || stage === 'review';
    document.body.classList.toggle('jf-review', gallery);
    document.body.dataset.bridgeStage = stage;
    ctx.goToStep(gallery ? 'publish' : 'home');
    if (!gallery) model.show(page);
    render();
  }
  // Guided editor: page steps open Vision's real editor with a guidance panel; only non-page steps keep a focused form.
  const FORM_TASKS = ['translation', 'languages', 'navigation'];
  const guidedStep = () => ui.deep && !FORM_TASKS.includes(ui.returnTask);
  const taskLabel = key => model.tasks().find(task => task.key === key)?.label || model.label(key);
  function enterFullEditor() {
    ui.guidedFrom = currentScreen();
    ui.full = true;
    openTask(ui.stage === 'editor' && model.tasks().some(t => t.key === ui.guidedFrom) ? ui.guidedFrom : 'home');
  }
  function changeHomeLayout() {
    const { open, mode } = listState('home');
    openTask('branding');
    openListPanel(LIST_SCREENS.branding, 'layout', 'edit', () => {
      openTask('home');
      const restored = open && openListPanel(LIST_SCREENS.home, open, mode);
      ui.languageFocus = restored ? 'jf-l3-title' : 'jf-change-layout';
      render();
    });
    ui.languageFocus = 'jf-l3-title';
    render();
  }
  function openTask(key, child = null) {
    if (currentPanel()?.key?.startsWith('setup:')) closeSectionPanels();
    ui.setupView = false; ui.setupOpen = null;
    // Online ordering saved for later reopens at its questions, so connecting is one click away.
    if (key === 'order' && !model.valid('order') && qIndex('order') >= orderQuestions().length) ui.q.order = 0;
    if (key !== 'menu') ui.parentTask = null;
    ui.task = key; ui.child = child; ui.tools = false;
    if (!FORM_TASKS.includes(key)) { openEditor(child || key, true); return; }
    if (key === 'translation') {
      ui.translationLocale = model.missingMain().length ? model.main() : languages().find(code => code !== model.main());
      if (ui.translationLocale) ctx.multiLanguage.setLocale(ui.translationLocale);
    }
    setStage('task', child || (['branding','languages','navigation','translation'].includes(key) ? 'home' : key));
  }
  // A built-in content page chosen as its own tab (About Us, Our Story, Contact Us) is its own guided step. Its real
  // editor is docked in the config column, in place of Vision's custom-pages list (Gal, 2026-11-18: the About Us step
  // showed the custom page panel). Undocking returns it to the third-panel body where Vision keeps it.
  const PAGE_STEPS = ['about', 'contact', 'story'];
  const GUIDED_PAGES = key => ['gifts', 'point-shop', 'share-credit', 'referral', 'account'].includes(key) || key.startsWith('cpage-');
  function dockPage(key) {
    const detail = document.querySelector(`.bp-detail[data-bp-page="${key}"]`);
    const panel = document.getElementById('config-panel');
    if (!detail || !panel) return;
    window.closeL3Panel?.();
    let host = document.getElementById('jf-page-host');
    if (!host) { host = document.createElement('div'); host.id = 'jf-page-host'; }
    panel.prepend(host);
    host.replaceChildren(detail);
    detail.classList.add('show');
    document.body.classList.add('jf-page-step');
  }
  function undockPage() {
    const host = document.getElementById('jf-page-host');
    document.body.classList.remove('jf-page-step', 'jf-hub-step');
    if (!host?.firstElementChild) return;
    const detail = host.firstElementChild;
    detail.classList.remove('show');
    document.getElementById('l3-body')?.append(detail);
  }
  function openEditor(key = 'home', deep = false) {
    dropPreview();
    undockPage();
    window.closeL4Panel?.(); window.closeL3Panel?.();
    ui.returnTask = ui.task;
    ui.deep = deep && !!ui.task;
    endGuide();
    ui.stage = 'editor'; ui.tools = true; ui.error = '';
    document.body.classList.remove('jf-review');
    document.body.dataset.bridgeStage = 'editor';
    // About Us / Our Story / Contact Us as their own tab are list cards now (Gal, Nov 29): the page's parts, each opening
    // Both modes use the same screen adapters and phone state.
    if (ui.deep && key === ui.task && GUIDED_PAGES(key) && listAdapter(key)) model.show(key);
    else if (ui.deep && HUB_STEPS.includes(key) && key === ui.task) { document.body.classList.add('jf-hub-step'); model.show(key); }
    else if (ui.deep && PAGE_STEPS.includes(key) && key === ui.task && listAdapter(key)) model.show(key);
    else if (['about','contact','account','story'].includes(key)) { ctx.goToStep('pages'); ctx.openBuiltInPageEditor(key); if (ui.deep && PAGE_STEPS.includes(key) && key === ui.task) dockPage(key); }
    else if (key.startsWith('cpage-')) { ctx.goToStep('pages'); ctx.openDrill('cp-pages',key); model.show(key); }
    // Guided Online ordering stays off Vision's own Online ordering step: entering it re-applies an ordering preset to Home
    // (Order Again, Top Items → Promo cards, Social) before the merchant answers. The card, phone and docked Settings don't need it.
    else if (!(['order', 'qr'].includes(key) && ui.deep)) ctx.goToStep(key === 'order' ? 'online-ordering' : key === 'qr' ? 'home' : key);
    if (key === 'order') model.show('order');
    // My QR opens its sheet over the phone; any other screen closes it.
    if (key === 'qr') { model.show('home'); model.show('qr'); }
    else if (document.querySelector('.phone-modal.open[data-modal="qr"]')) window.closeModal?.();
    render();
  }
  function render() {
    if (!model) return;
    // Website ordering already says where the menu is (Gal, Dec 1): the menu follows it even before its screen is opened.
    if (listsReady) LIST_SCREENS.menu.sync();
    const active = document.activeElement;
    const focusID = active?.id;
    const selection = active && ['TEXTAREA','INPUT'].includes(active.tagName) ? [active.selectionStart,active.selectionEnd] : null;
    document.body.dataset.bridgeStage = ui.stage;
    document.body.dataset.jStep = ui.question;
    const orderOnly = ui.stage === 'wizard' && ui.question === 'offering' && s.order.offered === true;
    document.body.classList.toggle('jf-order-only', orderOnly);
    document.body.classList.toggle('jf-ordering', model.hasOrdering());
    const orderCard = document.querySelector(`#app-shell [data-widget="${ORDER_CARD}"]`);
    if (orderCard) orderCard.inert = orderOnly;
    document.getElementById('bottom-nav').inert = orderOnly;
    document.body.classList.toggle('bridge-tools-open', ui.stage === 'editor' && ui.tools);
    document.body.classList.toggle('jf-review', ['generated','plan','review'].includes(ui.stage));
    const deepMode = ui.stage === 'editor' && ui.deep;
    document.body.classList.toggle('jf-deep-edit', deepMode);
    document.body.classList.toggle('jf-guided', deepMode && guidedStep());
    const existingOverview = s.origin === 'existing' && ['generated', 'plan', 'review'].includes(ui.stage);
    document.body.classList.toggle('jf-existing-overview', existingOverview);
    document.body.classList.toggle('jf-full', ui.full || existingOverview);
    const wizardMode = ui.stage === 'wizard';
    const building = ui.stage === 'building';
    const remaining = model.tasks().filter(item=>!item.done).length;
    const answering = wizardMode && ui.editingAnswers;
    const appStatus = launch
      ? '<button type="button" class="jf-private" data-live-details aria-haspopup="dialog"><i aria-hidden="true"></i>Live in both stores<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>'
      : s.origin === 'existing'
        ? '<span class="jf-private jf-is-live"><i aria-hidden="true"></i>Live</span>'
        : '<span class="jf-private"><i aria-hidden="true"></i>Private draft · nothing is live</span>';
    const updateCount = liveDirtyScreens.size;
    const updateBtn = s.origin === 'existing' && ['editor','task','plan','review'].includes(ui.stage)
      ? `<button type="button" class="jf-update-btn${updateCount ? ' is-ready' : ''}" data-j-action="open-live-update" ${updateCount ? '' : 'disabled'} aria-label="${updateCount ? `Update my app, ${updateCount} ${updateCount === 1 ? 'screen' : 'screens'} changed` : 'App is up to date'}">${updateCount ? `Update my app <span class="jf-update-count">${updateCount}</span>` : 'Up to date'}</button>`
      : '';
    const navControls = s.origin === 'existing'
      ? `${!wizardMode && !building && !['saved', 'ready'].includes(ui.stage) ? button('plan', `${SCREENS_ICON}All screens`, existingOverview ? 'aria-current="page"' : '') : ''}${updateBtn}`
      : `${['editor','task','plan','review','generated'].includes(ui.stage) ? appStatus : ''}${answering ? button('answers-cancel', ui.answersFrom?.stage === 'ready' ? 'Back to my draft' : 'Back to my app') : ''}${!wizardMode && !building && !['saved', 'ready'].includes(ui.stage) ? `${button('plan',`${SCREENS_ICON}All screens`)}${ui.full ? button('guided', ui.guidedFrom && ui.guidedFrom !== 'review' ? 'Back to guided setup' : 'Guided setup') : button('editor','Full editor')}` : ''}${!['saved', 'ready'].includes(ui.stage) && !building ? button('save-exit','Pause here') : ''}`;
    header.innerHTML = `<div class="br-identity"><span class="br-logo">C</span><div><b>Como App Builder</b><small>${s.origin === 'existing' ? 'Editing an existing app' : 'Building your first app'} · ${esc(s.business.name)}</small></div></div>
      <div class="br-header-status">${answering ? 'Editing your setup answers' : s.origin !== 'existing' && ui.stage !== 'saved' ? phaseSteps() : ui.stage === 'saved' ? `${remaining} ${remaining === 1 ? 'screen' : 'screens'} left to set up` : ''}</div>
      <nav aria-label="App building controls">${s.origin === 'existing' && ['editor','task','plan','review','generated'].includes(ui.stage) ? appStatus : ''}${navControls}</nav>`;
    if (ui.stage === 'editor' && !deepMode) header.insertAdjacentHTML('beforeend',button('return-task',ui.returnTask ? 'Back to guided setup' : 'Back to overview'));
    let rail = document.getElementById('jf-task-collapsed');
    if (!rail) { rail = document.createElement('aside'); rail.id = 'jf-task-collapsed'; rail.setAttribute('aria-label','Your screens'); document.querySelector('.workspace').prepend(rail); }
    // The two modes share screen editors. Only guided setup gates the sidebar on progress.
    const sideMode = (deepMode && guidedStep()) || ['task', 'plan', 'generated', 'review'].includes(ui.stage);
    document.body.classList.toggle('jf-side', sideMode);
    rail.hidden = !(sideMode || deepMode);
    const railHTML = existingOverview
      ? editorSidebar(model.tasks())
      : (deepMode && !guidedStep() ? collapsedTask() : sideMode ? sidebar() : '');
    if (rail._last !== railHTML) { rail.innerHTML = railHTML; rail._last = railHTML; }
    let card = document.getElementById('jf-cl');
    if (deepMode && guidedStep() && (ui.returnTask !== 'pages' || ui.setupView)) {
      if (!card) { card = document.createElement('section'); card.id = 'jf-cl'; card.setAttribute('aria-label', 'Checklist'); }
      const column = document.querySelector('.workspace > .config-column');
      const panel = document.getElementById('config-panel');
      if (column && panel && card.nextElementSibling !== panel) column.insertBefore(card, panel);
      const listing = listAdapter(ui.returnTask), asking = ui.setupView || cardScreen(ui.returnTask) && !ui.qShowList;
      document.body.classList.toggle('jf-qmode', asking);
      document.body.classList.toggle('jf-listmode', asking && (ui.setupView || !!listing));
      document.body.classList.toggle('jf-setupmode', !!ui.setupView);
      const html = ui.setupView ? setupCard() : asking ? (listing ? listCard(listing) : questionCard()) : checklistCard();
      const wst = listing?.walk && activeList() ? listState(ui.returnTask) : null, walkingNow = !!wst && (wst.step === 'q' || wst.step === 'add');
      // The screens list keeps its names while a third column is open (Celia, Dec 1: no hovering to find your way back).
      // It folds to the rail only while an item is open in the 4th panel (the body observer by the rail tooltip owns that).
      document.body.classList.toggle('jf-sp-folded', walkingNow && wst.step === 'q' && !!wst.fold);
      // A setting the walk question already asks is hidden in the settings below it (Gal, Dec 9: no asking twice).
      const lst = listing?.walk && activeList() ? listState(ui.returnTask) : null;
      const askedKey = walkingNow && wst.step === 'q' ? walkKeys2(listing)[wst.qi] : lst?.open;
      const asked = askedKey ? listing.walk(askedKey)?.asks : '';
      if (asked) document.body.dataset.wkAsks = asked; else delete document.body.dataset.wkAsks;
      if (card._last !== html) { card.innerHTML = html; card._last = html; }
      placeAddPop();
      requestAnimationFrame(placeAddPop);
      syncBrandQuestion();
      syncSetupPanel();
      const logoStatus = document.getElementById('brand-tune-logo-val');
      if (ui.returnTask === 'branding' && s.logo && logoStatus?.textContent === 'Not uploaded') logoStatus.textContent = `Using initials: ${initialsOf(s.business.name)}`;
    } else { card?.remove(); document.body.classList.remove('jf-qmode', 'jf-listmode', 'jf-setupmode', 'jf-walk-rail', 'jf-sp-folded'); }
    // The column header names the screen. Screens without a settings page of their own (Online ordering, My QR, About Us,
    // Review translations) kept the last page's name there (Celia's session, Nov 30); a section open below keeps Vision's.
    const crumb = document.getElementById('cp-breadcrumb'), crumbLabel = ui.returnTask && ui.returnTask !== 'pages' ? taskLabel(ui.returnTask) : '';
    if (crumb && ui.setupView && deepMode) {
      if (!('suWas' in crumb.dataset)) { crumb.dataset.suWas = crumb.innerHTML; crumb.dataset.suTask = ui.returnTask || ''; }
      const want = '<span class="cp-crumb-item current jf-crumb">Setup</span><span class="cp-crumb-level">Answers</span>';
      if (crumb.innerHTML !== want) crumb.innerHTML = want;
    } else if (crumb && 'suWas' in crumb.dataset) {
      if (crumb.dataset.suTask === (ui.returnTask || '')) crumb.innerHTML = crumb.dataset.suWas;
      delete crumb.dataset.suWas; delete crumb.dataset.suTask;
    }
    if (crumb && crumbLabel && !ui.setupView && deepMode && guidedStep() && (document.body.classList.contains('jf-page-step') || crumb.querySelectorAll('.cp-crumb-item').length <= 1)
      && crumb.querySelector('.cp-crumb-item.current')?.textContent !== crumbLabel && ui.returnTask !== 'branding')
      crumb.innerHTML = `<span class="cp-crumb-item current jf-crumb">${esc(crumbLabel)}</span><span class="cp-crumb-level">Screen</span>`;
    if (!deepMode) endGuide();
    // Menu bar question: the app behind is blurred and a label points at the bar, so it's clear this step controls it.
    const navStep = ui.stage === 'wizard' && ui.question === 'navigation';
    let callout = document.getElementById('jf-nav-callout');
    const nav = document.getElementById('bottom-nav');
    if (navStep && nav && !callout) { callout = Object.assign(document.createElement('div'), { id: 'jf-nav-callout', textContent: 'Your menu bar' }); callout.setAttribute('aria-hidden', 'true'); nav.parentElement.append(callout); }
    else if (!navStep) callout?.remove();
    // The phone always shows Home in the editor list's order while the merchant arranges it in the wizard.
    const inDeck = wizardMode && ui.question === 'home';
    if (inDeck) { ctx.reorderPhoneWidgets?.(); model.syncHomeLayout(); }
    document.body.classList.toggle('jf-multilang', languages().length > 1);
    requestAnimationFrame(() => { applyDensity(); markNext(); syncTranslationPhone(); syncHomePins(); syncScanCard(); fitReveal(); qHighlight(); syncListPins(); syncOrientation(); syncThemeLocks(); window.__comoEditRules?.sync(); });
    if (inDeck) setTimeout(syncHomePins, 350);
    surface.hidden = ui.stage === 'editor';
    if (!surface.hidden) {
      const details = inDeck && surface.querySelector('#jf-home-details');
      if (details) {
        const html = homeDetails();
        if (details._last !== html) { details.innerHTML = html; details._last = html; }
        surface.querySelector('[data-j-action="next"]').disabled = !currentComplete();
      } else {
        const body = ui.stage === 'wizard' ? wizard() : building ? buildingScreen() : ui.stage === 'ready' ? readyScreen() : ['generated','plan'].includes(ui.stage) ? plan() : ui.stage === 'task' ? task() : ui.stage === 'review' ? review() :
          `${heading('Private draft','Your draft is paused','Keep this tab open to continue. Closing or reloading it resets this demo.')}${button('resume','Return to my draft','',true)}`;
        surface.innerHTML = `${ui.error ? `<p class="jf-error" role="alert">${esc(ui.error)}</p>` : ''}${body}`;
      }
    }
    syncReveal();
    let toolbar = document.getElementById('jf-preview-controls');
    if (!toolbar) { toolbar = document.createElement('div'); toolbar.id = 'jf-preview-controls'; document.getElementById('preview-area').prepend(toolbar); }
    toolbar.innerHTML = `<label>Preview language <select id="jf-preview-language" data-j-field="preview-language">${languages().map(code=>`<option value="${code}" ${code === model.locale() ? 'selected' : ''}>${localeName(code)}</option>`).join('')}</select></label><span>${!s.main ? 'English preview until you choose a main language.' : 'Demo UI fixtures; Hub/provider/media content may have its own language.'}</span>`;
    // The demo footer is gone (Gal, 2026-11-29): existing-app entry stays at ?existing=1, and Start over is in the sidebar.
    document.getElementById('bridge-footer').hidden = true;
    if (ui.flash) { const target = ui.flash; ui.flash = null; requestAnimationFrame(() => ui.flashTarget?.(target)); }
    // Opening the page menu scrolls just enough to show all of it, Done included.
    if (ui.navOthersReveal) { ui.navOthersReveal = false; requestAnimationFrame(() => document.getElementById('jf-nav-others')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })); }
    const restoreID = ui.languageFocus || focusID;
    ui.languageFocus = null;
    if (restoreID) {
      const target = document.getElementById(restoreID) || (restoreID === 'jf-task-title' ? surface.querySelector('.br-title') : null);
      if (target) { target.focus({preventScroll:true}); if (ui.selectOnFocus) { target.select?.(); ui.selectOnFocus = false; } if(restoreID === focusID && selection?.[0] !== null && typeof selection?.[0] === 'number' && ['TEXTAREA','INPUT'].includes(target.tagName) && !['color','file','number','checkbox'].includes(target.type)) target.setSelectionRange(...selection); }
    }
  }

  function chooseLanguage(action, code) {
    const selected = s.main ? languages() : [];
    const inWizard = ui.stage === 'wizard' || !!ui.setupView;
    ui.primaryHint = false;
    if (inWizard && action === 'language-toggle' && code === s.main) {
      ui.primaryHint = true;
      ui.languageMessage = selected.length > 1 ? 'To remove this language, choose another primary language first.' : 'Add another language before changing your primary language.';
      return;
    }
    if (action === 'language-default') {
      model.setLanguages(code, selected.filter(value => value !== code));
      ui.languageMessage = `${localeName(code)} is now the primary language.`;
      ui.languageFocus = `jf-language-toggle-${code}`;
      return;
    }
    if (selected.includes(code)) {
      if (selected.length === 1) {
        ui.languageMessage = 'Keep at least one app language.';
        ui.languageFocus = `jf-language-toggle-${code}`;
        return;
      }
      const remaining = selected.filter(value => value !== code);
      const primary = code === s.main ? remaining[0] : s.main;
      model.setLanguages(primary, remaining.filter(value => value !== primary));
      ui.languageMessage = `${localeName(code)} removed. ${localeName(primary)} is the default.`;
    } else {
      const primary = s.main || code;
      model.setLanguages(primary, [...selected, code].filter(value => value !== primary));
      ui.languageMessage = s.main === code && selected.length === 0 ? `${localeName(code)} is the default.` : `${localeName(code)} added.`;
    }
    ui.languageFocus = action === 'language-remove' ? (ui.languageOpen ? 'jf-language-search' : 'jf-language-trigger') : `jf-language-toggle-${code}`;
  }

  function changeMenu(kind) {
    if (ctx.menuState.approach && ctx.menuState.approach !== kind && !window.confirm('Switch menu approach? Existing content stays in this draft so you can switch back.')) return;
    model.mutate(()=> {
      ctx.menuState.approach = kind;
      ctx.menuState.screen = kind === 'manual' ? 'build-method' : kind;
      ctx.menuState.manual.started = kind === 'manual' || ctx.menuState.manual.started;
      ctx.renderMenuPhone();
      s.confirmed = s.confirmed.filter(page=>page !== 'menu' && !(page === 'more' && model.morePages().includes('menu')));
    });
    ui.menuChoosing = false;
  }
  async function loadFile(inputElement) {
    const file = inputElement.files[0];
    if (!file) return;
    if (inputElement.dataset.jFile === 'logo') {
      if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type) || file.size > 5*1024*1024) throw new Error('Choose a PNG, JPG, WebP or SVG no larger than 5 MB. Your previous logo is unchanged.');
      const result = await window.ComoImageTools.prepare(file, { slot: 'logo' });
      if (!result) return;
      const data = result.dataUrl;
      ctx.applySetupLogo(data, file.name);
      document.querySelectorAll('.brand-mark.has-logo').forEach(mark => { mark.style.setProperty('background-size','contain','important');mark.style.backgroundRepeat='no-repeat'; });
      s.logo = true;
      ui.logoColors = await extractLogoColors(data).catch(() => []);
    } else {
      if (file.type !== 'application/pdf' || file.size > 20*1024*1024 || !(await file.slice(0,5).text()).startsWith('%PDF-')) throw new Error('Choose a valid PDF no larger than 20 MB. The previous menu is unchanged.');
      const transfer = new DataTransfer(); transfer.items.add(file);
      const original = document.getElementById('ms-pdf-input'); original.files=transfer.files; original.dispatchEvent(new Event('change',{bubbles:true}));
    }
    ui.error = ''; refresh();
  }
  document.addEventListener('change', event => {
    if (!event.target.matches('[data-j-file]')) return;
    // Logo question: once the logo is in, its settings open beside the card (Gal, Nov 29), like the splash screen's.
    const fromQuestion = event.target.id === 'jf-q-logo';
    loadFile(event.target).then(() => { if (fromQuestion && s.logo && ui.stage === 'editor' && ui.returnTask === 'branding') { brandOpen('brand-logo'); render(); } })
      .catch(error=>{ui.error=error.message;ctx.showToast(error.message,{variant:'error'});render();});
  });
  document.addEventListener('focusin', event => {
    if (event.target.dataset.jTranslation) model.show(event.target.dataset.jPage === 'custom' ? 'more' : event.target.dataset.jPage);
  });
  document.addEventListener('input', event => {
    const node = event.target;
    if (node.dataset.jField === 'nav-custom-name') { ui.navCustom = node.value; const add = document.querySelector('[data-j-action="nav-custom-add"]'); if (add) add.disabled = !node.value.trim(); return; }
    if (node.dataset.jText) { model.putText(node.dataset.jText,node.value,model.main()); return; }
    if (node.dataset.jTranslation) {
      model.show(node.dataset.jPage === 'custom' ? 'more' : node.dataset.jPage); model.putText(node.dataset.jTranslation,node.value,ui.translationLocale);
      if (node.id === 'jf-tr-input') { const next = document.querySelector('[data-j-action="tr-next"]'); if (next) next.disabled = !node.value.trim(); requestAnimationFrame(syncTranslationPhone); }
      return;
    }
    const field = node.dataset.jField;
    if (!field) return;
    if(field === 'language-search') {ui.languageQuery=node.value;render();}
    else if(field === 'business-name') {
      s.business.name=node.value; ctx.setBrand(node.value.trim() || 'Your business', initialsOf(node.value), '');
      // The phone's header name follows Branding's own name field (it re-applies it), so change it there too.
      const bound=document.querySelector('input[data-bind-text*="brand-text .name"]');
      if(bound){bound.value=node.value.trim()||'Your business';bound.dispatchEvent(new Event('input',{bubbles:true}));}
      refresh();
    }
    else if(field === 'order-url') ui.draftURL=node.value;
    else if(field === 'menu-url') ui.menuURL=node.value;
    else if(field === 'custom-title') ui.customTitle=node.value;
    else if(['category','item','price'].includes(field)) ui[field]=node.value;
    else if(field === 'color') { const original=document.getElementById('gf-accent-custom');original.value=node.value;original.dispatchEvent(new Event('input',{bubbles:true}));s.color=true;refresh(); }
    else if(field === 'tagline') { const original=document.getElementById('gf-branding-headline');if(original){original.value=node.value;original.dispatchEvent(new Event('input',{bubbles:true}));} }
    else if(field === 'rw-block') { const original=document.querySelector(`#rw-widget-list [data-rw-block="${node.dataset.block}"] [data-inline="${node.dataset.inline}"]`);if(original){original.value=node.value;original.dispatchEvent(new Event('input',{bubbles:true}));} }
  });
  document.addEventListener('change', event => {
    const node = event.target;
    if(node.dataset.jReward) {
      const toggle=document.querySelector(`#rw-widget-list [data-bind="[data-slot-name='rewards-${node.dataset.jReward}']"]`);
      if(toggle && toggle.classList.contains('on')!==node.checked) toggle.click();
      refresh();
    } else if(node.dataset.jField === 'preview-language') {ctx.multiLanguage.setLocale(node.value);model.render();refresh();}
    else if(node.dataset.jField === 'translation-locale') {ui.translationLocale=node.value;ctx.multiLanguage.setLocale(node.value);refresh();}
    else if(node.dataset.jField === 'provider-location') {s.order.location=node.value;refresh();}
    else if(node.dataset.jField === 'empty-member') {s.memberEmpty=node.checked;model.render();refresh();}
  });
  document.addEventListener('click', event => {
    const node=event.target.closest('[data-j-action]');
    if(!node || node.disabled) return;
    let action=node.dataset.jAction; const value=node.dataset.value;
    ui.error='';
    // "Not sure yet" is the same answer as "Continue without ordering", and goes straight to the next question.
    if(action==='offering-skip'){setOffering(false);action='next';}
    if(action.startsWith('tr2-')){trList.action(action,value);render();return;}
    if(action==='language-open'){ui.languageOpen=!ui.languageOpen;ui.languageFocus=ui.languageOpen?'jf-language-search':'jf-language-trigger';}
    else if(['language-toggle','language-default','language-remove'].includes(action)) chooseLanguage(action,value);
    else if(action==='initials'){if(document.querySelector('.brand-mark.has-logo'))ctx.clearSetupLogo();ctx.setBrand(s.business.name.trim()||'Your business',initialsOf(s.business.name),'');s.logo=true;ui.logoColors=[];}
    else if(action==='color'){const original=document.getElementById('gf-accent-custom');original.value=value;original.dispatchEvent(new Event('input',{bubbles:true}));s.color=true;if(s.homeTemplate)applyHomeLook(s.homeTemplate);}
    else if(action==='brand-theme'){const vt=document.querySelector(`[data-brand-theme="${value}"]`);if(vt&&!vt.disabled){vt.click();s.lookEdited=true;}ui.languageFocus=`jf-theme-${value}`;}
    else if(action==='brand-shape'){['card','button'].forEach(kind=>{const slider=document.getElementById(`brand-${kind}-shape`);if(slider){slider.value=value;slider.dispatchEvent(new Event('input',{bubbles:true}));}});ui.languageFocus=`jf-shape-${value}`;}
    else if(action==='q-font-upload'){ui.fontPending=true;document.getElementById('brand-custom-font-file')?.click();return;}
    else if(action==='brand-font'){
      const family=FONT_STYLES.find(([key])=>key===value)?.[2]||'';
      Promise.all([pickFont('title',family),pickFont('body',value==='elegant'?'Lato':family)]).then(()=>{ui.languageFocus=`jf-font-${value}`;render();});return;
    }
    else if(action==='offering'){setOffering(value==='yes');ui.languageFocus=`jf-offering-${value}`;}
    else if(action==='template'){
      const keys=eligibleHomes(), i=keys.indexOf(s.homeTemplate);
      const key=value;
      const from=s.homeTemplate;
      if(from&&from!==key&&ui.homeReordered){
        ui.homeUndo={from,sections:[...model.currentSections()]};
      } else if(from!==key){
        ui.homeUndo=null;
      }
      model.chooseHome(key);
      applyHomeLook(key);
      if(from!==key) ui.homeReordered=false;
      model.show('home');
      // From Setup answers the change replaces the Home's sections, so it can be undone (Gal, Nov 30: warn before it).
      if(ui.setupView&&from&&from!==key) ctx.showToast?.(`Your Home now starts with ${homeTemplate(key).title}.`,{actionLabel:'Undo',onAction:()=>{model.chooseHome(from);applyHomeLook(from);model.show('home');render();}});
      const shell=document.getElementById('app-shell');
      shell.scrollTop=0;
      // Pointer switches slide the new Home in from the side it came from; keyboard switches stay instant.
      if(from!==key&&event.detail>0){
        const dir=keys.indexOf(key)<i?-1:1;
        const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
        shell.animate(calm?[{opacity:.5},{opacity:1}]:[{opacity:.35,transform:`translateX(${dir*28}px)`},{opacity:1,transform:'none'}],{duration:calm?120:240,easing:'cubic-bezier(.23,1,.32,1)'});
      }
      ui.languageFocus=node.id;
    }
    else if(action==='home-move'){
      const dir=Number(node.dataset.dir)||0;
      const order=[...model.includedHomeSections()];
      const fromIdx=order.indexOf(value), toIdx=fromIdx+dir;
      const brandLocked=row=>row==='profile'&&s.homeLayout==='brand';
      if(fromIdx>=0&&toIdx>=0&&toIdx<order.length&&!brandLocked(order[fromIdx])&&!brandLocked(order[toIdx])){
        order.splice(fromIdx,1); order.splice(toIdx,0,value);
        model.orderSections(order);
        ui.homeReordered=true; ui.homeUndo=null;
        syncHomePins();
      }
    }
    else if(action==='home-undo'&&ui.homeUndo){
      const {from,sections}=ui.homeUndo;
      ui.homeUndo=null;
      model.chooseHome(from);
      model.orderSections(sections);
      applyHomeLook(from);
      ui.homeReordered=true;
      model.show('home');
      syncHomePins();
      ui.languageFocus=`jf-template-${from}`;
    }
    else if(action==='method'){
      if(value==='later'){model.setOrderingKind(null);s.order.deferred=true;}else{s.order.deferred=false;model.setOrderingKind(value);}
      ui.qMsg='';ui.languageFocus=`jf-oo-${value}`;
      if(ui.returnTask==='order'){
        model.show('order');
        // The answer's setup opens beside the card at once; "Decide later" closes whatever was open.
        if(value==='native'){ui.languageFocus=null;openOrderingPanel(s.order.connected?'admin':undefined);}
        else if(value==='website'){ui.languageFocus=null;openWebPanel();}
        else closeOrderingPanel();
      }
    }
    else if(action==='q-qr'){s.qrHideCode=value==='hide';document.body.classList.toggle('jf-qr-nocode',s.qrHideCode);model.show('qr');ui.languageFocus=`jf-qr-${value}`;}
    else if(action==='q-oo-web'){ui.qMsg='';openWebPanel();render();return;}
    else if(action==='q-oo-web-close'){closeWebPanel();ui.languageFocus='jf-oo-website';}
    else if(action==='q-oo-connect'){openOrderingPanel(value||undefined);ui.languageFocus=null;render();return;}
    else if(action==='q-oo-help'){s.order.helpAsked=true;ctx.showToast?.('A Como ordering specialist will contact you (prototype)');ui.languageFocus='jf-oo-help';}
    else if(action==='q-oo-url'){
      const url=ui.draftURL??s.order.url;
      if(!safeURL(url)){const msg=document.getElementById('jf-oo-web-msg');if(msg)msg.textContent='Enter the full address, starting with https://';document.getElementById('jf-oo-url')?.focus();return;}
      s.order.url=url;s.order.deferred=false;ui.qMsg='';model.render();closeWebPanel();model.show('order');ui.languageFocus='jf-oo-web-change';
    }
    else if(action==='cl-toggle'){ui.clCollapsed=!ui.clCollapsed;ui.languageFocus='jf-cl-toggle';}
    else if(action==='revisit-home'||action==='revisit'){ui.question=action==='revisit'?value:'home';ui.returnToDraft=true;setStage('wizard');return;}
    // The ready screen's Back (Celia, Dec 1): the last question again, stepping back from there as usual.
    else if(action==='ready-back'){ui.question='navigation';ui.returnToDraft=false;ui.languageOpen=false;ui.languageQuery='';setStage('wizard');return;}
    else if(action==='scan-preview'){ctx.showToast?.('In the real App Builder this code opens your draft on your phone. In this prototype it’s a sample.');return;}
    else if(action==='business-type'){s.business.type=value;ui.languageFocus=`jf-business-${value}`;}
    else if(action==='home-edit'){ui.homeEditing=!ui.homeEditing;ui.languageFocus='jf-change-sections';}
    else if(action==='home-block'){
      const on=!model.selectedHome().includes(value);model.toggleHome(value,on);
      // In the wizard list, a newly added section joins the end of the "On your Home" order.
      if(on&&ui.stage==='wizard'){const row=model.ROW_OF[value];model.orderSections([...model.currentSections().filter(key=>key!==row),row]);ui.flash=`.app-page[data-page="home"] ${HOME_TARGET[value]}`;}
      else if(on)ui.flash=node.dataset.jTarget;
      ui.homeStatus=`${HOME_CHOICES[value][0]} ${on?'added':'removed'}.`;ui.languageFocus=`jf-home-check-${value}`;
    }
    else if(action==='reward'){const toggle=document.querySelector(`#rw-widget-list [data-bind="[data-slot-name='rewards-${value}']"]`);const on=!rewardOn(value);toggle?.click();if(on)ui.flash=node.dataset.jTarget;}
    else if(action==='rw-move'){
      const rows=rewardRows();const index=rows.findIndex(row=>rewardRowId(row)===value);const dir=Number(node.dataset.dir);const target=rows[index+dir];
      if(target){dir<0?target.before(rows[index]):target.after(rows[index]);window.layoutRewardsStage?.();const key=rows[index].querySelector('[data-rw-key]')?.dataset.rwKey;if(key)ui.flash=`.app-page[data-page="rewards"] [data-slot-name="rewards-${key}"]`;}
      const moved=rewardRows().findIndex(row=>rewardRowId(row)===value);ui.languageFocus=`jf-move-${value}-${(dir<0&&moved===0)||(dir>0&&moved===rewardRows().length-1)?-dir:dir}`;
    }
    else if(action==='rw-add'){
      document.querySelector(`[data-rw-add="${value}"]`)?.click();
      window.closeL4Panel?.();window.closeL3Panel?.();document.body.classList.remove('l3-open','l4-open');
      const added=document.getElementById('rw-widget-list')?.lastElementChild;
      if(added?.dataset.rwBlock){ui.languageFocus=value==='text'?`jf-blk-${added.dataset.rwBlock}-heading`:`jf-move-blk-${added.dataset.rwBlock}--1`;ui.selectOnFocus=value==='text';}
    }
    else if(action==='more-move'){const dir=Number(node.dataset.dir);model.moveMore(value,dir);const pages=model.morePages();const at=pages.indexOf(value);ui.languageFocus=`jf-move-more-${value}-${(dir<0&&at===0)||(dir>0&&at===pages.length-1)?-dir:dir}`;ui.flash=`.app-page[data-page="more"] .more-tile[data-tile-key="${value}"]`;}
    else if(action==='rw-remove'){document.querySelector(`#rw-widget-list [data-rw-block="${value}"] .w-del-icon`)?.click();ui.languageFocus='jf-rw-add-text';}
    else if(action==='empty-member'){s.memberEmpty=!s.memberEmpty;model.render();ui.flash=`.app-page[data-page="home"] ${HOME_TARGET.gifts}`;}
    else if(action==='page'||action==='page-other'){
      if(!toggleNavigationPage(value)) return;
      if(action==='page-other') ui.languageFocus=`jf-nav-other-${value}`;
    }
    else if(action==='nav-others'){ui.navOthersOpen=!ui.navOthersOpen;ui.navCustom=null;ui.languageFocus='jf-nav-others-toggle';ui.navOthersReveal=ui.navOthersOpen;}
    else if(action==='nav-others-done'){ui.navOthersOpen=false;ui.navCustom=null;ui.languageFocus='jf-nav-others-toggle';}
    else if(action==='nav-custom'){ui.navCustom='';ui.languageFocus='jf-nav-custom-name';}
    else if(action==='nav-custom-cancel'){ui.navCustom=null;ui.languageFocus='jf-nav-other-custom';}
    else if(action==='nav-custom-add'){
      const name=(ui.navCustom||'').trim();
      const key=name&&navigationSelection().length<navRoom()?window.createCustomPage?.(name):null;
      if(!key) return;
      ui.navCustom=null;toggleNavigationPage(key);ui.languageFocus=`jf-nav-other-${key}`;
    }
    else if(action==='next'){
      if(!currentComplete()) return;
      ui.languageOpen=false;ui.languageQuery='';
      if(ui.question==='business' && !s.main) model.setLanguages('en');
      if(ui.question==='logo'){s.logo=true;s.color=true;}
      if(ui.question==='offering'){
        if(!eligibleHomes().includes(s.homeTemplate)) { model.chooseHome(eligibleHomes()[0]); applyHomeLook(s.homeTemplate); }
        model.show('home');
      }
      if(ui.question==='home'){s.homeAnswered=true;ui.homeEditing=false;}
      if(ui.question==='navigation') s.navAnswered=true;
      if(ui.returnToDraft && !ui.editingAnswers){ui.returnToDraft=false;setStage('ready');return;}
      if(ui.question==='navigation'&&ui.editingAnswers){returnFromAnswers();return;}
      if(ui.question==='navigation'){const first=model.tasks().find(item=>!item.done);if(first){ui.languageFocus='jf-ready-title';morph(()=>setStage('ready'));}else setStage('review');return;}
      ui.question=questions()[questions().indexOf(ui.question)+1];
    } else if(action==='back') {ui.languageOpen=false;ui.languageQuery='';ui.homeEditing=false;ui.question=questions()[Math.max(0,questions().indexOf(ui.question)-1)];}
    else if(action==='skip'){setStage('plan');return;}
    else if(action==='save-order-url'){
      if(!safeURL(ui.draftURL)){ui.error='Enter a complete http:// or https:// website address. The last valid link is unchanged.';}
      else {s.order.url=ui.draftURL;s.order.deferred=false;model.render();}
    } else if(action==='defer-order'){s.order.deferred=true;ui.question='home';}
    else if(action==='order-change'){model.setOrderingKind(null);s.order.deferred=true;s.order.url='';ui.draftURL='';}
    else if(action==='plan'){setStage('plan');return;}
    else if(ui.full && (action==='edit-menu-bar' || action==='edit-answers')){
      if(ui.stage!=='editor')openTask('home');
      openSetup();
      if(action==='edit-menu-bar'){model.show('home');openSetupPanel('navigation');ui.languageFocus='jf-l3-title';}
    }
    else if(action==='editor-settings'){window.openSettings();return;}
    else if(action==='open-store-submission'){window.openSettings?.('app-submission');return;}
    else if(action==='open-live-update'){openLiveUpdateDialog();return;}
    else if(action==='rename-tab'){editTabName(node,value);return;}
    else if(action==='edit-answers'&&ui.stage==='editor'&&guidedStep()){if(!ui.setupView)openSetup();}
    else if(action==='su-open'){if(ui.setupOpen===value){closeSectionPanels();ui.setupOpen=null;}else openSetupPanel(value);ui.languageFocus=ui.setupOpen?'jf-l3-title':`jf-su-${value}`;}
    else if(action==='su-close'){closeSectionPanels();const back=setupBack();openTask(back?.key||'home');return;}
    else if(action==='edit-answers'){ui.answersFrom={stage:ui.stage,task:ui.deep?ui.returnTask:ui.task};ui.editingAnswers=true;ui.question=questions()[0];setStage('wizard');return;}
    else if(action==='answers-cancel'){returnFromAnswers();return;}
    else if(action==='start-over'){
      dropPreview();
      drawer.hidden=false;ui.modal=true;
      drawer.innerHTML=`${heading('Start over','Start your app again?','This clears your answers and everything you set up on your screens. You start again from the first question.')}<div class="br-actions jf-modal-actions">${button('close-modal','Keep my app')}${button('start-over-confirm','Start over','id="jf-start-over-confirm"',true)}</div>`;
      document.getElementById('jf-start-over-confirm')?.focus();return;
    }
    else if(action==='start-over-confirm'){location.assign(location.pathname);return;}
    else if(action==='review'){ui.deep?morph(()=>setStage('review')):setStage('review');return;}
    else if(action==='task'){ui.deep&&!ui.full?morph(()=>openTask(value)):openTask(value);return;}
    else if(action==='languages'){openTask('languages');return;}
    else if(action==='navigation'){openTask('navigation');return;}
    else if(action==='editor'){enterFullEditor();return;}
    else if(action==='guided'){
      const tasks=model.tasks();
      const back=tasks.find(t=>t.key===ui.guidedFrom) || tasks.find(t=>!t.done) || tasks.find(t=>t.key==='home');
      ui.full=false;
      openTask(back.key);
      return;
    }
    else if(action==='change-layout'){changeHomeLayout();return;}
    else if(action==='customize'){morph(()=>openEditor(value,true));return;}
    else if(action==='start-review'){landOnFirstTask();return;}
    else if(action==='brand-reviewed'){model.confirm('branding');openTask('home');return;}
    else if(action==='orient-next'){ui.orientStep=1;}
    else if(action==='orient-ok'){ui.orientSeen=true;ui.languageFocus='jf-q-title';}
    else if(action==='q-finish'){const key=ui.returnTask;ui.qMsg='';closeOrderingPanel();window.closeL4Panel?.();window.closeL3Panel?.();ui.q[key]=Math.max(0,questionsFor(key).length-1);finishTask(key);return;}
    else if(action==='q-step'){const key=ui.returnTask;ui.qMsg='';closeOrderingPanel();window.closeL4Panel?.();window.closeL3Panel?.();ui.q[key]=Number(value);ui.languageFocus=Number(value)>=questionsFor(key).length?'jf-q-next':'jf-q-title';}
    else if(action==='q-more'){openVisionPanel(value);return;}
    else if(action==='home-layout'){model.setHomeLayout(value==='brand'?'brand':'classic');model.show('home');ui.languageFocus=`jf-layout-${value}`;}
    else if(action==='q-bg'){
      if(value==='home'){s.lookEdited=false;applyHomeLook(s.homeTemplate);}
      else if(value==='solid'){s.lookEdited=true;document.querySelector('#appbg-mode [data-mode="solid"]')?.click();}
      else if(value==='gradient'){s.lookEdited=true;document.querySelector('#appbg-mode [data-mode="gradient"]')?.click();}
      else {s.lookEdited=true;brandOpen('brand-colours');document.querySelector('#appbg-mode [data-mode="image"]')?.click();}
    }
    else if(action==='q-splash'){
      if(value==='upload'){ui.splashPending=true;document.getElementById('launch-upload')?.click();}
      else if(value==='default'){document.getElementById('launch-reset')?.click();}
      else if(activeList()==='branding'){document.getElementById('launch-play')?.click();return;}
      else {openVisionPanel('brand-launch');setTimeout(()=>document.getElementById('launch-play')?.click(),250);return;}
    }
    else if(action.startsWith('lc-')){listAction(action,value);return;}
    else if(action.startsWith('wk-')){walkAction(action,value,node);return;}
    else if(action.startsWith('menu-')&&['menu-src','menu-hero','menu-first'].includes(action)){menuAction(action,value,node);return;}
    else if(action.startsWith('pf-')){
      const screen=activeList(),a=listAdapter(screen);if(!a?.flowAction)return;
      // Starting a flow from a row's panel leaves the list as it was before the walk (and ends a walk in progress, Dec 1).
      if(!a.inFlow?.()){const st=listState(screen);st.open=null;st.walking=false;st.dd=false;if(st.step==='q'||st.step==='add'){st.step='end';document.body.classList.remove('jf-sp-folded');}}
      const focus=a.flowAction(action,value,node);if(focus)ui.languageFocus=focus;
    }
    else if(action==='q-loc'){
      const part=LOC_PARTS.find(([key])=>key===value);const toggle=part&&locToggle(part[3]);
      if(toggle){const turnOn=!toggle.classList.contains('on');toggle.click();if(turnOn)ui.flash=`.app-page[data-page="locations"] ${part[3]}`;}
      ui.languageFocus=`jf-loc-${value}`;}
    else if(action==='page-guide'){startGuide();return;}
    else if(action==='coach'){focusItem(value);return;}
    else if(action==='return-task'){
      const back=()=>ui.returnTask?openTask(ui.returnTask):setStage('plan');
      ui.deep?morph(back):back();return;
    } else if(action==='confirm-task'){
      if(!['languages','navigation'].includes(ui.task) && model.valid(ui.task)) model.confirm(ui.task);
      if(ui.parentTask){const parent=ui.parentTask;ui.parentTask=null;openTask(parent);return;}
      const next=nextTaskAfter(ui.task);ui.languageFocus=next?titleFor(next.key):null;const go=()=>next?openTask(next.key):setStage('review');ui.deep?morph(go):go();return;
    } else if(action==='more-page'){
      if(model.navigation().overflow.includes(value)){ui.error='This page was selected in the wizard and is placed in More. Remove it through Pages & navigation if you no longer want it.';}
      else s.more=s.more.includes(value)?s.more.filter(key=>key!==value):[...s.more,value];
      s.confirmed=s.confirmed.filter(key=>key!=='more');model.render();
    } else if(action==='child'){
      if(value==='menu'){openTask('menu');ui.parentTask='more';return;}
      ui.child=value;model.show(value);
    } else if(action==='child-back'||action==='child-done'){ui.child=null;model.show('more');}
    else if(action==='create-page'){
      if(!ui.customTitle?.trim()){ui.error='Give the page a name first.';}
      else {
        const page=ctx.createCustomPage({name:ui.customTitle.trim(),silent:true});
        ctx.addPageSection(page,'text',{heading:'',body:''});
        s.custom.push({key:`cpage-${page.id}`});s.more.push(`cpage-${page.id}`);
        model.putText(`page:${page.id}:name`,ui.customTitle.trim(),model.main());
        ui.customTitle='';ui.languageFocus=`jf-text-${encodeURIComponent(`page:${page.id}:name`)}`;ui.selectOnFocus=true;model.show(`cpage-${page.id}`);model.render();
      }
    } else if(action==='menu-kind') changeMenu(value);
    else if(action==='menu-change'){ui.menuChoosing=true;}
    else if(action==='menu-cancel'){ui.menuChoosing=false;}
    else if(action==='save-menu-url'){
      if(!safeURL(ui.menuURL||'')) ui.error='Enter a complete http:// or https:// menu address. The last valid menu is unchanged.';
      else {ctx.menuState.webview.url=ui.menuURL;ctx.menuState.webview.connected=true;ctx.renderMenuPhone();model.render();}
    } else if(action==='add-item'){
      if(!ui.category.trim()||!ui.item.trim()) ui.error='Add a category and item name.';
      else {
        const menu=ctx.menuState.manual;
        let category=menu.categories.find(item=>item.name===ui.category.trim());
        if(!category){category={id:`jf-category-${Date.now()}`,name:ui.category.trim(),color:'#8a6a4a',hero:false,items:[]};menu.categories.push(category);}
        category.items.push({id:`jf-item-${Date.now()}`,name:ui.item.trim(),desc:'',price:ui.price.trim(),cal:'',layout:'card',color:'#8a6a4a',tags:[],available:true});
        menu.started=true;ctx.renderMenuPhone();ui.item=ui.price='';model.render();
      }
    } else if(action==='remove-item'){
      const category=ctx.menuState.manual.categories.find(item=>item.id===node.dataset.category);
      category.items=category.items.filter(item=>item.id!==node.dataset.item);ctx.renderMenuPhone();model.render();
    } else if(action==='connect-native'){model.connectNative(true);model.show('order');}
    else if(action==='connection-fail'){model.connectNative(false);}
    else if(action==='connection-cancel'){s.order.connected=false;s.order.failure='Connection cancelled. Your draft is unchanged; ordering still needs a connection.';model.render();}
    else if(action==='tr-lang'){ui.translationLocale=value;ctx.multiLanguage.setLocale(value);ui.languageFocus=`jf-tr-tab-${value}`;}
    else if(action==='tr-mode'){ui.trMode=value;}
    else if(action==='tr-go'){(ui.trIndex||={})[ui.translationLocale]=Number(value);ui.languageFocus='jf-tr-input';}
    else if(['tr-next','tr-skip','tr-keep'].includes(action)){
      const fields=trFields();const field=fields[ui.trIndex?.[ui.translationLocale]??0];
      if(action==='tr-keep'&&field){s.keptMain||={};s.keptMain[ui.translationLocale]=[...new Set([...(s.keptMain[ui.translationLocale]||[]),field.key])];}
      trAdvance(fields);
    }
    else if(action==='tr-keep-all'){
      const lang=ui.translationLocale;s.keptMain||={};
      s.keptMain[lang]=[...new Set([...(s.keptMain[lang]||[]),...trFields().filter(field=>trStatus(field.key,lang)==='todo').map(field=>field.key)])];
      const other=translationTargets().find(code=>code!==lang&&trCounts(trFields(),code).handled<trFields().length);
      if(other){ui.translationLocale=other;ctx.multiLanguage.setLocale(other);}
    }
    else if(action==='tr-later'){const next=nextTaskAfter('translation');next?openTask(next.key):setStage('review');return;}
    else if(action==='accept-translations'){s.translationSources=Object.fromEntries(model.fields().map(field=>[field.key,field.source]));s.translationAccepted=true;const next=nextTaskAfter('translation');next?openTask(next.key):setStage('review');return;}
    else if(action==='review-edit'){
      const parent=model.tasks().some(t=>t.key===value)?value:'more';openTask(parent,value!==parent?value:null);return;
    } else if(action==='save-exit'){ui.savedStage={stage:ui.stage,question:ui.question,task:ui.task,child:ui.child,full:ui.full};setStage('saved');return;}
    else if(action==='resume'){const saved=ui.savedStage;Object.assign(ui,saved);if(saved.stage==='editor'&&saved.task){openTask(saved.task,saved.child);return;}setStage(saved.stage,saved.child||saved.task||'home');return;}
    else if(action==='existing'){const url=new URL(location.href);url.search='?flow=edit';location.assign(url);return;}
    else if(action==='restart'){location.assign(location.pathname);return;}
    else if(action==='handoff'){
      if(model.tasks().some(item=>!item.done))return;
      // A first app continues into the store launch page (public/submit/). Review goes into this page's URL first, so
      // coming back lands on Review even when the browser reloads the page instead of restoring it.
      if(s.origin!=='existing'){
        openFirstSubmission();
        return;
      }
      if (window.openSettings) {
        window.openSettings('app-submission');
        return;
      }
      drawer.hidden=false;
      drawer.innerHTML=`${heading('Next step · introduction only',s.origin==='existing'?'Prepare an app update':'Prepare your first store submission',s.origin==='existing'?'Next, review how these changes will be delivered. Some changes may not need store resubmission. No update has been sent to Members.':'Next, prepare listing information, required assets and approvals. No app has been submitted.')}<p class="jf-warning">This walkthrough stops here. There are no forms, credentials or publishing actions in this introduction.</p>${button('close-modal','Back to Review','',true)}`;
      ui.modal=true;return;
    } else if(action==='close-modal'){ui.modal=false;drawer.hidden=true;return;}
    else return;
    render();
  });
  // Phone highlighting for controls that declare data-j-target (live phone only, not Review snapshots).
  const phoneTargets = selector => { try { return [...document.querySelectorAll(selector)].filter(el => !el.closest('.review-gallery') && el.getClientRects().length); } catch { return []; } };
  const clearHighlight = () => document.querySelectorAll('.jf-phone-highlight').forEach(el => el.classList.remove('jf-phone-highlight'));
  const highlight = selector => { clearHighlight(); const found = phoneTargets(selector); found.forEach(el => el.classList.add('jf-phone-highlight')); found[0]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  ui.flashTarget = selector => { const found = phoneTargets(selector); found.forEach(el => { el.classList.remove('jf-phone-flash'); void el.offsetWidth; el.classList.add('jf-phone-flash'); setTimeout(() => el.classList.remove('jf-phone-flash'), 1400); }); found[0]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  document.addEventListener('mouseover', event => { const node = event.target.closest?.('[data-j-target]'); if (node) highlight(node.dataset.jTarget); });
  document.addEventListener('mouseout', event => { const node = event.target.closest?.('[data-j-target]'); if (node && !node.contains(event.relatedTarget)) clearHighlight(); });
  document.addEventListener('focusin', event => {
    const show = event.target.closest?.('[data-j-show]');
    if (show && ['INPUT','TEXTAREA'].includes(event.target.tagName)) { if (document.querySelector('.app-page.active')?.dataset.page !== show.dataset.jShow) model.show(show.dataset.jShow); return; }
    if (ui.stage === 'task' && ui.task === 'more' && !ui.child && event.target.closest?.('#bridge-surface') && document.querySelector('.app-page.active')?.dataset.page !== 'more') model.show('more');
    const node = event.target.closest?.('[data-j-target]'); if (node) highlight(node.dataset.jTarget);
  });
  document.addEventListener('focusout', event => { if (event.target.closest?.('[data-j-target]')) clearHighlight(); });
  // Folded screens rail (Gal, Dec 1): pointing at or tabbing to a step names it at once, beside the rail. The browser's
  // own title tooltip is held back meanwhile so there aren't two.
  const railTip = document.createElement('div');
  railTip.id = 'jf-rail-tip'; railTip.hidden = true; railTip.setAttribute('aria-hidden', 'true');
  document.body.append(railTip);
  let tipHeld = [];
  const railOn = () => document.body.classList.contains('jf-walk-rail') && document.body.classList.contains('jf-sp-open');
  const hideTip = () => {
    railTip.hidden = true;
    tipHeld.forEach(el => { if (el.dataset.jfTitle != null) { el.title = el.dataset.jfTitle; delete el.dataset.jfTitle; } });
    tipHeld = [];
  };
  const showTip = target => {
    const item = railOn() && target?.closest?.('#jf-task-collapsed .jf-side-item, #jf-task-collapsed .jf-side-setup');
    if (!item) { hideTip(); return; }
    const nameEl = item.querySelector('.jf-side-name');
    const name = (item.classList.contains('jf-side-setup') ? nameEl?.firstChild?.textContent : nameEl?.textContent)?.trim();
    if (!name) { hideTip(); return; }
    const state = item.classList.contains('is-locked') ? (item.classList.contains('jf-side-review') ? ' · after every screen' : ' · after the screens above')
      : item.classList.contains('current') || item.classList.contains('is-current') ? ' · you’re here' : item.classList.contains('done') ? ' · done' : '';
    hideTip();
    [item, ...item.querySelectorAll('[title]')].forEach(el => { if (el.hasAttribute('title')) { el.dataset.jfTitle = el.title; el.removeAttribute('title'); tipHeld.push(el); } });
    railTip.textContent = name + state;
    const row = item.querySelector(':scope > .jf-side-row') || item, box = row.getBoundingClientRect();
    railTip.style.left = `${Math.round(box.right + 8)}px`;
    railTip.style.top = `${Math.round(box.top + box.height / 2)}px`;
    railTip.hidden = false;
  };
  document.addEventListener('pointerover', event => { if (railOn() || !railTip.hidden) showTip(event.target); });
  document.addEventListener('pointerout', event => { if (!railTip.hidden && !event.relatedTarget?.closest?.('#jf-task-collapsed .jf-side-item, #jf-task-collapsed .jf-side-setup')) hideTip(); });
  document.addEventListener('focusin', event => { if (railOn()) showTip(event.target); else if (!railTip.hidden) hideTip(); });
  document.addEventListener('focusout', () => { if (!railTip.hidden) hideTip(); });
  document.addEventListener('scroll', () => { if (!railTip.hidden) hideTip(); }, true);
  new MutationObserver(() => {
    // The screens list folds to this rail only while an item is open in the 4th panel (Gal, Dec 1); otherwise it keeps its names.
    const deep = document.body.classList.contains('jf-sp-l4') && document.body.classList.contains('l4-open');
    document.body.classList.toggle('jf-walk-rail', deep);
    if (!railTip.hidden && !railOn()) hideTip();
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  // Deep editing: hovering or focusing a config row outlines the phone part it affects; the row being edited stays outlined while its panel is open.
  const BRAND_TARGETS = { 'brand-logo': '.app-page.active .brand-mark', 'brand-header': '.app-page.active .app-top-header', 'brand-colours': '.app-page.active', 'brand-fonts': '.app-page.active .app-top-header', 'brand-shapes': '.app-page.active .loyalty-card' };
  function rowTargets(row) {
    const toggle = row.querySelector('[data-widget-toggle]');
    let selector = '';
    if (toggle) selector = `.app-page [data-widget="${toggle.dataset.widgetToggle}"]${toggle.dataset.bind ? `, ${toggle.dataset.bind}` : ''}`;
    else if (row.querySelector('[data-rw-key]')) selector = `[data-rw-tile="${row.querySelector('[data-rw-key]').dataset.rwKey}"]`;
    else if (row.dataset.rwBlock) selector = `.app-page[data-page="rewards"] [data-widget="rw-block-${row.dataset.rwBlock}"], .app-page[data-page="rewards"] [data-widget="${row.dataset.rwBlock}"]`;
    else if (row.dataset.tileKey) selector = `.app-page[data-page="more"] .more-tile[data-tile-key="${row.dataset.tileKey}"]`;
    else selector = BRAND_TARGETS[row.querySelector('[data-drill]')?.dataset.drill] || '';
    return selector ? phoneTargets(selector) : [];
  }
  const deepRow = target => ui.stage === 'editor' && target?.closest?.('.workspace > .config-column .cp-widget-row');
  const hoverRow = event => { const row = deepRow(event.target); if (!row) return; clearHighlight(); rowTargets(row).forEach(el => el.classList.add('jf-phone-highlight')); };
  document.addEventListener('mouseover', hoverRow);
  document.addEventListener('focusin', hoverRow);
  document.addEventListener('mouseout', event => { const row = deepRow(event.target); if (row && !row.contains(event.relatedTarget)) clearHighlight(); });
  const clearEditing = () => document.querySelectorAll('.jf-phone-editing').forEach(el => el.classList.remove('jf-phone-editing'));
  document.addEventListener('click', event => {
    const row = deepRow(event.target);
    if (!row) return;
    if (guidedStep() && event.isTrusted) {
      const id = event.target.closest('.toggle') ? 'toggle' : coachKey(row);
      if (id) { coachMark(ui.returnTask, id); refresh(); }
    }
    requestAnimationFrame(() => {
      if (!document.body.classList.contains('l3-open')) return;
      clearEditing();
      const found = rowTargets(row);
      found.forEach(el => el.classList.add('jf-phone-editing'));
      found[0]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  });
  ['click', 'change'].forEach(type => document.addEventListener(type, event => { if (guidedStep() && event.target.closest?.('#cp-menu')) setTimeout(refresh, 80); }));
  document.addEventListener('click', event => {
    const tile = event.target.closest?.('#cp-more .jf-more-tile');
    if (guidedStep() && ui.returnTask === 'more' && tile && event.isTrusted && !event.target.closest('.jf-more-remove, .jf-more-handle')) { coachMark('more', `more-${tile.dataset.key}`); setTimeout(refresh, 60); }
    else if (guidedStep() && ui.returnTask === 'more' && event.target.closest?.('#cp-more .jf-more-pages')) setTimeout(refresh, 60);
  });
  let wasL3 = false;
  new MutationObserver(() => {
    const l3 = document.body.classList.contains('l3-open');
    if (!l3 || ui.stage !== 'editor') clearEditing();
    // Closing a More page editor returns the phone to the More grid.
    if (wasL3 && !l3 && ui.stage === 'editor' && window.getCurrentStep?.() === 'more') model.show('more');
    wasL3 = l3;
  }).observe(document.body, { attributes: true, attributeFilter: ['class', 'data-bridge-stage'] });
  document.addEventListener('como:navchange',refresh);
  document.addEventListener('como:stepchange',refresh);
  document.addEventListener('click', event => {
    if (ui.languageOpen && !event.target.closest('.jf-language-picker')) {
      ui.languageOpen=false;
      render();
    }
    // A click inside the menu re-renders it, so a detached target doesn't count as outside.
    if (ui.navOthersOpen && event.target.isConnected && !event.target.closest('.jf-navigation-more')) {
      ui.navOthersOpen=false;ui.navCustom=null;
      render();
    }
  });
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const group = event.target.closest('.jf-focus-options, .jf-method-tiles, .jf-business-types');
    if (event.target.id === 'jf-nav-custom-name' && ['Enter','Escape'].includes(event.key)) {
      event.preventDefault();event.stopImmediatePropagation();
      document.querySelector(`[data-j-action="${event.key === 'Enter' ? 'nav-custom-add' : 'nav-custom-cancel'}"]:not([disabled])`)?.click();
      return;
    }
    if (ui.navOthersOpen && event.key === 'Escape' && event.target.closest('.jf-navigation-more')) {
      event.preventDefault();event.stopImmediatePropagation();
      document.querySelector('[data-j-action="nav-others-done"]')?.click();
      return;
    }
    if (group && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)) {
      event.preventDefault();event.stopImmediatePropagation();
      const radios=[...group.querySelectorAll('[role="radio"]')];
      const index=radios.indexOf(event.target);
      const next=event.key==='Home'?0:event.key==='End'?radios.length-1:(index+(['ArrowRight','ArrowDown'].includes(event.key)?1:-1)+radios.length)%radios.length;
      const id=radios[next].id;
      radios[next].click();
      document.getElementById(id)?.focus();
    }
    if (!event.target.closest('.jf-language-picker')) return;
    if (event.key === 'Escape' && ui.languageOpen) {
      event.preventDefault();event.stopImmediatePropagation();
      ui.languageOpen=false;ui.languageFocus='jf-language-trigger';render();
    } else if (['ArrowDown','ArrowUp'].includes(event.key)) {
      event.preventDefault();event.stopImmediatePropagation();
      if (!ui.languageOpen) {ui.languageOpen=true;ui.languageFocus='jf-language-search';render();return;}
      const controls=[document.getElementById('jf-language-search'),...document.querySelectorAll('#jf-language-popover [role="checkbox"]')];
      const index=controls.indexOf(event.target);
      const next=Math.max(0,Math.min(controls.length-1,index+(event.key==='ArrowDown'?1:-1)));
      controls[next]?.focus();
    }
  }, true);
  // Q5 starting Home drag-and-drop reordering (delegated on #bridge-surface so re-renders never duplicate listeners).
  surface.addEventListener('dragstart', e => {
    const li = e.target.closest('.jf-home-drag-item[draggable="true"]');
    if (!li) return;
    ui.homeDragKey = li.dataset.section;
    li.classList.add('is-dragging');
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', ui.homeDragKey); } catch {}
  });
  surface.addEventListener('dragend', () => {
    ui.homeDragKey = null;
    surface.querySelectorAll('.jf-home-drag-item').forEach(el => el.classList.remove('is-dragging', 'drop-above', 'drop-below'));
  });
  surface.addEventListener('dragover', e => {
    if (!ui.homeDragKey) return;
    const li = e.target.closest('.jf-home-drag-item');
    if (!li || li.dataset.section === ui.homeDragKey || li.classList.contains('is-locked')) return;
    e.preventDefault();
    const r = li.getBoundingClientRect();
    const above = e.clientY < r.top + r.height / 2;
    surface.querySelectorAll('.jf-home-drag-item').forEach(el => el.classList.remove('drop-above', 'drop-below'));
    li.classList.add(above ? 'drop-above' : 'drop-below');
  });
  surface.addEventListener('drop', e => {
    if (!ui.homeDragKey) return;
    const li = e.target.closest('.jf-home-drag-item');
    if (!li || li.dataset.section === ui.homeDragKey || li.classList.contains('is-locked')) return;
    e.preventDefault();
    const r = li.getBoundingClientRect();
    const above = e.clientY < r.top + r.height / 2;
    const current = [...model.includedHomeSections()];
    const dragged = ui.homeDragKey;
    const target = li.dataset.section;
    const next = current.filter(k => k !== dragged);
    const idx = next.indexOf(target) + (above ? 0 : 1);
    const brandTop = s.homeLayout === 'brand' && next[0] === 'profile';
    next.splice(brandTop ? Math.max(1, idx) : idx, 0, dragged);
    ui.homeDragKey = null;
    ui.homeReordered = true;
    ui.homeUndo = null;
    model.orderSections(next);
    render();
    syncHomePins();
  });
  ctx.goToStep('home');
  document.body.classList.remove('side-collapsed');
  captureSamples();
  window.journeyExperiment={model,ui,lists:LIST_SCREENS};
  // One link per use case (Gal, Dec 2): no parameter = create a first app, ?flow=edit = edit an existing app
  // (?existing=1 still works), ?flow=review = a complete first app at Review & submit. ?flow=submit opens the store
  // launch page (Dec 6): index.html sends it there before the app loads, so it only reaches here as a fallback.
  const params = new URLSearchParams(location.search);
  const flow = params.get('flow') || (params.get('existing') === '1' ? 'edit' : 'create');
  const loyalty = initLoyaltyScheme(ctx, { onChange: () => { model.render(); refresh(); } });
  if (flow === 'edit') {
    model.existing({ app: launch?.app });
    enterFullEditor();
    if (launch) initLiveLaunch(ctx, launch);
    initEditRules(ctx, { s, loyalty });
    setTimeout(() => { liveTrackingArmed = true; }, 350);
  } else if (flow === 'review' || flow === 'submit') {
    model.existing({ origin: 'new' });
    if (flow === 'review' && parent !== window && params.get('submit-sample') === '1') {
      // Materialize the public sample once, without opening a second gallery inside the submission page.
      parent.postMessage({ type: 'como:submit:sample', phone: phoneSnapshot(ctx) }, location.origin);
      return;
    }
    setStage('review');
  }
  render();
}
