// Zusatz fuer den Freundesserver: Status, Titel, Geburtstage, Rangliste, Bilder, Sprachnachrichten, Album, Team-Aufgaben, Look der Woche, Bauwettbewerb, Ideen.
// Wird von lib/relay.js benutzt. Ein eigener Konto-Server kann dieselbe Datei einbinden (keine Abhaengigkeiten):
//   const extra = require('./freunde-extra').create({ dir: '<Ordner fuer die Daten>', friendsOf: k => [...], inGroup: (gid, k) => true|false, nameOf: k => 'Name', isAdmin: k => false });
//   if (pfad.startsWith('/fr/x/')) return antwort(await extra.handle(kontoName.toLowerCase(), pfad.slice(3), body)); // { ok, ... } oder [code, { error }]
//   Vor /fr/msg: extra.mayMsg(von, an), vor /fr/friend/add: extra.mayAsk(von, an) fragen (Namen klein geschrieben). false = ablehnen.
//   Der Server muss fuer /fr/x/blob und /fr/x/live Anfragen bis 1,2 MB annehmen.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
exports.MAX = 1.2e6;
exports.create = function create({ dir, friendsOf, inGroup, nameOf, isAdmin = () => false, ownedOf = null, swap = null, now = Date.now, push = 'https://ntfy.sh', post = (u, o) => fetch(u, o) }) {
  const file = path.join(dir, 'extra.json'), bdir = path.join(dir, 'blobs'); fs.mkdirSync(bdir, { recursive: true });
  let db = {}; try { db = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {} for (const k of ['me', 'blobs', 'album', 'team', 'show', 'ideas', 'own', 'trade', 'block', 'reports', 'goal', 'list', 'club', 'cal', 'meet', 'star', 'bugs', 'push', 'conf', 'poll', 'build']) db[k] ||= {};
  let t = null; const write = () => { fs.writeFileSync(file + '.neu', JSON.stringify(db)); fs.renameSync(file + '.neu', file); }, save = () => { if (!t) t = setTimeout(() => { t = null; try { write(); } catch {} }, 400); };
  const txt = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n), id = () => crypto.randomBytes(12).toString('hex'), bad = (e, c = 400) => [c, { ok: false, error: e }], num = (v, m) => Math.max(0, Math.min(m, Math.floor(+v || 0)));
  const week = () => { const d = new Date(now()); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7)); return d.getUTCFullYear() + '-W' + String(Math.ceil(((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7)).padStart(2, '0'); }, month = () => new Date(now()).toISOString().slice(0, 7);
  const KEYS = ['play', 'stone', 'logs', 'fish', 'walk'], CAP = { play: 168 * 60, stone: 5e5, logs: 2e5, fish: 5e4, walk: 5e6 };
  const room = (me, r) => { r = String(r || ''); if (r.startsWith('dm:')) { const f = r.slice(3).toLowerCase(); return f !== me && friendsOf(me).includes(f) ? 'dm:' + [me, f].sort().join('|') : null; } if (r.startsWith('grp:')) return inGroup && inGroup(r.slice(4), me) ? r.slice(0, 60) : null; return null; };
  const see = me => new Set([me, ...friendsOf(me)]), hits = new Map(), limit = (me, k, n, ms) => { const q = me + k, l = (hits.get(q) || []).filter(x => now() - x < ms); if (l.length >= n) return false; l.push(now()); hits.set(q, l); return true; };
  const drop = b => { if (!db.blobs[b]) return; delete db.blobs[b]; fs.rm(path.join(bdir, b), { force: true }, () => {}); };
  function sweep() { const l = Object.entries(db.blobs), old = now() - 60 * 864e5; for (const [k, b] of l) if (b.t < old) drop(k); let sum = Object.values(db.blobs).reduce((a, b) => a + b.n, 0); for (const [k, b] of Object.entries(db.blobs).sort((a, b) => a[1].t - b[1].t)) { if (sum < 1.5e9) break; sum -= b.n; drop(k); } } // hoechstens 60 Tage und 1,5 GB
  const kindOf = b => b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b.subarray(1, 4).toString() === 'PNG' ? 'image/png' : b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' ? 'image/webp' : b.readUInt32BE(0) === 0x1a45dfa3 ? 'audio/webm' : b.subarray(0, 4).toString() === 'OggS' ? 'audio/ogg' : '';

  const seen = new Map(), live = new Map(), lob = new Map(), quiz = new Map(), night = new Map(), hex = v => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : ''), club = r => db.club[r] ||= { color: '', crest: null, motto: '', stars: 0 };
  const shout = (k, text) => { const q = db.push[k]; if (!q) return; try { Promise.resolve(post(push + '/' + q.topic, { method: 'POST', body: text, headers: { Title: 'Cloudy', Tags: 'cloud' }, signal: AbortSignal.timeout(8000) })).catch(() => {}); } catch {} };
  // Jede Anfrage zeigt, dass jemand da ist. Kommt jemand nach einer halben Stunde wieder, erfahren es die Freunde, die das wollen und selbst nicht da sind (hoechstens alle drei Stunden).
  const here = me => { const t = now(), old = seen.get(me); seen.set(me, t); const D = new Date(t).toISOString().slice(0, 10), h = (db.conf.days ||= {})[D] ||= []; if (!h.includes(me) && h.length < 20000) { h.push(me); for (const k of Object.keys(db.conf.days).sort().slice(0, -30)) delete db.conf.days[k]; save(); } if (old && t - old < 18e5) return; for (const f of friendsOf(me)) { const q = db.push[f]; if (!q || t - q.t < 3 * 36e5 || t - (seen.get(f) || 0) < 3e5 || api.blocked(me, f)) continue; q.t = t; save(); shout(f, 'Ein Freund ist gerade online. Kommst du auch?'); } };
  const R = {
    '/x/me': (me, b) => { const m = db.me[me] ||= {}; if ('status' in b) m.status = txt(b.status, 60); if ('title' in b) m.title = txt(b.title, 30); if ('bday' in b) m.bday = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(b.bday) ? b.bday : ''; if ('rank' in b) m.rank = !!b.rank; if ('can' in b) { const n = num(b.can, 480); m.can = n ? { till: now() + n * 6e4, text: txt(b.canText, 40) } : null; } if (['all', 'fof', 'none'].includes(b.ask)) m.ask = b.ask; if (['friends', 'none'].includes(b.msg)) m.msg = b.msg; if ('meet' in b) m.meet = !!b.meet; if (b.stats && typeof b.stats === 'object') { m.w = week(); m.stats = Object.fromEntries(KEYS.map(k => [k, num(b.stats[k], CAP[k])])); } save(); return { ok: true, ask: m.ask || 'all', msg: m.msg || 'friends', meet: !!m.meet }; },
    '/x/people': me => ({ ok: true, x: 1, admin: !!isAdmin(me), people: Object.fromEntries([...see(me)].filter(k => k === me || !api.blocked(me, k)).map(k => { const m = db.me[k] || {}; return [nameOf(k) || k, { status: m.status || '', title: m.title || '', bday: m.bday || '', ...(m.can && m.can.till > now() ? { can: m.can } : {}), ...(m.rank && m.w === week() ? { stats: m.stats } : {}) }]; })) }),
    '/x/blob': (me, b) => {
      if (b.id) { const q = db.blobs[String(b.id)]; if (!q || !(q.by === me || q.pub || (q.bug ? !!isAdmin(me) : see(me).has(q.by)) || (q.room && (q.room.startsWith('grp:') ? inGroup && inGroup(q.room.slice(4), me) : q.room.slice(3).split('|').includes(me))))) return bad('Dieses Bild gibt es nicht mehr.', 404); try { return { ok: true, type: q.type, data: fs.readFileSync(path.join(bdir, String(b.id))).toString('base64') }; } catch { return bad('Dieses Bild gibt es nicht mehr.', 404); } }
      const d = Buffer.from(String(b.data || ''), 'base64'); if (d.length < 40 || d.length > 850000) return bad('Die Datei ist zu groß.'); const ty = kindOf(d); if (!ty) return bad('Diese Datei geht nicht.'); if (!limit(me, 'blob', 60, 36e5)) return bad('Das waren sehr viele auf einmal. Warte kurz.', 429); const r = b.room ? room(me, b.room) : null; if (b.room && !r) return bad('Kein Zugriff.', 403); const i = id(); fs.writeFileSync(path.join(bdir, i), d); db.blobs[i] = { by: me, t: now(), n: d.length, type: ty, ...(r ? { room: r } : {}) }; sweep(); save(); return { ok: true, id: i };
    },
    '/x/album': (me, b) => { const r = room(me, b.room); if (!r) return bad('Kein Zugriff.', 403); const l = db.album[r] ||= []; if (b.add) { const q = db.blobs[String(b.add)]; if (!q || q.by !== me) return bad('Dieses Bild gibt es nicht mehr.', 404); q.room = r; if (!l.some(x => x.id === b.add)) l.unshift({ id: String(b.add), by: me, t: now() }); for (const x of l.splice(200)) drop(x.id); save(); } if (b.del) { const i = l.findIndex(x => x.id === b.del && (x.by === me || isAdmin(me))); if (i >= 0) { drop(l[i].id); l.splice(i, 1); save(); } } return { ok: true, list: l.filter(x => db.blobs[x.id]).map(x => ({ id: x.id, by: nameOf(x.by) || x.by, t: x.t, mine: x.by === me })) }; },
    '/x/team': (me, b) => { const r = room(me, b.room); if (!r) return bad('Kein Zugriff.', 403); const w = week(), q = db.team[r]?.w === w ? db.team[r] : db.team[r] = { w, by: {} }, n = parseInt(w.slice(-2), 10), G = [['stone', 3000], ['logs', 600], ['walk', 20000], ['fish', 60], ['play', 600]], [k, goal] = G[n % G.length]; if (b.stats) { q.by[me] = Math.max(q.by[me] || 0, num(b.stats[k], CAP[k])); save(); } const sum = Object.values(q.by).reduce((a, v) => a + v, 0); return { ok: true, w, key: k, goal, sum, by: Object.fromEntries(Object.entries(q.by).map(([u, v]) => [nameOf(u) || u, v])) }; },
    '/x/show': (me, b) => { // kind: look (jede Woche) oder bau (jeden Monat)
      const kind = ['bau', 'cape'].includes(b.kind) ? b.kind : 'look', pic = kind !== 'look', per = pic ? month() : week(), k = kind + ':' + per, S = db.show[k] ||= {};
      if (b.data) { let v; if (pic) { const q = db.blobs[String(b.data)]; if (!q || q.by !== me || !q.type.startsWith('image/')) return bad('Dieses Bild gibt es nicht mehr.', 404); q.pub = true; v = String(b.data); } else { v = {}; for (const c of ['cape', 'wings', 'hat', 'pet', 'trail', 'foot', 'shield']) if (/^[a-z0-9-]{2,40}$/.test(b.data[c] || '')) v[c] = b.data[c]; if (!Object.keys(v).length) return bad('Zieh dir zuerst etwas an.'); } S[me] = { v, t: now(), text: txt(b.text, 60), votes: {}, rep: [] }; for (const o of Object.values(S)) delete o.votes[me]; save(); }
      if (b.vote) { const o = Object.entries(S).find(([u]) => (nameOf(u) || u) === b.vote); if (o && o[0] !== me) { for (const x of Object.values(S)) delete x.votes[me]; o[1].votes[me] = 1; save(); } }
      if (b.report) { const o = Object.entries(S).find(([u]) => (nameOf(u) || u) === b.report); if (o && isAdmin(me)) delete S[o[0]]; else if (o && !o[1].rep.includes(me)) o[1].rep.push(me); save(); }
      const old = Object.keys(db.show).filter(x => x.startsWith(kind + ':') && x < k).sort(), win = old.length ? Object.entries(db.show[old[old.length - 1]]).sort((a, c) => Object.keys(c[1].votes).length - Object.keys(a[1].votes).length)[0] : null; for (const x of old.slice(0, -6)) delete db.show[x];
      return { ok: true, kind, per, last: win && Object.keys(win[1].votes).length ? { name: nameOf(win[0]) || win[0], v: win[1].v } : null, list: Object.entries(S).filter(([u, x]) => u === me || x.rep.length < 3).slice(-120).map(([u, x]) => ({ name: nameOf(u) || u, v: x.v, text: x.text, n: Object.keys(x.votes).length, me: u === me, voted: !!x.votes[me] })) };
    },
    // Wie viele Spieler ein Teil haben: es wird nur gezaehlt, Namen gehen nie raus
    '/x/own': (me, b) => { if (Array.isArray(b.ids)) { db.own[me] = [...new Set(b.ids.map(String).filter(i => /^[a-z]+-[a-z0-9]{1,30}$/.test(i)))].slice(0, 400); save(); } const n = {}, L = Object.values(db.own); for (const l of L) for (const i of l) n[i] = (n[i] || 0) + 1; return { ok: true, total: L.length, n }; },
    // Tauschen: ownedOf(konto) => [ids der tauschbaren Teile], swap(a, teilA, b, teilB) => true tauscht beide Teile in einem Schritt (beides vom Konto-Server)
    '/x/trade': async (me, b) => {
      if (!ownedOf || !swap) return bad('Dein Freundesserver kann noch nicht tauschen.', 501); const D = db.trade, ok = i => /^[a-z]+-[a-z0-9]{1,30}$/.test(String(i || '')), has = async (u, i) => ((await ownedOf(u)) || []).includes(i); for (const [k, t] of Object.entries(D)) if (now() - t.t > 14 * 864e5) delete D[k];
      if (b.to) { const f = String(b.to).toLowerCase(); if (!friendsOf(me).includes(f)) return bad('Ihr seid keine Freunde.', 403); if (!ok(b.give) || !ok(b.want) || b.give === b.want || !(await has(me, b.give)) || !(await has(f, b.want)) || (await has(me, b.want)) || (await has(f, b.give))) return bad('Dieser Tausch geht nicht. Eines der Teile passt nicht.'); if (Object.values(D).filter(t => t.a === me).length >= 10) return bad('Du hast schon zehn offene Angebote.', 429); D[id()] = { a: me, b: f, give: b.give, want: b.want, t: now() }; save(); }
      const y = b.yes && Object.hasOwn(D, b.yes) && D[b.yes]; if (b.yes) { if (!y || y.b !== me) return bad('Dieses Angebot gibt es nicht mehr.', 404); delete D[b.yes]; save(); if (!friendsOf(me).includes(y.a) || !(await has(y.a, y.give)) || !(await has(me, y.want)) || (await has(me, y.give)) || (await has(y.a, y.want)) || (await swap(y.a, y.give, me, y.want)) !== true) return bad('Der Tausch ging nicht mehr. Niemand hat etwas verloren.', 409); }
      const n = b.no && Object.hasOwn(D, b.no) && D[b.no]; if (n && (n.a === me || n.b === me)) { delete D[b.no]; save(); }
      const own = {}; for (const f of friendsOf(me)) own[nameOf(f) || f] = (await ownedOf(f)) || []; return { ok: true, own, list: Object.entries(D).filter(([, t]) => t.a === me || t.b === me).map(([i, t]) => ({ id: i, me: t.a === me, with: nameOf(t.a === me ? t.b : t.a) || t.b, give: t.give, want: t.want })) };
    },
    // Blockieren: sofort nichts mehr voneinander. Melden sehen nur Admins.
    '/x/block': (me, b) => {
      const l = db.block[me] ||= []; if (b.add) { const f = String(b.add).toLowerCase().slice(0, 40); if (f === me || !nameOf(f)) return bad('Spieler nicht gefunden.', 404); if (!l.includes(f)) l.push(f); if (l.length > 300) l.shift(); if (b.report) { if (!limit(me, 'rep', 10, 864e5)) return bad('Heute hast du schon zehn Meldungen geschickt.', 429); db.reports[id()] = { by: me, who: f, t: now(), why: ['spam', 'mean', 'fake', 'other'].includes(b.report) ? b.report : 'other', text: txt(b.text, 240) }; } save(); }
      if (b.del) { const i = l.indexOf(String(b.del).toLowerCase()); if (i >= 0) { l.splice(i, 1); save(); } }
      if (b.done && isAdmin(me)) { delete db.reports[String(b.done)]; save(); }
      return { ok: true, list: l.map(k => nameOf(k) || k), ...(isAdmin(me) ? { reports: Object.entries(db.reports).slice(-200).map(([i, x]) => ({ id: i, by: nameOf(x.by) || x.by, who: nameOf(x.who) || x.who, t: x.t, why: x.why, text: x.text })) } : {}) };
    },
    // Gemeinsame Ziele: jeder schickt seinen Gesamtstand, gezaehlt wird ab dem ersten Mal
    '/x/goal': (me, b) => {
      const r = room(me, b.room); if (!r) return bad('Kein Zugriff.', 403); const l = db.goal[r] ||= [];
      if (KEYS.includes(b.key)) { const goal = num(b.goal, 1e7); if (goal < 1) return bad('Das Ziel ist zu klein.'); if (l.filter(g => !g.done).length >= 5) return bad('Ihr habt schon fünf offene Ziele.'); l.push({ id: id(), key: b.key, goal, by: {}, t: now() }); while (l.length > 20) l.shift(); }
      if (b.stats && typeof b.stats === 'object') for (const g of l) { if (g.done) continue; const v = num(b.stats[g.key], 1e9), m = g.by[me] ||= { a: v, v: 0 }; m.v = Math.min(1e7, Math.max(m.v, v - m.a)); if (Object.values(g.by).reduce((a, x) => a + x.v, 0) >= g.goal) g.done = now(); }
      if (b.del) { const i = l.findIndex(g => g.id === b.del); if (i >= 0) l.splice(i, 1); } if (b.key || b.stats || b.del) save();
      return { ok: true, list: l.map(g => ({ id: g.id, key: g.key, goal: g.goal, done: g.done || 0, sum: Object.values(g.by).reduce((a, x) => a + x.v, 0), by: Object.fromEntries(Object.entries(g.by).map(([k, x]) => [nameOf(k) || k, x.v])) })) };
    },
    '/x/list': (me, b) => {
      const r = room(me, b.room); if (!r) return bad('Kein Zugriff.', 403); const l = db.list[r] ||= [], x = l.find(q => q.id === b.id);
      if (b.add) { const s = txt(b.add, 60); if (!s) return bad('Schreib zuerst etwas.'); if (l.length >= 100) return bad('Die Liste ist voll.'); l.push({ id: id(), text: s, n: Math.max(1, num(b.n, 9999)), by: me }); }
      if (x && 'done' in b) x.done = b.done ? me : ''; if (x && b.del) l.splice(l.indexOf(x), 1); if (b.clear) db.list[r] = l.filter(q => !q.done); if (b.add || b.id || b.clear) save();
      return { ok: true, list: db.list[r].map(q => ({ id: q.id, text: q.text, n: q.n, by: nameOf(q.by) || q.by, done: q.done ? nameOf(q.done) || q.done : '' })) };
    },
    // Zusammen anschauen: nur das neueste Bild, nur im Arbeitsspeicher
    '/x/live': (me, b) => {
      const r = room(me, b.room); if (!r) return bad('Kein Zugriff.', 403); for (const [k, x] of live) if (now() - x.t > 15000) live.delete(k); const c = live.get(r);
      if (b.data) { if (c && c.by !== me) return bad('Gerade zeigt schon jemand etwas.', 409); const d = Buffer.from(String(b.data), 'base64'); if (d.length < 40 || d.length > 300000 || kindOf(d) !== 'image/jpeg') return bad('Diese Datei geht nicht.'); live.set(r, { by: me, t: now(), d, see: c ? c.see : new Map() }); return { ok: true, n: [...live.get(r).see.values()].filter(t => now() - t < 8000).length }; }
      if (b.stop) { if (c && c.by === me) live.delete(r); return { ok: true }; } if (!c) return { ok: true, off: true }; if (c.by !== me && b.look) c.see.set(me, now());
      return { ok: true, by: nameOf(c.by) || c.by, t: c.t, ...(b.look && c.t !== +b.after ? { data: c.d.toString('base64') } : {}) };
    },
    // Kennenlernen: Freunde von Freunden, nur wenn beide es angeschaltet haben
    '/x/meet': me => { if (!(db.me[me] || {}).meet) return { ok: true, on: false, list: [] }; const mine = friendsOf(me), o = {}; for (const f of mine) for (const k of friendsOf(f)) if (k !== me && !mine.includes(k) && (db.me[k] || {}).meet && !api.blocked(me, k)) (o[k] ||= []).push(nameOf(f) || f); return { ok: true, on: true, list: Object.entries(o).sort((a, c) => c[1].length - a[1].length).slice(0, 30).map(([k, v]) => ({ name: nameOf(k) || k, via: v.slice(0, 3), n: v.length })) }; },
    // Lobby: nur im Arbeitsspeicher. Wer 12 Sekunden nichts schickt, ist weg.
    '/x/lobby': (me, b) => {
      const r = room(me, b.room); if (!r) return bad('Kein Zugriff.', 403); for (const [k, l] of lob) { for (const [u, m] of l.in) if (now() - m.t > 12000) l.in.delete(u); if (!l.in.size) lob.delete(k); }
      let l = lob.get(r); if (b.peek) return { ok: true, now: now(), n: l ? l.in.size : 0 }; if (b.leave) { if (l) l.in.delete(me); return { ok: true, now: now(), n: l ? l.in.size : 0, list: [] }; }
      if (!l) lob.set(r, l = { in: new Map(), go: null }); if (!l.in.has(me) && l.in.size >= 12) return bad('Die Lobby ist voll.', 409);
      const m = l.in.get(me) || { look: {}, skin: '', ver: '', mods: [], ready: false, slim: false }; m.t = now(); if (b.look && typeof b.look === 'object') m.look = Object.fromEntries(['cape', 'wings', 'hat', 'pet', 'shield'].filter(k => /^[a-z0-9-]{2,40}$/.test(b.look[k] || '')).map(k => [k, b.look[k]])); if (typeof b.skin === 'string' && b.skin.length < 16000 && /^[A-Za-z0-9+/=]*$/.test(b.skin)) { const d = Buffer.from(b.skin, 'base64'); if (!d.length || (d.length > 40 && kindOf(d) === 'image/png')) m.skin = b.skin; } if ('slim' in b) m.slim = !!b.slim; if ('ver' in b) m.ver = txt(b.ver, 24); if ('ready' in b) m.ready = !!b.ready;
      if (Array.isArray(b.mods)) m.mods = b.mods.slice(0, 200).filter(x => Array.isArray(x)).map(x => [/^[A-Za-z0-9_-]{2,40}$/.test(x[0] || '') ? x[0] : '', txt(x[1], 60)]); l.in.set(me, m);
      if (b.start) { const h = b.start; l.go = { by: me, at: now() + 6000, ver: txt(h.ver, 24), host: /^[a-z0-9.-]{3,100}$/i.test(h.host || '') ? h.host : '', port: num(h.port, 65535) || 25565, code: /^[A-Za-z0-9-]{4,24}$/.test(h.code || '') ? h.code : '', name: txt(h.name, 30) }; } if (b.stop) l.go = null; if (l.go && now() - l.go.at > 15000) l.go = null;
      return { ok: true, now: now(), go: l.go && { ...l.go, by: nameOf(l.go.by) || l.go.by }, list: [...l.in].map(([u, x]) => ({ name: nameOf(u) || u, me: u === me, look: x.look, slim: x.slim, ver: x.ver, ready: x.ready, sk: x.skin.length, ...(b.full ? { skin: x.skin, mods: x.mods } : {}) })) };
    },
    // Seite der Gruppe: Farbe, Wappen, Spruch und gemeinsame Sterne
    '/x/club': (me, b) => {
      const r = room(me, b.room); if (!r) return bad('Kein Zugriff.', 403); const c = club(r); if ('color' in b) c.color = hex(b.color); if ('motto' in b) c.motto = txt(b.motto, 80);
      if (b.crest === null) c.crest = null; else if (b.crest && typeof b.crest === 'object') { const q = b.crest; if (![q.a, q.b, q.c].every(hex)) return bad('Das Wappen passt nicht.'); c.crest = { a: hex(q.a), b: hex(q.b), c: hex(q.c), form: num(q.form, 9), split: num(q.split, 9), sign: num(q.sign, 40), t: now() }; } if ('color' in b || 'motto' in b || 'crest' in b) save();
      return { ok: true, ...c, album: (db.album[r] || []).length, goals: (db.goal[r] || []).filter(g => g.done).map(g => ({ key: g.key, goal: g.goal, done: g.done })), who: r.startsWith('dm:') ? r.slice(3).split('|').map(k => nameOf(k) || k) : [] };
    },
    '/x/cal': (me, b) => {
      const r = room(me, b.room); if (!r) return bad('Kein Zugriff.', 403); const l = (db.cal[r] || []).filter(e => e.t > now() - 40 * 864e5), x = l.find(e => e.id === b.id); db.cal[r] = l;
      if (b.add) { const s = txt(b.add, 60), t = num(b.t, 4e12); if (!s) return bad('Schreib zuerst etwas.'); if (t < now() - 6e4 || t > now() + 400 * 864e5) return bad('Such einen Tag in der Zukunft aus.'); if (l.length >= 100) return bad('Der Kalender ist voll.'); l.push({ id: id(), text: s, t, by: me, yes: { [me]: 1 } }); }
      if (x && 'yes' in b) x.yes[me] = b.yes ? 1 : 0; if (x && b.del && (x.by === me || isAdmin(me))) l.splice(l.indexOf(x), 1); if (b.add || x) save();
      return { ok: true, list: l.slice().sort((a, c) => a.t - c.t).map(e => ({ id: e.id, text: e.text, t: e.t, by: nameOf(e.by) || e.by, mine: e.by === me, my: e.yes[me], yes: Object.keys(e.yes).filter(k => e.yes[k]).map(k => nameOf(k) || k) })) };
    },
    // Quiz: der Server merkt sich Startzeit und Antworten. Die Fragen kennt jeder Launcher selbst (gleiche Reihenfolge durch seed).
    '/x/quiz': (me, b) => {
      const r = room(me, b.room); if (!r) return bad('Kein Zugriff.', 403); for (const [k, q] of quiz) if (now() - q.t0 > 36e5) quiz.delete(k); let q = quiz.get(r); const N = 10, ONE = 18000, over = !q || now() > q.t0 + N * ONE;
      if (b.start && over) quiz.set(r, q = { by: me, seed: crypto.randomInt(1, 1e9), t0: now() + 8000, a: {} }); if (!q) return { ok: true, now: now(), off: true };
      if (b.join || b.start) q.a[me] ||= {}; if ('i' in b) { const i = num(b.i, N - 1), t = now() - q.t0 - i * ONE; if (t >= 0 && t < 13000) { const m = q.a[me] ||= {}; if (!(i in m)) m[i] = [num(b.v, 3), t]; } }
      const cur = Math.floor((now() - q.t0) / ONE), shown = i => i < cur || (now() - q.t0) % ONE >= 13000; return { ok: true, now: now(), t0: q.t0, seed: q.seed, n: N, by: nameOf(q.by) || q.by, a: Object.fromEntries(Object.entries(q.a).map(([k, m]) => [nameOf(k) || k, Object.fromEntries(Object.entries(m).map(([i, v]) => [i, k === me || shown(+i) ? v : 1]))])) };
    },
    // Sterne-Nacht: alle sehen dieselben Sternschnuppen. Faengt ihr eine zusammen, zaehlt sie dreifach.
    '/x/night': (me, b) => {
      const r = room(me, b.room); if (!r) return bad('Kein Zugriff.', 403); const slot = Math.floor(now() / 10000); let q = night.get(r); if (!q) night.set(r, q = { in: {}, hit: {} }); q.in[me] = now(); for (const k of Object.keys(q.hit)) if (+k < slot - 3) delete q.hit[k]; for (const k of Object.keys(q.in)) if (now() - q.in[k] > 9000) delete q.in[k];
      let won = 0; if ('hit' in b && [slot, slot - 1].includes(+b.hit)) { const h = q.hit[+b.hit] ||= {}; if (!h[me]) { h[me] = 1; const n = Object.keys(h).length; won = n === 1 ? 1 : n === 2 ? 5 : 3; club(r).stars = Math.min(1e6, club(r).stars + won); save(); } }
      return { ok: true, now: now(), won, stars: club(r).stars, who: Object.keys(q.in).map(k => nameOf(k) || k), hit: Object.fromEntries(Object.entries(q.hit).map(([k, h]) => [k, Object.keys(h).map(u => nameOf(u) || u)])) };
    },
    // Danke-Runde: ein Stern am Tag, man sieht nur die eigene Zahl
    '/x/star': (me, b) => {
      const d = new Date(now()).toISOString().slice(0, 10), m = db.star[me] ||= { n: 0, d: '', l: [] };
      if (b.to) { const f = String(b.to).toLowerCase(), ro = b.room && room(me, b.room), ok = friendsOf(me).includes(f) || (ro && ro.startsWith('grp:') && inGroup && inGroup(ro.slice(4), f)); if (f === me || !ok || api.blocked(me, f)) return bad('Ihr seid keine Freunde.', 403); if (m.d === d) return bad('Du hast heute schon einen Stern verschenkt.', 429); m.d = d; const o = db.star[f] ||= { n: 0, d: '', l: [] }; o.n++; o.l.push({ by: me, t: now(), text: txt(b.text, 60) }); o.l = o.l.slice(-30); save(); }
      return { ok: true, n: m.n, free: m.d !== d, list: m.l.slice().reverse().map(x => ({ by: nameOf(x.by) || x.by, t: x.t, text: x.text })) };
    },
    // ---- 642/643 Fehler melden und Antwort bekommen ----
    '/x/bug': (me, b) => {
      const B = db.bugs, adm = !!isAdmin(me);
      if (b.text !== undefined && !b.id) { const s = txt(b.text, 600); if (s.length < 5) return bad('Schreib kurz dazu, was nicht stimmt.'); if (!limit(me, 'bug', 8, 864e5)) return bad('Heute hast du schon acht Fehler gemeldet. Danke!', 429); let pic = ''; if (b.pic) { const q = db.blobs[String(b.pic)]; if (!q || q.by !== me || !q.type.startsWith('image/')) return bad('Dieses Bild gibt es nicht mehr.', 404); q.bug = true; pic = String(b.pic); } const l = Object.entries(B).sort((x, y) => x[1].t - y[1].t); while (l.length >= 500) { const [k, q] = l.shift(); drop(q.pic); delete B[k]; } B[id()] = { by: me, t: now(), text: s, pic, ver: txt(b.ver, 20), page: txt(b.page, 30), sys: txt(b.sys, 40), st: 'neu', ans: '', seen: 1 }; save(); }
      const x = b.id && Object.hasOwn(B, String(b.id)) ? B[b.id] : null; if (x && adm) { if (['neu', 'arbeit', 'fertig', 'geht'].includes(b.st)) { x.st = b.st; x.seen = 0; } if ('ans' in b) { x.ans = txt(b.ans, 400); x.seen = 0; } if (b.del) { drop(x.pic); delete B[b.id]; } save(); }
      if (b.read) { for (const q of Object.values(B)) if (q.by === me) q.seen = 1; save(); }
      return { ok: true, admin: adm, list: Object.entries(B).filter(([, q]) => q.by === me || (adm && b.all)).map(([i, q]) => ({ id: i, t: q.t, text: q.text, pic: q.pic, ver: q.ver, page: q.page, sys: q.sys, st: q.st, ans: q.ans, neu: q.by === me && !q.seen, by: adm ? nameOf(q.by) || q.by : undefined })).sort((a, c) => c.t - a.t).slice(0, 200) };
    },
    // ---- 645 bis 650: was gerade fuer alle gilt. Admins stellen es ein, alle anderen lesen es nur. ----
    '/x/now': (me, b) => {
      const c = db.conf, adm = !!isAdmin(me), t = now(); c.flags ||= {}; c.testers ||= []; c.news ||= []; c.sales ||= [];
      if (b.set) { if (!adm) return bad('Nur für Admins.', 403); const q = b.set, when = (a, z) => [num(a, 4e12), num(z, 4e12)];
        if (q.flag) { const n = num(q.flag.n, 9999); if (!n || !['', 'off', 'test'].includes(q.flag.v)) return bad('Diese Funktion gibt es nicht.'); if (q.flag.v) c.flags[n] = q.flag.v; else delete c.flags[n]; }
        if (q.tester) { const k = txt(q.tester, 40).toLowerCase(); if (!nameOf(k)) return bad('Diesen Namen gibt es nicht.', 404); c.testers = c.testers.includes(k) ? c.testers.filter(x => x !== k) : [...c.testers, k].slice(-200); }
        if (q.news) { const [a, z] = when(q.news.at || t, q.news.end || 0), s = txt(q.news.text, 240); if (s.length < 3) return bad('Schreib zuerst einen Text.'); c.news.push({ id: id(), at: a, end: z || a + 7 * 864e5, text: s, en: txt(q.news.en, 240) }); c.news = c.news.slice(-30); }
        if (q.sale) { const [a, z] = when(q.sale.from, q.sale.to), cat = ['', 'cape', 'wings', 'hat', 'pet', 'shield', 'trail', 'foot', 'winfx', 'emote'].includes(q.sale.cat) ? q.sale.cat : null, off = num(q.sale.off, 90); if (cat === null || off < 5 || !a || z <= a || z < t || z - a > 31 * 864e5) return bad('Schau noch mal auf Anfang, Ende und Prozent.'); c.sales.push({ id: id(), from: a, to: z, cat, off, name: txt(q.sale.name, 40) }); c.sales = c.sales.slice(-30); }
        if (q.del) { c.news = c.news.filter(x => x.id !== q.del); c.sales = c.sales.filter(x => x.id !== q.del); delete db.build[q.del]; }
        if (q.poll) { const o = (Array.isArray(q.poll.o) ? q.poll.o : []).map(x => txt(x, 60)).filter(Boolean).slice(0, 6), f = txt(q.poll.q, 140); if (f.length < 5 || o.length < 2) return bad('Eine Umfrage braucht eine Frage und zwei Antworten.'); db.poll = { id: id(), q: f, o, t, end: t + 14 * 864e5, v: {} }; } if (q.pollEnd) db.poll = {};
        if (q.build) { const i = q.build.id && db.build[q.build.id] ? q.build.id : id(), o = db.build[i] || { t }, s = txt(q.build.text ?? o.text, 120); if (s.length < 3) return bad('Schreib zuerst einen Text.'); if (Object.keys(db.build).length >= 60 && !db.build[i]) return bad('Die Liste ist voll. Nimm zuerst etwas heraus.'); db.build[i] = { ...o, text: s, en: txt(q.build.en ?? o.en, 120), st: ['idee', 'bau', 'test', 'fertig'].includes(q.build.st) ? q.build.st : o.st || 'idee', t }; }
        save(); }
      const P = db.poll; if ('vote' in b && P.id && P.end > t) { const v = num(b.vote, 5); if (v < P.o.length) { P.v[me] = v; save(); } }
      const test = adm || c.testers.includes(me), off = Object.entries(c.flags).filter(([, v]) => v === 'off' || (v === 'test' && !test)).map(([n]) => +n), my = P.id && Object.hasOwn(P.v, me) ? P.v[me] : null, cnt = P.id ? P.o.map((_, i) => Object.values(P.v).filter(v => v === i).length) : [];
      return { ok: true, now: t, admin: adm, test, off, news: c.news.filter(x => x.at <= t && x.end > t).map(({ id: i, text, en, at }) => ({ id: i, text, en, at })), sale: c.sales.filter(x => x.from <= t && x.to > t), poll: P.id && P.end > t ? { id: P.id, q: P.q, o: P.o, my, n: my !== null || adm ? cnt : null } : null, build: Object.entries(db.build).map(([i, x]) => ({ id: i, ...x })).sort((a, z) => z.t - a.t), ...(adm ? { flags: c.flags, testers: c.testers.map(k => nameOf(k) || k), plan: [...c.news.map(x => ({ ...x, k: 'news' })), ...c.sales.map(x => ({ ...x, k: 'sale', at: x.from, end: x.to }))].filter(x => x.end > t).sort((a, z) => a.at - z.at) } : {}) };
    },
    // ---- 644 Uebersicht: nur Zahlen und offene Dinge ----
    '/x/admin': me => {
      if (!isAdmin(me)) return bad('Nur für Admins.', 403); const t = now(), B = Object.values(db.bugs), D = new Date(t).toISOString().slice(0, 10), on = [...seen].filter(([, x]) => t - x < 3 * 6e4).map(([k]) => nameOf(k) || k), hist = db.conf.days ||= {};
      return { ok: true, now: t, online: on.sort().slice(0, 100), today: (hist[D] || []).length, week: Object.entries(hist).sort().slice(-7).map(([d, l]) => [d, l.length]), bugs: B.filter(x => x.st === 'neu').length, work: B.filter(x => x.st === 'arbeit').length, reports: Object.keys(db.reports).length, ideas: Object.values(db.ideas).filter(x => t - x.t < 7 * 864e5).length, votes: db.poll.id ? Object.keys(db.poll.v).length : 0, off: Object.entries(db.conf.flags || {}).filter(([, v]) => v === 'off').map(([n]) => +n), mem: Math.round(Object.values(db.blobs).reduce((a, q) => a + q.n, 0) / 1e6), top: B.filter(x => x.st === 'neu' || x.st === 'arbeit').reduce((o, x) => { const k = x.page || '?'; o[k] = (o[k] || 0) + 1; return o; }, {}) };
    },
    // ---- 632 Nachricht aufs Handy (freiwillig, ueber die App ntfy; es geht nie ein Name raus) ----
    '/x/push': (me, b) => {
      if (b.on === true) db.push[me] ||= { topic: 'cloudy-' + id(), t: 0 }; if (b.on === false) delete db.push[me]; if ('on' in b) save(); const q = db.push[me];
      if (b.test && q) { if (!limit(me, 'pt', 5, 36e5)) return bad('Warte kurz.', 429); shout(me, 'Es klappt! So sieht eine Nachricht von Cloudy aus.'); }
      if (b.to) { const f = String(b.to).toLowerCase(); if (!friendsOf(me).includes(f) || api.blocked(me, f)) return bad('Ihr seid keine Freunde.', 403); if (!db.push[f]) return bad('Dein Freund bekommt keine Nachrichten aufs Handy.'); if (!limit(me, 'pr' + f, 1, 36e5)) return bad('Du hast diesen Freund schon gerufen. Warte eine Stunde.', 429); shout(f, 'Ein Freund ruft dich. Kommst du spielen?'); }
      return { ok: true, topic: q ? q.topic : '', url: push };
    },
    // Grosses Treffen: nur Admins legen es fest
    '/x/meetup': (me, b) => {
      const M = db.meet; if (isAdmin(me) && b.set) { const h = b.set, t = num(h.t, 4e12); if (!/^[a-z0-9.-]{3,100}$/i.test(h.host || '') || t < now()) return bad('Es fehlt noch die Adresse oder ein Tag in der Zukunft.'); Object.assign(M, { t, host: h.host, port: num(h.port, 65535) || 25565, ver: txt(h.ver, 24), text: txt(h.text, 120), yes: {} }); save(); } if (isAdmin(me) && b.clear) { db.meet = {}; save(); return { ok: true, admin: true }; }
      if (!M.t || now() > M.t + 4 * 36e5) return { ok: true, admin: !!isAdmin(me), now: now() }; if ('yes' in b) { if (b.yes) M.yes[me] = 1; else delete M.yes[me]; save(); } const l = Object.keys(M.yes), F = friendsOf(me);
      return { ok: true, admin: !!isAdmin(me), now: now(), t: M.t, ver: M.ver, text: M.text, n: l.length, my: !!M.yes[me], friends: l.filter(k => F.includes(k)).map(k => nameOf(k) || k), ...(now() > M.t - 6e5 ? { host: M.host, port: M.port } : {}) };
    },
    '/x/ideas': (me, b) => { const I = db.ideas; if (b.text) { const s = txt(b.text, 240); if (s.length < 5) return bad('Schreib ein bisschen mehr.'); if (!limit(me, 'idea', 5, 864e5)) return bad('Heute hast du schon fünf Ideen geschickt.', 429); I[id()] = { by: me, t: now(), text: s, votes: { [me]: 1 }, st: '' }; } const x = I[String(b.id || '')]; if (x && b.vote) { if (x.votes[me]) delete x.votes[me]; else x.votes[me] = 1; } if (x && b.del && (x.by === me || isAdmin(me))) delete I[b.id]; if (x && isAdmin(me) && 'st' in b) x.st = ['', 'plan', 'done'].includes(b.st) ? b.st : ''; if (b.text || b.id) save(); return { ok: true, admin: !!isAdmin(me), list: Object.entries(I).map(([i, q]) => ({ id: i, by: nameOf(q.by) || q.by, text: q.text, t: q.t, st: q.st, n: Object.keys(q.votes).length, voted: !!q.votes[me], mine: q.by === me })).sort((a, c) => c.n - a.n || c.t - a.t).slice(0, 200) }; }
  };
  const api = { // Der Konto-Server fragt das vor jeder Nachricht und jeder Freundschaftsanfrage
    blocked: (a, b) => (db.block[a] || []).includes(b) || (db.block[b] || []).includes(a),
    mayMsg: (from, to) => !api.blocked(from, to) && (db.me[to] || {}).msg !== 'none',
    mayAsk: (from, to) => { const a = (db.me[to] || {}).ask || 'all'; return !api.blocked(from, to) && (a === 'all' || (a === 'fof' && friendsOf(from).some(k => friendsOf(to).includes(k)))); }
  };
  return { ...api, handle: async (me, p, b) => { const f = Object.hasOwn(R, p) && R[p]; if (f) here(String(me).toLowerCase()); return f ? f(String(me).toLowerCase(), b || {}) : bad('Unbekannt.', 404); }, flush: () => { clearTimeout(t); t = null; write(); } };
};
