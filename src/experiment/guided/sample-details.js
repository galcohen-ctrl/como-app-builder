// Sample details (Gal, Nov 29): Vision's built-in pages start with example text: a 555 phone number, an example.com email,
// a "$10" referral offer, a made-up story. A field that still holds it is flagged on the row that shows it ("Sample
// details"), and Review & submit won't continue while any is left in the app. The example text is whatever the page held
// when the editor started (captureSamples runs at start-up, before the merchant types anything).
// The Top banner's few lines on About Us and Our Story are starter text a merchant can keep (Gal, Dec 1: the step shouldn't
// open with a warning), so they aren't flagged; made-up contact details and offers still are.
const FIELDS = {
  about: { sectionP1: 'the text', sectionP2: 'the text', quoteText: 'the quote' },
  story: { sectionP1: 'the text', sectionP2: 'the text', quoteText: 'the quote' },
  contact: { 'direct.0.value': 'phone number', 'direct.1.value': 'email' },
  referral: { headline: 'offer', description: 'offer', termsText: 'terms' },
};
let sample = null;
const getPath = (obj, path) => path.split('.').reduce((at, part) => at?.[part], obj);
const pages = () => window.exportBuiltInPages?.().pages || null;

export function captureSamples() {
  if (!sample && pages()) sample = JSON.parse(JSON.stringify(pages()));
}

// The fields of a page (optionally only some of them) that still hold their example text.
export function sampleFields(page, only) {
  captureSamples();
  const now = pages()?.[page], was = sample?.[page], fields = FIELDS[page];
  if (!now || !was || !fields) return [];
  // Only text Members can see counts: a switched-off quote isn't on the page.
  const shown = path => path !== 'quoteText' || !!now.showQuote;
  return Object.keys(fields).filter(path => (!only || only.includes(path)) && shown(path) && String(getPath(now, path) ?? '').trim() && getPath(now, path) === getPath(was, path));
}

// What to replace, in words ("phone number", "email").
export function sampleWhat(page) {
  return [...new Set(sampleFields(page).map(path => FIELDS[page][path]))];
}
