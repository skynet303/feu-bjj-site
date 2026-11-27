/* Persistent settings, completion history and resume points (localStorage). */
window.BJJ = window.BJJ || {};

window.BJJ.store = (() => {
  // Editions get their own key prefix so two brands opened from the same origin never share progress.
  const P = (window.BJJ.brand && window.BJJ.brand.storagePrefix) || '';
  const KEYS = { settings: `${P}bjj.settings.v1`, progress: `${P}bjj.progress.v1`, resume: `${P}bjj.resume.v1` };
  const DEFAULTS = { sound: true, volume: 0.8, voice: true, leadIn: 10, wakeLock: true };

  const read = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  };
  const write = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage full or disabled - app still works, just without persistence */
    }
  };

  const settings = { ...DEFAULTS, ...read(KEYS.settings, {}) };
  const progress = read(KEYS.progress, {});
  const listeners = new Set();

  return {
    settings,
    setSetting(key, value) {
      settings[key] = value;
      write(KEYS.settings, settings);
      listeners.forEach((fn) => fn(key, value));
    },
    onSettings(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    /** [{ at, trained (s), counted }] - older saves stored bare ISO strings, which count as full trainings. */
    completions(sessionId) {
      return (progress[sessionId]?.completions || []).map((c) =>
        typeof c === 'string' ? { at: c, trained: null, counted: true } : c,
      );
    },
    /** Every finished session across the plan, oldest first, for the digital belt. */
    history() {
      return Object.keys(progress)
        .flatMap((id) => this.completions(id).map((c) => ({ ...c, sessionId: id })))
        .sort((a, b) => String(a.at).localeCompare(String(b.at)));
    },
    markComplete(sessionId, { trained = null, counted = true } = {}) {
      const entry = (progress[sessionId] ||= { completions: [] });
      entry.completions.push({ at: new Date().toISOString(), trained: trained == null ? null : Math.round(trained), counted });
      write(KEYS.progress, progress);
    },
    resetProgress() {
      Object.keys(progress).forEach((k) => delete progress[k]);
      write(KEYS.progress, progress);
      localStorage.removeItem(KEYS.resume);
    },

    /** { sessionId, index (structural segment index), elapsed (session seconds), trained (s actually played), savedAt } */
    getResume(sessionId) {
      const r = read(KEYS.resume, null);
      return r && String(r.sessionId) === String(sessionId) ? r : null;
    },
    anyResume() {
      return read(KEYS.resume, null);
    },
    setResume(data) {
      write(KEYS.resume, { ...data, savedAt: new Date().toISOString() });
    },
    clearResume(sessionId) {
      const r = read(KEYS.resume, null);
      if (!r || sessionId == null || String(r.sessionId) === String(sessionId)) localStorage.removeItem(KEYS.resume);
    },
  };
})();
