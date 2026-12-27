// Malt die Bilder der Versions-Karten (assets/versions/*.webp) mit dem echten Himmel aus himmel.js. Aufruf: node scripts/make-verart.js [stimmung ...]
// Braucht Playwright (Chromium) und cwebp oder ffmpeg.
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..'), out = path.join(root, 'assets', 'versions'); fs.mkdirSync(out, { recursive: true });
// b = Lichtstimmung als Grundlage, dann Himmel oben/mitte/Horizont, Sonne, Wolkenlicht, Wolkenschatten, Sterne, p = Teilchen in der Luft
const A = {
  26: ['evening', '#173a86', '#6d8fe2', '#ffd3bd', '#fff0da', '#ffe3d6', '#5d74bd', .25, ''], 21: ['evening', '#17303a', '#4f7d84', '#f2ae72', '#ffdca4', '#ffc795', '#33535c', .3, 'spark'],
  20: ['evening', '#4f78cf', '#dc9fd0', '#ffd9e2', '#fff3ea', '#ffe6f0', '#a874b0', 0, 'petal'], 19: ['night', '#020d13', '#0a3440', '#23858a', '#d8fff6', '#5cc4bd', '#062029', .7, 'glow'],
  18: ['day', '#2b6cb8', '#86c0e8', '#eef8ff', '#ffffff', '#ffffff', '#83aacf', 0, 'snow'], 17: ['evening', '#21184f', '#7253b4', '#e9b6e8', '#fdeaff', '#f1d2fb', '#4a3485', .6, 'spark'],
  16: ['evening', '#170406', '#7a1610', '#ff8a33', '#ffd394', '#ff9350', '#3a0a0c', 0, 'ember'], 15: ['evening', '#3c8bd6', '#f7c56c', '#fff0c0', '#fff7d6', '#fff0cc', '#d09a4e', 0, 'glow'],
  14: ['evening', '#34569a', '#dd9076', '#ffd79a', '#fff0c8', '#ffdcb4', '#8a5866', 0, ''], 13: ['day', '#04345f', '#118bb2', '#a2f0e2', '#f2ffff', '#dcfff7', '#1f7f9c', 0, 'bubble'],
  12: ['evening', '#4f36bb', '#ea6699', '#ffd062', '#fff2c6', '#ffdcc0', '#a24a8c', 0, 'spark'], 11: ['evening', '#1f4537', '#669a74', '#f1dc98', '#fff2c4', '#f6e8bc', '#436b57', 0, ''],
  10: ['evening', '#1f4a88', '#88bbe8', '#ffd2a6', '#ffe9c8', '#ffffff', '#6d92c2', 0, 'snow'], 9: ['night', '#080414', '#2c1a54', '#9a64c6', '#f4e8ff', '#b78ae2', '#170d30', 1, ''],
  8: ['day', '#2376ce', '#86cbf4', '#f2fbff', '#fffbe8', '#ffffff', '#7db0d8', 0, ''], 0: ['evening', '#2a60ab', '#7fb0e4', '#ffe0c4', '#fff4dc', '#ffffff', '#7192c2', 0, ''], snap: ['night', '#070f26', '#223a74', '#7f98d2', '#eef3ff', '#a9bdea', '#16244c', 1, '']
};
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.json': 'application/json' };
(async () => {
  let now = null; const srv = http.createServer((q, r) => {
    const n = decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'), f = path.join(root, n); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    let d = fs.readFileSync(f); r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
    if (n.endsWith('/himmel.js')) { const [b, top, mid, hor, sun, lit, shade, stars] = now; d = String(d).replace(new RegExp(`(${b}: \\{ n: '[^']+',).*?css:`), `$1 top: '${top}', mid: '${mid}', hor: '${hor}', sun: '${sun}', lit: '${lit}', shade: '${shade}', num: '#ffffff', stars: ${stars}, deep: '${shade}', css:`).replace('CAM = [1.75, 1.2', 'CAM = [1.75, 1.45'); }
    r.end(d);
  }); await new Promise(a => srv.listen(0, a));
  const br = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl-egl'] });
  for (const k of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(A)) {
    now = A[k]; const p = await (await br.newContext({ viewport: { width: 1100, height: 600 } })).newPage();
    await p.addInitScript(b => { localStorage.setItem('cloudy.ui2', '1'); localStorage.setItem('cloudy.light', b); localStorage.setItem('version', '"1.21.4"'); const t = { passState: async () => ({ ok: true, plus: true }), gate: async () => ({ ok: true }), libList: async () => [], musicList: async () => [], versions: async () => [], accountGet: async () => ({ ms: false }), on() {} }; window.cloudy = new Proxy(t, { get: (t, k) => k in t ? t[k] : k === 'then' ? undefined : async () => null }); }, now[0]);
    await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction(() => window.go && document.querySelector('#hz'));
    await p.addStyleTag({ content: 'body>*:not(#hz),.app{visibility:hidden!important}#hz{visibility:visible!important}' }); await p.evaluate(() => { document.querySelector('#login').classList.add('off'); go('versions'); }); await p.waitForTimeout(4200);
    await p.evaluate(([kind, seed, sun, moon]) => {
      const W = 1100, H = 600, c = document.createElement('canvas'); c.width = W; c.height = H; c.style.cssText = 'position:fixed;inset:0;z-index:99999;visibility:visible!important'; const g = c.getContext('2d'); let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      const dot = (x, y, R, col, a) => { const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, col + a + ')'); q.addColorStop(.35, col + a * .5 + ')'); q.addColorStop(1, col + '0)'); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); };
      const h = () => `rgba(${[1, 3, 5].map(i => parseInt(sun.slice(i, i + 2), 16))},`, X = W * .7, Y = H * (moon ? .27 : .36), R = moon ? 34 : 44; dot(X, Y, R * 6, h(), moon ? .35 : .6);
      { const q = g.createRadialGradient(X, Y, R * .95, X, Y, R * 1.05); q.addColorStop(0, h() + '1)'); q.addColorStop(1, h() + '0)'); g.fillStyle = q; g.beginPath(); g.arc(X, Y, R * 1.1, 0, 7); g.fill(); }
      const N = { spark: 22, petal: 34, glow: 30, snow: 90, ember: 60, bubble: 34 }[kind] || 0;
      for (let i = 0; i < N; i++) { const x = r() * W, y = r() * H * .9, z = .5 + r();
        if (kind === 'petal') { g.save(); g.translate(x, y); g.rotate(r() * 6.3); g.fillStyle = r() < .5 ? 'rgba(255,150,192,.9)' : 'rgba(255,205,224,.9)'; g.beginPath(); g.ellipse(0, 0, 10 * z, 5 * z, 0, 0, 7); g.fill(); g.restore(); }
        else if (kind === 'bubble') { g.strokeStyle = 'rgba(232,255,255,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 5 + z * 9, 0, 7); g.stroke(); dot(x - z * 3, y - z * 3, 5, 'rgba(255,255,255,', .9); }
        else if (kind === 'snow') dot(x, y, 4 + z * 4, 'rgba(255,255,255,', .95);
        else { const q = kind === 'ember' ? 'rgba(255,176,86,' : kind === 'glow' ? (seed === 19 ? 'rgba(127,245,226,' : 'rgba(255,240,168,') : 'rgba(255,255,255,'; dot(x, y, 14 + z * 12, q, .3); dot(x, y, 3 + z * 3, q, 1); } }
      document.body.append(c);
    }, [now[8], (+k || 7) + (k === '19' ? 0 : 100), now[4], now[0] === 'night']);
    const f = path.join(out, k + '.png'); await p.screenshot({ path: f }); await p.context().close(); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', f, '-vf', 'scale=720:-2:flags=lanczos', '-c:v', 'libwebp', '-quality', '80', f.replace('.png', '.webp')]); fs.unlinkSync(f); console.log(k, fs.statSync(f.replace('.png', '.webp')).size);
  }
  await br.close(); srv.close();
})();
