/*
 * Living gi-fabric background ("constellation" weave): the cotton weave is drawn on a fixed
 * canvas and, around the mouse, its threads ink in darker while sparse thread crossings light
 * up as small stars - so the cursor joins stars with threads. The path it travels lingers for
 * a moment and fades, like a constellation being traced. Nothing moves or scales (no dizziness).
 *
 * The weave geometry matches the CSS fallback (--weave in css/theme-feu.css): two repeating
 * 45deg / -45deg gradients, 2px threads every 5px, laid out like CSS does (gradient line
 * through the box centre). Mouse/trackpad devices only; touch keeps the static CSS weave.
 */
window.BJJ = window.BJJ || {};

window.BJJ.fabric = (() => {
  const PERIOD = 5; // px between threads (CSS: transparent 2px 5px)
  const THREAD = 2; // thread width
  const STAR_EVERY = 4; // a star on every 4th crossing of both thread directions
  const SAMPLE_PX = 10; // spacing of trail points along the pointer path
  let started = false;

  /** CSS angle -> unit direction, plus the gradient start point for a W x H box. */
  function gradientFrame(deg, W, H) {
    const a = (deg * Math.PI) / 180;
    const d = { x: Math.sin(a), y: -Math.cos(a) };
    const len = Math.abs(W * Math.sin(a)) + Math.abs(H * Math.cos(a));
    return { d, len, st: { x: W / 2 - (d.x * len) / 2, y: H / 2 - (d.y * len) / 2 } };
  }

  /** Paint the weave threads (and optionally the stars) into a viewport-sized canvas. */
  function paintWeave(cv, W, H, dpr, { thread, star }) {
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const frames = [gradientFrame(45, W, H), gradientFrame(-45, W, H)];
    g.strokeStyle = thread;
    g.lineWidth = THREAD;
    frames.forEach(({ d, len, st }) => {
      const px = -d.y;
      const py = d.x;
      g.beginPath();
      for (let c = THREAD / 2; c < len; c += PERIOD) {
        const cx = st.x + d.x * c;
        const cy = st.y + d.y * c;
        g.moveTo(cx - px * len, cy - py * len);
        g.lineTo(cx + px * len, cy + py * len);
      }
      g.stroke();
    });
    if (!star) return;
    // crossings: solve p.d1 = A and p.d2 = B for thread centres A, B (d1 = (r,-r), d2 = (-r,-r))
    const [f1, f2] = frames;
    const r = Math.SQRT1_2;
    const base1 = f1.st.x * f1.d.x + f1.st.y * f1.d.y;
    const base2 = f2.st.x * f2.d.x + f2.st.y * f2.d.y;
    g.fillStyle = star;
    g.beginPath();
    for (let c1 = THREAD / 2; c1 < f1.len; c1 += PERIOD * STAR_EVERY) {
      for (let c2 = THREAD / 2; c2 < f2.len; c2 += PERIOD * STAR_EVERY) {
        const A = (base1 + c1) / r;
        const B = (base2 + c2) / r;
        const x = (A - B) / 2;
        const y = (-B - A) / 2;
        if (x < -2 || y < -2 || x > W + 2 || y > H + 2) continue;
        g.moveTo(x + 1.5, y);
        g.arc(x, y, 1.5, 0, Math.PI * 2);
      }
    }
    g.fill();
  }

  function init(opts = {}) {
    if (started) return;
    started = true;
    const radius = opts.radius || 70; // reach of the ink around each trail point
    const life = opts.life || 900; // ms a traced path lingers
    const ink = opts.ink || 'rgba(60, 40, 20, 0.16)';
    const starInk = opts.star || 'rgba(120, 30, 20, 0.42)';
    const faint = opts.faint || 'rgba(60, 40, 20, 0.018)';

    const base = document.createElement('div');
    base.className = 'fabric';
    base.setAttribute('aria-hidden', 'true');
    document.body.prepend(base);
    document.body.classList.add('has-fabric');

    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!fine.matches || reduce.matches) return;

    const cv = document.createElement('canvas');
    cv.className = 'fabric-canvas';
    cv.setAttribute('aria-hidden', 'true');
    base.after(cv);
    document.body.classList.add('has-fabric-canvas');
    const ctx = cv.getContext('2d');
    const faintCv = document.createElement('canvas');
    const darkCv = document.createElement('canvas');
    const maskCv = document.createElement('canvas');
    const mctx = maskCv.getContext('2d');
    let W = 0;
    let H = 0;
    let dpr = 1;

    const trail = []; // { x, y, t }
    let raf = 0;
    let last = null;

    function layout() {
      W = document.documentElement.clientWidth;
      H = document.documentElement.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = maskCv.width = Math.round(W * dpr);
      cv.height = maskCv.height = Math.round(H * dpr);
      cv.style.width = `${W}px`;
      cv.style.height = `${H}px`;
      paintWeave(faintCv, W, H, dpr, { thread: faint });
      paintWeave(darkCv, W, H, dpr, { thread: ink, star: starInk });
      draw(performance.now());
    }

    function draw(now) {
      while (trail.length && now - trail[0].t > life) trail.shift();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(faintCv, 0, 0);
      if (!trail.length) return false;

      // soft ink mask along the path: newest points strongest, older ones fading out
      mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      mctx.globalCompositeOperation = 'source-over';
      mctx.clearRect(0, 0, W, H);
      trail.forEach((p) => {
        const k = 1 - (now - p.t) / life;
        const a = k * k;
        const rad = radius * (0.55 + 0.45 * k);
        const grad = mctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad);
        grad.addColorStop(0, `rgba(0,0,0,${0.55 * a})`);
        grad.addColorStop(0.55, `rgba(0,0,0,${0.22 * a})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        mctx.fillStyle = grad;
        mctx.fillRect(p.x - rad, p.y - rad, rad * 2, rad * 2);
      });
      mctx.globalCompositeOperation = 'source-in';
      mctx.setTransform(1, 0, 0, 1, 0, 0);
      mctx.drawImage(darkCv, 0, 0);
      ctx.drawImage(maskCv, 0, 0);
      return true;
    }

    const tick = (now) => {
      raf = draw(now) ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    document.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
        const now = performance.now();
        const p = { x: e.clientX, y: e.clientY };
        if (last) {
          // fill the path with evenly spaced points so fast moves still join up
          const dx = p.x - last.x;
          const dy = p.y - last.y;
          const n = Math.min(24, Math.floor(Math.hypot(dx, dy) / SAMPLE_PX));
          for (let i = 1; i <= n; i++) trail.push({ x: last.x + (dx * i) / (n + 1), y: last.y + (dy * i) / (n + 1), t: now });
        }
        trail.push({ ...p, t: now });
        if (trail.length > 160) trail.splice(0, trail.length - 160);
        last = p;
        wake();
      },
      { passive: true },
    );
    document.documentElement.addEventListener('mouseleave', () => (last = null));
    let resizeT = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeT);
      resizeT = setTimeout(layout, 120);
    });
    layout();
  }

  return { init };
})();
