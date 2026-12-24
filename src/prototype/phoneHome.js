// A made-up phone home screen for "Preview app opening": the merchant's app sits among everyday apps (generic icons, no
// real brands), so the preview starts where a Member does.
const g = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const APPS = [
  ['Calendar', '#f2554a,#d93a34', '<rect x="4" y="5.5" width="16" height="14" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>'],
  ['Photos', '#ffb648,#f0776a', '<rect x="4" y="5" width="16" height="14" rx="2.5"/><path d="m4.500 16 4.500-4 3.500 3 3-2.500 4 3.500"/><circle cx="15.500" cy="9" r="1.300"/>'],
  ['Camera', '#8a8f9c,#565b69', '<path d="M4 8h3.500l1.500-2.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.200"/>'],
  ['Weather', '#5db7f5,#2f7fe0', '<circle cx="9" cy="9" r="3"/><path d="M8 18.500h8.500a3 3 0 0 0 .3-6 4.500 4.500 0 0 0-8.500 1A2.600 2.600 0 0 0 8 18.500z"/>'],
  ['Maps', '#5fcf86,#2b9f63', '<path d="M12 20.500s-6-5.200-6-10.200a6 6 0 0 1 12 0c0 5-6 10.200-6 10.200z"/><circle cx="12" cy="10.300" r="2"/>'],
  ['Notes', '#ffd65c,#f0ac22', '<path d="M6 4.500h12v15H6zM9 9h6M9 12.500h6M9 16h3"/>'],
  ['Music', '#fb6fa0,#e0386e', '<path d="M9.500 17V6.500l8-1.800V15"/><circle cx="7.300" cy="17" r="2.200"/><circle cx="15.300" cy="15" r="2.200"/>'],
  ['Clock', '#3a3d4a,#17181f', '<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>'],
  ['Fitness', '#7bd66b,#3aa04a', '<path d="M4 12h3.500l2-5 4 10 2.300-5H20"/>'],
  ['Wallet', '#4a5268,#262b3a', '<rect x="4" y="6.500" width="16" height="12" rx="2.500"/><path d="M4 10.500h16M15.500 14.500h1.500"/>'],
  null, // the merchant's app
];
const DOCK = [
  ['Phone', '#6bdc7c,#2fb350', '<path d="M7 4.500 9.500 9l-1.800 1.700a11 11 0 0 0 5.600 5.600L15 14.500l4.500 2.500c0 1.700-1.200 3-3 3C10 20 4 14 4 7.500c0-1.800 1.300-3 3-3z"/>'],
  ['Messages', '#74b6ff,#2f7bf2', '<path d="M4.500 5.500h15v10.500H11l-4 3.500v-3.500H4.500z"/>'],
  ['Browser', '#6ac8f0,#2a86c9', '<circle cx="12" cy="12" r="8"/><path d="m15.500 8.500-2.200 4.800-4.800 2.200 2.200-4.800z"/>'],
  ['Mail', '#7f9dfb,#4a63e0', '<rect x="4" y="6" width="16" height="12" rx="2"/><path d="m4.500 7.500 7.500 6 7.500-6"/>'],
];
const tile = ([name, colors, path], label = true) => `<div class="ph-app"><span class="ph-icon" style="background:linear-gradient(160deg,${colors})">${g(path)}</span>${label ? `<small>${name}</small>` : ''}</div>`;

export function phoneHome({ name, initials, logo }) {
  const el = document.createElement('div');
  el.className = 'phone-home';
  el.setAttribute('aria-hidden', 'true');
  const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  el.innerHTML = `<div class="ph-time">${time}</div>
    <div class="ph-grid">${APPS.map((app) => app ? tile(app) : '<div class="ph-app is-mine"><span class="ph-icon"></span><small></small></div>').join('')}</div>
    <div class="ph-dock">${DOCK.map((app) => tile(app, false)).join('')}</div><i class="ph-finger"></i>`;
  const mine = el.querySelector('.is-mine');
  const icon = mine.querySelector('.ph-icon');
  if (logo) { icon.classList.add('has-logo'); icon.style.backgroundImage = logo; } else icon.textContent = initials;
  mine.querySelector('small').textContent = name;
  return el;
}
