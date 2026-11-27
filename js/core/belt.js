/*
 * Digital belt progression: turns the training history into a rank.
 *   rankAt(n)          -> rank after n counted trainings
 *   summary(history)   -> { n, trainedSec, rank }
 *   compare(a, b)      -> what changed between two ranks (promotion / stripe / degree)
 *   counts(trainedSec) -> whether a finished session earns progress
 */
window.BJJ = window.BJJ || {};

window.BJJ.beltSystem = (() => {
  const cfg = () => window.BJJ.beltConfig;

  function rankAt(n) {
    const { levels, stripes, perBelt, blackEvery, blackMax } = cfg();
    const toBlack = (levels.length - 1) * perBelt;
    if (n < toBlack) {
      const level = Math.floor(n / perBelt);
      const s = n % perBelt;
      return { n, level, id: levels[level].id, stripes: s, slots: stripes, black: false, maxed: false, left: perBelt - s, nextLevel: level + 1 };
    }
    const m = n - toBlack;
    const deg = Math.min(blackMax, Math.floor(m / blackEvery));
    const maxed = deg >= blackMax;
    const level = levels.length - 1;
    return { n, level, id: levels[level].id, stripes: deg, slots: blackMax, black: true, maxed, left: maxed ? 0 : blackEvery - (m % blackEvery), nextLevel: null };
  }

  function summary(history) {
    const counted = history.filter((h) => h.counted);
    const fallback = window.BJJ.plan.targetSec;
    const trainedSec = counted.reduce((a, h) => a + (h.trained || fallback), 0);
    return { n: counted.length, trainedSec, rank: rankAt(counted.length) };
  }

  function compare(before, after) {
    return {
      promoted: after.level > before.level,
      stripe: !after.black && after.level === before.level && after.stripes > before.stripes,
      degree: after.black && before.black && after.stripes > before.stripes,
    };
  }

  const needSec = () => Math.ceil(window.BJJ.plan.targetSec * cfg().minTrainedRatio);
  const counts = (trainedSec) => trainedSec >= needSec();

  return { rankAt, summary, compare, counts, needSec };
})();
