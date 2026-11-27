/*
 * Technique hub index: joins the imported shorts (BJJ.techniqueData) with the hand-curated
 * drill links (BJJ.techniqueLinks) and answers the cross-questions both views need:
 *   techniques.list / bySlug[slug]      the 30 techniques, in hub order
 *   techniques.drillsFor(tech)          [{ ex, strength, why }] drills that prepare it (direct first)
 *   techniques.forDrill(drillId)        [{ tech, strength, why }] techniques a drill feeds into
 *   techniques.bestSession(tech)        the session that trains most of its drills
 *   techniques.related(tech, n)         same position first, then shared drills
 * Loaded only by editions that ship the hub (brand.techniques).
 */
window.BJJ = window.BJJ || {};

window.BJJ.techniques = (() => {
  const B = window.BJJ;
  const GROUPS = ['closed', 'mount', 'back', 'side', 'half', 'standing'];
  const KINDS = ['sub', 'sweep', 'pass', 'escape', 'control', 'guard'];

  const list = (B.techniqueData || [])
    .slice()
    .sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || a.n - b.n);
  const bySlug = Object.fromEntries(list.map((t) => [t.slug, t]));

  const links = {};
  const reverse = {};
  list.forEach((t) => {
    // direct links first: the drill is a step of the technique; 'part' links train one piece of it
    links[t.slug] = (B.techniqueLinks[t.slug] || [])
      .filter(([id]) => B.exerciseById[id])
      .map(([id, strength, why]) => ({ ex: B.exerciseById[id], strength, why }))
      .sort((a, b) => (a.strength === 'direct' ? 0 : 1) - (b.strength === 'direct' ? 0 : 1));
    links[t.slug].forEach(({ ex, strength, why }) => (reverse[ex.id] = reverse[ex.id] || []).push({ tech: t, strength, why }));
  });

  const drillsFor = (t) => links[t.slug] || [];
  const forDrill = (id) => reverse[id] || [];

  /** Session with the most of this technique's drills (ties -> lower session number). */
  const bestMemo = {};
  function bestSession(t) {
    if (t.slug in bestMemo) return bestMemo[t.slug];
    const ids = new Set(drillsFor(t).map((d) => d.ex.id));
    let best = null;
    B.plan.sessions.forEach((s) => {
      const count = [...ids].filter((id) => B.sessionsFor(id).includes(s.id)).length;
      if (!best || count > best.count) best = { session: s, count, of: ids.size };
    });
    bestMemo[t.slug] = best && best.count ? best : null;
    return bestMemo[t.slug];
  }

  function related(t, n = 3) {
    const mine = new Set(drillsFor(t).map((d) => d.ex.id));
    return list
      .filter((o) => o !== t)
      .map((o) => ({
        o,
        score: (o.group === t.group ? 10 : 0) + drillsFor(o).filter((d) => mine.has(d.ex.id)).length * 3 + (o.kind === t.kind ? 1 : 0),
      }))
      .sort((a, b) => b.score - a.score || a.o.n - b.o.n)
      .slice(0, n)
      .map((x) => x.o);
  }

  const counts = (key) => list.reduce((acc, t) => ((acc[t[key]] = (acc[t[key]] || 0) + 1), acc), {});

  return { list, bySlug, GROUPS, KINDS, drillsFor, forDrill, bestSession, related, counts };
})();
