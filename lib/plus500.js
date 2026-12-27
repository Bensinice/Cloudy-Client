// Dritte Runde (Punkte 151 bis 650): Launcher-Funktionen, die Dateien lesen. Nur lokal, nichts geht ins Netz.
const fs = require('fs'), path = require('path');
const NBT = require('./nbt'), T = NBT.T;
module.exports = (F, { dirs, saves, wdir, lvl, allWorlds, gameDir, root, okV, bv, free, qstat, app, win }) => {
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
};
