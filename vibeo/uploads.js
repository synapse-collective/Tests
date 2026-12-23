// Keeps videos you add on this device, in the browser's own storage.
(function () {
  const V = window.V;
  let db = null;

  const open = () => new Promise((resolve, reject) => {
    const request = indexedDB.open('vibeo', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('uploads', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const run = (mode, work) => new Promise((resolve, reject) => {
    if (!db) { reject(new Error('No storage')); return; }
    const change = db.transaction('uploads', mode), request = work(change.objectStore('uploads'));
    change.oncomplete = () => resolve(request.result);
    change.onerror = change.onabort = () => reject(change.error);
  });

  V.store = {
    // Adds the saved videos to V.uploads, newest first. Without storage the app simply starts empty.
    async load() {
      try {
        db = await open();
        const saved = await run('readonly', store => store.getAll());
        V.uploads = saved.sort((a, b) => b.at - a.at).map(({ blob, ...video }) => ({ ...video, blob, url: URL.createObjectURL(blob), get age() { return V.ago(this.at); } }));
      } catch (e) { db = null; }
    },
    put({ url, age, ...video }) { return run('readwrite', store => store.put(video)); },
    remove: id => run('readwrite', store => store.delete(id)).catch(() => {}),
  };
})();
