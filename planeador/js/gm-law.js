/*
 * Planeador - the laws of movement. GrappleMap gives key poses for stick figures and the planner
 * goes from one to the next; on their own, the joints would slide in straight lines between them,
 * through whatever is in the way: a shin through an arm on its way onto a shoulder, a thigh through
 * a chest. Every pose the planner shows - standing still or on its way somewhere - comes through
 * here first and obeys these laws:
 *   1. bodies are solid: no part of one player goes into the other (limbs, torso, neck and head
 *      are capsules as thick as the figures). What is in the way gets pushed aside, and a part on
 *      its way somewhere goes over, under or around it, never through.
 *   2. bones keep their length, elbows and knees fold only as far as they can, nothing goes into
 *      the mat; on the way through a move a shoulder turns its arm no further than is comfortable,
 *      unless the move starts or ends with it turned further, and turns it from one way to the next
 *      mostly while the arm is near straight, where that costs the elbow next to nothing
 *      (gm-range.js: the elbow swings round the shoulder-wrist line; the hand stays on what it holds)
 *   3. parts travel on natural paths: between two poses with no animation in between (a glide)
 *      every bone turns from the joint it hangs off, carried along by its parent, so a leg swings
 *      up from the hip instead of its knee and foot sliding across in straight lines
 * How: a move is played as a short simulation (position-based dynamics on both players' 23
 * joints). The joints are pulled along the move's own path; after every small step the laws are
 * enforced, so a part that meets another slides along it and around it, pushing it aside as it
 * goes. It can't tunnel through: it was never inside. Still poses are settled the same way.
 *   GMLaw.rest(pose)                     the pose as it stands, made lawful (cached per pose)
 *   GMLaw.route(keys, pace, { from, glide, actor, gentler, trust, apply })
 *                                        a move as it is played: the plain lawful motion, else
 *                                        through the gap under an arm (gm-gaps.js), over, with
 *                                        room made, as a variant, or let through (see route);
 *                                        actor: who does a glide, so he makes it happen (gm-agency.js:
 *                                        as far ahead as the laws let him, .lead; apply: 'tap' |
 *                                        'meet' | 'regrip', a move made without the pose changing)
 *   GMLaw.plan(keys, pace, { from, glide, actor, gentler, apply, apart, lift, bends, free })
 *                                        one lawful motion through key poses, starting from `from`
 *                                        (what is on screen): { sample(u), last() }, u in [0, 1]
 *   GMLaw.natural(a, b)                  (u, out) -> the natural in-between of two poses
 *   GMLaw.measure(pose)                  how far a pose breaks the laws (for checks)
 */
(() => {
  const { J, NJ } = window.GMM;
  const N = NJ * 2;
  const SIDES = ['Left', 'Right'];

  // the knobs (GMLaw.K, so the checks can try other values)
  const K = {
    core: 0.45, // the hard core's share of a part's thickness (see solid; GrappleMap's own poses keep out of it)
    soft: 0.25, // share of the flesh's overlap pushed back per round
    momentum: 0.02, // m per step at which a moving joint gives half as much
    steps: 24, // simulation steps per GrappleMap keyframe gap (a glide counts as two)
    hold: 6, // steps at the end to settle on the last pose
    pull: 0.2, // per round: how far a joint is pulled onto the path
    reach: 0.01, // m: ... and at most this far
    iters: 4, // rounds of the laws per sub-step
    clean: 6, // after each step, rounds of the laws alone (nothing left half inside on screen)
    maxStep: 0.012, // m a joint is carried per sub-step at most (thin parts can't tunnel)
    catch: 0.02, // m per step a joint may move beyond the path's own motion (no snapping back)
    close: 0.15, // ... plus this share of how far behind its path it was (a big gap closes over a few steps)
    lunge: 0.06, // m: ... that share at most (a limb far behind closes in over many steps, never in one lunge)
    restIters: 48, // settling a still pose: rounds, and the pull per round
    restPull: 0.08,
  };

  // ---------------------------------------------------------------- the body
  // bones (and struts that keep the torso's shape under a push, looser so it still bends and
  // twists): [joint, joint, stiffness]; their lengths are the pose's being aimed at
  const BONES = [
    ...SIDES.flatMap((s) => [
      [`${s}Toe`, `${s}Heel`, 1], [`${s}Toe`, `${s}Ankle`, 1], [`${s}Heel`, `${s}Ankle`, 1],
      [`${s}Ankle`, `${s}Knee`, 1], [`${s}Knee`, `${s}Hip`, 1], [`${s}Hip`, 'Core', 1], ['Core', `${s}Shoulder`, 1],
      [`${s}Shoulder`, `${s}Elbow`, 1], [`${s}Elbow`, `${s}Wrist`, 1],
      [`${s}Wrist`, `${s}Hand`, 1], [`${s}Hand`, `${s}Fingers`, 1], [`${s}Wrist`, `${s}Fingers`, 1],
      [`${s}Shoulder`, 'Neck', 1],
    ]),
    ['LeftHip', 'RightHip', 1], ['LeftShoulder', 'RightShoulder', 1], ['Neck', 'Head', 1],
    ['LeftHip', 'LeftShoulder', 0.5], ['RightHip', 'RightShoulder', 0.5],
    ['LeftHip', 'RightShoulder', 0.3], ['RightHip', 'LeftShoulder', 0.3], ['Core', 'Neck', 0.5], ['Core', 'Head', 0.2],
  ].map(([a, b, k]) => [J[a], J[b], k]);

  // how far elbows and knees fold at most: the smallest angle left between the two bones
  // (GrappleMap's own poses go down to about 20 degrees)
  const FOLDS = SIDES.flatMap((s) => [
    [J[`${s}Shoulder`], J[`${s}Elbow`], J[`${s}Wrist`], (15 * Math.PI) / 180],
    [J[`${s}Hip`], J[`${s}Knee`], J[`${s}Ankle`], (14 * Math.PI) / 180],
  ]);

  // ... and which way they bend: an elbow or knee turns round the line through the joints either
  // side of it (shoulder and wrist, hip and ankle) at most TURN away from the way the pose aimed at
  // bends it, taken in the chest's / pelvis' own frame so it turns with the body. Turning round
  // that line keeps both bones' lengths. A limb bent less than BENT has no clear way it bends; up
  // to twice that, the limit closes in from all the way round (no sudden hold on a limb unbending).
  const HINGES = SIDES.flatMap((s) => [
    [J[`${s}Shoulder`], J[`${s}Elbow`], J[`${s}Wrist`], 1],
    [J[`${s}Hip`], J[`${s}Knee`], J[`${s}Ankle`], 0],
  ]);
  const TURN = (60 * Math.PI) / 180;
  const BENT = 0.04; // m
  // a hinge already turned further (pushed there by the other player, or bending a new way) turns no
  // further, and the law brings it back at most this much per step of a move (no snap)
  const UNTURN = (5 * Math.PI) / 180;

  // how easily each joint gives way when pushed (1 / mass): the torso is heavy, hands and feet light
  const GIVE = new Float64Array(NJ).fill(1);
  [['Core', 0.15], ['LeftHip', 0.25], ['RightHip', 0.25], ['LeftShoulder', 0.3], ['RightShoulder', 0.3], ['Neck', 0.3], ['Head', 0.5],
    ['LeftKnee', 0.8], ['RightKnee', 0.8], ['LeftElbow', 0.8], ['RightElbow', 0.8]].forEach(([j, w]) => (GIVE[J[j]] = w));
  // ... and while a move plays, a part on its way somewhere carries its momentum: it pushes what is
  // in its way aside rather than being stopped by it (the giving of both players' joints, W)
  const W = new Float64Array(N);
  function still() {
    for (let j = 0; j < N; j++) W[j] = GIVE[j % NJ];
  }
  function moving(T, Tp) {
    for (let j = 0; j < N; j++) {
      const v = Math.hypot(T[j * 3] - Tp[j * 3], T[j * 3 + 1] - Tp[j * 3 + 1], T[j * 3 + 2] - Tp[j * 3 + 2]);
      W[j] = GIVE[j % NJ] / (1 + v / K.momentum);
    }
  }
  still();

  // nothing goes into the mat: GrappleMap's own joint radii
  const FLOOR = new Float64Array(NJ);
  [['Toe', 0.025], ['Heel', 0.03], ['Ankle', 0.03], ['Knee', 0.05], ['Hip', 0.09], ['Shoulder', 0.08], ['Elbow', 0.045], ['Wrist', 0.02],
    ['Hand', 0.02], ['Fingers', 0.02]].forEach(([j, r]) => SIDES.forEach((s) => (FLOOR[J[s + j]] = r)));
  FLOOR[J.Core] = 0.1;
  FLOOR[J.Neck] = 0.05;
  FLOOR[J.Head] = 0.11;

  /**
   * The solid body: capsules [end a, end b, radius a, radius b] as thick as the gi figures' flesh
   * (gi-rig.js colliders). An end is a joint, or a point of the torso made of several joints:
   * sections across the torso along the spine (a curve from the hips through Core to the
   * shoulders), each reaching out to the sides along the hip / shoulder line.
   */
  const one = (n) => [[J[n], 1]];
  function section(s, half) {
    const c = [[J.LeftHip, (1 - s) ** 2 / 2], [J.RightHip, (1 - s) ** 2 / 2], [J.Core, 2 * s * (1 - s)], [J.LeftShoulder, s * s / 2], [J.RightShoulder, s * s / 2]];
    // out to the side: the hip line (0.23 m) low down, the shoulder line (0.33 m) higher up
    const side = (k) => c.map(([j, w]) => {
      let d = 0;
      if (j === J.LeftHip) d = -(1 - s) * half / 0.23;
      if (j === J.RightHip) d = (1 - s) * half / 0.23;
      if (j === J.LeftShoulder) d = -s * half / 0.33;
      if (j === J.RightShoulder) d = s * half / 0.33;
      return [j, w + k * d];
    });
    return [side(-1), side(1)];
  }
  // [end a, end b, radius a, radius b, hard core share (hands grip: they close round a wrist, a
  // sleeve, a collar, so theirs is small)]
  const CAPS = [
    ...SIDES.flatMap((s) => [
      [one(`${s}Shoulder`), one(`${s}Elbow`), 0.05, 0.042],
      [one(`${s}Elbow`), one(`${s}Wrist`), 0.04, 0.03],
      [one(`${s}Wrist`), one(`${s}Fingers`), 0.032, 0.026, 0.3],
      [one(`${s}Hip`), one(`${s}Knee`), 0.082, 0.055],
      [one(`${s}Knee`), one(`${s}Ankle`), 0.053, 0.035],
      [one(`${s}Heel`), one(`${s}Toe`), 0.03, 0.024],
    ]),
    ...[[0, 0.06, 0.1], [0.22, 0.05, 0.1], [0.46, 0.045, 0.095], [0.72, 0.06, 0.105], [0.97, 0.07, 0.085]].map(([s, half, r]) => [...section(s, half), r, r]),
    [one('Neck'), one('Head'), 0.045, 0.05],
    [one('Head'), one('Head'), 0.105, 0.105],
  ].map(([a, b, ra, rb, hard = 1]) => {
    // per joint of the capsule: its weight in end a and in end b
    const js = [...new Set([...a, ...b].map(([j]) => j))];
    const wa = js.map((j) => a.filter(([k]) => k === j).reduce((s, [, w]) => s + w, 0));
    const wb = js.map((j) => b.filter(([k]) => k === j).reduce((s, [, w]) => s + w, 0));
    return { js: Int32Array.from(js), wa: Float64Array.from(wa), wb: Float64Array.from(wb), ra, rb, hard };
  });
  const NC = CAPS.length;

  // ---------------------------------------------------------------- enforcing the laws
  const END = new Float64Array(2 * NC * 6); // capsule ends, per player
  const BOUND = new Float64Array(2 * NC * 4); // bounding sphere per capsule
  // capsules let through (per player): a move that can't land otherwise (see route)
  const FREE = new Uint8Array(2 * NC);
  // the side of each other every pair of capsules is on, of the move being stepped (null: a still pose)
  let SIDE = null;
  const NEAR = 0.03; // m beyond touching that a pair still remembers its side
  // how far each hinge was turned at the end of the last step, of the move being stepped (null: a still pose)
  let HELD = null;
  // the capsules of the limb a joint belongs to (arm: upper arm, forearm, hand; leg: thigh, shin, foot)
  const LIMB = new Array(NJ).fill(null);
  SIDES.forEach((s, k) => {
    ['Elbow', 'Wrist', 'Hand', 'Fingers'].forEach((n) => (LIMB[J[s + n]] = [k * 6, k * 6 + 1, k * 6 + 2]));
    ['Knee', 'Ankle', 'Heel', 'Toe'].forEach((n) => (LIMB[J[s + n]] = [k * 6 + 3, k * 6 + 4, k * 6 + 5]));
  });

  /** where capsule c of player pl is now (its ends and a bounding sphere) */
  function endOf(x, pl, c) {
    const { js, wa, wb, ra, rb } = CAPS[c];
    const off = pl * NJ;
    let ax = 0;
    let ay = 0;
    let az = 0;
    let bx = 0;
    let by = 0;
    let bz = 0;
    for (let k = 0; k < js.length; k++) {
      const i = (off + js[k]) * 3;
      ax += x[i] * wa[k];
      ay += x[i + 1] * wa[k];
      az += x[i + 2] * wa[k];
      bx += x[i] * wb[k];
      by += x[i + 1] * wb[k];
      bz += x[i + 2] * wb[k];
    }
    const e = (pl * NC + c) * 6;
    END[e] = ax;
    END[e + 1] = ay;
    END[e + 2] = az;
    END[e + 3] = bx;
    END[e + 4] = by;
    END[e + 5] = bz;
    const b = (pl * NC + c) * 4;
    BOUND[b] = (ax + bx) / 2;
    BOUND[b + 1] = (ay + by) / 2;
    BOUND[b + 2] = (az + bz) / 2;
    BOUND[b + 3] = Math.hypot(bx - ax, by - ay, bz - az) / 2 + Math.max(ra, rb);
  }
  function ends(x) {
    for (let pl = 0; pl < 2; pl++) for (let c = 0; c < NC; c++) endOf(x, pl, c);
  }

  // closest points of two segments (Ericson, Real-Time Collision Detection 5.1.9): into CP = [s, t]
  const CP = new Float64Array(2);
  function closest(e1, e2) {
    const d1x = END[e1 + 3] - END[e1];
    const d1y = END[e1 + 4] - END[e1 + 1];
    const d1z = END[e1 + 5] - END[e1 + 2];
    const d2x = END[e2 + 3] - END[e2];
    const d2y = END[e2 + 4] - END[e2 + 1];
    const d2z = END[e2 + 5] - END[e2 + 2];
    const rx = END[e1] - END[e2];
    const ry = END[e1 + 1] - END[e2 + 1];
    const rz = END[e1 + 2] - END[e2 + 2];
    const a = d1x * d1x + d1y * d1y + d1z * d1z;
    const e = d2x * d2x + d2y * d2y + d2z * d2z;
    const f = d2x * rx + d2y * ry + d2z * rz;
    let s = 0;
    let t = 0;
    if (a < 1e-10 && e < 1e-10) {
      s = 0;
      t = 0;
    } else if (a < 1e-10) {
      t = Math.min(1, Math.max(0, f / e));
    } else {
      const c = d1x * rx + d1y * ry + d1z * rz;
      if (e < 1e-10) {
        s = Math.min(1, Math.max(0, -c / a));
      } else {
        const b = d1x * d2x + d1y * d2y + d1z * d2z;
        const den = a * e - b * b;
        s = den > 1e-12 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
        t = (b * s + f) / e;
        if (t < 0) {
          t = 0;
          s = Math.min(1, Math.max(0, -c / a));
        } else if (t > 1) {
          t = 1;
          s = Math.min(1, Math.max(0, (b - c) / a));
        }
      }
    }
    CP[0] = s;
    CP[1] = t;
  }

  /** how much joint j (0..45) gives when pushed along dy (up > 0): one lying on the mat can't be pushed into it */
  const giving = (x, j, dy) => (dy < -0.3 && x[j * 3 + 1] <= FLOOR[j % NJ] + 0.004 ? 0 : W[j]);

  /** push one capsule of each player out of the other: the joints making them up move apart */
  function separate(x, c1, c2, pen, nx, ny, nz, s, t) {
    const A = CAPS[c1];
    const B = CAPS[c2];
    const GA = Float64Array.from(A.js, (j) => giving(x, j, ny));
    const GB = Float64Array.from(B.js, (j) => giving(x, NJ + j, -ny));
    let den = 0;
    for (let k = 0; k < A.js.length; k++) {
      const w = A.wa[k] * (1 - s) + A.wb[k] * s;
      den += w * w * GA[k];
    }
    for (let k = 0; k < B.js.length; k++) {
      const w = B.wa[k] * (1 - t) + B.wb[k] * t;
      den += w * w * GB[k];
    }
    if (den < 1e-9) return;
    const lam = pen / den;
    for (let k = 0; k < A.js.length; k++) {
      const m = lam * (A.wa[k] * (1 - s) + A.wb[k] * s) * GA[k];
      const i = A.js[k] * 3;
      x[i] += nx * m;
      x[i + 1] += ny * m;
      x[i + 2] += nz * m;
    }
    for (let k = 0; k < B.js.length; k++) {
      const m = lam * (B.wa[k] * (1 - t) + B.wb[k] * t) * GB[k];
      const i = (NJ + B.js[k]) * 3;
      x[i] -= nx * m;
      x[i + 1] -= ny * m;
      x[i + 2] -= nz * m;
    }
  }

  // Flesh gives, bone doesn't: GrappleMap's own poses press the players into each other by a few
  // cm (median 3.8 cm at these thicknesses - flesh and gi squashed), so the outer part of every
  // capsule is soft (pushed back a little per round, so parts press into each other but don't sink
  // in) and its inner core, K.core of the thickness, is hard: no centre line ever goes through
  // another part's core - which is what "through" looks like.

  /**
   * law 1: every capsule of player 0 against every capsule of player 1; returns the deepest overlap
   * of the flesh (core: of the hard cores)
   */
  function solid(x, apply = true, core = false) {
    ends(x);
    let worst = 0;
    for (let c1 = 0; c1 < NC; c1++) {
      if (FREE[c1]) continue;
      const b1 = c1 * 4;
      for (let c2 = 0; c2 < NC; c2++) {
        if (FREE[NC + c2]) continue;
        const b2 = (NC + c2) * 4;
        const dx = BOUND[b1] - BOUND[b2];
        const dy = BOUND[b1 + 1] - BOUND[b2 + 1];
        const dz = BOUND[b1 + 2] - BOUND[b2 + 2];
        const rr = BOUND[b1 + 3] + BOUND[b2 + 3];
        const m = (c1 * NC + c2) * 4;
        if (dx * dx + dy * dy + dz * dz >= rr * rr) {
          if (SIDE) SIDE[m + 3] = 0;
          continue;
        }
        const e1 = c1 * 6;
        const e2 = (NC + c2) * 6;
        closest(e1, e2);
        const s = CP[0];
        const t = CP[1];
        const px = END[e1] + (END[e1 + 3] - END[e1]) * s;
        const py = END[e1 + 1] + (END[e1 + 4] - END[e1 + 1]) * s;
        const pz = END[e1 + 2] + (END[e1 + 5] - END[e1 + 2]) * s;
        const qx = END[e2] + (END[e2 + 3] - END[e2]) * t;
        const qy = END[e2 + 1] + (END[e2 + 4] - END[e2 + 1]) * t;
        const qz = END[e2 + 2] + (END[e2 + 5] - END[e2 + 2]) * t;
        let nx = px - qx;
        let ny = py - qy;
        let nz = pz - qz;
        let d = Math.hypot(nx, ny, nz);
        const A = CAPS[c1];
        const B = CAPS[c2];
        const reach = A.ra + (A.rb - A.ra) * s + B.ra + (B.rb - B.ra) * t;
        if (d > 1e-6) {
          nx /= d;
          ny /= d;
          nz /= d;
        } else {
          // centre lines crossing: apart along the line between the capsules' middles, else up
          nx = dx;
          ny = dy;
          nz = dz;
          const l = Math.hypot(nx, ny, nz);
          if (l > 1e-6) {
            nx /= l;
            ny /= l;
            nz /= l;
          } else {
            nx = 0;
            ny = 1;
            nz = 0;
          }
        }
        if (SIDE) {
          // the side each was on while they were near: one that got pushed past the other's centre
          // line is on the wrong side by d, and goes back the way it came - never on through
          if (d > reach + NEAR) {
            SIDE[m + 3] = 0;
            continue;
          }
          if (SIDE[m + 3] && nx * SIDE[m] + ny * SIDE[m + 1] + nz * SIDE[m + 2] < 0) {
            nx = SIDE[m];
            ny = SIDE[m + 1];
            nz = SIDE[m + 2];
            d = -d;
          }
          SIDE[m] = nx;
          SIDE[m + 1] = ny;
          SIDE[m + 2] = nz;
          SIDE[m + 3] = 1;
        }
        const pen = reach - d;
        if (pen <= 0) continue;
        const hard = ((A.ra + (A.rb - A.ra) * s) * A.hard + (B.ra + (B.rb - B.ra) * t) * B.hard) * K.core - d;
        if ((core ? hard : pen) > worst) worst = core ? hard : pen;
        if (!apply) continue;
        separate(x, c1, c2, Math.max(pen * K.soft, hard), nx, ny, nz, s, t);
        // these two moved: refresh them for the pairs still to come (the rest catch up next round)
        endOf(x, 0, c1);
        endOf(x, 1, c2);
      }
    }
    return worst;
  }

  /** law 2: bones at their length (rest: per bone, as in the pose aimed at) */
  function bones(x, rest) {
    for (let pl = 0; pl < 2; pl++) {
      const off = pl * NJ;
      for (let b = 0; b < BONES.length; b++) {
        const [ja, jb, k] = BONES[b];
        const i = (off + ja) * 3;
        const j = (off + jb) * 3;
        const dx = x[j] - x[i];
        const dy = x[j + 1] - x[i + 1];
        const dz = x[j + 2] - x[i + 2];
        const d = Math.hypot(dx, dy, dz);
        const wa = W[off + ja];
        const wb = W[off + jb];
        if (d < 1e-9 || wa + wb === 0) continue;
        const c = ((d - rest[pl * BONES.length + b]) / d / (wa + wb)) * k;
        x[i] += dx * c * wa;
        x[i + 1] += dy * c * wa;
        x[i + 2] += dz * c * wa;
        x[j] -= dx * c * wb;
        x[j + 1] -= dy * c * wb;
        x[j + 2] -= dz * c * wb;
      }
    }
  }

  /** elbows and knees fold no further than FOLDS: the outer joints stay at least that far apart */
  function folds(x, rest) {
    for (let pl = 0; pl < 2; pl++) {
      const off = pl * NJ;
      for (let f = 0; f < FOLDS.length; f++) {
        const [ja, , jc] = FOLDS[f];
        const min = rest[2 * BONES.length + pl * FOLDS.length + f];
        const i = (off + ja) * 3;
        const j = (off + jc) * 3;
        const dx = x[j] - x[i];
        const dy = x[j + 1] - x[i + 1];
        const dz = x[j + 2] - x[i + 2];
        const d = Math.hypot(dx, dy, dz);
        if (d >= min || d < 1e-9) continue;
        const wa = W[off + ja];
        const wb = W[off + jc];
        const c = (d - min) / d / (wa + wb);
        x[i] += dx * c * wa;
        x[i + 1] += dy * c * wa;
        x[i + 2] += dz * c * wa;
        x[j] -= dx * c * wb;
        x[j + 1] -= dy * c * wb;
        x[j + 2] -= dz * c * wb;
      }
    }
  }

  function floor(x) {
    for (let j = 0; j < N; j++) {
      const r = FLOOR[j % NJ];
      if (x[j * 3 + 1] < r) x[j * 3 + 1] = r;
    }
  }

  /** a player's chest (1) or pelvis (0) frame in pose p, into F: unit vectors across (left to right), up the body, forward */
  const FR = new Float64Array(9);
  function frameOf(p, off, chest) {
    const l = (off + (chest ? J.LeftShoulder : J.LeftHip)) * 3;
    const r = (off + (chest ? J.RightShoulder : J.RightHip)) * 3;
    const c = (off + J.Core) * 3;
    let ax = p[r] - p[l];
    let ay = p[r + 1] - p[l + 1];
    let az = p[r + 2] - p[l + 2];
    const al = Math.hypot(ax, ay, az) || 1;
    ax /= al;
    ay /= al;
    az /= al;
    // up the body: Core to the shoulders' middle (chest), the hips' middle to Core (pelvis)
    const s = chest ? 1 : -1;
    let ux = s * ((p[l] + p[r]) / 2 - p[c]);
    let uy = s * ((p[l + 1] + p[r + 1]) / 2 - p[c + 1]);
    let uz = s * ((p[l + 2] + p[r + 2]) / 2 - p[c + 2]);
    const d = ux * ax + uy * ay + uz * az;
    ux -= ax * d;
    uy -= ay * d;
    uz -= az * d;
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul;
    uy /= ul;
    uz /= ul;
    FR[0] = ax;
    FR[1] = ay;
    FR[2] = az;
    FR[3] = ux;
    FR[4] = uy;
    FR[5] = uz;
    FR[6] = ay * uz - az * uy;
    FR[7] = az * ux - ax * uz;
    FR[8] = ax * uy - ay * ux;
    return FR;
  }

  /** where hinge (a, m, b) bends in pose p: its middle joint off the line a-b, into BEND [x, y, z, how far]; null if the line has no length */
  const BEND = new Float64Array(8);
  function bendOf(p, off, a, m, b) {
    const ia = (off + a) * 3;
    const im = (off + m) * 3;
    const ib = (off + b) * 3;
    let lx = p[ib] - p[ia];
    let ly = p[ib + 1] - p[ia + 1];
    let lz = p[ib + 2] - p[ia + 2];
    const ll = Math.hypot(lx, ly, lz);
    if (ll < 1e-6) return null;
    lx /= ll;
    ly /= ll;
    lz /= ll;
    const t = (p[im] - p[ia]) * lx + (p[im + 1] - p[ia + 1]) * ly + (p[im + 2] - p[ia + 2]) * lz;
    const ox = p[im] - p[ia] - lx * t;
    const oy = p[im + 1] - p[ia + 1] - ly * t;
    const oz = p[im + 2] - p[ia + 2] - lz * t;
    BEND[0] = ox;
    BEND[1] = oy;
    BEND[2] = oz;
    BEND[3] = Math.hypot(ox, oy, oz);
    BEND[4] = lx;
    BEND[5] = ly;
    BEND[6] = lz;
    BEND[7] = t;
    return BEND;
  }

  /** bone lengths, fold limits and the way each hinge bends (in its chest's / pelvis' frame) of the pose aimed at, into rest */
  function lengths(T, rest) {
    for (let pl = 0; pl < 2; pl++) {
      const off = pl * NJ;
      BONES.forEach(([a, b], k) => {
        const i = (off + a) * 3;
        const j = (off + b) * 3;
        rest[pl * BONES.length + k] = Math.hypot(T[j] - T[i], T[j + 1] - T[i + 1], T[j + 2] - T[i + 2]);
      });
      FOLDS.forEach(([a, b, c, min], k) => {
        const l1 = Math.hypot(T[(off + a) * 3] - T[(off + b) * 3], T[(off + a) * 3 + 1] - T[(off + b) * 3 + 1], T[(off + a) * 3 + 2] - T[(off + b) * 3 + 2]);
        const l2 = Math.hypot(T[(off + c) * 3] - T[(off + b) * 3], T[(off + c) * 3 + 1] - T[(off + b) * 3 + 1], T[(off + c) * 3 + 2] - T[(off + b) * 3 + 2]);
        rest[2 * BONES.length + pl * FOLDS.length + k] = Math.sqrt(Math.max(0, l1 * l1 + l2 * l2 - 2 * l1 * l2 * Math.cos(min)));
      });
      HINGES.forEach(([a, m, b, chest], k) => {
        const q = HINGE_AT + (pl * HINGES.length + k) * 3;
        const B = bendOf(T, off, a, m, b);
        if (!B || B[3] < BENT) {
          rest[q] = NaN;
          return;
        }
        const [ox, oy, oz, ol] = B;
        const F = frameOf(T, off, chest);
        // how clearly it bends (0 at BENT, 1 from twice that): the length of what is stored
        const w = Math.min(1, (ol - BENT) / BENT) / ol;
        rest[q] = (ox * F[0] + oy * F[1] + oz * F[2]) * w;
        rest[q + 1] = (ox * F[3] + oy * F[4] + oz * F[5]) * w;
        rest[q + 2] = (ox * F[6] + oy * F[7] + oz * F[8]) * w;
      });
    }
  }
  const HINGE_AT = 2 * BONES.length + 2 * FOLDS.length;
  const restSize = HINGE_AT + 2 * HINGES.length * 3;

  /**
   * law 2b: elbows and knees bend the way the pose aimed at bends them (HINGES), turned round their
   * line if not; with `record`, only how far each is turned goes into it (all the way round when it
   * has no clear way to bend), for HELD
   */
  function hinges(x, rest, record = null) {
    for (let pl = 0; pl < 2; pl++) {
      const off = pl * NJ;
      for (let k = 0; k < HINGES.length; k++) {
        const h = pl * HINGES.length + k;
        const q = HINGE_AT + h * 3;
        if (record) record[h] = Math.PI;
        if (rest[q] !== rest[q]) continue;
        const [a, m, b, chest] = HINGES[k];
        const B = bendOf(x, off, a, m, b);
        if (!B || B[3] < 0.01) continue;
        const [ox, oy, oz, ol, lx, ly, lz, t] = B;
        const F = frameOf(x, off, chest);
        // the way it should bend, square to the line now
        let rx = rest[q] * F[0] + rest[q + 1] * F[3] + rest[q + 2] * F[6];
        let ry = rest[q] * F[1] + rest[q + 1] * F[4] + rest[q + 2] * F[7];
        let rz = rest[q] * F[2] + rest[q + 1] * F[5] + rest[q + 2] * F[8];
        const clear = Math.hypot(rx, ry, rz);
        const along = rx * lx + ry * ly + rz * lz;
        rx -= lx * along;
        ry -= ly * along;
        rz -= lz * along;
        const rl = Math.hypot(rx, ry, rz);
        // how clearly it should bend one way, square to the line now (it may point along it)
        const sure = Math.min(1, Math.max(0, (rl / (clear || 1) - 0.3) / 0.4)) * clear;
        if (sure <= 0) continue;
        rx /= rl;
        ry /= rl;
        rz /= rl;
        // a quarter turn on from it round the line
        const wx = ly * rz - lz * ry;
        const wy = lz * rx - lx * rz;
        const wz = lx * ry - ly * rx;
        const turn = Math.atan2((ox * wx + oy * wy + oz * wz) / ol, (ox * rx + oy * ry + oz * rz) / ol);
        if (record) {
          record[h] = Math.abs(turn);
          continue;
        }
        let most = TURN + (Math.PI - TURN) * (1 - sure);
        if (HELD) most = Math.max(most, HELD[h] - UNTURN);
        if (Math.abs(turn) <= most) continue;
        const c = Math.cos(most) * ol;
        const s = Math.sign(turn) * Math.sin(most) * ol;
        const ia = (off + a) * 3;
        const im = (off + m) * 3;
        x[im] = x[ia] + lx * t + rx * c + wx * s;
        x[im + 1] = x[ia + 1] + ly * t + ry * c + wy * s;
        x[im + 2] = x[ia + 2] + lz * t + rz * c + wz * s;
      }
    }
  }

  /**
   * `iters` rounds of: pull towards T by `pull` (then `hold(x)`, if given, reins it in), then every
   * law (the mat has the last word)
   */
  function enforce(x, T, rest, pull, iters, hold = null) {
    for (let it = 0; it < iters; it++) {
      if (pull) {
        // towards the path, at most K.reach a round: a part held back doesn't build up a shove
        for (let j = 0; j < N; j++) {
          const i = j * 3;
          const dx = (T[i] - x[i]) * pull;
          const dy = (T[i + 1] - x[i + 1]) * pull;
          const dz = (T[i + 2] - x[i + 2]) * pull;
          const d = Math.hypot(dx, dy, dz);
          const k = d > K.reach ? K.reach / d : 1;
          x[i] += dx * k;
          x[i + 1] += dy * k;
          x[i + 2] += dz * k;
        }
        if (hold) hold(x);
      }
      bones(x, rest);
      folds(x, rest);
      hinges(x, rest);
      floor(x);
      solid(x);
      floor(x);
    }
  }

  // ---------------------------------------------------------------- still poses
  const restCache = new WeakMap();
  function rest(pose) {
    if (restCache.has(pose)) return restCache.get(pose);
    still();
    FREE.fill(0);
    SIDE = null;
    HELD = null;
    const T = Float64Array.from(pose);
    const x = Float64Array.from(pose);
    const r = new Float64Array(restSize);
    lengths(T, r);
    enforce(x, T, r, K.restPull, K.restIters);
    // a last few rounds without the pull, so nothing is left inside
    enforce(x, T, r, 0, 6);
    const out = Float32Array.from(x);
    restCache.set(pose, out);
    restCache.set(out, out);
    return out;
  }

  // ---------------------------------------------------------------- natural paths between two poses
  // small vector / quaternion helpers on plain arrays ([x, y, z] / [x, y, z, w])
  const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const vlen = (a) => Math.hypot(a[0], a[1], a[2]);
  const vnorm = (a) => {
    const l = vlen(a);
    return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0];
  };
  const vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const vlerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const qmul = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
  const qconj = (q) => [-q[0], -q[1], -q[2], q[3]];
  function qrot(q, v) {
    const [x, y, z, w] = q;
    const tx = 2 * (y * v[2] - z * v[1]);
    const ty = 2 * (z * v[0] - x * v[2]);
    const tz = 2 * (x * v[1] - y * v[0]);
    return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
  }
  function qnorm(q) {
    const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
    return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
  }
  /** the shortest turn taking unit a onto unit b */
  function qarc(a, b) {
    const d = vdot(a, b);
    if (d < -0.999999) {
      const ax = vnorm(vcross(Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], a));
      return [ax[0], ax[1], ax[2], 0];
    }
    const c = vcross(a, b);
    return qnorm([c[0], c[1], c[2], 1 + d]);
  }
  function qslerp(a, b, t) {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    let bb = b;
    if (d < 0) {
      d = -d;
      bb = [-b[0], -b[1], -b[2], -b[3]];
    }
    if (d > 0.9995) return qnorm([a[0] + (bb[0] - a[0]) * t, a[1] + (bb[1] - a[1]) * t, a[2] + (bb[2] - a[2]) * t, a[3] + (bb[3] - a[3]) * t]);
    const th = Math.acos(d);
    const s = Math.sin(th);
    const ka = Math.sin((1 - t) * th) / s;
    const kb = Math.sin(t * th) / s;
    return [a[0] * ka + bb[0] * kb, a[1] * ka + bb[1] * kb, a[2] * ka + bb[2] * kb, a[3] * ka + bb[3] * kb];
  }
  /** rotation with columns x, y, x * y */
  function qbasis(x, y) {
    const z = vcross(x, y);
    const tr = x[0] + y[1] + z[2];
    let q;
    if (tr > 0) {
      const s = 0.5 / Math.sqrt(tr + 1);
      q = [(y[2] - z[1]) * s, (z[0] - x[2]) * s, (x[1] - y[0]) * s, 0.25 / s];
    } else if (x[0] > y[1] && x[0] > z[2]) {
      const s = 2 * Math.sqrt(1 + x[0] - y[1] - z[2]);
      q = [0.25 * s, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s];
    } else if (y[1] > z[2]) {
      const s = 2 * Math.sqrt(1 + y[1] - x[0] - z[2]);
      q = [(y[0] + x[1]) / s, 0.25 * s, (z[1] + y[2]) / s, (z[0] - x[2]) / s];
    } else {
      const s = 2 * Math.sqrt(1 + z[2] - x[0] - y[1]);
      q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, 0.25 * s, (x[1] - y[0]) / s];
    }
    return qnorm(q);
  }
  const frameQ = (x, up) => {
    const xx = vnorm(x);
    const y = vnorm(vsub(up, xx.map((v) => v * vdot(up, xx))));
    return qbasis(xx, y);
  };
  /** a vector turned from a's direction to b's the shortest way, its length eased from a's to b's */
  function vslerp(a, b, t) {
    const la = vlen(a);
    const lb = vlen(b);
    const ua = vnorm(a);
    const q = qslerp([0, 0, 0, 1], qarc(ua, vnorm(b)), t);
    const d = qrot(q, ua);
    const l = la + (lb - la) * t;
    return [d[0] * l, d[1] * l, d[2] * l];
  }

  const at = (p, pl, n) => {
    const i = (pl * NJ + J[n]) * 3;
    return [p[i], p[i + 1], p[i + 2]];
  };
  // the limbs as chains from the torso: each bone hangs off the one before (feet: heel and toe off the shin)
  const CHAINS = SIDES.flatMap((s) => [
    { torso: 'chest', root: `${s}Shoulder`, bones: [[`${s}Shoulder`, `${s}Elbow`, -1], [`${s}Elbow`, `${s}Wrist`, 0], [`${s}Wrist`, `${s}Hand`, 1], [`${s}Hand`, `${s}Fingers`, 2]] },
    { torso: 'pelvis', root: `${s}Hip`, bones: [[`${s}Hip`, `${s}Knee`, -1], [`${s}Knee`, `${s}Ankle`, 0], [`${s}Ankle`, `${s}Heel`, 1], [`${s}Ankle`, `${s}Toe`, 1]] },
  ]);

  /** one player's pose taken apart: torso frames, offsets in them, limb bones in their torso frame */
  function parts(p, pl) {
    const g = (n) => at(p, pl, n);
    const hip = vlerp(g('LeftHip'), g('RightHip'), 0.5);
    const chest = vlerp(g('LeftShoulder'), g('RightShoulder'), 0.5);
    const qp = frameQ(vsub(g('RightHip'), g('LeftHip')), vsub(g('Core'), hip));
    const qc = frameQ(vsub(g('RightShoulder'), g('LeftShoulder')), vsub(chest, g('Core')));
    const inP = (v) => qrot(qconj(qp), v);
    const inC = (v) => qrot(qconj(qc), v);
    return {
      hip, qp, rel: qmul(qconj(qp), qc),
      core: inP(vsub(g('Core'), hip)),
      hips: [inP(vsub(g('LeftHip'), hip)), inP(vsub(g('RightHip'), hip))],
      chest: inP(vsub(chest, g('Core'))),
      shoulders: [inC(vsub(g('LeftShoulder'), chest)), inC(vsub(g('RightShoulder'), chest))],
      neck: inC(vsub(g('Neck'), chest)),
      head: inC(vsub(g('Head'), g('Neck'))),
      chains: CHAINS.map((c) => c.bones.map(([a, b]) => (c.torso === 'chest' ? inC : inP)(vsub(g(b), g(a))))),
    };
  }

  /**
   * The natural in-between of two poses: per player the hips travel straight, the pelvis and
   * the chest turn (slerp), and every bone turns the shortest way from the one it hangs off,
   * carried along by that one's turn, so limbs swing from their joints instead of sliding.
   */
  function natural(A, B) {
    const pa = [0, 1].map((pl) => parts(A, pl));
    const pb = [0, 1].map((pl) => parts(B, pl));
    // ul: how far the limbs are on their way (else as far as the torsos, u)
    return (u, out, ul = u) => {
      for (let pl = 0; pl < 2; pl++) {
        const a = pa[pl];
        const b = pb[pl];
        const set = (n, v) => out.set(v, (pl * NJ + J[n]) * 3);
        const hip = vlerp(a.hip, b.hip, u);
        const qp = qslerp(a.qp, b.qp, u);
        const qc = qmul(qp, qslerp(a.rel, b.rel, u));
        const P = (v) => qrot(qp, v);
        const C = (v) => qrot(qc, v);
        const add = (o, v) => [o[0] + v[0], o[1] + v[1], o[2] + v[2]];
        const pos = {};
        pos.Core = add(hip, P(vlerp(a.core, b.core, u)));
        pos.LeftHip = add(hip, P(vlerp(a.hips[0], b.hips[0], u)));
        pos.RightHip = add(hip, P(vlerp(a.hips[1], b.hips[1], u)));
        const chest = add(pos.Core, P(vslerp(a.chest, b.chest, u)));
        pos.LeftShoulder = add(chest, C(vlerp(a.shoulders[0], b.shoulders[0], u)));
        pos.RightShoulder = add(chest, C(vlerp(a.shoulders[1], b.shoulders[1], u)));
        pos.Neck = add(chest, C(vslerp(a.neck, b.neck, u)));
        pos.Head = add(pos.Neck, C(vslerp(a.head, b.head, u)));
        CHAINS.forEach((ch, ci) => {
          const T = ch.torso === 'chest' ? C : P;
          const turn = []; // per bone: its turn now (from a's direction) and at the end
          ch.bones.forEach(([from, to, parent], k) => {
            const va = a.chains[ci][k];
            const vb = b.chains[ci][k];
            const carry = parent < 0 ? [0, 0, 0, 1] : turn[parent].now;
            const carryEnd = parent < 0 ? [0, 0, 0, 1] : turn[parent].end;
            // b's bone as seen from where its parent started, then turned there the shortest way
            const lb = qrot(qconj(carryEnd), vb);
            const v = vslerp(va, lb, ul);
            const ua = vnorm(va);
            turn[k] = { now: qmul(carry, qarc(ua, vnorm(v))), end: qmul(carryEnd, qarc(ua, vnorm(lb))) };
            pos[to] = add(pos[from], T(qrot(carry, v)));
          });
        });
        Object.entries(pos).forEach(([n, v]) => set(n, v));
      }
      return out;
    };
  }

  /**
   * A path with a detour in the middle, for parts that would otherwise get stuck behind the other
   * player (they have to end up on the other side of an arm, a leg or a torso):
   *   lift  per joint, how far (m, a vector) it goes out of the way at the middle of the move: a
   *         limb that goes over - up and away from the other player - and comes down where it goes
   *   apart the players drift this far (m) from each other and come back together (the one on top
   *         rises off the other), so limbs can go round each other in the room made
   * Both ease in and out (sin^2); on a natural path the limbs then do most of their travelling in
   * the middle, while they are out of the way.
   *   bends parts taken through the gap between an arm and the body instead of through the arm,
   *         round the moment they cross it (gm-gaps.js)
   */
  function detour(path, A, B, { apart = 0, lift = null, bends = null }) {
    const core = (p, pl) => at(p, pl, 'Core');
    const c = [0, 1].map((pl) => vlerp(core(A, pl), core(B, pl), 0.5));
    let d = vsub(c[0], c[1]);
    d = vnorm([d[0], 0, d[2]]);
    const high = c[0][1] >= c[1][1] ? 0 : 1;
    const ul = (u) => {
      const t = Math.min(1, Math.max(0, (u - 0.2) / 0.6));
      return t * t * (3 - 2 * t);
    };
    return (u, out) => {
      path(u, out, apart || lift ? ul(u) : u);
      if (bends) window.GMGaps.offset(bends, u, out);
      if (!apart && !lift) return out;
      const w = Math.sin(Math.PI * u) ** 2;
      const k = w * (apart / 2);
      for (let pl = 0; pl < 2; pl++) {
        const s = pl === 0 ? k : -k;
        const up = pl === high ? k : 0;
        for (let j = 0; j < NJ; j++) {
          const i = (pl * NJ + j) * 3;
          out[i] += d[0] * s + (lift ? lift[i] * w : 0);
          out[i + 1] += up + (lift ? lift[i + 1] * w : 0);
          out[i + 2] += d[2] * s + (lift ? lift[i + 2] * w : 0);
        }
      }
      return out;
    };
  }

  // a limb's joints past its root and how far each goes when the limb is lifted over something
  const LIMBS = [];
  for (let pl = 0; pl < 2; pl++) {
    SIDES.forEach((s) => {
      LIMBS.push({ pl, end: `${s}Wrist`, joints: [[`${s}Elbow`, 0.6], [`${s}Wrist`, 1], [`${s}Hand`, 1], [`${s}Fingers`, 1]] });
      LIMBS.push({ pl, end: `${s}Ankle`, joints: [[`${s}Knee`, 0.6], [`${s}Ankle`, 1], [`${s}Heel`, 1], [`${s}Toe`, 1]] });
    });
  }
  const LIFT = 0.35; // m

  /** lift for the limbs with a joint in `stuck`: up, and away from the other player's middle */
  function lifts(A, B, stuck) {
    const lift = new Float64Array(N * 3);
    let any = false;
    LIMBS.forEach(({ pl, end, joints }) => {
      if (!joints.some(([n]) => stuck[pl * NJ + J[n]])) return;
      any = true;
      const tip = vlerp(at(A, pl, end), at(B, pl, end), 0.5);
      const mid = vlerp(at(A, 1 - pl, 'Core'), at(B, 1 - pl, 'Core'), 0.5);
      const out = vnorm(vsub(tip, mid).map((v, i) => (i === 1 ? 0 : v)));
      const dir = vnorm([out[0] * 0.6, 0.8, out[2] * 0.6]);
      joints.forEach(([n, k]) => lift.set([dir[0] * LIFT * k, dir[1] * LIFT * k, dir[2] * LIFT * k], (pl * NJ + J[n]) * 3));
    });
    return any ? lift : null;
  }

  // ---------------------------------------------------------------- moves
  /** Catmull-Rom through frames at (fractional) frame f, as GMM.sample */
  function between(frames, f) {
    const n = frames.length;
    const i = Math.min(Math.max(Math.floor(f), 0), n - 2);
    const u = Math.min(Math.max(f - i, 0), 1);
    const p0 = frames[Math.max(i - 1, 0)];
    const p1 = frames[i];
    const p2 = frames[i + 1];
    const p3 = frames[Math.min(i + 2, n - 1)];
    const u2 = u * u;
    const u3 = u2 * u;
    const out = new Float32Array(p1.length);
    for (let k = 0; k < p1.length; k++) {
      out[k] = 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3);
    }
    return out;
  }

  /**
   * in one step every joint moves at most K.catch more than its path does (from `before`, along
   * Tp -> T), and K.close of how far behind it was (K.lunge at most): held back, it catches up
   * over a few steps
   */
  function ease(x, before, T, Tp) {
    for (let j = 0; j < N; j++) {
      const i = j * 3;
      const dx = x[i] - before[i] - (T[i] - Tp[i]);
      const dy = x[i + 1] - before[i + 1] - (T[i + 1] - Tp[i + 1]);
      const dz = x[i + 2] - before[i + 2] - (T[i + 2] - Tp[i + 2]);
      const d = Math.hypot(dx, dy, dz);
      const most = K.catch + Math.min(K.lunge, K.close * Math.hypot(before[i] - Tp[i], before[i + 1] - Tp[i + 1], before[i + 2] - Tp[i + 2]));
      if (d <= most) continue;
      const k = 1 - most / d;
      x[i] -= dx * k;
      x[i + 1] -= dy * k;
      x[i + 2] -= dz * k;
    }
  }

  const rangeCache = new WeakMap();
  /**
   * the move's own path (u, out): GrappleMap's frames, or between two poses the natural one - with
   * the arms turned at the shoulders comfortably on the way (gm-range.js). A glide whose author is
   * known (actor: the player doing it) is made to happen by him: he leads, the other gives way, his
   * hands and feet reach for and hold what they end on (gm-agency.js)
   */
  function ownPath(keys, pace, glide, actor = null, gentler = 0, apply = null) {
    const agency = actor !== null && window.GMAgency;
    const raw = glide && keys.length === 2
      ? agency && apply
        ? window.GMAgency.apply(keys[0], actor, apply)
        : agency
          ? window.GMAgency.path(natural, keys[0], keys[1], actor, gentler)
          : natural(keys[0], keys[1])
      : (u, out) => {
        out.set(window.GMM.sample(keys, u, pace));
        return out;
      };
    // the arms' corrections look over the whole move, once per move (every try of it asks), timed
    // as the app plays it (app.js: 400 ms a key frame + 200, eased in and out on a cubic - slow at
    // the ends, three times the mean speed halfway; a glide 1200 ms on a gentler smoothstep)
    let hit = rangeCache.get(keys);
    if (!hit || hit.pace !== pace || hit.glide !== !!glide || hit.actor !== actor || hit.gentler !== gentler || hit.apply !== apply) {
      const seconds = glide ? 1.2 : (pace ? pace.reduce((s, w) => s + w, 0) : keys.length - 1) * 0.4 + 0.2;
      // the time at which the eased progress reaches u (the smoothstep's turned round by bisection)
      const unsmooth = (u) => {
        let lo = 0;
        let hi = 1;
        for (let k = 0; k < 24; k++) {
          const t = (lo + hi) / 2;
          if (t * t * (3 - 2 * t) < u) lo = t;
          else hi = t;
        }
        return (lo + hi) / 2;
      };
      const clock = glide
        ? (u) => seconds * unsmooth(u)
        : (u) => seconds * (u < 0.5 ? Math.cbrt(u / 4) : 1 - Math.cbrt(2 * (1 - u)) / 2);
      hit = { pace, glide: !!glide, actor, gentler, apply, lims: window.GMRange.limits(raw, clock) };
      rangeCache.set(keys, hit);
    }
    const { lims } = hit;
    return (u, out) => window.GMRange.arms(raw(u, out), lims, u);
  }

  /**
   * A lawful motion through key poses (world space). pace: GrappleMap's time per gap (as
   * GMM.sample); glide: two poses with nothing authored between them, so the path between them is
   * the natural one; from: the lawful pose on screen when it starts (else the first key, settled).
   * The simulation runs as far as playback has asked for, so the work is spread over the frames.
   */
  function plan(keys, pace = null, { from = null, glide = false, actor = null, gentler = 0, apply = null, apart = 0, lift = null, bends = null, free = null } = {}) {
    const n = keys.length;
    const own = ownPath(keys, pace, glide, actor, gentler, apply);
    const path = apart || lift || bends ? detour(own, keys[0], keys[n - 1], { apart, lift, bends }) : own;
    const beats = (pace ? pace.reduce((s, w) => s + w, 0) : n - 1) * (glide ? 2 : 1);
    const steps = Math.max(12, Math.ceil(beats * K.steps));
    const total = steps + K.hold;
    const x = Float64Array.from(from || rest(keys[0]));
    const T = new Float64Array(N * 3);
    const Tp = new Float64Array(N * 3);
    const Tq = new Float64Array(N * 3);
    // a detour moves where the joints are headed, not how long the bones are: those stay the move's
    // own (a lifted knee taken as a longer thigh would stretch it, then snap back)
    const O = path === own ? null : new Float64Array(N * 3);
    const r = new Float64Array(restSize);
    const before = new Float64Array(N * 3);
    // a joint is pulled no further from where it was than it may catch up in the step (below), so
    // a limb let go doesn't shoot round whatever held it, only to be pulled back through it
    const hold = (y) => ease(y, before, Tq, Tp);
    const side = new Float32Array(NC * NC * 4);
    path(0, Tp);
    // how far each hinge is turned to start with (the pose on screen may come from elsewhere)
    const held = new Float32Array(2 * HINGES.length);
    if (O) own(0, O);
    lengths(O || Tp, r);
    hinges(x, r, held);
    const frames = [Float32Array.from(x)];
    function advance(upTo) {
      while (frames.length <= Math.min(upTo, total)) {
        const k = frames.length;
        path(Math.min(1, k / steps), T);
        if (O) own(Math.min(1, k / steps), O);
        let far = 0;
        for (let j = 0; j < N; j++) far = Math.max(far, Math.hypot(T[j * 3] - Tp[j * 3], T[j * 3 + 1] - Tp[j * 3 + 1], T[j * 3 + 2] - Tp[j * 3 + 2]));
        const sub = Math.max(1, Math.ceil(far / K.maxStep));
        moving(T, Tp);
        if (free) FREE.set(free);
        else FREE.fill(0);
        SIDE = side;
        HELD = held;
        before.set(x);
        for (let q = 1; q <= sub; q++) {
          // carried along with the path, then pulled onto it and held to the laws
          for (let i = 0; i < N * 3; i++) {
            const v = Tp[i] + ((T[i] - Tp[i]) * q) / sub;
            x[i] += v - (Tp[i] + ((T[i] - Tp[i]) * (q - 1)) / sub);
            Tq[i] = v;
          }
          lengths(O || Tq, r);
          enforce(x, Tq, r, K.pull, K.iters, hold);
        }
        // a joint that was held back (or let go) eases back onto its path instead of snapping - in
        // every clean round, so its bones don't drag it there anyway (the limb catches up as one);
        // the bodies and the mat still have the last word
        for (let it = 0; it < K.clean; it++) {
          ease(x, before, T, Tp);
          enforce(x, T, r, 0, 1);
        }
        hinges(x, r, held);
        Tp.set(T);
        frames.push(Float32Array.from(x));
      }
    }
    return {
      frames,
      total,
      steps,
      /** (u, out): where the joints were headed at u (the move's own path, or its detour) */
      path,
      /** the pose at u in [0, 1] of the whole motion (smooth through the simulated steps) */
      sample(u) {
        const f = Math.min(Math.max(u, 0), 1) * total;
        advance(Math.floor(f) + 2);
        return between(frames, f);
      },
      last() {
        advance(total);
        return frames[total];
      },
    };
  }

  /** the joint furthest apart in two poses (m) */
  function off(a, b) {
    let m = 0;
    for (let j = 0; j < N; j++) m = Math.max(m, Math.hypot(a[j * 3] - b[j * 3], a[j * 3 + 1] - b[j * 3 + 1], a[j * 3 + 2] - b[j * 3 + 2]));
    return m;
  }
  const LANDS = 0.08; // m: a move has landed when no joint ends further than this from where it should
  // ... a hand a little further: holding on to a limb, it stays on the side it came from, where a
  // still pose (GrappleMap's grip pushed out of the flesh) may put it on the other
  const LAND = new Float64Array(NJ).fill(LANDS);
  SIDES.forEach((s) => ['Wrist', 'Hand', 'Fingers'].forEach((n) => (LAND[J[s + n]] = 0.12)));
  // ... or landed as a variant of the position when the torsos are there and a limb that would
  // have had to go through something stayed on its side of it, within reach of where it goes
  const TORSO_OFF = 0.1;
  const LIMB_OFF = 0.35;
  const TORSO = new Uint8Array(NJ);
  ['Core', 'Neck', 'Head', 'LeftHip', 'RightHip', 'LeftShoulder', 'RightShoulder'].forEach((n) => (TORSO[J[n]] = 1));

  /** how a lawful end compares with where the move goes: worst torso joint, worst limb joint, the stuck ones */
  function miss(end, goal) {
    let torso = 0;
    let limb = 0;
    const stuck = new Uint8Array(N);
    for (let j = 0; j < N; j++) {
      const d = Math.hypot(end[j * 3] - goal[j * 3], end[j * 3 + 1] - goal[j * 3 + 1], end[j * 3 + 2] - goal[j * 3 + 2]);
      if (TORSO[j % NJ]) torso = Math.max(torso, d);
      else limb = Math.max(limb, d);
      stuck[j] = d >= LAND[j % NJ] ? 1 : 0;
    }
    const landed = !stuck.some((s) => s);
    return { torso, limb, stuck, landed, variant: !landed && torso < TORSO_OFF && limb < LIMB_OFF, score: torso * 2 + limb };
  }

  /**
   * The keys of a move bent so it ends at `end` instead (the change grows smoothly over the move).
   * A variant is played again this way: the limb that kept to its side heads where it really
   * ends from the start, instead of pressing on towards the other side and shoving what's in the way.
   */
  function retarget(keys, end) {
    const n = keys.length;
    const last = keys[n - 1];
    return keys.map((k, i) => {
      if (i === 0) return k;
      const t = i / (n - 1);
      const s = t * t * (3 - 2 * t);
      const out = new Float32Array(k.length);
      for (let q = 0; q < k.length; q++) out[q] = k[q] + (end[q] - last[q]) * s;
      return out;
    });
  }

  /**
   * A move as it is played. Tried in turn until one lands where the move goes:
   *   the plain lawful motion; the parts that have to get in between an arm and the body (or out)
   *   going through the gap - the arm opening if it must - instead of through the arm
   *   (gm-gaps.js); the stuck limbs going over (lifted up and away from the other player in the
   *   middle of the move); the players making room (drifting apart and back), then more room with
   *   the stuck limbs going over as well
   * If none lands, the best that ends as a variant of the position is played (a limb that kept
   * to its side of an arm instead of going through it, say). If not even that, the limbs that
   * can't get there are let through the other player, so the move still lands where the map says.
   * A glide (two poses, nothing recorded between) never makes room nor lets anything through: it
   * ends as the nearest variant it reaches (routeOnce).
   * Returns the plan, with how it went: { how: 'plain' | 'around' | 'over' | 'room' | 'variant' | 'through' }
   * A glide made to happen by its actor (gm-agency.js: he leads, the other gives way) has to pass
   * the laws too: it may not pop (a limb of the one giving way caught on the one already there,
   * springing free) nor press the two into each other much more than the plain in-between does.
   * Else it is played again with him less far ahead, down to the two moving together; if none
   * passes, the plain in-between is played. Each pace is judged as routed; the plain in-between it
   * is measured against, on its lawful motion alone (a fraction of the work).
   */
  function route(keys, pace = null, opts = {}) {
    if (!(opts.glide && opts.actor != null && window.GMAgency)) return routeOnce(keys, pace, opts);
    // a move made where it is (gm-agency.js apply): played so, unless it pops
    if (opts.apply) {
      const mv = routeOnce(keys, pace, opts);
      return pops(mv) > POP ? routeOnce(keys, pace, { ...opts, actor: null, apply: null }) : mv;
    }
    // trust: the caller already knows how far ahead the laws let him be in this glide
    if (opts.trust) {
      const mv = routeOnce(keys, pace, opts);
      mv.lead = window.GMAgency.PACES[opts.gentler || 0];
      return mv;
    }
    // the plain in-between, as the measure (only worked out when needed; played, if it comes to that)
    let basis = null;
    let plainPlan = null;
    const plain = () => basis || (basis = deepest((plainPlan = plan(keys, pace, { ...opts, actor: null }))));
    const passes = (mv) => {
      if (pops(mv) > POP) return false;
      const d = deepest(mv);
      return (d.flesh <= FLESH || d.flesh <= plain().flesh + PRESS) && (d.core <= CORE || d.core <= plain().core + CORE);
    };
    const t0 = performance.now();
    for (let g = opts.gentler || 0; g < window.GMAgency.PACES.length; g++) {
      // a click doesn't wait long for the search: past the budget, the plain in-between
      if (g > (opts.gentler || 0) && performance.now() - t0 > BUDGET) break;
      // judged as routed: a detour may well be what lets him lead
      const mv = routeOnce(keys, pace, { ...opts, gentler: g });
      if (!passes(mv)) continue;
      mv.lead = window.GMAgency.PACES[g]; // how far ahead he was let be
      return mv;
    }
    const mv = routeOnce(keys, pace, { ...opts, actor: null }, plainPlan);
    mv.lead = null;
    return mv;
  }

  const POP = 0.08; // m a joint may move in a step beyond what its path asks
  const FLESH = 0.04; // m the flesh may be pressed in anyway ...
  const PRESS = 0.015; // m ... or this much more than the plain in-between presses it
  const CORE = 0.01; // m a part may get into a hard core anyway, or this much deeper than the plain in-between
  const BUDGET = 250; // ms the search for how far ahead he may be takes at most (then: the plain in-between)
  /** how deep the two get into each other at most over a played move (every third step): flesh, hard cores */
  function deepest(mv) {
    mv.last();
    const freed = FREE.slice();
    const sides = SIDE;
    FREE.fill(0);
    SIDE = null;
    let flesh = 0;
    let core = 0;
    for (let k = 0; k <= mv.total; k += 3) {
      flesh = Math.max(flesh, solid(Float64Array.from(mv.frames[k]), false));
      core = Math.max(core, solid(Float64Array.from(mv.frames[k]), false, true));
    }
    FREE.set(freed);
    SIDE = sides;
    return { flesh, core };
  }
  /** the most a joint moves in one step of a played move beyond what its path asks (a pop) */
  function pops(mv) {
    const T = new Float64Array(N * 3);
    const Tp = new Float64Array(N * 3);
    mv.last();
    mv.path(0, Tp);
    let most = 0;
    for (let k = 1; k <= mv.total; k++) {
      mv.path(Math.min(1, k / mv.steps), T);
      const a = mv.frames[k - 1];
      const b = mv.frames[k];
      for (let j = 0; j < N * 3; j += 3) {
        const d = Math.hypot(b[j] - a[j], b[j + 1] - a[j + 1], b[j + 2] - a[j + 2]) - Math.hypot(T[j] - Tp[j], T[j + 1] - Tp[j + 1], T[j + 2] - Tp[j + 2]);
        if (d > most) most = d;
      }
      Tp.set(T);
    }
    return most;
  }

  /** route, one way of playing it (first: its plain lawful motion, if already worked out) */
  function routeOnce(keys, pace, opts, first = null) {
    const A = keys[0];
    const B = keys[keys.length - 1];
    const goal = rest(B);
    const tries = [];
    const attempt = (how, o, mv = plan(keys, pace, { ...opts, ...o })) => {
      const m = miss(mv.last(), goal);
      tries.push({ mv, m, how, o });
      return m.landed;
    };
    const done = (t, how = t.how) => {
      t.mv.how = how;
      t.mv.miss = t.m;
      return t.mv;
    };
    if (attempt('plain', {}, first || undefined)) return done(tries[0]);
    const bends = window.GMGaps ? window.GMGaps.find(ownPath(keys, pace, opts.glide, opts.actor ?? null, opts.gentler || 0, opts.apply || null), opts.from || rest(A), goal) : [];
    if (bends.length && attempt('around', { bends })) return done(tries[tries.length - 1]);
    const lift = lifts(A, B, tries[0].m.stuck);
    if (lift && attempt('over', { lift })) return done(tries[tries.length - 1]);
    // a glide has nothing recorded between its two poses: making room would float a body off the mat and
    // drop it (both players drifting as blocks, the higher one lifted: a hop), and letting limbs through is
    // the clipping the laws forbid, so a glide that doesn't land by itself ends as near as it gets, a leg
    // left on its side of his instead (a move that can't happen that way needs making for real: the Estúdio)
    if (!opts.glide) for (const o of [{ apart: 0.3 }, { apart: 0.55, lift }]) if (attempt('room', o)) return done(tries[tries.length - 1]);
    const variants = tries.filter((t) => t.m.variant || opts.glide).sort((a, b) => a.m.score - b.m.score);
    if (variants.length) {
      const v = variants[0];
      const end = v.mv.last();
      const bent = retarget(keys, end);
      for (const o of v.how === 'plain' ? [{}] : [{}, v.o]) {
        const mv = plan(bent, pace, { ...opts, ...o });
        mv.bent = true;
        if (miss(mv.last(), end).landed) return done({ mv, m: v.m }, 'variant');
      }
      return done(v, 'variant');
    }
    // still stuck: the limbs that didn't get there are let through the other player (a body that
    // didn't: the whole player)
    const best = [...tries].sort((a, b) => a.m.score - b.m.score)[0];
    const free = new Uint8Array(2 * NC);
    best.m.stuck.forEach((s, j) => {
      if (!s) return;
      const pl = j < NJ ? 0 : 1;
      (LIMB[j % NJ] || CAPS.map((c, k) => k)).forEach((c) => (free[pl * NC + c] = 1));
    });
    const mv = plan(keys, pace, { ...opts, ...best.o, free });
    mv.freed = free.reduce((s, v) => s + v, 0);
    return done({ mv, m: miss(mv.last(), goal) }, 'through');
  }

  // ---------------------------------------------------------------- checks
  /**
   * how far a pose breaks the laws: deepest overlap of the players' flesh and of their hard cores
   * (m), worst fold (rad past the limit), deepest into the mat (m)
   */
  function measure(pose) {
    const x = Float64Array.from(pose);
    const freed = FREE.slice();
    const sides = SIDE;
    FREE.fill(0);
    SIDE = null;
    const overlap = solid(x, false);
    const core = Math.max(0, solid(x, false, true));
    FREE.set(freed);
    SIDE = sides;
    const vec = (o, a, b) => [x[(o + a) * 3] - x[(o + b) * 3], x[(o + a) * 3 + 1] - x[(o + b) * 3 + 1], x[(o + a) * 3 + 2] - x[(o + b) * 3 + 2]];
    let fold = 0;
    for (let pl = 0; pl < 2; pl++) {
      FOLDS.forEach(([a, b, c, min]) => {
        const u = vec(pl * NJ, a, b);
        const v = vec(pl * NJ, c, b);
        const ang = Math.acos(Math.max(-1, Math.min(1, vdot(u, v) / (vlen(u) * vlen(v) || 1))));
        fold = Math.max(fold, min - ang);
      });
    }
    let below = 0;
    for (let j = 0; j < N; j++) below = Math.max(below, FLOOR[j % NJ] - x[j * 3 + 1]);
    return { overlap, core, fold, below };
  }

  // During the final display pass only the skull is free. Keep it on the
  // original side of each nearby limb, preserving an existing close contact
  // without allowing a correction to push the head further into the other gi.
  function headClearance(pose, pl, origin, head) {
    const other = 1 - pl;
    const point = head.slice();
    for (let i = 0; i < NC; i++) {
      endOf(pose, other, i);
      const k = (other * NC + i) * 6;
      const a = END.subarray(k, k + 3);
      const d = vsub(END.subarray(k + 3, k + 6), a);
      // Use the tangent plane at the *original* contact. Choosing a normal
      // from the proposed head can flip it to the far side of a moving arm.
      const t = Math.min(1, Math.max(0, vdot(d, vsub(origin, a)) / (vdot(d, d) || 1)));
      const near = [a[0] + t * d[0], a[1] + t * d[1], a[2] + t * d[2]];
      const c = CAPS[i];
      const radius = CAPS[NC - 1].ra + c.ra + (c.rb - c.ra) * t;
      const delta = vsub(point, near);
      const prior = vsub(origin, near);
      const normal = vnorm(prior);
      const gap = Math.min(radius - 0.025, vlen(prior)) - vdot(normal, delta);
      if (gap > 0) for (let j = 0; j < 3; j++) point[j] += gap * normal[j];
    }
    return point;
  }

  window.GMLaw = { rest, plan, route, natural, measure, pops, headClearance, CAPS, BONES, K };
})();
