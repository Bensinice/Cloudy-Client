// Cloudy – Hintergrundmusik: die echte Minecraft-Musik aus dem installierten Spiel (nur gelesen, nicht mitgeliefert) und eigene Dateien. Stücke blenden weich ineinander.
(function () {
  const FADE = 4.5, L = s => (window.t ? window.t(s) : s);
  const S = { vol: st.get('mVol', 0.3), muted: st.get('mMuted', false), auto: st.get('mAuto', true), idx: st.get('mIdx', 0), playing: false, files: [], game: [], hold: false };
  const tracks = () => [{ name: 'Minecraft-Musik (gemischt)', mix: true }, ...S.files], cur = () => tracks()[S.idx] || tracks()[0];
  const eff = () => (S.muted ? 0 : S.vol * (S.dim ?? 1) * (S.duck ?? 1));

  // Zwei Abspieler im Wechsel: der alte wird leiser, während der neue lauter wird
  const deck = [new Audio(), new Audio()].map(a => { a.preload = 'auto'; return { a, g: 0, to: 0, sec: FADE }; });
  let on = 0, timer = 0, title = '', bag = [], last = '', fails = 0, seq = 0;
  const apply = () => deck.forEach(d => { d.a.volume = Math.max(0, Math.min(1, eff() * Math.sin(d.g * Math.PI / 2))); });
  function tick() {
    let busy = false;
    for (const d of deck) { if (d.g !== d.to) { const s = .05 / d.sec; d.g = d.g < d.to ? Math.min(d.to, d.g + s) : Math.max(d.to, d.g - s); busy = true; if (!d.g && !d.to) d.a.pause(); } }
    apply(); const a = deck[on].a;
    if (S.playing && a.duration > FADE * 3 && a.duration - a.currentTime < FADE && !a.paused) advance(false);
    if (!S.playing && !busy) { clearInterval(timer); timer = 0; }
  }
  const run = () => { if (!timer) timer = setInterval(tick, 50); };
  // Gemischt wie ein Kartenstapel: jedes Stück kommt einmal, bevor sich eines wiederholt
  function draw() {
    if (!bag.length) { bag = S.game.slice(); for (let i = bag.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [bag[i], bag[j]] = [bag[j], bag[i]]; } if (bag.length > 1 && bag[bag.length - 1].url === last) bag.unshift(bag.pop()); }
    return bag.pop();
  }
  async function start(sec = 2.5) {
    const n = ++seq; let t = cur(); if (t.mix) { t = draw(); if (!t) { title = ''; S.playing = false; paint(); return; } }
    S.playing = true; last = t.url; title = t.name; deck[on].to = 0; deck[on].sec = Math.min(sec, FADE); on = 1 - on; const d = deck[on]; d.a.src = t.url; d.g = 0; d.to = 1; d.sec = sec; apply(); run(); paint();
    try { await d.a.play(); fails = 0; } catch (e) { if (n !== seq || !S.playing) return; if (e && e.name === 'NotAllowedError') { stop(.1); return; } if (++fails < 4) advance(true); else { fails = 0; stop(.1); } }
  }
  function advance(user) { const t = cur(); if (!t.mix) { S.idx = (S.idx + 1) % tracks().length; if (!S.game.length && S.idx === 0 && S.files.length) S.idx = 1; st.set('mIdx', S.idx); } if (S.playing) start(user ? 1.2 : FADE); else paint(); }
  function stop(sec = .8) { seq++; S.playing = false; deck.forEach(d => { d.to = 0; d.sec = sec; }); run(); paint(); }
  function play() { const d = deck[on]; if (d.a.src && last && d.a.currentTime > 0 && !d.a.ended && title && d.key === S.idx) { seq++; S.playing = true; d.to = 1; d.sec = .8; run(); d.a.play().catch(() => start()); paint(); } else { start(); } deck[on].key = S.idx; }
  deck.forEach((d, i) => { d.a.onended = () => { if (S.playing && i === on) advance(false); }; d.a.onerror = () => {}; });
  const pause = () => stop(), toggle = () => (S.playing ? pause() : play());
  async function load() {
    const [f, g] = await Promise.all([window.cloudy.musicList().catch(() => []), window.cloudy.gameMusic().catch(() => [])]); S.files = f || []; S.game = g || []; bag = [];
    if (S.idx >= tracks().length) S.idx = 0; if (!S.game.length && S.idx === 0 && S.files.length) S.idx = 1; paint();
  }
  function paint() {
    const t = cur(), none = t.mix && !S.game.length;
    $('#mPlay').textContent = S.playing ? L('Pause') : L('Abspielen'); $('#mMute').textContent = S.muted || S.vol === 0 ? L('Ton an') : L('Stumm');
    $('#lgVol').value = Math.round(S.vol * 100); $('#lgMute').classList.toggle('off', S.muted || S.vol === 0);
    $('#mVol').value = Math.round(S.vol * 100); $('#mAuto').checked = S.auto; $('#mNow').textContent = none ? L('Die Musik ist da, sobald Minecraft einmal geladen wurde.') : L('Aktuell:') + ' ' + (S.playing && title ? title : L(t.name));
    $('#musicBtn span').textContent = S.playing && !S.muted ? L('Musik aus') : L('Musik an'); $('#musicBtn').title = none ? L('Die Musik ist da, sobald Minecraft einmal geladen wurde.') : S.playing && title ? title : L('Musik an/aus');
    $('#mList').innerHTML = tracks().map((x, i) => `<div style="display:flex;gap:8px;align-items:center;margin:4px 0"><button class="chip ${i === S.idx ? 'on' : ''}" data-mi="${i}" style="max-width:100%;overflow:hidden;text-overflow:ellipsis">${esc(L(x.name))}</button>${x.mix ? '' : `<button class="btn ghost" data-mr="${esc(x.file)}" style="height:32px;padding:0 12px">Entfernen</button>`}</div>`).join('');
    $$('#mList [data-mi]').forEach(b => b.onclick = () => { S.idx = +b.dataset.mi; st.set('mIdx', S.idx); start(1.2); deck[on].key = S.idx; });
    $$('#mList [data-mr]').forEach(b => b.onclick = async () => { await window.cloudy.musicRemove(b.dataset.mr); S.idx = 0; if (S.playing) pause(); await load(); });
    if (window.setLang) window.setLang(document.documentElement.lang || 'de');
  }
  const setMute = m => { S.muted = m; st.set('mMuted', m); apply(); }, setVol = e => { S.vol = e.target.value / 100; st.set('mVol', S.vol); if (S.vol > 0 && S.muted) setMute(false); apply(); paint(); };
  $('#mPlay').onclick = toggle; $('#musicBtn').onclick = () => { if (S.muted) { setMute(false); if (!S.playing) play(); else paint(); } else toggle(); if (!S.playing && cur().mix && !S.game.length && window.toast) window.toast(L('Die Musik ist da, sobald Minecraft einmal geladen wurde.')); };
  $('#mNext').onclick = () => { if (cur().mix && S.game.length && !S.playing) start(1.2); else advance(true); };
  $('#lgMute').onclick = () => { if (S.vol === 0) { S.vol = .4; st.set('mVol', S.vol); setMute(false); } else setMute(!S.muted); if (!S.muted && !S.playing) play(); else paint(); };
  $('#lgVol').oninput = setVol; $('#mVol').oninput = setVol;
  $('#lgMore').onclick = e => { e.stopPropagation(); $('#lgMenu').classList.toggle('on'); }; document.addEventListener('click', e => { if (!e.target.closest('#lgMenu')) $('#lgMenu').classList.remove('on'); });
  $('#mMute').onclick = () => { if (S.vol === 0) { S.vol = .4; st.set('mVol', S.vol); setMute(false); } else setMute(!S.muted); paint(); };
  $('#mAuto').onchange = e => { S.auto = e.target.checked; st.set('mAuto', S.auto); };
  $('#mAdd').onclick = async () => { const r = await window.cloudy.musicAdd(); if (r && r.added) await load(); };
  // Musik pausiert, solange Minecraft läuft
  const late = () => !!(window.cloudyX && window.cloudyX.Y && window.cloudyX.Y.on(172)), holdNow = sec => { if (S.playing) { S.hold = true; stop(sec > 0 ? sec : 2); } }, holdSoon = () => { if (!late()) holdNow(); };
  window.cloudy.on('status', t => { if (/Minecraft startet/i.test(t)) holdSoon(); }); window.cloudy.on('gameStart', () => { holdSoon(); setTimeout(() => { if (document.documentElement.classList.contains('gaming')) holdNow(); }, 180000); }); window.cloudy.on('gameReady', () => holdNow(5)); window.cloudyMusicState = () => ({ playing: S.playing && !S.muted && S.vol > 0, title, vol: S.vol, set: v => { S.vol = Math.max(0, Math.min(1, v)); st.set('mVol', S.vol); apply(); paint(); }, duck: k => { S.duck = k; apply(); }, dim: k => { S.dim = k; apply(); }, stop: () => holdNow(1), keepOff: () => { S.hold = false; stop(1); }, el: deck[on].a });
  window.cloudy.on('closed', async () => { if (!S.game.length) await load(); if (S.hold) { S.hold = false; play(); } });
  // Automatisch starten: nach dem Laden, sonst beim ersten Klick oder Tastendruck
  const ready = load(), auto = () => { if (S.auto && !S.playing && !S.muted && !S.hold) play(); }; let begun = false;
  ready.then(() => { if (!begun) { begun = true; auto(); } });
  const prev = window.onLoggedIn; window.onLoggedIn = () => { if (prev) prev(); };
  let kicked = false; const kick = e => { if (kicked) return; kicked = true; if (e.target && e.target.closest && e.target.closest('#mPlay,#mNext,#mMute,#musicBtn,#lgMute,#mList')) return; ready.then(auto); };
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, kick, { capture: true }));

  // Minecraft vorbereiten, sobald der Launcher ruht (Einstellungen → Spiel, abschaltbar)
  const wb = $('#warmOn'); let wt = 0; const warm = () => { clearTimeout(wt); wt = setTimeout(() => { if (!st.get('warm', true) || typeof version === 'undefined' || !version) return; const c = cfg(version); window.cloudy.launchWarm({ version, fabric: c.fabric, perf: c.perf, gfx: st.get('gfx', 'opengl') }).catch(() => {}); }, 5000); };
  if (wb) { wb.checked = st.get('warm', true); wb.onchange = () => { st.set('warm', wb.checked); if (wb.checked) warm(); }; }
  warm(); new MutationObserver(warm).observe($('#vchip'), { childList: true, characterData: true, subtree: true });
})();
