/*
 * Planeador de sequências - UI. The current position plays in the middle; your options sit on an
 * arc to the right, his on the left, each joined to the middle and showing where it leads and
 * what it opens (what you and he can do next, and any submission it hands him). Picking one
 * plays the real GrappleMap transition, the cards clear, and the next options come out of the
 * middle. The strip on top is the plan: tap any step to go back and try another branch.
 */
(() => {
  const G = window.GM;
  const P = window.Planner;
  const R = window.GMR;
  const { apply } = window.GMM;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hoverable = window.matchMedia('(hover: hover)').matches;

  const KINDS = {
    sub: { label: 'Finalização', color: '#d90e14' },
    sweep: { label: 'Raspagem', color: '#c08a1e' },
    pass: { label: 'Passagem', color: '#3a6ea5' },
    takedown: { label: 'Queda', color: '#a0522d' },
    back: { label: 'Costas', color: '#1f8a8a' },
    control: { label: 'Controlo', color: '#8c4a9e' },
    guard: { label: 'Guarda', color: '#3f8f5a' },
    escape: { label: 'Fuga', color: '#6b6560' },
  };
  const ROLE = { top: 'Tu estás por cima', bottom: 'Tu estás por baixo', 'em-pe': 'Em pé, frente a frente' };
  /** where you are, said the way you feel it: in back control nobody is "on top", one has the other's back */
  function roleText(pos, step = P.current(plan)) {
    if (pos.control === 'roll') return 'Rolamento em curso';
    if (pos.control === 'truck') return P.indexOf(plan, step) === 0 ? 'Controlas as pernas dele' : 'Ele controla-te as pernas';
    if (pos.control === 'lower') return 'Em transição';
    if (pos.back !== undefined) return P.indexOf(plan, step) === pos.back ? 'Tens-lhe as costas' : 'Ele tem-te as costas';
    return ROLE[P.roleOf(plan, step)];
  }

  // "what if" outcomes, said from your side: after your move he defends; after his, you do
  const ATTACKS = new Set(['sub', 'sweep', 'pass', 'takedown', 'back']);
  const OUTCOME = {
    mine: {
      ok: 'E se resultar?', defend: 'E se ele defender?', block: 'E se ele bloquear?', counter: 'E se ele contra-atacar?',
      taps: 'ele bate', defended: 'Ele defendeu', blocked: 'Ele bloqueou', countered: 'Ele contra-atacou',
    },
    his: {
      ok: 'E se ele conseguir?', defend: 'E se defenderes?', block: 'E se bloqueares?', counter: 'E se contra-atacares?',
      taps: 'tu bates', defended: 'Defendeste', blocked: 'Bloqueaste', countered: 'Contra-atacaste',
    },
  };
  const SEG_MS = 400; // per GrappleMap keyframe (half in "detailed" pieces: Planner.pace)
  // a move made where it is (gm-agency.js apply): squeezed until he taps, met, grips worked
  const APPLY_MS = { tap: 1500, meet: 1300, regrip: 1200 };
  const GHOST_HOLD = 700; // ms a hovered move rests where it ends before it plays again
  const HUB = "../feu.html#/tecnicas/"; // technique detail in the main app

  const board = $('[data-board]');
  const live = $('[data-live]');
  const optsEl = $('[data-opts]');
  const linksEl = $('[data-links]');
  const caption = $('[data-caption]');
  const peekEl = $('[data-peek]');
  const seqEl = $('[data-seq]');
  const playBtn = $('[data-play]');
  const stage = window.PlanStage.create(live);
  const still = window.PlanStage.still;
  const cam = R.makeCamera();
  // drag the figures to turn / tilt the camera (with momentum); double tap or "Repor vista" to go back
  const orbit = window.PlanOrbit.attach(live, cam, { hint: $('[data-view-hint]'), reset: $('[data-view-reset]'), reduce });

  let plan = null;
  let shown = null; // pose on the live canvas
  let busy = false;
  let anim = null; // { motion, t0, dur, resolve, fade } - motion: a lawful one (GMLaw), or [from, to] to cross-fade
  let ghost = null; // { pose, alpha } - where a hovered option would leave both players

  // Every pose on screen obeys the laws of movement (gm-law.js): solid bodies, natural paths. A
  // step is shown as its move left it (a limb that kept to its side of an arm stays there), or else
  // as its position, made lawful.
  const Law = window.GMLaw;
  const settled = new WeakMap(); // step -> its pose on screen
  function restOf(step) {
    let p = settled.get(step);
    if (!p) {
      const world = P.worldPose(step);
      p = Law.rest(world);
      if (world.viewYaw != null) p.viewYaw = world.viewYaw;
      if (world.lapel) p.lapel = world.lapel;
      settled.set(step, p);
    }
    return p;
  }

  /**
   * a move's progress over its time: eased in and out on a cubic; a studio move (linear, with its own
   * speeds) as it is; a glide ('smooth') gently, its players already easing in and out of their own
   * parts of it (gm-agency.js), so the middle isn't rushed
   */
  const easeOf = (t, mode = false) => (mode === true || mode === 'linear' ? t
    : mode === 'smooth' ? t * t * (3 - 2 * t)
      : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // ---------------------------------------------------------------- live canvas
  const sizeLive = () => stage.resize();

  let lastFrame = 0;
  document.addEventListener('visibilitychange', () => { lastFrame = 0; });

  function frame(now) {
    // seconds since the last frame (capped after a background tab); the eases below are per 60 fps
    // frame and scaled to it, so a 120 Hz screen (Chrome) glides at the same speed as Safari's 60
    const filmDt = lastFrame && !document.hidden ? window.PlanPlayer.elapsed(now - lastFrame) : 0;
    const dt = Math.min(filmDt, 0.05);
    lastFrame = now;
    const ease = (k) => 1 - Math.pow(1 - k, dt * 60);
    orbit.step(dt);
    let fading = null; // cross-fade between two poses: { from, alpha }
    if (player.active) {
      // a sequence playing from start to finish (reproduzir.js); it comes in fading from what was on screen
      const v = player.tick(filmDt);
      shown = v.pose;
      fading = v.fading || null;
      if (filmIn) {
        const k = (now - filmIn.t0) / filmIn.dur;
        if (k >= 1) filmIn = null;
        else if (!fading) fading = { from: filmIn.from, alpha: 1 - easeOf(k) };
      }
    } else if (anim) {
      const t = Math.min(1, (now - anim.t0) / anim.dur);
      // a move made in the studio (timed) carries its own speeds in its frames: played as it is
      const e = easeOf(t, anim.linear);
      if (anim.fade) {
        shown = anim.motion[1];
        fading = { from: anim.motion[0], alpha: 1 - e };
      } else {
        shown = anim.motion.sample(e);
        const look = lookAt(anim.look, e);
        if (look) shown.look = look;
      }
      if (t >= 1) {
        const done = anim.resolve;
        anim = null;
        fading = null;
        done();
      }
    }
    if (shown) {
      const w = live.clientWidth;
      const h = live.clientHeight;
      const moving = anim || player.active;
      R.aim(cam, shown, { ease: ease(moving ? 0.05 : 0.08) });
      // while the view is being turned it zooms out as needed but back in gently, so it doesn't pump
      R.fit(cam, shown, w, h, { ease: ease(moving ? 0.04 : 0.08), easeIn: orbit.moving() ? ease(0.02) : undefined, margin: 0.8 });
      if (ghost) {
        ghost.alpha += ((ghost.out ? 0 : 0.3) - ghost.alpha) * ease(0.15);
        // a hovered move plays, faint, at its own pace, over and over (a big jump shows where it lands)
        const c = ghost.clip;
        if (c && !ghost.out) {
          const run = Math.max(1, c.dur * (c.slow || 1));
          const t = Math.min(1, ((now - ghost.t0) % (run + GHOST_HOLD)) / run);
          ghost.pose = c.kind === 'fade' || c.kind === 'still' ? c.end : c.view(easeOf(t, c.ease || c.linear)).pose;
        }
      }
      // the figures (gi figures with WebGL, flat ones otherwise): stage.js
      stage.draw({ pose: shown, cam, w, h, you: plan.you, fading, ghost, now });
      if (ghost && ghost.out && ghost.alpha < 0.01) ghost = null;
    }
    requestAnimationFrame(frame);
  }

  // the move a hovered option plays, worked out as a click plays it (clipOf), once per step and option
  const previews = new WeakMap();
  function previewOf(o) {
    const step = P.current(plan);
    let mine = previews.get(step);
    if (!mine) previews.set(step, (mine = new Map()));
    const k = `${o.m.id}|${o.by}`;
    if (mine.get(k)?.from !== shown) mine.set(k, clipOf(o.m, P.playFrames(o.m, step, o.R2), o.finish, shown, o.by));
    return mine.get(k);
  }

  function peek(o) {
    if (!o || busy || !hoverable || o.m.planOnly) {
      if (ghost) ghost.out = true;
      peekEl.classList.remove('is-on');
      return;
    }
    const clip = reduce ? null : previewOf(o);
    const again = ghost && !ghost.out && clip && ghost.clip === clip;
    ghost = { pose: clip ? clip.from : apply(o.R2, P.pose[o.m.to]), clip, t0: again ? ghost.t0 : performance.now(), alpha: ghost ? ghost.alpha : 0 };
    const side = (names, who, verb) => (names.length ? `${who} ${verb} ${names.map(esc).join(', ')}` : `${who}: sem opções`);
    peekEl.innerHTML = !o.next.mine && !o.next.theirs
      ? `Depois de <b>${esc(o.m.name)}</b>: fim deste ramo no mapa.`
      : `Depois de <b>${esc(o.m.name)}</b>: <span class="peek__mine">${side(o.next.mineNames, 'tu', 'podes')}</span> <span class="peek__theirs">· ${side(o.next.theirNames, 'ele', 'pode')}</span>`;
    peekEl.classList.add('is-on');
  }

  /**
   * Heads turned aside (studio moves' look: no joint holds them) over a move: looks { keys, pace }
   * are the move's own, frame by frame; from whatever turn is on screen they ease in over the first
   * third, and a move without any brings the heads back to the front the same way
   */
  function lookPlan(looks, pose = shown) {
    const from = pose && pose.look ? pose.look.slice() : [0, 0];
    if (!looks && !from[0] && !from[1]) return null;
    return { from, keys: looks ? looks.keys : null, pace: looks ? looks.pace : null, clock: looks?.clock };
  }
  function lookAt(l, e) {
    if (!l) return null;
    const to = l.keys ? window.GMM.sample(l.keys, l.clock ? l.clock(e) : e, l.pace) : [0, 0];
    const k = Math.min(1, e / 0.35);
    const s = k * k * (3 - 2 * k);
    return [l.from[0] + (to[0] - l.from[0]) * s, l.from[1] + (to[1] - l.from[1]) * s];
  }

  function play(motion, dur, fade = false, linear = false, looks = null) {
    if (reduce) {
      shown = fade ? motion[1] : motion.last();
      return Promise.resolve();
    }
    return new Promise((resolve) => (anim = { motion, t0: performance.now(), dur, resolve, fade, linear, look: fade ? null : lookPlan(looks) }));
  }

  /** mean joint distance between two poses (metres) */
  function poseGap(a, b) {
    let d = 0;
    const n = a.length / 3;
    for (let j = 0; j < n; j++) d += Math.hypot(a[j * 3] - b[j * 3], a[j * 3 + 1] - b[j * 3 + 1], a[j * 3 + 2] - b[j * 3 + 2]);
    return d / n;
  }

  // ---------------------------------------------------------------- caption
  /** the step `at` of the plan (the last, while planning); in a film only what describes it, nothing to tap */
  function renderCaption(moving = null, { at = plan.steps.length - 1, film = false } = {}) {
    const step = plan.steps[at];
    const pos = G.positions[step.node];
    const last = step.move ? P.byId[step.move] : null;
    if (!last && window.PlanStart.final(step.node)) {
      const setup = window.PlanStart.setup(step.node, plan.you);
      caption.innerHTML = `<span class="caption__group">Posição final</span>
        <h1 class="caption__name">${esc(pos.name)}</h1>
        <span class="caption__role">A sequência termina aqui.</span>
        <div class="branches"><button data-setup>Começar um passo antes <small>→ ${esc(G.positions[setup.start].name)}</small></button></div>`;
      return;
    }
    let banner = '';
    const attacker = P.threat(step);
    if (step.end && last?.planOnly && step.alt === undefined) {
      banner = `<span class="banner ${attacker === plan.you ? 'banner--win' : 'banner--warn'}">No plano: ${attacker === plan.you ? 'finalizas · ele bate' : 'ele finaliza · tu bates'}</span>`;
    } else if (step.end && attacker !== null) {
      banner = attacker === plan.you
        ? '<span class="banner banner--win">Finalizaste · ele bateu</span>'
        : '<span class="banner banner--warn">Ele finalizou-te · bateste</span>';
    } else if (attacker !== null && last) {
      const open = !film && P.options(plan, step).some((o) => o.mine);
      banner = attacker === plan.you
        ? '<span class="banner banner--win">Finalização encaixada: se ele não sair, bate</span>'
        : `<span class="banner banner--warn">Finalização dele${open ? ': vê as tuas saídas' : ''}</span>`;
    }
    if (moving) {
      caption.innerHTML = `
        <span class="caption__group">${moving.mine ? 'Tu' : 'Ele'} · ${KINDS[moving.m.kind].label}${moving.progress ? ` · passo ${moving.progress}` : ''}</span>
        <h1 class="caption__name is-moving">${esc(moving.m.name)}${moving.note ? esc(moving.note) : ''}</h1>
        ${moving.to ? `<span class="caption__role">→ ${esc(moving.to)}</span>` : ''}`;
      return;
    }
    const video = last && last.hub
      ? `<a class="caption__video" href="${HUB}${encodeURIComponent(last.hub)}" target="_top">▶ Ver «${esc(last.name)}» nas técnicas</a>`
      : '';
    // a finish names the technique (its pose may be shared, e.g. several chokes from the back)
    const title = step.end && last && last.fin && step.alt === undefined ? last.name : pos.name;
    // the other ways the last technique could have gone: branch the plan with one tap
    let branches = '';
    let outcome = '';
    if (last && last.alt && last.alt.length && !film) {
      const mine = step.by === plan.you;
      const said = OUTCOME[mine ? 'mine' : 'his'];
      const stop = ATTACKS.has(last.kind) ? 'defend' : 'block';
      const start = plan.steps[plan.steps.length - 2];
      const where = (a) => `${esc(G.positions[a.to].name)}${start && a.to === start.node ? ' (como estava)' : ''}`;
      const items = last.alt
        .map((a, i) => (i === step.alt ? '' : `<button data-alt="${i}">${a.kind === 'counter' ? said.counter : said[stop]} <small>→ ${where(a)}</small></button>`))
        .join('');
      const done = P.endsAt(last) && last.kind === 'sub' ? said.taps : esc(G.positions[last.to].name);
      const ok = step.alt !== undefined ? `<button data-alt="ok">${said.ok} <small>→ ${done}</small></button>` : '';
      branches = `<div class="branches">${ok}${items}</div>`;
      if (step.alt !== undefined) {
        const happened = last.alt[step.alt].kind === 'counter' ? said.countered : said[`${stop}ed`];
        outcome = `<span class="caption__outcome">${happened}: ${esc(last.name)}</span>`;
      }
    }
    if (film && step.alt !== undefined) {
      const happened = last.alt[step.alt].kind === 'counter' ? OUTCOME[step.by === plan.you ? 'mine' : 'his'].countered
        : OUTCOME[step.by === plan.you ? 'mine' : 'his'][ATTACKS.has(last.kind) ? 'defended' : 'blocked'];
      outcome = `<span class="caption__outcome">${happened}: ${esc(last.name)}</span>`;
    }
    const approx = pos.approx ? '<span class="caption__approx">figura aproximada: o GrappleMap não tem esta posição</span>' : '';
    const role = step.end && last?.planOnly ? 'Sem animação · a imagem mostra a posição de partida.'
      : step.end ? (film ? '' : 'Desfaz o último passo ou toca num passo acima para explorar outro ramo.') : roleText(pos, step);
    caption.innerHTML = `
      <span class="caption__group">${step.end ? (attacker === null ? 'Fim da sequência' : 'Finalização') : pos.control === 'truck' ? 'Controlo das pernas' : esc(G.groups[pos.group])}</span>
      <h1 class="caption__name">${esc(title)}</h1>
      ${outcome}
      <span class="caption__role">${role}</span>
      ${approx}${banner}${video}${branches}`;
  }

  // ---------------------------------------------------------------- options around the middle
  function optionCard(o, i) {
    const k = KINDS[o.m.kind];
    const to = o.m.to ? G.positions[o.m.to] : null;
    const warn = o.mine && o.next.theirSubs.length
      ? `<span class="opt__warn" title="Abre-lhe: ${esc(o.next.theirSubs.join(', '))}">⚠ abre-lhe ${o.next.theirSubs.length === 1 ? 'uma finalização' : `${o.next.theirSubs.length} finalizações`}</span>`
      : '';
    const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    let next = `depois: tu ${o.next.mine} · ele ${o.next.theirs}`;
    if (o.finish) next = o.m.kind !== 'sub' ? 'fim da sequência' : o.mine ? 'finalizas · ele bate' : 'ele finaliza · tu bates';
    if (o.m.succ && !o.finish) next += ` · êxito ${o.m.succ}%`;
    else if (o.m.succ) next = `${next} · ${o.m.succ}%`;
    else if (!o.finish && to?.sub && o.m.kind === 'sub' && !o.next.mine) {
      next = o.mine
        ? `encaixada · ele tem ${plural(o.next.theirs, 'saída', 'saídas')}`
        : `finalização dele · tens ${plural(o.next.theirs, 'saída', 'saídas')}`;
    }
    const end = `<span class="opt__next">${next}</span>`;
    const dest = o.m.planOnly ? '<span class="opt__to">Sem animação</span>'
      : to && to.name !== o.m.name ? `<span class="opt__to">→ ${esc(to.name)}</span>` : '';
    const video = o.m.hub ? '<em class="opt__video">▶ vídeo</em>' : '';
    return `
      <button class="opt ${o.mine ? 'opt--mine' : 'opt--theirs'}" data-i="${i}" style="--k:${k.color}">
        <canvas class="opt__thumb" width="96" height="64"></canvas>
        <span class="opt__body">
          <span class="opt__kind"><i></i>${o.m.planOnly ? 'Só no plano' : k.label}${video}</span>
          <b>${esc(o.m.name)}</b>
          ${dest}${end}${warn}
        </span>
      </button>`;
  }

  let current = [];

  function layout() {
    const wide = board.clientWidth > 900;
    const w = board.clientWidth;
    const h = board.clientHeight;
    const center = $('[data-center]').getBoundingClientRect();
    const b = board.getBoundingClientRect();
    const cx = center.left - b.left + center.width / 2;
    const cy = center.top - b.top + center.height / 2;
    const cards = [...optsEl.querySelectorAll('.opt')];
    const mine = cards.filter((c) => c.classList.contains('opt--mine'));
    const theirs = cards.filter((c) => c.classList.contains('opt--theirs'));
    linksEl.innerHTML = '';
    if (!wide) {
      cards.forEach((c) => (c.style.transform = ''));
      return;
    }
    const place = (list, side) => {
      const n = list.length;
      const ch = Math.max(56, ...list.map((c) => c.offsetHeight));
      const gap = Math.min(ch + 10, (h - 40) / Math.max(n, 1));
      // centred on the figures, which sit above the board's middle: a long column slides down so its
      // first card stays below the side label instead of going under the plan strip
      const span = (n - 1) * gap;
      const first = Math.max(Math.min(cy - span / 2, h - 12 - ch / 2 - span), 30 + ch / 2);
      list.forEach((c, i) => {
        const y = first + i * gap;
        const dy = (y - cy) / (h / 2 + 40);
        const rx = Math.min(w * 0.31, center.width / 2 + 210);
        const x = cx + side * rx * Math.sqrt(Math.max(0.15, 1 - dy * dy));
        const cw = c.offsetWidth;
        const left = side > 0 ? x - 30 : x - cw + 30;
        c.dataset.x = left;
        c.dataset.y = y - c.offsetHeight / 2;
        c.style.transform = `translate(${left}px, ${y - c.offsetHeight / 2}px)`;
        // link from the middle to the card's near edge
        const ex = side > 0 ? left : left + cw;
        const sx = cx + side * (center.width / 2 - 24);
        const sy = cy + (y - cy) * 0.25;
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', `M${sx},${sy} C${sx + side * 70},${sy} ${ex - side * 70},${y} ${ex},${y}`);
        path.setAttribute('pathLength', '1');
        path.setAttribute('class', `link ${side > 0 ? 'link--mine' : 'link--theirs'}`);
        path.style.setProperty('--k', c.style.getPropertyValue('--k'));
        path.style.transitionDelay = `${120 + i * 50}ms`;
        path.dataset.i = c.dataset.i;
        linksEl.append(path);
      });
    };
    place(mine, 1);
    place(theirs, -1);
    requestAnimationFrame(() => linksEl.querySelectorAll('.link').forEach((l) => l.classList.add('is-in')));
  }

  function renderOptions({ emerge = true } = {}) {
    current = P.options(plan);
    // yours first (subs and sweeps on top), then his
    const order = { sub: 0, sweep: 1, pass: 2, takedown: 3, back: 4, control: 5, guard: 6, escape: 7 };
    current.sort((a, b) => (a.mine === b.mine ? order[a.m.kind] - order[b.m.kind] : a.mine ? -1 : 1));
    const counts = { mine: current.filter((o) => o.mine).length, theirs: current.filter((o) => !o.mine).length };
    // the most useful few per side around the middle (best of each kind first), the rest behind "+N mais"
    const perSide = board.clientWidth > 900 ? 7 : 6;
    const ended = P.current(plan).end || window.PlanStart.final(P.current(plan).node);
    const side = (mine) => {
      const all = current.filter((o) => o.mine === mine);
      // your side keeps a place for "Quero…"
      const shownOpts = window.PlanOpts.pickVisible(all, mine && !ended ? perSide - 1 : perSide);
      const more = all.length - shownOpts.length;
      return shownOpts.map((o) => optionCard(o, current.indexOf(o))).join('') +
        (more > 0 ? `<button class="opt opt--more ${mine ? 'opt--mine' : 'opt--theirs'}" data-more="${mine ? 'mine' : 'theirs'}">
          <span class="opt__body"><b>+${more} ${more === 1 ? 'opção' : 'opções'}</b><span class="opt__next">ver todas, por tipo</span></span></button>` : '');
    };
    // whatever you have in mind that isn't on the arc: pick where to go and the map finds the way (rotas.js)
    const quero = ended ? '' : `<button class="opt opt--mine opt--quero" data-quero style="--k:var(--red)">
          <span class="opt__body"><span class="opt__kind"><i></i>Quero…</span><b>Ir para outra posição</b>
          <span class="opt__next">raspar, passar, costas, pernas, levantar-te…</span></span></button>`;
    // headings only show when the cards stack (phones); the arcs have their own side labels
    optsEl.innerHTML =
      (counts.mine ? `<h3 class="opts__head">Tu podes · ${counts.mine}</h3>` : '') + side(true) + quero +
      (counts.theirs ? `<h3 class="opts__head opts__head--theirs">Ele pode · ${counts.theirs}</h3>` : '') + side(false);
    board.querySelector('.side-label--mine').textContent = ended ? 'Fim da sequência' : counts.mine ? `Tu podes · ${counts.mine}` : 'Tu: espera pela resposta dele';
    board.querySelector('.side-label--theirs').textContent = ended ? '' : counts.theirs ? `Ele pode · ${counts.theirs}` : 'Ele: espera pela tua resposta';
    // denser cards when a side has many options, so they all fit around the middle
    const most = Math.max(...[true, false].map((mine) => optsEl.querySelectorAll(mine ? '.opt--mine' : '.opt--theirs').length));
    optsEl.dataset.density = most > 8 ? 'mini' : most > 5 ? 'compact' : 'full';
    if (board.clientWidth > 900) {
      const fits = () =>
        [true, false].every((mine) => {
          const list = [...optsEl.querySelectorAll(mine ? '.opt--mine' : '.opt--theirs')];
          return list.reduce((s, c) => s + c.offsetHeight + 10, 0) <= board.clientHeight - 40;
        });
      if (!fits() && optsEl.dataset.density === 'full') optsEl.dataset.density = 'compact';
      if (!fits() && optsEl.dataset.density === 'compact') optsEl.dataset.density = 'mini';
    }
    optsEl.querySelectorAll('.opt[data-i]').forEach((c) => {
      const o = current[Number(c.dataset.i)];
      const thumb = o.m.to ? apply(o.R2, P.pose[o.m.to]) : P.worldPose(P.current(plan));
      still(c.querySelector('canvas'), thumb, { you: plan.you });
    });
    linksEl.classList.remove('is-moving');
    layout();
    if (emerge && !reduce) {
      const b = board.getBoundingClientRect();
      const center = $('[data-center]').getBoundingClientRect();
      const cx = center.left - b.left + center.width / 2;
      const cy = center.top - b.top + center.height / 2;
      optsEl.querySelectorAll('.opt').forEach((c, i) => {
        const to = c.style.transform;
        if (!to) return;
        c.animate(
          [
            { transform: `translate(${cx - c.offsetWidth / 2}px, ${cy - c.offsetHeight / 2}px) scale(0.4)`, opacity: 0 },
            { transform: to, opacity: 1 },
          ],
          { duration: 620, delay: i * 45, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' },
        );
      });
    }
  }

  // ---------------------------------------------------------------- the plan strip
  function renderSeq({ added = false } = {}) {
    // play the whole sequence (reproduzir.js): beside the strip, there as soon as there is a move to see
    playBtn.disabled = plan.steps.length < 2;
    seqEl.innerHTML = plan.steps
      .map((s, i) => {
        const pos = G.positions[s.node];
        const m = s.move ? P.byId[s.move] : null;
        const who = m ? (s.by === plan.you ? 'Tu' : 'Ele') : 'Início';
        const outcome = m && s.alt !== undefined
          ? (m.alt[s.alt].kind === 'counter' ? ' (contra-atacada)' : ATTACKS.has(m.kind) ? ' (defendida)' : ' (bloqueada)')
          : '';
        return `${i ? `<span class="seq__arrow" style="--k:${KINDS[m.kind].color}">→</span>` : ''}
          <button class="seq__step ${i === plan.steps.length - 1 ? 'is-on' : ''} ${m && s.by !== plan.you ? 'is-theirs' : ''}" data-step="${i}">
            <canvas width="64" height="44"></canvas>
            <span><small>${who}${m ? ` · ${esc(m.name)}${outcome}` : ''}</small><b>${m?.planOnly && s.alt === undefined ? 'Só no plano' : esc(pos.name)}</b></span>
          </button>`;
      })
      .join('');
    [...seqEl.querySelectorAll('.seq__step')].forEach((b) => {
      const s = plan.steps[Number(b.dataset.step)];
      still(b.querySelector('canvas'), restOf(s), { you: plan.you });
    });
    const last = seqEl.lastElementChild;
    if (added && last && !reduce) last.animate([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    seqEl.scrollTo({ left: seqEl.scrollWidth, behavior: reduce ? 'auto' : 'smooth' });
  }

  // ---------------------------------------------------------------- moving
  // On the stacked board the selected card may be several screens below
  // the figures. Finish scrolling before the first frame, without relying
  // on Safari firing scrollend or guessing how long a native scroll takes.
  function revealStage() {
    if (board.clientWidth > 900) return;
    const rect = live.getBoundingClientRect();
    const height = window.visualViewport?.height || innerHeight;
    if (rect.top >= 0 && rect.bottom <= height) return;
    const from = scrollY;
    // Keep the strip in view on a tall phone. On short screens leave room
    // for the move caption below the canvas instead of showing the header.
    const to = from + rect.bottom + 90 <= height ? 0 : Math.max(0, from + rect.top - 10);
    if (reduce) return window.scrollTo(0, to);
    const duration = Math.min(440, 180 + Math.abs(from - to) * 0.24);
    return new Promise(resolve => {
      const start = performance.now();
      function scroll(now) {
        const t = Math.max(0, Math.min(1, (now - start) / duration));
        window.scrollTo(0, from + (to - from) * easeOf(t, 'smooth'));
        if (t < 1) requestAnimationFrame(scroll);
        else requestAnimationFrame(resolve);
      }
      requestAnimationFrame(scroll);
    });
  }

  async function choose(i) {
    if (busy) return;
    const o = current[i];
    peek(null);
    busy = true;
    optsEl.querySelectorAll('.opt').forEach((c) => c.classList.add(Number(c.dataset.i) === i ? 'is-chosen' : 'is-leaving'));
    linksEl.classList.add('is-moving');
    linksEl.querySelectorAll('.link').forEach((l) => l.classList.toggle('is-chosen', Number(l.dataset.i) === i));
    await revealStage();
    renderCaption(o);
    const step = P.current(plan);
    const frames = P.playFrames(o.m, step, o.R2);
    // the move its hover just played, when it starts from what is still on screen
    const seen = previews.get(step)?.get(`${o.m.id}|${o.by}`);
    const end = await playGlideOrFrames(o.m, frames, o.finish, o.by, seen && seen.from === shown ? seen : null);
    P.advance(plan, o.m);
    reached(end);
    shown = end;
    renderCaption();
    renderSeq({ added: true });
    renderOptions();
    busy = false;
  }

  /** a route from "Quero…" (rotas.js): the map's own moves one after the other, his reactions included */
  async function follow(route) {
    if (busy || !route.length) return;
    peek(null);
    busy = true;
    optsEl.querySelectorAll('.opt').forEach((c) => c.classList.add('is-leaving'));
    linksEl.classList.add('is-moving');
    await revealStage();
    for (const [k, { m }] of route.entries()) {
      const step = P.current(plan);
      const o = P.options(plan).find((x) => x.m === m);
      if (!o || step.end) break;
      renderCaption({ ...o, progress: `${k + 1} de ${route.length}` });
      const end = await playGlideOrFrames(m, P.playFrames(m, step, o.R2), o.finish, o.by);
      P.advance(plan, m);
      reached(end);
      shown = end;
      renderSeq({ added: true });
    }
    renderCaption();
    renderOptions();
    busy = false;
  }

  /**
   * How a move is shown, and how long it takes at its own pace, known before it is worked out:
   * GrappleMap moves play their frames (a studio move, timed, with its own speeds; the others get a
   * beat to settle); the others glide into the new pose, or cross-fade when it changes a lot; a move
   * that doesn't change the pose is made where it is (gm-agency.js apply): a hold already secured
   * until he taps, a try stopped there met and pulled back out of (an outcome,
   * not a move of its own), any other move's grips worked.
   */
  function timing(m, frames, finish) {
    if (m.planOnly) return { kind: 'still', dur: 900, beat: 0 };
    // beat: the moment a move played on its own gets to settle at the end (a film runs on through it)
    if (!m.glide) {
      const pace = P.pace(m, frames);
      const source = pace.reduce((s, w) => s + w, 0) * SEG_MS;
      const run = window.PlanPlayer.duration(frames, pace, SEG_MS);
      const beat = m.timed ? 0 : 200;
      return { kind: 'move', pace, dur: run + beat, beat, ratio: run / source, linear: !!m.timed || run < source };
    }
    const gap = poseGap(frames[0], frames[1]);
    if (gap < 0.02) {
      const how = finish ? 'tap' : m.id ? 'regrip' : 'meet';
      return { kind: 'apply', how, dur: APPLY_MS[how], beat: finish ? 0 : 150, ease: 'linear' };
    }
    if (gap > 0.45) return { kind: 'fade', dur: 1050, beat: 0 };
    // a glide is made to happen (gm-agency.js): time for the one doing it to act and the other to give way
    return { kind: 'glide', dur: 1200, beat: 150, ease: 'smooth' };
  }

  /**
   * A move worked out through the laws of movement from the pose it starts from (what is on screen,
   * or where the previous move of a film left the figures): timing() plus { from, slow (a detour, a
   * limb going over or room made, takes a little longer), end (the pose it ends on), motion, looks,
   * view(e) -> { pose, fading } at progress e from 0 to 1 (as it is: whoever plays it times it) }
   */
  function clipOf(m, frames, finish, from, actor = null) {
    let c = timing(m, frames, finish);
    // made where it is, with no one known to make it: it stays still
    if (c.kind === 'apply' && actor === null) c = { ...c, kind: 'still', dur: 750 };
    if (c.kind === 'still') return { ...c, from, slow: 1, end: from, view: () => ({ pose: from }) };
    if (c.kind === 'fade') {
      const to = Law.rest(frames[1]);
      return { ...c, from, slow: 1, end: to, view: (e) => ({ pose: to, fading: { from, alpha: 1 - e } }) };
    }
    // a glide is made to happen by whoever does it (actor, the world player): gm-agency.js; a try
    // stopped where it is is the other's doing, so its squeeze is the one who tried it
    // (a finish, or a try at one, goes for what it works on: the arm, the neck, a leg)
    const aim = c.kind === 'apply' && c.how !== 'regrip' ? window.GMAgency.aimOf(m.name) : null;
    const mv = c.kind === 'move' ? Law.route(frames, c.pace, { from })
      : c.kind === 'apply' ? Law.route(frames, null, { from, glide: true, actor: c.how === 'meet' ? 1 - actor : actor, apply: aim ? `${c.how}:${aim}` : c.how })
        : glideRoute(m, frames, from, actor);
    const clock = c.ratio < 1 ? window.PlanPlayer.clock(mv, c.ratio) : null;
    const looks = frames.look ? { keys: frames.look.map((l) => Float32Array.of(l[0], l[1])), pace: c.pace, clock } : null;
    const end = mv.last();
    if (frames.look) end.look = frames.look[frames.look.length - 1].slice();
    // Only the final phrase has a composed view. The lead-in keeps following the
    // bodies, and live playback and the film share the same elapsed-time turn.
    let motion = clock ? { last: () => end, sample: e => mv.sample(clock(e)) } : mv;
    if (frames.viewYaw != null || frames.lapel) {
      end.viewYaw = frames.viewYaw;
      end.lapel = frames.lapel;
      motion = {
        last: () => end,
        sample(e) {
          const u = clock ? clock(e) : e;
          const p = mv.sample(u);
          const left = (1 - e) * c.dur;
          const t = 1 - left / Math.min(c.dur, 2800);
          if (t <= 0) return p;
          const pose = Object.assign(p.slice(), { viewYaw: end.viewYaw, viewMix: t * t * (3 - 2 * t) });
          // Gather the cloth only as the hand meets the flap, not during the entry.
          const gripLeft = clock ? (1 - u) * (c.dur - c.beat) / c.ratio : left;
          if (end.lapel && gripLeft < 850) {
            const grip = Math.min(1, (850 - gripLeft) / 300);
            pose.lapel = { ...end.lapel, w: grip * grip * (3 - 2 * grip) };
          }
          return pose;
        },
      };
    }
    const look = lookPlan(looks, from);
    return {
      ...c,
      from,
      slow: mv.how === 'over' || mv.how === 'room' ? 1.35 : 1,
      end,
      motion,
      looks,
      view(e) {
        const pose = motion.sample(e);
        const l = lookAt(look, e);
        if (l) pose.look = l;
        return { pose };
      },
    };
  }

  // how far ahead the laws let the one doing a glide be, per move and player once found (GMLaw.route
  // .lead): played again - live, in a film, from a branch - it goes straight to that
  const leads = new Map();
  function glideRoute(m, frames, from, actor) {
    const key = m.id && actor !== null ? `${m.id}|${actor}` : null;
    const known = key ? leads.get(key) : undefined;
    const mv = Law.route(frames, null, known === undefined ? { from, glide: true, actor }
      : known === null ? { from, glide: true } : { from, glide: true, actor, gentler: known, trust: true });
    if (key && known === undefined && mv.lead !== undefined) leads.set(key, mv.lead ? window.GMAgency.PACES.indexOf(mv.lead) : null);
    return mv;
  }

  // the moves just played, by the step each reached: a film of the plan takes them as they are (the
  // same chain, from the same poses) instead of working them out again
  const madeBy = new WeakMap();
  let lastClip = null;
  /** the step just reached: the pose the move left on screen, and the move as it was played */
  function reached(end) {
    settled.set(P.current(plan), end);
    madeBy.set(P.current(plan), lastClip);
  }

  /** a move played from what is on screen (clipOf, or made: as its hover already worked it out); a finish without moving pushes the camera in. Resolves with the pose it ends on */
  async function playGlideOrFrames(m, frames, finish, actor = null, made = null) {
    const c = made || clipOf(m, frames, finish, shown, actor);
    lastClip = c;
    if (!reduce && (c.kind === 'still' || c.how === 'tap')) cam.zoom *= 1.12;
    if (c.kind === 'still') {
      await new Promise((r) => setTimeout(r, reduce ? 0 : c.dur));
      return c.end;
    }
    if (c.kind === 'fade') {
      await play([shown, c.end], c.dur, true);
      return c.end;
    }
    await play(c.motion, c.dur * c.slow, false, c.ease || c.linear, c.looks);
    return c.end;
  }

  // ---------------------------------------------------------------- the sequence played from start to finish
  let filmIn = null; // { from, t0, dur }: the film fading in from what was on screen
  const player = window.PlanPlayer.create({
    bar: $('[data-player]'),
    reduce,
    onStep: (i, moving) => filmStep(i, moving),
    // from the last position back to the first: a cross-fade, not a cut
    onLoop: () => (filmIn = reduce ? null : { from: shown, t0: performance.now(), dur: 450 }),
    onClose: () => endFilm(),
  });

  /**
   * The plan as a film (reproduzir.js): each move worked out (clipOf) from where the previous one ends,
   * or taken as it was just played live when it starts right there; a defended or countered step plays
   * as that outcome. In a film the moves run on into each other, so none gets its settling beat, and
   * each keeps its own pace (no detour stretch), so the timeline is known before they are worked out.
   */
  function filmOf(p) {
    const steps = p.steps;
    const moves = steps.map((s, i) => {
      if (!i) return null;
      const m = P.byId[s.move];
      // who makes it happen: whoever did it, or for a defended / countered try the other one
      const mv = s.alt === undefined
        ? { m, frames: P.playFrames(m, steps[i - 1]), finish: !!s.end, actor: s.by }
        : { m: { glide: 1, name: m.name }, frames: P.altFrames(m, s.alt, steps[i - 1]), finish: false, actor: 1 - s.by };
      return { ...mv, time: timing(mv.m, mv.frames, mv.finish) };
    });
    const played = (i, from) => {
      const c = madeBy.get(steps[i]);
      return c && c.from && poseGap(c.from, from) < 0.004 ? c : null;
    };
    const build = (i, from) => played(i, from) || clipOf(moves[i].m, moves[i].frames, moves[i].finish, from, moves[i].actor);
    build.ready = (i, from) => !!played(i, from);
    return {
      n: steps.length,
      start: restOf(steps[0]),
      durations: moves.slice(1).map((mv) => mv.time.dur - mv.time.beat),
      kinds: moves.slice(1).map((mv) => mv.time.kind),
      build,
      labels: steps.map((s, i) => ({
        pos: G.positions[s.node].name,
        move: i ? `${s.by === p.you ? 'Tu' : 'Ele'} · ${P.byId[s.move].name}` : '',
      })),
    };
  }

  /** fade: from what is on screen into the first position (a sequence just loaded starts right there) */
  async function startFilm({ fade = true, returnToPlan = false } = {}) {
    if (busy || player.active || plan.steps.length < 2) return;
    peek(null);
    busy = true;
    await revealStage();
    document.body.classList.add('is-film');
    optsEl.querySelectorAll('.opt').forEach((c) => c.classList.add('is-leaving'));
    linksEl.classList.add('is-moving');
    const film = filmOf(plan);
    if (!fade) {
      shown = film.start;
      R.aim(cam, shown, { snap: true });
    }
    filmIn = fade && shown && !reduce ? { from: shown, t0: performance.now(), dur: 450 } : null;
    player.open(film, { returnToPlan });
  }

  /** a step of the film on screen: its caption (the move while it plays), and lit in the plan strip */
  function filmStep(i, moving) {
    const s = plan.steps[i];
    if (moving && s.move) {
      const m = P.byId[s.move];
      const note = s.alt === undefined ? '' : m.alt[s.alt].kind === 'counter' ? ' (contra-atacada)' : ATTACKS.has(m.kind) ? ' (defendida)' : ' (bloqueada)';
      renderCaption({ m, mine: s.by === plan.you, note, to: G.positions[s.node].name });
    } else {
      renderCaption(null, { at: i, film: true });
    }
    seqEl.querySelectorAll('.seq__step').forEach((b) => b.classList.toggle('is-on', Number(b.dataset.step) === i));
    const on = seqEl.querySelector(`.seq__step[data-step="${i}"]`);
    // Follow chapters horizontally without pulling a short phone up to
    // the strip and pushing the figures back below the viewport.
    if (on) {
      const card = on.getBoundingClientRect(), strip = seqEl.getBoundingClientRect();
      const delta = Math.min(0, card.left - strip.left - 14) || Math.max(0, card.right - strip.right + 14);
      if (delta || !i) seqEl.scrollTo({ left: i ? seqEl.scrollLeft + delta : 0, behavior: reduce ? 'auto' : 'smooth' });
    }
  }

  /** back to planning where the plan ends, the figures fading there from wherever the film was */
  function endFilm() {
    document.body.classList.remove('is-film');
    filmIn = null;
    busy = false;
    const from = shown;
    const to = restOf(P.current(plan));
    shown = to;
    if (from && from !== to && !reduce) play([from, to], 450, true);
    renderCaption();
    renderSeq();
    renderOptions();
  }

  /** show another outcome of the last technique: he defends (falha) or counters, or back to the success */
  async function branch(which) {
    const step = P.current(plan);
    const m = step.move ? P.byId[step.move] : null;
    if (busy || !m || !m.alt) return;
    busy = true;
    await revealStage();
    const by = step.by; // who tried it: he makes it work; a defence or a counter is the other's doing
    P.rewind(plan, plan.steps.length - 2);
    const prev = P.current(plan);
    let end;
    if (which === 'ok') {
      end = await playGlideOrFrames(m, P.playFrames(m, prev), !!m.fin, by);
      P.advance(plan, m);
    } else {
      end = await playGlideOrFrames({ glide: 1, name: m.name }, P.altFrames(m, which, prev), false, 1 - by);
      P.advanceAlt(plan, m, which);
    }
    reached(end);
    shown = end;
    renderCaption();
    renderSeq();
    renderOptions();
    busy = false;
  }

  function jumpTo(index) {
    if (busy || index === plan.steps.length - 1) return;
    P.rewind(plan, index);
    shown = restOf(P.current(plan));
    renderCaption();
    renderSeq();
    renderOptions();
  }


  // ---------------------------------------------------------------- start + saved sheets
  const startSheet = $('[data-start]');
  const savedSheet = $('[data-saved-sheet]');

  function openStart() {
    window.PlanStart.open(startSheet, plan, (next, simulate) => {
      if (!simulate) return begin(next);
      plan = next;
      cam.yaw = cam.zoom = null;
      renderSeq();
      startFilm({ fade: false, returnToPlan: true });
    }, KINDS);
  }

  function openSaved() {
    const list = P.saved();
    savedSheet.innerHTML = `
      <div class="sheet__card">
        <h2>Sequências guardadas</h2>
        ${
          list.length
            ? `<ul class="saved">${list
                .map(
                  (s, i) => `<li><button class="saved__load" data-load="${i}"><b>${esc(s.name)}</b><small>${esc(G.positions[s.start].name)} · ${s.moves.length} passos · ${new Date(s.at).toLocaleDateString('pt-PT')}</small></button>${
                    s.moves.length ? `<button class="btn media saved__play" data-watch="${i}" title="Ver do início ao fim" aria-label="Ver «${esc(s.name)}» do início ao fim"><svg class="play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.6 5.2c-.8-.5-1.8.1-1.8 1v11.6c0 .9 1 1.5 1.8 1l9.4-5.8c.7-.5.7-1.5 0-2z"/></svg></button>` : ''
                  }<button class="btn" data-del="${i}" title="Apagar">✕</button></li>`,
                )
                .join('')}</ul>`
            : '<p>Ainda não guardaste nenhuma. Planeia uma sequência e carrega em Guardar.</p>'
        }
        <div class="sheet__actions"><button class="btn" data-close>Fechar</button></div>
      </div>`;
    savedSheet.hidden = false;
    savedSheet.onclick = (e) => {
      const l = e.target.closest('[data-load]');
      if (l) {
        savedSheet.hidden = true;
        begin(P.load(list[Number(l.dataset.load)]));
      }
      const w = e.target.closest('[data-watch]');
      if (w) {
        savedSheet.hidden = true;
        begin(P.load(list[Number(w.dataset.watch)]));
        startFilm({ fade: false });
      }
      const d = e.target.closest('[data-del]');
      if (d) {
        P.remove(Number(d.dataset.del));
        openSaved();
      }
      if (e.target.closest('[data-close]') || e.target === savedSheet) savedSheet.hidden = true;
    };
  }

  function begin(p) {
    plan = p;
    shown = restOf(P.current(plan));
    cam.yaw = null;
    cam.zoom = null;
    R.aim(cam, shown, { snap: true });
    renderCaption();
    renderSeq();
    renderOptions();
  }

  // ---------------------------------------------------------------- wiring
  optsEl.addEventListener('click', (e) => {
    if (busy) return;
    if (e.target.closest('[data-quero]')) {
      window.PlanRoutes.openSheet($('[data-quero-sheet]'), { plan, kinds: KINDS, onFollow: follow });
      return;
    }
    const more = e.target.closest('[data-more]');
    if (more) {
      const mine = more.dataset.more === 'mine';
      const list = current.filter((o) => o.mine === mine);
      window.PlanOpts.openSheet($('[data-all-sheet]'), {
        title: `${mine ? 'Tu podes' : 'Ele pode'} · ${list.length} opções`,
        list,
        kinds: KINDS,
        positions: G.positions,
        onPick: (o) => choose(current.indexOf(o)),
      });
      return;
    }
    const c = e.target.closest('.opt[data-i]');
    if (c) choose(Number(c.dataset.i));
  });
  caption.addEventListener('click', (e) => {
    if (e.target.closest('[data-setup]')) {
      begin(window.PlanStart.setup(plan.start, plan.you));
      return;
    }
    const b = e.target.closest('[data-alt]');
    if (b) branch(b.dataset.alt === 'ok' ? 'ok' : Number(b.dataset.alt));
  });
  let hovered = null;
  optsEl.addEventListener('mouseover', (e) => {
    const c = e.target.closest('.opt');
    if (c === hovered) return;
    hovered = c;
    linksEl.querySelectorAll('.link').forEach((l) => l.classList.toggle('is-hover', !!c && l.dataset.i === c.dataset.i));
    peek(c && !c.classList.contains('is-leaving') ? current[Number(c.dataset.i)] : null);
  });
  optsEl.addEventListener('mouseleave', () => {
    hovered = null;
    linksEl.querySelectorAll('.link').forEach((l) => l.classList.remove('is-hover'));
    peek(null);
  });
  playBtn.addEventListener('click', () => startFilm());
  seqEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]');
    if (!b) return;
    // while the sequence plays the strip is its chapters: a step is a moment to go to, not a branch
    if (player.active) player.seekStep(Number(b.dataset.step));
    else jumpTo(Number(b.dataset.step));
  });
  // space starts the sequence from the board (while it plays, reproduzir.js has the keyboard)
  document.addEventListener('keydown', (e) => {
    if (e.key !== ' ' || player.active || busy || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest('input, textarea, select, button, a, [contenteditable], [data-live]') || document.querySelector('.sheet:not([hidden])')) return;
    if (plan.steps.length < 2) return;
    e.preventDefault();
    startFilm();
  });
  document.querySelector('.top__actions').addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    // anything up here first ends the film (back to planning), then does what it says
    if (act && player.active) player.close();
    if (!act || busy) return;
    if (act === 'undo' && plan.steps.length > 1) jumpTo(plan.steps.length - 2);
    if (act === 'restart') openStart();
    if (act === 'saved') openSaved();
    if (act === 'save') {
      if (plan.steps.length < 2) return;
      const def = `${G.positions[plan.start].name} → ${G.positions[P.current(plan).node].name}`;
      const name = window.prompt('Nome da sequência:', def);
      if (name) P.save(plan, name.trim() || def);
    }
  });
  window.addEventListener('resize', () => {
    sizeLive();
    if (plan) layout();
  });

  $('[data-legend]').innerHTML =
    Object.values(KINDS)
      .map((k) => `<span><i style="background:${k.color}"></i>${k.label}</span>`)
      .join('') + `<span class="legend__credit">${esc(G.credit)}</span>`;

  sizeLive();
  begin(P.create('guarda-fechada', false));
  requestAnimationFrame(frame);
  openStart();
})();
