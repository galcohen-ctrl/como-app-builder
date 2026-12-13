const tools = () => window.ComoImageTools;

export function readImageUpload(file, onLoad, { showToast, ...options } = {}) {
  return tools().read(file, onLoad, { ...options, onError: message => showToast?.(message, { variant: 'error' }) });
}

export function decorateImage(target, { showToast, ...options }) {
  tools().decorate(target, { ...options, onError: message => showToast?.(message, { variant: 'error' }) });
}

export function bindImageInput(input, { showToast, ...options }) {
  tools().bindInput(input, { ...options, onError: message => showToast?.(message, { variant: 'error' }) });
}

export function syncImageInput(input) {
  tools().syncInput(input);
}
