import { openWebsitePreview, websiteUrl } from './websiteScreen.js';
import { bindMemberField, memberCopy, memberRenderer } from './multiLanguage.js';
import { readImageUpload, decorateImage, bindImageInput, syncImageInput } from './imageUploads.js';

export function initPromoWidgets(ctx) {
  const {
    closeDrill, closeL3Panel, closeL4Panel, markDirty, openDrill, openL3Panel, openL4Panel, showToast,
    updateHomeEmptyState, wireColorControl, wireRadioGroup, wireToggle,
  } = ctx;
  // Reordering is initialized after the static promo instances. Resolve it lazily
  // when a reviewer later creates a dynamic widget.
  const reorderPhoneWidgets = (...args) => ctx.reorderPhoneWidgets?.(...args);

  // ====================================================================
  // PROMO CARDS WIDGET — instanced: Home can host more than one promo strip.
  // Every instance owns its cards, section title, and presentation settings.
  // ====================================================================
  function initPromoCards(cfg) {
    const gid = (suffix) => document.getElementById(cfg.idp + suffix);
    const pcWidget = document.querySelector('.promo-cards-widget[data-widget="' + cfg.key + '"]');
    const pcCarousel = gid('-carousel-wrap');
    const pcDotsContainer = gid('-dots');
    const pcItemsList = gid('-items-list');
    const pcDrill = document.querySelector('[data-detail="' + cfg.drill + '"]');
    const pcEditDrill = document.querySelector('[data-detail="' + cfg.editDrill + '"]');
    // The card list opens in the third panel (not in-place in the config panel);
    // the individual card editor then opens one level deeper in the fourth panel.
    if (pcDrill) {
      pcDrill.dataset.l3 = 'true';
      pcDrill.querySelector('.cp-back')?.addEventListener('click', () => closeL3Panel());
    }
    const pcRowName = document.querySelector('.w-name[data-drill="' + cfg.drill + '"]');
    const pcEyebrow = pcWidget && pcWidget.querySelector('.pc-eyebrow');

    const pcCards = cfg.seed;
    let pcNextId = Math.max(-1, ...pcCards.map(card => Number(card.id) || 0)) + 1;
    const copyKey = (card, field) => `promo:${pcWidget?.dataset.mlId || cfg.key}:card:${card.id}:${field}`;
    let pcEditIdx = null; // which card index is being edited in the sub-drill
    let pcWvReset = null; // resets the webview connect block for the open card

    function pcRenderPhone() {
      if (!pcCarousel) return;
      pcCards.forEach(card => ['headline', 'desc', 'btnText'].forEach(field => memberCopy(ctx, copyKey(card, field), card[field])));
      ctx.memberVirtualFields ||= new Map();
      pcCards.forEach(card => ['headline','desc','btnText'].forEach(field => ctx.memberVirtualFields.set(copyKey(card,field), {
        key: copyKey(card,field), page: pcWidget?.closest('.app-page')?.dataset.page || 'home',
        label: `Promo Card · ${field}`, visible: () => pcWidget?.isConnected && !pcWidget.closest('.hidden-slot') && pcCards.includes(card) && card.visible,
        set: value => { card[field] = value; pcRenderPhone(); markDirty(); },
      })));
      const er = window.__comoEditRules;
      const visCards = er
        ? pcCards.map((c) => ({ card: c, ev: er.evaluatePromoCard(cfg.key, c) })).filter((x) => x.ev.visible || x.ev.ghost)
        : pcCards.filter((c) => c.visible).map((c) => ({ card: c, ev: null }));
      pcCarousel.innerHTML = '';
      visCards.forEach(({ card: c, ev }) => {
        const card = document.createElement('div');
        card.className = 'pc-card' + (ev?.ghost ? ' er-ghost' : '');
        card.dataset.pcCard = c.id;
        if (ev?.ghost) {
          const badge = document.createElement('span');
          badge.className = 'er-ghost-badge';
          badge.innerHTML = (ev.expired || ev.scheduled ? er.icCal : er.icUsers) + escHtml(ev.reason);
          card.appendChild(badge);
        }
        const img = document.createElement('div');
        img.className = 'pc-card-img';
        if (c.imgData) {
          img.classList.add('has-upload');
          img.style.backgroundImage = 'url(' + c.imgData + ')';
          decorateImage(img, { slot: 'photo', showToast, apply: data => {
            if (!pcCards.includes(c)) return;
            c.imgData = data;
            if (pcCards[pcEditIdx] === c) pcPaintImageState(data);
            pcRenderPhone();
            markDirty();
          } });
        } else if (c.img) {
          img.classList.add(c.img);
        } else {
          img.classList.add('empty-img');
          img.textContent = '🖼';
        }
        card.appendChild(img);
        const body = document.createElement('div');
        body.className = 'pc-card-body';
        body.innerHTML = '<div class="pc-card-headline">' + escHtml(memberCopy(ctx, copyKey(c, 'headline'), c.headline)) + '</div>'
          + '<div class="pc-card-desc">' + escHtml(memberCopy(ctx, copyKey(c, 'desc'), c.desc)) + '</div>'
          + (c.btnText.trim() ? '<button class="pc-card-btn">' + escHtml(memberCopy(ctx, copyKey(c, 'btnText'), c.btnText)) + '</button>' : '');
        card.appendChild(body);
        // Button-only tap target; with no button the whole card carries the tap action.
        const hasButton = !!c.btnText.trim() && pcWidget?.dataset.pcCta !== 'none';
        card.classList.toggle('pc-tappable', !hasButton && c.action !== 'none');
        if (c.action && c.action !== 'none') {
          const target = hasButton ? body.querySelector('.pc-card-btn') : card;
          if (c.action === 'webview') {
            target.dataset.previewUrl = c.webviewUrl || '';
            target.dataset.previewBrowser = JSON.stringify(c.webviewOptions || {});
          } else target.dataset.previewPage = c.action;
        }
        const activate = (event) => {
          event.stopPropagation();
          if (c.action === 'webview') {
            if (!openWebsitePreview(c.webviewUrl, c.webviewOptions, undefined, pcWidget.closest('.app-page')?.dataset.page)) showToast('Add a website address first.', { variant: 'error' });
          }
          else if (c.action === 'inbox') window.myAccount?.openNotifications();
          else if (c.action === 'account') window.openAccountPage?.();
          else if (c.action && c.action !== 'none') window.showPhonePage?.(c.action);
        };
        if (hasButton) body.querySelector('.pc-card-btn')?.addEventListener('click', activate);
        else if (c.action !== 'none') card.addEventListener('click', activate);
        pcCarousel.appendChild(card);
      });
      if (pcDotsContainer) {
        pcDotsContainer.innerHTML = '';
        if (visCards.length > 1) {
          visCards.forEach((_, i) => {
            const dot = document.createElement('span');
            dot.className = 'pc-dot' + (i === 0 ? ' active' : '');
            dot.dataset.dot = i;
            dot.addEventListener('click', () => {
              pcCarousel.scrollTo({ left: i * pcCarousel.offsetWidth, behavior: 'smooth' });
            });
            pcDotsContainer.appendChild(dot);
          });
        }
      }
      pcCarousel.onscroll = () => {
        const i = Math.round(pcCarousel.scrollLeft / pcCarousel.offsetWidth);
        pcDotsContainer.querySelectorAll('.pc-dot').forEach((d, idx) => d.classList.toggle('active', idx === i));
      };
    }

    function pcRenderItemList() {
      if (!pcItemsList) return;
      const er = window.__comoEditRules;
      pcItemsList.innerHTML = '';
      pcCards.forEach((c, idx) => {
        const ruleKey = 'promo:' + cfg.key + ':' + c.id;
        const ev = er ? er.evaluatePromoCard(cfg.key, c) : null;
        const metaTxt = ev?.expired ? 'Ended ' + new Date(ev.rule.end + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
          : ev?.scheduled ? 'Starts ' + new Date(ev.rule.start + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
          : '';
        const row = document.createElement('div');
        row.className = 'pc-item' + (ev?.expired ? ' er-expired' : '');
        row.dataset.pcIdx = idx;
        row.innerHTML = '<span class="handle">⠿</span>'
          + (er ? '<span class="er-item-name-wrap"><span class="pc-item-name">' + escHtml(c.headline || 'Untitled card') + '</span>' + (metaTxt ? '<span class="er-item-meta">' + escHtml(metaTxt) + '</span>' : '') + '</span>'
            : '<span class="pc-item-name">' + escHtml(c.headline || 'Untitled card') + '</span>')
          + (er ? er.dotsHtml(ruleKey) : '')
          + '<button class="pc-vis ' + (c.visible ? 'on' : '') + '" title="Toggle visibility"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M1 10s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><circle cx="10" cy="10" r="3"/></svg></button>'
          + '<button class="pc-del" title="Delete card"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 6h12M8 6V4h4v2M6 6v10a1 1 0 001 1h6a1 1 0 001-1V6"/></svg></button>'
          + '<span class="pc-item-chev">›</span>';
        row.querySelector('.pc-vis').addEventListener('click', (e) => {
          e.stopPropagation();
          c.visible = !c.visible;
          row.querySelector('.pc-vis').classList.toggle('on', c.visible);
          pcRenderPhone();
          markDirty();
        });
        row.querySelector('.pc-del').addEventListener('click', (e) => {
          e.stopPropagation();
          pcCards.splice(idx, 1);
          pcRenderItemList();
          pcRenderPhone();
          pcUpdateCount();
          markDirty();
        });
        row.addEventListener('click', (e) => {
          if (e.target.closest('.pc-vis') || e.target.closest('.pc-del') || e.target.closest('.handle')) return;
          pcOpenCardEdit(idx);
        });
        pcItemsList.appendChild(row);
      });
    }

    function pcUpdateCount() {
      const countEl = pcDrill && pcDrill.querySelector('.pc-count');
      if (countEl) countEl.textContent = pcCards.length;
    }

    function pcOpenCardEdit(idx) {
      pcEditIdx = idx;
      const c = pcCards[idx];
      if (!c) return;
      gid('-card-edit-title').textContent = c.headline || 'Untitled card';
      gid('-edit-headline').value = c.headline;
      gid('-edit-desc').value = c.desc;
      gid('-edit-action').value = c.action;
      gid('-edit-btn-text').value = c.btnText;
      [['-edit-headline', 'headline'], ['-edit-desc', 'desc'], ['-edit-btn-text', 'btnText']].forEach(([suffix, field]) => {
        bindMemberField(ctx, gid(suffix), copyKey(c, field), c[field]);
      });
      pcSyncBtnField();
      pcPaintImageState(c.imgData);
      // The card list stays open in the third panel; the individual card editor
      // opens one level deeper in the fourth panel.
      window.__comoEditRules?.setActiveL4('promo:' + cfg.key + ':' + c.id, c.headline || 'Untitled card');
      openL4Panel(pcEditDrill);
      if (pcItemsList) {
        pcItemsList.querySelectorAll('.pc-item').forEach((r, i) => r.classList.toggle('l3-active', i === idx));
      }
    }

    function pcPaintImageState(imgData) {
      syncImageInput(gid('-edit-image-file'));
      const preview = gid('-edit-image-preview');
      const empty = gid('-edit-image-empty');
      const removeBtn = gid('-edit-image-remove');
      const zone = gid('-edit-image-zone');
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

    function pcSyncBtnField() {
      const action = gid('-edit-action');
      const field = gid('-edit-btn-text')?.closest('.cp-field');
      if (field && action) field.style.display = action.value === 'none' ? 'none' : '';
      const wv = gid('-webview-cfg');
      if (wv) {
        const showWv = !!action && action.value === 'webview';
        const wasHidden = wv.hidden;
        wv.hidden = !showWv;
        if (showWv && wasHidden) pcWvReset?.();
      }
    }

    function pcSyncEditFields() {
      if (pcEditIdx === null) return;
      const c = pcCards[pcEditIdx];
      if (!c) return;
      c.headline = gid('-edit-headline').value;
      c.desc = gid('-edit-desc').value;
      c.action = gid('-edit-action').value;
      if (c.action === 'none') {
        c.btnText = '';
        gid('-edit-btn-text').value = '';
      } else {
        c.btnText = gid('-edit-btn-text').value;
      }
      pcSyncBtnField();
      pcRenderPhone();
      pcRenderItemList();
      markDirty();
    }
    ['-edit-headline', '-edit-desc', '-edit-action', '-edit-btn-text'].forEach(sfx => {
      const el = gid(sfx);
      if (!el) return;
      el.addEventListener('input', pcSyncEditFields);
      el.addEventListener('change', pcSyncEditFields);
    });

    // Web-link card: mirror the ordering-site connect + display options so the
    // merchant can shape how the embedded page looks before it goes live.
    const wvConnect = gid('-webview-connect');
    if (wvConnect) {
      const wvUrl = gid('-webview-url');
      const wvStatus = gid('-webview-status');
      const wvDisplay = gid('-webview-display');
      const wvDisplayLabel = gid('-webview-display-label');
      const wvLabel = wvConnect.querySelector('.ms-btn-label');
      if (wvStatus) wvStatus.textContent = 'Page added';
      wvDisplay?.querySelectorAll('[data-wv-opt="inapp"], [data-wv-opt="hideheader"]').forEach((toggle) => {
        toggle.setAttribute('aria-disabled', 'true');
        toggle.closest('.ms-toggle-row').classList.add('website-option-unavailable');
        toggle.closest('.ms-toggle-row').title = 'Requires support from your website; unavailable in this browser preview.';
        toggle.addEventListener('click', (event) => event.stopImmediatePropagation(), true);
      });
      const setWvState = (state) => {
        wvConnect.classList.remove('is-loading', 'is-success');
        wvConnect.disabled = false;
        if (wvLabel) wvLabel.textContent = 'Add & preview';
        wvStatus?.classList.add('hidden');
        if (wvDisplay) wvDisplay.hidden = true;
        if (wvDisplayLabel) wvDisplayLabel.hidden = true;
        if (state === 'loading') {
          wvConnect.classList.add('is-loading'); wvConnect.disabled = true;
          if (wvLabel) wvLabel.textContent = 'Loading preview…';
        } else if (state === 'success') {
          wvConnect.classList.add('is-success');
          if (wvLabel) wvLabel.textContent = 'Reload preview';
          wvStatus?.classList.remove('hidden');
          if (wvDisplay) wvDisplay.hidden = false;
          if (wvDisplayLabel) wvDisplayLabel.hidden = false;
        }
      };
      pcWvReset = () => {
        const c = pcEditIdx !== null ? pcCards[pcEditIdx] : null;
        if (wvUrl) wvUrl.value = (c && c.webviewUrl) || 'https://';
        setWvState(c && c.webviewConnected ? 'success' : 'idle');
        wvDisplay?.querySelectorAll('[data-wv-opt]').forEach((toggle) => {
          const enabled = c?.webviewOptions?.[toggle.dataset.wvOpt] ?? ['back', 'bottombar', 'inapp'].includes(toggle.dataset.wvOpt);
          toggle.classList.toggle('on', enabled);
        });
      };
      wvConnect.addEventListener('click', () => {
        const url = websiteUrl((wvUrl?.value || '').trim());
        const card = pcEditIdx !== null ? pcCards[pcEditIdx] : null;
        if (!url || !card) { showToast('Enter a website address starting with https://.', { variant: 'error' }); wvUrl?.focus(); return; }
        card.webviewUrl = url; card.webviewConnected = true; card.action = 'webview';
        setWvState('success');
        pcRenderPhone();
        openWebsitePreview(url, card.webviewOptions, undefined, pcWidget.closest('.app-page')?.dataset.page);
        markDirty();
      });
      wvUrl?.addEventListener('input', () => {
        if (pcEditIdx !== null && pcCards[pcEditIdx]) {
          pcCards[pcEditIdx].webviewConnected = false;
          pcCards[pcEditIdx].webviewUrl = wvUrl.value;
          pcRenderPhone();
        }
        setWvState('idle');
      });
      wvDisplay?.querySelectorAll('[data-wv-opt]').forEach((toggle) => toggle.addEventListener('click', () => {
        const card = pcEditIdx !== null ? pcCards[pcEditIdx] : null;
        if (!card) return;
        card.webviewOptions ||= {};
        card.webviewOptions[toggle.dataset.wvOpt] = toggle.classList.contains('on');
        pcRenderPhone();
        if (card.webviewConnected) openWebsitePreview(card.webviewUrl, card.webviewOptions, undefined, pcWidget.closest('.app-page')?.dataset.page);
      }));
    }

    // Section title: drives the phone eyebrow AND the widget's name in the left panel.
    // Not every instance offers this (e.g. More Offers keeps its name hardcoded), so no-op if absent.
    const pcTitleInput = gid('-section-title');
    const pcTitleToggle = gid('-section-title-toggle');
    function pcApplySectionTitle() {
      if (!pcTitleInput) return;
      const label = (pcTitleInput.value || '').trim();
      if (pcEyebrow) pcEyebrow.textContent = label;
      if (pcRowName) pcRowName.textContent = 'Promo Cards — ' + (label || 'Untitled');
      const drillTitle = pcDrill && pcDrill.querySelector('.cp-detail-title');
      if (drillTitle) drillTitle.textContent = 'Promo Cards — ' + (label || 'Untitled');
    }
    if (pcTitleInput) {
      pcTitleInput.addEventListener('input', () => { pcApplySectionTitle(); markDirty(); });
      bindMemberField(ctx, pcTitleInput, `promo:${pcWidget?.dataset.mlId || cfg.key}:heading`);
      memberRenderer(ctx, () => {
        if (pcEyebrow && pcTitleInput.isConnected) pcEyebrow.textContent = ctx.multiLanguage?.get(pcTitleInput.dataset.mlKey) ?? pcTitleInput.value;
      });
    }
    if (pcTitleToggle && pcEyebrow) {
      pcTitleToggle.addEventListener('click', () => {
        pcEyebrow.classList.toggle('hidden-slot', !pcTitleToggle.classList.contains('on'));
      });
    }

    // Card image upload
    const pcEditImageFile = gid('-edit-image-file');
    const pcEditImageZone = gid('-edit-image-zone');
    bindImageInput(pcEditImageFile, { slot: 'photo', showToast,
      source: () => pcCards[pcEditIdx]?.imgData || '',
      target: () => pcCarousel?.querySelector(`[data-pc-card="${pcCards[pcEditIdx]?.id}"] .pc-card-img`),
    });
    if (pcEditImageZone) {
      pcEditImageZone.addEventListener('click', () => pcEditImageFile.click());
      pcEditImageZone.addEventListener('dragover', (e) => { e.preventDefault(); pcEditImageZone.style.borderColor = 'var(--como)'; });
      pcEditImageZone.addEventListener('dragleave', () => { pcEditImageZone.style.borderColor = ''; });
      pcEditImageZone.addEventListener('drop', (e) => {
        e.preventDefault();
        pcEditImageZone.style.borderColor = '';
        const file = e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) pcHandleCardImage(file);
      });
    }
    if (pcEditImageFile) {
      pcEditImageFile.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) pcHandleCardImage(e.target.files[0]);
      });
    }
    function pcHandleCardImage(file) {
      const card = pcCards[pcEditIdx];
      if (!card) return;
      readImageFile(file, (dataUrl) => {
        if (!pcCards.includes(card)) return;
        card.imgData = dataUrl;
        card.img = null; // clear preset gradient class
        if (pcCards[pcEditIdx] === card) pcPaintImageState(dataUrl);
        pcRenderPhone();
        markDirty();
      }, { slot: 'photo', target: () => pcCarousel?.querySelector(`[data-pc-card="${card.id}"] .pc-card-img`) });
    }
    const pcEditImageRemove = gid('-edit-image-remove');
    if (pcEditImageRemove) {
      pcEditImageRemove.addEventListener('click', (e) => {
        e.stopPropagation();
        if (pcEditIdx === null) return;
        pcCards[pcEditIdx].imgData = null;
        pcCards[pcEditIdx].img = null;
        pcPaintImageState(null);
        pcEditImageFile.value = '';
        pcRenderPhone();
        markDirty();
      });
    }

    // Back from the card editor (fourth panel) → return to this widget's card list (third panel)
    const pcCardBack = gid('-card-back');
    if (pcCardBack) {
      pcCardBack.addEventListener('click', () => {
        pcEditIdx = null;
        window.__comoEditRules?.clearActiveL4();
        // In a hosted custom page the card and its list share L4.
        if (pcDrill?.closest('body.jf-full #l4-body')) openL4Panel(pcDrill);
        else closeL4Panel();
      });
    }

    const pcAddBtn = gid('-add-btn');
    if (pcAddBtn) {
      pcAddBtn.addEventListener('click', () => {
        pcCards.push({ id: pcNextId++, headline: '', desc: '', img: null, imgData: null, action: 'none', btnText: '', visible: true });
        pcRenderItemList();
        pcRenderPhone();
        pcUpdateCount();
        markDirty();
        pcOpenCardEdit(pcCards.length - 1);
      });
    }

    // Presentation radios (scoped to this instance's drill)
    const presentationMap = { display: 'pcDisplay', 'image-size': 'pcImage', 'cta-style': 'pcCta', corners: 'pcCorners' };
    if (pcDrill && pcWidget) {
      Object.keys(presentationMap).forEach(name => {
        pcDrill.querySelectorAll('[data-bind-radio="' + cfg.idp + '-' + name + '"]').forEach(r => {
          r.addEventListener('click', () => {
            pcWidget.dataset[presentationMap[name]] = r.dataset.value;
          });
        });
      });
      // Grid display → open the Google-Docs-style size picker to choose columns × rows
      const gridRadio = pcDrill.querySelector('[data-bind-radio="' + cfg.idp + '-display"][data-value="grid"]');
      if (gridRadio) {
        gridRadio.addEventListener('click', () => {
          openGridPicker(gridRadio, (cols, rows) => {
            pcWidget.style.setProperty('--pc-cols', cols);
            pcWidget.dataset.pcDisplay = 'grid';
            gridRadio.textContent = 'Grid ' + cols + '×' + rows;
            markDirty();
          });
        });
      }
    }

    pcApplySectionTitle();
    pcRenderPhone();
    pcRenderItemList();
    pcUpdateCount();
    document.addEventListener('como:edit-rules-changed', () => {
      if (!pcWidget?.isConnected) return;
      pcRenderPhone();
      pcRenderItemList();
    });
    memberRenderer(ctx, () => { if (pcWidget?.isConnected) pcRenderPhone(); });
    return { cards: pcCards, renderPhone: pcRenderPhone };
  }

  function escHtml(s) {
    const d = document.createElement('div');
    d.textContent = s;
    return d.innerHTML;
  }

  // Shared image-file reader for every uploader in the config panel
  function readImageFile(file, onLoad, options = {}) {
    return readImageUpload(file, onLoad, { ...options, showToast });
  }

  // Google-Docs-style size picker: hover a cell to highlight the top-left block, click to pick cols × rows
  function openGridPicker(anchor, onPick) {
    document.querySelectorAll('.grid-picker').forEach(p => p.remove());
    const MAXC = 5, MAXR = 5;
    const pop = document.createElement('div');
    pop.className = 'grid-picker';
    const grid = document.createElement('div');
    grid.className = 'grid-picker-grid';
    grid.style.gridTemplateColumns = 'repeat(' + MAXC + ', 16px)';
    const label = document.createElement('div');
    label.className = 'grid-picker-label';
    label.textContent = '1 × 1';
    const cells = [];
    for (let r = 0; r < MAXR; r++) {
      for (let c = 0; c < MAXC; c++) {
        const cell = document.createElement('div');
        cell.className = 'grid-picker-cell';
        cell.addEventListener('mouseenter', () => {
          cells.forEach(x => x.el.classList.toggle('on', x.c <= c && x.r <= r));
          label.textContent = (c + 1) + ' × ' + (r + 1);
        });
        cell.addEventListener('click', (e) => {
          e.stopPropagation();
          onPick(c + 1, r + 1);
          pop.remove();
        });
        cells.push({ el: cell, c, r });
        grid.appendChild(cell);
      }
    }
    pop.appendChild(grid);
    pop.appendChild(label);
    document.body.appendChild(pop);
    const rect = anchor.getBoundingClientRect();
    let left = window.scrollX + rect.left;
    if (rect.left + pop.offsetWidth > window.innerWidth - 8) {
      left = window.scrollX + window.innerWidth - pop.offsetWidth - 8;
    }
    pop.style.top = (window.scrollY + rect.bottom + 6) + 'px';
    pop.style.left = left + 'px';
    const close = (e) => {
      if (!pop.contains(e.target) && e.target !== anchor) {
        pop.remove();
        document.removeEventListener('mousedown', close);
      }
    };
    setTimeout(() => document.addEventListener('mousedown', close), 0);
  }

  const editFlow = new URLSearchParams(location.search).get('flow') === 'edit' || new URLSearchParams(location.search).get('existing') === '1';
  initPromoCards({
    key: 'promo-cards', idp: 'pc', drill: 'promo-cards', editDrill: 'pc-card-edit',
    seed: [
      { id: 0, headline: 'Black Angus Special', desc: '20% OFF Tonight — prime cut, chef-selected, served with truffle jus', img: 'beef', imgData: null, action: 'menu', btnText: 'View Menu →', visible: true },
      { id: 1, headline: 'Artisan Chocolate', desc: 'Free with $80 spend — dark 72% single-origin from our pastry chef', img: 'choc', imgData: null, action: 'rewards', btnText: 'Order Now →', visible: true },
      { id: 2, headline: 'Premium Sushi Night', desc: 'Omakase 12-course, reservations open this Friday', img: 'sushi', imgData: null, action: 'none', btnText: 'Reserve Table →', visible: true },
      ...(editFlow ? [{ id: 3, headline: 'Autumn Truffle', desc: 'Seasonal tasting menu — ended Nov 30', img: 'beef', imgData: null, action: 'menu', btnText: 'See Menu →', visible: true }] : []),
    ]
  });

  initPromoCards({
    key: 'promo-cards-2', idp: 'pc2', drill: 'promo-cards-2', editDrill: 'pc2-card-edit',
    seed: [
      { id: 0, headline: 'Midweek Set Lunch', desc: 'Two courses for $29, Tuesday to Thursday', img: 'beef', imgData: null, action: 'menu', btnText: 'See the set →', visible: true },
      { id: 1, headline: 'Bring a Friend', desc: 'Refer a friend and you both get 200 points', img: 'choc', imgData: null, action: 'rewards', btnText: 'Invite now →', visible: true },
    ]
  });
  renumberPromoWidgetLabels();

  // ====================================================================
  // + ADD WIDGET — dropdown to append new Promo Cards / Text Divider widgets.
  // Each added widget gets a config row (drag-reorderable + deletable) and a
  // live phone element, reusing the same wiring as the built-in widgets.
  // ====================================================================
  let dynWidgetSeq = 3;
  const cpHomeEl = document.getElementById('cp-home');
  const homePageEl = document.querySelector('.app-page[data-page="home"]');
  const addWidgetBtn = document.getElementById('add-widget-btn');
  const addWidgetMenu = document.getElementById('add-widget-menu');
  const addWidgetWrap = addWidgetBtn ? addWidgetBtn.closest('.cp-add-widget-wrap') : null;
  const widgetsListBody = addWidgetWrap ? addWidgetWrap.parentElement : null;

  // Dynamic widget names follow their live position in the list, not the
  // monotonic dynWidgetSeq. Runs on any add/remove/reorder inside the list.
  const DYN_TYPES = [
    { prefix: 'text-divider-', label: 'Text Divider' },
    { prefix: 'image-banner-', label: 'Image Banner' },
  ];
  function renumberDynamicWidgets() {
    if (!widgetsListBody) return;
    const counters = new Map(DYN_TYPES.map((t) => [t.prefix, 0]));
    widgetsListBody.querySelectorAll('.cp-widget-row[data-dynamic="1"]').forEach((row) => {
      const key = row.querySelector('[data-widget-toggle]')?.dataset.widgetToggle || '';
      const type = DYN_TYPES.find((t) => key.startsWith(t.prefix));
      if (!type) return;
      const next = counters.get(type.prefix) + 1;
      counters.set(type.prefix, next);
      const newName = type.label + ' ' + next;
      const nameEl = row.querySelector('.w-name');
      if (nameEl && nameEl.textContent !== newName) nameEl.textContent = newName;
      const drillKey = nameEl?.dataset.drill;
      if (drillKey) {
        const drillTitle = document.querySelector('.cp-detail[data-detail="' + drillKey + '"] .cp-detail-title');
        if (drillTitle && drillTitle.textContent !== newName) drillTitle.textContent = newName;
      }
    });
  }
  if (widgetsListBody) {
    new MutationObserver(() => { renumberDynamicWidgets(); renumberPromoWidgetLabels(); }).observe(widgetsListBody, { childList: true });
  }

  function wireDrillNode(node) {
    node.querySelectorAll('.cp-head-row').forEach(h => {
      h.addEventListener('click', () => h.parentElement.classList.toggle('open'));
    });
    node.querySelectorAll('.cp-radio-group').forEach(wireRadioGroup);
    node.querySelectorAll('.toggle').forEach(t => wireToggle(t));
  }

  // Build a config-panel widget row (handle + name + on/off toggle + edit + delete).
  function buildWidgetRow(name, key, drill, bindSel, onDelete) {
    const row = document.createElement('div');
    row.className = 'cp-widget-row on';
    row.dataset.dynamic = '1';
    row.innerHTML =
      '<span class="handle">⠿</span>'
      + '<span class="w-name" data-drill="' + drill + '">' + escHtml(name) + '</span>'
      + '<span class="toggle on" data-bind="' + bindSel + '" data-widget-toggle="' + key + '" title="Show on Home"></span>'
      + '<button class="w-edit-icon" type="button" title="Edit section" aria-label="Edit section"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 3l4.5 4.5-10 10H2.5v-4.5l10-10z"/><path d="M11 4.5l4.5 4.5"/></svg></button>'
      + '<button class="w-edit-icon w-del" title="Remove section"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h12M8 6V4h4v2M6 6v10a1 1 0 001 1h6a1 1 0 001-1V6"/></svg></button>';
    const toggle = row.querySelector('.toggle');
    wireToggle(toggle);
    row.querySelector('.w-del').addEventListener('click', (e) => {
      e.stopPropagation();
      onDelete();
      row.remove();
      updateHomeEmptyState();
      markDirty();
    });
    // Insert new rows above the "Click + / ✏" hint so the hint stays anchored
    // right before the "Add widget" button and doesn't split the widget list.
    const hintInline = widgetsListBody.querySelector('.cp-hint-inline');
    widgetsListBody.insertBefore(row, hintInline || addWidgetWrap);
    return row;
  }

  function promoDrillMarkup(idp, key, drill, editDrill, title, withHeading) {
    return ''
      + '<div class="cp-detail" data-detail="' + drill + '">'
      +   '<div class="cp-detail-header"><button class="cp-back">‹</button><div class="cp-detail-title">' + escHtml(title) + '</div></div>'
      +   (withHeading ? '<div class="cp-section open"><div class="cp-head-row">Heading <span class="chev">›</span></div><div class="cp-body"><div class="cp-field"><label>Section heading</label><input class="cp-input-text pc-rw-heading-input" placeholder="e.g. More from us" /></div></div></div>' : '')
      +   '<div class="cp-section open"><div class="cp-head-row">Your cards <span class="pc-count">1</span> <span class="chev">›</span></div>'
      +     '<div class="cp-body"><div class="pc-items-list" id="' + idp + '-items-list"></div><button class="pc-add-btn" id="' + idp + '-add-btn">+ Add card</button></div></div>'
      +   '<div class="cp-section open"><div class="cp-head-row">Presentation <span class="chev">›</span></div><div class="cp-body">'
      +     '<div class="cp-field"><label>Display</label><div class="cp-radio-group">'
      +       '<div class="cp-radio active" data-bind-radio="' + idp + '-display" data-value="carousel">Carousel</div>'
      +       '<div class="cp-radio" data-bind-radio="' + idp + '-display" data-value="stack">Stack</div>'
      +       '<div class="cp-radio" data-bind-radio="' + idp + '-display" data-value="grid">Grid</div></div></div>'
      +     '<div class="cp-field"><label>Image</label><div class="cp-radio-group">'
      +       '<div class="cp-radio active" data-bind-radio="' + idp + '-image-size" data-value="cover">Cover</div>'
      +       '<div class="cp-radio" data-bind-radio="' + idp + '-image-size" data-value="beside">Beside</div>'
      +       '<div class="cp-radio" data-bind-radio="' + idp + '-image-size" data-value="behind">Behind</div></div></div>'
      +     '<div class="cp-field"><label>Button</label><div class="cp-radio-group">'
      +       '<div class="cp-radio active" data-bind-radio="' + idp + '-cta-style" data-value="filled">Filled</div>'
      +       '<div class="cp-radio" data-bind-radio="' + idp + '-cta-style" data-value="outline">Outline</div>'
      +       '<div class="cp-radio" data-bind-radio="' + idp + '-cta-style" data-value="link">Link</div>'
      +       '<div class="cp-radio" data-bind-radio="' + idp + '-cta-style" data-value="none">None</div></div></div>'
      +     '<div class="cp-field"><label>Card style</label><div class="cp-radio-group">'
      +       '<div class="cp-radio" data-bind-radio="' + idp + '-corners" data-value="sharp">Sharp</div>'
      +       '<div class="cp-radio active" data-bind-radio="' + idp + '-corners" data-value="rounded">Rounded</div></div></div>'
      +   '</div></div>'
      + '</div>'
      + '<div class="cp-detail" data-detail="' + editDrill + '">'
      +   '<div class="cp-detail-header"><button class="cp-back" id="' + idp + '-card-back">‹</button><div class="cp-detail-title" id="' + idp + '-card-edit-title">Edit Card</div></div>'
      +   '<div class="cp-section open"><div class="cp-body">'
      +     '<div class="cp-field"><label>Headline</label><input class="cp-input-text" id="' + idp + '-edit-headline" placeholder="e.g. 20% OFF Tonight" /></div>'
      +     '<div class="cp-field"><label>Description</label><textarea class="cp-input-text cp-textarea" id="' + idp + '-edit-desc" rows="2" placeholder="Short promo text"></textarea></div>'
      +     '<div class="cp-field"><label>Image</label>'
      +       '<div class="pc-edit-image-zone" id="' + idp + '-edit-image-zone">'
      +         '<img class="pc-edit-image-preview" id="' + idp + '-edit-image-preview" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==" alt="" style="display:none;" />'
      +         '<div class="pc-edit-image-empty" id="' + idp + '-edit-image-empty"><div class="pc-upload-prompt"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg><span>Drop image or click</span></div><div class="pc-upload-hint">jpg · png · webp · max 5 MB</div></div>'
      +       '</div>'
      +       '<input type="file" id="' + idp + '-edit-image-file" accept="image/png,image/jpeg,image/jpg,image/webp" style="display:none;" />'
      +       '<button class="pc-edit-image-remove" id="' + idp + '-edit-image-remove" style="display:none;">✕ Remove image</button>'
      +     '</div>'
      +     '<div class="cp-field"><label>Tap action</label><select class="cp-select" id="' + idp + '-edit-action"><option value="none">None</option><option value="home">Go to: Home</option><option value="rewards">Go to: Rewards</option><option value="locations">Go to: Locations</option><option value="menu">Go to: Menu</option><option value="more">Go to: More</option><option value="webview">Open web link</option></select></div>'
      +     '<div class="cp-field"><label>Button text</label><input class="cp-input-text" id="' + idp + '-edit-btn-text" placeholder="e.g. View Menu →" /></div>'
      +     '<div class="cp-field pc-webview-cfg" id="' + idp + '-webview-cfg" hidden>'
      +       '<label>Web link address</label>'
      +       '<div class="ms-input-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 13a5 5 0 007.5.5l3-3a5 5 0 00-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 00-7.5-.5l-3 3a5 5 0 007 7l1.7-1.7"/></svg><input class="ms-input" type="url" id="' + idp + '-webview-url" value="https://" /></div>'
      +       '<button class="ms-btn" type="button" id="' + idp + '-webview-connect"><svg class="ms-btn-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/></svg><span class="ms-btn-spinner" aria-hidden="true"></span><span class="ms-btn-label">Add &amp; preview</span></button>'
      +       '<div class="ms-status hidden" id="' + idp + '-webview-status"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 12.2l2.5 2.5 4.5-5"/></svg> Looks good — page reachable and secure (https).</div>'
      +       '<div class="ms-section-label" id="' + idp + '-webview-display-label" hidden>Display options</div>'
      +       '<div class="ms-toggle-card" id="' + idp + '-webview-display" hidden>'
      +         '<div class="ms-toggle-row"><div class="ms-toggle-text"><div class="ms-toggle-name">Show back button</div></div><span class="toggle on" data-wv-opt="back"></span></div>'
      +         '<div class="ms-toggle-row"><div class="ms-toggle-text"><div class="ms-toggle-name">Show app bottom bar</div></div><span class="toggle on" data-wv-opt="bottombar"></span></div>'
      +         '<div class="ms-toggle-row"><div class="ms-toggle-text"><div class="ms-toggle-name">Open external links in-app</div></div><span class="toggle on" data-wv-opt="inapp"></span></div>'
      +         '<div class="ms-toggle-row"><div class="ms-toggle-text"><div class="ms-toggle-name">Hide the site\'s own header</div></div><span class="toggle" data-wv-opt="hideheader"></span></div>'
      +         '<div class="ms-toggle-row"><div class="ms-toggle-text"><div class="ms-toggle-name">Members only</div></div><span class="toggle" data-wv-opt="membersonly"></span></div>'
      +       '</div>'
      +     '</div>'
      +   '</div></div>'
      + '</div>';
  }

  function createPromoInstance(opts = {}) {
    const onRewards = opts.surface === 'rewards' || !!opts.stage;
    const n = dynWidgetSeq++;
    const idp = 'pc' + n;
    const key = 'promo-cards-' + n;
    const drill = 'promo-cards-' + n;
    const editDrill = idp + '-card-edit';
    const title = onRewards ? 'Featured promotions' : 'Featured promotions ' + n;
    const pageEl = opts.stage || (onRewards ? document.getElementById('rewards-stage') : homePageEl);
    const configEl = opts.config || (onRewards ? document.getElementById('cp-rewards') : cpHomeEl);

    // Phone widget element (Rewards keeps a section heading above the carousel)
    const widget = document.createElement('div');
    widget.className = 'promo-cards-widget';
    widget.dataset.widget = key;
    widget.dataset.mlId = opts.saved?.mlId || crypto.randomUUID();
    widget.dataset.pcDisplay = 'carousel';
    widget.dataset.pcImage = 'cover';
    widget.dataset.pcCta = 'filled';
    widget.dataset.pcCorners = 'rounded';
    widget.innerHTML = (onRewards ? '<div class="rw-block-h pc-rw-heading" style="display:none;"></div>' : '')
      + '<div class="pc-carousel-wrap" id="' + idp + '-carousel-wrap"></div><div class="pc-dots" id="' + idp + '-dots"></div>';
    pageEl.appendChild(widget);

    // Drills
    const holder = document.createElement('div');
    holder.innerHTML = promoDrillMarkup(idp, key, drill, editDrill, title, onRewards);
    const nodes = Array.from(holder.children);
    nodes.forEach(node => { configEl.appendChild(node); wireDrillNode(node); });
    const mainDrill = configEl.querySelector('[data-detail="' + drill + '"]');
    if (onRewards) mainDrill.dataset.l3 = 'true';
    mainDrill.querySelector('.cp-back').addEventListener('click', () => (onRewards ? closeL3Panel() : closeDrill('cp-home')));

    // Rewards-only section heading drives the phone heading above the carousel.
    if (onRewards) {
      const headingInput = mainDrill.querySelector('.pc-rw-heading-input');
      const headingEl = widget.querySelector('.pc-rw-heading');
      const applyHeading = () => {
        const v = (headingInput?.value || '').trim();
        if (headingEl) { headingEl.textContent = v; headingEl.style.display = v ? '' : 'none'; }
      };
      headingInput?.addEventListener('input', () => { applyHeading(); markDirty(); });
      bindMemberField(ctx, headingInput, `promo:${widget.dataset.mlId}:heading`, opts.saved?.heading || '');
      memberRenderer(ctx, () => {
        if (!widget.isConnected || !headingEl) return;
        const value = ctx.multiLanguage?.get(headingInput.dataset.mlKey) ?? headingInput.value;
        headingEl.textContent = value;
        headingEl.style.display = value.trim() ? '' : 'none';
      });
      applyHeading();
    }

    const onDelete = () => {
      if (!opts.list?.closest('body.jf-full #l3-body > .pg-editor.show')) closeL3Panel();
      widget.remove();
      // Search the whole document (the card editor drill may have been moved into the third/fourth panel)
      document.querySelectorAll('[data-detail="' + drill + '"], [data-detail="' + editDrill + '"]').forEach(d => d.remove());
      if (onRewards) window.layoutRewardsStage?.();
    };

    // Config row
    const row = onRewards ? buildRewardsPromoRow(title, key, drill, onDelete, opts.list) : null;
    if (row) row.dataset.widgetKey = key;
    if (!onRewards) buildWidgetRow(title, key, drill, '.promo-cards-widget[data-widget=\'' + key + '\']', onDelete);

    // Behaviour
    const instance = initPromoCards({
      key, idp, drill, editDrill,
      seed: opts.saved?.cards || [{ id: 0, headline: 'New promo', desc: 'Describe this offer', img: 'beef', imgData: null, action: 'none', btnText: 'Learn more →', visible: true }]
    });
    if (opts.saved) {
      Object.assign(widget.dataset, opts.saved.presentation || {});
      widget.style.cssText = opts.saved.style || '';
      const heading = mainDrill.querySelector('.pc-rw-heading-input');
      if (heading) { heading.value = opts.saved.heading || ''; heading.dispatchEvent(new Event('input', { bubbles: true })); }
    }

    if (onRewards) {
      window.layoutRewardsStage?.();
      if (!opts.restoring) openL3Panel(mainDrill);
    } else {
      reorderPhoneWidgets();
      updateHomeEmptyState();
      openDrill('cp-home', drill);
    }
    markDirty();
    return { key, row, element: widget, capture: () => ({ type: 'promo', mlId: widget.dataset.mlId, cards: instance.cards, heading: ctx.multiLanguage?.raw(`promo:${widget.dataset.mlId}:heading`, 'en') ?? mainDrill.querySelector('.pc-rw-heading-input')?.value ?? '', presentation: { pcDisplay: widget.dataset.pcDisplay, pcImage: widget.dataset.pcImage, pcCta: widget.dataset.pcCta, pcCorners: widget.dataset.pcCorners }, style: widget.style.cssText }) };
  }
  // Rewards Add Widget → same rich promo widget as Home, plus the Heading field.
  window.createRewardsPromoInstance = () => createPromoInstance({ surface: 'rewards' });

  function buildRewardsPromoRow(name, key, drill, onDelete, targetList) {
    const list = targetList || document.getElementById('rw-widget-list');
    if (!list) return null;
    const row = document.createElement('div');
    row.className = 'cp-widget-row on rw-row-block';
    row.dataset.rwBlock = key;
    row.dataset.rwBlockType = 'promo';
    row.dataset.dynamic = '1';
    row.innerHTML = '<div class="rw-row-head">'
      + '<span class="handle">⠿</span>'
      + '<span class="w-name" data-drill="' + drill + '">' + escHtml(name) + '</span>'
      + '<button class="w-del-icon" title="Remove section"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 6h12M8 6V4h4v2M6 6v10a1 1 0 001 1h6a1 1 0 001-1V6"/></svg></button>'
      + '</div>';
    row.querySelector('.w-del-icon').addEventListener('click', (e) => {
      e.stopPropagation();
      onDelete();
      row.remove();
      markDirty();
    });
    list.appendChild(row);
    return row;
  }

  // One featured promotions section keeps the plain name; several are numbered
  // so the list, breadcrumb and panel title always agree after an add or remove.
  function renumberPromoWidgetLabels() {
    const rows = [...document.querySelectorAll('#cp-home-widgets .cp-widget-row')]
      // The online-ordering card keeps its own name; only regular promo rows are numbered.
      .filter((row) => { const key = row.querySelector('[data-widget-toggle]')?.dataset.widgetToggle; return key?.startsWith('promo-') && key !== 'promo-webview'; });
    rows.forEach((row, index) => {
      const label = row.querySelector('.w-name');
      if (!label) return;
      const text = rows.length === 1 ? 'Featured promotions' : `Featured promotions ${index + 1}`;
      label.textContent = text;
      const drillTitle = document.querySelector(`.cp-detail[data-detail="${label.dataset.drill}"] .cp-detail-title`);
      if (drillTitle) drillTitle.textContent = text;
    });
  }

  function positionWebviewPromoRow() {
      const row = document.querySelector('#cp-home-widgets [data-widget-toggle="promo-webview"]')?.closest('.cp-widget-row');
      const profileRow = document.querySelector('#cp-home-widgets [data-widget-toggle="profile"]')?.closest('.cp-widget-row');
      if (row && profileRow && row.previousElementSibling !== profileRow) profileRow.parentElement.insertBefore(row, profileRow.nextSibling);
      renumberPromoWidgetLabels();
  }
  window.positionWebviewPromo = positionWebviewPromoRow;

  function ensureWebviewPromoInstance(options = {}) {
    const dirty = options.dirty !== false;
    if (document.querySelector('[data-widget-toggle="promo-webview"]')) {
      positionWebviewPromoRow();
      reorderPhoneWidgets();
      return;
    }
    const idp = 'pcw';
    const key = 'promo-webview';
    const drill = 'promo-webview';
    const editDrill = 'pcw-card-edit';
    const title = 'Order online card';

    const widget = document.createElement('div');
    widget.className = 'promo-cards-widget';
    widget.dataset.widget = key;
    widget.dataset.pcDisplay = 'carousel';
    widget.dataset.pcImage = 'behind';
    widget.dataset.pcCta = 'filled';
    widget.dataset.pcCorners = 'rounded';
    widget.innerHTML = '<div class="pc-carousel-wrap" id="pcw-carousel-wrap"></div><div class="pc-dots" id="pcw-dots"></div>';
    homePageEl.appendChild(widget);

    const holder = document.createElement('div');
    holder.innerHTML = promoDrillMarkup(idp, key, drill, editDrill, title);
    Array.from(holder.children).forEach(node => { cpHomeEl.appendChild(node); wireDrillNode(node); });
    const mainDrill = cpHomeEl.querySelector('[data-detail="' + drill + '"]');
    mainDrill.querySelector('.cp-back').addEventListener('click', () => closeDrill('cp-home'));

    const row = buildWidgetRow(title, key, drill, '.promo-cards-widget[data-widget=\'' + key + '\']', () => {
      closeL3Panel();
      widget.remove();
      document.querySelectorAll('[data-detail="' + drill + '"], [data-detail="' + editDrill + '"]').forEach(d => d.remove());
    });
    positionWebviewPromoRow();

    initPromoCards({
      key, idp, drill, editDrill,
      seed: [{ id: 0, headline: 'Order online', desc: 'Delivery or pickup — earn points on every order', img: 'delivery', imgData: options.imgData || null, action: 'webview', btnText: 'Order now →', visible: true }]
    });
    reorderPhoneWidgets();
    requestAnimationFrame(() => {
      positionWebviewPromoRow();
      reorderPhoneWidgets();
    });
    updateHomeEmptyState();
    if (dirty) markDirty();
  }
  window.ensureWebviewPromoInstance = ensureWebviewPromoInstance;

  document.addEventListener('como:ordering-mode', (event) => {
    if (event.detail?.mode !== 'webview') return;
    ensureWebviewPromoInstance();
  });

  function createTextDivider(opts = {}) {
    const n = dynWidgetSeq++;
    const key = 'text-divider-' + n;
    const drill = 'divider-' + n;
    const label = 'New Section';
    const mlId = opts.saved?.mlId || crypto.randomUUID();

    // Phone element
    const el = document.createElement('div');
    el.className = 'text-divider align-center';
    el.dataset.widget = key;
    el.innerHTML = '<span>' + escHtml(label) + '</span>';
    (opts.stage || homePageEl).appendChild(el);

    // Drill
    const holder = document.createElement('div');
    holder.innerHTML = ''
      + '<div class="cp-detail" data-detail="' + drill + '">'
      +   '<div class="cp-detail-header"><button class="cp-back">‹</button><div class="cp-detail-title">Text Divider</div></div>'
      +   '<div class="cp-section open"><div class="cp-head-row">Divider <span class="chev">›</span></div><div class="cp-body">'
      +     '<div class="cp-field"><label>Label</label><input class="cp-input-text dv-label" value="' + label + '" /></div>'
      +     '<div class="cp-field"><label>Alignment</label><div class="cp-radio-group">'
      +       '<div class="cp-radio active" data-dv-align="center">Center</div>'
      +       '<div class="cp-radio" data-dv-align="left">Left</div>'
      +       '<div class="cp-radio" data-dv-align="right">Right</div></div></div>'
      +     '<div class="cp-toggle-row"><span class="lbl">Show lines</span><span class="toggle on dv-lines"></span></div>'
      +   '</div></div>'
      + '</div>';
    const drillNode = holder.firstElementChild;
    drillNode.dataset.l3 = 'true';
    (opts.config || cpHomeEl).appendChild(drillNode);
    drillNode.querySelectorAll('.cp-head-row').forEach(h => h.addEventListener('click', () => h.parentElement.classList.toggle('open')));
    drillNode.querySelector('.cp-back').addEventListener('click', () => closeL3Panel());
    // Label edit
    drillNode.querySelector('.dv-label').addEventListener('input', (e) => {
      el.querySelector('span').textContent = e.target.value;
      markDirty();
    });
    // Alignment
    drillNode.querySelectorAll('[data-dv-align]').forEach(r => {
      r.addEventListener('click', () => {
        drillNode.querySelectorAll('[data-dv-align]').forEach(x => x.classList.remove('active'));
        r.classList.add('active');
        el.classList.remove('align-left', 'align-center', 'align-right');
        el.classList.add('align-' + r.dataset.dvAlign);
        markDirty();
      });
    });
    // Show-lines toggle
    const linesToggle = drillNode.querySelector('.dv-lines');
    linesToggle.addEventListener('click', () => {
      linesToggle.classList.toggle('on');
      el.classList.toggle('no-line', !linesToggle.classList.contains('on'));
      markDirty();
    });

    // Config row
    const remove = () => {
      el.remove();
      drillNode.remove();
    };
    const row = opts.list
      ? buildRewardsPromoRow('Text Divider', key, drill, remove, opts.list)
      : buildWidgetRow('Text Divider', key, drill, '.text-divider[data-widget=\'' + key + '\']', remove);
    if (row) row.dataset.widgetKey = key;
    if (opts.saved) {
      drillNode.querySelector('.dv-label').value = opts.saved.label;
      drillNode.querySelector('.dv-label').dispatchEvent(new Event('input', { bubbles: true }));
      drillNode.querySelector(`[data-dv-align="${opts.saved.align || 'center'}"]`)?.click();
      if (opts.saved.lines === false) linesToggle.click();
    }
    const labelInput = drillNode.querySelector('.dv-label');
    bindMemberField(ctx, labelInput, `divider:${mlId}:label`);
    memberRenderer(ctx, () => { if (el.isConnected) el.querySelector('span').textContent = ctx.multiLanguage?.get(labelInput.dataset.mlKey) ?? labelInput.value; });

    reorderPhoneWidgets();
    updateHomeEmptyState();
    markDirty();
    if (!opts.restoring) openL3Panel(drillNode);
    return { key, row, element: el, capture: () => ({ type: 'divider', mlId, label: ctx.multiLanguage?.raw(labelInput.dataset.mlKey, 'en') ?? labelInput.value, align: drillNode.querySelector('[data-dv-align].active')?.dataset.dvAlign, lines: linesToggle.classList.contains('on') }) };
  }

  if (addWidgetBtn && addWidgetMenu) {
    addWidgetBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      addWidgetMenu.classList.toggle('open');
    });
    document.addEventListener('click', () => addWidgetMenu.classList.remove('open'));
    addWidgetMenu.addEventListener('click', (e) => e.stopPropagation());
    addWidgetMenu.querySelectorAll('button[data-add]').forEach(b => {
      b.addEventListener('click', () => {
        addWidgetMenu.classList.remove('open');
        if (b.dataset.add === 'promo') createPromoInstance();
        else if (b.dataset.add === 'divider') createTextDivider();
        else if (b.dataset.add === 'image') createImageBanner();
      });
    });
  }

  /**
   * Image banner — ported from the Rewards block palette so Home and Rewards
   * compose from the same generic building blocks. Menu Categories left this
   * menu when it became a first-class gated ordering widget alongside its three
   * siblings; the palette is now purely generic content.
   */
  function createImageBanner(opts = {}) {
    const n = dynWidgetSeq++;
    const key = 'image-banner-' + n;
    const drill = 'imgbanner-' + n;
    const mlId = opts.saved?.mlId || crypto.randomUUID();

    const el = document.createElement('div');
    el.className = 'hb-banner';
    el.dataset.widget = key;
    el.dataset.hbLayout = 'wide';
    el.innerHTML = '<div class="hb-img is-empty"></div><div class="hb-cap"><div class="hb-h"></div><button class="hb-cta" hidden></button></div>';
    (opts.stage || homePageEl).appendChild(el);

    const holder = document.createElement('div');
    holder.innerHTML = ''
      + '<div class="cp-detail" data-detail="' + drill + '">'
      +   '<div class="cp-detail-header"><button class="cp-back">‹</button><div class="cp-detail-title">Image Banner</div></div>'
      +   '<div class="cp-section open"><div class="cp-head-row">Banner <span class="chev">›</span></div><div class="cp-body">'
      +     '<div class="cp-field"><label>Image</label>'
      +       '<div class="pc-edit-image-zone hb-zone">'
      +         '<img class="pc-edit-image-preview hb-preview" style="display:none;" alt="" />'
      +         '<div class="pc-edit-image-empty hb-empty"><div class="pc-upload-prompt">'
      +           '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>'
      +           '<span>Drop image or click</span><small>jpg · png · webp · max 5 MB</small>'
      +         '</div></div>'
      +         '<input type="file" accept="image/*" class="hb-file" hidden />'
      +       '</div></div>'
      +     '<div class="cp-field"><label>Layout</label><div class="cp-radio-group">'
      +       '<div class="cp-radio active" data-hb-layout="wide">Wide</div>'
      +       '<div class="cp-radio" data-hb-layout="tall">Tall</div>'
      +       '<div class="cp-radio" data-hb-layout="cover">Cover</div>'
      +     '</div></div>'
      +     '<div class="cp-field"><label>Headline</label><input class="cp-input-text hb-head" placeholder="Leave empty to hide the caption" /></div>'
      +     '<div class="cp-field"><label>Tap action</label><select class="cp-select hb-action"><option value="none">None</option><option value="order">Go to: Order</option><option value="home">Go to: Home</option><option value="account">Go to: My Account</option><option value="rewards">Go to: Loyalty Rewards</option><option value="menu">Go to: Menu</option><option value="locations">Go to: Locations</option><option value="more">Go to: More</option><option value="gifts">Go to: My Gifts</option><option value="point-shop">Go to: Point Shop</option><option value="referral">Go to: Refer a Friend</option><option value="story">Go to: Our Story</option><option value="contact">Go to: Contact Us</option><option value="about">Go to: About Us</option><option value="share-credit">Go to: Share Credit</option><option value="inbox">Open Notifications</option><option value="webview">Open web link</option></select></div>'
      +     '<div class="cp-field hb-btn-field"><label>Button text</label><input class="cp-input-text hb-btn" placeholder="Leave empty to hide the button" /></div>'
      +     '<div class="cp-field pc-webview-cfg hb-webview-cfg" hidden>'
      +       '<label>Web link address</label>'
      +       '<div class="ms-input-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 13a5 5 0 007.5.5l3-3a5 5 0 00-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 00-7.5-.5l-3 3a5 5 0 007 7l1.7-1.7"/></svg><input class="ms-input hb-webview-url" type="url" value="https://" /></div>'
      +       '<button class="ms-btn hb-webview-connect" type="button"><svg class="ms-btn-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/></svg><span class="ms-btn-spinner" aria-hidden="true"></span><span class="ms-btn-label">Add &amp; preview</span></button>'
      +       '<div class="ms-status hidden hb-webview-status"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 12.2l2.5 2.5 4.5-5"/></svg> Looks good — page reachable and secure (https).</div>'
      +       '<div class="ms-section-label hb-display-label" hidden>Display options</div>'
      +       '<div class="ms-toggle-card hb-display" hidden>'
      +         '<div class="ms-toggle-row"><div class="ms-toggle-text"><div class="ms-toggle-name">Show back button</div></div><span class="toggle on" data-wv-opt="back"></span></div>'
      +         '<div class="ms-toggle-row"><div class="ms-toggle-text"><div class="ms-toggle-name">Show site URL <button class="ms-info" type="button" data-tip="Shows the website address bar above the page so members can see where they are.">i</button></div></div><span class="toggle on" data-wv-opt="showurl"></span></div>'
      +         '<div class="ms-toggle-row"><div class="ms-toggle-text"><div class="ms-toggle-name">Show app bottom bar</div></div><span class="toggle on" data-wv-opt="bottombar"></span></div>'
      +         '<div class="ms-toggle-row"><div class="ms-toggle-text"><div class="ms-toggle-name">Open external links in-app <button class="ms-info" type="button" data-tip="Links inside the page open in the app\'s browser instead of bouncing members out to Safari or Chrome.">i</button></div></div><span class="toggle on" data-wv-opt="inapp"></span></div>'
      +         '<div class="ms-toggle-row"><div class="ms-toggle-text"><div class="ms-toggle-name">Members only <button class="ms-info" type="button" data-tip="Guests see a sign-in prompt instead of the page. Useful for member-only pricing.">i</button></div></div><span class="toggle" data-wv-opt="membersonly"></span></div>'
      +       '</div>'
      +       '<button class="ms-help" type="button" data-hb-help><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.4"/><path d="M14.4 9.6L18 6M9.6 14.4L6 18M14.4 14.4L18 18M9.6 9.6L6 6"/></svg> Need help? Visit the Help Center</button>'
      +     '</div>'
      +   '</div></div>'
      + '</div>';
    const drillNode = holder.firstElementChild;
    drillNode.dataset.l3 = 'true';
    (opts.config || cpHomeEl).appendChild(drillNode);
    drillNode.querySelectorAll('.cp-head-row').forEach(h => h.addEventListener('click', () => h.parentElement.classList.toggle('open')));
    drillNode.querySelector('.cp-back').addEventListener('click', () => closeL3Panel());

    const zone = drillNode.querySelector('.hb-zone');
    const file = drillNode.querySelector('.hb-file');
    const preview = drillNode.querySelector('.hb-preview');
    const empty = drillNode.querySelector('.hb-empty');
    const bannerImg = el.querySelector('.hb-img');
    const applyBannerImage = data => {
      if (!el.isConnected) return;
      preview.src = data;
      preview.style.display = '';
      empty.style.display = 'none';
      bannerImg.style.backgroundImage = 'url(' + data + ')';
      bannerImg.classList.remove('is-empty');
      decorateImage(bannerImg, { slot: 'banner', showToast, apply: applyBannerImage });
      syncImageInput(file);
      markDirty();
    };
    bindImageInput(file, { slot: 'banner', showToast, target: () => bannerImg,
      source: () => /url\(["']?(.*?)["']?\)/.exec(bannerImg.style.backgroundImage)?.[1] || '' });
    const bannerCta = el.querySelector('.hb-cta');
    let bannerAction = 'none';
    const bannerWvCfg = drillNode.querySelector('.hb-webview-cfg');
    const bannerWvUrl = drillNode.querySelector('.hb-webview-url');
    const bannerWvConnect = drillNode.querySelector('.hb-webview-connect');
    const bannerWvStatus = drillNode.querySelector('.hb-webview-status');
    const bannerWvLabel = bannerWvConnect?.querySelector('.ms-btn-label');
    const bannerWvDisplay = drillNode.querySelector('.hb-display');
    const bannerWvDisplayLabel = drillNode.querySelector('.hb-display-label');
    const bannerOptions = { back: true, showurl: true, bottombar: true, inapp: true, membersonly: false };
    zone.addEventListener('click', () => file.click());
    file.addEventListener('change', () => {
      const chosen = file.files && file.files[0];
      if (!chosen) return;
      readImageFile(chosen, applyBannerImage, { slot: 'banner', target: () => bannerImg });
    });
    zone.addEventListener('dragover', event => event.preventDefault());
    zone.addEventListener('drop', event => {
      event.preventDefault();
      const chosen = event.dataTransfer.files?.[0];
      if (chosen) readImageFile(chosen, applyBannerImage, { slot: 'banner', target: () => bannerImg });
    });

    // "Leave empty to hide" — the Rewards convention, so an unfilled field
    // removes the element instead of rendering a blank strip.
    drillNode.querySelector('.hb-head').addEventListener('input', (e) => {
      el.querySelector('.hb-h').textContent = e.target.value;
      el.querySelector('.hb-h').hidden = !e.target.value.trim();
      markDirty();
    });
    drillNode.querySelector('.hb-btn').addEventListener('input', (e) => {
      bannerCta.textContent = e.target.value;
      bannerCta.hidden = !e.target.value.trim();
      markDirty();
    });
    // Tap action — same targets as promo cards.
    const bannerBtnField = drillNode.querySelector('.hb-btn-field');
    const syncActionDependentFields = () => {
      if (bannerBtnField) bannerBtnField.hidden = bannerAction === 'none';
      if (bannerWvCfg) bannerWvCfg.hidden = bannerAction !== 'webview';
    };
    drillNode.querySelector('.hb-action').addEventListener('change', (e) => {
      bannerAction = e.target.value;
      delete el.dataset.previewPage; delete el.dataset.previewUrl;
      if (bannerAction === 'webview') el.dataset.previewUrl = bannerWvUrl.value;
      else if (bannerAction !== 'none') el.dataset.previewPage = bannerAction;
      el.classList.toggle('hb-tappable', bannerAction !== 'none');
      syncActionDependentFields();
      markDirty();
    });
    syncActionDependentFields();
    bannerWvConnect?.addEventListener('click', () => {
      const url = websiteUrl((bannerWvUrl?.value || '').trim());
      if (!url) { showToast('Enter a website address starting with https://.', { variant: 'error' }); bannerWvUrl?.focus(); return; }
      bannerWvConnect.classList.add('is-success');
      if (bannerWvLabel) bannerWvLabel.textContent = 'Reload preview';
      if (bannerWvStatus) { bannerWvStatus.textContent = 'Page added'; bannerWvStatus.classList.remove('hidden'); }
      if (bannerWvDisplay) bannerWvDisplay.hidden = false;
      if (bannerWvDisplayLabel) bannerWvDisplayLabel.hidden = false;
      el.dataset.previewUrl = url;
      openWebsitePreview(url, bannerOptions, undefined, el.closest('.app-page')?.dataset.page);
      markDirty();
    });
    bannerWvUrl?.addEventListener('input', () => {
      if (bannerAction === 'webview') el.dataset.previewUrl = bannerWvUrl.value;
      bannerWvConnect?.classList.remove('is-success');
      if (bannerWvLabel) bannerWvLabel.textContent = 'Add & preview';
      bannerWvStatus?.classList.add('hidden');
      if (bannerWvDisplay) bannerWvDisplay.hidden = true;
      if (bannerWvDisplayLabel) bannerWvDisplayLabel.hidden = true;
    });
    // Two options need the real website's cooperation, so they are unavailable in this preview.
    bannerWvDisplay?.querySelectorAll('[data-wv-opt="inapp"], [data-wv-opt="showurl"]').forEach((toggle) => {
      toggle.setAttribute('aria-disabled', 'true');
      toggle.closest('.ms-toggle-row').classList.add('website-option-unavailable');
      toggle.closest('.ms-toggle-row').title = 'Requires support from your website; unavailable in this browser preview.';
      toggle.addEventListener('click', (event) => event.stopImmediatePropagation(), true);
    });
    bannerWvDisplay?.querySelectorAll('[data-wv-opt]').forEach((toggle) => {
      toggle.addEventListener('click', () => {
        toggle.classList.toggle('on');
        bannerOptions[toggle.dataset.wvOpt] = toggle.classList.contains('on');
        if (bannerWvConnect?.classList.contains('is-success')) {
          openWebsitePreview(bannerWvUrl.value, bannerOptions, undefined, el.closest('.app-page')?.dataset.page);
        }
        markDirty();
      });
    });
    drillNode.querySelector('[data-hb-help]')?.addEventListener('click', () => showToast('The Help Center would open in a new tab'));
    const navigateBanner = (event) => {
      event.stopPropagation();
      if (bannerAction === 'none') return;
      if (bannerAction === 'webview') {
        if (!openWebsitePreview(bannerWvUrl.value, bannerOptions, undefined, el.closest('.app-page')?.dataset.page)) showToast('Add a website address first.', { variant: 'error' });
      } else if (bannerAction === 'inbox') window.myAccount?.openNotifications();
      else if (bannerAction === 'account') window.openAccountPage?.();
      else window.showPhonePage?.(bannerAction);
    };
    bannerCta.addEventListener('click', navigateBanner);
    el.addEventListener('click', (event) => { if (bannerCta.hidden && bannerAction !== 'none') navigateBanner(event); });

    drillNode.querySelectorAll('[data-hb-layout]').forEach((r) => {
      r.addEventListener('click', () => {
        drillNode.querySelectorAll('[data-hb-layout]').forEach((x) => x.classList.remove('active'));
        r.classList.add('active');
        el.dataset.hbLayout = r.dataset.hbLayout;
        markDirty();
      });
    });

    const remove = () => {
      el.remove();
      drillNode.remove();
    };
    const row = opts.list
      ? buildRewardsPromoRow('Image Banner', key, drill, remove, opts.list)
      : buildWidgetRow('Image Banner', key, drill, '.hb-banner[data-widget=\'' + key + '\']', remove);
    if (row) row.dataset.widgetKey = key;
    if (opts.saved) {
      if (opts.saved.layout) {
        el.dataset.hbLayout = opts.saved.layout;
        drillNode.querySelectorAll('[data-hb-layout]').forEach((r) => {
          r.classList.toggle('active', r.dataset.hbLayout === opts.saved.layout);
        });
      }
      [['.hb-head', opts.saved.heading], ['.hb-btn', opts.saved.button], ['.hb-action', opts.saved.action], ['.hb-webview-url', opts.saved.url]].forEach(([selector, value]) => {
        const field = drillNode.querySelector(selector);
        field.value = value || (selector === '.hb-action' ? 'none' : '');
        field.dispatchEvent(new Event(field.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
      });
      if (opts.saved.image) {
        bannerImg.style.backgroundImage = opts.saved.image;
        bannerImg.classList.remove('is-empty');
        preview.src = opts.saved.imageSource || '';
        preview.style.display = '';
        empty.style.display = 'none';
      }
    }

    reorderPhoneWidgets();
    updateHomeEmptyState();
    markDirty();
    if (!opts.restoring) openL3Panel(drillNode);
    [['.hb-head', 'heading', '.hb-h'], ['.hb-btn', 'button', '.hb-cta']].forEach(([selector, field, target]) => {
      const input = drillNode.querySelector(selector);
      bindMemberField(ctx, input, `banner:${mlId}:${field}`);
      memberRenderer(ctx, () => {
        if (!el.isConnected) return;
        const copy = ctx.multiLanguage?.get(input.dataset.mlKey) ?? input.value;
        const node = el.querySelector(target);
        node.textContent = copy;
        node.hidden = !copy.trim();
      });
    });
    return { key, row, element: el, capture: () => ({ type: 'image', mlId, layout: el.dataset.hbLayout || 'wide', heading: ctx.multiLanguage?.raw(`banner:${mlId}:heading`, 'en') ?? drillNode.querySelector('.hb-head').value, button: ctx.multiLanguage?.raw(`banner:${mlId}:button`, 'en') ?? drillNode.querySelector('.hb-btn').value, action: bannerAction, url: bannerWvUrl.value, image: bannerImg.style.backgroundImage, imageSource: preview.getAttribute('src') }) };
  }


  return { initPromoCards, escHtml, readImageFile, openGridPicker, wireDrillNode, buildWidgetRow, promoDrillMarkup, createPromoInstance, createTextDivider, createImageBanner };
}
