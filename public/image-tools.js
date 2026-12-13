/* Shared by the Builder and the standalone store-submission page. */
(() => {
  const script = document.currentScript;
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('image-tools.css', script.src).href;
  document.head.append(stylesheet);

  const slots = {
    photo: { label: 'Card image', width: 1200, height: 800 },
    banner: { label: 'Image banner', width: 1200, height: 600 },
    reel: { label: 'Reel image', width: 900, height: 1600 },
    background: { label: 'App background', width: 900, height: 1800 },
    launch: { label: 'App opening', width: 900, height: 1800 },
    logo: { label: 'Business logo', width: 512, height: 512, contain: true, transparent: true },
    icon: { label: 'App icon', width: 1024, height: 1024, contain: true, exact: true },
    storeBanner: { label: 'Google Play banner', width: 1024, height: 500, exact: true },
  };
  const records = new Map();
  const preparedFiles = new WeakMap();
  const targets = new WeakMap();
  const bindings = new WeakMap();
  let database;
  let active = false;

  function openDatabase() {
    if (!database) database = new Promise((resolve, reject) => {
      const request = indexedDB.open('como-builder-image-originals', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('images');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('The original image could not be saved in this browser.'));
    });
    return database;
  }

  async function keyOf(src) {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(src));
    return [...new Uint8Array(hash)].map(value => value.toString(16).padStart(2, '0')).join('');
  }

  async function stored(src, value) {
    const db = await openDatabase();
    const key = await keyOf(src);
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('images', value ? 'readwrite' : 'readonly');
      const store = transaction.objectStore('images');
      const request = value ? store.put(value, key) : store.get(key);
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(new Error('The original image could not be saved or opened. Check browser storage and try again.'));
      transaction.onabort = () => reject(new Error('Saving the original image was interrupted. Try again.'));
    });
  }

  async function originalOf(src) {
    if (records.has(src)) return records.get(src);
    const record = await stored(src);
    if (record) records.set(src, record);
    return record;
  }

  const backgroundOf = target => {
    if (target?.tagName === 'IMG') return target.getAttribute('src') || '';
    return /url\(["']?(.*?)["']?\)/.exec(target?.style.backgroundImage || '')?.[1] || '';
  };
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

  function policy(options = {}) {
    const slot = { ...slots[options.slot || 'photo'] };
    if (!slot.label) throw new Error('This image slot is not supported.');
    const target = typeof options.target === 'function' ? options.target() : options.target;
    if (target?.clientWidth && target?.clientHeight && !slot.exact && !slot.contain) {
      const ratio = target.clientWidth / target.clientHeight;
      slot.height = Math.round(slot.width / ratio);
      if (slot.height > 1920) {
        slot.width = Math.round(slot.width * 1920 / slot.height);
        slot.height = 1920;
      }
    }
    return slot;
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('That image could not be opened. Choose a PNG, JPG, WebP or SVG.'));
      img.src = src;
    });
  }

  function drawFitted(context, img, width, height, { contain = false, transparent = false, bg = '#ffffff', zoom = 1, x = 0, y = 0 } = {}) {
    if (!transparent) { context.fillStyle = bg; context.fillRect(0, 0, width, height); }
    const fit = (contain ? Math.min : Math.max)(width / img.naturalWidth, height / img.naturalHeight) * zoom;
    const drawW = img.naturalWidth * fit, drawH = img.naturalHeight * fit;
    const maxX = (contain ? Math.abs(drawW - width) : Math.max(0, drawW - width)) / 2;
    const maxY = (contain ? Math.abs(drawH - height) : Math.max(0, drawH - height)) / 2;
    const offsetX = clamp(x * width, -maxX, maxX);
    const offsetY = clamp(y * height, -maxY, maxY);
    context.imageSmoothingQuality = 'high';
    context.drawImage(img, (width - drawW) / 2 + offsetX, (height - drawH) / 2 + offsetY, drawW, drawH);
  }

  async function renderImage(src, width, height, options = {}) {
    const record = await originalOf(src);
    // A phone-edited image carries rotation or a crop the fit maths cannot replay, so it is drawn as baked.
    const url = record?.original && !record.baked ? URL.createObjectURL(record.original) : src;
    try {
      const img = await loadImage(url);
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      drawFitted(canvas.getContext('2d'), img, width, height, { ...record, ...options });
      return canvas;
    } finally {
      if (url !== src) URL.revokeObjectURL(url);
    }
  }

  async function designRecord(app, value) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('images', value ? 'readwrite' : 'readonly');
      const store = transaction.objectStore('images');
      const request = value ? store.put(value, `design:${app}`) : store.get(`design:${app}`);
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = transaction.onabort = () => reject(new Error('The app artwork could not be saved or opened. Check browser storage and try again.'));
    });
  }

  async function saveImage(img, original, slot, options, { zoom = 1, x = 0, y = 0, bg = '#ffffff' } = {}) {
    const animated = original.type === 'image/gif';
    const factor = (slot.contain ? Math.min : Math.max)(slot.width / img.naturalWidth, slot.height / img.naturalHeight) * zoom;
    const small = original.type !== 'image/svg+xml' && factor > 1.01;
    let output = original, width = img.naturalWidth, height = img.naturalHeight;
    if (!animated) {
      const resolution = slot.exact || original.type === 'image/svg+xml' ? 1 : Math.min(1, 1 / factor);
      width = Math.max(1, Math.round(slot.width * resolution));
      height = Math.max(1, Math.round(slot.height * resolution));
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image export is not available in this browser.');
      drawFitted(context, img, width, height, { ...slot, bg, zoom, x, y });
      const type = slot.contain ? 'image/png' : 'image/jpeg';
      const blob = await new Promise(resolve => canvas.toBlob(resolve, type, 0.88));
      if (!blob) throw new Error('This image could not be exported. Try another image.');
      output = new File([blob], original.name.replace(/\.[^.]+$/, '') + (type === 'image/png' ? '.png' : '.jpg'), { type });
    }
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('The fitted image could not be read.'));
      reader.readAsDataURL(output);
    });
    const record = { original, slot: options.slot || 'photo', zoom, x, y, bg, width, height,
      sourceWidth: img.naturalWidth, sourceHeight: img.naturalHeight, small, animated };
    await stored(dataUrl, record);
    records.set(dataUrl, record);
    const result = { ...record, dataUrl, file: output };
    preparedFiles.set(output, result);
    return result;
  }

  async function prepare(file, options = {}) {
    if (!file) return null;
    if (preparedFiles.has(file)) {
      const result = preparedFiles.get(file);
      if (result.slot === (options.slot || 'photo')) return result;
      file = result.original;
    }
    if (!/^image\/(png|jpeg|jpg|webp|svg\+xml|gif)$/i.test(file.type)) {
      throw new Error('Choose a PNG, JPG, WebP or SVG image.');
    }
    if (file.type === 'image/gif' && options.slot !== 'launch') {
      throw new Error('Choose a still PNG, JPG, WebP or SVG image for this slot.');
    }
    const slot = policy(options);
    const limit = slot.exact ? 20_000_000 : (options.slot === 'launch' ? 10 : 5) * 1024 * 1024;
    if (file.size > limit) throw new Error(`Choose an image under ${slot.exact ? 20 : options.slot === 'launch' ? 10 : 5} MB.`);
    if (active) throw new Error('Finish the open image preview before adjusting another image.');
    active = true;
    document.dispatchEvent(new CustomEvent('como:image-adjust', { detail: { open: true, target: options.target } }));
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      if (options.manual === undefined) return await saveImage(img, file, slot, options);
      return await showPreview(img, file, url, slot, options);
    } finally {
      URL.revokeObjectURL(url);
      active = false;
      document.dispatchEvent(new CustomEvent('como:image-adjust', { detail: { open: false } }));
    }
  }

  async function edit(src, options = {}) {
    const record = await originalOf(src);
    if (record) return prepare(record.original, { ...options, previous: record });
    const response = await fetch(src);
    if (!response.ok) throw new Error('This image could not be opened. Upload the original file to adjust it.');
    const blob = await response.blob();
    return prepare(new File([blob], 'Current image', { type: blob.type }), options);
  }

  function showPreview(img, original, url, slot, options) {
    return new Promise(resolve => {
      const opener = document.activeElement;
      const dialog = document.createElement('section');
      dialog.className = 'image-fit-panel';
      dialog.setAttribute('role', 'region');
      dialog.setAttribute('aria-labelledby', 'image-fit-title');
      let target = typeof options.target === 'function' ? options.target() : options.target;
      if (!target?.getBoundingClientRect().width) {
        const selector = { logo: '.app-top-header .brand-mark', icon: '#rv-icon .shapes .app-icon',
          storeBanner: '.play-banner-preview' }[options.slot];
        target = selector && [...document.querySelectorAll(selector)].find(node => node.getBoundingClientRect().width);
      }
      const targetRoot = target?.closest('[data-widget], .app-page, #device-frame, #launch-device-stage');
      const targetSource = target && (targets.get(target)?.source?.() || backgroundOf(target));
      const animated = original.type === 'image/gif';
      let manual = Boolean(options.manual);
      let zoom = options.previous?.zoom || 1;
      let x = options.previous?.x || 0;
      let y = options.previous?.y || 0;
      let bg = options.previous?.bg || '#ffffff';
      const state = options.previous;
      // Auto-fit always proposes a fresh centered frame; manual adjustment resumes the selected crop.
      if (!manual || state?.slot !== options.slot) { zoom = 1; x = y = 0; }
      dialog.innerHTML = `
        <header><div><h2 id="image-fit-title"></h2><p data-fit-intro></p></div><button type="button" data-fit-close aria-label="Close image preview">×</button></header>
        <div class="image-fit-stage"><div class="image-fit-frame" tabindex="0" role="group" aria-label="Image frame. Drag or use arrow keys to move the image.">
          <img draggable="false" alt="Your image in its final frame"><span class="image-fit-grid" aria-hidden="true"></span>
        </div></div>
        <div class="image-fit-info"><p data-fit-dimensions></p><p data-fit-warning role="status"></p></div>
        <div class="image-fit-manual" hidden><label>Zoom <output data-fit-zoom-value></output><input type="range" data-fit-zoom min="100" max="400" value="100"></label>
          <label data-fit-background hidden>Background colour <input type="color" data-fit-bg value="#ffffff"></label><button type="button" data-fit-reset>Reset to fit</button></div>
        <p class="image-fit-original">Your original stays available. Fitting does not add missing detail.</p>
        <p class="image-fit-error" data-fit-error role="alert" hidden></p>
        <footer><button type="button" data-fit-cancel>Cancel</button><span></span><button type="button" data-fit-manual>Adjust manually</button><button type="button" data-fit-use class="image-fit-primary">Use best fit</button></footer>`;
      document.body.append(dialog);
      const q = selector => dialog.querySelector(selector);
      const frame = q('.image-fit-frame');
      const layer = q('img');
      layer.src = url;
      frame.style.aspectRatio = `${slot.width} / ${slot.height}`;
      const controller = new AbortController();
      const stage = target?.closest('#device-stage');
      const stageStyle = stage && { transform: stage.style.transform, transformOrigin: stage.style.transformOrigin };
      const wasAdjusting = document.body.classList.contains('ia-adjusting');
      document.body.classList.add('ia-adjusting');
      if (target) {
        frame.classList.add('image-fit-live-frame');
        document.body.append(frame);
        q('.image-fit-stage').hidden = true;
        const area = document.getElementById('preview-area')?.getBoundingClientRect();
        const rect = target.getBoundingClientRect();
        if (stage && area) {
          const width = area.width - 56, height = area.height - 56;
          const k = Math.min(Math.sqrt(width * height) * 0.46 / Math.sqrt(rect.width * rect.height),
            width / rect.width, height / rect.height, 4.6);
          if (k >= 1.08) {
            const base = stage.getBoundingClientRect(), cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
            stage.style.transformOrigin = `${(cx - base.left) / base.width * 100}% ${(cy - base.top) / base.height * 100}%`;
            stage.style.transform = `translate(${area.left + area.width / 2 - cx}px, ${area.top + area.height / 2 - cy}px) scale(${k})`;
          }
        }
      }
      const small = () => {
        const factor = (slot.contain ? Math.min : Math.max)(slot.width / img.naturalWidth, slot.height / img.naturalHeight) * zoom;
        return original.type !== 'image/svg+xml' && factor > 1.01;
      };
      function paint() {
        const width = frame.clientWidth;
        const height = frame.clientHeight;
        const fit = (slot.contain ? Math.min : Math.max)(width / img.naturalWidth, height / img.naturalHeight);
        const drawW = img.naturalWidth * fit * zoom;
        const drawH = img.naturalHeight * fit * zoom;
        const maxX = (slot.contain ? Math.abs(drawW - width) : Math.max(0, drawW - width)) / 2;
        const maxY = (slot.contain ? Math.abs(drawH - height) : Math.max(0, drawH - height)) / 2;
        x = clamp(x, -maxX / width, maxX / width);
        y = clamp(y, -maxY / height, maxY / height);
        layer.style.width = `${drawW}px`;
        layer.style.height = `${drawH}px`;
        layer.style.transform = `translate(-50%, -50%) translate(${x * width}px, ${y * height}px)`;
        frame.style.backgroundColor = slot.transparent ? '' : bg;
        q('#image-fit-title').textContent = manual ? 'Adjust image' : 'Auto-fit image';
        q('[data-fit-intro]').textContent = animated ? 'Keep this animation as uploaded. Cropping would remove its motion.'
          : slot.contain ? 'Your whole logo stays in view. Adjust its size and position if needed.'
            : manual ? 'Drag on the phone to position your image.' : 'A centered fit on your preview. Use it or adjust manually.';
        q('[data-fit-dimensions]').textContent = `Original: ${img.naturalWidth} × ${img.naturalHeight} px. ${slot.exact ? 'Required output' : 'Recommended'}: ${slot.width} × ${slot.height} px.`;
        q('[data-fit-warning]').textContent = small() ? 'This photo is too small and will look blurry. Upload a bigger photo.' : '';
        q('[data-fit-warning]').hidden = !small();
        q('.image-fit-manual').hidden = !manual || animated;
        q('[data-fit-background]').hidden = slot.transparent || !slot.contain;
        q('[data-fit-zoom]').value = String(Math.round(zoom * 100));
        q('[data-fit-zoom-value]').textContent = `${Math.round(zoom * 100)}%`;
        q('[data-fit-bg]').value = bg;
        q('[data-fit-manual]').hidden = manual || animated;
        q('[data-fit-use]').textContent = animated ? 'Keep animation' : manual ? 'Use this image' : 'Use best fit';
        frame.classList.toggle('is-manual', manual && !animated);
      }
      const sizeFrame = () => {
        if (target) {
          if (!target.isConnected) {
            target = [...(targetRoot?.isConnected ? targetRoot : document).querySelectorAll('[data-image-editable]')]
              .find(node => node.getBoundingClientRect().width && targets.get(node)?.slot === options.slot
                && (targets.get(node)?.source?.() || backgroundOf(node)) === targetSource);
            if (!target) { finish(null); return; }
            resize.observe(target);
          }
          const rect = target.getBoundingClientRect();
          Object.assign(frame.style, { left: `${rect.left}px`, top: `${rect.top}px`,
            width: `${rect.width}px`, height: `${rect.height}px`, borderRadius: getComputedStyle(target).borderRadius });
          const width = dialog.offsetWidth, height = dialog.offsetHeight, gap = 16;
          const left = innerWidth - rect.right >= width + gap ? rect.right + gap : rect.left - width - gap;
          dialog.style.left = `${clamp(left, 12, Math.max(12, innerWidth - width - 12))}px`;
          dialog.style.top = `${clamp(rect.top, 12, Math.max(12, innerHeight - height - 12))}px`;
        } else {
          frame.style.width = `${Math.min(300, innerHeight * 0.3 * slot.width / slot.height)}px`;
        }
        paint();
      };
      const resize = new ResizeObserver(sizeFrame);
      let finished = false;
      let pumpFrame;
      function finish(value) {
        if (finished) return;
        finished = true;
        resize.disconnect();
        controller.abort();
        cancelAnimationFrame(pumpFrame);
        if (stage) Object.assign(stage.style, stageStyle);
        if (!wasAdjusting) document.body.classList.remove('ia-adjusting');
        frame.remove();
        dialog.remove();
        opener?.isConnected && opener.focus({ preventScroll: true });
        resolve(value);
      }
      q('[data-fit-close]').onclick = q('[data-fit-cancel]').onclick = () => finish(null);
      window.addEventListener('keydown', event => {
        if (event.key === 'Escape') { event.preventDefault(); finish(null); }
      }, { signal: controller.signal });
      ['como:stepchange', 'como:navchange'].forEach(type => document.addEventListener(type, () => finish(null), { signal: controller.signal }));
      window.addEventListener('resize', sizeFrame, { signal: controller.signal });
      document.getElementById('preview-area')?.addEventListener('scroll', sizeFrame, { signal: controller.signal, passive: true });
      q('[data-fit-manual]').onclick = () => { manual = true; paint(); frame.focus(); };
      q('[data-fit-reset]').onclick = () => { zoom = 1; x = y = 0; paint(); };
      q('[data-fit-zoom]').oninput = event => { zoom = Number(event.target.value) / 100; paint(); };
      q('[data-fit-bg]').oninput = event => { bg = event.target.value; paint(); };
      let drag;
      frame.addEventListener('pointerdown', event => {
        if (!manual || animated || event.button !== 0 || drag) return;
        drag = { id: event.pointerId, mx: event.clientX, my: event.clientY, x, y };
        frame.setPointerCapture(event.pointerId);
        event.preventDefault();
      });
      frame.addEventListener('pointermove', event => {
        if (!drag || drag.id !== event.pointerId) return;
        x = drag.x + (event.clientX - drag.mx) / frame.clientWidth;
        y = drag.y + (event.clientY - drag.my) / frame.clientHeight;
        paint();
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => frame.addEventListener(type, () => { drag = null; }));
      frame.addEventListener('keydown', event => {
        if (!manual || animated) return;
        const moves = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] };
        if (!moves[event.key]) return;
        event.preventDefault(); x += moves[event.key][0]; y += moves[event.key][1]; paint();
      });
      q('[data-fit-use]').onclick = async () => {
        const button = q('[data-fit-use]');
        button.disabled = true;
        q('[data-fit-error]').hidden = true;
        try {
          finish(await saveImage(img, original, slot, options, { zoom, x, y, bg }));
        } catch (error) {
          q('[data-fit-error]').textContent = error.message || 'This image could not be saved. Try again.';
          q('[data-fit-error]').hidden = false;
          button.disabled = false;
        }
      };
      resize.observe(target || q('.image-fit-stage'));
      sizeFrame();
      if (stage) {
        const until = performance.now() + 500;
        const pump = () => { sizeFrame(); if (!finished && performance.now() < until) pumpFrame = requestAnimationFrame(pump); };
        pumpFrame = requestAnimationFrame(pump);
      }
      frame.focus({ preventScroll: true });
    });
  }

  async function read(file, onLoad, options = {}) {
    try {
      const result = await prepare(file, options);
      if (result) onLoad(result.dataUrl, result);
      return result;
    } catch (error) {
      if (options.onError) options.onError(error.message);
      else throw error;
      return null;
    }
  }

  // The Builder's phone editor (crop, pinch, rotate) registers here; the submission page has none and keeps the panel.
  let phoneEditor = null;

  async function sourceFor(target) {
    const binding = targets.get(target);
    if (!binding) return null;
    const src = binding.source?.() || backgroundOf(target);
    if (!src) return null;
    const record = await originalOf(src).catch(() => null);
    const fromOriginal = Boolean(record?.original && !record.cropped && !record.animated);
    return { src, record, spec: policy({ ...binding, target }), fromOriginal,
      url: fromOriginal ? URL.createObjectURL(record.original) : src,
      adjust: fromOriginal ? record.adjust || null : null, bg: record?.bg || null };
  }

  async function commitTarget(target, canvas, meta = {}) {
    const binding = targets.get(target);
    if (!binding) return null;
    try {
      const spec = policy({ ...binding, target });
      const type = spec.contain || spec.transparent ? 'image/png' : 'image/jpeg';
      const blob = await new Promise(resolve => canvas.toBlob(resolve, type, 0.88));
      if (!blob) throw new Error('This image could not be exported. Try another image.');
      let original = meta.original;
      if (!original) {
        const response = await fetch(meta.src);
        if (!response.ok) throw new Error('The current image could not be kept as the original.');
        original = await response.blob();
      }
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('The adjusted image could not be read.'));
        reader.readAsDataURL(blob);
      });
      const record = { original, slot: binding.slot || 'photo', zoom: 1, x: 0, y: 0, bg: meta.bg || '#ffffff',
        width: canvas.width, height: canvas.height, sourceWidth: meta.sourceWidth, sourceHeight: meta.sourceHeight,
        small: Boolean(meta.small), animated: false, baked: true, cropped: Boolean(meta.cropped), adjust: meta.adjust || null };
      await stored(dataUrl, record);
      records.set(dataUrl, record);
      const file = new File([blob], `adjusted.${type === 'image/png' ? 'png' : 'jpg'}`, { type });
      const result = { ...record, dataUrl, file };
      preparedFiles.set(file, result);
      binding.apply(dataUrl, result);
      return result;
    } catch (error) {
      binding.onError(error.message);
      return null;
    }
  }

  function targetFor(options) {
    const direct = typeof options.target === 'function' ? options.target() : options.target;
    if (direct && targets.has(direct) && direct.getBoundingClientRect().width) return direct;
    const src = options.source?.();
    return [...document.querySelectorAll('[data-image-editable="true"]')].find(node => node.getBoundingClientRect().width
      && targets.get(node)?.slot === options.slot && (targets.get(node).source?.() || backgroundOf(node)) === src) || null;
  }

  function replacementFor(old) {
    const binding = targets.get(old);
    if (!binding) return null;
    const src = binding.source?.() || backgroundOf(old);
    return [...document.querySelectorAll('[data-image-editable="true"]')].find(node => node !== old && node.getBoundingClientRect().width
      && targets.get(node)?.slot === binding.slot && (targets.get(node).source?.() || backgroundOf(node)) === src) || null;
  }

  async function editTarget(target, manual = true) {
    const binding = targets.get(target);
    if (!binding) return false;
    if (phoneEditor) { phoneEditor(target, { fit: manual === false }); return true; }
    try {
      const src = binding.source?.() || backgroundOf(target);
      if (!src) return true;
      const result = await edit(src, { ...binding, target, manual });
      if (result) binding.apply(result.dataUrl, result);
    } catch (error) { binding.onError(error.message); }
    return true;
  }

  function decorate(target, binding) {
    if (!target) return;
    targets.set(target, binding);
    target.dataset.imageEditable = 'true';
    const src = backgroundOf(target);
    if (!src || target.tagName === 'IMG' || binding.silent) return;
    target.classList.add('image-slot');
    const adjust = document.createElement('button');
    adjust.type = 'button';
    adjust.className = 'image-slot-adjust';
    adjust.textContent = 'Adjust';
    adjust.setAttribute('aria-label', `Adjust ${policy(binding).label}`);
    adjust.addEventListener('pointerdown', event => { event.preventDefault(); event.stopPropagation(); });
    adjust.addEventListener('click', event => { event.stopPropagation(); editTarget(target); });
    target.querySelector('.image-slot-adjust')?.remove();
    target.append(adjust);
    const record = records.get(src);
    target.querySelector('.image-slot-warning')?.remove();
    if (record?.small) {
      const warning = document.createElement('button');
      warning.type = 'button';
      warning.className = 'image-slot-warning';
      warning.textContent = '!';
      warning.title = 'Photo too small, it will look blurry. Upload a bigger photo.';
      warning.setAttribute('aria-label', warning.title);
      warning.addEventListener('pointerdown', event => { event.preventDefault(); event.stopPropagation(); });
      warning.addEventListener('click', event => { event.stopPropagation(); editTarget(target, false); });
      target.append(warning);
    }
  }

  function bindInput(input, options) {
    if (!input || bindings.has(input)) return;
    const guidance = document.createElement('div');
    guidance.className = 'image-upload-guidance';
    guidance.innerHTML = '<p data-image-recommendation></p><p data-image-current role="status"></p><div><button type="button" data-image-fit>Auto-fit</button><button type="button" data-image-adjust>Adjust on phone</button></div>';
    const zone = input.closest('.pc-edit-image-zone, .gf-logo-zone, .sw-logo-drop');
    const host = zone?.parentElement || input.parentElement;
    host.append(guidance);
    function sync() {
      const spec = policy(options);
      guidance.querySelector('[data-image-recommendation]').textContent = `${spec.exact ? 'Required' : 'Recommended'}: ${spec.width} × ${spec.height} px`;
      const src = options.source();
      const record = records.get(src);
      const current = guidance.querySelector('[data-image-current]');
      current.textContent = record ? `Original: ${record.sourceWidth} × ${record.sourceHeight} px${record.small ? '. Too small, it will look blurry. Upload a bigger photo.' : ''}` : '';
      current.classList.toggle('is-small', Boolean(record?.small));
      guidance.querySelectorAll('button').forEach(button => { button.hidden = !src; });
    }
    guidance.querySelectorAll('button').forEach(button => {
      button.addEventListener('click', async event => {
        event.stopPropagation();
        try {
          const adjust = button.hasAttribute('data-image-adjust');
          const target = adjust && phoneEditor && targetFor(options);
          if (target) { phoneEditor(target, {}); return; }
          // Auto-fit re-centres straight from the original; there is nothing to look at until it is applied.
          const result = await edit(options.source(), { ...options, manual: adjust ? true : undefined });
          if (!result || !input.isConnected) return;
          const transfer = new DataTransfer();
          transfer.items.add(result.file);
          input.files = transfer.files;
          input.dispatchEvent(new Event('change', { bubbles: true }));
        } catch (error) { options.onError(error.message); }
      });
    });
    guidance.addEventListener('pointerdown', event => event.stopPropagation());
    bindings.set(input, { sync });
    // Native events can run microtasks between listeners; let upload handlers capture the file first.
    input.addEventListener('change', () => setTimeout(() => { input.value = ''; }, 0));
    sync();
  }

  window.ComoImageTools = { slots, prepare, edit, read, decorate, editTarget, hasTarget: target => targets.has(target),
    sourceFor, commitTarget, replacementFor, setPhoneEditor: fn => { phoneEditor = fn; },
    bindInput, syncInput: input => bindings.get(input)?.sync(), policy, originalOf, renderImage,
    saveDesign: (app, value) => designRecord(app, value), loadDesign: app => designRecord(app) };
  // Handle edit controls before the phone's capture-phase tap-to-navigate handlers.
  document.addEventListener('click', event => {
    const button = event.target.closest?.('.image-slot-adjust, .image-slot-warning');
    const target = button?.closest('[data-image-editable]');
    if (!target || !targets.has(target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    editTarget(target, button.classList.contains('image-slot-adjust'));
  }, true);
})();
