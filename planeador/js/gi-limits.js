/*
 * Gi figures - what a body can't do, so the skin never shows it. GrappleMap only has joint
 * positions; the turns in between (a forearm's, a wrist's, the fingers' and toes') are worked out
 * here, within what a body can do:
 *   - a forearm turns (pronation / supination) at most FOREARM either way from neutral, and a hand
 *     never flips over: how far it turns follows the grip continuously, so it can't spin round the
 *     arm from one frame to the next
 *   - a wrist bends only so far (WRIST), and a hand asked to point back past that stays bent the
 *     way it was rather than flipping to the other limit from one frame to the next
 *   - fingers on the other player close round what is under them - a wrist, a sleeve, a collar, a
 *     leg (the curl follows its thickness) - and come off it the same way; toes pressed on the mat
 *     or on a body bend back against it instead of going into it
 *   GiLimits.hinge(d1, d2, fb)      elbow / knee axis (gi-character.js limb frames)
 *   GiLimits.armFallback(chest)     d1 -> the elbow's axis while the arm is straight
 *   GiLimits.hand(chest, arm, s, W, H, F)   palm + fingers frames (gi-rig.js)
 *   GiLimits.touch(rigs)            grips against the other player, once both players' rigs are
 *                                   built (gi-figure.js): rig.arms[s].grip, rig.others (for the toes)
 *   GiLimits.toes(foot, ball, tip, caps)    how far toes bend back (gi-character.js skin)
 *   GiLimits.steady(rigs, mem, dt)  frame after frame: elbows, knees and hands roll over gradually
 *                                   (gi-figure.js, before touch)
 */
(() => {
  const V = window.GiV;
  const DEG = Math.PI / 180;
  // forearm turn from neutral (palm facing in, thumb up with the elbow hanging): as asked up to KNEE,
  // easing out to FOREARM at TOP; a hand asked to face further round turns back towards neutral,
  // reaching it at 180 degrees (so a request that goes round past it never flips the hand over)
  const FOREARM = 85 * DEG;
  const KNEE = 60 * DEG;
  const TOP = 105 * DEG;
  // wrist: towards the palm / back, and sideways
  const WRIST = { flex: 80 * DEG, extend: 70 * DEG, side: 30 * DEG };
  // a hand asked to point back keeps to the limit it leans to until asked this far past straight behind
  const BACK_SURE = 45 * DEG;
  // fingers and toes: contact within this gap (m) of the other player's flesh; how far toes bend back
  const NEAR = 0.035;
  const FINGER = 0.085; // m, knuckles to tips
  const TOES = { max: 70 * DEG, step: 5 * DEG };
  const TOE_FLESH = 0.01; // m

  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  /** v turned by angle a about unit axis */
  const turn = (v, axis, a) => V.qRot(V.qAxisAngle(axis, a), v);

  /** elbow / knee axis: `fb` while the limb is nearly straight, else the axis of its bend (from 3 to 13 degrees) */
  function hinge(d1, d2, fb) {
    const bent = V.cross(d1, d2);
    const s = V.len(bent);
    const w = V.smooth(0.06, 0.22, s);
    return s > 1e-6 && w > 0 ? V.norm(V.lerp(fb, V.mul(bent, 1 / s), w), fb) : fb;
  }

  /** the elbow's axis while the arm is straight: it folds the forearm forward; pointing forward, up */
  function armFallback(chest) {
    const F = V.mul(chest.z, -1);
    return (d1) => {
      const h = V.cross(d1, F);
      return V.add(h, V.mul(V.cross(d1, chest.y), 0.6 * (1 - V.smooth(0.15, 0.45, V.len(h)))));
    };
  }

  /** a forearm turn asked for (rad, any) -> one it can do (see FOREARM) */
  function forearm(r) {
    const w = wrap(r);
    const a = Math.abs(w);
    let k;
    if (a <= KNEE) k = a;
    else if (a <= TOP) k = KNEE + (FOREARM - KNEE) * Math.sin(((a - KNEE) / (TOP - KNEE)) * (Math.PI / 2));
    else k = FOREARM * (1 - V.smooth(TOP, Math.PI, a));
    return Math.sign(w) * k;
  }

  /**
   * the wrist's bend the hand's direction d3 asks for, within WRIST, in the forearm's frame d2 / palm
   * normal n -> { flex (towards the palm +, the back -), dev (sideways) }. A hand asked to point back
   * past what a wrist can do bends as far as it goes, towards the nearer limit; right behind the
   * forearm that is a coin toss, so with `was` (last frame's bend) it keeps to the side it leans to
   * until asked clearly the other way (BACK_SURE), and with `most` (rad) the bend changes no more than
   * that since: across to the other side through straight, never at once. Pointing sideways, which
   * way it bends means little: it follows slowly.
   */
  function bendOf(d2, n, d3, was = null, most = Infinity) {
    const side = V.cross(d2, n);
    const a = V.dot(d3, d2);
    const b = V.dot(d3, n);
    const c = V.dot(d3, side);
    const ab = Math.hypot(a, b);
    let flex = Math.atan2(b, a);
    if (flex > WRIST.flex || flex < -WRIST.extend) {
      // how far past the palm's limit, going round the back (0 .. arc: the back's limit)
      const arc = 2 * Math.PI - WRIST.flex - WRIST.extend;
      const over = (flex > WRIST.flex ? flex : flex + 2 * Math.PI) - WRIST.flex;
      const lean = was ? (was.flex >= (WRIST.flex - WRIST.extend) / 2 ? BACK_SURE : -BACK_SURE) : 0;
      flex = over < arc / 2 + lean ? WRIST.flex : -WRIST.extend;
    }
    let dev = clamp(Math.atan2(c, ab), -WRIST.side, WRIST.side);
    if (was) {
      const sure = 0.2 + 0.8 * V.smooth(0.15, 0.5, ab);
      flex = was.flex + clamp(flex - was.flex, -most * sure, most * sure);
      dev = was.dev + clamp(dev - was.dev, -most, most);
    }
    return { flex, dev };
  }
  /** the hand's direction (unit) for a bend at the wrist (bendOf) */
  function bent(d2, n, { flex, dev }) {
    const side = V.cross(d2, n);
    const ca = Math.cos(dev);
    return V.norm(V.add(V.add(V.mul(d2, Math.cos(flex) * ca), V.mul(n, Math.sin(flex) * ca)), V.mul(side, Math.sin(dev))), d2);
  }
  /** the hand's direction (unit) bent at the wrist no further than WRIST, in the forearm's frame d2 / palm normal n */
  function wrist(d2, n, d3, was = null, most = Infinity) {
    return bent(d2, n, bendOf(d2, n, d3, was, most));
  }

  /**
   * palm (wrist -> knuckles) and fingers (knuckles -> tips) frames: x across, y back of the hand, z
   * along. The palm faces the way GrappleMap's fingers curl (a grip closes towards the palm), turned
   * from the elbow's neutral no further than the forearm can; with open fingers it stays neutral.
   * arm: { d1, d2 } upper arm and forearm directions; s: 0 left, 1 right; axis: the elbow's (default:
   * read off the bend); limit: turn -> the turn allowed; held: the wrist's bend last frame and how far
   * it may change since, { flex, dev, most } (both GiLimits.steady).
   */
  function hand(chest, arm, s, W, H, F, axis = null, limit = null, held = null) {
    const fb = V.norm(armFallback(chest)(arm.d1), [1, 0, 0]);
    const x2 = V.ortho(axis || hinge(arm.d1, arm.d2, fb), arm.d2, fb);
    // neutral palm normal: the model's own, relative to the elbow (gi-character.js bind palms)
    const n0 = V.mul(x2, s ? -1 : 1);
    const d3raw = V.norm(V.sub(H, W), arm.d2);
    const d4 = V.norm(V.sub(F, H), d3raw);
    const curl = V.madd(d4, d3raw, -V.dot(d4, d3raw));
    const w = V.smooth(0.12, 0.4, V.len(curl));
    // the way the curl faces, brought back from the hand onto the forearm (undoing the wrist's
    // bend), so a hand bent far at the wrist still says which way its palm faces
    const faces = V.qRot(V.qArc(d3raw, arm.d2), curl);
    let r = w > 0 ? forearm(V.angleAbout(arm.d2, n0, faces)) * w : 0;
    if (limit) r = limit(r);
    const n = turn(n0, arm.d2, r);
    const bend = bendOf(arm.d2, n, d3raw, held, held ? held.most : Infinity);
    const d3 = bent(arm.d2, n, bend);
    // the wrist only bends (the shortest arc from the forearm onto the hand): all the turning is r
    const y = V.qRot(V.qArc(arm.d2, d3), V.mul(n, -1));
    const yf = V.qRot(V.qArc(d3, d4), y);
    return {
      // turn: how far the forearm is turned from neutral (rad, within +-FOREARM); flex / dev: the wrist's bend
      palm: { o: W, x: V.cross(y, d3), y, z: d3, len: V.dist(W, H), turn: r, flex: bend.flex, dev: bend.dev },
      fingers: { o: H, x: V.cross(yf, d4), y: yf, z: d4, len: V.dist(H, F) },
    };
  }

  // ---------------------------------------------------------------- contact
  /** nearest point of capsule c ({ a, b, ra, rb }) to p: { q, r (radius there), d (centre distance) } */
  function onCapsule(c, p) {
    const ab = V.sub(c.b, c.a);
    const l2 = V.dot(ab, ab);
    const t = l2 > 1e-12 ? clamp(V.dot(V.sub(p, c.a), ab) / l2, 0, 1) : 0;
    const q = V.madd(c.a, ab, t);
    return { q, r: c.ra + (c.rb - c.ra) * t, d: V.dist(p, q) };
  }

  /** how far p is inside the nearest of the capsules (m; < 0: that far out of them), and that one */
  function depth(caps, p) {
    let best = { gap: Infinity, c: null, hit: null };
    for (const c of caps) {
      const h = onCapsule(c, p);
      const gap = h.d - h.r;
      if (gap < best.gap) best = { gap, c, hit: h };
    }
    return best;
  }

  /**
   * Fingers on the other player: the hand's curl (gi-character.js, rad at the knuckles) wraps them
   * round the part under the palm - a wrist or a sleeve closes the fist, a chest or a thigh only
   * bends them along its curve - fading out as the hand comes off it (NEAR). null: nothing under it.
   */
  function grip(arm, caps) {
    const p = arm.palm;
    const mid = V.madd(p.o, p.z, p.len * 0.7);
    const under = V.madd(mid, p.y, -0.02);
    const near = depth(caps, under);
    if (!near.c || near.gap > NEAR) return null;
    // only what is on the palm's side (in front of it), not behind the back of the hand
    const to = V.sub(near.hit.q, mid);
    if (V.dot(to, p.y) > 0) return null;
    const w = 1 - V.smooth(0, NEAR, near.gap);
    // the fingers' arc round a part this thick: arc length = angle x radius (plus the fingers' own)
    const wrapAngle = FINGER / (near.hit.r + 0.012);
    return { curl: clamp(wrapAngle * 0.63, 0.15, 2.1), w };
  }

  /**
   * Toes pressed on something (the mat, the other player): how far (rad) they bend back at the ball
   * of the foot so their tips rest on it instead of going in. foot: GiRig foot frame; ball / tip:
   * live points of the ball of the foot and the toe tips.
   */
  function toes(foot, ball, tip, caps, floorY = 0) {
    // the toes' underside (the bone line runs TOE_FLESH above it), on the mat or in the other's flesh
    const inside = (q) => {
      const under = V.madd(q, foot.y, -TOE_FLESH);
      return under[1] < floorY || (caps.length > 0 && depth(caps, under).gap < 0);
    };
    const v = V.sub(tip, ball);
    if (!inside(tip)) return 0;
    // back = up the foot (dorsiflexion): turning about the foot's x the other way to its toes curling
    for (let a = TOES.step; a <= TOES.max; a += TOES.step) {
      if (!inside(V.add(ball, turn(v, foot.x, -a)))) return a;
    }
    return TOES.max;
  }

  // ---------------------------------------------------------------- over time
  // GrappleMap's joints carry no axes: an elbow's or a knee's is read off how the limb bends, a
  // hand's facing off how its fingers curl, and either can swing round between two frames - a limb
  // going through straight to bend the other way, fingers sweeping past the hand. A real arm turns
  // gradually, so each turns at most STEADY (rad per second) towards where this frame puts it, and
  // rolls the limb or the hand over in a few frames instead of flipping it at once; so does the
  // wrist's bend (a hand pointing back past what a wrist can do: bendOf). An arm going
  // straight keeps the elbow's axis it had (a shoulder doesn't turn the arm just for straightening
  // it), not the chest's way of folding a straight arm, which may lie anywhere from it. A body whose
  // middle jumped (moved more than JUMP, or JUMP_SPEED for the frame's time, since the last frame:
  // another position) starts afresh; a limb that jumps on its own (a pop in the move) still turns
  // gradually, or its hand would flip from one wrist limit to the other at once.
  const STEADY = { hinge: 720 * DEG, hand: 540 * DEG };
  // the fastest moves (a roll into the 50/50, a takedown) carry a body's middle 15 cm a frame at 60 fps
  const JUMP = 0.3; // m
  const JUMP_SPEED = 18; // m/s: far faster than a body moves
  const SIDES = ['Left', 'Right'];

  /** a limb's axis about its first bone d1: h as this frame asks for it, turned no more than most (rad) */
  function keep(mem, key, d1, h, most) {
    const m = mem[key];
    let out = h;
    if (m) {
      const p = V.ortho(m.h, d1, h);
      const a = V.angleAbout(d1, p, h);
      out = Math.abs(a) > most ? turn(p, d1, Math.sign(a) * most) : h;
    }
    mem[key] = { h: out };
    return out;
  }

  /**
   * a live pair of rigs, frame after frame: rig.arms[s].hinge / rig.legs[s].hinge (gi-character.js
   * limb frames) and the palms, worked out again from the elbows' steadied axes and turned no
   * faster than STEADY.hand. mem: kept per duo (empty: a cut); dt: seconds since the last frame
   * (default: measured).
   */
  function steady(rigs, mem, dt = null) {
    const now = performance.now();
    const t = dt !== null ? dt : clamp(mem.t ? (now - mem.t) / 1000 : 1 / 60, 1 / 240, 1 / 20);
    mem.t = now;
    rigs.forEach((rig, pl) => {
      const P = rig.P;
      const mid = mem[`mid${pl}`];
      if (!mid || V.dist(mid, P.Core) > Math.max(JUMP, JUMP_SPEED * t)) {
        SIDES.forEach((S, s) => ['arm', 'hand', 'leg'].forEach((k) => delete mem[`${k}${pl}${s}`]));
      }
      mem[`mid${pl}`] = P.Core;
      const fall = armFallback(rig.chest);
      SIDES.forEach((S, s) => {
        const arm = rig.arms[s];
        const a = arm.chain;
        const had = mem[`arm${pl}${s}`];
        const chestFb = V.norm(fall(a.d1), [1, 0, 0]);
        const fb = had ? V.ortho(had.h, a.d1, chestFb) : chestFb;
        arm.hinge = keep(mem, `arm${pl}${s}`, a.d1, hinge(a.d1, a.d2, fb), STEADY.hinge * t);
        const was = mem[`hand${pl}${s}`];
        const most = STEADY.hand * t;
        const limit = was ? (r) => was.r + clamp(r - was.r, -most, most) : null;
        const held = was ? { flex: was.flex, dev: was.dev, most } : null;
        Object.assign(arm, hand(rig.chest, a, s, P[`${S}Wrist`], P[`${S}Hand`], P[`${S}Fingers`], arm.hinge, limit, held));
        mem[`hand${pl}${s}`] = { r: arm.palm.turn, flex: arm.palm.flex, dev: arm.palm.dev };
        const leg = rig.legs[s];
        const l = leg.chain;
        leg.hinge = keep(mem, `leg${pl}${s}`, l.d1, hinge(l.d1, l.d2, V.norm(V.cross(leg.foot.z, l.d1), [1, 0, 0])), STEADY.hinge * t);
      });
    });
  }

  /** both players' grips and toes, once both rigs are built (rig.colliders: GiRig's, per side 6 limbs, torso, neck, head) */
  function touch(rigs) {
    rigs.forEach((rig, pl) => {
      const other = rigs[1 - pl];
      const caps = other ? other.colliders : [];
      rig.arms.forEach((arm) => (arm.grip = caps.length ? grip(arm, caps) : null));
      rig.others = caps;
    });
  }

  window.GiLimits = { hinge, armFallback, forearm, wrist, hand, grip, toes, touch, steady, depth, FOREARM, WRIST };
})();
