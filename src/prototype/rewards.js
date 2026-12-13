import { bindMemberField, memberCopy, memberRenderer } from './multiLanguage.js';
import { SAMPLE_GIFTS, SAMPLE_SHOP, giftCardHtml, shopCardHtml } from './hubSamples.js';
import { decorateImage, bindImageInput, syncImageInput } from './imageUploads.js';

export function initRewards(ctx) {
  const { markDirty, openDrill, readImageFile, showToast } = ctx;

  // ====================================================================
  // REWARDS CARDS — the three Rewards tiles get a promo-card-style editor
  // (image + copy + button). Where each card links to is fixed by the platform.
  // ====================================================================
  const rwTiles = {
    // Dec 9: Gifts and the Point Shop show the Member's own Hub items as a swipe row or a list. "card" (the old single card)
    // is no longer offered but still renders for drafts saved with it.
    gifts: { name: 'My Gifts', layout: 'carousel', headline: 'Your Gifts', desc: 'Show one at the counter to use it', btnText: '', imgData: null },
    points: { name: 'My Points Shop', layout: 'carousel', headline: 'Point Shop', desc: 'Trade your points for treats', btnText: '', imgData: null },
    punch: { name: 'Punch Card', headline: 'Coffee Punch Card', desc: '7 of 10 · Free coffee after 10 stamps', btnText: '', imgData: null },
  };
  let rwEditKey = null;

  function rwRenderPhone(key) {
    const t = rwTiles[key];
    const el = document.querySelector('[data-rw-tile="' + key + '"]');
    if (!t || !el) return;
    const img = el.querySelector('.rw-img');
    const btn = el.querySelector('.rw-btn');
    el.querySelector('.prog-title').textContent = memberCopy(ctx, `reward:${key}:headline`, t.headline);
    el.querySelector('.prog-sub').textContent = memberCopy(ctx, `reward:${key}:desc`, t.desc);
    const label = el.querySelector('.prog-label');
    if (label) label.textContent = memberCopy(ctx, `reward:${key}:name`, t.name);
    if (img) {
      img.style.display = t.imgData ? '' : 'none';
      img.style.backgroundImage = t.imgData ? 'url(' + t.imgData + ')' : '';
      if (t.imgData) decorateImage(img, { slot: 'photo', showToast, apply: data => {
        t.imgData = data;
        if (rwEditKey === key) rwPaintImageState(data);
        rwRenderPhone(key);
        markDirty();
      } });
    }
    if (btn) {
      btn.style.display = t.btnText.trim() ? '' : 'none';
      btn.textContent = memberCopy(ctx, `reward:${key}:btnText`, t.btnText);
    }
    renderCarousel(key, t, el);
  }

  // A Member with no Gifts, and a guest, get no Gifts row at all (CSS on body[data-member-empty] and the guest preview).
  function renderCarousel(key, t, el) {
    const car = el.querySelector('.rw-car');
    if (!car) return;
    const on = t.layout === 'carousel' || t.layout === 'list';
    el.classList.toggle('is-carousel', on);
    el.classList.toggle('is-list', t.layout === 'list');
    if (!on) return;
    el.querySelector('.rw-car-title').textContent = memberCopy(ctx, `reward:${key}:headline`, t.headline);
    el.querySelector('.rw-car-sub').textContent = memberCopy(ctx, `reward:${key}:desc`, t.desc);
    const html = key === 'gifts'
      ? SAMPLE_GIFTS.map(giftCardHtml).join('')
      : SAMPLE_SHOP.map(shopCardHtml).join('');
    if (car.innerHTML !== html) car.innerHTML = html;
  }

  function rwSetLayout(key, layout) {
    const t = rwTiles[key];
    if (!t || !('layout' in t)) return;
    t.layout = ['list', 'card'].includes(layout) ? layout : 'carousel';
    rwRenderPhone(key);
    if (rwEditKey === key) rwPaintLayout(t);
    // The guided panel asks the same question above this editor; keep its answer in step.
    document.querySelectorAll(`[data-j-action="wk-set"][data-key="${key}"]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === t.layout)));
    markDirty();
  }
  function rwPaintLayout(t) {
    const group = document.getElementById('rw-edit-layout');
    const field = group?.closest('.cp-field');
    if (field) field.hidden = !('layout' in t);
    group?.querySelectorAll('[data-rw-layout]').forEach(r => r.classList.toggle('active', r.dataset.rwLayout === (t.layout || 'carousel')));
    // The photo and button belong to the old single card; a swipe row or list shows the Member's items instead.
    document.querySelectorAll('[data-detail="rw-tile"] .rw-card-only').forEach(f => { f.hidden = t.layout !== 'card'; });
  }

  function rwPaintImageState(imgData) {
    syncImageInput(document.getElementById('rw-edit-image-file'));
    const preview = document.getElementById('rw-edit-image-preview');
    const empty = document.getElementById('rw-edit-image-empty');
    const removeBtn = document.getElementById('rw-edit-image-remove');
    const zone = document.getElementById('rw-edit-image-zone');
    if (imgData) {
      preview.src = imgData;
      preview.style.display = 'block';
      empty.style.display = 'none';
      removeBtn.style.display = '';
      zone.classList.add('has-image');
    } else {
      preview.style.display = 'none';
      empty.style.display = '';
      removeBtn.style.display = 'none';
      zone.classList.remove('has-image');
    }
  }

  function rwOpenEditor(key) {
    const t = rwTiles[key];
    if (!t) return;
    // A reward tile that isn't shown yet can't be configured — nudge its + toggle.
    const tileRow = [...document.querySelectorAll('#cp-rewards .cp-widget-row')]
      .find((r) => r.querySelector('[data-rw-key]')?.dataset.rwKey === key);
    if (tileRow && tileRow.classList.contains('off')) {
      const toggle = tileRow.querySelector('.toggle');
      if (toggle) {
        toggle.classList.add('cp-toggle-nudge');
        setTimeout(() => toggle.classList.remove('cp-toggle-nudge'), 600);
      }
      return;
    }
    rwEditKey = key;
    document.getElementById('rw-edit-title').textContent = t.name;
    document.getElementById('rw-edit-headline').value = t.headline;
    document.getElementById('rw-edit-desc').value = t.desc;
    document.getElementById('rw-edit-btn-text').value = t.btnText;
    [['headline','rw-edit-headline'],['desc','rw-edit-desc'],['btnText','rw-edit-btn-text']].forEach(([field,id]) =>
      bindMemberField(ctx, document.getElementById(id), `reward:${key}:${field}`, t[field]));
    rwPaintImageState(t.imgData);
    rwPaintLayout(t);
    // Editing one reward card is an item-level edit, so it opens in the third
    // panel and the reward list stays visible beside it.
    const node = document.querySelector('[data-detail="rw-tile"]');
    window.openL3Panel?.(node);
    document.querySelectorAll('#cp-rewards .cp-widget-row').forEach((row) => {
      row.classList.toggle('l3-active', row.querySelector('[data-rw-key]')?.dataset.rwKey === key);
    });
  }

  document.querySelectorAll('[data-rw-key]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      rwOpenEditor(el.dataset.rwKey);
    });
  });

  document.getElementById('rw-edit-layout')?.addEventListener('click', (e) => {
    const radio = e.target.closest('[data-rw-layout]');
    if (radio && rwEditKey) rwSetLayout(rwEditKey, radio.dataset.rwLayout);
  });
  // "View all" opens the full page; the cards themselves open their drawers (journey-model's capture listeners).
  document.addEventListener('click', (e) => {
    const all = e.target.closest('#rewards-stage .rw-car-all');
    if (!all) return;
    e.stopPropagation();
    const tile = all.closest('[data-rw-tile]')?.dataset.rwTile;
    window.showPhonePage?.(tile === 'points' ? 'point-shop' : 'gifts');
  }, true);

  document.querySelector('[data-detail="rw-tile"] .cp-back')?.addEventListener('click', () => {
    window.closeL3Panel?.();
  });

  ['rw-edit-headline', 'rw-edit-desc', 'rw-edit-btn-text'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', () => {
      if (!rwEditKey) return;
      const t = rwTiles[rwEditKey];
      const field = { 'rw-edit-headline': 'headline', 'rw-edit-desc': 'desc', 'rw-edit-btn-text': 'btnText' }[id];
      t[field] = el.value;
      rwRenderPhone(rwEditKey);
      markDirty();
    });
  });

  const rwImageZone = document.getElementById('rw-edit-image-zone');
  const rwImageFile = document.getElementById('rw-edit-image-file');
  if (rwImageZone) {
    rwImageZone.addEventListener('click', () => rwImageFile.click());
    rwImageZone.addEventListener('dragover', (e) => { e.preventDefault(); rwImageZone.style.borderColor = 'var(--como)'; });
    rwImageZone.addEventListener('dragleave', () => { rwImageZone.style.borderColor = ''; });
    rwImageZone.addEventListener('drop', (e) => {
      e.preventDefault();
      rwImageZone.style.borderColor = '';
      const file = e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) rwApplyImage(file);
    });
  }
  if (rwImageFile) {
    rwImageFile.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) rwApplyImage(e.target.files[0]);
    });
  }
  function rwApplyImage(file) {
    const key = rwEditKey;
    if (!key) return;
    readImageFile(file, (dataUrl) => {
      rwTiles[key].imgData = dataUrl;
      if (rwEditKey === key) rwPaintImageState(dataUrl);
      rwRenderPhone(key);
      markDirty();
    }, { slot: 'photo', target: () => document.querySelector(`[data-rw-tile="${key}"] .rw-img`) });
  }
  bindImageInput(rwImageFile, { slot: 'photo', showToast, source: () => rwTiles[rwEditKey]?.imgData || '',
    target: () => document.querySelector(`[data-rw-tile="${rwEditKey}"] .rw-img`) });
  const rwImageRemove = document.getElementById('rw-edit-image-remove');
  if (rwImageRemove) {
    rwImageRemove.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!rwEditKey) return;
      rwTiles[rwEditKey].imgData = null;
      rwPaintImageState(null);
      rwImageFile.value = '';
      rwRenderPhone(rwEditKey);
      markDirty();
    });
  }


  Object.keys(rwTiles).forEach(rwRenderPhone);
  memberRenderer(ctx, () => Object.keys(rwTiles).forEach(rwRenderPhone));
  return { rwTiles, rwRenderPhone, rwPaintImageState, rwOpenEditor, rwApplyImage, rwSetLayout };
}
