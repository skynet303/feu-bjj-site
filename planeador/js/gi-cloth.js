/*
 * Gi figures - cloth: position-based dynamics (Verlet integration + constraint projection) for the
 * gi. Every particle hangs off a point on the body, its anchor, recomputed from the skeleton each
 * frame:
 *   - maxDist: how far it may stray from its anchor (0 = sewn on: collar, shoulders, belt line)
 *   - back: how deep it may sink below its anchor, along the body's outward normal (-1 = free)
 * Edges keep the fabric's length - stretching is stiff, compressing is soft, so the fabric
 * buckles into folds instead of shrinking. Gravity, inertia and a little air drag give it weight
 * and swing; capsules (both players' limbs and torsos) and the mat keep it out of bodies.
 * Order per substep: move, keep lengths, collide, then stay attached (attachment wins, so nothing
 * can pull a garment off the body).
 */
(() => {
  const G = -9.81;
  const MAX_STEP = 0.05; // metres a particle may move in one substep (stops blow-ups)

  /**
   * opts: { drag (1/s), thickness (m), stiff: { stretch, compress, shear, bend } (0..1),
   *         inflate: { limb, torso, other } (m added to colliders for this garment) }
   */
  function create(n, opts) {
    return {
      n,
      x: new Float32Array(n * 3),
      p: new Float32Array(n * 3),
      a0: new Float32Array(n * 3), // anchors at the previous frame
      a1: new Float32Array(n * 3), // anchors now
      an: new Float32Array(n * 3), // outward normal at the anchor
      maxDist: new Float32Array(n),
      back: new Float32Array(n).fill(-1),
      coll: new Uint8Array(n), // 1 = collides with bodies and the mat
      edges: null,
      rest: null,
      kind: null,
      opts: { drag: 2.2, thickness: 0.007, stiff: { stretch: 1, compress: 0.12, shear: 0.5, bend: 0.12 }, inflate: { limb: 0.008, torso: 0.008, other: 0.015 }, ...opts },
    };
  }

  const KINDS = ['stretch', 'shear', 'bend'];

  /** edges: flat [i, j, kind, ...] with kind 0 = structural, 1 = shear, 2 = bend */
  function setEdges(c, list) {
    const m = list.length / 3;
    c.edges = new Uint32Array(m * 2);
    c.kind = new Uint8Array(m);
    c.rest = new Float32Array(m);
    for (let e = 0; e < m; e++) {
      c.edges[e * 2] = list[e * 3];
      c.edges[e * 2 + 1] = list[e * 3 + 1];
      c.kind[e] = list[e * 3 + 2];
    }
  }

  /** rest lengths from anchor positions (call with the anchors of a neutral pose), scaled by slack */
  function setRest(c, anchors, slack = 1) {
    const E = c.edges;
    for (let e = 0; e < c.rest.length; e++) {
      const i = E[e * 2] * 3;
      const j = E[e * 2 + 1] * 3;
      c.rest[e] = Math.hypot(anchors[i] - anchors[j], anchors[i + 1] - anchors[j + 1], anchors[i + 2] - anchors[j + 2]) * slack;
    }
  }

  /** snap to the anchors, at rest */
  function reset(c) {
    c.x.set(c.a1);
    c.p.set(c.a1);
    c.a0.set(c.a1);
  }

  /** new anchors for this frame (the old ones are kept to interpolate substeps) */
  function beginFrame(c) {
    c.a0.set(c.a1);
  }

  /**
   * Advance by dt in `sub` substeps; cols: colliders [{ a, b, ra, rb, torso, own }] where own
   * says whether it belongs to this garment's wearer.
   */
  function step(c, dt, sub, iters, cols) {
    const { x, p, a0, a1, maxDist, n } = c;
    const o = c.opts;
    const h = dt / sub;
    const keep = Math.exp(-o.drag * h);
    const g = G * h * h;
    const caps = prepColliders(c, cols);
    if (!c.k) prepare(c);
    for (let k = 1; k <= sub; k++) {
      const t = k / sub;
      // integrate (pinned particles ride their anchors)
      for (let i = 0; i < n; i++) {
        const i3 = i * 3;
        if (maxDist[i] <= 0) {
          for (let d = 0; d < 3; d++) {
            const a = a0[i3 + d] + (a1[i3 + d] - a0[i3 + d]) * t;
            p[i3 + d] = a;
            x[i3 + d] = a;
          }
          continue;
        }
        let vx = (x[i3] - p[i3]) * keep;
        let vy = (x[i3 + 1] - p[i3 + 1]) * keep + g;
        let vz = (x[i3 + 2] - p[i3 + 2]) * keep;
        const v2 = vx * vx + vy * vy + vz * vz;
        if (v2 > MAX_STEP * MAX_STEP) {
          const s = MAX_STEP / Math.sqrt(v2);
          vx *= s;
          vy *= s;
          vz *= s;
        }
        p[i3] = x[i3];
        p[i3 + 1] = x[i3 + 1];
        p[i3 + 2] = x[i3 + 2];
        x[i3] += vx;
        x[i3 + 1] += vy;
        x[i3 + 2] += vz;
      }
      for (let it = 0; it < iters; it++) solveEdges(c);
      collide(c, caps);
      attach(c, t);
    }
  }

  /** per-edge stiffness (stretched / compressed) and share of the correction for each end */
  function prepare(c) {
    const st = c.opts.stiff;
    const m = c.rest.length;
    const E = c.edges;
    c.k = new Float32Array(m * 2);
    c.wi = new Float32Array(m);
    c.wj = new Float32Array(m);
    for (let e = 0; e < m; e++) {
      const kind = c.kind[e];
      c.k[e * 2] = kind === 0 ? st.stretch : kind === 1 ? st.shear : st.bend;
      c.k[e * 2 + 1] = kind === 2 ? st.bend : st.compress;
      const fi = c.maxDist[E[e * 2]] > 0 ? 1 : 0;
      const fj = c.maxDist[E[e * 2 + 1]] > 0 ? 1 : 0;
      const w = fi + fj;
      c.wi[e] = w ? fi / w : 0;
      c.wj[e] = w ? fj / w : 0;
    }
  }

  function solveEdges(c) {
    const { x, edges: E, rest, k, wi, wj } = c;
    const m = rest.length;
    for (let e = 0; e < m; e++) {
      const a = wi[e];
      const b = wj[e];
      if (a + b === 0) continue;
      const i3 = E[e * 2] * 3;
      const j3 = E[e * 2 + 1] * 3;
      const dx = x[j3] - x[i3];
      const dy = x[j3 + 1] - x[i3 + 1];
      const dz = x[j3 + 2] - x[i3 + 2];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < 1e-14) continue;
      const d = Math.sqrt(d2);
      const r = rest[e];
      // stretched: full stiffness of its kind; compressed: soft, so the fabric folds
      const s = (d > r ? k[e * 2] : k[e * 2 + 1]) * (d - r) / d;
      const sa = s * a;
      const sb = s * b;
      x[i3] += dx * sa;
      x[i3 + 1] += dy * sa;
      x[i3 + 2] += dz * sa;
      x[j3] -= dx * sb;
      x[j3 + 1] -= dy * sb;
      x[j3 + 2] -= dz * sb;
    }
  }

  /** colliders near this garment, with this garment's inflation: flat [ax ay az bx by bz bb ra rb] each */
  function prepColliders(c, cols) {
    const { a1, n } = c;
    // the garment's bounds (anchors + slack)
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    let slack = 0;
    for (let i = 0; i < n; i++) {
      if (!c.coll[i]) continue;
      for (let d = 0; d < 3; d++) {
        const v = a1[i * 3 + d];
        if (v < lo[d]) lo[d] = v;
        if (v > hi[d]) hi[d] = v;
      }
      if (c.maxDist[i] > slack) slack = c.maxDist[i];
    }
    if (!c.caps) c.caps = new Float32Array(64 * 9);
    let count = 0;
    if (lo[0] === Infinity) return 0;
    const inf = c.opts.inflate;
    for (let q = 0; q < cols.length; q++) {
      const col = cols[q];
      const grow = col.own ? (col.torso ? inf.torso : inf.limb) : inf.other;
      if (grow < 0) continue;
      const ra = col.ra + grow;
      const rb = col.rb + grow;
      const r = Math.max(ra, rb) + slack + 0.02;
      let far = false;
      for (let d = 0; d < 3 && !far; d++) {
        far = Math.min(col.a[d], col.b[d]) - r > hi[d] || Math.max(col.a[d], col.b[d]) + r < lo[d];
      }
      if (far || count >= 64) continue;
      const bx = col.b[0] - col.a[0];
      const by = col.b[1] - col.a[1];
      const bz = col.b[2] - col.a[2];
      c.caps.set([col.a[0], col.a[1], col.a[2], bx, by, bz, bx * bx + by * by + bz * bz, ra, rb], count * 9);
      count++;
    }
    return count;
  }

  /**
   * Push particles out of the capsules and the mat. Contact is inelastic with friction: the push
   * adds no speed (no bouncing off bodies), and sliding along the surface is slowed down.
   */
  const FRICTION = { body: 0.3, mat: 0.65 };
  function collide(c, count) {
    const { x, p, coll, n, caps: K } = c;
    const th = c.opts.thickness;
    for (let i = 0; i < n; i++) {
      if (!coll[i]) continue;
      const i3 = i * 3;
      for (let q = 0; q < count; q++) {
        const o = q * 9;
        const px = x[i3] - K[o];
        const py = x[i3 + 1] - K[o + 1];
        const pz = x[i3 + 2] - K[o + 2];
        const bx = K[o + 3];
        const by = K[o + 4];
        const bz = K[o + 5];
        const bb = K[o + 6];
        let t = bb > 1e-9 ? (px * bx + py * by + pz * bz) / bb : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = px - bx * t;
        const dy = py - by * t;
        const dz = pz - bz * t;
        const r = K[o + 7] + (K[o + 8] - K[o + 7]) * t + th;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= r * r || d2 < 1e-12) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const nz = dz / d;
        const push = r - d;
        x[i3] += nx * push;
        x[i3 + 1] += ny * push;
        x[i3 + 2] += nz * push;
        contact(x, p, i3, nx, ny, nz, FRICTION.body);
      }
      // the mat, with plenty of friction so fabric settles where it lands
      if (x[i3 + 1] < th) {
        x[i3 + 1] = th;
        contact(x, p, i3, 0, 1, 0, FRICTION.mat);
      }
    }
  }

  /** after a push along n: drop the velocity along n, and some of the sliding */
  function contact(x, p, i3, nx, ny, nz, mu) {
    const vx = x[i3] - p[i3];
    const vy = x[i3 + 1] - p[i3 + 1];
    const vz = x[i3 + 2] - p[i3 + 2];
    const vn = vx * nx + vy * ny + vz * nz;
    const k = 1 - mu;
    p[i3] = x[i3] - (vx - nx * vn) * k;
    p[i3 + 1] = x[i3 + 1] - (vy - ny * vn) * k;
    p[i3 + 2] = x[i3 + 2] - (vz - nz * vn) * k;
  }

  function attach(c, t) {
    const { x, a0, a1, an, maxDist, back, n } = c;
    for (let i = 0; i < n; i++) {
      const md = maxDist[i];
      if (md <= 0) continue;
      const i3 = i * 3;
      const ax = a0[i3] + (a1[i3] - a0[i3]) * t;
      const ay = a0[i3 + 1] + (a1[i3 + 1] - a0[i3 + 1]) * t;
      const az = a0[i3 + 2] + (a1[i3 + 2] - a0[i3 + 2]) * t;
      let dx = x[i3] - ax;
      let dy = x[i3 + 1] - ay;
      let dz = x[i3 + 2] - az;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > md) {
        const s = md / d;
        dx *= s;
        dy *= s;
        dz *= s;
      }
      if (back[i] >= 0) {
        const nx = an[i3];
        const ny = an[i3 + 1];
        const nz = an[i3 + 2];
        const below = dx * nx + dy * ny + dz * nz + back[i];
        if (below < 0) {
          dx -= nx * below;
          dy -= ny * below;
          dz -= nz * below;
        }
      }
      x[i3] = ax + dx;
      x[i3 + 1] = ay + dy;
      x[i3 + 2] = az + dz;
    }
  }

  /** settle a freshly reset cloth on a still pose (anchors fixed) */
  function settle(c, steps, cols, dt = 1 / 60) {
    for (let s = 0; s < steps; s++) step(c, dt, 1, 2, cols);
  }

  // ---------------------------------------------------------------- grid helpers
  /**
   * Edges for a cols x rows grid (index = row * cols + col). wrap: the last column joins the
   * first (a tube); open(col, row): false where the wrap is cut (a slit), true elsewhere.
   */
  function gridEdges(cols, rows, { wrap = false, cut = null } = {}) {
    const out = [];
    const id = (cc, r) => r * cols + (((cc % cols) + cols) % cols);
    const joined = (cc, r) => wrap || cc < cols - 1 ? !(cut && cut(cc, r)) : false;
    for (let r = 0; r < rows; r++) {
      for (let cc = 0; cc < cols; cc++) {
        const right = cc + 1 < cols || wrap;
        if (right && joined(cc, r)) out.push(id(cc, r), id(cc + 1, r), 0);
        if (r + 1 < rows) out.push(id(cc, r), id(cc, r + 1), 0);
        if (right && r + 1 < rows && joined(cc, r) && joined(cc, r + 1)) {
          out.push(id(cc, r), id(cc + 1, r + 1), 1);
          out.push(id(cc + 1, r), id(cc, r + 1), 1);
        }
        if ((cc + 2 < cols || wrap) && joined(cc, r) && joined(cc + 1, r)) out.push(id(cc, r), id(cc + 2, r), 2);
        if (r + 2 < rows) out.push(id(cc, r), id(cc, r + 2), 2);
      }
    }
    return out;
  }

  /**
   * triangle indices for the same grid (two per cell), wound so that normals point out of the
   * garments (columns run round the body to his right / round the limb from axis a to b, rows run
   * down it): the shadow pass offsets along them, and inward normals made the gi shade itself
   */
  function gridIndex(cols, rows, { wrap = false, cut = null } = {}) {
    const out = [];
    const id = (cc, r) => r * cols + (cc % cols);
    for (let r = 0; r + 1 < rows; r++) {
      for (let cc = 0; cc < (wrap ? cols : cols - 1); cc++) {
        if (cut && (cut(cc, r) || cut(cc, r + 1))) continue;
        const a = id(cc, r);
        const b = id(cc + 1, r);
        const d = id(cc, r + 1);
        const e = id(cc + 1, r + 1);
        out.push(a, b, d, b, e, d);
      }
    }
    return out;
  }

  window.GiCloth = { create, setEdges, setRest, reset, beginFrame, step, settle, gridEdges, gridIndex, KINDS };
})();
