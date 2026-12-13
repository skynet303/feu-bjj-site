/*
 * Planeador - turning the live view by hand. Drag the figures sideways to orbit the camera around
 * them, up or down to look from higher or lower. While dragging the view follows the pointer
 * exactly; let go mid-drag and it keeps turning at the speed the drag ended with (a weighted fit
 * over its last ~100 ms, so resting before letting go means no spin), slowing down like a flywheel.
 * Pressing on a turning view stops it, like a hand on a turntable. The tilt stops softly: past its
 * limits a drag meets growing resistance and springs back. Double click / double tap, the 0 key or
 * "Repor vista" glide back to the automatic view; the arrow keys turn and tilt it too.
 * Motion is exact over each frame's dt (exponential friction, critically damped springs), so it
 * feels the same at 60 and 120 Hz. The orbit is an offset on the automatic camera (gm-render.js
 * aims across the players), so the view keeps following them while they move.
 */
(() => {
  const DEG = Math.PI / 180;
  const HOME_TILT = window.GMR.ELEV; // the automatic view's tilt
  const TILT = { min: 4 * DEG, max: 84 * DEG, give: 5 * DEG }; // limits, and how far past them it can stretch
  const RATE = 2.5; // radians per canvas width dragged, both ways (the figures fill ~80% of it)
  const FRICTION = 0.35; // s: a released spin loses 63% of its speed every FRICTION seconds
  const MAX_SPEED = 12; // rad/s
  const BOUNCE = 2.2; // rad/s: most a spin carries past a tilt limit (overshoot stays ~3°)
  const STOP = 0.02; // rad/s: slower than this is still (the figures' edge moves < 0.1 px a frame)
  const SAMPLE = { ms: 100, recent: 36 }; // release speed: the drag's last ms, sample weights e^(-age / recent)
  const PAUSE = [24, 72]; // ms resting before letting go: full release speed up to the first, none from the second
  const SLOP = { mouse: 2, pen: 4, touch: 8 }; // px a press moves before it turns the view
  const SPRING = { limit: 15, home: 8 }; // 1/s, critically damped: back inside the tilt limits / to a set view
  const KEY = { speed: 0.9, rise: 0.12, step: 12 * DEG }; // arrows: rad/s held, s to reach it; step with reduced motion
  const TAP = { ms: 320, gap: 420, px: 28 }; // double tap: two presses shorter than ms, under gap ms and px apart
  const OFF = 1.5 * DEG; // turned further than this from the automatic view: offer "Repor vista"
  const STORE = 'feu.planeador.vista'; // remembers that the hint has done its job

  const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  /** critically damped spring towards `to` after dt seconds (exact): [x, v] */
  function spring(x, v, to, w, dt) {
    const d = x - to;
    const c = v + w * d;
    const e = Math.exp(-w * dt);
    return [to + (d + c * dt) * e, (v - w * c * dt) * e];
  }

  /** free spin slowing down with FRICTION after dt seconds (exact): [x, v]; a held arrow key drives it, no friction */
  function coast(x, v, dt, driven = false) {
    if (driven) return [x + v * dt, v];
    const f = Math.exp(-dt / FRICTION);
    return [x + v * FRICTION * (1 - f), v * f];
  }

  // past a tilt limit a drag moves the view less and less: 55% at first, never beyond TILT.give
  const stretch = (over) => TILT.give * (1 - 1 / (1 + (0.55 * over) / TILT.give));
  const unstretch = (past) => {
    const k = Math.min(past / TILT.give, 0.95);
    return (TILT.give * k) / (0.55 * (1 - k));
  };
  function tiltOf(raw) {
    if (raw < TILT.min) return TILT.min - stretch(TILT.min - raw);
    if (raw > TILT.max) return TILT.max + stretch(raw - TILT.max);
    return raw;
  }
  /** the drag position that shows `tilt`, so grabbing the view past a limit doesn't jump it */
  function rawOf(tilt) {
    if (tilt < TILT.min) return TILT.min - unstretch(TILT.min - tilt);
    if (tilt > TILT.max) return TILT.max + unstretch(tilt - TILT.max);
    return tilt;
  }

  /** event time on the performance.now() clock (now, if a browser stamps events on another clock) */
  const stamp = (e) => (Math.abs(e.timeStamp - performance.now()) < 4000 ? e.timeStamp : performance.now());

  /**
   * Release speed [yaw, tilt] in rad/s: weighted least-squares slope through the drag's last
   * samples, the newest counting most; it fades out when the pointer rested before letting go.
   */
  function releaseSpeed(samples, now) {
    const recent = samples.filter((s) => s.t >= now - SAMPLE.ms);
    if (recent.length < 2) return [0, 0];
    const last = recent[recent.length - 1];
    const keep = 1 - clamp((now - last.t - PAUSE[0]) / (PAUSE[1] - PAUSE[0]), 0, 1);
    if (!keep) return [0, 0];
    let sw = 0;
    let st = 0;
    let sy = 0;
    let se = 0;
    const w = recent.map((s) => Math.exp((s.t - last.t) / SAMPLE.recent));
    recent.forEach((s, i) => {
      sw += w[i];
      st += w[i] * s.t;
      sy += w[i] * s.yaw;
      se += w[i] * s.tilt;
    });
    const mt = st / sw;
    let tt = 0;
    let ty = 0;
    let te = 0;
    recent.forEach((s, i) => {
      const d = s.t - mt;
      tt += w[i] * d * d;
      ty += w[i] * d * (s.yaw - sy / sw);
      te += w[i] * d * (s.tilt - se / sw);
    });
    if (tt < 1e-6) return [0, 0];
    const speed = (v) => clamp(v * 1000 * keep, -MAX_SPEED, MAX_SPEED);
    return [speed(ty / tt), speed(te / tt)];
  }

  /**
   * Let `canvas` turn `cam` (gm-render.js camera: orbit = yaw offset, elev = tilt). hint / reset:
   * the "drag to turn" hint and the "Repor vista" button; reduce: no momentum or glides.
   * Returns { step(dt) once per frame, home() back to the automatic view, moving() }.
   */
  function attach(canvas, cam, { hint = null, reset = null, reduce = false } = {}) {
    const root = document.documentElement;
    let drag = null; // { id, slop, x0, y0, lx, ly, yaw0, tilt0, t0, on }
    let samples = [];
    let vYaw = 0;
    let vTilt = 0;
    let target = null; // { yaw, tilt } being glided to
    const held = { yaw: 0, tilt: 0 }; // arrow keys down: -1 / 0 / 1
    let lastTap = null;
    let learned = false;
    try {
      learned = localStorage.getItem(STORE) === '1';
    } catch (e) {
      learned = false;
    }
    let painted = '';

    function learn() {
      if (learned) return;
      learned = true;
      try {
        localStorage.setItem(STORE, '1');
      } catch (e) {
        // private mode: the hint just comes back next time
      }
    }

    function glideTo(yaw, tilt) {
      if (reduce) {
        cam.orbit = wrap(yaw);
        cam.elev = tilt;
        vYaw = 0;
        vTilt = 0;
        target = null;
        return;
      }
      target = { yaw, tilt };
    }

    /** back to the automatic view, the short way round */
    const home = () => glideTo(cam.orbit - wrap(cam.orbit), HOME_TILT);

    // ---------------------------------------------------------------- dragging
    function follow(x, y, t) {
      if (!drag.on) {
        if (Math.hypot(x - drag.x0, y - drag.y0) < drag.slop) return;
        // turning starts from here, not from the press, so the view doesn't jump by the slop
        drag.on = true;
        drag.x0 = x;
        drag.y0 = y;
        lastTap = null;
        root.classList.add('is-orbiting');
        learn();
        samples = [{ t, yaw: cam.orbit, tilt: cam.elev }];
        return;
      }
      const per = RATE / Math.max(canvas.clientWidth, 1);
      cam.orbit = drag.yaw0 + (x - drag.x0) * per;
      cam.elev = tiltOf(drag.tilt0 + (y - drag.y0) * per);
      drag.lx = x;
      drag.ly = y;
      samples.push({ t, yaw: cam.orbit, tilt: cam.elev });
      while (samples.length > 2 && samples[0].t < t - SAMPLE.ms * 2) samples.shift();
    }

    function tapped(e, t) {
      if (t - drag.t0 > TAP.ms) {
        lastTap = null;
        return;
      }
      if (lastTap && t - lastTap.t < TAP.gap && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < TAP.px) {
        lastTap = null;
        home();
        return;
      }
      lastTap = { t, x: e.clientX, y: e.clientY };
    }

    function end(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const t = stamp(e);
      if (e.type === 'pointerup') {
        if (drag.on) {
          if (e.clientX !== drag.lx || e.clientY !== drag.ly) follow(e.clientX, e.clientY, t);
          if (reduce) cam.elev = clamp(cam.elev, TILT.min, TILT.max);
          else [vYaw, vTilt] = releaseSpeed(samples, t);
        } else {
          tapped(e, t);
        }
      } else if (drag.on && e.type === 'pointercancel' && t - drag.t0 < 300) {
        // the browser took the gesture over (a page scroll on phones): undo the little it turned
        glideTo(drag.yaw0, tiltOf(drag.tilt0));
      }
      drag = null;
      samples = [];
      root.classList.remove('is-orbiting');
    }

    canvas.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
      // no text selection or focus jump while dragging with a mouse
      if (e.pointerType === 'mouse') e.preventDefault();
      // only one primary pointer exists at a time: an unfinished drag is stale
      if (drag) root.classList.remove('is-orbiting');
      vYaw = 0;
      vTilt = 0;
      target = null;
      drag = {
        id: e.pointerId,
        slop: SLOP[e.pointerType] || SLOP.mouse,
        x0: e.clientX,
        y0: e.clientY,
        lx: e.clientX,
        ly: e.clientY,
        yaw0: cam.orbit,
        tilt0: rawOf(cam.elev),
        t0: stamp(e),
        on: false,
      };
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch (err) {
        // capture can fail if the pointer is already gone; the drag then ends with it
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      // every sample since the last frame (finer speed at release), where the browser offers them
      const all = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
      (all.length ? all : [e]).forEach((p) => follow(p.clientX, p.clientY, stamp(p)));
    });
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('lostpointercapture', end);
    // in case the capture failed and the pointer was let go off the canvas
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);

    // ---------------------------------------------------------------- keys
    const ARROWS = { ArrowLeft: ['yaw', -1], ArrowRight: ['yaw', 1], ArrowDown: ['tilt', -1], ArrowUp: ['tilt', 1] };
    canvas.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const arrow = ARROWS[e.key];
      if (arrow) {
        learn();
        target = null;
        if (reduce) {
          if (arrow[0] === 'yaw') cam.orbit += arrow[1] * KEY.step;
          else cam.elev = clamp(cam.elev + arrow[1] * KEY.step, TILT.min, TILT.max);
        } else {
          held[arrow[0]] = arrow[1];
        }
      } else if (e.key === '0' || e.key === 'Home') {
        home();
      } else {
        return;
      }
      e.preventDefault();
    });
    canvas.addEventListener('keyup', (e) => {
      const arrow = ARROWS[e.key];
      if (arrow && held[arrow[0]] === arrow[1]) held[arrow[0]] = 0;
    });
    canvas.addEventListener('blur', () => {
      held.yaw = 0;
      held.tilt = 0;
    });
    if (reset) reset.addEventListener('click', home);

    // ---------------------------------------------------------------- each frame
    function keys(dt) {
      const k = 1 - Math.exp(-dt / KEY.rise);
      if (held.yaw) vYaw += (held.yaw * KEY.speed - vYaw) * k;
      // a held key stops at the tilt limits instead of pushing into them
      const stuck = (held.tilt > 0 && cam.elev >= TILT.max) || (held.tilt < 0 && cam.elev <= TILT.min);
      if (held.tilt && !stuck) vTilt += (held.tilt * KEY.speed - vTilt) * k;
      else if (stuck) vTilt = 0;
    }

    function paint() {
      const off = Math.abs(wrap(cam.orbit)) > OFF || Math.abs(cam.elev - HOME_TILT) > OFF;
      const state = `${off}${learned}`;
      if (state === painted) return;
      painted = state;
      if (reset) reset.classList.toggle('is-on', off);
      if (hint) hint.classList.toggle('is-on', !off && !learned);
    }

    function step(dt) {
      if (dt > 0 && !(drag && drag.on)) {
        if (target) {
          [cam.orbit, vYaw] = spring(cam.orbit, vYaw, target.yaw, SPRING.home, dt);
          [cam.elev, vTilt] = spring(cam.elev, vTilt, target.tilt, SPRING.home, dt);
          const near = Math.abs(cam.orbit - target.yaw) + Math.abs(cam.elev - target.tilt) < 2e-4;
          if (near && Math.abs(vYaw) + Math.abs(vTilt) < 2e-3) {
            cam.orbit = wrap(target.yaw);
            cam.elev = target.tilt;
            vYaw = 0;
            vTilt = 0;
            target = null;
          }
        } else {
          keys(dt);
          if (vYaw) {
            [cam.orbit, vYaw] = coast(cam.orbit, vYaw, dt, !!held.yaw);
            if (Math.abs(vYaw) < STOP && !held.yaw) vYaw = 0;
          }
          const edge = cam.elev < TILT.min ? TILT.min : cam.elev > TILT.max ? TILT.max : null;
          if (edge !== null) {
            [cam.elev, vTilt] = spring(cam.elev, clamp(vTilt, -BOUNCE, BOUNCE), edge, SPRING.limit, dt);
            if (Math.abs(cam.elev - edge) < 1e-4 && Math.abs(vTilt) < 1e-3) {
              cam.elev = edge;
              vTilt = 0;
            }
          } else if (vTilt) {
            [cam.elev, vTilt] = coast(cam.elev, vTilt, dt, !!held.tilt);
            const past = cam.elev < TILT.min ? TILT.min : cam.elev > TILT.max ? TILT.max : null;
            if (past !== null) {
              // ran into a limit: go past it no faster than BOUNCE, the spring above brings it back
              vTilt = clamp(vTilt, -BOUNCE, BOUNCE);
              cam.elev = past + clamp(cam.elev - past, -BOUNCE * dt, BOUNCE * dt);
            } else if (Math.abs(vTilt) < STOP && !held.tilt) {
              vTilt = 0;
            }
          }
        }
        cam.elev = clamp(cam.elev, TILT.min - TILT.give, TILT.max + TILT.give);
      }
      paint();
    }

    const moving = () => !!(drag && drag.on) || !!target || !!vYaw || !!vTilt || cam.elev < TILT.min || cam.elev > TILT.max;

    return { step, home, moving };
  }

  window.PlanOrbit = { attach, TILT, HOME_TILT };
})();
