/*
 * Planeador - a sequence played from start to finish, like a video. A bar under the figures: play /
 * pause, a timeline with a mark at every step (drag it or click it to go anywhere; hovering names the
 * step), the time, repeat and close. The keyboard too: space plays / pauses, the arrows go step by
 * step, L repeats, Esc closes. The plan strip is its chapters (the app sends a tap on a step here).
 *
 * It flows like a match: no stop between moves. Each move begins a moment before the previous one
 * ends and the two motions are blended across that overlap (the speed carries through the hand-over);
 * a move runs at its own pace (a glide gently in and out); only the first move sets off from still and
 * only the last comes to rest. Every move is worked out (the laws of movement, a blocking moment
 * each) before the film plays, from the pose the previous one ends on, so it is seamless and nothing
 * is worked out mid-match: the timeline shows how far it is ready, the play button spins meanwhile.
 *
 *   PlanPlayer.create({ bar, onStep(i, moving), onLoop(), onClose(), reduce }) -> player
 *   player.open(film, { autoplay })  film: { n (steps), durations [ms, the move into step i at i - 1],
 *                                     kinds ['move' | 'glide' | 'apply' | 'fade' | 'still', same order], start (pose of
 *                                     step 0), build(i, from) -> clip, labels [{ move, pos }] }
 *                                     clip: { end (pose), view(e) -> { pose, fading } }, e from 0 to 1
 *   player.tick(dt) -> { pose, fading } (the frame to show) | null       player.seekStep(i)
 *   player.close()                   player.active
 */
(() => {
  const LEAD_IN = 450; // ms still on the first position while the film fades in
  const OVERLAP = 220; // ms each move starts before the previous one ends (at most 30% of either)
  const HOLD_END = 1300; // ms on the last position, before it repeats
  const LOOP_KEY = 'feu.planeador.repetir';
  const svg = (d, cls = '') => `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICON = {
    play: svg('<path class="fill" d="M8.6 5.2c-.8-.5-1.8.1-1.8 1v11.6c0 .9 1 1.5 1.8 1l9.4-5.8c.7-.5.7-1.5 0-2z"/>', 'play'),
    pause: svg('<rect class="fill" x="6.5" y="5" width="3.8" height="14" rx="1.2"/><rect class="fill" x="13.7" y="5" width="3.8" height="14" rx="1.2"/>'),
    again: svg('<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9"/><path d="M4.5 4.5V9H9"/>'),
    loop: svg('<path d="M17 2.5l3 3-3 3"/><path d="M4 11.5V10a4.5 4.5 0 0 1 4.5-4.5H20"/><path d="M7 21.5l-3-3 3-3"/><path d="M20 12.5V14a4.5 4.5 0 0 1-4.5 4.5H4"/>'),
    close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  };
  const clock = (ms) => {
    const s = Math.max(0, Math.round(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const smooth = (u) => u * u * (3 - 2 * u);
  const easeIn = (u) => u * u * (2 - u); // from still, leaving at full speed
  const easeOut = (u) => 1 - easeIn(1 - u); // arriving at full speed, coming to rest
  /** two poses mixed (the hand-over between moves): joints, and the heads' turn when there is one */
  function mix(a, b, w) {
    const out = new Float32Array(a.length);
    for (let k = 0; k < a.length; k++) out[k] = a[k] + (b[k] - a[k]) * w;
    if (a.look || b.look) {
      const la = a.look || [0, 0];
      const lb = b.look || [0, 0];
      out.look = [la[0] + (lb[0] - la[0]) * w, la[1] + (lb[1] - la[1]) * w];
    }
    return out;
  }

  function create({ bar, onStep, onLoop, onClose, reduce }) {
    bar.innerHTML = `
      <button class="player__play media" data-pl="play" type="button" aria-label="Reproduzir"></button>
      <div class="player__track" data-pl-track role="slider" tabindex="0" aria-label="Momento da sequência" aria-valuemin="0">
        <div class="player__rail"><i class="player__buffer"></i><i class="player__fill"></i></div>
        <div class="player__ticks"></div>
        <i class="player__head"></i>
        <span class="player__tip" aria-hidden="true"></span>
      </div>
      <span class="player__time" data-pl-time></span>
      <button class="player__btn" data-pl="loop" type="button" aria-pressed="false" title="Repetir (L)">${ICON.loop}</button>
      <button class="player__btn" data-pl="close" type="button" title="Fechar (Esc)" aria-label="Fechar">${ICON.close}</button>`;
    const playBtn = bar.querySelector('[data-pl="play"]');
    const loopBtn = bar.querySelector('[data-pl="loop"]');
    const track = bar.querySelector('[data-pl-track]');
    const fill = bar.querySelector('.player__fill');
    const buffer = bar.querySelector('.player__buffer');
    const head = bar.querySelector('.player__head');
    const ticks = bar.querySelector('.player__ticks');
    const tip = bar.querySelector('.player__tip');
    const timeEl = bar.querySelector('[data-pl-time]');

    let f = null; // the film being played
    let loop = localStorage.getItem(LOOP_KEY) === '1';
    let timer = 0;
    let drag = null;

    // ---------------------------------------------------------------- the timeline
    /** the moves back to back, each starting a little before the previous ends (none around a dissolve
     *  or a finish done without moving), then the last position held */
    function lay(film) {
      const moves = [];
      for (let i = 1; i < film.n; i++) {
        const d = film.durations[i - 1];
        const prev = moves[moves.length - 1];
        const flows = prev && ![film.kinds[i - 2], film.kinds[i - 1]].some((k) => k === 'fade' || k === 'still');
        const lap = flows ? Math.min(OVERLAP, 0.3 * d, 0.3 * (prev.t1 - prev.t0)) : 0;
        const t0 = prev ? prev.t1 - lap : LEAD_IN;
        moves.push({ i, t0, t1: t0 + d, lap, kind: film.kinds[i - 1] });
      }
      const end = moves.length ? moves[moves.length - 1].t1 : LEAD_IN;
      return { moves, end, total: end + HOLD_END };
    }
    /** when step i is reached: the middle of its hand-over to the next move (the last: its move's end) */
    function arrival(i) {
      if (i <= 0) return 0;
      const next = f.moves[i];
      return next ? next.t0 + next.lap / 2 : f.moves[i - 1].t1;
    }
    /** the step shown at t: the one being moved into (up to the hand-over's middle, where a tap on it
     *  lands), or the last, held */
    function current(t) {
      for (let k = 0; k < f.moves.length; k++) {
        if (t < f.moves[k].t0 && k === 0) return { i: 0, moving: false };
        if (t <= arrival(f.moves[k].i)) return { i: f.moves[k].i, moving: true };
      }
      return { i: f.n - 1, moving: false };
    }
    const poseOf = (i) => (i === 0 ? f.start : f.clips[i].end);

    // ---------------------------------------------------------------- working the moves out, before it plays
    const allReady = () => f.ready >= f.n - 1;
    const readyUntil = () => (allReady() ? f.total : arrival(f.ready));
    function buildNext() {
      const i = f.ready + 1;
      f.clips[i] = f.build(i, poseOf(i - 1));
      f.ready = i;
    }
    /** one move after the other, yielding between them so the bar keeps up; not while the timeline is
     *  being dragged (it would catch); when they are all ready, the film plays if it was meant to */
    function pump() {
      timer = 0;
      if (!f) return;
      if (allReady()) {
        if (f.wants) {
          f.wants = false;
          f.playing = true;
        }
        paint();
        return;
      }
      if (drag) {
        timer = setTimeout(pump, 80);
        return;
      }
      buildNext();
      paintBuffer();
      paint();
      timer = setTimeout(pump, 0);
    }
    const wake = () => f && !timer && (timer = setTimeout(pump, 0));

    // ---------------------------------------------------------------- what is shown
    /** a move's progress at its share u of its time: its own pace (a glide gently in and out), the
     *  first setting off from still, the last coming to rest */
    function shape(m, u) {
      let e = m.kind === 'glide' ? 0.5 * u + 0.5 * smooth(u) : u;
      const first = m === f.moves[0];
      const last = m === f.moves[f.moves.length - 1];
      if (first && last) return smooth(e);
      if (first) return easeIn(e);
      if (last) return easeOut(e);
      return e;
    }
    function viewOf(m, t) {
      const u = Math.min(1, Math.max(0, (t - m.t0) / (m.t1 - m.t0)));
      return f.clips[m.i].view(reduce ? 1 : shape(m, u));
    }
    function view() {
      const t = f.t;
      if (!f.moves.length || t >= f.end) return { pose: poseOf(Math.min(f.ready, f.n - 1)) };
      const k = f.moves.findIndex((m) => t < m.t1);
      const m = f.moves[k];
      // a move not worked out yet (only while it is being prepared): the last one that is
      if (m.i > f.ready) return { pose: poseOf(f.ready) };
      if (t < m.t0) return { pose: poseOf(m.i - 1) };
      const next = f.moves[k + 1];
      const a = viewOf(m, t);
      if (!next || t < next.t0 || next.i > f.ready) return a;
      // the hand-over: the next move is under way while this one ends, the two blended
      const b = viewOf(next, t);
      const w = smooth((t - next.t0) / (m.t1 - next.t0));
      if (a.fading || b.fading) return w < 0.5 ? a : b;
      return { pose: mix(a.pose, b.pose, w) };
    }
    function announce() {
      const c = current(f.t);
      const key = `${c.i}:${c.moving}`;
      if (key === f.said) return;
      f.said = key;
      onStep(c.i, c.moving);
    }

    // ---------------------------------------------------------------- the bar
    const pct = (t) => `${((100 * t) / f.total).toFixed(3)}%`;
    function paintBuffer() {
      buffer.style.width = pct(readyUntil());
    }
    function paint() {
      fill.style.width = pct(f.t);
      head.style.left = pct(f.t);
      track.setAttribute('aria-valuenow', String(Math.round(f.t / 100) / 10));
      const label = `${clock(f.t)} / ${clock(f.total)}`;
      if (timeEl.textContent !== label) timeEl.textContent = label;
      const preparing = !allReady();
      const ended = !f.playing && !f.wants && f.t >= f.total;
      const icon = f.playing || f.wants ? 'pause' : ended ? 'again' : 'play';
      if (playBtn.dataset.icon !== icon) {
        playBtn.dataset.icon = icon;
        playBtn.innerHTML = ICON[icon];
      }
      playBtn.setAttribute('aria-label', preparing ? 'A preparar a sequência' : f.playing ? 'Pausa' : ended ? 'Ver outra vez' : 'Reproduzir');
      bar.classList.toggle('is-preparing', preparing);
    }
    function paintLoop() {
      loopBtn.classList.toggle('is-on', loop);
      loopBtn.setAttribute('aria-pressed', String(loop));
    }

    function seek(t) {
      f.t = Math.max(0, Math.min(f.total, t));
      announce();
      paint();
    }
    function toggle() {
      if (!f) return;
      if (!f.playing && !f.wants && f.t >= f.total) f.t = 0;
      if (allReady()) f.playing = !f.playing;
      else f.wants = !f.wants; // it plays as soon as everything is ready
      wake();
      announce();
      paint();
    }
    function seekStep(i) {
      if (!f) return;
      seek(arrival(Math.max(0, Math.min(f.n - 1, i))));
    }
    /** the previous / next step mark from where the film is (a moment into a move goes back to its start) */
    function stepBy(dir) {
      const marks = Array.from({ length: f.n }, (_, i) => arrival(i));
      const t = dir > 0 ? marks.find((m) => m > f.t + 50) : [...marks].reverse().find((m) => m < f.t - 300);
      seek(t === undefined ? (dir > 0 ? f.total : 0) : t);
    }

    // drag or click the timeline; hovering names the step there
    const timeAt = (e) => {
      const r = track.getBoundingClientRect();
      return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * f.total;
    };
    function showTip(e) {
      const c = current(timeAt(e));
      const l = f.labels[c.i];
      tip.textContent = c.moving ? `${l.move} → ${l.pos}` : c.i === 0 ? `Início · ${l.pos}` : l.pos;
      // over the pointer, but never past the edges of the screen
      const r = track.getBoundingClientRect();
      const half = tip.offsetWidth / 2;
      tip.style.left = `${Math.min(Math.max(e.clientX - r.left, half + 8 - r.left), window.innerWidth - 8 - half - r.left)}px`;
      tip.classList.add('is-on');
    }
    track.addEventListener('pointerdown', (e) => {
      if (!f || e.button !== 0) return;
      track.setPointerCapture(e.pointerId);
      drag = { playing: f.playing };
      f.playing = false;
      bar.classList.add('is-seeking');
      seek(timeAt(e));
      showTip(e);
    });
    track.addEventListener('pointermove', (e) => {
      if (!f) return;
      showTip(e);
      if (drag) seek(timeAt(e));
    });
    const endDrag = () => {
      if (!drag) return;
      f.playing = drag.playing && f.t < f.total;
      drag = null;
      bar.classList.remove('is-seeking');
      wake();
      paint();
    };
    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);
    track.addEventListener('pointerleave', () => !drag && tip.classList.remove('is-on'));
    track.addEventListener('keydown', (e) => {
      if (!f || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      e.preventDefault();
      e.stopPropagation();
      stepBy(e.key === 'ArrowRight' ? 1 : -1);
    });

    bar.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pl]');
      if (!b || !f) return;
      if (b.dataset.pl === 'play') toggle();
      if (b.dataset.pl === 'loop') {
        loop = !loop;
        localStorage.setItem(LOOP_KEY, loop ? '1' : '0');
        paintLoop();
      }
      if (b.dataset.pl === 'close') close();
    });

    document.addEventListener('keydown', (e) => {
      if (!f || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target.closest('input, textarea, select, [contenteditable], [data-live]') || document.querySelector('.sheet:not([hidden])')) return;
      const k = e.key;
      if (k === ' ' || k === 'k' || k === 'K') toggle();
      else if (k === 'ArrowRight' || k === 'ArrowLeft') stepBy(k === 'ArrowRight' ? 1 : -1);
      else if (k === 'l' || k === 'L') loopBtn.click();
      else if (k === 'Home') seek(0);
      else if (k === 'End') seek(f.total);
      else if (k === 'Escape') close();
      else return;
      e.preventDefault();
    });

    // ---------------------------------------------------------------- open, play, close
    function open(film, { autoplay = true, returnToPlan = false } = {}) {
      if (timer) clearTimeout(timer);
      timer = 0;
      f = { ...film, ...lay(film), clips: [], ready: 0, t: 0, playing: false, wants: autoplay, said: '', returnToPlan };
      // the moves already worked out (played live just now) are ready at once
      while (!allReady() && f.build.ready && f.build.ready(f.ready + 1, poseOf(f.ready))) buildNext();
      if (allReady() && f.wants) {
        f.wants = false;
        f.playing = true;
      }
      ticks.innerHTML = f.moves.map((m) => `<i style="left:${pct(arrival(m.i))}"></i>`).join('');
      track.setAttribute('aria-valuemax', String(Math.round(f.total / 100) / 10));
      paintLoop();
      paintBuffer();
      announce();
      paint();
      bar.hidden = false;
      requestAnimationFrame(() => bar.classList.add('is-on'));
      wake();
      playBtn.focus({ preventScroll: true });
    }

    function close() {
      if (!f) return;
      if (timer) clearTimeout(timer);
      timer = 0;
      f = null;
      drag = null;
      tip.classList.remove('is-on');
      bar.classList.remove('is-on', 'is-preparing', 'is-seeking');
      setTimeout(() => !f && (bar.hidden = true), 320);
      onClose();
    }

    /** one frame: the film moves on by dt (seconds) while playing; what to show */
    function tick(dt) {
      if (!f) return null;
      if (f.playing && !drag) {
        const t = f.t + dt * 1000;
        if (t >= f.total) {
          if (loop) {
            f.t = 0;
            onLoop();
          } else if (f.returnToPlan) {
            // The generated roll is now a normal editable sequence. Return a
            // frame for this tick even though the film was closed by it.
            const pose = poseOf(f.n - 1);
            close();
            return { pose };
          } else {
            f.t = f.total;
            f.playing = false;
          }
        } else {
          f.t = t;
        }
        announce();
        paint();
      }
      return view();
    }

    return {
      open,
      close,
      tick,
      seekStep,
      get active() {
        return !!f;
      },
    };
  }

  window.PlanPlayer = { create };
})();
