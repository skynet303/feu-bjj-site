/*
 * Gi figures - the seat of the trousers. A trouser leg is a tube round the thigh (gi-garments.js).
 * Left round, its top stands off the seat and the hip like the mouth of a pipe, and when the leg
 * comes up it swings out from the buttock with the thigh: a hollow seat, with the smaller real one
 * showing under it. So the first rows of each leg are fitted here to the body as it's drawn - the
 * buttock, the hip, the groin and the top of the thigh, tucked in, on GrappleMap's neutral
 * skeleton - meeting the other leg's half in the middle (the crotch), and they ride the skin there:
 * each point keeps the body's own weights round it, so it moves exactly as the buttock or the
 * groin under it does, whatever the leg does.
 *   seat = GiSeat.prepare(body)  once per character; body: { count, ji, jw (the skin's bones and
 *                                weights, 4 per vertex, 0-255), drawn (its vertices on the
 *                                neutral skeleton, tucked in), S (the bone affines there), rig
 *                                (that skeleton) }
 *   seat.hug(side, rows)         how far each column of a trouser leg's first rows reaches (hug)
 *   seat.attach(points)          the skin under each point (points on the neutral skeleton)
 *   seat.carry(rec, S)           where the skin of a live pose (its bone affines S) puts a point
 */
(() => {
  const V = window.GiV;
  const TAU = Math.PI * 2;
  const NEAR = 6; // body vertices whose weights a point takes
  const SLAB = 0.03; // m either side of a row's plane the body is measured in
  const SECTOR = 1.5; // how wide (in columns) each column measures round its own direction
  const REACH = 0.25; // m: further from a ring's centre it's another part of the body
  const BOX = 0.08; // m round the points attached at once that their closest vertices lie within

  /** m^-1 v for a row-major 3 x 3 (gi-character.js affines) */
  function solve3(m, v) {
    const [a, b, c, d, e, f, g, h, k] = m;
    const A = e * k - f * h;
    const B = f * g - d * k;
    const C = d * h - e * g;
    const det = a * A + b * B + c * C;
    if (Math.abs(det) < 1e-12) return v.slice();
    const inv = [A, c * h - b * k, b * f - c * e, B, a * k - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d];
    return [0, 1, 2].map((r) => (inv[r * 3] * v[0] + inv[r * 3 + 1] * v[1] + inv[r * 3 + 2] * v[2]) / det);
  }

  function prepare({ count, ji, jw, drawn, S, rig }) {
    const pel = rig.pelvis;

    /**
     * rows: [{ o, a, b, ease, cols }] - a ring's centre and axes (a x b down the thigh, column c
     * along a cos th + b sin th, th = c / cols of a turn) on the neutral skeleton, and the room
     * wanted over the body. Per row, per column: how far from o the drawn body reaches within the
     * row's slab and round the column's direction, filled in over dips (the cloth bridges the cleft
     * and the crease of the groin), plus the room - and never past the middle of the body, where
     * the other leg's half of the seat starts. side: 0 his left, 1 his right.
     */
    function hug(side, rows) {
      const sign = side ? 1 : -1; // his right is +x on the pelvis frame
      return rows.map(({ o, a, b, ease, cols }) => {
        const d = V.cross(a, b);
        const r = new Float32Array(cols).fill(-1);
        const step = TAU / cols;
        const half = (step / 2) * SECTOR;
        for (let i = 0; i < count; i++) {
          const p = [drawn[i * 3], drawn[i * 3 + 1], drawn[i * 3 + 2]];
          if (V.dot(V.sub(p, pel.o), pel.x) * sign < 0) continue;
          const off = V.sub(p, o);
          if (Math.abs(V.dot(off, d)) > SLAB) continue;
          const u = V.dot(off, a);
          const w = V.dot(off, b);
          const rr = Math.hypot(u, w);
          if (rr > REACH) continue;
          // (only the columns either side of it can be within reach of it)
          const th = Math.atan2(w, u) / step;
          for (let c = Math.floor(th - SECTOR / 2); c <= Math.ceil(th + SECTOR / 2); c++) {
            const dt = Math.abs(th - c) * step;
            if (dt < half) {
              const k = ((c % cols) + cols) % cols;
              r[k] = Math.max(r[k], rr * Math.cos(dt));
            }
          }
        }
        // a column nothing was measured in: as its neighbours
        for (let pass = 0; pass < cols && r.some((x) => x < 0); pass++) {
          const prev = r.slice();
          for (let c = 0; c < cols; c++) {
            if (prev[c] >= 0) continue;
            const n = [prev[(c + cols - 1) % cols], prev[(c + 1) % cols]].filter((x) => x >= 0);
            if (n.length) r[c] = n.reduce((s, x) => s + x, 0) / n.length;
          }
        }
        // no dips: each column at least out to the line between its neighbours
        const cd = Math.cos(TAU / cols);
        for (let pass = 0; pass < 3; pass++) {
          const prev = r.slice();
          for (let c = 0; c < cols; c++) {
            const r0 = prev[(c + cols - 1) % cols];
            const r1 = prev[(c + 1) % cols];
            if (r0 > 0 && r1 > 0) r[c] = Math.max(prev[c], (2 * r0 * r1 * cd) / (r0 + r1));
          }
        }
        const mid = Math.abs(V.dot(V.sub(o, pel.o), pel.x));
        const inward = V.mul(pel.x, -sign);
        for (let c = 0; c < cols; c++) {
          const th = (c / cols) * TAU;
          const nd = V.add(V.mul(a, Math.cos(th)), V.mul(b, Math.sin(th)));
          const k = V.dot(nd, inward);
          r[c] = Math.max(0, r[c]) + ease;
          if (k > 0.05) r[c] = Math.min(r[c], mid / k);
        }
        return r;
      });
    }

    /**
     * per point: the bones and weights of the NEAR closest drawn vertices (closer ones count more),
     * and the point's own bind position under that blend - so carry() moves it as the skin there
     */
    function attach(points) {
      // (only vertices near the points can be among their closest)
      const lo = [0, 1, 2].map((d) => Math.min(...points.map((p) => p[d])) - BOX);
      const hi = [0, 1, 2].map((d) => Math.max(...points.map((p) => p[d])) + BOX);
      const near = [];
      for (let i = 0; i < count; i++) {
        let inside = true;
        for (let d = 0; d < 3 && inside; d++) inside = drawn[i * 3 + d] >= lo[d] && drawn[i * 3 + d] <= hi[d];
        if (inside) near.push(i);
      }
      return points.map((p) => {
        const best = [];
        for (const i of near) {
          const dx = drawn[i * 3] - p[0];
          const dy = drawn[i * 3 + 1] - p[1];
          const dz = drawn[i * 3 + 2] - p[2];
          const d2 = dx * dx + dy * dy + dz * dz;
          if (best.length === NEAR && d2 >= best[NEAR - 1][0]) continue;
          best.push([d2, i]);
          best.sort((x, y) => x[0] - y[0]);
          if (best.length > NEAR) best.pop();
        }
        const acc = new Map();
        let total = 0;
        best.forEach(([d2, i]) => {
          const k = 1 / (d2 + 1e-5);
          total += k;
          for (let q = 0; q < 4; q++) {
            const w = jw[i * 4 + q] / 255;
            if (w) acc.set(ji[i * 4 + q], (acc.get(ji[i * 4 + q]) || 0) + w * k);
          }
        });
        const j = [...acc.keys()];
        const w = j.map((bone) => acc.get(bone) / total);
        const m = new Array(9).fill(0);
        const t = [0, 0, 0];
        j.forEach((bone, k) => {
          for (let e = 0; e < 9; e++) m[e] += S[bone].m[e] * w[k];
          for (let e = 0; e < 3; e++) t[e] += S[bone].t[e] * w[k];
        });
        return { j, w, pm: solve3(m, V.sub(p, t)) };
      });
    }

    function carry(rec, S2) {
      const { j, w, pm } = rec;
      const out = [0, 0, 0];
      for (let k = 0; k < j.length; k++) {
        const { m, t } = S2[j[k]];
        out[0] += (m[0] * pm[0] + m[1] * pm[1] + m[2] * pm[2] + t[0]) * w[k];
        out[1] += (m[3] * pm[0] + m[4] * pm[1] + m[5] * pm[2] + t[1]) * w[k];
        out[2] += (m[6] * pm[0] + m[7] * pm[1] + m[8] * pm[2] + t[2]) * w[k];
      }
      return out;
    }

    return { hug, attach, carry };
  }

  window.GiSeat = { prepare };
})();
