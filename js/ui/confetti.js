/* Lightweight canvas confetti burst for the session-complete screen. */
window.BJJ = window.BJJ || {};

window.BJJ.confetti = (() => {
  const COLORS = ['#ff7a1a', '#ffb020', '#22d3ee', '#a78bfa', '#34d399', '#f472b6', '#ffffff'];

  function burst({ count = 180, duration = 3200, colors = (window.BJJ.brand && window.BJJ.brand.confetti) || COLORS } = {}) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'confetti';
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = (canvas.width = innerWidth * dpr);
    const H = (canvas.height = innerHeight * dpr);

    const parts = Array.from({ length: count }, (_, i) => {
      const fromLeft = i % 2 === 0;
      const angle = (fromLeft ? -60 : -120) + (Math.random() * 40 - 20);
      const speed = (9 + Math.random() * 9) * dpr;
      return {
        x: fromLeft ? W * 0.05 : W * 0.95,
        y: H * 0.75,
        vx: Math.cos((angle * Math.PI) / 180) * speed,
        vy: Math.sin((angle * Math.PI) / 180) * speed,
        w: (6 + Math.random() * 6) * dpr,
        h: (8 + Math.random() * 10) * dpr,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        color: colors[(Math.random() * colors.length) | 0],
      };
    });

    const t0 = performance.now();
    (function frame(now) {
      const t = now - t0;
      ctx.clearRect(0, 0, W, H);
      const fade = Math.max(0, 1 - Math.max(0, t - duration * 0.6) / (duration * 0.4));
      ctx.globalAlpha = fade;
      parts.forEach((p) => {
        p.vy += 0.28 * dpr;
        p.vx *= 0.992;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.rot * 2)));
        ctx.restore();
      });
      if (t < duration) requestAnimationFrame(frame);
      else canvas.remove();
    })(t0);
  }

  return { burst };
})();
