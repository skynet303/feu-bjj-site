/*
 * Estúdio de movimentos - the body keeps its shape. Whatever is done to a pose (a joint dragged or turned, a stage cut
 * out of the timeline, pasted, dragged in, simulated, read from a picture, published and sent back from the planner),
 * each player keeps GrappleMap's body. The user, 2026-10-12, on a stage where her neck had become a long strip and her
 * shoulders were crushed together in the middle of her chest, the jacket's collar left hanging off the neck: "please
 * make sure that the characters can never get disfigured like this". Nothing had stopped it: every tool kept the
 * lengths it was given, the timeline's spline stretched bones between stages, and publish after publish made it
 * worse, since a sequence sent back from the planner starts from the last publish's frames (by the fourth, her
 * shoulders were 30 cm closer and her legs a third shorter).
 * A player is sound when every bone and the torso's own shape are within what GrappleMap's own figures ever do (its
 * ~10,000 poses, measured 2026-10-12): the limbs within a couple of cm of their length, the shoulders up to 10 cm
 * closer together (rolled forward), the spine bent and twisted no further than they ever are, the neck on the
 * shoulders and the head tipped no further off the neck's rest, elbows and knees folding no further than they can
 * (gm-law.js FOLDS). A sound player is never touched, nor one past them by less than shows (SLACK: 1 cm, 3°). One
 * further off is rebuilt from the hips out: each part keeps where it points as far as it can, everything out of
 * bounds comes back in (to the nearest edge), and what hangs off it comes along.
 * Loaded by both pages before planner.js (the planner plays what the Estúdio made through it too: planner.js) and by
 * the recipes (scripts/estudio/autoria/carregar.cjs). Its vector maths is its own, so the planner's page needs nothing
 * of the studio's.
 *   SESQ.check(pose, pl)       -> { ok (within every band), sound (left be), worst: { what, by, unit } }   by: cm out
 *                                 of a bone's band (or the neck below its floor), degrees past a turn
 *   SESQ.sound(pose, players)  -> true when no player needs rebuilding
 *   SESQ.sane(pose, players)   -> the pose with its unsound players rebuilt (a copy, its look kept), or the same pose
 *                                 when nothing was wrong
 *   SESQ.heads(pose)           -> final head carriage for display, including interpolated frames and thumbnails
 *   SESQ.shape(pose, pl)       -> the torso's turns (radians): { spine, twist, neck, head, folds } (for checks)
 *   SESQ.BANDS, SESQ.LIMITS, SESQ.ref()
 */
(() => {
  const M = window.GMM;
  if (!M) return;
  const { J, NJ } = M;
  const SIDES = ['Left', 'Right'];
  const DEG = Math.PI / 180;
  const BOTH = [0, 1];
  // m: joints this close to each other say nothing about which way a line through them points
  const MIN = 0.04;

  // ---------------------------------------------------------------- vectors (its own set: see above)
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const madd = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const perp = (a, u) => madd(a, u, -dot(a, u));
  const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
  /** a unit vector along a, or null when a is too short to point anywhere */
  function unit(a, least = 1e-9) {
    const l = len(a);
    return l > least ? [a[0] / l, a[1] / l, a[2] / l] : null;
  }
  function angle(a, b) {
    const la = len(a);
    const lb = len(b);
    if (la < 1e-9 || lb < 1e-9) return 0;
    return Math.acos(clamp(dot(a, b) / (la * lb), -1, 1));
  }
  /** v turned by ang about the unit axis k */
  function turn(v, k, ang) {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const kv = cross(k, v);
    const kd = dot(k, v) * (1 - c);
    return [v[0] * c + kv[0] * s + k[0] * kd, v[1] * c + kv[1] * s + k[1] * kd, v[2] * c + kv[2] * s + k[2] * kd];
  }
  const get = (p, pl, j) => {
    const i = (pl * NJ + j) * 3;
    return [p[i], p[i + 1], p[i + 2]];
  };
  function set(p, pl, j, v) {
    const i = (pl * NJ + j) * 3;
    p[i] = v[0];
    p[i + 1] = v[1];
    p[i + 2] = v[2];
  }
  const NAMES = Object.keys(J);
  function joints(p, pl) {
    const P = {};
    NAMES.forEach((n) => (P[n] = get(p, pl, J[n])));
    return P;
  }

  // ---------------------------------------------------------------- GrappleMap's body
  // [joint, joint, cm shorter, cm longer]: how far a bone may be off GrappleMap's body. Its own figures keep 99.9% of
  // their bones within these (a shin keyed up to 4 cm short; the shoulders drawn up to 10 cm closer when rolled forward).
  // The struts gm-law.js keeps the torso with are left out, and so are the wrist to the fingertips (a fist shortens it)
  const BANDS = [
    ['LeftHip', 'RightHip', 2, 1.5], ['LeftHip', 'Core', 2.5, 2], ['RightHip', 'Core', 2.5, 2],
    ['Core', 'LeftShoulder', 2.5, 1.5], ['Core', 'RightShoulder', 2.5, 1.5], ['LeftShoulder', 'RightShoulder', 10.5, 2.5],
    ['LeftShoulder', 'Neck', 2, 1.5], ['RightShoulder', 'Neck', 2, 1.5], ['Neck', 'Head', 2, 1.5],
    ...SIDES.flatMap((s) => [
      [`${s}Shoulder`, `${s}Elbow`, 2.5, 1.5], [`${s}Elbow`, `${s}Wrist`, 3, 2.5],
      [`${s}Wrist`, `${s}Hand`, 1.5, 1.5], [`${s}Hand`, `${s}Fingers`, 1.5, 1.5],
      [`${s}Hip`, `${s}Knee`, 2.5, 2], [`${s}Knee`, `${s}Ankle`, 4, 2],
      [`${s}Ankle`, `${s}Heel`, 2, 1.5], [`${s}Ankle`, `${s}Toe`, 2, 1.5], [`${s}Heel`, `${s}Toe`, 2.5, 1.5],
    ]),
  ];
  const BAND_AT = new Map(BANDS.map(([a, b], i) => [`${a}|${b}`, i]));
  // GrappleMap's standing body (m), should its standing position be missing ('em-pe', both players averaged)
  const FALLBACK = {
    'LeftHip|RightHip': 0.231, 'LeftHip|Core': 0.270, 'RightHip|Core': 0.271, 'Core|LeftShoulder': 0.370, 'Core|RightShoulder': 0.370,
    'LeftShoulder|RightShoulder': 0.334, 'LeftShoulder|Neck': 0.177, 'RightShoulder|Neck': 0.176, 'Neck|Head': 0.166,
    'LeftShoulder|LeftElbow': 0.290, 'RightShoulder|RightElbow': 0.292, 'LeftElbow|LeftWrist': 0.263, 'RightElbow|RightWrist': 0.268,
    'LeftWrist|LeftHand': 0.082, 'RightWrist|RightHand': 0.078, 'LeftHand|LeftFingers': 0.081, 'RightHand|RightFingers': 0.080,
    'LeftHip|LeftKnee': 0.432, 'RightHip|RightKnee': 0.432, 'LeftKnee|LeftAnkle': 0.433, 'RightKnee|RightAnkle': 0.429,
    'LeftAnkle|LeftHeel': 0.090, 'RightAnkle|RightHeel': 0.091, 'LeftAnkle|LeftToe': 0.180, 'RightAnkle|RightToe': 0.179,
    'LeftHeel|LeftToe': 0.227, 'RightHeel|RightToe': 0.229,
  };
  let REF = null;
  let STANDING = null;
  /** each band's length on GrappleMap's body (m): its standing position, both players averaged */
  function ref() {
    if (REF) return REF;
    const G = window.GM;
    const pos = G && G.positions && G.positions['em-pe'];
    STANDING = pos && M.decode ? M.decode(pos.pos) : null;
    REF = BANDS.map(([a, b]) => {
      if (!STANDING) return FALLBACK[`${a}|${b}`];
      const l = (pl) => len(sub(get(STANDING, pl, J[a]), get(STANDING, pl, J[b])));
      return (l(0) + l(1)) / 2;
    });
    return REF;
  }

  // how far the torso and the limbs turn at most (radians). GrappleMap's own figures, at most: the spine 101°, the
  // shoulders' line 115° round off the hips', the head 90° off the neck's rest. The neck sits only a few cm off the
  // shoulder line, so which way round it leans says little (GrappleMap's go every way); what shows is a neck sunk
  // into the chest, and GrappleMap's never sit more than NECK_LOW below the shoulders' line
  const LIMITS = {
    spine: 105 * DEG, // the chest's up off the pelvis' up
    twist: 120 * DEG, // the shoulders' line turned off the hips' about the spine
    neckLow: -0.045, // m: the base of the neck below the shoulders' line, along the chest's up
    head: 95 * DEG, // the head off the neck's rest
    fold: { arm: 15 * DEG, leg: 14 * DEG }, // the least angle left at an elbow, a knee (gm-law.js FOLDS)
  };
  // the neck's rest in the chest's frame (gi-rig.js NECK_REST: up, leaning forward of the spine)
  const NECK_REST = { up: 0.91, fwd: 0.4 };
  // the least the neck stands off the shoulder line (m): sitting on it, it would point nowhere
  const RHO_MIN = 0.02;
  // m: a rebuilt bone stops this far inside its band, so a pose stored in single precision still reads as sound; and
  // what the check lets pass beyond a band (single precision's own noise)
  const INSIDE = 0.0005;
  const NOISE = 0.0001;
  // how far past its bands a player may be before it is rebuilt (then wholly into them): nothing that shows, and a
  // published finish 5 mm off at the hip, made sound, came out of the laws with a pop 2 cm bigger (they take another
  // way round for a few mm) - SLACK.m past a band, SLACK.rad past a turn
  const SLACK = { m: 0.01, rad: 3 * DEG };

  // ---------------------------------------------------------------- the torso's frames
  /**
   * The pelvis (across the hips, up to Core) and the chest (across the shoulders, up from Core), as the studio takes
   * them (SB.frames, ST.parts): o, x (his right), y (up), f (forwards). An axis whose joints sit on top of each other
   * takes the next best: the hips' line the shoulders' (then the knees'), the shoulders' line the hips'; the pelvis'
   * up the line to the chest, the neck or the head; the chest's up the line from Core to the neck, the head, or the
   * pelvis' up
   */
  function frames(P) {
    const hip = mid(P.LeftHip, P.RightHip);
    const chest = mid(P.LeftShoulder, P.RightShoulder);
    const across = (a, b) => unit(sub(b, a), MIN);
    const upOf = (x, ...from) => {
      for (const v of from) {
        const u = v && unit(perp(v, x), MIN);
        if (u) return u;
      }
      return unit(perp([0, 1, 0], x)) || unit(perp([0, 0, 1], x));
    };
    const px = across(P.LeftHip, P.RightHip) || across(P.LeftShoulder, P.RightShoulder) || across(P.LeftKnee, P.RightKnee) || [1, 0, 0];
    const py = upOf(px, sub(P.Core, hip), sub(chest, hip), sub(P.Neck, hip), sub(P.Head, hip));
    const cx0 = across(P.LeftShoulder, P.RightShoulder) || px;
    const cy = upOf(cx0, sub(chest, P.Core), sub(P.Neck, P.Core), sub(P.Head, P.Core), py);
    const cx = unit(perp(cx0, cy)) || px;
    return {
      pelvis: { o: hip, x: px, y: py, f: cross(py, px) },
      chest: { o: chest, x: cx, y: cy, f: cross(cy, cx) },
    };
  }
  /** a vector as seen from one frame, set in another (it turns with the part it hangs off) */
  const carry = (v, from, to) => {
    const a = dot(v, from.x);
    const b = dot(v, from.y);
    const c = dot(v, from.f);
    return [to.x[0] * a + to.y[0] * b + to.f[0] * c, to.x[1] * a + to.y[1] * b + to.f[1] * c, to.x[2] * a + to.y[2] * b + to.f[2] * c];
  };
  /** how far the shoulders' line is turned off the hips' about the spine (+ towards his left, as y turns x) */
  function twistOf(Pf, Cf) {
    const bend = angle(Cf.y, Pf.y);
    const k = unit(cross(Pf.y, Cf.y));
    const xs = k ? turn(Pf.x, k, bend) : Pf.x;
    return Math.atan2(dot(cross(xs, Cf.x), Cf.y), dot(xs, Cf.x));
  }
  const neckRest = (Cf) => unit(add(scale(Cf.y, NECK_REST.up), scale(Cf.f, NECK_REST.fwd)));
  /** the neck's lean round the shoulder line, from the chest's up (+ forwards); null on the line */
  function leanOf(P, Cf) {
    const v = perp(sub(P.Neck, Cf.o), Cf.x);
    return len(v) > 1e-6 ? Math.atan2(dot(v, Cf.f), dot(v, Cf.y)) : null;
  }
  /** how high the base of the neck stands over the shoulders' line, along the chest's up (m; below it: < 0) */
  const neckHeight = (P, Cf) => dot(sub(P.Neck, Cf.o), Cf.y);

  // ---------------------------------------------------------------- is it sound?
  /** the torso's turns and the limbs' folds (radians), and how high the neck stands over the shoulders (m) */
  function shapeOf(P, F = frames(P)) {
    const fold = (r, m, e) => angle(sub(P[m], P[r]), sub(P[e], P[m]));
    const folds = {};
    SIDES.forEach((s) => {
      folds[`${s}Arm`] = fold(`${s}Shoulder`, `${s}Elbow`, `${s}Wrist`);
      folds[`${s}Leg`] = fold(`${s}Hip`, `${s}Knee`, `${s}Ankle`);
    });
    return {
      spine: angle(F.chest.y, F.pelvis.y),
      twist: twistOf(F.pelvis, F.chest),
      neck: neckHeight(P, F.chest),
      head: angle(sub(P.Head, P.Neck), neckRest(F.chest)),
      folds,
    };
  }
  const finite = (p, pl) => {
    for (let k = pl * NJ * 3; k < (pl + 1) * NJ * 3; k++) if (!Number.isFinite(p[k])) return false;
    return true;
  };
  /**
   * The worst way player pl is past a sound body ({ what, by, unit }), or null: beyond its bands by more than slack
   * (m for a bone or the neck, radians for a turn); quick: the first one found
   */
  function fault(p, pl, { quick = false, slack = null } = {}) {
    if (!finite(p, pl)) return { what: 'not a number', by: Infinity, unit: '' };
    const R = ref();
    const sm = slack ? slack.m : NOISE;
    const sr = slack ? slack.rad : 1e-4;
    let worst = null;
    const note = (what, by, u) => {
      if (!worst || by > worst.by) worst = { what, by, unit: u };
      return quick;
    };
    for (let i = 0; i < BANDS.length; i++) {
      const [a, b, lo, hi] = BANDS[i];
      const l = len(sub(get(p, pl, J[a]), get(p, pl, J[b])));
      const out = l < R[i] - lo / 100 ? R[i] - lo / 100 - l : l > R[i] + hi / 100 ? l - R[i] - hi / 100 : 0;
      if (out > sm && note(`${a}-${b}`, out * 100, 'cm')) return worst;
    }
    const s = shapeOf(joints(p, pl));
    const past = (what, v, lim) => v > lim + sr && note(what, (v - lim) / DEG, '°');
    if (past('spine', s.spine, LIMITS.spine)) return worst;
    if (past('twist', Math.abs(s.twist), LIMITS.twist)) return worst;
    if (s.neck < LIMITS.neckLow - sm && note('neck sunk', (LIMITS.neckLow - s.neck) * 100, 'cm')) return worst;
    if (past('head', s.head, LIMITS.head)) return worst;
    for (const [k, v] of Object.entries(s.folds)) {
      if (past(`${k} folded`, v, Math.PI - LIMITS.fold[k.endsWith('Arm') ? 'arm' : 'leg'])) return worst;
    }
    return worst;
  }
  /** ok: within every band and limit; sound: near enough that the law leaves it be */
  function check(p, pl) {
    const worst = fault(p, pl);
    return { ok: !worst, sound: !fault(p, pl, { quick: true, slack: SLACK }), worst };
  }
  const sound = (p, players = BOTH) => !!p && players.every((pl) => !fault(p, pl, { quick: true, slack: SLACK }));

  // ---------------------------------------------------------------- making it sound
  /** where the third corner of a triangle sits: sides w (along x, centred), a (from its left end), b (from its right end) */
  function corner(w, a, b) {
    const x = (a * a - b * b) / (2 * w);
    return [x, Math.sqrt(Math.max(1e-6, a * a - (x + w / 2) ** 2))];
  }

  /** player pl of pose p rebuilt into out, from the hips out */
  function rebuild(p, pl, out) {
    const R = ref();
    if (!finite(p, pl)) {
      // nothing to go by: GrappleMap's standing body, where the rest of the pose is (or at the middle of the mat)
      let c = [0, 0, 0];
      let n = 0;
      for (let j = 0; j < NJ; j++) {
        const v = get(p, pl, j);
        if (v.every(Number.isFinite)) {
          c = add(c, v);
          n++;
        }
      }
      if (STANDING) {
        const hip = mid(get(STANDING, 0, J.LeftHip), get(STANDING, 0, J.RightHip));
        const to = n ? scale(c, 1 / n) : [hip[0], 0, hip[2]];
        for (let j = 0; j < NJ; j++) set(out, pl, j, add(sub(get(STANDING, 0, j), [hip[0], 0, hip[2]]), [to[0], 0, to[2]]));
      }
      return;
    }
    const P = joints(p, pl);
    const F = frames(P);
    const N = {};
    // a bone's band (m), and its length as it is brought into it (a bone with no length: GrappleMap's)
    const band = (a, b) => {
      const i = BAND_AT.get(`${a}|${b}`);
      const [, , lo, hi] = BANDS[i];
      return [R[i] - lo / 100 + INSIDE, R[i] + hi / 100 - INSIDE, R[i]];
    };
    const L = (a, b) => {
      const [lo, hi, r] = band(a, b);
      const l = len(sub(P[a], P[b]));
      return l < 1e-4 ? r : clamp(l, lo, hi);
    };

    // the pelvis: the hips' middle stays, the hips' line and the pelvis' up as they were
    const Pf = F.pelvis;
    const w = L('LeftHip', 'RightHip');
    const [kx, ky] = corner(w, L('LeftHip', 'Core'), L('RightHip', 'Core'));
    N.LeftHip = madd(Pf.o, Pf.x, -w / 2);
    N.RightHip = madd(Pf.o, Pf.x, w / 2);
    N.Core = add(Pf.o, add(scale(Pf.x, kx), scale(Pf.y, ky)));

    // the chest on Core: bent and twisted no further than a spine goes, the shoulders their width apart
    let cy = F.chest.y;
    let cx = F.chest.x;
    const bend = angle(cy, Pf.y);
    if (bend > LIMITS.spine) {
      const k = unit(cross(Pf.y, cy)) || Pf.x;
      cy = turn(cy, k, LIMITS.spine - bend);
      cx = turn(cx, k, LIMITS.spine - bend);
    }
    cx = unit(perp(cx, cy)) || unit(perp(Pf.x, cy)) || Pf.x;
    const tw = twistOf(Pf, { x: cx, y: cy });
    if (Math.abs(tw) > LIMITS.twist) cx = turn(cx, cy, Math.sign(tw) * LIMITS.twist - tw);
    const Cf = { x: cx, y: cy, f: cross(cy, cx) };
    const s = L('LeftShoulder', 'RightShoulder');
    const c1 = L('Core', 'LeftShoulder');
    const c2 = L('Core', 'RightShoulder');
    const d = (c2 * c2 - c1 * c1) / (2 * s);
    const h = Math.sqrt(Math.max(1e-6, c1 * c1 - (d - s / 2) ** 2));
    N.LeftShoulder = add(N.Core, add(scale(cy, h), scale(cx, d - s / 2)));
    N.RightShoulder = add(N.Core, add(scale(cy, h), scale(cx, d + s / 2)));
    Cf.o = mid(N.LeftShoulder, N.RightShoulder);

    // the neck on the shoulders: on the circle round their line its distance from each puts it on (where the
    // shoulders are too far apart for that, as near as both bands let it), leaning round the line as it did against
    // the chest, and sunk no lower than a neck sits
    const n1 = L('LeftShoulder', 'Neck');
    const n2 = L('RightShoulder', 'Neck');
    const [lo1, hi1] = band('LeftShoulder', 'Neck');
    const [lo2, hi2] = band('RightShoulder', 'Neck');
    let t = (n1 * n1 - n2 * n2 + s * s) / (2 * s);
    const rho = Math.sqrt(Math.max(RHO_MIN * RHO_MIN, n1 * n1 - t * t));
    const root = (x) => Math.sqrt(Math.max(0, x * x - rho * rho));
    const tLo = Math.max(root(lo1), s - root(hi2));
    const tHi = Math.min(root(hi1), s - root(lo2));
    t = tLo <= tHi ? clamp(t, tLo, tHi) : s / 2;
    const lean = leanOf(P, F.chest);
    const sinks = rho > -LIMITS.neckLow ? Math.acos(LIMITS.neckLow / rho) : Math.PI;
    const a = clamp(lean === null ? Math.atan2(NECK_REST.fwd, NECK_REST.up) : lean, -sinks, sinks);
    N.Neck = add(madd(N.LeftShoulder, cx, t), scale(add(scale(cy, Math.cos(a)), scale(Cf.f, Math.sin(a))), rho));

    // the head on the neck, pointing as it did against the chest, tipped no further than a neck lets it
    const rest = neckRest(Cf);
    let dh = unit(carry(sub(P.Head, P.Neck), F.chest, Cf)) || rest;
    const off = angle(dh, rest);
    if (off > LIMITS.head) dh = turn(rest, unit(cross(rest, dh)) || cx, LIMITS.head);
    N.Head = madd(N.Neck, dh, L('Neck', 'Head'));

    // the limbs, each bone pointing as it did against the part it hangs off (arms the chest, legs the pelvis), at a
    // sound length; an elbow or knee folded too far opens, what hangs off it coming along
    const limb = (S, names, from, to, fold) => {
      const dirs = [];
      for (let k = 1; k < names.length; k++) {
        const v = carry(sub(P[S + names[k]], P[S + names[k - 1]]), from, to);
        dirs.push(unit(v) || (k === 1 ? scale(to.y, -1) : dirs[k - 2]));
      }
      const folded = angle(dirs[0], dirs[1]);
      if (folded > Math.PI - fold) {
        const k = unit(cross(dirs[0], dirs[1])) || unit(cross(dirs[0], to.x)) || to.f;
        for (let j = 1; j < dirs.length; j++) dirs[j] = turn(dirs[j], k, Math.PI - fold - folded);
      }
      return dirs;
    };
    SIDES.forEach((S) => {
      const arm = limb(S, ['Shoulder', 'Elbow', 'Wrist', 'Hand', 'Fingers'], F.chest, Cf, LIMITS.fold.arm);
      ['Elbow', 'Wrist', 'Hand', 'Fingers'].forEach((n, k) => {
        const from = k ? `${S}${['Elbow', 'Wrist', 'Hand'][k - 1]}` : `${S}Shoulder`;
        N[S + n] = madd(N[from], arm[k], L(from, S + n));
      });
      // the leg to the ankle, then the foot: the heel off the ankle, the toes in the plane the heel and toes make with
      // it (a triangle of its own), all three turned with the shin when the knee opens
      const leg = limb(S, ['Hip', 'Knee', 'Ankle', 'Heel', 'Toe'], Pf, Pf, LIMITS.fold.leg);
      N[`${S}Knee`] = madd(N[`${S}Hip`], leg[0], L(`${S}Hip`, `${S}Knee`));
      N[`${S}Ankle`] = madd(N[`${S}Knee`], leg[1], L(`${S}Knee`, `${S}Ankle`));
      const ah = L(`${S}Ankle`, `${S}Heel`);
      const at = L(`${S}Ankle`, `${S}Toe`);
      const ht = L(`${S}Heel`, `${S}Toe`);
      const e1 = leg[2];
      const e2 = unit(perp(leg[3], e1)) || Pf.f;
      const along = (at * at - ht * ht + ah * ah) / (2 * ah);
      N[`${S}Heel`] = madd(N[`${S}Ankle`], e1, ah);
      N[`${S}Toe`] = add(N[`${S}Ankle`], add(scale(e1, along), scale(e2, Math.sqrt(Math.max(0, at * at - along * along)))));
    });
    NAMES.forEach((n) => set(out, pl, J[n], N[n]));
  }

  /** the pose with every unsound player rebuilt: a copy (its look kept), or the same pose when all were sound */
  function sane(pose, players = BOTH) {
    if (!pose || pose.length < 2 * NJ * 3) return pose;
    let out = null;
    players.forEach((pl) => {
      if (!fault(pose, pl, { quick: true, slack: SLACK })) return;
      if (!out) {
        out = Float32Array.from(pose);
        if (pose.look) out.look = Array.isArray(pose.look) ? pose.look.slice() : pose.look;
      }
      rebuild(pose, pl, out);
    });
    return out || pose;
  }

  // The import envelope (95°) is not a sensible rendering limit. Apply a
  // tighter cone relative to the shoulders after motion, including blends
  // and glides, without modifying a cached source pose.
  const MAX_BEND = 55 * DEG;
  function carryHead(pose, pl, neck, origin, length, rest, next) {
    const floor = Math.min(0.11, origin[1]);
    const clear = window.GMLaw?.headClearance;
    let head = madd(neck, next, length);
    // Project back onto the neck sphere after clearing the mat and nearby
    // limbs. Allow a little of the original lean, never the original fold.
    for (let i = 0; i < 6; i++) {
      // More than two limb projections can chase a wrist from side to
      // side. A head resting on the mat may still need floor-only passes.
      const goal = clear && i < 2 ? clear(pose, pl, origin, head) : head.slice();
      goal[1] = Math.max(floor, goal[1]);
      if (len(sub(goal, head)) < 1e-6) break;
      const dir = unit(sub(goal, neck)) || next;
      const axis = unit(cross(rest, dir));
      const bounded = axis && angle(rest, dir) > MAX_BEND ? turn(rest, axis, MAX_BEND) : dir;
      head = madd(neck, bounded, length);
    }
    // At full inversion the neck base itself sometimes needs to lift a
    // little. Lift the pair together, rather than stretching the neck.
    if (head[1] < floor) {
      neck[1] += floor - head[1];
      head[1] = floor;
    }
    return head;
  }
  function boundHeads(pose, source = null) {
    let out = null;
    for (const pl of BOTH) {
      const neck = get(pose, pl, J.Neck);
      const origin = get(pose, pl, J.Head);
      const original = sub(origin, neck);
      const length = len(original);
      const left = get(pose, pl, J.LeftShoulder), right = get(pose, pl, J.RightShoulder);
      const x = unit(sub(right, left));
      const y = x && unit(perp(sub(mid(left, right), get(pose, pl, J.Core)), x));
      if (!y || !length) continue;
      const rest = neckRest({ y, f: cross(y, x) });
      const dir = scale(original, 1 / length);
      const off = angle(rest, dir);
      if (!source && off <= 36 * DEG) continue;
      const tangent = unit(perp(dir, rest)) || x;
      const side = dot(tangent, x);
      const pitch = dot(tangent, cross(rest, x)) > 0 ? 45 : 55;
      const limit = source ? MAX_BEND : DEG / Math.sqrt(side ** 2 / 36 ** 2 + (1 - side ** 2) / pitch ** 2);
      if (!source && off <= limit) continue;
      const next = off <= limit ? dir : add(scale(rest, Math.cos(limit)), scale(tangent, Math.sin(limit)));
      if (!out) out = pose.slice();
      const size = source ? len(sub(get(source, pl, J.Head), get(source, pl, J.Neck))) : length;
      const head = carryHead(out, pl, neck, origin, size, rest, next);
      set(out, pl, J.Neck, neck);
      set(out, pl, J.Head, head);
    }
    return out || pose;
  }

  function heads(pose) {
    let out = boundHeads(pose);
    if (out === pose) return pose;
    const law = window.GMLaw;
    if (law) {
      // A trapped head can run out of room even at the edge of the cone.
      // Only if this correction creates pressure, let the obstructing body
      // give way. Blend the response in rather than snapping at contact.
      const before = law.measure(pose);
      for (let pass = 0; pass < 2; pass++) {
        const after = law.measure(out);
        const extra = Math.max(after.core - before.core, after.overlap - Math.max(0.025, before.overlap));
        if (extra < 0.0001) break;
        const w = Math.min(1, extra / 0.012);
        const settled = law.rest(out);
        const adjusted = out.map((v, i) => v + (settled[i] - v) * w);
        // Don't reapply the preferred lean against the same arm. Keep the
        // settled direction up to the hard limit and restore the bone length.
        out = boundHeads(adjusted, pose);
      }
    }
    for (const key of ['look', 'viewYaw', 'viewMix', 'lapel']) if (pose[key] != null) out[key] = pose[key];
    return out;
  }

  window.SESQ = {
    check,
    sound,
    sane,
    heads,
    shape: (p, pl) => shapeOf(joints(p, pl)),
    BANDS,
    LIMITS,
    ref,
  };
})();
