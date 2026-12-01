// About Us, Our Story and Contact Us as list cards (Gal, Nov 29): the SCREEN ADAPTER for a built-in content page.
// Its rows are the page's parts in Vision's fixed order (no drag: Vision renders them in that order). A part opens Vision's
// real page editor beside the card, narrowed to that part. Removing a part uses Vision's own rule ("leave it empty to hide
// it", or its Show switch), and the text is kept aside so adding the part back restores it, so the phone, Review and
// translations always match what Members would see.
import { sampleFields } from './sample-details.js';
import './about-list.css';
// The parts whose text can still be Vision's example ("Sample details"). The Top banner's lines are starter text (Dec 1).
const SAMPLE_OF = { text: ['sectionP1', 'sectionP2'], quote: ['quoteText'], direct: ['direct.0.value', 'direct.1.value'] };

const PARTS = {
  about: ['hero', 'text', 'values', 'quote', 'buttons'],
  story: ['hero', 'text', 'values', 'quote', 'buttons'],
  contact: ['hero', 'direct', 'feedback'],
};
const INFO = {
  hero: { name: 'Top banner', what: 'A photo, a heading and a few lines', question: 'What should Members see first?', head: 'Hero banner', fields: ['headline', 'description'], image: true },
  text: { name: 'More about you', what: 'A heading and up to two paragraphs', question: 'What else should Members know?', head: 'Text section', fields: ['sectionHeading', 'sectionP1', 'sectionP2'],
    sample: { sectionHeading: 'Something to come back to', sectionP1: 'Your favourites, a warm welcome, and a little something extra every time you visit.' } },
  values: { name: 'Core values', what: 'Up to three things you stand for', question: 'What do you stand for?', head: 'Core values', toggle: 'showValues',
    fields: ['values.0.title', 'values.0.desc', 'values.1.title', 'values.1.desc', 'values.2.title', 'values.2.desc'],
    sample: { 'values.0.title': 'Fresh ideas', 'values.0.desc': 'Seasonal favourites and something new to try.', 'values.1.title': 'A warm welcome', 'values.1.desc': 'A familiar place for every kind of occasion.' } },
  quote: { name: 'Founder quote', what: 'A few words from you, with your name', question: 'What would you like to tell Members?', head: 'Founder quote', toggle: 'showQuote',
    fields: ['quoteText', 'quoteName', 'quoteRole'], sample: { quoteText: 'We wanted to build more than a place to eat. We wanted a place where people feel at home.' } },
  buttons: { name: 'Buttons', what: 'Up to two buttons at the bottom', question: 'What should the buttons say?', head: 'Buttons', fields: ['cta1', 'cta2'], sample: { cta1: 'Explore your rewards' } },
  direct: { name: 'Ways to reach you', what: 'Phone, email and your branches', question: 'How can Members reach you?', head: 'Direct contact',
    fields: ['direct.0.title', 'direct.0.value', 'direct.1.title', 'direct.1.value', 'direct.2.title', 'direct.2.value'] },
  feedback: { name: 'Feedback', what: 'A button that asks Members how their visit was', question: 'Want to hear how the visit was?', head: 'Feedback', fields: ['feedbackHeading', 'feedbackButton'],
    sample: { feedbackHeading: 'How was your visit?', feedbackButton: 'Leave feedback' } },
};
const TITLES = { about: 'About Us', story: 'Our Story', contact: 'Contact Us' };

const has = value => String(value ?? '').trim().length > 0;
const getPath = (obj, path) => path.split('.').reduce((at, part) => at?.[part], obj);
const fire = el => el.dispatchEvent(new Event('input', { bubbles: true }));

export function createPageAdapter({ model, page }) {
  const PAGE = `#app-shell .app-page[data-page="${page}"]`;
  const stash = {};
  let defaults = null;
  let observed = null;

  const data = () => window.exportBuiltInPages?.().pages?.[page] || {};
  const editor = () => document.querySelector(`.cp-detail[data-detail="bp-${page}"]`);
  const field = path => editor()?.querySelector(`[data-bp-field="${path}"]`);
  const toggle = name => editor()?.querySelector(`[data-bp-toggle="${name}"]`);

  function isOn(part, d = data()) {
    if (part === 'hero') return !!d.image || has(d.headline) || has(d.description);
    if (part === 'text') return has(d.sectionHeading) || has(d.sectionP1) || has(d.sectionP2);
    if (part === 'values') return !!d.showValues && (d.values || []).some(v => has(v.title) || has(v.desc));
    if (part === 'quote') return !!d.showQuote && has(d.quoteText);
    if (part === 'buttons') return has(d.cta1) || has(d.cta2);
    if (part === 'direct') return (d.direct || []).some(row => has(row.title) || has(row.value));
    if (part === 'feedback') return has(d.feedbackButton);
    return false;
  }

  // Phone parts get data-jf-part, so the badges and outlines know what a row stands for. Vision re-renders the page's
  // content on every edit, so this runs again whenever it does. It walks Vision's render order (builtinPages.js).
  function tag() {
    const content = document.querySelector(`${PAGE} .member-story-content`);
    if (!content) return;
    if (observed !== content) { observed = content; new MutationObserver(tag).observe(content, { childList: true }); }
    const d = data(), kids = [...content.children].filter(el => !el.classList.contains('px-sample-label'));
    let i = 0;
    const take = (part, n) => { for (let k = 0; k < n && i < kids.length; k += 1) kids[i++].dataset.jfPart = part; };
    take('hero', (d.image ? 1 : 0) + (has(d.headline) ? 1 : 0) + (has(d.description) ? 1 : 0));
    if (page === 'contact') {
      while (i < kids.length) { const el = kids[i]; el.dataset.jfPart = el.matches('.member-contact-list') ? 'direct' : 'feedback'; i += 1; }
      return;
    }
    if (isOn('text', d)) take('text', (has(d.sectionHeading) ? 1 : 0) + (has(d.sectionP1) ? 1 : 0) + (has(d.sectionP2) ? 1 : 0));
    if (isOn('values', d)) take('values', (has(d.valuesHeading) ? 1 : 0) + 1);
    if (isOn('quote', d)) take('quote', 1 + (has(d.quoteName) || has(d.quoteRole) ? 1 : 0));
    while (i < kids.length) kids[i++].dataset.jfPart = 'buttons';
  }

  // The part's section only, in Vision's editor (the rest is hidden while the guided card is on screen).
  function narrow(node, part) {
    node.classList.add('jf-bp-focus');
    node.querySelectorAll(':scope > .cp-section').forEach(section => {
      const on = section.querySelector('.cp-head-row')?.textContent.trim().startsWith(INFO[part].head);
      section.classList.toggle('jf-bp-on', !!on);
      if (on) section.classList.add('open');
    });
  }

  function remember(part) {
    const d = data(), info = INFO[part];
    stash[part] = { image: info.image ? d.image : undefined, fields: Object.fromEntries((info.fields || []).map(path => [path, getPath(d, path) ?? ''])) };
  }
  function setField(path, value) {
    const input = field(path);
    if (!input || input.value === value) return;
    input.value = value;
    fire(input);
  }
  function setToggle(name, on) {
    const el = toggle(name);
    if (el && el.classList.contains('on') !== on) el.click();
  }

  function remove(part) {
    const info = INFO[part];
    remember(part);
    // A part with its own Show switch is only switched off; its text stays in Vision's editor.
    if (info.toggle) setToggle(info.toggle, false);
    else (info.fields || []).forEach(path => setField(path, ''));
    if (info.image && data().image) editor()?.querySelector('[data-bp-image-remove]')?.click();
  }
  function commit(part) {
    const info = INFO[part];
    if (!info || isOn(part)) return part;
    defaults ||= window.exportBuiltInPages?.().pages?.[page] || {};
    const saved = stash[part];
    // Fill only what's empty: text already in the editor (a switched-off part's) is the merchant's own.
    (info.fields || []).forEach(path => { if (!has(getPath(data(), path))) setField(path, saved?.fields?.[path] || getPath(defaults, path) || info.sample?.[path] || ''); });
    if (info.toggle) setToggle(info.toggle, true);
    if (info.image && saved?.image) window.importBuiltInPages?.({ pages: { [page]: { image: saved.image } } });
    delete stash[part];
    return isOn(part) ? part : null;
  }

  function rows() {
    // Remember the starting copy once, so a part added back later never comes back empty.
    defaults ||= JSON.parse(JSON.stringify(data()));
    tag();
    const on = PARTS[page].filter(part => isOn(part));
    return on.map(part => ({
      key: part, name: INFO[part].name, what: INFO[part].what, question: INFO[part].question,
      pinned: false, locked: false, editable: true, sample: !!SAMPLE_OF[part] && sampleFields(page, SAMPLE_OF[part]).length > 0,
      // Every part has a trash can (Gal, Dec 1), the Top banner and the last part too; "Add a part" puts it back as it was.
      removable: true,
    }));
  }

  return {
    screen: page,
    home: page,
    get noun() { return model.label(page) || TITLES[page]; },
    get title() { return `This is your ${model.label(page) || TITLES[page]} page`; },
    intro: 'Members see these parts from top to bottom. Click one to fill it in on the right.',
    itemNoun: ['part', 'parts'],
    addLabel: 'Add a part',
    groups: ['Parts you can add'],
    sortable: false,
    previewable: false,
    rows,
    target: part => `${PAGE} [data-jf-part="${part}"]`,
    reorder: () => {},
    addable: () => PARTS[page].filter(part => !isOn(part)).map(part => ({ key: part, name: INFO[part].name, what: INFO[part].what, group: 'Parts you can add', locked: false })),
    lockNote: () => null,
    // Adding a part is instant and undoable, so pointing at one doesn't preview it.
    preview: () => null,
    clearPreview: () => {},
    previewKey: () => null,
    commit,
    remove,
    undoRemove: part => { commit(part); },
    panel(part) {
      if (!INFO[part]) return null;
      return {
        open() {
          window.openBuiltInPageEditor?.(page);
          const node = editor();
          if (node) narrow(node, part);
          return node;
        },
        fields: () => '',
        bind: () => null,
      };
    },
    valid() {
      if (!rows().length) return { ok: false, message: `${TITLES[page]} is empty. Add a part so Members have something to read.` };
      // About Us and Our Story need the Top banner's few lines: that's the story Members came to read. The message says
      // where, and its button opens the Top banner (Celia, Dec 1: "This alert is not clear").
      if (!model.valid(page)) return isOn('hero')
        ? { ok: false, key: 'hero', message: 'Members read your story first. Write two or three lines about you in the Top banner.', short: 'Add a few lines about you', action: 'Write it' }
        : { ok: false, message: 'Members read your story in the Top banner. Add it back from “Add a part”.' };
      return { ok: true };
    },
  };
}
