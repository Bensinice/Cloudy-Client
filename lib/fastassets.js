// Schneller Start: minecraft-launcher-core berechnet bei jedem Start die Prüfsumme aller rund 4000 Spieldateien (mehrere Sekunden).
// Nach einer vollständigen Prüfung reicht ein Blick, ob noch alle Dateien da sind. Zurücksetzen: Sicherer Start oder „Bibliotheken reparieren“.
const fs = require('fs'), path = require('path');
const stamp = f => { const s = fs.statSync(f); return s.size + ':' + Math.round(s.mtimeMs); };
const objects = idx => Object.values(JSON.parse(fs.readFileSync(idx, 'utf8')).objects);

function allThere(dir, list) {
  const seen = new Map();
  return list.every(({ hash }) => {
    const sub = hash.slice(0, 2);
    if (!seen.has(sub)) { let n = []; try { n = fs.readdirSync(path.join(dir, 'objects', sub)); } catch {} seen.set(sub, new Set(n)); }
    return seen.get(sub).has(hash);
  });
}
const sizesOk = (dir, list) => list.every(o => { const s = fs.statSync(path.join(dir, 'objects', o.hash.slice(0, 2), o.hash), { throwIfNoEntry: false }); return s && s.size === o.size; });

function install(Handler) {
  const full = Handler.prototype.getAssets;
  Handler.prototype.getAssets = async function () {
    const dir = path.join(this.options.root, 'assets'), idx = path.join(dir, 'indexes', (this.options.version.custom || this.options.version.number) + '.json'), mark = idx + '.ok';
    if (!this.isLegacy()) try {
      if (fs.readFileSync(mark, 'utf8') === stamp(idx) && allThere(dir, objects(idx))) return;
    } catch {}
    await full.call(this);
    try { if (sizesOk(dir, objects(idx))) fs.writeFileSync(mark, stamp(idx)); } catch {}
  };
}
function reset(root) {
  const d = path.join(root, 'assets', 'indexes');
  try { for (const f of fs.readdirSync(d)) if (f.endsWith('.ok')) fs.rmSync(path.join(d, f), { force: true }); } catch {}
}
module.exports = { install, reset };
