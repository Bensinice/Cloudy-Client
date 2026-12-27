// Dritte Runde (Punkte 151 bis 650): Launcher-Funktionen, die Dateien lesen. Nur lokal, nichts geht ins Netz.
const fs = require('fs'), path = require('path');
const NBT = require('./nbt'), T = NBT.T;
module.exports = (F, { dirs, saves, wdir, lvl, allWorlds, gameDir, root, okV, bv, free, qstat, app, win, J, W, calm, safe, modsDir, zipDir, dialog }) => {
  const shotDir = v => path.join(gameDir(v), 'screenshots');
  // ---- 157: Bilder vom selben Tag in frueheren Jahren ----
  F.shotsOnDay = () => {
    const n = new Date(), out = [];
    for (const v of dirs(path.join(root, 'instances'))) { if (!okV(v)) continue; let l = []; try { l = fs.readdirSync(shotDir(v)); } catch { continue; }
      for (const f of l) { if (!/\.(png|jpe?g)$/i.test(f)) continue; const m = /^(\d{4})-(\d\d)-(\d\d)_/.exec(f); let d; if (m) d = new Date(+m[1], m[2] - 1, +m[3]); else { try { d = fs.statSync(path.join(shotDir(v), f)).mtime; } catch { continue; } }
        if (d.getMonth() === n.getMonth() && d.getDate() === n.getDate() && d.getFullYear() < n.getFullYear()) out.push({ v, f, y: d.getFullYear() }); } }
    return out.sort((a, b) => b.y - a.y).slice(0, 24);
  };
  // ---- 161/242/247: Wetter und Uhr einer Welt, so wie sie zuletzt gespeichert wurde ----
  F.worldSky = a => {
    const x = a && a.w ? { v: a.v, w: a.w } : allWorlds()[0]; if (!x) return null; const d = wdir(x.v, x.w), l = lvl(d); if (!Object.keys(l).length) return null;
    const n = k => Number(l[k] || 0), tick = l.DayTime === undefined ? n('Time') : n('DayTime'), th = !!n('thundering') && !!n('raining');
    const known = l.raining !== undefined; // 26.x speichert Wetter und Uhr woanders: dann lieber nichts behaupten
    return { v: x.v, w: x.w, name: String(l.LevelName || x.w).slice(0, 60), known, kind: th ? 'thunder' : n('raining') ? 'rain' : 'clear', left: n('raining') ? n('rainTime') : n('clearWeatherTime') || n('rainTime'), clock: l.DayTime !== undefined, day: Math.floor(tick / 24000) + 1, time: ((tick % 24000) + 24000) % 24000 };
  };
  // ---- 178: was in dieser Runde passiert ist (die Mod zaehlt mit, die Datei wird bei jedem Start neu angelegt) ----
  F.round = () => { try { const j = JSON.parse(fs.readFileSync(qstat(), 'utf8')), o = {}; for (const [k, v] of Object.entries(j.d || {})) if (/^[a-z_]{1,24}$/i.test(k) && +v > 0) o[k] = Math.floor(+v); return o; } catch { return {}; } };
  // ---- 188/189: neue normale Welt, sofort startklar. seed leer = Zufall, biome = Welt aus nur einem Biom ----
  const THEME = { snow: 'snowy_plains', jungle: 'jungle', cherry: 'cherry_grove', desert: 'desert', mushroom: 'mushroom_fields', forest: 'flower_forest' };
  F.newWorld = ({ v, name, theme, seed, keep, easy }) => {
    const m = /^1\.21\.(\d+)$/.exec(bv(v)); if (!okV(v) || !((m && +m[1] >= 4) || +bv(v).split('.')[0] >= 26)) throw new Error('Das geht ab Minecraft 1.21.4.');
    const nm = free(v, String(name || 'Neue Welt').replace(/[<>:"|?*\\/.\x00-\x1f]/g, '').trim().slice(0, 40) || 'Neue Welt'), d = path.join(saves(v), nm), noise = (s, b) => ({ type: 'minecraft:noise', settings: 'minecraft:' + s, biome_source: b });
    let sd = 0n; const t = String(seed || '').trim(); if (/^-?\d{1,18}$/.test(t)) sd = BigInt(t); else if (t) { let h = 0; for (const c of t) h = (Math.imul(31, h) + c.charCodeAt(0)) | 0; sd = BigInt(h); } else sd = BigInt(Math.floor(Math.random() * 9e15));
    const src = THEME[theme] ? { type: 'minecraft:fixed', biome: 'minecraft:' + THEME[theme] } : { type: 'minecraft:multi_noise', preset: 'minecraft:overworld' };
    const Data = { DataVersion: T.int(4189), version: T.int(19133), LevelName: nm, GameType: T.int(0), Difficulty: T.byte(easy ? 1 : 2), hardcore: T.byte(0), allowCommands: T.byte(0), initialized: T.byte(0), Time: T.long(0), DayTime: T.long(0), LastPlayed: T.long(Date.now()), Version: { Id: T.int(4189), Name: '1.21.4', Series: 'main', Snapshot: T.byte(0) }, GameRules: keep ? { keepInventory: 'true' } : {}, DataPacks: { Enabled: T.list(['vanilla']), Disabled: T.list([]) },
      WorldGenSettings: { seed: T.long(sd), generate_features: T.byte(1), bonus_chest: T.byte(0), dimensions: { 'minecraft:overworld': { type: 'minecraft:overworld', generator: noise('overworld', src) }, 'minecraft:the_nether': { type: 'minecraft:the_nether', generator: noise('nether', { type: 'minecraft:multi_noise', preset: 'minecraft:nether' }) }, 'minecraft:the_end': { type: 'minecraft:the_end', generator: noise('end', { type: 'minecraft:the_end' }) } } } };
    fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'level.dat'), NBT.write({ Data })); return { name: nm, seed: String(sd) };
  };
  F.winMin = () => { const w = win(); if (w) w.minimize(); }; F.quit = () => { setTimeout(() => app.quit(), 200); };
  // ---- 187: einmal sparsam starten; beim naechsten Aufruf von saverOff steht alles wieder wie vorher ----
  const optF = v => path.join(gameDir(v), 'options.txt'), LOW = { renderDistance: '6', simulationDistance: '5', maxFps: '30', graphicsMode: '0', graphicsPreset: '"fast"' };
  F.saver = ({ v }) => { if (!okV(v)) throw new Error('Ungültiger Name.'); const f = optF(v); if (!fs.existsSync(f)) return {}; const t = fs.readFileSync(f, 'utf8'), old = {}; const n = t.split(/\r?\n/).map(l => { const k = l.split(':')[0]; if (!(k in LOW)) return l; old[k] = l.slice(k.length + 1); return k + ':' + LOW[k]; }).join('\n'); if (!fs.existsSync(f + '.akku')) fs.writeFileSync(f + '.akku', JSON.stringify(old)); fs.writeFileSync(f, n); return {}; };
  F.saverOff = v => { const f = optF(v); if (!okV(v) || !fs.existsSync(f + '.akku')) return; try { const old = JSON.parse(fs.readFileSync(f + '.akku', 'utf8')); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').split(/\r?\n/).map(l => { const k = l.split(':')[0]; return k in old && l === k + ':' + LOW[k] ? k + ':' + old[k] : l; }).join('\n')); } catch {} fs.rmSync(f + '.akku', { force: true }); };

  // ==== Versionen (191 bis 210) ====
  const fsp = fs.promises, crypto = require('crypto'), { openZip } = require('./zipread'), modrinth = 'https://api.modrinth.com/v2/', UA = { 'User-Agent': 'cloudy-launcher' };
  const inst = v => { if (!okV(v)) throw new Error('Ungültiger Name.'); return gameDir(v); }, frozen = () => J('eingefroren.json', []);
  F.frozen = frozen; F.isFrozen = v => frozen().includes(String(v)); F.freeze = ({ v, on }) => { inst(v); W('eingefroren.json', [...new Set([...frozen().filter(x => x !== v), ...(on ? [v] : [])])]); return frozen(); };
  // ---- 201/202: welche Mods es fuer eine andere Version schon gibt (Modrinth erkennt sie an der Pruefsumme) ----
  const sha = async f => crypto.createHash('sha1').update(await fsp.readFile(f)).digest('hex'), jars = v => { try { return fs.readdirSync(modsDir(v)).filter(f => /\.jar$/.test(f) && !/^cloudy-client/.test(f)); } catch { return []; } };
  const lookup = async (v, to) => { const l = jars(v), h = {}; for (const f of l) h[await sha(path.join(modsDir(v), f))] = f; if (!l.length) return { l, h, r: {} }; const r = await fetch(modrinth + 'version_files/update', { method: 'POST', headers: { ...UA, 'Content-Type': 'application/json' }, body: JSON.stringify({ hashes: Object.keys(h), algorithm: 'sha1', loaders: ['fabric'], game_versions: [bv(to)] }), signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('Modrinth ist gerade nicht erreichbar.'); return { l, h, r: await r.json() }; };
  F.modsReady = async ({ v, to }) => { inst(v); inst(to); const { h, r } = await lookup(v, to); return { yes: Object.keys(h).filter(k => r[k]).map(k => h[k]), no: Object.keys(h).filter(k => !r[k]).map(k => h[k]) }; };
  F.move = async ({ v, to, worlds, mods }) => {
    calm(); const a = inst(v), b = inst(to); if (a === b) throw new Error('Nimm eine andere Version.'); await fsp.mkdir(b, { recursive: true }); const out = { worlds: 0, mods: 0, no: [] };
    for (const f of ['options.txt', 'servers.dat']) if (fs.existsSync(path.join(a, f)) && !fs.existsSync(path.join(b, f))) await fsp.copyFile(path.join(a, f), path.join(b, f));
    for (const d of ['resourcepacks', 'shaderpacks', 'config']) if (fs.existsSync(path.join(a, d))) await fsp.cp(path.join(a, d), path.join(b, d), { recursive: true, force: false, errorOnExist: false });
    if (worlds) for (const w of dirs(saves(v))) if (fs.existsSync(path.join(saves(v), w, 'level.dat'))) { await F.worldCopy({ v, w, to }); out.worlds++; }
    if (mods) { const { h, r } = await lookup(v, to); await fsp.mkdir(modsDir(to), { recursive: true }); for (const k of Object.keys(h)) { const x = r[k] && (r[k].files.find(y => y.primary) || r[k].files[0]); if (!x || !/^https:\/\/cdn\.modrinth\.com\//.test(x.url)) { out.no.push(h[k]); continue; } const n = safe(x.filename), dst = path.join(modsDir(to), n); if (!/\.jar$/.test(n)) { out.no.push(h[k]); continue; } if (fs.existsSync(dst) && await sha(dst) === x.hashes.sha1) { out.mods++; continue; } const q = await fetch(x.url, { headers: UA, signal: AbortSignal.timeout(120000) }), buf = q.ok ? Buffer.from(await q.arrayBuffer()) : null; if (!buf || crypto.createHash('sha1').update(buf).digest('hex') !== x.hashes.sha1) { out.no.push(h[k]); continue; } await fsp.writeFile(dst + '.neu', buf); await fsp.rename(dst + '.neu', dst); out.mods++; } }
    return out;
  };
  // ---- 204: lange nicht gespielte Versionen klein packen. Der Ordner wird erst entfernt, wenn jede Datei im Paket geprueft ist ----
  const bed = path.join(root, 'schlafend'), files = async (d, rel = '') => { const o = []; for (const e of await fsp.readdir(d, { withFileTypes: true })) { const r = rel ? rel + '/' + e.name : e.name; if (e.isSymbolicLink()) throw new Error('In diesem Ordner liegt eine Verknüpfung. Er bleibt lieber, wie er ist.'); if (e.isDirectory()) o.push(...await files(path.join(d, e.name), r)); else o.push(r); } return o; };
  const size = async d => { let n = 0; for (const f of await files(d).catch(() => [])) try { n += (await fsp.stat(path.join(d, f))).size; } catch {} return n; };
  F.sleepList = async () => { const o = []; for (const v of dirs(path.join(root, 'instances'))) { const d = gameDir(v); o.push({ v, size: await size(d), t: fs.statSync(d).mtimeMs }); } const z = []; try { for (const f of fs.readdirSync(bed)) if (f.endsWith('.zip')) z.push({ v: f.slice(0, -4), size: fs.statSync(path.join(bed, f)).size }); } catch {} return { awake: o.sort((a, b) => a.t - b.t), asleep: z }; };
  F.sleep = async ({ v }) => {
    calm(); const d = inst(v), out = path.join(bed, safe(v) + '.zip'), tmp = out + '.neu'; if (!fs.existsSync(d)) throw new Error('Diese Version ist nicht da.'); if (fs.existsSync(out)) throw new Error('Diese Version schläft schon.'); await fsp.mkdir(bed, { recursive: true }); const l = await files(d); let z;
    try { await zipDir(d, tmp, 'i', () => false); z = openZip(tmp); for (const f of l) { const b = z.read('i/' + f, 2 ** 31), a = await fsp.readFile(path.join(d, f)); if (!b || !a.equals(b)) throw new Error('Beim Packen ging etwas schief. Es wurde nichts verändert.'); } } catch (e) { z && z.close(); await fsp.rm(tmp, { force: true }); throw e; } z.close();
    if ((await files(d)).length !== l.length) { await fsp.rm(tmp, { force: true }); throw new Error('Der Ordner hat sich gerade geändert. Versuch es gleich noch einmal.'); } await fsp.rename(tmp, out); await fsp.rm(d, { recursive: true, force: true, maxRetries: 4 }); return { size: fs.statSync(out).size };
  };
  F.wake = async ({ v }) => {
    calm(); const d = inst(v), f = path.join(bed, safe(v) + '.zip'); if (!fs.existsSync(f)) throw new Error('Diese Version schläft nicht.'); if (fs.existsSync(d) && fs.readdirSync(d).length) throw new Error('Für diese Version gibt es schon einen neuen Ordner. Benenne ihn zuerst um.'); const tmp = d + '.wach', z = openZip(f); await fsp.rm(tmp, { recursive: true, force: true });
    try { for (const n of z.names()) { const r = path.normalize(n.replace(/^i\//, '')); if (r.startsWith('..') || path.isAbsolute(r)) throw new Error('Das Paket ist beschädigt.'); const b = z.read(n, 2 ** 31); if (!b) throw new Error('Das Paket ist beschädigt.'); const q = path.join(tmp, r); await fsp.mkdir(path.dirname(q), { recursive: true }); await fsp.writeFile(q, b); } } catch (e) { z.close(); await fsp.rm(tmp, { recursive: true, force: true }); throw e; } z.close(); await fsp.mkdir(tmp, { recursive: true }); try { fs.rmdirSync(d); } catch {} await fsp.rename(tmp, d); await fsp.rm(f, { force: true }); return {};
  };
  // ---- 208: Versionen, Welten und Einstellungen auf einen USB-Stick ----
  F.usb = async ({ list }) => { calm(); const r = await dialog.showOpenDialog(win(), { properties: ['openDirectory', 'createDirectory'] }); if (r.canceled || !r.filePaths[0]) return { cancel: true }; const to = path.join(r.filePaths[0], 'Cloudy-Mitnehmen'); if (path.resolve(to).startsWith(path.resolve(root))) throw new Error('Nimm einen Ordner außerhalb von Cloudy.'); let n = 0; for (const v of (Array.isArray(list) ? list : []).slice(0, 40)) { const d = inst(v); if (!fs.existsSync(d)) continue; await fsp.cp(d, path.join(to, 'instances', safe(v)), { recursive: true, filter: s => !['logs', 'crash-reports'].includes(path.relative(d, s).split(path.sep)[0]) }); n++; } await fsp.writeFile(path.join(to, 'LIES-MICH.txt'), 'Am anderen PC in Cloudy: Alle Funktionen, "Alles auf USB-Stick", "Vom Stick holen".\r\n'); return { n, to }; };
  F.usbTake = async () => { calm(); const r = await dialog.showOpenDialog(win(), { properties: ['openDirectory'] }); if (r.canceled || !r.filePaths[0]) return { cancel: true }; const c = [r.filePaths[0], path.join(r.filePaths[0], 'Cloudy-Mitnehmen')].map(x => path.join(x, 'instances')).find(x => fs.existsSync(x)); if (!c) throw new Error('Hier liegt kein Cloudy zum Mitnehmen.'); const out = []; for (const v of dirs(c)) { if (!okV(v)) continue; let k = v; if (fs.existsSync(gameDir(v))) k = bv(v) + '~' + crypto.randomBytes(3).toString('hex').slice(0, 5); await fsp.cp(path.join(c, v), gameDir(k), { recursive: true }); out.push({ from: v, v: k }); } return { out }; };
};
