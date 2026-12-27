// Baut aus den Quellen fuer die neueste 26.x-Version ein Projekt fuer eine aeltere: node client-26/port.js 26.3 [Zielordner]
// ports/<Version>.js = { mc, fabric, api, range, rules: [[Datei|'*', alt, neu]], drop: [Mixins] }; ports/<Version>/ = ganze Dateien, die dort anders sind.
'use strict';
const fs = require('fs'), path = require('path');
/** src: Ordner, in dem client-src liegt (Launcher baut aus einer Kopie). */
function port(v, target, src) {
const P = require('./ports/' + v + '.js'), here = __dirname, out = path.resolve(target || path.join(here, 'build', 'port-' + v));
fs.rmSync(path.join(out, 'src'), { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
fs.cpSync(path.join(here, 'src'), path.join(out, 'src'), { recursive: true });
const root = path.join(out, 'src/main/java/app/cloudy/client'), files = [];
(function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (p.endsWith('.java')) files.push(p); } })(root);
for (const o of [...(P.own || []), v]) { const d = path.join(here, 'ports', o); if (fs.existsSync(d)) fs.cpSync(d, root, { recursive: true }); }
let miss = 0;
for (const [f, a, b] of P.rules) {
  let hit = 0;
  for (const p of files) { if (f !== '*' && path.relative(root, p).replace(/\\/g, '/') !== f) continue; const s = fs.readFileSync(p, 'utf8'), n = s.split(a).join(b); if (n !== s) { fs.writeFileSync(p, n); hit++; } }
  if (!hit) { miss++; console.error('Regel greift nicht: ' + f + ' :: ' + String(a).slice(0, 90)); }
}
const res = path.join(out, 'src/main/resources');
for (const f of fs.readdirSync(res).filter(x => x.endsWith('.mixins.json'))) { const j = JSON.parse(fs.readFileSync(path.join(res, f), 'utf8')); for (const k of ['client', 'mixins']) if (j[k]) j[k] = j[k].filter(m => !(P.drop || []).includes(m)); fs.writeFileSync(path.join(res, f), JSON.stringify(j, null, 2)); }
for (const m of P.drop || []) fs.rmSync(path.join(root, 'mixin', m + '.java'), { force: true });
const fm = path.join(res, 'fabric.mod.json'); fs.writeFileSync(fm, fs.readFileSync(fm, 'utf8').replace('>=26.4.1 <26.5', P.range));
let g = fs.readFileSync(path.join(here, 'gradle.properties'), 'utf8').replace(/minecraft_version=.*/, 'minecraft_version=' + P.mc).replace(/fabric_version=.*/, 'fabric_version=' + P.api); fs.writeFileSync(path.join(out, 'gradle.properties'), g);
fs.writeFileSync(path.join(out, 'build.gradle'), fs.readFileSync(path.join(here, 'build.gradle'), 'utf8').replace("'../client-src/", "'" + path.join(src || path.join(here, '..'), 'client-src').replace(/\\/g, '/') + '/'));
fs.copyFileSync(path.join(here, 'settings.gradle'), path.join(out, 'settings.gradle'));
return { out, miss };
}
module.exports = { port };
if (require.main === module) process.exit(port(process.argv[2], process.argv[3]).miss ? 1 : 0);
