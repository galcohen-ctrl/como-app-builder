import { initComments } from './index.js';

const mountNode = document.createElement('div');
initComments({ mountNode });

// showModal() makes the rest of the document inert. Keep the same React root
// (and any pending draft) in the active dialog, or in the page when it closes.
const dialogs = [...document.querySelectorAll('dialog.dlg')];
function placeOverlay() {
  const host = dialogs.findLast(dialog => dialog.open) || document.body;
  if (mountNode.parentNode !== host) host.appendChild(mountNode);
}
const observer = new MutationObserver(placeOverlay);
dialogs.forEach(dialog => observer.observe(dialog, {
  attributes: true, attributeFilter: ['open'], childList: true,
}));
placeOverlay();
