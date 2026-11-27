/* DOM helpers, inline SVG icons, shared nav, modal and toast. */
window.BJJ = window.BJJ || {};

window.BJJ.dom = (() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function fromHTML(html) {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }

  // Lucide-style 24px stroke icons (inlined so the app stays fully offline).
  const ICONS = {
    play: '<path d="M7 4.5v15a1 1 0 0 0 1.53.85l12-7.5a1 1 0 0 0 0-1.7l-12-7.5A1 1 0 0 0 7 4.5z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="6" y="4" width="4.5" height="16" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.5" y="4" width="4.5" height="16" rx="1.2" fill="currentColor" stroke="none"/>',
    next: '<path d="M5 5.5v13a1 1 0 0 0 1.54.84l9.5-6.5a1 1 0 0 0 0-1.68l-9.5-6.5A1 1 0 0 0 5 5.5z" fill="currentColor" stroke="none"/><line x1="19" y1="5" x2="19" y2="19"/>',
    prev: '<path d="M19 5.5v13a1 1 0 0 1-1.54.84l-9.5-6.5a1 1 0 0 1 0-1.68l9.5-6.5A1 1 0 0 1 19 5.5z" fill="currentColor" stroke="none"/><line x1="5" y1="5" x2="5" y2="19"/>',
    restart: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    volume: '<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6a1.4 1.4 0 0 1-1 .4H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.4 18.4a9 9 0 0 0 0-12.8"/>',
    mute: '<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6a1.4 1.4 0 0 1-1 .4H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/>',
    voice: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    voiceOff: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/><line x1="2" y1="2" x2="22" y2="22"/>',
    expand: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
    shrink: '<path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/>',
    back: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
    repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    sliders: '<line x1="21" y1="4" x2="14" y2="4"/><line x1="10" y1="4" x2="3" y2="4"/><line x1="21" y1="12" x2="12" y2="12"/><line x1="8" y1="12" x2="3" y2="12"/><line x1="21" y1="20" x2="16" y2="20"/><line x1="12" y1="20" x2="3" y2="20"/><line x1="14" y1="2" x2="14" y2="6"/><line x1="8" y1="10" x2="8" y2="14"/><line x1="16" y1="18" x2="16" y2="22"/>',
    book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    wind: '<path d="M12.8 19.6A2 2 0 1 0 14 16H2"/><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/><path d="M9.8 4.4A2 2 0 1 1 11 8H2"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    angles: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m22 8-6 4 6 4V8z"/>',
    keyboard: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    video: '<path d="m16 13 5.22 3.48a.5.5 0 0 0 .78-.42V7.87a.5.5 0 0 0-.75-.43L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
    chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    pin: '<path d="M20 10c0 4.99-5.54 10.19-7.4 11.79a1 1 0 0 1-1.2 0C9.54 20.19 4 14.99 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  };

  function icon(name, cls = '') {
    return `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  }

  /** Line under the logo for a nav section (brand.taglines overrides per page, e.g. the shop). */
  function tagline(active) {
    const brand = window.BJJ.brand || {};
    return (brand.taglines || {})[active] || brand.tagline || '';
  }

  function nav(active) {
    const t = window.BJJ.t;
    const brand = window.BJJ.brand || {};
    const sub = tagline(active);
    // until the students' area is open, its pages carry a padlock (their tabs open the door)
    const access = window.BJJ.access;
    const lock = (href) => (access && access.locks(href) ? icon('lock', 'topnav__lock') : '');
    const link = (href, key, label) =>
      `<a href="${href}" class="topnav__link ${active === key ? 'is-active' : ''}">${label}${lock(href)}</a>`;
    const mark = brand.logo
      ? `<img class="brand__logo" src="${brand.logo}" alt="${brand.name}">`
      : `<span class="brand__mark">${brand.mark || 'BJJ'}</span>`;
    // with an academy page (brand.siteUrl) the logo leads back there, as a site's logo does; the
    // Sessões tab stays the way to the app's own first page
    const home = brand.siteUrl ? `href="${brand.siteUrl}#topo" aria-label="${brand.name}: ${t('nav.site')}" title="${t('nav.site')}"` : 'href="#/"';
    return `
      <nav class="topnav">
        <a class="brand" ${home}>
          ${mark}
          <span class="brand__text">${brand.name || 'Home Circuit'}${sub ? `<small>${sub}</small>` : ''}</span>
        </a>
        <div class="topnav__links">
          ${link('#/', 'sessions', t('nav.sessions'))}
          ${window.BJJ.techniques ? link('#/tecnicas', 'techniques', t('nav.techniques')) : ''}
          ${link('#/library', 'library', t('nav.library'))}
          ${brand.shop ? link('#/loja', 'shop', t('nav.shop')) : ''}
        </div>
        <button class="btn-icon" data-act="settings" aria-label="${t('nav.settings')}" title="${t('nav.settings')}">${icon('sliders')}</button>
      </nav>`;
  }

  const levelStyle = (level) => {
    const lv = window.BJJ.beltConfig.levels[level];
    return `--belt:${lv.body};--bar:${lv.bar}`;
  };

  /**
   * Digital belt graphic for a rank from BJJ.beltSystem: belt colour, the bar ("ponteira")
   * and one white stripe ("grau") per step. fresh = animate the newest stripe, promo = new belt.
   */
  function belt(rank, { fresh = false, promo = false, label = '' } = {}) {
    const bars = Array.from(
      { length: rank.slots },
      (_, i) => `<i class="${i < rank.stripes ? 'is-on' : ''} ${fresh && i === rank.stripes - 1 ? 'is-new' : ''}"></i>`,
    ).join('');
    return `<div class="belt belt--${rank.id} ${promo ? 'is-promo' : ''}" style="${levelStyle(rank.level)}" role="img" aria-label="${label}"><span class="belt__body"></span><span class="belt__bar">${bars}</span><span class="belt__tip"></span></div>`;
  }

  /** Row of mini belts showing the whole journey: earned, current, still to come. */
  function beltLadder(rank, nameOf) {
    return `<div class="ladder">${window.BJJ.beltConfig.levels
      .map((lv, i) => {
        const state = i < rank.level ? 'is-done' : i === rank.level ? 'is-current' : '';
        return `<span class="ladder__belt ${state}" style="${levelStyle(i)}" title="${nameOf(lv.id)}"><b></b></span>`;
      })
      .join('')}</div>`;
  }

  /** Minimal accessible modal (`labelledBy`: id of its title). Returns { el, body, close }. */
  function modal({ content, className = '', onClose, labelledBy = '' } = {}) {
    const wrap = fromHTML(`
      <div class="modal ${className}" role="dialog" aria-modal="true"${labelledBy ? ` aria-labelledby="${labelledBy}"` : ''}>
        <div class="modal__backdrop" data-close></div>
        <div class="modal__card">
          <button class="btn-icon modal__x" data-close aria-label="${window.BJJ.t('common.close')}">${icon('close')}</button>
          <div class="modal__content"></div>
        </div>
      </div>`);
    const body = $('.modal__content', wrap);
    if (typeof content === 'string') body.innerHTML = content;
    else if (content) body.appendChild(content);

    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
    };
    function close() {
      document.removeEventListener('keydown', onKey, true);
      wrap.classList.add('is-leaving');
      setTimeout(() => wrap.remove(), 180);
      onClose && onClose();
    }
    wrap.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) close();
    });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('is-open'));
    return { el: wrap, body, close };
  }

  /**
   * Add `.is-in` to elements as they scroll into view, staggering the ones that arrive together
   * (each gets --d, the transition delay). Returns a disconnect function.
   */
  let revealObserver = null;
  function revealOnScroll(els, { stagger = 80 } = {}) {
    if (revealObserver) revealObserver.disconnect();
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-in'));
      return () => {};
    }
    const io = new IntersectionObserver(
      (entries) => {
        let k = 0;
        entries
          .filter((e) => e.isIntersecting)
          .forEach((e) => {
            e.target.style.setProperty('--d', `${k++ * stagger}ms`);
            e.target.classList.add('is-in');
            io.unobserve(e.target);
          });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
    );
    els.forEach((el) => io.observe(el));
    revealObserver = io;
    return () => io.disconnect();
  }

  let toastTimer = 0;
  function toast(msg) {
    let el = $('#toast');
    if (!el) {
      el = fromHTML('<div id="toast" class="toast" role="status" aria-live="polite"></div>');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-on'), 1600);
  }

  return { $, $$, fromHTML, icon, nav, tagline, revealOnScroll, belt, beltLadder, modal, toast };
})();
