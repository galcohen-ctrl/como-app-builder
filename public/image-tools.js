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
    const url = record?.original ? URL.createObjectURL(record.original) : src;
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
      const dialog = document.createElement('dialog');
      dialog.className = 'image-fit-dialog';
      dialog.setAttribute('aria-labelledby', 'image-fit-title');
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
        q('#image-fit-title').textContent = `${manual ? 'Adjust' : 'Preview auto-fit'}: ${slot.label}`;
        q('[data-fit-intro]').textContent = animated ? 'Keep this animation as uploaded. Cropping would remove its motion.'
          : slot.contain ? 'Your whole logo stays in view. Adjust its size and position if needed.'
            : manual ? 'Drag to position your image. Zoom to choose what Members see.' : 'A centered fit for this image slot. Nothing changes until you use it.';
        q('[data-fit-dimensions]').textContent = `Original: ${img.naturalWidth} × ${img.naturalHeight} px. ${slot.exact ? 'Required output' : 'Recommended'}: ${slot.width} × ${slot.height} px.`;
        q('[data-fit-warning]').textContent = small() ? 'This image may look soft at this size. A larger original will look sharper.' : '';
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
        frame.style.width = `${Math.min(460, q('.image-fit-stage').clientWidth - 32, innerHeight * 0.38 * slot.width / slot.height)}px`;
        paint();
      };
      const resize = new ResizeObserver(sizeFrame);
      let finished = false;
      function finish(value) {
        if (finished) return;
        finished = true;
        resize.disconnect();
        dialog.close();
        dialog.remove();
        opener?.isConnected && opener.focus({ preventScroll: true });
        resolve(value);
      }
      q('[data-fit-close]').onclick = q('[data-fit-cancel]').onclick = () => finish(null);
      dialog.addEventListener('cancel', event => { event.preventDefault(); finish(null); });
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
          let output = original;
          let width = img.naturalWidth;
          let height = img.naturalHeight;
          if (!animated) {
            const scale = (slot.contain ? Math.min : Math.max)(slot.width / width, slot.height / height) * zoom;
            const resolution = slot.exact || original.type === 'image/svg+xml' ? 1 : Math.min(1, 1 / scale);
            width = Math.max(1, Math.round(slot.width * resolution));
            height = Math.max(1, Math.round(slot.height * resolution));
            const canvas = document.createElement('canvas');
            canvas.width = width; canvas.height = height;
            const context = canvas.getContext('2d');
            if (!context) throw new Error('Image export is not available in this browser.');
            drawFitted(context, img, width, height, { ...slot, bg, zoom, x, y });
            const type = slot.contain ? 'image/png' : 'image/jpeg';
            const blob = await new Promise(resolveBlob => canvas.toBlob(resolveBlob, type, 0.88));
            if (!blob) throw new Error('This image could not be exported. Try another image.');
            output = new File([blob], original.name.replace(/\.[^.]+$/, '') + (type === 'image/png' ? '.png' : '.jpg'), { type });
          }
          const dataUrl = await new Promise((resolveData, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolveData(reader.result);
            reader.onerror = () => reject(new Error('The fitted image could not be read.'));
            reader.readAsDataURL(output);
          });
          const record = { original, slot: options.slot || 'photo', zoom, x, y, bg, width, height,
            sourceWidth: img.naturalWidth, sourceHeight: img.naturalHeight, small: small(), animated };
          await stored(dataUrl, record);
          records.set(dataUrl, record);
          const result = { ...record, dataUrl, file: output };
          preparedFiles.set(output, result);
          finish(result);
        } catch (error) {
          q('[data-fit-error]').textContent = error.message || 'This image could not be saved. Try again.';
          q('[data-fit-error]').hidden = false;
          button.disabled = false;
        }
      };
      dialog.showModal();
      resize.observe(q('.image-fit-stage'));
      sizeFrame();
      paint();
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

  async function editTarget(target, manual = true) {
    const binding = targets.get(target);
    if (!binding) return false;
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
    adjust.addEventListener('pointerdown', event => event.stopPropagation());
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
      warning.title = 'This image may look soft. Use a larger original for a sharper result.';
      warning.setAttribute('aria-label', warning.title);
      warning.addEventListener('click', event => { event.stopPropagation(); editTarget(target, false); });
      target.append(warning);
    }
  }

  function bindInput(input, options) {
    if (!input || bindings.has(input)) return;
    const guidance = document.createElement('div');
    guidance.className = 'image-upload-guidance';
    guidance.innerHTML = '<p data-image-recommendation></p><p data-image-current role="status"></p><div><button type="button" data-image-fit>Preview auto-fit</button><button type="button" data-image-adjust>Adjust image</button></div>';
    const zone = input.closest('.pc-edit-image-zone, .gf-logo-zone, .sw-logo-drop');
    const host = zone?.parentElement || input.parentElement;
    host.append(guidance);
    function sync() {
      const spec = policy(options);
      guidance.querySelector('[data-image-recommendation]').textContent = `${spec.exact ? 'Required' : 'Recommended'}: ${spec.width} × ${spec.height} px`;
      const src = options.source();
      const record = records.get(src);
      const current = guidance.querySelector('[data-image-current]');
      current.textContent = record ? `Original: ${record.sourceWidth} × ${record.sourceHeight} px${record.small ? '. May look soft; use a larger original.' : ''}` : '';
      current.classList.toggle('is-small', Boolean(record?.small));
      guidance.querySelectorAll('button').forEach(button => { button.hidden = !src; });
    }
    guidance.querySelectorAll('button').forEach(button => {
      button.addEventListener('click', async event => {
        event.stopPropagation();
        try {
          const result = await edit(options.source(), { ...options, manual: button.hasAttribute('data-image-adjust') });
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
    input.addEventListener('change', () => queueMicrotask(() => { input.value = ''; }));
    sync();
  }

  window.ComoImageTools = { slots, prepare, edit, read, decorate, editTarget, hasTarget: target => targets.has(target),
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
