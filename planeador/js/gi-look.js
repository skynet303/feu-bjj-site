/*
 * Gi figures - looking aside. GrappleMap's head is one point on the neck's line, so its joints hold
 * no turn of the head about the neck: the studio keeps it as pose.look (degrees per player, + = to
 * his right) and gi-rig.js carries it on the rig as rig.look. The skinned character (gi-character.js)
 * poses its head bone from the chest and the neck's line alone, so the turn goes on afterwards: the
 * skull (face, eyes, brows and the hair riding it) by the whole turn about the neck's line, the neck
 * bone by part of it, so the neck's skin twists along instead of wringing under the skull.
 * Wraps GiCharacter.create (its pose(rig) turns the two bones in what it returns, which the hair and
 * the gi then read); load right after gi-character.js.
 */
(() => {
  const C = window.GiCharacter;
  if (!C || !C.create || C.create.looks) return;
  const { M } = C;
  const V = window.GiV;
  const DEG = Math.PI / 180;
  const NECK_SHARE = 0.35; // of the turn the neck takes (the skull, on top of it, takes it all)

  /** affine a (v -> m v + t), then a turn by ang about the line through c along unit u */
  function turned(a, u, c, ang) {
    const R = M.rot(u, ang);
    const d = M.v(R, [a.t[0] - c[0], a.t[1] - c[1], a.t[2] - c[2]]);
    return { m: M.mul(R, a.m), t: [d[0] + c[0], d[1] + c[1], d[2] + c[2]] };
  }
  /** as gi-character.js sets a bone: its affine as the bone's world matrix */
  const setBone = (bone, { m, t }) => bone.matrixWorld.set(m[0], m[1], m[2], t[0], m[3], m[4], m[5], t[1], m[6], m[7], m[8], t[2], 0, 0, 0, 1);

  const create = C.create;
  function createLooking(...args) {
    const ch = create.apply(this, args);
    const bi = ch.kind && ch.kind.bi;
    const mesh = ch.parts && ch.parts[0] && ch.parts[0].mesh;
    if (!bi || bi.Head === undefined || !mesh || !mesh.skeleton) return ch;
    const bones = mesh.skeleton.bones;
    const pose = ch.pose;
    ch.pose = (rig) => {
      const S = pose(rig);
      if (!rig.look) return S;
      // -z faces forward, so a turn towards his right (+x) is a negative one about the neck
      const u = V.norm(V.sub(rig.P.Head, rig.P.Neck));
      const ang = -rig.look * DEG;
      if (bi.neck_01 !== undefined) {
        S[bi.neck_01] = turned(S[bi.neck_01], u, rig.P.Neck, ang * NECK_SHARE);
        setBone(bones[bi.neck_01], S[bi.neck_01]);
      }
      S[bi.Head] = turned(S[bi.Head], u, rig.P.Neck, ang);
      setBone(bones[bi.Head], S[bi.Head]);
      return S;
    };
    return ch;
  }
  createLooking.looks = true;
  C.create = createLooking;
})();
