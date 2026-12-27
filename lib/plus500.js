// Dritte Runde (Punkte 151 bis 650): Launcher-Funktionen, die Dateien lesen. Nur lokal, nichts geht ins Netz.
const fs = require('fs'), path = require('path');
module.exports = (F, { dirs, saves, wdir, lvl, allWorlds, gameDir, root, okV }) => {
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
};
