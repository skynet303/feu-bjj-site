/*
 * Body drawing for the Planeador figures. GrappleMap gives a skeleton (23 joints per player); this
 * dresses it as a simple figure with human proportions:
 *   - torso: one solid rounded block over shoulders and hips, with the neck growing out of it
 *   - limbs: tapered from shoulder/hip to elbow/knee to wrist/ankle, with palms and feet
 *   - head: an oval that follows the neck (and shortens when it points at the camera)
 * Each body part is one shape with a single outline (natural lines only at elbows and knees), and
 * parts of both players are drawn back to front. Far-side limbs are a touch lighter, for depth.
 * Radii are in metres (scaled by the camera zoom).
 */
(() => {
  const { J, NJ } = window.GMM;

  // one drawable part = tapered pieces [jointA, radiusA, jointB, radiusB] drawn as a single shape;
  // root/other = this side's and the other side's shoulder (arms) or hip (legs), to tell the far side
  const other = { Left: 'Right', Right: 'Left' };
  const LIMBS = ['Left', 'Right'].flatMap((s) => [
    { root: `${s}Shoulder`, pieces: [[`${s}Shoulder`, 0.054, `${s}Elbow`, 0.041]] },
    { root: `${s}Shoulder`, pieces: [[`${s}Elbow`, 0.04, `${s}Wrist`, 0.029], [`${s}Wrist`, 0.03, `${s}Hand`, 0.035], [`${s}Hand`, 0.034, `${s}Fingers`, 0.025]] },
    { root: `${s}Hip`, pieces: [[`${s}Hip`, 0.083, `${s}Knee`, 0.055]] },
    { root: `${s}Hip`, pieces: [[`${s}Knee`, 0.053, `${s}Ankle`, 0.034], [`${s}Ankle`, 0.034, `${s}Heel`, 0.031], [`${s}Heel`, 0.03, `${s}Toe`, 0.023], [`${s}Ankle`, 0.031, `${s}Toe`, 0.025]] },
  ]).map(({ root, pieces }) => ({
    root: J[root],
    other: J[root.replace(/^(Left|Right)/, (m) => other[m])],
    pieces: pieces.map(([a, ra, b, rb]) => [J[a], ra, J[b], rb]),
  }));
  const TORSO = [J.LeftShoulder, J.RightShoulder, J.RightHip, J.LeftHip];
  // the torso as a 3D volume around the skeleton: half-depth front/back of chest and pelvis, extra
  // hip width beyond the hip joints, and a soft rounding of the outline (metres)
  // (the outline is grown by TORSO_ROUND, so the offsets are smaller than the real half-depths:
  // chest ~10.5 cm, pelvis ~9.5 cm; ~37 cm across the shoulders (the arms add the rest), ~28 at the
  // waist, ~35 at the hips). The shoulder joints are the arm sockets, so the torso stops just inside.
  const CHEST_DEPTH = 0.06;
  const SHOULDER_DEPTH = 0.02;
  const SHOULDER_IN = 0.03;
  const PELVIS_DEPTH = 0.05;
  const HIP_WIDTH = 0.015;
  const WAIST = { at: 0.62, half: 0.095, depth: 0.045 }; // fraction from shoulders to hips, half-width, half-depth
  const TRAPEZIUS = { up: 0.035, depth: 0.035 }; // the torso rises around the base of the neck
  const TORSO_ROUND = 0.045;
  const NECK = [J.Neck, 0.058, J.Head, 0.047];
  const HEAD = { across: 0.1, along: 0.123, neck: 0.165 };

  const STYLE = {
    you: { fill: '#1d1916', far: '#3b342f', line: '#f6f2eb' },
    them: { fill: '#fbf8f2', far: '#e3dccf', line: '#2b2521' },
  };

  /** add the outline of a cone between two circles (a tapered limb piece) as a subpath */
  function tapered(ctx, x1, y1, r1, x2, y2, r2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const d = Math.hypot(dx, dy);
    if (d <= Math.abs(r1 - r2) + 0.01) {
      const big = r1 >= r2;
      const [x, y, r] = big ? [x1, y1, r1] : [x2, y2, r2];
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
      return;
    }
    const th = Math.atan2(dy, dx);
    const al = Math.acos((r1 - r2) / d);
    ctx.moveTo(x1 + r1 * Math.cos(th + al), y1 + r1 * Math.sin(th + al));
    ctx.arc(x1, y1, r1, th + al, th - al + Math.PI * 2);
    ctx.lineTo(x2 + r2 * Math.cos(th - al), y2 + r2 * Math.sin(th - al));
    ctx.arc(x2, y2, r2, th - al, th + al);
    ctx.closePath();
  }

  // ---------------------------------------------------------------- small 3D helpers
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };

  /**
   * 3D points on the torso surface, as two volumes that meet at a narrower waist:
   * [ribcage (shoulders, chest, waist), pelvis (waist, hips)] - drawn together they pinch at the waist
   */
  function torsoPoints(pose, o) {
    const at = (j) => [pose[(o + j) * 3], pose[(o + j) * 3 + 1], pose[(o + j) * 3 + 2]];
    const ls = at(J.LeftShoulder);
    const rs = at(J.RightShoulder);
    const lh = at(J.LeftHip);
    const rh = at(J.RightHip);
    const side = unit(add(sub(rs, ls), sub(rh, lh)));
    const up = unit(sub(mid(ls, rs), mid(lh, rh)));
    const fwd = unit(cross(up, side));
    const chest = add(mid(ls, rs), up, -0.07);
    const waist = add(mid(ls, rs), sub(mid(lh, rh), mid(ls, rs)), WAIST.at);
    const neck = at(J.Neck);
    const head = at(J.Head);
    const trap = add(neck, unit(sub(head, neck)), TRAPEZIUS.up);
    const ribs = [];
    const pelvis = [];
    [-1, 1].forEach((f) => {
      const wl = add(add(waist, side, -WAIST.half), fwd, f * WAIST.depth);
      const wr = add(add(waist, side, WAIST.half), fwd, f * WAIST.depth);
      ribs.push(
        add(add(ls, side, SHOULDER_IN), fwd, f * SHOULDER_DEPTH),
        add(add(rs, side, -SHOULDER_IN), fwd, f * SHOULDER_DEPTH),
        add(chest, fwd, f * CHEST_DEPTH),
        add(trap, fwd, f * TRAPEZIUS.depth),
        wl,
        wr,
      );
      pelvis.push(wl, wr, add(add(lh, side, -HIP_WIDTH), fwd, f * PELVIS_DEPTH), add(add(rh, side, HIP_WIDTH), fwd, f * PELVIS_DEPTH));
    });
    return [ribs, pelvis];
  }

  /** convex hull of 2D points (monotone chain) */
  function hull(points) {
    const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lower = [];
    const upper = [];
    p.forEach((q) => {
      while (lower.length >= 2 && turn(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
      lower.push(q);
    });
    p.slice().reverse().forEach((q) => {
      while (upper.length >= 2 && turn(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
      upper.push(q);
    });
    return lower.slice(0, -1).concat(upper.slice(0, -1));
  }

  /**
   * Draw both players. P: projected joints [X, Y, depth] (bigger depth = further away);
   * pose: the world joints (for the torso volume); project: world -> [X, Y, depth];
   * sx/sy: view -> canvas; z: pixels per metre; you: which player is "Tu".
   */
  function draw(ctx, P, { pose, project, sx, sy, z, you }) {
    const outline = Math.max(1.1, z * 0.0105);
    const pt = (i) => [sx(P[i][0]), sy(P[i][1])];
    const items = [];

    for (let pl = 0; pl < 2; pl++) {
      const st = pl === you ? STYLE.you : STYLE.them;
      const o = pl * NJ;
      const torsoDepth = TORSO.reduce((s, j) => s + P[o + j][2], 0) / TORSO.length;
      const outlinePts = torsoPoints(pose, o).map((vol) => hull(vol.map((q) => {
        const v = project(q[0], q[1], q[2]);
        return [sx(v[0]), sy(v[1])];
      })));

      items.push({ depth: torsoDepth, draw: () => drawTorso(ctx, outlinePts, pt(o + NECK[0]), pt(o + NECK[2]), z, outline, st) });

      LIMBS.forEach(({ root, other: opposite, pieces }) => {
        const joints = pieces.flatMap(([a, , b]) => [a, b]);
        const depth = joints.reduce((s, j) => s + P[o + j][2], 0) / joints.length;
        // limbs on the far side of the body are a touch lighter - reads as depth, not as a seam.
        // Compare left vs right shoulder/hip, which sit at the same height, so looking down at the
        // mat doesn't make everything below the chest count as "far"
        const fill = P[o + root][2] > P[o + opposite][2] + 0.03 ? st.far : st.fill;
        items.push({
          depth,
          draw: () => {
            const subs = pieces.map(([a, ra, b, rb]) => {
              const [x1, y1] = pt(o + a);
              const [x2, y2] = pt(o + b);
              return () => tapered(ctx, x1, y1, ra * z, x2, y2, rb * z);
            });
            shape(ctx, subs, fill, st.line, outline);
          },
        });
      });

      items.push({ depth: P[o + J.Head][2] - 0.01, draw: () => drawHead(ctx, pt(o + J.Neck), pt(o + J.Head), z, outline, st) });
    }

    items.sort((a, b) => b.depth - a.depth);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    items.forEach((it) => it.draw());
  }

  /** one part: outline every piece, then fill each piece, so the outline only shows on the part's edge */
  function shape(ctx, subs, fill, line, outline) {
    ctx.beginPath();
    subs.forEach((s) => s());
    ctx.lineWidth = outline * 2;
    ctx.strokeStyle = line;
    ctx.stroke();
    ctx.fillStyle = fill;
    subs.forEach((s) => {
      ctx.beginPath();
      s();
      ctx.fill();
    });
  }

  /**
   * torso: the outlines of its two volumes (ribcage, pelvis) grown by a fixed radius with round
   * corners - unlike a curve through the outline's points, this changes smoothly while points join
   * or leave the outline mid-move. Outline both first, then fill both, so they join without a seam.
   */
  function drawTorso(ctx, volumes, neck, head, z, outline, st) {
    // the neck first, so the torso (shoulders, trapezius) covers its base and only a short neck shows
    shape(ctx, [() => tapered(ctx, neck[0], neck[1], NECK[1] * z, head[0], head[1], NECK[3] * z)], st.fill, st.line, outline);
    const path = () => {
      ctx.beginPath();
      volumes.forEach((pts) => {
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
      });
    };
    const r = TORSO_ROUND * z;
    path();
    ctx.lineWidth = 2 * (r + outline);
    ctx.strokeStyle = st.line;
    ctx.stroke();
    ctx.lineWidth = 2 * r;
    ctx.strokeStyle = st.fill;
    ctx.stroke();
    ctx.fillStyle = st.fill;
    volumes.forEach((pts) => {
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fill();
    });
  }

  /** head: an oval along the neck, rounder when the neck points at (or away from) the camera */
  function drawHead(ctx, neck, head, z, outline, st) {
    const dx = head[0] - neck[0];
    const dy = head[1] - neck[1];
    const seen = Math.min(1, Math.hypot(dx, dy) / (HEAD.neck * z)); // 1 = neck seen side-on
    const along = (HEAD.across + (HEAD.along - HEAD.across) * seen) * z;
    const across = HEAD.across * z;
    const rot = Math.atan2(dy, dx);
    // the head joint is the middle of the skull
    const cx = head[0];
    const cy = head[1];
    ctx.beginPath();
    ctx.ellipse(cx, cy, along, across, rot, 0, Math.PI * 2);
    ctx.fillStyle = st.fill;
    ctx.fill();
    ctx.lineWidth = outline;
    ctx.strokeStyle = st.line;
    ctx.stroke();
  }

  window.GMB = { draw };
})();
