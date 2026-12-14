/*
 * Planeador - the stage: draws the live view and the thumbnails. With WebGL the players are the
 * cartoon gi figures (gi-*.js: bodies, simulated cloth, toon shading); without it (or with ?flat
 * in the address) they are the flat figures of gm-render.js / gm-body.js.
 *   PlanStage.create(canvas) -> { draw({ pose, cam, w, h, you, fading, ghost, now, grips }), resize(), pick?(o, d, pl) }
 *     fading: { from, alpha } while a big jump cross-fades; ghost: { pose, alpha } on hover;
 *     grips: fabric held by a hand (gi figures only); pick: what a ray meets on the gi figures (gi-view.js)
 *   PlanStage.still(canvas, pose, { you, margin }) - a thumbnail (same as GMR.still)
 */
(() => {
  const R = window.GMR;
  const gi = !!(window.GiView && window.GiView.supported());
  const heads = p => window.SESQ?.heads ? window.SESQ.heads(p) : p;

  function flat(canvas) {
    const ctx = canvas.getContext('2d');
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function draw({ pose, cam, w, h, you, fading, ghost }) {
      ctx.clearRect(0, 0, w, h);
      if (fading) {
        ctx.save();
        ctx.globalAlpha = fading.alpha;
        R.draw(ctx, fading.from, cam, { w, h, you });
        ctx.globalAlpha = 1 - fading.alpha;
        R.draw(ctx, pose, cam, { w, h, you, floor: false });
        ctx.restore();
      } else {
        R.draw(ctx, pose, cam, { w, h, you });
      }
      if (ghost) {
        ctx.save();
        ctx.globalAlpha = ghost.alpha;
        R.draw(ctx, ghost.pose, cam, { w, h, you, floor: false });
        ctx.restore();
      }
    }
    resize();
    return { kind: 'flat', draw, resize };
  }

  function renderer(canvas) {
    if (!gi) return flat(canvas);
    const view = window.GiView.live(canvas);
    const base = { kind: 'gi', draw: view.draw, pick: view.pick, resize() {} };
    // "Modelo 3D" (modelo3d.js): the same view with the rigged 3D fighters instead, from the square in the board's corner
    return window.Modelo3D ? window.Modelo3D.wrap(base, view, canvas) : base;
  }

  // All display paths see the same protected skeleton, including the
  // final cross-fade, hover preview and frames blended between chapters.
  function create(canvas) {
    const stage = renderer(canvas);
    const draw = stage.draw;
    stage.draw = function (opts) {
      const { pose, ghost, fading } = opts;
      return draw.call(this, { ...opts, pose: heads(pose),
        ghost: ghost && { ...ghost, pose: heads(ghost.pose) },
        fading: fading && { ...fading, from: heads(fading.from) } });
    };
    return stage;
  }

  const thumbs = gi ? window.GiView.stills() : null;
  const still = (canvas, pose, opts) => (thumbs ? thumbs.still(canvas, heads(pose), opts) : R.still(canvas, heads(pose), opts));

  window.PlanStage = { create, still, gi };
})();
