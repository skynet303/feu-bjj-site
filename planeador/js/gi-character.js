/*
 * Gi figures - the characters: a man and a woman (Quaternius' Universal Base Characters, CC0, packed
 * by scripts/build_gi_characters.py into gi-characters.js), skinned onto GrappleMap's skeleton.
 * The models are T-posed with their own proportions. Every frame each of their 65 bones gets the
 * rotation taking its frame in the T-pose to the matching frame of the GrappleMap pose, and a
 * stretch along the bone so the joints land exactly on GrappleMap's joints (hands and feet keep
 * the model's own size). Frames are built the same way for the T-pose and the live pose:
 *   - torso: pelvis -> spine sections -> chest along GiRig's spine curve; clavicles reach the shoulders
 *   - arms / legs: the bone plus the hinge of the elbow / knee (from the bend; from the chest / the
 *     foot while the limb is straight); the forearm takes half of the wrist's roll
 *   - hands: GrappleMap's palm frame, the fingers curling with its grip; feet: heel, toe, ankle
 *   - neck and head: the chest turned with the neck (the model's own head carriage is its neutral)
 * Once per character it also reads off the mesh where the gi covers the body (painted in the gi's
 * colour and pulled in a little, gi-toon.js) and how big the gi must be to fit this body (`fit`).
 */
(() => {
  const T = window.THREE;
  const V = window.GiV;
  const R = window.GiRig;
  const Geo = window.GiGeo;
  const { J, NJ } = window.GMM;
  const SIDES = ['Left', 'Right'];
  const SFX = ['_l', '_r'];
  const FINGERS = ['index', 'middle', 'ring', 'pinky'];
  const NECK_REST = V.norm([0, 0.91, -0.4]); // GrappleMap's neutral neck in the chest frame (as gi-rig.js)
  const GM = { leg: 0.86, hipW: 0.23, shoulderW: 0.34 };
  const CURL = { rest: 0.3, joints: [0.55, 0.62, 0.42], thumb: [0.12, 0.28, 0.3] };
  // the pack's bodies are superhero-sized: slimmer limbs (girth round the bone) and a shallower
  // torso read as fit athletes in a gi, and keep the gi from looking padded
  const BUILD = {
    male: { upperArm: 0.8, foreArm: 0.86, thigh: 0.9, shin: 0.93, depth: 0.88 },
    female: { upperArm: 0.9, foreArm: 0.93, thigh: 0.92, shin: 0.95, depth: 0.95 },
  };
  // the torso is re-skinned onto these sections of GiRig's spine curve (extra bones after the
  // model's), so it bends exactly like the jacket hanging off the same curve; the model's own four
  // spine bones bend it in straight pieces, which pushed skin out through the jacket when he curls up
  const SPINE = [-0.24, -0.08, 0.06, 0.2, 0.34, 0.48, 0.62, 0.76, 0.9, 1.04];
  const TORSO_BONES = /^(pelvis|spine_0\d)$/;
  const DEFLATE = 0.018; // m per unit of tuck the body is pulled in under the gi (gi-toon.js bodyMaterial)

  // ---------------------------------------------------------------- 3 x 3 / affine helpers (row-major)
  const M = {
    cols: (x, y, z) => [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]],
    mul: (a, b) => [
      a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
      a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
      a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
    ],
    t: (a) => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]],
    v: (a, v) => [a[0] * v[0] + a[1] * v[1] + a[2] * v[2], a[3] * v[0] + a[4] * v[1] + a[5] * v[2], a[6] * v[0] + a[7] * v[1] + a[8] * v[2]],
    I: [1, 0, 0, 0, 1, 0, 0, 0, 1],
    /** I + sum (k - 1) d d^T over [d, k] pairs (orthogonal unit d): stretch along those axes */
    stretch(...pairs) {
      const m = M.I.slice();
      pairs.forEach(([d, k]) => {
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) m[r * 3 + c] += (k - 1) * d[r] * d[c];
      });
      return m;
    },
    /** a bone's scale: `along` its unit direction d, `round` across it (girth) */
    bone(d, along, round) {
      const m = M.I.map((v) => v * round);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) m[r * 3 + c] += (along - round) * d[r] * d[c];
      return m;
    },
    rot(axis, a) {
      const [x, y, z] = axis;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const t = 1 - c;
      return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
    },
    /** rotation taking unit a onto unit b (shortest arc) */
    arc(a, b) {
      const axis = V.cross(a, b);
      const s = V.len(axis);
      const c = V.dot(a, b);
      if (s < 1e-8) return c > 0 ? M.I.slice() : M.rot(V.ortho(Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], a), Math.PI);
      return M.rot(V.mul(axis, 1 / s), Math.atan2(s, c));
    },
  };
  /** affine { m, t }: v -> m v + t; make: about the bind point pb to the live point pc */
  const make = (pc, Q, K, pb) => {
    const m = K ? M.mul(Q, K) : Q;
    const mp = M.v(m, pb);
    return { m, t: [pc[0] - mp[0], pc[1] - mp[1], pc[2] - mp[2]] };
  };
  const compose = (a, b) => {
    const at = M.v(a.m, b.t);
    return { m: M.mul(a.m, b.m), t: [at[0] + a.t[0], at[1] + a.t[1], at[2] + a.t[2]] };
  };
  const apply = (a, v) => V.add(M.v(a.m, v), a.t);
  /** rotation by `ang` about `axis` through point p (bind space), as an affine */
  const pivot = (p, axis, ang) => make(p, M.rot(axis, ang), null, p);
  const frameM = (f) => M.cols(f.x, f.y, f.z);

  function decode(b64, Type) {
    const s = atob(b64);
    const u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return new Type(u.buffer);
  }

  // ---------------------------------------------------------------- limb frames (bind and live alike)
  /**
   * shoulder-elbow-wrist or hip-knee-ankle: the bone frames x = hinge, y = bone, z = x * y.
   * The hinge comes from the bend; while nearly straight from `fallback` (a direction the limb
   * would bend towards); bind: always the fallback (the T-pose is straight); axis: the hinge as
   * already steadied from frame to frame (GiLimits.steady)
   */
  function limb(A, B, C, fallback, bind, axis = null) {
    const d1 = V.norm(V.sub(B, A));
    const d2 = V.norm(V.sub(C, B));
    const fb = V.norm(fallback(d1), [1, 0, 0]);
    // (the same hinge GiLimits turns the palm from, so a hand's turn is measured from this elbow)
    const hinge = bind ? fb : axis || window.GiLimits.hinge(d1, d2, fb);
    const x1 = V.ortho(hinge, d1, fb);
    const x2 = V.ortho(hinge, d2, fb);
    return { A, B, C, d1, d2, x1, x2, R1: M.cols(x1, d1, V.cross(x1, d1)), R2: M.cols(x2, d2, V.cross(x2, d2)), l1: V.dist(A, B), l2: V.dist(B, C) };
  }

  /** all the frames the skin needs from a rig; palms: the bind palms (the model's), else the rig's */
  function anatomy(rig, palms = null) {
    const P = rig.P;
    const ch = rig.chest;
    const F = V.mul(ch.z, -1);
    const arms = [0, 1].map((s) => {
      const S = SIDES[s];
      // the elbow folds the forearm forward; with the arm pointing forward, it folds it up
      const fall = palms ? (d1) => V.cross(d1, F) : window.GiLimits.armFallback(ch);
      const l = limb(P[`${S}Shoulder`], P[`${S}Elbow`], P[`${S}Wrist`], fall, !!palms, palms ? null : rig.arms[s].hinge);
      l.palm = palms ? palms[s] : rig.arms[s].palm;
      return l;
    });
    const legs = [0, 1].map((s) => {
      const S = SIDES[s];
      const foot = rig.legs[s].foot;
      const l = limb(P[`${S}Hip`], P[`${S}Knee`], P[`${S}Ankle`], (d1) => V.cross(foot.z, d1), !!palms, palms ? null : rig.legs[s].hinge);
      l.foot = foot;
      return l;
    });
    return { rig, arms, legs, chest: frameM(ch) };
  }

  /** a rig's frames, worked out once per frame (the skin and the gi's sleeves / trousers share them) */
  const anatomyOf = (rig) => rig._anat || (rig._anat = anatomy(rig));

  /**
   * cross-section axes of a limb at v (as GiRig.ring's v): a = the elbow / knee hinge, b across;
   * blended over the joint's rounding like the tubes. These turn with the limb exactly as its skin
   * does, so a sleeve or trouser leg centred on the flesh stays on it.
   */
  function axesFrom(an, limb, side, v) {
    // (a x b points down the limb, as GiRig.ring's axes do: the tube's normals face out)
    const l = (limb === 'arm' ? an.arms : an.legs)[side];
    const B = R.BEND;
    if (v <= 1 - B) return { a: l.x1, b: V.cross(l.d1, l.x1) };
    if (v >= 1 + B) return { a: l.x2, b: V.cross(l.d2, l.x2) };
    const t = (v - (1 - B)) / (2 * B);
    const d = V.norm(V.lerp(l.d1, l.d2, t));
    const x = V.ortho(V.lerp(l.x1, l.x2, t), d);
    return { a: x, b: V.cross(d, x) };
  }
  const axes = (rig, limb, side, v) => axesFrom(anatomyOf(rig), limb, side, v);

  // ---------------------------------------------------------------- one character kind, prepared once
  const kinds = {};

  function prepare(name) {
    if (kinds[name]) return kinds[name];
    const d = window.GiCharacters[name];
    const names = d.joints;
    const bi = Object.fromEntries(names.map((n, i) => [n, i]));
    const raw = decode(d.bind, Float32Array);
    const at = (n) => [raw[bi[n] * 3], raw[bi[n] * 3 + 1], raw[bi[n] * 3 + 2]];
    // one uniform scale so the legs match GrappleMap's; the rest is stretched bone by bone
    const k = GM.leg / (V.dist(at('thigh_l'), at('calf_l')) + V.dist(at('calf_l'), at('foot_l')));
    const bind = names.map((n) => V.mul(at(n), k));
    const B = (n) => bind[bi[n]];
    const mesh = (m) => {
      const pos = decode(m.pos, Float32Array);
      for (let i = 0; i < pos.length; i++) pos[i] *= k;
      return {
        count: m.count, pos, nrm: decode(m.nrm, Int8Array), idx: decode(m.idx, Uint16Array),
        uv: m.uv ? decode(m.uv, Uint16Array) : null, ji: m.ji ? decode(m.ji, Uint8Array) : null, jw: m.jw ? decode(m.jw, Uint8Array) : null, name: m.name,
      };
    };
    const body = mesh(d.body);
    const head = bi.Head;
    // the skull's centre (GrappleMap's Head joint): middle of the vertices that ride the head bone
    let sc = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < body.count; i++) {
      for (let q = 0; q < 4; q++) {
        if (body.ji[i * 4 + q] === head && body.jw[i * 4 + q] > 230) {
          sc = V.add(sc, [body.pos[i * 3], body.pos[i * 3 + 1], body.pos[i * 3 + 2]]);
          n++;
        }
      }
    }
    const skull = V.mul(sc, 1 / Math.max(n, 1));

    // the T-pose as a GrappleMap pose (player 0; player 1 a copy)
    const pose = new Float32Array(NJ * 2 * 3);
    const set = (j, v) => {
      pose.set(v, J[j] * 3);
      pose.set(v, (NJ + J[j]) * 3);
    };
    const hipsC = V.lerp(B('thigh_l'), B('thigh_r'), 0.5);
    const shC = V.lerp(B('upperarm_l'), B('upperarm_r'), 0.5);
    const up = V.norm(V.sub(shC, hipsC));
    const fwd = V.norm(V.sub(B('ball_leaf_l'), B('foot_l')).map((v, i) => (i === 1 ? 0 : v)));
    SIDES.forEach((S, s) => {
      const x = SFX[s];
      set(`${S}Hip`, B(`thigh${x}`));
      set(`${S}Knee`, B(`calf${x}`));
      set(`${S}Ankle`, B(`foot${x}`));
      set(`${S}Toe`, B(`ball_leaf${x}`));
      set(`${S}Heel`, V.madd(V.madd(B(`foot${x}`), up, -0.064), fwd, -0.065));
      set(`${S}Shoulder`, B(`upperarm${x}`));
      set(`${S}Elbow`, B(`lowerarm${x}`));
      set(`${S}Wrist`, B(`hand${x}`));
      set(`${S}Hand`, B(`middle_01${x}`));
      set(`${S}Fingers`, B(`middle_04_leaf${x}`));
    });
    set('Core', V.lerp(hipsC, shC, 0.426));
    set('Neck', B('neck_01'));
    set('Head', skull);
    const bindRig = R.build(pose, 0);
    // the model's palms: down in the T-pose (thumbs forward)
    const palms = [0, 1].map((s) => {
      const x = SFX[s];
      const z = V.norm(V.sub(B(`middle_01${x}`), B(`hand${x}`)));
      const y = V.ortho([0, 1, 0], z);
      return { o: B(`hand${x}`), x: V.cross(y, z), y, z };
    });
    const anat = anatomy(bindRig, palms);

    const kind = {
      name, names, parents: d.parents, bi, bind, B, skull, k, bindRig, anat, body,
      eyes: mesh(d.eyes), brows: mesh(d.brows), hair: d.hair.map(mesh), tex: d.tex,
      spineLen: V.dist(hipsC, shC),
      lat: { hip: GM.hipW / V.dist(B('thigh_l'), B('thigh_r')), shoulder: Math.sqrt(GM.shoulderW / V.dist(B('upperarm_l'), B('upperarm_r'))) },
      build: BUILD[name] || BUILD.male,
      maps: { skin: texture(d.tex.skin), eye: texture(d.tex.eye) },
    };
    // torso bones ride the spine section where most of their skin is (the clavicles hang off spine_03)
    kind.torsoS = { pelvis: 0, spine_01: 0.3, spine_02: 0.55, spine_03: 0.85 };
    kind.spineBone = names.length; // index of the first SPINE section bone
    kind.nbones = names.length + SPINE.length;
    respine(kind);
    analyse(kind);
    scalp(kind);
    kinds[name] = kind;
    return kind;
  }

  /**
   * Move every vertex's weight on the model's pelvis / spine bones onto the two SPINE sections
   * either side of it (by its height along the spine); arms, legs, neck and clavicles keep theirs.
   */
  function respine(kind) {
    const { body, names } = kind;
    const torsoBone = names.map((n) => TORSO_BONES.test(n));
    const neck = kind.bi.neck_01;
    for (let i = 0; i < body.count; i++) {
      const p = [body.pos[i * 3], body.pos[i * 3 + 1], body.pos[i * 3 + 2]];
      const height = torsoCoords(kind, p).s;
      // the base of the neck stays with the chest (under the collar); the neck bends above it
      const neckToChest = 1 - V.smooth(1.05, 1.13, height);
      let wt = 0;
      const keep = [];
      for (let q = 0; q < 4; q++) {
        const j = body.ji[i * 4 + q];
        const w = body.jw[i * 4 + q];
        if (!w) continue;
        if (torsoBone[j]) wt += w;
        else if (j === neck && neckToChest > 0) {
          wt += w * neckToChest;
          keep.push([j, w * (1 - neckToChest)]);
        } else keep.push([j, w]);
      }
      if (!wt) continue;
      const s = Math.min(SPINE[SPINE.length - 1], Math.max(SPINE[0], height));
      let k = 0;
      while (k < SPINE.length - 2 && SPINE[k + 1] < s) k++;
      const t = (s - SPINE[k]) / (SPINE[k + 1] - SPINE[k]);
      const infl = [...keep, [kind.spineBone + k, wt * (1 - t)], [kind.spineBone + k + 1, wt * t]].filter(([, w]) => w > 0.5);
      infl.sort((a, b) => b[1] - a[1]);
      const top = infl.slice(0, 4);
      const sum = top.reduce((a, [, w]) => a + w, 0);
      let left = 255;
      for (let q = 0; q < 4; q++) {
        const [j, w] = top[q] || [0, 0];
        const v = q === top.length - 1 ? left : Math.round((w / sum) * 255);
        body.ji[i * 4 + q] = j;
        body.jw[i * 4 + q] = top[q] ? v : 0;
        left -= top[q] ? v : 0;
      }
    }
  }

  // ---------------------------------------------------------------- what the gi covers, and its fit
  const REGION = (n) => {
    if (/^(pelvis|spine_0\d|clavicle)/.test(n)) return 'torso';
    if (n === 'neck_01') return 'neck';
    if (n === 'Head') return 'head';
    if (n.startsWith('upperarm')) return 'armU';
    if (n.startsWith('lowerarm')) return 'armL';
    if (/^(hand|index|middle|ring|pinky|thumb)/.test(n)) return 'hand';
    if (n.startsWith('thigh')) return 'legU';
    if (n.startsWith('calf')) return 'legL';
    if (/^(foot|ball)/.test(n)) return 'foot';
    return 'torso';
  };

  /** torso coordinates of a bind point: s along the spine, x across (his right), f forward */
  function torsoCoords(kind, p) {
    const sp = kind.bindRig.spine;
    const s = V.dot(V.sub(p, sp.p0), V.norm(V.sub(sp.p2, sp.p0))) / kind.spineLen;
    const t = R.torso(sp, s);
    const r = V.sub(p, t.o);
    return { s, x: V.dot(r, t.x), f: -V.dot(r, t.z), y: V.dot(r, t.y) };
  }

  /** v along a straight bind limb (0 root, 1 middle joint, 2 end) and distance from its axis */
  function limbCoords(l, p) {
    const a = V.dot(V.sub(p, l.A), l.d1);
    if (a <= l.l1) return { v: a / l.l1, r: V.len(V.madd(V.sub(p, l.A), l.d1, -a)) };
    const b = V.dot(V.sub(p, l.B), l.d2);
    return { v: 1 + b / l.l2, r: V.len(V.madd(V.sub(p, l.B), l.d2, -b)) };
  }

  /**
   * Reads the body, in two passes:
   *   1. measure it (in GrappleMap's proportions and this character's build) and size the gi
   *   2. per vertex, cover = [paint, tuck]:
   *        tuck:  pulled in under the gi (back, sides, shoulders, upper arms, thighs, the seat; the
   *               upper back deeper, an arm lifted swings it out furthest)
   *        paint: those same hidden parts in the gi's colour (with the jacket's ink, so a glimpse
   *               through a gap reads as more gi, no outline)
   *      The front of the torso stays as it is - skin (or her sports top) - so when the jacket gapes
   *      as he leans over, or through the opening of the chest, what shows is a real chest; the gi's
   *      room over it and its backstop keep the cloth outside. Forearms and shins are skin, tucked
   *      only by the elbow and knee (where bending bulges them); neck, head, hands and feet as they are.
   * Angles round the torso are the jacket's own (its superellipse parameter), so "under the
   * opening" means exactly where the jacket is cut.
   */
  function analyse(kind) {
    const { body, names, build } = kind;
    const regionOf = [...names.map(REGION), ...SPINE.map(() => 'torso')];
    const bins = (lo, hi, step) => ({ lo, step, v: new Float32Array(Math.ceil((hi - lo) / step) + 1) });
    const torso = { w: bins(-0.4, 1.15, 0.04), f: bins(-0.4, 1.15, 0.04), b: bins(-0.4, 1.15, 0.04) };
    const arm = bins(-0.1, 2.0, 0.08);
    const leg = bins(-0.1, 2.0, 0.08);
    const put = (bn, x, val) => {
      const i = Math.round((x - bn.lo) / bn.step);
      if (i >= 0 && i < bn.v.length && val > bn.v[i]) bn.v[i] = val;
    };
    const verts = [];
    const pts = []; // measured torso points [s, |x|, f] for the containment pass
    // limb slices: per limb, side and v-bin, the flesh's offsets [along a, along b] from the bone
    const SLICE = { lo: -0.12, step: 0.06, n: 37 };
    const slices = { arm: [0, 1].map(() => Array.from({ length: SLICE.n }, () => [])), leg: [0, 1].map(() => Array.from({ length: SLICE.n }, () => [])) };
    const slice = (limb, side, v, p, k) => {
      const i = Math.round((v - SLICE.lo) / SLICE.step);
      if (i < 0 || i >= SLICE.n) return;
      const ax = axesFrom(kind.anat, limb, side, v);
      const o = R.ring((limb === 'arm' ? kind.bindRig.arms : kind.bindRig.legs)[side].chain, v).o;
      const off = V.sub(p, o);
      slices[limb][side][i].push([V.dot(off, ax.a) * k, V.dot(off, ax.b) * k]);
    };
    for (let i = 0; i < body.count; i++) {
      const p = [body.pos[i * 3], body.pos[i * 3 + 1], body.pos[i * 3 + 2]];
      const w = {};
      for (let q = 0; q < 4; q++) {
        const r = regionOf[body.ji[i * 4 + q]];
        w[r] = (w[r] || 0) + body.jw[i * 4 + q] / 255;
      }
      const side = p[0] * Math.sign(kind.B('upperarm_l')[0]) > 0 ? 0 : 1;
      const v = { w, arms: limbCoords(kind.anat.arms[side], p), legs: limbCoords(kind.anat.legs[side], p), tc: torsoCoords(kind, p) };
      verts.push(v);
      const { tc, arms, legs } = v;
      const lat = kind.lat.hip + (kind.lat.shoulder - kind.lat.hip) * Math.min(1, Math.max(0, tc.s));
      // (below the collar: the trapezius and the base of the neck size the yoke)
      if ((w.torso || 0) > 0.55 || ((w.legU || 0) > 0.5 && tc.s < 0.1) || ((w.neck || 0) > 0.3 && tc.s < 1.1)) {
        put(torso.w, tc.s, Math.abs(tc.x) * lat);
        put(torso.f, tc.s, tc.f * build.depth);
        put(torso.b, tc.s, -tc.f * build.depth);
        pts.push([tc.s, Math.abs(tc.x) * lat, tc.f * build.depth]);
      }
      if ((w.armU || 0) + (w.armL || 0) > 0.6) {
        const k = arms.v < 1 ? build.upperArm : build.foreArm;
        put(arm, arms.v, arms.r * k);
        slice('arm', side, arms.v, p, k);
      }
      // (the glutes ride the thigh bones near the hip: only the leg itself counts)
      if ((w.legU || 0) + (w.legL || 0) > 0.6 && (legs.v > 0.2 || tc.f > -0.03)) {
        const k = legs.v < 1 ? build.thigh : build.shin;
        put(leg, legs.v, legs.r * k);
        slice('leg', side, legs.v, p, k);
      }
    }
    kind.measure = { torso, arm, leg, slices, SLICE };
    kind.fit = fitFrom(kind.measure);
    contain(kind.fit.jacket, pts);
    kind.fit.axes = axes;
    kind.fit.colliders = limbColliders(kind.measure);
    // the yoke is sized to the body as it's drawn (tucked in), so: cover, yoke, then the cover
    // again with the yoke's own angles round the neck
    drawnCoords(kind, verts);
    kind.cover = coverOf(kind, verts);
    yoke(kind);
    kind.cover = coverOf(kind, verts);
    kind.fit.seat = seatOf(kind);
  }

  const unround = (u) => Math.sign(u) * Math.pow(Math.abs(u), 1.25); // undo the jacket's superellipse (exponent 0.8)
  /** the jacket's own angle round its section (its superellipse's parameter) at x across, f forward; prof: [half-width, front, back depth] */
  const jacketAngle = (x, f, [W, Df, Db]) => Math.atan2(unround(x / W), unround(f / (f > 0 ? Df : Db)));

  /** p (GrappleMap space) on a rig's torso: s (above the shoulder line, how high on the chest - gi-rig's sections there), x across, f forward */
  function torsoAt(rig, p) {
    const sp = rig.spine;
    const up = V.dot(V.sub(p, rig.chest.o), rig.chest.y);
    const s = up > 0 ? 1 + up / sp.len : V.dot(V.sub(p, sp.p0), V.norm(V.sub(sp.p2, sp.p0))) / sp.len;
    const t = R.torso(sp, s);
    const r = V.sub(p, t.o);
    return { s, x: V.dot(r, t.x), f: -V.dot(r, t.z) };
  }

  /**
   * each vertex where it's drawn on GrappleMap's neutral skeleton, on its torso (torsoAt): whether
   * skin is under the jacket's openings is judged there - the clavicles carry the skin round the
   * base of the neck to GrappleMap's shoulders, away from where the model has it
   */
  function drawnCoords(kind, verts) {
    const { body } = kind;
    const rig = window.GiGarments.bind();
    const S = skin(kind, rig);
    verts.forEach((v, i) => {
      const p0 = [body.pos[i * 3], body.pos[i * 3 + 1], body.pos[i * 3 + 2]];
      let p = [0, 0, 0];
      for (let q = 0; q < 4; q++) {
        const w = body.jw[i * 4 + q] / 255;
        if (w) p = V.madd(p, apply(S[body.ji[i * 4 + q]], p0), w);
      }
      v.td = torsoAt(rig, p);
    });
  }

  /**
   * the trousers' seat (gi-seat.js), fitted to the body as it's drawn: every vertex skinned onto
   * GrappleMap's neutral skeleton, tucked in as the shader tucks it (along its bind normal, before
   * the skin)
   */
  function seatOf(kind) {
    const { body, cover } = kind;
    const rig = window.GiGarments.bind();
    const S = skin(kind, rig);
    const drawn = new Float32Array(body.count * 3);
    for (let i = 0; i < body.count; i++) {
      const k = (cover[i * 4 + 1] * DEFLATE) / 127;
      const p0 = [0, 1, 2].map((d) => body.pos[i * 3 + d] - body.nrm[i * 3 + d] * k);
      let p = [0, 0, 0];
      for (let q = 0; q < 4; q++) {
        const w = body.jw[i * 4 + q] / 255;
        if (w) p = V.madd(p, apply(S[body.ji[i * 4 + q]], p0), w);
      }
      drawn.set(p, i * 3);
    }
    return window.GiSeat.prepare({ count: body.count, ji: body.ji, jw: body.jw, drawn, S, rig });
  }

  /** per vertex [paint, tuck, hair paint, lower]: see analyse */
  function coverOf(kind, verts) {
    const { body, build } = kind;
    const G = window.GiGarments;
    const cover = new Float32Array(body.count * 4);
    verts.forEach(({ w, arms, legs, tc, td }, i) => {
      const t = w.torso || 0;
      const lat = kind.lat.hip + (kind.lat.shoulder - kind.lat.hip) * Math.min(1, Math.max(0, tc.s));
      const th = jacketAngle(tc.x * lat, tc.f * build.depth, Geo.profile(kind.fit.jacket, tc.s));
      // the front of the torso, between the belt and the collar: as it is
      const front = (1 - V.smooth(0.95, 1.35, Math.abs(th))) * V.smooth(0.12, 0.24, tc.s) * (1 - V.smooth(1.0, 1.06, tc.s));
      // under the jacket's openings (where it's drawn): the V shows the skin as it is
      const thd = jacketAngle(td.x, td.f, Geo.profile(kind.fit.jacket, td.s));
      const open = Math.max(front, V.smooth(-0.12, -0.04, G.holeAt(thd, td.s)));
      // above the collar - where the jacket is cut away beside and behind the neck - the skin is
      // as it is: never painted, and pulled in only just above the cut, under the collar's edge
      const cut = t + (w.neck || 0) > 0.3 ? G.cutAt(thd, td.s) : -1;
      const bare = V.smooth(-0.04, 0, cut);
      // the seat (pelvis, and the glutes riding the top of the thighs) stays nearly full size: a
      // lifted skirt shows it as the trousers' seat, not as a smaller body inside the gi
      const seat = 0.3 + 0.7 * V.smooth(0.08, 0.18, tc.s);
      const hip = 0.3 + 0.7 * V.smooth(0.18, 0.4, legs.v);
      let tuck = t * (1 - open) * seat + (w.armU || 0) + (w.legU || 0) * hip;
      // forearms and calves go in under the sleeve / trouser leg too (muscles bulge), easing out to
      // nothing just before the cuff and hem, where they show
      if (w.armL) tuck += w.armL * (1 - V.smooth(0.5, 0.7, arms.v - 1));
      if (w.legL) tuck += w.legL * (1 - V.smooth(0.6, 0.82, legs.v - 1));
      // the neck shows above the collar; everything below it (trapezius included) is under the yoke
      const neck = (w.neck || 0) + (w.head || 0);
      if (neck) tuck = Math.max(tuck * (1 - neck), (w.neck || 0) * (1 - V.smooth(1.04, 1.1, tc.s)) * (1 - open));
      // the upper back and shoulder tops go in deeper
      tuck *= 1 + Math.min(1.4, (t * (1 - open) + (w.armU || 0)) * (V.smooth(0.82, 0.98, tc.s) + 0.4 * V.smooth(1.0, 1.08, tc.s)));
      tuck *= 1 - V.smooth(0, 0.3, cut);
      // painted: what's tucked, except the forearms and shins (skin when a cuff or hem rides up)
      const paint = (t * (1 - open) + (w.armU || 0) + (w.legU || 0) + (w.neck || 0) * (1 - V.smooth(1.04, 1.1, tc.s)) * (1 - open)) * (1 - bare);
      cover[i * 4] = Math.min(1, paint);
      cover[i * 4 + 1] = Math.min(2.4, tuck);
      // below the belt the paint is the trousers' (their ink); above it the jacket's
      cover[i * 4 + 3] = Math.max((w.legU || 0) + (w.legL || 0), t * (1 - V.smooth(0.1, 0.16, tc.s))) > 0.5 ? 1 : 0;
    });
    return cover;
  }

  /**
   * The yoke (gi-garments YOKE: from the shoulder line over the tops of the shoulders, in to the
   * neck and up round it as the collar's band), sized to the body as it's drawn - tucked in, on
   * GrappleMap's neutral skeleton - not as modelled: each section reaches as far out, forward and
   * back as anything from a little below it upwards, plus room. So it closes over the shoulders
   * the way a gi's yoke does instead of standing up round them like a box (the tops of the
   * shoulders are flat on these bodies). The upper arms are the sleeves', and the opening at the
   * front shows skin, so neither counts.
   */
  function yoke(kind) {
    const G = window.GiGarments;
    const { body, cover } = kind;
    const N = 2.5; // the jacket's superellipse exponent (gi-garments ROUND 0.8)
    const ROOM = 0.012;
    const NAPE = 0.015;
    const rig = G.bind();
    const S = skin(kind, rig);
    const regionOf = [...kind.names.map(REGION), ...SPINE.map(() => 'torso')];
    const table = kind.fit.jacket;
    const pts = [];
    for (let i = 0; i < body.count; i++) {
      let under = 0;
      for (let q = 0; q < 4; q++) {
        const r = regionOf[body.ji[i * 4 + q]];
        if (r === 'torso' || r === 'neck') under += body.jw[i * 4 + q] / 255;
      }
      if (under < 0.5) continue;
      const n = [body.nrm[i * 3] / 127, body.nrm[i * 3 + 1] / 127, body.nrm[i * 3 + 2] / 127];
      const d = V.madd([body.pos[i * 3], body.pos[i * 3 + 1], body.pos[i * 3 + 2]], n, -cover[i * 4 + 1] * DEFLATE);
      let p = [0, 0, 0];
      for (let q = 0; q < 4; q++) {
        const w = body.jw[i * 4 + q] / 255;
        if (w) p = V.madd(p, apply(S[body.ji[i * 4 + q]], d), w);
      }
      const { s, x: across, f } = torsoAt(rig, p);
      if (s < 1) continue;
      const x = Math.abs(across);
      if (G.holeAt(jacketAngle(x, f, Geo.profile(table, s)), s) > -0.03) continue;
      pts.push([s, x, f]);
    }
    const rows = G.YOKE.map((s) => table.find((row) => Math.abs(row[0] - s) < 1e-6));
    rows.forEach((row, k) => {
      const below = k ? G.YOKE[k - 1] : 1;
      const from = row[0] - (row[0] - below) / 2;
      let W = 0;
      let Df = 0;
      let Db = 0;
      pts.forEach(([s, x, f]) => {
        if (s < from) return;
        W = Math.max(W, x);
        if (f > 0) Df = Math.max(Df, f);
        else Db = Math.max(Db, -f);
      });
      row[1] = W + ROOM;
      row[2] = Df + ROOM;
      // the collar's band stands off the back of the neck a little (the nape fills it when the
      // head goes down)
      row[3] = Db + ROOM + (row[0] > 1.1 ? NAPE : 0);
    });
    // the sections are rounded boxes: grow the nearest yoke row while a point still sticks out of
    // one on the diagonal
    for (let it = 0; it < 4; it++) {
      pts.forEach(([s, x, f]) => {
        const [W, Df, Db] = Geo.profile(table, s);
        const e = Math.pow(Math.pow(x / W, N) + Math.pow(Math.abs(f) / (f > 0 ? Df : Db), N), 1 / N);
        if (e <= 1) return;
        let row = rows[0];
        rows.forEach((r) => Math.abs(r[0] - s) < Math.abs(row[0] - s) && (row = r));
        for (let k = 1; k < 4; k++) row[k] *= Math.min(e, 1.1);
      });
    }
  }

  /**
   * Hair: each hair vertex takes the skin weights of the scalp point under it, so the hair moves
   * exactly like the scalp (the nape follows the neck too) instead of riding the head bone alone;
   * and the scalp under the hair (and the jaw under a beard) is painted in the hair's colour and
   * sunk a few millimetres, so nothing under the hair ever shows as a bald patch.
   */
  function scalp(kind) {
    const { body } = kind;
    const head = new Set([kind.bi.Head, kind.bi.neck_01]);
    const near = [];
    for (let i = 0; i < body.count; i++) {
      let w = 0;
      for (let q = 0; q < 4; q++) if (head.has(body.ji[i * 4 + q])) w += body.jw[i * 4 + q];
      if (w > 60) near.push(i);
    }
    const np = new Float32Array(near.length * 3);
    near.forEach((i, k) => np.set(body.pos.subarray(i * 3, i * 3 + 3), k * 3));
    const best = new Float32Array(near.length).fill(1);
    kind.hair.forEach((m) => {
      const beard = m.name === 'Hair_Beard';
      m.ji = new Uint8Array(m.count * 4);
      m.jw = new Uint8Array(m.count * 4);
      for (let h = 0; h < m.count; h++) {
        const x = m.pos[h * 3];
        const y = m.pos[h * 3 + 1];
        const z = m.pos[h * 3 + 2];
        let bd = Infinity;
        let bk = 0;
        for (let k = 0; k < near.length; k++) {
          const dx = np[k * 3] - x;
          const dy = np[k * 3 + 1] - y;
          const dz = np[k * 3 + 2] - z;
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (d < bd) {
            bd = d;
            bk = k;
          }
          // how close hair comes to each scalp point (a beard only paints right under it)
          const reach = beard ? d / 0.6 : d;
          if (reach < best[k]) best[k] = reach;
        }
        const bi = near[bk];
        m.ji.set(body.ji.subarray(bi * 4, bi * 4 + 4), h * 4);
        m.jw.set(body.jw.subarray(bi * 4, bi * 4 + 4), h * 4);
      }
    });
    near.forEach((i, k) => {
      const under = 1 - V.smooth(0.01, 0.022, best[k]);
      kind.cover[i * 4 + 2] = under;
      kind.cover[i * 4 + 1] += 0.35 * under;
    });
  }

  /**
   * The jacket's sections are rounded boxes (superellipses), so a body wide and deep at once - her
   * bust, his pecs into the armpits - can stick out on the diagonal while fitting the width and
   * the depth on their own: grow each section until every measured point near it is inside, with
   * a little room (the points are the body before its ease)
   */
  function contain(table, pts) {
    const N = 2.5; // the jacket's superellipse exponent (gi-garments ROUND 0.8)
    const ROOM = 0.94;
    table.forEach((row) => {
      const [s] = row;
      if (s < 0.1 || s > 1) return; // the skirt hangs free; the yoke is sized as drawn (yoke)
      let worst = 0;
      pts.forEach(([ps, x, f]) => {
        if (Math.abs(ps - s) > 0.05 || ps > 1) return;
        const [W, Df, Db] = Geo.profile(table, ps);
        const e = Math.pow(Math.pow(x / W, N) + Math.pow(Math.abs(f) / (f > 0 ? Df : Db), N), 1 / N);
        if (e > worst) worst = e;
      });
      if (worst > ROOM) for (let k = 1; k < 4; k++) row[k] *= worst / ROOM;
    });
  }

  /** a measured bin table -> its value at x (max of the bins around it, so gaps don't dip) */
  function binAt(bn, x, spread = 1) {
    const i = Math.round((x - bn.lo) / bn.step);
    let m = 0;
    for (let k = i - spread; k <= i + spread; k++) if (k >= 0 && k < bn.v.length) m = Math.max(m, bn.v[k]);
    return m;
  }

  /**
   * a limb slice at v: the middle of its flesh (offsets along the cross-section axes) and the
   * radius round that middle - from the bins around v; null where there is no flesh measured
   */
  function sliceAt(bins, SLICE, v) {
    const i = Math.round((v - SLICE.lo) / SLICE.step);
    const p = [];
    for (let k = i - 1; k <= i + 1; k++) if (k >= 0 && k < SLICE.n) p.push(...bins[k]);
    if (p.length < 6) return null;
    let a0 = Infinity;
    let a1 = -Infinity;
    let b0 = Infinity;
    let b1 = -Infinity;
    p.forEach(([a, b]) => {
      a0 = Math.min(a0, a);
      a1 = Math.max(a1, a);
      b0 = Math.min(b0, b);
      b1 = Math.max(b1, b);
    });
    const ca = (a0 + a1) / 2;
    const cb = (b0 + b1) / 2;
    let r = 0;
    p.forEach(([a, b]) => (r = Math.max(r, Math.hypot(a - ca, b - cb))));
    return { ca, cb, r };
  }

  /**
   * The rig's limb capsules (gi-rig.js: per side shoulder-elbow, elbow-wrist, -, hip-knee,
   * knee-ankle, -) moved onto the middle of the flesh, as thick as it: a bone-centred capsule would
   * stick out of the thin side of the thigh and push the trousers out there. Returns
   * adjust(rig), which moves them in place each frame.
   */
  function limbColliders({ slices, SLICE }) {
    const SEGS = [[0, 'arm', 0.12, 0.88], [1, 'arm', 1.12, 1.85], [3, 'leg', 0.22, 0.9], [4, 'leg', 1.1, 1.85]];
    const ends = [0, 1].map((s) => SEGS.map(([k, limb, va, vb]) => {
      const bins = slices[limb][s];
      const a = sliceAt(bins, SLICE, va);
      const b = sliceAt(bins, SLICE, vb);
      let r = 0;
      for (let v = va; v <= vb; v += 0.06) {
        const sl = sliceAt(bins, SLICE, v);
        if (sl) r = Math.max(r, sl.r);
      }
      return { k, limb, va, vb, a, b, ra: r * 0.94, rb: (b ? b.r : r) * 0.94 };
    }));
    return function adjust(rig) {
      const cols = rig.colliders;
      [0, 1].forEach((s) => ends[s].forEach(({ k, limb, va, vb, a, b, ra, rb }) => {
        const c = cols[s * 6 + k];
        if (!c || !a || !b) return;
        const off = (sl, v) => {
          const ax = axes(rig, limb, s, v);
          return V.add(V.mul(ax.a, sl.ca), V.mul(ax.b, sl.cb));
        };
        c.a = V.add(c.a, off(a, va));
        c.b = V.add(c.b, off(b, vb));
        c.ra = ra;
        c.rb = rb;
      }));
    };
  }

  /** gi sizes for this body: jacket sections, sleeve and trouser radii, collider radii */
  function fitFrom({ torso, arm, leg, slices, SLICE }) {
    const G = window.GiGarments;
    const base = G.JPROF;
    // room over the (tucked-in) body: a little more at the belly and skirt, where a gi hangs loose
    const jacket = base.map(([s, w0, f0, b0]) => {
      // the yoke (above the shoulder line): as designed until it's sized to the body as drawn (yoke)
      if (s > 1) return [s, w0, f0, b0];
      const ease = s < G.BELT_S ? 0.016 : s < 0.6 ? 0.014 : 0.01;
      const ms = Math.max(-0.38, Math.min(1.0, s));
      return [s, Math.max(binAt(torso.w, ms) + ease, 0.12), Math.max(binAt(torso.f, ms) + ease, 0.07), Math.max(binAt(torso.b, ms) + ease, 0.07)];
    });
    // the skirt only widens on the way down
    for (let i = jacket.length - 2; i >= 0; i--) {
      if (jacket[i][0] < G.BELT_S) for (let k = 1; k < 4; k++) jacket[i][k] = Math.max(jacket[i][k], jacket[i + 1][k] * (k === 1 ? 1.01 : 1));
    }
    // sleeves and trouser legs: round the middle of the flesh of each slice, a little room all
    // the way down and a bit more at the cuff / hem (rows past the measured flesh keep the
    // neighbouring slice's size)
    const tube = (spec, bins, ease, hem) => {
      let last = null;
      const rows = spec.map(([v, r0, md]) => {
        const sl = sliceAt(bins, SLICE, Math.max(0, v)) || last;
        last = sl || last;
        if (!sl) return [v, r0, md];
        return [v, sl.r + ease + hem(v), md, sl.ca, sl.cb];
      });
      // the first rows (inside the shoulder / hip) as the first measured one
      const first = rows.find((r) => r.length > 3);
      return rows.map((r) => (r.length > 3 || !first ? r : [r[0], first[1], r[2], first[3], first[4]]));
    };
    const sleeves = [0, 1].map((s) => tube(G.SLEEVE, slices.arm[s], 0.011, (v) => (v < 0.1 ? 0.004 : 0)));
    const trousers = [0, 1].map((s) => tube(G.TROUSER, slices.leg[s], 0.012, (v) => 0.008 * V.smooth(1.5, 1.88, v)));
    const sleeve = sleeves[0];
    const trouser = trousers[0];
    // colliders: the near end as thick as the segment's bulge (calf, forearm, biceps), so cloth
    // resting on a limb never sinks into the muscle
    const limbR = (bn, v) => Math.max(0.02, binAt(bn, v) * 0.96);
    const bulge = (bn, a, b) => {
      let m = 0;
      for (let v = a; v <= b; v += 0.04) m = Math.max(m, limbR(bn, v));
      return m;
    };
    return {
      jacket, sleeve, trouser, sleeves, trousers,
      limbs: {
        upperArm: [bulge(arm, 0.1, 0.7), limbR(arm, 0.9)],
        foreArm: [bulge(arm, 1.05, 1.45), limbR(arm, 1.85)],
        thigh: [bulge(leg, 0.12, 0.6), limbR(leg, 0.9)],
        shin: [bulge(leg, 1.05, 1.5), limbR(leg, 1.85)],
      },
    };
  }

  // ---------------------------------------------------------------- bone matrices for a live rig
  function skin(kind, rig) {
    const b = kind.anat;
    const a = anatomyOf(rig);
    const { bi, B } = kind;
    const S = new Array(kind.nbones);
    // torso: a section of the spine curve per bone (the SPINE bones carry the skin; the model's
    // pelvis / spine bones are kept for the clavicles and anything else hanging off them)
    const sp = rig.spine;
    const spineK = sp.len / kind.spineLen;
    const section = (s) => {
      const cur = R.torso(sp, s);
      const bnd = R.torso(kind.bindRig.spine, s);
      const lat = kind.lat.hip + (kind.lat.shoulder - kind.lat.hip) * Math.min(1, Math.max(0, s));
      const K = M.stretch([bnd.y, spineK], [bnd.x, lat], [bnd.z, kind.build.depth]);
      return make(cur.o, M.mul(frameM(cur), M.t(frameM(bnd))), K, bnd.o);
    };
    Object.entries(kind.torsoS).forEach(([bone, s]) => (S[bi[bone]] = section(s)));
    SPINE.forEach((s, k) => (S[kind.spineBone + k] = section(s)));
    const chestQ = M.mul(a.chest, M.t(b.chest));
    // the clavicles start from the shoulder line's section (where the yoke hangs from), not spine_03's
    const upper = section(1.0);
    // clavicles: follow the chest, then reach GrappleMap's shoulder
    SFX.forEach((x, s) => {
      const pb = B(`clavicle${x}`);
      const pc = apply(upper, pb);
      const tb = B(`upperarm${x}`);
      const target = rig.P[`${SIDES[s]}Shoulder`];
      const db = V.norm(V.sub(tb, pb));
      const dc = V.norm(V.sub(target, pc));
      const Q = M.mul(M.arc(M.v(chestQ, db), dc), chestQ);
      S[bi[`clavicle${x}`]] = make(pc, Q, M.stretch([db, V.dist(target, pc) / V.dist(tb, pb)]), pb);
    });
    // neck: swings from the chest to GrappleMap's head; head: the model's carriage at GrappleMap's neutral
    {
      const nb = B('neck_01');
      const db = V.norm(V.sub(kind.skull, nb));
      const dcv = V.sub(rig.P.Head, rig.P.Neck);
      const dc = V.norm(dcv);
      S[bi.neck_01] = make(rig.P.Neck, M.mul(M.arc(M.v(chestQ, db), dc), chestQ), M.stretch([db, V.len(dcv) / V.dist(kind.skull, nb)]), nb);
      const Qh = M.mul(M.arc(V.norm(M.v(a.chest, NECK_REST)), dc), chestQ);
      S[bi.Head] = make(rig.P.Head, Qh, null, kind.skull);
    }
    // arms
    SFX.forEach((x, s) => {
      const lc = a.arms[s];
      const lb = b.arms[s];
      S[bi[`upperarm${x}`]] = make(lc.A, M.mul(lc.R1, M.t(lb.R1)), M.bone(lb.d1, lc.l1 / lb.l1, kind.build.upperArm), lb.A);
      // the forearm takes half the wrist's roll (less twisting at the wrist)
      // (GiLimits gives the turn from neutral - the model's own - directly: never past what a forearm can)
      const roll = (l, palm) => V.angleAbout(l.d2, l.x2, V.mul(palm.y, -1));
      let dr = lc.palm.turn !== undefined ? lc.palm.turn : roll(lc, lc.palm) - roll(lb, lb.palm);
      dr = Math.atan2(Math.sin(dr), Math.cos(dr));
      const R2 = M.mul(M.rot(lc.d2, dr * 0.5), lc.R2);
      S[bi[`lowerarm${x}`]] = make(lc.B, M.mul(R2, M.t(lb.R2)), M.bone(lb.d2, lc.l2 / lb.l2, kind.build.foreArm), lb.B);
      const pc = lc.palm;
      const pb = lb.palm;
      const hand = make(lc.C, M.mul(M.cols(pc.x, pc.y, pc.z), M.t(M.cols(pb.x, pb.y, pb.z))), null, lb.C);
      S[bi[`hand${x}`]] = hand;
      // fingers curl with GrappleMap's grip (towards the palm), a little even when open; on the
      // other player they close round what is under the palm (GiLimits.touch)
      const f = rig.arms[s].fingers;
      let curl = Math.max(-0.2, Math.min(2.3, Math.atan2(-V.dot(f.z, pc.y), V.dot(f.z, pc.z)))) + CURL.rest;
      const grip = rig.arms[s].grip;
      if (grip) curl += (grip.curl - curl) * grip.w;
      FINGERS.forEach((fn) => {
        let m = hand;
        ['01', '02', '03'].forEach((j, k) => {
          m = compose(m, pivot(B(`${fn}_${j}${x}`), pb.x, curl * CURL.joints[k] * (fn === 'pinky' ? 1.1 : 1)));
          S[bi[`${fn}_${j}${x}`]] = m;
        });
        S[bi[`${fn}_04_leaf${x}`]] = m;
      });
      let m = hand;
      ['01', '02', '03'].forEach((j, k) => {
        m = compose(m, pivot(B(`thumb_${j}${x}`), V.mul(pb.z, s ? 1 : -1), curl * CURL.thumb[k]));
        S[bi[`thumb_${j}${x}`]] = m;
      });
      S[bi[`thumb_04_leaf${x}`]] = m;
    });
    // legs
    SFX.forEach((x, s) => {
      const lc = a.legs[s];
      const lb = b.legs[s];
      S[bi[`thigh${x}`]] = make(lc.A, M.mul(lc.R1, M.t(lb.R1)), M.bone(lb.d1, lc.l1 / lb.l1, kind.build.thigh), lb.A);
      S[bi[`calf${x}`]] = make(lc.B, M.mul(lc.R2, M.t(lb.R2)), M.bone(lb.d2, lc.l2 / lb.l2, kind.build.shin), lb.B);
      const foot = make(lc.C, M.mul(frameM(lc.foot), M.t(frameM(lb.foot))), null, lb.C);
      S[bi[`foot${x}`]] = foot;
      // toes bend back at the ball of the foot against the mat or a body they press on (GiLimits.toes)
      const ball = B(`ball${x}`);
      const back = window.GiLimits.toes(lc.foot, apply(foot, ball), apply(foot, B(`ball_leaf${x}`)), rig.others || []);
      const toes = back ? compose(foot, pivot(ball, lb.foot.x, -back)) : foot;
      ['ball', 'ball_leaf'].forEach((n) => (S[bi[`${n}${x}`]] = toes));
    });
    S[bi.root] = { m: M.I, t: [0, 0, 0] };
    for (let i = 0; i < S.length; i++) if (!S[i]) S[i] = S[kind.parents[i]] || S[bi.pelvis];
    return S;
  }

  // ---------------------------------------------------------------- textures
  // embedded data URLs (fine from file://); they decode asynchronously, so anything rendered once
  // and kept (thumbnails) waits for ready()
  const texCache = {};
  const loading = new Set();
  function texture(url) {
    if (texCache[url]) return texCache[url];
    const t = new T.Texture();
    const img = new Image();
    const done = new Promise((res) => {
      img.onload = () => {
        t.image = img;
        t.needsUpdate = true;
        res();
      };
      img.onerror = res;
    });
    loading.add(done);
    done.then(() => loading.delete(done));
    img.src = url;
    t.flipY = false; // glTF uvs
    texCache[url] = t;
    return t;
  }
  const ready = () => loading.size === 0;

  function geometry(m, extra = {}) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(m.pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(m.nrm, 3, true));
    if (m.uv) g.setAttribute('uv', new T.BufferAttribute(m.uv, 2, true));
    if (m.ji) {
      g.setAttribute('skinIndex', new T.BufferAttribute(m.ji, 4));
      g.setAttribute('skinWeight', new T.BufferAttribute(m.jw, 4, true));
    }
    Object.entries(extra).forEach(([k, v]) => g.setAttribute(k, v));
    g.setIndex(new T.BufferAttribute(m.idx, 1));
    return g;
  }

  // ---------------------------------------------------------------- a character instance
  /**
   * create(kindName, look, ids): { group, parts, pose(rig), step(dt, colliders), reset(colliders),
   * fit, kind, setLook(look) }; parts: [{ mesh, id, ink }] for the ink pass
   */
  function create(name, look, ids) {
    const kind = prepare(name);
    const group = new T.Group();
    const parts = [];
    const nb = kind.nbones;
    const hairRig = window.GiHair.rig(kind, look);
    const bones = [];
    for (let i = 0; i < nb + hairRig.extraBones; i++) {
      const b = new T.Bone();
      b.matrixAutoUpdate = false;
      b.matrixWorldAutoUpdate = false;
      bones.push(b);
    }
    const skeleton = new T.Skeleton(bones, bones.map(() => new T.Matrix4()));
    const identity = new T.Matrix4();
    const skinned = (geo, mat, id, ink) => {
      const m = new T.SkinnedMesh(geo, mat);
      m.bind(skeleton, identity);
      m.frustumCulled = false;
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      parts.push({ mesh: m, id, ink });
      return m;
    };
    const mats = {
      body: window.GiToon.bodyMaterial({ map: kind.maps.skin, gi: look.gi, hair: look.hair, tint: look.skinTint, deflate: DEFLATE }),
      eyes: window.GiToon.material('#ffffff', { rim: 0 }),
      brows: window.GiToon.material(look.hair, { rim: 0, side: T.DoubleSide }),
      hair: window.GiToon.material(look.hair, { rim: 0.32, side: T.DoubleSide }),
    };
    mats.eyes.map = kind.maps.eye;
    const bodyGeo = geometry(kind.body, { cover: new T.BufferAttribute(kind.cover, 4) });
    const body = skinned(bodyGeo, mats.body, ids.torso, { cover: true });
    skinned(geometry(kind.eyes), mats.eyes, ids.head, {});
    skinned(geometry(kind.brows), mats.brows, ids.hair, {});
    hairRig.meshes(kind, mats.hair).forEach((g) => skinned(g, mats.hair, ids.hair, {}));
    hairRig.extras(mats.hair).forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      parts.push({ mesh: m, id: ids.hair, ink: {} });
    });

    let lastS = null;
    function pose(rig) {
      const S = skin(kind, rig);
      lastS = S;
      for (let i = 0; i < nb; i++) setBone(bones[i], S[i]);
      return S;
    }
    function setBone(bone, a) {
      const { m, t } = a;
      bone.matrixWorld.set(m[0], m[1], m[2], t[0], m[3], m[4], m[5], t[1], m[6], m[7], m[8], t[2], 0, 0, 0, 1);
    }
    function step(dt, cols) {
      if (!lastS) return;
      hairRig.step(lastS, dt, cols).forEach((a, k) => setBone(bones[nb + k], a));
    }
    function reset(cols) {
      if (!lastS) return;
      hairRig.reset(lastS, cols).forEach((a, k) => setBone(bones[nb + k], a));
    }
    function setLook(l) {
      mats.body.userData.gi.value.set(l.gi);
      mats.body.userData.hair.value.set(l.hair);
      mats.body.userData.tint.value.set(l.skinTint);
      mats.brows.color.set(l.hair);
      mats.hair.color.set(l.hair);
    }
    return { group, parts, pose, step, reset, setLook, kind, fit: kind.fit, body };
  }

  window.GiCharacter = { create, prepare, skin, ready, M, DEFLATE };
})();
