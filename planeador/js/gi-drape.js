/*
 * Gi figures - draping the lapels over limbs. The lapels are thick bands laid on the jacket
 * (gi-garments.js), not simulated, so on their own they would run straight through whatever comes
 * into the chest: the root of a raised sleeve, the other player's arm or leg, a foot, a head. Along
 * a band, sample by sample, lines through it (at both edges and down the middle, along the
 * jacket's normal) find where it would be inside one of those, and the band moves out the shorter
 * way:
 *   - over: it lifts onto the limb and lies on it, easing up and back down either side the way
 *     cloth drapes over something
 *   - under: it is pressed flat between the limb and the chest and goes in under it, sloping
 *     down to it either side rather than stepping
 * Limbs stacked on each other count as one (the band clears them all, or goes under them all). A
 * whole crossing (the run of samples in the way) goes the same way, and keeps the way it went the
 * frame before for as long as it lasts, so a band never flips through a limb. It never lifts more
 * than OVER off the chest (past that it goes under instead), and going under it sinks no deeper
 * than DEEP below the jacket - the jacket and the limb hide it from there on.
 *   GiDrape.tube(cloth, cols, from)      a garment's tube of cloth (sleeve, trouser leg) from row
 *                                        `from` on, closed off at both ends
 *   GiDrape.capsule(col, gap)            a GiRig collider (a foot, the head)
 *   GiDrape.memo()                       one band's memory of the way each crossing went
 *   GiDrape.band(memo, S, obstacles, o)  per sample, how far the band's edges sit off the jacket
 */
(() => {
  const NEAR = 0.12; // m either side of the band within which a limb counts as touching it
  const HYST = 0.03; // m a crossing's way must get worse than the other before it changes
  const OVER = 0.05; // m the most a band lifts off the jacket to lie over a limb
  const DEEP = 0.02; // m below the jacket a band pressed under a limb goes down to at most
  const LINES = [1, 0, -1]; // where the lines run: right edge, middle, left edge (half-widths)
  const EPS = 1e-12;

  // ---------------------------------------------------------------- obstacles
  /** a tube of cloth: `cols` particles round, rows down the limb; rows before `from` are left out */
  function tube(cloth, cols, from = 0, gap = 0.002) {
    const rows = cloth.n / cols;
    return {
      tube: true, cloth, cols, rows, from, gap,
      cen: new Float32Array(rows * 3), rad: new Float32Array(rows), seg: new Float32Array(rows * 4), o: [0, 0, 0], r: 0,
    };
  }

  /** ring centres and sizes, a bounding sphere per stretch between two rings and one for it all */
  function prepTube(ob) {
    const { cloth, cols, rows, from, cen, rad, seg } = ob;
    const X = cloth.x;
    const o = [0, 0, 0];
    for (let r = from; r < rows; r++) {
      let cx = 0;
      let cy = 0;
      let cz = 0;
      for (let k = 0; k < cols; k++) {
        const i = (r * cols + k) * 3;
        cx += X[i];
        cy += X[i + 1];
        cz += X[i + 2];
      }
      cen[r * 3] = cx / cols;
      cen[r * 3 + 1] = cy / cols;
      cen[r * 3 + 2] = cz / cols;
      let m = 0;
      for (let k = 0; k < cols; k++) {
        const i = (r * cols + k) * 3;
        m = Math.max(m, (X[i] - cen[r * 3]) ** 2 + (X[i + 1] - cen[r * 3 + 1]) ** 2 + (X[i + 2] - cen[r * 3 + 2]) ** 2);
      }
      rad[r] = Math.sqrt(m);
      for (let d = 0; d < 3; d++) o[d] += cen[r * 3 + d] / (rows - from);
    }
    let all = 0;
    for (let r = from; r < rows; r++) {
      all = Math.max(all, Math.hypot(cen[r * 3] - o[0], cen[r * 3 + 1] - o[1], cen[r * 3 + 2] - o[2]) + rad[r]);
      if (r === rows - 1) break;
      const mx = (cen[r * 3] + cen[r * 3 + 3]) / 2;
      const my = (cen[r * 3 + 1] + cen[r * 3 + 4]) / 2;
      const mz = (cen[r * 3 + 2] + cen[r * 3 + 5]) / 2;
      let m = 0;
      for (let k = r * cols; k < (r + 2) * cols; k++) m = Math.max(m, (X[k * 3] - mx) ** 2 + (X[k * 3 + 1] - my) ** 2 + (X[k * 3 + 2] - mz) ** 2);
      seg.set([mx, my, mz, Math.sqrt(m)], r * 4);
    }
    ob.o = o;
    ob.r = all;
  }

  /** a capsule (GiRig collider { a, b, ra, rb }) as a row of spheres along it */
  function capsule(col, gap = 0.004) {
    const len = Math.hypot(col.b[0] - col.a[0], col.b[1] - col.a[1], col.b[2] - col.a[2]);
    const n = Math.max(1, Math.ceil(len / (0.5 * Math.min(col.ra, col.rb))));
    const sph = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      sph.push([[0, 1, 2].map((d) => col.a[d] + (col.b[d] - col.a[d]) * t), col.ra + (col.rb - col.ra) * t]);
    }
    const o = [0, 1, 2].map((d) => (col.a[d] + col.b[d]) / 2);
    return { tube: false, sph, gap, o, r: len / 2 + Math.max(col.ra, col.rb) };
  }

  // ---------------------------------------------------------------- a line through an obstacle
  const HITS = [];

  /** Moller-Trumbore: where the line q + t d crosses triangle (A[a], B[b], C[c]), into HITS */
  function tri(A, a, B, b, C, c, q, d) {
    const e1x = B[b] - A[a];
    const e1y = B[b + 1] - A[a + 1];
    const e1z = B[b + 2] - A[a + 2];
    const e2x = C[c] - A[a];
    const e2y = C[c + 1] - A[a + 1];
    const e2z = C[c + 2] - A[a + 2];
    const px = d[1] * e2z - d[2] * e2y;
    const py = d[2] * e2x - d[0] * e2z;
    const pz = d[0] * e2y - d[1] * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (det > -EPS && det < EPS) return;
    const inv = 1 / det;
    const tx = q[0] - A[a];
    const ty = q[1] - A[a + 1];
    const tz = q[2] - A[a + 2];
    const u = (tx * px + ty * py + tz * pz) * inv;
    if (u < 0 || u > 1) return;
    const qx = ty * e1z - tz * e1y;
    const qy = tz * e1x - tx * e1z;
    const qz = tx * e1y - ty * e1x;
    const v = (d[0] * qx + d[1] * qy + d[2] * qz) * inv;
    if (v < 0 || u + v > 1) return;
    HITS.push((e2x * qx + e2y * qy + e2z * qz) * inv);
  }

  /** does the (infinite) line q + t d pass within r of point c? */
  const near = (q, d, cx, cy, cz, r) => {
    const mx = cx - q[0];
    const my = cy - q[1];
    const mz = cz - q[2];
    const along = mx * d[0] + my * d[1] + mz * d[2];
    return mx * mx + my * my + mz * mz - along * along <= r * r;
  };

  /**
   * where the line q + t d (unit d) is inside the obstacle, between lo and hi: [first t, last t]
   * of the stretches inside that reach into [lo, hi], or null
   */
  function cross(ob, q, d, lo, hi) {
    let t0 = Infinity;
    let t1 = -Infinity;
    if (!ob.tube) {
      ob.sph.forEach(([c, r]) => {
        const mx = c[0] - q[0];
        const my = c[1] - q[1];
        const mz = c[2] - q[2];
        const along = mx * d[0] + my * d[1] + mz * d[2];
        const h2 = r * r - (mx * mx + my * my + mz * mz - along * along);
        if (h2 <= 0) return;
        const h = Math.sqrt(h2);
        if (along + h < lo || along - h > hi) return;
        t0 = Math.min(t0, along - h);
        t1 = Math.max(t1, along + h);
      });
      return t0 < t1 ? [t0, t1] : null;
    }
    const { cloth, cols, rows, from, cen, rad, seg } = ob;
    const X = cloth.x;
    HITS.length = 0;
    for (let r = from; r < rows - 1; r++) {
      if (!near(q, d, seg[r * 4], seg[r * 4 + 1], seg[r * 4 + 2], seg[r * 4 + 3])) continue;
      for (let k = 0; k < cols; k++) {
        const a = (r * cols + k) * 3;
        const b = (r * cols + ((k + 1) % cols)) * 3;
        const c = a + cols * 3;
        const e = b + cols * 3;
        tri(X, a, X, b, X, c, q, d);
        tri(X, b, X, e, X, c, q, d);
      }
    }
    // the open ends closed off with a fan round the ring's centre
    [from, rows - 1].forEach((r) => {
      if (!near(q, d, cen[r * 3], cen[r * 3 + 1], cen[r * 3 + 2], rad[r])) return;
      for (let k = 0; k < cols; k++) tri(cen, r * 3, X, (r * cols + k) * 3, X, (r * cols + ((k + 1) % cols)) * 3, q, d);
    });
    if (HITS.length < 2) return null;
    HITS.sort((x, y) => x - y);
    // a line through an edge two triangles share crosses once
    let n = 1;
    for (let k = 1; k < HITS.length; k++) if (HITS[k] - HITS[n - 1] > 1e-7) HITS[n++] = HITS[k];
    if (n % 2) return null;
    for (let k = 0; k < n; k += 2) {
      if (HITS[k + 1] < lo || HITS[k] > hi) continue;
      t0 = Math.min(t0, HITS[k]);
      t1 = Math.max(t1, HITS[k + 1]);
    }
    return t0 < t1 ? [t0, t1] : null;
  }

  // ---------------------------------------------------------------- a band
  const memo = () => ({ side: new Int8Array(0), out: null, up: null, down: null, t: null });

  /**
   * lift neighbours of a lifted stretch (sign 1), or press those of a pressed one (sign -1), so the
   * band eases onto and off a limb instead of stepping (change <= slope x distance)
   */
  function ease(f, S, slope, sign = 1) {
    const n = S.length;
    const step = (i, j) => {
      const d = Math.hypot(S[i].p[0] - S[j].p[0], S[i].p[1] - S[j].p[1], S[i].p[2] - S[j].p[2]) * slope;
      for (let e = 0; e < 2; e++) {
        f[i * 2 + e] = sign > 0 ? Math.max(f[i * 2 + e], f[j * 2 + e] - d) : Math.min(f[i * 2 + e], f[j * 2 + e] + d);
      }
    };
    for (let i = 1; i < n; i++) step(i, i - 1);
    for (let i = n - 2; i >= 0; i--) step(i, i + 1);
  }

  const IVS = [];
  /**
   * along one line: the stretch [A, B] the band can't be in - every obstacle's inside (plus its
   * gap) that the band's span [lo, hi] runs into, together with any others closer than the band's
   * thickness to it (the band couldn't fit between) - or null when the band is clear
   */
  function blocked(obstacles, live, q, d, lo, hi, th) {
    IVS.length = 0;
    for (let j = 0; j < obstacles.length; j++) {
      if (!live[j]) continue;
      const ob = obstacles[j];
      const iv = cross(ob, q, d, lo - NEAR, hi + NEAR);
      if (iv) IVS.push([iv[0] - ob.gap, iv[1] + ob.gap]);
    }
    if (!IVS.length) return null;
    IVS.sort((a, b) => a[0] - b[0]);
    let A = Infinity;
    let B = -Infinity;
    for (const [a, b] of IVS) if (b > lo && a < hi) {
      A = Math.min(A, a);
      B = Math.max(B, b);
    }
    if (A > B) return null;
    // grow over neighbours the band would not fit next to
    let grown = true;
    while (grown) {
      grown = false;
      for (const [a, b] of IVS) {
        if (b > B && a < B + th) {
          B = b;
          grown = true;
        }
        if (a < A && b > A - th) {
          A = a;
          grown = true;
        }
      }
    }
    return [A, B];
  }

  /**
   * S: the band's samples [{ p, n, w }] (point on the jacket, its outward normal, unit vector
   * across the band to its right edge); obstacles: tubes and capsules; o: { lift, th, hw } - where
   * the band sits off the jacket, its thickness and half-width; slope: how steeply it rises onto a
   * limb; thin: how thin a band pressed under one gets.
   * Returns per sample [bottom right, top right, top left, bottom left]: offsets along the normal.
   */
  function band(mem, S, obstacles, { lift, th, hw, slope = 0.9, thin = 0.002 }) {
    const n = S.length;
    if (!mem.out || mem.out.length !== n * 4) {
      mem.side = new Int8Array(n);
      mem.out = new Float32Array(n * 4);
      mem.up = new Float32Array(n * 2);
      mem.down = new Float32Array(n * 2);
      mem.t = new Float32Array(n * 6);
    }
    const { side, out, up, down, t: T } = mem;
    up.fill(0);
    down.fill(0);
    const lo = lift;
    const hi = lift + th;
    // the band's reach, to leave out obstacles nowhere near it
    const bc = [0, 0, 0];
    S.forEach(({ p }) => [0, 1, 2].forEach((d) => (bc[d] += p[d] / n)));
    let br = 0;
    S.forEach(({ p }) => (br = Math.max(br, Math.hypot(p[0] - bc[0], p[1] - bc[1], p[2] - bc[2]))));
    br += hw + hi + NEAR;
    const live = obstacles.map((ob) => {
      if (ob.tube) prepTube(ob);
      return Math.hypot(ob.o[0] - bc[0], ob.o[1] - bc[1], ob.o[2] - bc[2]) <= ob.r + br;
    });
    // per sample and line: the stretch the band can't be in, if it is in the way
    const q = [0, 0, 0];
    const hit = new Uint8Array(n);
    if (live.some(Boolean)) {
      for (let i = 0; i < n; i++) {
        const { p, n: nn, w } = S[i];
        for (let l = 0; l < 3; l++) {
          for (let d = 0; d < 3; d++) q[d] = p[d] + w[d] * LINES[l] * hw;
          const bl = blocked(obstacles, live, q, nn, lo, hi, th);
          T[i * 6 + l * 2] = bl ? bl[0] : NaN;
          T[i * 6 + l * 2 + 1] = bl ? bl[1] : NaN;
          if (bl) hit[i] = 1;
        }
      }
    }
    // each run of samples in the way goes one way: over (lifted onto it) or under (pressed below it)
    for (let i = 0; i < n;) {
      if (!hit[i]) {
        side[i++] = 0;
        continue;
      }
      let k = i;
      while (k < n && hit[k]) k++;
      let over = 0;
      let under = 0;
      let was = 0;
      for (let r = i; r < k; r++) {
        was += side[r];
        for (let l = 0; l < 3; l++) {
          const a = T[r * 6 + l * 2];
          if (a !== a) continue;
          over = Math.max(over, T[r * 6 + l * 2 + 1] - lo);
          under = Math.max(under, hi - Math.max(a, -DEEP));
        }
      }
      let way = over <= under ? 1 : -1;
      if (was > 0 && over <= under + HYST) way = 1;
      else if (was < 0 && under <= over + HYST) way = -1;
      if (over > OVER) way = -1;
      for (let r = i; r < k; r++) {
        side[r] = way;
        // the right edge clears its own line and the middle one, the left edge likewise
        for (let e = 0; e < 2; e++) {
          [e ? 2 : 0, 1].forEach((l) => {
            const a = T[r * 6 + l * 2];
            if (a !== a) return;
            if (way > 0) up[r * 2 + e] = Math.max(up[r * 2 + e], T[r * 6 + l * 2 + 1] - lo);
            else down[r * 2 + e] = Math.min(down[r * 2 + e], Math.max(a, -DEEP) - hi);
          });
        }
      }
      i = k;
    }
    ease(up, S, slope);
    ease(down, S, slope, -1);
    for (let i = 0; i < n; i++) {
      for (let e = 0; e < 2; e++) {
        let b = lo + up[i * 2 + e];
        let u = b + th;
        if (down[i * 2 + e] < 0) {
          u = Math.min(u, hi + down[i * 2 + e]);
          b = Math.min(b, u - thin);
        }
        out[i * 4 + (e ? 3 : 0)] = b;
        out[i * 4 + (e ? 2 : 1)] = u;
      }
    }
    return out;
  }

  /** bring a tube up to date with its cloth (band() does this for every obstacle it is given) */
  const prepare = (ob) => ob.tube && prepTube(ob);

  window.GiDrape = { tube, capsule, memo, band, cross, prepare };
})();
