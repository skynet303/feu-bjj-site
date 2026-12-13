/*
 * Renderer for GrappleMap poses on a 2D canvas: an orthographic camera slightly above the mat,
 * looking across the line between the two players (so both stay readable). The bodies themselves
 * are drawn by gm-body.js: "Tu" in a black gi, "Ele" in a white gi with a dark outline.
 * The camera (yaw, centre, zoom) eases towards each new pose, so position changes glide.
 * On top of that automatic yaw the user can orbit (cam.orbit) and tilt (cam.elev) by hand: orbita.js.
 */
(() => {
  const { J, NJ } = window.GMM;
  const ELEV = (24 * Math.PI) / 180;
  // the mat shadow is an ellipse on the floor, this wide across the players' line for its length:
  // on screen at the default tilt that is the 0.32 height-to-width it was tuned at
  const SHADOW_ACROSS = 0.32 / Math.sin(ELEV);

  function makeCamera() {
    return { yaw: null, cx: 0, cy: 0, cz: 0, zoom: null, tx: 0, ty: 0, orbit: 0, elev: ELEV };
  }

  const coreXZ = (p, pl) => [p[(pl * NJ + J.Core) * 3], p[(pl * NJ + J.Core) * 3 + 2]];

  /** aim: yaw along the line between the two cores (nearest of the two directions), centre on both */
  function aim(cam, pose, { snap = false, ease = 0.12 } = {}) {
    const a = coreXZ(pose, 0);
    const b = coreXZ(pose, 1);
    let yaw = Math.atan2(b[1] - a[1], b[0] - a[0]);
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.12 && cam.yaw !== null) yaw = cam.yaw;
    if (pose.viewYaw != null) {
      // Across the torsos can hide the entire lapel side of an angled finish. Travel by
      // the short arc to its authored view; cam.orbit still belongs to the visitor.
      if (cam.viewTarget !== pose.viewYaw || snap) {
        cam.viewTarget = pose.viewYaw;
        cam.viewStart = cam.yaw ?? pose.viewYaw;
      }
      const d = pose.viewYaw - cam.viewStart;
      yaw = cam.viewStart + Math.atan2(Math.sin(d), Math.cos(d)) * (pose.viewMix ?? 1);
    } else if (cam.yaw !== null) {
      cam.viewTarget = null;
      // keep orientation continuous: the line has two directions, take the closer one
      let d = yaw - cam.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) > Math.PI / 2) d -= Math.sign(d) * Math.PI;
      yaw = cam.yaw + d;
    }
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (let j = 0; j < NJ * 2; j++) {
      sx += pose[j * 3];
      sy += pose[j * 3 + 1];
      sz += pose[j * 3 + 2];
    }
    const n = NJ * 2;
    const k = snap || cam.yaw === null ? 1 : ease;
    cam.yaw = cam.yaw === null ? yaw : cam.yaw + (yaw - cam.yaw) * k;
    cam.cx += (sx / n - cam.cx) * k;
    cam.cy += (sy / n - cam.cy) * k;
    cam.cz += (sz / n - cam.cz) * k;
  }

  /** world -> view: x right, y up on screen, d depth (bigger = further); the yaw includes the hand orbit */
  function project(cam, x, y, z) {
    const yaw = cam.yaw + cam.orbit;
    const c = Math.cos(-yaw);
    const s = Math.sin(-yaw);
    const ce = Math.cos(cam.elev);
    const se = Math.sin(cam.elev);
    const dx = x - cam.cx;
    const dz = z - cam.cz;
    const X = c * dx - s * dz;
    const Z = s * dx + c * dz;
    const Y = y - cam.cy;
    return [X, Y * ce - Z * se, -Y * se - Z * ce];
  }

  /** frame the pose; easeIn (default: ease) is how fast it zooms in, so turning the view can pull out quickly but push back in gently */
  function fit(cam, pose, w, h, { snap = false, ease = 0.1, easeIn = ease, margin = 0.78 } = {}) {
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (let j = 0; j < NJ * 2; j++) {
      const [X, Y] = project(cam, pose[j * 3], pose[j * 3 + 1], pose[j * 3 + 2]);
      x0 = Math.min(x0, X);
      x1 = Math.max(x1, X);
      y0 = Math.min(y0, Y - 0.12);
      y1 = Math.max(y1, Y + 0.14);
    }
    const zoom = Math.min((w * margin) / Math.max(x1 - x0, 0.9), (h * margin) / Math.max(y1 - y0, 0.7));
    const tx = -(x0 + x1) / 2;
    const ty = -(y0 + y1) / 2;
    const k = snap || cam.zoom === null ? 1 : ease;
    const kz = snap || cam.zoom === null ? 1 : zoom > cam.zoom ? easeIn : ease;
    cam.zoom = cam.zoom === null ? zoom : cam.zoom + (zoom - cam.zoom) * kz;
    cam.tx += (tx - cam.tx) * k;
    cam.ty += (ty - cam.ty) * k;
  }

  function draw(ctx, pose, cam, { w, h, you = 0, floor = true } = {}) {
    const z = cam.zoom;
    const sx = (X) => w / 2 + (X + cam.tx) * z;
    const sy = (Y) => h / 2 - (Y + cam.ty) * z;
    const P = [];
    for (let j = 0; j < NJ * 2; j++) P.push(project(cam, pose[j * 3], pose[j * 3 + 1], pose[j * 3 + 2]));

    if (floor) {
      // soft contact shadow on the mat under both players: an ellipse on the floor around their
      // middle, long along the line between them (the automatic yaw), seen from wherever the
      // camera has been turned or tilted to
      const n = NJ * 2;
      let mx = 0;
      let mz = 0;
      for (let j = 0; j < n; j++) {
        mx += pose[j * 3];
        mz += pose[j * 3 + 2];
      }
      mx /= n;
      mz /= n;
      const ux = Math.cos(cam.yaw);
      const uz = Math.sin(cam.yaw);
      let lo = Infinity;
      let hi = -Infinity;
      for (let j = 0; j < n; j++) {
        const a = (pose[j * 3] - mx) * ux + (pose[j * 3 + 2] - mz) * uz;
        lo = Math.min(lo, a);
        hi = Math.max(hi, a);
      }
      const along = (hi - lo) / 2 + 0.25;
      const across = along * SHADOW_ACROSS;
      const c = project(cam, mx, 0, mz);
      const u = project(cam, mx + ux * along, 0, mz + uz * along);
      const v = project(cam, mx - uz * across, 0, mz + ux * across);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, 'rgba(40, 25, 15, 0.16)');
      g.addColorStop(1, 'rgba(40, 25, 15, 0)');
      ctx.save();
      // the unit circle -> the floor ellipse on screen (its two half-axes as seen by the camera)
      ctx.transform((u[0] - c[0]) * z, (c[1] - u[1]) * z, (v[0] - c[0]) * z, (c[1] - v[1]) * z, sx(c[0]), sy(c[1]));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    window.GMB.draw(ctx, P, { pose, project: (x, y, zz) => project(cam, x, y, zz), sx, sy, z, you });
  }

  /** one-off still (thumbnails): fresh camera, fitted to the pose */
  function still(canvas, pose, { you = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), margin = 0.86 } = {}) {
    const w = canvas.clientWidth || canvas.width;
    const h = canvas.clientHeight || canvas.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const cam = makeCamera();
    aim(cam, pose, { snap: true });
    fit(cam, pose, w, h, { snap: true, margin });
    draw(ctx, pose, cam, { w, h, you, floor: false });
  }

  window.GMR = { makeCamera, aim, fit, draw, still, ELEV };
})();
