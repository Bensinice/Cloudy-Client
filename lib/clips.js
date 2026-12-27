// Clip-Rekorder: nimmt nur das Minecraft-Fenster auf (auf Wunsch mit Ton) und behaelt die letzten Sekunden im Speicher. Auf die Festplatte kommt erst etwas, wenn man die Taste drueckt.
const fs = require('fs'), path = require('path');
module.exports = ({ ipcMain, app, root, shell, send, main, gameDir = () => '', light = () => {} }) => {
  const E = require('electron'), dir = path.join(root, 'clips'), KEYS = ['Alt+C', 'Alt+R', 'Ctrl+Shift+F8'];
  let set = { len: 0, key: KEYS[0] }, w = null, timer = null, playing = false, more = { snd: false, best: false, mark: true, light: true }, ver = '', eye = null, eyeT = 0;
  const stop = () => { clearTimeout(timer); timer = null; try { E.globalShortcut.unregister(set.key); } catch {} if (w && !w.isDestroyed()) w.destroy(); w = null; light(false); };
  const find = async n => {
    if (!playing || !set.len) return; let s = null;
    try { s = (await E.desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } })).find(x => /^Minecraft\b/.test(x.name) && !/Launcher/i.test(x.name)); } catch {}
    if (!playing || !set.len || w) return;
    if (!s) { if (n < 24) timer = setTimeout(() => find(n + 1), 5000); else send('clip', { error: 'nofind' }); return; }
    w = new E.BrowserWindow({ show: false, width: 200, height: 120, skipTaskbar: true, webPreferences: { preload: path.join(__dirname, 'clip-preload.js'), contextIsolation: true, backgroundThrottling: false } });
    const me = w; w.on('closed', () => { if (w === me) w = null; });
    await w.loadFile(path.join(__dirname, 'clip.html')); if (w !== me) return; w.webContents.send('clip:go', { id: s.id, len: set.len, snd: more.snd });
    const ok = E.globalShortcut.register(set.key, save); send('clip', { ready: true, key: set.key, taken: !ok }); if (more.light) light(true);
  };
  const save = () => { if (w && !w.isDestroyed()) w.webContents.send('clip:save'); };
  const list = () => { try { return fs.readdirSync(dir).filter(f => /\.(webm|gif)$/.test(f)).map(f => { const s = fs.statSync(path.join(dir, f)); return { f, t: s.mtimeMs, size: s.size, url: require('url').pathToFileURL(path.join(dir, f)).href }; }).sort((a, b) => b.t - a.t).slice(0, 60); } catch { return []; } };
  const one = f => { const p = path.join(dir, path.basename(String(f || ''))); if (!/\.(webm|gif)$/.test(p) || !fs.existsSync(p)) throw new Error('Den Clip gibt es nicht mehr.'); return p; };
  ipcMain.on('clip:data', (e, b) => { if (!w || e.sender !== w.webContents || !b || !b.byteLength) return; const d = new Date(), z = n => String(n).padStart(2, '0'), f = `Clip ${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())}.webm`; try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, f), Buffer.from(b)); send('clip', { saved: f }); } catch (x) { send('clip', { error: String(x.message || x) }); } });
  ipcMain.on('clip:fail', (e, m) => { if (w && e.sender === w.webContents) { stop(); send('clip', { error: String(m) }); } });
  // Marker (Alt+M) und bester Moment: die Mod schreibt config/cloudy-moment.json, daraus wird nach vier Sekunden ein Clip
  const mf = path.join(root, 'marker.json'), marks = () => { try { const l = JSON.parse(fs.readFileSync(mf, 'utf8')); return Array.isArray(l) ? l : []; } catch { return []; } }, keep = l => { fs.writeFileSync(mf, JSON.stringify(l.slice(-500))); return l; };
  const mark = () => { try { keep([...marks(), { t: Date.now(), v: ver, n: '' }]); send('clip', { mark: true }); } catch {} }, keyM = v => { try { E.globalShortcut.unregister('Alt+M'); if (v) E.globalShortcut.register('Alt+M', mark); } catch {} };
  const watch = v => { clearInterval(eye); eye = null; if (!v) return; const f = path.join(gameDir(ver), 'config', 'cloudy-moment.json'); eyeT = Date.now(); eye = setInterval(() => { if (!more.best || !w) return; fs.stat(f, (e, s) => { if (e || s.mtimeMs <= eyeT) return; eyeT = Date.now() + 20000; setTimeout(save, 4000); }); }, 2000); };
  const F = {
    more: o => { const old = more; more = { snd: !!o.snd, best: !!o.best, mark: !!o.mark, light: !!o.light }; if (playing) { keyM(more.mark); if (w) light(more.light); if (old.snd !== more.snd && set.len) { stop(); find(0); } } },
    read: f => { const p = one(f); if (fs.statSync(p).size > 4e8) throw new Error('Der Clip ist zu groß.'); return fs.readFileSync(p); },
    save: ({ name, ext, data }) => { const b = Buffer.from(data || []), e = ext === 'gif' ? 'gif' : 'webm'; if (b.length < 100 || !(e === 'gif' ? b.toString('latin1', 0, 4) === 'GIF8' : b.readUInt32BE(0) === 0x1A45DFA3)) throw new Error('Der Clip ist leer.'); const d = new Date(), z = n => String(n).padStart(2, '0'), f = `${String(name || 'Clip').replace(/[^\wäöüÄÖÜß -]/g, '').slice(0, 30) || 'Clip'} ${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())}.${e}`; fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, f), b); return f; },
    copy: f => new Promise((ok, no) => { const p = one(f), cp = require('child_process'), done = e => e ? no(new Error('Kopieren hat nicht geklappt.')) : ok(true); // Pfad nur als Umgebungsvariable, nie im Befehl
      if (process.platform === 'win32') cp.execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Set-Clipboard -LiteralPath $env:CLOUDY_CLIP'], { env: { ...process.env, CLOUDY_CLIP: p }, windowsHide: true, timeout: 15000 }, done); else if (process.platform === 'darwin') cp.execFile('osascript', ['-e', 'on run a', '-e', 'set the clipboard to (POSIX file (item 1 of a))', '-e', 'end run', p], { timeout: 15000 }, done); else no(new Error('Das geht auf Windows und Mac.')); }),
    marks, markName: ({ t, n }) => { const l = marks(), m = l.find(x => x.t === t); if (m) m.n = String(n || '').slice(0, 60); keep(l); }, markDel: t => keep(marks().filter(m => m.t !== t)),
    set: o => { const n = { len: [30, 60].includes(+o.len) ? +o.len : 0, key: KEYS.includes(o.key) ? o.key : KEYS[0] }; if (n.len === set.len && n.key === set.key) return; stop(); set = n; if (playing && set.len) find(0); },
    list, open: () => { fs.mkdirSync(dir, { recursive: true }); shell.openPath(dir); }, show: f => shell.showItemInFolder(one(f)), del: async f => { await shell.trashItem(one(f)); return list(); }, now: save
  };
  ipcMain.handle('clip', async (_e, n, a) => { try { if (!Object.hasOwn(F, n)) throw new Error('?'); return { ok: true, r: await F[n](a) }; } catch (e) { return { ok: false, error: String(e.message || e) }; } });
  app.on('will-quit', stop); app.on('browser-window-created', (_e, b) => b.on('closed', () => { if (b !== w && w && !(main() && !main().isDestroyed())) stop(); }));
  return { start: v => { playing = true; ver = String(v || ''); if (more.mark) keyM(true); watch(true); if (set.len) find(0); }, stop: () => { playing = false; keyM(false); watch(false); stop(); }, dir };
};
