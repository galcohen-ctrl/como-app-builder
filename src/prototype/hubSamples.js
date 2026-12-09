// Sample Hub content (Dec 9): one set of Gifts and Point Shop items shared by Home, Rewards, My Gifts, Point Shop and
// the two drawers, so every surface shows the same Member. Hub owns the real content; the merchant only edits presentation.
export const SAMPLE_BALANCE = 1240;

export const SAMPLE_GIFTS = [
  { kind: 'Birthday gift', name: 'Any handcrafted drink', when: 'Expires in 12 days', until: 'Dec 31, 2026', art: '', photo: 'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=500&q=70',
    terms: 'One handcrafted drink, any size. In store only. Can’t be combined with other offers. One per Member.' },
  { kind: 'Loyalty reward', name: 'Pastry on us', when: 'Valid for 30 days', until: 'Jan 14, 2027', art: 'lunch', photo: 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=500&q=70',
    terms: 'Any pastry from the counter. In store only. One per visit.' },
  { kind: 'Welcome gift', name: 'Free dessert', when: 'Valid for 14 days', until: 'Dec 23, 2026', art: 'bonus', photo: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=500&q=70',
    terms: 'Any dessert with a main course. In store only. One per Member.' },
];

export const SAMPLE_SHOP = [
  { name: 'Any regular drink', points: 450, art: '', photo: 'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=500&q=70' },
  { name: 'Lunch upgrade', points: 800, art: 'lunch', photo: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=500&q=70' },
  { name: 'Free dessert', points: 1000, art: 'bonus', photo: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=500&q=70' },
  // More points than the sample balance, so every surface shows the locked state ("260 pts to go").
  { name: 'Tasting event', points: 1500, art: 'event', photo: 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=500&q=70' },
];

const esc = value => String(value).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
export const formatPoints = n => n.toLocaleString('en-US');

// Written the way the browser serialises them, so callers that compare innerHTML don't rebuild on every render.
// One card for every layout (Dec 9): the photo, a tag (the Gift's kind or the item's price) and the copy. The container
// decides the look: Swipe row puts the copy on the photo, List makes it a row with a thumbnail, Cards a 2-column grid.
const art = item => `<div class="px-shop-art ${item.art}"${item.photo ? ` style="background-image:url(${esc(item.photo)})"` : ''}></div>`;
export const photoUrl = item => (item.photo ? `url("${item.photo}")` : '');
export function giftCardHtml(gift, i) {
  return `<div class="jf-car-card" data-jf-gift="" data-gift-i="${i}" role="button" tabindex="0" onclick="openModal('gift')">`
    + `${art(gift)}<span class="jf-car-tag">${esc(gift.kind)}</span><div class="jf-car-copy"><b>${esc(gift.name)}</b><span>${esc(gift.when)}</span></div></div>`;
}
export function shopCardHtml(item, i) {
  const short = item.points - SAMPLE_BALANCE;
  const meta = short > 0 ? `<span>${formatPoints(short)} pts to go</span>` : '';
  return `<div class="jf-car-card${short > 0 ? ' is-locked' : ''}" data-jf-shop="${i}" role="button" tabindex="0" onclick="openModal('shop-item')">`
    + `${art(item)}<span class="jf-car-tag">${formatPoints(item.points)} pts</span><div class="jf-car-copy"><b>${esc(item.name)}</b>${meta}</div></div>`;
}
