/* Digital belt texts + the home "faixa digital" card, shared by the home view and the player. */
window.BJJ = window.BJJ || {};

window.BJJ.beltView = (() => {
  const B = window.BJJ;
  const t = (k, p) => B.t(k, p);

  const nameOf = (id) => t(`belt.level.${id}`);
  const headline = (rank) => t('belt.headline', { belt: nameOf(rank.id), n: rank.stripes, black: rank.black });

  function next(rank) {
    if (rank.maxed) return t('belt.max');
    if (rank.black) return t('belt.nextBlack', { left: rank.left, deg: rank.stripes + 1 });
    return t('belt.next', { left: rank.left, next: nameOf(B.beltConfig.levels[rank.nextLevel].id) });
  }

  function hm(sec) {
    const total = Math.round(sec / 60);
    return t('time.hm', { h: Math.floor(total / 60), m: total % 60 });
  }

  function rule() {
    return t('belt.rule', {
      need: Math.round(B.beltSystem.needSec() / 60),
      total: Math.round(B.plan.targetSec / 60),
      stripes: B.beltConfig.stripes,
    });
  }

  function card() {
    const s = B.beltSystem.summary(B.store.history());
    const r = s.rank;
    return `
      <div class="beltcard">
        <div class="beltcard__top">
          <span class="beltcard__eyebrow">${t('belt.eyebrow')}</span>
          <span class="beltcard__stats">${t('belt.stats', { n: s.n, time: hm(s.trainedSec) })}</span>
        </div>
        <h3 class="beltcard__title">${headline(r)}</h3>
        ${B.dom.belt(r, { label: headline(r) })}
        <p class="beltcard__next">${next(r)}</p>
        ${B.dom.beltLadder(r, nameOf)}
        <p class="beltcard__rule">${rule()}</p>
      </div>`;
  }

  return { nameOf, headline, next, hm, rule, card };
})();
