// Wolkenhimmel, Abflug, Klänge, Navigation und Startknopf. Aufruf: NODE_PATH=$(npm root -g) node scripts/test-feel.js
const http = require('http'), fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const root = path.join(__dirname, '..'); let bad = 0; const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); if (!c) bad++; };
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.json': 'application/json' };
const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(root, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
s.listen(0, async () => {
  const b = await chromium.launch({ args: ['--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 1040, height: 700 } })).newPage(), errs = []; p.on('pageerror', e => errs.push(String(e.stack)));
  await p.addInitScript(() => {
    localStorage.setItem('version', '"1.21.4"'); localStorage.setItem('cloudy.skyui', '0'); window.__osc = 0; window.__launch = 0; window.__cb = {};
    const o = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function () { window.__osc++; return o.call(this); };
    const tgt = { uiSounds: async () => ({ key: ['data:audio/wav;base64,' + btoa('RIFF' + String.fromCharCode(44,0,0,0) + 'WAVEfmt ' + String.fromCharCode(16,0,0,0,1,0,1,0,64,31,0,0,128,62,0,0,2,0,16,0) + 'data' + String.fromCharCode(8,0,0,0,0,0,0,64,0,192,0,0))] }), gate: async () => ({ ok: true }), libList: async () => [], versions: async () => [{ id: '1.21.4', type: 'release', releaseTime: '2024-12-03' }], accountGet: async () => ({ ms: false }), on: (k, f) => { (window.__cb[k] = window.__cb[k] || []).push(f); }, launch: () => { window.__launch++; return new Promise((a, rej) => { window.__rej = rej; }); } };
    window.cloudy = new Proxy(tgt, { get: (t, k) => k in t ? t[k] : k === 'then' ? undefined : async () => null });
  });
  const until = f => p.waitForFunction(f, null, { timeout: 8000 }).then(() => true, () => false);
  await p.goto('http://127.0.0.1:' + s.address().port + '/'); await until(() => window.cloudySky && window.paintHome && window.play);
  const ev = f => p.evaluate(f), has = q => p.evaluate(q => !!document.querySelector(q), q);
  await ev(() => { document.querySelector('#login').classList.add('off'); document.documentElement.classList.remove('perf'); go('home'); window.paintHome(); }); await p.waitForTimeout(300);
  ok(await has('.hero.sky3d #heroSky'), 'Wolkenhimmel ist an');
  await ev(() => { const c = document.querySelector('#skyOn'); c.checked = false; c.onchange(); }); ok(!await has('#heroSky') && !await has('.hero.sky3d'), 'Schalter aus: altes Banner ist zurück');
  await ev(() => { const c = document.querySelector('#skyOn'); c.checked = true; c.onchange(); }); ok(await has('#heroSky'), 'Schalter an: Himmel ist wieder da');
  await ev(() => cloudySky(false)); ok(!await has('#heroSky'), 'Eigenes Bannerbild verdrängt den Himmel'); await ev(() => cloudySky(true));

  let n = await ev(() => window.__osc); const gl = await ev(async () => { document.documentElement.classList.remove('perf'); /* unter Last schaltet der Launcher selbst in den Sparmodus */ document.querySelector('.nav[data-p=mods]').click(); await 0; await 0; return !!document.querySelector('.navglide'); }); ok(await until(() => window.__osc > 0), 'Navigation klingt');
  ok(gl, 'Markierung gleitet'); ok(await until(() => !document.querySelector('.navglide,.gliding')), 'Gleit-Element wird aufgeräumt');
  await ev(() => { const c = document.querySelector('#uiSndOn'); c.checked = false; c.dispatchEvent(new Event('change')); }); n = await ev(() => window.__osc); await ev(() => document.querySelector('.nav[data-p=home]').click()); ok(await ev(() => window.__osc) === n, 'Klänge aus: still');

  await ev(() => { play(); play(); }); await until(() => window.__launch); ok(await ev(() => window.__launch) === 1, 'Doppelklick startet nur einmal'); ok(await until(() => document.querySelector('.hero.fly')), 'Abflug beim Start');
  await ev(() => { document.querySelector('#fill').style.width = '40%'; document.querySelector('#status').textContent = 'Lade X'; }); ok(await until(() => document.querySelector('.flight small').textContent === 'Lade X' && document.querySelector('.fbar i').style.width === '40%'), 'Banner zeigt den Ladestand');
  await ev(() => window.__rej(new Error('kaputt'))); ok(await until(() => !document.querySelector('#play').disabled && /kaputt/.test(document.querySelector('#status').textContent) && !document.querySelector('.hero.fly')), 'Fehler beim Start: Knopf wieder frei, Meldung sichtbar, gelandet');
  const mine = errs.filter(e => /sky\.js|feel\.js|home\.js|overhaul\.js/.test(e)); ok(!mine.length, 'keine JS-Fehler ' + mine.join(' | ').slice(0, 300));
  await b.close(); s.close(); console.log(bad ? 'FEEL FEHLER ' + bad : 'FEEL OK'); process.exit(bad ? 1 : 0);
});
