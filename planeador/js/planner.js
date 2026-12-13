/*
 * Planeador - the sequence model (no DOM). A plan is a start position + who "you" are + a list
 * of moves; either player can move at any step, so the plan can follow what he might do too.
 * World tracking: the world pose is R(node pose); an animated move plays inverse(rFrom) then R
 * on its frames and lands at R' = rTo . inverse(rFrom) . R - so every step continues seamlessly.
 * Moves GrappleMap doesn't animate ("glide": hub techniques and curated mat options) place the
 * destination pose where the players are, keeping who is who, and the app glides into it.
 * A glide move with no destination is a finish: the sequence ends there.
 * Player identity follows the swaps: the mover of an animated move is m.mover ^ m.rFrom.s ^ R.s,
 * of a glide move m.by ^ R.s.
 */
(() => {
  const { decode, apply, inverse, compose, identity, J, NJ } = window.GMM;
  const G = window.GM;
  const KEY = 'feu.planeador.v1';

  // what the Estúdio made (its moves, re-makes and positions: studio-merge.js) plays with a sound body however it
  // was published there (studio-esqueleto.js); GrappleMap's own data plays as it is
  const made = (x) => x.src === 'estudio' || x.edited === 'estudio';
  const sound = (x, p) => (window.SESQ && made(x) ? window.SESQ.sane(p) : p);
  const pose = {};
  Object.entries(G.positions).forEach(([id, p]) => {
    pose[id] = sound(p, decode(p.pos));
    if (p.viewYaw != null) pose[id].viewYaw = p.viewYaw;
    if (p.lapel) pose[id].lapel = p.lapel;
  });
  const frames = {};
  const movesFrom = {};
  G.moves.forEach((m) => {
    (movesFrom[m.from] = movesFrom[m.from] || []).push(m);
  });
  const framesOf = (m) => (frames[m.id] = frames[m.id] || m.frames.map((f) => sound(m, decode(f))));
  /** a move re-made while the page is open (studio-merge.js refresh): its frames are read again */
  const forget = (id) => delete frames[id];
  const byId = Object.fromEntries(G.moves.map((m) => [m.id, m]));
  // Old concluding notes are replayable, but never offered as current actions.
  for (const [id, replacement] of Object.entries(G.replaced || {})) byId[id] = replacement.note;

  /** World index of pose slot 0. Saved youTop is this slot, not a physical height. */
  const topWorld = (R) => (R.s ? 1 : 0);
  const sideOf = m => m.glide ? m.by : m.mover ^ m.rFrom.s;
  const landOf = m => m.glide ? m.result : m.mover ^ m.rTo.s;
  /** world index of whoever makes move m from a step with reorientation R */
  const moverOf = (m, R) => sideOf(m) ^ R.s;
  /**
   * Heads turned aside ([player 0, player 1] degrees, + = to that player's right: studio moves' look)
   * through a reorientation: swapped with the players, the other way round in a mirror
   */
  const lookThrough = (R, l) => {
    const v = R.s ? [l[1], l[0]] : [l[0], l[1]];
    return R.m ? [-v[0], -v[1]] : v;
  };

  function create(start, youAreTop = false) {
    const R0 = identity();
    return {
      start,
      you: youAreTop ? topWorld(R0) : 1 - topWorld(R0),
      steps: [{ node: start, R: R0, move: null, by: null }],
    };
  }

  const current = (plan) => plan.steps[plan.steps.length - 1];
  const worldPose = (step) => apply(step.R, pose[step.node]);

  // ---------------------------------------------------------------- placing a glide destination
  const coreXZ = (p, pl) => [p[(pl * NJ + J.Core) * 3], p[(pl * NJ + J.Core) * 3 + 2]];
  const centre = (p) => {
    let x = 0;
    let z = 0;
    for (let j = 0; j < NJ * 2; j++) {
      x += p[j * 3];
      z += p[j * 3 + 2];
    }
    return [x / (NJ * 2), z / (NJ * 2)];
  };
  const axisAngle = (p) => {
    const a = coreXZ(p, 0);
    const b = coreXZ(p, 1);
    return Math.atan2(b[0] - a[0], b[1] - a[1]); // GrappleMap's angle(): atan2(x, z)
  };
  const meanDist = (a, b) => {
    let d = 0;
    for (let j = 0; j < NJ * 2; j++) d += Math.hypot(a[j * 3] - b[j * 3], a[j * 3 + 1] - b[j * 3 + 1], a[j * 3 + 2] - b[j * 3 + 2]);
    return d / (NJ * 2);
  };

  /**
   * Reorientation putting `dest` where the players in `cur` are, with the swap fixed by who is who:
   * the turn about the vertical and the shift on the mat that move every joint the least
   * (least squares over both bodies), mirrored or not, whichever fits better. Aligning by the line
   * between the two torsos instead is unstable when the players are stacked (mount, side control):
   * that line is almost vertical and its direction on the mat is arbitrary, which flipped the scene.
   */
  function placeAt(dest, cur, s) {
    let best = null;
    const cc = centre(cur);
    [0, 1].forEach((m) => {
      const base = apply({ a: 0, o: [0, 0, 0], m, s }, dest);
      const cb = centre(base);
      let C = 0;
      let S = 0;
      for (let j = 0; j < NJ * 2; j++) {
        const ax = base[j * 3] - cb[0];
        const az = base[j * 3 + 2] - cb[1];
        const bx = cur[j * 3] - cc[0];
        const bz = cur[j * 3 + 2] - cc[1];
        C += ax * bx + az * bz;
        S += az * bx - ax * bz;
      }
      const turn = Math.atan2(S, C); // maximises the overlap for x' = c x + s z, z' = -s x + c z
      const c = Math.cos(turn);
      const sn = Math.sin(turn);
      const t = [cc[0] - (c * cb[0] + sn * cb[1]), cc[1] - (-sn * cb[0] + c * cb[1])];
      // apply() rotates before mirroring, so under a mirror the turn and the x shift flip sign
      const R = m ? { a: -turn, o: [-t[0], 0, t[1]], m, s } : { a: turn, o: [t[0], 0, t[1]], m, s };
      const d = meanDist(apply(R, dest), cur);
      if (!best || d < best.d) best = { R, d };
    });
    return best.R;
  }

  function landing(m, step) {
    if (!m.glide) return compose(compose(m.rTo, inverse(m.rFrom)), step.R);
    if (!m.to) return step.R;
    const by = moverOf(m, step.R);
    return placeAt(pose[m.to], worldPose(step), m.result ^ by);
  }

  /** the options at the current step, each tagged with who makes it and what it leads to */
  function options(plan, step = current(plan)) {
    if (step.end) return [];
    return (movesFrom[step.node] || []).map((m) => {
      const by = moverOf(m, step.R);
      const R2 = landing(m, step);
      const finish = endsAt(m);
      const after = finish ? [] : movesFrom[m.to];
      const afterBy = after.map((x) => moverOf(x, R2));
      const mineNext = after.filter((x, i) => afterBy[i] === plan.you);
      const theirNext = after.filter((x, i) => afterBy[i] !== plan.you);
      return {
        m,
        mine: by === plan.you,
        by,
        R2,
        finish,
        next: {
          mine: mineNext.length,
          theirs: theirNext.length,
          mineNames: mineNext.map((x) => x.name),
          theirNames: theirNext.map((x) => x.name),
          theirSubs: theirNext.filter((x) => x.kind === 'sub').map((x) => x.name),
        },
      };
    });
  }

  /** how the move is shown: GrappleMap frames placed in the world, or a glide between two poses */
  function playFrames(m, step, R2 = landing(m, step)) {
    if (!m.glide) {
      const T = compose(inverse(m.rFrom), step.R);
      const out = framesOf(m).map((f) => apply(T, f));
      if (pose[m.to]?.viewYaw != null || pose[m.to]?.lapel) {
        const target = apply(R2, pose[m.to]);
        out.viewYaw = target.viewYaw;
        out.lapel = target.lapel;
      }
      // hand-authored poses can differ by a few cm (mirrored moves in symmetric positions):
      // start from exactly what is on screen and ease into the animation
      const now = worldPose(step);
      if (meanDist(out[0], now) > 0.012) out.unshift(now);
      // a studio move's heads turned aside, frame by frame (out.look, as long as out)
      if (m.look) {
        out.look = m.look.map((l) => lookThrough(T, l));
        if (out.length > out.look.length) out.look.unshift(out.look[0].slice());
      }
      return out;
    }
    const from = worldPose(step);
    return [from, m.to ? apply(R2, pose[m.to]) : from];
  }

  /**
   * The time each gap of an animated move's frames takes (1 = one keyframe step): GrappleMap's "detailed"
   * pieces are keyed twice as densely, so half each; the ease-in frame playFrames may put first goes at
   * the pace of the first piece
   */
  function pace(m, frames) {
    const beats = m.pace || m.frames.slice(1).map(() => (m.detailed ? 0.5 : 1));
    return frames.length > beats.length + 1 ? [beats[0], ...beats] : beats;
  }

  /** a finish (it lands in its finishing pose), or a submission nobody can get out of, ends the sequence */
  const endsAt = (m) => !!m.fin || !m.to || !(movesFrom[m.to] || []).length;

  function advance(plan, m) {
    const step = current(plan);
    plan.steps.push({ node: m.to || step.node, R: landing(m, step), move: m.id, by: moverOf(m, step.R), end: endsAt(m) });
    return current(plan);
  }

  /**
   * The other ways a technique can go (bjjgraph outcomes): he defends (failure) or counters. The
   * attacker is still the one who tried it; `result` says where that person ends up in `to`.
   */
  function altLanding(m, alt, step) {
    const by = moverOf(m, step.R);
    return placeAt(pose[alt.to], worldPose(step), alt.result ^ by);
  }

  function advanceAlt(plan, m, index) {
    const step = current(plan);
    const alt = m.alt[index];
    plan.steps.push({
      node: alt.to, R: altLanding(m, alt, step), move: m.id, alt: index, by: moverOf(m, step.R),
      end: !(movesFrom[alt.to] || []).length,
    });
    return current(plan);
  }

  /** frames for showing an outcome instead of the success: a glide from the previous step */
  function altFrames(m, index, step) {
    const alt = m.alt[index];
    return [worldPose(step), apply(altLanding(m, alt, step), pose[alt.to])];
  }

  function undo(plan) {
    if (plan.steps.length > 1) plan.steps.pop();
  }

  function rewind(plan, index) {
    plan.steps = plan.steps.slice(0, index + 1);
  }

  // midway through a move GrappleMap's numbering doesn't say who is on top - pulling guard from the single leg, the
  // one going under is still its player 0 - so there, when one trunk is clearly lower, the bodies say (names as
  // import_grapplemap.py in_progress)
  const MIDWAY = /^A (começar|meio|tentar|subir|passar|virar|rolar|fugir|entrar|recuar|aproximar|puxar|tirar|levantar|libertar|dar)\b/;
  const trunkY = (p, pl) => (p[(pl * NJ + J.Core) * 3 + 1] + p[(pl * NJ + J.Neck) * 3 + 1]) / 2;

  // The recording's slots are fixed. Correct the labels and routing interpretation
  // without changing stored plans, physical transforms or the colour of either gi.
  const reversed = new Set(['tartaruga-arrasto', 'tres-quartos-de-montada-com-underhook',
    'lockdown-por-cima-contra-um-gancho-de-borboleta', 'homer', 'elevacao-da-borboleta-contra-os-joelhos-apertados']);
  function roleAt(id, me) {
    const pos = G.positions[id];
    if (pos.group === 'em-pe') return 'em-pe';
    if (MIDWAY.test(pos.name)) {
      const lower = trunkY(pose[id], 1 - me) - trunkY(pose[id], me);
      if (Math.abs(lower) > 0.25) return lower > 0 ? 'bottom' : 'top';
    }
    return me === (pos.upper ?? Number(reversed.has(id))) ? 'top' : 'bottom';
  }
  function roleOf(plan, step = current(plan)) {
    return roleAt(step.node, indexOf(plan, step));
  }

  // An escape can land in a submission held by the opponent. Do not infer the
  // holder from the last person who moved, or a winner merely from an empty list.
  function threat(step) {
    const m = byId[step.move];
    if (step.end) return m?.kind === 'sub' && step.alt === undefined ? step.by : null;
    if (!G.positions[step.node].sub) return null;
    const owners = new Set((movesFrom[step.node] || []).filter(x => x.kind === 'sub').map(sideOf));
    if (owners.size === 1) return owners.values().next().value ^ step.R.s;
    return m?.kind === 'sub' && step.alt === undefined ? step.by : null;
  }

  /** which GrappleMap player you are in the current position (0 / 1), standing positions too */
  function indexOf(plan, step = current(plan)) {
    return plan.you === topWorld(step.R) ? 0 : 1;
  }

  // ---------------------------------------------------------------- saved plans
  function saved() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || [];
    } catch (e) {
      return [];
    }
  }

  function save(plan, name) {
    const list = saved();
    list.unshift({
      name,
      at: new Date().toISOString(),
      start: plan.start,
      youTop: plan.you === topWorld(plan.steps[0].R),
      moves: plan.steps.slice(1).map((s) => (s.alt === undefined ? s.move : `${s.move}:${s.alt}`)),
    });
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 30)));
  }

  function remove(index) {
    const list = saved();
    list.splice(index, 1);
    localStorage.setItem(KEY, JSON.stringify(list));
  }

  /** saved plans store move ids; ids follow the generated data, so stop at the first that no longer fits */
  function load(entry) {
    const plan = create(entry.start, entry.youTop);
    for (const ref of entry.moves) {
      const [id, alt] = String(ref).split(':');
      const m = byId[id];
      const step = current(plan);
      if (!m || step.end || m.from !== step.node) break;
      const replacement = G.replaced?.[id];
      if (replacement?.path && alt === undefined) {
        // The saved shortcut used to finish halfway through a roll. Expand the
        // setup in memory; keep storage unchanged until the visitor saves.
        for (const move of replacement.path) advance(plan, byId[move]);
      } else if (alt !== undefined && m.alt && m.alt[Number(alt)]) advanceAlt(plan, m, Number(alt));
      else advance(plan, m);
    }
    return plan;
  }

  window.Planner = {
    create, current, worldPose, options, playFrames, pace, advance, advanceAlt, altFrames, undo, rewind, roleOf, indexOf,
    saved, save, remove, load, pose, byId, movesFrom, lookThrough, forget, sideOf, landOf, roleAt, threat, endsAt,
  };
})();
