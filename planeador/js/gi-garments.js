/*
 * Gi figures - the gi: jacket, sleeves, trousers and belt, simulated with gi-cloth.js.
 *   - jacket: one cloth from the collar to the skirt hem. Its front opening follows the edge of the
 *     outer (left) flap - from the left of the neck, across the sternum, to the right hip and down
 *     the skirt - so below the belt the two flaps hang apart. Sewn on at the collar, shoulders and
 *     belt line; the chest stays on the chest, the belly and front can hang off the body when he
 *     leans over, the skirt hangs free.
 *   - sleeves / trousers: loose tubes sewn on at the shoulder / hip, sagging and swinging below. A
 *     sleeve hangs from an armhole in the jacket; the top of a trouser leg is fitted to the seat and
 *     rides the skin there (gi-seat.js), the seat above it drawn on the body.
 *   - belt: a band over the belt line and a knot (they follow the body), and two tails that swing.
 *   - lapels: thick bands laid over the jacket's simulated surface (the collar round the back of
 *     the neck, down both sides of the chest, the outer one across to the right hip), and the V
 *     of the chest between them is skin. Where a limb comes into them (a raised sleeve's root, the
 *     other player's arm or leg) they drape over it or go in under it (gi-drape.js), never through.
 * Rest lengths come from a neutral standing skeleton, so the fabric bunches at bent elbows and
 * knees and over the belt when he hunches, instead of shrinking.
 */
(() => {
  const T = window.THREE;
  const V = window.GiV;
  const R = window.GiRig;
  const C = window.GiCloth;
  const Geo = window.GiGeo;
  const { J, NJ } = window.GMM;
  const TAU = Math.PI * 2;
  const sp = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  const sm = V.smooth;
  const qConj = (q) => [-q[0], -q[1], -q[2], q[3]]; // a unit quaternion's inverse
  const ROUND = 0.8;
  const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  // ---------------------------------------------------------------- jacket
  const JCOLS = 32; // around the body; column JCOLS repeats column 0 on the outer flap's side
  const JW = JCOLS + 1;
  // above the shoulder line (1.0) the yoke: over the tops of the shoulders, in towards the neck,
  // then up round it as the collar's band (gi-rig's torso sections carry on up past the neck)
  const YOKE = [1.04, 1.08, 1.12, 1.16];
  const JROWS = [...YOKE.slice().reverse(), 1.0, 0.92, 0.84, 0.76, 0.68, 0.6, 0.52, 0.44, 0.36, 0.28, 0.21, 0.15, 0.07, -0.01, -0.09, -0.17, -0.25, -0.32];
  const BELT_S = 0.15;
  const BELT_ROW = JROWS.indexOf(BELT_S);
  // [s, half-width, front depth, back depth]: the body plus room; the skirt flares over the hips
  const JPROF = [
    [-0.32, 0.225, 0.135, 0.15], [-0.25, 0.22, 0.13, 0.145], [-0.17, 0.215, 0.125, 0.14], [-0.09, 0.21, 0.12, 0.135],
    [-0.01, 0.205, 0.115, 0.13], [0.07, 0.19, 0.108, 0.118], [0.15, 0.172, 0.1, 0.104], [0.21, 0.168, 0.102, 0.103],
    [0.43, 0.157, 0.108, 0.099], [0.72, 0.175, 0.124, 0.102], [0.9, 0.18, 0.112, 0.099], [1.0, 0.165, 0.09, 0.087],
    [1.04, 0.15, 0.084, 0.082], [1.08, 0.11, 0.074, 0.076], [1.12, 0.085, 0.066, 0.07], [1.16, 0.078, 0.062, 0.066],
  ];
  // the outer flap's edge: angle round the body (0 = front, + = his right) by s. Above the
  // chest the V runs up beside the neck (a gi's lapels cross the collarbones next to it, well
  // clear of the armholes), not out over the shoulders
  const SEAM = [[-0.32, 0.42], [0.15, 0.42], [0.3, 0.34], [0.46, 0.2], [0.62, 0], [0.74, -0.16], [0.9, -0.3], [1.0, -0.36], [1.04, -0.42], [1.08, -0.55], [1.12, -0.75], [1.16, -0.9]];
  const seamAt = (s) => Geo.profile(SEAM, s)[0];
  // At collarbone height the outside flap ends on the duplicated last column.
  // Its opposite lies across the V, not at the same column on a mirrored jacket.
  const upperLapel = side => JROWS.indexOf(1) * JW + (side ? Math.round(-2 * seamAt(1) * JCOLS / TAU) : JCOLS);
  const LAPEL = { w: 0.046, th: 0.009 };
  // the collar (the lapels' centreline, either side alike) from the top of the V round to the
  // back of the neck: [angle, s], rising to the base of the neck and standing up highest behind it
  const COLLAR = [[0.62, 1.05], [0.9, 1.09], [1.25, 1.115], [1.75, 1.125], [2.3, 1.13], [2.75, 1.13]];
  const collarAt = (th) => Geo.profile(COLLAR, Math.abs(th))[0];

  /** the V of the chest (skin) between the outer flap's edge and the inner lapel */
  const inV = (th, s) => s >= 0.6 && th > seamAt(s) - 0.02 && th < -seamAt(s) + 0.02;
  /**
   * how far (radians, > 0 inside) a point is inside the jacket's opening at the chest: the V
   * between the lapels, kept HOLE_IN clear of them so cloth always borders a lapel
   */
  const HOLE_IN = 0.06;
  const holeAt = (th, s) => Math.min(th - seamAt(s) - HOLE_IN, -seamAt(s) - HOLE_IN - th, (s - 0.64) * 2.5);
  /**
   * where the jacket is cut away (> 0): its opening, and the yoke's band above the collar where
   * the collar doesn't cover it - beside the neck it would stand up as a bare flap. (Only drawn
   * cut: the band still holds the collar up round the neck.)
   */
  const COLLAR_TOP = 0.025;
  const cutAt = (th, s) => Math.max(holeAt(th, s), (s - collarAt(th) - COLLAR_TOP) * 10);

  /** a point (and outward normal) on the jacket's section t; prof: [half-width, front, back depth] */
  function jacketPoint(t, prof, th, out, o3, nrm) {
    const [w, d1, d2] = prof;
    const sn = Math.sin(th);
    const cs = Math.cos(th);
    const d = cs > 0 ? d1 : d2;
    const a = sp(sn, ROUND) * w;
    const b = sp(cs, ROUND) * d;
    out[o3] = t.o[0] + t.x[0] * a - t.z[0] * b;
    out[o3 + 1] = t.o[1] + t.x[1] * a - t.z[1] * b;
    out[o3 + 2] = t.o[2] + t.x[2] * a - t.z[2] * b;
    if (nrm) {
      const nx = sn / w;
      const nz = cs / d;
      const l = Math.sqrt(nx * nx + nz * nz) || 1;
      nrm[o3] = (t.x[0] * nx - t.z[0] * nz) / l;
      nrm[o3 + 1] = (t.x[1] * nx - t.z[1] * nz) / l;
      nrm[o3 + 2] = (t.x[2] * nx - t.z[2] * nz) / l;
    }
  }

  function makeJacket(table) {
    const rows = JROWS.length;
    const prof = JROWS.map((s) => Geo.profile(table, s));
    const cloth = C.create(JW * rows, {
      drag: 2.4,
      stiff: { stretch: 1, compress: 0.1, shear: 0.6, bend: 0.16 },
      // (the skirt rests on the trouser legs, not inside them: they stand up to ~3 cm off the
      // limbs' flesh-centred capsules)
      inflate: { limb: 0.04, torso: 0.004, other: 0.02 },
    });
    const thetas = new Float32Array(JW * rows);
    for (let r = 0; r < rows; r++) {
      const s = JROWS[r];
      for (let c = 0; c < JW; c++) {
        const i = r * JW + c;
        const th = wrapAngle(seamAt(s) + (TAU * c) / JCOLS);
        thetas[i] = th;
        let md;
        let back = 0.004;
        let coll = 0;
        if (r === 0 || r === BELT_ROW) md = 0;
        else if (s >= 1) md = s >= 1.05 ? 0.002 : 0.004;
        else if (s < BELT_S) {
          // the skirt hangs close over the hips and swings a little at the hem; alongside the seat
          // it may lift off but never sink in
          md = 0.012 + 0.05 * ((BELT_S - s) / (BELT_S + 0.32));
          back = s > -0.12 ? 0.004 : -1;
          coll = 1;
        } else if (s >= 0.56 && Math.abs(th) < Math.abs(seamAt(s)) + 0.32) md = 0.004; // V + lapels stay on the chest
        else {
          const front = Math.max(0, Math.cos(th));
          const mid = sm(1.0, 0.6, s) * sm(0.16, 0.32, s);
          md = 0.008 + (0.004 + 0.016 * front * front) * (0.3 + 0.7 * mid);
          coll = md >= 0.012 ? 1 : 0;
        }
        cloth.maxDist[i] = md;
        cloth.back[i] = back;
        cloth.coll[i] = coll;
      }
    }
    const edges = C.gridEdges(JW, rows);
    for (let r = 0; r <= BELT_ROW; r++) edges.push(r * JW, r * JW + JCOLS, 0); // the opening is closed above the belt
    C.setEdges(cloth, edges);
    const anchor = (rig) => {
      for (let r = 0; r < rows; r++) {
        const t = R.torso(rig.spine, JROWS[r]);
        for (let c = 0; c < JW; c++) {
          const i = r * JW + c;
          jacketPoint(t, prof[r], thetas[i], cloth.a1, i * 3, cloth.an);
        }
      }
    };
    return { cloth, anchor, thetas, cols: JW, rows, table };
  }

  // ---------------------------------------------------------------- the skirt over the thighs
  // [near, far]: how close to a thigh (m, neutral stance) the skirt follows it; [start, full]: how
  // far (rad) the thigh has come up or out before the skirt is lifted with it; clear: how far the
  // skirt then stays off the thigh's flesh-centred capsule (past its trouser leg)
  const SKIRT = { near: [0.13, 0.22], lift: [0.05, 0.4], clear: 0.045 };

  /**
   * Where a thigh comes into the skirt (sitting, kneeling, a knee raised; a leg swung back or out
   * in a sprawl or a smash), the skirt on that side of it lies on it and is lifted with it,
   * instead of the thigh coming through: each of those points keeps where it hangs from that
   * thigh in the neutral stance (b), turning with the thigh's own frame, clear of its trouser leg.
   * The skirt on the side the thigh moves away from keeps hanging from the belt. Returns
   * apply(rig), run after the jacket's own anchors.
   */
  function skirtOver(jacket, b) {
    const { cloth } = jacket;
    const conj = qConj;
    const legs = b.legs.map((l) => l.chain);
    const pelvisInv = conj(b.pelvis.q);
    const pts = [];
    jacket.anchor(b);
    for (let r = BELT_ROW + 1; r < jacket.rows; r++) {
      const s = JROWS[r];
      for (let c = 0; c < JW; c++) {
        const i = r * JW + c;
        const p = [cloth.a1[i * 3], cloth.a1[i * 3 + 1], cloth.a1[i * 3 + 2]];
        const n = [cloth.an[i * 3], cloth.an[i * 3 + 1], cloth.an[i * 3 + 2]];
        // how near each thigh, and which side of it (in the pelvis' frame)
        const near = legs.map((ch) => {
          const t = Math.max(0, Math.min(ch.l1, V.dot(V.sub(p, ch.A), ch.d1)));
          const off = V.sub(p, V.madd(ch.A, ch.d1, t));
          return { w: (1 - sm(SKIRT.near[0], SKIRT.near[1], V.len(off))) * sm(BELT_S, 0, s), side: V.qRot(pelvisInv, V.norm(off, [0, 0, -1])) };
        });
        const sum = near[0].w + near[1].w;
        if (sum < 0.01) continue;
        const k = sum > 1 ? 1 / sum : 1;
        pts.push({
          i,
          w: near.map((x) => x.w * k),
          side: near.map((x) => x.side),
          at: legs.map((ch) => V.qRot(conj(ch.q1), V.sub(p, ch.A))),
          n: legs.map((ch) => V.qRot(conj(ch.q1), n)),
        });
      }
    }
    // each thigh's neutral direction in the pelvis' frame
    const rest = legs.map((ch) => V.qRot(pelvisInv, ch.d1));
    return function apply(rig) {
      // how far each thigh has come away from its neutral direction (carried by the pelvis), and
      // which way - in the pelvis' frame, where each point's side of the thigh is kept
      const toPelvis = conj(rig.pelvis.q);
      const moved = rig.legs.map(({ chain: ch }, k) => {
        const ref = V.qRot(rig.pelvis.q, rest[k]);
        const away = Math.acos(Math.max(-1, Math.min(1, V.dot(ch.d1, ref))));
        return { g: sm(SKIRT.lift[0], SKIRT.lift[1], away), dir: V.qRot(toPelvis, V.norm(V.madd(ch.d1, ref, -V.dot(ch.d1, ref)), [0, 0, 0])) };
      });
      if (moved[0].g + moved[1].g < 0.001) return;
      const caps = [rig.colliders[3], rig.colliders[9]];
      const { a1, an } = cloth;
      pts.forEach(({ i, w, side, at, n }) => {
        // only the skirt on the side the thigh comes towards is lifted with it
        const wks = [0, 1].map((k) => (w[k] * moved[k].g > 0 ? w[k] * moved[k].g * sm(-0.15, 0.35, V.dot(side[k], moved[k].dir)) : 0));
        if (wks[0] <= 0 && wks[1] <= 0) return;
        const i3 = i * 3;
        const p0 = [a1[i3], a1[i3 + 1], a1[i3 + 2]];
        const n0 = [an[i3], an[i3 + 1], an[i3 + 2]];
        let p = p0;
        let nn = n0;
        for (let k = 0; k < 2; k++) {
          const wk = wks[k];
          if (wk <= 0) continue;
          const ch = rig.legs[k].chain;
          let q = V.add(ch.A, V.qRot(ch.q1, at[k]));
          // clear of the trouser leg: out of the thigh's capsule, plus room
          const cap = caps[k];
          const ab = V.sub(cap.b, cap.a);
          const t = Math.max(0, Math.min(1, V.dot(V.sub(q, cap.a), ab) / Math.max(V.dot(ab, ab), 1e-9)));
          const c = V.madd(cap.a, ab, t);
          const room = cap.ra + (cap.rb - cap.ra) * t + SKIRT.clear;
          const d = V.sub(q, c);
          const l = V.len(d);
          if (l < room && l > 1e-6) q = V.madd(c, d, room / l);
          p = V.madd(p, V.sub(q, p0), wk);
          nn = V.madd(nn, V.sub(V.qRot(ch.q1, n[k]), n0), wk);
        }
        nn = V.norm(nn, n0);
        for (let d = 0; d < 3; d++) {
          a1[i3 + d] = p[d];
          an[i3 + d] = nn[d];
        }
      });
    };
  }

  // ---------------------------------------------------------------- sleeves + trousers
  // [v along the limb, radius, maxDist]: a gi's sleeves and trousers are cut fairly straight, with
  // a couple of centimetres to hang at the cuff and hem
  const SLEEVE = [[-0.06, 0.08, 0], [0.05, 0.077, 0], [0.2, 0.074, 0.004], [0.38, 0.071, 0.007], [0.56, 0.07, 0.009], [0.74, 0.069, 0.011], [0.9, 0.068, 0.013], [1.05, 0.067, 0.015], [1.22, 0.065, 0.017], [1.4, 0.063, 0.019], [1.58, 0.061, 0.021], [1.74, 0.06, 0.023]];
  const TROUSER = [[0.04, 0.1, 0], [0.12, 0.1, 0], [0.24, 0.098, 0.005], [0.38, 0.095, 0.007], [0.54, 0.092, 0.009], [0.7, 0.089, 0.011], [0.86, 0.086, 0.012], [1.0, 0.084, 0.013], [1.14, 0.082, 0.014], [1.3, 0.08, 0.015], [1.46, 0.078, 0.017], [1.62, 0.076, 0.019], [1.76, 0.075, 0.021], [1.88, 0.074, 0.022]];
  const TUBE_COLS = 12;
  // the armhole a sleeve is sewn into: how far inside the shoulder joint, how much of the yoke
  // stays outside its top, how far off the jacket the sleeve lies near it (clear of the jacket's
  // curve between the sleeve's points) and down to which ring, and how deep inside the jacket the
  // sleeve is left alone
  const ARMHOLE = { inset: 0.012, room: 0.012, lift: 0.009, rows: 0.45, deep: 0.035 };
  // a trouser leg's first rows, fitted to the seat (gi-seat.js): down to which ring; the room over
  // the body as drawn by v ([at the top, more further down, from v, to v]: hardly any at the top,
  // so the leg's top edge lies on the body and the seat painted above it carries straight on);
  // where the fitted shape gives way to the round tube; where the skin hands it over to the thigh
  const SEAT = { rows: 0.45, ease: [0.002, 0.016, 0.04, 0.38], round: [0.2, 0.5], skin: [0.12, 0.5] };
  const seatEase = (v) => SEAT.ease[0] + SEAT.ease[1] * sm(SEAT.ease[2], SEAT.ease[3], v);

  /**
   * spec rows: [v, radius, maxDist, (centre offset along a, along b)]; axes(rig, v): the
   * cross-section axes { a, b } to use (a wearer's own, turning with the limb like its skin -
   * gi-character.js), else the rig's ring axes. A limb's flesh isn't centred on its bone (the
   * thigh sits inside the femur), so a measured tube is centred on the flesh, not the bone.
   * root(rig): a sleeve's armhole (below); seat: { fit (a wearer's GiSeat), side } for a trouser leg.
   */
  function makeTube(spec, limbOf, opts, { axes: axesOf = null, root: rootOf = null, seat = null } = {}) {
    const rows = spec.length;
    const n = TUBE_COLS * rows;
    const cloth = C.create(n, opts);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < TUBE_COLS; c++) {
        const i = r * TUBE_COLS + c;
        cloth.maxDist[i] = spec[r][2];
        cloth.coll[i] = spec[r][2] > 0 ? 1 : 0;
      }
    }
    C.setEdges(cloth, C.gridEdges(TUBE_COLS, rows, { wrap: true }));
    const dirOf = (a, b, c) => {
      const th = (c / TUBE_COLS) * TAU;
      return V.add(V.mul(a, Math.cos(th)), V.mul(b, Math.sin(th)));
    };
    // a trouser leg's first rows: each column as far out as the seat, hip or groin under it (on
    // the neutral skeleton), easing into the round tube further down - and carried by the skin
    // there rather than by the thigh bone, so they stay on the buttock however the leg moves
    // (gi-seat.js): { rad per column, the skin under each column's point, how much it carries }
    const fitted = [];
    if (seat) {
      const b = bind();
      const ch = limbOf(b);
      const top = [];
      for (let r = 0; r < rows && spec[r][0] < SEAT.rows; r++) {
        const [v, , , ca = 0, cb = 0] = spec[r];
        const ax = axesOf ? axesOf(b, v) : R.ring(ch, v);
        const o = V.add(V.madd(ch.A, ch.d1, v * ch.l1), V.add(V.mul(ax.a, ca), V.mul(ax.b, cb)));
        top.push({ o, a: ax.a, b: ax.b, ease: seatEase(v), cols: TUBE_COLS });
      }
      seat.fit.hug(seat.side, top).forEach((hr, r) => {
        const v = spec[r][0];
        const k = sm(SEAT.round[0], SEAT.round[1], v);
        const rad = Float32Array.from(hr, (x) => x + (spec[r][1] - x) * k);
        const pts = Array.from(rad, (x, c) => V.madd(top[r].o, dirOf(top[r].a, top[r].b, c), x));
        fitted.push({ rad, rec: seat.fit.attach(pts), w: 1 - sm(SEAT.skin[0], SEAT.skin[1], v) });
      });
    }
    /** S: the wearer's bone affines this frame (gi-character.js), for the seat's rows */
    const anchor = (rig, S = null) => {
      const ch = limbOf(rig);
      // a bent knee or elbow reaches further out on the outside of the bend than a round section
      // allows (two tubes meeting at an angle): near the joint the rings stretch that way, up to
      // 1.8x, so the cloth tents over the knee instead of the knee coming through it
      const bend = Math.acos(Math.max(-1, Math.min(1, V.dot(ch.d1, ch.d2))));
      const reach = bend > 0.15 ? Math.min(0.8, 1 / Math.max(Math.cos(bend / 2), 0.2) - 1) : 0;
      const outside = V.norm(V.sub(ch.d1, ch.d2), [0, 0, 0]);
      // a sleeve is sewn into an armhole on the jacket's side: its first rows hang off a ring
      // fixed to the chest (upright, facing sideways, inside the jacket: rootOf gives its top
      // point and the chest's out / up / forward) and turn into the arm's own over the first
      // few centimetres - instead of a rim flaring out at the shoulder
      const root = rootOf ? rootOf(rig) : null;
      for (let r = 0; r < rows; r++) {
        const [v, rad, , ca = 0, cb = 0] = spec[r];
        const s = R.ring(ch, v);
        const ax = axesOf ? axesOf(rig, v) : s;
        // centred on the bone itself, not on the joint's rounded corner (which cuts inside a
        // sharply bent knee or elbow): the cloth bunches behind the joint
        const c = v <= 1 ? V.madd(ch.A, ch.d1, v * ch.l1) : V.madd(ch.B, ch.d2, (v - 1) * ch.l2);
        const o = [c[0] + ax.a[0] * ca + ax.b[0] * cb, c[1] + ax.a[1] * ca + ax.b[1] * cb, c[2] + ax.a[2] * ca + ax.b[2] * cb];
        const k = reach * (1 - sm(0, 0.3, Math.abs(v - 1)));
        const out = k > 0 ? V.ortho(outside, V.cross(ax.a, ax.b), [0, 0, 0]) : null;
        const w = root ? 1 - sm(spec[0][0], 0.3, v) : 0;
        const turn = w > 0 ? V.qArc(V.norm(V.cross(ax.a, ax.b)), root.n) : null;
        const lay = root && v < ARMHOLE.rows;
        const fr = fitted[r];
        for (let c = 0; c < TUBE_COLS; c++) {
          const th = (c / TUBE_COLS) * TAU;
          const cs = Math.cos(th);
          const sn = Math.sin(th);
          const i3 = (r * TUBE_COLS + c) * 3;
          let nd = [ax.a[0] * cs + ax.b[0] * sn, ax.a[1] * cs + ax.b[1] * sn, ax.a[2] * cs + ax.b[2] * sn];
          const f = out ? 1 + k * Math.pow(Math.max(0, V.dot(nd, out)), 2) : 1;
          let p = V.madd(o, nd, (fr ? fr.rad[c] : rad) * f);
          if (fr && S && fr.w > 0) p = V.lerp(p, seat.fit.carry(fr.rec[c], S), fr.w);
          if (turn) {
            // the same column on the armhole: a circle as wide as this row, hanging from its top
            const na = V.qRot(turn, nd);
            const cu = (V.dot(na, root.u) - 1) * rad;
            const cf = V.dot(na, root.f) * rad;
            const q = [0, 1, 2].map((d) => root.top[d] + root.u[d] * cu + root.f[d] * cf);
            p = V.lerp(p, q, w);
            nd = V.norm(V.lerp(nd, na, w));
          }
          if (lay) {
            // and never just under the jacket near it: the sleeve lies on it round the armhole, so
            // the seam is the sleeve's own edge, not two surfaces grazing through each other. Deep
            // inside (under the arm) it's hidden anyway and stays where it is; the handover between
            // the two is quick, so no point is left lying in the jacket's surface
            const [jp, jn] = root.surface(p);
            const depth = -V.dot(V.sub(p, jp), jn);
            const push = (ARMHOLE.lift + depth) * (1 - sm(ARMHOLE.deep - 0.006, ARMHOLE.deep, depth));
            if (push > 0) p = V.madd(p, jn, push);
          }
          for (let d = 0; d < 3; d++) {
            cloth.an[i3 + d] = nd[d];
            cloth.a1[i3 + d] = p[d];
          }
        }
      }
    };
    return { cloth, anchor, cols: TUBE_COLS, rows, wrap: true };
  }

  // ---------------------------------------------------------------- belt
  const BELT = { h: 0.021, gap: 0.004, th: 0.009, cols: 32, knot: 0.12 };
  const TAIL = { rows: 10, seg: 0.024, w: 0.042 };

  /** the belt's frame at angle th round the waist (bp: the jacket's profile there): o on its outer face, x along it, y up, z out */
  function beltFrame(rig, th, bp) {
    const t = R.torso(rig.spine, BELT_S);
    const out = [0, 0, 0];
    const z = [0, 0, 0];
    jacketPoint(t, bp, th, out, 0, z);
    const y = V.ortho(t.y, z);
    return { o: V.madd(out, z, BELT.gap + BELT.th), x: V.cross(y, z), y, z };
  }

  function makeTails(bp) {
    const per = TAIL.rows * 2;
    const cloth = C.create(per * 2, {
      drag: 1.6,
      thickness: 0.006,
      stiff: { stretch: 1, compress: 0.4, shear: 0.9, bend: 0.5 },
      inflate: { limb: 0.034, torso: 0.03, other: 0.02 },
    });
    for (let i = 0; i < per * 2; i++) {
      const row = Math.floor((i % per) / 2);
      cloth.maxDist[i] = row === 0 ? 0 : 0.6;
      cloth.coll[i] = row === 0 ? 0 : 1;
    }
    const edges = [];
    [0, per].forEach((base) => {
      C.gridEdges(2, TAIL.rows).forEach((v, k) => edges.push((k % 3 === 2 ? v : v + base)));
    });
    C.setEdges(cloth, edges);
    const anchor = (rig) => {
      const k = beltFrame(rig, BELT.knot, bp);
      [0, 1].forEach((tail) => {
        const sgn = tail ? 1 : -1;
        const root = V.madd(V.madd(V.madd(k.o, k.y, -0.02), k.x, sgn * 0.014), k.z, 0.006);
        const dd = V.norm(V.add(V.add(V.mul(k.y, -1), V.mul(k.x, sgn * 0.22)), V.mul(k.z, 0.14)));
        const ww = V.norm(V.cross(k.z, dd));
        for (let r = 0; r < TAIL.rows; r++) {
          for (let m = 0; m < 2; m++) {
            const i3 = (tail * per + r * 2 + m) * 3;
            const p = V.madd(V.madd(root, dd, r * TAIL.seg), ww, (m - 0.5) * TAIL.w);
            cloth.a1.set(p, i3);
            cloth.an.set(k.z, i3);
          }
        }
      });
    };
    return { cloth, anchor, per };
  }

  // ---------------------------------------------------------------- the neutral skeleton (rest lengths)
  let bindRig = null;
  function bind() {
    if (bindRig) return bindRig;
    const p = new Float32Array(NJ * 2 * 3);
    const set = (name, v) => p.set(v, J[name] * 3);
    set('LeftHip', [-0.115, 0.92, 0]);
    set('RightHip', [0.115, 0.92, 0]);
    set('Core', [0, 1.165, 0.01]);
    set('LeftShoulder', [-0.17, 1.485, 0]);
    set('RightShoulder', [0.17, 1.485, 0]);
    set('Neck', [0, 1.542, 0]);
    set('Head', [0, 1.694, -0.067]);
    [['Left', -1], ['Right', 1]].forEach(([S, k]) => {
      const arm = V.norm([k * 0.3, -0.55, -0.78]);
      const sh = [k * 0.17, 1.485, 0];
      const el = V.madd(sh, arm, 0.29);
      const wr = V.madd(el, arm, 0.26);
      set(`${S}Elbow`, el);
      set(`${S}Wrist`, wr);
      set(`${S}Hand`, V.madd(wr, arm, 0.08));
      set(`${S}Fingers`, V.madd(wr, arm, 0.16));
      const leg = V.norm([k * 0.1, -0.9, -0.35]);
      const hip = [k * 0.115, 0.92, 0];
      const kn = V.madd(hip, leg, 0.43);
      const an = V.madd(kn, leg, 0.43);
      set(`${S}Knee`, kn);
      set(`${S}Ankle`, an);
      set(`${S}Heel`, V.add(an, [0, -0.06, 0.06]));
      set(`${S}Toe`, V.add(an, [0, -0.065, -0.17]));
    });
    bindRig = R.build(p, 0);
    return bindRig;
  }

  // ---------------------------------------------------------------- the whole gi
  /** fit: { jacket, sleeve, trouser } sized for the wearer (gi-character.js measures them), default: the tables above */
  function create(look, ids, fit = null) {
    const F = fit || { jacket: JPROF, sleeve: SLEEVE, trouser: TROUSER };
    const bp = Geo.profile(F.jacket, BELT_S);
    const group = new T.Group();
    const parts = [];
    const mats = {
      jacket: window.GiToon.material('#ffffff', { side: T.DoubleSide, vertexColors: true, rim: look.rim, hole: !!F.hole }),
      gi: window.GiToon.material(look.gi, { side: T.DoubleSide, rim: look.rim }),
      lapel: window.GiToon.material(look.lapel, { rim: look.rim }),
      belt: window.GiToon.material('#ffffff', { side: T.DoubleSide, vertexColors: true, rim: 0.12 }),
    };
    const add = (mesh, id) => {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      parts.push({ mesh, id });
      return mesh;
    };

    const jacket = makeJacket(F.jacket);
    const axes = (limb, s) => (F.axes ? (rig, v) => F.axes(rig, limb, s, v) : null);
    // (a measured fit has one spec per side: sleeves / trousers; the defaults one for both)
    // the armhole: on his side, a little inside the shoulder joint, hanging from the highest point
    // the yoke still reaches past it (so its top never shows above the yoke)
    const nb = bind();
    const holeOut = Math.abs(V.dot(V.sub(nb.P.RightShoulder, nb.chest.o), nb.chest.x)) - ARMHOLE.inset;
    let topS = 1;
    for (let s = 1; s <= YOKE[YOKE.length - 1]; s += 0.004) if (Geo.profile(F.jacket, s)[0] >= holeOut + ARMHOLE.room) topS = s;
    const armhole = (s) => (rig) => {
      const ch = rig.chest;
      const n = V.mul(ch.x, s ? 1 : -1);
      const up = V.dot(V.sub(R.torso(rig.spine, topS).o, ch.o), ch.y);
      const top = V.madd(V.madd(rig.P[s ? 'RightShoulder' : 'LeftShoulder'], n, -ARMHOLE.inset), ch.y, up);
      return { top, n, u: ch.y, f: V.mul(ch.z, -1), surface: (p) => onJacket(rig, p) };
    };
    // a point's place on the jacket - its section and its angle round it (the superellipse's
    // parameter) - and the cloth's surface there: as it hangs once it's moving, as anchored before
    let jacketLive = false;
    const inv = (u) => Math.sign(u) * Math.pow(Math.abs(u), 1 / ROUND);
    function onJacket(rig, p) {
      const s = 1 + V.dot(V.sub(p, rig.chest.o), rig.chest.y) / rig.spine.len;
      const t = R.torso(rig.spine, s);
      const r = V.sub(p, t.o);
      const [W, Df, Db] = Geo.profile(F.jacket, s);
      const f = -V.dot(r, t.z);
      const th = Math.atan2(inv(V.dot(r, t.x) / W), inv(f / (f > 0 ? Df : Db)));
      return surface(th, s, jacketLive ? jacket.cloth.x : jacket.cloth.a1, jacket.cloth.an, false);
    }
    const sleeves = [0, 1].map((s) => makeTube(F.sleeves ? F.sleeves[s] : F.sleeve, (rig) => rig.arms[s].chain, { drag: 2.4, inflate: { limb: 0.006, torso: 0.012, other: 0.02 } }, { axes: axes('arm', s), root: armhole(s) }));
    // (a wearer's own seat: the legs' tops fitted to the buttocks and carried by the skin)
    const trousers = [0, 1].map((s) => makeTube(F.trousers ? F.trousers[s] : F.trouser, (rig) => rig.legs[s].chain, { drag: 2.2, inflate: { limb: 0.006, torso: 0.01, other: 0.02 } }, { axes: axes('leg', s), seat: F.seat ? { fit: F.seat, side: s } : null }));
    const tails = makeTails(bp);
    const cloths = [jacket.cloth, ...sleeves.map((x) => x.cloth), ...trousers.map((x) => x.cloth), tails.cloth];
    // what lapels drape over (this gi's and the other player's): the sleeves and trouser legs past
    // their first ring (the armhole / hip, inside the jacket)
    const tubes = {
      sleeves: sleeves.map((g) => window.GiDrape.tube(g.cloth, TUBE_COLS, 1)),
      legs: trousers.map((g) => window.GiDrape.tube(g.cloth, TUBE_COLS, 1)),
    };

    // rest lengths from the neutral skeleton (and the cloth laid out there, for what a hand takes hold of)
    const b = bind();
    const skirt = skirtOver(jacket, b);
    const laid = new Map();
    [jacket, ...sleeves, ...trousers, tails].forEach((g) => {
      g.anchor(b);
      C.setRest(g.cloth, g.cloth.a1);
      laid.set(g.cloth, Float32Array.from(g.cloth.a1));
    });

    const jacketMesh = add(new T.Mesh(Geo.grid(JW, jacket.rows, { colors: true }), mats.jacket), ids.jacket);
    if (F.hole) {
      // the V of the chest is open: the wearer's own chest shows between the lapels (the cut is
      // smooth, in the shader; the shadow pass cuts it too)
      const h = new Float32Array(JW * jacket.rows);
      for (let i = 0; i < h.length; i++) h[i] = cutAt(jacket.thetas[i], JROWS[Math.floor(i / JW)]);
      jacketMesh.geometry.setAttribute('hole', new T.BufferAttribute(h, 1));
      jacketMesh.customDepthMaterial = window.GiToon.holeDepthMaterial();
      parts[parts.length - 1].hole = true;
    }
    const sleeveMeshes = sleeves.map((g, s) => add(new T.Mesh(Geo.grid(TUBE_COLS, g.rows, { wrap: true }), mats.gi), s ? ids.sleeveR : ids.sleeveL));
    // both trouser legs are one part for the ink (where they cross, the depth draws the line), so
    // the seat painted on the body below them gets no outline either
    const trouserMeshes = trousers.map((g) => add(new T.Mesh(Geo.grid(TUBE_COLS, g.rows, { wrap: true }), mats.gi), ids.legL));
    // tails: two 2 x rows strips in one mesh
    const tailGeo = Geo.grid(2, TAIL.rows * 2, { colors: true });
    tailGeo.setIndex([0, tails.per].flatMap((base) => C.gridIndex(2, TAIL.rows).map((i) => i + base)));
    const tailMesh = add(new T.Mesh(tailGeo, mats.belt), ids.belt);
    const band = add(new T.Mesh(Geo.grid(BELT.cols, 4, { wrap: true, colors: true }), mats.belt), ids.belt);
    const knotGeo = Geo.blob(0.03, 0.026, 0.016, { e: 0.5 });
    knotGeo.setAttribute('color', new T.BufferAttribute(new Float32Array(knotGeo.attributes.position.count * 3).fill(1), 3));
    const knot = add(Geo.rigid(knotGeo, mats.belt), ids.belt);
    // lapels: bands of 4 vertices per sample (bottom-left, top-left, top-right, bottom-right)
    const LAPEL_N = 40;
    const lapelGeo = () => Geo.grid(4, LAPEL_N);
    const lapels = [add(new T.Mesh(lapelGeo(), mats.lapel), ids.lapel), add(new T.Mesh(lapelGeo(), mats.lapel), ids.lapel)];
    // which piece of the gi each mesh is, for a point picked on it (studio grips: pick())
    jacketMesh.userData.cloth = 'jacket';
    sleeveMeshes.forEach((m, s) => (m.userData.cloth = s ? 'sleeveR' : 'sleeveL'));
    trouserMeshes.forEach((m, s) => (m.userData.cloth = s ? 'legR' : 'legL'));
    lapels.forEach((m) => (m.userData.cloth = 'lapel'));
    [tailMesh, band, knot].forEach((m) => (m.userData.cloth = 'belt'));
    // which way each lapel went over / under the limbs in its way (kept from frame to frame)
    const lapelMemo = lapels.map(() => window.GiDrape.memo());

    // lapel centrelines in (angle, s): the outer one from the skirt hem up its flap's edge and round
    // the back of the neck; the inner one from under the outer one up the right of the V. Round
    // the neck they ride the yoke's collar band (COLLAR)
    // in place of an angle: along the outer flap's edge / the right-hand side of the V (markers,
    // not numbers, so no real angle on the way round the neck is ever read as one)
    const FLAP = 'flap';
    const V_RIGHT = 'v-right';
    const outerPath = [];
    for (let s = -0.3; s <= 1.0001; s += 0.05) outerPath.push([FLAP, s]);
    [...COLLAR, [Math.PI, 1.13]].forEach(([th, s]) => outerPath.push([-th, s]));
    const innerPath = [[-0.1, 0.55], [0.06, 0.6]];
    for (let s = 0.66; s <= 1.0001; s += 0.06) innerPath.push([V_RIGHT, s]);
    [...COLLAR, [Math.PI - 0.02, 1.13]].forEach(([th, s]) => innerPath.push([th, s]));
    const halfAngle = (s) => LAPEL.w / 2 / Geo.profile(F.jacket, s)[0];
    const pathPoints = (path, outer) =>
      resample(path.map(([th, s]) => {
        if (th === FLAP) return [seamAt(s) - halfAngle(s), s];
        if (th === V_RIGHT) return [-seamAt(s) + halfAngle(s), s];
        return [th, s];
      }), LAPEL_N, outer);

    // ---------------------------------------------------------------- colours
    function setLook(l) {
      look = l;
      mats.gi.color.set(l.gi);
      mats.lapel.color.set(l.lapel);
      [mats.jacket, mats.gi, mats.lapel].forEach((m) => (m.userData.rim.value = l.rim));
      Geo.paint(jacketMesh.geometry, (i) => {
        const r = Math.floor(i / JW);
        return !F.hole && inV(jacket.thetas[i], JROWS[r]) ? l.skin : l.gi;
      });
      Geo.paint(band.geometry, () => l.belt);
      Geo.paint(knot.geometry, () => l.belt);
      Geo.paint(tailGeo, (i) => {
        const tail = Math.floor(i / tails.per);
        const row = Math.floor((i % tails.per) / 2);
        return tail === 1 && row >= 4 && row <= 7 ? (row === 6 ? l.stripe : l.bar) : l.belt;
      });
    }
    setLook(look);

    // ---------------------------------------------------------------- per frame
    /** S: the wearer's bone affines this frame (gi-character.js pose), which carry the seat */
    function anchor(rig, S = null) {
      letGo();
      cloths.forEach((c) => C.beginFrame(c));
      jacket.anchor(rig);
      skirt(rig);
      sleeves.forEach((g) => g.anchor(rig));
      trousers.forEach((g) => g.anchor(rig, S));
      tails.anchor(rig);
      takeHold();
      lastRig = rig;
    }
    let lastRig = null;

    // ---------------------------------------------------------------- fabric a hand holds
    // A hand holding the gi (the studio's grips: the sleeve, the collar, a lapel, a trouser leg): the fabric
    // it took is carried in the fist, gathered round it; the cloth about it may come off the body towards the
    // fist as far as the fabric gives (the rest of the sleeve slides round the arm, the far side drawn onto
    // it), and where the gi is sewn on (collar, shoulders, belt line) only what is in the fist comes away.
    // hold(list) for the next frames: [{ g ('jacket', 'sleeveL', 'sleeveR', 'legL', 'legR'), i (particle),
    // at (the fist, world), w (0..1: closing or opening), give (m: how far the fabric comes off the body) }]
    const PIECES = { jacket: jacket.cloth, sleeveL: sleeves[0].cloth, sleeveR: sleeves[1].cloth, legL: trousers[0].cloth, legR: trousers[1].cloth };
    const FIST = 0.045; // m round the point taken (laid out flat on the neutral body): in the fist
    const GIVES = { jacket: 0.18, sleeveL: 0.14, sleeveR: 0.14, legL: 0.14, legR: 0.14 }; // m: the cloth that comes with it
    let holds = [];
    const regions = new Map();
    const changed = new Map(); // cloth -> Map(particle -> [maxDist, back] as made)
    const freedWas = new Map(); // cloth -> the sewn particles let loose last frame (their edges are re-shared)
    function regionOf(g, i) {
      const key = `${g}:${i}`;
      if (regions.has(key)) return regions.get(key);
      const c = PIECES[g];
      const L = laid.get(c);
      const fist = [];
      const give = [];
      for (let k = 0; k < c.n; k++) {
        const d = Math.hypot(L[k * 3] - L[i * 3], L[k * 3 + 1] - L[i * 3 + 1], L[k * 3 + 2] - L[i * 3 + 2]);
        if (d <= FIST) fist.push([k, d]);
        else if (d <= GIVES[g]) give.push([k, d]);
      }
      const r = { fist, give };
      regions.set(key, r);
      return r;
    }
    function keep(c, k) {
      let m = changed.get(c);
      if (!m) changed.set(c, (m = new Map()));
      if (!m.has(k)) m.set(k, [c.maxDist[k], c.back[k]]);
      return m.get(k);
    }
    function letGo() {
      changed.forEach((m, c) => m.forEach(([md, bk], k) => {
        c.maxDist[k] = md;
        c.back[k] = bk;
      }));
      changed.clear();
    }
    function takeHold() {
      const freed = new Map();
      holds.forEach((h) => {
        const c = PIECES[h.g];
        if (!c || !(h.i >= 0 && h.i < c.n)) return;
        const w = Math.min(1, Math.max(0, h.w === undefined ? 1 : h.w));
        if (w <= 0) return;
        const { fist, give } = regionOf(h.g, h.i);
        fist.forEach(([k, d]) => {
          const [md] = keep(c, k);
          if (md <= 0) {
            if (!freed.has(c)) freed.set(c, []);
            freed.get(c).push(k);
          }
          for (let e = 0; e < 3; e++) c.a1[k * 3 + e] += (h.at[e] - c.a1[k * 3 + e]) * w;
          c.maxDist[k] = Math.max(1e-4, md + (0.004 + 0.3 * d - md) * w);
          c.back[k] = -1;
        });
        const out = (h.give || 0.05) + 0.02;
        give.forEach(([k, d]) => {
          const [md] = keep(c, k);
          if (md <= 0) return;
          const u = 1 - sm(FIST, GIVES[h.g], d);
          c.maxDist[k] = Math.max(c.maxDist[k], md + (out * u - md) * w * u);
        });
      });
      // sewn points let loose (or sewn back): each edge's share of the correction is worked out again
      new Set([...freed.keys(), ...freedWas.keys()]).forEach((c) => {
        const now = (freed.get(c) || []).sort((a, b2) => a - b2).join(',');
        if (now !== (freedWas.get(c) || '')) c.k = null;
        if (now) freedWas.set(c, now);
        else freedWas.delete(c);
      });
    }
    function hold(list) {
      holds = list || [];
    }
    /** the particle of piece g nearest point p as it hangs now */
    function nearest(g, p) {
      const c = PIECES[g];
      let best = -1;
      let bd = Infinity;
      for (let k = 0; k < c.n; k++) {
        const d = (c.x[k * 3] - p[0]) ** 2 + (c.x[k * 3 + 1] - p[1]) ** 2 + (c.x[k * 3 + 2] - p[2]) ** 2;
        if (d < bd) {
          bd = d;
          best = k;
        }
      }
      return best;
    }
    /** what part of the gi particle i of piece g is: 'gola', 'lapela', 'costas', 'aba', 'casaco', 'manga', 'punho', 'calca', 'bainha' */
    function area(g, i) {
      if (g === 'jacket') {
        const s = JROWS[Math.floor(i / JW)];
        const th = jacket.thetas[i];
        if (s >= YOKE[0]) return 'gola';
        if (s >= 0.5 && Math.abs(th) < Math.abs(seamAt(s)) + 0.35) return 'lapela';
        if (s < BELT_S) return 'aba';
        return Math.abs(th) > 2.1 ? 'costas' : 'casaco';
      }
      const tube = g.startsWith('sleeve') ? sleeves[g === 'sleeveR' ? 1 : 0] : trousers[g === 'legR' ? 1 : 0];
      const end = Math.floor(i / TUBE_COLS) >= tube.rows - 2;
      return g.startsWith('sleeve') ? (end ? 'punho' : 'manga') : end ? 'bainha' : 'calca';
    }

    function step(dt, sub, iters, cols) {
      cloths.forEach((c) => C.step(c, dt, sub, iters, cols));
    }
    function reset() {
      cloths.forEach((c) => C.reset(c));
      lapelMemo.forEach((m) => m.side.fill(0));
      jacketLive = true;
    }
    function settle(n, cols) {
      cloths.forEach((c) => C.settle(c, n, cols));
      jacketLive = true;
    }

    /** obstacles: what the lapels must not pass through (GiDrape tubes and capsules) */
    function sync(obstacles = []) {
      Geo.update(jacketMesh.geometry, jacket.cloth.x);
      sleeveMeshes.forEach((m, s) => Geo.update(m.geometry, sleeves[s].cloth.x));
      trouserMeshes.forEach((m, s) => Geo.update(m.geometry, trousers[s].cloth.x));
      Geo.update(tailGeo, tails.cloth.x);
      if (!lastRig) return;
      // belt band: four rings (inner top, outer top, outer bottom, inner bottom) round the belt line
      const ba = band.geometry.attributes.position.array;
      const t = R.torso(lastRig.spine, BELT_S);
      const tmp = [0, 0, 0];
      const nrm = [0, 0, 0];
      const prof = [[BELT.h, BELT.gap], [BELT.h, BELT.gap + BELT.th], [-BELT.h, BELT.gap + BELT.th], [-BELT.h, BELT.gap]];
      prof.forEach(([up, outward], r) => {
        for (let c = 0; c < BELT.cols; c++) {
          jacketPoint(t, bp, (c / BELT.cols) * TAU, tmp, 0, nrm);
          const k = (r * BELT.cols + c) * 3;
          for (let d = 0; d < 3; d++) ba[k + d] = tmp[d] + nrm[d] * outward + t.y[d] * up;
        }
      });
      Geo.update(band.geometry);
      const kf = beltFrame(lastRig, BELT.knot, bp);
      Geo.place(knot, { o: V.madd(kf.o, kf.z, 0.008), x: kf.x, y: kf.y, z: kf.z });
      // lapels on the jacket as it is now
      const X = jacket.cloth.x;
      const N = jacketMesh.geometry.attributes.normal.array;
      [[outerPath, true], [innerPath, false]].forEach(([path, outer], li) => {
        ribbon(lapels[li].geometry, pathPoints(path, outer), X, N, outer ? 0.006 : 0.003, lapelMemo[li], obstacles);
      });
    }

    /** sample the jacket's current surface at (angle, s): position + normal */
    function surface(th, s, X, N, outer) {
      let r = 0;
      while (r < JROWS.length - 2 && JROWS[r + 1] > s) r++;
      const fr = Math.min(1, Math.max(0, (JROWS[r] - s) / (JROWS[r] - JROWS[r + 1])));
      const at = (row) => {
        let c = ((th - seamAt(JROWS[row])) / TAU) * JCOLS;
        c = ((c % JCOLS) + JCOLS) % JCOLS;
        if (outer && c < 0.5) c = JCOLS; // the outer lapel sits on the outer flap (columns ending at JCOLS)
        const c0 = Math.min(JW - 2, Math.floor(c));
        const fc = c - c0;
        const i = (row * JW + c0) * 3;
        const j = i + 3;
        const p = [0, 1, 2].map((d) => X[i + d] + (X[j + d] - X[i + d]) * fc);
        const n = [0, 1, 2].map((d) => N[i + d] + (N[j + d] - N[i + d]) * fc);
        return [p, n];
      };
      const [p0, n0] = at(r);
      const [p1, n1] = at(r + 1);
      return [V.lerp(p0, p1, fr), V.norm(V.lerp(n0, n1, fr))];
    }

    function ribbon(geo, pts, X, N, lift, mem, obstacles) {
      const arr = geo.attributes.position.array;
      const S = pts.map(([th, s]) => surface(th, s, X, N, pts.outer));
      const hw = LAPEL.w / 2;
      const band = S.map(([p, n], i) => {
        const a = S[Math.max(0, i - 1)][0];
        const b = S[Math.min(S.length - 1, i + 1)][0];
        const tan = V.norm(V.sub(b, a));
        return { p, n, w: V.norm(V.cross(n, tan)) };
      });
      // how far each edge sits off the jacket: `lift`, unless a limb is in the way (gi-drape.js)
      const off = window.GiDrape.band(mem, band, obstacles, { lift, th: LAPEL.th, hw });
      band.forEach(({ p, n, w }, i) => {
        // across the band: bottom-right, top-right, top-left, bottom-left (normals face out)
        const q = [
          V.madd(V.madd(p, n, off[i * 4]), w, hw),
          V.madd(V.madd(p, n, off[i * 4 + 1]), w, hw * 0.92),
          V.madd(V.madd(p, n, off[i * 4 + 2]), w, -hw * 0.92),
          V.madd(V.madd(p, n, off[i * 4 + 3]), w, -hw),
        ];
        q.forEach((v, k) => arr.set(v, (i * 4 + k) * 3));
      });
      Geo.update(geo);
    }

    return { group, parts, cloths, tubes, anchor, step, reset, settle, sync, setLook, mats, hold, nearest, area, PIECES };
  }

  /** n points evenly spaced (in angle/s units) along a polyline of [angle, s] */
  function resample(path, n, outer) {
    const seg = [];
    let total = 0;
    for (let i = 1; i < path.length; i++) {
      const l = Math.hypot((path[i][0] - path[i - 1][0]) * 0.17, path[i][1] - path[i - 1][1]);
      seg.push(l);
      total += l;
    }
    const out = [];
    for (let k = 0; k < n; k++) {
      let d = (k / (n - 1)) * total;
      let i = 0;
      while (i < seg.length - 1 && d > seg[i]) d -= seg[i++];
      const t = seg[i] > 0 ? Math.min(1, d / seg[i]) : 0;
      out.push([path[i][0] + (path[i + 1][0] - path[i][0]) * t, path[i][1] + (path[i + 1][1] - path[i][1]) * t]);
    }
    out.outer = outer;
    return out;
  }

  window.GiGarments = { create, bind, inV, holeAt, cutAt, upperLapel, JROWS, YOKE, BELT_S, JPROF, SLEEVE, TROUSER };
})();
