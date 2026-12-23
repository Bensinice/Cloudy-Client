// Schnellstart: volle Prüfung nur beim ersten Mal, danach nur, wenn etwas fehlt. Aufruf: node scripts/test-fastassets.js
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const fa = require('../lib/fastassets'), root = fs.mkdtempSync(path.join(os.tmpdir(), 'cloudy-fa-')), A = path.join(root, 'assets');
const hash = 'ab' + '0'.repeat(38), obj = path.join(A, 'objects', 'ab', hash), idx = path.join(A, 'indexes', 'v.json');
fs.mkdirSync(path.dirname(obj), { recursive: true }); fs.mkdirSync(path.dirname(idx), { recursive: true });
fs.writeFileSync(idx, JSON.stringify({ objects: { a: { hash, size: 3 } } }));
let full = 0, write = 'abc'; class H { constructor() { this.options = { root, version: { number: 'v' } }; } isLegacy() { return false; } async getAssets() { full++; fs.writeFileSync(obj, write); } }
fa.install(H); const run = async () => { const n = full; await new H().getAssets(); return full - n; };
(async () => {
  write = 'a'; assert.equal(await run(), 1); assert.equal(await run(), 1, 'halb geladene Datei darf nicht als geprüft gelten');
  write = 'abc'; assert.equal(await run(), 1); assert.equal(await run(), 0, 'zweiter Start ohne volle Prüfung');
  fs.rmSync(obj); assert.equal(await run(), 1, 'fehlende Datei -> volle Prüfung'); assert.equal(await run(), 0);
  fa.reset(root); assert.equal(await run(), 1, 'Reparieren -> volle Prüfung');
  fs.rmSync(root, { recursive: true, force: true }); console.log('FASTASSETS OK');
})();
