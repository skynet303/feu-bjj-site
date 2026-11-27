/*
 * Session player: looping GIF stage, ring timer, drill info, up-next card,
 * clickable timeline strip, transport controls and ready / complete overlays.
 * All timing comes from BJJ.Engine; sound + voice come from BJJ.cues; all text from BJJ.t.
 */
window.BJJ = window.BJJ || {};

window.BJJ.playerView = (() => {
  const B = window.BJJ;
  const { dom, util, store, mediaLib, timeline, audio, voice, wakeLock, settingsUI, plan, categories } = B;
  const { icon, $, $$ } = dom;
  const { esc, clock } = util;
  const t = (k, p) => B.t(k, p);

  const RING_R = 54;
  const RING_C = 2 * Math.PI * RING_R;
  const RESUME_EVERY_SEC = 5;
  const phaseLabel = (type) => t(`phase.${type}`);

  /** Round brand patch (the logo on gi-white) used on dark player surfaces. */
  function patch(cls = '') {
    const brand = B.brand || {};
    return brand.logo ? `<span class="patch ${cls}"><img src="${brand.logo}" alt="${esc(brand.name)}"></span>` : '';
  }

  function template(session, tl) {
    const first = tl.exercises[0];
    return `
      <section class="player" data-phase="prep">
        <div class="player__glow" aria-hidden="true"></div>

        <header class="ptop">
          <button class="btn-icon" data-act="exit" title="${t('player.back')}" aria-label="${t('player.back')}">${icon('back')}</button>
          ${patch('patch--sm')}
          <div class="ptop__title">
            <span class="eyebrow">${t('player.sessionOf', { id: session.id, n: plan.sessions.length })}</span>
            <strong>${esc(session.title)}</strong>
          </div>
          <div class="ptop__stats">
            <div class="stat"><span>${t('player.elapsed')}</span><b data-el="elapsed">0:00</b></div>
            <div class="stat stat--main"><span>${t('player.remaining')}</span><b data-el="remaining">${clock(tl.sessionTotal)}</b></div>
          </div>
        </header>

        <div class="strip" data-el="strip"></div>

        <main class="pmain">
          <div class="stage" data-el="stage">
            <div class="stage__bg" data-el="bg"></div>
            <img class="stage__gif" data-el="gif" alt="">
            <div class="stage__badges">
              <span class="badge badge--phase" data-el="phase">${phaseLabel('prep')}</span>
              <span class="badge" data-el="round"></span>
              <span class="badge" data-el="pos" hidden></span>
            </div>
            <span class="badge badge--angle" data-el="angle" hidden></span>
            <div class="stage__caption" data-el="caption" hidden>
              <span data-el="captionLabel">${t('player.firstUp')}</span>
              <strong data-el="captionName">${esc(first.name)}</strong>
            </div>
            <button class="stage__paused" data-act="toggle" tabindex="-1">${icon('play')}<span>${t('player.paused')}</span></button>
          </div>

          <aside class="panel">
            <div class="timer">
              <svg viewBox="-14 -14 148 148" class="timer__svg" aria-hidden="true">
                <defs>
                  <filter id="ringGlow" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="3.5"/></filter>
                </defs>
                <circle class="timer__track" cx="60" cy="60" r="${RING_R}"/>
                <circle class="timer__glow" data-el="ringGlow" cx="60" cy="60" r="${RING_R}" filter="url(#ringGlow)"
                        stroke-dasharray="${RING_C.toFixed(2)}" stroke-dashoffset="0"/>
                <circle class="timer__bar" data-el="ring" cx="60" cy="60" r="${RING_R}"
                        stroke-dasharray="${RING_C.toFixed(2)}" stroke-dashoffset="0"/>
              </svg>
              <div class="timer__center">
                <b class="timer__digits" data-el="digits">0:00</b>
                <span class="timer__label" data-el="tlabel">${phaseLabel('prep')}</span>
              </div>
            </div>

            <div class="info" data-el="info">
              <span class="info__cat" data-el="cat"></span>
              <h1 class="info__name" data-el="name"></h1>
              <span class="info__en" data-el="en" hidden></span>
              <ul class="cues" data-el="cues"></ul>
              <p class="info__text" data-el="text"></p>
            </div>

            <div class="upnext" data-el="upnext">
              <div class="upnext__thumb" data-el="nextThumb"></div>
              <div class="upnext__txt">
                <span class="eyebrow" data-el="nextLabel">${t('upnext.next')}</span>
                <strong data-el="nextName"></strong>
              </div>
              <span class="upnext__in" data-el="nextIn"></span>
            </div>
          </aside>
        </main>

        <footer class="controls">
          <div class="controls__side">
            <button class="btn-icon" data-act="restart" title="${t('ctl.restart')}" aria-label="${t('ctl.restart')}">${icon('restart')}</button>
          </div>
          <div class="controls__main">
            <button class="btn-icon btn-icon--lg" data-act="prev" title="${t('ctl.prev')}" aria-label="${t('ctl.prev')}">${icon('prev')}</button>
            <button class="playbtn" data-act="toggle" data-el="playBtn" title="${t('ctl.toggle')}" aria-label="${t('ctl.play')}">${icon('play')}</button>
            <button class="btn-icon btn-icon--lg" data-act="next" title="${t('ctl.next')}" aria-label="${t('ctl.next')}">${icon('next')}</button>
          </div>
          <div class="controls__side controls__side--right">
            <button class="btn-icon" data-act="sound" data-el="soundBtn" title="${t('ctl.sound')}" aria-label="${t('ctl.sound')}"></button>
            <button class="btn-icon" data-act="voice" data-el="voiceBtn" title="${t('ctl.voice')}" aria-label="${t('ctl.voice')}"></button>
            <button class="btn-icon" data-act="fullscreen" data-el="fsBtn" title="${t('ctl.fullscreen')}" aria-label="${t('ctl.fullscreen')}">${icon('expand')}</button>
          </div>
        </footer>

        <div class="overlay" data-el="ready"></div>
        <div class="overlay overlay--done" data-el="done" hidden></div>
      </section>`;
  }

  function stripHTML(tl) {
    const segs = tl.segments
      .map((s) => {
        const title =
          s.type === 'work'
            ? t('strip.work', { round: s.round, n: s.index + 1, name: s.exercise.name })
            : s.type === 'rest'
              ? t('strip.rest', { n: s.round })
              : t('strip.prep');
        return `<button class="sg sg--${s.type}" style="flex-grow:${s.dur}" data-i="${s.i}" title="${esc(title)}" aria-label="${esc(title)}"><i><b></b></i></button>`;
      })
      .join('');

    const labels = [];
    tl.segments.forEach((s) => {
      const last = labels[labels.length - 1];
      const key = s.type === 'work' ? `r${s.round}` : `${s.type}${s.i}`;
      if (last && last.key === key) last.dur += s.dur;
      else labels.push({ key, dur: s.dur, text: s.type === 'work' ? t('strip.round', { n: s.round, label: s.roundLabel }) : '' });
    });
    const labelRow = labels.map((l) => `<span style="flex-grow:${l.dur}">${esc(l.text)}</span>`).join('');
    return `<div class="strip__segs">${segs}</div><div class="strip__labels">${labelRow}</div>`;
  }

  function mount(root, { sessionId, autostart = false, resume = false, onExit, onStartSession }) {
    const session = B.sessionById[String(sessionId)];
    if (!session) {
      onExit && onExit();
      return () => {};
    }

    const tl = timeline.build(session, { leadInSec: store.settings.leadIn });
    const speed = Number(new URLSearchParams(location.search).get('speed')) || 1;
    const engine = new B.Engine(tl, { speed });
    const detachCues = B.cues.attach(engine);

    root.innerHTML = template(session, tl);
    const view = $('.player', root);
    const el = {};
    $$('[data-el]', view).forEach((n) => (el[n.dataset.el] = n));
    el.strip.innerHTML = stripHTML(tl);
    const stripSegs = $$('.sg', el.strip);

    mediaLib.preloadExercises(tl.exercises);

    let started = false;
    let currentClip = null;
    let currentEx = null;
    let clipIdx = 0;
    let lastDigits = '';
    let lastRemaining = '';
    let lastElapsed = '';
    let lastSavedAt = -Infinity;
    let currentFill = null;
    // Seconds actually trained (played, not skipped) - only full trainings move the digital belt.
    let trainedSec = 0;
    let lastTickElapsed = null;

    // ------------------------------------------------------------------ helpers
    function updateMedia() {
      if (!currentClip) return;
      const paused = started && !engine.playing && !engine.finished;
      mediaLib.setImg(
        el.gif,
        paused ? currentClip.still : currentClip.gif,
        paused ? currentClip.remoteStill : currentClip.remoteGif,
      );
    }

    /** Show clip `idx` of `ex` on the stage, sized to that clip's real picture area. */
    function showClip(ex, idx, isWork) {
      currentEx = ex;
      clipIdx = idx;
      currentClip = mediaLib.clipFor(ex, idx);
      el.gif.style.aspectRatio = String(currentClip.ar);
      el.bg.style.backgroundImage = `url('${currentClip.still}')`;
      updateMedia();
      replay(el.stage, 'is-swap');
      const n = ex.clips.length;
      el.angle.hidden = !(isWork && n > 1);
      if (!el.angle.hidden) el.angle.innerHTML = `${icon('angles')} ${t('player.angle', { n: idx + 1, total: n })}`;
    }

    function replay(node, cls = 'is-enter') {
      node.classList.remove(cls);
      void node.offsetWidth;
      node.classList.add(cls);
    }

    function setInfo({ cat, catColor, name, en, cues, text }) {
      el.cat.innerHTML = cat ? `<i style="--c:${catColor}"></i>${esc(cat)}` : '';
      el.name.textContent = name;
      el.en.hidden = !en;
      el.en.textContent = en || '';
      el.cues.innerHTML = cues.map((c) => `<li>${esc(c)}</li>`).join('');
      el.text.textContent = text;
      replay(el.info);
    }

    function setUpNext(seg) {
      const after = tl.segments[seg.i + 1];
      el.upnext.classList.remove('is-rest', 'is-finish');
      if (!after) {
        el.nextLabel.textContent = t('upnext.last');
        el.nextName.textContent = t('upnext.finish');
        el.nextThumb.innerHTML = icon('trophy');
        el.upnext.classList.add('is-finish');
      } else if (after.type === 'rest') {
        el.nextLabel.textContent = t('upnext.then');
        el.nextName.textContent = t('upnext.rest', { time: clock(after.dur) });
        el.nextThumb.innerHTML = icon('wind');
        el.upnext.classList.add('is-rest');
      } else {
        const clip = mediaLib.clipFor(after.exercise, 0);
        el.nextLabel.textContent =
          after.round !== seg.round || seg.type !== 'work' ? t('upnext.roundNext', { n: after.round }) : t('upnext.next');
        el.nextName.textContent = after.exercise.name;
        el.nextThumb.innerHTML = `<img src="${clip.still}" alt="">`;
      }
    }

    function saveResume(seg, force = false) {
      if (!started || engine.finished || seg.type === 'prep') return;
      const now = engine.sessionElapsed;
      if (!force && now - lastSavedAt < RESUME_EVERY_SEC) return;
      lastSavedAt = now;
      store.setResume({
        sessionId: session.id,
        index: timeline.structuralIndex(tl, seg),
        elapsed: Math.max(0, seg.start - tl.leadIn),
        trained: Math.round(trainedSec),
      });
    }

    function syncToggles() {
      const s = store.settings;
      el.soundBtn.innerHTML = icon(s.sound ? 'volume' : 'mute');
      el.soundBtn.classList.toggle('is-off', !s.sound);
      el.voiceBtn.innerHTML = icon(s.voice ? 'voice' : 'voiceOff');
      el.voiceBtn.classList.toggle('is-off', !s.voice);
      el.voiceBtn.hidden = !voice.supported;
    }

    function syncFullscreen() {
      const fs = !!(document.fullscreenElement || document.webkitFullscreenElement);
      el.fsBtn.innerHTML = icon(fs ? 'shrink' : 'expand');
    }

    function toggleFullscreen() {
      const d = document;
      if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
      else {
        const r = d.documentElement;
        (r.requestFullscreen || r.webkitRequestFullscreen)?.call(r);
      }
    }

    // ------------------------------------------------------------------ engine -> UI
    engine.on('segment', ({ seg }) => {
      view.dataset.phase = seg.type;
      const focus = seg.type === 'work' ? seg : seg.nextWork;
      const ex = focus && focus.exercise;

      if (ex) showClip(ex, 0, seg.type === 'work');

      el.phase.textContent = phaseLabel(seg.type);
      el.tlabel.textContent = seg.type === 'work' ? t('player.drillOf', { n: seg.index + 1, total: seg.roundSize }) : phaseLabel(seg.type);
      el.round.textContent =
        seg.type === 'rest'
          ? t('player.roundDone', { n: seg.round })
          : t('player.round', { n: seg.round, total: tl.rounds, label: (focus || seg).roundLabel || '' });
      el.pos.hidden = seg.type !== 'work';
      if (seg.type === 'work') el.pos.textContent = `${seg.index + 1}/${seg.roundSize}`;

      el.caption.hidden = seg.type === 'work';
      if (seg.type !== 'work' && ex) {
        el.captionLabel.textContent =
          seg.type === 'prep' ? t('player.firstUp') : t('player.roundStarts', { n: focus.round, label: focus.roundLabel });
        el.captionName.textContent = ex.name;
      }

      if (seg.type === 'work') {
        const cat = categories[ex.category];
        setInfo({
          cat: `${cat.label} · ${ex.source.join(' + ')}`,
          catColor: cat.color,
          name: ex.name,
          en: ex.nameEn && ex.nameEn !== ex.name ? ex.nameEn : '',
          cues: ex.cues,
          text: ex.text,
        });
      } else if (seg.type === 'rest') {
        const next = tl.roundInfo[seg.nextWork.round - 1];
        const names = next.exercises.map((e) => e.name);
        setInfo({
          cat: t('player.recover'),
          catColor: 'var(--rest)',
          name: t('player.restName'),
          cues: t('player.restCues'),
          text: t('player.restText', {
            n: seg.round,
            total: tl.rounds,
            next: seg.nextWork.round,
            label: next.label,
            names: names.slice(0, 4).join(', '),
            more: Math.max(0, names.length - 4),
          }),
        });
      } else {
        setInfo({
          cat: t('player.prepCat', { n: tl.uniqueCount, rounds: tl.rounds, time: clock(tl.sessionTotal) }),
          catColor: 'var(--prep)',
          name: t('player.prepName'),
          cues: t('player.prepCues'),
          text: t('player.prepText', { subtitle: session.subtitle, name: seg.nextWork.exercise.name }),
        });
      }

      setUpNext(seg);

      stripSegs.forEach((node, i) => {
        node.classList.toggle('is-done', i < seg.i);
        node.classList.toggle('is-current', i === seg.i);
        $('b', node).style.transform = i < seg.i ? 'scaleX(1)' : 'scaleX(0)';
      });
      currentFill = $('b', stripSegs[seg.i]);

      saveResume(seg, true);
    });

    engine.on('tick', ({ seg, remaining, progress, sessionElapsed }) => {
      // Count real playback only: jumps (seek / skip) produce big deltas and are ignored.
      if (engine.playing && seg.type !== 'prep' && lastTickElapsed !== null) {
        const d = sessionElapsed - lastTickElapsed;
        if (d > 0 && d < 1.5 * speed) trainedSec += d;
      }
      lastTickElapsed = engine.playing ? sessionElapsed : null;
      const digits = clock(remaining);
      if (digits !== lastDigits) {
        lastDigits = digits;
        el.digits.textContent = digits;
        el.nextIn.textContent = seg.i < tl.segments.length - 1 ? t('upnext.in', { time: digits }) : '';
      }
      // Drills with several takes switch angle evenly through the interval.
      if (seg.type === 'work' && currentEx && currentEx.clips.length > 1) {
        const want = Math.min(currentEx.clips.length - 1, Math.floor(Math.max(0, progress) * currentEx.clips.length));
        if (want !== clipIdx) showClip(currentEx, want, true);
      }
      const offset = (RING_C * Math.min(1, progress)).toFixed(2);
      el.ring.style.strokeDashoffset = offset;
      el.ringGlow.style.strokeDashoffset = offset;
      if (currentFill) currentFill.style.transform = `scaleX(${Math.min(1, progress).toFixed(4)})`;
      view.classList.toggle('is-final', engine.playing && remaining <= 3 && remaining > 0);

      const rem = clock(tl.sessionTotal - sessionElapsed);
      if (rem !== lastRemaining) el.remaining.textContent = lastRemaining = rem;
      const ela = clock(Math.floor(sessionElapsed));
      if (ela !== lastElapsed) el.elapsed.textContent = lastElapsed = ela;
    });

    engine.on('second', ({ seg, playing }) => playing && saveResume(seg));

    engine.on('state', ({ playing, finished }) => {
      el.playBtn.innerHTML = icon(playing ? 'pause' : 'play');
      el.playBtn.setAttribute('aria-label', playing ? t('ctl.pause') : t('ctl.play'));
      view.classList.toggle('is-paused', started && !playing && !finished);
      view.classList.toggle('is-playing', playing);
      updateMedia();
      if (playing && store.settings.wakeLock) wakeLock.acquire();
      else wakeLock.release();
      if (!playing && engine.segment) saveResume(engine.segment, true);
    });

    engine.on('complete', () => {
      const belt = B.beltSystem;
      const before = belt.summary(store.history()).rank;
      const counted = belt.counts(trainedSec);
      store.markComplete(session.id, { trained: trainedSec, counted });
      store.clearResume(session.id);
      const after = belt.summary(store.history()).rank;
      const change = belt.compare(before, after);
      view.dataset.phase = 'done';
      showDone({ counted, before, after, change });
      voice.say(counted ? t('say.complete') : t('say.completeSkipped'));
      if (change.promoted) voice.say(t('say.promoted', { belt: B.beltView.nameOf(after.id) }), { interrupt: false });
      else if (change.stripe || change.degree) voice.say(t('say.stripe'), { interrupt: false });
      if (counted) B.confetti.burst(change.promoted ? { count: 320, duration: 4200 } : {});
    });

    // ------------------------------------------------------------------ overlays
    function showReady() {
      const r = store.getResume(session.id);
      el.ready.innerHTML = `
        <div class="ocard">
          ${patch('patch--lg')}
          <span class="eyebrow">${t('player.sessionOf', { id: session.id, n: plan.sessions.length })}</span>
          <h2>${esc(session.title)}</h2>
          <p>${esc(session.subtitle)}</p>
          <div class="ocard__meta">
            <span>${icon('clock')} ${clock(tl.sessionTotal)}</span>
            <span>${icon('layers')} ${t('ready.drills', { n: tl.uniqueCount })}</span>
            <span>${icon('repeat')} ${t('ready.rounds', { n: tl.rounds })}</span>
          </div>
          <ol class="ocard__rounds">
            ${tl.roundInfo.map((rd, k) => `<li><b>${t('ready.round', { n: k + 1 })}</b><span>${esc(rd.label)}</span><em>${t('ready.roundDrills', { n: rd.exercises.length })}</em></li>`).join('')}
          </ol>
          <div class="ocard__actions">
            ${r ? `<button class="btn btn--accent-ghost btn--lg" data-act="resume">${icon('repeat')} ${t('ready.resume', { time: clock(r.elapsed) })}</button>` : ''}
            <button class="btn btn--primary btn--lg" data-act="start">${icon('play')} ${r ? t('ready.startOver') : t('ready.start')}</button>
          </div>
          <p class="ocard__hint">${t('ready.hint')}</p>
        </div>`;
      el.ready.hidden = false;
    }

    function showDone({ counted, after, change }) {
      const BV = B.beltView;
      const count = store.completions(session.id).length;
      const nextSession = plan.sessions.find((s) => s.id === session.id + 1) || plan.sessions[0];
      const belt = after;
      const name = BV.nameOf(belt.id);
      let line;
      if (!counted) {
        line = t('done.notCounted', { min: Math.round(trainedSec / 60), need: Math.round(B.beltSystem.needSec() / 60) });
      } else if (change.promoted) {
        line = t('done.promoText', { belt: name });
      } else if (change.degree) {
        line = t('done.degreeText', { headline: BV.headline(belt) });
      } else if (change.stripe) {
        line = t('done.stripeText', { headline: BV.headline(belt) });
      } else {
        line = BV.next(belt);
      }
      el.done.innerHTML = `
        <div class="ocard ocard--done ${change.promoted ? 'is-promo' : ''}">
          ${patch('patch--lg') || `<div class="ocard__trophy">${icon('trophy')}</div>`}
          <span class="eyebrow">${t('done.eyebrow', { id: session.id, count })}</span>
          <h2>${change.promoted ? t('done.promoted', { belt: name }) : counted ? t('done.title') : t('done.titleSkipped')}</h2>
          <div class="ocard__stats">
            <div><b>${clock(trainedSec)}</b><span>${t('done.trained')}</span></div>
            <div><b>${tl.workCount}</b><span>${t('done.intervals')}</span></div>
            <div><b>${tl.uniqueCount}</b><span>${t('done.drills')}</span></div>
          </div>
          <div class="ocard__belt ${counted ? '' : 'is-muted'}">
            <span class="ocard__beltname">${BV.headline(belt)}</span>
            ${dom.belt(belt, { fresh: change.stripe || change.degree, promo: change.promoted, label: BV.headline(belt) })}
            <span>${line}</span>
            ${counted && !change.promoted ? `<small>${BV.next(belt)}</small>` : ''}
          </div>
          <div class="ocard__actions">
            <button class="btn btn--ghost btn--lg" data-act="exit">${icon('back')} ${t('done.sessions')}</button>
            <button class="btn btn--ghost btn--lg" data-act="again">${icon('restart')} ${t('done.again')}</button>
            <button class="btn btn--primary btn--lg" data-act="nextSession" data-next="${nextSession.id}">${t('done.next', { id: nextSession.id })} ${icon('chevron')}</button>
          </div>
        </div>`;
      el.done.hidden = false;
    }

    function start({ fromResume = false } = {}) {
      audio.unlock();
      el.ready.hidden = true;
      el.done.hidden = true;
      started = true;
      const r = fromResume ? store.getResume(session.id) : null;
      if (!fromResume) store.clearResume(session.id);
      trainedSec = r && r.trained ? r.trained : 0;
      lastTickElapsed = null;
      engine.seek(r ? timeline.fromStructuralIndex(tl, r.index).start : 0);
      engine.play();
    }

    // ------------------------------------------------------------------ input
    function act(name) {
      switch (name) {
        case 'start':
          return start();
        case 'resume':
          return start({ fromResume: true });
        case 'toggle':
          if (!started) return start();
          audio.unlock();
          return engine.toggle();
        case 'next':
          if (!started) return;
          return engine.next();
        case 'prev':
          if (!started) return;
          return engine.prev();
        case 'restart':
          if (!started) return;
          return engine.restartSegment();
        case 'sound': {
          const on = settingsUI.toggle('sound');
          syncToggles();
          if (on) audio.play('click');
          return dom.toast(on ? t('toast.soundOn') : t('toast.soundOff'));
        }
        case 'voice': {
          const on = settingsUI.toggle('voice');
          syncToggles();
          return dom.toast(on ? t('toast.voiceOn') : t('toast.voiceOff'));
        }
        case 'fullscreen':
          return toggleFullscreen();
        case 'again':
          store.clearResume(session.id);
          return start();
        case 'nextSession': {
          const nxt = plan.sessions.find((s) => s.id === session.id + 1) || plan.sessions[0];
          return onStartSession && onStartSession(nxt.id);
        }
        case 'exit':
          if (engine.segment) saveResume(engine.segment, true);
          return onExit && onExit();
        default:
      }
    }

    view.addEventListener('click', (e) => {
      // Mouse/touch clicks shouldn't leave focus on a control, or Space would also "click" it.
      if (e.detail > 0 && document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
      const seg = e.target.closest('.sg');
      if (seg && started) {
        engine.jumpTo(Number(seg.dataset.i));
        return;
      }
      const b = e.target.closest('[data-act]');
      if (b) {
        act(b.dataset.act);
        return;
      }
      if (e.target.closest('.stage') && started && !engine.finished) act('toggle');
    });

    function onKey(e) {
      if (e.target.closest('input, textarea, select') || document.querySelector('.modal')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const map = {
        ' ': 'toggle', k: 'toggle', ArrowRight: 'next', l: 'next', ArrowLeft: 'prev', j: 'prev',
        r: 'restart', m: 'sound', v: 'voice', f: 'fullscreen',
      };
      const a = map[e.key] || map[e.key.toLowerCase?.()];
      if (!a) return;
      e.preventDefault();
      if (a === 'toggle' && !el.done.hidden) return;
      act(a);
    }

    const onFs = () => syncFullscreen();
    const onHide = () => engine.segment && saveResume(engine.segment, true);
    document.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFs);
    document.addEventListener('webkitfullscreenchange', onFs);
    window.addEventListener('pagehide', onHide);

    // ------------------------------------------------------------------ boot
    syncToggles();
    syncFullscreen();
    engine.update();
    if (autostart) start({ fromResume: resume });
    else showReady();

    return function destroy() {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFs);
      document.removeEventListener('webkitfullscreenchange', onFs);
      window.removeEventListener('pagehide', onHide);
      detachCues();
      engine.destroy();
      wakeLock.release();
      voice.cancel();
    };
  }

  return { mount };
})();
