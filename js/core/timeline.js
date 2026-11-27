/*
 * Turns a session definition into a flat, time-indexed list of segments:
 *   [prep] -> round 1 drills -> rest -> round 2 drills -> rest -> ... -> last round drills
 * Sessions define `rounds: [{ label, exercises: [...] }]` (every round can differ);
 * the legacy `exercises: [...]` + format.rounds (same list repeated) still works.
 * The optional prep ("get ready") segment is excluded from the 35:00 session clock.
 */
window.BJJ = window.BJJ || {};

window.BJJ.timeline = (() => {
  function lookup(id, session) {
    const ex = window.BJJ.exerciseById[id];
    if (!ex) throw new Error(`Unknown exercise id "${id}" in session ${session.id}`);
    return ex;
  }

  /** Normalise either session shape into [{ label, exercises: [exercise objects] }]. */
  function roundsOf(session, format) {
    if (Array.isArray(session.rounds)) {
      return session.rounds.map((r, k) => ({
        label: r.label || `Round ${k + 1}`,
        exercises: r.exercises.map((id) => lookup(id, session)),
      }));
    }
    const list = session.exercises.map((id) => lookup(id, session));
    return Array.from({ length: format.rounds || 1 }, (_, k) => ({ label: `Round ${k + 1}`, exercises: list }));
  }

  function build(session, { leadInSec = 10, format = window.BJJ.plan.format } = {}) {
    const { workSec, restSec } = format;
    const rounds = roundsOf(session, format);

    const segments = [];
    let t = 0;
    const push = (seg) => {
      seg.i = segments.length;
      seg.start = t;
      seg.end = t + seg.dur;
      segments.push(seg);
      t += seg.dur;
    };

    if (leadInSec > 0) push({ type: 'prep', dur: leadInSec, round: 1 });

    rounds.forEach((rd, k) => {
      const round = k + 1;
      rd.exercises.forEach((exercise, index) =>
        push({ type: 'work', dur: workSec, round, roundLabel: rd.label, index, roundSize: rd.exercises.length, exercise }),
      );
      if (round < rounds.length && restSec > 0) push({ type: 'rest', dur: restSec, round, roundLabel: rd.label });
    });

    // Link every segment to the next work segment so prep/rest/work can show "up next".
    let upcoming = null;
    for (let i = segments.length - 1; i >= 0; i--) {
      segments[i].nextWork = upcoming;
      if (segments[i].type === 'work') upcoming = segments[i];
    }

    const exercises = [...new Map(rounds.flatMap((r) => r.exercises).map((e) => [e.id, e])).values()];
    const workSegments = segments.filter((s) => s.type === 'work');
    return {
      session,
      rounds: rounds.length,
      roundInfo: rounds.map((r) => ({ label: r.label, exercises: r.exercises })),
      exercises,
      segments,
      total: t,
      leadIn: leadInSec > 0 ? leadInSec : 0,
      sessionTotal: t - (leadInSec > 0 ? leadInSec : 0),
      perRound: Math.max(...rounds.map((r) => r.exercises.length)),
      workCount: workSegments.length,
      uniqueCount: exercises.length,
      format,
    };
  }

  /** Index of the segment containing `pos` (seconds from timeline start). */
  function indexAt(tl, pos) {
    const segs = tl.segments;
    if (pos <= 0) return 0;
    if (pos >= tl.total) return segs.length - 1;
    let lo = 0;
    let hi = segs.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (segs[mid].start <= pos) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  /** Stable index that ignores the optional prep segment (used for resume). */
  const structuralIndex = (tl, seg) => seg.i - (tl.leadIn ? 1 : 0);
  const fromStructuralIndex = (tl, idx) =>
    tl.segments[Math.min(tl.segments.length - 1, Math.max(0, idx + (tl.leadIn ? 1 : 0)))];

  return { build, indexAt, structuralIndex, fromStructuralIndex };
})();
