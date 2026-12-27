// Clip-Rekorder: nimmt nur das Minecraft-Fenster auf (ohne Ton) und behaelt die letzten Sekunden im Speicher. Auf die Festplatte kommt erst etwas, wenn man die Taste drueckt.
const fs = require('fs'), path = require('path');
module.exports = ({ ipcMain, app, root, shell, send, main }) => {
  const E = require('electron'), dir = path.join(root, 'clips'), KEYS = ['Alt+C', 'Alt+R', 'Ctrl+Shift+F8'];
  let set = { len: 0, key: KEYS[0] }, w = null, timer = null, playing = false;
  const stop = () => { clearTimeout(timer); timer = null; try { E.globalShortcut.unregister(set.key); } catch {} if (w && !w.isDestroyed()) w.destroy(); w = null; };
  const find = async n => {
    if (!playing || !set.len) return; let s = null;
    try { s = (await E.desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } })).find(x => /^Minecraft\b/.test(x.name) && !/Launcher/i.test(x.name)); } catch {}
    if (!playing || !set.len || w) return;
    if (!s) { if (n < 24) timer = setTimeout(() => find(n + 1), 5000); else send('clip', { error: 'nofind' }); return; }
    w = new E.BrowserWindow({ show: false, width: 200, height: 120, skipTaskbar: true, webPreferences: { preload: path.join(__dirname, 'clip-preload.js'), contextIsolation: true, backgroundThrottling: false } });
    const me = w; w.on('closed', () => { if (w === me) w = null; });
    await w.loadFile(path.join(__dirname, 'clip.html')); if (w !== me) return; w.webContents.send('clip:go', { id: s.id, len: set.len });
    const ok = E.globalShortcut.register(set.key, save); send('clip', { ready: true, key: set.key, taken: !ok });
  };
  const save = () => { if (w && !w.isDestroyed()) w.webContents.send('clip:save'); };
  const list = () => { try { return fs.readdirSync(dir).filter(f => /\.webm$/.test(f)).map(f => { const s = fs.statSync(path.join(dir, f)); return { f, t: s.mtimeMs, size: s.size, url: require('url').pathToFileURL(path.join(dir, f)).href }; }).sort((a, b) => b.t - a.t).slice(0, 60); } catch { return []; } };
  const one = f => { const p = path.join(dir, path.basename(String(f || ''))); if (!/\.webm$/.test(p) || !fs.existsSync(p)) throw new Error('Den Clip gibt es nicht mehr.'); return p; };
  ipcMain.on('clip:data', (e, b) => { if (!w || e.sender !== w.webContents || !b || !b.byteLength) return; const d = new Date(), z = n => String(n).padStart(2, '0'), f = `Clip ${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())}.webm`; try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, f), Buffer.from(b)); send('clip', { saved: f }); } catch (x) { send('clip', { error: String(x.message || x) }); } });
  ipcMain.on('clip:fail', (e, m) => { if (w && e.sender === w.webContents) { stop(); send('clip', { error: String(m) }); } });
  const F = {
    set: o => { const n = { len: [30, 60].includes(+o.len) ? +o.len : 0, key: KEYS.includes(o.key) ? o.key : KEYS[0] }; if (n.len === set.len && n.key === set.key) return; stop(); set = n; if (playing && set.len) find(0); },
    list, open: () => { fs.mkdirSync(dir, { recursive: true }); shell.openPath(dir); }, show: f => shell.showItemInFolder(one(f)), del: async f => { await shell.trashItem(one(f)); return list(); }, now: save
  };
  ipcMain.handle('clip', async (_e, n, a) => { try { if (!Object.hasOwn(F, n)) throw new Error('?'); return { ok: true, r: await F[n](a) }; } catch (e) { return { ok: false, error: String(e.message || e) }; } });
  app.on('will-quit', stop); app.on('browser-window-created', (_e, b) => b.on('closed', () => { if (b !== w && w && !(main() && !main().isDestroyed())) stop(); }));
  return { start: () => { playing = true; if (set.len) find(0); }, stop: () => { playing = false; stop(); }, dir };
};
