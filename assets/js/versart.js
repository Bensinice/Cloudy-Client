// Cloudy – Versionen als Karten mit gemaltem Himmel. Jedes grosse Update hat eine eigene Stimmung.
(() => {
  const S = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('cloudy.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('cloudy.' + k, JSON.stringify(v)); } catch {} } };
  // Name des Updates (Text gehoert Minecraft, deshalb nicht uebersetzt). Bilder: assets/versions/<nummer>.webp, gemalt mit scripts/make-verart.js
  const N = { 21: 'Tricky Trials', 20: 'Trails & Tales', 19: 'The Wild Update', 18: 'Caves & Cliffs II', 17: 'Caves & Cliffs', 16: 'Nether Update', 15: 'Buzzy Bees', 14: 'Village & Pillage', 13: 'Update Aquatic', 12: 'World of Color', 11: 'Exploration Update', 10: 'Frostburn Update', 9: 'Combat Update', 8: 'Bountiful Update' };
  const key = v => { if (v.type && v.type !== 'release') return 'snap'; const m = /^(\d+)\.(\d+)/.exec(v.id); if (!m) return 'snap'; return +m[1] >= 26 ? '26' : m[1] === '1' && N[m[2]] ? m[2] : '0'; };
  const T = s => window.t ? window.t(s) : s;
  window.cloudyVerCards = list => {
    const on = S.get('verArt', true) && !document.documentElement.classList.contains('perf'), box = document.querySelector('#vgrid'); if (!box) return;
    box.classList.toggle('vart', on); if (!on) return;
    box.querySelectorAll('.tile').forEach((t, i) => {
      const v = list[i]; if (!v) return; const k = key(v), sel = t.classList.contains('sel'), mod = v.id === '1.21.4' || /^26\.([1-3](\.\d+)?|4\.[1-9]\d*)$/.test(v.id);
      const d = v.date ? new Date(v.date).toLocaleDateString(document.documentElement.lang === 'de' ? 'de-DE' : document.documentElement.lang || 'en', { month: 'short', year: 'numeric' }) : '';
      const sub = [k === 'snap' ? 'Snapshot' : N[k], d].filter(Boolean).join(' · ') || 'Release';
      t.innerHTML = `<i class="va" style="--a:url(../versions/${k}.webp);--x:${(i * 61 + 34) % 101}%"></i><span class="vtag">${sel ? '<em class="on"></em>' : ''}${mod ? '<em class="md">Cloudy-Mod</em>' : ''}</span><b></b><small></small>`;
      t.querySelector('b').textContent = v.id; t.querySelector('small').textContent = sub; if (sel) t.querySelector('em.on').textContent = T('Ausgewählt');
      t.tabIndex = 0; t.setAttribute('role', 'button'); t.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); t.click(); } };
    });
  };
  setTimeout(() => { const cb = document.querySelector('#verArtOn'); if (cb) { cb.checked = S.get('verArt', true); cb.onchange = () => { S.set('verArt', cb.checked); window.renderVersions && window.renderVersions(); }; } if (window.renderVersions) window.renderVersions(); }, 0);
})();
