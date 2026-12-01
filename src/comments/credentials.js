const TOKEN_KEY = 'hc_tok';
const NAME_KEY = 'hc_name';
const PINS_HIDDEN_KEY = 'hc_pins_hidden';

export function getGithubToken() {
  return window.localStorage.getItem(TOKEN_KEY) || '';
}

export function setGithubToken(token) {
  window.localStorage.setItem(TOKEN_KEY, token.trim());
}

export function clearGithubToken() {
  window.localStorage.removeItem(TOKEN_KEY);
}

export function getReviewerName() {
  return window.localStorage.getItem(NAME_KEY) || 'Reviewer';
}

export function hasReviewerName() {
  const saved = window.localStorage.getItem(NAME_KEY) || '';
  return Boolean(saved.trim()) && saved.trim() !== 'Reviewer';
}

export function setReviewerName(name) {
  const trimmedName = name.trim();
  if (trimmedName) window.localStorage.setItem(NAME_KEY, trimmedName);
}

export function getPinsHidden() {
  return window.localStorage.getItem(PINS_HIDDEN_KEY) === '1';
}

export function setPinsHidden(hidden) {
  if (hidden) window.localStorage.setItem(PINS_HIDDEN_KEY, '1');
  else window.localStorage.removeItem(PINS_HIDDEN_KEY);
}
