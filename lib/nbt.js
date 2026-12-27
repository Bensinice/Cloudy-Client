// Kleiner NBT-Leser/-Schreiber (Weltdateien von Minecraft). Lesen: normale JS-Objekte. Schreiben: Werte mit Typ-Angabe ueber die T.*-Helfer.
const zlib = require('zlib');
const unpack = b => b[0] === 0x1f && b[1] === 0x8b ? zlib.gunzipSync(b) : b[0] === 0x78 ? zlib.inflateSync(b) : b;
function parse(raw) {
  const b = unpack(raw); let p = 0; const str = () => { const n = b.readUInt16BE(p); p += 2; const s = b.toString('utf8', p, p + n); p += n; return s; };
  const val = (t, d) => {
    if (d > 60) throw new Error('NBT zu tief');
    switch (t) {
      case 1: return b.readInt8(p++); case 2: p += 2; return b.readInt16BE(p - 2); case 3: p += 4; return b.readInt32BE(p - 4); case 4: p += 8; return b.readBigInt64BE(p - 8);
      case 5: p += 4; return b.readFloatBE(p - 4); case 6: p += 8; return b.readDoubleBE(p - 8); case 7: { const n = b.readInt32BE(p); p += 4 + n; return b.subarray(p - n, p); } case 8: return str();
      case 9: { const e = b[p++], n = b.readInt32BE(p); p += 4; const l = []; for (let i = 0; i < n; i++) l.push(val(e, d + 1)); return l; }
      case 10: { const o = {}; for (;;) { const e = b[p++]; if (!e) return o; const k = str(); o[k] = val(e, d + 1); } }
      case 11: { const n = b.readInt32BE(p); p += 4; const l = new Int32Array(n); for (let i = 0; i < n; i++, p += 4) l[i] = b.readInt32BE(p); return l; }
      case 12: { const n = b.readInt32BE(p); p += 4; const l = new BigUint64Array(n); for (let i = 0; i < n; i++, p += 8) l[i] = b.readBigUInt64BE(p); return l; }
    } throw new Error('NBT beschaedigt');
  };
  const t = b[p++]; if (t !== 10) throw new Error('Kein NBT'); str(); return val(10, 0);
}
class V { constructor(t, v) { this.t = t; this.v = v; } }
const T = { byte: v => new V(1, v), int: v => new V(3, v), long: v => new V(4, BigInt(v)), double: v => new V(6, v), list: v => new V(9, v) };
const s16 = s => { const b = Buffer.from(s, 'utf8'), l = Buffer.alloc(2); l.writeUInt16BE(b.length); return Buffer.concat([l, b]); };
const typ = v => v instanceof V ? v.t : typeof v === 'string' ? 8 : 10;
function body(v) {
  if (typeof v === 'string') return s16(v); if (!(v instanceof V)) { const o = []; for (const [k, x] of Object.entries(v)) o.push(Buffer.from([typ(x)]), s16(k), body(x)); o.push(Buffer.from([0])); return Buffer.concat(o); }
  const n = (l, f) => { const b = Buffer.alloc(l); b[f](v.v); return b; };
  if (v.t === 1) return n(1, 'writeInt8'); if (v.t === 3) return n(4, 'writeInt32BE'); if (v.t === 4) return n(8, 'writeBigInt64BE'); if (v.t === 6) return n(8, 'writeDoubleBE');
  const h = Buffer.alloc(5); h[0] = v.v.length ? typ(v.v[0]) : 0; h.writeInt32BE(v.v.length, 1); return Buffer.concat([h, ...v.v.map(body)]);
}
module.exports = { parse, T, write: o => zlib.gzipSync(Buffer.concat([Buffer.from([10, 0, 0]), body(o)])) };
