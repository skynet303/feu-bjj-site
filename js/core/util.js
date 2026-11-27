/* Small shared helpers: time formatting, escaping, spoken names. */
window.BJJ = window.BJJ || {};

window.BJJ.util = (() => {
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /** 125 -> "2:05" ; 3600 -> "60:00" */
  function clock(sec) {
    const s = Math.max(0, Math.ceil(sec - 1e-6));
    const m = Math.floor(s / 60);
    return `${m}:${String(s % 60).padStart(2, '0')}`;
  }

  /** 2100 -> "35 min" ; 90 -> "1 min 30 s" */
  function human(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.round(sec % 60);
    if (!m) return `${s} s`;
    return s ? `${m} min ${s} s` : `${m} min`;
  }

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (str) => String(str ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

  /** Make exercise names sound natural through speech synthesis (rules live in the locale file). */
  function spoken(nameOrExercise) {
    if (nameOrExercise && typeof nameOrExercise === 'object') {
      if (nameOrExercise.spoken) return nameOrExercise.spoken;
      nameOrExercise = nameOrExercise.name;
    }
    return window.BJJ.t ? window.BJJ.t('spoken', { name: nameOrExercise }) : String(nameOrExercise);
  }

  function formatDate(iso) {
    try {
      const loc = (window.BJJ.i18n && window.BJJ.i18n.locale) || undefined;
      return new Date(iso).toLocaleDateString(loc, { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  }

  return { clamp, clock, human, esc, spoken, formatDate };
})();
