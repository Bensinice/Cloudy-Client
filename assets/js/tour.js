// Start-Intro (ueberspringbar, abschaltbar) und interaktive Tour (erster Start, in den Einstellungen wiederholbar). Nutzt nur Theme-Variablen.
(function () {
  const get = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const q = s => document.querySelector(s);

  // ---------- Intro ----------
  function intro(force) {
    if (!force && !get('introOn', true)) return Promise.resolve();
    if (q('#cdIntro')) return Promise.resolve();
    return new Promise(res => {
      const el = document.createElement('div'); el.id = 'cdIntro';
      el.innerHTML = '<div class="ci-blob b1"></div><div class="ci-blob b2"></div><div class="ci-box"><svg width="84" height="84" viewBox="0 0 32 32"><path class="cl" d="M24.5 25.200H10.200a6.3 6.3 0 0 1-1-12.500A8.7 8.7 0 0 1 25 10.3" fill="none" stroke="currentColor" stroke-width="4.6" stroke-linecap="round"/><circle class="cs" cx="23.6" cy="17.8" r="3.5" fill="var(--sun,#ffb27a)"/></svg><div class="ci-word">' + [...'Cloudy'].map((c, i) => '<span style="animation-delay:' + (0.55 + i * 0.07) + 's">' + c + '</span>').join('') + '</div><div class="ci-bar"><i></i></div></div>';
      const sk = document.createElement('div'); sk.className = 'ci-skip'; sk.innerHTML = '<button type="button" data-k="1">' + (window.t ? window.t('Überspringen') : 'Überspringen') + '</button><button type="button" data-k="2">' + (window.t ? window.t('Nicht mehr zeigen') : 'Nicht mehr zeigen') + '</button>'; el.appendChild(sk);
      const sky = window.cloudySkyIntro && window.cloudySkyIntro.ok() ? window.cloudySkyIntro : null; if (sky) { el.classList.add('hzintro'); el.querySelectorAll('.ci-blob,.ci-box').forEach(x => x.remove()); }
      document.body.appendChild(el); if (sky) sky.start();
      let done = false;
      const end = () => { if (done) return; done = true; el.classList.add('out'); if (sky) sky.end(); document.removeEventListener('keydown', key); setTimeout(() => { el.remove(); res(); }, 420); };
      const key = e => { if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') end(); };
      document.addEventListener('keydown', key); el.onclick = e => { const k = e.target.closest && e.target.closest('[data-k]'); if (k && k.dataset.k === '2') { set('introOn', false); const cb = q('#introOn'); if (cb) cb.checked = true; } end(); }; setTimeout(end, sky ? 3900 : 2300);
    });
  }

  window.cloudyIntro = () => intro(true);

  // ---------- Einstellungen und Start ----------
  function wire() {
    const cb = q('#introOn'); if (cb) { cb.checked = !get('introOn', true); cb.onchange = () => set('introOn', !cb.checked); }
    if (window.cloudy && window.cloudy.texCfg) {
      const ids = { toolTex: '#toolTexOn', texTotem: '#texTotemOn', texInv: '#texInvOn', texTheme: '#texThemeOn', texInvDark: '#texInvDarkOn' }, col = q('#texColor');
      window.cloudy.texCfg().then(c => { for (const k in ids) { const e = q(ids[k]); if (e) e.checked = !!c[k]; } if (col) { col.value = c.texColor; col.disabled = c.texTheme; } }).catch(() => {});
      for (const k in ids) { const e = q(ids[k]); if (e) e.onchange = () => { window.cloudy.texCfg({ [k]: e.checked }); if (k === 'texTheme' && col) col.disabled = e.checked; }; }
      if (col) col.onchange = () => window.cloudy.texCfg({ texColor: col.value });
    }
    const t = q('#tourBtn'); if (t) t.onclick = () => { if (window.go) window.go('home'); if (window.cloudyTour) window.cloudyTour(); }; // Einführung: start.js
    const i = q('#introBtn'); if (i) i.onclick = () => intro(true);
  }
  wire();
  const startAll = () => {
    const run = () => intro(false);
    if (window.cloudyGatePending) window.addEventListener('cloudy-gate-ok', run, { once: true }); else run();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startAll); else startAll();
})();
