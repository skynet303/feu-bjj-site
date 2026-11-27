/*
 * Students' area. In editions with brand.access, the home training (sessions, techniques, the exercise
 * library and the settings) opens with the academy's password, for its students and its Mestre; the
 * pages in brand.access.open (the shop) stay open to everyone. Once the password matches, this device
 * remembers it until "Sair" (settings). Only the password's hash lives in the brand file, so changing
 * the password there also closes every device opened with the old one. The landing page runs this
 * same file (scripts/build_landing.cjs), so the password typed on either page opens both.
 * A deterrent, not security: the training itself still ships with the page, and a real login needs a
 * server (docs/app/area-de-alunos.md).
 */
window.BJJ = window.BJJ || {};

window.BJJ.access = (() => {
  const brand = window.BJJ.brand || {};
  const conf = brand.access || null;
  const enabled = !!(conf && conf.hash);
  const KEY = `${brand.storagePrefix || ''}bjj.access.v1`;

  // cyrb53 (public domain): a 53-bit string hash, as hex
  const hash = (str, seed = 0) => {
    let h1 = 0xdeadbeef ^ seed;
    let h2 = 0x41c6ce57 ^ seed;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  };
  // typed on a phone: capitals and stray spaces still count
  const norm = (s) => String(s || '').trim().toLowerCase();

  const saved = () => {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  };
  let openNow = false; // opened during this visit (all there is where storage is disabled)

  /** whether this device has the students' area open (always, in editions without one) */
  const ok = () => !enabled || openNow || saved() === conf.hash;
  /** pages anyone may open (the shop); `view` is the route's first part ('' is the sessions page) */
  const isOpen = (view) => !enabled || (conf.open || []).includes(view);

  return {
    enabled,
    ok,
    isOpen,
    /** whether the route `href` ('#/', '#/tecnicas/x', …) is behind the door right now */
    locks: (href) => !ok() && !isOpen(String(href || '').replace(/^#\/?/, '').split('/')[0]),
    /** the open page shown under the door when a locked one is asked for directly ('#/loja') */
    home: enabled && (conf.open || []).length ? `#/${conf.open[0]}` : null,
    /** true, and remembered on this device, when `password` is the academy's */
    unlock(password) {
      if (!enabled || hash(norm(password)) !== conf.hash) return false;
      openNow = true;
      try {
        localStorage.setItem(KEY, conf.hash);
      } catch {
        /* storage disabled: open for this visit only */
      }
      return true;
    },
    /** closes the students' area on this device again */
    lock() {
      openNow = false;
      try {
        localStorage.removeItem(KEY);
      } catch {
        /* nothing saved */
      }
    },
    hash,
  };
})();
