/*
 * Offline support for hosted editions (http/https only - file:// is already offline).
 * register() installs the service worker; cacheAll() pulls every demo clip into the
 * same Cache Storage bucket the worker serves media from, so the whole plan works
 * without internet after one download.
 */
window.BJJ = window.BJJ || {};

window.BJJ.offline = (() => {
  const MEDIA_CACHE = 'bjj-media-v1';
  const capable = 'serviceWorker' in navigator && 'caches' in window && /^https?:$/.test(location.protocol);
  let registered = false;

  const entries = () => Object.values({ ...(window.BJJ.media || {}), ...(window.BJJ.mediaLocal || {}) });
  const urls = () => entries().flatMap((e) => [e.gif, e.still]).filter(Boolean);

  function summary() {
    const list = entries();
    const kb = list.reduce((a, e) => a + (e.kb || 0) + (e.stillKb || 0), 0);
    return { count: list.length, mb: Math.max(1, Math.round(kb / 1024)) };
  }

  async function register(swUrl) {
    if (!capable || !swUrl) return false;
    try {
      await navigator.serviceWorker.register(swUrl);
      registered = true;
    } catch {
      registered = false;
    }
    return registered;
  }

  async function cacheAll(onProgress, concurrency = 6) {
    const list = urls();
    const cache = await caches.open(MEDIA_CACHE);
    let done = 0;
    let next = 0;
    async function worker() {
      while (next < list.length) {
        const u = list[next++];
        try {
          if (!(await cache.match(u))) {
            const res = await fetch(u);
            if (res.ok) await cache.put(u, res);
          }
        } catch {
          /* skip a failed file; the button can be pressed again */
        }
        done++;
        onProgress && onProgress(done, list.length);
      }
    }
    await Promise.all(Array.from({ length: concurrency }, worker));
  }

  return {
    register,
    cacheAll,
    summary,
    MEDIA_CACHE,
    get supported() {
      return capable && registered;
    },
  };
})();
