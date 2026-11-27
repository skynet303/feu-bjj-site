/*
 * Page transitions between views: the nav bar stays put while the old page content fades
 * out and the new one fades in, the active tab pill glides to its new tab and the line under
 * the logo transforms letter by letter when it changes (e.g. "Treino em Casa" -> "Loja Oficial").
 * Pages without the nav (the player) fade as a whole; switching to or from the dark player
 * goes through a curtain in the next background colour. Transforms + opacity only.
 */
window.BJJ = window.BJJ || {};

window.BJJ.pageFx = (() => {
  const OUT_MS = 170;
  const IN_MS = 340;
  const GLIDE_MS = 420;
  const CURTAIN_MS = 220;
  const TAG_OUT_MS = 280;
  const TAG_IN_MS = 480;
  const TAG_IN_LAG_MS = 170; // each new letter rises once the old one above it has mostly lifted
  const TAG_STAGGER_MS = 16;
  const EASE_OUT = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
  let token = 0;

  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const page = (root) => root.firstElementChild;
  const nav = (root) => root.querySelector('.topnav');
  const tagline = (root) => root.querySelector('.topnav .brand__text small');

  /** Content that fades: everything in the page except the nav (or the whole page if it has none). */
  function content(root) {
    const p = page(root);
    if (!p) return [];
    if (!nav(root)) return [p];
    return [...p.children].filter((el) => !el.classList.contains('topnav'));
  }

  function activeBox(root) {
    const a = root.querySelector('.topnav__link.is-active');
    const links = root.querySelector('.topnav__links');
    if (!a || !links) return null;
    const r = a.getBoundingClientRect();
    const c = links.getBoundingClientRect();
    return { href: a.getAttribute('href'), x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height };
  }

  /** The active pill slides from the previous tab to the new one. */
  function glide(root, from) {
    const to = activeBox(root);
    const links = root.querySelector('.topnav__links');
    const link = root.querySelector('.topnav__link.is-active');
    if (!from || !to || from.href === to.href || !links) return;
    const pill = document.createElement('span');
    pill.className = 'topnav__glide';
    pill.style.cssText = `left:${to.x}px;top:${to.y}px;width:${to.w}px;height:${to.h}px`;
    links.prepend(pill);
    link.classList.add('is-gliding');
    const anim = pill.animate(
      [
        { transform: `translateX(${from.x - to.x}px)`, width: `${from.w}px` },
        { transform: 'translateX(0)', width: `${to.w}px` },
      ],
      { duration: GLIDE_MS, easing: EASE_OUT },
    );
    const done = () => {
      pill.remove();
      link.classList.remove('is-gliding');
    };
    anim.onfinish = done;
    anim.oncancel = done;
  }

  /** One line of the tagline as letter spans (spaces kept as non-breaking so widths hold). */
  function letters(text, cls) {
    const span = document.createElement('span');
    span.className = `tag-roll__line ${cls}`;
    span.setAttribute('aria-hidden', 'true');
    [...text].forEach((ch) => {
      const c = document.createElement('span');
      c.textContent = ch === ' ' ? '\u00a0' : ch;
      span.append(c);
    });
    return span;
  }

  /**
   * The line under the logo transforms in place: the old words roll up and out letter by
   * letter while the new ones roll in from below, in the same spot (no fade-out, no pop).
   */
  function morphTagline(root, fromText, { delay = 0 } = {}) {
    const el = tagline(root);
    if (!el || fromText == null || el.textContent === fromText || reduced() || !Element.prototype.animate) return;
    const toText = el.textContent;
    const oldLine = letters(fromText, 'is-old');
    const newLine = letters(toText, 'is-new');
    el.textContent = '';
    el.classList.add('tag-roll');
    el.setAttribute('aria-label', toText);
    el.append(oldLine, newLine);

    const outs = [...oldLine.children].map((c, i) =>
      c.animate(
        [
          { transform: 'translateY(0)', opacity: 1 },
          { transform: 'translateY(-115%)', opacity: 0 },
        ],
        { duration: TAG_OUT_MS, delay: delay + i * TAG_STAGGER_MS, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both' },
      ),
    );
    const ins = [...newLine.children].map((c, i) =>
      c.animate(
        [
          { transform: 'translateY(115%)', opacity: 0 },
          { transform: 'translateY(0)', opacity: 1 },
        ],
        { duration: TAG_IN_MS, delay: delay + TAG_IN_LAG_MS + i * TAG_STAGGER_MS, easing: EASE_OUT, fill: 'both' },
      ),
    );
    Promise.all([...outs, ...ins].map((a) => a.finished))
      .catch(() => {})
      .then(() => {
        if (!el.isConnected) return;
        el.classList.remove('tag-roll');
        el.removeAttribute('aria-label');
        el.textContent = toText;
      });
  }

  /**
   * Swap the page in `root` using `render()`. Renders straight away on first paint, with
   * reduced motion, or when `instant` is set (e.g. the portal already covers the change);
   * `tagDelay` holds the tagline morph until such a cover has lifted.
   */
  function swap(root, render, { instant = false, curtain = null, tagDelay = 0 } = {}) {
    const my = ++token;
    const old = content(root);
    const oldTag = tagline(root);
    const fromText = oldTag ? oldTag.textContent : null;
    if (instant || !old.length || reduced() || !Element.prototype.animate) {
      window.scrollTo(0, 0);
      render();
      morphTagline(root, fromText, { delay: tagDelay });
      return;
    }
    if (curtain) return curtainSwap(my, root, render, curtain);

    const fromBox = activeBox(root);
    old.forEach((el) =>
      el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px)' }], {
        duration: OUT_MS,
        easing: 'ease-in',
        fill: 'forwards',
      }),
    );

    setTimeout(() => {
      if (my !== token) return; // a newer navigation already rendered
      window.scrollTo(0, 0);
      render();
      content(root).forEach((el, i) =>
        el.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], {
          duration: IN_MS,
          delay: Math.min(i, 3) * 40,
          easing: EASE_OUT,
          fill: 'backwards',
        }),
      );
      morphTagline(root, fromText);
      glide(root, fromBox);
    }, OUT_MS);
  }

  /**
   * Between differently themed views (light pages <-> dark player) the background itself
   * changes, so a curtain in the next view's colour fades in, the page swaps behind it and
   * the curtain lifts.
   */
  function curtainSwap(my, root, render, to) {
    document.querySelectorAll('.page-curtain').forEach((c) => c.remove());
    const veil = document.createElement('div');
    veil.className = 'page-curtain';
    veil.dataset.to = to;
    document.body.append(veil);
    const drop = veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: CURTAIN_MS, easing: 'ease-in', fill: 'forwards' });
    drop.onfinish = () => {
      if (my !== token) return veil.remove();
      window.scrollTo(0, 0);
      render();
      const lift = veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: IN_MS + 80, easing: 'ease-out', fill: 'forwards' });
      content(root).forEach((el) =>
        el.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], {
          duration: IN_MS + 120,
          easing: EASE_OUT,
          fill: 'backwards',
        }),
      );
      lift.onfinish = () => veil.remove();
    };
  }

  return { swap };
})();
