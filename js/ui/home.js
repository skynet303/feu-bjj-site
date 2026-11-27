/* Home view: brand hero (with the next-class badge), belt progress, the 35-minute formula, the
   technique hub teaser, session cards grouped by part and the academy section (each only when
   the edition ships it). */
window.BJJ = window.BJJ || {};

window.BJJ.homeView = (() => {
  const { dom, util, store, mediaLib, timeline, plan, categories } = window.BJJ;
  const { icon } = dom;
  const { esc } = util;
  const t = (k, p) => window.BJJ.t(k, p);

  const THUMBS_PER_ROUND = 2;

  function planStats() {
    const tls = plan.sessions.map((s) => timeline.build(s, { leadInSec: 0 }));
    const drills = new Set(tls.flatMap((x) => x.exercises.map((e) => e.id))).size;
    const clips = new Set(window.BJJ.exercises.flatMap((e) => e.clips)).size;
    const totalSec = tls.reduce((a, x) => a + x.sessionTotal, 0);
    return { tls, drills, clips, totalSec };
  }

  /** Session with an active resume point, else the one trained least (so students rotate through all 4). */
  function recommended() {
    const r = store.anyResume();
    if (r && window.BJJ.sessionById[String(r.sessionId)]) return { id: r.sessionId, resume: true };
    const least = plan.sessions.reduce((best, s) =>
      store.completions(s.id).length < store.completions(best.id).length ? s : best,
    );
    return { id: least.id, resume: false };
  }

  /** Thumbnail strip: the first drills of every round, each tile a fixed square that clips its image. */
  function thumbs(tl) {
    const picks = tl.roundInfo.flatMap((r) => r.exercises.slice(0, THUMBS_PER_ROUND));
    const tiles = picks
      .map((ex) => {
        const m = mediaLib.clipFor(ex, 0);
        return `<figure class="tile" title="${esc(ex.name)}"><img loading="lazy" src="${m.still}" data-still="${m.still}" data-gif="${m.gif}" alt="${esc(ex.name)}"></figure>`;
      })
      .join('');
    return `<div class="scard__thumbs">${tiles}<div class="scard__time"><b>${util.clock(tl.sessionTotal)}</b><span>${t('card.min')}</span></div></div>`;
  }

  function roundsList(tl) {
    return tl.roundInfo
      .map(
        (r, k) => `
        <li class="rrow">
          <div class="rrow__head"><b>${t('card.round', { n: k + 1 })}</b><span>${esc(r.label)}</span></div>
          <p class="rrow__list">${r.exercises
            .map((ex) => `<span><i style="--c:${categories[ex.category].color}"></i>${esc(ex.name)}</span>`)
            .join('')}</p>
        </li>`,
      )
      .join('');
  }

  function card(session, tl) {
    const done = store.completions(session.id);
    const resume = store.getResume(session.id);
    const doneBadge = done.length
      ? `<span class="badge badge--done">${icon('check')} ${t('card.done')}${done.length > 1 ? ` ×${done.length}` : ''} · ${util.formatDate(done[done.length - 1].at)}</span>`
      : '';
    return `
      <article class="scard ${done.length ? 'is-done' : ''}" data-session="${session.id}">
        ${thumbs(tl)}
        <div class="scard__body">
          <div class="scard__top">
            <span class="scard__num">${t('card.session')} ${session.id}<em>/${plan.sessions.length}</em></span>
            ${doneBadge}
          </div>
          <h3 class="scard__title">${esc(session.title)}</h3>
          <p class="scard__sub">${esc(session.subtitle)}</p>
          <ol class="scard__rounds">${roundsList(tl)}</ol>
          <div class="scard__meta">
            <span>${icon('clock')} ${util.clock(tl.sessionTotal)}</span>
            <span>${icon('layers')} ${t('card.drills', { n: tl.uniqueCount })}</span>
            <span>${icon('repeat')} ${t('card.rounds', { n: tl.rounds })}</span>
          </div>
          <div class="scard__actions">
            <button class="btn btn--primary" data-start="${session.id}">${icon('play')} ${resume ? t('card.startOver') : t('card.start')}</button>
            ${resume ? `<button class="btn btn--accent-ghost" data-resume="${session.id}">${icon('repeat')} ${t('card.resumeAt', { time: util.clock(resume.elapsed) })}</button>` : ''}
          </div>
        </div>
      </article>`;
  }

  function partSection(part, tls) {
    const sessions = plan.sessions.filter((s) => s.part === part.id);
    return `
      <section class="part">
        <div class="part__head">
          <h3>${esc(part.title)}</h3>
          <p>${esc(part.text)}</p>
        </div>
        <div class="sessions">
          ${sessions.map((s) => card(s, tls[plan.sessions.indexOf(s)])).join('')}
        </div>
      </section>`;
  }

  function formula(tls, drills, clips, totalSec) {
    const { format } = plan;
    const perRound = tls[0].perRound;
    const rounds = tls[0].rounds;
    const compare = (window.BJJ.brand || {}).hideCompare
      ? ''
      : `
        <div class="formula__compare">
          <div><span>${t('formula.original')}</span><b>${t('formula.originalValue')}</b><small>${t('formula.originalNote')}</small></div>
          <div class="is-new"><span>${t('formula.app')}</span><b>${t('formula.appValue', { sessions: plan.sessions.length, minutes: Math.round(plan.targetSec / 60) })}</b><small>${t('formula.appNote', { n: tls[0].uniqueCount })}</small></div>
        </div>`;
    return `
      <div class="formula ${compare ? '' : 'formula--simple'}">
        <div class="formula__label">${t('formula.label')}</div>
        <div class="formula__row">
          <div class="fcell"><b>${perRound}</b><span>${t('formula.drills')}</span></div><i>×</i>
          <div class="fcell"><b>${util.clock(format.workSec)}</b><span>${t('formula.each')}</span></div><i>×</i>
          <div class="fcell"><b>${rounds}</b><span>${t('formula.rounds')}</span></div><i>+</i>
          <div class="fcell"><b>${rounds - 1}</b><span>${t('formula.rests', { time: util.clock(format.restSec) })}</span></div><i>=</i>
          <div class="fcell fcell--total"><b>${util.clock(tls[0].sessionTotal)}</b><span>${t('formula.total')}</span></div>
        </div>
        ${compare}
        <div class="formula__stats">
          <span><b>${drills}</b> ${t('stats.drills')}</span>
          <span><b>${clips}</b> ${t('stats.clips')}</span>
          <span><b>${Math.round(totalSec / 60)}</b> ${t('stats.minutes')}</span>
        </div>
      </div>`;
  }

  function footer() {
    const sources = window.BJJ.sources;
    const brand = window.BJJ.brand || {};
    const a = `<a href="${esc(sources.plan.url)}" target="_blank" rel="noopener">${esc(sources.plan.title)} ${icon('external')}</a>`;
    const b = `<a href="${esc(sources.solo.url)}" target="_blank" rel="noopener">${esc(sources.solo.title)} ${icon('external')}</a>`;
    const links = (brand.links || [])
      .map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ${icon('external')}</a>`)
      .join('');
    const made = t('footer.made');
    return `
      <footer class="footer">
        <div class="footer__inner">
          ${made ? `<div class="footer__brand">${brand.logo ? `<img src="${brand.logo}" alt="">` : ''}<div><p class="footer__made">${made}</p>${links ? `<p class="footer__links">${links}</p>` : ''}</div></div>` : ''}
          ${brand.hideCredits ? '' : `<p>${t('footer.credits', { a, b })}</p>`}
          <p class="footer__keys">${t('footer.keys')}</p>
        </div>
      </footer>`;
  }

  function render(root) {
    const { tls, drills, clips, totalSec } = planStats();
    const rec = recommended();
    const brand = window.BJJ.brand || {};
    const minutes = Math.round(plan.targetSec / 60);
    const branded = !!brand.logo;
    const academy = brand.academy && window.BJJ.academyView ? window.BJJ.academyView : null;
    // on the first load the intro logo flies onto the hero mark; every other time it blooms in
    const introLanding = document.documentElement.classList.contains('from-splash');

    root.innerHTML = `
      <div class="page home">
        ${dom.nav('sessions')}

        <header class="hero ${branded ? 'hero--brand' : ''} ${introLanding ? '' : 'hero--mark-in'}">
          ${branded ? `<div class="hero__mark"><img src="${brand.heroLogo || brand.logo}" class="${brand.heroLogo ? 'is-baked' : ''}" alt="${esc(brand.name)}"></div>` : ''}
          <div class="hero__copy">
            <div class="hero__pills">
              <span class="pill">${icon('flame')} ${t('home.pill')}</span>
              ${academy ? academy.badge() : ''}
            </div>
            <h1>${t('home.title', { drills, sessions: plan.sessions.length, minutes })}</h1>
            <p class="lead">${t('home.lead', { drills, minutes })}</p>
            <div class="hero__cta">
              <button class="btn btn--primary btn--lg" data-${rec.resume ? 'resume' : 'start'}="${rec.id}">
                ${icon('play')} ${rec.resume ? t('home.resume', { id: rec.id }) : t('home.start', { id: rec.id })}
              </button>
              <a class="btn btn--ghost btn--lg" href="#/library">${icon('book')} ${t('home.browse', { n: drills })}</a>
            </div>
            ${window.BJJ.beltView.card()}
          </div>
          ${branded ? '' : formula(tls, drills, clips, totalSec)}
        </header>

        ${branded ? `<section class="band">${formula(tls, drills, clips, totalSec)}</section>` : ''}

        ${window.BJJ.techniques && window.BJJ.techniquesView ? window.BJJ.techniquesView.teaser() : ''}

        <section class="section">
          <div class="section__head">
            <h2>${t('home.sessions')}</h2>
            <p>${t('home.sessionsLead', { n: tls[0].perRound })}</p>
          </div>
          ${plan.parts.map((p) => partSection(p, tls)).join('')}
        </section>

        ${academy ? academy.section() : ''}

        ${footer()}
      </div>`;
    if (academy) academy.bind(root);

    // Hover a thumbnail -> animate it
    dom.$$('.scard__thumbs img', root).forEach((img) => {
      img.addEventListener('mouseenter', () => (img.src = img.dataset.gif));
      img.addEventListener('mouseleave', () => (img.src = img.dataset.still));
    });
  }

  return { render };
})();
