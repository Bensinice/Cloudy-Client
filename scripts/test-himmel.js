// Cloudy Himmel: Höhen, Sonne, Aufstieg, Licht, Schalter. Aufruf: NODE_PATH=$(npm root -g) node scripts/test-himmel.js
const http = require('http'), fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const root = path.join(__dirname, '..'); let bad = 0; const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); if (!c) bad++; };
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.json': 'application/json' };
const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(root, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
s.listen(0, async () => {
  const b = await chromium.launch({ args: ['--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 1040, height: 700 } })).newPage(), errs = []; p.on('pageerror', e => errs.push(String(e.stack)));
  await p.addInitScript(() => {
    localStorage.setItem('version', '"1.21.4"');  window.__osc = 0; window.__launch = 0; window.__cb = {};
    const o = AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator = function () { window.__osc++; return o.call(this); };
    const tgt = { gate: async () => ({ ok: true }), libList: async () => [], versions: async () => [{ id: '1.21.4', type: 'release', releaseTime: '2024-12-03' }], accountGet: async () => ({ ms: false }), on: (k, f) => { (window.__cb[k] = window.__cb[k] || []).push(f); }, launch: () => { window.__launch++; return new Promise((a, rej) => { window.__rej = rej; }); } };
    window.cloudy = new Proxy(tgt, { get: (t, k) => k in t ? t[k] : k === 'then' ? undefined : async () => null });
  });
  const until = f => p.waitForFunction(f, null, { timeout: 8000 }).then(() => true, () => false);
  await p.goto('http://127.0.0.1:' + s.address().port + '/'); await until(() => document.documentElement.dataset.sky && window.paintHome && window.play);
  const ev = f => p.evaluate(f), has = q => p.evaluate(q => !!document.querySelector(q), q);
  await ev(() => { document.querySelector('#login').classList.add('off'); document.documentElement.classList.remove('perf'); go('home'); window.paintHome(); }); await p.waitForTimeout(300);
  ok(await ev(() => document.documentElement.dataset.sky === '1' && !!document.querySelector('#hz')), 'Himmel läuft (WebGL)'); ok(!await has('#heroSky'), 'kein zweiter Himmel im Banner');
  const mid = await ev(() => { const r = document.querySelector('#heroPlay').getBoundingClientRect(), g = getComputedStyle(document.documentElement); return Math.abs(r.x + r.width / 2 - parseFloat(g.getPropertyValue('--sx'))) + Math.abs(r.y + r.height / 2 - parseFloat(g.getPropertyValue('--sy'))); }); ok(mid < 3, 'Startknopf sitzt auf der Sonne');
  ok(await until(() => /^12[.,]000 m$/.test(document.querySelector('.hzalt').textContent)), 'Start liegt auf 12.000 m');
  await ev(() => document.querySelector('.nav[data-p=settings]').click()); ok(await until(() => document.querySelector('.hzalt').textContent === '0 m'), 'Einstellungen liegen am Boden'); ok(!await has('.hzhome'), 'Startseite verlassen');
  await ev(() => document.querySelector('.hznum').click()); ok(await until(() => document.querySelector('#p-versions.on')), 'Klick auf die Zahl öffnet die Versionen');
  await ev(() => document.querySelector('#themeBtn').click()); ok(await ev(() => localStorage.getItem('cloudy.light') === 'morning' && document.documentElement.dataset.light === 'morning'), 'Licht lässt sich wechseln');
  await ev(() => { play(); play(); }); ok(await until(() => window.__launch) && await ev(() => window.__launch) === 1, 'Start von jeder Seite, nur einmal'); ok(await until(() => document.querySelector('.hzup.hzhome')), 'Aufstieg beginnt auf der Startseite');
  await ev(() => { document.querySelector('#fill').style.width = '40%'; document.querySelector('#status').textContent = 'Lade X'; }); ok(await until(() => document.querySelector('.hzfl span').textContent === 'Lade X' && document.documentElement.style.getPropertyValue('--pt') === '"40 %"'), 'Sonne zeigt den Ladestand'); ok(await until(() => parseInt(document.querySelector('.hzfl b').textContent) > 20), 'Höhe steigt');
  await ev(() => window.__rej(new Error('kaputt'))); ok(await until(() => !document.querySelector('.hzup') && /kaputt/.test(document.querySelector('#status').textContent)), 'Fehler beim Start: zurück zur Erde, Meldung da'); ok(await ev(() => document.querySelector('#status').getBoundingClientRect().width > 0), 'Meldung ist auf der Startseite sichtbar');
  await ev(() => { localStorage.setItem('theme', '"forest"'); document.documentElement.dataset.theme = 'forest'; }); ok(await until(() => { const m = (document.documentElement.style.getPropertyValue('--deep').match(/\d+/g) || []).map(Number); return m[1] > m[0] && m[1] > m[2]; }), 'Theme Forest färbt den Himmel grün');
  await ev(() => { document.documentElement.dataset.theme = 'dark'; }); ok(await until(() => !document.documentElement.style.getPropertyValue('--deep')), 'Dunkel behält den natürlichen Himmel');
  await ev(() => { const l = document.querySelector('#layout'); l.value = 'compact'; l.onchange(); }); ok(await has('.hzrail') && await ev(() => document.querySelector('#layout').options.length === 2), 'Layout: nur Symbole');
  await ev(() => { const l = document.querySelector('#layout'); l.value = 'cloudy'; l.onchange(); }); ok(!await has('.hzrail'), 'Layout: mit Namen');
  await ev(() => { st.set('home', { img: 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=' }); window.paintHome(); }); ok(await has('html[data-own] #hzbg img'), 'Eigenes Bannerbild füllt das Fenster'); await ev(() => { st.set('home', {}); window.paintHome(); }); ok(!await has('html[data-own]') && !await has('#hzbg img'), 'Bannerbild entfernt: Himmel zurück');
  const mine = errs.filter(e => /himmel\.js|sky\.js|feel\.js|home\.js|overhaul\.js/.test(e)); ok(!mine.length, 'keine JS-Fehler ' + mine.join(' | ').slice(0, 300));
  await b.close(); s.close(); console.log(bad ? 'HIMMEL FEHLER ' + bad : 'HIMMEL OK'); process.exit(bad ? 1 : 0);
});
