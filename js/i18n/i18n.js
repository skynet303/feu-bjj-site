/*
 * Tiny i18n layer.
 *   BJJ.i18n.register(locale, { key: 'Text with {param}' | (params) => string | [array] })
 *   BJJ.i18n.registerContent(locale, { exercises, sessions, parts, categories })
 *   BJJ.t(key, params)  -> string in the active locale, falling back to English, then the key
 * applyContent() swaps drill / session / category text in place at boot, keeping the
 * English drill name on `nameEn` so the original title can still be shown.
 */
window.BJJ = window.BJJ || {};

window.BJJ.i18n = (() => {
  const dicts = {};
  const content = {};
  let locale = 'en';

  function register(loc, dict) {
    dicts[loc] = Object.assign(dicts[loc] || {}, dict);
  }

  function registerContent(loc, data) {
    content[loc] = Object.assign(content[loc] || {}, data);
  }

  function setLocale(loc) {
    locale = loc;
    document.documentElement.lang = loc;
  }

  function t(key, params = {}) {
    const d = dicts[locale] || {};
    const v = key in d ? d[key] : (dicts.en || {})[key];
    if (v === undefined) return key;
    if (typeof v === 'function') return v(params);
    if (Array.isArray(v)) return v;
    return String(v).replace(/\{(\w+)\}/g, (_, k) => (params[k] !== undefined ? params[k] : ''));
  }

  /** Overwrite library / plan text with the active locale's content (no-op for English). */
  function applyContent() {
    const c = content[locale];
    const B = window.BJJ;
    B.exercises.forEach((ex) => {
      if (!ex.nameEn) ex.nameEn = ex.name;
    });
    if (!c) return;
    B.exercises.forEach((ex) => {
      const tr = c.exercises && c.exercises[ex.id];
      if (!tr) return;
      if (tr.name) ex.name = tr.name;
      if (tr.text) ex.text = tr.text;
      if (tr.cues) ex.cues = tr.cues;
      if (tr.spoken) ex.spoken = tr.spoken;
    });
    Object.entries(c.categories || {}).forEach(([k, label]) => {
      if (B.categories[k]) B.categories[k].label = label;
    });
    B.plan.sessions.forEach((s) => {
      const tr = c.sessions && c.sessions[s.id];
      if (!tr) return;
      if (tr.title) s.title = tr.title;
      if (tr.subtitle) s.subtitle = tr.subtitle;
      (tr.rounds || []).forEach((label, k) => {
        if (s.rounds[k]) s.rounds[k].label = label;
      });
    });
    B.plan.parts.forEach((p) => {
      const tr = c.parts && c.parts[p.id];
      if (tr) Object.assign(p, tr);
    });
    Object.entries(c.sourceLabels || {}).forEach(([en, label]) =>
      B.exercises.forEach((ex) => (ex.source = ex.source.map((s) => s.replace(en, label)))),
    );
  }

  /** Coverage report used by scripts/verify_plan.cjs */
  function missing(loc) {
    const en = Object.keys(dicts.en || {});
    const d = dicts[loc] || {};
    return en.filter((k) => !(k in d));
  }

  return {
    register,
    registerContent,
    setLocale,
    t,
    applyContent,
    missing,
    content,
    get locale() {
      return locale;
    },
  };
})();

window.BJJ.t = (key, params) => window.BJJ.i18n.t(key, params);
