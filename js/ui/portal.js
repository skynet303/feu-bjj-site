/*
 * Portal entrance to a page (used for the Loja tab): the page content fades out while the
 * logo glides from the nav to the centre of the screen, then a quick, smooth zoom dives into
 * the belt knot and the new page appears through it. The veil is painted like the page
 * background and the fabric layer rides above it, so the gi-fabric weave never disappears.
 * Only transforms + opacity (no CSS filters - Safari clips those), Web Animations API.
 */
window.BJJ = window.BJJ || {};

window.BJJ.portal = (() => {
  const MOVE_MS = 640;
  const ZOOM_MS = 720;
  // clean sequence: the old page is gone early (the logo travels over just the fabric), the
  // logo holds centred for a beat, and the new page only shows once the zoom is well under way
  const OUT_MS = 300;
  const HOLD_MS = 90;
  const IN_DELAY = 0.42; // fraction of the zoom before the new page starts to fade in
  const KNOT = '50% 40%'; // zoom origin inside the mark: the belt knot
  let busy = false;
  let entering = false;

  /** True once while a portal transition is bringing a page in (the page waits to reveal). */
  function consumeEntrance() {
    const e = entering;
    entering = false;
    return e;
  }

  function go(hash, { onReveal } = {}) {
    const src = document.querySelector('.topnav .brand__logo');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (busy) return;
    if (!src || reduce || !src.getBoundingClientRect().height || !Element.prototype.animate) {
      location.hash = hash;
      return;
    }
    busy = true;

    const r = src.getBoundingClientRect();
    const H = Math.min(window.innerHeight * 0.46, 440);
    const W = H * (r.width / r.height);
    const x = (window.innerWidth - W) / 2;
    const y = (window.innerHeight - H) / 2;

    // A veil painted like the page background (paper + glow) covers the content, and the
    // fabric layer is lifted above the veil meanwhile, so the weave never disappears. (Fading
    // #app itself is not reliable: Safari leaves parts of the page at full opacity.)
    const html = document.documentElement;
    const veil = document.createElement('div');
    veil.className = 'portal-veil';
    const fly = new Image();
    fly.className = 'portal-logo';
    fly.alt = '';
    fly.src = src.currentSrc || src.src;
    fly.style.cssText = `left:${x}px;top:${y}px;width:${W}px;height:${H}px`;
    document.body.append(veil, fly);
    html.classList.add('is-portal');
    src.style.visibility = 'hidden';

    // 1. everything else fades out, the logo glides to the centre
    const fadeOut = veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: OUT_MS, easing: 'cubic-bezier(0.3, 0, 0.2, 1)', fill: 'forwards' });
    const move = fly.animate(
      [{ transform: `translate(${r.left - x}px, ${r.top - y}px) scale(${r.height / H})` }, { transform: 'translate(0, 0) scale(1)' }],
      { duration: MOVE_MS, easing: 'cubic-bezier(0.65, 0, 0.25, 1)', fill: 'forwards' },
    );

    move.onfinish = () => {
      // 2. swap the page under the veil (it renders with its cards waiting); the lift is created
      // first (holding the veil opaque through its delay) so there's no flash
      const fadeIn = veil.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: ZOOM_MS * (1 - IN_DELAY),
        delay: HOLD_MS + ZOOM_MS * IN_DELAY,
        easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
        fill: 'both',
      });
      fadeOut.cancel();
      entering = true;
      location.hash = hash;
      move.cancel();
      fly.style.transformOrigin = KNOT;
      setTimeout(() => {
        // 3. quick, smooth zoom into the knot; the new page shows through as it fades in
        const zoom = fly.animate(
          [
            { transform: 'scale(1)', opacity: 1 },
            { transform: 'scale(2.4)', opacity: 1, offset: 0.38 },
            { transform: 'scale(18)', opacity: 0 },
          ],
          { duration: ZOOM_MS, easing: 'cubic-bezier(0.5, 0, 0.75, 0.2)', fill: 'forwards' },
        );
        setTimeout(() => (onReveal ? onReveal() : null), ZOOM_MS * (IN_DELAY + 0.05));
        const cleanup = () => {
          fly.remove();
          veil.remove();
          html.classList.remove('is-portal');
          busy = false;
        };
        zoom.onfinish = cleanup;
        setTimeout(cleanup, ZOOM_MS + 500);
      }, HOLD_MS);
    };
  }

  // time from the page swap until the content has mostly faded in (the nav is readable again)
  const revealMs = Math.round(HOLD_MS + ZOOM_MS * (IN_DELAY + 0.35));

  return { go, consumeEntrance, revealMs };
})();
