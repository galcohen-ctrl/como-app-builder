'use strict';

window.ComoLaunchStore = {
  db: null,
  open() {
    this.db ||= new Promise((resolve, reject) => {
      const req = indexedDB.open('como-launch-mockup', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('files');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return this.db;
  },
  async run(mode, work) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('files', mode);
      const req = work(tx.objectStore('files'));
      tx.oncomplete = () => resolve(req.result ?? null);
      tx.onerror = () => reject(req.error || tx.error);
      tx.onabort = () => reject(tx.error || new Error('File storage was interrupted.'));
    });
  },
  get(key) { return this.run('readonly', s => s.get(key)); },
  set(key, value) { return this.run('readwrite', s => s.put(value, key)); },
  liveKey(demo) { return demo ? 'live:demo' : 'live:current'; },
  // A read/write transaction gives only one editor tab the first visit for this launch.
  async enterEditor(demo) {
    const key = this.liveKey(demo);
    return this.run('readwrite', store => {
      const request = store.get(key);
      request.onsuccess = () => {
        const launch = request.result;
        if (launch && !launch.seen) store.put({ ...launch, seen: true }, key);
      };
      return request;
    });
  },
};
