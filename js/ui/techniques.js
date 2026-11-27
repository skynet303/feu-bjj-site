/*
 * Technique hub (editions with brand.techniques):
 *   #/tecnicas          hub: position filters, search, "allowed under 16" toggle, cards by position
 *   #/tecnicas/<slug>   detail: vertical video (loads on tap), step by step, common mistake,
 *                       training safety, IBJJF under-16 rule, and the chain of session drills
 *                       that build the technique (each opens the drill in the catalogue)
 *   teaser()            strip for the Sessões page
 * Data: js/core/techniques.js (index) <- js/data/techniques.pt-PT.js + technique-links.js.
 */
window.BJJ = window.BJJ || {};

window.BJJ.techniquesView = (() => {
  const B = window.BJJ;
  const { dom, util, mediaLib, categories } = B;
  const { icon } = dom;
  const { esc } = util;
  const t = (k, p) => B.t(k, p);
  const fold = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const idx = () => B.techniques;
  const MAX_AVATARS = 4;

  const href = (tech) => `#/tecnicas/${tech.slug}`;
  // YouTube refuses embeds without a Referer (Error 153), which pages opened as a file never send
  const canEmbed = () => /^https?:$/.test(location.protocol);
  const u16 = (tech) => !!tech.warning;

  function avatars(tech) {
    const drills = idx().drillsFor(tech);
    if (!drills.length) return `<span class="kcard__links">${icon('repeat')}${t('tech.partnerOnly')}</span>`;
    const faces = drills
      .slice(0, MAX_AVATARS)
      .map(({ ex }) => `<img loading="lazy" src="${mediaLib.clipFor(ex, 0).still}" alt="">`)
      .join('');
    return `<span class="kcard__links">${icon('link')}<span class="kcard__faces">${faces}</span>${t('tech.drills', { n: drills.length })}</span>`;
  }

  function card(tech) {
    return `
      <a class="kcard" href="${href(tech)}" data-slug="${tech.slug}" data-group="${tech.group}" data-u16="${u16(tech) ? 1 : 0}"
         data-name="${esc(fold(`${tech.title} ${tech.position} ${t(`tech.kind.${tech.kind}`)}`))}">
        <div class="kcard__media">
          <img loading="lazy" src="${tech.thumb}" alt="">
          <span class="kcard__time">${icon('video')} ${util.clock(tech.seconds)}</span>
          ${u16(tech) ? `<span class="kcard__u16" title="${esc(t('tech.u16Title'))}">${icon('alert')} ${t('tech.u16')}</span>` : ''}
        </div>
        <div class="kcard__body">
          <span class="kcard__eyebrow">${t(`tech.kind.${tech.kind}`)}</span>
          <strong>${esc(tech.title)}</strong>
          ${avatars(tech)}
        </div>
      </a>`;
  }

  // ------------------------------------------------------------------ hub
  function renderHub(root) {
    const { list, GROUPS, counts } = idx();
    const per = counts('group');
    const chips = [
      `<button class="chip is-on" data-group="all">${t('tech.all')} <em>${list.length}</em></button>`,
      ...GROUPS.map((g) => `<button class="chip" data-group="${g}">${t(`tech.group.${g}`)} <em>${per[g] || 0}</em></button>`),
    ].join('');
    const sections = GROUPS.map(
      (g) => `
        <section class="ksec" data-sec="${g}">
          <div class="ksec__head"><h2>${t(`tech.group.${g}`)}</h2><span>${per[g] || 0}</span></div>
          <div class="kgrid">${list.filter((x) => x.group === g).map(card).join('')}</div>
        </section>`,
    ).join('');

    root.innerHTML = `
      <div class="page techniques">
        ${dom.nav('techniques')}
        <header class="khead">
          <span class="pill">${icon('video')} ${t('tech.pill', { n: list.length })}</span>
          <h1>${t('tech.title')}</h1>
          <p>${t('tech.lead')}</p>
          <div class="ktools">
            <label class="search">${icon('search')}<input type="search" placeholder="${t('tech.search')}" aria-label="${t('tech.search')}"></label>
            <div class="chips" data-el="groups">${chips}</div>
            <button class="chip chip--u16" data-u16-toggle aria-pressed="false">${icon('shield')} ${t('tech.kids')}</button>
          </div>
        </header>
        ${sections}
        <p class="lib-empty" hidden>${t('tech.empty')}</p>
      </div>`;

    let group = 'all';
    let query = '';
    let kids = false;
    const cards = dom.$$('.kcard', root);
    const secs = dom.$$('.ksec', root);
    const empty = dom.$('.lib-empty', root);
    const apply = () => {
      let shown = 0;
      cards.forEach((c) => {
        const ok =
          (group === 'all' || c.dataset.group === group) && (!kids || c.dataset.u16 === '0') && (!query || c.dataset.name.includes(query));
        c.hidden = !ok;
        if (ok) shown++;
      });
      secs.forEach((s) => (s.hidden = !dom.$$('.kcard', s).some((c) => !c.hidden)));
      empty.hidden = shown > 0;
    };

    dom.$('.search input', root).addEventListener('input', (e) => {
      query = fold(e.target.value.trim());
      apply();
    });
    dom.$('[data-el="groups"]', root).addEventListener('click', (e) => {
      const b = e.target.closest('[data-group]');
      if (!b) return;
      group = b.dataset.group;
      dom.$$('[data-el="groups"] .chip', root).forEach((c) => c.classList.toggle('is-on', c === b));
      apply();
    });
    const kidsBtn = dom.$('[data-u16-toggle]', root);
    kidsBtn.addEventListener('click', () => {
      kids = !kids;
      kidsBtn.classList.toggle('is-on', kids);
      kidsBtn.setAttribute('aria-pressed', String(kids));
      apply();
    });
    dom.revealOnScroll(cards, { stagger: 60 });
  }

  // ------------------------------------------------------------------ detail
  function chain(tech) {
    const drills = idx().drillsFor(tech);
    return drills
      .map(({ ex, strength, why }) => {
        const m = mediaLib.clipFor(ex, 0);
        const cat = categories[ex.category];
        const ss = B.sessionsFor(ex.id);
        return `
          <li class="kdrill kdrill--${strength}">
            <button class="kdrill__card" data-drill="${ex.id}">
              <span class="kdrill__media"><img loading="lazy" src="${m.gif}" alt="${esc(ex.name)}"></span>
              <span class="kdrill__body">
                <span class="kdrill__tags">
                  <span class="kstrength kstrength--${strength}">${t(`tech.strength.${strength}`)}</span>
                  <span class="tcard__cat" style="--c:${cat.color}">${esc(cat.label)}</span>
                </span>
                <strong>${esc(ex.name)}</strong>
                <span class="kdrill__why">${esc(why)}</span>
                <span class="kdrill__meta">${icon('layers')} ${t('tech.inSessions', { ids: ss })}</span>
              </span>
              <span class="kdrill__go">${icon('chevron')}</span>
            </button>
          </li>`;
      })
      .join('');
  }

  function renderDetail(root, slug) {
    const { list, bySlug, drillsFor, bestSession, related } = idx();
    const tech = bySlug[slug];
    if (!tech) {
      location.replace('#/tecnicas');
      return;
    }
    const i = list.indexOf(tech);
    const prev = list[(i - 1 + list.length) % list.length];
    const next = list[(i + 1) % list.length];
    const best = bestSession(tech);
    const drills = drillsFor(tech);

    root.innerHTML = `
      <div class="page techniques kdetail">
        ${dom.nav('techniques')}
        <div class="kd">
          <a class="kd__back" href="#/tecnicas">${icon('back')} ${t('tech.back')}</a>
          <div class="kd__grid">
            <div class="kd__media">
              <div class="kvideo" data-video="${tech.video}">
                <img src="${tech.thumb}" alt="">
                <button class="kvideo__play" data-play>${icon('play')}<span>${canEmbed() ? t('tech.watch') : t('tech.watchYt')}</span></button>
              </div>
              <p class="kd__src">${esc(t('tech.source', { channel: tech.channel }))} · <a href="${esc(tech.url)}" target="_blank" rel="noopener">${t('tech.openYt')} ${icon('external')}</a></p>
              ${canEmbed() ? '' : `<p class="kd__src kd__src--hint">${t('tech.fileHint')}</p>`}
            </div>
            <div class="kd__body">
              <div class="kd__tags">
                <span class="ktag ktag--kind">${t(`tech.kind.${tech.kind}`)}</span>
                <span class="ktag">${esc(tech.position)}</span>
                <span class="ktag">${icon('clock')} ${util.clock(tech.seconds)}</span>
              </div>
              <h1>${esc(tech.title)}</h1>
              <p class="kd__lead">${esc(tech.intro)}</p>
              ${
                tech.warning
                  ? `<div class="knote knote--u16">${icon('alert')}<div><b>${t('tech.u16Title')}</b><p>${esc(tech.warning)}</p></div></div>`
                  : ''
              }
              <h3 class="kd__h">${t('tech.steps')}</h3>
              <ol class="ksteps">${tech.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
              ${tech.mistake ? `<div class="knote knote--mistake">${icon('close')}<div><b>${t('tech.mistake')}</b><p>${esc(tech.mistake)}</p></div></div>` : ''}
              ${tech.safety ? `<div class="knote knote--safe">${icon('shield')}<div><b>${t('tech.safety')}</b><p>${esc(tech.safety)}</p></div></div>` : ''}
            </div>
          </div>

          ${
            !drills.length
              ? `
          <section class="kprep">
            <div class="kprep__head"><h2>${t('tech.prep')}</h2></div>
            <div class="knote knote--partner">${icon('repeat')}<div><b>${t('tech.partnerOnly')}</b><p>${t('tech.partnerNote')}</p></div></div>
          </section>`
              : ''
          }
          ${
            drills.length
              ? `
          <section class="kprep">
            <div class="kprep__head">
              <h2>${t('tech.prep')}</h2>
              <p>${t('tech.prepLead')}</p>
              <p class="kprep__legend">
                <span class="kprep__key"><span class="kstrength kstrength--direct">${t('tech.strength.direct')}</span> ${t('tech.strength.directNote')}</span>
                <span class="kprep__key"><span class="kstrength kstrength--part">${t('tech.strength.part')}</span> ${t('tech.strength.partNote')}</span>
              </p>
            </div>
            <div class="kchain">
              <div class="kchain__node">
                <img src="${tech.thumb}" alt="">
                <div><span>${t(`tech.kind.${tech.kind}`)}</span><strong>${esc(tech.title.split(':')[0])}</strong></div>
              </div>
              <ol class="kchain__list">${chain(tech)}</ol>
            </div>
            ${
              best
                ? `<div class="kprep__cta">
                    <button class="btn btn--primary" data-start="${best.session.id}">${icon('play')} ${t('tech.train', { id: best.session.id })}</button>
                    <span>${esc(best.session.title)} · ${t('tech.trainNote', { count: best.count, of: best.of })}</span>
                  </div>`
                : ''
            }
          </section>`
              : ''
          }

          <section class="krel">
            <h2>${t('tech.related')}</h2>
            <div class="kgrid kgrid--rel">${related(tech, 4).map(card).join('')}</div>
          </section>

          <nav class="kpager">
            <a href="${href(prev)}">${icon('back')}<span><small>${t('tech.prev')}</small>${esc(prev.title.split(':')[0])}</span></a>
            <a href="${href(next)}" class="is-next"><span><small>${t('tech.next')}</small>${esc(next.title.split(':')[0])}</span>${icon('chevron')}</a>
          </nav>
        </div>
      </div>`;

    const page = dom.$('.kdetail', root);
    page.addEventListener('click', (e) => {
      if (e.target.closest('[data-play]')) {
        play(dom.$('.kvideo', page), tech);
        return;
      }
      const d = e.target.closest('[data-drill]');
      if (d) B.libraryView.openDetail(B.exerciseById[d.dataset.drill]);
    });
    dom.revealOnScroll(dom.$$('.kdrill, .krel .kcard', page), { stagger: 70 });
  }

  /**
   * Swap the poster for the YouTube player (only now does anything load from YouTube). Opened
   * as a file the embed would show Error 153, so the short opens on YouTube in a phone-sized
   * window instead (a new tab where popups are blocked).
   */
  function play(box, tech) {
    if (!navigator.onLine) {
      box.classList.add('is-offline');
      box.querySelector('[data-play] span').textContent = t('tech.offline');
      return;
    }
    if (!canEmbed()) {
      const w = Math.min(440, screen.availWidth);
      const h = Math.min(820, screen.availHeight);
      const win = window.open(tech.url, 'feu-tecnica', `popup,width=${w},height=${h},left=${(screen.availWidth - w) / 2},top=${(screen.availHeight - h) / 2}`);
      if (!win) window.open(tech.url, '_blank', 'noopener');
      return;
    }
    const f = document.createElement('iframe');
    f.src = `${tech.embed}?autoplay=1&playsinline=1&rel=0&modestbranding=1&loop=1&playlist=${tech.video}`;
    f.title = tech.title;
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    box.classList.add('is-playing');
    box.append(f);
  }

  // ------------------------------------------------------------------ Sessões teaser
  /** One technique per position (the first of each), plus the link to the whole hub. */
  function teaser() {
    const { list, GROUPS } = idx();
    const picks = GROUPS.map((g) => list.find((x) => x.group === g)).filter(Boolean);
    return `
      <section class="section ktease">
        <div class="section__head ktease__head">
          <div>
            <h2>${t('tech.hubTitle')}</h2>
            <p>${t('tech.hubLead')}</p>
          </div>
          <a class="btn btn--ghost" href="#/tecnicas">${icon('video')} ${t('tech.hubAll', { n: list.length })}</a>
        </div>
        <div class="ktease__row">${picks.map(card).join('')}</div>
      </section>`;
  }

  return { renderHub, renderDetail, teaser };
})();
