/*
 * Coaching cues: maps engine events to sound effects + voice callouts.
 * Kept separate from the UI so the "coach" behaviour can be tuned in one place.
 * Every spoken line comes from the active locale (BJJ.t 'say.*').
 */
window.BJJ = window.BJJ || {};

window.BJJ.cues = (() => {
  const { audio, voice, util } = window.BJJ;
  const t = (k, p) => window.BJJ.t(k, p);

  function nameOf(seg) {
    return seg && seg.exercise ? util.spoken(seg.exercise) : '';
  }

  function attach(engine) {
    const tl = engine.tl;
    const lastWork = tl.segments.filter((s) => s.type === 'work').pop();

    const offSegment = engine.on('segment', ({ seg, playing }) => {
      if (!playing) return;
      if (seg.type === 'prep') {
        audio.play('ready');
        voice.say(t('say.prep', { name: nameOf(seg.nextWork) }));
      } else if (seg.type === 'rest') {
        audio.play('rest');
        voice.say(t('say.rest', { n: seg.round, sec: seg.dur }));
      } else if (seg.type === 'work') {
        const firstOfRound = seg.index === 0;
        audio.play(firstOfRound ? 'round' : 'go');
        const name = nameOf(seg);
        const label = seg.roundLabel && !/^Round \d+$/.test(seg.roundLabel) ? seg.roundLabel : '';
        if (seg === lastWork) voice.say(t('say.last', { name }));
        else if (firstOfRound) voice.say(t('say.round', { n: seg.round, total: tl.rounds, label, name }));
        else voice.say(name);
      }
    });

    const offSecond = engine.on('second', ({ seg, remaining, playing, continuous }) => {
      if (!playing || !continuous) return;

      if (remaining >= 1 && remaining <= 3) audio.play('tick');

      if (seg.type === 'work' && remaining === 10) {
        const nxt = tl.segments[seg.i + 1];
        if (!nxt) voice.say(t('say.tenFinish'));
        else if (nxt.type === 'rest') voice.say(t('say.tenRest'));
        else voice.say(t('say.next', { name: nameOf(nxt) }));
      }

      if (seg.type === 'rest' && remaining === 15 && seg.nextWork) {
        const ids = (k) => (tl.roundInfo[k] ? tl.roundInfo[k].exercises.map((e) => e.id).join() : '');
        const fresh = ids(seg.round) !== ids(seg.round - 1) ? t('say.newRound') : '';
        voice.say(fresh + t('say.roundStarts', { n: seg.nextWork.round, name: nameOf(seg.nextWork) }));
      }
    });

    // The closing voice line depends on whether the training counted - the player says it.
    const offComplete = engine.on('complete', () => audio.play('complete'));

    const offState = engine.on('state', ({ playing }) => {
      if (!playing) voice.cancel();
    });

    return () => {
      offSegment();
      offSecond();
      offComplete();
      offState();
      voice.cancel();
    };
  }

  return { attach };
})();
