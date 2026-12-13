/*
 * Gi figures - the two players: a character (gi-character.js: body, face, hair with physics)
 * dressed in a gi sized to that body (gi-garments.js). Who is who follows the plan: "Tu" wears the
 * black gi (black belt with the red bar), "Ele" the white gi (blue belt). The interface calls the
 * other player "ele", so he is the man and "Tu" the woman - CAST swaps them. Each one's cloth and
 * hair collide with both bodies, so the pair is posed together.
 *   duo.pose(p)          rigs, skins and cloth anchors for a GrappleMap pose (2 x 23 joints)
 *   duo.step(dt, sub)    advance cloth and hair
 *   duo.reset/settle(n)  snap cloth and hair onto the bodies / let them hang on a still pose
 *   duo.sync()           write the cloth into the meshes (each lapel draped over or under the
 *                        limbs in its way: both players' sleeves and trouser legs, the other's feet and head)
 *   duo.inkMode(on)      swap every part to its ink-pass material (gi-toon.js)
 *   duo.swapped()        true once after "Tu" changed players (the cloth must be reset)
 *   duo.hold(list)       fabric held by a hand, from the next pose on: [{ pl (who wears it), g, i, at, w, give }]
 *                        (gi-garments.js hold)
 *   duo.pickRay(o, d, pl) what a ray from o along d meets first on player pl (or either): the gi
 *                        { pl, g, i, area, at, d } (a lapel is its jacket, the belt has no particle), or skin
 *                        { pl, skin: true, at, d }; the body is tucked a little under the gi, so the gi wins there
 */
(() => {
  const T = window.THREE;
  const R = window.GiRig;
  const Toon = window.GiToon;

  const CAST = { you: 'female', them: 'male' };
  const LOOKS = {
    you: {
      gi: '#2b2623', lapel: '#201c1a', skin: '#f3d2bd', skinTint: '#ffffff', hair: '#7e3a20', beard: false,
      belt: '#151211', bar: '#d90e14', stripe: '#f3eee6', rim: 0.36, ink: 'light', beltInk: 'light',
    },
    them: {
      gi: '#f6f2ea', lapel: '#ece4d7', skin: '#ecc7ad', skinTint: '#ffffff', hair: '#33221a', beard: true,
      belt: '#2c5aa6', bar: '#151110', stripe: '#f6f2ea', rim: 0.16, ink: 'dark', beltInk: 'dark',
    },
  };
  const DEFLATE = window.GiCharacter.DEFLATE; // m the body is tucked in under the gi (gi-toon.js bodyMaterial)
  // ids for the ink pass (1..127): a line is drawn wherever one part meets another
  const PARTS = ['torso', 'limbs', 'head', 'hair', 'hands', 'feet', 'jacket', 'sleeveL', 'sleeveR', 'legL', 'legR', 'belt', 'lapel'];
  const GI_PARTS = new Set(['jacket', 'sleeveL', 'sleeveR', 'legL', 'legR', 'lapel']);
  const idsFor = (k) => Object.fromEntries(PARTS.map((p, i) => [p, 1 + k * 20 + i]));

  function createFigure(role) {
    const look = LOOKS[role];
    const ids = idsFor(role === 'you' ? 1 : 0);
    const char = window.GiCharacter.create(CAST[role], look, ids);
    const gi = window.GiGarments.create(look, ids, { ...char.fit, hole: true });
    const group = new T.Group();
    group.add(char.group, gi.group);
    const kindOf = Object.fromEntries(Object.entries(ids).map(([k, v]) => [v, k]));
    const parts = [...char.parts, ...gi.parts.map((p) => ({ ...p, ink: {} }))];
    const light = look.ink === 'light';
    parts.forEach((p) => {
      p.mesh.userData.beauty = p.mesh.material;
      const kind = kindOf[p.id];
      if (p.ink.cover) p.mesh.userData.ink = Toon.idMaterial(p.id, false, { light, deflate: DEFLATE, id: ids.jacket, low: ids.legL, hair: ids.hair });
      else p.mesh.userData.ink = Toon.idMaterial(p.id, GI_PARTS.has(kind) ? light : kind === 'belt' ? look.beltInk === 'light' : false, null, !!p.hole);
    });
    return { role, char, gi, group, parts };
  }

  function createDuo() {
    const figs = { you: createFigure('you'), them: createFigure('them') };
    const group = new T.Group();
    group.add(figs.you.group, figs.them.group);
    let you = 1;
    let rigs = null;
    let swap = true;
    const held = {}; // elbows', knees' and hands' turns last frame (GiLimits.steady)
    const at = (pl) => (pl === you ? figs.you : figs.them);
    let explicit = [];
    let lapel = null;

    function setYou(y) {
      if (y === you) return;
      you = y;
      swap = true;
    }

    function pose(p) {
      // The same cloth point follows the fist on the board, in stills and in a film.
      // Explicit Studio grips take priority. Never keep an old pinch on a recycled duo.
      lapel = explicit.length ? null : p.lapel;
      let grips = explicit;
      if (lapel) {
        const { actor, hand, w } = lapel;
        const { J, NJ } = window.GMM;
        const k = 3 * (actor * NJ + (hand ? J.RightHand : J.LeftHand));
        const flap = lapel.same ? hand : 1 - hand;
        grips = [{ pl: 1 - actor, g: 'jacket', i: window.GiGarments.upperLapel(flap), at: p.subarray(k, k + 3), w, give: 0.02 }];
      }
      [0, 1].forEach(pl => at(pl).gi.hold(grips.filter(h => h.pl === pl)));
      rigs = [0, 1].map((pl) => {
        const fit = at(pl).char.fit;
        const rig = R.build(p, pl, fit);
        fit.colliders(rig); // limb capsules on the middle of the flesh
        return rig;
      });
      dress();
    }
    function dress() {
      // elbows, knees and hands roll over gradually, fingers close round what they hold, toes bend
      // against what they press on (gi-limits.js)
      window.GiLimits.steady(rigs, held);
      window.GiLimits.touch(rigs);
      if (lapel) {
        const arm = rigs[lapel.actor].arms[lapel.hand];
        const curl = arm.grip?.curl ?? 0.6;
        arm.grip = { curl: curl + (1.85 - curl) * lapel.w, w: Math.max(arm.grip?.w || 0, lapel.w) };
      }
      // (the skin's bone affines carry the trousers' seat: gi-seat.js)
      [0, 1].forEach((pl) => at(pl).gi.anchor(rigs[pl], at(pl).char.pose(rigs[pl])));
    }

    const colliders = (pl) => [
      ...rigs[pl].colliders.map((c) => ({ ...c, own: true })),
      ...rigs[1 - pl].colliders.map((c) => ({ ...c, own: false })),
    ];

    function step(dt, sub = 3, iters = 1) {
      [0, 1].forEach((pl) => {
        const cols = colliders(pl);
        at(pl).gi.step(dt, sub, iters, cols);
        at(pl).char.step(dt, cols);
      });
    }
    function reset() {
      // a cut: this pose's own elbow and hand turns, not ones eased from the last pose shown
      Object.keys(held).forEach((k) => delete held[k]);
      if (rigs) dress();
      [0, 1].forEach((pl) => {
        at(pl).gi.reset();
        at(pl).char.reset(colliders(pl));
      });
    }
    function settle(n) {
      [0, 1].forEach((pl) => at(pl).gi.settle(n, colliders(pl)));
    }
    // what a wearer's lapels must not pass through (gi-drape.js); GiRig's colliders run per side
    // [upper arm, forearm, hand, thigh, shin, foot], then the torso, the neck and the head last
    function drapeOver(pl) {
      const own = at(pl).gi.tubes;
      const other = at(1 - pl).gi.tubes;
      const cols = rigs[1 - pl].colliders;
      const caps = [cols[5], cols[11], cols[cols.length - 1]].map((c) => window.GiDrape.capsule(c));
      return [...own.sleeves, ...own.legs, ...other.sleeves, ...other.legs, ...caps];
    }
    function sync() {
      [0, 1].forEach((pl) => at(pl).gi.sync(rigs ? drapeOver(pl) : []));
    }
    function inkMode(on) {
      [figs.you, figs.them].forEach((f) => f.parts.forEach((p) => (p.mesh.material = on ? p.mesh.userData.ink : p.mesh.userData.beauty)));
    }
    function swapped() {
      const s = swap;
      swap = false;
      return s;
    }
    function hold(list) {
      explicit = list || [];
    }
    const ray = new T.Raycaster();
    const TUCK = DEFLATE + 0.012; // m the body under the gi can stand out of it (it is drawn tucked in)
    function pickRay(o, d, only = null) {
      ray.set(new T.Vector3(o[0], o[1], o[2]), new T.Vector3(d[0], d[1], d[2]).normalize());
      let gi = null;
      let skin = null;
      [0, 1].forEach((pl) => {
        if (only !== null && pl !== only) return;
        const meshes = at(pl).parts.map((p) => p.mesh).filter((m) => m.visible);
        ray.intersectObjects(meshes, false).forEach((h) => {
          const tag = h.object.userData.cloth;
          if (tag && (!gi || h.distance < gi.h.distance)) gi = { pl, tag, h };
          if (!tag && (!skin || h.distance < skin.h.distance)) skin = { pl, h };
        });
      });
      const p = (h) => [h.point.x, h.point.y, h.point.z];
      if (!gi || (skin && skin.h.distance < gi.h.distance - TUCK)) return skin ? { pl: skin.pl, skin: true, at: p(skin.h), d: skin.h.distance } : null;
      const garments = at(gi.pl).gi;
      const pt = p(gi.h);
      const out = { pl: gi.pl, at: pt, d: gi.h.distance };
      if (gi.tag === 'belt') return { ...out, g: 'belt', i: -1, area: 'faixa' };
      const g = gi.tag === 'lapel' ? 'jacket' : gi.tag;
      let i;
      if (gi.tag === 'lapel' || !gi.h.face) i = garments.nearest(g, pt);
      else {
        // the corner of the face it hit nearest the point (a cloth's vertices are its particles)
        const X = garments.PIECES[g].x;
        const near = (k) => (X[k * 3] - pt[0]) ** 2 + (X[k * 3 + 1] - pt[1]) ** 2 + (X[k * 3 + 2] - pt[2]) ** 2;
        i = [gi.h.face.a, gi.h.face.b, gi.h.face.c].reduce((a, b) => (near(b) < near(a) ? b : a));
      }
      const area = garments.area(g, i);
      return { ...out, g, i, area: gi.tag === 'lapel' && area !== 'gola' ? 'lapela' : area };
    }

    return { group, figs, setYou, pose, step, reset, settle, sync, inkMode, swapped, hold, pickRay, get you() { return you; } };
  }

  window.GiFigure = { createDuo, LOOKS, CAST };
})();
