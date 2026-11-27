/*
 * Loja (shop) view for editions with brand.shop: kimono sets + separate pieces, size chips,
 * WhatsApp order links and a size guide. Cards fade in with a stagger as they scroll into view;
 * after the portal entrance (js/ui/portal.js) they wait until reveal() is called.
 */
window.BJJ = window.BJJ || {};

window.BJJ.shopView = (() => {
  const B = window.BJJ;
  const { dom, util } = B;
  const { icon } = dom;
  const { esc } = util;
  const t = (k, p) => B.t(k, p);
  const STAGGER_MS = 80;

  const money = (n) =>
    new Intl.NumberFormat(B.i18n.locale, { style: 'currency', currency: B.brand.shop.currency, maximumFractionDigits: 0 }).format(n);

  function items(shop) {
    const sets = [];
    const pieces = [];
    shop.lines.forEach((ln) => {
      const base = { line: ln, audience: ln.audience, color: ln.color, sizes: ln.sizes };
      sets.push({ ...base, kind: 'set', id: `${ln.id}-set`, price: ln.set.price, image: ln.set.image, was: ln.jacket.price + ln.pants.price, photo: true });
      pieces.push({ ...base, kind: 'jacket', id: `${ln.id}-jacket`, price: ln.jacket.price, image: ln.jacket.image });
      pieces.push({ ...base, kind: 'pants', id: `${ln.id}-pants`, price: ln.pants.price, image: ln.pants.image });
    });
    return { sets, pieces };
  }

  const nameOf = (it) => t('shop.name', { kind: it.kind, color: it.color });

  function card(it) {
    const save = it.was ? it.was - it.price : 0;
    return `
      <article class="pcard pcard--${it.kind}" data-id="${it.id}" data-aud="${it.audience}">
        <div class="pcard__media ${it.photo ? 'pcard__media--photo' : 'pcard__media--cut'}">
          <img loading="lazy" src="${it.image}" alt="${esc(nameOf(it))}">
          ${save ? `<span class="pcard__save">${t('shop.save', { amount: money(save) })}</span>` : ''}
        </div>
        <div class="pcard__body">
          <span class="pcard__eyebrow">${t(`shop.kind.${it.kind}`)} · ${t(`shop.aud.${it.audience}`)}</span>
          <h3 class="pcard__title">${esc(nameOf(it))}</h3>
          ${it.kind === 'set' ? `<p class="pcard__desc">${t('shop.setDesc')}</p>` : ''}
          <div class="pcard__price"><b>${money(it.price)}</b>${it.was ? `<s>${money(it.was)}</s>` : ''}</div>
          <div class="pcard__sizes" role="radiogroup" aria-label="${t('shop.size')}">
            ${it.sizes.map((s) => `<button type="button" data-size="${s}" role="radio" aria-checked="false">${s}</button>`).join('')}
          </div>
          <a class="btn btn--primary pcard__order is-disabled" data-order href="#" target="_blank" rel="noopener" aria-disabled="true">${t('shop.pickSize')}</a>
        </div>
      </article>`;
  }

  function orderUrl(it, size) {
    const msg = t('shop.msg', { item: nameOf(it), size, price: money(it.price) });
    return `https://wa.me/${B.brand.shop.whatsapp}?text=${encodeURIComponent(msg)}`;
  }

  function openGuide() {
    const g = B.brand.shop.sizeGuide;
    const table = (rows) =>
      `<table class="sguide__table"><thead><tr><th>${t('shop.size')}</th><th>${t('shop.guide.height')}</th><th>${t('shop.guide.weight')}</th></tr></thead><tbody>${rows
        .map((r) => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td></tr>`)
        .join('')}</tbody></table>`;
    dom.modal({
      className: 'modal--guide',
      content: `
        <div class="sguide">
          <h2 class="modal__title">${icon('layers')} ${t('shop.guide.title')}</h2>
          <div class="sguide__cols">
            <div><h3>${t('shop.aud.adult')}</h3>${table(g.adult)}</div>
            <div><h3>${t('shop.aud.kids')}</h3>${table(g.kids)}</div>
          </div>
          <p class="sguide__note">${t('shop.guide.note')}</p>
        </div>`,
    });
  }

  /** Fade cards in as they enter the viewport, staggering the ones that arrive together. */
  function observe(root) {
    dom.revealOnScroll(dom.$$('.pcard', root), { stagger: STAGGER_MS });
  }

  function render(root, { entrance = false } = {}) {
    const shop = B.brand.shop;
    const { sets, pieces } = items(shop);

    root.innerHTML = `
      <div class="page shop ${entrance ? '' : 'is-revealed'}">
        ${dom.nav('shop')}
        <header class="shop-head">
          <div>
            <span class="pill">${icon('flame')} ${t('shop.pill')}</span>
            <h1>${t('shop.title')}</h1>
            <p>${t('shop.lead')}</p>
          </div>
          <div class="shop-tools">
            <div class="chips" data-el="filters">
              <button class="chip is-on" data-filter="all">${t('shop.filter.all')}</button>
              <button class="chip" data-filter="adult">${t('shop.aud.adult')}</button>
              <button class="chip" data-filter="kids">${t('shop.aud.kids')}</button>
            </div>
            <button class="btn btn--ghost btn--sm" data-guide>${icon('layers')} ${t('shop.guide.title')}</button>
          </div>
        </header>

        <section class="shop-sec">
          <div class="shop-sec__head"><h2>${t('shop.sets')}</h2><p>${t('shop.setsLead')}</p></div>
          <div class="pgrid pgrid--sets">${sets.map(card).join('')}</div>
        </section>

        <section class="shop-sec">
          <div class="shop-sec__head"><h2>${t('shop.pieces')}</h2><p>${t('shop.piecesLead')}</p></div>
          <div class="pgrid pgrid--pieces">${pieces.map(card).join('')}</div>
        </section>

        <p class="shop-note">${icon('check')} ${t('shop.note')}</p>
        ${
          B.brand.siteUrl
            ? `<a class="shop-academy" href="${B.brand.siteUrl}#topo">${icon('pin')}<span><b>${t('shop.academy')}</b><small>${t('shop.academyNote')}</small></span>${icon('chevron')}</a>`
            : ''
        }
      </div>`;

    const page = dom.$('.shop', root);
    const byId = Object.fromEntries([...sets, ...pieces].map((it) => [it.id, it]));

    page.addEventListener('click', (e) => {
      const sizeBtn = e.target.closest('[data-size]');
      if (sizeBtn) {
        const c = sizeBtn.closest('.pcard');
        dom.$$('[data-size]', c).forEach((b) => {
          const on = b === sizeBtn;
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-checked', String(on));
        });
        const order = dom.$('[data-order]', c);
        order.href = orderUrl(byId[c.dataset.id], sizeBtn.dataset.size);
        order.classList.remove('is-disabled');
        order.removeAttribute('aria-disabled');
        order.innerHTML = `${icon('external')} ${t('shop.orderSize', { size: sizeBtn.dataset.size })}`;
        return;
      }
      const order = e.target.closest('[data-order]');
      if (order && order.classList.contains('is-disabled')) {
        e.preventDefault();
        return;
      }
      if (e.target.closest('[data-guide]')) {
        openGuide();
        return;
      }
      const chip = e.target.closest('[data-filter]');
      if (chip) {
        const f = chip.dataset.filter;
        dom.$$('[data-filter]', page).forEach((c) => c.classList.toggle('is-on', c === chip));
        dom.$$('.pcard', page).forEach((c) => {
          c.hidden = f !== 'all' && c.dataset.aud !== f;
        });
      }
    });

    observe(root);
  }

  function reveal() {
    const page = document.querySelector('.shop');
    if (page) page.classList.add('is-revealed');
  }

  return { render, reveal };
})();
