/*
 * Gi figures - geometry helpers:
 *   - grid(): an updatable cols x rows surface (tubes, lofts, cloth), with optional vertex colours
 *   - blob(): a superellipsoid (rounded box / egg / pill) for hands, feet, knot, face parts
 *   - wrap(): a cap shrink-wrapped over a sphere where mask() > 0 (hair, beard) - outside the mask
 *     it sinks under the skull, so its visible edge is a smooth line, not a ragged cut
 *   - profile(): piecewise-linear lookup in tables of [x, a, b, ...] rows
 */
(() => {
  const T = window.THREE;
  const C = window.GiCloth;

  function grid(cols, rows, { wrap = false, cut = null, colors = false } = {}) {
    const g = new T.BufferGeometry();
    const n = cols * rows;
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage));
    if (colors) g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    g.setIndex(C.gridIndex(cols, rows, { wrap, cut }));
    g.boundingSphere = new T.Sphere(new T.Vector3(), 1e4); // updated every frame: never cull
    return g;
  }

  /** copy positions in (Float32Array) and recompute normals */
  function update(g, positions) {
    const pa = g.attributes.position;
    if (positions) pa.array.set(positions);
    pa.needsUpdate = true;
    g.computeVertexNormals();
  }

  function paint(g, colorAt) {
    const ca = g.attributes.color;
    const c = new T.Color();
    for (let i = 0; i < ca.count; i++) {
      c.set(colorAt(i));
      ca.setXYZ(i, c.r, c.g, c.b);
    }
    ca.needsUpdate = true;
  }

  const sp = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);

  /**
   * superellipsoid of half-sizes (x, y, z); e: roundness (1 = ellipsoid, ~0.3 = rounded box);
   * shape(x, y, z) may move each vertex afterwards (taper a foot, flatten a palm)
   */
  function blob(x, y, z, { e = 1, w = 20, h = 14, shape = null } = {}) {
    const g = new T.SphereGeometry(1, w, h);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let v = [sp(p.getX(i), e) * x, sp(p.getY(i), e) * y, sp(p.getZ(i), e) * z];
      if (shape) v = shape(v[0], v[1], v[2]);
      p.setXYZ(i, v[0], v[1], v[2]);
    }
    g.computeVertexNormals();
    return g;
  }

  /** a cap over a sphere of radius r: rises to r * (1 + lift) where mask(dir) is 1, sinks to r * 0.94 where 0 */
  function wrap(r, lift, mask, { w = 48, h = 32, scale = [1, 1, 1] } = {}) {
    const g = new T.SphereGeometry(1, w, h);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const d = [p.getX(i), p.getY(i), p.getZ(i)];
      const k = r * (0.94 + (0.06 + lift) * Math.min(1, Math.max(0, mask(d))));
      p.setXYZ(i, d[0] * k * scale[0], d[1] * k * scale[1], d[2] * k * scale[2]);
    }
    g.computeVertexNormals();
    return g;
  }

  /** rows of [x, ...values] sorted by x: the values at x, linearly interpolated (clamped) */
  function profile(table, x) {
    if (x <= table[0][0]) return table[0].slice(1);
    const last = table[table.length - 1];
    if (x >= last[0]) return last.slice(1);
    let i = 1;
    while (table[i][0] < x) i++;
    const a = table[i - 1];
    const b = table[i];
    const t = (x - a[0]) / (b[0] - a[0]);
    return a.slice(1).map((v, k) => v + (b[k + 1] - v) * t);
  }

  /** a mesh whose matrix is set by hand every frame */
  function rigid(geometry, material) {
    const m = new T.Mesh(geometry, material);
    m.matrixAutoUpdate = false;
    return m;
  }

  /** matrix from a frame { o, x, y, z } with per-axis scales (and an extra local offset) */
  function place(mesh, f, sx = 1, sy = 1, sz = 1) {
    mesh.matrix.set(
      f.x[0] * sx, f.y[0] * sy, f.z[0] * sz, f.o[0],
      f.x[1] * sx, f.y[1] * sy, f.z[1] * sz, f.o[1],
      f.x[2] * sx, f.y[2] * sy, f.z[2] * sz, f.o[2],
      0, 0, 0, 1,
    );
  }

  window.GiGeo = { grid, update, paint, blob, wrap, profile, rigid, place };
})();
