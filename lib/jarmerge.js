'use strict';
// Setzt die Client-Mod fuer Minecraft 26.x zusammen: Bilder/Modelle/Texte aus dem 1.21.4-Jar + Code aus dem kleinen 26er-Jar.
// So wird das grosse Paket (ueber 70 MB) nicht ein zweites Mal mit jedem Update verschickt. Die Daten werden gepackt uebernommen (schnell).
const fs = require('fs');
function entries(buf) {
  let e = buf.length - 22; const min = Math.max(0, e - 65535);
  while (e >= min && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < min) throw new Error('Kein gültiges Jar.');
  const out = [], n = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16);
  for (let i = 0; i < n; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('Jar beschädigt.');
    const nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), size = buf.readUInt32LE(p + 20), lo = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nl), at = lo + 30 + buf.readUInt16LE(lo + 26) + buf.readUInt16LE(lo + 28);
    if (at + size > buf.length) throw new Error('Jar unvollständig.');
    if (!name.endsWith('/')) out.push({ name, method: buf.readUInt16LE(p + 10), crc: buf.readUInt32LE(p + 16), size, raw: buf.readUInt32LE(p + 24), data: buf.subarray(at, at + size) });
    p += 46 + nl + xl + cl;
  }
  return out;
}
const RES = /^(assets|cloudy-cos)\//; // nur diese Ordner sind in beiden Versionen gleich
function mergeJar(base, code, out) {
  const own = entries(fs.readFileSync(code)), have = new Set(own.map(x => x.name)), all = [...own, ...entries(fs.readFileSync(base)).filter(x => RES.test(x.name) && !/^cloudy-cos\/build-/.test(x.name) && !have.has(x.name))];
  if (all.length > 65000) throw new Error('Zu viele Dateien.');
  const parts = [], cd = []; let off = 0;
  for (const x of all) {
    const nb = Buffer.from(x.name, 'utf8'), h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt16LE(x.method, 8); h.writeUInt16LE(0, 10); h.writeUInt16LE(0x5821, 12);
    h.writeUInt32LE(x.crc, 14); h.writeUInt32LE(x.size, 18); h.writeUInt32LE(x.raw, 22); h.writeUInt16LE(nb.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 30); c.writeUInt32LE(off, 42);
    parts.push(h, nb, x.data); cd.push(c, nb); off += 30 + nb.length + x.size;
  }
  const cdb = Buffer.concat(cd), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(all.length, 8); e.writeUInt16LE(all.length, 10); e.writeUInt32LE(cdb.length, 12); e.writeUInt32LE(off, 16);
  const tmp = out + '.neu'; fs.writeFileSync(tmp, Buffer.concat([...parts, cdb, e])); fs.renameSync(tmp, out);
  return all.length;
}
module.exports = { mergeJar };
