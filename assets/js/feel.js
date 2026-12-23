// Cloudy – Klang und Gefühl der Oberfläche: weiche Knopfklänge (live erzeugt, keine Dateien), gleitende Markierung in der Navigation, Lichtpunkt unter der Maus
(function () {
  const root = document.documentElement, $ = s => document.querySelector(s);
  let on = true, vol = .4; try { on = localStorage.getItem('cloudy.uiSnd') !== '0'; vol = +(localStorage.getItem('cloudy.uiVol') ?? .4); } catch {}
  let ac = null, out = null, idle = 0;
  function ctx() {
    if (!ac) { ac = new AudioContext(); out = ac.createGain(); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; out.connect(lp).connect(ac.destination); }
    if (ac.state === 'suspended') ac.resume(); clearTimeout(idle); idle = setTimeout(() => ac.suspend(), 4000); // Tongerät wieder freigeben
    out.gain.value = vol; return ac.currentTime + .005;
  }
  function tone(f, t, len, g, to = f, type = 'sine') { const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .004); a.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(a).connect(out); o.start(t); o.stop(t + len + .02); }
  function air(t, len, g, f0, f1) { const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; n.buffer = b; const bp = ac.createBiquadFilter(), a = ac.createGain(); bp.type = 'bandpass'; bp.Q.value = .8; bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + len); a.gain.setValueAtTime(.0001, t); a.gain.exponentialRampToValueAtTime(g, t + len * .35); a.gain.exponentialRampToValueAtTime(.0001, t + len); n.connect(bp).connect(a).connect(out); n.start(t); }
  const bell = (f, t, g, len = .5) => { tone(f, t, len, g); tone(f * 2.01, t, len * .5, g * .28); };
  const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5]; // jede Seite hat ihren eigenen Ton, alle passen zusammen
  const SND = {
    tap: t => { tone(430, t, .07, .32, 210); air(t, .035, .1, 2600, 1400); },
    nav: (t, i) => { tone(300, t, .05, .16, 200); bell(PENTA[i % PENTA.length], t + .015, .17, .42); },
    on: t => { bell(587.33, t, .16, .16); bell(880, t + .07, .2, .34); },
    off: t => { bell(783.99, t, .14, .14); bell(523.25, t + .07, .15, .26); },
    launch: t => { air(t, 1.7, .5, 220, 3400); [261.63, 392, 523.25, 659.25, 987.77].forEach((f, i) => bell(f, t + .06 + i * .085, .17, 1.5)); tone(65.4, t, 1.3, .4, 130.8); },
    ready: t => { [659.25, 987.77, 1318.5].forEach((f, i) => bell(f, t + i * .09, .15, .9)); },
    error: t => { tone(233, t, .22, .3, 196, 'triangle'); tone(185, t + .14, .34, .28, 147, 'triangle'); }
  };
  SND.wind = (t, i) => { const l = .7 + Math.min(i, 6) * .12; air(t, l, .3, 260, 900 + i * 180); air(t + l * .35, l, .18, 1100, 320); };
  function snd(k, i) { if (!on || !vol || root.classList.contains('gaming')) return; try { SND[k](ctx(), i); } catch {} }

  window.cloudySnd = snd;
  const nav = () => [...document.querySelectorAll('.nav')];
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button,.tile,.srv.clk,[role=button]'); if (!b || b.disabled || b.id === 'play' || b.id === 'heroPlay') return;
    if (b.classList.contains('nav')) snd('nav', nav().indexOf(b)); else if (!(window.cloudyMouseSound && window.cloudyMouseSound())) snd('tap'); // Creamkeys-Mausklang aktiv: nicht doppelt klicken
  }, true);
  document.addEventListener('change', e => { if (e.isTrusted && e.target.type === 'checkbox') snd(e.target.checked ? 'on' : 'off'); }, true);
  const play = $('#play'); if (play) new MutationObserver(() => { if (play.disabled) snd('launch'); }).observe(play, { attributes: true, attributeFilter: ['disabled'] });
  window.cloudy.on('gameStart', () => snd('ready')); window.cloudy.on('closed', r => { if (r && r.code && Date.now() - (window.__cancelAt || 0) > 10000) setTimeout(() => snd('error'), 50); });

  // Einstellungen → Sound & Musik
  const cb = $('#uiSndOn'), vr = $('#uiSndVol'), save = () => { try { localStorage.setItem('cloudy.uiSnd', on ? '1' : '0'); localStorage.setItem('cloudy.uiVol', vol); } catch {} };
  if (cb && vr) {
    cb.checked = on; vr.value = Math.round(vol * 100); cb.addEventListener('change', () => { on = cb.checked; save(); if (on) snd('on'); });
    vr.onchange = () => { vol = vr.value / 100; save(); snd('tap'); };
    document.querySelectorAll('[data-snd]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); snd(b.dataset.snd, 4); }));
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
