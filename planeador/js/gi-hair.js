/*
 * Gi figures - hair with physics.
 *   - the man: his hair rides the head, but its outer part hangs off a damped spring (one extra
 *     bone), so it lags, bounces and settles when the head moves; the beard stays put
 *   - the woman: a tight cap rides the head and a ponytail hangs from the hair tie - a chain of
 *     particles with gravity, inertia, air drag and a little stiffness near the tie, bouncing off
 *     her head, neck and back, the other player and the mat; drawn as a tapered, slightly twisted
 *     lock of hair with a red tie (FEU red)
 * rig(kind, look) -> { extraBones, meshes(kind, mat), extras(mat), step(S, dt, cols), reset(S, cols) }
 * S: the character's bone affines this frame (gi-character.js); step/reset return the extra bones'.
 */
(() => {
  const T = window.THREE;
  const V = window.GiV;
  const Geo = window.GiGeo;
  const G = -9.81;
  const apply = (a, v) => [a.m[0] * v[0] + a.m[1] * v[1] + a.m[2] * v[2] + a.t[0], a.m[3] * v[0] + a.m[4] * v[1] + a.m[5] * v[2] + a.t[1], a.m[6] * v[0] + a.m[7] * v[1] + a.m[8] * v[2] + a.t[2]];
  const turn = (a, v) => [a.m[0] * v[0] + a.m[1] * v[1] + a.m[2] * v[2], a.m[3] * v[0] + a.m[4] * v[1] + a.m[5] * v[2], a.m[6] * v[0] + a.m[7] * v[1] + a.m[8] * v[2]];

  /**
   * the hair's geometry skinned like the scalp under it (m.ji / m.jw, gi-character.js scalp()),
   * with `spring(i)` of each vertex's weight handed to the spring bone (the 4 strongest kept)
   */
  function skinnedGeometry(m, springBone = -1, spring = () => 0) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(m.pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(m.nrm, 3, true));
    const ji = new Uint16Array(m.count * 4);
    const jw = new Float32Array(m.count * 4);
    for (let i = 0; i < m.count; i++) {
      const s = springBone >= 0 ? spring(i) : 0;
      const infl = [];
      for (let q = 0; q < 4; q++) if (m.jw[i * 4 + q]) infl.push([m.ji[i * 4 + q], (m.jw[i * 4 + q] / 255) * (1 - s)]);
      if (s > 0) infl.push([springBone, s]);
      infl.sort((a, b) => b[1] - a[1]);
      const top = infl.slice(0, 4);
      const sum = top.reduce((a, [, w]) => a + w, 0) || 1;
      top.forEach(([b, w], k) => {
        ji[i * 4 + k] = b;
        jw[i * 4 + k] = w / sum;
      });
    }
    g.setAttribute('skinIndex', new T.BufferAttribute(ji, 4));
    g.setAttribute('skinWeight', new T.BufferAttribute(jw, 4));
    g.setIndex(new T.BufferAttribute(m.idx, 1));
    return g;
  }

  // ---------------------------------------------------------------- the man: spring hair
  function springHair(kind) {
    const head = kind.bi.Head;
    const spring = kind.nbones; // the extra bone, after the character's own
    const up = V.norm(V.sub(kind.skull, kind.B('neck_01')));
    const anchor = V.madd(kind.skull, up, 0.09);
    const K = 260; // 1/s^2: stiff, light hair
    const ZETA = 0.32; // underdamped: a couple of small bounces
    const MAX = 0.012; // m (more, and the hair would lift off the scalp)
    let p = null;
    let v = [0, 0, 0];
    // how far the scalp is from the skull's centre: the hair's innermost layer
    let scalp = Infinity;
    kind.hair.forEach((m) => {
      if (m.name === 'Hair_Beard') return;
      for (let i = 0; i < m.count; i++) scalp = Math.min(scalp, V.dist([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], kind.skull));
    });
    /** how much of a hair vertex rides the spring: only the hair standing off the scalp swings
     *  (more at the top and the fringe); the layer lying on the scalp stays put with it */
    function springWeight(m) {
      return (i) => {
        const q = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]];
        const r = V.dist(q, kind.skull) - scalp;
        const top = V.dot(V.norm(V.sub(q, kind.skull)), up);
        return Math.min(0.8, V.smooth(0.012, 0.04, r) * (0.5 + 0.5 * V.smooth(-0.2, 0.6, top)));
      };
    }
    function bone(S) {
      const h = S[head];
      const target = apply(h, anchor);
      if (!p) p = target.slice();
      const off = V.sub(p, target);
      return [{ m: h.m, t: V.add(h.t, off) }];
    }
    return {
      extraBones: 1,
      meshes: (k) => k.hair.map((m) => (m.name === 'Hair_Beard' ? skinnedGeometry(m) : skinnedGeometry(m, spring, springWeight(m)))),
      extras: () => [],
      step(S, dt) {
        const target = apply(S[head], anchor);
        if (!p) p = target.slice();
        const n = Math.max(1, Math.ceil(dt / 0.004));
        const h = dt / n;
        const c = 2 * ZETA * Math.sqrt(K);
        for (let s = 0; s < n; s++) {
          for (let d = 0; d < 3; d++) {
            const a = K * (target[d] - p[d]) - c * v[d] + (d === 1 ? G * 0.12 : 0);
            v[d] += a * h;
            p[d] += v[d] * h;
          }
        }
        const off = V.sub(p, target);
        const l = V.len(off);
        if (l > MAX) {
          p = V.madd(target, off, MAX / l);
          v = V.mul(v, 0.5);
        }
        return bone(S);
      },
      reset(S) {
        p = apply(S[head], anchor);
        v = [0, 0, 0];
        return bone(S);
      },
    };
  }

  // ---------------------------------------------------------------- the woman: ponytail
  const PONY = { n: 9, seg: 0.042, radius: 0.02, cols: 14, sub: 2 };
  const THICK = [[0, 0.016], [0.1, 0.03], [0.35, 0.028], [0.7, 0.02], [0.92, 0.009], [1, 0.003]];

  function ponytail(kind) {
    const head = kind.bi.Head;
    const up = V.norm(V.sub(kind.skull, kind.B('neck_01')));
    // the model faces +z: the back of its head is -z
    const fwd = V.ortho([0, 0, 1], up);
    const tie = V.madd(V.madd(kind.skull, fwd, -0.098), up, 0.035);
    const exit = V.norm(V.madd(V.mul(fwd, -0.8), up, -0.55));
    const n = PONY.n;
    const x = new Float32Array(n * 3);
    const p = new Float32Array(n * 3);
    let ready = false;
    const rings = (n - 1) * 2 + 1;
    const geo = Geo.grid(PONY.cols, rings + 1, { wrap: true });
    let mesh = null;
    let tieMesh = null;

    const root = (S) => apply(S[head], tie);
    const exitDir = (S) => V.norm(turn(S[head], exit));

    function hang(S) {
      const r = root(S);
      const e = exitDir(S);
      for (let i = 0; i < n; i++) {
        const q = V.madd(r, V.norm(V.lerp(e, [0, -1, 0], Math.min(1, i / 4))), i * PONY.seg);
        x.set(q, i * 3);
        p.set(q, i * 3);
      }
    }

    function simulate(S, dt, cols, iters = 2) {
      const r = root(S);
      const e = exitDir(S);
      const sub = Math.max(1, Math.ceil(dt / 0.006));
      const h = dt / sub;
      const keep = Math.exp(-1.8 * h);
      const g = G * h * h;
      const caps = cols.filter((c) => !(c.own && c.a === c.b)); // own head handled below
      const skull = apply(S[head], kind.skull);
      for (let s = 0; s < sub; s++) {
        for (let i = 1; i < n; i++) {
          const k = i * 3;
          for (let d = 0; d < 3; d++) {
            const v = (x[k + d] - p[k + d]) * keep + (d === 1 ? g : 0);
            p[k + d] = x[k + d];
            x[k + d] += v;
          }
        }
        x.set(r, 0);
        p.set(r, 0);
        for (let it = 0; it < iters; it++) {
          // near the tie the hair keeps pointing out of it
          const want = V.madd(r, e, PONY.seg);
          for (let d = 0; d < 3; d++) x[3 + d] += (want[d] - x[3 + d]) * 0.55;
          const want2 = V.madd(want, e, PONY.seg * 0.9);
          for (let d = 0; d < 3; d++) x[6 + d] += (want2[d] - x[6 + d]) * 0.12;
          for (let i = 0; i + 1 < n; i++) link(i, i + 1, PONY.seg, i === 0 ? 1 : 0.5, 1);
          for (let i = 0; i + 2 < n; i++) link(i, i + 2, PONY.seg * 1.9, i === 0 ? 1 : 0.5, 0.18);
        }
        for (let i = 2; i < n; i++) collide(i, caps, skull);
      }
    }

    /** keep particles i, j at distance len; wi = share moved by i (j moves the rest), k = stiffness */
    function link(i, j, len, wi, k) {
      const a = i * 3;
      const b = j * 3;
      const dx = x[b] - x[a];
      const dy = x[b + 1] - x[a + 1];
      const dz = x[b + 2] - x[a + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9;
      const c = ((d - len) / d) * k;
      const ai = i === 0 ? 0 : 1 - wi;
      const bj = i === 0 ? 1 : wi;
      x[a] += dx * c * ai;
      x[a + 1] += dy * c * ai;
      x[a + 2] += dz * c * ai;
      x[b] -= dx * c * bj;
      x[b + 1] -= dy * c * bj;
      x[b + 2] -= dz * c * bj;
    }

    function collide(i, caps, skull) {
      const k = i * 3;
      const rad = PONY.radius;
      const push = (cx, cy, cz, r) => {
        const dx = x[k] - cx;
        const dy = x[k + 1] - cy;
        const dz = x[k + 2] - cz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= r * r || d2 < 1e-12) return;
        const d = Math.sqrt(d2);
        const s = (r - d) / d;
        x[k] += dx * s;
        x[k + 1] += dy * s;
        x[k + 2] += dz * s;
        // no bounce: lose the speed into the surface and some of the sliding
        for (let q = 0; q < 3; q++) p[k + q] += (x[k + q] - p[k + q]) * 0.3;
      };
      push(skull[0], skull[1], skull[2], 0.1 + rad);
      for (let c = 0; c < caps.length; c++) {
        const q = caps[c];
        const bx = q.b[0] - q.a[0];
        const by = q.b[1] - q.a[1];
        const bz = q.b[2] - q.a[2];
        const bb = bx * bx + by * by + bz * bz;
        let t = bb > 1e-9 ? ((x[k] - q.a[0]) * bx + (x[k + 1] - q.a[1]) * by + (x[k + 2] - q.a[2]) * bz) / bb : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        push(q.a[0] + bx * t, q.a[1] + by * t, q.a[2] + bz * t, q.ra + (q.rb - q.ra) * t + rad + (q.own ? 0.025 : 0.02));
      }
      if (x[k + 1] < rad) {
        x[k + 1] = rad;
        p[k] += (x[k] - p[k]) * 0.6;
        p[k + 2] += (x[k + 2] - p[k + 2]) * 0.6;
      }
    }

    /** the lock: rings along a smoothed chain, tapering, slightly twisted strands */
    function draw(S) {
      const pts = [];
      const P = (i) => [x[i * 3], x[i * 3 + 1], x[i * 3 + 2]];
      for (let i = 0; i + 1 < n; i++) {
        const a = P(Math.max(0, i - 1));
        const b = P(i);
        const c = P(i + 1);
        const d = P(Math.min(n - 1, i + 2));
        pts.push(b);
        pts.push([0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * 0.5 + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * 0.25 + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * 0.125)));
      }
      pts.push(P(n - 1));
      const arr = geo.attributes.position.array;
      let side = V.norm(turn(S[head], [1, 0, 0]));
      const total = pts.length - 1;
      for (let r = 0; r <= total; r++) {
        const a = pts[Math.max(0, r - 1)];
        const b = pts[Math.min(total, r + 1)];
        const t = V.norm(V.sub(b, a), [0, -1, 0]);
        side = V.ortho(side, t, [1, 0, 0]); // carried along the lock (no sudden twist)
        const other = V.cross(t, side);
        const u = r / total;
        const rad = Geo.profile(THICK, u)[0];
        for (let c = 0; c < PONY.cols; c++) {
          const th = (c / PONY.cols) * Math.PI * 2;
          const strand = 1 + 0.08 * Math.sin(th * 6 + u * 4);
          const q = V.madd(V.madd(pts[r], side, Math.cos(th) * rad * strand), other, Math.sin(th) * rad * strand * 0.8);
          arr.set(q, (r * PONY.cols + c) * 3);
        }
      }
      // close the tip
      for (let c = 0; c < PONY.cols; c++) arr.set(pts[total], ((total + 1) * PONY.cols + c) * 3);
      Geo.update(geo);
      if (tieMesh) {
        const t0 = V.norm(V.sub(pts[1], pts[0]), [0, -1, 0]);
        const sd = V.ortho(turn(S[head], [1, 0, 0]), t0, [1, 0, 0]);
        Geo.place(tieMesh, { o: V.madd(pts[0], t0, 0.006), x: sd, y: V.cross(t0, sd), z: t0 });
      }
    }

    return {
      extraBones: 0,
      meshes: (k) => k.hair.map((m) => skinnedGeometry(m)),
      extras(mat) {
        mesh = new T.Mesh(geo, mat);
        mesh.frustumCulled = false;
        tieMesh = Geo.rigid(new T.TorusGeometry(0.017, 0.0065, 8, 18), window.GiToon.material('#d90e14', { rim: 0.2 }));
        tieMesh.frustumCulled = false;
        return [mesh, tieMesh];
      },
      step(S, dt, cols) {
        if (!ready) {
          hang(S);
          ready = true;
        }
        simulate(S, dt, cols);
        draw(S);
        return [];
      },
      reset(S, cols) {
        hang(S);
        ready = true;
        for (let k = 0; k < 40; k++) simulate(S, 1 / 60, cols);
        draw(S);
        return [];
      },
    };
  }

  function rig(kind) {
    return kind.name === 'female' ? ponytail(kind) : springHair(kind);
  }

  window.GiHair = { rig };
})();
