// Question 5 cards: a small picture of each starting Home, cropped like the top of a phone. Each one follows its template's
// real header, look and section order (home-templates.js) and uses the merchant's own color, logo and name.
import { esc } from '../journey-copy.js';
import { SAMPLE_BALANCE, SAMPLE_GIFTS, SAMPLE_SHOP, formatPoints } from '../../prototype/hubSamples.js';

const reel = name => `${import.meta.env.BASE_URL}reels/reel-${name}.jpg`;
const pic = (src, cls = '') => `<i class="ht-pic ${cls}" style="background-image:url(${esc(src)})"></i>`;
const points = `<span class="ht-points"><span><small>Points</small><b>${formatPoints(SAMPLE_BALANCE)}</b></span><i class="ht-ring"></i></span>`;
const gifts = cls => `<span class="ht-sec ${cls || ''}"><b>Gifts &amp; Deals</b><span class="ht-two">${SAMPLE_GIFTS.slice(0, 2).map(gift => pic(gift.photo)).join('')}</span></span>`;
const stamps = `<span class="ht-sec ht-card"><b>Punch Card<em>7 of 10</em></b><span class="ht-stamps">${Array.from({ length: 10 }, (_, i) => `<i class="${i < 7 ? 'on' : ''}"></i>`).join('')}</span></span>`;
const menu = `<span class="ht-sec"><b>Menu</b><span class="ht-two ht-menu">${[['Burgers', reel('burger')], ['Bowls', reel('poke')], ['Ramen', reel('ramen')], ['Salads', SAMPLE_SHOP[1].photo]].map(([name, src]) => `<span>${pic(src)}<small>${name}</small></span>`).join('')}</span></span>`;
const again = `<span class="ht-sec ht-card"><b>Order again</b><span class="ht-again">${pic(reel('ramen'))}<span><b>Wagyu Ramen</b><small>$22.00</small></span></span><span class="ht-btn">Reorder</span></span>`;

export function homeThumb(key, { name, initials, logo }) {
  const mark = `<i class="ht-logo${logo ? ' has-img' : ''}"${logo ? ` style="background-image:${esc(logo)}"` : ''}>${logo ? '' : esc(initials)}</i>`;
  const left = `<span class="ht-top">${mark}<b>${esc(name)}</b></span>`;
  const center = `<span class="ht-top is-center">${mark}<b>${esc(name)}</b></span>`;
  const brand = body => `<span class="ht-brand">${left}${points}</span><span class="ht-sheet">${body}</span>`;
  const body = {
    rewards: () => brand(gifts() + stamps),
    gifts: () => `<span class="ht-top is-center">${mark}</span>${points}${gifts('is-tall')}`,
    stamps: () => center + stamps + gifts(),
    shortcuts: () => left + again + points,
    menu: () => brand(menu),
    photo: () => `${pic(reel('ramen'), 'ht-full')}${center}<span class="ht-btn">Order now</span>`,
  }[key];
  return `<span class="ht of-${key}" aria-hidden="true">${body ? body() : ''}</span>`;
}
