/*
 * Gi figures - the skeleton: bone frames for one player from GrappleMap's 23 joints.
 * GrappleMap stores joint positions only, so the orientations are derived:
 *   - pelvis / chest: across the hips / shoulders and up the spine (through Core)
 *   - limbs: the parent frame turned by the shortest arc from a resting direction onto the bone,
 *     joint by joint, so a sleeve or a palm never spins about the arm from one frame to the next
 *   - head: the chest frame turned with the neck, then about the neck by pose.look (degrees per
 *     player, + = to his right: the joints hold one point for the head, so nothing else can turn it);
 *     kept as rig.look, which turns the skinned head bone too (gi-look.js)
 *   - palms and fingers: gi-limits.js (curled fingers close towards the palm, turned no further
 *     than a forearm and a wrist can); feet come from heel, toe and ankle
 * Frame axes: x = his right, y = up (along the bone for limbs), z = his back (so -z = facing).
 * Also builds the collision capsules the cloth bounces off (limbs, torso, head).
 */
(() => {
  const V = window.GiV;
  const { J, NJ } = window.GMM;
  const SIDES = ['Left', 'Right'];
  const SIGN = [-1, 1];

  // resting directions in the parent frame (a little forward and out, as in a relaxed stance)
  const ARM_REST = [V.norm([-0.3, -0.55, -0.78]), V.norm([0.3, -0.55, -0.78])];
  const LEG_REST = [V.norm([-0.1, -0.9, -0.35]), V.norm([0.1, -0.9, -0.35])];
  // the neck in the chest frame in GrappleMap's neutral stance (it leans forward of the spine)
  const NECK_REST = V.norm([0, 0.91, -0.4]);
  // the furthest a head turns aside on its neck (degrees)
  const LOOK_MAX = 80;
  /** two axes around a resting direction for tube cross-sections, with a x b = rest */
  const tubeAxes = (rest, ref) => {
    const a = V.ortho(ref, rest);
    return { a, b: V.cross(rest, a) };
  };
  const ARM_AX = ARM_REST.map((r) => tubeAxes(r, [0, 1, 0]));
  const LEG_AX = LEG_REST.map((r) => tubeAxes(r, [0, 0, -1]));
  // how far the rounded bend at elbows and knees reaches into each segment (fraction)
  const BEND = 0.16;
  // the cap of the torso: s in [1, 1 + CAP] runs from the shoulder line up to the base of the neck
  const CAP = 0.1;

  const frame = (o, q) => ({ o, q, x: V.qRot(q, [1, 0, 0]), y: V.qRot(q, [0, 1, 0]), z: V.qRot(q, [0, 0, 1]) });

  function torsoFrame(o, left, right, up) {
    const x = V.norm(V.sub(right, left), [1, 0, 0]);
    const y = V.ortho(up, x, [0, 1, 0]);
    return frame(o, V.qBasis(x, y, V.cross(x, y)));
  }

  function chain(parentQ, rest, ax, A, B, C) {
    const d1 = V.norm(V.sub(B, A));
    const d2 = V.norm(V.sub(C, B));
    const q1 = V.qMul(V.qArc(V.qRot(parentQ, rest), d1), parentQ);
    const q2 = V.qMul(V.qArc(d1, d2), q1);
    return { A, B, C, d1, d2, q1, q2, l1: V.dist(A, B), l2: V.dist(B, C), rest, ax };
  }

  /**
   * A cross-section of a limb at v (0 = root joint, 1 = middle joint, 2 = end joint; may run a
   * little past either end): centre o, tube axes a/b and bone direction d. The middle joint is
   * rounded off over +-BEND so tubes bend smoothly instead of folding through themselves.
   */
  function ring(ch, v) {
    if (v <= 1 - BEND) return section(ch, V.madd(ch.A, ch.d1, v * ch.l1), ch.q1, ch.d1);
    if (v >= 1 + BEND) return section(ch, V.madd(ch.B, ch.d2, (v - 1) * ch.l2), ch.q2, ch.d2);
    const t = (v - (1 - BEND)) / (2 * BEND);
    const p0 = V.madd(ch.B, ch.d1, -BEND * ch.l1);
    const p2 = V.madd(ch.B, ch.d2, BEND * ch.l2);
    const u = 1 - t;
    const o = [0, 1, 2].map((i) => u * u * p0[i] + 2 * u * t * ch.B[i] + t * t * p2[i]);
    const q = V.qSlerp(ch.q1, ch.q2, t);
    return section(ch, o, q, V.qRot(q, ch.rest));
  }
  const section = (ch, o, q, d) => ({ o, a: V.qRot(q, ch.ax.a), b: V.qRot(q, ch.ax.b), d });

  /** the torso's spine: a quadratic curve from the hip line through Core to the shoulder line */
  function spineOf(pelvis, chest, core, neck) {
    const p0 = pelvis.o;
    const p2 = chest.o;
    const l1 = V.dist(p0, core);
    const l2 = V.dist(core, p2);
    const tc = l1 / (l1 + l2);
    const k = 2 * tc * (1 - tc);
    const c = [0, 1, 2].map((i) => (core[i] - (1 - tc) * (1 - tc) * p0[i] - tc * tc * p2[i]) / k);
    return { p0, c, p2, len: l1 + l2, pelvis, chest, neck };
  }

  /**
   * A torso cross-section at s: 0 = hip line, 1 = shoulder line, below 0 = straight on down the
   * pelvis (skirt, seat), 1..1+CAP = up to the base of the neck, and on up past it (the gi's
   * collar band). Returns centre + frame axes (x = his right, y = along the spine, z = his back).
   * Above the shoulder line the sections rise with the chest at the neutral skeleton's pace and
   * only lean with the neck (from the base of the neck up, as far as it does): how high the neck
   * stands over the shoulders varies a lot (a shrug, a head tucked down), but the tops of the
   * shoulders - and the gi's yoke over them - stay put.
   */
  function torso(sp, s) {
    if (s <= 0) {
      const f = sp.pelvis;
      return { o: V.madd(f.o, f.y, s * sp.len), x: f.x, y: f.y, z: f.z };
    }
    if (s >= 1) {
      const f = sp.chest;
      const d = V.sub(sp.neck, f.o);
      const lean = V.madd(d, f.y, -V.dot(d, f.y));
      return { o: V.madd(V.madd(f.o, f.y, (s - 1) * sp.len), lean, Math.min(1, (s - 1) / CAP)), x: f.x, y: f.y, z: f.z };
    }
    const u = 1 - s;
    const o = [0, 1, 2].map((i) => u * u * sp.p0[i] + 2 * u * s * sp.c[i] + s * s * sp.p2[i]);
    const tan = V.norm([0, 1, 2].map((i) => 2 * u * (sp.c[i] - sp.p0[i]) + 2 * s * (sp.p2[i] - sp.c[i])));
    let q = V.qSlerp(sp.pelvis.q, sp.chest.q, s);
    q = V.qMul(V.qArc(V.qRot(q, [0, 1, 0]), tan), q);
    return { o, x: V.qRot(q, [1, 0, 0]), y: tan, z: V.qRot(q, [0, 0, 1]) };
  }

  /** foot: x across, y up from the sole, z heel -> toe; origin at the heel joint */
  function foot(heel, toe, ankle) {
    const z = V.norm(V.sub(toe, heel), [0, 0, 1]);
    const y = V.ortho(V.sub(ankle, V.lerp(heel, toe, 0.5)), z, [0, 1, 0]);
    return { o: heel, x: V.cross(y, z), y, z, len: V.dist(heel, toe) };
  }

  // ---------------------------------------------------------------- colliders
  // limb capsules [joint a, radius a, joint b, radius b] - a bit inside the drawn body
  const LIMB_CAPS = SIDES.flatMap((S) => [
    [`${S}Shoulder`, 0.05, `${S}Elbow`, 0.042],
    [`${S}Elbow`, 0.04, `${S}Wrist`, 0.03],
    [`${S}Wrist`, 0.032, `${S}Fingers`, 0.028],
    [`${S}Hip`, 0.082, `${S}Knee`, 0.055],
    [`${S}Knee`, 0.053, `${S}Ankle`, 0.035],
    [`${S}Heel`, 0.03, `${S}Toe`, 0.026],
  ]);
  // torso as horizontal capsules across its sections: [s, half-length across, radius]
  const TORSO_CAPS = [[-0.06, 0.055, 0.1], [0.2, 0.05, 0.1], [0.45, 0.045, 0.095], [0.72, 0.06, 0.105], [0.98, 0.07, 0.085]];

  // limb capsule order in LIMB_CAPS (per side) -> the measured radii in a character's fit
  const FIT_LIMBS = ['upperArm', 'foreArm', null, 'thigh', 'shin', null];

  /** fit: a character's measured limb radii (gi-character.js), else the defaults above */
  function colliders(rig, fit) {
    const out = [];
    LIMB_CAPS.forEach(([a, ra, b, rb], i) => {
      const f = fit && FIT_LIMBS[i % 6] && fit.limbs[FIT_LIMBS[i % 6]];
      out.push({ a: rig.P[a], b: rig.P[b], ra: f ? f[0] : ra, rb: f ? f[1] : rb, torso: false });
    });
    TORSO_CAPS.forEach(([s, half, r]) => {
      const t = torso(rig.spine, s);
      out.push({ a: V.madd(t.o, t.x, -half), b: V.madd(t.o, t.x, half), ra: r, rb: r, torso: true });
    });
    out.push({ a: rig.P.Neck, b: rig.P.Head, ra: 0.045, rb: 0.05, torso: true });
    out.push({ a: rig.P.Head, b: rig.P.Head, ra: 0.11, rb: 0.11, torso: true });
    return out;
  }

  // ---------------------------------------------------------------- build
  function build(pose, pl, fit = null) {
    const off = pl * NJ;
    const P = {};
    Object.keys(J).forEach((name) => {
      const k = (off + J[name]) * 3;
      P[name] = [pose[k], pose[k + 1], pose[k + 2]];
    });
    const pelvisC = V.lerp(P.LeftHip, P.RightHip, 0.5);
    const chestC = V.lerp(P.LeftShoulder, P.RightShoulder, 0.5);
    const pelvis = torsoFrame(pelvisC, P.LeftHip, P.RightHip, V.sub(P.Core, pelvisC));
    const chest = torsoFrame(chestC, P.LeftShoulder, P.RightShoulder, V.sub(chestC, P.Core));
    const spine = spineOf(pelvis, chest, P.Core, P.Neck);
    const arms = SIDES.map((S, s) => {
      const ch = chain(chest.q, ARM_REST[s], ARM_AX[s], P[`${S}Shoulder`], P[`${S}Elbow`], P[`${S}Wrist`]);
      return { chain: ch, ...window.GiLimits.hand(chest, ch, s, P[`${S}Wrist`], P[`${S}Hand`], P[`${S}Fingers`]) };
    });
    const legs = SIDES.map((S, s) => ({
      chain: chain(pelvis.q, LEG_REST[s], LEG_AX[s], P[`${S}Hip`], P[`${S}Knee`], P[`${S}Ankle`]),
      foot: foot(P[`${S}Heel`], P[`${S}Toe`], P[`${S}Ankle`]),
    }));
    const neckDir = V.norm(V.sub(P.Head, P.Neck), chest.y);
    const nodded = V.qMul(V.qArc(V.qRot(chest.q, NECK_REST), neckDir), chest.q);
    // -z faces forward, so a turn towards his right (+x) is a negative one about the neck
    const look = pose.look ? Math.max(-LOOK_MAX, Math.min(LOOK_MAX, pose.look[pl] || 0)) : 0;
    const head = frame(P.Head, look ? V.qMul(V.qAxisAngle(neckDir, (-look * Math.PI) / 180), nodded) : nodded);
    const rig = { pl, P, pelvis, chest, spine, arms, legs, head, look };
    rig.colliders = colliders(rig, fit);
    return rig;
  }

  window.GiRig = { build, ring, torso, SIDES, SIGN, CAP, BEND, LOOK_MAX };
})();
