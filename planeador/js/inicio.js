/* Positions and individual recordings share the board's graph. Only nearby cards own a canvas. */
(() => {
  const G = window.GM;
  const P = window.Planner;
  const common = ['guarda-fechada', 'meia-guarda', 'borboleta', 'cem-quilos', 'montada', 'tartaruga', 'costas', 'em-pe'];
  const fold = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const ids = [...new Set([...common, ...Object.keys(G.positions).sort((a, b) => G.positions[a].name.localeCompare(G.positions[b].name, 'pt'))])];
  const index = ids.map(id => {
    const pos = G.positions[id];
    return { id, pos, text: fold(`${pos.name} ${G.groups[pos.group]} ${pos.src || ''}`) };
  });
  const final = id => !P.movesFrom[id]?.length;
  function single(id, mine) {
    const m = P.byId[id];
    if (!m || m.glide || m.planOnly || !m.frames?.[1]) return null;
    const plan = P.create(m.from, P.sideOf(m) === Number(!mine));
    P.advance(plan, m);
    return plan;
  }

  // Match the action itself first, then its entry and landing. In particular
  // a request for an Americana shouldn't lead with an escape from one.
  const aliases = [
    [/rasteira|ouchi gari/i, 'trip'],
    [/chave de braço/i, 'armbar arm lock'],
    [/mata-leão/i, 'rear naked choke rnc'],
    [/arco e flecha/i, 'bow and arrow'],
    [/cortador de papel/i, 'paper cutter breadcutter corta pão'],
    [/chave de joelho/i, 'kneebar knee bar'],
    [/americana/i, 'keylock'],
  ];
  function recordings(kinds) {
    const featured = ['Rasteira', 'Americana', 'Passagem com joelho cruzado', 'Mata-leão',
      'Berimbolo', 'Cortador de papel', 'Raspagem pêndulo', 'Chave de braço da montada'];
    const shown = new Set();
    const rows = G.moves.filter(m => !m.glide && !m.planOnly && m.frames?.length > 1).map(m => {
      const group = m.kind, name = m.name;
      const title = fold(name);
      const source = G.positions[m.from].name;
      const dest = G.positions[m.to].name;
      const terms = aliases.filter(([re]) => re.test(name)).map(([, text]) => text).join(' ');
      const raw = /^(estudio|rule|FEU:)/.test(m.src) ? '' : m.src || '';
      const returning = /backwards:/.test(raw);
      const text = fold(`${name} ${source} ${dest} ${kinds[group].label} ${terms} ${returning ? 'regresso' : raw}`);
      const score = returning ? -1 : G.rollQuality?.[m.id] ?? 0;
      return { id: m.id, pos: { name, group }, title, text, source, dest, score, returning };
    });
    rows.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, 'pt') || a.source.localeCompare(b.source, 'pt'));
    const first = featured.map(name => rows.find(x => x.pos.name === name)).filter(Boolean);
    first.forEach(x => shown.add(x.id));
    return first.concat(rows.filter(x => !shown.has(x.id)));
  }

  // A terminal pose can be inspected from either side. Offer its real entry, carrying
  // the chosen player back through the recording's swap, rather than inventing an exit.
  function setup(id, you) {
    const m = G.moves.find(x => x.to === id && !x.glide) || G.moves.find(x => x.to === id);
    if (!m) return null;
    const swap = m.glide ? m.by ^ m.result : m.rFrom.s ^ m.rTo.s;
    return P.create(m.from, (you ^ swap) === 0);
  }

  function labels(id) {
    const pos = G.positions[id];
    if (pos.control === 'truck') return ['A defender', 'A controlar'];
    if (pos.control === 'roll') return ['A reagir', 'A rolar'];
    if (pos.control === 'lower') return ['A defender', 'A controlar'];
    if (pos.back !== undefined) return [1, 0].map(i => i === pos.back ? 'Nas costas dele' : 'Ele nas tuas');
    if (pos.sub || pos.group === 'em-pe') return ['Lado A', 'Lado B'];
    return [false, true].map(top => P.roleOf(P.create(id, top)) === 'top' ? 'Por cima' : 'Por baixo');
  }

  function open(sheet, plan, begin, kinds) {
    let pick = plan.start;
    let you = P.indexOf(plan, plan.steps[0]);
    let moves = false, mine = true, library;
    const views = [{}, {}];
    const previous = document.activeElement;
    const get = selector => sheet.querySelector(selector);
    sheet.innerHTML = `
      <div class="sheet__card inicio" role="dialog" aria-modal="true" aria-labelledby="inicio-title">
        <header><h2 id="inicio-title">Por onde começas?</h2><small data-count aria-live="polite"></small></header>
        <div class="inicio__tabs" role="group" aria-label="Procurar por">
          <button data-mode="positions" aria-pressed="true">Posições</button>
          <button data-mode="moves" aria-pressed="false">Movimentos</button>
        </div>
        <div class="inicio__tools">
          <input class="search" data-search type="search" placeholder="Procurar posição…" aria-label="Procurar posição" autocomplete="off">
          <select class="search" data-group aria-label="Grupo de posições"><option value="">Todos</option></select>
        </div>
        <div class="starts" data-results></div>
        <div class="inicio__selection">
          <b data-selected></b>
          <div class="roles" data-roles><span>Tu, de preto</span><button data-top="0"></button><button data-top="1"></button></div>
        </div>
        <div class="sheet__actions">
          <button class="btn" data-close aria-label="Cancelar"><span>Cancelar</span></button>
          <button class="btn inicio__roll" data-roll>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h2c6 0 7 12 14 12h2m-4-4 4 4-4 4M3 18h2c2 0 3.5-1.5 5-3.5M14 9c1.5-2 3-3 5-3h2m-4-4 4 4-4 4"/></svg>
            <span></span>
          </button>
          <button class="btn btn--primary" data-go>Começar</button>
        </div>
      </div>`;
    const grid = get('[data-results]');
    const input = get('[data-search]');
    const group = get('[data-group]');
    const go = get('[data-go]');
    const roll = get('[data-roll]');
    const selected = get('[data-selected]');
    const roles = [...sheet.querySelectorAll('[data-top]')];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const [id, name] of Object.entries(G.groups)) group.add(new Option(name, id));
    const paint = button => {
      const box = button.firstElementChild;
      const canvas = document.createElement('canvas');
      box.replaceChildren(canvas);
      const id = button.dataset.pick;
      if (!moves) return window.PlanStage.still(canvas, P.pose[id], { you });
      const m = P.byId[id];
      // Show the action, not a wall of identical starting stances. The raw
      // keys are in the take's coordinates, so use its own actor slot here.
      const key = Math.round(0.68 * (m.frames.length - 1));
      window.PlanStage.still(canvas, window.GMM.decode(m.frames[key]), { you: m.mover ^ Number(!mine) });
    };
    const observer = new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (!target.isConnected) continue;
        if (isIntersecting) paint(target);
        else target.firstElementChild.replaceChildren();
      }
    }, { root: grid, rootMargin: '90px 0px' });
    function select(id) {
      pick = id;
      const names = id && (moves ? ['Ele faz', 'Tu fazes'] : labels(id));
      for (const button of grid.querySelectorAll('[data-pick]')) {
        const on = button.dataset.pick === id;
        button.classList.toggle('is-on', on);
        button.setAttribute('aria-pressed', String(on));
        button.tabIndex = on ? 0 : -1;
      }
      roles.forEach((button, i) => {
        button.textContent = names ? names[i] : '';
        const on = moves ? i === Number(mine) : i !== you;
        button.classList.toggle('is-on', on);
        button.setAttribute('aria-pressed', String(on));
      });
      get('[data-roles]').style.visibility = id ? '' : 'hidden';
      const m = moves && id && P.byId[id];
      selected.textContent = m ? `${G.positions[m.from].name} → ${G.positions[m.to].name}` : id ? G.positions[id].name : '';
      selected.title = selected.textContent;
      roll.disabled = go.disabled = !id;
      roll.lastElementChild.textContent = moves ? 'Ver o início' : id && final(id) ? 'Simular até aqui' : 'Simular luta';
      roll.title = moves ? 'Começar na posição de partida' : id && final(id) ? 'Gerar uma luta que acaba nesta posição' : 'Gerar e ver uma luta aleatória a partir desta posição';
      go.textContent = moves ? 'Ver movimento' : id && final(id) ? 'Ver posição final' : 'Começar';
    }
    function filter() {
      const query = fold(input.value);
      const words = query.split(' ');
      const hits = (moves ? library : index).filter(({pos, text}) =>
        (!group.value || pos.group === group.value) && (query === 'em pe' ? /\bem pe\b/.test(text) : words.every(w => text.includes(w))));
      if (moves && query) {
        const rank = h => h.title === query ? 3 : h.title.startsWith(query) ? 2 : words.every(w => h.title.includes(w)) ? 1 : 0;
        hits.sort((a, b) => rank(b) - rank(a));
      }
      observer.disconnect();
      const cards = document.createDocumentFragment();
      for (const {id, pos, source, dest, returning} of hits) {
        const button = document.createElement('button');
        button.className = 'start';
        button.dataset.pick = id;
        button.innerHTML = '<span class="inicio__figure" aria-hidden="true"></span><small></small><b></b>';
        button.children[1].textContent = moves ? kinds[pos.group].label + (returning ? ' · regresso' : '') : final(id) ? 'Posição final' : G.groups[pos.group];
        button.lastElementChild.textContent = pos.name;
        if (moves) {
          const from = document.createElement('span');
          from.className = 'inicio__from';
          from.textContent = source;
          button.append(from);
        }
        button.title = moves ? `${pos.name} · ${source} → ${dest}` : pos.name;
        cards.append(button);
        observer.observe(button);
      }
      grid.replaceChildren(cards);
      grid.scrollTop = 0;
      const noun = moves ? (hits.length === 1 ? 'movimento' : 'movimentos') : hits.length === 1 ? 'posição' : 'posições';
      get('[data-count]').textContent = `${hits.length} ${noun}`;
      if (!hits.length) grid.innerHTML = `<p>Não há ${moves ? 'movimentos gravados' : 'posições'} com estes filtros. <button data-clear>Limpar filtros</button></p>`;
      select(hits.some(h => h.id === pick) ? pick : hits[0]?.id);
      if (!reduced) grid.animate([{opacity: 0.55}, {opacity: 1}], {duration: 170});
    }
    function switchMode(next) {
      if (next === moves) return;
      views[+moves] = { pick, query: input.value, group: group.value, scroll: grid.scrollTop };
      moves = next;
      if (moves && !library) library = recordings(kinds);
      const view = views[+moves];
      pick = view.pick;
      get('.inicio').classList.toggle('is-library', moves);
      sheet.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.mode === 'moves') === moves)));
      input.placeholder = moves ? 'Procurar movimento…' : 'Procurar posição…';
      input.setAttribute('aria-label', input.placeholder.slice(0, -1));
      input.value = view.query || '';
      group.setAttribute('aria-label', moves ? 'Tipo de movimento' : 'Grupo de posições');
      group.replaceChildren(new Option('Todos', ''));
      for (const [k, v] of Object.entries(moves ? kinds : G.groups)) group.add(new Option(moves ? v.label : v, k));
      group.value = view.group || '';
      filter();
      grid.scrollTop = view.scroll || 0;
    }
    function close(next, simulate = false) {
      observer.disconnect();
      sheet.onclick = sheet.onkeydown = null;
      if (next) begin(next, simulate);
      // Preserve the outgoing card for the short fade while the new board settles underneath.
      if (reduced) return finish();
      get('.inicio').inert = true;
      const fade = sheet.animate([{opacity: 1}, {opacity: 0}], {duration: 160});
      fade.finished.then(finish, finish);
    }
    function finish() {
      sheet.hidden = true;
      sheet.replaceChildren();
      if (previous?.isConnected && !document.body.classList.contains('is-film')) previous.focus({preventScroll: true});
    }
    input.oninput = group.onchange = filter;
    sheet.onclick = event => {
      const button = event.target.closest('button');
      if (event.target === sheet || button?.hasAttribute('data-close')) return close();
      if (!button) return;
      if (button.dataset.mode) return switchMode(button.dataset.mode === 'moves');
      if (button.dataset.pick) select(button.dataset.pick);
      if (button.hasAttribute('data-top') && pick) {
        if (button.classList.contains('is-on')) return;
        if (moves) mine = button.dataset.top === '1';
        else you = 1 - Number(button.dataset.top);
        select(pick);
        grid.querySelectorAll('canvas').forEach(canvas => paint(canvas.closest('[data-pick]')));
      }
      if (button.hasAttribute('data-clear')) {
        input.value = group.value = '';
        filter();
        input.focus();
      }
      if (moves && pick && (button === go || button === roll)) {
        const next = single(pick, mine);
        if (button === roll) P.undo(next);
        return close(next, button === go);
      }
      if (button === go && pick) close(P.create(pick, you === 0));
      if (button === roll && pick) {
        const next = window.PlanRoll.generate(pick, you, { previous: plan });
        if (next) close(next, true);
        else get('[data-count]').textContent = 'Sem sequência disponível';
      }
    };
    sheet.onkeydown = event => {
      if (event.target.matches('[data-pick]') && event.key.startsWith('Arrow')) {
        event.preventDefault();
        const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
        const delta = { ArrowUp: -columns, ArrowDown: columns, ArrowLeft: -1, ArrowRight: 1 }[event.key];
        const i = Array.prototype.indexOf.call(grid.children, event.target);
        const next = grid.children[i + delta];
        if (next) {
          select(next.dataset.pick);
          next.focus();
        }
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
      if (event.key === 'Enter' && event.target === input && pick && !event.isComposing) go.click();
      if (event.key === 'Tab') {
        if (event.shiftKey && event.target === get('[data-mode]')) {
          event.preventDefault();
          (go.disabled ? get('[data-close]') : go).focus();
        } else if (!event.shiftKey && event.target === (go.disabled ? get('[data-close]') : go)) {
          event.preventDefault();
          get('[data-mode]').focus();
        }
      }
    };
    sheet.hidden = false;
    filter();
    const active = get('.start.is-on');
    if (active && !common.includes(pick)) grid.scrollTop = active.offsetTop;
    get('[role=dialog]').tabIndex = -1;
    get('[role=dialog]').focus({preventScroll: true});
  }
  window.PlanStart = {open, setup, final, single};
})();
