// Cloudy – Punkte 151 bis 650: ein Verzeichnis fuer alle neuen Funktionen. Jede hat Nummer, Bereich, Schalter und (wenn es ein Fenster gibt) einen Knopf.
(function () {
  const X = window.cloudyX, { dlg, T, esc, S } = X, F = X.Y = { list: [], groups: [], by: {} };
  F.group = (id, de, en) => { F.groups.push({ id, de, en }); F.cur = id; };
  // n, Titel de/en, { d: Standard, run: oeffnet etwas, on: nach dem Umschalten, info: [de, en] }
  F.add = (n, de, en, o = {}) => { const f = { n, de, en, g: F.cur, d: o.d !== false, ...o, d0: o.d !== false }; F.list.push(f); F.by[n] = f; if (o.run) X.more.push([de, en, () => { if (!F.on(n)) F.set(n, true); o.run(); }]); return f; };
  F.on = n => { const f = F.by[n]; return !!f && S.get('y' + n, f.d0) !== false; };
  F.set = (n, v) => { S.set('y' + n, !!v); const f = F.by[n]; try { f && f.on && f.on(!!v); } catch (e) { console.error(e); } X.paintHome9(); };
  F.start = () => { for (const f of F.list) if (f.on) try { f.on(F.on(f.n)); } catch (e) { console.error(e); } };

  F.open = q0 => {
    const d = dlg(`<h2>${T('Alle Funktionen', 'All features')}</h2><p class="muted">${T('Schalte an, was dir gefällt. Alles lässt sich jederzeit wieder ausschalten.', 'Turn on what you like. You can turn everything off again at any time.')}</p><input class="field" type="search" autofocus aria-label="${T('Funktion suchen', 'Search features')}" placeholder="${T('Suchen, zum Beispiel „Uhr“', 'Search, for example “clock”')}"><div class="y1tabs" role="group" aria-label="${T('Bereiche', 'Areas')}"></div><div class="y1list"></div><div class="tools"><button class="btn" data-x>${T('Fertig', 'Done')}</button></div>`, 'wide'), q = d.querySelector('input'), tabs = d.querySelector('.y1tabs'), l = d.querySelector('.y1list'); let g = '';
    const paint = () => {
      const w = q.value.trim().toLowerCase(), hit = F.list.filter(f => (w ? (f.de + ' ' + f.en + ' ' + (f.info || []).join(' ') + ' ' + f.n).toLowerCase().includes(w) : !g || f.g === g));
      tabs.innerHTML = [{ id: '', de: 'Alle', en: 'All' }, ...F.groups].map(x => `<button class="chip ${x.id === g && !w ? 'on' : ''}" aria-pressed="${x.id === g && !w}" data-g="${x.id}">${T(x.de, x.en)}</button>`).join('');
      l.innerHTML = F.groups.map(x => { const m = hit.filter(f => f.g === x.id); return m.length ? `<h3>${T(x.de, x.en)}</h3>` + m.map(f => `<div class="x5row"><label class="y1sw"><input type="checkbox" role="switch" data-n="${f.n}" ${F.on(f.n) ? 'checked' : ''}><i></i><span><b>${esc(T(f.de, f.en))}</b>${f.info ? `<small>${esc(T(...f.info))}</small>` : ''}</span></label>${f.run ? `<button class="btn ghost" data-run="${f.n}" ${F.on(f.n) ? '' : 'disabled'}>${T('Öffnen', 'Open')}</button>` : ''}</div>`).join('') : ''; }).join('') || `<p class="muted">${T('Dazu gibt es nichts. Versuch ein anderes Wort.', 'Nothing found. Try another word.')}</p>`;
    };
    q.value = q0 || ''; q.oninput = paint; tabs.onclick = e => { const b = e.target.closest('[data-g]'); if (b) { g = b.dataset.g; q.value = ''; paint(); } };
    l.onchange = e => { const n = +e.target.dataset.n; if (!n) return; F.set(n, e.target.checked); const b = l.querySelector(`[data-run="${n}"]`); if (b) b.disabled = !e.target.checked; };
    l.onclick = e => { const b = e.target.closest('[data-run]'); if (b) { d.close(); F.by[b.dataset.run].run(); } }; paint();
  };
  X.more.push(['Alle Funktionen', 'All features', () => F.open()]);
  const ce = X.cardExtra; X.cardExtra = c => { ce && ce(c); const t = c.querySelector('.tools'); if (!t || t.querySelector('[data-y1]')) return; const b = document.createElement('button'); b.className = 'btn'; b.dataset.y1 = ''; b.textContent = T('Alle Funktionen', 'All features'); b.onclick = () => F.open(); t.prepend(b); };
  setTimeout(() => { F.start(); X.paintHome9(); X.card9(); }, 0);
})();
