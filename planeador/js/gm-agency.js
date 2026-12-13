/*
 * Planeador - who makes a move happen. Between two poses with no animation in between (a glide), two
 * players travelling at once and in step look as if the one it is done to went along with it: from
 * the closed guard the overhook guard would just appear, his arm wrapping and her lying down onto him
 * together. Nothing may look given, so a glide has an author and effects:
 *   - the one who does it sets off first and gets there first, quick and decided; the other holds
 *     where he is, then gives way (slow to start, as if resisting, then faster) and ends with the move;
 *   - a hand or foot that ends up on the other (a grip, a hook, a frame) reaches for that part where
 *     it is at the time and, once there, holds on: from then on it goes where that part goes, so the
 *     part is pulled rather than meeting it halfway; a grip held from start to finish holds on all
 *     along (the hand slides along what it holds as the grip changes, never skates over the body);
 *     a grip that only the start has comes off as soon as either of them moves (let go, or stripped
 *     by the one acting: it doesn't drag the limb along);
 *   - a foot or a posting hand on the mat at both ends stays planted, and steps (lifted a little)
 *     only if it has somewhere to go.
 * The limbs are put there with two bones each (shoulder - elbow - wrist, hip - knee - ankle), keeping
 * their lengths and bending the way they already bend; the laws (gm-law.js) still have the last word.
 * A move made without the pose changing (a finish applied where it is, a try stopped there, a change
 * of grips) is made too: he squeezes and the other taps, or the squeeze is met, or he works his grips.
 *   GMAgency.path(natural, A, B, actor, gentler) -> (u, out): the glide's path; natural is GMLaw's
 *   in-between factory, actor the player (0 / 1) who does the move, gentler how many of the PACES
 *   to pass over; .pace: the [lead, lag] it was given
 *   GMAgency.apply(A, attacker, 'tap' | 'meet' | 'regrip') -> (u, out): a move made in pose A
 *   ('tap:arm', 'meet:neck'...: a finish's hands go for what it works on - GMAgency.aimOf(name))
 *   GMAgency.explain(A, B) -> what each player's hands and feet do on the way (for checks)
 */
(() => {
  const { J, NJ } = window.GMM;
  const SIDES = ['Left', 'Right'];
  // how far ahead the one doing it is: [lead, lag] - by `lead` of the move he is there; the other holds
  // for `lag` of it before giving way. The laws try them in turn (gm-law.js route): where he would go
  // into the other while the other holds his ground, the other gives way sooner (pushed), down to
  // the two moving together
  const PACES = [[0.7, 0.25], [0.8, 0.12], [0.9, 0.05], [1, 0]];
  const REACH = [0.3, 0.8]; // a hand or foot going for a grip homes in on it over this part of its player's way
  const LET_GO = 0.3; // ... and one letting go holds on until this part
  const STEP = [0.4, 0.85]; // a planted foot or hand steps over this part of its player's way
  const EASY = [0.85, 0.95]; // ... and stays planted while the body is this close (share of the limb's length), no further
  const LIFT = 0.07; // m a step is lifted
  const GROUND = 0.07; // m: a joint this low is on the mat
  const STILL = 0.03; // m: a planted joint moving less than this just stays where it is
  const SAME = 0.4; // a grip at both ends on the same part, this close along it, is one held throughout

  // the limbs: two bones to their end (moved to where the end must go) and what hangs off the end
  const LIMBS = SIDES.flatMap((s) => [
    { arm: true, root: J[`${s}Shoulder`], mid: J[`${s}Elbow`], end: J[`${s}Wrist`], tips: [J[`${s}Hand`], J[`${s}Fingers`]], touch: J[`${s}Hand`] },
    { arm: false, root: J[`${s}Hip`], mid: J[`${s}Knee`], end: J[`${s}Ankle`], tips: [J[`${s}Heel`], J[`${s}Toe`]], touch: J[`${s}Ankle`] },
  ]);
  // the other's body as parts a hand or foot can be on, and how close (joint to the part's axis, m) is on it
  const PARTS = [
    ...SIDES.flatMap((s) => [
      [`${s}Shoulder`, `${s}Elbow`, 0.13], [`${s}Elbow`, `${s}Wrist`, 0.12], [`${s}Wrist`, `${s}Fingers`, 0.1],
      [`${s}Hip`, `${s}Knee`, 0.16], [`${s}Knee`, `${s}Ankle`, 0.14], [`${s}Ankle`, `${s}Toe`, 0.11],
      [`${s}Hip`, `${s}Shoulder`, 0.2],
    ]),
    ['Core', 'Neck', 0.2], ['Neck', 'Head', 0.15], ['LeftShoulder', 'RightShoulder', 0.16], ['LeftHip', 'RightHip', 0.18],
  ].map(([a, b, r]) => ({ a: J[a], b: J[b], r }));

  // ---------------------------------------------------------------- small vector helpers
  const get = (p, pl, j) => {
    const i = (pl * NJ + j) * 3;
    return [p[i], p[i + 1], p[i + 2]];
  };
  const put = (p, pl, j, v) => p.set(v, (pl * NJ + j) * 3);
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const unit = (a) => {
    const l = len(a);
    return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0];
  };
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const clamp01 = (t) => Math.min(1, Math.max(0, t));
  const smooth = (t) => t * t * (3 - 2 * t);
  const span = (t, [a, b]) => smooth(clamp01((t - a) / (b - a)));

  // ---------------------------------------------------------------- where a hand or foot is on the other
  function closest(e, p, q) {
    const pq = sub(q, p);
    const t = clamp01(dot(sub(e, p), pq) / (dot(pq, pq) || 1));
    const c = add(p, mul(pq, t));
    return { t, d: len(sub(e, c)) };
  }
  /** the part of the other player joint j of player pl is on in pose P: { part, t } or null */
  function on(P, pl, j) {
    const e = get(P, pl, j);
    let best = null;
    PARTS.forEach((part) => {
      const { t, d } = closest(e, get(P, 1 - pl, part.a), get(P, 1 - pl, part.b));
      if (d < part.r && (!best || d / part.r < best.k)) best = { part, t, k: d / part.r };
    });
    return best;
  }
  /** the body's own directions in pose P: up (hips to neck), side (left to right shoulder), forward */
  function axes(P, pl) {
    const hips = lerp(get(P, pl, J.LeftHip), get(P, pl, J.RightHip), 0.5);
    const up = unit(sub(get(P, pl, J.Neck), hips));
    const side = unit(sub(get(P, pl, J.RightShoulder), get(P, pl, J.LeftShoulder)));
    return [up, side, unit(cross(side, up))];
  }
  /** which of the body's directions are least along a part, best first: what its frame is squared
   *  against (fixed per grip for the whole move, so the frame can't flip over, as up would along the spine) */
  function refOf(P, pl, part) {
    const x = unit(sub(get(P, pl, part.b), get(P, pl, part.a)));
    const ax = axes(P, pl);
    return [0, 1, 2].sort((i, k) => Math.abs(dot(ax[i], x)) - Math.abs(dot(ax[k], x))).slice(0, 2);
  }
  /** a part's own frame in pose P: along it, then the body's directions `ref` as square to it as can
   *  be (mostly the first; the second takes over smoothly should a hand or foot turn along the first) */
  function frame(P, pl, part, t, ref) {
    const p = get(P, pl, part.a);
    const q = get(P, pl, part.b);
    const x = unit(sub(q, p));
    const ax = axes(P, pl);
    const sq = (r) => sub(r, mul(x, dot(r, x)));
    let y = add(sq(ax[ref[0]]), mul(sq(ax[ref[1]]), 0.3));
    if (len(y) < 1e-4) y = sub([0, 1, 0], mul(x, x[1]));
    y = unit(y);
    return { c: add(p, mul(sub(q, p), t)), x, y, z: cross(x, y) };
  }
  const local = (f, e) => {
    const d = sub(e, f.c);
    return [dot(d, f.x), dot(d, f.y), dot(d, f.z)];
  };
  const world = (f, o) => add(add(add(f.c, mul(f.x, o[0])), mul(f.y, o[1])), mul(f.z, o[2]));

  // ---------------------------------------------------------------- putting a limb's end somewhere
  const square = (v, x) => sub(v, mul(x, dot(v, x)));
  const FLOOR = 0.02; // m: nothing is reached for below this (the mat)
  /** the limb's end to `goal`, its two bones keeping their lengths: the elbow or knee goes to the point
   *  of the ring where both bones fit that is nearest `near` (where it just was, carried along with the
   *  shoulder or hip), so it can't flip over; what hangs off the end is carried along with it (or,
   *  `tips` given, goes there) */
  function reach(out, pl, limb, goal, near, tips = null) {
    const target = goal[1] < FLOOR ? [goal[0], FLOOR, goal[2]] : goal;
    const R = get(out, pl, limb.root);
    const M = get(out, pl, limb.mid);
    const E = get(out, pl, limb.end);
    const l1 = len(sub(M, R));
    const l2 = len(sub(E, M));
    const to = sub(target, R);
    // reaching further than the limb goes, it straightens softly towards its full length - never quite
    // all of it, where the elbow or knee would snap straight (no sudden stop)
    const most = 0.985 * (l1 + l2);
    const soft = 0.9 * most;
    const want = len(to);
    const far = want > soft ? soft + (most - soft) * Math.tanh((want - soft) / (most - soft)) : want;
    const d = Math.max(far, Math.abs(l1 - l2) + 1e-3);
    const axis = unit(to);
    // ... with a little of where the move itself has it, so a limb that was straight bends again smoothly
    let pole = add(square(sub(near, R), axis), mul(square(sub(M, R), axis), 0.15));
    pole = len(pole) > 1e-6 ? unit(pole) : unit(cross(axis, [0, 1, 0]));
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
    const M2 = add(add(R, mul(axis, a)), mul(pole, h));
    const E2 = add(R, mul(axis, d));
    limb.tips.forEach((j, k) => {
      put(out, pl, j, tips ? tips[k] : add(E2, sub(get(out, pl, j), E)));
    });
    put(out, pl, limb.mid, M2);
    put(out, pl, limb.end, E2);
  }

  /** what each limb does from A to B: held on the other (all along, reached for, let go of), planted, or nothing */
  function jobsOf(A, B) {
    const jobs = [];
    for (let pl = 0; pl < 2; pl++) {
      LIMBS.forEach((limb) => {
        const a = on(A, pl, limb.touch);
        const b = on(B, pl, limb.touch);
        const o = 1 - pl;
        if (b) {
          const ref = refOf(B, o, b.part);
          const offB = local(frame(B, o, b.part, b.t, ref), get(B, pl, limb.touch));
          if (a && a.part === b.part && Math.abs(a.t - b.t) < SAME) {
            const offA = local(frame(A, o, a.part, a.t, ref), get(A, pl, limb.touch));
            jobs.push({ pl, limb, kind: 'held', part: b.part, ref, tA: a.t, tB: b.t, offA, offB });
          } else {
            jobs.push({ pl, limb, kind: 'grab', part: b.part, ref, tB: b.t, offB });
          }
          return;
        }
        if (a) {
          const ref = refOf(A, o, a.part);
          jobs.push({ pl, limb, kind: 'release', part: a.part, ref, tA: a.t, offA: local(frame(A, o, a.part, a.t, ref), get(A, pl, limb.touch)) });
          return;
        }
        // on the mat at both ends: stays planted, steps if it must
        const ea = get(A, pl, limb.end);
        const eb = get(B, pl, limb.end);
        const low = (P) => Math.min(...[limb.end, ...limb.tips].map((j) => get(P, pl, j)[1])) < GROUND;
        if (low(A) && low(B)) {
          jobs.push({
            pl, limb, kind: 'planted', ea, eb, moves: len(sub([eb[0], 0, eb[2]], [ea[0], 0, ea[2]])) > STILL,
            tipsA: limb.tips.map((j) => sub(get(A, pl, j), ea)), tipsB: limb.tips.map((j) => sub(get(B, pl, j), eb)),
          });
        }
      });
    }
    return jobs;
  }

  const NAMES = Object.fromEntries(Object.entries(J).map(([n, j]) => [j, n]));
  /** for checks: [{ player, limb ('LeftWrist'...), does ('held' | 'grab' | 'release' | 'planted'), on (part of the other) }] */
  function explain(A, B) {
    return jobsOf(A, B).map((j) => ({
      player: j.pl, limb: NAMES[j.limb.end], does: j.kind, on: j.part ? `${NAMES[j.part.a]}-${NAMES[j.part.b]}` : j.moves ? 'mat, steps' : 'mat',
    }));
  }

  const SAMPLES = 96; // steps the path is worked out in, in order (each elbow and knee from where it just was)
  const DRAW = 0.04; // ... carried on as the move's own elbow or knee goes, drawn this share of the way to it each step
  const HOME = [0.85, 1]; // ... and all the way over the end (it lands where the move puts it)
  const made = new WeakMap(); // per first pose: the path worked out (the law asks for it on every try)

  /** each player's point on the way at u: the one doing it ahead (there by `lead`), the other holding for `lag` */
  const pacing = (actor, [lead, lag]) => [0, 1].map((pl) => (pl === actor
    ? (u) => (lead >= 1 ? smooth(clamp01(u)) : 1 - (1 - clamp01(u / lead)) ** 2)
    : (u) => smooth(clamp01((u - lag) / (1 - lag)))));
  /** the two players at their own points on the way (natural in-between), into out */
  function compose(base, p, buf, out) {
    for (let pl = 0; pl < 2; pl++) {
      base(p[pl], buf[pl]);
      out.set(buf[pl].subarray(pl * NJ * 3, (pl + 1) * NJ * 3), pl * NJ * 3);
    }
    return out;
  }
  /**
   * The glide's path: each player along the natural in-between at his own pace (the one doing it
   * ahead, the other behind), then his hands and feet where they hold, reach or stand. Worked out
   * once, in order, so every elbow and knee goes on from where it just was; played smoothly
   * (Catmull-Rom) through those steps.
   */
  function path(natural, A, B, actor, gentler = 0) {
    const hit = made.get(A);
    if (hit && hit.B === B && hit.actor === actor && hit.gentler === gentler) return hit.fn;
    const base = natural(A, B);
    const buf = [new Float32Array(A.length), new Float32Array(A.length)];
    // gentler: that many paces less far ahead, the laws having found him too far ahead (gm-law.js route)
    const chosen = PACES[Math.min(gentler, PACES.length - 1)];
    const fn = sampler(steps(base, A, actor, chosen, jobsOf(A, B), buf));
    fn.pace = chosen;
    made.set(A, { B, actor, gentler, fn });
    return fn;
  }

  /** (u, out): smoothly (Catmull-Rom) through SAMPLES + 1 poses worked out in order */
  function sampler(frames) {
    return (u, out) => {
      const f = clamp01(u) * SAMPLES;
      const i = Math.min(Math.floor(f), SAMPLES - 1);
      const t = f - i;
      const p0 = frames[Math.max(i - 1, 0)];
      const p1 = frames[i];
      const p2 = frames[i + 1];
      const p3 = frames[Math.min(i + 2, SAMPLES)];
      const t2 = t * t;
      const t3 = t2 * t;
      for (let q = 0; q < out.length; q++) {
        out[q] = 0.5 * (2 * p1[q] + (-p0[q] + p2[q]) * t + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * t2 + (-p0[q] + 3 * p1[q] - 3 * p2[q] + p3[q]) * t3);
      }
      return out;
    };
  }

  // ---------------------------------------------------------------- a move made where it is
  // A finish applied without the position changing (an americana, a cross choke), a try stopped
  // there, or a change the map draws in the same pose: none of them may look like nothing happening.
  //   'tap'    he squeezes - what he holds is drawn in towards him, the parts held coming along - the
  //            other taps with his free hand, and is let go
  //   'meet'   the squeeze starts and is met: the part held is pulled back out, the grip with it
  //   'regrip' he works his grips and hooks: each lets go and takes hold again in turn, pulling a
  //            little as it does
  const PULL = 0.06; // m the held parts are drawn in
  const TAP = 0.12; // m a tapping hand comes down
  const REGRIP = 0.14; // m a grip lifts off to take hold again
  const REPULL = 0.5; // ... and how hard it pulls as it does (share of a finish's squeeze)
  const SQUEEZE = {
    tap: (u) => span(u, [0.05, 0.4]) * (1 - span(u, [0.82, 1])),
    meet: (u) => 0.7 * span(u, [0.05, 0.35]) - 1.2 * span(u, [0.35, 0.7]) + 0.5 * span(u, [0.7, 1]),
    regrip: () => 0,
  };
  // which of the other's limbs a part belongs to (a hold on it moves that limb's end), else his body
  const LIMB_OF = new Map();
  LIMBS.forEach((limb) => [limb.root, limb.mid, limb.end, ...limb.tips].forEach((j) => LIMB_OF.set(j, limb)));
  const limbOf = (part) => {
    const la = LIMB_OF.get(part.a);
    const lb = LIMB_OF.get(part.b);
    return la && la === lb ? la : lb && part.a === lb.root ? lb : null;
  };
  const appliedCache = new WeakMap();

  // what a finish works on, by its name: the arm (locks), the neck (chokes, strangles), a leg (leg locks)
  const AIMS = [
    ['leg', /joelho|heel hook|toe hold|calcanhar|g[ée]meo|tornozelo|kneebar|ankle|pé\b|botinha|aquiles|suloev|estima|aoki|banana split|crotch|caranguejo|cadeira/i],
    ['neck', /estrangul|ezequiel|katagatame|mata-le[aã]o|guilhotina|tri[aâ]ngulo|arco e flecha|rel[oó]gio|choke|la[cç]o|corta-p[aã]o|cortador|norte-sul|d'?arce|brabo|anaconda|gogoplata|gola|lapela|gravata|von flue|pesco[cç]o|abre-latas|twister|coluna|cabe[cç]a/i],
    ['arm', /americana|kimura|chave de bra[cç]o|bra[cç]o|mir lock|plata|b[ií]ceps|ombro|pulso|wrist|armbar/i],
  ];
  const GO_FOR = 0.45; // m: a free hand goes for what the finish works on if it is this close, no further
  /** 'arm' | 'neck' | 'leg' | null: what a finish called `name` works on */
  const aimOf = (name) => (AIMS.find(([, re]) => re.test(name || '')) || [null])[0];
  // the parts of the other a finish works on: his neck, or an arm or a leg (the one nearest the hands)
  const NECK = PARTS.find((p) => p.a === J.Neck && p.b === J.Head);
  const ARM_PARTS = (s) => PARTS.filter((p) => p.a === J[`${s}Elbow`] && p.b === J[`${s}Wrist`]);
  const LEG_PARTS = (s) => PARTS.filter((p) => p.a === J[`${s}Knee`] && p.b === J[`${s}Ankle`]);
  function aimed(A, attacker, aim) {
    if (aim === 'neck') return NECK;
    if (aim !== 'arm' && aim !== 'leg') return null;
    const hands = LIMBS.filter((l) => l.arm).map((l) => get(A, attacker, l.touch));
    const parts = SIDES.flatMap(aim === 'arm' ? ARM_PARTS : LEG_PARTS);
    const dist = (p) => Math.min(...hands.map((h) => closest(h, get(A, 1 - attacker, p.a), get(A, 1 - attacker, p.b)).d));
    return parts.sort((x, y) => dist(x) - dist(y))[0];
  }

  /**
   * GMAgency.apply(A, attacker, how) -> (u, out): the move made in pose A, by `attacker` (see above);
   * how 'tap' | 'meet' | 'regrip', for a finish with what it works on ('tap:arm', 'meet:neck'...):
   * his free hands go for that and it is what is drawn in
   */
  function apply(A, attacker, how) {
    let byPose = appliedCache.get(A);
    if (!byPose) appliedCache.set(A, (byPose = new Map()));
    const key = `${attacker}|${how}`;
    if (byPose.has(key)) return byPose.get(key);
    const [kind, aim] = how.split(':');
    how = kind;
    const d = 1 - attacker;
    const centre = get(A, attacker, J.Core);
    const aimPart = how === 'regrip' ? null : aimed(A, attacker, aim);
    // what he holds: his hands and feet on the other, and which way each draws in (towards him); a
    // finish aimed at a part: his hands not on it go for it, and only that part is drawn in
    const holds = [];
    LIMBS.forEach((limb) => {
      const h = on(A, attacker, limb.touch);
      const at = get(A, attacker, limb.touch);
      const toAim = aimPart && closest(at, get(A, d, aimPart.a), get(A, d, aimPart.b));
      if (toAim && limb.arm && (!h || h.part !== aimPart) && toAim.d < GO_FOR) {
        const { t } = toAim;
        const ref = refOf(A, d, aimPart);
        const f = frame(A, d, aimPart, t, ref);
        // on its surface, on his side of it
        const off = local(f, add(f.c, mul(unit(sub(at, f.c)), aimPart.r * 0.7)));
        holds.push({ limb, part: aimPart, t, ref, off, from: local(f, at), dir: unit(sub(centre, f.c)), of: limbOf(aimPart), goes: true });
        return;
      }
      if (!h) return;
      const ref = refOf(A, d, h.part);
      holds.push({ limb, part: h.part, t: h.t, ref, off: local(frame(A, d, h.part, h.t, ref), at), dir: unit(sub(centre, at)), of: limbOf(h.part), drawn: !aimPart || h.part === aimPart });
    });
    // the other's free hand, to tap with: the arm he holds nothing of, furthest from his grips
    const held = new Set(holds.map((h) => h.of).filter(Boolean));
    const tapper = how !== 'tap' ? null : LIMBS.filter((l) => l.arm && !held.has(l)).sort((x, y) => {
      const far = (l) => Math.min(...holds.map((h) => len(sub(get(A, d, l.touch), get(A, attacker, h.limb.touch)))), 9);
      return far(y) - far(x);
    })[0] || null;
    let tapTo = null;
    if (tapper) {
      const hand = get(A, d, tapper.touch);
      const body = [J.Core, J.LeftShoulder, J.RightShoulder, J.LeftHip, J.RightHip].map((j) => get(A, attacker, j))
        .sort((x, y) => len(sub(x, hand)) - len(sub(y, hand)))[0];
      // on the mat when the hand is down by it, else on him
      const goal = hand[1] < 0.45 ? [hand[0], FLOOR + 0.02, hand[2]] : body;
      // A posted hand is already at the mat. Driving it farther down makes the
      // tap disappear, so lift it twice and let it return to the support point.
      tapTo = hand[1] < 0.14 ? [0, 0.085, 0]
        : mul(unit(sub(goal, hand)), Math.min(TAP, len(sub(goal, hand)) * 0.8));
    }
    const squeeze = SQUEEZE[how] || SQUEEZE.regrip;
    // regrip: each hold lets go and takes hold again in turn
    const turnOf = (i) => [0.1 + (0.5 * i) / Math.max(1, holds.length), 0.1 + (0.5 * i) / Math.max(1, holds.length) + 0.35];
    const frames = [];
    // each player's elbows and knees a step ago (the limbs are the same objects for both players),
    // drawn back over the end to where they started, so the move ends where it began
    const was = [new Map(), new Map()];
    const nearOf = (pl, limb, u) => lerp(was[pl].get(limb) || get(A, pl, limb.mid), get(A, pl, limb.mid), span(u, HOME));
    for (let k = 0; k <= SAMPLES; k++) {
      const u = k / SAMPLES;
      const out = Float32Array.from(A);
      const s = squeeze(u);
      // a hand going for what the finish works on: there as the squeeze comes on, off once he taps
      // (or, met, losing it as the part is pulled back out)
      const grip = how === 'meet' ? span(u, [0.05, 0.35]) * (1 - span(u, [0.45, 0.85])) : span(u, [0.05, 0.35]) * (1 - span(u, [0.82, 1]));
      // the parts he holds come towards him, each once: a limb by its end, the body as a whole (a little)
      const pulled = new Map();
      holds.forEach((h, i) => {
        if (!h.drawn && !h.goes) return;
        const pull = how === 'regrip' ? REPULL * Math.sin(Math.PI * span(u, turnOf(i))) ** 2 : s * (h.goes ? grip : 1);
        const share = !h.of ? 0.5 : h.part.b === h.of.end || h.part.a === h.of.end || h.part.a === h.of.mid ? 1 : 0.6;
        const key = h.of || 'body';
        const [v, n] = pulled.get(key) || [[0, 0, 0], 0];
        pulled.set(key, [add(v, mul(h.dir, PULL * pull * share)), n + 1]);
      });
      pulled.forEach(([sum, n], of) => {
        const v = mul(sum, 1 / n);
        if (of === 'body') {
          for (let j = 0; j < NJ; j++) put(out, d, j, add(get(out, d, j), v));
          return;
        }
        reach(out, d, of, add(get(out, d, of.end), v), nearOf(d, of, u));
        was[d].set(of, get(out, d, of.mid));
      });
      // the tap
      if (tapper && tapTo) {
        const w = u > 0.45 && u < 0.8 ? Math.sin((2 * Math.PI * (u - 0.45)) / 0.35) ** 2 : 0;
        const tip = sub(get(out, d, tapper.touch), get(out, d, tapper.end));
        reach(out, d, tapper, sub(add(get(A, d, tapper.touch), mul(tapTo, w)), tip), nearOf(d, tapper, u));
        was[d].set(tapper, get(out, d, tapper.mid));
      }
      // his hands and feet stay on what they hold (or, working them, come off and take hold again)
      holds.forEach((h, i) => {
        let target = world(frame(out, d, h.part, h.t, h.ref), h.off);
        if (h.goes) target = lerp(world(frame(out, d, h.part, h.t, h.ref), h.from), target, grip);
        if (how === 'regrip') {
          const lift = Math.sin(Math.PI * span(u, turnOf(i)));
          const surface = frame(out, d, h.part, h.t, h.ref).c;
          target = add(target, mul(unit(sub(target, surface)), REGRIP * lift));
        }
        const tip = sub(get(out, attacker, h.limb.touch), get(out, attacker, h.limb.end));
        reach(out, attacker, h.limb, sub(target, tip), nearOf(attacker, h.limb, u));
        was[attacker].set(h.limb, get(out, attacker, h.limb.mid));
      });
      frames.push(out);
    }
    const fn = sampler(frames);
    fn.holds = holds.length;
    fn.taps = !!tapper;
    fn.tapper = tapper ? d : null;
    byPose.set(key, fn);
    return fn;
  }

  /** the glide worked out at one pace: SAMPLES + 1 poses, in order */
  function steps(base, A, actor, pc, jobs, buf) {
    const pace = pacing(actor, pc);
    const was = new Map(); // per job: its elbow or knee a step ago, and where the move itself had it
    const frames = [];
    for (let k = 0; k <= SAMPLES; k++) {
      const u = k / SAMPLES;
      const p = pace.map((f) => f(u));
      // each player from the natural in-between at his own point on the way
      const out = compose(base, p, buf, new Float32Array(A.length));
      jobs.forEach((job) => {
        const { pl, limb } = job;
        const s = p[pl];
        const o = 1 - pl;
        const mid = get(out, pl, limb.mid);
        const before = was.get(job);
        const carried = before ? lerp(add(before.mid, sub(mid, before.own)), mid, DRAW) : mid;
        const near = lerp(carried, mid, span(u, HOME));
        const here = get(out, pl, limb.touch);
        const tip = sub(here, get(out, pl, limb.end)); // the hand off the wrist (nothing for a foot)
        // where the hand or foot goes; with nothing to hold yet (or any more), where the move has it -
        // the limb still goes on from where it just was, so it eases back instead of snapping
        let target = here;
        if (job.kind === 'held') {
          const t = job.tA + (job.tB - job.tA) * s;
          target = world(frame(out, o, job.part, t, job.ref), lerp(job.offA, job.offB, s));
        } else if (job.kind === 'grab') {
          const w = span(s, REACH);
          if (w > 0) target = lerp(here, world(frame(out, o, job.part, job.tB, job.ref), job.offB), w);
        } else if (job.kind === 'release') {
          // a grip comes off as soon as either of them moves: let go, or stripped by the one acting
          const w = 1 - span(Math.max(p[0], p[1]), [0, LET_GO]);
          if (w > 0) target = lerp(here, world(frame(out, o, job.part, job.tA, job.ref), job.offA), w);
        }
        if (job.kind === 'planted') {
          const q = job.moves ? span(s, STEP) : s;
          let e = lerp(job.ea, job.eb, q);
          if (job.moves) e[1] += LIFT * Math.sin(Math.PI * q);
          // ... planted only while it is within easy reach: further, it goes with the body
          const leg = len(sub(get(out, pl, limb.mid), get(out, pl, limb.root))) + len(sub(get(out, pl, limb.end), get(out, pl, limb.mid)));
          const go = span(len(sub(e, get(out, pl, limb.root))) / leg, EASY);
          const end = get(out, pl, limb.end);
          e = lerp(e, end, go);
          reach(out, pl, limb, e, near, job.tipsA.map((v, i) => lerp(add(e, lerp(v, job.tipsB[i], q)), get(out, pl, limb.tips[i]), go)));
        } else {
          reach(out, pl, limb, sub(target, tip), near);
        }
        was.set(job, { mid: get(out, pl, limb.mid), own: mid });
      });
      frames.push(out);
    }
    return frames;
  }

  window.GMAgency = { path, apply, aimOf, explain, PACES };
})();
