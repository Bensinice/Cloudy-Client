// Werkzeuge fuer Weltordner: einzelne Werte in NBT-Dateien aendern, Regionsdateien lesen/schreiben, Bauwerke, Steckbrief, Verkleinern, Zusammenfuegen.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), NBT = require('./nbt'); const fsp = fs.promises;
const unpack = b => b[0] === 0x1f && b[1] === 0x8b ? zlib.gunzipSync(b) : b[0] === 0x78 ? zlib.inflateSync(b) : b;
/** Findet einen Wert im NBT-Baum: {t, a, b} = Typ, Anfang, Ende im entpackten Puffer. Der Rest der Datei bleibt so Byte fuer Byte gleich. */
function find(b, want) {
  let p = 0; const str = () => { const n = b.readUInt16BE(p); p += 2 + n; return b.toString('utf8', p - n, p); }, SZ = [0, 1, 2, 4, 8, 4, 8];
  const skip = t => { if (t < 7) p += SZ[t]; else if (t === 7) p += 4 + b.readInt32BE(p); else if (t === 8) p += 2 + b.readUInt16BE(p); else if (t === 9) { const e = b[p], n = b.readInt32BE(p + 1); p += 5; for (let i = 0; i < n; i++) skip(e); } else if (t === 10) for (;;) { const e = b[p++]; if (!e) return; str(); skip(e); } else if (t === 11) p += 4 + 4 * b.readInt32BE(p); else if (t === 12) p += 4 + 8 * b.readInt32BE(p); else throw new Error('NBT beschaedigt'); };
  if (b[p++] !== 10) throw new Error('Kein NBT'); str();
  for (let i = 0; i < want.length; i++) for (;;) { const e = b[p++]; if (!e) return null; const k = str(); if (k !== want[i]) { skip(e); continue; } if (i === want.length - 1) { const a = p; skip(e); return { t: e, a, b: p }; } if (e !== 10) return null; break; }
  return null;
}
/** Aendert vorhandene Werte. l = [[pfad], wert]; Text, Ganzzahl oder ja/nein. Gibt zurueck, wie viele es gab. */
function setValues(file, l) {
  let b = unpack(fs.readFileSync(file)), n = 0; for (const [p, v] of l) { const f = find(b, p); if (!f) continue; let x; if (f.t === 8) { const s = Buffer.from(String(v), 'utf8'), h = Buffer.alloc(2); h.writeUInt16BE(s.length); x = Buffer.concat([h, s]); } else if (f.t === 1) x = Buffer.from([+v & 255]); else if (f.t === 3) { x = Buffer.alloc(4); x.writeInt32BE(+v); } else if (f.t === 4) { x = Buffer.alloc(8); x.writeBigInt64BE(BigInt(v)); } else continue; b = Buffer.concat([b.subarray(0, f.a), x, b.subarray(f.b)]); n++; }
  if (n) { NBT.parse(b); fs.writeFileSync(file + '.neu', zlib.gzipSync(b)); fs.renameSync(file + '.neu', file); } return n;
}
const read = f => { try { return NBT.parse(fs.readFileSync(f)); } catch { return null; } };

// ---- Regionsdateien ----
const base = (d, k = 'region') => [path.join(d, 'dimensions', 'minecraft', 'overworld', k), path.join(d, k)].find(x => fs.existsSync(x)) || path.join(d, k), RF = /^r\.(-?\d+)\.(-?\d+)\.mca$/;
const list = dir => { try { return fs.readdirSync(dir).map(f => RF.exec(f)).filter(Boolean).map(m => ({ f: m[0], x: +m[1], z: +m[2] })); } catch { return []; } };
function open(b) { const o = []; if (b.length < 8192) return o; for (let i = 0; i < 1024; i++) { const off = b.readUIntBE(i * 4, 3) * 4096, n = off && off + 5 <= b.length ? b.readUInt32BE(off) : 0; if (n > 0 && off + 4 + n <= b.length) o.push({ i, d: b.subarray(off + 4, off + 4 + n), ts: b.readUInt32BE(4096 + i * 4) }); } return o; }
function pack(l) { const h = Buffer.alloc(8192), o = [h]; let s = 2; for (const c of l) { const n = Math.ceil((c.d.length + 4) / 4096); if (n > 255) throw new Error('Ein Stück dieser Welt ist zu groß.'); h.writeUIntBE(s, c.i * 4, 3); h[c.i * 4 + 3] = n; h.writeUInt32BE(c.ts, 4096 + c.i * 4); const b = Buffer.alloc(n * 4096); b.writeUInt32BE(c.d.length); c.d.copy(b, 4); o.push(b); s += n; } return Buffer.concat(o); }
const raw = c => { const t = c.d[0], d = c.d.subarray(1); return t === 1 ? zlib.gunzipSync(d) : t === 2 ? zlib.inflateSync(d) : t === 3 ? d : null; };
let last = Date.now(); const air = async () => { if (Date.now() - last > 25) { await new Promise(r => setImmediate(r)); last = Date.now(); } }; // Cloudy bleibt dabei bedienbar
const IT = Buffer.from('\x04\x00\x0dInhabitedTime', 'latin1'); // -1 = unbekannt, dann lieber behalten
const lived = c => { try { const b = raw(c); if (!b) return -1; const p = b.indexOf(IT); return p < 0 ? -1 : Number(b.readBigInt64BE(p + IT.length)); } catch { return -1; } };

/** Bauwerke, deren Startpunkt schon erzeugt wurde */
async function structures(d) {
  const dir = base(d), o = new Map(), F = list(dir).slice(0, 120), key = Buffer.from('starts', 'latin1');
  for (const r of F) { const b = await fsp.readFile(path.join(dir, r.f)); for (const c of open(b)) { await air(); try { const x = raw(c); if (!x || x.indexOf(key) < 0) continue; const f = find(x, ['structures', 'starts']) || find(x, ['Level', 'Structures', 'Starts']); if (!f || f.b - f.a < 4) continue; const s = NBT.parse(Buffer.concat([Buffer.from([10, 0, 0]), x.subarray(f.a, f.b)])); for (const [k, v] of Object.entries(s)) { if (String(v.id || '') === 'INVALID' || !(v.id || v.Children && v.Children.length)) continue; // 26.4 laesst die Kennung weg const cx = Number(v.ChunkX ?? r.x * 32 + c.i % 32), cz = Number(v.ChunkZ ?? r.z * 32 + (c.i >> 5)); o.set(k + cx + ',' + cz, { k: k.replace('minecraft:', ''), x: cx * 16 + 8, z: cz * 16 + 8 }); } } catch {} } }
  return [...o.values()];
}
/** Steckbrief: hoechste Stelle, Dorfbewohner und Tiere, weiteste Reise vom Startpunkt */
async function facts(d, sx, sz) {
  const dir = base(d), F = list(dir), o = { high: null, far: 0, chunks: 0, villagers: 0, pets: 0, part: F.length > 60 };
  for (const r of F.slice(0, 60)) for (const c of open(await fsp.readFile(path.join(dir, r.f)))) { await air(); o.chunks++; const cx = r.x * 32 + c.i % 32, cz = r.z * 32 + (c.i >> 5); let x; try { x = raw(c); if (!x) continue; if (lived(c) > 0) o.far = Math.max(o.far, Math.round(Math.hypot(cx * 16 + 8 - sx, cz * 16 + 8 - sz))); const h = find(x, ['Heightmaps', 'WORLD_SURFACE']), y = find(x, ['yPos']); if (!h || h.t !== 12) continue; const n = x.readInt32BE(h.a), per = Math.ceil(256 / n), bits = BigInt(Math.floor(64 / per)), m = (1n << bits) - 1n, y0 = (y && y.t === 3 ? x.readInt32BE(y.a) : -4) * 16; for (let i = 0; i < 256; i++) { const v = Number(x.readBigUInt64BE(h.a + 4 + 8 * Math.floor(i / per)) >> (BigInt(i % per) * bits) & m) + y0 - 1; if (!o.high || v > o.high.y) o.high = { y: v, x: cx * 16 + i % 16, z: cz * 16 + (i >> 4) }; } } catch {} }
  const ed = base(d, 'entities'), V = Buffer.from('minecraft:villager'), O = Buffer.from('Owner'); const cnt = (b, q) => { let n = 0, p = -1; while ((p = b.indexOf(q, p + 1)) >= 0) n++; return n; };
  for (const r of list(ed).slice(0, 60)) for (const c of open(await fsp.readFile(path.join(ed, r.f)))) { await air(); try { const x = raw(c); if (x && (x.indexOf(V) >= 0 || x.indexOf(O) >= 0)) for (const e of NBT.parse(x).Entities || []) { if (e.id === 'minecraft:villager') o.villagers++; else if (e.Owner && /wolf|cat|parrot|horse|donkey|mule|llama|nautilus/.test(e.id)) o.pets++; } } catch {} }
  return o;
}
/** Entfernt Gebiete, in denen nie jemand war. Ein Rand von 3 Stuecken um alles Benutzte bleibt. Arbeitet direkt in d (vorher kopieren!) */
async function shrink(d) {
  const out = { cut: 0, keep: 0 }; for (const dim of ['overworld', 'the_nether', 'the_end']) {
    const of = k => [path.join(d, 'dimensions', 'minecraft', dim, k), path.join(d, { overworld: '', the_nether: 'DIM-1', the_end: 'DIM1' }[dim], k)].find(x => fs.existsSync(x)), dir = of('region'); if (!dir) continue; const F = list(dir), use = new Set();
    for (const r of F) for (const c of open(await fsp.readFile(path.join(dir, r.f)))) { await air(); if (lived(c) !== 0) { const X = r.x * 32 + c.i % 32, Z = r.z * 32 + (c.i >> 5); for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) use.add((X + a) + ',' + (Z + b)); } }
    if (!use.size) continue; for (const k of ['region', 'entities', 'poi']) { const kd = of(k); if (!kd) continue; for (const r of list(kd)) { const f = path.join(kd, r.f), l = open(await fsp.readFile(f)), n = l.filter(c => use.has((r.x * 32 + c.i % 32) + ',' + (r.z * 32 + (c.i >> 5)))); if (k === 'region') { out.cut += l.length - n.length; out.keep += n.length; } if (n.length === l.length) continue; if (!n.length) await fsp.rm(f); else { await fsp.writeFile(f + '.neu', pack(n)); await fsp.rename(f + '.neu', f); } await air(); } }
  } return out;
}
/** Holt das Gebiet um (x,z) aus Welt a an dieselbe Stelle in Welt b (vorher kopieren!) */
async function merge(a, b, x, z, R) {
  const X0 = (x >> 4) - R, X1 = (x >> 4) + R, Z0 = (z >> 4) - R, Z1 = (z >> 4) + R; let n = 0;
  for (const k of ['region', 'entities', 'poi']) { const s = base(a, k), t = path.join(base(b, 'region'), '..', k); await fsp.mkdir(t, { recursive: true }); for (let rx = X0 >> 5; rx <= X1 >> 5; rx++) for (let rz = Z0 >> 5; rz <= Z1 >> 5; rz++) { const f = `r.${rx}.${rz}.mca`, rd = async p => { try { return open(await fsp.readFile(p)); } catch { return []; } }, src = await rd(path.join(s, f)), dst = await rd(path.join(t, f)), hit = i => { const cx = rx * 32 + i % 32, cz = rz * 32 + (i >> 5); return cx >= X0 && cx <= X1 && cz >= Z0 && cz <= Z1; }, l = src.filter(c => hit(c.i)); const have = new Set(src.map(c => c.i)); if (k === 'region') { if (l.some(c => c.d[0] & 128)) throw new Error('Dieses Gebiet ist zu voll. Nimm ein kleineres.'); n += l.length; } if (!src.length && k === 'region') continue; const regHave = k === 'region' ? have : new Set((await rd(path.join(base(a), f))).map(c => c.i)); const rest = dst.filter(c => !(hit(c.i) && regHave.has(c.i))); const all = [...rest, ...l.filter(c => regHave.has(c.i))]; if (all.length) { await fsp.writeFile(path.join(t, f + '.neu'), pack(all)); await fsp.rename(path.join(t, f + '.neu'), path.join(t, f)); } await air(); } }
  return n;
}
module.exports = { find, setValues, read, base, list, open, pack, raw, lived, structures, facts, shrink, merge };
