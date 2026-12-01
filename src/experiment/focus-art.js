import loyaltyImage from './assets/focus-loyalty-illustration.jpg';
import orderingImage from './assets/focus-ordering-illustration.jpg';

// Decorative because the radio tiles have their own labels.
export function focusArt(kind) {
  const src = kind === 'ordering' ? orderingImage : loyaltyImage;
  return `<img class="jf-focus-art" src="${src}" alt="" width="1145" height="768" draggable="false">`;
}
