/* Technique library: searchable / filterable grid + detail modal with looping clips. With the
   technique hub, cards and the modal also show which techniques each drill builds. */
window.BJJ = window.BJJ || {};

window.BJJ.libraryView = (() => {
  const { dom, util, mediaLib, categories } = window.BJJ;
  const { icon } = dom;
  const { esc } = util;
  const t = (k, p) => window.BJJ.t(k, p);

  const sessionsOf = (id) => window.BJJ.sessionsFor(id).map((sid) => window.BJJ.sessionById[String(sid)]);
  /** Techniques from the hub this drill builds (empty in editions without the hub). */
  const techniquesOf = (id) => (window.BJJ.techniques ? window.BJJ.techniques.forDrill(id) : []);
  /** Lower-case, accent-free text so "fuga" matches "Fuga", "ponte" matches "Ponte" etc. */
  const fold = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  function tile(ex) {
    const m = mediaLib.clipFor(ex, 0);
    const cat = categories[ex.category];
    const ss = sessionsOf(ex.id);
    const techs = techniquesOf(ex.id);
    return `
      <button class="tcard" data-id="${ex.id}" data-cat="${ex.category}" data-name="${esc(fold(`${ex.name} ${ex.nameEn || ''}`))}">
        <div class="tcard__media">
          <img loading="lazy" src="${m.still}" data-still="${m.still}" data-gif="${m.gif}" alt="">
          ${ex.clips.length > 1 ? `<span class="tcard__angles">${icon('angles')} ${t('lib.angles', { n: ex.clips.length })}</span>` : ''}
          ${techs.length ? `<span class="tcard__techs">${icon('link')} ${t('tech.usedInCount', { n: techs.length })}</span>` : ''}
        </div>
        <div class="tcard__body">
          <span class="tcard__cat" style="--c:${cat.color}">${esc(cat.label)}</span>
          <strong>${esc(ex.name)}</strong>
          <span class="tcard__meta">${t('lib.sessions', { ids: ss.map((s) => s.id) })} · ${esc(ex.source.join(' + '))}</span>
        </div>
      </button>`;
  }

  function openDetail(ex) {
    const cat = categories[ex.category];
    const ss = sessionsOf(ex.id);
    const techs = techniquesOf(ex.id);
    const clips = ex.clips.map((id) => mediaLib.resolve(id));
    const used = techs.length
      ? `
          <div class="detail__techs">
            <h4>${icon('link')} ${t('tech.usedIn')}</h4>
            <ul>${techs
              .map(
                ({ tech, strength, why }) => `
              <li><a href="#/tecnicas/${tech.slug}">
                <img src="${tech.thumb}" alt="">
                <span><strong>${esc(tech.title.split(':')[0])} <em class="kstrength kstrength--${strength}">${t(`tech.strength.${strength}`)}</em></strong><small>${esc(why)}</small></span>
                ${icon('chevron')}
              </a></li>`,
              )
              .join('')}</ul>
          </div>`
      : '';
    const original = ex.nameEn && ex.nameEn !== ex.name ? `<span class="detail__en">${esc(t('lib.original', { name: ex.nameEn }))}</span>` : '';
    const html = `
      <div class="detail">
        <div class="detail__media">
          <div class="stage__bg" style="background-image:url('${clips[0].still}')"></div>
          <img class="detail__gif" src="${clips[0].gif}" style="aspect-ratio:${clips[0].ar}" alt="${esc(t('lib.demo', { name: ex.name }))}">
          ${clips.length > 1 ? `<div class="detail__angles">${clips.map((_, i) => `<button data-clip="${i}" class="${i ? '' : 'is-on'}">${t('lib.angle', { n: i + 1 })}</button>`).join('')}</div>` : ''}
        </div>
        <div class="detail__body">
          <span class="tcard__cat" style="--c:${cat.color}">${esc(cat.label)}</span>
          <h2>${esc(ex.name)}</h2>
          ${original}
          <ul class="cues">${ex.cues.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
          <p class="detail__text">${esc(ex.text)}</p>
          ${used}
          <div class="detail__meta">
            <span>${icon('book')} ${esc(t('lib.source', { src: ex.source.join(' + ') }))}</span>
            ${ss.map((s) => `<span>${icon('layers')} ${esc(t('lib.inSession', { id: s.id, title: s.title }))}</span>`).join('')}
          </div>
          <div class="detail__actions">
            ${ss.map((s) => `<button class="btn ${s === ss[0] ? 'btn--primary' : 'btn--ghost'}" data-start="${s.id}">${icon('play')} ${t('lib.startSession', { id: s.id })}</button>`).join('')}
          </div>
        </div>
      </div>`;
    const m = dom.modal({ content: html, className: 'modal--detail' });
    const gif = dom.$('.detail__gif', m.body);
    const bg = dom.$('.stage__bg', m.body);
    m.body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-clip]');
      if (b) {
        const c = clips[Number(b.dataset.clip)];
        mediaLib.setImg(gif, c.gif, c.remoteGif);
        gif.style.aspectRatio = String(c.ar);
        bg.style.backgroundImage = `url('${c.still}')`;
        dom.$$('[data-clip]', m.body).forEach((x) => x.classList.toggle('is-on', x === b));
      }
      if (e.target.closest('[data-start]') || e.target.closest('.detail__techs a')) m.close();
    });
  }

  function render(root) {
    const all = window.BJJ.exercises;
    const counts = all.reduce((acc, e) => ((acc[e.category] = (acc[e.category] || 0) + 1), acc), {});
    const chips = [
      `<button class="chip is-on" data-filter="all">${t('lib.all')} <em>${all.length}</em></button>`,
      ...Object.entries(categories).map(
        ([k, c]) => `<button class="chip" data-filter="${k}" style="--c:${c.color}"><i></i>${esc(c.label)} <em>${counts[k] || 0}</em></button>`,
      ),
    ].join('');

    root.innerHTML = `
      <div class="page library">
        ${dom.nav('library')}
        <header class="lib-head">
          <h1>${t('lib.title')}</h1>
          <p>${t('lib.lead', { n: all.length, clips: new Set(all.flatMap((e) => e.clips)).size })}</p>
          <div class="lib-tools">
            <label class="search">${icon('search')}<input type="search" placeholder="${t('lib.search')}" aria-label="${t('lib.search')}"></label>
            <div class="chips">${chips}</div>
          </div>
        </header>
        <div class="lib-grid">${all.map(tile).join('')}</div>
        <p class="lib-empty" hidden>${t('lib.empty')}</p>
      </div>`;

    let filter = 'all';
    let query = '';
    const cards = dom.$$('.tcard', root);
    const empty = dom.$('.lib-empty', root);
    const applyFilter = () => {
      let shown = 0;
      cards.forEach((c) => {
        const ok = (filter === 'all' || c.dataset.cat === filter) && (!query || c.dataset.name.includes(query));
        c.hidden = !ok;
        if (ok) shown++;
      });
      empty.hidden = shown > 0;
    };

    dom.$('.search input', root).addEventListener('input', (e) => {
      query = fold(e.target.value.trim());
      applyFilter();
    });
    dom.$('.chips', root).addEventListener('click', (e) => {
      const b = e.target.closest('[data-filter]');
      if (!b) return;
      filter = b.dataset.filter;
      dom.$$('.chip', root).forEach((c) => c.classList.toggle('is-on', c === b));
      applyFilter();
    });

    cards.forEach((c) => {
      const img = dom.$('img', c);
      c.addEventListener('mouseenter', () => (img.src = img.dataset.gif));
      c.addEventListener('mouseleave', () => (img.src = img.dataset.still));
      c.addEventListener('click', () => openDetail(window.BJJ.exerciseById[c.dataset.id]));
    });
  }

  return { render, openDetail };
})();
