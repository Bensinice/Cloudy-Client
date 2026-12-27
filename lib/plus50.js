// Neue Launcher-Funktionen: Welten-Backup, Mod-Updates fuer alle Versionen, Mod-Konflikte, Aufraeumen, RAM-Empfehlung.
// Alles laeuft nur lokal. Geloescht wird nur, was in CLEAN steht, und nur nach einem Klick.
const fs = require('fs'), fsp = fs.promises, path = require('path'), os = require('os');
const { openZip } = require('./zipread'); const { matches } = require('./modcompat');
const J = b => { try { return JSON.parse(String(b).replace(/^\uFEFF/, '')); } catch { return null; } };

// Bekannte Paare, die sich nicht vertragen (Fabric-IDs), auch wenn die Mods es selbst nicht angeben
const PAIRS = [['optifabric', 'sodium'], ['optifabric', 'iris'], ['optifabric', 'indium'], ['optifabric', 'lithium'], ['optifabric', 'immediatelyfast'], ['sodium', 'vulkanmod'], ['sodium', 'canvas'], ['iris', 'vulkanmod'], ['iris', 'canvas'], ['phosphor', 'starlight'], ['lithium', 'canary'], ['xaerominimapfair', 'xaerominimap'], ['voxelmap', 'xaerominimap'], ['journeymap', 'xaerominimap'], ['journeymap', 'voxelmap']];

module.exports = ({ ipcMain, root, gameDir, modsDir, bv, busy, shell, updateMods }) => {
  const bakRoot = path.join(root, 'cloudy-backups'), safe = s => path.basename(String(s || '')), keyOk = v => /^[\w.~+ -]{1,60}$/.test(String(v || '')) && !String(v).includes('..');
  async function size(p, depth = 12) { let n = 0; try { const st = await fsp.lstat(p); if (st.isSymbolicLink()) return 0; if (!st.isDirectory()) return st.size; if (depth < 0) return 0; for (const f of await fsp.readdir(p)) n += await size(path.join(p, f), depth - 1); } catch {} return n; }
  const dirs = p => { try { return fs.readdirSync(p, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name); } catch { return []; } };
  const h = (n, f) => ipcMain.handle(n, async (_e, ...a) => { try { return await f(...a); } catch (e) { return { ok: false, error: String(e && e.code === 'ENOSPC' ? 'Deine Festplatte ist voll.' : e && e.message || e).slice(0, 200) }; } });

  // ---- Welten ----
  const worlds = () => dirs(path.join(root, 'instances')).flatMap(v => dirs(path.join(gameDir(v), 'saves')).filter(w => fs.existsSync(path.join(gameDir(v), 'saves', w, 'level.dat'))).map(w => ({ v, w })));
  const baks = (v, w) => dirs(path.join(bakRoot, v, w)).filter(n => /^\d{13}$/.test(n)).sort().reverse();
  // Welten, die in Minecraft gelöscht wurden, aber noch eine Sicherung haben: gerade dann braucht man sie
  const gone = () => dirs(bakRoot).flatMap(v => dirs(path.join(bakRoot, v)).filter(w => baks(v, w).length && !fs.existsSync(path.join(gameDir(v), 'saves', w, 'level.dat'))).map(w => ({ v, w, gone: true, size: 0, played: +baks(v, w)[0], baks: baks(v, w).map(Number) })));
  h('worldList', async () => ({ ok: true, list: (await Promise.all(worlds().map(async x => ({ ...x, played: fs.statSync(path.join(gameDir(x.v), 'saves', x.w, 'level.dat')).mtimeMs, size: await size(path.join(gameDir(x.v), 'saves', x.w)), baks: baks(x.v, x.w).map(Number) })))).sort((a, b) => b.played - a.played).concat(gone()) }));
  const move = async (a, b) => { for (let i = 0; ; i++) try { return await fsp.rename(a, b); } catch (e) { if (i > 6 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e; await new Promise(r => setTimeout(r, 250 * (i + 1))); } }; // Virenscanner halten Dateien oft kurz fest
  async function backup(v, w) {
    const src = path.join(gameDir(v), 'saves', w), t = String(Date.now()), dst = path.join(bakRoot, v, w, t), tmp = dst + '.neu';
    if (!fs.existsSync(path.join(src, 'level.dat'))) throw new Error('Diese Welt gibt es nicht mehr.');
    try { await fsp.cp(src, tmp, { recursive: true, filter: s => path.basename(s) !== 'session.lock' }); await move(tmp, dst); } catch (e) { await fsp.rm(tmp, { recursive: true, force: true }); throw e; }
    for (const old of baks(v, w).slice(5)) await fsp.rm(path.join(bakRoot, v, w, old), { recursive: true, force: true }); // die 5 neuesten bleiben
    return +t;
  }
  const args = (v, w) => { v = safe(v); w = safe(w); if (!keyOk(v) || !w || w === '.' || w === '..') throw new Error('Ungültiger Name.'); if (busy()) throw new Error('Schließe zuerst Minecraft.'); return [v, w]; };
  h('worldBackup', async o => ({ ok: true, t: await backup(...args(o.v, o.w)) }));
  h('worldRestore', async o => {
    const [v, w] = args(o.v, o.w), t = safe(String(o.t)), src = path.join(bakRoot, v, w, t), dst = path.join(gameDir(v), 'saves', w), tmp = dst + '.neu';
    if (!/^\d{13}$/.test(t) || !fs.existsSync(path.join(src, 'level.dat'))) throw new Error('Diese Sicherung gibt es nicht mehr.');
    await fsp.rm(tmp, { recursive: true, force: true }); await fsp.cp(src, tmp, { recursive: true });
    let keep = ''; if (fs.existsSync(dst)) { keep = path.join(bakRoot, v, w, String(Date.now())); fs.mkdirSync(path.dirname(keep), { recursive: true }); await move(dst, keep); } // der jetzige Stand wird selbst zur Sicherung
    try { await move(tmp, dst); } catch (e) { if (keep) await move(keep, dst).catch(() => {}); throw e; } /* klappt es nicht, kommt die alte Welt zurück an ihren Platz */ return { ok: true };
  });
  h('backupFolder', () => { fs.mkdirSync(bakRoot, { recursive: true }); return shell.openPath(bakRoot); });

  // ---- Mod-Updates fuer alle Versionen ----
  h('modsUpdateAll', async () => { if (busy()) throw new Error('Schließe zuerst Minecraft.'); const out = []; for (const v of dirs(path.join(root, 'instances'))) { let has = false; try { has = fs.readdirSync(modsDir(v)).some(f => f.endsWith('.jar')); } catch {} if (!has) continue; try { out.push({ v, n: await updateMods(v) }); } catch { out.push({ v, n: 0, fail: true }); } } return { ok: true, list: out }; });

  // ---- Mod-Konflikte ----
  function readMods(v) { let l = []; try { l = fs.readdirSync(modsDir(v)).filter(f => f.endsWith('.jar')); } catch {} const o = []; for (const f of l) { let z; try { z = openZip(path.join(modsDir(v), f)); const j = z.has('fabric.mod.json') && J(z.read('fabric.mod.json')); if (j && j.id) o.push({ f, id: j.id, name: typeof j.name === 'string' ? j.name : j.id, ver: String(j.version || ''), prov: j.provides || [], breaks: j.breaks || {}, depends: j.depends || {} }); else if (/optifine/i.test(f)) o.push({ f, id: 'optifabric', name: 'OptiFine', ver: '', prov: [], breaks: {}, depends: {} }); } catch {} finally { try { z && z.close(); } catch {} } } return o; }
  h('modConflicts', async v => {
    if (!keyOk(v)) throw new Error('Ungültiger Name.');
    const L = readMods(v), by = new Map(); const out = [], seen = new Set();
    const add = (a, b, why) => { const k = [a.f, b.f].sort().join('|'); if (a !== b && !seen.has(k)) { seen.add(k); out.push({ kind: 'pair', why, a: { f: a.f, name: a.name }, b: { f: b.f, name: b.name } }); } };
    for (const m of L) for (const id of [m.id, ...m.prov]) { if (by.has(id) && by.get(id).id === m.id) add(by.get(id), m, 'double'); else by.set(id, m); }
    for (const [x, y] of PAIRS) if (by.has(x) && by.has(y)) add(by.get(x), by.get(y), 'known');
    for (const m of L) for (const [id, r] of Object.entries(m.breaks)) { const b = by.get(id); if (b && (!b.ver || b.ver.includes('$') ? r === '*' : matches(b.ver.split('+')[0], r))) add(m, b, 'breaks'); }
    for (const m of L) for (const id of Object.keys(m.depends)) if (/^fabric-api$|^fabric$/.test(id) && !by.has('fabric-api') && !by.has('fabric') && !out.some(o => o.kind === 'missing')) out.push({ kind: 'missing', need: 'Fabric API', a: { f: m.f, name: m.name } });
    return { ok: true, list: out.slice(0, 12) };
  });

  // ---- Aufraeumen: nur Dinge, die Minecraft oder Cloudy selbst wieder anlegt ----
  const old = 14 * 864e5, now = () => Date.now();
  function cleanPaths(kind) {
    const inst = dirs(path.join(root, 'instances')), o = [], files = (d, re, age = 0) => { try { for (const f of fs.readdirSync(d)) if (re.test(f) && now() - fs.statSync(path.join(d, f)).mtimeMs >= age) o.push(path.join(d, f)); } catch {} };
    if (kind === 'logs') for (const v of inst) { files(path.join(gameDir(v), 'logs'), /\.(gz|log)$/, 864e5); files(path.join(gameDir(v), 'crash-reports'), /\.txt$/, old); files(gameDir(v), /^hs_err_pid.*\.log$/, old); }
    if (kind === 'logs') files(root, /^hs_err_pid.*\.log$/, old);
    if (kind === 'versions') { const used = new Set(inst.map(bv)); for (const d of dirs(path.join(root, 'versions'))) { const m = /^fabric-loader-.+-([\d][\w.]*)$/.exec(d), id = m ? m[1] : d; const g = path.join(root, 'instances', id); let last = 0; try { last = fs.statSync(g).mtimeMs; } catch {} if (inst.some(k => k.startsWith(id + '~'))) continue; if (!used.has(id) || now() - last > 60 * 864e5) { const p = path.join(root, 'versions', d); if (now() - fs.statSync(p).mtimeMs > 30 * 864e5) o.push(p); } } }
    if (kind === 'cache') for (const v of inst) for (const n of ['server-resource-packs', 'downloads', '.mixin.out']) { const p = path.join(gameDir(v), n); if (fs.existsSync(p)) o.push(p); }
    if (kind === 'off') for (const v of inst) files(modsDir(v), /\.jar\.disabled$/, 60 * 864e5);
    return o;
  }
  const KINDS = ['versions', 'cache', 'logs', 'off'];
  h('diskScan', async () => { const out = {}; for (const k of KINDS) { const p = cleanPaths(k); let n = 0; for (const f of p) n += await size(f); out[k] = { size: n, count: p.length }; } let free = 0; try { const s = await fsp.statfs(root); free = s.bavail * s.bsize; } catch {} return { ok: true, items: out, backups: await size(bakRoot), total: await size(root), free }; });
  h('diskClean', async kinds => { if (busy()) throw new Error('Schließe zuerst Minecraft.'); let freed = 0; for (const k of KINDS) if (Array.isArray(kinds) && kinds.includes(k)) for (const p of cleanPaths(k)) { const n = await size(p); try { if (k === 'off') await shell.trashItem(p); else await fsp.rm(p, { recursive: true, force: true }); freed += n; } catch {} } return { ok: true, freed }; });

  // ---- RAM-Empfehlung ----
  h('ramAdvice', async v => { const gb = os.totalmem() / 2 ** 30; let mods = 0; try { mods = fs.readdirSync(modsDir(safe(v))).filter(f => f.endsWith('.jar')).length; } catch {} let r = gb < 6 ? 2 : gb < 9 ? 3 : gb < 13 ? 4 : gb < 20 ? 5 : 6; if (mods > 40) r += 2; if (mods > 120) r += 2; r = Math.max(2, Math.min(r, Math.floor(gb * .55), 12)); return { ok: true, gb: Math.round(gb), mods, ram: r }; });
};
