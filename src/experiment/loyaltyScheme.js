// The Points card's Loyalty scheme (Points | Tiers | Visits), one panel for every flow: first-time setup, the full editor
// and editing a live app. The scheme comes from Hub 2; here the merchant only chooses how Home shows it.
import { esc } from './journey-copy.js';
import { SAMPLE_BALANCE, formatPoints } from '../prototype/hubSamples.js';
import './loyaltyScheme.css';

const balance = { label: 'Rewards balance', value: formatPoints(SAMPLE_BALANCE), unit: 'points', of: '1,500', width: '83%' };
const SAMPLES = {
  points: { ...balance, next: '260 points to your next reward' },
  tiers: { ...balance, next: '260 points to Gold reward' },
  visits: { label: 'Visit card', value: '7', unit: 'visits', of: '10', width: '70%', next: '3 more visits to your free entree' },
};

export function initLoyaltyScheme(ctx, { onChange } = {}) {
  const state = {
    scheme: 'points',
    tierBadge: true,
    tierBenefits: [
      { id: 'bronze', label: 'Bronze', rule: '0–499 pts', copy: 'Birthday pastry + 5% off reward' },
      { id: 'silver', label: 'Silver', rule: '500–1,499 pts', copy: 'Priority seating + $10 off reward' },
      { id: 'gold', label: 'Gold', rule: '1,500+ pts', copy: 'Complimentary wine pairing' },
    ],
  };
  let painted = 'points'; // the phone's starting text is already the Points sample
  const viewAs = () => window.__comoEditRules?.viewAs?.();
  const changed = () => { ctx.markDirty?.('content'); onChange?.(); };

  function apply() {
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
      const tierLabel = viewAs() === 'vip' ? 'VIP' : viewAs() === 'silver' ? 'Silver' : viewAs() === 'bronze' ? 'Bronze' : 'Gold';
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

    // Written only when the scheme changes, so the app's own translations of these lines stay in place.
    if (painted === state.scheme) return;
    painted = state.scheme;
    lc.dataset.scheme = state.scheme;
    const show = SAMPLES[state.scheme];
    if (lbl) lbl.textContent = show.label;
    if (pts) pts.innerHTML = `<b>${show.value}</b> ${show.unit}`;
    if (nextTxt) nextTxt.textContent = show.next;
    if (ringB) ringB.textContent = show.value;
    if (ringS) ringS.textContent = `/${show.of}`;
    if (barSpan) barSpan.style.width = show.width;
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
      window.__comoEditRules?.clearActiveL4();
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
      if (item) { item.copy = inp.value; changed(); }
    }));
    window.__comoEditRules?.clearActiveL4(); // no Audience/Dates icons on Tier benefits
    window.openL4Panel?.(drill);
  }

  function enhanceProfilePanel() {
    const profile = document.querySelector('.cp-detail[data-detail="profile"]');
    if (!profile) return;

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
        apply();
        changed();
      });
    }
    const minOpt = group?.querySelector('[data-value="minimal"]');
    if (minOpt) minOpt.textContent = 'Off';
    group?.querySelectorAll('[data-bind-radio="loyalty-layout"]').forEach((opt) => {
      opt.addEventListener('click', () => requestAnimationFrame(apply));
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
        apply();
        changed();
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
      apply();
    }

    box.querySelectorAll('[data-er-scheme]').forEach((b) => b.addEventListener('click', () => {
      state.scheme = b.dataset.erScheme;
      syncSchemeUI();
      changed();
    }));
    syncSchemeUI();
  }

  enhanceProfilePanel();
  apply();
  return { apply };
}
