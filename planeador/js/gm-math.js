/*
 * GrappleMap maths for the browser (ported from GrappleMap's positions.cpp / math.hpp, public domain).
 * A pose is a Float32Array of 2 players x 23 joints x 3 coords (metres, y up).
 * A reorientation { a, o:[x,y,z], m, s } = rotate about y by a, translate by o, then optionally
 * mirror left/right (m) and swap the two players (s).
 */
(() => {
  const B62 = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const VAL = {};
  [...B62].forEach((c, i) => (VAL[c] = i));
  const NJ = 23;
  const N = NJ * 2;
  const J = {};
  [
    'LeftToe', 'RightToe', 'LeftHeel', 'RightHeel', 'LeftAnkle', 'RightAnkle', 'LeftKnee', 'RightKnee', 'LeftHip', 'RightHip',
    'LeftShoulder', 'RightShoulder', 'LeftElbow', 'RightElbow', 'LeftWrist', 'RightWrist', 'LeftHand', 'RightHand',
    'LeftFingers', 'RightFingers', 'Core', 'Neck', 'Head',
  ].forEach((n, i) => (J[n] = i));

  // left/right pairs swapped by a mirror, and the player swap, as index permutations
  const MIRROR = Array.from({ length: N }, (_, i) => i);
  [['LeftShoulder', 'RightShoulder'], ['LeftHip', 'RightHip'], ['LeftHand', 'RightHand'], ['LeftWrist', 'RightWrist'],
    ['LeftElbow', 'RightElbow'], ['LeftFingers', 'RightFingers'], ['LeftAnkle', 'RightAnkle'], ['LeftToe', 'RightToe'],
    ['LeftHeel', 'RightHeel'], ['LeftKnee', 'RightKnee']].forEach(([a, b]) => {
    [0, NJ].forEach((p) => {
      MIRROR[p + J[a]] = p + J[b];
      MIRROR[p + J[b]] = p + J[a];
    });
  });

  /** the data file's codec: base62 digit pairs, scale + offset per axis (GrappleMap's own is 1 mm, x/z - 2 m) */
  const CODEC = (window.GM && window.GM.codec) || { scale: 0.001, offset: [2, 0, 2] };

  function decode(s) {
    const p = new Float32Array(N * 3);
    for (let k = 0, c = 0; k < N * 3; k++, c += 2) {
      p[k] = (VAL[s[c]] * 62 + VAL[s[c + 1]]) * CODEC.scale - CODEC.offset[k % 3];
    }
    return p;
  }

  const identity = () => ({ a: 0, o: [0, 0, 0], m: 0, s: 0 });

  /** apply a reorientation to a pose (math.hpp yrot is column-major: x' = c x + s z, z' = -s x + c z) */
  function apply(r, p) {
    const c = Math.cos(r.a);
    const s = Math.sin(r.a);
    const q = new Float32Array(N * 3);
    for (let j = 0; j < N; j++) {
      const x = p[j * 3];
      const y = p[j * 3 + 1];
      const z = p[j * 3 + 2];
      let dst = j;
      if (r.m) dst = MIRROR[dst];
      if (r.s) dst = (dst + NJ) % N;
      q[dst * 3] = (c * x + s * z + r.o[0]) * (r.m ? -1 : 1);
      q[dst * 3 + 1] = y + r.o[1];
      q[dst * 3 + 2] = -s * x + c * z + r.o[2];
    }
    // The camera looks across the image plane. Mirroring the pair reflects its viewing
    // direction, whereas changing the player indices leaves the viewpoint alone.
    if (p.viewYaw != null) q.viewYaw = (p.viewYaw - r.a) * (r.m ? -1 : 1);
    if (p.lapel) q.lapel = { ...p.lapel, actor: p.lapel.actor ^ r.s, hand: p.lapel.hand ^ r.m };
    return q;
  }

  function rot(a, v) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [c * v[0] + s * v[2], v[1], -s * v[0] + c * v[2]];
  }

  function inverse(x) {
    const a = -x.a;
    let o = rot(a, [-x.o[0], -x.o[1], -x.o[2]]);
    let ang = a;
    if (x.m) {
      ang = -ang;
      o = [-o[0], o[1], o[2]];
    }
    return { a: ang, o, m: x.m, s: x.s };
  }

  /** apply `a`, then `b` */
  function compose(a, b) {
    let ba = b.a;
    let bo = b.o.slice();
    if (a.m) {
      ba = -ba;
      bo = [-bo[0], bo[1], bo[2]];
    }
    const ao = rot(ba, a.o);
    return { a: a.a + ba, o: [bo[0] + ao[0], bo[1] + ao[1], bo[2] + ao[2]], m: a.m ^ b.m ? 1 : 0, s: a.s ^ b.s ? 1 : 0 };
  }

  /**
   * Catmull-Rom through key poses: t in [0, 1] over the whole sequence. pace (optional): the time each
   * gap between key poses takes, relative to the others (all alike when left out)
   */
  function sample(frames, t, pace) {
    const n = frames.length;
    if (n === 1) return frames[0];
    const tt = Math.min(Math.max(t, 0), 1);
    let x = tt * (n - 1);
    if (pace) {
      let left = tt * pace.reduce((s, w) => s + w, 0);
      let g = 0;
      while (g < n - 2 && left > pace[g]) left -= pace[g++];
      x = g + Math.min(left / pace[g], 1);
    }
    const i = Math.min(Math.floor(x), n - 2);
    const u = x - i;
    const p0 = frames[Math.max(i - 1, 0)];
    const p1 = frames[i];
    const p2 = frames[i + 1];
    const p3 = frames[Math.min(i + 2, n - 1)];
    const u2 = u * u;
    const u3 = u2 * u;
    const out = new Float32Array(p1.length);
    for (let k = 0; k < p1.length; k++) {
      out[k] = 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3);
    }
    return out;
  }

  window.GMM = { decode, identity, apply, inverse, compose, sample, J, NJ, N };
})();
