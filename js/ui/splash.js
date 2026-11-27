/*
 * Intro / loading screen for editions with brand.splash:
 * black screen, the mark fades in on the left while the master's clip plays once on the right,
 * then everything fades into the app just BEFORE the clip's last frame (so it never visibly
 * stops) - except the mark, which flies to where the logo sits on the page and hands over to it.
 * Any tap, click or key skips straight to that transition.
 *
 * The clip is a sprite sheet drawn on a <canvas> (scripts/make_intro_sprite.py), not a GIF:
 * browsers cache a play-once GIF in its "finished" state, so after a refresh it would sit on
 * the last frame. Drawing the frames ourselves replays from frame 1 on every page load.
 */
window.BJJ = window.BJJ || {};

window.BJJ.splash = (() => {
  const LOAD_TIMEOUT_MS = 2500;
  const FADE_MS = 650;
  const FADE_LEAD_MS = 100; // the fade finishes this long before the last frame would show
  const FLY_MS = 820;
  // x and y ease differently so the mark travels a soft arc instead of a ruler-straight line;
  // both start promptly and glide into place (a slow start + hard stop read as stiff)
  const EASE_X = 'cubic-bezier(0.3, 0, 0.1, 1)';
  const EASE_Y = 'cubic-bezier(0.45, 0, 0.12, 1)';
  const NO_PAD = { top: 0, bottom: 0, x: 0 };
  const FROM_SPLASH_MS = 3000; // after the intro ends: the hero entrance has fully played by then

  // things waiting for the intro to be over (screen faded, mark landed), e.g. the students' door
  let playing = false;
  const waiting = [];
  /** Runs `fn` once no intro is on screen: now, or when the mark has landed. */
  function afterIntro(fn) {
    if (playing) waiting.push(fn);
    else fn();
  }

  /**
   * Rect of the actual mark inside a logo image whose transparent padding is `pad`
   * (fractions of the mark height, see scripts/brand_assets.py). Centre-based, so it also
   * works for an image that hasn't decoded yet (width still 0 in a centred flex box).
   */
  function markRect(img, pad = NO_PAD, aspect) {
    const r = img.getBoundingClientRect();
    if (!r.height) return null;
    const h = r.height / (1 + pad.top + pad.bottom);
    const w = r.width ? r.width - 2 * pad.x * h : h * aspect;
    return { x: r.left + r.width / 2 - w / 2, y: r.top + pad.top * h, w, h };
  }

  /** Where the logo lives on the page that is now behind the intro (first visible match wins). */
  function findTarget(brand) {
    const candidates = [
      '.hero__mark img', // home
      '.player .overlay:not([hidden]) .patch img', // session link: the patch on the ready card
      '.ptop .patch img', // training screen top bar
      '.topnav .brand__logo', // library and other pages with the nav
    ];
    for (const sel of candidates) {
      const el = document.querySelector(sel);
      if (el && el.getBoundingClientRect().height) {
        const pad = el.classList.contains('is-baked') ? brand.heroLogoPad || NO_PAD : NO_PAD;
        return { el, pad };
      }
    }
    return null;
  }

  function layer(src, css, opacity) {
    const img = new Image();
    img.src = src;
    img.alt = '';
    img.style.cssText = `${css};opacity:${opacity}`;
    return img;
  }

  /**
   * Fly the intro mark to the page's mark (FLIP). The flyer is laid out exactly over the page's
   * logo image (same box, same picture) and starts transformed onto the intro mark; the rim-lit
   * intro version fades out on top of the page version on the way. On arrival the transforms
   * are dropped, so the flyer is a pixel-identical copy of the page logo, and one frame later
   * they swap. No crossfade at the landing: fading a copy over the page logo stacks the baked
   * soft shadow twice, which reads as a flicker. Returns false when there is nowhere to land.
   */
  function flyLogo(markEl, cfg, brand) {
    const srcImg = markEl.querySelector('img');
    const srcPad = { top: cfg.logoPad || 0, bottom: cfg.logoPad || 0, x: cfg.logoPad || 0 };
    const src = markRect(srcImg, srcPad);
    const tgt = findTarget(brand);
    if (!src || !tgt) return false;
    const dst = markRect(tgt.el, tgt.pad, src.w / src.h);
    const box = tgt.el.getBoundingClientRect();
    if (!dst || !box.width || dst.y > innerHeight || dst.y + dst.h < 0) return false;

    // outer wrapper moves x, inner moves y + scales (different easings -> a soft arc)
    const fly = document.createElement('div');
    fly.className = 'splash-fly';
    fly.style.cssText = `left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px`;
    const inner = document.createElement('div');
    inner.className = 'splash-fly__inner';
    const startOpacity = Number(getComputedStyle(markEl).opacity) || 0;
    // page version: the very same image in the very same box as the page logo
    const b = layer(tgt.el.currentSrc || tgt.el.src, 'left:0;top:0;width:100%;height:100%', 0);
    // intro version: its mark lined up on the page logo's mark
    const mx = dst.x - box.left;
    const my = dst.y - box.top;
    const a = layer(
      srcImg.currentSrc || srcImg.src,
      `left:${mx - srcPad.x * dst.h}px;top:${my - srcPad.top * dst.h}px;height:${dst.h * (1 + srcPad.top + srcPad.bottom)}px`,
      startOpacity,
    );
    inner.append(b, a);
    fly.append(inner);
    document.body.appendChild(fly);
    markEl.style.visibility = 'hidden';
    tgt.el.style.visibility = 'hidden';

    // map the page mark (at mx,my inside the box) onto the intro mark
    const s = src.h / dst.h;
    const tx = src.x - box.left - mx * s;
    const ty = src.y - box.top - my * s;
    const moveX = fly.animate([{ transform: `translateX(${tx}px)` }, { transform: 'none' }], { duration: FLY_MS, easing: EASE_X, fill: 'both' });
    const moveY = inner.animate([{ transform: `translateY(${ty}px) scale(${s})` }, { transform: 'none' }], { duration: FLY_MS, easing: EASE_Y, fill: 'both' });
    // page version in first, then the rim-lit one out on top: never two half-transparent layers
    b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FLY_MS * 0.45, delay: FLY_MS * 0.1, easing: 'ease-out', fill: 'both' });
    a.animate([{ opacity: startOpacity }, { opacity: 0 }], { duration: FLY_MS * 0.45, delay: FLY_MS * 0.35, easing: 'ease-in-out', fill: 'both' });

    let landed = false;
    const land = () => {
      if (landed) return;
      landed = true;
      // rest the flyer as a plain, untransformed copy, then swap on the next frame
      [moveX, moveY].forEach((m) => m.cancel());
      fly.style.willChange = 'auto';
      inner.style.willChange = 'auto';
      requestAnimationFrame(() => {
        tgt.el.style.visibility = '';
        fly.remove();
      });
    };
    Promise.all([moveX.finished, moveY.finished]).then(land, land);
    setTimeout(land, FLY_MS + 400);
    return true;
  }

  function show(cfg) {
    if (!cfg || !cfg.sprite) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = (k, p) => window.BJJ.t(k, p);
    const root = document.documentElement;
    const { frames, cols, frameW, frameH, frameMs } = cfg;
    const clipMs = frames * frameMs;

    const el = document.createElement('div');
    el.className = 'splash';
    el.style.setProperty('--fade-ms', `${FADE_MS}ms`);
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `
      <div class="splash__stage">
        <div class="splash__mark"><img src="${cfg.logo}" alt=""></div>
        <div class="splash__master" style="aspect-ratio:${frameW} / ${frameH}"><canvas width="${frameW}" height="${frameH}"></canvas></div>
      </div>
      <div class="splash__caption">
        <b>${cfg.title || ''}</b>
        <span>${cfg.subtitle || ''}</span>
      </div>
      <button class="splash__skip" type="button" tabindex="-1">${t('splash.skip')}</button>`;
    document.body.appendChild(el);
    playing = true;
    root.classList.add('is-splash');
    // first load: page entrances (css/home.css) wait for the intro and the hero mark is left
    // to the logo flight; cleared once all of that has played
    root.classList.add('from-splash');

    const canvas = el.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    let raf = 0;
    let done = false;
    let fadeTimer = 0;

    function finish() {
      if (done) return;
      done = true;
      clearTimeout(fadeTimer);
      try {
        flyLogo(el.querySelector('.splash__mark'), cfg, window.BJJ.brand || {});
      } catch (e) {
        console.warn('[splash] logo flight skipped', e);
      }
      el.classList.add('is-out');
      root.classList.remove('is-splash');
      document.removeEventListener('keydown', onKey, true);
      setTimeout(() => {
        cancelAnimationFrame(raf);
        el.remove();
      }, FADE_MS + 80);
      setTimeout(() => {
        playing = false;
        waiting.splice(0).forEach((fn) => fn());
      }, Math.max(FADE_MS, FLY_MS) + 80);
      setTimeout(() => root.classList.remove('from-splash'), FROM_SPLASH_MS);
    }
    // swallow the key so e.g. Space doesn't also start / pause a session underneath
    function onKey(e) {
      e.preventDefault();
      e.stopPropagation();
      finish();
    }
    el.addEventListener('click', finish);
    document.addEventListener('keydown', onKey, true);

    const sheet = new Image();
    let started = false;
    let lastFrame = -1;

    function draw(i) {
      if (i === lastFrame || !sheet.naturalWidth) return;
      lastFrame = i;
      ctx.drawImage(sheet, (i % cols) * frameW, Math.floor(i / cols) * frameH, frameW, frameH, 0, 0, frameW, frameH);
    }

    function start() {
      if (started || done) return;
      started = true;
      el.classList.add('is-ready');
      const t0 = performance.now();
      (function tick(now) {
        // play once: hold the last frame (the screen is already fading out by then)
        draw(Math.min(frames - 1, Math.floor((now - t0) / frameMs)));
        if (!done || el.isConnected) raf = requestAnimationFrame(tick);
      })(t0);
      fadeTimer = setTimeout(finish, Math.max(0, clipMs - FADE_MS - FADE_LEAD_MS));
    }

    sheet.onload = start;
    sheet.onerror = start;
    sheet.src = cfg.sprite;
    setTimeout(start, LOAD_TIMEOUT_MS);
  }

  return { show, afterIntro };
})();
