// Prueft lib/plus500.js mit einem Wegwerf-Ordner (kein Electron noetig)
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), NBT = require('../lib/nbt');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cloudy500-')), udir = path.join(root, 'u'), H = {}; fs.mkdirSync(udir);
const gameDir = v => path.join(root, 'instances', v), qf = path.join(root, 'q.json');
const F = require('../lib/plus96')({ ipcMain: { handle: (k, f) => { H[k] = f; } }, app: { getPath: () => udir, on() {}, quit() {} }, root, gameDir, modsDir: v => path.join(gameDir(v), 'mods'), bv: v => v.split('~')[0], busy: () => false, shell: {}, dialog: {}, win: () => null, send() {}, NET: {}, spawnPlay: () => null, addSkin: () => '', qstat: () => qf });
const x = (n, a) => H.x9(null, n, a), ok = async (n, f) => { await f(); console.log('ok', n); };
(async () => {
  fs.mkdirSync(path.join(gameDir('1.21.4'), 'screenshots'), { recursive: true });
  await ok('Neue Welt', async () => {
    const r = await x('newWorld', { v: '1.21.4', name: '../Meine: Welt', keep: true, seed: 'hallo' }); assert(r.ok, r.error); assert.strictEqual(r.r.name, 'Meine Welt');
    const d = NBT.parse(fs.readFileSync(path.join(gameDir('1.21.4'), 'saves', 'Meine Welt', 'level.dat'))).Data; assert.strictEqual(d.LevelName, 'Meine Welt'); assert.strictEqual(d.GameRules.keepInventory, 'true'); assert.strictEqual(String(d.WorldGenSettings.seed), '99043158');
    const q = await x('newWorld', { v: '1.21.4', name: 'Meine Welt', theme: 'snow' }); assert.strictEqual(q.r.name, 'Meine Welt 2'); assert(!(await x('newWorld', { v: '1.20.1' })).ok); });
  await ok('Wetter der Welt', async () => { const r = await x('worldSky', { v: '1.21.4', w: 'Meine Welt' }); assert(r.ok, r.error); assert.strictEqual(r.r.known, false); assert.strictEqual(r.r.day, 1); });
  await ok('Bilder vom selben Tag', async () => { const n = new Date(), p = k => String(k).padStart(2, '0'), md = `${p(n.getMonth() + 1)}-${p(n.getDate())}`; for (const f of [`${n.getFullYear() - 1}-${md}_10.00.00.png`, `${n.getFullYear()}-${md}_10.00.00.png`, '2020-01-32_1.png']) fs.writeFileSync(path.join(gameDir('1.21.4'), 'screenshots', f), 'x'); const r = await x('shotsOnDay'); assert.strictEqual(r.r.filter(a => a.y === n.getFullYear() - 1).length, 1); assert(!r.r.some(a => a.y === n.getFullYear())); });
  await ok('Runde', async () => { fs.writeFileSync(qf, JSON.stringify({ sid: 'a', d: { walk: 12.7, stone: 0, '<b>': 3 } })); assert.deepStrictEqual((await x('round')).r, { walk: 12 }); });
  await ok('Sparsam starten und zurueck', async () => { const f = path.join(gameDir('1.21.4'), 'options.txt'); fs.writeFileSync(f, 'fov:0.5\nrenderDistance:16\nmaxFps:240\n'); await x('saver', { v: '1.21.4' }); assert(/renderDistance:6\n/.test(fs.readFileSync(f, 'utf8'))); await x('saver', { v: '1.21.4' }); F.saverOff('1.21.4'); assert.strictEqual(fs.readFileSync(f, 'utf8'), 'fov:0.5\nrenderDistance:16\nmaxFps:240\n'); assert(!(await x('saverOff', '1.21.4')).ok); });
  fs.rmSync(root, { recursive: true, force: true });
})().catch(e => { console.error(e); process.exit(1); });
