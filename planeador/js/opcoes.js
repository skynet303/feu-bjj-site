/*
 * Planeador - choosing which options show around the middle, and the full list ("+N mais").
 * With bjjgraph some positions have dozens of options; the arcs show the most useful few:
 * real GrappleMap animations first, then our curated moves and techniques with a video, then by how
 * often the technique is tried from there (bjjgraph). The best of each kind goes in first, so a
 * sweep, a pass, a submission and an escape all show up when they exist. Finishes (most end the
 * sequence where you are) take at most MAX_FINISHES places, so the ways to move somewhere show.
 */
(() => {
  const KIND_ORDER = ['sub', 'sweep', 'pass', 'takedown', 'back', 'escape', 'control', 'guard'];
  const MAX_FINISHES = 2;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  function score(o) {
    const m = o.m;
    if (m.planOnly) return -100 + (m.rank || 0) / 100;
    let s = m.rank || 0;
    if (!m.glide) s += 45;
    else if (!String(m.src || '').startsWith('bjjgraph')) s += 25;
    if (m.hub) s += 8;
    return s;
  }

  const sorted = (list) => list.slice().sort((a, b) => score(b) - score(a));

  /** up to k options: the best of each kind first (variety), then the rest by score */
  function pickVisible(list, k) {
    const byScore = sorted(list);
    if (byScore.length <= k) return byScore;
    const out = [];
    const room = (o) => !o.m.fin || out.filter((x) => x.m.fin).length < MAX_FINISHES;
    KIND_ORDER.forEach((kind) => {
      const best = byScore.find((o) => !o.m.planOnly && o.m.kind === kind && room(o));
      if (best && out.length < k) out.push(best);
    });
    byScore.forEach((o) => {
      if (out.length < k && !out.includes(o) && room(o)) out.push(o);
    });
    // only finishes left to fill the arc: then they show too
    byScore.forEach((o) => {
      if (out.length < k && !out.includes(o)) out.push(o);
    });
    return out.sort((a, b) => score(b) - score(a));
  }

  /**
   * The full list for one side in a sheet: kind filters, search, and each option with where it
   * leads and its odds. onPick(option) is called with the chosen one.
   */
  function openSheet(sheet, { title, list, kinds, positions, onPick }) {
    const all = sorted(list);
    let kind = '';
    let query = '';
    const counts = {};
    all.forEach((o) => (counts[o.m.kind] = (counts[o.m.kind] || 0) + 1));
    sheet.innerHTML = `
      <div class="sheet__card sheet__card--list">
        <h2>${esc(title)}</h2>
        <div class="filters" data-filters>
          <button class="is-on" data-kind="">Todas · ${all.length}</button>
          ${KIND_ORDER.filter((k) => counts[k]).map((k) => `<button data-kind="${k}" style="--k:${kinds[k].color}"><i></i>${kinds[k].label} · ${counts[k]}</button>`).join('')}
        </div>
        <input class="search" type="search" placeholder="Procurar técnica…" data-search />
        <ul class="all-opts" data-list></ul>
        <div class="sheet__actions"><button class="btn" data-close>Fechar</button></div>
      </div>`;
    const ul = sheet.querySelector('[data-list]');
    const paint = () => {
      const q = query.trim().toLowerCase();
      const shown = all.filter((o) => (!kind || o.m.kind === kind) && (!q || o.m.name.toLowerCase().includes(q)));
      ul.innerHTML = shown
        .map((o) => {
          const k = kinds[o.m.kind];
          const to = o.m.planOnly ? 'Só no plano · sem animação' : o.m.to ? positions[o.m.to].name : 'Finaliza: fim da sequência';
          const odds = o.m.succ ? ` · êxito ${o.m.succ}%` : '';
          return `<li><button data-pick="${all.indexOf(o)}" style="--k:${k.color}">
              <span class="all-opts__kind"><i></i>${k.label}${o.m.hub ? ' · ▶ vídeo' : ''}${o.m.glide ? '' : ' · animação'}</span>
              <b>${esc(o.m.name)}</b><small>→ ${esc(to)}${odds}</small></button></li>`;
        })
        .join('') || '<li class="all-opts__none">Nenhuma técnica com esse filtro.</li>';
    };
    paint();
    sheet.hidden = false;
    sheet.onclick = (e) => {
      const f = e.target.closest('[data-kind]');
      if (f) {
        kind = f.dataset.kind;
        sheet.querySelectorAll('[data-kind]').forEach((b) => b.classList.toggle('is-on', b === f));
        paint();
      }
      const p = e.target.closest('[data-pick]');
      if (p) {
        sheet.hidden = true;
        onPick(all[Number(p.dataset.pick)]);
      }
      if (e.target.closest('[data-close]') || e.target === sheet) sheet.hidden = true;
    };
    sheet.querySelector('[data-search]').oninput = (e) => {
      query = e.target.value;
      paint();
    };
  }

  window.PlanOpts = { score, sorted, pickVisible, openSheet };
})();
