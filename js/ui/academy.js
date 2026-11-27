/*
 * "A academia" (editions with brand.academy): timetable with a live "now / next class" status
 * (in the academy's time zone), contacts with call + WhatsApp, address with the map, and the
 * head instructor's badge. Also a small next-class badge for the hero that scrolls down here.
 * Live bits refresh every 30 s while they're on screen. Logic: js/core/schedule.js.
 */
window.BJJ = window.BJJ || {};

window.BJJ.academyView = (() => {
  const B = window.BJJ;
  const { dom, util } = B;
  const { icon } = dom;
  const { esc } = util;
  const t = (k, p) => B.t(k, p);
  const cfg = () => (B.brand || {}).academy;
  let timer = 0;

  const digits = (phone) => phone.replace(/\D/g, '');
  const dayName = (d) => t('academy.days')[d - 1];

  /** "A decorrer agora · até 22:30" / "Próxima aula: hoje às 21:00" */
  function statusText() {
    const a = cfg();
    const s = B.schedule.status(a.classes, a.timeZone);
    if (!s) return { live: false, text: '' };
    if (s.live) return { live: true, text: t('academy.live', { end: s.cls.end }) };
    const when = s.inDays === 0 ? t('academy.today') : s.inDays === 1 ? t('academy.tomorrow') : dayName(s.day);
    return { live: false, text: t('academy.next', { when, time: s.cls.start }) };
  }

  function statusHTML(cls = '') {
    const s = statusText();
    return `<span class="astatus ${s.live ? 'is-live' : ''} ${cls}" data-academy-status><i></i><span>${esc(s.text)}</span></span>`;
  }

  /** Small badge for the hero: next class, jumps to the section. */
  function badge() {
    if (!cfg()) return '';
    return `<button class="abadge" data-academy-jump>${statusHTML('astatus--bare')}${icon('chevron')}</button>`;
  }

  function weekRows() {
    const a = cfg();
    const today = B.schedule.localNow(a.timeZone).day;
    return B.schedule
      .byDay(a.classes)
      .map((list, i) => {
        const d = i + 1;
        const slots = list.length
          ? list.map((c) => `<span class="aslot">${c.start} – ${c.end}</span>`).join('')
          : `<span class="aslot aslot--off">${t('academy.noClass')}</span>`;
        return `<li class="aday ${d === today ? 'is-today' : ''} ${list.length ? '' : 'is-off'}"><b>${t('academy.daysShort')[i]}</b><span class="aday__slots">${slots}</span>${d === today ? `<em>${t('academy.today')}</em>` : ''}</li>`;
      })
      .join('');
  }

  function phoneRow(phone) {
    const msg = encodeURIComponent(t('academy.msg'));
    return `
      <li class="aphone">
        <span class="aphone__num">${esc(phone)}</span>
        <span class="aphone__acts">
          <a class="btn btn--ghost btn--sm" href="tel:+${digits(phone)}">${icon('phone')} ${t('academy.call')}</a>
          <a class="btn btn--ghost btn--sm" href="https://wa.me/${digits(phone)}?text=${msg}" target="_blank" rel="noopener">${icon('chat')} ${t('academy.whatsapp')}</a>
        </span>
      </li>`;
  }

  function instructorBelt() {
    const levels = B.beltConfig.levels;
    const level = Math.max(0, levels.findIndex((l) => l.id === cfg().instructor.belt));
    return dom.belt({ level, id: levels[level].id, stripes: 0, slots: 0 }, { label: t('academy.blackBelt') });
  }

  function section() {
    const a = cfg();
    if (!a) return '';
    const brand = B.brand || {};
    return `
      <section class="section academy" id="academia">
        <div class="section__head">
          <h2>${t('academy.title')}</h2>
          <p>${t('academy.lead')}</p>
        </div>
        <div class="agrid">
          <article class="acard acard--hours">
            <header class="acard__head">
              <h3>${icon('clock')} ${t('academy.schedule')}</h3>
              ${statusHTML()}
            </header>
            <ol class="aweek">${weekRows()}</ol>
            <p class="acard__note">${t('academy.tz')}</p>
          </article>

          <article class="acard acard--contacts">
            <header class="acard__head"><h3>${icon('phone')} ${t('academy.contacts')}</h3></header>
            <ul class="aphones">${a.phones.map(phoneRow).join('')}</ul>
            ${
              a.instagram
                ? `<a class="alink" href="${esc(a.instagram.url)}" target="_blank" rel="noopener">${icon('external')} Instagram ${esc(a.instagram.handle)}</a>`
                : ''
            }
          </article>

          <article class="acard acard--place">
            <div class="ainstr">
              ${brand.logo ? `<img src="${brand.logo}" alt="">` : ''}
              <div>
                <span class="ainstr__role">${t('academy.instructor')}</span>
                <strong>${esc(a.instructor.name)}</strong>
                <span class="ainstr__belt">${instructorBelt()}<em>${t('academy.blackBelt')}</em></span>
              </div>
            </div>
            <div class="aplace">
              <h3>${icon('pin')} ${t('academy.where')}</h3>
              <p><b>${esc(a.address.street)}</b><br>${esc(a.address.town)}</p>
              ${a.address.note ? `<p class="aplace__note">${esc(a.address.note)}</p>` : ''}
              <a class="btn btn--primary btn--sm" href="${esc(a.address.maps)}" target="_blank" rel="noopener">${icon('pin')} ${t('academy.map')}</a>
            </div>
          </article>
        </div>
      </section>`;
  }

  /** Wire the hero badge + keep the live status fresh while the page is open. */
  function bind(root) {
    if (!cfg()) return;
    // #app outlives every render: one delegated listener is enough
    if (!root.dataset.academyBound) {
      root.dataset.academyBound = '1';
      root.addEventListener('click', (e) => {
        if (!e.target.closest('[data-academy-jump]')) return;
        const sec = root.querySelector('#academia');
        if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    clearInterval(timer);
    timer = setInterval(() => {
      const els = document.querySelectorAll('[data-academy-status]');
      if (!els.length) return clearInterval(timer);
      const s = statusText();
      els.forEach((el) => {
        el.classList.toggle('is-live', s.live);
        el.querySelector('span').textContent = s.text;
      });
    }, 30000);
  }

  return { section, badge, bind, statusText };
})();
