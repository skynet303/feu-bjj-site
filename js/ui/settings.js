/* Settings modal + applying stored settings to the audio / voice modules. */
window.BJJ = window.BJJ || {};

window.BJJ.settingsUI = (() => {
  const { store, audio, voice, dom, util } = window.BJJ;
  const t = (k, p) => window.BJJ.t(k, p);

  function apply() {
    const s = store.settings;
    audio.setEnabled(s.sound);
    audio.setVolume(s.volume);
    voice.setEnabled(s.voice);
    voice.setVolume(Math.min(1, s.volume + 0.1));
  }

  function toggle(key) {
    store.setSetting(key, !store.settings[key]);
    apply();
    return store.settings[key];
  }

  function offlineRow() {
    const off = window.BJJ.offline;
    if (!off || !off.supported) return '';
    const { count, mb } = off.summary();
    return `
      <div class="setrow">
        <span><b>${t('set.offline')}</b><small>${t('set.offlineNote', { n: count, mb })}</small></span>
        <button class="btn btn--ghost btn--sm" data-act="offline">${t('set.offlineBtn')}</button>
      </div>`;
  }

  function open() {
    const s = store.settings;
    const leadOpts = [0, 5, 10, 15, 20];
    const firstDrill = window.BJJ.exercises[0];
    const html = `
      <div class="settings">
        <h2 class="modal__title">${dom.icon('sliders')} ${t('set.title')}</h2>

        <label class="setrow">
          <span><b>${t('set.sound')}</b><small>${t('set.soundNote')}</small></span>
          <input type="checkbox" class="switch" data-key="sound" ${s.sound ? 'checked' : ''}>
        </label>

        <div class="setrow">
          <span><b>${t('set.volume')}</b><small>${t('set.volumeNote')}</small></span>
          <div class="setrow__ctl">
            <input type="range" min="0" max="1" step="0.05" value="${s.volume}" data-key="volume" class="range" aria-label="${t('set.volume')}">
            <button class="btn btn--ghost btn--sm" data-test="sound">${t('set.test')}</button>
          </div>
        </div>

        <label class="setrow">
          <span><b>${t('set.voice')}</b><small>${voice.supported ? `${t('set.voiceNote')}${voice.voiceName ? ` - ${util.esc(voice.voiceName)}` : ''}` : t('set.voiceNone')}</small></span>
          <input type="checkbox" class="switch" data-key="voice" ${s.voice ? 'checked' : ''} ${voice.supported ? '' : 'disabled'}>
        </label>
        <div class="setrow setrow--sub">
          <span></span>
          <button class="btn btn--ghost btn--sm" data-test="voice">${t('set.voiceTest')}</button>
        </div>

        <div class="setrow">
          <span><b>${t('set.leadIn')}</b><small>${t('set.leadInNote', { time: util.clock(window.BJJ.plan.targetSec) })}</small></span>
          <div class="seg-ctl">
            ${leadOpts.map((v) => `<button data-lead="${v}" class="${s.leadIn === v ? 'is-on' : ''}">${v ? v + 's' : t('set.off')}</button>`).join('')}
          </div>
        </div>

        <label class="setrow">
          <span><b>${t('set.wake')}</b><small>${t('set.wakeNote')}</small></span>
          <input type="checkbox" class="switch" data-key="wakeLock" ${s.wakeLock ? 'checked' : ''}>
        </label>

        ${offlineRow()}

        <div class="setrow setrow--keys">
          <span><b>${dom.icon('keyboard')} ${t('set.keys')}</b></span>
          <div class="keys">
            <span><kbd>${t('set.key.space')}</kbd> ${t('set.key.toggle')}</span>
            <span><kbd>&larr;</kbd> <kbd>&rarr;</kbd> ${t('set.key.skip')}</span>
            <span><kbd>R</kbd> ${t('set.key.restart')}</span>
            <span><kbd>M</kbd> ${t('set.key.sound')}</span>
            <span><kbd>V</kbd> ${t('set.key.voice')}</span>
            <span><kbd>F</kbd> ${t('set.key.fs')}</span>
          </div>
        </div>

        ${
          window.BJJ.access && window.BJJ.access.enabled
            ? `<div class="setrow">
          <span><b>${t('set.access')}</b><small>${t('set.accessNote')}</small></span>
          <button class="btn btn--ghost btn--sm" data-act="lock">${t('set.lock')}</button>
        </div>`
            : ''
        }

        <div class="setrow setrow--danger">
          <span><b>${t('set.reset')}</b><small>${t('set.resetNote')}</small></span>
          <button class="btn btn--danger btn--sm" data-act="reset">${t('set.resetBtn')}</button>
        </div>
      </div>`;

    const m = dom.modal({ content: html, className: 'modal--settings', onClose: () => window.BJJ.app?.refresh?.() });
    const root = m.body;

    root.addEventListener('change', (e) => {
      const key = e.target.dataset.key;
      if (!key) return;
      const val = e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value);
      store.setSetting(key, val);
      apply();
    });
    root.addEventListener('input', (e) => {
      if (e.target.dataset.key === 'volume') {
        store.setSetting('volume', Number(e.target.value));
        apply();
      }
    });
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      audio.unlock();
      if (b.dataset.test === 'sound') {
        audio.play('round');
      } else if (b.dataset.test === 'voice') {
        const was = voice.enabled;
        voice.setEnabled(true);
        voice.say(t('set.voiceSample', { name: util.spoken(firstDrill) }));
        if (!was) setTimeout(() => voice.setEnabled(false), 2500);
      } else if (b.dataset.lead !== undefined) {
        store.setSetting('leadIn', Number(b.dataset.lead));
        dom.$$('[data-lead]', root).forEach((x) => x.classList.toggle('is-on', x === b));
      } else if (b.dataset.act === 'offline') {
        b.disabled = true;
        await window.BJJ.offline.cacheAll((done, total) => {
          b.textContent = t('set.offlineBusy', { done, total });
        });
        b.textContent = t('set.offlineDone');
      } else if (b.dataset.act === 'lock') {
        // closing refreshes the page, which then shows the students' area door
        window.BJJ.access.lock();
        m.close();
      } else if (b.dataset.act === 'reset') {
        if (confirm(t('set.resetConfirm'))) {
          store.resetProgress();
          dom.toast(t('toast.reset'));
        }
      }
    });
  }

  return { apply, toggle, open };
})();
