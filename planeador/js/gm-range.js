/*
 * Planeador - range of motion: how a shoulder turns the arm.
 * GrappleMap stores joint positions only, so nothing in it stops an elbow from sitting where no
 * shoulder could put it on the way through a move - an arm turned in so far that the elbow points up
 * and back while the hand reaches down (a chicken wing) - or an arm from swapping the way it bends as
 * it goes through straight: bent one way, straightened, bent the other, which a real shoulder could
 * only do by turning the whole arm over (the skin shows it as the arm and the hand spinning round).
 * How far an arm is turned shows in the way its forearm folds round the upper arm, measured from the
 * way it folds for an arm pointing the same way with the shoulder not turned: the arm held out to
 * the side with the forearm folding forward, swung the shortest way round onto where the upper arm
 * points (+ turned out, the forearm folding up from there; - turned in, folding down).
 * The law, over a whole move, arm by arm:
 *   - the shoulder turns the arm as the move has it wherever that can be told and is comfortable
 *     (EASY_IN .. EASY_OUT, or as far as the move starts or ends with it turned: a kimura's cranked
 *     arm, a finished americana - the positions themselves stay as GrappleMap has them)
 *   - in between - where the move has it turned past that, or the arm straight or folded hand to
 *     shoulder so that its turn can't be told - the turn eases across from the last moment it could
 *     be told to the next: a hand reaching for a wrist goes with the elbow out and down, not winged
 *     up and back, and an arm straightened and bent again bends on the way it did. It turns across
 *     mostly while the arm is near straight (NEAR): a turn carries the elbow round as far as its
 *     circle is wide, so there it costs next to nothing
 *   - it turns no faster than TURN_SPEED
 * The turn is put on the arm by swinging the elbow round the line from the shoulder to the wrist:
 * both bones keep their length and the hand stays where the move puts it. The swing carries on from
 * moment to moment (half a turn off the move's own, the elbow keeps going round the way it was, not
 * back), all timed as the app plays the move (the clock given to GMRange.limits). It fades out where
 * it would carry the upper arm round instead of turning it (an arm folded tight) or the turn is
 * unclear (an upper arm pointing across into the chest), and stays out where holding the turn would
 * have the elbow chase round its circle faster than FAST (the move's arm whips round: it plays as
 * the move has it). It is let in whole or not at all, in between only as it comes and goes - no
 * faster than SPEED (the elbow's own speed), never for a moment only, and from or towards whichever
 * whole turn round carries the elbow least far, so letting it come or go never winds the elbow round
 * its circle. It leaves an arm alone whose range in the move reaches half a turn round (no telling
 * which way is back).
 *   GMRange.limits(path, clock)      a move's corrections, from its path ((u, out) -> pose, u in
 *                                    [0, 1]) and its clock (u -> seconds into it, rising)
 *   GMRange.arms(pose, lims, u)      the pose (Float32Array / Float64Array, world, both players) at
 *                                    u on that move with every elbow swung as laid out, in place;
 *                                    returns it
 *   GMRange.turn(pose, pl, side)     how far that shoulder is turned (rad, + out / - in), or null
 */
(() => {
  const { J, NJ } = window.GMM;
  const SIDES = ['Left', 'Right'];
  const DEG = Math.PI / 180;
  const EASY_IN = -50 * DEG;
  const EASY_OUT = 100 * DEG;
  // a move's range reaching this far round, either way: the arm is left as it is
  const HALF = 150 * DEG;
  // how fast a shoulder turns the arm (rad/s: a scramble turns it fast, and where the move has it
  // turning the course follows; this slows a turn eased across a moment it can't be told, as the
  // skin does an elbow's axis: GiLimits STEADY), and the elbow is carried off the move's own as the
  // correction comes and goes (m/s)
  const TURN_SPEED = 720 * DEG;
  const SPEED = 0.5;
  // an elbow's circle this small (m) is as good as none to turn an arm across
  const NEAR = 0.02;
  // a swing is let in from where a step asks for ASK[1] of it, and out again under ASK[0]
  const ASK = [0.4, 0.6];
  // where the whole swing would have the elbow chase round its circle this much faster than the
  // move's own elbow goes (m/s: from FAST[0], not at all from FAST[1]) it isn't asked for: the
  // move's own arm plays meanwhile
  const FAST = [1, 2];
  // the swing eases in and out over this long (s) at the two ends of a move
  const ENDS = 0.15;
  // a swing let in for less than twice this long (s) is not worth the elbow going out and back
  const HOLD = 0.2;
  // damped steps of the swing towards a turn: how many, how far each at most, the damping (in turn
  // per swing: where the swing turns the shoulder less than about this, it steps less)
  const STEPS = 8;
  const MAX_STEP = 25 * DEG;
  const DAMP = 0.3;
  // the swing that measures how the turn follows it
  const NUDGE = 2 * DEG;
  // bend (rad between upper arm and forearm) from which the arm's turn can be told, fully from SURE[1]
  // (straighter, the swing still holds it: on a circle that small it moves the elbow next to nothing)
  const SURE = [8 * DEG, 16 * DEG];
  // folded tight (bend from FOLD[0] to FOLD[1]) the hand nears the shoulder: the turn rests on the
  // little of the forearm off the line of the upper arm, and the swing only moves the elbow about
  const FOLD = [125 * DEG, 150 * DEG];
  // upper arm pointing into the chest (along -out): the turn is unclear from MEDIAL[1], gone at MEDIAL[0]
  const MEDIAL = [-0.85, -0.6];
  // how much turn a little swing gives (1: as much): it counts from FOLLOW[0], fully from FOLLOW[1],
  // and no longer from STEEP[0] to STEEP[1] (next to where the measure folds over itself)
  const FOLLOW = [0.35, 0.7];
  const STEEP = [2.5, 4];
  // steps a move is looked over in: so many a second, and at least
  const RATE = 40;
  const MIN_STEPS = 24;

  const smooth = (a, b, v) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // shared scratch: the chest's frame (out to each side, forward, up)
  const FR = new Float64Array(9);
  /** the chest frame of player pl: FR = across (left -> right), up, forward; false if degenerate */
  function chest(p, pl) {
    const ls = (pl * NJ + J.LeftShoulder) * 3;
    const rs = (pl * NJ + J.RightShoulder) * 3;
    const c = (pl * NJ + J.Core) * 3;
    let ax = p[rs] - p[ls];
    let ay = p[rs + 1] - p[ls + 1];
    let az = p[rs + 2] - p[ls + 2];
    const al = Math.hypot(ax, ay, az);
    if (al < 1e-6) return false;
    ax /= al;
    ay /= al;
    az /= al;
    let ux = (p[ls] + p[rs]) / 2 - p[c];
    let uy = (p[ls + 1] + p[rs + 1]) / 2 - p[c + 1];
    let uz = (p[ls + 2] + p[rs + 2]) / 2 - p[c + 2];
    const d = ux * ax + uy * ay + uz * az;
    ux -= ax * d;
    uy -= ay * d;
    uz -= az * d;
    const ul = Math.hypot(ux, uy, uz);
    if (ul < 1e-6) return false;
    ux /= ul;
    uy /= ul;
    uz /= ul;
    // forward = up x across (GrappleMap's players face this way: feet and knees point along it)
    FR[0] = ax;
    FR[1] = ay;
    FR[2] = az;
    FR[3] = ux;
    FR[4] = uy;
    FR[5] = uz;
    FR[6] = uy * az - uz * ay;
    FR[7] = uz * ax - ux * az;
    FR[8] = ux * ay - uy * ax;
    return true;
  }

  /**
   * how far a shoulder is turned with the elbow at (ex, ey, ez): S shoulder, W wrist (xyz arrays),
   * side sign (+1 right, -1 left) and FR the chest frame. Returns the turn (rad), or NaN when the
   * arm is straight; MED gets how clear it is (1, fading to 0 as the upper arm points into the chest)
   */
  let MED = 1;
  function turnAt(S, W, sg, ex, ey, ez) {
    // the upper arm (h) and the forearm square to it (the way it folds)
    let hx = ex - S[0];
    let hy = ey - S[1];
    let hz = ez - S[2];
    const hl = Math.hypot(hx, hy, hz);
    if (hl < 1e-6) return NaN;
    hx /= hl;
    hy /= hl;
    hz /= hl;
    const fx = W[0] - ex;
    const fy = W[1] - ey;
    const fz = W[2] - ez;
    const fd = fx * hx + fy * hy + fz * hz;
    const px = fx - hx * fd;
    const py = fy - hy * fd;
    const pz = fz - hz * fd;
    if (Math.hypot(px, py, pz) < 1e-4) return NaN;
    // out to this side
    const lx = FR[0] * sg;
    const ly = FR[1] * sg;
    const lz = FR[2] * sg;
    const c = lx * hx + ly * hy + lz * hz;
    MED = smooth(MEDIAL[0], MEDIAL[1], c);
    // the shortest swing from out-to-the-side onto h, applied to forward and up (Rodrigues)
    let kx = ly * hz - lz * hy;
    let ky = lz * hx - lx * hz;
    let kz = lx * hy - ly * hx;
    const s = Math.hypot(kx, ky, kz);
    let Fx = FR[6];
    let Fy = FR[7];
    let Fz = FR[8];
    let Ux = FR[3];
    let Uy = FR[4];
    let Uz = FR[5];
    if (s > 1e-9) {
      kx /= s;
      ky /= s;
      kz /= s;
      const cs = c;
      const sn = s;
      const rot = (vx, vy, vz) => {
        const kd = kx * vx + ky * vy + kz * vz;
        return [
          vx * cs + (ky * vz - kz * vy) * sn + kx * kd * (1 - cs),
          vy * cs + (kz * vx - kx * vz) * sn + ky * kd * (1 - cs),
          vz * cs + (kx * vy - ky * vx) * sn + kz * kd * (1 - cs),
        ];
      };
      [Fx, Fy, Fz] = rot(Fx, Fy, Fz);
      [Ux, Uy, Uz] = rot(Ux, Uy, Uz);
    } else if (c < 0) {
      MED = 0;
      return NaN;
    }
    return Math.atan2(px * Ux + py * Uy + pz * Uz, px * Fx + py * Fy + pz * Fz);
  }

  // the arm being looked at (circle, look): shoulder, wrist, side sign, the elbow's index and its
  // circle round the shoulder-wrist line (centre C, radius R, E1 towards the elbow, E2 square to
  // it); BEND its bend, T0 its turn, TOLD how surely that can be told (0 .. 1), W0 how far the
  // swing may hold it to a turn (0 .. 1)
  const S = [0, 0, 0];
  const W = [0, 0, 0];
  const C = [0, 0, 0];
  const E1 = [0, 0, 0];
  const E2 = [0, 0, 0];
  let SG = 1;
  let IE = 0;
  let R = 0;
  let BEND = 0;
  let T0 = 0;
  let TOLD = 0;
  let W0 = 0;

  /** the elbow's circle for arm s of player pl: false if there is none (arm straight or folded flat) */
  function circle(p, pl, s) {
    const off = pl * NJ;
    const side = SIDES[s];
    const is = (off + J[`${side}Shoulder`]) * 3;
    IE = (off + J[`${side}Elbow`]) * 3;
    const iw = (off + J[`${side}Wrist`]) * 3;
    for (let k = 0; k < 3; k++) {
      S[k] = p[is + k];
      W[k] = p[iw + k];
    }
    SG = s ? 1 : -1;
    let ax = W[0] - S[0];
    let ay = W[1] - S[1];
    let az = W[2] - S[2];
    const D = Math.hypot(ax, ay, az);
    if (D < 1e-3) return false;
    ax /= D;
    ay /= D;
    az /= D;
    const vx = p[IE] - S[0];
    const vy = p[IE + 1] - S[1];
    const vz = p[IE + 2] - S[2];
    const ul = Math.hypot(vx, vy, vz);
    const fx = W[0] - p[IE];
    const fy = W[1] - p[IE + 1];
    const fz = W[2] - p[IE + 2];
    const fl = Math.hypot(fx, fy, fz);
    if (ul < 1e-6 || fl < 1e-6) return false;
    BEND = Math.acos(Math.max(-1, Math.min(1, (vx * fx + vy * fy + vz * fz) / (ul * fl))));
    const t = vx * ax + vy * ay + vz * az;
    E1[0] = vx - ax * t;
    E1[1] = vy - ay * t;
    E1[2] = vz - az * t;
    R = Math.hypot(E1[0], E1[1], E1[2]);
    if (R < 1e-4) return false;
    E1[0] /= R;
    E1[1] /= R;
    E1[2] /= R;
    E2[0] = ay * E1[2] - az * E1[1];
    E2[1] = az * E1[0] - ax * E1[2];
    E2[2] = ax * E1[1] - ay * E1[0];
    C[0] = S[0] + ax * t;
    C[1] = S[1] + ay * t;
    C[2] = S[2] + az * t;
    return true;
  }

  /** the turn with the elbow swung psi round its circle (MED: how clear) */
  function at(psi) {
    const c = Math.cos(psi) * R;
    const sn = Math.sin(psi) * R;
    return turnAt(S, W, SG, C[0] + E1[0] * c + E2[0] * sn, C[1] + E1[1] * c + E2[1] * sn, C[2] + E1[2] * c + E2[2] * sn);
  }
  /** how much the turn follows a little swing from psi (0 where unclear) */
  function rate(psi) {
    const d = wrap(at(psi + NUDGE) - at(psi - NUDGE)) / (2 * NUDGE);
    return d === d ? d : 0;
  }

  /** look at arm s of player pl (chest(p, pl) first): false if it shows no turn, else T0, TOLD, W0 */
  function look(p, pl, s) {
    if (!circle(p, pl, s)) return false;
    T0 = at(0);
    if (T0 !== T0) return false;
    const clear = MED;
    const follow = Math.abs(rate(0));
    // the measure holds (not folded tight, not into the chest, not next to where it folds over);
    // the swing turns the arm well enough to put a turn on (FOLLOW: else it would carry the elbow
    // round a long way for a little turn)
    const sound = (1 - smooth(FOLD[0], FOLD[1], BEND)) * clear * (1 - smooth(STEEP[0], STEEP[1], follow));
    TOLD = smooth(SURE[0], SURE[1], BEND) * sound;
    W0 = sound * smooth(FOLLOW[0], FOLLOW[1], follow);
    return true;
  }

  /**
   * the swing (rad round its circle) that turns the arm looked at to goal, in damped steps from the
   * swing `from` (the step before's: half a turn off, either way round would do, and the elbow must
   * keep going the way it was). MED: how clear the turn is where it lands.
   */
  function aim(goal, from = 0) {
    // the bend stays: the swing keeps both bones and the wrist
    let psi = from;
    let tt = at(psi);
    if (tt !== tt) {
      psi = 0;
      tt = T0;
    }
    for (let k = 0; k < STEPS && Math.abs(wrap(goal - tt)) > 1e-3; k++) {
      const d = rate(psi);
      const step = clamp((wrap(goal - tt) * d) / (d * d + DAMP * DAMP), -MAX_STEP, MAX_STEP);
      const next = at(psi + step);
      if (next !== next) break;
      psi += step;
      tt = next;
    }
    at(psi);
    return psi;
  }

  /**
   * swing the elbow of the arm on its circle by psi, in place. The hand stays as the move has it:
   * GrappleMap puts it on what it reaches for, and turned with the arm it would sweep into that
   * (the skin turns the forearm to it instead: GiLimits.hand)
   */
  function put(p, psi) {
    const c = Math.cos(psi) * R;
    const sn = Math.sin(psi) * R;
    for (let k = 0; k < 3; k++) p[IE + k] = C[k] + E1[k] * c + E2[k] * sn;
  }

  function arms(pose, lims, u) {
    // the steps are evenly spaced in time: where u falls on the move's clock
    const x = lims.total > 0 ? clamp(lims.clock(clamp(u, 0, 1)) / lims.total, 0, 1) * lims.n : 0;
    const k = Math.min(Math.floor(x), lims.n - 1);
    for (let i = 0; i < 4; i++) {
      const tab = lims.swing[i];
      if (!tab) continue;
      // the short way between steps (a whole turn round is no swing at all)
      const psi = tab[k] + wrap(tab[k + 1] - tab[k]) * (x - k);
      if (Math.abs(wrap(psi)) > 1e-6 && circle(pose, i >> 1, i & 1)) put(pose, psi);
    }
    return pose;
  }

  /**
   * an arm's turn along a move (per step, at the given times): as shown where it can be told (a
   * number), eased across in between (NaN) - most where the elbow's circle (rad, m) is small: a turn
   * carries the elbow its radius times as far, so an arm near straight turns for next to nothing -
   * no faster than TURN_SPEED; null if never told
   */
  function course(shown, time, rad) {
    const n = shown.length - 1;
    const g = new Float64Array(n + 1);
    let last = -1;
    for (let k = 0; k <= n; k++) {
      if (shown[k] !== shown[k]) continue;
      if (last < 0) {
        for (let j = 0; j < k; j++) g[j] = shown[k];
      } else if (k > last + 1) {
        const t0 = time[last];
        const t1 = time[k];
        const part = (j) => (smooth(t0, t1, time[j]) - smooth(t0, t1, time[j - 1])) / (NEAR + (rad[j - 1] + rad[j]) / 2) ** 2;
        let all = 0;
        for (let j = last + 1; j <= k; j++) all += part(j);
        let done = 0;
        for (let j = last + 1; j < k; j++) {
          done += part(j);
          g[j] = shown[last] + (shown[k] - shown[last]) * (done / all);
        }
      }
      g[k] = shown[k];
      last = k;
    }
    if (last < 0) return null;
    for (let j = last + 1; j <= n; j++) g[j] = shown[last];
    return paced(g, time, TURN_SPEED);
  }

  /**
   * how much of an arm's swing each step lets in (0 .. 1): never more than it asks for, coming and
   * going no faster than moves the elbow SPEED (arc: how far the whole swing takes the elbow off the
   * move's own, m) - the most such, forwards then backwards
   */
  function admit(ask, arc, time) {
    const n = ask.length - 1;
    const w = Float64Array.from(ask);
    const pass = (k, j) => {
      const room = w[j] + (SPEED * Math.abs(time[k] - time[j])) / Math.max(arc[k], 1e-4);
      if (w[k] > room) w[k] = room;
    };
    for (let k = 1; k <= n; k++) pass(k, k - 1);
    for (let k = n - 1; k >= 0; k--) pass(k, k + 1);
    return w;
  }

  /** asks (0 .. 1) decided: 1 from ASK[1] on until under ASK[0], then 0 until ASK[1] again */
  function decide(ask) {
    let on = ask[0] >= (ASK[0] + ASK[1]) / 2;
    return Float64Array.from(ask, (v) => {
      if (v >= ASK[1]) on = true;
      else if (v <= ASK[0]) on = false;
      return on ? 1 : 0;
    });
  }

  /**
   * a swing laid out from the whole of it (full, carrying on step to step), how much of it is let in
   * (w) and the elbow's circle (radius): let in short of whole it eases towards the move's own elbow -
   * a whole turn round is that too, and over each stretch let in partly it eases towards the one that
   * carries the elbow least far (all or none let in, any one is as good: the stretch joins on)
   */
  function layout(full, w, radius) {
    const n = full.length - 1;
    const tab = new Float64Array(n + 1);
    const TAU = 2 * Math.PI;
    const partly = (k) => w[k] > 1e-6 && w[k] < 1 - 1e-6;
    for (let a = 0; a <= n; a++) {
      if (!partly(a)) {
        tab[a] = w[a] >= 0.5 ? full[a] : 0;
        continue;
      }
      let b = a;
      while (b < n && partly(b + 1)) b++;
      const at = (base, k) => (k < a || k > b ? (w[k] >= 0.5 ? full[k] : 0) : base + w[k] * (full[k] - base));
      let best = 0;
      let least = Infinity;
      for (let k = a; k <= b; k++) {
        const base = TAU * Math.round(full[k] / TAU);
        let far = 0;
        for (let j = Math.max(1, a); j <= Math.min(n, b + 1); j++) far += radius[j] * Math.abs(wrap(at(base, j) - at(base, j - 1)));
        if (far < least - 1e-9) {
          least = far;
          best = base;
        }
      }
      for (let k = a; k <= b; k++) tab[k] = at(best, k);
      a = b;
    }
    return tab.some((v) => Math.abs(wrap(v)) > 1e-6) ? tab : null;
  }

  /** a sequence (at the given times) changing no faster than speed: limited forwards and backwards, and the mean of the two (neither early nor late) */
  function paced(g, time, speed) {
    const n = g.length - 1;
    const f = Float64Array.from(g);
    const b = Float64Array.from(g);
    for (let k = 1; k <= n; k++) {
      const m = speed * (time[k] - time[k - 1]);
      f[k] = f[k - 1] + clamp(g[k] - f[k - 1], -m, m);
    }
    for (let k = n - 1; k >= 0; k--) {
      const m = speed * (time[k + 1] - time[k]);
      b[k] = b[k + 1] + clamp(g[k] - b[k + 1], -m, m);
    }
    return f.map((v, k) => (v + b[k]) / 2);
  }

  /** what steps ask for with the asks that last under 2 h + 1 steps taken out (min, then max, over h either side) */
  function settle(ask, h) {
    const n = ask.length - 1;
    const run = (v, f) => Float64Array.from(v, (_, k) => {
      let r = v[k];
      for (let j = Math.max(0, k - h); j <= Math.min(n, k + h); j++) r = f(r, v[j]);
      return r;
    });
    return run(run(ask, Math.min), Math.max);
  }

  /** the u at which a clock (u -> seconds, rising) reads t */
  function when(clock, t) {
    let a = 0;
    let b = 1;
    for (let k = 0; k < 40; k++) {
      const m = (a + b) / 2;
      if (clock(m) < t) a = m;
      else b = m;
    }
    return (a + b) / 2;
  }

  /**
   * a move's corrections, per arm (player * 2 + side): lo, hi - comfortable, or as far as either end
   * has it turned; goal - its turn along the move; swing - the elbow's swing that puts it on, or null
   * where there is none (both at n + 1 steps evenly spaced over the move's total seconds)
   */
  function limits(path, clock) {
    const p = new Float64Array(2 * NJ * 3);
    const lo = new Float64Array(4).fill(EASY_IN);
    const hi = new Float64Array(4).fill(EASY_OUT);
    for (const u of [0, 1]) {
      path(u, p);
      for (let i = 0; i < 4; i++) {
        const t = turn(p, i >> 1, SIDES[i & 1]);
        if (t === null) continue;
        lo[i] = Math.min(lo[i], t);
        hi[i] = Math.max(hi[i], t);
      }
    }
    // steps evenly spaced in time (the app eases a move in and out: evenly in u they would bunch up
    // in the middle and leave its first and last second to one step)
    const total = clock(1);
    const n = Math.max(MIN_STEPS, Math.ceil(total * RATE));
    const time = Float64Array.from({ length: n + 1 }, (_, k) => (total * k) / n);
    const us = Float64Array.from(time, (t, k) => (k === 0 ? 0 : k === n ? 1 : when(clock, t)));
    // what each arm shows: its turn where that can be told and is within its range, and wherever
    // there is one at the two ends (the positions, as they are); and its elbow's circle (none:
    // straight, or no chest to tell it by)
    const shown = [0, 1, 2, 3].map(() => new Float64Array(n + 1).fill(NaN));
    const rad = [0, 1, 2, 3].map(() => new Float64Array(n + 1));
    for (let k = 0; k <= n; k++) {
      path(us[k], p);
      const end = k === 0 || k === n;
      for (let i = 0; i < 4; i++) {
        if ((i & 1) === 0 && !chest(p, i >> 1)) {
          i++;
          continue;
        }
        const seen = look(p, i >> 1, i & 1);
        rad[i][k] = seen ? R : 0;
        if (seen && (end || (TOLD >= 0.5 && T0 >= lo[i] && T0 <= hi[i]))) shown[i][k] = T0;
      }
    }
    const goal = shown.map((sh, i) => (lo[i] < -HALF || hi[i] > HALF ? null : course(sh, time, rad[i])));
    // each arm's whole swing onto its course, carrying on from the step before (half a turn off,
    // either way round would do: the elbow keeps going the way it was), how much of it each step
    // asks for, the elbow's circle and how far the swing takes the elbow off the move's own; an arm
    // gone straight (no circle) holds them. And where the elbow is with the whole swing and where
    // the move has it (sw, own: x, y, z a step)
    const full = [0, 1, 2, 3].map(() => new Float64Array(n + 1));
    const ask = [0, 1, 2, 3].map(() => new Float64Array(n + 1));
    const radius = [0, 1, 2, 3].map(() => new Float64Array(n + 1));
    const arc = [0, 1, 2, 3].map(() => new Float64Array(n + 1));
    const sw = [0, 1, 2, 3].map(() => new Float64Array(3 * (n + 1)));
    const own = [0, 1, 2, 3].map(() => new Float64Array(3 * (n + 1)));
    const prev = [0, 0, 0, 0];
    const asks = [0, 0, 0, 0];
    for (let k = 0; k <= n; k++) {
      path(us[k], p);
      for (let i = 0; i < 4; i++) {
        if (!goal[i]) continue;
        const seen = chest(p, i >> 1) && look(p, i >> 1, i & 1);
        if (seen) {
          prev[i] = aim(goal[i][k], prev[i]);
          asks[i] = W0 * MED;
          radius[i][k] = R;
          arc[i][k] = R * Math.abs(wrap(prev[i]));
        }
        full[i][k] = prev[i];
        ask[i][k] = asks[i];
        const swung = seen || circle(p, i >> 1, i & 1);
        const ie = ((i >> 1) * NJ + J[`${SIDES[i & 1]}Elbow`]) * 3;
        const c = Math.cos(prev[i]) * R;
        const sn = Math.sin(prev[i]) * R;
        for (let d = 0; d < 3; d++) {
          own[i][3 * k + d] = p[ie + d];
          sw[i][3 * k + d] = swung ? C[d] + E1[d] * c + E2[d] * sn : p[ie + d];
        }
      }
    }
    const gone = (e, a, b) => Math.hypot(e[3 * b] - e[3 * a], e[3 * b + 1] - e[3 * a + 1], e[3 * b + 2] - e[3 * a + 2]);
    for (let i = 0; i < 4; i++) {
      if (!goal[i]) continue;
      // how much faster the elbow goes with the whole swing than the move's own (m/s): swung across
      // where the arm goes through straight it only goes as fast as the move's, the other side round
      const chase = (a, b) => (gone(sw[i], a, b) - gone(own[i], a, b)) / (time[b] - time[a]);
      for (let k = 0; k <= n; k++) {
        const v = Math.max(k > 0 ? chase(k - 1, k) : 0, k < n ? chase(k, k + 1) : 0);
        ask[i][k] *= 1 - smooth(FAST[0], FAST[1], v);
      }
    }
    // how much of each whole swing is let in: all of it or none (a part of a swing that has gone
    // round would leave the elbow somewhere neither the move nor the course has it), in between only
    // while it comes and goes - no faster than SPEED - and not for a moment only
    const h = Math.round((HOLD * n) / total);
    const ends = time.map((t) => smooth(0, ENDS, t) * smooth(0, ENDS, total - t));
    const swing = full.map((f, i) => {
      if (!goal[i]) return null;
      const asked = settle(decide(ask[i]), h).map((v, k) => v * ends[k]);
      return layout(f, admit(asked, arc[i], time), radius[i]);
    });
    return { lo, hi, goal, swing, clock, total, n };
  }

  function turn(pose, pl, side) {
    if (!chest(pose, pl)) return null;
    const off = pl * NJ;
    const is = (off + J[`${side}Shoulder`]) * 3;
    const ie = (off + J[`${side}Elbow`]) * 3;
    const iw = (off + J[`${side}Wrist`]) * 3;
    const t = turnAt([pose[is], pose[is + 1], pose[is + 2]], [pose[iw], pose[iw + 1], pose[iw + 2]], side === 'Right' ? 1 : -1, pose[ie], pose[ie + 1], pose[ie + 2]);
    return t === t ? t : null;
  }

  window.GMRange = { arms, limits, turn, EASY_IN, EASY_OUT };
})();
