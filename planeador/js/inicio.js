/* Starting positions: search the same merged graph as the board. Only nearby cards own a canvas. */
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
    if (pos.back !== undefined) return [1, 0].map(i => i === pos.back ? 'Nas costas dele' : 'Ele nas tuas');
    if (pos.sub || pos.group === 'em-pe') return ['Lado A', 'Lado B'];
    return [false, true].map(top => P.roleOf(P.create(id, top)) === 'top' ? 'Por cima' : 'Por baixo');
  }

  function open(sheet, plan, begin) {
    let pick = plan.start;
    let you = P.indexOf(plan, plan.steps[0]);
    const previous = document.activeElement;
    const get = selector => sheet.querySelector(selector);
    sheet.innerHTML = `
      <div class="sheet__card inicio" role="dialog" aria-modal="true" aria-labelledby="inicio-title">
        <header><h2 id="inicio-title">Por onde começas?</h2><small data-count aria-live="polite"></small></header>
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
          <button class="btn" data-close>Cancelar</button>
          <button class="btn btn--primary" data-go>Começar</button>
        </div>
      </div>`;
    const grid = get('[data-results]');
    const input = get('[data-search]');
    const group = get('[data-group]');
    const go = get('[data-go]');
    const selected = get('[data-selected]');
    const roles = [...sheet.querySelectorAll('[data-top]')];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const [id, name] of Object.entries(G.groups)) group.add(new Option(name, id));
    const paint = button => {
      const box = button.firstElementChild;
      const canvas = document.createElement('canvas');
      box.replaceChildren(canvas);
      window.PlanStage.still(canvas, P.pose[button.dataset.pick], { you });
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
      const names = id && labels(id);
      for (const button of grid.querySelectorAll('[data-pick]')) {
        const on = button.dataset.pick === id;
        button.classList.toggle('is-on', on);
        button.setAttribute('aria-pressed', String(on));
        button.tabIndex = on ? 0 : -1;
      }
      roles.forEach((button, i) => {
        button.textContent = names ? names[i] : '';
        button.classList.toggle('is-on', i !== you);
        button.setAttribute('aria-pressed', String(i !== you));
      });
      get('[data-roles]').style.visibility = id ? '' : 'hidden';
      selected.textContent = id ? G.positions[id].name : '';
      selected.title = selected.textContent;
      go.disabled = !id;
      go.textContent = id && final(id) ? 'Ver posição final' : 'Começar';
    }
    function filter() {
      const words = fold(input.value).split(' ');
      const hits = index.filter(({pos, text}) => (!group.value || pos.group === group.value) && words.every(w => text.includes(w)));
      observer.disconnect();
      const cards = document.createDocumentFragment();
      for (const {id, pos} of hits) {
        const button = document.createElement('button');
        button.className = 'start';
        button.dataset.pick = id;
        button.innerHTML = '<span class="inicio__figure" aria-hidden="true"></span><small></small><b></b>';
        button.children[1].textContent = final(id) ? 'Posição final' : G.groups[pos.group];
        button.lastElementChild.textContent = pos.name;
        button.title = pos.name;
        cards.append(button);
        observer.observe(button);
      }
      grid.replaceChildren(cards);
      grid.scrollTop = 0;
      get('[data-count]').textContent = `${hits.length} ${hits.length === 1 ? 'posição' : 'posições'}`;
      if (!hits.length) grid.innerHTML = '<p>Não há posições com estes filtros. <button data-clear>Limpar filtros</button></p>';
      select(hits.some(h => h.id === pick) ? pick : hits[0]?.id);
      if (!reduced) grid.animate([{opacity: 0.55}, {opacity: 1}], {duration: 170});
    }
    function close(next) {
      observer.disconnect();
      sheet.onclick = sheet.onkeydown = null;
      if (next) begin(next);
      // Preserve the outgoing card for the short fade while the new board settles underneath.
      if (reduced) return finish();
      get('.inicio').inert = true;
      const fade = sheet.animate([{opacity: 1}, {opacity: 0}], {duration: 160});
      fade.finished.then(finish, finish);
    }
    function finish() {
      sheet.hidden = true;
      sheet.replaceChildren();
      if (previous?.isConnected) previous.focus({preventScroll: true});
    }
    input.oninput = group.onchange = filter;
    sheet.onclick = event => {
      const button = event.target.closest('button');
      if (event.target === sheet || button?.hasAttribute('data-close')) return close();
      if (!button) return;
      if (button.dataset.pick) select(button.dataset.pick);
      if (button.hasAttribute('data-top') && pick) {
        you = 1 - Number(button.dataset.top);
        select(pick);
        grid.querySelectorAll('canvas').forEach(canvas => paint(canvas.closest('[data-pick]')));
      }
      if (button.hasAttribute('data-clear')) {
        input.value = group.value = '';
        filter();
        input.focus();
      }
      if (button === go && pick) close(P.create(pick, you === 0));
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
        if (event.shiftKey && event.target === input) {
          event.preventDefault();
          (go.disabled ? get('[data-close]') : go).focus();
        } else if (!event.shiftKey && event.target === (go.disabled ? get('[data-close]') : go)) {
          event.preventDefault();
          input.focus();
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
  window.PlanStart = {open, setup, final};
})();
