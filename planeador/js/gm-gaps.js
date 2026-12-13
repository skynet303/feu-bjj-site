/*
 * Planeador - through the gap, never through the arm (one of the laws of movement, gm-law.js).
 * An arm and the side of the body make a loop: shoulder, elbow, wrist and back to the hip on that
 * side - the gap under the armpit. A part of the other player (a thigh, a shin, an upper arm, a
 * forearm) that ends a move on the other side of that loop than it started - a leg going in
 * between his arm and his body on its way onto his shoulder, an arm coming out from under an
 * armpit - can only get there through the gap or round the hand: never through the arm, never
 * through the flank. GrappleMap's own animations mostly do that; a path made up between two poses
 * (a glide) often doesn't, and the laws alone then keep the part on its side, so the move ends as
 * something else. Here: when and where the move's own path takes a part across a loop through
 * flesh, and how to bend the path there - at that moment the part crosses where the gap is widest
 * (as near as it can to where it was crossing), and the arm opens, out from the body, when even
 * there the gap is too narrow for it.
 *   GMGaps.find(own, from, to)   own: (u, out) -> the move's own path (u in [0, 1]); from / to:
 *                                the lawful start and end. -> the bends: [{ u, w, vec }], each
 *                                joints moved by vec (2 x 23 x 3) at u, easing out w either side
 *   GMGaps.offset(bends, u, out) adds the bends at u to a pose on the path
 *   GMGaps.inside(pose)          which parts are in which loops (for the checks)
 */
(() => {
  const { J, NJ } = window.GMM;
  const N = NJ * 2;
  const SIDES = ['Left', 'Right'];
  const SAMPLES = 48; // along the move's own path
  const MARGIN = 0.015; // m of room left round a part going through
  const REACH = 0.45; // m: the most a part is bent off its path
  const OPEN = 0.25; // m: the most an arm opens

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const at = (p, pl, j) => {
    const i = (pl * NJ + j) * 3;
    return [p[i], p[i + 1], p[i + 2]];
  };

  // a loop's corners: shoulder, elbow, wrist, hip (same side), then the fingers and the knee (the
  // hand and the thigh at its open side); the arm's joints that open it
  const LOOPS = SIDES.map((s) => ({
    name: `${s} arm`,
    js: ['Shoulder', 'Elbow', 'Wrist', 'Hip', 'Fingers', 'Knee'].map((n) => J[s + n]),
    arm: ['Elbow', 'Wrist', 'Hand', 'Fingers'].map((n) => J[s + n]),
  }));
  // the flesh round the gap, [from, to, radius there, radius here] (as thick as gm-law.js
  // capsules): upper arm, forearm and hand; flank and thigh. Wrist -> hip is the open side.
  const RIM = [
    [0, 1, 0.05, 0.042, 'arm'], [1, 2, 0.04, 0.03, 'arm'], [2, 4, 0.032, 0.026, 'arm'],
    [3, 0, 0.1, 0.1, 'flank'], [3, 5, 0.082, 0.055, 'flank'],
  ];
  // the parts that go through: bone a -> b, its thickness, and what moves when it is bent towards
  // the gap. A bone off the torso (thigh, upper arm) turns about its root, so the joints past it
  // move further the nearer the root it crosses; a shin or a forearm moves bodily.
  const THREADS = SIDES.flatMap((s) => [
    { name: `${s} thigh`, limb: `${s} leg`, a: J[`${s}Hip`], b: J[`${s}Knee`], r: 0.07, root: true, moves: ['Knee', 'Ankle', 'Heel', 'Toe'] },
    { name: `${s} shin`, limb: `${s} leg`, a: J[`${s}Knee`], b: J[`${s}Ankle`], r: 0.045, root: false, moves: ['Knee', 'Ankle', 'Heel', 'Toe'] },
    { name: `${s} upper arm`, limb: `${s} arm`, a: J[`${s}Shoulder`], b: J[`${s}Elbow`], r: 0.046, root: true, moves: ['Elbow', 'Wrist', 'Hand', 'Fingers'] },
    { name: `${s} forearm`, limb: `${s} arm`, a: J[`${s}Elbow`], b: J[`${s}Wrist`], r: 0.035, root: false, moves: ['Elbow', 'Wrist', 'Hand', 'Fingers'] },
  ].map((t) => ({ ...t, moves: t.moves.map((n) => J[s + n]) })));

  /** where segment p -> q goes through triangle a b c: { s along the segment, X } or null (Moller-Trumbore) */
  function pierce(p, q, a, b, c) {
    const e1 = sub(b, a);
    const e2 = sub(c, a);
    const dir = sub(q, p);
    const h = cross(dir, e2);
    const det = dot(e1, h);
    if (Math.abs(det) < 1e-12) return null;
    const f = 1 / det;
    const o = sub(p, a);
    const u = f * dot(o, h);
    if (u < 0 || u > 1) return null;
    const qv = cross(o, e1);
    const v = f * dot(dir, qv);
    if (v < 0 || u + v > 1) return null;
    const s = f * dot(e2, qv);
    return s >= 0 && s <= 1 ? { s, X: add(p, mul(dir, s)) } : null;
  }

  /** the loop's corners in a pose */
  const corners = (p, pl, loop) => loop.js.map((j) => at(p, pl, j));

  /** where a part goes through a loop (null: it doesn't) */
  function through(p, plT, thread, plL, loop) {
    const [S, E, W, H] = corners(p, plL, loop);
    const A = at(p, plT, thread.a);
    const B = at(p, plT, thread.b);
    return pierce(A, B, S, E, W) || pierce(A, B, S, W, H);
  }

  /** nearest point of segment a -> b to p, and how far along */
  function onSegment(p, a, b) {
    const ab = sub(b, a);
    const l2 = dot(ab, ab);
    const t = l2 > 1e-12 ? Math.min(1, Math.max(0, dot(sub(p, a), ab) / l2)) : 0;
    return { q: add(a, mul(ab, t)), t };
  }

  /** room at point P of a loop: how far it is from the arm's flesh and from the flank's */
  function room(P, C) {
    const out = { arm: Infinity, flank: Infinity };
    RIM.forEach(([i, k, ri, rk, kind]) => {
      const { q, t } = onSegment(P, C[i], C[k]);
      out[kind] = Math.min(out[kind], len(sub(P, q)) - (ri + (rk - ri) * t));
    });
    return out;
  }

  /**
   * The gap to go through, near X: the point of the loop with the most room either side (the
   * middle of the gap, where it is widest), as near X as it can; and how far the arm has to open
   * so a part `need` thick fits through it, which way.
   */
  function gap(C, X, need) {
    let best = null;
    const tris = [[C[0], C[1], C[2]], [C[0], C[2], C[3]]];
    const n = 8;
    tris.forEach(([a, b, c]) => {
      for (let i = 0; i <= n; i++) {
        for (let k = 0; k <= n - i; k++) {
          const P = add(add(mul(a, 1 - (i + k) / n), mul(b, i / n)), mul(c, k / n));
          const r = room(P, C);
          const fit = Math.min(r.arm, r.flank);
          // enough room is enough: past that, nearer X wins
          const score = Math.min(fit, need) - 0.25 * len(sub(P, X));
          if (!best || score > best.score) best = { P, r, fit, score };
        }
      }
    });
    // too narrow: the arm opens out from the flank (the gap's middle moves out with it by half)
    const short = Math.min(OPEN, Math.max(0, 2 * need - (best.r.arm + best.r.flank)));
    const { q } = onSegment(C[1], C[3], C[0]);
    let out = sub(C[1], q);
    const l = len(out);
    out = l > 1e-6 ? mul(out, 1 / l) : [0, 1, 0];
    return { G: add(best.P, mul(out, short / 2)), open: mul(out, short) };
  }

  /** which parts are in which loops: { 'p1 Left thigh in p0 Right arm': { s, X }, ... } */
  function inside(p) {
    const out = {};
    for (let pl = 0; pl < 2; pl++) {
      LOOPS.forEach((loop) => {
        THREADS.forEach((thread) => {
          const hit = through(p, 1 - pl, thread, pl, loop);
          if (hit) out[`p${1 - pl} ${thread.name} in p${pl} ${loop.name}`] = hit;
        });
      });
    }
    return out;
  }

  /**
   * The bends a move needs. Per part and loop that the move takes it in or out of: the last time
   * its own path crosses the loop - if that is through flesh (less room there than the part is
   * thick), the path is bent there, the part over to the gap and the arm open.
   */
  function find(own, from, to) {
    const path = [];
    for (let k = 0; k <= SAMPLES; k++) {
      const out = new Float32Array(N * 3);
      own(k / SAMPLES, out);
      path.push(out);
    }
    // the move's ends as they are played (lawful), the crossings on its own path
    path[0] = from;
    path[SAMPLES] = to;
    const bends = new Map(); // per limb and loop: the biggest
    for (let pl = 0; pl < 2; pl++) {
      LOOPS.forEach((loop) => {
        THREADS.forEach((thread) => {
          const plT = 1 - pl;
          const hits = path.map((p) => through(p, plT, thread, pl, loop));
          if (!hits[0] === !hits[SAMPLES]) return;
          // the last crossing: from k - 1 to k
          let k = SAMPLES;
          while (k > 0 && !hits[k] === !hits[k - 1]) k--;
          if (k === 0) return;
          const kin = hits[k] ? k : k - 1;
          const { X, s } = hits[kin];
          const C = corners(path[kin], pl, loop);
          const need = thread.r + MARGIN;
          const r = room(X, C);
          if (Math.min(r.arm, r.flank) >= need) return; // it went through the gap: nothing to bend
          const { G, open } = gap(C, X, need);
          let D = sub(G, X);
          const reach = thread.root ? 1 / Math.max(s, 0.35) : 1;
          D = mul(D, reach);
          const l = len(D);
          if (l > REACH) D = mul(D, REACH / l);
          const vec = new Float64Array(N * 3);
          thread.moves.forEach((j) => vec.set(D, (plT * NJ + j) * 3));
          loop.arm.forEach((j) => vec.set(open, (pl * NJ + j) * 3));
          // the bend eases in and out round the crossing, inside the move
          const u = (k - 0.5) / SAMPLES;
          const w = Math.min(0.3, u, 1 - u);
          if (w < 0.08) return;
          const key = `${plT} ${thread.limb} ${pl} ${loop.name}`;
          const size = len(D) + len(open);
          const was = bends.get(key);
          if (!was || size > was.size) bends.set(key, { u, w, vec, size, what: `p${plT} ${thread.name} / p${pl} ${loop.name}` });
        });
      });
    }
    return [...bends.values()];
  }

  /** the bends at u added to pose `out` */
  function offset(bends, u, out) {
    bends.forEach(({ u: c, w, vec }) => {
      const d = Math.abs(u - c) / w;
      if (d >= 1) return;
      const k = Math.cos((Math.PI / 2) * d) ** 2;
      for (let i = 0; i < out.length; i++) out[i] += vec[i] * k;
    });
    return out;
  }

  window.GMGaps = { find, offset, inside, LOOPS, THREADS };
})();
