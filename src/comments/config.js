export const DEFAULT_COMMENT_CONFIG = Object.freeze({
  repository: 'galcohen-ctrl/como-app-builder',
  // Issues are titled "[APP-BUILDER] ..." and labelled "app-builder".
  page: 'app-builder',
  project: 'app-builder',
  dataBranch: 'data',
  assetDirectory: 'comment-assets/app-builder',
  // Google Apps Script relay (comment-relay/Code.gs). When set, reviewers only enter
  // a name or email; the relay holds the token. Empty: reviewers paste their own token.
  relayUrl: 'https://script.google.com/macros/s/AKfycbwHKS5vQyXVGQfTO5IKKWPxdUeRlf8Z7xt4u3vTKcPHtUJRzeB7zBNswr68ewWtkBQoQw/exec',
});

export function resolveCommentConfig(overrides = {}) {
  return { ...DEFAULT_COMMENT_CONFIG, ...overrides };
}
