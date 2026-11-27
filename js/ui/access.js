/*
 * The students' area door (js/core/access.js): a modal over the page the visitor is on, so asking for
 * the training costs no trip to another page and a tap outside, Escape or the close button puts it
 * away. The academy's password opens the home training on this device; a wrong one shakes the card
 * and says who to ask; visitors who aren't students yet get the way to the academy's page.
 */
window.BJJ = window.BJJ || {};

window.BJJ.accessView = (() => {
  const { dom } = window.BJJ;
  const t = (...a) => window.BJJ.t(...a);

  /** Opens the door; `onOpen` runs once the password matches (the modal is already on its way out). */
  function open({ onOpen } = {}) {
    if (dom.$('.modal--access:not(.is-leaving)')) return;
    const brand = window.BJJ.brand || {};
    const join = brand.siteUrl ? `${brand.siteUrl}#topo` : '';
    // the chevron stays with the link's last word when a phone wraps it
    const joinText = t('access.joinLink').replace(/(\S+)$/, `<span class="access__end">$1${dom.icon('chevron')}</span>`);
    const m = dom.modal({
      className: 'modal--access',
      labelledBy: 'access-title',
      content: `
        <form class="access" novalidate>
          <span class="access__lock">${dom.icon('lock')}</span>
          <h2 class="access__title" id="access-title">${t('access.title')}</h2>
          <p class="access__lead">${t('access.lead')}</p>
          <label class="access__field">
            <span>${t('access.label')}</span>
            <input type="password" name="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go" required>
          </label>
          <p class="access__err" role="alert" aria-live="assertive"></p>
          <button class="btn btn--primary btn--lg access__go" type="submit">${t('access.enter')}</button>
          ${join ? `<p class="access__join">${t('access.joinAsk')} <a href="${join}">${joinText}</a></p>` : ''}
        </form>`,
    });
    const form = dom.$('form', m.body);
    const input = dom.$('input', form);
    const err = dom.$('.access__err', form);
    const card = form.closest('.modal__card');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (window.BJJ.access.unlock(input.value)) {
        m.close();
        if (onOpen) onOpen();
        return;
      }
      err.textContent = t('access.wrong');
      input.setAttribute('aria-invalid', 'true');
      // restart the shake even on a second wrong try
      card.classList.remove('is-wrong');
      void card.offsetWidth;
      card.classList.add('is-wrong');
      input.select();
    });
    input.addEventListener('input', () => {
      if (!input.hasAttribute('aria-invalid')) return;
      input.removeAttribute('aria-invalid');
      err.textContent = '';
    });
    // a keyboard is there to type with; on touch screens the field waits for a tap
    if (window.matchMedia('(hover: hover)').matches) input.focus({ preventScroll: true });
    return m;
  }

  return { open };
})();
