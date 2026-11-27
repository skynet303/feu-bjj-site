/*
 * App bootstrap + hash router.
 *   #/                -> sessions (home)
 *   #/library         -> technique library
 *   #/tecnicas[/slug] -> technique hub / technique detail (editions with the hub data)
 *   #/loja            -> shop (editions with brand.shop)
 *   #/session/<id>    -> player (autostarts when launched from a click)
 * In editions with brand.access, every page but the open ones (the shop) stays behind the students' area
 * door until the academy's password is in (js/core/access.js). The door is a modal: its tabs and the
 * settings button open it over the page the visitor is on, and a locked page asked for directly shows
 * the first open page (the shop) with the door over it; the password then goes on to what was asked.
 * The active edition (window.BJJ.brand) decides locale, theme, logo and storage keys.
 */
window.BJJ = window.BJJ || {};

window.BJJ.app = (() => {
  const B = window.BJJ;
  const root = document.getElementById('app');
  let destroyCurrent = null;
  let pendingAutostart = null;

  function applyBrand() {
    const brand = B.brand || {};
    const locale = brand.locale || 'en';
    B.i18n.setLocale(locale);
    if (brand.strings) B.i18n.register(locale, brand.strings);
    B.i18n.applyContent();
    Object.entries(brand.categoryColors || {}).forEach(([k, c]) => B.categories[k] && (B.categories[k].color = c));
    B.voice.setLang(brand.voiceLang || (locale === 'en' ? 'en-US' : locale));
    if (brand.theme) document.body.classList.add(`theme-${brand.theme}`);
    if (brand.fabric && B.fabric) B.fabric.init(brand.fabric);
    if (brand.title) document.title = brand.title;
    if (brand.sw) B.offline.register(brand.sw);
  }

  function sanityCheck() {
    B.plan.sessions.forEach((s) => {
      const tl = B.timeline.build(s, { leadInSec: 0 });
      if (tl.sessionTotal !== B.plan.targetSec) {
        console.warn(`[plan] Session ${s.id} is ${tl.sessionTotal}s, expected ${B.plan.targetSec}s`);
      }
    });
  }

  /** The students' door over the current page; past it, on to `target` (a route, or 'settings'). */
  function askAccess(target) {
    const go = () =>
      B.accessView.open({
        onOpen: () => {
          // the page stays: its tabs drop their padlocks (the next page draws its nav without them)
          document.querySelectorAll('.topnav__lock').forEach((l) => l.classList.add('is-gone'));
          if (target === 'settings') B.settingsUI.open();
          else location.hash = target;
        },
      });
    if (B.splash) B.splash.afterIntro(go);
    else go();
  }

  /** `ask: false` (a refresh after "Sair") lands on the open page without the door. */
  function route({ ask = true } = {}) {
    if (destroyCurrent) destroyCurrent();
    destroyCurrent = null;
    // modals already closing (e.g. the door, as its password opens the page) finish their fade
    document.querySelectorAll('.modal:not(.is-leaving)').forEach((m) => m.remove());

    let [view, arg] = location.hash.replace(/^#\/?/, '').split('/');
    let asked = null;
    if (B.access && B.access.locks(location.hash) && B.access.home) {
      // what's on screen matches the address: the open page, with the door asking for the one wanted
      asked = location.hash || '#/';
      history.replaceState(null, '', B.access.home);
      [view, arg] = location.hash.replace(/^#\/?/, '').split('/');
    }
    // the portal entrance (Loja) already hides the swap behind its background-coloured veil
    const entrance = view === 'loja' && !!(B.portal && B.portal.consumeEntrance());
    // into / out of the player the background changes theme: cross over with a curtain
    const toPlayer = view === 'session' && !!arg;
    const fromPlayer = document.body.dataset.view === 'player';
    const curtain = toPlayer !== fromPlayer ? (toPlayer ? 'player' : 'page') : null;
    // after the portal, the line under the logo transforms once its veil has lifted
    const tagDelay = entrance ? B.portal.revealMs : 0;
    const swap = (render) => B.pageFx.swap(root, render, { instant: entrance, curtain, tagDelay });

    if (B.access && B.access.locks(location.hash)) {
      // an edition with no open page: only the nav stands under the door
      swap(() => {
        document.body.dataset.view = 'access';
        root.innerHTML = `<div class="page">${B.dom.nav('')}</div>`;
      });
      if (ask) askAccess(location.hash || '#/');
      return;
    }
    if (view === 'session' && arg) {
      const auto = pendingAutostart && String(pendingAutostart.id) === arg ? pendingAutostart : null;
      pendingAutostart = null;
      swap(() => {
        document.body.dataset.view = 'player';
        destroyCurrent = B.playerView.mount(root, {
          sessionId: arg,
          autostart: !!auto,
          resume: !!(auto && auto.resume),
          onExit: () => (location.hash = '#/'),
          onStartSession: (id) => startSession(id),
        });
      });
    } else if (view === 'library') {
      swap(() => {
        document.body.dataset.view = 'library';
        B.libraryView.render(root);
      });
    } else if (view === 'tecnicas' && B.techniquesView && B.techniques) {
      swap(() => {
        document.body.dataset.view = 'techniques';
        if (arg) B.techniquesView.renderDetail(root, decodeURIComponent(arg));
        else B.techniquesView.renderHub(root);
      });
    } else if (view === 'loja' && B.shopView && (B.brand || {}).shop) {
      swap(() => {
        document.body.dataset.view = 'shop';
        B.shopView.render(root, { entrance });
      });
    } else {
      swap(() => {
        document.body.dataset.view = 'home';
        B.homeView.render(root);
      });
    }
    if (asked && ask) askAccess(asked);
  }

  function startSession(id, { resume = false } = {}) {
    B.audio.unlock();
    if (!resume) B.store.clearResume(id);
    pendingAutostart = { id: String(id), resume };
    const target = `#/session/${id}`;
    if (location.hash === target) route();
    else location.hash = target;
  }

  document.addEventListener('click', (e) => {
    const start = e.target.closest('[data-start]');
    if (start) {
      e.preventDefault();
      startSession(start.dataset.start);
      return;
    }
    const res = e.target.closest('[data-resume]');
    if (res) {
      e.preventDefault();
      startSession(res.dataset.resume, { resume: true });
      return;
    }
    // the students' area: its links open the door over this page instead of leaving it
    const link = e.target.closest('a[href^="#/"]');
    if (link && B.access && B.access.locks(link.getAttribute('href'))) {
      e.preventDefault();
      askAccess(link.getAttribute('href'));
      return;
    }
    // Loja tab: portal entrance (logo to centre, zoom into it, shop revealed)
    const shopLink = e.target.closest('a[href="#/loja"]');
    if (shopLink && B.portal && B.shopView && location.hash !== '#/loja') {
      e.preventDefault();
      B.portal.go('#/loja', { onReveal: () => B.shopView.reveal() });
      return;
    }
    if (e.target.closest('[data-act="settings"]')) {
      if (!B.access || B.access.ok()) B.settingsUI.open();
      else askAccess('settings');
    }
  });

  window.addEventListener('hashchange', () => route());

  applyBrand();
  if (B.splash && (B.brand || {}).splash) B.splash.show(B.brand.splash);
  document.documentElement.classList.remove('splash-pending');
  B.settingsUI.apply();
  sanityCheck();
  route();

  return {
    startSession,
    refresh() {
      if (document.body.dataset.view !== 'player') route({ ask: false });
    },
  };
})();
