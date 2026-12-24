// Top Items ("Popular right now") is out of every Home: not feasible for dev (Gal, Dec 8).
// Question 5 starting Homes (Gal, 2026-11-26): built only from existing Home widgets, plus the two Home widgets she
// approved (Gifts & Deals, Punch Card). The online-ordering promo card is Vision's `promo-webview` widget.
export const ORDER_CARD = 'promo-webview';
// Need in-app (native) ordering. With a website link these aren't available and the Home falls back to the Order online card.
export const NEEDS_NATIVE = ['order-again', 'menu-categories'];
const NATIVE_NOTE = 'Order Again and Menu need in-app ordering. With a website link, your Home starts with the Order online card instead.';
const WEBSITE_NOTE = 'With a website link, Order Again and Menu aren’t available, so this Home starts with the Order online card.';
const homes = {
  shortcuts: { title: 'Order the usual', short: 'Last order first', icon: 'reorder', tile: 'Their last order first, then their points.', rows: ['order-again', 'profile'], native: true },
  // Brand header (Gal and Celia, Dec 1; Celia's "Split-Header Hero"): the Member's points sit at the top, in the brand color.
  menu: { title: 'Browse the menu', short: 'Points, then your menu', icon: 'menu', tile: 'Their points in your brand header, then your menu.', rows: ['profile', 'menu-categories'], native: true, layout: 'brand' },
  photo: { title: 'Go straight to Order', short: 'One full-screen photo', icon: 'photo', tile: 'One full-screen photo with an Order button.', rows: [ORDER_CARD],
    note: 'As the only section, the card fills the screen. In the builder you can put the button at the top, center or bottom.' },
  rewards: { title: 'Check my rewards', short: 'Points in a bold header', icon: 'points', tile: 'Their points in your brand header, then Gifts and the Punch Card.', rows: ['profile', 'jf-gifts', 'jf-punch'], layout: 'brand' },
  gifts: { title: 'Find a Gift', short: 'Gift photos up front', icon: 'gifts', tile: 'Their points, then the Gifts and Deals to use today.', rows: ['profile', 'jf-gifts'] },
  stamps: { title: 'Fill my Punch Card', short: 'Punch Card first', icon: 'punch', tile: 'The Punch Card first, then Gifts and Deals.', rows: ['jf-punch', 'jf-gifts'] },
};
// Each Home's look (Gal, 2026-11-26), set through the builder's own Branding controls: logo position and size (slider
// 30–120), "Show business name", and the app background. Colors are tones of the merchant's own app color (or the
// second color found in their logo); they never replace the app color, logo, name text or languages.
// palette = card, menu bar and text colors (Vision's "Cards and bars"), checked against Vision's contrast rules before use.
const looks = {
  shortcuts: { logo: 'left', size: 40, name: true, palette: 'bright', bg: { mode: 'solid', from: 'soft' } },
  // A light page under the brand header, so the header stands out (Dec 1; it was a dark menu board before).
  menu: { logo: 'left', size: 45, name: true, palette: 'bright', bg: { mode: 'solid', from: 'soft' } },
  photo: { logo: 'center', size: 110, name: true, palette: 'dark', bg: { mode: 'solid', from: 'dark1' } },
  rewards: { logo: 'left', size: 55, name: true, palette: 'brand', bg: { mode: 'gradient', direction: 135, from: 'glow', to: 'second' } },
  gifts: { logo: 'center', size: 40, name: false, palette: 'warm', bg: { mode: 'gradient', direction: 45, from: 'warm', to: 'glow', grain: true } },
  stamps: { logo: 'center', size: 60, name: true, palette: 'paper', bg: { mode: 'solid', from: 'soft', grain: true } },
};
// A dark palette that fails contrast with the merchant's color falls back to this.
export const brightFallback = { palette: 'bright', bg: { mode: 'gradient', direction: 180, from: 'glow', to: 'white' } };
export const homeLook = key => looks[key];
// With online ordering every Home leads with ordering; "Check my rewards" (no ordering) is for Homes without it (Celia and Gal, Dec 1).
export const templateKeys = offered => offered ? ['shortcuts', 'menu', 'photo'] : ['rewards', 'gifts', 'stamps'];
export const homeTemplate = key => homes[key];
// Classic (a light header; points are a card) or the brand header. A template starts with its own; Branding › Home layout changes it.
export const homeLayoutOf = key => homes[key]?.layout || 'classic';
export const homeNote = (key, kind) => homes[key].native ? (kind === 'website' ? WEBSITE_NOTE : NATIVE_NOTE) : homes[key].note || '';
// Website ordering: the first in-app-only section becomes the Order online card; the other in-app-only sections drop out.
export function nativeFallback(rows) {
  if (!rows.some(row => NEEDS_NATIVE.includes(row))) return rows;
  const at = rows.findIndex(row => NEEDS_NATIVE.includes(row));
  const kept = rows.filter(row => !NEEDS_NATIVE.includes(row) && row !== ORDER_CARD);
  kept.splice(Math.min(at, kept.length), 0, ORDER_CARD);
  return kept;
}
// Plain names for the read-only "What Members see on this Home" list: [name, what it shows].
export const homeSectionInfo = {
  'order-again': ['Order Again', 'their last order, ready to reorder'],
  'top-items': ['Top Items', 'your most popular dishes'],
  'menu-categories': ['Menu', 'your menu categories'],
  profile: ['Points card', 'points and progress to the next reward'],
  'jf-gifts': ['Gifts & Deals', 'benefits Members can use today'],
  'jf-punch': ['Punch Card', 'stamps toward the next reward'],
  'jf-shop': ['Point Shop', 'what Members can get with their points'],
  [ORDER_CARD]: ['Order online card', 'a photo and an Order button'],
  'promo-cards': ['Featured promotions', 'offers and announcements'],
  social: ['Social links', 'links to your social pages'],
  'menu-reels': ['Menu reels', 'short videos of your menu'],
};
export const soloCardInfo = ['Order online card', 'one photo and an Order button, full screen'];
export const brandHeadInfo = ['Points in your header', 'their points in your brand color; it folds into a slim bar as they scroll'];
