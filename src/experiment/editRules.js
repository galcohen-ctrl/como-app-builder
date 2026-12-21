/**
 * Edit Existing App (?flow=edit) rules layer — locked v3 spec (Dec 21, 2026).
 *
 * - Audience (Everyone / Members / Hub 2 Tags, OR matching; deleted tags match no one)
 * - Dates (optional Start + End; hides automatically outside range, no Expired archive)
 * - Item-level ONLY on collection widgets (Featured promotions, Menu Reels chip)
 * - Single-item widgets (Gifts & Deals, Social links) get optional header popovers in L3
 * - Points card gets clean 3-way Loyalty scheme (Points | Tiers | Visits) + matching toggles
 *   with ZERO Audience/Dates controls
 * - Preview stage gets single dynamic "Viewing as ▾" dropdown + "Show hidden" checkbox
 */
import './editRules.css';

const IC_USERS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="9" cy="8.5" r="3"/><path d="M3 19a6 6 0 0112 0M16 11a2.4 2.4 0 100-4.8M18 19a5 5 0 00-3-4.5"/></svg>';
const IC_CAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>';
const IC_EYE = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M1 10s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><circle cx="10" cy="10" r="2.8"/></svg>';
const IC_CHEV = '<svg class="er-chev" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"/></svg>';

const HUB_TAGS = [
  { id: 'bronze', name: 'Bronze', count: 1420 },
  { id: 'silver', name: 'Silver', count: 810 },
  { id: 'gold', name: 'Gold', count: 340 },
  { id: 'vip', name: 'VIP', count: 128 },
  { id: 'bday', name: 'Birthday club', count: 295 },
  { id: 'winback', name: 'Win-back', count: 190 },
  { id: 'winter-del', name: 'WinterVIP', count: 0, deleted: true },
];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tagById = (id) => HUB_TAGS.find((t) => t.id === id);
const tagName = (id) => {
  const t = tagById(id);
  if (!t) return id;
  return t.deleted ? `${t.name} (removed)` : t.name;
};
const fmtShort = (iso) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parseIso = (iso) => {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const fmtFull = (iso) => (iso ? parseIso(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '');
const addDaysIso = (iso, days) => {
  const d = parseIso(iso);
  d.setDate(d.getDate() + days);
  return toIso(d);
};
const getDatePresets = () => {
  const t = todayIso();
  const now = parseIso(t);
  const thisMonthStart = toIso(new Date(now.getFullYear(), now.getMonth(), 1));
  const thisMonthEnd = toIso(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  const nextMonthStart = toIso(new Date(now.getFullYear(), now.getMonth() + 1, 1));
  const nextMonthEnd = toIso(new Date(now.getFullYear(), now.getMonth() + 2, 0));
  return [
    { id: '7d', label: 'Next 7 days', start: t, end: addDaysIso(t, 6) },
    { id: '14d', label: 'Next 14 days', start: t, end: addDaysIso(t, 13) },
    { id: '30d', label: 'Next 30 days', start: t, end: addDaysIso(t, 29) },
    { id: 'this-mo', label: 'This month', start: thisMonthStart, end: thisMonthEnd },
    { id: 'next-mo', label: 'Next month', start: nextMonthStart, end: nextMonthEnd },
  ];
};
const getMonthCells = (year, month) => {
  const firstDow = new Date(year, month, 1).getDay();
  const count = new Date(year, month + 1, 0).getDate();
  const cells = Array(firstDow).fill(null);
  for (let day = 1; day <= count; day += 1) cells.push(new Date(year, month, day));
  return cells;
};
const blankRule = () => ({ audience: 'everyone', tags: [], start: '', end: '' });

export function initEditRules(ctx, { s } = {}) {
  if (window.__comoEditRules) {
    window.__comoEditRules.sync();
    return window.__comoEditRules;
  }

  document.body.classList.add('er-enabled');

  const state = {
    rules: new Map(), // key -> { audience, tags, start, end }
    viewAs: 'returning', // 'guest' | 'returning' | tagId
    showHidden: false,
    scheme: 'points', // 'points' | 'tiers' | 'visits'
    tierBadge: true,
    tierBenefits: [
      { id: 'bronze', label: 'Bronze', rule: '0–499 pts', copy: 'Birthday pastry + 5% off reward' },
      { id: 'silver', label: 'Silver', rule: '500–1,499 pts', copy: 'Priority seating + $10 off reward' },
      { id: 'gold', label: 'Gold', rule: '1,500+ pts', copy: 'Complimentary wine pairing' },
    ],
    openPop: null, // { kind: 'audience'|'dates', key, name, anchor }
    viewMenuOpen: false,
    tagQuery: '',
    calView: null, // { year, month }
    calHovered: '',
    seeded: false,
    hiddenCounts: new Map(), // ruleKey -> boolean (currently filtered/expired on active phone screen)
  };

  function getRule(key) {
    if (!state.rules.has(key)) state.rules.set(key, blankRule());
    return state.rules.get(key);
  }
  function hasDates(rule) {
    return Boolean(rule?.start || rule?.end);
  }
  function isExpired(rule) {
    return Boolean(rule?.end && rule.end < todayIso());
  }
  function isScheduled(rule) {
    return Boolean(rule?.start && rule.start > todayIso());
  }
  function audLabel(rule) {
    if (!rule || rule.audience === 'everyone') return 'Everyone';
    if (rule.audience === 'members') return 'Members';
    return rule.tags?.length ? rule.tags.map(tagName).join(' or ') : 'No tags';
  }
  function dateLabel(rule) {
    if (!hasDates(rule)) return 'Always';
    return `${fmtShort(rule.start) || 'Now'} – ${fmtShort(rule.end) || 'No end'}`;
  }
  function matchesAudience(rule) {
    if (!rule || rule.audience === 'everyone') return true;
    if (state.viewAs === 'guest') return false;
    if (rule.audience === 'members') return true;
    // Deleted tags match no one and NEVER broaden access
    const valid = (rule.tags || []).filter((id) => {
      const t = tagById(id);
      return t && !t.deleted;
    });
    if (!valid.length) return false;
    if (state.viewAs === 'returning') return false;
    return valid.includes(state.viewAs);
  }
  function evaluateRule(key, { visible = true } = {}) {
    const rule = getRule(key);
    if (!visible) {
      state.hiddenCounts.delete(key);
      return { visible: false, ghost: false, expired: isExpired(rule), scheduled: isScheduled(rule), rule, reason: '' };
    }
    const expired = isExpired(rule);
    const scheduled = isScheduled(rule);
    const audOk = matchesAudience(rule);
    const show = !expired && !scheduled && audOk;
    let reason = '';
    if (expired) reason = `Ended ${fmtShort(rule.end)}`;
    else if (scheduled) reason = `Starts ${fmtShort(rule.start)}`;
    else if (!audOk) {
      reason = rule.audience === 'tags' && !rule.tags?.some((id) => tagById(id) && !tagById(id).deleted)
        ? 'No matching tags'
        : `${audLabel(rule)} only`;
    }
    const res = {
      visible: show,
      ghost: !show && state.showHidden,
      expired,
      scheduled,
      rule,
      reason,
    };
    state.hiddenCounts.set(key, !show);
    return res;
  }

  /* ---------- Canonical cross-app rule resolver (one key per page/widget across Nav bar, More, Home, Rewards) ---------- */
  const NO_RULE_KEYS = new Set(['profile', 'about', 'story', 'contact', 'account', 'activity', 'home', 'more']);
  const PAGE_TITLE_MAP = {
    rewards: 'Rewards', locations: 'Locations', menu: 'Menu',
    gifts: 'My Gifts', 'point-shop': 'Point Shop',
    referral: 'Refer a Friend', 'share-credit': 'Share Credit',
  };
  function pageRuleMeta(pageKey) {
    if (!pageKey || NO_RULE_KEYS.has(pageKey)) return null;
    if (pageKey === 'rewards' || pageKey === 'locations' || pageKey === 'menu' || pageKey === 'share-credit' || pageKey === 'gifts' || pageKey === 'point-shop') {
      return { key: `page:${pageKey}`, name: PAGE_TITLE_MAP[pageKey] || pageKey, dates: false, isPage: true };
    }
    if (pageKey === 'referral') {
      return { key: 'page:referral', name: 'Refer a Friend', dates: true, isPage: true };
    }
    if (pageKey.startsWith('cpage-')) {
      const label = document.querySelector(`.more-tile[data-tile-key="${CSS.escape(pageKey)}"] .t-name`)?.textContent.trim()
        || document.querySelector(`.nav-item[data-nav="${CSS.escape(pageKey)}"] span`)?.textContent.trim()
        || 'Custom page';
      return { key: `page:${pageKey}`, name: label, dates: true, isPage: true };
    }
    return null;
  }
  function panel3RuleMeta(screen, itemKey) {
    if (!itemKey || NO_RULE_KEYS.has(itemKey)) return null;
    // Canonical shared keys across Home / Rewards / More / Menu bar
    if (itemKey === 'gifts' && screen === 'rewards') return { key: 'page:gifts', name: 'My Gifts', dates: false, isPage: true };
    if (itemKey === 'gifts' && screen === 'more') return { key: 'page:gifts', name: 'My Gifts', dates: false, isPage: true };
    if (itemKey === 'points' && screen === 'rewards') return { key: 'page:point-shop', name: 'Point Shop', dates: false, isPage: true };
    if ((itemKey === 'point-shop' || itemKey === 'jf-shop')) return { key: 'page:point-shop', name: 'Point Shop', dates: false, isPage: true };
    if (itemKey === 'punch' || itemKey === 'jf-punch') return { key: 'widget:jf-punch', name: 'Punch Card', dates: false, isPage: false };
    if (itemKey === 'referral' || itemKey === 'share-credit' || itemKey.startsWith('cpage-')) return pageRuleMeta(itemKey);
    if (screen === 'pages' && itemKey) {
      const key = itemKey.startsWith('cpage-') ? itemKey : `cpage-${itemKey}`;
      return pageRuleMeta(key);
    }
    // Home single-item & content blocks
    if (itemKey === 'jf-gifts') return { key: 'widget:jf-gifts', name: 'Gifts & Deals', dates: true, isPage: false };
    if (itemKey === 'social') return { key: 'widget:social', name: 'Social links', dates: true, isPage: false };
    if (/^(text-divider|image-banner|rw-block|pg-text)-/.test(itemKey)) {
      const label = document.querySelector('#jf-sp-head h2')?.textContent.trim() || itemKey;
      return { key: `widget:${itemKey}`, name: label, dates: true, isPage: false };
    }
    // Rewards added blocks use numeric dataset.rwBlock keys (e.g. "1", "2")
    if (screen === 'rewards' && itemKey) {
      const rwRow = document.querySelector(`#rw-widget-list [data-rw-block="${CSS.escape(String(itemKey))}"]`);
      const rwType = rwRow?.dataset.rwBlockType;
      if (rwType === 'image' || rwType === 'text') {
        const label = document.querySelector('#jf-sp-head h2')?.textContent.trim() || (rwType === 'image' ? 'Image banner' : 'Text');
        return { key: `widget:rw-block-${itemKey}`, name: label, dates: true, isPage: false };
      }
    }
    return null;
  }
  function ruleMetaForListRow(screen, rowKey) {
    if (screen === 'home') return panel3RuleMeta('home', rowKey);
    if (screen === 'rewards') return panel3RuleMeta('rewards', rowKey);
    if (screen === 'more') return panel3RuleMeta('more', rowKey);
    return null;
  }

  function hiddenCountOnCurrentScreen() {
    const activePage = document.querySelector('#app-shell .app-page.active')?.dataset.page || 'home';
    let count = 0;
    const seen = new Set();
    const addKey = (k) => { if (!seen.has(k) && state.hiddenCounts.get(k)) { seen.add(k); count += 1; } };

    // Any bottom-bar tabs hidden from current persona/date on ANY screen
    document.querySelectorAll('#bottom-nav .nav-item[data-nav]').forEach((item) => {
      const meta = pageRuleMeta(item.dataset.nav);
      if (meta && !item.classList.contains('slot-hidden')) addKey(meta.key);
    });

    if (activePage === 'home') {
      document.querySelectorAll('.app-page[data-page="home"] > .promo-cards-widget:not(.hidden-slot)').forEach((widget) => {
        const prefix = `promo:${widget.dataset.widget}:`;
        for (const [k, hidden] of state.hiddenCounts) {
          if (k.startsWith(prefix) && hidden) addKey(k);
        }
      });
      document.querySelectorAll('.app-page[data-page="home"] > [data-widget]:not(.hidden-slot)').forEach((el) => {
        const w = el.dataset.widget;
        if (['jf-gifts', 'social', 'jf-punch', 'jf-shop'].includes(w) || /^(text-divider|image-banner)-/.test(w)) {
          const meta = panel3RuleMeta('home', w);
          if (meta) addKey(meta.key);
        }
      });
      const reelsChip = document.querySelector('.app-page[data-page="home"] > .phone-reels-chip');
      if (reelsChip && !reelsChip.classList.contains('hidden-slot')) {
        for (const [k, hidden] of state.hiddenCounts) {
          if (k.startsWith('reel:') && hidden) addKey(k);
        }
      }
    } else if (activePage === 'rewards') {
      ['gifts', 'points', 'punch'].forEach((rk) => {
        const el = document.querySelector(`#rewards-stage [data-rw-tile="${rk}"]`);
        if (el && !el.classList.contains('hidden-slot')) {
          const meta = panel3RuleMeta('rewards', rk);
          if (meta) addKey(meta.key);
        }
      });
      document.querySelectorAll('#rewards-stage .promo-cards-widget:not(.hidden-slot)').forEach((widget) => {
        const prefix = `promo:${widget.dataset.widget}:`;
        for (const [k, hidden] of state.hiddenCounts) {
          if (k.startsWith(prefix) && hidden) addKey(k);
        }
      });
      document.querySelectorAll('#rewards-stage [data-widget^="rw-block-"]:not(.hidden-slot)').forEach((el) => {
        addKey(`widget:${el.dataset.widget}`);
      });
    } else if (activePage === 'more') {
      document.querySelectorAll('.more-grid .more-tile:not(.hidden-slot)').forEach((tile) => {
        const meta = pageRuleMeta(tile.dataset.tileKey || tile.dataset.memberPage);
        if (meta) addKey(meta.key);
      });
    } else if (activePage.startsWith('cpage-')) {
      document.querySelectorAll(`.app-page[data-page="${CSS.escape(activePage)}"] [data-widget]:not(.hidden-slot)`).forEach((el) => {
        const w = el.dataset.widget;
        if (/^promo-cards-\d+$/.test(w)) {
          const prefix = `promo:${w}:`;
          for (const [k, hidden] of state.hiddenCounts) {
            if (k.startsWith(prefix) && hidden) addKey(k);
          }
        } else {
          addKey(`widget:${w}`);
        }
      });
    }
    return count;
  }
  function dotsHtml(key) {
    const r = getRule(key);
    const hasAud = r.audience === 'tags';
    const hasD = hasDates(r);
    if (!hasAud && !hasD) return '';
    return `<span class="er-item-dots" title="${esc(audLabel(r))} · ${esc(dateLabel(r))}">${hasAud ? IC_USERS : ''}${hasD ? IC_CAL : ''}</span>`;
  }
  function widgetHasAnyRule(widgetKey, screen = 'home') {
    if (widgetKey === 'profile') return false;
    if (widgetKey === 'promo-cards' || /^promo-cards-\d+$/.test(widgetKey)) {
      const prefix = `promo:${widgetKey}:`;
      let aud = false;
      let dt = false;
      for (const [k, r] of state.rules) {
        if (!k.startsWith(prefix)) continue;
        if (r.audience === 'tags' || r.audience === 'members') aud = true;
        if (hasDates(r)) dt = true;
      }
      return { aud, dt };
    }
    if (widgetKey === 'menu-reels') {
      let aud = false;
      let dt = false;
      for (const [k, r] of state.rules) {
        if (!k.startsWith('reel:')) continue;
        if (r.audience === 'tags' || r.audience === 'members') aud = true;
        if (hasDates(r)) dt = true;
      }
      return { aud, dt };
    }
    const meta = ruleMetaForListRow(screen, widgetKey);
    if (!meta) return false;
    const r = getRule(meta.key);
    return {
      aud: r.audience === 'tags' || r.audience === 'members',
      dt: meta.dates && hasDates(r),
    };
  }

  function usedTags() {
    const set = new Set();
    for (const r of state.rules.values()) {
      if (r.audience !== 'tags') continue;
      (r.tags || []).forEach((id) => {
        const t = tagById(id);
        if (t && !t.deleted) set.add(id);
      });
    }
    return Array.from(set);
  }

  function emitChange({ dirty = false } = {}) {
    if (dirty) ctx.markDirty?.('content');
    document.dispatchEvent(new CustomEvent('como:edit-rules-changed'));
    applySingleWidgetVisibility();
    syncHomeRowDots();
    syncPreviewControls();
    syncHeaderButtons();
  }

  /* ---------- Seed realistic Velvet Bistro examples once in ?flow=edit ---------- */
  function seedExamples() {
    if (state.seeded) return;
    state.seeded = true;
    // Artisan Chocolate (card id 1) -> Gold or VIP tag rule
    state.rules.set('promo:promo-cards:1', { audience: 'tags', tags: ['gold', 'vip'], start: '', end: '' });
    // Premium Sushi Night (card id 2) -> active holiday date range
    state.rules.set('promo:promo-cards:2', { audience: 'everyone', tags: [], start: '2026-12-01', end: '2026-12-31' });
    // Autumn Truffle (card id 3, added below only in edit mode) -> expired Nov 30 so expired UX is testable immediately
    state.rules.set('promo:promo-cards:3', { audience: 'everyone', tags: [], start: '2026-10-15', end: '2026-11-30' });
    // First Menu Reel -> tag + date demo (synced if orderingWidgets seeds reel-1 / id)
    const firstReelId = document.querySelector('#reels-stack .reels-frame')?.dataset.reelId;
    if (firstReelId) {
      state.rules.set(`reel:${firstReelId}`, { audience: 'tags', tags: ['gold', 'vip'], start: '2026-12-01', end: '2026-12-31' });
    }
    // Single-item widgets default cleanly
    state.rules.set('widget:jf-gifts', { audience: 'members', tags: [], start: '', end: '' });
    state.rules.set('widget:social', { audience: 'everyone', tags: [], start: '', end: '' });
    // Whole-page More/Hub demos (shared canonically across More & promoted Menu bar tabs)
    state.rules.set('page:share-credit', { audience: 'tags', tags: ['gold', 'vip'], start: '', end: '' });
    state.rules.set('page:referral', { audience: 'everyone', tags: [], start: '2026-12-01', end: '2026-12-31' });
  }

  /* ---------- Floating Origin-Aware Popover ---------- */
  let popEl = null;
  function ensurePopover() {
    if (popEl) return popEl;
    popEl = document.createElement('div');
    popEl.className = 'er-popover';
    popEl.id = 'er-popover';
    popEl.setAttribute('role', 'dialog');
    // Stop clicks inside the popover from bubbling to document after innerHTML re-renders detach e.target
    popEl.addEventListener('click', (e) => e.stopPropagation());
    document.body.appendChild(popEl);
    return popEl;
  }

  function closePopover() {
    state.openPop = null;
    state.calHovered = '';
    if (popEl) popEl.classList.remove('open');
    document.querySelectorAll('.er-icon-btn.active').forEach((b) => b.classList.remove('active'));
  }

  function positionPopover(anchor) {
    if (!popEl || !anchor) return;
    const rect = anchor.getBoundingClientRect();
    const w = popEl.offsetWidth || (state.openPop?.kind === 'dates' ? 396 : 274);
    const h = popEl.offsetHeight || 320;
    const left = Math.max(12, Math.min(rect.right - w, window.innerWidth - w - 12));
    let top = rect.bottom + 8;
    if (top + h > window.innerHeight - 12) {
      top = Math.max(12, Math.min(rect.top - h - 8, window.innerHeight - h - 12));
      if (top < 12) top = Math.max(12, window.innerHeight - h - 12);
    }
    popEl.style.left = `${left}px`;
    popEl.style.top = `${top}px`;
  }

  function applyRangeAttrs(grid, startIso, endIso, hoveredIso) {
    const effectiveEnd = endIso || hoveredIso || '';
    const [minIso, maxIso] = startIso && effectiveEnd
      ? (startIso <= effectiveEnd ? [startIso, effectiveEnd] : [effectiveEnd, startIso])
      : [startIso, effectiveEnd];
    const isSingle = Boolean(minIso && maxIso && minIso === maxIso);
    const onlyOne = Boolean(startIso && !effectiveEnd);
    grid.querySelectorAll('[data-er-day]').forEach((btn) => {
      const iso = btn.dataset.erDay;
      const isStart = Boolean(minIso && iso === minIso);
      const isEnd = Boolean(maxIso && iso === maxIso);
      const inRange = Boolean(minIso && maxIso && iso > minIso && iso < maxIso);
      btn.toggleAttribute('data-selected', isStart || isEnd);
      btn.toggleAttribute('data-range-start', isStart && !isSingle && !onlyOne && Boolean(maxIso));
      btn.toggleAttribute('data-range-end', isEnd && !isSingle && !onlyOne && Boolean(minIso));
      btn.toggleAttribute('data-range-single', (isStart && isSingle) || (isStart && onlyOne));
      btn.toggleAttribute('data-in-range', inRange);
      btn.toggleAttribute('data-preview', Boolean(!endIso && hoveredIso && (inRange || (isEnd && hoveredIso !== startIso))));
      btn.setAttribute('aria-pressed', String(isStart || isEnd));
    });
  }

  function renderPopover() {
    const el = ensurePopover();
    const op = state.openPop;
    if (!op) {
      el.classList.remove('open');
      return;
    }
    const r = getRule(op.key);
    const q = state.tagQuery.trim().toLowerCase();
    const tags = HUB_TAGS.filter((t) => (!t.deleted || r.tags.includes(t.id)) && (!q || t.name.toLowerCase().includes(q)));
    el.classList.toggle('is-dates', op.kind === 'dates');

    if (op.kind === 'audience') {
      el.innerHTML = `
        <div class="er-pop-head">
          <b>Audience</b>
          <button type="button" class="er-pop-clear" data-er-clear="audience">Reset</button>
        </div>
        <div class="er-seg" role="group" aria-label="Audience">
          <button type="button" class="${r.audience === 'everyone' ? 'active' : ''}" data-er-aud="everyone">Everyone</button>
          <button type="button" class="${r.audience === 'members' ? 'active' : ''}" data-er-aud="members">Members</button>
          <button type="button" class="${r.audience === 'tags' ? 'active' : ''}" data-er-aud="tags">Tags</button>
        </div>
        ${r.audience === 'tags' ? `
          <input type="text" class="er-tag-search" id="er-tag-search" placeholder="Search Hub 2 tags…" value="${esc(state.tagQuery)}" />
          <div class="er-tag-list">
            ${tags.map((t) => {
              const sel = r.tags.includes(t.id);
              return `<button type="button" class="er-tag-opt ${sel ? 'sel' : ''} ${t.deleted ? 'deleted' : ''}" data-er-tag="${esc(t.id)}">
                <span class="er-tag-chk">${sel ? '✓' : ''}</span>
                <span>${esc(t.name)}${t.deleted ? ' · removed' : ''}</span>
                <span class="er-tag-cnt">${t.deleted ? '0' : t.count.toLocaleString()}</span>
              </button>`;
            }).join('')}
          </div>
          <div class="er-pop-hint">Matches any selected tag (OR). Removed tags match no one.</div>
        ` : ''}
        ${op.isPage && r.audience !== 'everyone' ? `<div class="er-pop-hint">Guests see sign-up when they tap this page.${r.audience === 'tags' ? ' Members without a matching tag won’t see it.' : ''}</div>` : ''}
        <div class="er-pop-foot">
          <span class="er-pop-summary">${esc(audLabel(r))}</span>
          <button type="button" class="er-pop-done" data-er-done="1">Done</button>
        </div>`;
    } else {
      const today = todayIso();
      if (!state.calView) {
        const anchorDate = parseIso(r.start || r.end || today);
        state.calView = { year: anchorDate.getFullYear(), month: anchorDate.getMonth() };
      }
      const { year, month } = state.calView;
      const monthLabel = new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      const cells = getMonthCells(year, month);
      const presets = getDatePresets();
      const pickingEnd = Boolean(r.start && !r.end);
      const statusHtml = isExpired(r)
        ? `<div class="er-pop-status"><b>Ended ${fmtShort(r.end)}</b> · Hidden live. Pick new dates or clear to show again.</div>`
        : isScheduled(r)
          ? `<div class="er-pop-status"><b>Starts ${fmtShort(r.start)}</b> · Hidden until this date.</div>`
          : '';
      el.innerHTML = `
        <div class="er-pop-head">
          <b>Dates</b>
          <button type="button" class="er-pop-clear" data-er-clear="dates">Clear</button>
        </div>
        ${statusHtml}
        <div class="er-cal-layout">
          <div class="er-cal-presets" role="group" aria-label="Quick presets">
            ${presets.map((p) => {
              const active = r.start === p.start && r.end === p.end;
              return `<button type="button" class="er-cal-preset ${active ? 'active' : ''}" data-er-preset="${esc(p.id)}">${esc(p.label)}</button>`;
            }).join('')}
          </div>
          <div class="er-cal-main">
            <div class="er-cal-readout">
              <button type="button" class="er-cal-pill ${r.start && !pickingEnd ? 'set' : ''} ${!r.start ? 'focus' : ''}" data-er-jump="start">
                <span>Start</span><b>${r.start ? esc(fmtFull(r.start)) : 'Pick date'}</b>
              </button>
              <span class="er-cal-arrow" aria-hidden="true">→</span>
              <button type="button" class="er-cal-pill ${r.end ? 'set' : ''} ${pickingEnd ? 'focus' : ''}" data-er-jump="end">
                <span>End</span><b>${r.end ? esc(fmtFull(r.end)) : 'Pick date'}</b>
              </button>
            </div>
            <div class="er-cal-nav">
              <button type="button" class="er-cal-nav-btn" data-er-month="-1" aria-label="Previous month">
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3.5L5.5 8 10 12.5"/></svg>
              </button>
              <span class="er-cal-month">${esc(monthLabel)}</span>
              <button type="button" class="er-cal-nav-btn" data-er-month="1" aria-label="Next month">
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5L10.5 8 6 12.5"/></svg>
              </button>
            </div>
            <div class="er-cal-dow" aria-hidden="true">
              <span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span>
            </div>
            <div class="er-cal-grid" role="grid" aria-label="${esc(monthLabel)}">
              ${cells.map((d) => {
                if (!d) return '<span class="er-cal-empty"></span>';
                const iso = toIso(d);
                const isToday = iso === today;
                return `<button type="button" class="er-cal-day" data-er-day="${iso}" ${isToday ? 'data-today=""' : ''} aria-label="${esc(fmtFull(iso))}">${d.getDate()}</button>`;
              }).join('')}
            </div>
          </div>
        </div>
        <div class="er-pop-foot">
          <span class="er-pop-summary">${pickingEnd ? 'Click an end date' : 'Hides outside dates · EST'}</span>
          <button type="button" class="er-pop-done" data-er-done="1">Done</button>
        </div>`;

      const grid = el.querySelector('.er-cal-grid');
      if (grid) {
        applyRangeAttrs(grid, r.start, r.end, state.calHovered);
        grid.addEventListener('pointerleave', () => {
          if (!state.calHovered) return;
          state.calHovered = '';
          applyRangeAttrs(grid, r.start, r.end, '');
        });
        grid.querySelectorAll('[data-er-day]').forEach((btn) => {
          btn.addEventListener('pointerenter', () => {
            if (!r.start || r.end) return;
            state.calHovered = btn.dataset.erDay;
            applyRangeAttrs(grid, r.start, r.end, state.calHovered);
          });
          btn.addEventListener('click', () => {
            const iso = btn.dataset.erDay;
            if (!r.start || (r.start && r.end)) {
              // 1st click or resetting completed range
              r.start = iso;
              r.end = '';
              state.calHovered = '';
            } else {
              // 2nd click: normalize chronological order
              if (iso < r.start) {
                r.end = r.start;
                r.start = iso;
              } else {
                r.end = iso;
              }
              state.calHovered = '';
              if (op.key.startsWith('reel:')) {
                const legacy = document.getElementById('mr-item-expires');
                if (legacy) legacy.value = r.end;
              }
            }
            renderPopover();
            emitChange({ dirty: true });
          });
        });
      }

      el.querySelectorAll('[data-er-month]').forEach((b) => b.addEventListener('click', () => {
        const delta = Number(b.dataset.erMonth);
        const next = new Date(year, month + delta, 1);
        state.calView = { year: next.getFullYear(), month: next.getMonth() };
        renderPopover();
      }));
      el.querySelectorAll('[data-er-jump]').forEach((b) => b.addEventListener('click', () => {
        const targetIso = b.dataset.erJump === 'start' ? (r.start || today) : (r.end || r.start || today);
        const d = parseIso(targetIso);
        state.calView = { year: d.getFullYear(), month: d.getMonth() };
        renderPopover();
      }));
      el.querySelectorAll('[data-er-preset]').forEach((b) => b.addEventListener('click', () => {
        const p = presets.find((x) => x.id === b.dataset.erPreset);
        if (!p) return;
        r.start = p.start;
        r.end = p.end;
        state.calHovered = '';
        const d = parseIso(p.start);
        state.calView = { year: d.getFullYear(), month: d.getMonth() };
        if (op.key.startsWith('reel:')) {
          const legacy = document.getElementById('mr-item-expires');
          if (legacy) legacy.value = r.end;
        }
        renderPopover();
        emitChange({ dirty: true });
      }));
    }

    el.classList.add('open');
    positionPopover(op.anchor);

    el.querySelector('[data-er-done]')?.addEventListener('click', closePopover);
    el.querySelector('[data-er-clear]')?.addEventListener('click', (e) => {
      if (e.currentTarget.dataset.erClear === 'audience') {
        r.audience = 'everyone';
        r.tags = [];
      } else {
        r.start = '';
        r.end = '';
        state.calHovered = '';
        if (op.key.startsWith('reel:')) {
          const legacy = document.getElementById('mr-item-expires');
          if (legacy) legacy.value = '';
        }
      }
      renderPopover();
      emitChange({ dirty: true });
    });
    el.querySelectorAll('[data-er-aud]').forEach((b) => b.addEventListener('click', () => {
      r.audience = b.dataset.erAud;
      if (r.audience === 'tags' && !r.tags.length) r.tags = ['gold'];
      renderPopover();
      emitChange({ dirty: true });
    }));
    const search = el.querySelector('#er-tag-search');
    if (search) {
      search.addEventListener('input', () => {
        state.tagQuery = search.value;
        const pos = search.selectionStart;
        renderPopover();
        const next = document.getElementById('er-tag-search');
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      });
    }
    el.querySelectorAll('[data-er-tag]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.erTag;
      r.tags = r.tags.includes(id) ? r.tags.filter((x) => x !== id) : [...r.tags, id];
      renderPopover();
      emitChange({ dirty: true });
    }));
  }

  function makeHeaderButtons(key, name, { allowDates = true, isPage = false } = {}) {
    const r = getRule(key);
    const wrap = document.createElement('div');
    wrap.className = 'er-head-actions';
    wrap.dataset.erKey = key;
    wrap.dataset.erDates = String(allowDates);
    const audActive = r.audience === 'members' || r.audience === 'tags';
    wrap.innerHTML = `
      <button type="button" class="er-icon-btn" data-er-pop="audience" title="Audience (${esc(audLabel(r))})" aria-label="Audience">
        ${IC_USERS}${audActive ? '<span class="er-dot"></span>' : ''}
      </button>`
      + (allowDates ? `
      <button type="button" class="er-icon-btn" data-er-pop="dates" title="Dates (${esc(dateLabel(r))})" aria-label="Dates">
        ${IC_CAL}${hasDates(r) ? '<span class="er-dot"></span>' : ''}
      </button>` : '');
    wrap.querySelectorAll('[data-er-pop]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const kind = btn.dataset.erPop;
        if (state.openPop && state.openPop.key === key && state.openPop.kind === kind) {
          closePopover();
          return;
        }
        state.openPop = { kind, key, name, anchor: btn, isPage };
        state.calView = null;
        state.calHovered = '';
        syncHeaderButtons();
        renderPopover();
      });
    });
    return wrap;
  }

  /* ---------- Attach header icons in Panel 2 (pages), Panel 3 (sections/sub-pages) & Panel 4 (items) ---------- */
  let currentL4Meta = null; // { key, name }

  function syncHeaderButtons() {
    const je = window.journeyExperiment?.ui;
    const screen = je?.returnTask || null;

    // 1. Panel 2 (#jf-q-title header) — whole-page Audience (and Dates where approved)
    const p2Card = document.querySelector('#jf-q-title')?.closest('.jf-qcard');
    if (p2Card) {
      const existing = p2Card.querySelector('.er-p2-actions');
      const pMeta = pageRuleMeta(screen);
      if (pMeta) {
        const qhead = p2Card.querySelector('.jf-qhead');
        const qheadVisible = Boolean(qhead && qhead.offsetParent !== null);
        const titleEl = p2Card.querySelector('#jf-q-title');
        if (!existing || existing.dataset.erKey !== pMeta.key) {
          existing?.remove();
          const btns = makeHeaderButtons(pMeta.key, pMeta.name, { allowDates: pMeta.dates, isPage: true });
          btns.classList.add('er-p2-actions');
          if (qheadVisible) {
            qhead.appendChild(btns);
          } else if (titleEl) {
            let titleRow = titleEl.parentElement?.classList.contains('er-p2-title-row') ? titleEl.parentElement : null;
            if (!titleRow) {
              titleRow = document.createElement('div');
              titleRow.className = 'er-p2-title-row';
              titleEl.parentNode.insertBefore(titleRow, titleEl);
              titleRow.appendChild(titleEl);
            }
            titleRow.appendChild(btns);
          }
        } else {
          updateActionButtons(existing, pMeta.key);
        }
      } else {
        existing?.remove();
      }
    }

    // 2. Panel 3 (#jf-sp-head) — Home widgets, Rewards Hub/blocks, More sub-pages, Custom pages
    const l3Head = document.getElementById('jf-sp-head');
    if (l3Head) {
      const existing = l3Head.querySelector(':scope > .er-head-actions');
      const openKey = je?.list?.[screen]?.open || null;
      let meta = panel3RuleMeta(screen, openKey);
      // Fallback: Custom page opened via openCustomPagePanel (from global Custom pages rail)
      if (!meta) {
        const pgDetail = document.querySelector('#jf-sp-body .cp-detail.pg-editor[data-detail^="cpage-"], #l3-body .cp-detail.pg-editor[data-detail^="cpage-"]');
        if (pgDetail?.dataset.detail) meta = pageRuleMeta(pgDetail.dataset.detail);
      }
      if (meta) {
        if (!existing || existing.dataset.erKey !== meta.key) {
          existing?.remove();
          l3Head.appendChild(makeHeaderButtons(meta.key, meta.name, { allowDates: meta.dates, isPage: meta.isPage }));
        } else {
          updateActionButtons(existing, meta.key);
        }
      } else {
        existing?.remove();
      }
    }

    // 3. Panel 4 (#l4-body .cp-detail.show .cp-detail-header) — Promo cards & Menu Reels ONLY
    const l4Head = document.querySelector('#l4-body > .cp-detail.show > .cp-detail-header');
    if (l4Head && currentL4Meta?.key) {
      const existing = l4Head.querySelector(':scope > .er-head-actions');
      if (!existing || existing.dataset.erKey !== currentL4Meta.key) {
        existing?.remove();
        l4Head.appendChild(makeHeaderButtons(currentL4Meta.key, currentL4Meta.name, { allowDates: true, isPage: false }));
      } else {
        updateActionButtons(existing, currentL4Meta.key);
      }
    }
  }

  function updateActionButtons(wrap, key) {
    const r = getRule(key);
    const audBtn = wrap.querySelector('[data-er-pop="audience"]');
    const dateBtn = wrap.querySelector('[data-er-pop="dates"]');
    const audActive = r.audience === 'members' || r.audience === 'tags';
    if (audBtn) {
      audBtn.title = `Audience (${audLabel(r)})`;
      audBtn.classList.toggle('active', state.openPop?.key === key && state.openPop?.kind === 'audience');
      audBtn.querySelector('.er-dot')?.remove();
      if (audActive) audBtn.insertAdjacentHTML('beforeend', '<span class="er-dot"></span>');
    }
    if (dateBtn) {
      dateBtn.title = `Dates (${dateLabel(r)})`;
      dateBtn.classList.toggle('active', state.openPop?.key === key && state.openPop?.kind === 'dates');
      dateBtn.querySelector('.er-dot')?.remove();
      if (hasDates(r)) dateBtn.insertAdjacentHTML('beforeend', '<span class="er-dot"></span>');
    }
  }

  /* ---------- Quiet passive rule icons on list rows & left-rail screens (never on Points card) ---------- */
  function syncHomeRowDots() {
    const screen = window.journeyExperiment?.ui?.returnTask || 'home';
    document.querySelectorAll('#jf-lc-list > .jf-lc-row[data-lc-key]').forEach((li) => {
      const key = li.dataset.lcKey;
      const main = li.querySelector('.jf-lc-main');
      if (!main) return;
      const existing = main.querySelector(':scope > .er-row-dots');
      if (key === 'profile') { existing?.remove(); return; }
      const info = widgetHasAnyRule(key, screen);
      const sig = info && (info.aud || info.dt) ? `${info.aud ? 'a' : ''}${info.dt ? 'd' : ''}` : '';
      if (!sig) { existing?.remove(); return; }
      if (existing?.dataset.sig === sig) return;
      existing?.remove();
      const dots = document.createElement('span');
      dots.className = 'er-row-dots';
      dots.dataset.sig = sig;
      dots.title = 'Has audience or date rules';
      dots.innerHTML = `${info.aud ? IC_USERS : ''}${info.dt ? IC_CAL : ''}`;
      const chev = main.querySelector('.jf-wk-chev');
      if (chev) main.insertBefore(dots, chev);
      else main.appendChild(dots);
    });
    // Visible journey left-rail screen buttons (reflects canonical page rules, including promoted Menu bar pages!)
    document.querySelectorAll('.jf-rail-tab[data-rail-tab] > .jf-side-row').forEach((btn) => {
      const pageKey = btn.parentElement.dataset.railTab;
      const meta = pageRuleMeta(pageKey);
      const existing = btn.querySelector(':scope > .er-rail-dots');
      if (!meta) { existing?.remove(); return; }
      const r = getRule(meta.key);
      const aud = r.audience === 'members' || r.audience === 'tags';
      const dt = meta.dates && hasDates(r);
      const sig = aud || dt ? `${aud ? 'a' : ''}${dt ? 'd' : ''}` : '';
      if (!sig) { existing?.remove(); return; }
      if (existing?.dataset.sig === sig) return;
      existing?.remove();
      const dots = document.createElement('span');
      dots.className = 'er-row-dots er-rail-dots';
      dots.dataset.sig = sig;
      dots.title = `${audLabel(r)} · ${dateLabel(r)}`;
      dots.innerHTML = `${aud ? IC_USERS : ''}${dt ? IC_CAL : ''}`;
      btn.appendChild(dots);
    });
    // Custom pages list rows (.pg-row[data-pg-key]) and section rows (.pg-section-list [data-pg-widget-key])
    document.querySelectorAll('.pg-row[data-pg-key]').forEach((row) => {
      const meta = pageRuleMeta(row.dataset.pgKey);
      const existing = row.querySelector(':scope > .er-row-dots');
      if (!meta) { existing?.remove(); return; }
      const r = getRule(meta.key);
      const aud = r.audience === 'members' || r.audience === 'tags';
      const dt = meta.dates && hasDates(r);
      const sig = aud || dt ? `${aud ? 'a' : ''}${dt ? 'd' : ''}` : '';
      if (!sig) { existing?.remove(); return; }
      if (existing?.dataset.sig === sig) return;
      existing?.remove();
      const dots = document.createElement('span');
      dots.className = 'er-row-dots';
      dots.dataset.sig = sig;
      dots.title = `${audLabel(r)} · ${dateLabel(r)}`;
      dots.innerHTML = `${aud ? IC_USERS : ''}${dt ? IC_CAL : ''}`;
      const editBtn = row.querySelector('.w-edit-icon');
      if (editBtn) row.insertBefore(dots, editBtn);
      else row.appendChild(dots);
    });
    document.querySelectorAll('.pg-section-list .cp-widget-row[data-pg-widget-key]').forEach((row) => {
      const wKey = row.dataset.pgWidgetKey;
      const existing = row.querySelector(':scope > .er-row-dots');
      if (!wKey || /^promo-cards-\d+$/.test(wKey)) {
        const info = wKey ? widgetHasAnyRule(wKey, 'pages') : false;
        const sig = info && (info.aud || info.dt) ? `${info.aud ? 'a' : ''}${info.dt ? 'd' : ''}` : '';
        if (!sig) { existing?.remove(); return; }
        if (existing?.dataset.sig === sig) return;
        existing?.remove();
        const dots = document.createElement('span');
        dots.className = 'er-row-dots';
        dots.dataset.sig = sig;
        dots.title = 'Has audience or date rules';
        dots.innerHTML = `${info.aud ? IC_USERS : ''}${info.dt ? IC_CAL : ''}`;
        const editBtn = row.querySelector('.w-edit-icon');
        if (editBtn) row.insertBefore(dots, editBtn);
        else row.appendChild(dots);
        return;
      }
      const r = getRule(`widget:${wKey}`);
      const aud = r.audience === 'members' || r.audience === 'tags';
      const dt = hasDates(r);
      const sig = aud || dt ? `${aud ? 'a' : ''}${dt ? 'd' : ''}` : '';
      if (!sig) { existing?.remove(); return; }
      if (existing?.dataset.sig === sig) return;
      existing?.remove();
      const dots = document.createElement('span');
      dots.className = 'er-row-dots';
      dots.dataset.sig = sig;
      dots.title = `${audLabel(r)} · ${dateLabel(r)}`;
      dots.innerHTML = `${aud ? IC_USERS : ''}${dt ? IC_CAL : ''}`;
      const editBtn = row.querySelector('.w-edit-icon');
      if (editBtn) row.insertBefore(dots, editBtn);
      else row.appendChild(dots);
    });
  }

  /* ---------- Phone preview visibility: widgets, Rewards sections, More tiles & bottom Menu bar ---------- */
  function evalPageForPreview(pageKey) {
    const meta = pageRuleMeta(pageKey);
    if (!meta) return { visible: true, ghost: false, guestGate: false, expired: false, scheduled: false, reason: '' };
    const r = getRule(meta.key);
    const expired = meta.dates && isExpired(r);
    const scheduled = meta.dates && isScheduled(r);
    // Guest stays visible for Audience-only gating (tapping triggers Sign-up); schedule still hides!
    const guestAudienceGate = state.viewAs === 'guest' && (r.audience === 'members' || r.audience === 'tags') && !expired && !scheduled;
    if (guestAudienceGate) {
      state.hiddenCounts.delete(meta.key);
      return { visible: true, ghost: false, guestGate: true, expired: false, scheduled: false, reason: 'Sign-up for guests' };
    }
    const ev = evaluateRule(meta.key);
    return { ...ev, guestGate: false };
  }

  function applySingleWidgetVisibility() {
    // 1. Home widgets (Gifts & Deals, Social links, Punch Card, Point Shop, Text dividers, Image banners)
    document.querySelectorAll('.app-page[data-page="home"] > [data-widget]').forEach((el) => {
      const wKey = el.dataset.widget;
      const meta = panel3RuleMeta('home', wKey);
      if (!meta) return;
      el.querySelector(':scope > .er-ghost-badge')?.remove();
      if (el.classList.contains('hidden-slot')) {
        el.classList.remove('er-ghost', 'er-widget-hidden');
        state.hiddenCounts.delete(meta.key);
        return;
      }
      const ev = evaluateRule(meta.key);
      el.classList.toggle('er-widget-hidden', !ev.visible && !ev.ghost);
      el.classList.toggle('er-ghost', ev.ghost);
      if (ev.ghost) {
        const badge = document.createElement('span');
        badge.className = 'er-ghost-badge';
        badge.innerHTML = `${ev.expired || ev.scheduled ? IC_CAL : IC_USERS}${esc(ev.reason)}`;
        el.prepend(badge);
      }
    });

    // 2. Rewards built-in Hub sections & added Text/Image blocks
    ['gifts', 'points', 'punch'].forEach((rk) => {
      const el = document.querySelector(`#rewards-stage [data-rw-tile="${rk}"]`);
      const meta = panel3RuleMeta('rewards', rk);
      if (!el || !meta) return;
      el.querySelector(':scope > .er-ghost-badge')?.remove();
      if (el.classList.contains('hidden-slot')) {
        el.classList.remove('er-ghost', 'er-widget-hidden');
        state.hiddenCounts.delete(meta.key);
        return;
      }
      const ev = evaluateRule(meta.key);
      el.classList.toggle('er-widget-hidden', !ev.visible && !ev.ghost);
      el.classList.toggle('er-ghost', ev.ghost);
      if (ev.ghost) {
        const badge = document.createElement('span');
        badge.className = 'er-ghost-badge';
        badge.innerHTML = `${IC_USERS}${esc(ev.reason)}`;
        el.prepend(badge);
      }
    });
    document.querySelectorAll('#rewards-stage [data-widget^="rw-block-"]').forEach((el) => {
      const wKey = el.dataset.widget;
      el.querySelector(':scope > .er-ghost-badge')?.remove();
      if (el.classList.contains('hidden-slot')) {
        el.classList.remove('er-ghost', 'er-widget-hidden');
        state.hiddenCounts.delete(`widget:${wKey}`);
        return;
      }
      const ev = evaluateRule(`widget:${wKey}`);
      el.classList.toggle('er-widget-hidden', !ev.visible && !ev.ghost);
      el.classList.toggle('er-ghost', ev.ghost);
      if (ev.ghost) {
        const badge = document.createElement('span');
        badge.className = 'er-ghost-badge';
        badge.innerHTML = `${ev.expired || ev.scheduled ? IC_CAL : IC_USERS}${esc(ev.reason)}`;
        el.prepend(badge);
      }
    });

    // 2b. Custom page content blocks (Text Block, Text Divider, Image Banner inside cpage-*)
    document.querySelectorAll('.app-page[data-page^="cpage-"] [data-widget]').forEach((el) => {
      const wKey = el.dataset.widget;
      if (!wKey || /^promo-cards-\d+$/.test(wKey)) return;
      el.querySelector(':scope > .er-ghost-badge')?.remove();
      if (el.classList.contains('hidden-slot')) {
        el.classList.remove('er-ghost', 'er-widget-hidden');
        state.hiddenCounts.delete(`widget:${wKey}`);
        return;
      }
      const ev = evaluateRule(`widget:${wKey}`);
      el.classList.toggle('er-widget-hidden', !ev.visible && !ev.ghost);
      el.classList.toggle('er-ghost', ev.ghost);
      if (ev.ghost) {
        const badge = document.createElement('span');
        badge.className = 'er-ghost-badge';
        badge.innerHTML = `${ev.expired || ev.scheduled ? IC_CAL : IC_USERS}${esc(ev.reason)}`;
        el.prepend(badge);
      }
    });

    // 3. Whole-page visibility on More grid tiles & bottom Menu bar (shared canonical page:* rule)
    document.querySelectorAll('.more-grid .more-tile').forEach((tile) => {
      const pageKey = tile.dataset.tileKey || tile.dataset.memberPage;
      const meta = pageRuleMeta(pageKey);
      if (!meta || tile.classList.contains('hidden-slot')) {
        tile.classList.remove('er-page-hidden', 'er-page-ghost');
        tile.removeAttribute('data-er-guest-gate');
        return;
      }
      const ev = evalPageForPreview(pageKey);
      tile.classList.toggle('er-page-hidden', !ev.visible && !ev.ghost);
      tile.classList.toggle('er-page-ghost', ev.ghost);
      tile.toggleAttribute('data-er-guest-gate', ev.guestGate);
      if (ev.guestGate) tile.title = 'Guests see sign-up when they tap this';
      else if (ev.ghost) tile.title = ev.reason;
      else tile.removeAttribute('title');
    });
    document.querySelectorAll('#bottom-nav .nav-item[data-nav]').forEach((item) => {
      const pageKey = item.dataset.nav;
      const meta = pageRuleMeta(pageKey);
      if (!meta || item.classList.contains('slot-hidden')) {
        item.classList.remove('er-page-hidden', 'er-page-ghost');
        item.removeAttribute('data-er-guest-gate');
        return;
      }
      const ev = evalPageForPreview(pageKey);
      item.classList.toggle('er-page-hidden', !ev.visible && !ev.ghost);
      item.classList.toggle('er-page-ghost', ev.ghost);
      item.toggleAttribute('data-er-guest-gate', ev.guestGate);
      if (ev.guestGate) item.title = 'Guests see sign-up when they tap this';
      else if (ev.ghost) item.title = ev.reason;
      else item.removeAttribute('title');
    });
  }

  /* ---------- Points card: clean 3-way Loyalty scheme + Tier benefits Panel 4 ---------- */
  function applyLoyaltySchemeToPhone() {
    const lc = document.querySelector('.loyalty-card');
    if (!lc) return;
    const lbl = lc.querySelector('.lc-label');
    const pts = lc.querySelector('.lc-points');
    const nextTxt = lc.querySelector('.lc-next-txt');
    const ringB = lc.querySelector('.lc-ring-label b');
    const ringS = lc.querySelector('.lc-ring-label span');
    const barSpan = lc.querySelector('.lc-bar span');

    // Tier badge (only when Tiers scheme + toggle ON)
    let badge = lc.querySelector('.er-tier-badge');
    if (state.scheme === 'tiers' && state.tierBadge) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'er-tier-badge';
        lc.querySelector('.lc-body')?.prepend(badge);
      }
      const tierLabel = state.viewAs === 'vip' ? 'VIP' : state.viewAs === 'silver' ? 'Silver' : state.viewAs === 'bronze' ? 'Bronze' : 'Gold';
      badge.textContent = `★ ${tierLabel}`;
    } else {
      badge?.remove();
    }

    // Stamps container (only when Visits + stamps progress)
    let stamps = lc.querySelector('.er-stamps');
    if (state.scheme === 'visits' && lc.dataset.loyalty === 'stamps') {
      if (!stamps) {
        stamps = document.createElement('div');
        stamps.className = 'er-stamps';
        stamps.innerHTML = Array.from({ length: 10 }, (_, i) => `<span class="er-stamp ${i < 7 ? 'on' : ''}">✓</span>`).join('');
        lc.querySelector('.lc-next')?.appendChild(stamps);
      }
    } else {
      stamps?.remove();
    }

    if (state.scheme === 'visits') {
      if (lbl) lbl.textContent = 'Visit card';
      if (pts) pts.innerHTML = '<b>7</b> visits';
      if (nextTxt) nextTxt.textContent = '3 more visits to your free entree';
      if (ringB) ringB.textContent = '7';
      if (ringS) ringS.textContent = '/10';
      if (barSpan) barSpan.style.width = '70%';
    } else if (state.scheme === 'tiers') {
      if (lbl) lbl.textContent = 'Rewards balance';
      if (pts) pts.innerHTML = '<b>1,240</b> points';
      if (nextTxt) nextTxt.textContent = '260 points to Gold reward';
      if (ringB) ringB.textContent = '1,240';
      if (ringS) ringS.textContent = '/1,500';
      if (barSpan) barSpan.style.width = '83%';
    } else {
      if (lbl) lbl.textContent = 'Rewards balance';
      if (pts) pts.innerHTML = '<b>74</b> points';
      if (nextTxt) nextTxt.textContent = '26 points to $10 off';
      if (ringB) ringB.textContent = '74';
      if (ringS) ringS.textContent = '/100';
      if (barSpan) barSpan.style.width = '74%';
    }
  }

  function ensureTierBenefitsDrill() {
    let drill = document.querySelector('.cp-detail[data-detail="er-tier-benefits"]');
    if (drill) return drill;
    drill = document.createElement('div');
    drill.className = 'cp-detail';
    drill.dataset.detail = 'er-tier-benefits';
    drill.innerHTML = `
      <div class="cp-detail-header">
        <button class="cp-back" id="er-tb-back" type="button">‹</button>
        <div class="cp-detail-title">Tier benefits</div>
      </div>
      <div class="cp-section open"><div class="cp-body" id="er-tb-body"></div></div>`;
    document.getElementById('cp-home')?.appendChild(drill);
    drill.querySelector('#er-tb-back').addEventListener('click', () => {
      currentL4Meta = null;
      window.closeL4Panel?.();
    });
    return drill;
  }

  function openTierBenefitsPanel() {
    const drill = ensureTierBenefitsDrill();
    const body = drill.querySelector('#er-tb-body');
    body.innerHTML = state.tierBenefits.map((tb) => `
      <div class="er-tb-field">
        <label>${esc(tb.label)}<small>${esc(tb.rule)}</small></label>
        <input class="cp-input-text" value="${esc(tb.copy)}" data-er-tb="${esc(tb.id)}" />
      </div>`).join('')
      + '<div class="cp-section-note">Manually maintained. Keep copy aligned with Campaign Center in Hub 2.</div>';
    body.querySelectorAll('[data-er-tb]').forEach((inp) => inp.addEventListener('input', () => {
      const item = state.tierBenefits.find((t) => t.id === inp.dataset.erTb);
      if (item) { item.copy = inp.value; ctx.markDirty?.('content'); }
    }));
    currentL4Meta = null; // no Audience/Dates icons on Tier benefits
    window.openL4Panel?.(drill);
  }

  function enhanceProfilePanel() {
    const profile = document.querySelector('.cp-detail[data-detail="profile"]');
    if (!profile || profile.querySelector('.er-scheme-box')) return;

    const group = profile.querySelector('[data-bind-radio="loyalty-layout"]')?.parentElement;
    const loyBody = group?.closest('.cp-body');
    const box = document.createElement('div');
    box.className = 'er-scheme-box';
    box.innerHTML = `
      <div class="er-scheme-label">Loyalty scheme</div>
      <div class="er-seg" role="group" aria-label="Loyalty scheme">
        <button type="button" data-er-scheme="points">Points</button>
        <button type="button" data-er-scheme="tiers">Tiers</button>
        <button type="button" data-er-scheme="visits">Visits</button>
      </div>
      <div class="er-scheme-note">Synced from Hub 2. Choose how it appears on Home.</div>`;
    if (loyBody) loyBody.insertBefore(box, loyBody.firstElementChild);
    else profile.insertBefore(box, profile.querySelector('[data-state-section="loggedin"]') || null);

    // Add Visits/Stamps and Off options to existing loyalty-layout radio group
    if (group && !group.querySelector('[data-value="stamps"]')) {
      const stampsOpt = document.createElement('div');
      stampsOpt.className = 'cp-radio';
      stampsOpt.dataset.bindRadio = 'loyalty-layout';
      stampsOpt.dataset.value = 'stamps';
      stampsOpt.textContent = 'Stamps';
      group.appendChild(stampsOpt);
      stampsOpt.addEventListener('click', () => {
        group.querySelectorAll('.cp-radio').forEach((r) => r.classList.toggle('active', r === stampsOpt));
        const lc = document.querySelector('.loyalty-card');
        if (lc) lc.dataset.loyalty = 'stamps';
        applyLoyaltySchemeToPhone();
        ctx.markDirty?.('content');
      });
    }
    const minOpt = group?.querySelector('[data-value="minimal"]');
    if (minOpt) minOpt.textContent = 'Off';
    group?.querySelectorAll('[data-bind-radio="loyalty-layout"]').forEach((opt) => {
      opt.addEventListener('click', () => requestAnimationFrame(applyLoyaltySchemeToPhone));
    });

    // Tier badge toggle + Tier benefits row inside Loyalty display body
    if (loyBody && !loyBody.querySelector('.er-tier-toggle-row')) {
      const tierRow = document.createElement('div');
      tierRow.className = 'cp-toggle-row er-tier-toggle-row';
      tierRow.innerHTML = '<span class="lbl">Tier badge</span><span class="toggle on" id="er-tier-badge-toggle" role="switch" aria-checked="true"></span>';
      loyBody.insertBefore(tierRow, loyBody.querySelector('.cp-section-note') || null);
      const tog = tierRow.querySelector('#er-tier-badge-toggle');
      tog.addEventListener('click', () => {
        state.tierBadge = !state.tierBadge;
        tog.classList.toggle('on', state.tierBadge);
        tog.setAttribute('aria-checked', String(state.tierBadge));
        applyLoyaltySchemeToPhone();
        ctx.markDirty?.('content');
      });

      const tbBtn = document.createElement('button');
      tbBtn.type = 'button';
      tbBtn.className = 'er-tier-row-btn';
      tbBtn.innerHTML = '<span>Tier benefits</span><span>3 tiers ›</span>';
      tbBtn.addEventListener('click', openTierBenefitsPanel);
      loyBody.insertBefore(tbBtn, loyBody.querySelector('.cp-section-note') || null);
    }

    function syncSchemeUI() {
      box.querySelectorAll('[data-er-scheme]').forEach((b) => b.classList.toggle('active', b.dataset.erScheme === state.scheme));
      const barOpt = group?.querySelector('[data-value="bar"]');
      const stampsOpt = group?.querySelector('[data-value="stamps"]');
      const lc = document.querySelector('.loyalty-card');
      if (barOpt) barOpt.style.display = state.scheme === 'visits' ? 'none' : '';
      if (stampsOpt) stampsOpt.style.display = state.scheme === 'visits' ? '' : 'none';
      if (state.scheme === 'visits' && lc?.dataset.loyalty === 'bar') {
        lc.dataset.loyalty = 'stamps';
        group?.querySelectorAll('.cp-radio').forEach((r) => r.classList.toggle('active', r.dataset.value === 'stamps'));
      } else if (state.scheme !== 'visits' && lc?.dataset.loyalty === 'stamps') {
        lc.dataset.loyalty = 'ring';
        group?.querySelectorAll('.cp-radio').forEach((r) => r.classList.toggle('active', r.dataset.value === 'ring'));
      }
      const tierTog = loyBody?.querySelector('.er-tier-toggle-row');
      const tbBtn = loyBody?.querySelector('.er-tier-row-btn');
      if (tierTog) tierTog.style.display = state.scheme === 'tiers' ? '' : 'none';
      if (tbBtn) tbBtn.style.display = state.scheme === 'tiers' ? '' : 'none';
      applyLoyaltySchemeToPhone();
    }

    box.querySelectorAll('[data-er-scheme]').forEach((b) => b.addEventListener('click', () => {
      state.scheme = b.dataset.erScheme;
      syncSchemeUI();
      ctx.markDirty?.('content');
    }));
    syncSchemeUI();
  }

  /* ---------- Single upgraded "Viewing as ▾" dropdown menu (with conditional "Show hidden") ---------- */
  let previewBar = null;
  function closeViewMenu() {
    state.viewMenuOpen = false;
    previewBar?.querySelector('#er-view-btn')?.classList.remove('open');
    previewBar?.querySelector('#er-view-btn')?.setAttribute('aria-expanded', 'false');
    previewBar?.querySelector('#er-view-menu')?.classList.remove('open');
  }
  function syncPreviewControls() {
    const preview = document.getElementById('preview-area');
    if (!preview) return;
    if (!previewBar) {
      previewBar = document.createElement('div');
      previewBar.className = 'er-preview-controls';
      previewBar.innerHTML = `
        <button type="button" class="er-view-btn" id="er-view-btn" aria-haspopup="true" aria-expanded="false"></button>
        <div class="er-view-menu" id="er-view-menu" role="menu"></div>`;
      preview.appendChild(previewBar);
      previewBar.querySelector('#er-view-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        state.viewMenuOpen = !state.viewMenuOpen;
        syncPreviewControls();
      });
    }

    const dyn = usedTags();
    const opts = [['guest', 'Guest'], ['returning', 'Member'], ...dyn.map((id) => [id, tagName(id)])];
    if (!opts.some(([v]) => v === state.viewAs)) state.viewAs = 'returning';
    const currentLabel = opts.find(([v]) => v === state.viewAs)?.[1] || 'Member';
    const hiddenCount = hiddenCountOnCurrentScreen();
    const showInd = state.showHidden && hiddenCount > 0;

    const btn = previewBar.querySelector('#er-view-btn');
    const btnSig = `${currentLabel}|${showInd}|${hiddenCount}|${state.viewMenuOpen}`;
    if (btn.dataset.sig !== btnSig) {
      btn.dataset.sig = btnSig;
      btn.classList.toggle('open', state.viewMenuOpen);
      btn.classList.toggle('has-hidden-on', showInd);
      btn.setAttribute('aria-expanded', String(state.viewMenuOpen));
      btn.innerHTML = `<span>Viewing as</span><b>${esc(currentLabel)}</b>${showInd ? `<span class="er-view-ind" title="Showing ${hiddenCount} hidden item${hiddenCount === 1 ? '' : 's'}">${IC_EYE}${hiddenCount}</span>` : ''}${IC_CHEV}`;
    }

    const menu = previewBar.querySelector('#er-view-menu');
    const menuSig = `${opts.map(([v, l]) => `${v}:${l}`).join('|')}|${state.viewAs}|${hiddenCount}|${state.showHidden}|${state.viewMenuOpen}`;
    if (menu.dataset.sig !== menuSig) {
      menu.dataset.sig = menuSig;
      menu.classList.toggle('open', state.viewMenuOpen);
      menu.innerHTML = opts.map(([v, l]) => `
        <button type="button" class="er-menu-opt ${state.viewAs === v ? 'active' : ''}" role="menuitemradio" aria-checked="${state.viewAs === v}" data-er-as="${esc(v)}">
          <span class="er-menu-chk">${state.viewAs === v ? '✓' : ''}</span>
          <span>${esc(l)}</span>
        </button>`).join('')
        + (hiddenCount > 0 ? `
          <div class="er-menu-sep" role="separator"></div>
          <label class="er-menu-toggle" title="Show hidden or expired items in place on the preview">
            <input type="checkbox" id="er-show-hidden" ${state.showHidden ? 'checked' : ''} />
            <span>Show hidden</span>
            <span class="er-menu-cnt">${hiddenCount}</span>
          </label>` : '');

      menu.querySelectorAll('[data-er-as]').forEach((b) => b.addEventListener('click', (e) => {
        e.stopPropagation();
        state.viewAs = b.dataset.erAs;
        const targetMember = state.viewAs === 'guest' ? 'guest' : 'returning';
        const nativeBtn = document.querySelector(`.px-preview-state [data-member-state="${targetMember}"]`);
        if (nativeBtn) nativeBtn.click();
        else document.body.dataset.memberPreview = targetMember;
        closeViewMenu();
        applyLoyaltySchemeToPhone();
        emitChange();
      }));
      menu.querySelector('#er-show-hidden')?.addEventListener('change', (e) => {
        e.stopPropagation();
        state.showHidden = e.target.checked;
        emitChange();
      });
    }
  }

  // Intercept Guest taps on Audience-gated bottom-bar tabs & More tiles -> trigger Sign-up screen!
  document.addEventListener('click', (e) => {
    const gated = e.target.closest('#bottom-nav .nav-item[data-er-guest-gate], .more-grid .more-tile[data-er-guest-gate]');
    if (!gated || state.viewAs !== 'guest') return;
    e.preventDefault();
    e.stopPropagation();
    window.showPhonePage?.('login');
  }, true);

  /* ---------- Global click/escape listeners ---------- */
  document.addEventListener('click', (e) => {
    if (state.openPop && !e.target.closest('#er-popover') && !e.target.closest('[data-er-pop]')) {
      closePopover();
    }
    if (state.viewMenuOpen && !e.target.closest('.er-preview-controls')) {
      closeViewMenu();
    }
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.openPop) {
      e.preventDefault();
      e.stopPropagation();
      closePopover();
      return;
    }
    if (e.key === 'Escape' && state.viewMenuOpen) {
      e.preventDefault();
      e.stopPropagation();
      closeViewMenu();
    }
  }, true);
  // Keep "Show hidden" conditional on the active phone screen when switching pages
  const pageObs = new MutationObserver(() => syncPreviewControls());
  document.querySelectorAll('#app-shell .app-page').forEach((p) => {
    pageObs.observe(p, { attributes: true, attributeFilter: ['class'] });
  });
  // Re-evaluate gating when tiles/tabs are added, toggled, or promoted to More / bottom Menu bar.
  // Disconnect around our own DOM writes so toggling er-* classes never triggers a MutationObserver loop.
  const navGridTargets = [...document.querySelectorAll('.more-grid, #bottom-nav')];
  const navGridOpts = { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] };
  const navGridObs = new MutationObserver(() => {
    navGridObs.disconnect();
    try {
      applySingleWidgetVisibility();
      syncHomeRowDots();
      syncPreviewControls();
    } finally {
      navGridObs.takeRecords();
      navGridTargets.forEach((el) => navGridObs.observe(el, navGridOpts));
    }
  });
  navGridTargets.forEach((el) => navGridObs.observe(el, navGridOpts));
  window.addEventListener('resize', () => { if (state.openPop) positionPopover(state.openPop.anchor); });

  const observer = new MutationObserver(() => {
    syncHomeRowDots();
    syncHeaderButtons();
  });
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });

  function sync() {
    enhanceProfilePanel();
    applySingleWidgetVisibility();
    syncHomeRowDots();
    syncHeaderButtons();
    applyLoyaltySchemeToPhone();
    syncPreviewControls();
  }

  const api = {
    enabled: true,
    icUsers: IC_USERS,
    icCal: IC_CAL,
    getRule,
    hasDates,
    isExpired,
    isScheduled,
    audLabel,
    dateLabel,
    dotsHtml,
    evaluatePromoCard: (widgetKey, card) => evaluateRule(`promo:${widgetKey}:${card.id}`, { visible: card.visible !== false }),
    evaluateReel: (reel) => evaluateRule(`reel:${reel.id}`, { visible: reel.visible !== false }),
    setActiveL4: (key, name) => {
      currentL4Meta = key ? { key, name } : null;
      closePopover();
      requestAnimationFrame(syncHeaderButtons);
    },
    clearActiveL4: () => {
      currentL4Meta = null;
      closePopover();
    },
    getGuestGatedPages: () => {
      const out = ['account'];
      for (const [k, r] of state.rules) {
        if (!k.startsWith('page:')) continue;
        if (r.audience === 'members' || r.audience === 'tags') out.push(k.slice(5));
      }
      return out;
    },
    sync,
  };

  window.__comoEditRules = api;
  seedExamples();
  // Fire once after promo/ordering widgets finish booting so seeded cards & reels update immediately
  queueMicrotask(() => emitChange());
  return api;
}
