// The guided walk's questions (Gal, Nov 30; mock-up mockups/home-guided-2026-11-30). One plain question per section, each
// driving Vision's real control, so the phone changes as the merchant answers. A section with nothing worth asking gets
// "Keep it as it is / Change it": Change opens Vision's real settings beside the card (progressive disclosure).
//
// question = { title, why, kind: 'thumbs' | 'choice' | 'change' | 'toggle' | 'name', options: [[value, label, sub|img]],
//              get(), set(value), more (Vision has deeper settings), removable, warn, label (toggle) }
const asset = file => `${import.meta.env?.BASE_URL || '/'}guided/${file}`;

// Pictures for the "Add more" tiles: real captures of what each section looks like on the phone.
export const TILE_IMG = {
  home: {
    'promo-cards': 'new-promo-cards.png', social: 'new-social.png', 'jf-shop': 'new-jf-shop.png', 'menu-reels': 'new-menu-reels.png',
    'jf-punch': 'sec-jf-punch-cards.png', 'jf-gifts': 'sec-jf-gifts-cards.png', profile: 'sec-profile-ring.png',
    'new:promo': 'new-promo-cards.png', 'new:divider': 'new-new_divider.png', 'new:image': 'new-new_image.png',
  },
  rewards: {
    gifts: 'rw-gifts-plain.png', points: 'rw-points-sample.png', punch: 'rw-punch-coffee.png',
    'new:text': 'rw-new-text.png', 'new:promo': 'rw-new-promo.png', 'new:image': 'rw-new-image.png',
  },
};
export const tileImg = (screen, key) => TILE_IMG[screen]?.[key] ? asset(TILE_IMG[screen][key]) : null;

// A small picture of each section, in place of numbers in the lists (Gal, Nov 30: numbers read as steps). It follows the
// section's current look where the walk asks about one.
const active = (selector, attr) => document.querySelector(`${selector}.active`)?.dataset[attr];
// The points row with the brand header on (Dec 1): a small picture of the header itself, since it isn't a card any more.
const BRAND_HEAD_THUMB = `data:image/svg+xml;charset=utf-8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 72"><rect width="120" height="72" fill="#efe6f8"/><rect x="30" y="6" width="60" height="70" rx="9" fill="#fff"/><path d="M30 15a9 9 0 0 1 9-9h42a9 9 0 0 1 9 9v21a10 10 0 0 1-10 10H40a10 10 0 0 1-10-10z" fill="#6d28d9"/><rect x="36" y="11" width="10" height="10" rx="3" fill="#fff"/><rect x="50" y="14" width="22" height="4" rx="2" fill="#fff" opacity=".85"/><rect x="36" y="27" width="24" height="5" rx="2.5" fill="#fff"/><rect x="36" y="37" width="44" height="3" rx="1.5" fill="#fff" opacity=".5"/><rect x="36" y="52" width="48" height="7" rx="3" fill="#d9cdee"/><rect x="36" y="62" width="30" height="7" rx="3" fill="#d9cdee"/></svg>')}`;
const brandHeadOn = () => !!document.querySelector('#app-shell .app-page[data-page="home"].jf-brand-head');
export function rowThumb(screen, key, kind) {
  if (screen === 'rewards') {
    const file = { gifts: 'rw-gifts-plain.png', points: 'rw-points-sample.png', punch: 'rw-punch-coffee.png', text: 'rw-new-text.png', promo: 'rw-new-promo.png', image: 'rw-new-image.png' }[kind];
    return file ? asset(file) : null;
  }
  if (key === 'profile' && brandHeadOn()) return BRAND_HEAD_THUMB;
  if (/^promo-cards(-\d+)?$/.test(key)) return asset('new-promo-cards.png');
  if (/^text-divider-\d+$/.test(key)) return asset('new-new_divider.png');
  if (/^image-banner-\d+$/.test(key)) return asset('new-new_image.png');
  const live = {
    profile: () => `sec-profile-${active('[data-bind-radio="loyalty-layout"]', 'value') || 'ring'}.png`,
    'jf-gifts': () => `sec-jf-gifts-${document.querySelector('.cp-detail[data-detail="jf-gifts"] .jf-block-layout .active')?.dataset.jfLayout || 'cards'}.png`,
    'jf-punch': () => 'sec-jf-punch-cards.png', 'jf-shop': () => 'new-jf-shop.png', social: () => 'new-social.png', 'menu-reels': () => 'new-menu-reels.png',
    'order-again': () => `sec-order-again-${active('[data-oa-layout]', 'oaLayout') || 'hero'}.png`,
    'top-items': () => `sec-top-items-${active('[data-ti-layout]', 'tiLayout') || 'carousel'}.png`,
    'menu-categories': () => `sec-menu-categories-${active('[data-mc-cols]', 'mcCols') || '3'}.png`,
    'promo-webview': () => 'sec-promo-webview.png',
  }[key];
  return live ? asset(live()) : null;
}

const keepOrChange = (name, why, extra = {}) => ({ kind: 'change', title: `Want to change the ${name}?`, why, ...extra });

export function homeQuestion(key, { adapter }) {
  const blockLayout = id => document.querySelector(`.cp-detail[data-detail="jf-${id}"] .jf-block-layout`);
  const layoutQ = (id, name, thumbs) => ({
    title: `How should ${name} look?`,
    why: `Hub decides what each Member sees. You choose how ${name} shows it.`,
    kind: thumbs ? 'thumbs' : 'choice',
    options: thumbs ? [['cards', 'Side by side', asset(`sec-jf-${id}-cards.png`)], ['list', 'One under another', asset(`sec-jf-${id}-list.png`)], ['carousel', 'Swipe row', asset(`sec-jf-${id}-carousel.png`)]]
      : [['cards', 'Side by side', 'Two cards in a row'], ['list', 'One under another', 'A card per row'], ['carousel', 'Swipe row', 'Cards Members swipe through']],
    get: () => blockLayout(id)?.querySelector('.active')?.dataset.jfLayout || 'cards',
    set: value => blockLayout(id)?.querySelector(`[data-jf-layout="${value}"]`)?.click(),
    more: true, removable: true, asks: 'layout',
  });
  if (key === 'profile' && adapter.isBrandHead?.()) return {
    // Brand header (Dec 1): the points live in the header, so moving or removing them is a Home layout choice in Branding.
    kind: 'html', title: 'Your points header', why: 'Members see their points first, in your brand color. As they scroll, it folds into a slim bar that stays on top.',
    body: '<p class="jf-wk-note">To move the points or take them off Home, switch Home layout to Classic in Branding.</p><button type="button" class="jf-qlink jf-wk-goto" data-j-action="task" data-value="branding">Go to Branding →</button>',
    more: true, moreWhat: 'greeting, points look, QR button',
  };
  if (key === 'profile') {
    const radio = value => document.querySelector(`[data-bind-radio="loyalty-layout"][data-value="${value}"]`);
    return {
      title: 'How should Members see their points?', why: 'Their points come from Hub. You choose how the card shows them.', kind: 'thumbs',
      options: [['ring', 'Ring', asset('sec-profile-ring.png')], ['bar', 'Bar', asset('sec-profile-bar.png')], ['minimal', 'Just the number', asset('sec-profile-minimal.png')]],
      get: () => document.querySelector('[data-bind-radio="loyalty-layout"].active')?.dataset.value || 'ring',
      set: value => radio(value)?.click(),
      more: true, moreWhat: 'greeting, QR button, wallet pass',
    };
  }
  if (key === 'jf-gifts') return layoutQ('gifts', 'Gifts & Deals', true);
  // Ordering sections (Gal, Nov 30: every section is customizable). Before ordering is connected they show sample dishes.
  const sample = adapter.rows().find(r => r.key === key)?.locked ? ' Until you connect online ordering, Members see sample dishes here.' : '';
  const radios = (attr, value) => document.querySelector(`[data-${attr}="${value}"]`)?.click();
  if (key === 'top-items') return {
    title: 'How should Top Items look?', why: `Your most popular dishes, from your ordering provider.${sample}`, kind: 'thumbs',
    options: [['carousel', 'Swipe through them', asset('sec-top-items-carousel.png')], ['grid', 'A grid', asset('sec-top-items-grid.png')]],
    get: () => active('[data-ti-layout]', 'tiLayout') || 'carousel', set: value => radios('ti-layout', value), more: true, moreWhat: 'title, prices, “See all” link',
  };
  if (key === 'order-again') return {
    title: 'How should Order Again look?', why: `Their last order, ready to order again in one tap.${sample}`, kind: 'thumbs',
    options: [['hero', 'A big card', asset('sec-order-again-hero.png')], ['strip', 'A small strip', asset('sec-order-again-strip.png')]],
    get: () => active('[data-oa-layout]', 'oaLayout') || 'hero', set: value => radios('oa-layout', value), more: true, moreWhat: 'photo, order date, button label, empty state',
  };
  if (key === 'menu-categories') return {
    title: 'How many menu tiles in a row?', why: `Your menu categories as photo tiles.${sample}`, kind: 'thumbs',
    options: [['2', 'Two, bigger photos', asset('sec-menu-categories-2.png')], ['3', 'Three, see more at once', asset('sec-menu-categories-3.png')]],
    get: () => active('[data-mc-cols]', 'mcCols') || '3', set: value => radios('mc-cols', value), more: true,
  };
  if (key === 'jf-shop') return layoutQ('shop', 'the Point Shop', false);
  // Keeping or dropping the Punch Card is the row's trash can now (Gal, Dec 1), so its question is about how it looks.
  // Image banner (Dec 9): one question, its layout. Photo, headline, tap action and button text are behind "Change it".
  const banner = key.match(/^image-banner-(\d+)$/);
  if (banner) return {
    title: 'How should the banner look?', why: 'Your photo with a headline and a button. Members tap it to go where you choose.', kind: 'choice',
    options: [['wide', 'Wide', 'Photo, words under it'], ['tall', 'Tall', 'A taller photo'], ['cover', 'Cover', 'Words on the photo']],
    get: () => document.querySelector(`#device-frame [data-widget="${key}"]`)?.dataset.hbLayout || 'wide',
    set: value => document.querySelector(`.cp-detail[data-detail="imgbanner-${banner[1]}"] [data-hb-layout="${value}"]`)?.click(),
    more: true, moreWhat: 'photo, headline, tap action, button text', removable: true,
  };
  if (key === 'jf-punch') return { ...layoutQ('punch', 'the Punch Card', false),
    options: [['cards', 'Full cards', 'Each card with its stamps'], ['list', 'List', 'A slim progress bar per card'], ['carousel', 'Swipe row', 'Cards Members swipe through']] };
  return keepOrChange(adapter.rows().find(r => r.key === key)?.name || 'section', 'Members see it as it is on your phone. Change it to pick its photo, words or layout.', { removable: true });
}

let samplePoints = null;
export function rewardsQuestion(key, { adapter, ctx }) {
  if (key === 'screen-name') return {
    title: 'What should Members call this screen?', why: 'It’s on the menu bar and at the top of the screen. Keep “Rewards”, or use the word you use at the counter.', kind: 'name',
    get: () => adapter.screenName(), set: value => adapter.rename(value),
  };
  // Gifts and Point Shop (Dec 9): the Member's Hub items as a swipe row or a list, both with "View all".
  const rwLayoutQ = (name, why, extra = {}) => ({
    title: `How should ${name} look?`, why, kind: 'choice',
    options: [['carousel', 'Swipe row', 'Items side by side, with “View all”'], ['list', 'List', 'Up to 3 items, one under another, with “View all”']],
    get: () => ctx?.rwTiles?.[key]?.layout || 'carousel',
    set: value => ctx?.rwSetLayout?.(key, value),
    more: true, asks: 'layout', ...extra,
  });
  if (key === 'gifts') return rwLayoutQ('My Gifts', 'Hub decides which Gifts each Member has. You choose how Rewards shows them.');
  if (key === 'points') {
    samplePoints ??= ctx?.rwTiles?.points?.headline || '';
    const headline = ctx?.rwTiles?.points?.headline || '';
    return rwLayoutQ('the Point Shop', 'The items and prices come from Hub. You choose how Rewards shows them.',
      { warn: headline && headline === samplePoints && ctx?.rwTiles?.points?.layout === 'card' ? `It says “${headline}”, which is sample text. Change it to how your Members earn points.` : '' });
  }
  if (key === 'punch') return keepOrChange('Punch Card', 'Hub runs the stamps toward a free item. The card is yours: its headline and description.');
  return keepOrChange(adapter.rows().find(r => r.key === key)?.name || 'section', 'Members see it as it is on your phone. Change it to edit its words, photo or button.', { removable: true });
}
