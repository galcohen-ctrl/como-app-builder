'use strict';

// Shared by both submission views. Keep the classic database, keys and file records intact.
const fileStore = window.ComoLaunchStore;

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(...parts) {
  let c = 0xffffffff;
  for (const p of parts) for (let i = 0; i < p.length; i++) c = CRC_TABLE[(c ^ p[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const ascii = s => Uint8Array.from(s, ch => ch.charCodeAt(0) & 0xff);
const bytesOf = async blob => new Uint8Array(await blob.arrayBuffer());
function makeCanvas(w, hh = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = hh;
  return { c, ctx: c.getContext('2d') };
}
const toBlob = (c, type = 'image/png', quality = 0.9) => new Promise((resolve, reject) => {
  c.toBlob(b => (b ? resolve(b) : reject(new Error('Canvas export failed'))), type, quality);
});
// Apple rejects a store icon that has an alpha channel, so this writes 8-bit RGB with no alpha at all.
async function opaquePng(c) {
  if (typeof CompressionStream !== 'function') return toBlob(c);
  const { width: w, height: hh } = c, px = c.getContext('2d').getImageData(0, 0, w, hh).data;
  const raw = new Uint8Array((w * 3 + 1) * hh);
  for (let y = 0, o = 0, i = 0; y < hh; y++) {
    raw[o++] = 1;
    for (let x = 0; x < w; x++, i += 4) {
      for (let ch = 0; ch < 3; ch++) raw[o++] = (px[i + ch] - (x ? px[i + ch - 4] : 0)) & 0xff;
    }
  }
  const idat = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const chunk = (type, data) => {
    const out = new Uint8Array(12 + data.length), dv = new DataView(out.buffer), t = ascii(type);
    dv.setUint32(0, data.length);
    out.set(t, 4);
    out.set(data, 8);
    dv.setUint32(8 + data.length, crc32(t, data));
    return out;
  };
  const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w);
  dv.setUint32(4, hh);
  ihdr.set([8, 2, 0, 0, 0], 8);
  return new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', new Uint8Array(0))], { type: 'image/png' });
}
function makeZip(entries) {
  const enc = new TextEncoder(), now = new Date(), parts = [], central = [];
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const put = (dv, fields) => fields.forEach(([at, v, n]) => (n === 4 ? dv.setUint32(at, v, true) : dv.setUint16(at, v, true)));
  let offset = 0;
  for (const { name, bytes } of entries) {
    const nm = enc.encode(name), crc = crc32(bytes), local = new DataView(new ArrayBuffer(30)), cen = new DataView(new ArrayBuffer(46));
    put(local, [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [10, time, 2], [12, date, 2], [14, crc, 4], [18, bytes.length, 4], [22, bytes.length, 4], [26, nm.length, 2]]);
    put(cen, [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [12, time, 2], [14, date, 2], [16, crc, 4], [20, bytes.length, 4], [24, bytes.length, 4], [28, nm.length, 2], [42, offset, 4]]);
    parts.push(new Uint8Array(local.buffer), nm, bytes);
    central.push(new Uint8Array(cen.buffer), nm);
    offset += 30 + nm.length + bytes.length;
  }
  const size = central.reduce((n, p) => n + p.length, 0), end = new DataView(new ArrayBuffer(22));
  put(end, [[0, 0x06054b50, 4], [8, entries.length, 2], [10, entries.length, 2], [12, size, 4], [16, offset, 4]]);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
}
const fileSize = n => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
function download(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
async function downloadSubmittedZip(snapshot) {
  const files = await Promise.all(snapshot.files.map(async file => ({ name: file.name, bytes: await bytesOf(file.blob) })));
  download(makeZip(files), `${snapshot.id}-as-sent.zip`);
}

const guidedArchive = (() => {
  async function designIcon(branding, logo, background) {
    const { c, ctx } = makeCanvas(1024);
    ctx.fillStyle = logo ? background || 'white' : '#6d28d9';
    ctx.fillRect(0, 0, 1024, 1024);
    if (logo) {
      const image = new Image();
      image.src = logo;
      await image.decode();
      const scale = 1024 / Math.max(image.naturalWidth, image.naturalHeight);
      const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
      ctx.drawImage(image, (1024 - w) / 2, (1024 - h) / 2, w, h);
      return c;
    }
    ctx.fillStyle = 'white';
    ctx.font = '700 380px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(branding.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase(), 512, 512, 950);
    return c;
  }

  function designBanner(image, copy, background, foreground) {
    const { c, ctx } = makeCanvas(1024, 500);
    ctx.fillStyle = background || '#3d1d82';
    ctx.fillRect(0, 0, 1024, 500);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(82, 127, 246, 246, 56);
    ctx.clip();
    ctx.drawImage(image, 82, 127, 246, 246);
    ctx.restore();
    ctx.fillStyle = foreground || 'white';
    ctx.font = '700 56px Inter, sans-serif';
    ctx.fillText(copy.name, 380, 205, 562);
    ctx.font = '31px Inter, sans-serif';
    let line = '', y = 265;
    for (const word of copy.short.split(/\s+/)) {
      if (line && ctx.measureText(`${line} ${word}`).width > 562) {
        ctx.fillText(line, 380, y, 562);
        line = '';
        y += 40;
      }
      line = line ? `${line} ${word}` : word;
    }
    ctx.fillText(line, 380, y, 562);
    return opaquePng(c);
  }

  async function original(asset) {
    if (!/\.(png|jpe?g|mp4|mov|m4v)$/i.test(asset.name)) throw new Error('Only listing images and videos may be archived.');
    if (asset.file instanceof Blob) return asset.file.slice(0, asset.file.size, asset.file.type);
    // Some previews have just an object URL. Resolve it now, without re-encoding the upload.
    if (!asset.url?.startsWith('blob:')) throw new Error(`Missing upload: ${asset.name}`);
    const response = await fetch(asset.url);
    if (!response.ok) throw new Error(`Couldn’t read ${asset.name}.`);
    return response.blob();
  }

  async function buildSnapshot({ app, listing, countries, project, at }, id) {
    const { branding, home, rewards, locations, menu, more, about, contact, account } = app;
    const { primary, shortName, support, website, privacy, copy, shots, art } = listing;
    const snapshot = { id, at: at.toISOString(), business: '48213', businessName: branding,
      name: copy[primary].name, ready: ['apple', 'google'], files: [] };
    const text = [`Primary language: ${primary}`, `Name on the phone: ${shortName}`,
      `Support email: ${support}`, `Support website: ${website}`, `Privacy policy: ${privacy}`];
    for (const [locale, fields] of Object.entries(copy)) {
      text.push('', `${languages[locale]} (${locale})`, `App name: ${fields.name}`,
        `Google Play short description: ${fields.short}`, `About the app: ${fields.description}`,
        `About the business: ${fields.business}`, `App Store keywords: ${fields.keywords}`);
    }

    const selections = { id, at: snapshot.at, business: snapshot.business, countries, primary,
      project: typeof project === 'string' ? project : undefined,
      design: { branding, home, rewards, locations, menu, more, about, contact, account },
      shots: {}, art: {} };
    const uploads = [];
    function upload(slot, asset, label) {
      const filename = `${slot}-${asset.name.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_')}`;
      uploads.push({ name: filename, label, asset });
      return { original: asset.name, file: filename };
    }
    for (const store of snapshot.ready) {
      selections.shots[store] = shots[store].map((item, index) =>
        typeof item === 'number' ? { screen: item, title: screens[item][1] }
          : upload(`${store}-${index + 1}`, item, `${storeNames[store]} screenshot ${index + 1}`));
    }
    for (const slot of ['icon', 'banner', 'header', 'search']) {
      if (art[slot]) selections.art[slot] = upload(slot, art[slot], storeArtRules[slot][0]);
    }
    if (!art.icon) selections.art.icon = 'app-icon-1024.png';
    const banners = art.banner ? [] : Object.entries(copy).map(([locale, { name, short }]) =>
      ({ locale, name, short, file: `google-play-banner-${locale}.png` }));
    if (!art.banner) selections.art.banner = banners.map(banner => banner.file);
    const { logo, launch } = typeof builderDesign === 'undefined' ? {} : builderDesign || {};
    const launchType = /^data:image\/(png|jpeg|webp|gif);base64,/i.exec(launch)?.[1];
    if (launchType) selections.art.launch = `opening-screen.${launchType}`;

    const add = (name, label, blob) => snapshot.files.push({ name: `${id}/${name}`, label, blob });
    add('store-page.txt', 'Store text in all languages', new Blob([text.join('\n')], { type: 'text/plain;charset=utf-8' }));
    add('launch-selections.json', 'Launch details, design and screenshot order',
      new Blob([JSON.stringify(selections, null, 2)], { type: 'application/json' }));
    const styles = getComputedStyle(document.documentElement);
    const background = styles.getPropertyValue('--app-background').trim();
    const foreground = styles.getPropertyValue('--app-foreground').trim();
    const iconIndex = uploads.findIndex(({ asset }) => asset === art.icon);
    const blobs = await Promise.all(uploads.map(({ asset }) => original(asset)));
    uploads.forEach(({ name, label }, index) => add(name, label, blobs[index]));
    if (launchType) add(selections.art.launch, 'Opening screen from the design', await (await fetch(launch)).blob());
    const generated = iconIndex === -1 ? await designIcon(branding, logo, background) : null;
    if (generated) add(selections.art.icon, 'App icon from the design', await opaquePng(generated));
    if (banners.length) {
      const image = generated || await createImageBitmap(blobs[iconIndex]);
      try {
        for (const banner of banners) {
          const blob = await designBanner(image, banner, background, foreground);
          add(banner.file, `Google Play feature graphic · ${languages[banner.locale]}`, blob);
        }
      } finally {
        image.close?.();
      }
    }
    return snapshot;
  }

  async function save(submission, firstSample) {
    const { requestId } = submission;
    const id = requestId || `SUB-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const snapshot = await buildSnapshot(submission, id);
    const key = `submitted:${id}`;
    if (requestId) {
      // Keep one queue row, and retain the original file set across correction rounds.
      const prior = await fileStore.get(key);
      if (!prior) throw new Error('The original submission is no longer available in this browser.');
      snapshot.original = prior.original || { files: prior.files, at: prior.at, name: prior.name };
      await fileStore.set(key, snapshot);
    } else {
      // A correction can be the first explicit send in a sample scenario.
      if (firstSample) snapshot.original = await buildSnapshot(firstSample, id);
      await fileStore.run('readwrite', store => store.add(snapshot, key));
    }
    return id;
  }

  async function list() {
    const range = IDBKeyRange.bound('submitted:', 'submitted:\uffff');
    const snapshots = await fileStore.run('readonly', store => store.getAll(range));
    return snapshots.map(({ id, at, business, businessName, name, ready, files }) =>
      ({ id, at, business, businessName: businessName || name, name, ready, count: files.length }))
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  }

  async function show(id, trigger, sample) {
    const dialog = document.createElement('dialog');
    dialog.setAttribute('aria-labelledby', 'submitted-files-title');
    dialog.innerHTML = `<header class="between"><h2 id="submitted-files-title">Submitted files</h2>
      <button type="button" class="close" aria-label="Close submitted files" autofocus><svg aria-hidden="true"><use href="#cross"/></svg></button></header>
      <p role="status">Loading files…</p><small></small><div class="ops-panel" role="list" aria-label="Files" hidden></div>
      <p role="alert" class="submission-error"></p><button type="button" class="primary" hidden>Download ZIP</button>`;
    dialog.querySelector('.close').onclick = () => dialog.close();
    dialog.onclose = () => {
      dialog.remove();
      trigger?.focus({ preventScroll: true });
    };
    document.body.append(dialog);
    dialog.showModal();
    const status = dialog.querySelector('[role="status"]');
    const alert = dialog.querySelector('[role="alert"]');
    const source = sample ? buildSnapshot(sample, 'Sample') : fileStore.get(`submitted:${id}`);
    const snapshot = await source.catch(error => {
      alert.textContent = `Couldn’t open the submitted files. ${error.message}`;
    });
    if (!dialog.open) return;
    if (!snapshot) {
      status.textContent = sample ? 'Sample' : id;
      alert.textContent ||= 'The original files are no longer stored in this browser.';
      return;
    }
    const panel = dialog.querySelector('.ops-panel');
    const zip = dialog.querySelector('.primary');
    panel.hidden = zip.hidden = false;
    if (snapshot.original) {
      const version = document.createElement('select');
      version.setAttribute('aria-label', 'Submission version');
      version.add(new Option('Latest changes', 'latest'));
      version.add(new Option('First submission', 'original'));
      version.onchange = () => display(version.value === 'original' ? snapshot.original : snapshot);
      status.after(version);
    }
    let selected;
    function display(version) {
      selected = version;
      status.textContent = `${version.name} · ${snapshot.id}`;
      dialog.querySelector('small').textContent = sample ? 'Sample files only · Not saved to your archive'
        : `Files as sent · ${new Date(version.at).toLocaleString()} · This browser only`;
      panel.replaceChildren();
      version.files.forEach(addFile);
    }
    function addFile(file) {
      const name = file.name.split('/').pop();
      const row = document.createElement('section');
      row.className = 'ops-between';
      row.setAttribute('role', 'listitem');
      row.innerHTML = '<div><bdi></bdi><br><small></small></div><button type="button" class="text">Download</button>';
      row.querySelector('bdi').textContent = name;
      row.querySelector('small').textContent = `${file.label} · ${fileSize(file.blob.size)}`;
      const button = row.querySelector('button');
      button.setAttribute('aria-label', `Download ${name}`);
      button.onclick = () => download(file.blob, name);
      panel.append(row);
    }
    display(snapshot);
    zip.onclick = async () => {
      zip.disabled = true;
      zip.textContent = 'Preparing ZIP…';
      alert.textContent = '';
      try {
        await downloadSubmittedZip({ id: snapshot.id, files: selected.files });
      } catch (error) {
        if (!(error instanceof DOMException || error instanceof RangeError || error instanceof TypeError)) throw error;
        alert.textContent = `Couldn’t prepare the ZIP. ${error.message}`;
      } finally {
        zip.disabled = false;
        zip.textContent = 'Download ZIP';
      }
    };
  }

  return { save, list, show, get: fileStore.get.bind(fileStore), set: fileStore.set.bind(fileStore) };
})();
