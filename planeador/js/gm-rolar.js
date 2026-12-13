// A roll is an ordinary plan, not a second playback or storage format. Look
// ahead before picking a branch: a plausible first step can have a poor exit.
(() => {
  const P = window.Planner, G = window.GM;
  const forward = new Map(), incoming = new Map();
  function add(map, key, m) {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(m);
  }
  for (const m of G.moves) {
    if (!G.rollQuality?.[m.id] || m.glide || m.planOnly || !m.frames?.[1] || m.to === m.from ||
        /backwards:/.test(m.src) || /^(Desistir|Voltar atrás|Recuar|Largar e voltar)/i.test(m.name)) continue;
    // The recorded omoplata escape is also a terminal gallery pose. Its
    // incoming move is available for "Simular até aqui", never as a fake win.
    if (P.endsAt(m) && m.kind !== 'sub') {
      if (!P.movesFrom[m.to]) add(incoming, m.to, m);
      continue;
    }
    add(forward, m.from, m);
    add(incoming, m.to, m);
  }

  const quality = m => G.rollQuality[m.id];
  function pick(list, rand, weight) {
    // Draw once per candidate; weights bias the choice without imposing
    // alternating turns (e.g. the person rolling can keep that initiative).
    let chosen, best = -Infinity;
    for (const m of list) {
      const score = Math.log(Math.max(rand(), 1e-12)) / weight(m);
      if (score > best) { chosen = m; best = score; }
    }
    return chosen;
  }
  function materialise(path, you, final) {
    if (final) for (const m of path) you ^= P.sideOf(m) ^ P.landOf(m);
    const plan = P.create(path[0].from, you === 0);
    for (const m of path) P.advance(plan, m);
    return plan;
  }

  function generate(id, you, { rand = Math.random, previous } = {}) {
    const final = !P.movesFrom[id];
    const map = final ? incoming : forward;
    const target = 6 + Math.floor(rand() * 6);
    const before = previous?.steps.slice(1).map(s => s.move) || [];
    let winner = null, highest = -Infinity;
    for (let trial = 0; trial < 64; trial++) {
      const seen = new Set([id]), names = new Set(), groups = new Set([G.positions[id].group]);
      const path = [];
      let at = id, last = null, changes = 0, repeats = 0, clean = 0;
      for (let i = 0; i < target + 4; i++) {
        const options = (map.get(at) || []).filter(m =>
          !seen.has(final ? m.from : m.to) && (!final || !i || !P.endsAt(m)));
        if (!options.length) break;
        const actor = final ? P.landOf : P.sideOf;
        const m = pick(options, rand, x => {
          const end = !final && P.endsAt(x);
          const reaction = last !== null && actor(x) !== last;
          return (end ? i < target - 2 ? 0.05 : 7 : 1) * (reaction ? 2 : 1) *
            (names.has(x.name) ? 0.2 : 1) * (before.includes(x.id) ? 0.35 : 1) *
            (quality(x) === 2 ? 2 : 1);
        });
        if (last !== null && actor(m) !== last) changes++;
        last = final ? P.sideOf(m) : P.landOf(m);
        if (names.has(m.name)) repeats++;
        names.add(m.name);
        clean += quality(m) === 2 ? 1 : 0;
        path.push(m);
        at = final ? m.from : m.to;
        seen.add(at);
        const pos = G.positions[at];
        groups.add(pos.group);
        const ends = !final && P.endsAt(m);
        // Never stop just because a random counter expired in the middle of
        // a roll or throw. Prefer a finish or a stable, editable control.
        const midway = pos.control === 'roll' || /^A (meio|começar|tentar|subir|passar|virar|rolar|fugir|entrar|dar|levantar)\b/.test(pos.name);
        if (ends || i >= target - 1 || i === 0 || options.length === 1 || !midway) {
          const same = path.length === before.length && path.every((x, j) => x.id === before[final ? i - j : j]);
          const score = rand() * 4 + 3 * Math.min(changes, 3) + 2 * groups.size + clean / path.length * 3
            - 1.6 * Math.abs(path.length - target) - repeats * 3 + (ends ? 7 : midway ? -12 : 0)
            - (same ? 22 : 0) - (changes ? 0 : 9) - (path.length < 4 ? 18 : 0);
          if (score > highest) {
            highest = score;
            winner = final ? path.slice().reverse() : path.slice();
          }
        }
        if (ends) break;
      }
    }
    return winner && materialise(winner, you, final);
  }
  window.PlanRoll = { generate };
})();
