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
      el.innerHTML = '<div class="ci-blob b1"></div><div class="ci-blob b2"></div><div class="ci-box"><svg width="84" height="84" viewBox="0 0 32 32"><path class="cl" d="M24.5 25.200H10.200a6.3 6.3 0 0 1-1-12.500A8.7 8.7 0 0 1 25 10.3" fill="none" stroke="currentColor" stroke-width="4.6" stroke-linecap="round"/><circle class="cs" cx="23.6" cy="17.8" r="3.5" fill="var(--sun,#ffb27a)"/></svg><div class="ci-word">' + [...'Cloudy'].map((c, i) => '<span style="animation-delay:' + (0.55 + i * 0.07) + 's">' + c + '</span>').join('') + '</div><div class="ci-bar"><i></i></div></div><button class="ci-skip">Überspringen</button>';
      const sk = document.createElement('div'); sk.className = 'ci-skip'; sk.innerHTML = '<button type="button" data-k="1">' + (window.t ? window.t('Überspringen') : 'Überspringen') + '</button><button type="button" data-k="2">' + (window.t ? window.t('Nicht mehr zeigen') : 'Nicht mehr zeigen') + '</button>'; el.appendChild(sk);
      const sky = window.cloudySkyIntro && window.cloudySkyIntro.ok() ? window.cloudySkyIntro : null; if (sky) { el.classList.add('hzintro'); el.querySelectorAll('.ci-blob,.ci-box').forEach(x => x.remove()); }
      document.body.appendChild(el); if (sky) sky.start();
      let done = false;
      const end = () => { if (done) return; done = true; el.classList.add('out'); if (sky) sky.end(); document.removeEventListener('keydown', key); setTimeout(() => { el.remove(); res(); }, 420); };
      const key = e => { if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') end(); };
      document.addEventListener('keydown', key); el.onclick = e => { const k = e.target.closest && e.target.closest('[data-k]'); if (k && k.dataset.k === '2') { set('introOn', false); const cb = q('#introOn'); if (cb) cb.checked = true; } end(); }; setTimeout(end, sky ? 6200 : 2300);
    });
  }

  // ---------- Tour ----------
  const STEPS = [
    { s: null, t: 'Willkommen bei Cloudy', d: 'Eine kurze Runde durch den ganzen Launcher – in etwa einer Minute weißt du, wo alles ist. Mit den Pfeiltasten oder „Weiter“ geht es voran, „Überspringen“ beendet die Tour.', p: 'home' },
    { s: null, t: 'So bekommst du Cloudy', d: '1. Lade den Cloudy-Launcher auf cloudyclient.com herunter (Windows: Cloudy-Setup.exe, Mac: die passende .dmg). 2. Installiere ihn: unter Windows die Setup-Datei öffnen, am Mac das Symbol in „Programme“ ziehen. Meldet der Mac „beschädigt“, öffne das Terminal und gib ein: xattr -cr /Applications/Cloudy.app. 3. Starte Cloudy und melde dich mit deinem Cloudy-Konto an.', p: 'home' },
    { s: '#play', t: 'Minecraft über Cloudy öffnen', d: 'Wähle unter „Versionen“ eine Minecraft-Version (empfohlen: 1.21.4) und drücke „Spielen“. Cloudy lädt Java und alle Spieldateien selbst und startet Minecraft mit dem Cloudy Client. Dafür brauchst du ein Minecraft-Konto (Microsoft) in den Einstellungen.', p: 'home' },
    { s: '.nav[data-p="home"]', t: 'Start', d: 'Deine Startseite: schneller Zugriff auf Spielen, Neuigkeiten („Was ist neu“) und deinen Skin mit Cosmetics.', p: 'home' },
    { s: '.nav[data-p="versions"]', t: 'Versionen – warum 1.21.4?', d: 'Hier wählst du die Minecraft-Version. Vorausgewählt ist 1.21.4, weil der Cloudy Client (Cosmetics, Anzeigen, Tags) aktuell genau darauf läuft. Java und alle Spieldateien lädt Cloudy selbst herunter, der Cloudy Client wird automatisch installiert und aktuell gehalten.', p: 'versions' },
    { s: '.nav[data-p="servers"]', t: 'Server', d: 'Speichere Server, tritt mit einem Klick bei oder starte einen eigenen Server für deine Freunde.', p: 'servers' },
    { s: '.nav[data-p="friends"]', t: 'Freunde, Gruppen & Anrufe', d: 'Füge Freunde hinzu, chatte, gründe Gruppen mit Clan-Tag und telefoniere. Du bist automatisch in der Bugs-Gruppe: dort meldest du Fehler und Wünsche. Ein ▶ neben dem Namen bringt dich auf den Server deines Freundes.', p: 'friends' },
    { s: '.nav[data-p="mods"]', t: 'Mods, Ressourcen & Bibliothek', d: 'Suche Mods auf Modrinth und installiere sie mit einem Klick, auch komplette Modpacks. In der Bibliothek schaltest du Mods ein/aus, unter Ressourcen verwaltest du Ressourcenpakete und Shader.', p: 'mods' },
    { s: '.nav[data-p="shop"]', t: 'Shop & Cosmetics', d: 'Umhänge, Flügel, Hüte, Halos und mehr mit 3D-Vorschau, dazu Pakete (mehrere Items günstiger) und Limited-Items. Oben findest du auch deine Skins. Andere Spieler sehen deine Cosmetics im Spiel, wenn sie den Cloudy Client nutzen.', p: 'shop' },
    { s: '#musicBtn', t: 'Musik', d: 'Der Musik-Player zeigt, was gerade läuft (Spotify, YouTube, SoundCloud), mit Songtext und Steuerung. Ein Mini-Player folgt dir durch den Launcher und im Spiel.' },
    { s: '#themeBtn', t: 'Hell / Dunkel', d: 'Wechsle schnell zwischen hellem und dunklem Modus. Weitere Themes wählst du in den Einstellungen.' },
    { s: '.nav[data-p="settings"]', t: 'Einstellungen', d: 'Themes, Arbeitsspeicher, Spotify, Discord, Sprache, Updates und Deinstallation. Diese Tour kannst du dort jederzeit wiederholen.', p: 'settings' },
    { s: '#play', t: 'Spielen', d: 'Mit diesem Knopf startest du Minecraft mit der gewählten Version. Tipp: Strg + Enter. Viel Spaß mit Cloudy!', p: 'home' }
  ];
  let idx = 0, ov;
  function place() {
    const st = STEPS[idx], tgt = st.s ? [q(st.s), st.s === '#play' && q('#heroPlay')].find(e => e && e.getBoundingClientRect().width) || null : null; if (!ov) return;
    if (st.p && window.go) window.go(st.p);
    const r = tgt && tgt.getBoundingClientRect(), hole = ov.querySelector('.ct-hole'), card = ov.querySelector('.ct-card');
    if (r && r.width) { hole.style.cssText = `left:${r.left - 6}px;top:${r.top - 6}px;width:${r.width + 12}px;height:${r.height + 12}px`; hole.hidden = false; } else hole.hidden = true;
    ov.querySelector('.ct-t').textContent = st.t; ov.querySelector('.ct-d').textContent = st.d; ov.querySelector('.ct-n').textContent = (idx + 1) + ' / ' + STEPS.length;
    ov.querySelector('[data-a="prev"]').disabled = idx === 0; ov.querySelector('[data-a="next"]').textContent = idx === STEPS.length - 1 ? 'Fertig' : 'Weiter';
    const cw = card.offsetWidth || 320, ch = card.offsetHeight || 170;
    let x = r && r.width ? r.right + 18 : innerWidth / 2 - cw / 2, y = r && r.width ? r.top + r.height / 2 - ch / 2 : innerHeight / 2 - ch / 2;
    if (x + cw > innerWidth - 12) x = Math.max(12, (r ? r.left : 0) - cw - 18);
    y = Math.max(12, Math.min(innerHeight - ch - 12, y)); card.style.left = x + 'px'; card.style.top = y + 'px';
  }
  function tour() {
    if (ov) return; idx = 0;
    ov = document.createElement('div'); ov.id = 'cdTour';
    ov.innerHTML = '<div class="ct-hole"></div><div class="ct-card"><small class="ct-n"></small><h3 class="ct-t"></h3><p class="ct-d"></p><div class="ct-btns"><button class="btn ghost" data-a="skip">Überspringen</button><span style="flex:1"></span><button class="btn ghost" data-a="prev">Zurück</button><button class="btn" data-a="next">Weiter</button></div></div>';
    document.body.appendChild(ov);
    const close = () => { set('tourDone', true); ov.remove(); ov = null; removeEventListener('resize', place); document.removeEventListener('keydown', key); if (window.go) window.go('home'); };
    const key = e => { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') nxt(); else if (e.key === 'ArrowLeft' && idx) { idx--; place(); } };
    const nxt = () => { if (idx >= STEPS.length - 1) close(); else { idx++; place(); } };
    ov.querySelector('[data-a="skip"]').onclick = close; ov.querySelector('[data-a="next"]').onclick = nxt; ov.querySelector('[data-a="prev"]').onclick = () => { if (idx) { idx--; place(); } };
    addEventListener('resize', place); document.addEventListener('keydown', key); place(); setTimeout(place, 350);
  }
  window.cloudyTour = () => tour(); window.cloudyIntro = () => intro(true);

  // ---------- Einstellungen und Start ----------
  function wire() {
    const cb = q('#introOn'); if (cb) { cb.checked = !get('introOn', true); cb.onchange = () => set('introOn', !cb.checked); }
    if (window.cloudy && window.cloudy.texCfg) {
      const ids = { toolTex: '#toolTexOn', texTotem: '#texTotemOn', texInv: '#texInvOn', texTheme: '#texThemeOn', texInvDark: '#texInvDarkOn' }, col = q('#texColor');
      window.cloudy.texCfg().then(c => { for (const k in ids) { const e = q(ids[k]); if (e) e.checked = !!c[k]; } if (col) { col.value = c.texColor; col.disabled = c.texTheme; } }).catch(() => {});
      for (const k in ids) { const e = q(ids[k]); if (e) e.onchange = () => { window.cloudy.texCfg({ [k]: e.checked }); if (k === 'texTheme' && col) col.disabled = e.checked; }; }
      if (col) col.onchange = () => window.cloudy.texCfg({ texColor: col.value });
    }
    const t = q('#tourBtn'); if (t) t.onclick = () => { if (window.go) window.go('home'); tour(); };
    const i = q('#introBtn'); if (i) i.onclick = () => intro(true);
  }
  function afterLogin() {
    return; // alte Spotlight-Tour wird nicht mehr automatisch gestartet (es gibt nur noch die Willkommens-Einführung)
    if (get('tourDone', false)) return;
    const lg = q('#login'); const go = () => setTimeout(() => { if (!get('tourDone', false) && !ov) tour(); }, 700);
    if (!lg || lg.classList.contains('off') || getComputedStyle(lg).display === 'none') return go();
    const mo = new MutationObserver(() => { if (lg.classList.contains('off')) { mo.disconnect(); go(); } }); mo.observe(lg, { attributes: true, attributeFilter: ['class'] });
  }
  wire();
  const startAll = () => {
    const run = () => intro(false);
    if (window.cloudyGatePending) window.addEventListener('cloudy-gate-ok', run, { once: true }); else run();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startAll); else startAll();
})();
