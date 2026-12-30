(function () {
  const STORAGE_KEY = 'piano_studio_v4_adaptive';
  const THEME_KEY = 'piano_series_theme';
  const rawGet = Storage.prototype.getItem;
  const rawSet = Storage.prototype.setItem;

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : '';
  }

  try {
    applyTheme(rawGet.call(localStorage, THEME_KEY) || 'light');
  } catch (_) {}

  document.addEventListener('DOMContentLoaded', () => {
    if (window.self !== window.top) {
      document.body.classList.add('hub-embedded');

      const dockLeft = document.querySelector('.dock-left');
      const dockRight = document.querySelector('.dock-right');

      if (dockLeft && !document.getElementById('hub-piano-sb-btn')) {
        const sbBtn = document.createElement('button');
        sbBtn.id = 'hub-piano-sb-btn';
        sbBtn.type = 'button';
        sbBtn.className = 'hub-dock-btn';
        sbBtn.title = 'Показать / скрыть сезоны и серии';
        sbBtn.textContent = '☰';
        sbBtn.addEventListener('click', () => {
          window.parent.postMessage({ type: 'hub-toggle-music-sidebar' }, '*');
        });

        const crumb = document.createElement('span');
        crumb.id = 'hub-piano-crumb';
        crumb.className = 'hub-dock-crumb';
        crumb.title = 'Вернуться к истории серии';
        crumb.textContent = '';
        crumb.addEventListener('click', () => {
          window.parent.postMessage({ type: 'hub-open-music-story' }, '*');
        });

        dockLeft.prepend(crumb);
        dockLeft.prepend(sbBtn);
      }

      if (dockRight && !document.getElementById('hub-piano-story-btn')) {
        const storyBtn = document.createElement('button');
        storyBtn.id = 'hub-piano-story-btn';
        storyBtn.type = 'button';
        storyBtn.className = 'hub-dock-story';
        storyBtn.title = 'Вернуться к истории произведения и контексту';
        storyBtn.textContent = '📖 О серии';
        storyBtn.addEventListener('click', () => {
          window.parent.postMessage({ type: 'hub-open-music-story' }, '*');
        });
        dockRight.prepend(storyBtn);
      }

      window.parent.postMessage({ type: 'hub-piano-ready' }, '*');
      window.addEventListener('load', () => {
        window.parent.postMessage({ type: 'hub-piano-ready' }, '*');
      });
    }
  });

  let notifyTimer = null;
  function notifyParent(valStr) {
    clearTimeout(notifyTimer);
    notifyTimer = setTimeout(() => {
      if (window.parent && window.parent !== window) {
        try {
          const parsed = JSON.parse(valStr || '{}');
          const activeCh = parsed?.v2?.chapterId || null;
          const pMode = parsed?.pieces?.[parsed?.activeId]?.practiceMode || 'plan';
          window.parent.postMessage(
            {
              type: 'piano-state-changed',
              activeChapterId: activeCh,
              practiceMode: pMode,
            },
            '*'
          );
        } catch (_) {}
      }
    }, 120);
  }

  Storage.prototype.setItem = function (k, v) {
    rawSet.call(this, k, v);
    if (this === localStorage && k === STORAGE_KEY) {
      notifyParent(String(v));
    }
  };

  window.addEventListener('message', (ev) => {
    const msg = ev.data;
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'hub-set-theme' && msg.theme) {
      applyTheme(msg.theme);
      return;
    }

    if (msg.type === 'hub-piano-open-chapter' && msg.chapterId) {
      try {
        if (typeof window.openV2Step === 'function') {
          let stepIdx = 0;
          try {
            const s = JSON.parse(rawGet.call(localStorage, STORAGE_KEY) || '{}');
            const done = (s.v2 && s.v2.doneSteps) || {};
            if (typeof window.CURRICULUM_V2 !== 'undefined' && Array.isArray(window.CURRICULUM_V2.chapters)) {
              const ch = window.CURRICULUM_V2.chapters.find((c) => c.id === msg.chapterId);
              if (ch && Array.isArray(ch.steps)) {
                const firstUndone = ch.steps.findIndex((st) => !done[st.id]);
                stepIdx = firstUndone >= 0 ? firstUndone : 0;
              }
            }
          } catch (_) {}
          window.openV2Step(msg.chapterId, stepIdx, null, false);
        }
      } catch (_) {}
      return;
    }

    if (msg.type === 'hub-update-crumb') {
      const el = document.getElementById('hub-piano-crumb');
      if (el) el.textContent = msg.text || '';
      return;
    }

    if (msg.type === 'hub-piano-mode' && msg.mode) {
      try {
        const btn = document.querySelector(`#practice-mode-tabs [data-pmode="${msg.mode}"]`);
        if (btn) btn.click();
      } catch (_) {}
    }
  });
})();
