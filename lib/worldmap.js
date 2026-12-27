// Weltkarte von oben: liest die Regionsdateien einer Welt (nur lesen, nie schreiben) und malt ein PNG. Klappt fuer Welten ab Minecraft 1.18.
const fs = require('fs'), path = require('path'), zlib = require('zlib'); const { parse } = require('./nbt');
const RULES = [[/water|kelp|seagrass|bubble/, 0x3f76e4], [/lava|magma/, 0xe2621b], [/snow|powder/, 0xf4f8fb], [/ice/, 0xa0c4f5], [/cherry_leaves|pink/, 0xf0b4cf], [/azalea_leaves/, 0x6f8f35], [/spruce_leaves/, 0x3f5f3c], [/birch_leaves/, 0x74934c], [/leaves|vine/, 0x4c7a2c], [/mycelium/, 0x7a6570], [/podzol/, 0x6b4a2a], [/grass_block|^grass|fern|short_grass|tall_grass|moss|bush|clover|petals|dandelion|poppy|flower|tulip|daisy|bluet|allium|orchid|lily|sapling|wheat|crops|carrot|potato/, 0x79a94f], [/red_sand|terracotta/, 0xb9683a], [/sand|end_stone|birch|bone/, 0xdccf9c], [/gravel|andesite|cobble/, 0x86868a], [/deepslate|basalt|blackstone|coal|obsidian/, 0x45454b], [/netherrack|nether_|crimson|red_/, 0x7d2f2f], [/warped/, 0x2b7a72], [/path|farmland|dirt|mud|soul/, 0x8a6343], [/spruce|dark_oak/, 0x5f4527], [/oak|wood|planks|log|fence|chest|barrel|table|ladder|jungle|acacia|mangrove/, 0x9f7f4c], [/brick/, 0x96604f], [/quartz|diorite|calcite|white/, 0xe3e0da], [/copper/, 0xb8694a], [/prismarine/, 0x64a297], [/torch|glow|lantern|gold|yellow/, 0xf0c850], [/blue|lapis/, 0x3d50a8], [/green|cactus|bamboo|melon|slime/, 0x5c8f33], [/black|gray/, 0x44474c], [/purpur|purple|chorus/, 0x9a6b9e], [/stone|ore|tuff/, 0x7e7e80]];
const cache = new Map(); const color = n => { n = String(n).replace('minecraft:', ''); let c = cache.get(n); if (c === undefined) { const r = RULES.find(r => r[0].test(n)); c = r ? r[1] : 0x8d8d8d; cache.set(n, c); } return c; };
const AIR = /^minecraft:(cave_|void_)?air$|^minecraft:(barrier|light|structure_void)$/;
const crc = b => { let r = ~0; for (const x of b) { r ^= x; for (let i = 0; i < 8; i++) r = r & 1 ? r >>> 1 ^ 0xedb88320 : r >>> 1; } return ~r >>> 0; };
function png(rgba, w, h) {
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  const ck = (t, d) => { const o = Buffer.alloc(12 + d.length); o.writeUInt32BE(d.length); o.write(t, 4, 'latin1'); d.copy(o, 8); o.writeUInt32BE((zlib.crc32 ? zlib.crc32(o.subarray(4, 8 + d.length)) : crc(o.subarray(4, 8 + d.length))) >>> 0, 8 + d.length); return o; };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ck('IHDR', ih), ck('IDAT', zlib.deflateSync(raw, { level: 6 })), ck('IEND', Buffer.alloc(0))]);
}
/** 16 x 16 Spalten: {name, y, tiefe} */
function chunkTop(n) {
  const L = n.Level || n, S = (L.sections || L.Sections || []).filter(s => s.block_states && s.block_states.palette).map(s => {
    const pal = s.block_states.palette.map(x => String(typeof x === 'string' ? x : x.Name || x.id || (x[''] && (x[''].id || x[''])) || 'minecraft:stone')), d = s.block_states.data, bits = Math.max(4, 32 - Math.clz32(pal.length - 1)), per = Math.floor(64 / bits), mask = (1n << BigInt(bits)) - 1n;
    return { y: Number(s.Y), solid: pal.some(x => !AIR.test(x)), at: i => !d || pal.length < 2 ? pal[0] : pal[Number(d[Math.floor(i / per)] >> BigInt((i % per) * bits) & mask)] || pal[0] };
  }).filter(s => s.solid).sort((a, b) => b.y - a.y);
  if (!S.length) return null; const out = new Array(256);
  for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
    let hit = null, deep = 0;
    scan: for (const s of S) for (let y = 15; y >= 0; y--) { const b = s.at(y << 8 | z << 4 | x); if (AIR.test(b)) { if (hit) break scan; continue; } if (!hit) { hit = { n: b, y: s.y * 16 + y, d: 0 }; if (!/water|kelp|seagrass/.test(b)) break scan; } if (/water|kelp|seagrass/.test(b)) { if (++deep > 14) break scan; } else break scan; }
    if (hit) hit.d = deep; out[z << 4 | x] = hit;
  } return out;
}
/** Karte um (cx, cz), R = Radius in Chunks. Gibt {png, size, chunks} zurueck. */
async function render(regionDir, cx, cz, R = 20) {
  const W = (2 * R + 1) * 16, px = Buffer.alloc(W * W * 4), H = new Int16Array(W * W).fill(-999), X0 = (cx >> 4) - R, Z0 = (cz >> 4) - R, files = new Map(); let count = 0, last = Date.now(), old = false;
  for (let c = 0; c < (2 * R + 1) ** 2; c++) {
    const X = X0 + c % (2 * R + 1), Z = Z0 + Math.floor(c / (2 * R + 1)), k = `r.${X >> 5}.${Z >> 5}.mca`; if (!files.has(k)) { let b = null; try { b = await fs.promises.readFile(path.join(regionDir, k)); } catch {} if (files.size > 5) files.delete(files.keys().next().value); files.set(k, b); }
    const f = files.get(k); if (!f || f.length < 8192) continue; const o = ((X & 31) + (Z & 31) * 32) * 4, off = f.readUIntBE(o, 3) * 4096; if (!off || off + 5 > f.length) continue;
    let top; try { const n = f.readUInt32BE(off), t = f[off + 4], d = f.subarray(off + 5, off + 4 + n), nb = parse(t === 1 ? zlib.gunzipSync(d) : t === 2 ? zlib.inflateSync(d) : t === 3 ? d : Buffer.alloc(0)); if (nb.Level && !(nb.sections)) old = true; top = chunkTop(nb); } catch { continue; } if (!top) continue; count++;
    for (let i = 0; i < 256; i++) { const t = top[i]; if (!t) continue; const x = (X - X0) * 16 + (i & 15), y = (Z - Z0) * 16 + (i >> 4), q = y * W + x; H[q] = t.y; let col = color(t.n), m = t.d ? 1 - Math.min(.5, t.d * .04) : 1; px[q * 4] = (col >> 16) * m; px[q * 4 + 1] = (col >> 8 & 255) * m; px[q * 4 + 2] = (col & 255) * m; px[q * 4 + 3] = t.d ? 254 : 255; }
    if (Date.now() - last > 25) { await new Promise(r => setImmediate(r)); last = Date.now(); } // Cloudy bleibt dabei bedienbar
  }
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const q = y * W + x; if (px[q * 4 + 3] !== 255) { if (px[q * 4 + 3]) px[q * 4 + 3] = 255; continue; } const n = y ? H[q - W] : -999, w = x ? H[q - 1] : -999, h = H[q]; let m = 1; if (n > -999) m += Math.max(-.16, Math.min(.12, (h - n) * .06)); if (w > -999) m += Math.max(-.08, Math.min(.06, (h - w) * .03)); for (let i = 0; i < 3; i++) px[q * 4 + i] = Math.max(0, Math.min(255, px[q * 4 + i] * m)); }
  return { png: png(px, W, W), size: W, chunks: count, old: old && !count };
}
module.exports = { render, png, color };
