/* Keeps the screen on during a session (Screen Wake Lock API, where supported). */
window.BJJ = window.BJJ || {};

window.BJJ.wakeLock = (() => {
  let sentinel = null;
  let wanted = false;

  async function acquire() {
    wanted = true;
    if (!('wakeLock' in navigator) || sentinel || document.visibilityState !== 'visible') return;
    try {
      sentinel = await navigator.wakeLock.request('screen');
      sentinel.addEventListener('release', () => {
        sentinel = null;
      });
    } catch {
      sentinel = null;
    }
  }

  async function release() {
    wanted = false;
    if (sentinel) {
      try {
        await sentinel.release();
      } catch {
        /* already released */
      }
      sentinel = null;
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (wanted && document.visibilityState === 'visible') acquire();
  });

  return { acquire, release, supported: 'wakeLock' in navigator };
})();
