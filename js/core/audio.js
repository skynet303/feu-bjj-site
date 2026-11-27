/*
 * Synthesised sound effects (Web Audio) - no audio files needed, fully offline.
 * Call BJJ.audio.unlock() from a user gesture before the first sound.
 */
window.BJJ = window.BJJ || {};

window.BJJ.audio = (() => {
  let ctx = null;
  let master = null;
  let enabled = true;
  let volume = 0.8;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.ratio.value = 6;
      master = ctx.createGain();
      master.gain.value = volume;
      master.connect(comp);
      comp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone({ freq, type = 'sine', at = 0, dur = 0.2, gain = 0.3, attack = 0.006, glideTo = null }) {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + at;
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env);
    env.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  /** Inharmonic partials with long decay - a boxing-gym style bell. */
  function bell(base, at = 0, len = 1.8, gain = 0.28) {
    [1, 2.01, 2.76, 4.07, 5.43].forEach((mult, k) =>
      tone({ freq: base * mult, type: 'sine', at, dur: len / (1 + k * 0.45), gain: gain / (1 + k * 0.9), attack: 0.003 }),
    );
  }

  const sounds = {
    /** 3-2-1 countdown blip */
    tick: () => tone({ freq: 880, type: 'sine', dur: 0.13, gain: 0.32 }),
    /** new exercise inside a round */
    go: () => {
      tone({ freq: 1046.5, type: 'triangle', dur: 0.42, gain: 0.34 });
      tone({ freq: 1568, type: 'sine', dur: 0.5, gain: 0.16 });
    },
    /** first exercise of a round - double bell */
    round: () => {
      bell(740, 0, 1.6);
      bell(740, 0.28, 1.9);
    },
    /** rest period - soft descending chime */
    rest: () => {
      tone({ freq: 784, dur: 0.45, gain: 0.26 });
      tone({ freq: 587.3, at: 0.17, dur: 0.55, gain: 0.26 });
      tone({ freq: 392, at: 0.34, dur: 0.95, gain: 0.26 });
    },
    /** get-ready lead in */
    ready: () => {
      tone({ freq: 523.25, dur: 0.25, gain: 0.22, type: 'triangle' });
      tone({ freq: 659.25, at: 0.12, dur: 0.3, gain: 0.22, type: 'triangle' });
    },
    /** session finished - rising arpeggio into a chord */
    complete: () => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, k) =>
        tone({ freq: f, type: 'triangle', at: k * 0.12, dur: 0.35, gain: 0.26 }),
      );
      [523.25, 659.25, 783.99, 1046.5].forEach((f) =>
        tone({ freq: f, type: 'sine', at: 0.52, dur: 1.6, gain: 0.16 }),
      );
      bell(1046.5, 0.52, 2.2, 0.18);
    },
    /** tiny UI click */
    click: () => tone({ freq: 1400, type: 'sine', dur: 0.05, gain: 0.07 }),
  };

  return {
    unlock: ensure,
    play(name) {
      if (!enabled || !sounds[name]) return;
      try {
        sounds[name]();
      } catch (e) {
        console.warn('[audio]', e);
      }
    },
    setVolume(v) {
      volume = v;
      if (master) master.gain.value = v;
    },
    setEnabled(v) {
      enabled = !!v;
    },
    get enabled() {
      return enabled;
    },
    names: Object.keys(sounds),
  };
})();
