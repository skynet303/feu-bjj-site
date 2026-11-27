/*
 * Voice callouts via the Web Speech API. Prefers on-device (localService) voices
 * in the active language so it keeps working offline.
 */
window.BJJ = window.BJJ || {};

window.BJJ.voice = (() => {
  const synth = window.speechSynthesis || null;
  // Preferred voices per exact language first, then per base language.
  const PREFERRED = {
    en: ['Samantha', 'Daniel', 'Karen', 'Moira', 'Serena', 'Alex', 'Microsoft Aria', 'Microsoft Jenny', 'Microsoft Guy', 'Google UK English Male', 'Google US English'],
    'pt-pt': ['Joana', 'Catarina', 'Microsoft Helia', 'Microsoft Duarte', 'Google português de Portugal'],
    'pt-br': ['Luciana', 'Felipe', 'Fernanda', 'Microsoft Francisca', 'Microsoft Maria', 'Google português do Brasil'],
    pt: ['Joana', 'Catarina', 'Luciana', 'Felipe'],
  };
  let enabled = true;
  let volume = 0.9;
  let lang = 'en-US';
  let chosen = null;

  function pick() {
    if (!synth) return;
    const base = lang.slice(0, 2).toLowerCase();
    const all = synth.getVoices();
    const exact = all.filter((v) => v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase());
    const sameLang = all.filter((v) => v.lang.toLowerCase().startsWith(base));
    const pool0 = exact.length ? exact : sameLang;
    if (!pool0.length) {
      chosen = null;
      return;
    }
    const local = pool0.filter((v) => v.localService);
    const pool = local.length ? local : pool0;
    const names = [...(PREFERRED[lang.toLowerCase()] || []), ...(PREFERRED[base] || [])];
    chosen =
      names.map((n) => pool.find((v) => v.name.startsWith(n))).find(Boolean) ||
      pool.find((v) => v.default) ||
      pool[0];
  }

  if (synth) {
    pick();
    if ('onvoiceschanged' in synth) synth.addEventListener('voiceschanged', pick);
  }

  function say(text, { interrupt = true } = {}) {
    if (!enabled || !synth || !text) return;
    if (interrupt) synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    if (chosen) u.voice = chosen;
    u.lang = chosen ? chosen.lang : lang;
    u.rate = lang.startsWith('pt') ? 1.0 : 1.03;
    u.pitch = 1;
    u.volume = volume;
    synth.speak(u);
  }

  return {
    supported: !!synth,
    say,
    cancel: () => synth && synth.cancel(),
    setLang(l) {
      lang = l || 'en-US';
      pick();
    },
    setEnabled(v) {
      enabled = !!v;
      if (!enabled && synth) synth.cancel();
    },
    setVolume(v) {
      volume = v;
    },
    get enabled() {
      return enabled;
    },
    get voiceName() {
      return chosen ? chosen.name : null;
    },
  };
})();
