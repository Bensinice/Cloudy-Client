// Cloudy – Klang und Gefühl der Oberfläche: Knopfklänge aus echten Aufnahmen, gleitende Markierung in der Navigation, Lichtpunkt unter der Maus
(function () {
  const root = document.documentElement, $ = s => document.querySelector(s);
  let on = true, vol = .4; try { on = localStorage.getItem('cloudy.uiSnd') !== '0'; vol = +(localStorage.getItem('cloudy.uiVol') ?? .4); } catch {}
  // Nur echte Aufnahmen: Tasten aus dem mitgelieferten NK-Cream-Paket und Klänge aus deinem installierten Minecraft (werden dort nur gelesen, nicht mitgeliefert).
  // Jede Aufnahme wird auf gleiche Spitzenlautstärke gebracht, sonst wäre der Donner zehnmal lauter als ein Klick.
  let ac = null, out = null, raw = null, idle = 0; const buf = {}, live = new Set(), later = [], rnd = l => l[Math.random() * l.length | 0];
  const load = () => raw || (raw = Promise.resolve().then(() => window.cloudy.uiSounds()).then(r => r || {}).catch(() => ({})));
  function ctx() {
    if (!ac) { ac = new AudioContext(); out = ac.createGain(); const c = ac.createDynamicsCompressor(); out.connect(c).connect(ac.destination); }
    if (ac.state === 'suspended') ac.resume(); clearTimeout(idle); idle = setTimeout(function rest() { if (live.size) idle = setTimeout(rest, 4000); else ac.suspend(); }, 9000); out.gain.value = vol * 1.6; return ac; // Tongerät nach kurzer Ruhe wieder freigeben
  }
  const get = n => buf[n] || (buf[n] = load().then(r => Promise.all((r[n] || []).map(async u => { const b = await ac.decodeAudioData(Uint8Array.from(atob(u.split(',')[1]), c => c.charCodeAt(0)).buffer), d = b.getChannelData(0); let p = .01; for (let i = 0; i < d.length; i++) p = Math.max(p, Math.abs(d[i])); return { b, k: 1 / p }; }))).catch(() => []));
  let run = 0; // Zähler: ein Klang, der noch lädt, darf nach „Stopp“ nicht mehr losgehen
  async function one(n, g, rate = 1, o = {}) {
    const c = ctx(), r = run, l = await get(n); if (!l.length || (o.loop && r !== run)) return; const x = rnd(l), s = c.createBufferSource(), a = c.createGain(), lp = c.createBiquadFilter();
    s.buffer = x.b; s.loop = !!o.loop; s.playbackRate.value = rate * (o.loop ? 1 : .96 + Math.random() * .08); lp.type = 'lowpass'; lp.frequency.value = o.lp || 18000; a.gain.value = o.in ? 0 : g * x.k; if (o.in) a.gain.setTargetAtTime(g * x.k, c.currentTime, o.in / 3); s.connect(lp).connect(a).connect(out); s.start();
    const v = { s, a }; if (o.loop || x.b.duration > 3) live.add(v); s.onended = () => live.delete(v);
  }
  const key = (g, rate) => window.cloudyUiPack && ctx() && window.cloudyUiPack(ac, out, g, rate) ? 0 : one('key', g, rate, { lp: 5200 }), at = (ms, f) => later.push(setTimeout(f, ms));
  const fade = (k, sec) => live.forEach(v => { const t = ac.currentTime; v.a.gain.cancelScheduledValues(t); v.a.gain.setTargetAtTime(v.a.gain.value * k, t, sec / 3); if (!k) { try { v.s.stop(t + sec * 1.6); } catch {} } });
  const stop = sec => { run++; later.splice(0).forEach(clearTimeout); if (ac) fade(0, sec); };
  const SND = {
    tap: () => key(.3, .92),
    nav: () => key(.34, .78),
    on: () => key(.3, 1.14),
    off: () => key(.28, .76),
    wind: i => one('flap', .16 + Math.min(i, 6) * .025, .8, { lp: 2600 }),
    launch: k => {
      stop(.3); if (k === 'off') { key(.4, .7); return; } one('burst', .34, .8);
      if (k === 'portal') { at(250, () => one('portal', .3)); at(2300, () => one('travel', .2, 1, { loop: 1, in: 1.6 })); }
      else if (k === 'storm') { at(300, () => one('jump', .3, .8)); at(500, () => { one('rain', .3, 1, { loop: 1, in: 1.8 }); one('elytra', .22, .8, { loop: 1, in: 1.8 }); }); }
      else { at(300, () => one('rocket', .4, .9)); at(420, () => one('elytra', .42, 1, { loop: 1, in: 1.4 })); at(7000, () => fade(.35, 3)); }
    },
    thunder: () => one('thunder', .4, .95),
    ready: () => { one('jump', .34, .72); at(800, () => one('done', .24)); setTimeout(() => stop(1.6), 1100); },
    intro: () => { at(200, () => one('elytra', .3, .8, { loop: 1, in: 2, lp: 3500 })); at(750, () => one('swoop', .22, .85, { lp: 4000 })); at(2100, () => fade(0, 1.6)); },
    buy: () => { key(.32, .7); at(90, () => one('done', .26)); },
    error: () => { one('error', .3); key(.3, .6); }
  };
  function snd(k, i) { if (k === 'stop') return stop(.9); if (!on || !vol || (root.classList.contains('gaming') && k !== 'ready')) return; try { SND[k](i); } catch {} }
  document.addEventListener('pointerdown', () => { ctx(); Object.keys(buf).length || ['key', 'flap', 'burst'].forEach(get); }, { once: true, capture: true }); // vorladen, damit der erste Klick sofort klingt

  window.cloudySnd = snd; window.cloudyUiVol = v => { if (v === undefined) return vol; vol = v; const r = $('#uiSndVol'); if (r) r.value = Math.round(v * 100); try { localStorage.setItem('cloudy.uiVol', v); } catch {} };
  const nav = () => [...document.querySelectorAll('.nav')];
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button,.tile,.srv.clk,[role=button]'); if (!b || b.disabled || b.id === 'play' || b.id === 'heroPlay') return;
    if (b.classList.contains('nav')) snd('nav', nav().indexOf(b)); else if (!(window.cloudyMouseSound && window.cloudyMouseSound())) snd('tap'); // Creamkeys-Mausklang aktiv: nicht doppelt klicken
  }, true);
  document.addEventListener('change', e => { if (e.isTrusted && e.target.type === 'checkbox') snd(e.target.checked ? 'on' : 'off'); }, true);
  const play = $('#play'); if (play) new MutationObserver(() => { if (play.disabled && !root.dataset.sky) snd('launch', 'space'); /* Cloudy Himmel ruft selbst, je nach Animation */ }).observe(play, { attributes: true, attributeFilter: ['disabled'] });
  window.cloudy.on('gameStart', () => { if (!root.dataset.sky) snd('ready'); }); window.cloudy.on('closed', r => { if (r && r.code && Date.now() - (window.__cancelAt || 0) > 10000) setTimeout(() => snd('error'), 50); });

  // Einstellungen → Sound & Musik
  const cb = $('#uiSndOn'), vr = $('#uiSndVol'), save = () => { try { localStorage.setItem('cloudy.uiSnd', on ? '1' : '0'); localStorage.setItem('cloudy.uiVol', vol); } catch {} };
  if (cb && vr) {
    cb.checked = on; vr.value = Math.round(vol * 100); cb.addEventListener('change', () => { on = cb.checked; save(); if (on) snd('on'); });
    vr.onchange = () => { vol = vr.value / 100; save(); snd('tap'); };
    document.querySelectorAll('[data-snd]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); snd(b.dataset.snd, b.dataset.snd === 'launch' ? 'space' : 4); if (b.dataset.snd === 'launch') setTimeout(() => snd('stop'), 4500); }));
  }

  // ---- Markierung gleitet zum neuen Eintrag, statt zu springen (klappt in jedem Layout, weil sie das Aussehen des Eintrags übernimmt) ----
  const side = $('.side'), calm = matchMedia('(prefers-reduced-motion: reduce)'); let cur = $('.nav.on'), ghost = null;
  function glide() {
    const n = $('.nav.on'); if (!n || n === cur) return; const old = cur; cur = n; if (!old || root.dataset.sky || calm.matches || root.classList.contains('perf')) return;
    if (ghost) ghost.finish();
    const s = side.getBoundingClientRect(), a = old.getBoundingClientRect(), b = n.getBoundingClientRect(), g = document.createElement('i'); n.style.transition = 'none'; const c = getComputedStyle(n); if (!a.width || !b.width) { n.style.transition = ''; return; }
    g.className = 'navglide'; g.style.cssText = `left:${b.left - s.left + side.scrollLeft - side.clientLeft}px;top:${b.top - s.top + side.scrollTop - side.clientTop}px;width:${b.width}px;height:${b.height}px;border-radius:${c.borderRadius};background:${c.background};box-shadow:${c.boxShadow}`;
    side.prepend(g); n.classList.add('gliding');
    const dx = a.left - b.left, dy = a.top - b.top, v = Math.abs(dy) > Math.abs(dx);
    ghost = g.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: `translate(${dx * .4}px,${dy * .4}px) scale(${v ? '.94,1.22' : '1.12,.9'})`, offset: .35 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' });
    ghost.onfinish = () => { g.remove(); n.classList.remove('gliding'); n.style.transition = ''; ghost = null; };
  }
  if (side) { const mo = new MutationObserver(glide); nav().forEach(n => mo.observe(n, { attributes: true, attributeFilter: ['class'] })); }

  // ---- Lichtpunkt folgt der Maus auf Knöpfen und Kacheln ----
  let lit = null, px = 0, py = 0, req = 0;
  document.addEventListener('pointermove', e => {
    lit = e.target.closest && e.target.closest('.btn,.play,.tile'); if (!lit || req) { px = e.clientX; py = e.clientY; return; } px = e.clientX; py = e.clientY;
    req = requestAnimationFrame(() => { req = 0; if (!lit) return; const r = lit.getBoundingClientRect(); lit.style.setProperty('--mx', px - r.left + 'px'); lit.style.setProperty('--my', py - r.top + 'px'); });
  }, { passive: true });
})();
