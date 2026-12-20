import launchHtml from '../templates/live-launch.html?raw';
import { makeReviewPhone, phoneSnapshot } from '../prototype/reviewGallery.js';
import { esc } from './journey-copy.js';
import './live-launch.css';

const stores = { apple: 'App Store', google: 'Google Play' };

function prepareDialog(dialog) {
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape') event.stopPropagation();
  });
  dialog.addEventListener('click', event => {
    event.stopPropagation();
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.querySelector('.close').onclick = () => dialog.close();
}

function confetti(holder) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#3045ff', '#f49a22', '#00a984', '#ff6760', '#8960ee'];
  for (let i = 0; i < 34; i++) {
    const paper = document.createElement('i');
    const x = (i % 2 ? -1 : 1) * (42 + (i * 47) % 164);
    const y = -(28 + (i * 31) % 96);
    paper.style.cssText = `--dx:${x}px;--dy:${y}px;--roll:${x * 2}deg;--start:${305 + (i * 53) % 145}ms;background:${colors[i % colors.length]}`;
    holder.append(paper);
  }
}

function previewStore(launch, store, icon, payload) {
  const dialog = document.createElement('dialog');
  dialog.className = 'live-listing';
  dialog.setAttribute('aria-labelledby', 'live-listing-title');
  dialog.innerHTML = `<header><h2 id="live-listing-title">${stores[store]} · Demo listing</h2>
    <button type="button" class="close" aria-label="Close store preview" autofocus>×</button></header>
    <div class="live-store-identity">${icon}<bdi>${esc(launch.name)}</bdi></div>
    <div class="live-shots"></div>
    ${store === 'google' ? `<p><b>${esc(launch.copy.short)}</b></p>` : ''}
    <p>${esc(launch.copy.description)}</p><p>${esc(launch.copy.business)}</p>
    <small>Demo listing only. No app is available to install.</small>`;
  prepareDialog(dialog);
  const shots = dialog.querySelector('.live-shots');
  const urls = [];
  const fit = new ResizeObserver(entries => {
    for (const { target, contentRect } of entries) target.style.setProperty('--review-scale', contentRect.width / 360);
  });
  const frames = [];
  const send = frame => frame.contentWindow?.postMessage({ type: 'como:review:update', payload }, location.origin);
  function ready(event) {
    if (event.origin !== location.origin || event.data?.type !== 'como:review:ready') return;
    const frame = frames.find(item => item.contentWindow === event.source);
    if (frame) send(frame);
  }
  window.addEventListener('message', ready);
  dialog.onclose = () => {
    window.removeEventListener('message', ready);
    fit.disconnect();
    urls.forEach(url => URL.revokeObjectURL(url));
    dialog.remove();
  };
  document.body.append(dialog);
  dialog.showModal();
  for (const shot of launch.shots[store]) {
    if (typeof shot === 'number') {
      const wrapper = document.createElement('div');
      wrapper.className = 'review-phone-wrap';
      wrapper.inert = true;
      shots.append(wrapper);
      frames.push(makeReviewPhone(launch.screens[shot], wrapper, send));
      fit.observe(wrapper);
    } else {
      const image = new Image();
      image.alt = shot.name;
      image.src = URL.createObjectURL(shot.file);
      urls.push(image.src);
      shots.append(image);
    }
  }
}

export function initLiveLaunch(ctx, launch) {
  document.body.classList.add('has-live-app');
  document.body.insertAdjacentHTML('beforeend', launchHtml);
  const modal = document.getElementById('live-modal');
  const papers = modal.querySelector('#launch-papers');
  const initials = launch.name.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  const logo = launch.logo instanceof Blob ? URL.createObjectURL(launch.logo) : launch.logo;
  const icon = logo ? `<img class="store-icon" src="${esc(logo)}" alt="">`
    : `<span class="store-icon" aria-hidden="true">${esc(initials)}</span>`;
  const payload = { ...phoneSnapshot(ctx), fields: launch.design, fonts: [] };
  const date = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });
  prepareDialog(modal);
  modal.querySelector('#live-done').onclick = () => modal.close();
  modal.onclose = () => {
    papers.replaceChildren();
    document.querySelector('[data-live-details]')?.focus({ preventScroll: true });
  };
  modal.querySelector('.launch-identity').innerHTML = icon;
  modal.querySelector('.launch-history').innerHTML = `<dl>
    ${Object.entries(stores).map(([key, name]) =>
      `<div><dt>${name}</dt><dd><time datetime="${launch.live[key].toISOString()}">${date.format(launch.live[key])}</time></dd></div>`).join('')}
    <div><dt>Countries and regions</dt><dd>${esc(launch.countries)}</dd></div>
  </dl>`;
  for (const [key, label] of Object.entries(stores)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.innerHTML = `${label}<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M13 4h7v7M20 4 9 15m1-10H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5"/></svg>`;
    button.onclick = () => previewStore(launch, key, icon, payload);
    modal.querySelector('.live-stores').append(button);
  }
  function open(celebrate) {
    if (modal.open) return;
    modal.classList.toggle('first-visit', celebrate);
    modal.querySelector('.launch-sky').hidden = !celebrate;
    modal.querySelector('.launch-identity').hidden = celebrate;
    modal.querySelector('.launch-history').hidden = celebrate;
    modal.querySelector('#live-title').textContent = celebrate ? 'Your app is live!' : 'Live in both stores';
    modal.querySelector('#live-message').innerHTML = celebrate
      ? `Members can now download <bdi>${esc(launch.name)}</bdi> on iPhone and Android.`
      : `<bdi>${esc(launch.name)}</bdi>`;
    modal.querySelector('#live-done').textContent = celebrate ? 'Continue to editor' : 'Back to editor';
    if (celebrate) confetti(papers);
    modal.showModal();
    modal.scrollTop = 0;
  }
  document.getElementById('bridge-header').addEventListener('click', event => {
    if (event.target.closest('[data-live-details]')) open(false);
  });
  if (!launch.seen) requestAnimationFrame(() => open(true));
}
