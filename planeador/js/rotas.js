/*
 * Planeador - "Quero…": what you want to do from here, and the way there. Every position the map reaches from
 * where you are, with the shortest natural route to it, and the usual intentions said as such: get on top,
 * pass, mount, take the back, change guard, attack the legs, finish, escape, stand up. A route is made of the
 * map's own moves (GrappleMap animations, or options that flow), so following it plays them one after the
 * other. It counts on his reactions only when the way needs one (he defends, posts, turns, puts his guard
 * back), never on him attacking you, and prefers your own moves and the ways that keep you out of his finishes.
 */
(() => {
  const G = window.GM;
  const P = window.Planner;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // his moves a route may count on: reactions, not his attacks
  const REACTIONS = new Set(['escape', 'control', 'guard']);
  // a step of yours costs 1; his reaction more (you don't decide it), a glide a touch more than an animation,
  // and a step into a position where he holds a finish on you more again
  const COST = { mine: 1, his: 1.6, glide: 0.05, danger: 1, max: 12 };
  const LEGS = /heel hook|toe hold|chave de joelho|chave de tornozelo|botinha|chave aoki|chave estima|dedos do pé|atacar os joelhos/i;
  const SPIN = /\brol(ar|amento|a)\b|invert|inversão|\brodar\b|girar|pião|berimbolo|granby|imanari|twister|hip heist/i;
  // the techniques you can pick by name, each family in its own list, with where it can be done from
  const FAMILIES = [
    { id: 'raspagem', title: 'Raspagens', kind: 'sweep', test: (m) => m.kind === 'sweep' },
    { id: 'passagem', title: 'Passagens', kind: 'pass', test: (m) => m.kind === 'pass' && !m.fin },
    { id: 'queda', title: 'Quedas', kind: 'takedown', test: (m) => m.kind === 'takedown' },
    { id: 'costas', title: 'Ir às costas', kind: 'back', test: (m) => m.kind === 'back' },
    { id: 'rolar', title: 'Rolar, rodar e inverter', kind: 'escape', test: (m) => SPIN.test(m.name) && m.kind !== 'sub' },
    { id: 'pernas', title: 'Ataques às pernas', kind: 'sub', test: (m) => m.kind === 'sub' && LEGS.test(m.name) },
    { id: 'fin', title: 'Finalizações', kind: 'sub', test: (m) => m.kind === 'sub' && P.endsAt(m) },
  ];
  // which lists come first, by where you are
  const FAMILY_ORDER = {
    baixo: ['raspagem', 'rolar', 'pernas', 'costas', 'fin', 'passagem', 'queda'],
    'costas-dele': ['rolar', 'raspagem', 'fin', 'pernas', 'costas', 'passagem', 'queda'],
    cima: ['passagem', 'costas', 'fin', 'pernas', 'rolar', 'raspagem', 'queda'],
    costas: ['fin', 'costas', 'rolar', 'pernas', 'passagem', 'raspagem', 'queda'],
    'em-pe': ['queda', 'costas', 'pernas', 'fin', 'rolar', 'passagem', 'raspagem'],
  };
  const PER_FAMILY = 5;
  // the leg entanglements themselves (where leg attacks live)
  const LEG_SPOT = /ashi|50\/50|sela|saddle|honey hole|sankaku|nó de pernas|leg ride|heel hook|toe hold|chave de joelho/i;
  const HALF = /^meia-guarda\b/i;
  // the guards by their names (the guard group also holds moments such as "Rolamento Imanari completo")
  const GUARD_NAME = /^(guarda|borboleta|single-leg x|de la riva)\b/i;
  // a settled position, not a moment inside a technique ("Guarda polvo: raspagem de quadril", "A puxar para a guarda…")
  const SETTLED = (name) => !/:|, a /.test(name) && !/^(a|à|ao|raspagem|de pé)\b/i.test(name);
  /** the kind of guard, to offer each once: "Guarda fechada com overhook" and "Guarda fechada" are one */
  const guardType = (name) => name.split(/[,:]/)[0].toLowerCase().split(' ').slice(0, 2).join(' ');
  const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);

  const { sideOf, landOf, movesFrom: from } = P;
  const finishes = (p, who) => (from[p] || []).filter((m) => m.kind === 'sub' && P.endsAt(m) && sideOf(m) === who);
  /** caught: in one of his submissions, with his finishes there */
  const caught = (p, me) => G.positions[p].group === 'finalizacao' && finishes(p, 1 - me).length > 0;

  /** where you are there: 'em-pe', 'costas' (you have his back), 'costas-dele' (he has yours), 'cima', 'baixo' */
  function role(p, me) {
    const pos = G.positions[p];
    if (pos.group === 'em-pe') return 'em-pe';
    if (pos.back !== undefined) return pos.back === me ? 'costas' : 'costas-dele';
    return P.roleAt(p, me) === 'top' ? 'cima' : 'baixo';
  }
  const ROLE_TEXT = { 'em-pe': 'em pé', costas: 'nas costas dele', 'costas-dele': 'com ele nas tuas costas', cima: 'por cima', baixo: 'por baixo' };
  /** his move is a reaction only if it doesn't put you underneath or take your back (that would be his attack) */
  const reaction = (before, after) =>
    !(['cima', 'costas', 'em-pe'].includes(before) && ['baixo', 'costas-dele'].includes(after)) && !(after === 'costas-dele' && before !== 'costas-dele');

  /** a small binary heap on .cost */
  function heap() {
    const a = [];
    return {
      size: () => a.length,
      push(x) {
        a.push(x);
        for (let i = a.length - 1; i > 0; ) {
          const j = (i - 1) >> 1;
          if (a[j].cost <= a[i].cost) break;
          [a[i], a[j]] = [a[j], a[i]];
          i = j;
        }
      },
      pop() {
        const top = a[0];
        const last = a.pop();
        if (a.length) {
          a[0] = last;
          for (let i = 0; ; ) {
            const l = 2 * i + 1;
            const r = l + 1;
            let k = i;
            if (l < a.length && a[l].cost < a[k].cost) k = l;
            if (r < a.length && a[r].cost < a[k].cost) k = r;
            if (k === i) break;
            [a[i], a[k]] = [a[k], a[i]];
            i = k;
          }
        }
        return top;
      },
    };
  }

  /** the cheapest way to every (position, which player you are) from here */
  function explore(p0, me0) {
    const key = (p, me) => `${p}:${me}`;
    const start = { p: p0, me: me0, cost: 0, prev: null, m: null, mine: true };
    const best = new Map([[key(p0, me0), start]]);
    const q = heap();
    q.push(start);
    while (q.size()) {
      const s = q.pop();
      if (s !== best.get(key(s.p, s.me))) continue;
      for (const m of from[s.p] || []) {
        if (!m.to || P.endsAt(m)) continue;
        const mine = sideOf(m) === s.me;
        if (!mine && (!REACTIONS.has(m.kind) || /backwards:/.test(m.src) ||
          (G.positions[s.p].control === 'roll' && G.positions[m.to].control === 'truck'))) continue;
        const me = mine ? landOf(m) : 1 - landOf(m);
        if (!mine && !reaction(role(s.p, s.me), role(m.to, me))) continue;
        const cost = s.cost + (mine ? COST.mine : COST.his) + (m.glide ? COST.glide : 0) + (caught(m.to, me) ? COST.danger : 0);
        if (cost > COST.max) continue;
        const k = key(m.to, me);
        const cur = best.get(k);
        if (!cur || cost < cur.cost) {
          const n = { p: m.to, me, cost, prev: s, m, mine };
          best.set(k, n);
          q.push(n);
        }
      }
    }
    return best;
  }

  function routeTo(s) {
    const out = [];
    for (let x = s; x && x.m; x = x.prev) out.unshift({ m: x.m, mine: x.mine });
    return out;
  }

  /** the intentions, from where you are: [{ id, label, kind, route, to }] - the nearest way to each */
  function goals(states, p0, me0) {
    const here = role(p0, me0);
    const group0 = G.positions[p0].group;
    const bad = here === 'costas-dele' || (here === 'baixo' && ['cem-quilos', 'montada', 'tartaruga'].includes(group0)) || caught(p0, me0);
    const sorted = [...states.values()].filter((s) => s.m).sort((a, b) => a.cost - b.cost);
    const name = (s) => G.positions[s.p].name;
    // goals about you end with your own move (you stand up, not him)
    const nearest = (test) => sorted.find((s) => s.mine && test(s.p, s.me, G.positions[s.p], s));
    const list = [];
    const add = (id, label, kind, test) => {
      const s = nearest(test);
      if (s) list.push({ id, label, kind, route: routeTo(s), to: s });
      return s;
    };
    // a guard you play: underneath, in a settled guard position, not caught in anything
    const guard = (p, me, pos) => GUARD_NAME.test(pos.name) && role(p, me) === 'baixo' && SETTLED(pos.name) && !caught(p, me);
    const half = (p, me, pos) => HALF.test(pos.name) && SETTLED(pos.name) && !caught(p, me);
    if (bad) add('fugir', 'Fugir', 'escape', (p, me, pos) => guard(p, me, pos) || (half(p, me, pos) && role(p, me) === 'baixo') || ['cima', 'em-pe', 'costas'].includes(role(p, me)));
    if (here !== 'cima' && here !== 'costas') {
      const label = here === 'em-pe' ? 'Derrubá-lo' : here === 'costas-dele' ? 'Fugir e ficar por cima' : 'Raspar e ficar por cima';
      add('cima', label, here === 'em-pe' ? 'takedown' : 'sweep', (p, me, pos) => role(p, me) === 'cima' && pos.group !== 'finalizacao' && !pos.control);
    }
    if (here === 'cima' && ['guarda', 'meia-guarda', 'passagem'].includes(group0)) {
      add('passar', 'Passar a guarda', 'pass', (p, me, pos) => role(p, me) === 'cima' && ['cem-quilos', 'montada'].includes(pos.group));
    }
    // the top positions by name (their groups also hold neighbours: knee on belly sits with side control);
    // not the one you're already on top in
    const top = (re) => (p, me, pos) => re.test(pos.name) && role(p, me) === 'cima' && p !== p0;
    const onTop = here !== 'cima' && here !== 'em-pe' ? ', por cima' : '';
    const addTop = (id, label, re) => {
      if (!(here === 'cima' && re.test(G.positions[p0].name))) add(id, `${label}${re.test(G.positions[p0].name) ? onTop : ''}`, 'control', top(re));
    };
    addTop('montada', 'Ir para a montada', /^montada\b/i);
    addTop('cem', 'Ir para os cem quilos', /^cem quilos\b/i);
    addTop('joelho', 'Ir para o joelho na barriga', /^joelho na barriga\b/i);
    addTop('norte-sul', 'Ir para o norte-sul', /^norte-sul\b/i);
    if (here !== 'costas') add('costas', 'Tomar-lhe as costas', 'back', (p, me) => role(p, me) === 'costas');
    // the guards: the nearest few kinds you can get to play (one of each, not the one you're in)
    if (here !== 'cima' && here !== 'costas') {
      const verb = here === 'em-pe' ? 'Puxar para a' : here === 'baixo' && group0 === 'guarda' ? 'Mudar para a' : 'Recuperar a';
      const kinds = new Set([guardType(G.positions[p0].name)]);
      for (const s of sorted) {
        if (list.filter((g) => g.id === 'guarda').length >= 4) break;
        if (!s.mine || kinds.has(guardType(name(s))) || !guard(s.p, s.me, G.positions[s.p])) continue;
        kinds.add(guardType(name(s)));
        const article = /^guarda\b/i.test(name(s)) ? '' : 'guarda ';
        list.push({ id: 'guarda', label: `${verb} ${article}${lc(name(s))}`, kind: 'guard', route: routeTo(s), to: s });
      }
    }
    const halfRole = here === 'cima' ? 'cima' : 'baixo';
    add('meia', `Ir para a meia-guarda ${ROLE_TEXT[halfRole]}`, 'guard', (p, me, pos) => half(p, me, pos) && role(p, me) === halfRole && p !== p0);
    const legs = (p, me) => (from[p] || []).some((m) => m.kind === 'sub' && sideOf(m) === me && LEGS.test(m.name));
    if (!add('pernas', 'Atacar as pernas', 'sub', (p, me, pos) => LEG_SPOT.test(pos.name) && legs(p, me))) add('pernas', 'Atacar as pernas', 'sub', legs);
    // standing up: in his guard when you're on top of it, back on your feet otherwise
    if (here === 'cima' && ['guarda', 'meia-guarda'].includes(group0)) {
      add('levantar', 'Levantar-te na guarda dele', 'pass', (p, me, pos) => /^de pé\b/i.test(pos.name) && role(p, me) === 'cima');
    } else if (here === 'baixo' || here === 'costas-dele') {
      add('levantar', 'Levantar-te', 'escape', (p, me, pos) => pos.group === 'em-pe');
    }
    list.forEach((g) => (g.section = 'ir'));
    // the techniques by name: for each family the nearest few, with the setups that lead to where each starts
    // (from here too: those are on the arcs, but a list per family is where you look for one)
    const start = states.get(`${p0}:${me0}`);
    const all = [start, ...sorted];
    for (const id of FAMILY_ORDER[here]) {
      const fam = FAMILIES.find((f) => f.id === id);
      const seen = new Set();
      // Never bury the player's direct options. Among routes requiring a setup,
      // prefer a real recording to an unanimated note of the same technique.
      const choices = all.flatMap(s => (from[s.p] || []).filter(m => sideOf(m) === s.me && m.to && fam.test(m))
        .map(m => ({ s, m })));
      const tier = ({s, m}) => s === start ? 0 : m.planOnly ? 3 : m.glide ? 2 : 1;
      choices.sort((a, b) => tier(a) - tier(b));
      for (const { s, m } of choices) {
        if (seen.size >= PER_FAMILY) break;
        if (seen.has(m.name)) continue;
        seen.add(m.name);
        // a finish that only says "Finalizar" is named after where it is done
        const label = m.name === 'Finalizar' ? `Finalizar: ${lc(G.positions[s.p].name)}` : m.name;
        list.push({ id, section: id, title: fam.title, label: label + (m.planOnly ? ' · só no plano' : ''),
          kind: m.kind, route: [...routeTo(s), { m, mine: true }], to: { p: m.to, me: landOf(m) } });
      }
    }
    return list;
  }

  const steps = (n) => (n === 1 ? '1 passo' : `${n} passos`);
  const preview = (route) => route.slice(0, 3).map((s) => `${s.mine ? 'Tu' : 'Ele'}: ${esc(s.m.name)}`).join(' → ') + (route.length > 3 ? ' → …' : '');
  const theirs = (route) => (route.some((s) => !s.mine) ? ' · conta com a reação dele' : '');

  /**
   * The "Quero…" sheet: the intentions, then every position you can reach (by group, or searched by name).
   * onFollow(route) is called with the chosen route ([{ m, mine }]).
   */
  function openSheet(sheet, { plan, kinds, onFollow }) {
    const step = P.current(plan);
    const me0 = P.indexOf(plan, step);
    const states = explore(step.node, me0);
    const wants = goals(states, step.node, me0);
    const places = [...states.values()].filter((s) => s.m).sort((a, b) => a.cost - b.cost || G.positions[a.p].name.localeCompare(G.positions[b.p].name, 'pt'));
    const counts = {};
    places.forEach((s) => (counts[G.positions[s.p].group] = (counts[G.positions[s.p].group] || 0) + 1));
    let group = '';
    let query = '';
    const row = (g) => `<li><button data-goal="${wants.indexOf(g)}" style="--k:${kinds[g.kind].color}">
        <span class="all-opts__kind"><i></i>${steps(g.route.length)}${theirs(g.route)}</span>
        <b>${esc(g.label)}</b><small>${preview(g.route)} <span class="quero__dest">· acabas em ${esc(G.positions[g.to.p].name)}</span></small></button></li>`;
    const goTo = wants.filter((g) => g.section === 'ir');
    const families = [...new Set(wants.filter((g) => g.section !== 'ir').map((g) => g.section))];
    sheet.innerHTML = `
      <div class="sheet__card sheet__card--list quero">
        <h2>Quero…</h2>
        <p>Escolhe para onde queres ir ou a técnica que queres fazer: o planeador junta os passos do mapa até lá, os teus e, quando o caminho precisa, a reação dele.</p>
        <h3 class="quero__head">Ir para</h3>
        <ul class="all-opts quero__goals">${goTo.map(row).join('') || '<li class="all-opts__none">Daqui o mapa não leva a lado nenhum.</li>'}</ul>
        <h3 class="quero__head">Técnicas</h3>
        ${families
          .map((f) => {
            const list = wants.filter((g) => g.section === f);
            return `<h4 class="quero__sub">${esc(list[0].title)}</h4><ul class="all-opts quero__goals">${list.map(row).join('')}</ul>`;
          })
          .join('')}
        <h3 class="quero__head">Todas as posições · ${places.length}</h3>
        <div class="filters" data-groups>
          <button class="is-on" data-group="">Todas</button>
          ${Object.keys(G.groups).filter((k) => counts[k]).map((k) => `<button data-group="${k}">${esc(G.groups[k])} · ${counts[k]}</button>`).join('')}
        </div>
        <input class="search" type="search" placeholder="Procurar posição…" data-search />
        <ul class="all-opts" data-places></ul>
        <div class="sheet__actions"><button class="btn" data-close>Fechar</button></div>
      </div>`;
    const ul = sheet.querySelector('[data-places]');
    const paint = () => {
      const q = query.trim().toLowerCase();
      const shown = places.filter((s) => (!group || G.positions[s.p].group === group) && (!q || G.positions[s.p].name.toLowerCase().includes(q)));
      ul.innerHTML = shown
        .slice(0, 200)
        .map((s) => {
          const route = routeTo(s);
          const kind = kinds[route[route.length - 1].m.kind];
          return `<li><button data-place="${places.indexOf(s)}" style="--k:${kind.color}">
              <span class="all-opts__kind"><i></i>${esc(G.groups[G.positions[s.p].group])} · ${G.positions[s.p].control ? (s.me ? 'a defender' : 'em controlo') : ROLE_TEXT[role(s.p, s.me)]} · ${steps(route.length)}${theirs(route)}</span>
              <b>${esc(G.positions[s.p].name)}</b><small>${preview(route)}</small></button></li>`;
        })
        .join('') || '<li class="all-opts__none">Nenhuma posição com esse filtro.</li>';
    };
    paint();
    sheet.hidden = false;
    sheet.onclick = (e) => {
      const g = e.target.closest('[data-group]');
      if (g) {
        group = g.dataset.group;
        sheet.querySelectorAll('[data-group]').forEach((b) => b.classList.toggle('is-on', b === g));
        paint();
      }
      const goal = e.target.closest('[data-goal]');
      const place = e.target.closest('[data-place]');
      if (goal || place) {
        sheet.hidden = true;
        onFollow(goal ? wants[Number(goal.dataset.goal)].route : routeTo(places[Number(place.dataset.place)]));
      }
      if (e.target.closest('[data-close]') || e.target === sheet) sheet.hidden = true;
    };
    sheet.querySelector('[data-search]').oninput = (e) => {
      query = e.target.value;
      paint();
    };
  }

  window.PlanRoutes = { explore, goals, role, openSheet };
})();
