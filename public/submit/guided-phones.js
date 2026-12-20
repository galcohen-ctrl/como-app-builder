'use strict';
const screens = [
  ['home', 'Home'], ['rewards', 'Rewards'], ['locations', 'Locations'], ['menu', 'Menu'],
  ['more', 'More'], ['about', 'About us'], ['contact', 'Contact us'], ['account', 'My account']
];

const guidedPhones = (() => {
  const frames = () => document.querySelectorAll('iframe[data-guided-phone]');
  const resize = new ResizeObserver(entries => {
    for (const { target, contentRect } of entries) {
      if (contentRect.width) target.style.setProperty('--scale', contentRect.width / 360);
    }
  });
  let sample;
  let phone;

  function send(frame) {
    if (!phone || !frame.contentWindow) return;
    const submitted = frame.closest('#ops') || (frame.parentElement.id === 'big-phone' && !$('ops').hidden);
    const fields = submitted ? state.receipt?.design : app;
    if (!fields) return;
    frame.contentWindow.postMessage({ type: 'como:review:update', payload: { ...phone, fields } }, location.origin);
    frame.contentWindow.postMessage({ type: 'como:review:reset', page: frame.dataset.guidedPhone }, location.origin);
  }

  function usePhone(snapshot) {
    phone = { ...snapshot, fonts: [] };
    frames().forEach(send);
  }

  window.addEventListener('message', event => {
    if (event.origin !== location.origin || !event.source) return;
    if (event.data?.type === 'como:submit:sample' && event.source === sample?.contentWindow) {
      sample.remove();
      sample = null;
      usePhone(event.data.phone);
    } else if (event.data?.type === 'como:review:ready') {
      const frame = [...frames()].find(item => item.contentWindow === event.source);
      if (frame) send(frame);
    }
  });

  function sync() {
    if (phone) return frames().forEach(send);
    if (sample) return;
    if (builderDesign?.phone?.html) return usePhone(builderDesign.phone);
    sample = document.createElement('iframe');
    sample.style.display = 'none';
    sample.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    sample.src = '../?flow=review&submit-sample=1';
    document.body.append(sample);
  }

  function mountPhone(holder, i) {
    const [page, title] = screens[i];
    const frame = document.createElement('iframe');
    frame.title = `${title} live preview`;
    frame.dataset.guidedPhone = page;
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    frame.src = `../?review-screen=${page}`;
    holder.replaceChildren(frame);
    resize.observe(holder);
  }

  return { mountPhone, sync };
})();

function mount(holder, i) {
  guidedPhones.mountPhone(holder, i);
}

function syncPhones() {
  guidedPhones.sync();
}
