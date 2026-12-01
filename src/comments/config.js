export const DEFAULT_COMMENT_CONFIG = Object.freeze({
  repository: 'galcohen-ctrl/como-app-builder',
  // Issues are titled "[APP-BUILDER] ..." and labelled "app-builder".
  page: 'app-builder',
  project: 'app-builder',
  dataBranch: 'data',
  assetDirectory: 'comment-assets/app-builder',
  // Google Apps Script relay (comment-relay/Code.gs). When set, reviewers only enter
  // a name or email; the relay holds the token. Empty: reviewers paste their own token.
  relayUrl: '',
});

export function resolveCommentConfig(overrides = {}) {
  return { ...DEFAULT_COMMENT_CONFIG, ...overrides };
}
