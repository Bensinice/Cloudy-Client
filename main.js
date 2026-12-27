const { app, BrowserWindow, ipcMain, shell, safeStorage, dialog, nativeImage, net, Notification } = require('electron');
// Nur ein Cloudy-Launcher gleichzeitig: ein zweiter Start holt das offene Fenster nach vorne und beendet sich sofort
if (!app.requestSingleInstanceLock()) { app.exit(0); process.exit(0); }
app.on('second-instance', () => { try { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.show(); w.focus(); } } catch {} });
try { app.commandLine.appendSwitch('disk-cache-size', String(32 * 1024 * 1024)); } catch {} // kleinerer Festplatten-Cache
const REMOTE_H = new Map(); let remoteBus = () => {}; // Handy-Fernsteuerung (lib/remote.js): alle ipcMain.handle-Funktionen merken, damit der Browser sie aufrufen kann
{ const _h0 = ipcMain.handle.bind(ipcMain); ipcMain.handle = (n, f) => { REMOTE_H.set(n, f); return _h0(n, f); }; }
// Unvollständige Installation (z. B. abgebrochenes Update, Virenscanner): verständliche Meldung statt „JavaScript error in the main process“
{
  const need = ['lib/zipread.js', 'lib/modinfo.js', 'lib/options.js', 'lib/java.js', 'lib/packs.js', 'lib/net.js'], miss = need.filter(f => !require('fs').existsSync(require('path').join(__dirname, f)));
  if (miss.length) {
    app.whenReady().then(() => { try { const r = dialog.showMessageBoxSync({ type: 'error', title: 'Cloudy', message: 'Die Cloudy-Installation ist unvollständig.', detail: 'Es fehlen Dateien (' + miss.join(', ') + '). Wahrscheinlich wurde ein Update abgebrochen oder ein Virenscanner hat eine Datei entfernt.\n\nLade den aktuellen Installer von GitHub und installiere Cloudy einfach darüber – Konten, Einstellungen und Mods bleiben erhalten.', buttons: ['Download-Seite öffnen', 'Beenden'], defaultId: 0 }); if (r === 0) shell.openExternal('https://github.com/Bensinice/cloudy-client/releases/latest'); } catch {} app.exit(1); });
    return;
  }
}
const os = require('os');
const crypto = require('crypto');

const path = require('path');
const fs = require('fs');
const { execFileSync, spawnSync, spawn } = require('child_process');
const { openZip } = require('./lib/zipread');
const { mergeJar } = require('./lib/jarmerge');
const { Client, Authenticator } = require('minecraft-launcher-core');
const { readJarInfo, prettyName } = require('./lib/modinfo');
const { checkJar } = require('./lib/modcompat');
const { explain: explainCrash } = require('./lib/crash');
const optsSync = require('./lib/options');
const { findSystemJava } = require('./lib/java');
const { readPackInfo } = require('./lib/packs');

// Konfiguration: config/app.json → "updateRepo": "deinname/cloudy" (dann sucht der Update-Knopf automatisch dort)
const APP_CFG = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'config', 'app.json'), 'utf8')); } catch { return {}; } })();
const DEFAULT_REPO = 'Bensinice/Cloudy-Client'; // immer dieselbe Quelle (config/app.json wird bei Updates behalten und kann veraltet sein)

let win;
const root = path.join(app.getPath('userData'), 'minecraft');
const fastAssets = require('./lib/fastassets');
fastAssets.install(require('minecraft-launcher-core/components/handler'));
const HDR = { headers: { 'User-Agent': 'Cloudy-Launcher/0.9.10 (github.com/cloudy-launcher; contact via launcher)' } };
const send = (ch, d) => { try { remoteBus(ch, d); } catch {} return win && !win.isDestroyed() && win.webContents.send(ch, d); };
// Netzwerk: zuerst Chromium (nutzt Windows-Proxy, DNS und Zertifikate des Systems – klappt auch bei Freunden mit Schul-/Firmen-/Antivirus-Netz), sonst Node. Mit Zeitlimit und einem zweiten Versuch.
async function mfetch(u, o) {
  let last;
  for (let i = 0; i < 2; i++) {
    for (const f of [net && app.isReady() ? (x, y) => net.fetch(x, y) : null, (x, y) => fetch(x, y)]) {
      if (!f) continue;
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000);
      try { return await f(u, { ...(o || {}), signal: ctl.signal }); } catch (e) { last = e; } finally { clearTimeout(t); }
    }
    await new Promise(r => setTimeout(r, 600));
  }
  try { return await dohFetch(u, o); } catch (e) { last = last || e; }
  throw last;
}
// Dritter Weg, wenn DNS/Provider eine Seite sperrt: Adresse per DNS-ueber-HTTPS (Cloudflare/Google, direkt per IP) holen und mit richtigem Hostnamen verbinden
const dohCache = new Map();
async function dohIp(host) {
  const c = dohCache.get(host); if (c && Date.now() - c.t < 3600e3) return c.ip;
  const https = require('https');
  const q = base => new Promise((res, rej) => { const rq = https.get(base + '?name=' + encodeURIComponent(host) + '&type=A', { headers: { accept: 'application/dns-json' }, timeout: 6000 }, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { const a = (JSON.parse(b).Answer || []).find(x => x.type === 1); a ? res(a.data) : rej(new Error('no A')); } catch (e) { rej(e); } }); }); rq.on('error', rej); rq.on('timeout', () => rq.destroy(new Error('doh timeout'))); });
  let ip; for (const b of ['https://1.1.1.1/dns-query', 'https://8.8.8.8/resolve', 'https://9.9.9.9:5053/dns-query']) { try { ip = await q(b); if (ip) break; } catch {} }
  if (!ip) throw new Error('DNS-over-HTTPS nicht erreichbar');
  dohCache.set(host, { ip, t: Date.now() }); return ip;
}
async function dohFetch(u, o) {
  const https = require('https'), url = new URL(u), ip = await dohIp(url.hostname), body = o && o.body ? o.body : null;
  return new Promise((res, rej) => {
    const rq = https.request({ host: ip, servername: url.hostname, port: url.port || 443, path: url.pathname + url.search, method: (o && o.method) || 'GET', headers: { ...((o && o.headers) || {}), Host: url.hostname }, timeout: 20000 }, r => {
      const ch = []; r.on('data', d => ch.push(d)); r.on('end', () => { const h = new Headers(); for (const [k, v] of Object.entries(r.headers)) if (typeof v === 'string') h.set(k, v); const st = r.statusCode || 0; res(new Response([204, 304].includes(st) ? null : Buffer.concat(ch), { status: st, headers: h })); });
    });
    rq.on('error', rej); rq.on('timeout', () => rq.destroy(new Error('timeout'))); if (body) rq.write(body); rq.end();
  });
}
// Antwort lesen: kommt 30 s lang nichts mehr an, wird abgebrochen (früher hing der Start dann bis zum Neustart von Cloudy). „Abbrechen“ beendet auch laufende Downloads des Starts
async function bodyBuf(r) {
  if (!r.body || !r.body.getReader) return Buffer.from(await r.arrayBuffer());
  const rd = r.body.getReader(), out = [], mine = launching;
  for (;;) {
    let t, c; const x = await Promise.race([rd.read(), new Promise((_, no) => { const t0 = Date.now(); t = setInterval(() => { if (Date.now() - t0 > 30000) no(new Error('Die Verbindung ist stehen geblieben.')); else if (mine && launchCancelled) no(new Error('Abgebrochen.')); }, 250); c = no; })]).catch(e => { rd.cancel().catch(() => {}); throw e; }).finally(() => clearInterval(t)); void c;
    if (x.done) return Buffer.concat(out); out.push(Buffer.from(x.value));
  }
}
// Erst daneben schreiben, dann umbenennen: ein Absturz mittendrin lässt nie eine halbe Datei zurück
function safeWrite(f, data) { const tmp = f + '.neu'; fs.writeFileSync(tmp, data); try { fs.renameSync(tmp, f); } catch { fs.writeFileSync(f, data); fs.rmSync(tmp, { force: true }); } }
const getJSON = async u => { const r = await mfetch(u, HDR); if (!r.ok) throw new Error(r.status + ' ' + u); return JSON.parse((await bodyBuf(r)).toString('utf8')); };
async function download(url, dest) {
  const r = await mfetch(url, HDR);
  if (!r.ok) throw new Error('Download fehlgeschlagen: ' + url);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  safeWrite(dest, await bodyBuf(r));
}

const IS_MAC = process.platform === 'darwin', IS_WIN = process.platform === 'win32';
if (process.platform === 'linux') { app.commandLine.appendSwitch('no-sandbox'); app.commandLine.appendSwitch('disable-gpu-sandbox'); } // AppImage hat kein setuid-Sandbox-Helferprogramm

const uiPrefFile = path.join(app.getPath('userData'), 'ui-pref.json');
const uiPref = () => { try { return JSON.parse(fs.readFileSync(uiPrefFile, 'utf8')) || {}; } catch { return {}; } };
function createWindow() {
  const TR = uiPref().transparent === true && !IS_MAC; // Glas-Theme: durchsichtiges Fenster (geht nur beim Erstellen des Fensters)
  const platformOpts = TR ? { frame: false, transparent: true, hasShadow: false, autoHideMenuBar: true } : IS_MAC
    ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 20, y: 20 } } // ohne vibrancy: das Fenster ist eh deckend, die macOS-Unschärfe dahinter kostete auf Retina-Displays viel Leistung
    : IS_WIN
      // Windows: eigene Titelleiste, die System-Knöpfe (–, □, ×) bleiben oben rechts
      ? { titleBarStyle: 'hidden', autoHideMenuBar: true } // eigene, theme-passende Fensterknöpfe im Fenster (siehe .wc)
      : { autoHideMenuBar: true };
  win = new BrowserWindow({
    width: 1040, height: 700, minWidth: 880, minHeight: 600,
    ...platformOpts,
    backgroundColor: TR ? '#00000000' : '#cfe8ff',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true }
  });
  if (!IS_MAC) win.removeMenu();
  win.webContents.on('before-input-event', (e, i) => { // Notfall-Kürzel, auch wenn die Oberfläche hängt: F5 / Strg+R = neu laden, Strg+Umschalt+U = Update erzwingen
    if (i.type !== 'keyDown') return; const k = String(i.key).toLowerCase(), c = i.control || i.meta;
    if (k === 'f5' || (c && !i.shift && k === 'r')) { e.preventDefault(); reloadUi(); }
    else if (c && i.shift && k === 'u') { e.preventDefault(); forceUpdate(); }
  });
  // Nur beim Laden der Hauptseite prüfen, nicht bei eingebetteten Frames (z. B. dem Spotify-Player). Sonst gilt die Oberfläche fälschlich als hängend und „Neu laden“ stürzt sie ab.
  win.webContents.on('did-start-navigation', (e, url, inPlace, isMain) => {
    const main = e && typeof e === 'object' && 'isMainFrame' in e ? e.isMainFrame : isMain, same = e && typeof e === 'object' && 'isSameDocument' in e ? e.isSameDocument : inPlace;
    if (main && !same) armWatchdog();
  });
  armWatchdog();
  win.loadFile('index.html');
}
let uiReady = false, wdTimer = null;
function reloadUi() {
  if (!win || win.isDestroyed()) return;
  if (!uiReady) { try { win.webContents.forcefullyCrashRenderer(); } catch {} }
  win.webContents.reloadIgnoringCache();
}
function forceUpdate() {
  const r = localUpdate.force();
  if (!r.ok && win && !win.isDestroyed()) dialog.showMessageBox(win, { type: 'info', message: r.msg || 'Kein Update im Update-Ordner gefunden.', detail: 'Lege die Update-ZIP in den Update-Ordner und versuche es erneut.' });
  return r;
}
function armWatchdog() { // meldet sich die Oberfläche nicht innerhalb von 12 s, bietet Cloudy Neu laden / Update erzwingen an
  uiReady = false; clearTimeout(wdTimer);
  wdTimer = setTimeout(async () => {
    if (uiReady || !win || win.isDestroyed()) return;
    const r = await dialog.showMessageBox(win, { type: 'warning', buttons: ['Neu laden', 'Update erzwingen', 'Weiter warten'], defaultId: 0, cancelId: 2, message: 'Cloudy reagiert nicht.', detail: 'Die Oberfläche wurde nicht geladen. Du kannst sie neu laden oder das Update aus dem Update-Ordner erzwingen.' });
    if (r.response === 0) reloadUi(); else if (r.response === 1) forceUpdate(); else armWatchdog();
  }, 12000);
}
ipcMain.handle('rendererReady', () => { uiReady = true; clearTimeout(wdTimer); });
ipcMain.handle('appReload', () => reloadUi());
ipcMain.handle('forceUpdate', () => forceUpdate());

// Konfiguration für den Minecraft-Client (Theme, Widgets) – wird beim Start als -Dcloudy.cfg übergeben
const cfgFile = path.join(app.getPath('userData'), 'cloudy-client.json');
let cfgMem = null, cfgTxt = ''; // im Speicher halten und nur bei echten Änderungen schreiben. Ist die Datei kaputt, gilt die letzte gute Kopie
function cfgPatch(p) {
  if (!cfgMem) { for (const f of [cfgFile, cfgFile + '.bak']) { try { const t = fs.readFileSync(f, 'utf8'), j = JSON.parse(t); if (j && typeof j === 'object') { cfgMem = j; if (f === cfgFile) { cfgTxt = t; fs.writeFileSync(cfgFile + '.bak', t); } break; } } catch {} } cfgMem ||= {}; }
  Object.assign(cfgMem, p); const t = JSON.stringify(cfgMem); if (t !== cfgTxt) { try { safeWrite(cfgFile, t); cfgTxt = t; } catch {} } return JSON.parse(t);
}
let themeRelaunch = false;
ipcMain.handle('themeColor', (_e, { bg, fg, sky, accent, dark, id }) => {
  if (win && !win.isDestroyed()) { try { win.setBackgroundColor(id === 'glass' && !IS_MAC ? '#00000000' : bg); } catch {} }
  if (!IS_MAC && id && !themeRelaunch) { // Glas-Theme braucht ein anderes Fenster -> Cloudy startet einmal neu
    const want = id === 'glass', p = uiPref();
    if ((p.transparent === true) !== want && !mcProc) { themeRelaunch = true; try { fs.writeFileSync(uiPrefFile, JSON.stringify({ ...p, transparent: want })); } catch {} setTimeout(() => { app.relaunch(); app.exit(0); }, 500); }
  }
  if (Array.isArray(sky) && sky.length === 2 && sky.every(c => /^#[0-9a-f]{6}$/i.test(c))) cfgPatch({ theme: { id: String(id || ''), sky, accent: /^#[0-9a-f]{6}$/i.test(accent) ? accent : '#4aa3ff', dark: !!dark } });
});
const GATE_HASH = 'd9594a94758b1376db560e385a3acdebfa7639454c2f2a121d5a2628a142cc11';
ipcMain.handle('gate', async (_e, code) => { // Zugangscode: neue Codes kommen vom Konto-Server; der alte feste Code gilt nur noch, solange der Server noch keinen Zugangscode hat
  if (typeof code === 'string') {
    const legacyOk = require('crypto').createHash('sha256').update('cloudy-gate:' + code.trim().toLowerCase()).digest('hex') === GATE_HASH, ok = g => { cfgPatch({ gateOk: true, gateTok: typeof g === 'string' ? g : '' }); return { ok: true }; };
    if (!srvCfg()) return legacyOk ? ok() : { ok: false };
    const r = await srvCall('/gate', { code: code.trim() }).catch(() => null);
    if (!r) return { ok: false, error: 'The account server is not reachable – cannot check the code. Check your internet connection.' };
    if (r.ok) return ok(r.grant);
    if (r.legacy && legacyOk) return ok();
    return { ok: false, error: /abgelaufen/.test(r.error || '') ? 'This access code has expired.' : /aufgebraucht/.test(r.error || '') ? 'This access code has been used up.' : '' };
  }
  return { ok: cfgPatch({}).gateOk === true };
});
ipcMain.handle('gateAdmin', async (_e, { user, pass } = {}) => { // Admin-Anmeldung am Zugangscode-Bildschirm: nur Admin-Konten kommen so hinein
  if (!srvCfg()) return { ok: false, error: 'No account server configured.' };
  let r; try { r = await srvCall('/login', { user: String(user || '').trim(), pass: String(pass || ''), grant: '' }); } catch { return { ok: false, error: 'The account server is not reachable.' }; }
  if (!r.token || !r.user) return { ok: false, error: r.error || 'Wrong name or password.' };
  if (!r.user.admin) return { ok: false, error: 'This is not an admin account.' };
  cfgPatch({ gateOk: true, gateTok: '' });
  if (r.user.mustChange) { currentUser = null; pendingKey = r.user.name.toLowerCase(); srvPendTok = r.token; pendingRemember = true; return { ok: true, user: r.user.name, mustChange: true }; }
  const key = srvMirror(r.user); srvOpen(key, r.token, true);
  return { ok: true, user: r.user.name, admin: true };
});
const gateNeedsSrv = { ok: false, error: 'Zugangscodes brauchen den Konto-Server.' };
// ---- Request Key: Zugang anfragen (ohne Konto). Die Anfrage-ID bleibt lokal gespeichert, damit der Stand beim nächsten Start noch da ist. ----
const krFile = path.join(app.getPath('userData'), 'keyreq.json'), krRead = () => { try { const j = JSON.parse(fs.readFileSync(krFile, 'utf8')); return j && j.id && j.secret ? j : null; } catch { return null; } };
ipcMain.handle('keyReq', async (_e, { name, note } = {}) => {
  if (!srvCfg()) return { ok: false, error: 'No account server configured.' };
  const r = await srvCall('/keyreq', { name: String(name || ''), note: String(note || '') }).catch(() => null);
  if (!r) return { ok: false, error: 'The account server is not reachable.' };
  if (r.ok) { try { fs.writeFileSync(krFile, JSON.stringify({ id: r.id, secret: r.secret, name: String(name).trim() })); } catch {} }
  return { ok: !!r.ok, error: r.error || '' };
});
ipcMain.handle('keyReqStatus', async () => {
  const k = krRead(); if (!k) return { none: true };
  if (!srvCfg()) return { error: 'No account server configured.', name: k.name };
  const r = await srvCall('/keyreq/status', { id: k.id, secret: k.secret }).catch(() => null);
  if (!r) return { error: 'The account server is not reachable.', name: k.name };
  if (!r.ok) { if (r.status === 200) { try { fs.rmSync(krFile, { force: true }); } catch {} return { none: true }; } return { error: r.error || 'Error', name: k.name }; }
  return { ok: true, name: r.name, status: r.status, code: r.code || '', adminNote: r.adminNote || '', t: r.t };
});
ipcMain.handle('keyReqClear', () => { try { fs.rmSync(krFile, { force: true }); } catch {} return true; });
ipcMain.handle('krList', async () => (srvCfg() && adminOnly()) ? ((await srvCall('/admin/keyreqs', {}, srvTok).catch(() => ({}))).requests || []) : []);
ipcMain.handle('krDecide', async (_e, { id, action, note } = {}) => { if (!adminOnly()) return { ok: false, error: 'Admins only.' }; const r = await srvCall('/admin/keyreq', { id, action, note }, srvTok).catch(() => null); return r ? { ok: !!r.ok, code: r.code, error: r.error } : { ok: false, error: 'The account server is not reachable.' }; });
// ---- Server-Status (öffentlich, echte Prüfung auf dem Server): Haupt-Server, sonst Backup ----
ipcMain.handle('cloudStatus', async () => {
  const c = srvCfg(), t = Date.now(); if (!c) return { ok: false, offline: true, t };
  const get = async u => { const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 6000); try { const r = await fetch(u, { signal: ctl.signal }); return r.ok ? await r.json() : null; } catch { return null; } finally { clearTimeout(to); } };
  const j = await get(c.url + '/api/status'); if (j && j.api) return { ok: true, via: 'main', ...j, t };
  const b = backupUrl(); if (b && b !== c.url) { const h = await get(b + '/health'); if (h && h.ok) return { ok: true, via: 'backup', api: true, db: true, status: 'degraded', maintenance: { on: false, text: '' }, mc: null, accounts: { online: 0 }, checkedAt: t, t }; }
  return { ok: false, offline: true, t };
});
// ---- Automatischer Wartungsmodus: Der Launcher prueft den Haupt-Server alle 20 s. Erst nach 3 Fehlschlaegen hintereinander (ca. 1 Minute) gilt er als offline, und erst nach 2 Erfolgen wieder als online.
// So loesen kurze Netzwerkprobleme keine falsche Meldung aus. Ein von einem Admin gesetzter Wartungsmodus des Servers wird ebenfalls angezeigt. ----
const MAINT_TEXT = 'Cloudy befindet sich momentan im Maintenance Mode, da der Main-Server nicht erreichbar ist. Bitte versuche es später erneut.';
let maint = { on: false, auto: false, text: '' }, maintFail = 0, maintGood = 0;
async function maintCheck() {
  const c = srvCfg(); if (!c) { if (maint.on) { maint = { on: false, auto: false, text: '' }; send('maint', maint); } return; }
  let j = null; { const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 7000); try { const r = await fetch(c.url + '/api/status', { signal: ctl.signal }); j = r.ok ? await r.json() : null; } catch { j = null; } finally { clearTimeout(to); } }
  let next = maint;
  if (j && j.api) { maintFail = 0; maintGood++; if (j.maintenance && j.maintenance.on) next = { on: true, auto: false, text: String(j.maintenance.text || 'Cloudy wird gerade gewartet.') }; else if (maint.on && (!maint.auto || maintGood >= 2)) next = { on: false, auto: false, text: '' }; }
  else { maintGood = 0; maintFail++; if (maintFail >= 3) next = { on: true, auto: true, text: MAINT_TEXT }; }
  if (next.on !== maint.on || next.text !== maint.text) { maint = next; send('maint', maint); }
}
ipcMain.handle('maintGet', () => maint);
setTimeout(maintCheck, 8000); setInterval(() => maintCheck().catch(() => {}), 20000);
ipcMain.handle('gateList', async () => (srvCfg() && adminOnly()) ? ((await srvCall('/admin/gatecodes', {}, srvTok).catch(() => ({}))).codes || []) : []);
ipcMain.handle('gateCreate', async (_e, o) => { if (!adminOnly()) return { ok: false, error: 'Nur für Admins.' }; if (!srvCfg()) return gateNeedsSrv; const r = await srvCall('/admin/gatecreate', o || {}, srvTok).catch(() => null); return r ? { ok: !!r.ok, code: r.code, error: r.error } : { ...SRV_DOWN, ok: false }; });
ipcMain.handle('admTag', async (_e, { name, tag, on }) => (srvCfg() && adminOnly()) ? !!(await srvCall('/admin/tag', { name, tag, on: !!on }, srvTok).catch(() => ({}))).ok : false);
ipcMain.handle('admStats', async () => (srvCfg() && adminOnly()) ? await srvCall('/admin/stats', {}, srvTok).catch(() => null) : null);
ipcMain.handle('admAnnounce', async (_e, text) => (srvCfg() && adminOnly()) ? !!(await srvCall('/admin/announce', { text: String(text || '') }, srvTok).catch(() => ({}))).ok : false);
ipcMain.handle('announceGet', async () => srvCfg() && srvTok ? await srvCall('/announce', {}, srvTok).catch(() => null) : null);
ipcMain.handle('gateRevokeUser', async (_e, name) => (srvCfg() && adminOnly()) ? ((await srvCall('/admin/gaterevokeuser', { name }, srvTok).catch(() => ({}))).revoked || 0) : -1);
ipcMain.handle('gateDelete', async (_e, code, revoke) => (srvCfg() && adminOnly()) ? !!(await srvCall('/admin/gatedelete', { code, revoke: !!revoke }, srvTok).catch(() => ({}))).ok : false);
// Entzogener Zugang: Der Launcher fragt beim Start und danach alle 5 Minuten, ob sein Zugang noch gilt (nur bei erreichbarem Server; alte Installationen ohne Zugangs-Kennung bleiben freigeschaltet)
async function gateCheck() { try { const c = cfgPatch({}); if (!srvCfg() || c.gateOk !== true || !c.gateTok) return; const r = await srvCall('/gatecheck', { grant: c.gateTok }).catch(() => null); if (r && r.ok === false) { cfgPatch({ gateOk: false, gateTok: '' }); send('gateRevoked'); } } catch {} }
setTimeout(gateCheck, 6000); setInterval(gateCheck, 300000);
// Leistungsprofil fuer die Mod (0 Akku, 1 Ausgewogen, 2 Max FPS): landet in cloudy.cfg, die Mod uebernimmt es beim naechsten Start
ipcMain.handle('perfProfile', (_e, v) => { if (v === 0 || v === 1 || v === 2) cfgPatch({ perfProfile: v }); const c = cfgPatch({}); return typeof c.perfProfile === 'number' ? c.perfProfile : 1; });
ipcMain.handle('mcFriends', (_e, l) => { if (Array.isArray(l)) cfgPatch({ friends: [...new Set(l.map(String).filter(n => /^\w{2,16}$/.test(n)))].slice(0, 200) }); return true; });
ipcMain.handle('toolTex', (_e, v) => { if (typeof v === 'boolean') cfgPatch({ toolTex: v }); return cfgPatch({}).toolTex !== false; });
ipcMain.handle('texCfg', (_e, v) => { const ok = ['toolTex', 'texTotem', 'texInv', 'texTheme', 'texInvDark']; if (v && typeof v === 'object') { const p = {}; for (const k of ok) if (typeof v[k] === 'boolean') p[k] = v[k]; if (typeof v.texColor === 'string' && /^#[0-9a-f]{6}$/i.test(v.texColor)) p.texColor = v.texColor; cfgPatch(p); } const c = cfgPatch({}); return { toolTex: c.toolTex !== false, texTotem: c.texTotem !== false, texInv: c.texInv !== false, texTheme: c.texTheme !== false, texInvDark: c.texInvDark !== false, texColor: c.texColor || '#4aa3ff' }; });
ipcMain.handle('clientCfg', (_e, p) => { if (!p || typeof p !== 'object') return false; const o = {}; if (Array.isArray(p.widgets)) o.widgets = p.widgets.slice(0, 12).map(w => ({ text: String(w.text || '').slice(0, 80), x: Math.max(0, Math.min(100, +w.x || 0)), on: w.on !== false })); if (typeof p.top === 'boolean') o.top = p.top; if (typeof p.talk === 'boolean') o.talk = p.talk; if (Number.isFinite(+p.lyricsSize)) o.lyricsSize = Math.max(50, Math.min(200, Math.round(+p.lyricsSize))); if (Number.isInteger(p.lyricsFont) && p.lyricsFont >= 0 && p.lyricsFont <= 9) o.lyricsFont = p.lyricsFont;
  if (p.packs && Array.isArray(p.packs.on)) o.packs = { t: Date.now(), on: p.packs.on.filter(x => typeof x === 'string').map(x => path.basename(x)).slice(0, 60) }; // Pakete im laufenden Spiel umschalten
  if (p.petx && typeof p.petx === 'object') { const q = p.petx, id = v => (/^pet-[a-z]{2,20}$/.test(String(v)) ? String(v) : ''), hx = v => (/^#[0-9a-f]{6}$/i.test(String(v)) ? v : undefined), mix = {}; for (const [k, m] of Object.entries(q.mix || {}).slice(0, 30)) if (id(k) && m && typeof m === 'object') mix[k] = { f: hx(m.f), b: hx(m.b), e: hx(m.e) }; o.petx = { hat: q.hat === true, collar: ['bell', 'bow', 'star'].includes(q.collar) ? q.collar : '', pet2: id(q.pet2) && currentUser && ownedEff(readAuth().users[currentUser.toLowerCase()] || {}).includes(q.pet2) ? q.pet2 : '', mix }; } // Aussehen des Pets im Spiel
  { const L = l => (Array.isArray(l) ? l : []).slice(0, 12).filter(x => Array.isArray(x) && /^[a-z-]{2,20}$/.test(String(x[0]))).map(x => (/^#[0-9a-f]{6}$/i.test(String(x[1])) ? [x[0], x[1]] : [x[0]])), N = (v, a, b) => Math.max(a, Math.min(b, Math.round(+v) || a)); // Zubehoer (511 bis 530)
    if (p.acc && typeof p.acc === 'object') { const q = p.acc, st = (Array.isArray(q.stars) ? q.stars : []).slice(0, 12).filter(s => Array.isArray(s) && s.length === 2 && s.every(a => Array.isArray(a) && a.length < 40 && a.every(r => Array.isArray(r) && r.length === 2 && r.every(Number.isFinite)))); o.acc = { list: L(q.list), cape: ['sky', 'stars', 'clip'].includes(q.cape) ? q.cape : '', stars: st, clipN: N(q.clipN, 1, 48), clipMs: N(q.clipMs, 40, 1000) }; }
    if (p.accp && typeof p.accp === 'object') o.accp = Object.fromEntries(Object.entries(p.accp).filter(([n]) => /^\w{2,16}$/.test(n)).slice(0, 20).map(([n, l]) => [n, L(l)])); }
  if (p.fx && typeof p.fx === 'object' && /^[a-z]{2,8}$/.test(p.fx.k)) o.fx = { t: Date.now(), k: p.fx.k, from: String(p.fx.from || '').replace(/[^\p{L}\p{N}_ .-]/gu, '').slice(0, 24), mc: /^\w{2,16}$/.test(p.fx.mc) ? p.fx.mc : '' }; // Gruss von einem Freund
  if (p.club && typeof p.club === 'object') o.club = Object.fromEntries(Object.entries(p.club).filter(([n, c]) => /^\w{2,16}$/.test(n) && /^#[0-9a-f]{6}$/i.test(c)).slice(0, 100)); // Farbe der Gruppe am Namen
  if (p.film === null) o.film = null; else if (p.film && Number.isFinite(p.film.at)) { const q = p.film, i = (v, a, b) => Math.max(a, Math.min(b, Math.round(+v) || a)); o.film = { at: q.at, fps: i(q.fps, 1, 20), n: i(q.n, 1, 600), w: i(q.w, 16, 256), h: i(q.h, 16, 256), title: String(q.title || '').replace(/[^\p{L}\p{N}_ .!?-]/gu, '').slice(0, 50), ...(Array.isArray(q.pos) && q.pos.length === 4 && q.pos.every(Number.isFinite) ? { pos: q.pos, dim: String(q.dim || '').slice(0, 40) } : {}) }; } // Leinwand im Spiel
  if (p.lang === 'de' || p.lang === 'en') o.lang = p.lang; // Sprache der Cloudy-Menues im Spiel
  if (p.sky2 === null) o.sky2 = null; else if (p.sky2 && Array.isArray(p.sky2.c) && p.sky2.c.length === 7 && p.sky2.c.every(c => /^#[0-9a-f]{6}$/i.test(c))) { const q = p.sky2, z = v => Math.max(0, Math.min(1, +v || 0)); o.sky2 = { on: q.on === true, c: q.c, moon: q.moon === true, stars: z(q.stars), low: z(q.low), b: z(q.b), x: z(q.x), y: z(q.y) }; } /* Project Sky: derselbe Himmel im Spiel */
  cfgPatch(o); return true; });
const artCache = new Map();
ipcMain.handle('mediaArt', async (_e, { artist, title }) => { // Cover über die öffentliche iTunes-Suche (die Spotify-App gibt unter Windows kein Bild heraus)
  const k = (artist + '|' + title).slice(0, 160); if (artCache.has(k)) return artCache.get(k);
  let out = null;
  try {
    const d = await getJSON('https://itunes.apple.com/search?media=music&entity=song&limit=1&term=' + encodeURIComponent(String(artist).slice(0, 60) + ' ' + String(title).slice(0, 80)));
    const u = d && d.results && d.results[0] && d.results[0].artworkUrl100;
    if (u && /^https:\/\//.test(u)) { const r = await fetch(u.replace('100x100', '200x200')); if (r.ok) out = 'data:image/jpeg;base64,' + Buffer.from(await r.arrayBuffer()).toString('base64'); }
  } catch {}
  if (artCache.size > 60) artCache.clear(); artCache.set(k, out); return out;
});
ipcMain.handle('winCtl', (_e, a) => { if (!win || win.isDestroyed()) return; if (a === 'min') win.minimize(); else if (a === 'max') { win.isMaximized() ? win.unmaximize() : win.maximize(); } else if (a === 'close') win.close(); });

ipcMain.handle('versions', async (_e, snapshots) => {
  const data = await getJSON('https://launchermeta.mojang.com/mc/game/version_manifest_v2.json');
  return data.versions.filter(v => v.type === 'release' || (snapshots && v.type === 'snapshot'))
    .map(v => ({ id: v.id, type: v.type, date: v.releaseTime }));
});

// ---- Java: passende Version automatisch laden (behebt meist Fehlercode 255) ----
// Schneller Start: Ergebnisse von Netzwerkabfragen merken (Java-Version, Fabric-Profil, Mod-Prüfung), damit nicht bei jedem Start alles neu gefragt wird
const fastFile = path.join(app.getPath('userData'), 'fastcache.json');
let fastData = null;
const fastLoad = () => { if (!fastData) { try { fastData = JSON.parse(fs.readFileSync(fastFile, 'utf8')); } catch { fastData = {}; } } return fastData; };
const fastGet = (k, maxAge) => { const e = fastLoad()[k]; return e && Date.now() - e.t <= maxAge ? e.v : null; };
const fastSet = (k, v) => { fastLoad()[k] = { t: Date.now(), v }; try { fs.writeFileSync(fastFile, JSON.stringify(fastData)); } catch {} };
let javaMajorNow = 0;
async function ensureJava(mc) {
  const plat = IS_MAC ? 'mac' : IS_WIN ? 'windows' : process.platform === 'linux' ? 'linux' : null;
  if (!plat) return 'java';
  let major = fastGet('jv:' + mc, Infinity); // die Java-Version einer Minecraft-Version ändert sich nie
  if (!major) {
    const manifest = await getJSON('https://launchermeta.mojang.com/mc/game/version_manifest_v2.json');
    const entry = manifest.versions.find(v => v.id === mc);
    major = entry ? ((await getJSON(entry.url)).javaVersion || {}).majorVersion || 8 : 21;
    if (entry) fastSet('jv:' + mc, major);
  }
  javaMajorNow = major;
  const dir = path.join(app.getPath('userData'), 'runtimes', 'java' + major);
  // javaw.exe startet ohne zusätzliches Konsolenfenster
  const bin = IS_MAC ? path.join(dir, 'Contents', 'Home', 'bin', 'java')
    : IS_WIN ? path.join(dir, 'bin', 'javaw.exe')
    : path.join(dir, 'bin', 'java');
  if (!fs.existsSync(bin)) {
    const sys = findSystemJava(major); // vorhandenes Java mit passender Version nutzen
    if (sys) return sys;
    send('status', `Lade Java ${major} …`);
    const arch = process.arch === 'arm64' ? 'aarch64' : 'x64';
    const archive = path.join(app.getPath('temp'), IS_WIN ? 'cloudy-java.zip' : 'cloudy-java.tgz');
    await download(`https://api.adoptium.net/v3/binary/latest/${major}/ga/${plat}/${arch}/jre/hotspot/normal/eclipse`, archive);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    if (IS_WIN) extractZipWin(archive, dir);
    else execFileSync('tar', ['xzf', archive, '-C', dir, '--strip-components=1']);
    fs.rmSync(archive, { force: true });
    if (!fs.existsSync(bin)) throw new Error('Java konnte nicht entpackt werden. Versuche „Java neu laden“ in den Einstellungen.');
  }
  return bin;
}

// Windows: tar.exe (ab Windows 10) kann ZIPs; sonst PowerShell. Der oberste Ordner im Archiv wird entfernt.
function extractZipWin(zip, dir) {
  try { execFileSync('tar', ['-xf', zip, '-C', dir, '--strip-components=1'], { windowsHide: true }); return; } catch {}
  const tmp = dir + '_tmp';
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });
  try { execFileSync('tar', ['-xf', zip, '-C', tmp], { windowsHide: true }); } catch { fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true }); execFileSync('powershell', ['-NoProfile', '-Command', `Expand-Archive -LiteralPath '${zip.replace(/'/g, "''")}' -DestinationPath '${tmp.replace(/'/g, "''")}' -Force`], { windowsHide: true }); }
  const inner = fs.readdirSync(tmp);
  const top = inner.length === 1 ? path.join(tmp, inner[0]) : tmp;
  for (const f of fs.readdirSync(top)) fs.renameSync(path.join(top, f), path.join(dir, f));
  fs.rmSync(tmp, { recursive: true, force: true });
}

// ---- Fabric ----
async function ensureFabric(mc) {
  mc = bv(mc);
  const have = id => id && fs.existsSync(path.join(root, 'versions', id, id + '.json'));
  const fresh = fastGet('fb:' + mc, 3 * 864e5); // 3 Tage lang nicht neu abfragen
  if (have(fresh)) return fresh;
  try {
    const loaders = await getJSON(`https://meta.fabricmc.net/v2/versions/loader/${mc}`);
    const l = loaders.find(x => x.loader.stable) || loaders[0];
    if (!l) throw new Error('Kein Fabric für ' + mc);
    const prof = await getJSON(`https://meta.fabricmc.net/v2/versions/loader/${mc}/${l.loader.version}/profile/json`);
    const dir = path.join(root, 'versions', prof.id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, prof.id + '.json'), JSON.stringify(prof));
    fastSet('fb:' + mc, prof.id);
    return prof.id;
  } catch (e) {
    const old = fastGet('fb:' + mc, Infinity); // offline: das zuletzt eingerichtete Profil nutzen
    if (have(old)) return old;
    throw e;
  }
}

// ---- Modrinth ----
const bv = v => String(v || '').split('~')[0]; // Instanz-Schlüssel „1.21.4~abc“ -> Minecraft-Version „1.21.4“ (mehrere Kopien derselben Version)
const gameDir = v => path.join(root, 'instances', v);
const sharedDir = path.join(app.getPath('userData'), 'shared');
const modsDir = v => path.join(gameDir(v), 'mods');
const PERF = ['fabric-api', 'sodium', 'lithium', 'ferrite-core', 'entityculling', 'modernfix', 'immediatelyfast', 'dynamic-fps'];
const PERF_VK = ['fabric-api', 'lithium', 'ferrite-core', 'entityculling', 'modernfix', 'vulkanmod']; // Vulkan-Modus: VulkanMod ersetzt Sodium & ImmediatelyFast
const GC_FLAGS = ['-XX:+UseG1GC', '-XX:+ParallelRefProcEnabled', '-XX:MaxGCPauseMillis=40', '-XX:+UnlockExperimentalVMOptions', '-XX:G1NewSizePercent=30', '-XX:G1MaxNewSizePercent=40']; // weniger Ruckler durch Speicherbereinigung

// Mods, die man selbst ausgeschaltet oder auf eine alte Version zurückgesetzt hat, fasst der Start nicht mehr an
const offFile = path.join(app.getPath('userData'), 'mods-aus.json'), plain = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const offMods = () => { try { return JSON.parse(fs.readFileSync(offFile, 'utf8')) || {}; } catch { return {}; } };
const modIdOf = (v, f) => { try { return plain((readJarInfo(path.join(modsDir(v), f)) || {}).id); } catch { return ''; } };
function offMod(v, f, off) { const id = modIdOf(v, f); if (!id) return; const o = offMods(), l = new Set(o[v] || []); if (off) l.add(id); else l.delete(id); o[v] = [...l]; try { safeWrite(offFile, JSON.stringify(o)); } catch {} }
const handsOff = v => { if (X9.isFrozen(v)) return { has: () => true, add() {} }; /* eingefroren: keine Mod anfassen */ const s = new Set(offMods()[v] || []); try { for (const f of X9.held()) if (fs.existsSync(path.join(modsDir(v), path.basename(f)))) s.add(modIdOf(v, path.basename(f))); } catch {} return s; };
const modOff = (dir, f) => { const to = path.join(dir, f + '.disabled'); fs.renameSync(path.join(dir, f), to); try { const n = new Date(); fs.utimesSync(to, n, n); } catch {} }; // Datum von heute: das Aufräumen zählt ab dem Ausschalten

async function installMod(project, mc, seen = new Set()) {
  if (seen.has(project)) return true;
  const top = seen.size === 0, fkey = 'md:' + mc + ':' + project;
  if (top) { const c = fastGet(fkey, 12 * 3600e3); if (c && fs.existsSync(path.join(modsDir(mc), c))) return true; } // vor kurzem geprüft und vorhanden: kein Modrinth-Aufruf
  seen.add(project);
  const q = `game_versions=${encodeURIComponent(JSON.stringify([bv(mc)]))}&loaders=${encodeURIComponent('["fabric"]')}`;
  const vers = await getJSON(`https://api.modrinth.com/v2/project/${project}/version?${q}`);
  const v = vers.find(x => x.version_type === 'release') || vers[0];
  if (!v) return false;
  const f = v.files.find(x => x.primary) || v.files[0];
  const dest = path.join(modsDir(mc), f.filename);
  if (!fs.existsSync(dest)) await download(f.url, dest);
  for (const d of v.dependencies || [])
    if (d.dependency_type === 'required' && d.project_id) await installMod(d.project_id, mc, seen).catch(() => {});
  if (top) fastSet(fkey, f.filename);
  return true;
}
// Updates legten die neue Mod-Version neben die alte: ältere Fassungen derselben Mod in den Papierkorb (Fabric lädt ohnehin nur die neueste)
async function dropOldMods(mc, projects) {
  const dir = modsDir(mc), id = f => { try { return (readJarInfo(path.join(dir, f)) || {}).id; } catch { return null; } };
  const ids = new Map(fs.readdirSync(dir).filter(f => f.endsWith('.jar')).map(f => [f, id(f)]));
  for (const p of projects) {
    const keep = fastGet('md:' + mc + ':' + p, Infinity), kid = keep && ids.get(keep); if (!kid) continue;
    for (const [f, i] of ids) if (f !== keep && i === kid) await shell.trashItem(path.join(dir, f)).catch(() => {});
  }
}
const modsFresh = (mc, projects) => projects.every(p => { const f = fastGet('md:' + mc + ':' + p, 12 * 3600e3); return f && fs.existsSync(path.join(modsDir(mc), f)); });

const catFacet = c => (/^[\w-]{2,30}$/.test(String(c || '')) ? [[`categories:${c}`]] : []);
ipcMain.handle('modsSearch', async (_e, { q, version, cat, offset, limit, index }) => {
  const facets = encodeURIComponent(JSON.stringify([['project_type:mod'], ['categories:fabric'], [`versions:${bv(version)}`], ...catFacet(cat)]));
  const d = await getJSON(`https://api.modrinth.com/v2/search?query=${encodeURIComponent(q || '')}&facets=${facets}&limit=${Math.max(1, Math.min(40, (+limit || 20) | 0))}&offset=${Math.max(0, Math.min(2000, (+offset || 0) | 0))}${['relevance', 'downloads', 'follows', 'newest', 'updated'].includes(index) ? '&index=' + index : ''}`);
  return d.hits.map(h => ({ id: h.project_id, title: h.title, desc: h.description, icon: h.icon_url, downloads: h.downloads, follows: h.follows, author: h.author, slug: h.slug, gallery: h.featured_gallery || (h.gallery && h.gallery[0]) || '', cats: h.display_categories || h.categories || [] }));
});
ipcMain.handle('modsInstall', async (_e, id, version) => { try { await ensureFabric(version).catch(() => {}); return await installMod(id, version); } catch { return false; } });
ipcMain.handle('modsDisableMatch', (_e, v, word) => { // schaltet Mods ab, deren Dateiname das Wort enthält
  let n = 0; const d = modsDir(v), w = String(word || '').toLowerCase();
  if (!w) return 0;
  try { for (const f of fs.readdirSync(d)) if (f.endsWith('.jar') && f.toLowerCase().includes(w)) { offMod(v, f, true); modOff(d, f); n++; } } catch {}
  return n;
});
// ---- Eigener Hintergrund ----
const bgFile = path.join(app.getPath('userData'), 'background.dat');
ipcMain.handle('bgGet', () => { try { return fs.readFileSync(bgFile, 'utf8'); } catch { return null; } });
ipcMain.handle('bgClear', () => fs.rmSync(bgFile, { force: true }));
ipcMain.handle('bgPick', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Hintergrundbild wählen', filters: [{ name: 'Bilder', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }], properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return { ok: false, cancel: true };
  try {
    const b = fs.readFileSync(r.filePaths[0]);
    if (b.length > 12 * 1024 * 1024) return { ok: false, error: 'Bild ist größer als 12 MB.' };
    const ext = path.extname(r.filePaths[0]).slice(1).toLowerCase().replace('jpg', 'jpeg');
    const data = `data:image/${ext};base64,${b.toString('base64')}`;
    fs.writeFileSync(bgFile, data);
    return { ok: true, data };
  } catch { return { ok: false, error: 'Bild konnte nicht gelesen werden.' }; }
});
// ---- Screenshot-Manager ----
const shotDir = v => path.join(gameDir(v), 'screenshots');
const thumbDir = path.join(app.getPath('userData'), 'vorschau');
ipcMain.handle('shotList', async (_e, v) => {
  let files = [];
  try { files = fs.readdirSync(shotDir(v)).filter(n => /\.(png|jpe?g)$/i.test(n)).map(n => ({ file: n, mtime: fs.statSync(path.join(shotDir(v), n)).mtimeMs })).sort((a, b) => b.mtime - a.mtime).slice(0, 60); } catch {}
  const out = []; try { fs.mkdirSync(thumbDir, { recursive: true }); } catch {} // kleine Vorschaubilder aufheben und einzeln machen, damit Cloudy dabei nicht stehen bleibt
  for (const x of files) {
    const c = path.join(thumbDir, crypto.createHash('sha1').update(v + '|' + x.file + '|' + x.mtime).digest('hex').slice(0, 20) + '.jpg'); let b = null;
    try { b = await fs.promises.readFile(c); } catch { try { b = nativeImage.createFromPath(path.join(shotDir(v), x.file)).resize({ width: 360 }).toJPEG(84); await fs.promises.writeFile(c, b); } catch {} await new Promise(r => setImmediate(r)); }
    out.push({ ...x, thumb: b && b.length ? 'data:image/jpeg;base64,' + b.toString('base64') : null });
  }
  try { const l = fs.readdirSync(thumbDir); if (l.length > 1500) for (const f of l.slice(0, 700)) fs.rmSync(path.join(thumbDir, f), { force: true }); } catch {}
  return out;
});
ipcMain.handle('shotData', (_e, v, f) => { try { const i = nativeImage.createFromPath(path.join(shotDir(v), path.basename(String(f)))), z = i.getSize(); return i.isEmpty() ? '' : 'data:image/jpeg;base64,' + (z.width > 1600 ? i.resize({ width: 1600 }) : i).toJPEG(88).toString('base64'); } catch { return ''; } });
ipcMain.handle('shotOpen', (_e, v, f) => shell.openPath(path.join(shotDir(v), path.basename(f))));
ipcMain.handle('shotDelete', (_e, v, f) => shell.trashItem(path.join(shotDir(v), path.basename(f)))); // in den Papierkorb
ipcMain.handle('shotFolder', (_e, v) => { fs.mkdirSync(shotDir(v), { recursive: true }); return shell.openPath(shotDir(v)); });

// ---- Konfiguration exportieren / importieren ----
ipcMain.handle('cfgExport', async (_e, json) => {
  const r = await dialog.showSaveDialog(win, { title: 'Cloudy-Einstellungen exportieren', defaultPath: 'cloudy-config.json', filters: [{ name: 'JSON', extensions: ['json'] }] });
  if (r.canceled || !r.filePath) return { ok: false, cancel: true };
  try { fs.writeFileSync(r.filePath, String(json)); return { ok: true }; } catch { return { ok: false, error: 'Datei konnte nicht gespeichert werden.' }; }
});
ipcMain.handle('cfgImport', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Cloudy-Einstellungen importieren', filters: [{ name: 'JSON', extensions: ['json'] }], properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return { ok: false, cancel: true };
  try { const d = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8')); if (d.cloudy !== 1 || typeof d.ls !== 'object') throw 0; return { ok: true, data: d }; }
  catch { return { ok: false, error: 'Das ist keine gültige Cloudy-Konfiguration.' }; }
});

// ---- Leistungsanzeige (CPU, RAM, GPU, Minecraft) ----
let cpuPrev = os.cpus(), gpuCache = { t: 0, v: null }, mcProc = null, mcVer = '', mcTwo = null;
// Beide Abfragen laufen nebenher und liefern den letzten bekannten Wert. Früher hielten sie Cloudy alle paar Sekunden kurz an
const execQ = (c, a, f) => require('child_process').execFile(c, a, { encoding: 'utf8', timeout: 4000, windowsHide: true }, (e, out) => f(e, out || ''));
let gpuBusy = false, gpuNone = 0, memBusy = false, memCache = { t: 0, v: null, pid: 0 };
function gpuStats() {
  if (IS_MAC || gpuNone > 1) return null; // Macs und PCs ohne NVIDIA-Karte: nicht immer wieder vergeblich fragen
  if (!gpuBusy && Date.now() - gpuCache.t > 5000) { gpuBusy = true; execQ('nvidia-smi', ['--query-gpu=name,utilization.gpu,memory.used,memory.total', '--format=csv,noheader,nounits'], (e, o) => { gpuBusy = false; let v = null; if (!e && o.trim()) { const [name, util, mu, mt] = o.trim().split('\n')[0].split(',').map(s => s.trim()); v = { name, util: +util, memUsed: +mu, memTotal: +mt }; gpuNone = 0; } else gpuNone++; gpuCache = { t: Date.now(), v }; }); }
  return gpuCache.v;
}
function mcMemory() {
  const pid = mcProc && mcProc.pid; if (!pid) return null; if (memCache.pid !== pid) memCache = { t: 0, v: null, pid };
  if (!memBusy && Date.now() - memCache.t > 5000) { memBusy = true; execQ(IS_WIN ? 'tasklist' : 'ps', IS_WIN ? ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'] : ['-o', 'rss=', '-p', String(pid)], (e, o) => { memBusy = false; let v = null; if (!e) { const m = IS_WIN ? /"([\d.,\s]+)\s*K"\s*$/m.exec(o.trim()) : /(\d+)/.exec(o); if (m) v = parseInt(m[1].replace(/\D/g, ''), 10) * 1024; } memCache = { t: Date.now(), v, pid }; }); }
  return memCache.v;
}
ipcMain.handle('sysStats', () => {
  const cur = os.cpus(); let idle = 0, total = 0;
  cur.forEach((c, i) => { const p = cpuPrev[i] || c; for (const k in c.times) total += c.times[k] - p.times[k]; idle += c.times.idle - p.times.idle; });
  cpuPrev = cur;
  return { cpu: total ? Math.round((1 - idle / total) * 100) : 0, ramUsed: os.totalmem() - os.freemem(), ramTotal: os.totalmem(), gpu: gpuStats(), mc: mcMemory() };
});

// ---- Performance-Presets: passen Minecraft-Videoeinstellungen an (nur vorhandene Schlüssel, bei neuer Instanz alle) ----
const PRESETS = {
  lowend: { renderDistance: 6, simulationDistance: 5, particles: 2, entityDistanceScaling: '0.5', biomeBlendRadius: 0, maxFps: 60, graphicsMode: 0, fancyGraphics: 'false' },
  performance: { renderDistance: 10, simulationDistance: 8, particles: 1, entityDistanceScaling: '0.75', biomeBlendRadius: 1, graphicsMode: 0, fancyGraphics: 'false' },
  quality: { renderDistance: 16, simulationDistance: 12, particles: 0, entityDistanceScaling: '1.0', biomeBlendRadius: 5, graphicsMode: 1, fancyGraphics: 'true' }
};
function applyPreset(dir, name) {
  const p = PRESETS[name]; if (!p) return;
  const f = path.join(dir, 'options.txt'); let lines = null;
  try { lines = fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean); } catch {}
  if (!lines) lines = Object.entries(p).map(([k, v]) => `${k}:${v}`);
  else lines = lines.map(l => { const k = l.slice(0, l.indexOf(':')); return k in p ? `${k}:${p[k]}` : l; });
  fs.writeFileSync(f, lines.join('\n') + '\n');
}
ipcMain.handle('fabricStatus', (_e, v) => { try { return fs.readdirSync(path.join(root, 'versions')).some(d => d.startsWith('fabric-loader-') && d.endsWith('-' + bv(v))); } catch { return false; } });
ipcMain.handle('fabricInstall', async (_e, v) => { try { await ensureFabric(v); fs.mkdirSync(modsDir(v), { recursive: true }); await installMod('fabric-api', v).catch(() => {}); return true; } catch { return false; } });
// ---- Mod-Infos (lesbarer Name, Icon, Version) ----
const modCacheFile = path.join(app.getPath('userData'), 'modcache.json');
let modCache = null;
const loadCache = () => modCache || (modCache = (() => { try { return JSON.parse(fs.readFileSync(modCacheFile, 'utf8')); } catch { return {}; } })());
const saveCache = () => { try { fs.writeFileSync(modCacheFile, JSON.stringify(modCache)); } catch {} };
const modKey = (v, f) => { const s = fs.statSync(path.join(modsDir(v), f)); return `${f}|${s.size}|${Math.round(s.mtimeMs)}`; };
function listMods(v) {
  let files; try { files = fs.readdirSync(modsDir(v)).filter(f => /\.jar(\.disabled)?$/.test(f)); } catch { return []; }
  const c = loadCache(); let dirty = false;
  const out = files.map(f => {
    const k = modKey(v, f);
    if (!c[k]) { c[k] = { local: readJarInfo(path.join(modsDir(v), f)) }; dirty = true; }
    if (!c[k].compat || c[k].compat.mc !== v) { const r = checkJar(path.join(modsDir(v), f), bv(v)); c[k].compat = { mc: v, level: r.level || '', reason: r.reason || '' }; dirty = true; }
    const { local = {}, mr } = c[k];
    return {
      file: f, enabled: f.endsWith('.jar'), warn: c[k].compat.level ? { level: c[k].compat.level, reason: c[k].compat.reason } : null,
      name: (mr && mr.title) || local.name || prettyName(f),
      version: local.version || '', icon: (mr && mr.icon) || local.icon || null,
      desc: (mr && mr.desc) || local.desc || '', cats: (mr && mr.cats) || [],
      project: mr ? mr.id : null
    };
  });
  if (dirty) saveCache();
  return out.sort((a, b) => a.name.localeCompare(b.name));
}
ipcMain.handle('modsList', (_e, v) => listMods(v));
ipcMain.handle('modsInstalledIds', (_e, v) => { // Modrinth-Projekte, die für diese Version schon im Mods-Ordner liegen (Suche zeigt dann „Installiert“)
  const ids = new Set();
  try {
    const have = new Set(fs.readdirSync(modsDir(v)).filter(f => /\.jar$/.test(f)));
    const c = loadCache(); for (const f of have) { const e = c[modKey(v, f)]; if (e && e.mr && e.mr.id) ids.add(e.mr.id); }
    const pre = 'md:' + v + ':', fd = fastLoad(); for (const k of Object.keys(fd)) if (k.startsWith(pre) && have.has(fd[k].v)) ids.add(k.slice(pre.length));
  } catch {}
  return [...ids];
});
// holt Titel und Bild von Modrinth (erkennt Mods am Datei-Hash, auch wenn sie mods123.jar heißen)
ipcMain.handle('modsEnrich', async (_e, v) => {
  try {
    const c = loadCache(), dir = modsDir(v), todo = {};
    for (const f of fs.readdirSync(dir).filter(f => /\.jar(\.disabled)?$/.test(f))) {
      const k = modKey(v, f);
      if (c[k] && c[k].mr !== undefined && (!c[k].mr || c[k].mr.cats)) continue;
      todo[crypto.createHash('sha1').update(fs.readFileSync(path.join(dir, f))).digest('hex')] = k;
    }
    const hashes = Object.keys(todo);
    if (!hashes.length) return listMods(v);
    const r = await mfetch('https://api.modrinth.com/v2/version_files', {
      method: 'POST', headers: { ...HDR.headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ hashes, algorithm: 'sha1' })
    });
    if (!r.ok) return listMods(v);
    const found = await r.json();
    const ids = [...new Set(Object.values(found).map(x => x.project_id))];
    const projects = {};
    if (ids.length) for (const p of await getJSON(`https://api.modrinth.com/v2/projects?ids=${encodeURIComponent(JSON.stringify(ids))}`))
      projects[p.id] = { id: p.id, title: p.title, icon: p.icon_url, slug: p.slug, desc: p.description, cats: p.categories || [] };
    for (const [h, k] of Object.entries(todo)) c[k].mr = found[h] && projects[found[h].project_id] || null;
    saveCache();
  } catch {}
  return listMods(v);
});
ipcMain.handle('modInfo', async (_e, id) => {
  if (!/^[\w-]{1,32}$/.test(id)) return null;
  const [p, team] = await Promise.all([getJSON(`https://api.modrinth.com/v2/project/${id}`), getJSON(`https://api.modrinth.com/v2/project/${id}/members`).catch(() => [])]);
  return {
    id: p.id, slug: p.slug, title: p.title, desc: p.description, body: p.body || '', icon: p.icon_url,
    downloads: p.downloads, followers: p.followers, updated: p.updated, license: p.license && p.license.name,
    categories: p.display_categories || p.categories || [], loaders: p.loaders || [], versions: (p.game_versions || []).slice(-10),
    client: p.client_side, server: p.server_side, source: p.source_url, issues: p.issues_url,
    team: team.map(m => m.user && m.user.username).filter(Boolean),
    gallery: (p.gallery || []).sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0)).slice(0, 6).map(g => ({ url: g.url, title: g.title }))
  };
});
ipcMain.handle('modsToggle', (_e, v, f) => {
  const d = modsDir(v), b = path.basename(f), to = b.endsWith('.disabled') ? b.slice(0, -9) : b + '.disabled';
  offMod(v, b, to !== b.slice(0, -9)); if (to.endsWith('.disabled')) modOff(d, b); else fs.renameSync(path.join(d, b), path.join(d, to));
});
ipcMain.handle('openInstance', (_e, v) => { fs.mkdirSync(gameDir(v), { recursive: true }); return shell.openPath(gameDir(v)); });
const pinFile = path.join(app.getPath('userData'), 'lib-pins.json');
const pins = () => { try { const j = JSON.parse(fs.readFileSync(pinFile, 'utf8')); return Array.isArray(j) ? j.filter(x => typeof x === 'string') : []; } catch { return []; } };
ipcMain.handle('libPin', (_e, id) => { id = String(id || '').trim(); if (!id || id.length > 60 || /[\\/]/.test(id)) return false; const p = pins(); if (!p.includes(id)) { p.push(id); try { fs.writeFileSync(pinFile, JSON.stringify(p.slice(-50))); } catch {} } return true; });
ipcMain.handle('libList', () => {
  const vd = path.join(root, 'versions');
  const dirs = fs.existsSync(vd) ? fs.readdirSync(vd) : [];
  const pend = pins().filter(id => !id.includes('~') && !dirs.includes(id) || !fs.existsSync(path.join(vd, id, id + '.jar'))).map(id => ({ id, mods: 0, played: Date.now(), fabric: false, pending: true }));
  return dirs.filter(d => fs.existsSync(path.join(vd, d, d + '.jar'))).map(id => {
    let mods = 0, played = 0;
    try { mods = fs.readdirSync(modsDir(id)).filter(f => f.endsWith('.jar')).length; } catch {}
    try { played = fs.statSync(gameDir(id)).mtimeMs; } catch {}
    return { id, mods, played, fabric: dirs.some(d => d.startsWith('fabric-loader-') && d.endsWith('-' + id)) };
  }).concat((() => { // eigene Kopien („1.21.4~abc“) – eigener Spielordner, gleiche Programmdateien
    try { return fs.readdirSync(path.join(root, 'instances')).filter(k => k.includes('~')).map(k => {
      let mods = 0, played = 0; try { mods = fs.readdirSync(modsDir(k)).filter(f => f.endsWith('.jar')).length; } catch {} try { played = fs.statSync(gameDir(k)).mtimeMs; } catch {}
      return { id: k, base: bv(k), inst: true, ...(fs.existsSync(path.join(vd, bv(k), bv(k) + '.jar')) ? {} : { needs: true }), mods, played, fabric: dirs.some(d => d.startsWith('fabric-loader-') && d.endsWith('-' + bv(k))) };
    }); } catch { return []; }
  })()).concat(pend).sort((a, b) => b.played - a.played);
});
ipcMain.handle('instCreate', async (_e, { from, worlds, bare }) => {
  const base = bv(from).replace(/[^\w.-]/g, ''); if (!base) return { ok: false };
  const key = base + '~' + Date.now().toString(36).slice(-5), dst = gameDir(key); fs.mkdirSync(dst, { recursive: true });
  try { const src = gameDir(from); if (!bare && fs.existsSync(src)) await fs.promises.cp(src, dst, { recursive: true, filter: s => { const r = path.relative(src, s).split(path.sep)[0]; return !['logs', 'crash-reports', 'screenshots'].includes(r) && (worlds || r !== 'saves'); } }); } catch (e) { return { ok: false, error: e.message }; }
  return { ok: true, key };
});
// ---- Modrinth-Modpacks (.mrpack): als eigene Instanz („1.21.4~xyz“) installieren – deine anderen Mods bleiben unberührt ----
const MP_HOSTS = ['cdn.modrinth.com', 'github.com', 'raw.githubusercontent.com', 'gitlab.com'];
const safeRel = p => { const n = path.posix.normalize(String(p || '').replace(/\\/g, '/')); return n && !n.startsWith('/') && !n.startsWith('../') && n !== '..' && !/^[a-zA-Z]:/.test(n) && !n.includes('\0') ? n : null; };
async function importMrpack(file, hint) {
  let z; try { z = openZip(file); } catch { return { ok: false, error: 'Diese Datei ist beschädigt oder kein Modpack.' }; }
  try {
    const raw = z.read('modrinth.index.json', 64 * 1048576); if (!raw) return { ok: false, error: 'Das ist kein Modrinth-Modpack (modrinth.index.json fehlt).' };
    const idx = JSON.parse(raw.toString('utf8')), dep = idx.dependencies || {}, mc = String(dep.minecraft || '');
    if (!/^[\w.\-]{3,20}$/.test(mc)) return { ok: false, error: 'Im Modpack steht keine Minecraft-Version.' };
    if (!dep['fabric-loader']) { const o = ['forge', 'neoforge', 'quilt-loader'].find(k => dep[k]); return { ok: false, error: `Dieses Modpack braucht ${o ? o.replace('-loader', '') : 'einen anderen Loader'} – Cloudy startet nur Fabric-Modpacks.` }; }
    const key = mc + '~' + Date.now().toString(36).slice(-5), dst = gameDir(key); fs.mkdirSync(dst, { recursive: true });
    const files = (Array.isArray(idx.files) ? idx.files : []).filter(f => !(f.env && f.env.client === 'unsupported')); let done = 0, failed = [];
    const one = async f => {
      const rel = safeRel(f.path), url = (f.downloads || [])[0];
      try {
        if (!rel || !url) throw new Error('ungueltig'); const u = new URL(url); if (u.protocol !== 'https:' || !MP_HOSTS.includes(u.hostname)) throw new Error('Quelle nicht erlaubt');
        const out = path.join(dst, rel); if (!out.startsWith(dst + path.sep)) throw new Error('Pfad');
        await download(url, out);
        const sha = f.hashes && f.hashes.sha1; if (sha && crypto.createHash('sha1').update(fs.readFileSync(out)).digest('hex') !== sha) { fs.rmSync(out, { force: true }); throw new Error('Pruefsumme'); }
      } catch (e) { failed.push(String(f.path || '?')); }
      send('mpProgress', `Lade Mods … ${++done} / ${files.length}`);
    };
    const queue = files.slice(); await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await one(queue.shift()); }));
    send('mpProgress', 'Kopiere Konfigurationen …');
    for (const n of z.names()) {
      const mm = /^(client-)?overrides\/(.+)$/.exec(n); if (!mm || n.endsWith('/')) continue;
      const rel = safeRel(mm[2]); if (!rel) continue; const out = path.join(dst, rel); if (!out.startsWith(dst + path.sep)) continue;
      const buf = z.read(n, 512 * 1048576); if (!buf) continue; fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, buf);
    }
    try { await ensureFabric(mc); } catch {}
    const base = fs.existsSync(path.join(root, 'versions', mc, mc + '.jar'));
    return { ok: true, key, mc, name: String(idx.name || hint || 'Modpack').slice(0, 40), files: files.length, failed, needMc: !base };
  } catch (e) { return { ok: false, error: 'Das Modpack konnte nicht gelesen werden: ' + (e && e.message || e) }; }
  finally { z.close(); }
}
ipcMain.handle('mpSearch', async (_e, { q, version, offset, index }) => {
  const f = [['project_type:modpack'], ['categories:fabric']]; if (version && /^[\w.\-]{3,20}$/.test(version)) f.push([`versions:${bv(version)}`]);
  const d = await getJSON(`https://api.modrinth.com/v2/search?query=${encodeURIComponent(q || '')}&facets=${encodeURIComponent(JSON.stringify(f))}&limit=20&offset=${Math.max(0, Math.min(2000, (+offset || 0) | 0))}${['relevance', 'downloads', 'follows', 'newest', 'updated'].includes(index) ? '&index=' + index : ''}`);
  return d.hits.map(h => ({ id: h.project_id, title: h.title, desc: h.description, icon: h.icon_url, downloads: h.downloads, author: h.author, versions: (h.versions || []).slice(-1)[0] || '' }));
});
ipcMain.handle('mpInstall', async (_e, { id }) => {
  if (!/^[\w-]{2,40}$/.test(String(id || ''))) return { ok: false, error: 'Ungültiges Modpack.' };
  const tmp = path.join(app.getPath('temp'), 'cloudy-mp-' + Date.now() + '.mrpack');
  try {
    send('mpProgress', 'Hole Modpack …');
    const vs = await getJSON(`https://api.modrinth.com/v2/project/${id}/version?loaders=${encodeURIComponent('["fabric"]')}`);
    const v = vs[0], fl = v && (v.files.find(x => x.primary) || v.files[0]); if (!fl || !/\.mrpack$/i.test(fl.filename)) return { ok: false, error: 'Für dieses Modpack gibt es keine Fabric-Version.' };
    if (new URL(fl.url).hostname !== 'cdn.modrinth.com') return { ok: false, error: 'Unbekannte Download-Quelle.' };
    await download(fl.url, tmp); return await importMrpack(tmp, v.name);
  } catch (e) { return { ok: false, error: 'Modrinth ist nicht erreichbar oder der Download ging schief.' }; }
  finally { try { fs.rmSync(tmp, { force: true }); } catch {} }
});
ipcMain.handle('mpImportFile', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Modrinth-Modpack (.mrpack) wählen', filters: [{ name: 'Modrinth-Modpack', extensions: ['mrpack'] }], properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return { ok: false, error: '' };
  return importMrpack(r.filePaths[0], path.basename(r.filePaths[0], '.mrpack'));
});
ipcMain.handle('instDelete', (_e, key) => { if (!String(key).includes('~')) return false; try { fs.rmSync(gameDir(path.basename(String(key))), { recursive: true, force: true }); try { safeWrite(pinFile, JSON.stringify(pins().filter(x => x !== key))); } catch {} return true; } catch { return false; } });
// löscht nur die Programmdateien der Version (Welten und Mods bleiben erhalten)
ipcMain.handle('libDelete', (_e, id) => {
  const vd = path.join(root, 'versions');
  try { fs.writeFileSync(pinFile, JSON.stringify(pins().filter(x => x !== id))); } catch {}
  if (!fs.existsSync(vd)) return;
  fs.rmSync(path.join(vd, path.basename(id)), { recursive: true, force: true });
  for (const d of fs.readdirSync(vd)) if (d.startsWith('fabric-loader-') && d.endsWith('-' + id)) fs.rmSync(path.join(vd, d), { recursive: true, force: true });
});
ipcMain.handle('modsRemove', (_e, v, f) => fs.rmSync(path.join(modsDir(v), path.basename(f)), { force: true }));
// .glb-Modelle fuer die 3D-Vorschau (fetch auf file:// geht im Fenster nicht): nur feste Dateinamen aus assets/cosmetics3d
require('./lib/petwin')({ ipcMain, BrowserWindow, screen: () => require('electron').screen, win: () => win });
ipcMain.handle('accClip', (_e, o) => { // 517: Bilder des Clip-Umhangs, liegt neben der Konfiguration, die Mod liest es dort
  const f = path.join(path.dirname(cfgFile), 'cloudy-clip.png'), j = f.replace(/png$/, 'json'); try {
    if (!o) return fs.existsSync(f) ? { url: 'data:image/png;base64,' + fs.readFileSync(f).toString('base64'), ...JSON.parse(fs.readFileSync(j, 'utf8')) } : null;
    const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(o.url || '')), b = m && Buffer.from(m[1], 'base64'), n = Math.round(+o.n), ms = Math.round(+o.ms); if (!b || b.length > 4e6 || b.readUInt32BE(1) !== 0x504e470d || b.readUInt32BE(16) !== 320 || b.readUInt32BE(20) !== 64 * Math.ceil(n / 8) || !(n > 0 && n <= 48) || !(ms >= 40 && ms <= 1000)) return { ok: false };
    safeWrite(f, b); safeWrite(j, JSON.stringify({ n, ms })); return { ok: true }; } catch (e) { return o ? { ok: false, error: e.message } : null; } });
ipcMain.handle('glbRead', (_e, name) => { if (!/^[a-z_]+\.glb$/.test(String(name))) return null; try { return fs.readFileSync(path.join(__dirname, 'assets', 'cosmetics3d', name)); } catch { return null; } });
ipcMain.handle('openFolder', () => { fs.mkdirSync(root, { recursive: true }); return shell.openPath(root); });

const updateMods = async mc => {
  if (X9.isFrozen(mc)) return 0;
  const dir = modsDir(mc);
  if (!fs.existsSync(dir)) return 0;
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.jar'));
  const hashes = Object.fromEntries(files.map(f => [crypto.createHash('sha1').update(fs.readFileSync(path.join(dir, f))).digest('hex'), f]));
  const r = await mfetch('https://api.modrinth.com/v2/version_files/update', {
    method: 'POST', headers: { ...HDR.headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ hashes: Object.keys(hashes), algorithm: 'sha1', loaders: ['fabric'], game_versions: [bv(mc)] })
  });
  if (!r.ok) return 0;
  let n = 0; const held = X9.held();
  for (const [h, v] of Object.entries(await r.json())) {
    const f = v.files.find(x => x.primary) || v.files[0];
    if (f.hashes.sha1 === h) continue;
    if (held.includes(hashes[h])) continue; // vom Spieler zurückgenommenes Update nicht gleich wieder einspielen
    await download(f.url, path.join(dir, f.filename));
    if (f.filename !== hashes[h]) { try { X9.keepOld(mc, hashes[h], f.filename); } catch { fs.rmSync(path.join(dir, hashes[h]), { force: true }); } } // alte Version aufheben, damit man sie zurückholen kann
    n++;
  }
  return n;
};
ipcMain.handle('modsUpdate', (_e, mc) => updateMods(mc));
require('./lib/plus50')({ ipcMain, root, gameDir, modsDir, bv, shell, updateMods, busy: () => !!mcProc || launching });
const X9 = require('./lib/plus96')({ ipcMain, app, root, gameDir, modsDir, bv, shell, dialog, win: () => win, send, NET: require('./lib/net'), busy: () => !!mcProc || launching, spawnPlay: id => playArg('--cloudy-play=' + id), addSkin: (...a) => addSkin(...a), qstat: () => qstatFile, server: async mc => { const dir = srvDir(mc, 'vanilla'), jar = path.join(dir, 'server.jar'); if (!fs.existsSync(jar)) { const e = (await getJSON('https://launchermeta.mojang.com/mc/game/version_manifest_v2.json')).versions.find(v => v.id === mc), m = e && await getJSON(e.url); if (!m || !m.downloads || !m.downloads.server) throw new Error('Für diese Version geht das nicht.'); fs.mkdirSync(dir, { recursive: true }); await download(m.downloads.server.url, jar); } let java = await ensureJava(mc); if (IS_WIN) java = java.replace(/javaw\.exe$/i, 'java.exe'); return { java, jar }; } });
X9.serverBits({ dir: (v, t) => srvDir(v, t), on: () => !!srvProc, share: v => { if (syncOpts !== false) optsSync.snapshot(gameDir(v), sharedDir); } });
const CLIPS = require('./lib/clips')({ ipcMain, app, root, shell, send, main: () => win, gameDir, light: v => { cfgPatch({ rec: !!v }); } });
// „--cloudy-play=1.21.4“: Start aus der Taskleiste oder von einem Desktop-Symbol
let pendPlay = '', uiUp = false; function playArg(a) { const m = /^--cloudy-play=([\w.~+ -]{1,60})$/.exec(String(a || '')); if (!m || m[1].includes('..')) return; if (uiUp) send('x9play', m[1]); else pendPlay = m[1]; }
// Einladungslink „cloudy://freund/NAME“
let pendInv = ''; function invArg(a) { const m = /^cloudy:\/\/freund\/([A-Za-z0-9_]{3,16})\/?$/i.exec(String(a || '')); if (!m) return; if (uiUp) send('x9invite', m[1]); else pendInv = m[1]; }
const args9 = l => l.forEach(a => { playArg(a); invArg(a); }); args9(process.argv); app.on('second-instance', (_e, argv) => args9(argv)); app.on('open-url', (e, u) => { e.preventDefault(); invArg(u); });
try { if (app.isPackaged) app.setAsDefaultProtocolClient('cloudy'); } catch {}
ipcMain.handle('x9ready', () => { uiUp = true; const p = pendPlay, i = pendInv; pendPlay = pendInv = ''; if (i) setTimeout(() => send('x9invite', i), 3000); return p; });

// ---- Ressourcenpakete & Shader ----
const PACKS = { resourcepack: 'resourcepacks', shader: 'shaderpacks' };
const packOk = t => Object.prototype.hasOwnProperty.call(PACKS, t);
const packDir = (v, t) => path.join(gameDir(v), PACKS[t]);
const packKey = (t, p) => `${t}|${p.file}|${p.size}|${Math.round(p.mtime)}`;
function packFiles(v, t) { // aktive Pakete liegen im Ordner, ausgeschaltete in .disabled/
  const out = [];
  for (const [dir, enabled] of [[packDir(v, t), true], [path.join(packDir(v, t), '.disabled'), false]]) {
    let names = []; try { names = fs.readdirSync(dir); } catch {}
    for (const f of names) {
      if (f.startsWith('.')) continue;
      const p = path.join(dir, f); let s; try { s = fs.statSync(p); } catch { continue; }
      if (s.isDirectory() || /\.zip$/i.test(f)) out.push({ file: f, path: p, enabled, dir: s.isDirectory(), size: s.size, mtime: s.mtimeMs });
    }
  }
  return out;
}
function listPacks(v, t) {
  if (!packOk(t)) return [];
  const c = loadCache(); let dirty = false;
  const out = packFiles(v, t).map(p => {
    const k = packKey(t, p);
    if (!c[k]) { c[k] = { local: t === 'resourcepack' ? readPackInfo(p.path) : {} }; dirty = true; }
    const { local = {}, mr } = c[k];
    return { file: p.file, enabled: p.enabled, folder: p.dir, name: (mr && mr.title) || p.file.replace(/\.zip$/i, ''),
      desc: (mr && mr.desc) || local.desc || '', icon: (mr && mr.icon) || local.icon || null, project: mr ? mr.id : null, cats: (mr && mr.cats) || [] };
  });
  if (dirty) saveCache();
  return out.sort((a, b) => a.name.localeCompare(b.name));
}
ipcMain.handle('packList', (_e, v, t) => listPacks(v, t));
ipcMain.handle('packEnrich', async (_e, v, t) => {
  if (!packOk(t)) return [];
  try {
    const c = loadCache(), todo = {};
    for (const p of packFiles(v, t)) {
      if (p.dir || p.size > 3e8) continue;
      const k = packKey(t, p); c[k] = c[k] || {};
      if (c[k].mr !== undefined) continue;
      todo[crypto.createHash('sha1').update(fs.readFileSync(p.path)).digest('hex')] = k;
    }
    const hashes = Object.keys(todo);
    if (hashes.length) {
      const r = await mfetch('https://api.modrinth.com/v2/version_files', { method: 'POST', headers: { ...HDR.headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ hashes, algorithm: 'sha1' }) });
      if (r.ok) {
        const found = await r.json(), ids = [...new Set(Object.values(found).map(x => x.project_id))], projects = {};
        if (ids.length) for (const p of await getJSON(`https://api.modrinth.com/v2/projects?ids=${encodeURIComponent(JSON.stringify(ids))}`))
          projects[p.id] = { id: p.id, title: p.title, icon: p.icon_url, slug: p.slug, desc: p.description, cats: p.categories || [] };
        for (const [h, k] of Object.entries(todo)) c[k].mr = found[h] && projects[found[h].project_id] || null;
        saveCache();
      }
    }
  } catch {}
  return listPacks(v, t);
});
ipcMain.handle('packToggle', (_e, v, t, f) => {
  if (!packOk(t)) return;
  const b = path.basename(f), on = path.join(packDir(v, t), b), off = path.join(packDir(v, t), '.disabled', b);
  if (fs.existsSync(on)) { fs.mkdirSync(path.dirname(off), { recursive: true }); fs.renameSync(on, off); }
  else if (fs.existsSync(off)) fs.renameSync(off, on);
});
ipcMain.handle('packRemove', (_e, v, t, f) => {
  if (!packOk(t)) return;
  const b = path.basename(f);
  for (const d of [packDir(v, t), path.join(packDir(v, t), '.disabled')]) fs.rmSync(path.join(d, b), { recursive: true, force: true });
});
ipcMain.handle('packFolder', (_e, v, t) => { if (!packOk(t)) return; fs.mkdirSync(packDir(v, t), { recursive: true }); return shell.openPath(packDir(v, t)); });
ipcMain.handle('packSearch', async (_e, { q, version, type, cat, offset, index, limit }) => {
  if (!packOk(type)) return [];
  const facets = encodeURIComponent(JSON.stringify([[`project_type:${type}`], [`versions:${bv(version)}`], ...catFacet(cat)]));
  const d = await getJSON(`https://api.modrinth.com/v2/search?query=${encodeURIComponent(q || '')}&facets=${facets}&limit=20&offset=${Math.max(0, Math.min(2000, (+offset || 0) | 0))}`);
  return d.hits.map(h => ({ id: h.project_id, title: h.title, desc: h.description, icon: h.icon_url, downloads: h.downloads, author: h.author, slug: h.slug, cats: h.display_categories || h.categories || [] }));
});
ipcMain.handle('packInstall', async (_e, id, v, t) => {
  if (!packOk(t) || !/^[\w-]{1,32}$/.test(id)) return false;
  try {
    const vers = await getJSON(`https://api.modrinth.com/v2/project/${id}/version?game_versions=${encodeURIComponent(JSON.stringify([bv(v)]))}`);
    const ver = vers.find(x => x.version_type === 'release') || vers[0];
    if (!ver) return false;
    const f = ver.files.find(x => x.primary) || ver.files[0];
    await download(f.url, path.join(packDir(v, t), path.basename(f.filename)));
    if (t === 'shader') { await ensureFabric(v).catch(() => {}); await installMod('iris', v).catch(() => {}); } // Shader brauchen Fabric + Iris
    return true;
  } catch { return false; }
});

// ---- Cloudy-Updates (GitHub Releases, siehe update/updater.js) ----
ipcMain.handle('accRefresh', async () => { await srvPull(); return !!currentUser; });
ipcMain.handle('setAppIcon', (_e, dataUrl) => { // Programm-Symbol (Taskleiste/Dock) in der Theme-Farbe
  try {
    if (typeof dataUrl !== 'string' || !/^data:image\/png;base64,/.test(dataUrl) || dataUrl.length > 400000) return false;
    const img = nativeImage.createFromDataURL(dataUrl); if (img.isEmpty()) return false;
    let ico = null;
    if (IS_WIN) { // Windows braucht eine .ico (PNG eingebettet): für Fenster/Taskleiste und für die Verknüpfungen auf Desktop und im Startmenü
      try {
        const png = img.resize({ width: 256, height: 256, quality: 'best' }).toPNG(), hd = Buffer.alloc(22);
        hd.writeUInt16LE(1, 2); hd.writeUInt16LE(1, 4); hd.writeUInt8(0, 6); hd.writeUInt8(0, 7); hd.writeUInt16LE(1, 10); hd.writeUInt16LE(32, 12); hd.writeUInt32LE(png.length, 14); hd.writeUInt32LE(22, 18);
        ico = path.join(app.getPath('userData'), 'cloudy-theme.ico'); fs.writeFileSync(ico, Buffer.concat([hd, png]));
        const lnks = [path.join(app.getPath('desktop'), 'Cloudy.lnk'), path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Cloudy.lnk')];
        for (const l of lnks) { try { if (fs.existsSync(l)) shell.writeShortcutLink(l, 'update', { icon: ico, iconIndex: 0 }); } catch {} }
      } catch { ico = null; }
    }
    for (const w of BrowserWindow.getAllWindows()) { try { if (!IS_MAC) w.setIcon(ico || img); } catch { try { w.setIcon(img); } catch {} } }
    if (IS_MAC && app.dock) app.dock.setIcon(img);
    return true;
  } catch { return false; }
});
ipcMain.handle('uninstallInfo', () => ({ packaged: app.isPackaged, how: IS_WIN ? (process.env.PORTABLE_EXECUTABLE_FILE ? 'portable' : 'installer') : IS_MAC ? 'mac' : (process.env.APPIMAGE ? 'appimage' : 'other'), data: app.getPath('userData') }));
ipcMain.handle('uninstall', (_e, { removeData }) => { // Cloudy vom Rechner entfernen (nach Bestätigung im Fenster)
  try {
    if (!app.isPackaged) return { ok: false, error: 'Im Entwicklungsmodus nicht möglich.' };
    const { spawn } = require('child_process'), data = app.getPath('userData'), det = { detached: true, stdio: 'ignore', windowsHide: true };
    if (IS_WIN) {
      // Ohne Hilfsskript: Das Deinstallationsprogramm startet erst nach dem Beenden von Cloudy; Daten werden dabei mit entfernt
      const port = process.env.PORTABLE_EXECUTABLE_FILE, un = path.join(path.dirname(process.execPath), 'Uninstall Cloudy.exe');
      if (port) { try { shell.showItemInFolder(port); } catch {} }
      else if (!fs.existsSync(un)) return { ok: false, error: 'Das Deinstallationsprogramm wurde nicht gefunden. Nutze Windows → Einstellungen → Apps → Cloudy.' };
      app.once('will-quit', () => { if (removeData) { try { fs.rmSync(data, { recursive: true, force: true, maxRetries: 5 }); } catch {} } if (!port) { try { spawn(un, ['/S'], det).unref(); } catch {} } });
    } else if (IS_MAC) {
      const appPath = path.resolve(process.execPath, '..', '..', '..'); if (!appPath.endsWith('.app')) return { ok: false, error: 'Cloudy-App nicht gefunden.' };
      spawn('/bin/sh', ['-c', `sleep 2; rm -rf "$1"; if [ "$2" = 1 ]; then rm -rf "$3"; fi`, 'sh', appPath, removeData ? '1' : '0', data], det).unref();
    } else {
      const f = process.env.APPIMAGE; if (!f) return { ok: false, error: 'Lösche Cloudy über deinen Paketmanager oder entferne die Datei selbst.' };
      spawn('/bin/sh', ['-c', `sleep 2; rm -f "$1"; if [ "$2" = 1 ]; then rm -rf "$3"; fi`, 'sh', f, removeData ? '1' : '0', data], det).unref();
    }
    setTimeout(() => app.quit(), 500); return { ok: true };
  } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
});
ipcMain.handle('changelogEn', () => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'assets', 'changelog-en.json'), 'utf8')); } catch { return {}; } });
ipcMain.handle('changelog', () => { try { const j = JSON.parse(fs.readFileSync(path.join(__dirname, 'assets', 'changelog.json'), 'utf8')); return Array.isArray(j) ? j : []; } catch { return []; } });
ipcMain.handle('appVersion', () => ({ v: app.getVersion(), suffix: (() => { try { return require('./package.json').versionSuffix || ''; } catch { return ''; } })(), repo: DEFAULT_REPO, platform: process.platform, packaged: app.isPackaged }));
ipcMain.handle('notify', (_e, { title, body, kind, id }) => { if (X9.quiet() && kind !== 'pause') return false; // Ruhe-Modus
 // Desktop-Hinweis (z. B. „Anruf läuft“); Klick holt Cloudy nach vorn
  try {
    if (!Notification.isSupported()) return false;
    const n = new Notification({ title: String(title || 'Cloudy').slice(0, 80), body: String(body || '').slice(0, 200), silent: false });
    n.on('click', () => { try { if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } send('notifyClick', { kind, id }); } catch {} });
    n.show(); return true;
  } catch { return false; }
});
ipcMain.handle('micAccess', async () => { try { if (process.platform === 'darwin') return await require('electron').systemPreferences.askForMediaAccess('microphone'); return true; } catch { return true; } });
ipcMain.handle('openExternal', (_e, u) => /^spotify:(playlist|album|track|artist|show|episode):[A-Za-z0-9]+$/.test(u) ? shell.openExternal(u) : /^https:\/\/(github\.com|developer\.spotify\.com|open\.spotify\.com|www\.youtube\.com|music\.youtube\.com|soundcloud\.com|modrinth\.com|www\.minecraft\.net|namemc\.com|www\.minecraftskins\.com|www\.planetminecraft\.com|discord\.com|moonlight-stream\.org|myaccount\.google\.com|support\.google\.com|support\.microsoft\.com|dashboard\.stripe\.com|docs\.stripe\.com|stripe\.com|cloudyclient\.com|www\.cloudyclient\.com)\//.test(u) || u === 'https://localhost:47990/' ? shell.openExternal(u) : null);
ipcMain.handle('spotifyTitle', async (_e, u) => { // Name einer Playlist/eines Albums für die Schnellauswahl
  try { if (!/^https:\/\/open\.spotify\.com\/(playlist|album|track|artist|show|episode)\/[A-Za-z0-9]+$/.test(String(u))) return null; const d = await getJSON('https://open.spotify.com/oembed?url=' + encodeURIComponent(u)); return d && d.title ? String(d.title).slice(0, 60) : null; } catch { return null; }
});
ipcMain.handle('resetJava', () => fs.rmSync(path.join(app.getPath('userData'), 'runtimes'), { recursive: true, force: true }));
const autoFile = path.join(app.getPath('userData'), 'autoupdate.json');
const autoUpdOn = () => { try { return JSON.parse(fs.readFileSync(autoFile, 'utf8')).on === true; } catch { return false; } }; // Auto-Accept: nur wenn ausdrücklich eingeschaltet
// ---- Discord Rich Presence: „Spielt mit Cloudy“ (braucht die Anwendungs-ID aus dem Discord Developer Portal) ----
let discord; try { discord = require('./lib/discord').create(); } catch { discord = { set() {}, stop() {} }; } /* Discord ist optional: fehlt die Datei, läuft Cloudy trotzdem */ let dcGame = null, dcStart = Date.now();
// Eingebaute Discord-Application-ID (assets/discord.json): dann läuft „Spielt mit Cloudy“ bei allen automatisch, ohne eigene Einrichtung
const DC_ID = (() => { try { const c = String(JSON.parse(fs.readFileSync(path.join(__dirname, 'assets', 'discord.json'), 'utf8')).appId || '').replace(/\D/g, ''); return c.length >= 17 ? c : ''; } catch { return ''; } })();
const dcCfg = () => { const c = cfgPatch({}); return { on: c.discordOn !== false, id: String(c.discordId || DC_ID || ''), builtin: !!DC_ID }; };
function dcUpdate() {
  try {
    const c = dcCfg(); if (!c.on || !c.id) { discord.stop(); return; }
    const act = dcGame ? { details: 'Spielt mit Cloudy', state: dcGame.server ? `Minecraft ${dcGame.version} · ${dcGame.server}` : `Minecraft ${dcGame.version}`, timestamps: { start: dcStart } }
      : { details: 'Im Cloudy-Launcher', state: 'Minecraft-Launcher', timestamps: { start: dcStart } };
    discord.set(c.id, act);
  } catch {}
}
ipcMain.handle('discordGet', () => dcCfg());
ipcMain.handle('discordSet', (_e, { on, id }) => { cfgPatch({ discordOn: !!on, discordId: String(id || '').replace(/\D/g, '').slice(0, 22) }); dcUpdate(); return dcCfg(); });
app.whenReady().then(() => setTimeout(dcUpdate, 3000)).catch(() => {});
ipcMain.handle('autoUpdGet', () => autoUpdOn());
ipcMain.handle('autoUpdSet', (_e, on) => { fs.writeFileSync(autoFile, JSON.stringify({ on: !!on })); return !!on; });
const localUpdate = require('./update/localupdate').init({ app, ipcMain, shell, auto: autoUpdOn, before: () => stopServer() });
// Neue Update-ZIP im Update-Ordner: mit Auto-Accept sofort installieren, sonst fragt die Oberfläche nach 10 s (nicht während Minecraft läuft)
const announced = new Set();
setInterval(() => { try {
  if (!app.isPackaged || mcProc || launching || srvProc || srvStarting || clientBuilding) return;
  const name = localUpdate.pending(); if (!name) return;
  if (autoUpdOn()) { localUpdate.applyOnStart(); return; }
  if (uiReady && !announced.has(name)) { announced.add(name); send('updateFound', { name }); }
} catch {} }, 4000);
require('./update/updater').init({ app, ipcMain, shell, send, gameRunning: () => !!mcProc, serverUrl: () => srvCfg().url, defaultRepo: DEFAULT_REPO, userAgent: HDR.headers['User-Agent'] });

// ---- Microsoft-Konto ----
const accFile = path.join(app.getPath('userData'), 'account.json');
const readAcc = () => { try { return JSON.parse(fs.readFileSync(accFile, 'utf8')); } catch { return null; } };
// Anmeldedaten verschlüsseln: auf dem Mac mit eigenem Schlüssel in den Cloudy-Daten statt Schlüsselbund. Cloudy ist nicht signiert –
// nach jedem Update sperrt macOS den Schlüsselbund-Eintrag (oder fragt nach dem Passwort) und die Microsoft-Anmeldung war weg.
const keyFile = path.join(app.getPath('userData'), '.cloudy-key');
function locKey() {
  try { const k = fs.readFileSync(keyFile); if (k.length === 32) return k; } catch {}
  const k = crypto.randomBytes(32); try { fs.writeFileSync(keyFile, k, { mode: 0o600 }); } catch {} return k;
}
const encK = t => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', locKey(), iv), d = Buffer.concat([c.update(String(t), 'utf8'), c.final()]); return 'k:' + Buffer.concat([iv, c.getAuthTag(), d]).toString('base64'); };
const decK = t => { const b = Buffer.from(t.slice(2), 'base64'), dc = crypto.createDecipheriv('aes-256-gcm', locKey(), b.subarray(0, 12)); dc.setAuthTag(b.subarray(12, 28)); return Buffer.concat([dc.update(b.subarray(28)), dc.final()]).toString('utf8'); };
const enc = t => IS_MAC || !safeStorage.isEncryptionAvailable() ? encK(t) : 'e:' + safeStorage.encryptString(t).toString('base64');
const dec = t => t.startsWith('k:') ? decK(t) : t.startsWith('e:') ? safeStorage.decryptString(Buffer.from(t.slice(2), 'base64')) : t.slice(2);
const saveAcc = (name, uuid, refresh) => safeWrite(accFile, JSON.stringify({ name, uuid, refresh: enc(refresh) }));
let msmc; try { msmc = require('msmc'); } catch {}
ipcMain.handle('accountGet', () => {
  const a = readAcc(); if (!a) return { ms: false };
  if (IS_MAC && a.refresh && a.refresh.startsWith('e:')) { // alter Mac-Stand (Schlüsselbund): einmal umschreiben, solange er noch lesbar ist
    try { saveAcc(a.name, a.uuid, dec(a.refresh)); } catch { fs.rmSync(accFile, { force: true }); return { ms: false, lost: true }; }
  }
  return { ms: true, name: a.name };
});
ipcMain.handle('accountLogout', () => fs.rmSync(accFile, { force: true }));
ipcMain.handle('msLogin', async () => {
  if (!msmc) { try { msmc = require('msmc'); } catch {} }
  if (!msmc) return { ok: false, error: 'Paket fehlt: führe im Cloudy-Ordner „npm install msmc“ aus.' };
  try {
    const x = await new msmc.Auth('select_account').launch('electron', { width: 520, height: 700, show: true, title: 'Microsoft-Anmeldung' });
    const mc = await x.getMinecraft();
    saveAcc(mc.profile.name, mc.profile.id, x.save());
    return { ok: true };
  } catch (e) { const m = String((e && (e.message || e.name)) || e); return { ok: false, error: /closed/i.test(m) ? 'Das Anmeldefenster wurde geschlossen.' : 'Microsoft-Anmeldung fehlgeschlagen: ' + m }; }
});
let msCache = null, msBusy = null;
/* Der Spielschlüssel gilt 24 Stunden: bis 8 Stunden nach der letzten Anmeldung geht es ohne Wartezeit. Nie zwei Anmeldungen gleichzeitig, sonst wird eine ungültig. */
function msAuth() {
  const a = readAcc();
  if (a && msCache && msCache.id === a.refresh && Date.now() - msCache.t < 8 * 3600e3) return Promise.resolve(msCache.obj);
  return msBusy || (msBusy = msAuthNew().finally(() => { msBusy = null; }));
}
async function msAuthNew() {
  const a = readAcc();
  const x = await new msmc.Auth('select_account').refresh(dec(a.refresh));
  const mc = await x.getMinecraft();
  saveAcc(mc.profile.name, mc.profile.id, x.save());
  const obj = mc.mclc(); msCache = { id: (readAcc() || {}).refresh, t: Date.now(), obj };
  return obj;
}

// ---- Cloudy Client (Umhang, HUD, Code-Client) ----
const mcOk = v => { const m = /^(\d+)\.(\d+)(?:\.(\d+))?$/.exec(String(v)); if (!m) return false; const a = +m[1], b = +m[2], c = +(m[3] || 0); return a > 1 || (a === 1 && (b > 21 || (b === 21 && c >= 4))) && (a !== 26 || b !== 4 || c >= 1); };  // Client-Mod: jede Release ab 1.21.4, bei den neuen Nummern ab 26.1 (ohne 26.4.0)
const line26 = v => /^26\.4\.[1-9]\d*$/.test(String(v)) ? '26' : (/^(26\.[1-3])(\.\d+)?$/.exec(String(v)) || [])[1] || ''; // welches der mitgelieferten 26er-Jars passt: '26' = 26.4.x, sonst '26.1', '26.2', '26.3'
const is26 = v => !!line26(v); // eigene Quellen (client-26), fertiges Jar wird mitgeliefert
const CLIENT_MC = ['1.21.4'];
const CODE_HASH = '7d0e0559ecaefa91981c9e43fa6516c896de60a21130a167dd51dac9a4a62107';  // SHA-256 des Freischalt-Codes
const clientFile = path.join(app.getPath('userData'), 'client.json');
const capeFile = path.join(app.getPath('userData'), 'cape.png');
const userClientDir = path.join(app.getPath('userData'), 'client');
const jarMarks = new Map(); // Pfad+Änderungszeit -> hat das Jar den aktuellen Stand?
const vNum = v => String(v || '').split('.').map(x => parseInt(x, 10) || 0);
const buildGE = (a, b) => { const x = vNum(a), y = vNum(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return true; }; // gleicher oder neuerer Client-Stand zaehlt als aktuell
const zipBuild = z => { let best = ''; for (const n of z.names()) { const q = /^cloudy-cos\/build-(\d+\.\d+\.\d+)\.txt$/.exec(n); if (q && (!best || buildGE(q[1], best))) best = q[1]; } return best; };
const jarFresh = f => { try { const k = f + ':' + fs.statSync(f).mtimeMs; if (jarMarks.has(k)) return jarMarks.get(k); const z = openZip(f); let ok = false; try { ok = z.has('app/cloudy/client/CosmeticsScreen.class') && buildGE(zipBuild(z), CLIENT_BUILD); } finally { z.close(); } jarMarks.set(k, ok); return ok; } catch { return false; } };
const clientJar = mc => { // das Jar mit dem aktuellen Stand gewinnt (z. B. das mitgelieferte aus dem Release), sonst das erste vorhandene – so wird nicht unnötig minutenlang neu gebaut
  const c = (mc ? [path.join(userClientDir, `cloudy-client-${mc}.jar`), ...(mc === '1.21.4' ? [path.join(userClientDir, 'cloudy-client.jar'), path.join(__dirname, 'client', 'cloudy-client.jar')] : [])] : [path.join(userClientDir, 'cloudy-client.jar'), path.join(__dirname, 'client', 'cloudy-client.jar')]).filter(f => fs.existsSync(f));
  return c.find(jarFresh) || c[0];
};
const isAdminNow = () => { try { const u = currentUser && readAuth().users[currentUser.toLowerCase()]; return !!(u && u.admin); } catch { return false; } };
const CLIENT_BUILD = '0.9.144'; // Stand der Client-Mod (nicht die Launcher-Version) – passend zu client-src/.../cloudy-cos/build-<Stand>.txt
const make26 = mc => { // Client-Mod fuer 26.x einmal pro Update zusammensetzen (Code von dort, Bilder/Modelle aus dem 1.21.4-Jar)
  if (!is26(mc)) return;
  const code = path.join(__dirname, 'client', `cloudy-client-${line26(mc)}.jar`), base = clientJar('1.21.4'), out = path.join(userClientDir, `cloudy-client-${mc}.jar`);
  try {
    if (!base || !fs.existsSync(code) || !jarFresh(base) || !jarFresh(code)) return;
    if (jarFresh(out) && fs.statSync(out).mtimeMs >= Math.max(fs.statSync(base).mtimeMs, fs.statSync(code).mtimeMs)) return;
    fs.mkdirSync(userClientDir, { recursive: true }); mergeJar(base, code, out);
  } catch (e) { console.error('Client-Mod 26:', e.message); }
};
const clientHasCosmetics = mc => { const j = clientJar(mc); return !!j && jarFresh(j); };
const clientBuildOf = mc => { const j = clientJar(mc); if (!j) return ''; try { const z = openZip(j); try { return zipBuild(z) || '(ohne Stand)'; } finally { z.close(); } } catch { return '(unlesbar)'; } };

// Eigener Classpath fuer neue Minecraft-Versionen (26.x): die Bibliotheksliste von minecraft-launcher-core bleibt dort leer (Fehler: KnotClient nicht gefunden)
async function buildClasspath(custom, mc) {
  const osn = IS_MAC ? 'osx' : IS_WIN ? 'windows' : 'linux', arch = process.arch === 'arm64' ? 'arm64' : process.arch === 'ia32' ? 'x86' : 'x86_64';
  const allowed = l => { if (!l.rules) return true; let ok = false; for (const r of l.rules) { const m = !r.os || ((!r.os.name || r.os.name === osn) && (!r.os.arch || r.os.arch === arch || (r.os.arch === 'x86' && arch === 'x86'))); if (m) ok = r.action === 'allow'; } return ok; };
  const vdir = path.join(root, 'versions', mc), vfile = path.join(vdir, mc + '.json');
  if (!fs.existsSync(vfile)) {
    const man = await getJSON('https://launchermeta.mojang.com/mc/game/version_manifest_v2.json'), ent = man.versions.find(v => v.id === mc);
    if (!ent) throw new Error('Version ' + mc + ' nicht gefunden.');
    fs.mkdirSync(vdir, { recursive: true }); fs.writeFileSync(vfile, JSON.stringify(await getJSON(ent.url)));
  }
  const cj = JSON.parse(fs.readFileSync(path.join(root, 'versions', custom, custom + '.json'), 'utf8')), vj = JSON.parse(fs.readFileSync(vfile, 'utf8'));
  const seen = new Set(), out = [], jobs = [];
  for (const lib of [...(cj.libraries || []), ...(vj.libraries || [])]) {
    if (!lib || !lib.name || !allowed(lib)) continue;
    const [g, a, v, cls] = lib.name.split(':'), key = g + ':' + a + (cls ? ':' + cls : '');
    if (seen.has(key)) continue; seen.add(key);
    const art = lib.downloads && lib.downloads.artifact, rel = art && art.path ? art.path : `${g.replace(/\./g, '/')}/${a}/${v}/${a}-${v}${cls ? '-' + cls : ''}.jar`;
    const file = path.join(root, 'libraries', ...rel.split('/')), url = art && art.url ? art.url : lib.url ? lib.url.replace(/\/?$/, '/') + rel : null;
    if (!fs.existsSync(file) || fs.statSync(file).size === 0) { if (!url) continue; jobs.push(download(url, file).catch(() => {})); }
    out.push(file);
  }
  await Promise.all(jobs);
  return out.filter(f => fs.existsSync(f));
}
let clientBuilding = false; const clientBuildSubs = new Set(); const onClientBuild = fn => { clientBuildSubs.add(fn); return () => clientBuildSubs.delete(fn); };
// Baut die Client-Mod selbst: lädt JDK 21 und Gradle in den Cloudy-Ordner, baut aus client-src und legt die Jar ab
async function buildClient(mc) {
  mc = bv(mc || '1.21.4'); if (!mcOk(mc)) return { ok: false, error: 'Die Client-Mod gibt es ab Minecraft 1.21.4 und für 26.1 bis 26.4.1.' };
  const n26 = is26(mc); if (!/^1\./.test(mc) && !n26) return { ok: false, error: 'Für Minecraft ' + mc + ' gibt es die Client-Mod noch nicht.' };
  if (clientBuilding) return { ok: false, error: 'Der Bau läuft schon.' };
  const src = path.join(__dirname, 'client-src');
  if (!fs.existsSync(path.join(src, 'build.gradle'))) return { ok: false, error: 'Die Quellen (client-src) fehlen. Installiere die komplette Cloudy-Version neu.' };
  let degraded = false; clientBuilding = true; const st = t => { send('clientBuild', { status: t }); clientBuildSubs.forEach(f => { try { f(t); } catch {} }); }, tail = [];
  try {
    const tools = path.join(app.getPath('userData'), 'tools'); fs.mkdirSync(tools, { recursive: true });
    const plat = IS_MAC ? 'mac' : IS_WIN ? 'windows' : 'linux', arch = process.arch === 'arm64' ? 'aarch64' : 'x64';
    const jdk = path.join(tools, n26 ? 'jdk25' : 'jdk21'), jhome = IS_MAC ? path.join(jdk, 'Contents', 'Home') : jdk, javac = path.join(jhome, 'bin', IS_WIN ? 'javac.exe' : 'javac');
    if (!fs.existsSync(javac)) {
      st('Lade Java-JDK ' + (n26 ? 25 : 21) + ' …'); const arc = path.join(app.getPath('temp'), IS_WIN ? 'cloudy-jdk.zip' : 'cloudy-jdk.tgz');
      await download(`https://api.adoptium.net/v3/binary/latest/${n26 ? 25 : 21}/ga/${plat}/${arch}/jdk/hotspot/normal/eclipse`, arc);
      fs.rmSync(jdk, { recursive: true, force: true }); fs.mkdirSync(jdk, { recursive: true });
      if (IS_WIN) extractZipWin(arc, jdk); else execFileSync('tar', ['xzf', arc, '-C', jdk, '--strip-components=1']);
      fs.rmSync(arc, { force: true }); if (!fs.existsSync(javac)) throw new Error('JDK konnte nicht entpackt werden.');
    }
    const GV = n26 ? '9.9.4' : mc === '1.21.4' ? '8.12.1' : '8.14.3', gdir = path.join(tools, 'gradle-' + GV), gbin = path.join(gdir, 'bin', IS_WIN ? 'gradle.bat' : 'gradle');
    if (!fs.existsSync(gbin)) {
      st('Lade Gradle …'); const arc = path.join(app.getPath('temp'), 'cloudy-gradle.zip');
      await download(`https://services.gradle.org/distributions/gradle-${GV}-bin.zip`, arc);
      fs.rmSync(gdir, { recursive: true, force: true }); fs.mkdirSync(gdir, { recursive: true });
      if (IS_WIN) extractZipWin(arc, gdir); else execFileSync('tar', ['-xf', arc, '-C', gdir, '--strip-components=1']);
      fs.rmSync(arc, { force: true }); if (!fs.existsSync(gbin)) throw new Error('Gradle konnte nicht entpackt werden.');
      if (!IS_WIN) fs.chmodSync(gbin, 0o755);
    }
    const wdir = path.join(tools, 'client-build'), ln = line26(mc), work = n26 ? (ln === '26' ? path.join(wdir, 'client-26') : path.join(wdir, 'port')) : wdir; fs.rmSync(wdir, { recursive: true, force: true });
    if (n26) { fs.cpSync(path.join(__dirname, 'client-26'), path.join(wdir, 'client-26'), { recursive: true }); fs.cpSync(src, path.join(wdir, 'client-src'), { recursive: true }); if (ln !== '26') require('./client-26/port.js').port(ln, work, wdir); } else fs.cpSync(src, work, { recursive: true });
    if (!n26) { // 26.x: feste Versionen aus client-26/gradle.properties
    st(`Suche Versionen für Minecraft ${mc} …`);
    const yarn = (await getJSON(`https://meta.fabricmc.net/v2/versions/yarn/${mc}`))[0]; if (!yarn) throw new Error(`Für Minecraft ${mc} gibt es noch keine Fabric-Mappings.`);
    const loader = ((await getJSON('https://meta.fabricmc.net/v2/versions/loader')).find(l => l.stable) || {}).version || '0.16.9';
    const fapi = (await getJSON(`https://api.modrinth.com/v2/project/fabric-api/version?game_versions=${encodeURIComponent(JSON.stringify([mc]))}&loaders=${encodeURIComponent('["fabric"]')}`))[0]; if (!fapi) throw new Error(`Für Minecraft ${mc} gibt es noch keine Fabric API.`);
    fs.writeFileSync(path.join(work, 'gradle.properties'), `org.gradle.jvmargs=-Xmx2G\nminecraft_version=${mc}\nyarn_mappings=${yarn.version}\nloader_version=${loader}\nfabric_version=${fapi.version_number}\nmod_version=1.3.0\n`);
    const bgp = path.join(work, 'build.gradle'); fs.writeFileSync(bgp, fs.readFileSync(bgp, 'utf8').replace("version '1.9-SNAPSHOT'", `version '${mc === '1.21.4' ? '1.9' : '1.11'}-SNAPSHOT'`));
    const fmp = path.join(work, 'src', 'main', 'resources', 'fabric.mod.json'); fs.writeFileSync(fmp, fs.readFileSync(fmp, 'utf8').replace('"~1.21.4"', '">=1.21.4"').replace('"version": "1.2.0"', '"version": "1.3.0"')); }
    st('Baue Client-Mod … (beim ersten Mal 5–10 Minuten, bitte warten)');
    const runGradle = () => new Promise((res, rej) => {
      const p = spawn(IS_WIN ? `"${gbin}"` : gbin, ['build', '--no-daemon', '--console=plain', ...(n26 ? ['-Pfull'] : [])], { cwd: work, shell: IS_WIN, windowsHide: true, env: { ...process.env, JAVA_HOME: jhome, GRADLE_USER_HOME: path.join(tools, 'gradle-home') } });
      const on = d => String(d).split('\n').map(l => l.trim()).filter(Boolean).forEach(l => { tail.push(l); if (tail.length > 30) tail.shift(); send('clientBuild', { line: l.slice(0, 160) }); });
      p.stdout.on('data', on); p.stderr.on('data', on); p.on('error', rej); p.on('close', c => c === 0 ? res() : rej(new Error('Der Gradle-Bau ist fehlgeschlagen (Code ' + c + ').')));
    });
    try { await runGradle(); }
    catch (e1) { if (n26) throw e1; // Sicherheitsnetz: scheitern nur die optionalen Teile (Stores, Kamera/Nebel/Zoom/Hotbar-Mixins) an einer anderen Minecraft-Version, wird ohne sie gebaut
      const jd = path.join(work, 'src', 'main', 'java', 'app', 'cloudy', 'client'), rs = path.join(work, 'src', 'main', 'resources');
      const fm = path.join(rs, 'fabric.mod.json');
      fs.rmSync(path.join(jd, 'mixin', 'ItemPhysicsMixin.java'), { force: true }); fs.rmSync(path.join(rs, 'cloudy-phys.mixins.json'), { force: true });
      fs.writeFileSync(fm, fs.readFileSync(fm, 'utf8').replace(', "cloudy-phys.mixins.json"', ''));
      if (!fs.existsSync(path.join(jd, 'opt'))) throw e1;
      st('Item-Physik passt nicht zu dieser Version – baue ohne sie …'); tail.push('--- Neuer Versuch ohne Item-Physik ---');
      try { await runGradle(); degraded = true; } catch (e2) { tail.push('--- Weiterhin Fehler: ohne alle optionalen Teile ---'); }
      if (degraded) { /* Stufe 1 hat gereicht */ } else {
      st('Optionale Teile passen nicht zu dieser Version – baue ohne sie …'); tail.push('--- Neuer Versuch ohne optionale Teile ---');
      fs.rmSync(path.join(jd, 'opt'), { recursive: true, force: true });
      for (const f of ['mixin/CameraMixin.java', 'mixin/FogMixin.java', 'mixin/FovMixin.java', 'mixin/HotbarMixin.java', 'mixin/OptionAccessor.java']) fs.rmSync(path.join(jd, f), { force: true });
      fs.rmSync(path.join(rs, 'cloudy-cam.mixins.json'), { force: true });
      fs.writeFileSync(fm, fs.readFileSync(fm, 'utf8').replace(', "cloudy-cam.mixins.json"', ''));
      await runGradle(); degraded = true;
      }
    }
    const libs = path.join(work, 'build', 'libs'), jar = fs.readdirSync(libs).find(f => /^cloudy-client-.*\.jar$/.test(f) && !/-(sources|dev)\.jar$/.test(f));
    if (!jar) throw new Error('Keine Jar-Datei gefunden.');
    fs.mkdirSync(userClientDir, { recursive: true }); fs.copyFileSync(path.join(libs, jar), path.join(userClientDir, `cloudy-client-${mc}.jar`)); if (mc === '1.21.4') { fs.copyFileSync(path.join(libs, jar), path.join(userClientDir, 'cloudy-client.jar')); try { fs.copyFileSync(path.join(libs, jar), path.join(__dirname, 'client', 'cloudy-client.jar')); } catch {} }
    fs.rmSync(wdir, { recursive: true, force: true });
    return { ok: true, degraded };
  } catch (e) { return { ok: false, error: String(e.message || e), log: tail.slice(-18).join('\n') }; }
  finally { clientBuilding = false; }
}
ipcMain.handle('clientBuild', (_e, mc) => buildClient(mc));
const unlocked = () => { try { return JSON.parse(fs.readFileSync(clientFile, 'utf8')).unlocked === true; } catch { return false; } };
const hasCape = () => fs.existsSync(capeFile);
const capeData = () => hasCape() ? 'data:image/png;base64,' + fs.readFileSync(capeFile).toString('base64') : null;
function saveCape(buf) {
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) throw new Error('Das ist keine PNG-Datei.');
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  if (buf.length > 2 * 1024 * 1024) throw new Error('Datei zu groß (max. 2 MB).');
  if (w < 64 || w % 64 || h * 2 !== w) throw new Error(`Umhang muss 64×32 sein (oder 128×64 …). Deine Datei: ${w}×${h}.`);
  fs.writeFileSync(capeFile, buf);
}
ipcMain.handle('clientStatus', (_e, mc) => (mc && make26(bv(mc)), { unlocked: unlocked(), jar: !!clientJar(mc ? bv(mc) : undefined), cosmetics: clientHasCosmetics(mc ? bv(mc) : undefined), have: clientBuildOf(mc ? bv(mc) : undefined), want: CLIENT_BUILD, building: clientBuilding, src: fs.existsSync(path.join(__dirname, 'client-src', 'build.gradle')), supported: !mc || mcOk(bv(mc)) ? [bv(mc || '1.21.4')] : CLIENT_MC, cape: hasCape() }));
ipcMain.handle('clientUnlock', (_e, code) => {
  const a = crypto.createHash('sha256').update(String(code || '').trim()).digest(), b = Buffer.from(CODE_HASH, 'hex');
  if (!crypto.timingSafeEqual(a, b)) return { ok: false };
  fs.writeFileSync(clientFile, JSON.stringify({ unlocked: true }));
  return { ok: true };
});
ipcMain.handle('capeGet', () => capeData());
// Selbst gemalte Umhänge liegen zusätzlich in cape-own.png: ein Umhang aus dem Shop überschreibt sie nicht mehr, nach dem Ablegen sind sie wieder da
const ownCape = capeFile.replace(/\.png$/i, '') + '-own.png', keepCape = () => { try { if (hasCape() && !fs.existsSync(ownCape)) fs.copyFileSync(capeFile, ownCape); } catch {} };
ipcMain.handle('capeSave', (_e, dataUrl, by) => {
  try { if (by === 'first') keepCape(); saveCape(Buffer.from(String(dataUrl).replace(/^data:image\/png;base64,/, ''), 'base64')); if (!by) fs.copyFileSync(capeFile, ownCape); return { ok: true }; }
  catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('capePick', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Umhang auswählen', filters: [{ name: 'PNG', extensions: ['png'] }], properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return { ok: false, cancel: true };
  try { saveCape(fs.readFileSync(r.filePaths[0])); fs.copyFileSync(capeFile, ownCape); return { ok: true, data: capeData() }; }
  catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('capeClear', (_e, by) => { if (by === 'first') keepCape(); fs.rmSync(capeFile, { force: true }); if (!by) fs.rmSync(ownCape, { force: true }); else if (by === 'shop' && fs.existsSync(ownCape)) fs.copyFileSync(ownCape, capeFile); });

// ---- Hintergrundmusik: eigene Dateien ----
const musicDir = path.join(app.getPath('userData'), 'music');
ipcMain.handle('musicList', () => { try { return fs.readdirSync(musicDir).filter(f => /\.(mp3|ogg|wav|flac|m4a|opus|aac)$/i.test(f)).sort().map(f => ({ file: f, name: f.replace(/\.[^.]+$/, ''), url: require('url').pathToFileURL(path.join(musicDir, f)).href })); } catch { return []; } });
/* Echte Minecraft-Musik: liegt nach dem ersten Start schon auf diesem PC, wird nur gelesen und nie mitgeliefert */
const C418 = { menu1: 'Mutation', menu2: 'Moog City 2', menu3: 'Beginning 2', menu4: 'Floating Trees', calm1: 'Minecraft', calm2: 'Clark', calm3: 'Sweden', hal1: 'Subwoofer Lullaby', hal2: 'Living Mice', hal3: 'Haggstrom', hal4: 'Danny', nuance1: 'Key', nuance2: 'Oxygène', piano1: 'Dry Hands', piano2: 'Wet Hands', piano3: 'Mice on Venus',
  mutation: 'Mutation', moog_city_2: 'Moog City 2', beginning_2: 'Beginning 2', floating_trees: 'Floating Trees', minecraft: 'Minecraft', clark: 'Clark', sweden: 'Sweden', subwoofer_lullaby: 'Subwoofer Lullaby', living_mice: 'Living Mice', haggstrom: 'Haggstrom', danny: 'Danny', key: 'Key', oxygene: 'Oxygène', dry_hands: 'Dry Hands', wet_hands: 'Wet Hands', mice_on_venus: 'Mice on Venus' };
ipcMain.handle('gameMusic', () => {
  const dir = path.join(root, 'assets'), out = new Map();
  try {
    const idx = fs.readdirSync(path.join(dir, 'indexes')).filter(f => f.endsWith('.json')).map(f => path.join(dir, 'indexes', f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
    for (const f of idx) {
      let o; try { o = JSON.parse(fs.readFileSync(f, 'utf8')).objects; } catch { continue; }
      for (const k of Object.keys(o)) {
        const m = /^minecraft\/sounds\/music\/(?:menu|game)\/([\w-]+)\.ogg$/.exec(k); if (!m) continue;
        const h = o[k].hash, file = path.join(dir, 'objects', h.slice(0, 2), h), s = fs.statSync(file, { throwIfNoEntry: false }); if (!s || s.size !== o[k].size) continue;
        const n = C418[m[1]] || m[1].split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        if (!out.has(n)) out.set(n, { key: m[1], name: n + (C418[m[1]] ? ' · C418' : ''), url: require('url').pathToFileURL(file).href });
      }
      if (out.size) break;
    }
  } catch {}
  return [...out.values()];
});
ipcMain.handle('musicAdd', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Musik auswählen', filters: [{ name: 'Audio', extensions: ['mp3', 'ogg', 'wav', 'flac', 'm4a', 'opus', 'aac'] }], properties: ['openFile', 'multiSelections'] });
  if (r.canceled) return { added: 0 };
  fs.mkdirSync(musicDir, { recursive: true }); let n = 0;
  for (const f of r.filePaths) try { let d = path.join(musicDir, path.basename(f)); for (let i = 1; fs.existsSync(d); i++) d = path.join(musicDir, path.basename(f).replace(/(\.[^.]+)$/, ` (${i})$1`)); fs.copyFileSync(f, d); n++; } catch {}
  return { added: n };
});
ipcMain.handle('musicRemove', (_e, f) => { try { fs.rmSync(path.join(musicDir, path.basename(String(f))), { force: true }); } catch {} });

// ---- Cloudy Creamkeys: Tastatur- & Mausklänge (Launcher + Minecraft) ----
const sndRoot = path.join(app.getPath('userData'), 'sounds'), sndPacks = path.join(sndRoot, 'packs'), sndSet = path.join(sndRoot, 'settings.json'), sndActive = path.join(sndRoot, 'active.json');
const SND_DEF = { enabled: true, ingame: true, launcher: true, kbOn: true, msOn: true, kb: 'nkcream', ms: 'wooden', kbVol: 0.8, msVol: 0.8 };
const sndRead = () => { try { return { ...SND_DEF, ...JSON.parse(fs.readFileSync(sndSet, 'utf8')) }; } catch { return { ...SND_DEF }; } };
function sndPrepare() { // mitgelieferte Packs aus der App in den Benutzerordner kopieren (Java kann nicht in app.asar lesen)
  try {
    const src = path.join(__dirname, 'assets', 'sounds'), mark = path.join(sndPacks, '.v'), v = app.getVersion();
    if (fs.existsSync(mark) && fs.readFileSync(mark, 'utf8') === v && fs.existsSync(path.join(sndPacks, 'wooden', 'pack.json'))) return;
    fs.mkdirSync(sndPacks, { recursive: true });
    for (const d of fs.readdirSync(src)) { const t = path.join(sndPacks, d); fs.mkdirSync(t, { recursive: true }); for (const f of fs.readdirSync(path.join(src, d))) fs.writeFileSync(path.join(t, f), fs.readFileSync(path.join(src, d, f))); }
    fs.writeFileSync(mark, v);
  } catch (e) { console.log('sndPrepare', e.message); }
}
const customDir = k => path.join(sndRoot, 'custom-' + k);
const customFile = k => { try { const f = fs.readdirSync(customDir(k)).find(n => /\.(wav|mp3|ogg|m4a|flac|opus|aac)$/i.test(n)); return f ? path.join(customDir(k), f) : null; } catch { return null; } };
function sndPack(id, kind) { // -> {id,name,dir,files,default}
  if (id === 'custom') { const f = customFile(kind); return f ? { id, name: 'Eigener Sound', dir: path.dirname(f), files: {}, default: path.basename(f), wav: /\.wav$/i.test(f) } : null; }
  try { const dir = path.join(sndPacks, String(id).replace(/[^\w-]/g, '')), j = JSON.parse(fs.readFileSync(path.join(dir, 'pack.json'), 'utf8')); return { ...j, dir, wav: true }; } catch { return null; }
}
function sndWriteActive() {
  const s = sndRead(); sndPrepare();
  const mk = (id, kind) => { const p = sndPack(id, kind); return p && p.wav ? { dir: p.dir, files: p.files || {}, default: p.default } : null; };
  fs.mkdirSync(sndRoot, { recursive: true });
  fs.writeFileSync(sndActive, JSON.stringify({ enabled: !!(s.enabled && s.ingame), kbVol: s.kbVol, msVol: s.msVol, kb: s.kbOn && s.kb && s.kb !== 'off' ? mk(s.kb, 'keyboard') : null, ms: s.msOn && s.ms && s.ms !== 'off' ? mk(s.ms, 'mouse') : null }));
  return s;
}
/* Klänge der Oberfläche: feste Auswahl aus den Spieldateien, die Minecraft auf diesem PC schon geladen hat (wird nur gelesen) */
const UI_SOUNDS = { flap: ['mob/phantom/flap1', 'mob/phantom/flap2', 'mob/phantom/flap3', 'mob/phantom/flap5'], burst: ['mob/breeze/wind_burst1', 'mob/breeze/wind_burst2'], jump: ['mob/breeze/jump1', 'mob/breeze/jump2'], swoop: ['mob/phantom/swoop1'], rocket: ['fireworks/launch1'], elytra: ['item/elytra/elytra_loop'], portal: ['portal/trigger'], travel: ['portal/travel'], rain: ['ambient/weather/rain1'], thunder: ['ambient/weather/thunder1', 'ambient/weather/thunder2', 'ambient/weather/thunder3'], done: ['random/levelup'], error: ['block/beacon/deactivate'] };
ipcMain.handle('uiSounds', () => {
  const dir = path.join(root, 'assets'), out = {}; out.key = ['a', 'd', 'f', 'g', 'h', 'j', 'k'].map(n => 'data:audio/wav;base64,' + fs.readFileSync(path.join(__dirname, 'assets', 'sounds', 'nkcream', n + '.wav')).toString('base64'));
  try {
    const idx = fs.readdirSync(path.join(dir, 'indexes')).filter(f => f.endsWith('.json')).map(f => path.join(dir, 'indexes', f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
    for (const f of idx) {
      const o = JSON.parse(fs.readFileSync(f, 'utf8')).objects;
      for (const k in UI_SOUNDS) if (!out[k]) { const l = UI_SOUNDS[k].map(n => { try { const h = o['minecraft/sounds/' + n + '.ogg'].hash; return 'data:audio/ogg;base64,' + fs.readFileSync(path.join(dir, 'objects', h.slice(0, 2), h)).toString('base64'); } catch { return null; } }).filter(Boolean); if (l.length) out[k] = l; }
      if (Object.keys(UI_SOUNDS).every(k => out[k])) break;
    }
  } catch {}
  return out; // Minecraft noch nicht installiert: leer, dann klingen nur die Knöpfe
});
ipcMain.handle('soundsGet', () => {
  sndPrepare(); const s = sndRead(), packs = [], U = p => require('url').pathToFileURL(p).href + '/';
  try { for (const d of fs.readdirSync(sndPacks)) { const p = sndPack(d); if (p) packs.push({ id: p.id || d, name: p.name, kind: p.kind, author: p.author || '', base: U(p.dir), files: p.files, default: p.default }); } } catch {}
  const cust = {};
  for (const k of ['keyboard', 'mouse']) { const f = customFile(k); cust[k] = f ? { name: path.basename(f), base: U(path.dirname(f)), default: path.basename(f), wav: /\.wav$/i.test(f) } : null; }
  return { settings: s, packs, custom: cust };
});
ipcMain.handle('soundsSet', (_e, patch) => { const s = { ...sndRead() }; for (const k of Object.keys(SND_DEF)) if (patch && k in patch) s[k] = typeof SND_DEF[k] === 'number' ? Math.max(0, Math.min(1, +patch[k] || 0)) : typeof SND_DEF[k] === 'boolean' ? !!patch[k] : String(patch[k]).slice(0, 40); fs.mkdirSync(sndRoot, { recursive: true }); fs.writeFileSync(sndSet, JSON.stringify(s)); return s; });
ipcMain.handle('soundsCustom', async (_e, kind) => {
  kind = kind === 'mouse' ? 'mouse' : 'keyboard';
  const r = await dialog.showOpenDialog(win, { title: kind === 'mouse' ? 'Mausklick-Sound auswählen' : 'Tastatur-Sound auswählen', filters: [{ name: 'Audio', extensions: ['wav', 'mp3', 'ogg', 'm4a', 'flac', 'opus', 'aac'] }], properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return { ok: false };
  try { if (fs.statSync(r.filePaths[0]).size > 3 * 1024 * 1024) return { ok: false, error: 'Datei zu groß (max. 3 MB, am besten ein kurzer Klick-Sound).' }; fs.rmSync(customDir(kind), { recursive: true, force: true }); fs.mkdirSync(customDir(kind), { recursive: true }); const n = 'sound' + path.extname(r.filePaths[0]).toLowerCase(); fs.copyFileSync(r.filePaths[0], path.join(customDir(kind), n)); return { ok: true, wav: /\.wav$/i.test(n) }; } catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('soundsClearCustom', (_e, kind) => { try { fs.rmSync(customDir(kind === 'mouse' ? 'mouse' : 'keyboard'), { recursive: true, force: true }); } catch {} return { ok: true }; });

// ---- Cloudy-Konto (lokal, nur auf diesem Computer) ----
const authFile = path.join(app.getPath('userData'), 'cloudy-accounts.json'), sessFile = path.join(app.getPath('userData'), 'cloudy-session.json');
const pwHash = (pw, salt) => crypto.scryptSync(String(pw), salt, 64);
const sha = t => crypto.createHash('sha256').update(t).digest();
const wait = ms => new Promise(r => setTimeout(r, ms));
const saveAuth = a => { safeWrite(authFile, JSON.stringify(a)); try { ccNote(a); } catch {} };
// 549: CC-Verlauf, nur auf diesem PC. Jede Aenderung am Kontostand wird mit Grund notiert; gleiche Gruende innerhalb einer Stunde zusammengefasst.
const ccFile = path.join(app.getPath('userData'), 'cloudy-cc.json'); let ccWhy = null, ccLog = null;
function ccNote(a) {
  const k = currentUser && currentUser.toLowerCase(), u = k && a.users[k]; if (!u || u.admin || u.infCoins || !Number.isFinite(u.coins)) return;
  if (!ccLog) { try { ccLog = JSON.parse(fs.readFileSync(ccFile, 'utf8')); } catch { ccLog = {}; } if (!ccLog || typeof ccLog !== 'object') ccLog = {}; }
  const c = ccLog[k] ||= { last: u.coins, l: [] }, d = u.coins - c.last; if (!d) { if (!c.l.length) c.l.push({ t: Date.now(), d: 0, w: 'start', c: u.coins }); return; }
  const [w, x] = ccWhy || [d > 0 && mcProc ? 'play' : 'other'], e = c.l[0], now = Date.now(); c.last = u.coins;
  if (e && e.w === w && w !== 'buy' && now - e.t < 36e5 && Math.sign(e.d) === Math.sign(d)) { e.d += d; e.t = now; e.c = u.coins; } else c.l.unshift({ t: now, d, w, ...(x ? { x } : {}), c: u.coins });
  c.l.splice(400); fs.writeFileSync(ccFile, JSON.stringify(ccLog));
}
const ccDo = (why, f) => { ccWhy = why; try { return f(); } finally { ccWhy = null; } };
const mkUser = (name, pass, extra) => { const salt = crypto.randomBytes(16).toString('hex'); return Object.assign({ name, salt, hash: pwHash(pass, salt).toString('hex'), created: Date.now(), token: null }, extra); };
// Admin-Passwort: adminonlyacc. Tester-Konto: Tester / 12345 (Passwort muss beim ersten Login geändert werden).
const readAuth = () => {
  let a; try { a = JSON.parse(fs.readFileSync(authFile, 'utf8')); } catch {}
  if (!a || !a.users) a = { users: {} };
  if (!a.users.admin) { a.users.admin = mkUser('admin', 'adminonlyacc', { admin: true }); saveAuth(a); }
  else if (!a.users.admin.admin) { a.users.admin.admin = true; saveAuth(a); }
  if (!(a.mig >= 1)) { // einmalig (0.8.6): Admin-Passwort = adminonlyacc; Tester-Konto Tester / 12345 (Passwortwechsel Pflicht, nur unendlich Coins)
    Object.assign(a.users.admin, mkUser('admin', 'adminonlyacc'), { admin: true, mustChange: false });
    if (!a.users.tester) a.users.tester = mkUser('Tester', '12345', { mustChange: true, coins: 100 });
    a.mig = 1; saveAuth(a);
  }
  if (a.mig < 2) { const t = a.users.tester; if (t && t.infCoins) { t.infCoins = false; if (!Number.isFinite(t.coins)) t.coins = 100; } a.mig = 2; saveAuth(a); } // 0.9.11: Tester hat keine unendlichen Coins mehr
  return a;
};
let currentUser = null, pendingKey = null, pendingRemember = true;
let offlineMode = false; // Offline-Modus: ohne Cloudy-Konto spielen, mit Einschraenkungen (kein Server, keine Cosmetics/Cheats/Sync)
const curRec = () => { const a = readAuth(); return currentUser ? a.users[currentUser.toLowerCase()] : null; };
function openSession(key, remember) {
  const a = readAuth(), u = a.users[key];
  currentUser = u.name; pendingKey = null;
  if (!remember) { fs.rmSync(sessFile, { force: true }); u.token = null; saveAuth(a); return; }
  const token = crypto.randomBytes(32).toString('hex');
  u.token = sha(token).toString('hex'); saveAuth(a);
  fs.writeFileSync(sessFile, JSON.stringify({ key, token }));
}
const info = u => ({ user: u.name, admin: !!u.admin });

// ---- Konto-Server (optional): Konten liegen zentral auf deinem Server (cloudy-server), der Admin sieht alle Tester ----
const accSrvFile = path.join(app.getPath('userData'), 'cloudy-server.json');
const OLD_SRV = 'https://account1234444.framebound.win'; // frueherer Haupt-Server, jetzt Backup
const normU = u => String(u || '').trim().replace(/\/+$/, '');
const srvCfg = () => { let u = ''; try { u = normU(JSON.parse(fs.readFileSync(accSrvFile, 'utf8')).url); } catch {} if (u === OLD_SRV) u = ''; if (!u) u = normU(APP_CFG.accountServer || 'https://cloudyclient.com'); return /^https?:\/\//i.test(u) ? { url: u } : null; }; // 1. in den Einstellungen gesetzt (der alte Server zaehlt nicht mehr), 2. config/app.json -> accountServer
let srvTok = null, srvPendTok = null;
// Backup-Server: faellt der Haupt-Server aus (Verbindung, Timeout oder 5xx vom Proxy), wird derselbe Aufruf am Backup-Server versucht. Die Adresse kommt vom Haupt-Server (/health) und wird zwischengespeichert, damit auch Freunde ohne Einstellung profitieren.
const backupFile = path.join(app.getPath('userData'), 'cloudy-backup.json');
const backupDefault = () => { const u = normU(APP_CFG.backupServer || OLD_SRV); return /^https?:\/\//i.test(u) ? u : ''; }; // eingebauter Backup-Server, falls der Haupt-Server keinen nennt
const backupUrl = () => { try { const u = String(JSON.parse(fs.readFileSync(backupFile, 'utf8')).url || '').replace(/\/+$/, ''); return /^https?:\/\//i.test(u) ? u : backupDefault(); } catch { return backupDefault(); } };
let srvBackUntil = 0; // bis dahin zuerst der Backup-Server (damit nicht jeder Aufruf erst 6 s auf den toten Haupt-Server wartet)
async function srvTry(base, p, body, tok, ms) {
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body || {}), signal: ctl.signal });
    if (r.status === 502 || r.status === 503 || r.status === 504 || (r.status >= 520 && r.status <= 530)) throw new Error('gateway ' + r.status);
    const j = await r.json().catch(() => ({}));
    return { status: r.status, ...j };
  } finally { clearTimeout(to); }
}
async function srvCall(p, body, tok, ms) { // ms: laengeres Zeitlimit (z. B. E-Mail-Test)
  const c = srvCfg(); if (!c) throw new Error('kein Server');
  const b = backupUrl(); let r;
  if (!b || b === c.url) r = await srvTry(c.url, p, body, tok, ms || 10000);
  else {
    const order = Date.now() < srvBackUntil ? [b, c.url] : [c.url, b]; let err;
    for (const base of order) {
      try { r = await srvTry(base, p, body, tok, ms || (base === order[0] ? 6000 : 10000)); if (base === b) srvBackUntil = Date.now() + 60000; else if (srvBackUntil) srvBackUntil = 0; err = null; break; } catch (e) { err = e; if (base === c.url) srvBackUntil = Date.now() + 60000; }
    }
    if (err) throw err;
  }
  if (r.status === 401 && tok && tok === srvTok && Date.now() - srvExpAt > 8000) { srvExpAt = Date.now(); try { send('acctLocked', 'Sitzung abgelaufen (Server wurde neu gestartet) – bitte neu anmelden.'); } catch {} } // statt „Cloudy neu starten“: direkt neu anmelden
  return r;
}
async function backupSync() { // Backup-Adresse vom Haupt-Server holen (der Admin setzt sie dort einmal fuer alle)
  try { const c = srvCfg(); if (!c) return; const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 6000); const r = await fetch(c.url + '/health', { signal: ctl.signal }).finally(() => clearTimeout(to)); const j = await r.json(); if (!j || !j.ok || typeof j.backup !== 'string') return;
    const u = /^https?:\/\//i.test(j.backup) ? j.backup.replace(/\/+$/, '') : ''; if (u !== backupUrl()) { if (u) fs.writeFileSync(backupFile, JSON.stringify({ url: u })); else fs.rmSync(backupFile, { force: true }); } } catch {}
}
app.whenReady().then(() => { setTimeout(backupSync, 4000); setInterval(backupSync, 600000); });
let srvExpAt = 0;
const SRV_DOWN = { ok: false, error: 'Der Konto-Server ist nicht erreichbar. Prüfe deine Internetverbindung oder die Server-Adresse in den Einstellungen.' };
function srvMirror(pu) { // lokale Kopie (für Shop, Cosmetics, Spielzeit) – Anmeldung und Rechte kommen vom Server
  const a = readAuth(), key = pu.name.toLowerCase();
  const u = a.users[key] || (a.users[key] = mkUser(pu.name, crypto.randomBytes(12).toString('hex'), { coins: 100 }));
  if (pu.names && typeof pu.names === 'object') { try { fs.writeFileSync(namesFile, JSON.stringify(pu.names)); } catch {} }
  if (pu.bundles && typeof pu.bundles === 'object') { try { fs.writeFileSync(bundlesFile, JSON.stringify(pu.bundles)); } catch {} }
  if (pu.prices && typeof pu.prices === 'object') { try { fs.writeFileSync(pricesFile, JSON.stringify(pu.prices)); } catch {} }
  if (Array.isArray(pu.hidden)) setHidden(pu.hidden); u.name = pu.name; u.admin = !!pu.admin; u.infCoins = !pu.admin && pu.coins === null; u.mustChange = false; u.banned = false;
  if (pu.state && !pu.admin) { const s = pu.state; if (!u.infCoins && Number.isFinite(+s.coins)) u.coins = +s.coins; u.owned = [...new Set([...(Array.isArray(s.owned) ? s.owned : []), ...limList.filter(l => l.mine).map(l => l.id)])]; u.equip = s.equip && typeof s.equip === 'object' ? s.equip : {}; u.daily = s.daily || ''; }
  saveAuth(a); return key;
}
function srvOpen(key, tok, remember) {
  currentUser = readAuth().users[key].name; pendingKey = null; srvTok = tok;
  if (remember) fs.writeFileSync(sessFile, JSON.stringify({ key, srv: tok })); else fs.rmSync(sessFile, { force: true });
}
async function srvPull() { // Stand vom Server holen (Admin kann Coins vergeben haben, Käufe von anderen PCs)
  if (!srvCfg() || !srvTok) return;
  try { const r = await srvCall('/me', {}, srvTok); if (r.user) srvMirror(r.user); else if (r.status === 403 && r.error) { currentUser = null; srvTok = null; fs.rmSync(sessFile, { force: true }); send('acctLocked', r.error); } } catch {}
}
// ---- Cosmetics fuer andere Cloudy-Spieler sichtbar machen: Minecraft-Name + Auswahl zum Server, Auswahl der Mitspieler zurueck ins Spiel ----
const cosWant = path.join(app.getPath('userData'), 'cloudy-cos-want.json'), cosOth = path.join(app.getPath('userData'), 'cloudy-cos-others.json');
let cosMc = '', cosTimer = null, cosLast = '';
const cosLogFile = path.join(app.getPath('userData'), 'cloudy-cos.log');
function cosLog(m) { try { let t = ''; try { t = fs.readFileSync(cosLogFile, 'utf8'); } catch {} t = (t + new Date().toISOString().slice(11, 19) + ' ' + m + '\n').split('\n').slice(-80).join('\n'); fs.writeFileSync(cosLogFile, t); } catch {} }
function cosReg(u) { try { if (!cosMc || !srvCfg() || !srvTok || !u) return; const eq = {}; for (const c of ['cape', 'hat', 'wings', 'pet', 'trail', 'winfx', 'foot']) if (u.equip && u.equip[c]) eq[c] = u.equip[c]; const dy = {}; { const all = dyeOf(u); for (const id of Object.values(eq)) if (all[id]) dy[id] = all[id]; } const k = cosMc + JSON.stringify(eq) + JSON.stringify(dy); if (k === cosLast) return; cosLast = k; srvCall('/cos/reg', { mc: cosMc, equip: eq, dye: dy, pt: Math.round((play.ms || 0) / 60000) }, srvTok).then(r => { cosLog('reg ' + cosMc + ' ' + JSON.stringify(eq) + ' -> ' + (r && (r.status || '') + ' ' + (r.ok === true ? 'ok' : (r.error || 'fehlgeschlagen')))); if (!r || r.ok !== true) cosLast = ''; }).catch(e => { cosLog('reg Fehler: ' + (e && e.message)); cosLast = ''; }); } catch {} }
// ---- Brücke Spiel <-> Konto-Server: Party-Chat, Wolken-Post, Profilkarte, Freund hinzufügen (Mod schreibt Aufträge in coswant, Antworten kommen über cosoth) ----
const socCfg = () => { const c = cfgPatch({}); return { song: c.socSong === true, bridge: c.socBridge !== false }; };
ipcMain.handle('socCfg', (_e, v) => { if (v && typeof v === 'object') { const p = {}; if (typeof v.song === 'boolean') p.socSong = v.song; if (typeof v.bridge === 'boolean') p.socBridge = v.bridge; cfgPatch(p); } return socCfg(); });
const brg = { done: new Map(), tick: 0, after: 0, party: null, msgs: [], posts: [] };
function brgReset() { brg.done.clear(); brg.tick = 0; brg.after = 0; brg.party = null; brg.msgs = []; brg.posts = []; }
async function cosBridge(w) {
  const fr = (p, b) => srvCall('/fr/' + p, b || {}, srvTok).catch(() => ({ status: 0, error: 'Konto-Server nicht erreichbar.' }));
  const now = Date.now(), rpc = Array.isArray(w.rpc) ? w.rpc.slice(-8) : [];
  for (const q of rpc) {
    const id = String(q && q.id || ''); if (!/^[a-z0-9]{4,20}$/i.test(id) || brg.done.has(id)) continue;
    const a = q.a && typeof q.a === 'object' ? q.a : {}, nm = String(a.name || '').slice(0, 32), tx = String(a.text || '').slice(0, 300); let r;
    if (q.op === 'profile') r = await fr('profile', { name: nm });
    else if (q.op === 'friendAdd') r = await fr('friend/add', { name: nm });
    else if (q.op === 'partyMsg') r = await fr('party/msg', { text: tx });
    else if (q.op === 'partyInvite') r = await fr('party/invite', { name: nm });
    else if (q.op === 'partyLeave') r = await fr('party/leave', {});
    else if (q.op === 'post') r = await fr('post', { to: nm, text: tx });
    else r = { status: 400, error: 'Unbekannt.' };
    const { status, ...d } = r || {}; brg.done.set(id, { t: now, ok: status === 200, ...d });
    if (q.op === 'partyMsg' || q.op === 'partyInvite' || q.op === 'partyLeave') brg.tick = 0; // gleich neu laden
  }
  for (const q of Array.isArray(w.jr) ? w.jr.slice(-6) : []) { const k = String(q && q.k || ''), key = k + ':' + (+q.t || 0); if (!JR[k] || jrSeen.has(key)) continue; jrSeen.add(key); tlAdd({ k: 'jr-' + k, once: JR[k][2], text: JR[k][0], en: JR[k][1] }); }
  for (const [k, v] of brg.done) if (now - v.t > 60000) brg.done.delete(k);
  if (brg.tick++ % 3 === 0) { // alle ~7,5 s: Party + Wolken-Post
    const ps = await fr('party/state', { after: brg.after });
    if (ps.status === 200) { const pa = ps.party; if (!pa) { brg.party = null; brg.msgs = []; brg.after = 0; } else { brg.party = { leader: pa.leader, members: pa.members.map(m => m.name) }; for (const m of pa.msgs || []) { brg.msgs.push({ id: m.id, from: m.from, text: m.text }); brg.after = Math.max(brg.after, m.id); } brg.msgs = brg.msgs.slice(-15); } }
    const pi = await fr('post/inbox', { take: 1 }); if (pi.status === 200) for (const x of pi.posts || []) brg.posts.push({ id: x.id, from: x.from, text: x.text, t: now });
    brg.posts = brg.posts.filter(x => now - x.t < 120000).slice(-10);
  }
  const rp = {}; for (const [k, v] of brg.done) rp[k] = v;
  return { rpc: rp, party: brg.party, pmsgs: brg.msgs, posts: brg.posts };
}
function cosNetStart(mcName) {
  try {
    cosNetStop(); brgReset(); cosMc = /^\w{3,16}$/.test(String(mcName || '')) ? String(mcName) : ''; if (!cosMc || !srvCfg() || !srvTok) { cosLog('nicht aktiv: ' + (!cosMc ? 'Spielername ungueltig' : !srvCfg() ? 'kein Konto-Server' : 'nicht beim Konto-Server angemeldet')); return; }
    try { fs.rmSync(cosWant, { force: true }); fs.rmSync(cosOth, { force: true }); } catch {}
    cosLog('Spiel gestartet als ' + cosMc + ' (Konto ' + currentUser + ')');
    const a = readAuth(), u = currentUser && a.users[currentUser.toLowerCase()]; cosReg(u);
    let busy = false, cosPrev = -1;
    cosTimer = setInterval(async () => {
      if (busy) return; busy = true;
      try {
        const w = JSON.parse(fs.readFileSync(cosWant, 'utf8')), names = (w.names || []).filter(n => typeof n === 'string' && /^\w{3,16}$/.test(n)).slice(0, 80);
        const em = w.em && /^emote-[a-z0-9]+$/.test(String(w.em.id)) && Date.now() - (+w.em.t || 0) < 15000 ? { id: String(w.em.id), age: Math.max(0, Date.now() - (+w.em.t || 0)) } : null; // eigenes Emote fuer die Mitspieler
        const sc = socCfg(), ly = lyricsLast, song = sc.song && ly && ly.playing && ly.title && Date.now() - (ly.ts || 0) < 30000 ? { t: String(ly.title).slice(0, 60), a: String(ly.artist || '').slice(0, 40) } : null; // Song-Bubble: nur wenn selbst eingeschaltet
        const pe = w.pe && /^[a-z0-9_]{1,24}$/.test(String(w.pe.id)) && Date.now() - (+w.pe.t || 0) < 15000 ? { id: String(w.pe.id), age: Math.max(0, Date.now() - (+w.pe.t || 0)) } : null; // Pet-Emote (z. B. Hund bellt)
        const r = names.length || song ? await srvCall('/cos/get', { names, em, song, pe }, srvTok) : { ok: true, players: {} };
        const br = sc.bridge ? await cosBridge(w) : {};
        if (r && r.ok === true) { const nn = Object.keys(r.players || {}).length; if (nn !== cosPrev) { cosPrev = nn; cosLog('get ' + names.length + ' Namen -> ' + nn + ' mit Cosmetics'); } const tmp = cosOth + '.tmp'; fs.writeFileSync(tmp, JSON.stringify({ ts: Date.now(), players: r.players || {}, ...br })); fs.renameSync(tmp, cosOth); }
      } catch (e) { if (!/ENOENT/.test(String(e && e.message))) cosLog('get Fehler: ' + (e && e.message)); } finally { busy = false; }
    }, 2500); // kurz, damit Emotes bei den Mitspielern fast gleichzeitig laufen
  } catch {}
}
function cosNetStop() { if (cosTimer) clearInterval(cosTimer); cosTimer = null; cosMc = ''; cosLast = ''; }
function srvPush(u) { // Shop-Stand zum Server schicken (im Hintergrund)
  cosReg(u);
  if (!srvCfg() || !srvTok || !u || u.admin) return Promise.resolve();
  return srvCall('/state', { coins: u.infCoins ? undefined : u.coins, owned: u.owned || [], equip: u.equip || {}, daily: u.daily || '' }, srvTok).catch(() => {});
}
async function srvAuth(path_, { user, pass, remember }) {
  let r; try { r = await srvCall(path_, { user: String(user || '').trim(), pass: String(pass || ''), grant: cfgPatch({}).gateTok || '' }); } catch { return SRV_DOWN; }
  if (!r.token) return { ok: false, error: r.error || 'Anmeldung fehlgeschlagen.' };
  if (r.user.mustChange) { currentUser = null; pendingKey = r.user.name.toLowerCase(); srvPendTok = r.token; pendingRemember = !!remember; return { ok: true, user: r.user.name, mustChange: true }; }
  const key = srvMirror(r.user); srvOpen(key, r.token, !!remember);
  return { ok: true, user: r.user.name, admin: !!r.user.admin, first: path_ === '/register' };
}
async function accSrvState() {
  try {
    const s = JSON.parse(fs.readFileSync(sessFile, 'utf8')); if (!s.srv) return { fresh: false, user: null };
    let r = null, netErr = false;
    try { r = await srvCall('/me', {}, s.srv); } catch { netErr = true; }
    if (netErr || (r && r.status >= 500)) { // Server gerade nicht erreichbar (Neustart, Netzproblem): angemeldet bleiben, nicht auf den Anmeldebildschirm werfen. Der Wartungshinweis zeigt, falls der Server laenger fehlt.
      const u = s.key && readAuth().users[s.key]; if (u) { currentUser = u.name; srvTok = s.srv; return { fresh: false, user: u.name, admin: !!u.admin, offline: true }; }
      currentUser = null; return { fresh: false, user: null };
    }
    if (!r || !r.user) { // nur bei eindeutiger Ablehnung abmelden (Token ungueltig / Konto gesperrt); alles andere (seltsame Antwort, Proxy, 404) = angemeldet bleiben
      if (r && (r.status === 401 || r.status === 403)) return { fresh: false, user: null };
      const u = s.key && readAuth().users[s.key]; if (u) { currentUser = u.name; srvTok = s.srv; return { fresh: false, user: u.name, admin: !!u.admin, offline: true }; }
      return { fresh: false, user: null };
    }
    const key = srvMirror(r.user); currentUser = r.user.name; srvTok = s.srv; return { fresh: false, user: r.user.name, admin: !!r.user.admin };
  } catch { currentUser = null; return { fresh: false, user: null }; }
}
ipcMain.handle('authForgot', async (_e, user) => { // Passwort vergessen: Nachricht an den Owner im Chat (Freunde), der Owner setzt das Konto zurueck
  user = String(user || '').trim(); if (!/^[A-Za-z0-9_]{3,16}$/.test(user)) return { ok: false, error: 'Gib oben deinen Benutzernamen ein.' };
  const r = await srvCall('/forgot', { user }).catch(() => null); if (!r) return { ...SRV_DOWN, ok: false };
  return r.status === 429 ? { ok: false, error: r.error || 'Zu viele Versuche, warte kurz.' } : { ok: true };
});
ipcMain.handle('srvGet', () => { const c = srvCfg(); return c ? c.url : ''; });
ipcMain.handle('srvBackupGet', () => backupUrl());
ipcMain.handle('srvBackupSet', async (_e, url) => {
  if (!adminOnly()) return { ok: false, error: 'Nur der Admin kann den Backup-Server ändern.' };
  if (!srvCfg() || !srvTok) return { ok: false, error: 'Zuerst mit dem Haupt-Server verbinden und anmelden.' };
  url = String(url || '').trim().replace(/\/+$/, '');
  if (url) {
    if (!/^https?:\/\//i.test(url)) return { ok: false, error: 'Die Adresse muss mit http:// oder https:// beginnen.' };
    try { const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 8000); const r = await fetch(url + '/health', { signal: ctl.signal }).finally(() => clearTimeout(to)); const j = await r.json(); if (!j.ok) throw 0; } catch { return { ok: false, error: 'Dort antwortet kein Cloudy-Server.' }; }
  }
  const r = await srvCall('/admin/backup', { url }, srvTok).catch(() => null);
  if (!r || !r.ok) return { ok: false, error: 'Der Haupt-Server hat das nicht gespeichert (Server aktuell? Neue app.js/server.js einspielen).' };
  if (url) fs.writeFileSync(backupFile, JSON.stringify({ url })); else fs.rmSync(backupFile, { force: true });
  srvBackUntil = 0; return { ok: true, off: !url };
});
ipcMain.handle('srvSet', async (_e, url) => {
  if (!adminOnly()) return { ok: false, error: 'Nur der Admin kann den Konto-Server ändern.' };
  url = String(url || '').trim().replace(/\/+$/, '');
  if (!url) { fs.rmSync(accSrvFile, { force: true }); currentUser = null; srvTok = null; fs.rmSync(sessFile, { force: true }); return { ok: true, off: true }; }
  if (!/^https?:\/\//i.test(url)) return { ok: false, error: 'Die Adresse muss mit http:// oder https:// beginnen.' };
  try { const r = await fetch(url + '/health'); const j = await r.json(); if (!j.ok) throw 0; } catch { return { ok: false, error: 'Dort antwortet kein Cloudy-Server.' }; }
  fs.writeFileSync(accSrvFile, JSON.stringify({ url })); try { fs.rmSync(backupFile, { force: true }); } catch {} setTimeout(backupSync, 500); currentUser = null; srvTok = null; fs.rmSync(sessFile, { force: true }); return { ok: true };
});
ipcMain.handle('authState', () => {
  if (srvCfg()) return accSrvState();
  const a = readAuth(), fresh = !!(a.users.tester && a.users.tester.mustChange);
  try {
    const s = JSON.parse(fs.readFileSync(sessFile, 'utf8')), u = a.users[s.key];
    if (u && lockMsgL(u)) { currentUser = null; return { fresh, user: null, banned: true }; }
    if (u && !u.mustChange && u.token && crypto.timingSafeEqual(Buffer.from(u.token, 'hex'), sha(s.token))) { currentUser = u.name; return { fresh, ...info(u) }; }
  } catch {}
  currentUser = null; return { fresh, user: null };
});
ipcMain.handle('authRegister', async (_e, { user, pass, remember }) => {
  if (srvCfg()) return srvAuth('/register', { user, pass, remember });
  user = String(user || '').trim(); pass = String(pass || '');
  if (!/^[A-Za-z0-9_]{3,16}$/.test(user)) return { ok: false, error: 'Benutzername: 3–16 Zeichen, nur Buchstaben, Zahlen und _.' };
  if (pass.length < 6) return { ok: false, error: 'Das Passwort braucht mindestens 6 Zeichen.' };
  const a = readAuth(), key = user.toLowerCase();
  if (a.users[key]) return { ok: false, error: 'Diesen Benutzernamen gibt es schon.' };
  a.users[key] = mkUser(user, pass, { coins: 100 }); saveAuth(a);
  openSession(key, !!remember);
  return { ok: true, user, first: true };
});
ipcMain.handle('authLogin', async (_e, { user, pass, remember }) => {
  if (srvCfg()) return srvAuth('/login', { user, pass, remember });
  const a = readAuth(), key = String(user || '').trim().toLowerCase(), u = a.users[key];
  const ok = u && crypto.timingSafeEqual(Buffer.from(u.hash, 'hex'), pwHash(pass, u.salt));
  if (!ok) { await wait(600); return { ok: false, error: 'Benutzername oder Passwort stimmt nicht.' }; }
  if (lockMsgL(u)) { await wait(300); return { ok: false, error: lockMsgL(u) }; }
  if (u.mustChange) { currentUser = null; pendingKey = key; pendingRemember = !!remember; return { ok: true, user: u.name, mustChange: true }; }
  openSession(key, !!remember);
  return { ok: true, ...info(u) };
});
// Pflicht-Passwortwechsel nach der Anmeldung mit einem vorläufigen Passwort
ipcMain.handle('authChangePass', async (_e, { pass }) => {
  pass = String(pass || '');
  if (srvCfg()) {
    if (!pendingKey || !srvPendTok) return { ok: false, error: 'Bitte zuerst anmelden.' };
    if (pass.length < 6 || pass === '12345') return { ok: false, error: 'Wähle ein neues Passwort, das nicht 12345 ist.' };
    let r; try { r = await srvCall('/password', { pass }, srvPendTok); } catch { return SRV_DOWN; }
    if (!r.ok) return { ok: false, error: r.error || 'Passwort konnte nicht geändert werden.' };
    const m = await srvCall('/me', {}, srvPendTok); if (!m.user) return { ok: false, error: 'Anmeldung fehlgeschlagen.' };
    const key = srvMirror(m.user); srvOpen(key, srvPendTok, pendingRemember); srvPendTok = null; return { ok: true, user: m.user.name, admin: !!m.user.admin };
  }
  if (!pendingKey) return { ok: false, error: 'Bitte zuerst anmelden.' };
  if (pass.length < 6 || pass === '12345') return { ok: false, error: 'Wähle ein neues Passwort, das nicht 12345 ist.' };
  const a = readAuth(), u = a.users[pendingKey]; if (!u) return { ok: false, error: 'Konto nicht gefunden.' };
  Object.assign(u, mkUser(u.name, pass), { admin: u.admin, created: u.created, mustChange: false });
  saveAuth(a); openSession(pendingKey, pendingRemember);
  return { ok: true, ...info(u) };
});
// ---- Quests & Cloudy Stars: Fortschritt und Belohnungen gehören dem Konto-Server; der Launcher meldet nur Ereignisse ----
const qOnline = () => !!(srvCfg() && srvTok && currentUser);
const qSend = (p, body) => { try { if (qOnline()) srvCall(p, body || {}, srvTok).catch(() => {}); } catch {} };
// Quest-Zähler aus Minecraft: der Fabric-Client schreibt die Zuwächse (Bloecke, Mobs, Strecke, Items, Fische) in eine Datei; hier werden sie an den Server weitergegeben
const qstatFile = path.join(app.getPath('userData'), 'quest-stats.json'); let qsLast = { sid: '', d: {} }, qsMp = false, qsBusy = false;
const QKEYS = ['logs', 'stone', 'iron', 'diamond', 'zombie', 'skeleton', 'walk', 'craft', 'fish'];
async function qMcTick() {
  if (qsBusy || !mcProc || !qOnline()) return;
  let j; try { j = JSON.parse(fs.readFileSync(qstatFile, 'utf8')); } catch { return; }
  if (!j || typeof j.d !== 'object' || Date.now() - (+j.t || 0) > 120000) return; // nur frische Werte
  qsMp = !!j.mp; if (j.sid !== qsLast.sid) qsLast = { sid: String(j.sid || ''), d: {} };
  const inc = {}, now = {}; let any = false;
  for (const k of QKEYS) { const n = Math.max(0, Math.floor(+j.d[k] || 0)), prev = qsLast.d[k] || 0; now[k] = Math.max(prev, n); if (n > prev) { inc[k] = n - prev; any = true; } }
  if (!any) return;
  qsBusy = true; try { const r = await srvCall('/quests/mc', { d: inc }, srvTok).catch(() => null); if (r && r.ok && !r.ignored) qsLast.d = now; } finally { qsBusy = false; } // erst nach Erfolg als gesendet merken
}
ipcMain.handle('questState', async () => { try {
  if (!currentUser) return { ok: false, error: 'Quests brauchen ein Cloudy-Konto. Melde dich an (im Offline-Modus gibt es keine Quests).' };
  if (!srvCfg()) return { ok: false, error: 'Quests gibt es nur mit dem Cloudy-Konto-Server.' };
  const r = await srvCall('/quests/state', {}, srvTok).catch(() => null); if (!r) return { ...SRV_DOWN, ok: false };
  if (!r.ok && !r.error) return { ok: false, error: r.status === 404 ? 'Dein Cloudy-Server kennt Quests noch nicht (Fehler 404). Der Server braucht das neue app.js und die neue quests.js und muss danach neu gestartet werden.' : 'Der Server hat unerwartet geantwortet (Fehler ' + (r.status || '?') + ').' };
  return r;
  } catch (e) { return { ok: false, error: 'Fehler beim Laden der Quests: ' + String((e && e.message) || e).slice(0, 160) }; }
});
ipcMain.handle('questClaim', async (_e, id) => {
  if (!qOnline()) return { ok: false, error: 'Nicht angemeldet.' };
  const r = await srvCall('/quests/claim', { id: String(id || '').slice(0, 20) }, srvTok).catch(() => null); if (!r) return { ...SRV_DOWN, ok: false };
  if (r.ok) { try { await srvPull(); const u = readAuth().users[currentUser.toLowerCase()]; if (u) send('coins', { gain: r.coins || 0, state: shopOf(u) }); } catch {} }
  return r;
});
const passErr = r => r.status === 404 ? 'Dein Cloudy-Server kennt den Cloudy Pass noch nicht (Fehler 404). Der Server braucht das neue app.js sowie pass.js und quests.js und muss danach neu gestartet werden.' : (r.error || 'Der Server hat unerwartet geantwortet (Fehler ' + (r.status || '?') + ').');
ipcMain.handle('passState', async () => {
  if (!currentUser) return { ok: false, error: 'Der Cloudy Pass braucht ein Cloudy-Konto. Melde dich an (im Offline-Modus gibt es ihn nicht).' };
  if (!srvCfg()) return { ok: false, error: 'Der Cloudy Pass braucht den Cloudy-Konto-Server.' };
  const r = await srvCall('/pass/state', {}, srvTok).catch(() => null); if (!r) return { ...SRV_DOWN, ok: false };
  return r.ok ? r : { ok: false, error: passErr(r) };
});
ipcMain.handle('admStars', async (_e, o) => { if (!adminOnly() || !srvCfg()) return { ok: false, error: 'Nur für Admins.' }; const r = await srvCall('/admin/stars', { name: String((o && o.name) || ''), amount: Math.trunc(+(o && o.amount)) || 0, xp: Math.trunc(+(o && o.xp)) || 0 }, srvTok).catch(() => null); return r ? (r.ok ? r : { ok: false, error: r.status === 404 && !r.code ? 'Der Server kennt das noch nicht (neue app.js einspielen).' : (r.error || r.code === 'bad_amount' ? 'Menge muss zwischen -5000 und 5000 liegen (nicht 0).' : 'Fehlgeschlagen.') }) : { ...SRV_DOWN, ok: false }; });
ipcMain.handle('newsList', async () => { if (!srvCfg() || !srvTok) return { ok: false, error: 'Nicht angemeldet.' }; const r = await srvCall('/news', {}, srvTok).catch(() => null); return r && r.ok ? r : { ok: false, error: r && r.error ? r.error : 'Der Cloudy-Server ist nicht erreichbar.' }; });
ipcMain.handle('admNews', async (_e, o) => { if (!adminOnly() || !srvCfg()) return { ok: false, error: 'Nur für Admins.' }; o = o || {}; const p_ = { list: '/admin/news', save: '/admin/news/save', del: '/admin/news/delete' }[o.a]; if (!p_) return { ok: false, error: 'Unbekannt.' }; const r = await srvCall(p_, { id: o.id, title: o.title, body: o.body, aud: o.aud }, srvTok).catch(() => null); return r ? (r.ok ? r : { ok: false, error: r.error || (r.status === 404 ? 'Der Server kennt das noch nicht – bitte die neue Server-Version einspielen.' : 'Fehlgeschlagen.') }) : { ok: false, error: 'Server nicht erreichbar.' }; });
ipcMain.handle('admCq', async (_e, o) => { if (!adminOnly() || !srvCfg()) return { ok: false, error: 'Nur für Admins.' }; o = o || {}; const path_ = { list: '/admin/cquests', save: '/admin/cquests/save', del: '/admin/cquests/delete', prog: '/admin/cquests/progress' }[o.a]; if (!path_) return { ok: false, error: 'Unbekannt.' }; const r = await srvCall(path_, { quest: o.quest, id: o.id }, srvTok).catch(() => null); return r ? (r.ok ? r : { ok: false, error: r.error || (r.status === 404 ? 'Der Server kennt das noch nicht – bitte die neue Server-Version einspielen.' : 'Fehlgeschlagen.') }) : { ok: false, error: 'Server nicht erreichbar.' }; });
ipcMain.handle('admQuestReset', async (_e, o) => { if (!adminOnly() || !srvCfg()) return { ok: false, error: 'Nur für Admins.' }; const r = await srvCall('/admin/quests/reset', { name: String((o && o.name) || ''), all: !!(o && o.all), claimed: !!(o && o.claimed) }, srvTok).catch(() => null); return r ? (r.ok ? r : { ok: false, error: r.status === 404 && !r.error ? 'Der Server kennt das noch nicht (neue app.js einspielen).' : (r.error || 'Fehlgeschlagen.') }) : { ...SRV_DOWN, ok: false }; });
ipcMain.handle('plusRedeem', async (_e, code) => { if (!currentUser || !srvCfg()) return { ok: false, error: 'Dafür brauchst du ein Cloudy-Konto und den Konto-Server.' }; const r = await srvCall('/plus/redeem', { code: String(code || '').slice(0, 40) }, srvTok).catch(() => null); return r ? (r.ok ? r : { ok: false, error: r.error || (r.status === 404 ? 'Der Server kennt das noch nicht – bitte die neue Server-Version einspielen.' : 'Das hat nicht geklappt.') }) : { ...SRV_DOWN, ok: false }; });
ipcMain.handle('admPlusCodes', async (_e, o) => { if (!adminOnly() || !srvCfg()) return { ok: false, error: 'Nur für Admins.' }; o = o || {}; const p_ = { list: '/admin/pluscodes', create: '/admin/pluscodes/create', toggle: '/admin/pluscodes/toggle', del: '/admin/pluscodes/delete' }[o.a]; if (!p_) return { ok: false, error: 'Unbekannt.' }; const r = await srvCall(p_, { code: o.code, days: o.days, uses: o.uses, expDays: o.expDays, note: o.note }, srvTok).catch(() => null); return r ? (r.ok ? r : { ok: false, error: r.error || (r.status === 404 ? 'Der Server kennt das noch nicht – bitte die neue Server-Version einspielen.' : 'Fehlgeschlagen.') }) : { ok: false, error: 'Server nicht erreichbar.' }; });
ipcMain.handle('admPlus', async (_e, o) => { if (!adminOnly() || !srvCfg()) return { ok: false, error: 'Nur für Admins.' }; const r = await srvCall('/admin/plus', { name: String((o && o.name) || ''), days: Math.max(0, Math.trunc(+(o && o.days)) || 0) }, srvTok).catch(() => null); return r ? (r.ok ? r : { ok: false, error: r.error || (r.status === 404 ? 'Der Server kennt das noch nicht (neue app.js einspielen).' : 'Fehlgeschlagen.') }) : { ...SRV_DOWN, ok: false }; });
ipcMain.handle('plusBuy', async (_e, manage) => {
  if (!qOnline()) return { ok: false, error: 'Nicht angemeldet.' };
  const r = await srvCall(manage ? '/plus/portal' : '/plus/checkout', {}, srvTok).catch(() => null); if (!r) return { ...SRV_DOWN, ok: false };
  if (r.ok && /^https:\/\/(checkout|billing)\.stripe\.com\//.test(String(r.url || ''))) { shell.openExternal(r.url); return { ok: true }; } // nur echte Stripe-Seiten öffnen
  return { ok: false, error: r.status === 404 ? 'Dein Cloudy-Server kennt die Bezahlung noch nicht (neue app.js, stripe.js und pass.js einspielen).' : (r.error || 'Fehlgeschlagen.') };
});
const admSet = async (path, body, ms) => { if (!adminOnly() || !srvCfg()) return { ok: false, error: 'Nur für Admins.' }; const r = await srvCall(path, body || {}, srvTok, ms).catch(() => null); if (!r) return { ...SRV_DOWN, ok: false }; return r.ok ? r : { ok: false, error: r.status === 404 ? 'Der Server kennt das noch nicht (neue app.js und mail.js einspielen, neu starten).' : (r.error || 'Fehlgeschlagen.') }; };
ipcMain.handle('admSettingsGet', () => admSet('/admin/settings/get'));
ipcMain.handle('admSettingsSet', (_e, o) => admSet('/admin/settings/set', { mail: (o && o.mail) || {}, stripe: (o && o.stripe) || {}, clear: Array.isArray(o && o.clear) ? o.clear.slice(0, 5) : [] }));
ipcMain.handle('admMailTest', () => admSet('/admin/settings/testmail', {}, 35000));
ipcMain.handle('passClaim', async (_e, o) => {
  if (!qOnline()) return { ok: false, error: 'Nicht angemeldet.' };
  const r = await srvCall('/pass/claim', { level: Math.floor(+(o && o.level)) || 0, track: String((o && o.track) || '').slice(0, 10) }, srvTok).catch(() => null); if (!r) return { ...SRV_DOWN, ok: false };
  if (r.ok) { try { await srvPull(); const u = readAuth().users[currentUser.toLowerCase()]; if (u) send('coins', { gain: r.coins || 0, state: shopOf(u) }); } catch {} return r; }
  return { ok: false, code: r.code, error: r.code === 'need_plus' ? 'Die Premium-Reihe gibt es nur mit Cloudy+.' : r.code === 'locked' ? 'Dieses Level hast du noch nicht erreicht.' : r.code === 'claimed' ? 'Schon abgeholt.' : r.code === 'season_over' ? 'Die Season ist vorbei.' : passErr(r) };
});
ipcMain.handle('questEvent', (_e, o) => { const type = o && o.type === 'launch' ? 'launch' : 'use'; qSend('/quests/event', { type, what: String((o && o.what) || '').slice(0, 20) }); return true; });
ipcMain.handle('offlineEnter', () => { if (currentUser) return { ok: false, error: 'Du bist angemeldet.' }; if (cfgPatch({}).gateOk !== true) return { ok: false, error: 'Access code required.' }; offlineMode = true; return { ok: true }; });
ipcMain.handle('authLogout', () => { offlineMode = false; srvTok = null; currentUser = null; pendingKey = null; fs.rmSync(sessFile, { force: true }); });
ipcMain.handle('authReset', () => {
  if (srvCfg()) return; // „Passwort vergessen?“: setzt NUR das Tester-Konto auf Tester / 12345 zurück (muss danach neu gesetzt werden); Admin bleibt unberührt
  currentUser = null; pendingKey = null; fs.rmSync(sessFile, { force: true });
  const a = readAuth(), old = a.users.tester || {};
  a.users.tester = Object.assign(mkUser('Tester', '12345', { mustChange: true }), { coins: old.coins == null ? 100 : old.coins, owned: old.owned || [], equip: old.equip || {} }); saveAuth(a);
});
ipcMain.handle('authChangeOwn', async (_e, { old, pass }) => {
  if (srvCfg()) {
    if (!currentUser) return { ok: false, error: 'Bitte zuerst anmelden.' };
    pass = String(pass || ''); if (pass.length < 6 || pass === '12345') return { ok: false, error: 'Wähle ein neues Passwort (mindestens 6 Zeichen, nicht 12345).' };
    let c; try { c = await srvCall('/login', { user: currentUser, pass: old }); } catch { return SRV_DOWN; }
    if (!c.token) return { ok: false, error: c.status === 401 ? 'Das alte Passwort stimmt nicht.' : (c.error || 'Fehler.') };
    const r = await srvCall('/password', { pass }, srvTok || c.token); return r.ok ? { ok: true } : { ok: false, error: r.error || 'Fehler.' };
  }
  const a = readAuth(), u = currentUser && a.users[currentUser.toLowerCase()]; if (!u) return { ok: false, error: 'Bitte zuerst anmelden.' };
  if (!crypto.timingSafeEqual(Buffer.from(u.hash, 'hex'), pwHash(old, u.salt))) { await wait(600); return { ok: false, error: 'Das alte Passwort stimmt nicht.' }; }
  pass = String(pass || ''); if (pass.length < 6 || pass === '12345') return { ok: false, error: 'Wähle ein neues Passwort (mindestens 6 Zeichen, nicht 12345).' };
  Object.assign(u, mkUser(u.name, pass), { token: u.token }); saveAuth(a); return { ok: true };
});
ipcMain.handle('authDelete', async (_e, { pass }) => {
  if (srvCfg()) return { ok: false, error: 'Im Server-Modus löscht nur der Admin Konten.' };
  const a = readAuth(), u = currentUser && a.users[currentUser.toLowerCase()];
  if (!u) return { ok: false, error: 'Bitte zuerst anmelden.' };
  if (u.admin) return { ok: false, error: 'Das Admin-Konto kann nicht gelöscht werden.' };
  if (!crypto.timingSafeEqual(Buffer.from(u.hash, 'hex'), pwHash(pass, u.salt))) { await wait(600); return { ok: false, error: 'Das Passwort stimmt nicht.' }; }
  delete a.users[currentUser.toLowerCase()]; saveAuth(a);
  currentUser = null; pendingKey = null; fs.rmSync(sessFile, { force: true });
  return { ok: true };
});
// Admin: Konten ansehen, Passwort zurücksetzen (→ 12345, muss neu gesetzt werden), löschen
const lockMsgL = u => { if (!u || u.admin) return ''; if (u.paused) return 'Konto vorübergehend deaktiviert.'; if (u.banned && (!u.banUntil || u.banUntil > Date.now())) { const r = u.banReason ? ': ' + u.banReason : ''; if (!u.banUntil) return 'Konto dauerhaft gesperrt' + r; const m = Math.ceil((u.banUntil - Date.now()) / 60000); return 'Konto gesperrt für noch ' + (m >= 1440 ? Math.ceil(m / 1440) + ' Tag(e)' : m >= 60 ? Math.ceil(m / 60) + ' Std.' : m + ' Min.') + r; } return ''; };
const adminOnly = () => { const u = curRec(); return u && u.admin; };
ipcMain.handle('authList', async () => srvCfg() ? (adminOnly() ? (await srvCall('/admin/users', {}, srvTok).catch(() => ({}))).users?.map(u => u.name) || [] : []) : adminOnly() ? Object.values(readAuth().users).filter(u => !u.admin).map(u => u.name) : []);
ipcMain.handle('authListFull', async () => srvCfg() ? (adminOnly() ? ((await srvCall('/admin/users', {}, srvTok).catch(() => ({}))).users || []).map(u => ({ name: u.name, admin: !!u.admin, inf: !!u.inf, banned: !!u.banned, until: u.until || 0, paused: !!u.paused, items: u.items || [], reason: u.reason || '', coins: u.coins, owned: u.owned || 0, gate: u.gate || '', tags: u.tags || [] })) : []) : adminOnly() ? Object.values(readAuth().users).filter(u => !u.admin).map(u => ({ name: u.name, inf: !!u.infCoins, banned: !!u.banned && (!u.banUntil || u.banUntil > Date.now()), until: u.banUntil || 0, paused: !!u.paused, items: u.owned || [], reason: u.banReason || '', coins: u.infCoins ? '∞' : (u.coins == null ? 100 : u.coins), owned: (u.owned || []).length })) : []);
ipcMain.handle('authAdminBan', async (_e, { name, banned, reason, until }) => {
  until = +until > Date.now() ? Math.round(+until) : 0;
  if (srvCfg()) return adminOnly() && !!(await srvCall('/admin/ban', { name, banned, reason, until }, srvTok).catch(() => ({}))).ok;
  if (!adminOnly()) return false; const a = readAuth(), u = a.users[String(name).toLowerCase()]; if (!u || u.admin) return false;
  u.banned = !!banned; u.banUntil = banned ? until : 0; u.banReason = banned ? String(reason || '').slice(0, 80) : ''; if (banned) u.token = null; saveAuth(a); return true;
});
ipcMain.handle('authAdminInf', async (_e, { name, on }) => {
  if (srvCfg()) return adminOnly() && !!(await srvCall('/admin/inf', { name, on }, srvTok).catch(() => ({}))).ok;
  if (!adminOnly()) return false; const a = readAuth(), u = a.users[String(name).toLowerCase()]; if (!u || u.admin) return false;
  u.infCoins = !!on; if (!on && !Number.isFinite(u.coins)) u.coins = 100; saveAuth(a); return true;
});
// ---- Codes (Admin erstellt, Spieler lösen in den Einstellungen ein) und Items vergeben ----
const codeNorm = c => String(c || '').trim().toUpperCase();
const codeKey = (o, s) => { const u = codeNorm(s); if (Object.prototype.hasOwnProperty.call(o, u)) return u; const n = u.replace(/[^A-Z0-9]/g, ''); return n ? (Object.keys(o).find(k => k.replace(/[^A-Z0-9]/g, '') === n) || u) : u; }; // Bindestriche egal
ipcMain.handle('codeRedeem', async (_e, code) => {
  const a0 = readAuth(), me0 = currentUser && a0.users[currentUser.toLowerCase()];
  if (!me0) return { ok: false, error: 'Bitte zuerst bei Cloudy anmelden.' };
  code = codeNorm(code); if (!code) return { ok: false, error: 'Bitte einen Code eingeben.' };
  if (srvCfg()) {
    const r = await srvCall('/redeem', { code }, srvTok).catch(() => null); if (!r) return { ...SRV_DOWN, ok: false };
    if (!r.ok) return { ok: false, error: r.error || 'Code ungültig.' };
    await srvPull(); return { ok: true, coins: r.coins || 0, items: r.items || [], skipped: r.skipped || 0, state: shopWrite(() => ({}), true).state };
  }
  const a = readAuth(), me = a.users[currentUser.toLowerCase()], c = (a.codes || {})[codeKey(a.codes || {}, code)];
  if (me.admin) return { ok: false, error: 'Admins brauchen keine Codes.' };
  if (!c) { await wait(400); return { ok: false, error: 'Diesen Code gibt es nicht.' }; }
  c.used = c.used || [];
  if (c.used.includes(me.name.toLowerCase())) return { ok: false, error: 'Diesen Code hast du schon eingelöst.' };
  if (c.exp && c.exp < Date.now()) return { ok: false, error: 'Dieser Code ist abgelaufen.' };
  if (c.uses > 0 && c.used.length >= c.uses) return { ok: false, error: 'Dieser Code ist aufgebraucht.' };
  let coins = 0; if (c.coins > 0 && !me.infCoins) { me.coins = Math.min(1e9, (me.coins == null ? 100 : me.coins) + c.coins); coins = c.coins; }
  me.owned = me.owned || []; const items = (c.items || []).filter(i => !me.owned.includes(i)); me.owned.push(...items);
  c.used.push(me.name.toLowerCase()); saveAuth(a);
  return { ok: true, coins, items, skipped: (c.items || []).length - items.length, state: shopWrite(() => ({}), true).state };
});
ipcMain.handle('codeList', async () => {
  if (!adminOnly()) return [];
  if (srvCfg()) return ((await srvCall('/admin/codes', {}, srvTok).catch(() => ({}))).codes) || [];
  return Object.entries(readAuth().codes || {}).map(([code, c]) => ({ code, coins: c.coins || 0, items: c.items || [], uses: c.uses || 0, used: (c.used || []).length, exp: c.exp || 0 }));
});
ipcMain.handle('codeCreate', async (_e, o) => {
  if (!adminOnly()) return { ok: false, error: 'Nur für Admins.' };
  o = o || {};
  if (srvCfg()) { const r = await srvCall('/admin/codecreate', o, srvTok).catch(() => null); return r ? { ok: !!r.ok, code: r.code, error: r.error } : { ...SRV_DOWN, ok: false }; }
  let code = codeNorm(o.code).replace(/[^A-Z0-9-]/g, '').slice(0, 24); if (!code) code = (()=>{const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let s='';for(const b of crypto.randomBytes(12))s+=A[b%A.length];return s.replace(/(.{4})(?=.)/g,'$1-')})();
  const a = readAuth(); a.codes = a.codes || {}; if (a.codes[code]) return { ok: false, error: 'Diesen Code gibt es schon.' };
  const coins = Math.max(0, Math.min(1e6, Math.round(+o.coins || 0))), items = (Array.isArray(o.items) ? o.items : []).filter(x => typeof x === 'string').slice(0, 30);
  if (!coins && !items.length) return { ok: false, error: 'Der Code braucht Coins oder Items.' };
  const exp = Math.round(+o.exp || 0); if (exp && exp < Date.now()) return { ok: false, error: 'Das Ablaufdatum liegt in der Vergangenheit.' };
  a.codes[code] = { coins, items, uses: Math.max(0, Math.min(1e6, Math.round(+o.uses || 0))), used: [], exp: exp ? Math.min(exp, Date.now() + 3650 * 864e5) : 0 }; saveAuth(a); return { ok: true, code };
});
ipcMain.handle('codeDelete', async (_e, code) => {
  if (!adminOnly()) return false; code = codeNorm(code);
  if (srvCfg()) return !!(await srvCall('/admin/codedelete', { code }, srvTok).catch(() => ({}))).ok;
  const a = readAuth(); if (a.codes) delete a.codes[code]; saveAuth(a); return true;
});
ipcMain.handle('authAdminAddItem', async (_e, { name, id }) => {
  if (!CATALOG.some(c => c.id === id)) return false;
  if (srvCfg()) return adminOnly() && !!(await srvCall('/admin/additem', { name, id }, srvTok).catch(() => ({}))).ok;
  if (!adminOnly()) return false; const a = readAuth(), u = a.users[String(name).toLowerCase()]; if (!u || u.admin) return false;
  u.owned = u.owned || []; if (!u.owned.includes(id)) u.owned.push(id); saveAuth(a); return true;
});
ipcMain.handle('authAdminPause', async (_e, { name, paused }) => {
  if (srvCfg()) return adminOnly() && !!(await srvCall('/admin/pause', { name, paused }, srvTok).catch(() => ({}))).ok;
  if (!adminOnly()) return false; const a = readAuth(), u = a.users[String(name).toLowerCase()]; if (!u || u.admin) return false;
  u.paused = !!paused; if (paused) u.token = null; saveAuth(a); return true;
});
ipcMain.handle('authAdminRemoveItem', async (_e, { name, id, all }) => {
  if (srvCfg()) return adminOnly() && !!(await srvCall('/admin/removeitem', { name, id, all }, srvTok).catch(() => ({}))).ok;
  if (!adminOnly()) return false; const a = readAuth(), u = a.users[String(name).toLowerCase()]; if (!u || u.admin) return false;
  if (all) { u.owned = []; u.equip = {}; } else { u.owned = (u.owned || []).filter(x => x !== id); for (const k of Object.keys(u.equip || {})) if (u.equip[k] === id) delete u.equip[k]; }
  saveAuth(a); return true;
});
ipcMain.handle('authAdminCoins', async (_e, { name, amount }) => {
  if (srvCfg()) return adminOnly() && !!(await srvCall('/admin/coins', { name, amount }, srvTok).catch(() => ({}))).ok;
  if (!adminOnly()) return false; const a = readAuth(), u = a.users[String(name).toLowerCase()]; if (!u || u.admin) return false;
  u.coins = Math.max(0, Math.min(1e9, Math.round(+amount || 0))); saveAuth(a); return true;
});
ipcMain.handle('authAdminReset', async (_e, name) => {
  if (srvCfg()) return adminOnly() && !!(await srvCall('/admin/reset', { name }, srvTok).catch(() => ({}))).ok;
  if (!adminOnly()) return false; const a = readAuth(), k = String(name).toLowerCase(), u = a.users[k]; if (!u || u.admin) return false;
  Object.assign(u, mkUser(u.name, '12345'), { mustChange: true }); saveAuth(a); return true;
});
ipcMain.handle('authAdminDelete', async (_e, name) => {
  if (srvCfg()) return adminOnly() && !!(await srvCall('/admin/delete', { name }, srvTok).catch(() => ({}))).ok;
  if (!adminOnly()) return false; const a = readAuth(), k = String(name).toLowerCase(); if (!a.users[k] || a.users[k].admin) return false;
  delete a.users[k]; saveAuth(a); return true;
});

// ---- Cloudy Coins & Cosmetics-Shop (lokal) ----
const CATALOG = [
  { id: 'cape-cloud', cat: 'cape', name: 'Wolkenumhang', price: 500, gone: true }, { id: 'cape-aurora', cat: 'cape', name: 'Nordlicht-Umhang', price: 500, gone: true },
  { id: 'wings-angel', cat: 'wings', name: 'Engelsflügel', price: 800, gone: true }, { id: 'wings-neon', cat: 'wings', name: 'Neon-Schwingen', price: 800, gone: true },
  { id: 'shield-cloud', cat: 'shield', name: 'Wolkenschild', price: 200 }, { id: 'shield-sun', cat: 'shield', name: 'Sonnenschild', price: 200 },
  { id: 'hat-top', cat: 'hat', name: 'Zylinder', price: 250, gone: true }, { id: 'hat-wizard', cat: 'hat', name: 'Zauberhut', price: 250, gone: true },
  { id: 'cape-sunset', cat: 'cape', name: 'Sonnenuntergang-Umhang', price: 600, gone: true }, { id: 'cape-galaxy', cat: 'cape', name: 'Galaxie-Umhang', price: 700, gone: true }, { id: 'cape-fire', cat: 'cape', name: 'Feuer-Umhang', price: 700, gone: true },
  { id: 'wings-fire', cat: 'wings', name: 'Feuerflügel', price: 900, gone: true }, { id: 'wings-bat', cat: 'wings', name: 'Fledermausflügel', price: 900, gone: true },
  { id: 'shield-dragon', cat: 'shield', name: 'Drachenschild', price: 300 }, { id: 'shield-forest', cat: 'shield', name: 'Waldschild', price: 250 },
  { id: 'hat-gold', cat: 'hat', name: 'Goldzylinder', price: 400, gone: true }, { id: 'hat-santa', cat: 'hat', name: 'Weihnachtsmütze', price: 300, gone: true }, { id: 'hat-witch', cat: 'hat', name: 'Hexenhut', price: 300, gone: true },
  { id: 'cape-ocean', cat: 'cape', name: 'Ozean-Umhang', price: 700, gone: true }, { id: 'cape-sakura', cat: 'cape', name: 'Kirschblüten-Umhang', price: 700, gone: true },
  { id: 'wings-crystal', cat: 'wings', name: 'Kristallflügel', price: 1000, gone: true }, { id: 'wings-shadow', cat: 'wings', name: 'Schattenschwingen', price: 1000, gone: true },
  { id: 'shield-ice', cat: 'shield', name: 'Eisschild', price: 300 }, { id: 'hat-party', cat: 'hat', name: 'Partyhut', price: 250, gone: true }, { id: 'hat-frost', cat: 'hat', name: 'Frostmütze', price: 350, gone: true },
  { id: 'cape-nebula', cat: 'cape', name: 'Nebel-Umhang', price: 700, gone: true }, { id: 'cape-emerald', cat: 'cape', name: 'Smaragd-Umhang', price: 700, gone: true }, { id: 'cape-royal', cat: 'cape', name: 'Königs-Umhang', price: 900, gone: true },
  { id: 'hat-zzv', cat: 'hat', name: 'Zickzack-Hut Violett (3D)', price: 600, gone: true }, { id: 'hat-zzb', cat: 'hat', name: 'Zickzack-Zylinder Blau (3D)', price: 600, gone: true }, { id: 'hat-zsh', cat: 'hat', name: 'Schattenhut (3D)', price: 650, gone: true }, { id: 'hat-zif', cat: 'hat', name: 'Eisfeder-Hut (3D)', price: 650, gone: true },
  { id: 'hat-crown', cat: 'hat', name: 'Krone', price: 700, gone: true }, { id: 'hat-halo', cat: 'hat', name: 'Heiligenschein', price: 600, gone: true }, { id: 'hat-haloblack', cat: 'hat', name: 'Heiligenschein – Black Edition', price: 900, gone: true },
  { id: 'wings-zv', cat: 'wings', name: 'Zickzack-Flügel Violett (3D)', price: 1800 }, { id: 'wings-zb', cat: 'wings', name: 'Zickzack-Flügel Blau (3D)', price: 1800 }, { id: 'wings-zs', cat: 'wings', name: 'Schattenflügel (3D)', price: 1800 }, { id: 'wings-zf', cat: 'wings', name: 'Eisfeder-Flügel (3D)', price: 1800 },
  { id: 'cape-zbs', cat: 'cape', name: 'Zickzack-Schlangen-Umhang', price: 1500 }, { id: 'cape-ghg', cat: 'cape', name: 'GHG-Umhang', price: 1000 },
  { id: 'cape-zz4', cat: 'cape', name: 'ZZ4-Umhang (3D)', price: 1500 }, { id: 'wings-zz4', cat: 'wings', name: 'ZZ4-Flügel (3D)', price: 1800 }, { id: 'shield-zz4', cat: 'shield', name: 'ZZ4-Schild (3D)', price: 1200 },
  { id: 'cape-zz4m', cat: 'cape', name: 'ZZ4 15 Mio.-Umhang (3D)', price: 1500 }, { id: 'wings-zz4m', cat: 'wings', name: 'ZZ4 15 Mio.-Flügel (3D)', price: 1800 }, { id: 'shield-zz4m', cat: 'shield', name: 'ZZ4 15 Mio.-Schild (3D)', price: 1200 },
  { id: 'cape-zz3', cat: 'cape', name: 'ZZ3-Umhang (3D)', price: 1500 }, { id: 'wings-zz3', cat: 'wings', name: 'ZZ3-Flügel (3D)', price: 1800 }, { id: 'shield-zz3', cat: 'shield', name: 'ZZ3-Schild (3D)', price: 1200 },
  { id: 'cape-zz3s', cat: 'cape', name: 'ZZ3 1-Mio.-Special-Umhang (3D)', price: 1500 }, { id: 'wings-zz3s', cat: 'wings', name: 'ZZ3 1-Mio.-Special-Flügel (3D)', price: 1800 }, { id: 'shield-zz3s', cat: 'shield', name: 'ZZ3 1-Mio.-Special-Schild (3D)', price: 1200 },
  { id: 'cape-zz5', cat: 'cape', name: 'ZZ5 2 Mio.-Umhang (3D)', price: 1500 }, { id: 'wings-zz5', cat: 'wings', name: 'ZZ5 2 Mio.-Flügel (3D)', price: 1800 }, { id: 'shield-zz5', cat: 'shield', name: 'ZZ5 2 Mio.-Schild (3D)', price: 1200 },
  { id: 'cape-yy', cat: 'cape', name: 'Yin-Yang-Umhang (3D)', price: 1500 }, { id: 'shield-yy', cat: 'shield', name: 'Yin-Yang-Schild (3D)', price: 1200 },
  { id: 'cape-zk5', cat: 'cape', name: '500K-Umhang (3D)', price: 1500 }, { id: 'wings-zk5', cat: 'wings', name: '500K-Flügel (3D)', price: 1800 },
  // 3D-Modelle (.glb): im Launcher mit three.js, im Spiel mit dem GLB-Renderer des Mods
  { id: 'hat-g3wizard', cat: 'hat', name: 'Astraler Zauberhut (3D)', price: 900 },
  { id: 'hat-g3crown', cat: 'hat', name: 'Krone der Glut (3D)', price: 900 },
  { id: 'cape-g3nebula', cat: 'cape', name: 'Nebeltreiben-Umhang (3D)', price: 1500 },
  { id: 'cape-g3phoenix', cat: 'cape', name: 'Inferno-Phönix-Umhang (3D)', price: 1500 },
  { id: 'wings-g3seraph', cat: 'wings', name: 'Seraph-Flügel (3D)', price: 1800 },
  { id: 'wings-g3prism', cat: 'wings', name: 'Prismensplitter-Flügel (3D)', price: 1800 },
  { id: 'wings-g3void', cat: 'wings', name: 'Leere-Drachenflügel (3D)', price: 1800 },
  // Emotes (Bewegungen in assets/emotes.json; im Spiel mit B). Preis 0 = fuer alle frei
  { id: 'emote-wave', cat: 'emote', name: 'Winken', price: 0 },
  { id: 'emote-clap', cat: 'emote', name: 'Klatschen', price: 0 },
  { id: 'emote-cheer', cat: 'emote', name: 'Jubeln', price: 300 },
  { id: 'emote-dance', cat: 'emote', name: 'Disco-Tanz', price: 600 },
  { id: 'emote-dab', cat: 'emote', name: 'Dab', price: 400 },
  { id: 'emote-facepalm', cat: 'emote', name: 'Facepalm', price: 300 },
  { id: 'emote-salute', cat: 'emote', name: 'Salutieren', price: 300 },
  { id: 'emote-shrug', cat: 'emote', name: 'Schulterzucken', price: 300 },
  { id: 'emote-point', cat: 'emote', name: 'Zeigen', price: 300 },
  { id: 'emote-floss', cat: 'emote', name: 'Floss', price: 600 },
  { id: 'emote-highfive', cat: 'emote', name: 'High-Five (Combo)', price: 0 },
  { id: 'emote-duet', cat: 'emote', name: 'Tanz-Duett (Combo)', price: 500 },
  { id: 'emote-heart', cat: 'emote', name: 'Herz zeigen', price: 300 },
  { id: 'emote-jump', cat: 'emote', name: 'Luftsprung', price: 400 },
  { id: 'emote-run', cat: 'emote', name: 'Auf der Stelle rennen', price: 300 },
  { id: 'emote-robot', cat: 'emote', name: 'Roboter', price: 600 },
  { id: 'emote-think', cat: 'emote', name: 'Nachdenken', price: 300 },
  { id: 'emote-flex', cat: 'emote', name: 'Muskeln zeigen', price: 400 },
  { id: 'emote-jacks', cat: 'emote', name: 'Hampelmann', price: 300 },
  { id: 'emote-guitar', cat: 'emote', name: 'Luftgitarre', price: 600 },
  { id: 'emote-bow', cat: 'emote', name: 'Verbeugen', price: 300 },
  { id: 'emote-fistbump', cat: 'emote', name: 'Faustgruß (Combo)', price: 0 },
  { id: 'emote-sit', cat: 'emote', name: 'Hinsetzen', price: 0 },
  { id: 'emote-lie', cat: 'emote', name: 'Hinlegen', price: 0 },
  { id: 'emote-hand', cat: 'emote', name: 'Händchen halten', price: 0 },
  { id: 'emote-carry', cat: 'emote', name: 'Freund tragen', price: 0 },
  { id: 'emote-piggy', cat: 'emote', name: 'Huckepack', price: 0 },
  { id: 'emote-snowball', cat: 'emote', name: 'Schneeball werfen', price: 0 },
  { id: 'emote-flowers', cat: 'emote', name: 'Blumen streuen', price: 0 },
  { id: 'emote-splash', cat: 'emote', name: 'Wasser spritzen', price: 0 },
  { id: 'emote-leaves', cat: 'emote', name: 'Laub kicken', price: 0 },
  { id: 'trail-stars', cat: 'trail', name: 'Sternenspur', price: 450 },
  { id: 'trail-clouds', cat: 'trail', name: 'Wolkenspur', price: 350 },
  { id: 'trail-gold', cat: 'trail', name: 'Gold-Funken', price: 600 },
  { id: 'trail-hearts', cat: 'trail', name: 'Herzchen-Spur', price: 450 },
  { id: 'trail-notes', cat: 'trail', name: 'Notenspur', price: 500 },
  { id: 'winfx-firework', cat: 'winfx', name: 'Sieg-Feuerwerk', price: 500 },
  { id: 'winfx-cloud', cat: 'winfx', name: 'Wolken-Puff', price: 300 },
  { id: 'foot-prints', cat: 'foot', name: 'Fußspuren', price: 300 },
  { id: 'trail-runes', cat: 'trail', name: 'Runenspur', price: 0, excl: 'weekly' }, // nur als Belohnung der Wochenaufgabe
  { id: 'trail-soul', cat: 'trail', name: 'Seelenflammen', price: 0, excl: 'weekly' },
  { id: 'trail-cherry', cat: 'trail', name: 'Kirschblüten', price: 0, excl: 'weekly' },
  { id: 'trail-snow', cat: 'trail', name: 'Schneeflocken', price: 0, excl: 'weekly' },
  { id: 'pet-chameleon', cat: 'pet', name: 'Chamäleon', price: 1500 },
  { id: 'pet-devil', cat: 'pet', name: 'Kleiner Teufel', price: 1500 },
  { id: 'pet-cat', cat: 'pet', name: 'Tigerkatze', price: 1200 },
  { id: 'pet-dragon', cat: 'pet', name: 'Schattendrache', price: 2000 },
  { id: 'pet-fox', cat: 'pet', name: 'Fuchs', price: 1500 },
  { id: 'pet-owl', cat: 'pet', name: 'Eule', price: 1500 },
  { id: 'pet-penguin', cat: 'pet', name: 'Pinguin', price: 1300 },
  { id: 'pet-whale', cat: 'pet', name: 'Baby-Wal', price: 2200 },
  { id: 'pet-rabbit', cat: 'pet', name: 'Hase', price: 1200 },
  { id: 'pet-bee', cat: 'pet', name: 'Biene', price: 1200 },
  { id: 'pet-ghost', cat: 'pet', name: 'Kleiner Geist', price: 1800 },
  { id: 'pet-minime', cat: 'pet', name: 'Mini-Ich', price: 1800 },
  { id: 'pet-owdog', cat: 'pet', name: 'Hund Steve (Owner)', price: 0, owner: true },
  { id: 'cape-g7glitch', cat: 'cape', name: 'Cloudy-Glitch-Umhang (animiert)', price: 1800 },
  { id: 'cape-g7storm', cat: 'cape', name: 'Sturmketten-Umhang (animiert)', price: 1800 },
  { id: 'cape-g7frost', cat: 'cape', name: 'Frostgebundene Ketten (animiert)', price: 1800 },
  { id: 'cape-g7comic', cat: 'cape', name: 'Comic-Umhang', price: 1200 },
  { id: 'wings-g7comic', cat: 'wings', name: 'Comic-Flügel', price: 1500 },
  { id: 'hat-g7comic', cat: 'hat', name: 'Comic-Stirnband', price: 800 },
  { id: 'wings-g7azure', cat: 'wings', name: 'Azure-Eclipse-Flügel (3D, animiert)', price: 2400 },
  { id: 'wings-g4abyss', cat: 'wings', name: 'Abgrund-Fledermausflügel (3D)', price: 1800 },
  { id: 'wings-g4frost', cat: 'wings', name: 'Frostfeder-Flügel (3D)', price: 1800 },
  { id: 'wings-g4amethyst', cat: 'wings', name: 'Amethystflammen-Flügel (3D)', price: 1800 },
  { id: 'wings-g4mono', cat: 'wings', name: 'Monochrom-Splitterflügel (3D)', price: 1800 },
  { id: 'wings-g4venom', cat: 'wings', name: 'Gift-Neon-Flügel (3D)', price: 1800 },
  { id: 'cape-g4viper', cat: 'cape', name: 'Zickzack-Viper-Umhang (3D)', price: 1500 },
  { id: 'cape-g4vortex', cat: 'cape', name: 'Amethyst-Wirbel-Umhang (3D)', price: 1500 },
  { id: 'cape-g4glitch', cat: 'cape', name: 'Mono-Glitch-Umhang (3D)', price: 1500 },
  { id: 'cape-g4crest', cat: 'cape', name: 'Cloudy-Wappen-Umhang (3D)', price: 1500 },
  { id: 'cape-g4drip', cat: 'cape', name: 'Gift-Tropfen-Umhang (3D)', price: 1500 },
  { id: 'wings-g5seraph', cat: 'wings', name: 'Seraph-Gold-Flügel (3D)', price: 1800 },
  { id: 'wings-g5butterfly', cat: 'wings', name: 'Nebel-Schmetterlingsflügel (3D)', price: 1800 },
  { id: 'wings-g5wyvern', cat: 'wings', name: 'Karmesin-Wyvern-Flügel (3D)', price: 1800 },
  { id: 'wings-g5mecha', cat: 'wings', name: 'Mecha-Düsenflügel (3D)', price: 1800 },
  { id: 'wings-g5dragonfly', cat: 'wings', name: 'Libellen-Prisma-Flügel (3D)', price: 1800 },
  { id: 'wings-g5phoenix', cat: 'wings', name: 'Phönix-Flammenflügel (3D)', price: 1800 },
  { id: 'wings-g5volt', cat: 'wings', name: 'Volt-Neonflügel (3D)', price: 1800 },
  { id: 'wings-g5leaf', cat: 'wings', name: 'Herbstlaub-Flügel (3D)', price: 1800 },
  { id: 'wings-g5bone', cat: 'wings', name: 'Knochen-Sensenmann-Flügel (3D)', price: 1800 },
  { id: 'wings-g5pixel', cat: 'wings', name: 'Pixel-Regenbogen-Flügel (3D)', price: 1800 },
  { id: 'cape-g5galaxy', cat: 'cape', name: 'Galaxie-Orbit-Umhang (3D)', price: 1500 },
  { id: 'cape-g5sakura', cat: 'cape', name: 'Sakura-Nacht-Umhang (3D)', price: 1500 },
  { id: 'cape-g5magma', cat: 'cape', name: 'Magmakern-Umhang (3D)', price: 1500 },
  { id: 'cape-g5wave', cat: 'cape', name: 'Ozeanwellen-Umhang (3D)', price: 1500 },
  { id: 'cape-g5racing', cat: 'cape', name: 'Rennstreifen-Umhang (3D)', price: 1500 },
  { id: 'cape-g5aurora', cat: 'cape', name: 'Polarlicht-Gipfel-Umhang (3D)', price: 1500 },
  { id: 'cape-g5circuit', cat: 'cape', name: 'Platinen-Umhang (3D)', price: 1500 },
  { id: 'cape-g5royal', cat: 'cape', name: 'Königswappen-Umhang (3D)', price: 1500 },
  { id: 'cape-g5synth', cat: 'cape', name: 'Retro-Sonnenuntergang-Umhang (3D)', price: 1500 },
  { id: 'cape-g5rift', cat: 'cape', name: 'Leere-Riss-Umhang (3D)', price: 1500 },
  { id: 'cape-g5aurorafx', cat: 'cape', name: 'Polarlicht-Fluss-Umhang (animiert)', price: 2000 },
  { id: 'cape-g5warp', cat: 'cape', name: 'Hyperantrieb-Umhang (animiert)', price: 2000 },
  { id: 'cape-g6pulse', cat: 'cape', name: 'Cloudy-Puls-Umhang (animiert)', price: 2000 },
  { id: 'cape-g6gradient', cat: 'cape', name: 'Farbverlauf-Umhang (animiert)', price: 2000 },
  { id: 'cape-g6silk', cat: 'cape', name: 'Seidenlinien-Umhang (animiert)', price: 2000 },
  { id: 'cape-g6orbit', cat: 'cape', name: 'Orbit-Punkte-Umhang (animiert)', price: 2000 },
  { id: 'cape-g6scan', cat: 'cape', name: 'Neon-Scan-Umhang (animiert)', price: 2000 },
  { id: 'cape-g6rain', cat: 'cape', name: 'Regen-auf-Glas-Umhang (animiert)', price: 2000 },
  { id: 'cape-g6fire', cat: 'cape', name: 'Lagerfeuer-Umhang (animiert)', price: 2000 },
  { id: 'cape-g6ocean', cat: 'cape', name: 'Mondmeer-Umhang (animiert)', price: 2000 },
  { id: 'cape-g6code', cat: 'cape', name: 'Code-Regen-Umhang (animiert)', price: 2000 },
  { id: 'cape-g6galaxy', cat: 'cape', name: 'Spiralgalaxie-Umhang (animiert)', price: 2000 },
  // Cloudy+-Kollektion: nur mit aktivem Cloudy+, dafuer ohne CC (im Abo enthalten)
  { id: 'wings-pgcrystal', cat: 'wings', name: 'Goldkristall-Flügel', price: 0, plus: true },
  { id: 'wings-pgfiligree', cat: 'wings', name: 'Gold-Filigran-Flügel', price: 0, plus: true },
  { id: 'wings-pgdragon', cat: 'wings', name: 'Vergoldete Drachenflügel', price: 0, plus: true },
  { id: 'wings-pgobsidian', cat: 'wings', name: 'Obsidian-Gold-Flügel', price: 0, plus: true },
  { id: 'wings-pgcloud', cat: 'wings', name: 'Cloudy+-Wolkenflügel', price: 0, plus: true },
  { id: 'cape-pgpulse', cat: 'cape', name: 'Cloudy+-Puls-Umhang (animiert)', price: 0, plus: true },
  { id: 'cape-pgliquid', cat: 'cape', name: 'Flüssiggold-Umhang (animiert)', price: 0, plus: true },
  { id: 'cape-pgnight', cat: 'cape', name: 'Goldene-Nacht-Umhang (animiert)', price: 0, plus: true },
  { id: 'cape-pgprestige', cat: 'cape', name: 'Prestige-Glanz-Umhang (animiert)', price: 0, plus: true },
  { id: 'cape-pgaurora', cat: 'cape', name: 'Goldpolarlicht-Umhang (animiert)', price: 0, plus: true },
  { id: 'hat-pgcrown', cat: 'hat', name: 'Cloudy+-Krone', price: 0, plus: true },
  { id: 'hat-pgtophat', cat: 'hat', name: 'Goldener Zylinder', price: 0, plus: true },
  { id: 'hat-pghalo', cat: 'hat', name: 'Goldener Heiligenschein', price: 0, plus: true },
  { id: 'hat-pglaurel', cat: 'hat', name: 'Goldener Lorbeerkranz', price: 0, plus: true },
  { id: 'hat-pgpuff', cat: 'hat', name: 'Wolken-Mütze', price: 0, plus: true },
  // Owner-Kollektion: nur fuer Owner/Admins sichtbar und nutzbar
  { id: 'wings-owcrimson', cat: 'wings', name: 'Karmesin-Klingen-Flügel', price: 0, owner: true },
  { id: 'wings-owphoenix', cat: 'wings', name: 'Owner-Phönixflügel (animiert)', price: 0, owner: true },
  { id: 'wings-owprism', cat: 'wings', name: 'Prisma-Seraph-Flügel (animiert)', price: 0, owner: true },
  { id: 'wings-owstorm', cat: 'wings', name: 'Sturmflügel (animiert)', price: 0, owner: true },
  { id: 'wings-owvoid', cat: 'wings', name: 'Leere-Flügel (animiert)', price: 0, owner: true },
  { id: 'cape-owthrone', cat: 'cape', name: 'Owner-Thron-Umhang (animiert)', price: 0, owner: true },
  { id: 'cape-owblackhole', cat: 'cape', name: 'Schwarzes-Loch-Umhang (animiert)', price: 0, owner: true },
  { id: 'cape-owsigil', cat: 'cape', name: 'Siegel-Umhang (animiert)', price: 0, owner: true },
  { id: 'cape-owprism', cat: 'cape', name: 'Prisma-Umhang (animiert)', price: 0, owner: true },
  { id: 'cape-owstorm', cat: 'cape', name: 'Gewitter-Umhang (animiert)', price: 0, owner: true },
  { id: 'hat-owcrown', cat: 'hat', name: 'Owner-Krone (animiert)', price: 0, owner: true },
  { id: 'hat-owinferno', cat: 'hat', name: 'Inferno-Heiligenschein (animiert)', price: 0, owner: true },
  { id: 'hat-owhorns', cat: 'hat', name: 'Dämonenhörner (animiert)', price: 0, owner: true },
  { id: 'hat-owarcane', cat: 'hat', name: 'Arkaner Hut (animiert)', price: 0, owner: true },
  { id: 'hat-owcrystal', cat: 'hat', name: 'Kristallkrone (animiert)', price: 0, owner: true },
  { id: 'hat-adhalo', cat: 'hat', name: 'Admin-Heiligenschein (animiert)', price: 0, owner: true },

];
const PACK_FILES = {}; /* Schilde brauchen kein Ressourcenpaket mehr: die Mod zeichnet das 3D-Schild selbst (alte Pakete werden beim Start entfernt) */
const SKIES = {};

// ---- Eigene Shop-Items (nur Admin): Umhang aus eigener PNG (64×32-Umhangtextur) oder eigener Himmel aus zwei Farben ----
const ciFile = path.join(app.getPath('userData'), 'custom-items.json'), ciDir = path.join(app.getPath('userData'), 'custom-items');
const loadCI = () => { try { const j = JSON.parse(fs.readFileSync(ciFile, 'utf8')); return Array.isArray(j) ? j : []; } catch { return []; } };
function applyCI() {
  for (let i = CATALOG.length - 1; i >= 0; i--) if (CATALOG[i].custom) CATALOG.splice(i, 1);
  for (const it of loadCI()) {
    const c = { id: it.id, cat: it.cat, name: it.name, price: it.price | 0, custom: true };
    if (it.cat === 'cape') c.file = require('url').pathToFileURL(path.join(ciDir, it.file)).href;
    if (it.cat === 'sky') { c.sky = it.sky; SKIES[it.id] = [it.sky[0], it.sky[1], true]; }
    CATALOG.push(c);
  }
}
applyCI();
ipcMain.handle('itemAdd', async (_e, { name, cat, price, sky }) => {
  if (!adminOnly()) return { ok: false, error: 'Nur Admins.' };
  name = String(name || '').trim().slice(0, 40); price = Math.max(0, Math.min(100000, Math.round(+price || 0)));
  if (!name) return { ok: false, error: 'Bitte einen Namen eingeben.' };
  const id = cat + '-c' + Date.now().toString(36), it = { id, cat, name, price };
  if (cat === 'cape') {
    const r = await dialog.showOpenDialog(win, { title: 'Umhang-Textur (PNG, 64×32) wählen', filters: [{ name: 'PNG', extensions: ['png'] }], properties: ['openFile'] });
    if (r.canceled || !r.filePaths[0]) return { ok: false, error: '' };
    try {
      const b = fs.readFileSync(r.filePaths[0]); if (b.length > 2 * 1048576 || b.readUInt32BE(0) !== 0x89504e47) return { ok: false, error: 'Bitte eine PNG-Datei (max. 2 MB) wählen.' };
      fs.mkdirSync(ciDir, { recursive: true }); it.file = id + '.png'; fs.writeFileSync(path.join(ciDir, it.file), b);
    } catch { return { ok: false, error: 'Datei konnte nicht gelesen werden.' }; }
  } else if (cat === 'sky') {
    if (!Array.isArray(sky) || sky.length < 2 || !sky.every(c => /^#[0-9a-f]{6}$/i.test(c))) return { ok: false, error: 'Bitte zwei Farben wählen.' };
    it.sky = [sky[0], sky[1]];
  } else return { ok: false, error: 'Diese Kategorie geht nicht.' };
  const l = loadCI(); l.push(it); try { fs.writeFileSync(ciFile, JSON.stringify(l, null, 1)); } catch { return { ok: false, error: 'Speichern fehlgeschlagen.' }; }
  applyCI(); return shopWrite(() => ({}));
});
ipcMain.handle('itemDelete', (_e, id) => {
  if (!adminOnly()) return { ok: false };
  const l = loadCI(), it = l.find(x => x.id === id); if (!it) return { ok: false };
  try { fs.writeFileSync(ciFile, JSON.stringify(l.filter(x => x.id !== id), null, 1)); if (it.file) fs.rmSync(path.join(ciDir, it.file), { force: true }); } catch {}
  applyCI(); delete SKIES[id]; return shopWrite(() => ({}));
});

// ---- Himmels-Paket im Farbton deines Themes: Sonne, Mondphasen und Wolken werden beim Start passend zum Theme erzeugt ----
const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32b = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function pngRGBA(w, h, px) {
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(px.buffer, px.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc32b(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', require('zlib').deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function zipStore(files) {
  const parts = [], cd = []; let off = 0;
  for (const f of files) {
    const n = Buffer.from(f.name), c = crc32b(f.data), h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x21, 12); h.writeUInt32LE(c, 14); h.writeUInt32LE(f.data.length, 18); h.writeUInt32LE(f.data.length, 22); h.writeUInt16LE(n.length, 26);
    parts.push(h, n, f.data);
    const d = Buffer.alloc(46); d.writeUInt32LE(0x02014b50, 0); d.writeUInt16LE(20, 4); d.writeUInt16LE(20, 6); d.writeUInt16LE(0x21, 14); d.writeUInt32LE(c, 16); d.writeUInt32LE(f.data.length, 20); d.writeUInt32LE(f.data.length, 24); d.writeUInt16LE(n.length, 28); d.writeUInt32LE(off, 42);
    cd.push(d, n); off += 30 + n.length + f.data.length;
  }
  const cdb = Buffer.concat(cd), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cdb.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cdb, e]);
}
function themedSkyZip(accentHex, skyHex) {
  const hx = h => { const n = parseInt(String(h || '#4aa3ff').replace('#', ''), 16) || 0x4aa3ff; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mixc = (a, b, t) => [0, 1, 2].map(i => a[i] * (1 - t) + b[i] * t), A = hx(accentHex), K = hx(skyHex), W = [255, 255, 255];
  const c1 = mixc(A, W, .6), c2 = A, c3 = mixc(A, K, .5), clamp = v => Math.max(0, Math.min(1, v));
  // Sonne 256x256
  const S = 256, sun = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (x - 127.5) / 128, dy = (y - 127.5) / 128, r = Math.hypot(dx, dy), th = Math.atan2(dy, dx);
    const a = clamp(Math.pow(clamp(1 - r / .3), .6) + Math.exp(-((r / .55) ** 2)) * .77 + Math.pow(clamp(1 - r), 2) * Math.pow(.5 + .5 * Math.cos(th * 12 + 1), 6) * .7 + Math.exp(-(((r - .42) / .02) ** 2)) * .5) * clamp(1 - (r - .85) / .15);
    const t = clamp(r / .9), col = t < .25 ? mixc(W, c1, t / .25) : t < .55 ? mixc(c1, c2, (t - .25) / .3) : mixc(c2, c3, (t - .55) / .45), o = (y * S + x) * 4;
    sun[o] = col[0]; sun[o + 1] = col[1]; sun[o + 2] = col[2]; sun[o + 3] = Math.round(a * 255);
  }
  // Mondphasen 4x2 Zellen à 128
  const M = 128, mw = M * 4, moon = new Uint8Array(mw * M * 2 * 4), lit0 = mixc(W, A, .16), dark0 = mixc(K, [0, 0, 20], .5), glowC = mixc(A, W, .35);
  const craters = [[-.3, -.2, .16], [.35, .1, .12], [-.1, .4, .1], [.2, -.45, .09], [-.5, .25, .08], [.05, 0, .13]];
  for (let p = 0; p < 8; p++) {
    const phi = p * Math.PI / 4, sg = p < 4 ? -1 : 1, L = [sg * Math.sin(phi), 0, Math.cos(phi)], pf = 1 - Math.abs(p - 4) / 4;
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
      const dx = (x - 63.5) / (M * .28), dy = (y - 63.5) / (M * .28), r2 = dx * dx + dy * dy, inside = r2 <= 1, z = Math.sqrt(clamp(1 - r2));
      const lit = clamp(dx * L[0] + dy * L[1] + z * L[2]); let n = 0; for (const [ox, oy, rr] of craters) n += Math.exp(-(((dx - ox) ** 2 + (dy - oy) ** 2) / (rr * rr))) * .18;
      const shade = clamp(.07 + .93 * lit - n * lit), edge = Math.pow(clamp(1 - Math.hypot((x - 63.5) / 64, (y - 63.5) / 64)), 1.6);
      const o = (((p >> 2) * M + y) * mw + (p & 3) * M + x) * 4;
      if (inside) { const c = mixc(dark0, lit0, shade); moon[o] = c[0]; moon[o + 1] = c[1]; moon[o + 2] = c[2]; moon[o + 3] = 255; }
      else { const g = Math.exp(-clamp((Math.sqrt(r2) - 1) / 9, 0, 1) * 9 / .6) * .6 * edge * (.15 + .85 * pf); moon[o] = glowC[0]; moon[o + 1] = glowC[1]; moon[o + 2] = glowC[2]; moon[o + 3] = Math.round(clamp(g) * 255); }
    }
  }
  // Wolken 256x256 (weiche Flecken im Theme-Farbton)
  const C = 256, cl = new Uint8Array(C * C * 4), hsh = (x, y) => { let h = (x * 374761393 + y * 668265263) ^ 0x5bd1e995; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const vn = (x, y, f) => { const gx = Math.floor(x / f), gy = Math.floor(y / f), fx = (x / f) - gx, fy = (y / f) - gy, g = (i, j) => hsh(((gx + i) % (C / f)), ((gy + j) % (C / f))), sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); return (g(0, 0) * (1 - sx) + g(1, 0) * sx) * (1 - sy) + (g(0, 1) * (1 - sx) + g(1, 1) * sx) * sy; };
  const cc = mixc(W, A, .5);
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const v = vn(x, y, 32) * .5 + vn(x, y, 16) * .3 + vn(x, y, 8) * .2, o = (y * C + x) * 4; if (v > .5) { cl[o] = cc[0]; cl[o + 1] = cc[1]; cl[o + 2] = cc[2]; cl[o + 3] = 255; } }
  const meta = JSON.stringify({ pack: { pack_format: 46, supported_formats: { min_inclusive: 34, max_inclusive: 999 }, min_format: 34, max_format: 999, description: 'Cloudy Theme Sky' } });
  return zipStore([{ name: 'pack.mcmeta', data: Buffer.from(meta) }, { name: 'assets/minecraft/textures/environment/sun.png', data: pngRGBA(S, S, sun) },
    { name: 'assets/minecraft/textures/environment/moon_phases.png', data: pngRGBA(mw, M * 2, moon) }, { name: 'assets/minecraft/textures/environment/clouds.png', data: pngRGBA(C, C, cl) }]);
}

// ---- Cloudy-Spiel-Texturen: aus dem echten Minecraft-Jar umgefaerbt (Spitzhacken, Totem, Inventare) - Form und Schattierung bleiben vanilla, nur die Farbe aendert sich ----
function zipEntries(buf) {
  let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('kein Zip');
  const n = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16); const m = new Map();
  for (let i = 0; i < n; i++) { if (buf.readUInt32LE(p) !== 0x02014b50) break; const nl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32); m.set(buf.toString('utf8', p + 46, p + 46 + nl), { method: buf.readUInt16LE(p + 10), csize: buf.readUInt32LE(p + 20), lh: buf.readUInt32LE(p + 42) }); p += 46 + nl + el + cl; }
  return m;
}
function zipRead(buf, ent) {
  const nl = buf.readUInt16LE(ent.lh + 26), el = buf.readUInt16LE(ent.lh + 28), st = ent.lh + 30 + nl + el, d = buf.subarray(st, st + ent.csize);
  return ent.method === 0 ? Buffer.from(d) : require('zlib').inflateRawSync(d);
}
function pngDecode(buf) { // -> {w,h,px:Uint8Array RGBA}; 8-Bit und Palette/Grau mit kleiner Tiefe, ohne Interlace
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('kein PNG');
  let p = 8, w = 0, h = 0, bd = 8, ct = 6, il = 0, plte = null, trns = null; const idat = [];
  while (p < buf.length) { const l = buf.readUInt32BE(p), t = buf.toString('latin1', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + l); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); bd = d[8]; ct = d[9]; il = d[12]; } else if (t === 'PLTE') plte = d; else if (t === 'tRNS') trns = d; else if (t === 'IDAT') idat.push(d); else if (t === 'IEND') break; p += 12 + l; }
  if (il) throw new Error('interlaced');
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ct]; if (!ch) throw new Error('ct');
  const bpp = Math.max(1, (ch * bd) >> 3), stride = (w * ch * bd + 7) >> 3, raw = require('zlib').inflateSync(Buffer.concat(idat)), out = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], so = y * (stride + 1) + 1, o = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[o + x - bpp] : 0, b = y ? out[o - stride + x] : 0, c = x >= bpp && y ? out[o - stride + x - bpp] : 0; let v = raw[so + x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[o + x] = v & 255;
    }
  }
  const px = new Uint8Array(w * h * 4), samp = (y, x, c) => { if (bd === 8) return out[y * stride + x * ch + c]; if (bd === 16) return out[y * stride + (x * ch + c) * 2]; const bit = (x * ch + c) * bd, byte = out[y * stride + (bit >> 3)]; return (byte >> (8 - bd - (bit & 7))) & ((1 << bd) - 1); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4; let r, g, b, a = 255;
    if (ct === 6) { r = samp(y, x, 0); g = samp(y, x, 1); b = samp(y, x, 2); a = samp(y, x, 3); }
    else if (ct === 2) { r = samp(y, x, 0); g = samp(y, x, 1); b = samp(y, x, 2); }
    else if (ct === 4) { r = g = b = samp(y, x, 0); a = samp(y, x, 1); }
    else if (ct === 0) { const v = samp(y, x, 0); r = g = b = bd < 8 ? v * (255 / ((1 << bd) - 1)) : v; }
    else { const i = samp(y, x, 0); r = plte[i * 3]; g = plte[i * 3 + 1]; b = plte[i * 3 + 2]; a = trns && i < trns.length ? trns[i] : 255; }
    px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = a;
  }
  return { w, h, px };
}
function jarPath() {
  try {
    const vd = path.join(root, 'versions'); const ids = fs.readdirSync(vd).filter(d => /^\d+\.\d+(\.\d+)?$/.test(d) && fs.existsSync(path.join(vd, d, d + '.jar')));
    if (!ids.length) return null;
    ids.sort((a, b) => (a === '1.21.4' ? -1 : b === '1.21.4' ? 1 : b.localeCompare(a, undefined, { numeric: true })));
    return path.join(vd, ids[0], ids[0] + '.jar');
  } catch { return null; }
}
const rgb2hsv = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) { if (mx === r) h = ((g - b) / d + 6) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; } return [h * 60, mx ? d / mx : 0, mx / 255]; };
// Farbe auf Helligkeit abbilden: dunkel -> sehr dunkle Variante, Mitte -> Farbe, hell -> Weiss-Mix
function tintLum(C, lum) { const k = Math.max(0, Math.min(1, lum)); const dk = C.map(v => v * .18), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t); return k < .5 ? mix(dk, C, k * 2) : mix(C, [255, 255, 255], (k - .5) * 1.7); }
function recolorPick(img, tier, tool) { // nur Kopf/Klinge; Stiel und Griff bleiben vanilla
  const { w, h, px } = img; const C = img.C;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4; if (px[o + 3] < 8) continue;
    const [hu, sa, va] = rgb2hsv(px[o], px[o + 1], px[o + 2]);
    const sx = x * 16 / w, sy = y * 16 / h;
    const stick = tier === 'wooden' ? (tool === 'sword' ? (sx <= 6 && sy >= 9) : (sx + sy >= 12 && sx + sy <= 18 && sx <= 10 && sy >= 5)) : (hu >= 12 && hu <= 48 && sa >= .25 && va <= .62);
    if (stick) continue;
    const lum = (px[o] * .3 + px[o + 1] * .59 + px[o + 2] * .11) / 255, c = tintLum(C, lum);
    for (let i = 0; i < 3; i++) px[o + i] = Math.round(c[i]);
  }
}
function recolorGray(img, strength) { // Grautoene (Inventarflaechen, Slots) einfaerben; farbige Pixel (Pfeile, Herzen, Balken) bleiben
  const { px } = img; const C = img.C;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 8) continue;
    const [, sa] = rgb2hsv(px[i], px[i + 1], px[i + 2]); if (sa > .16) continue;
    const lum = (px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11) / 255;
    if (lum < .12) continue; // schwarze Kanten bleiben
    const c = tintLum(C, lum * .96);
    for (let k = 0; k < 3; k++) px[i + k] = Math.round(px[i + k] * (1 - strength) + c[k] * strength);
  }
}
function recolorDark(img) { // dunkles Inventar: Graeue Flaechen abdunkeln, Abstufungen (Schatten/Lichtkanten) bleiben; leichter Farbstich vom Theme
  const { px } = img, C = img.C;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 8) continue;
    const [, sa] = rgb2hsv(px[i], px[i + 1], px[i + 2]); if (sa > .16) continue;
    const lum = (px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11) / 255, v = (0.05 + lum * 0.26) * 255;
    for (let k = 0; k < 3; k++) px[i + k] = Math.round(v * 0.88 + C[k] * (0.05 + lum * 0.26) * 0.12);
  }
}
let zipMem = {}; // gleiches Theme, gleiche Minecraft-Datei: das Texturpaket nicht jedes Mal neu bauen
function themedGameZip(accentHex, opt) {
  const hex = String((opt.useTheme === false && opt.color) ? opt.color : accentHex || '#4aa3ff').replace('#', ''), n = parseInt(hex, 16) || 0x4aa3ff, C = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const jp = jarPath(); if (!jp) return null; const zk = jp + fs.statSync(jp).mtimeMs + accentHex + JSON.stringify(opt); if (zipMem.k === zk) return zipMem.z; const z = themedGameZip0(jp, hex, C, opt); zipMem = { k: zk, z }; return z;
}
function themedGameZip0(jp, hex, C, opt) {
  const jar = fs.readFileSync(jp), ents = zipEntries(jar), files = [{ name: 'pack.mcmeta', data: Buffer.from(JSON.stringify({ pack: { pack_format: 46, supported_formats: { min_inclusive: 34, max_inclusive: 999 }, min_format: 34, max_format: 999, description: 'Cloudy Theme Textures' } })) }];
  const add = (name, fn) => { const ent = ents.get(name); if (!ent) return; try { const img = pngDecode(zipRead(jar, ent)); img.C = C; fn(img); files.push({ name, data: pngRGBA(img.w, img.h, img.px) }); } catch {} };
  if (opt.pick !== false) for (const t of ['wooden', 'stone', 'iron', 'golden', 'diamond', 'netherite']) for (const tl of ['pickaxe', 'sword', 'axe', 'shovel', 'hoe']) add(`assets/minecraft/textures/item/${t}_${tl}.png`, img => recolorPick(img, t, tl));
  if (opt.totem !== false) add('assets/minecraft/textures/item/totem_of_undying.png', img => {
    for (let i = 0; i < img.px.length; i += 4) { if (img.px[i + 3] < 8) continue; const lum = (img.px[i] * .3 + img.px[i + 1] * .59 + img.px[i + 2] * .11) / 255, c = tintLum(C, .12 + lum * .95); for (let k = 0; k < 3; k++) img.px[i + k] = Math.round(c[k]); }
  });
  if (opt.inv !== false || opt.dark) for (const name of ents.keys()) if (/^assets\/minecraft\/textures\/gui\/container\/[^/]+\.png$/.test(name) || /^assets\/minecraft\/textures\/gui\/container\/creative_inventory\/[^/]+\.png$/.test(name) || /^assets\/minecraft\/textures\/gui\/sprites\/container\/slot[^/]*\.png$/.test(name)) add(name, img => opt.dark ? recolorDark(img) : recolorGray(img, .85));
  return files.length > 1 ? zipStore(files) : null;
}
function syncShopPacks(dir, equip) { // gewählte Totem-/Hotbar-Resourcepacks installieren und in options.txt aktivieren; Himmel in die Client-Config
  try {
    const rp = path.join(dir, 'resourcepacks'); fs.mkdirSync(rp, { recursive: true });
    const want = ['totem', 'hotbar', 'sky', 'shield'].map(c => PACK_FILES[equip[c]]).filter(Boolean);
    for (const f of fs.readdirSync(rp)) if (/^cloudy-(totem|hotbar|sky|shield)-.*\.zip$/.test(f) && !want.includes(f)) try { fs.unlinkSync(path.join(rp, f)); } catch {}
    for (const f of want) { if (f === 'cloudy-sky-galaxy.zip') continue; const src0 = path.join(__dirname, 'assets', 'packs', f), src = fs.existsSync(src0) ? src0 : src0.replace(/\.zip$/, '.pack'), dst = path.join(rp, f); /* Schild-Designs liegen als .pack im Launcher (Build packt keine .zip ein) */ if (fs.existsSync(src) && (!fs.existsSync(dst) || fs.statSync(dst).size !== fs.statSync(src).size)) fs.copyFileSync(src, dst); }
    if (want.includes('cloudy-sky-galaxy.zip')) { try { const th = (cfgPatch({}).theme) || {}; fs.writeFileSync(path.join(rp, 'cloudy-sky-galaxy.zip'), themedSkyZip(th.accent, (th.sky || [])[0])); } catch {} }
    const tc = cfgPatch({}); let toolsOn = false; try { const z = (tc.toolTex !== false || tc.texTotem !== false || tc.texInv !== false || tc.texInvDark !== false) ? themedGameZip(((tc.theme) || {}).accent, { pick: tc.toolTex !== false, totem: tc.texTotem !== false, inv: tc.texInv !== false, dark: tc.texInvDark !== false, useTheme: tc.texTheme !== false, color: tc.texColor }) : null; if (z) { fs.writeFileSync(path.join(rp, 'cloudy-tools-theme.zip'), z); toolsOn = true; } else fs.rmSync(path.join(rp, 'cloudy-tools-theme.zip'), { force: true }); } catch {}
    const of = path.join(dir, 'options.txt'); let lines = []; try { lines = fs.readFileSync(of, 'utf8').split(/\r?\n/).filter(Boolean); } catch {}
    let list = ['vanilla']; const i = lines.findIndex(l => l.startsWith('resourcePacks:'));
    if (i >= 0) try { list = JSON.parse(lines[i].slice(14)); } catch {}
    list = list.filter(x => !/^file\/cloudy-(totem|hotbar|sky|shield)-/.test(x) && x !== 'file/cloudy-tools-theme.zip'); for (const f of want) list.push('file/' + f);
    if (toolsOn) list.splice(Math.min(1, list.length), 0, 'file/cloudy-tools-theme.zip'); // ganz unten: deine eigenen Pakete liegen darueber und haben Vorrang
    const l = 'resourcePacks:' + JSON.stringify(list); if (i >= 0) lines[i] = l; else lines.push(l);
    fs.writeFileSync(of, lines.join('\n') + '\n');
  } catch {}
  try { const k = SKIES[equip.sky]; cfgPatch({ skyShop: k ? { sky: [k[0], k[1]], dark: !!k[2] } : null }); } catch {}
}
const cosFile = path.join(app.getPath('userData'), 'cosmetics.json');
let limList = []; // Limited-Items vom Server (Admin sieht zusaetzlich Code und Verkaeufe)
async function limPull() { try { if (!srvCfg() || !srvTok) { limList = []; return; } const r = await srvCall('/limited', {}, srvTok); if (r && r.ok) limList = Array.isArray(r.items) ? r.items : []; } catch {} }
const hiddenFile = path.join(app.getPath('userData'), 'shop-hidden.json'); // vom Admin versteckte Items (nicht mehr kaufbar)
let shopHidden = []; try { const j = JSON.parse(fs.readFileSync(hiddenFile, 'utf8')); if (Array.isArray(j)) shopHidden = j.filter(x => typeof x === 'string'); } catch {}
const setHidden = a => { shopHidden = (Array.isArray(a) ? a : []).filter(x => typeof x === 'string').slice(0, 500); try { fs.writeFileSync(hiddenFile, JSON.stringify(shopHidden)); } catch {} };
const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const namesFile = path.join(app.getPath('userData'), 'shop-names.json'); // vom Admin geänderte Item-Namen – bleiben bei Updates erhalten
const pricesFile = path.join(app.getPath('userData'), 'shop-prices.json'); // vom Admin geaenderte Preise
const bundlesFile = path.join(app.getPath('userData'), 'shop-bundles.json');
const shopBundles = () => { try { const j = JSON.parse(fs.readFileSync(bundlesFile, 'utf8')); return j && typeof j === 'object' && !Array.isArray(j) ? j : {}; } catch { return {}; } };
const bundlesView = u => Object.entries(shopBundles()).map(([id, b]) => { const items = (b.items || []).filter(x => CATALOG.some(c => c.id === x && !c.owner && !c.plus)), stock = Math.max(0, +b.stock || 0), until = +b.until || 0, left = stock ? Math.max(0, stock - (+b.sold || 0)) : 0, over = !!((until && until < Date.now()) || (stock && left <= 0)), pr0 = shopPrices(), worth = items.reduce((a, x) => { const c = CATALOG.find(q => q.id === x); return a + (c ? priceOf(c, pr0) : 0); }, 0), ownedAll = items.length > 0 && items.every(x => (u.owned || []).includes(x)); return { id, name: String(b.name || id), price: Math.max(0, +b.price || 0), items, ownedAll, hidden: !!b.hidden, stock, left, until, over, worth, needCode: !!(b.needCode || (b.codes && b.codes.length)), codes: u.admin ? (b.codes || []) : undefined }; }).filter(b => b.items.length >= 2 && (u.admin || (!b.hidden && (!b.over || b.ownedAll))));
const shopPrices = () => { try { const j = JSON.parse(fs.readFileSync(pricesFile, 'utf8')); return j && typeof j === 'object' ? j : {}; } catch { return {}; } };
const priceOf = (c, pr) => Number.isFinite(+pr[c.id]) && pr[c.id] !== null ? Math.max(0, Math.round(+pr[c.id])) : c.price;
const shopNames = () => { try { const j = JSON.parse(fs.readFileSync(namesFile, 'utf8')); return j && typeof j === 'object' ? j : {}; } catch { return {}; } };
// ---- Phase 3: tägliche Shop-Rotation (Server bestimmt), Pet-Level, Färben ----
const rotSt = { day: '', ends: 0, offers: [], t: 0 };
async function rotFresh(u) {
  if (!srvCfg() || Date.now() - rotSt.t < 10 * 60e3 && rotSt.ends > Date.now()) return;
  try {
    if (u && u.admin && srvTok) { const pool = CATALOG.filter(c => !c.gone && !c.plus && !c.owner && !c.excl && !p4St.plusAll.includes(c.id) && c.price > 0 && !shopHidden.includes(c.id) && !limList.some(l => l.id === c.id)).map(c => ({ id: c.id })); srvCall('/admin/rotpool', { pool }, srvTok).catch(() => {}); } // Admin-Launcher hält die Auswahl des Servers aktuell
    const r = await Promise.race([srvCall('/shop/rotation', {}, srvTok || undefined), new Promise(res => setTimeout(() => res(null), 4000))]);
    if (r && r.ok) { rotSt.day = r.day; rotSt.ends = +r.ends || 0; rotSt.offers = (r.offers || []).filter(o => CATALOG.some(c => c.id === o.id)); rotSt.t = Date.now(); }
  } catch {}
}
// Geplante Rabatte (648): stellt ein Admin auf dem Freundesserver ein, hier wird nur gelesen
const saleSt = { l: [], t: 0 };
async function salePull() { if (Date.now() - saleSt.t < 3e5 || !frAcc()) return; saleSt.t = Date.now(); try { const r = await Promise.race([srvCall('/fr/x/now', {}, srvTok), new Promise(res => setTimeout(() => res(null), 4000))]); if (r && r.ok) saleSt.l = (Array.isArray(r.sale) ? r.sale : []).slice(0, 30); } catch {} }
const saleOff = id => { const c = CATALOG.find(x => x.id === id), t = Date.now(); if (!c || c.plus || c.owner || c.excl) return 0; return Math.max(0, ...saleSt.l.filter(q => q.from <= t && q.to > t && (!q.cat || q.cat === c.cat)).map(q => Math.min(90, +q.off || 0))); };
const rotOff = id => { const s = saleOff(id); if (rotSt.ends < Date.now()) return s; const o = rotSt.offers.find(x => x.id === id); return Math.max(s, o ? Math.max(0, Math.min(90, +o.off || 0)) : 0); };
const dealPrice = (c, pr) => { const p = priceOf(c, pr), off = rotOff(c.id); return off ? Math.round(p * (100 - off) / 100) : p; };
const petSt = { user: '', pets: {}, steps: [0, 60, 300, 900, 2400], t: 0 };
async function petFresh() { if (!currentUser || !srvCfg() || !srvTok || (petSt.user === currentUser && Date.now() - petSt.t < 60000)) return; try { const r = await srvCall('/cos/petxp', {}, srvTok); if (r && r.ok) { petSt.user = currentUser; petSt.pets = r.pets || {}; petSt.steps = r.steps || petSt.steps; petSt.t = Date.now(); } } catch {} }
const petLvOf = id => (petSt.user === currentUser && petSt.pets[id] && petSt.pets[id].lv) || 1;
const PET_COLORS = [[2, '#9fd3ff', 'Frost'], [3, '#ff9ecf', 'Rosé'], [4, '#8cf5c8', 'Mint'], [5, '#ffd24a', 'Gold']]; // Farben, die Pets mit der Stufe freischalten
const dyeable = id => /^(cape|hat|wings)-g\d/.test(id) || id === 'foot-prints' || /^pet-/.test(id);
const dyeOf = u => { const d = u && u.dye && typeof u.dye === 'object' ? u.dye : {}; const own = ownedEff(u); const out = {}; for (const [id, v] of Object.entries(d)) if (own.includes(id) && dyeable(id) && v) { if (/^pet-/.test(id)) { const ok = PET_COLORS.find(p => p[1] === v.c && petLvOf(id) >= p[0]); if (ok) out[id] = { c: v.c, g: '' }; } else out[id] = { c: /^#[0-9a-f]{6}$/.test(v.c) ? v.c : '', g: /^#[0-9a-f]{6}$/.test(v.g) ? v.g : '' }; } return out; };
ipcMain.handle('shopDye', (_e, { id, c, g }) => shopWrite(u => {
  id = String(id || ''); if (!dyeable(id)) return { ok: false, error: 'Dieses Item kann man nicht färben.' }; if (!ownedEff(u).includes(id)) return { ok: false, error: 'Das besitzt du noch nicht.' };
  const hx = v => /^#[0-9a-fA-F]{6}$/.test(String(v || '')) ? String(v).toLowerCase() : ''; u.dye = u.dye && typeof u.dye === 'object' ? u.dye : {};
  if (/^pet-/.test(id) && hx(c) && !PET_COLORS.some(p => p[1] === hx(c) && petLvOf(id) >= p[0])) return { ok: false, error: 'Diese Farbe schaltet dein Pet erst mit einer höheren Stufe frei.' };
  if (!hx(c) && !hx(g)) delete u.dye[id]; else u.dye[id] = { c: hx(c), g: hx(g) }; return { ok: true };
}));

// ---- Phase 4: Erfolge, Streak, Wochenaufgabe, Cloudy+-Monatsitem, Creator-Codes, Event, Tagebuch ----
const p4St = { user: '', data: null, t: 0, ping: '', plusAll: [], achSeen: null };
const tlFile = path.join(app.getPath('userData'), 'cloudy-timeline.json');
function tlRead() { try { const a = JSON.parse(fs.readFileSync(tlFile, 'utf8')); return Array.isArray(a) ? a : []; } catch { return []; } }
function tlAdd(e) { // Tagebuch-Eintrag (nur auf diesem PC): { t, k, text, ver?, shots? }
  try { const a = tlRead(); if (e.once && a.some(x => x.k === e.k && x.user === currentUser)) return; a.unshift({ t: Date.now(), user: currentUser || '', ...e }); fs.writeFileSync(tlFile, JSON.stringify(a.slice(0, 400))); send('timeline', {}); } catch {}
}
async function p4Claim() { try { const r = await srvCall('/p4/claim', {}, srvTok); if (r && r.ok && r.coins > 0) { earnPlay(currentUser, r.coins); return r.coins; } } catch {} return 0; }
ipcMain.handle('p4State', async (_e, force) => {
  if (!currentUser || !srvCfg() || !srvTok) return null;
  if (!force && p4St.user === currentUser && p4St.data && Date.now() - p4St.t < 30000) return p4St.data;
  try {
    let bonus = 0, streakUp = 0; const today = todayStr();
    if (p4St.ping !== currentUser + today) { const pr = await srvCall('/p4/ping', { pt: Math.round((play.ms || 0) / 60000) }, srvTok); if (pr && pr.ok) { p4St.ping = currentUser + today; bonus = pr.bonus || 0; streakUp = pr.bonus ? pr.streak : 0; } }
    const r = await srvCall('/p4/state', {}, srvTok); if (!r || !r.ok) return p4St.data;
    const got = r.pend > 0 ? await p4Claim() : 0;
    const done = (r.ach || []).filter(a => a.done).map(a => a.id), seenKey = 'ach:' + currentUser;
    if (p4St.achSeen && p4St.achSeen.k === seenKey) for (const a of r.ach || []) if (a.done && !p4St.achSeen.ids.includes(a.id)) tlAdd({ k: 'ach-' + a.id, once: true, text: `Erfolg freigeschaltet: ${a.sym} ${a.name}`, en: `Achievement unlocked: ${a.sym} ${a.en}` });
    p4St.achSeen = { k: seenKey, ids: done };
    if (streakUp && [3, 7, 14, 30, 50, 100].includes(streakUp)) tlAdd({ k: 'streak' + streakUp, text: `${streakUp} Tage Login-Streak 🔥`, en: `${streakUp} day login streak 🔥` });
    p4St.user = currentUser; p4St.t = Date.now(); p4St.data = { ...r, bonus, claimed: got };
    try { const pm = await srvCall('/p4/plusmonth', {}, srvTok); if (pm && pm.ok) { p4St.plusAll = pm.all || []; p4St.data.plusMonth = pm; if (pm.got && pm.id) await srvPull(); } } catch {}
    return p4St.data;
  } catch { return p4St.data; }
});
ipcMain.handle('p4Weekly', async () => { try { const r = await srvCall('/p4/weekly', {}, srvTok); if (!r || !r.ok) return { ok: false, error: (r && r.error) || 'Fehler' }; await srvPull(); await p4Claim(); const it = CATALOG.find(c => c.id === r.item); tlAdd({ k: 'weekly', text: `Wochenaufgabe geschafft${it ? ': ' + it.name + ' bekommen' : ''} 🏆`, en: `Weekly challenge done${it ? ': got ' + it.name : ''} 🏆` }); p4St.t = 0; return { ok: true, item: r.item, state: shopWrite(() => ({}), true).state }; } catch { return { ok: false, error: 'Konto-Server nicht erreichbar.' }; } });
ipcMain.handle('p4Badge', async (_e, id) => { try { const r = await srvCall('/p4/badge', { id: String(id || '') }, srvTok); p4St.t = 0; return r && r.ok ? { ok: true } : { ok: false, error: (r && r.error) || 'Fehler' }; } catch { return { ok: false }; } });
ipcMain.handle('p4Admin', async (_e, { what, body }) => { // nur Admin: Creator-Codes, Cloudy+-Monatsitem, Event
  const P = { creator: '/admin/creator', creators: '/admin/creators', plusmonth: '/admin/plusmonth', event: '/admin/event' }[what]; if (!P || !srvTok) return { ok: false, error: 'Unbekannt.' };
  try { const r = await srvCall(P, body || {}, srvTok); const { status, ...d } = r || {}; p4St.t = 0; return { ok: status === 200, ...d }; } catch { return { ok: false, error: 'Konto-Server nicht erreichbar.' }; }
});
ipcMain.handle('timeline', () => { // Tagebuch mit Vorschaubildern der Screenshots
  const all = tlRead().filter(e => !e.user || e.user === currentUser).slice(0, 60); let thumbs = 0;
  return all.map(e => ({ ...e, shots: (e.shots || []).slice(0, 4).map(f => { let thumb = null; if (thumbs < 40 && e.ver) { try { const im = nativeImage.createFromPath(path.join(shotDir(e.ver), path.basename(f))); if (!im.isEmpty()) { thumb = im.resize({ width: 220 }).toDataURL(); thumbs++; } } catch {} } return { file: f, thumb }; }).filter(x => x.thumb) }));
});
let diaSess = null;
function diaStart(ver, server) { diaSess = { t0: Date.now(), ver: String(ver || ''), srv: server && server.host ? String(server.name || server.host).slice(0, 40) : '' }; }
function diaEnd() {
  const d = diaSess; diaSess = null; if (!d || !currentUser) return; const min = Math.round((Date.now() - d.t0) / 60000); if (min < 2) return;
  let shots = []; try { shots = fs.readdirSync(shotDir(d.ver)).filter(n => /\.(png|jpe?g)$/i.test(n)).map(n => ({ n, m: fs.statSync(path.join(shotDir(d.ver), n)).mtimeMs })).filter(x => x.m >= d.t0 - 5000).sort((a, b) => a.m - b.m).map(x => x.n).slice(0, 4); } catch {}
  const mates = brg.party ? brg.party.members.filter(n => n.toLowerCase() !== String(currentUser).toLowerCase()) : [];
  tlAdd({ k: 'play', ver: d.ver, shots, text: `${min} Minuten gespielt${d.srv ? ' auf ' + d.srv : ' (Einzelspieler)'}${mates.length ? ' mit ' + mates.join(', ') : ''}`, en: `Played ${min} minutes${d.srv ? ' on ' + d.srv : ' (singleplayer)'}${mates.length ? ' with ' + mates.join(', ') : ''}` });
}
const JR = { diamond: ['Erster Diamant gefunden 💎', 'Found your first diamond 💎', true], nether: ['Zum ersten Mal im Nether 🔥', 'First time in the Nether 🔥', true], end: ['Zum ersten Mal im End 🌌', 'First time in the End 🌌', true], win: ['Ein Spiel gewonnen 🏆', 'Won a game 🏆', false] };
const jrSeen = new Set();
function shopOf(u) {
  if (u.coins == null) u.coins = 100; if (!u.owned) u.owned = []; if (!u.equip) u.equip = {};
  for (const k of Object.keys(u.equip)) { const c = CATALOG.find(x => x.id === u.equip[k]); if (!c || (!u.admin && ((c.owner) || (c.plus && plusKnown(u) && !plusSt.on)))) delete u.equip[k]; } // entfernte Items (alte Z4-/Galaxie-Sachen) nicht mehr ausrüsten
  const nm = shopNames(), pr = shopPrices();
  return { limited: limList.map(l => { const c = CATALOG.find(x => x.id === l.id); return { ...l, name: nm[l.id] || (c && c.name) || l.id, cat: c ? c.cat : l.id.split('-')[0] }; }), catalog: CATALOG.filter(c => (!c.owner || u.admin) && (!c.gone || (u.equip || {})[c.cat] === c.id) && (u.admin || !shopHidden.includes(c.id) || (u.owned || []).includes(c.id)) && (u.admin || !limList.some(l => l.id === c.id) || (u.owned || []).includes(c.id))).map(c => { const o = nm[c.id] ? { ...c, name: nm[c.id] } : { ...c }; o.price = priceOf(c, pr); const off = rotOff(c.id); if (off) { o.was = o.price; o.price = dealPrice(c, pr); o.deal = off; } if (dyeable(c.id)) o.dye = true; if (c.excl) o.excl = c.excl; else if (p4St.plusAll.includes(c.id)) o.excl = 'plus'; if (shopHidden.includes(c.id)) o.hidden = true; return o; }), admin: !!u.admin, bundles: bundlesView(u), coins: u.admin || u.infCoins ? null : u.coins, owned: ownedEff(u), plus: plusOn(u), equip: u.equip, outfits: outfitsOf(u), dye: dyeOf(u), rotation: rotSt.ends > Date.now() ? { ends: rotSt.ends, offers: rotSt.offers } : null, pets: Object.fromEntries(CATALOG.filter(c => c.cat === 'pet').map(c => [c.id, { lv: petLvOf(c.id), min: (petSt.user === currentUser && petSt.pets[c.id] && petSt.pets[c.id].min) || 0 }])), petSteps: petSt.steps, petColors: PET_COLORS, dailyReady: !u.admin && !u.infCoins && u.daily !== todayStr() };
}
const plusSt = { user: '', on: false, t: 0 }; // Cloudy+-Stand des angemeldeten Kontos (vom Server, kurz zwischengespeichert)
async function plusFresh(force) {
  if (!currentUser || !srvCfg() || !srvTok) return plusSt.user === currentUser && plusSt.on;
  if (!force && plusSt.user === currentUser && Date.now() - plusSt.t < 60000) return plusSt.on;
  const r = await Promise.race([srvCall('/pass/state', {}, srvTok).catch(() => null), new Promise(res => setTimeout(() => res(null), 4000))]);
  if (r && r.ok) { plusSt.user = currentUser; plusSt.on = !!r.plus; plusSt.t = Date.now(); }
  return plusSt.user === currentUser && plusSt.on;
}
const plusKnown = u => plusSt.user && u && plusSt.user.toLowerCase() === String(u.name).toLowerCase() && plusSt.t > 0;
const plusOn = u => plusKnown(u) && plusSt.on;
// Besitz inkl. automatischer Items: Admin/Owner hat alles, Cloudy+ hat die Cloudy+-Kollektion (nicht kaufbar, kommt mit dem Abo)
const ownedEff = u => u.admin ? CATALOG.map(c => c.id) : [...new Set([...(u.owned || []).filter(id => !(CATALOG.find(c => c.id === id) || {}).owner), ...(plusOn(u) ? CATALOG.filter(c => c.plus).map(c => c.id) : []), ...CATALOG.filter(c => c.cat === 'emote' && !c.price).map(c => c.id)])];
// Outfits: bis zu 5 gespeicherte Kombis (Umhang, Hut, Flügel, Schild, Pet) – im Launcher und im Spiel (Cosmetics-Menü, Shift+Klick speichert)
const OUTFIT_SLOTS = ['cape', 'hat', 'wings', 'shield', 'pet'];
function outfitsOf(u) {
  const a = Array.isArray(u.outfits) ? u.outfits.slice(0, 5) : [];
  return a.map((o, i) => o && typeof o === 'object' ? { name: String(o.name || `Outfit ${i + 1}`).slice(0, 24), equip: Object.fromEntries(OUTFIT_SLOTS.filter(s => o.equip && typeof o.equip[s] === 'string' && CATALOG.some(c => c.id === o.equip[s] && c.cat === s)).map(s => [s, o.equip[s]])) } : null);
}
ipcMain.handle('outfitSave', (_e, { i, name }) => shopWrite(u => { i = Math.max(0, Math.min(4, i | 0)); const a = outfitsOf(u); while (a.length <= i) a.push(null); const eq = {}; for (const s of OUTFIT_SLOTS) if (u.equip && u.equip[s]) eq[s] = u.equip[s]; a[i] = { name: String(name || (a[i] && a[i].name) || `Outfit ${i + 1}`).slice(0, 24), equip: eq }; u.outfits = a; return { ok: true }; }));
ipcMain.handle('outfitWear', (_e, i) => shopWrite(u => { const o = outfitsOf(u)[i | 0]; if (!o) return { ok: false, error: 'Dieser Outfit-Platz ist leer.' }; const own = ownedEff(u); for (const s of OUTFIT_SLOTS) { const id = o.equip[s]; if (id && own.includes(id)) u.equip[s] = id; else delete u.equip[s]; } return { ok: true }; }));
ipcMain.handle('outfitRename', (_e, { i, name }) => shopWrite(u => { const a = outfitsOf(u); if (!a[i | 0]) return { ok: false }; a[i | 0].name = String(name || '').trim().slice(0, 24) || `Outfit ${(i | 0) + 1}`; u.outfits = a; return { ok: true }; }));
ipcMain.handle('outfitDelete', (_e, i) => shopWrite(u => { const a = outfitsOf(u); if (a[i | 0] !== undefined) a[i | 0] = null; u.outfits = a; return { ok: true }; }));
function syncCosFromGame() { // im Spiel geänderte Auswahl (Cosmetics-Menü) in dein Konto übernehmen
  try {
    const g = JSON.parse(fs.readFileSync(cosFile, 'utf8')), a = readAuth(), u = currentUser && a.users[currentUser.toLowerCase()]; if (!u || g.user !== u.name) return;
    const own = ownedEff(u), ok = id => CATALOG.some(c => c.id === id) && own.includes(id), eq = {};
    for (const [cat, id] of Object.entries(g.equip || {})) if (ok(id) && CATALOG.find(c => c.id === id).cat === cat) eq[cat] = id;
    { const q = trialOf(u); if (q && (g.equip || {})[q.cat] === q.id) { if ((u.equip || {})[q.cat]) eq[q.cat] = u.equip[q.cat]; } } // die Anprobe ist kein eigenes Teil
    u.equip = eq; if (Array.isArray(g.outfits)) u.outfits = outfitsOf({ outfits: g.outfits }); saveAuth(a); srvPush(u);
  } catch {}
}
function equipNow() { try { shopWrite(() => ({}), true); return JSON.parse(fs.readFileSync(cosFile, 'utf8')).equip || {}; } catch { return {}; } }
function shopWrite(fn, quiet) { // Änderung am Konto des angemeldeten Nutzers speichern und neuen Stand zurückgeben
  const a = readAuth(), u = currentUser && a.users[currentUser.toLowerCase()]; if (!u) return { ok: false, error: 'Bitte zuerst bei Cloudy anmelden.' };
  shopOf(u); let r; try { r = fn(u) || {}; saveAuth(a); } finally { ccWhy = null; } if (!quiet) srvPush(u); const tr = trialOf(u);
  try { fs.writeFileSync(cosFile, JSON.stringify({ user: u.name, equip: tr ? { ...u.equip, [tr.cat]: tr.id } : u.equip || {}, owned: tr ? [...ownedEff(u), tr.id] : ownedEff(u), outfits: outfitsOf(u), dye: dyeOf(u), petlv: Object.fromEntries(Object.keys(petSt.user === currentUser ? petSt.pets : {}).map(k => [k, petLvOf(k)])) })); } catch {}
  return { ...r, ok: r.ok !== false, state: shopOf(u) };
}
// 532: Ein Teil 15 Minuten im Spiel tragen. Nur auf diesem PC (andere sehen es nicht), jedes Teil einmal; die Zeit laeuft nur, waehrend Minecraft laeuft.
const trialFile = path.join(app.getPath('userData'), 'cloudy-anprobe.json'), TRIAL_MS = 15 * 60e3; let trials = (() => { try { const j = JSON.parse(fs.readFileSync(trialFile, 'utf8')); return j && typeof j === 'object' ? j : {}; } catch { return {}; } })();
const trialSave = () => { try { fs.writeFileSync(trialFile, JSON.stringify(trials)); } catch {} };
function trialOf(u) { const t = u && (trials[String(u.name).toLowerCase()] || {}).on; return t && t.left > 0 && CATALOG.some(c => c.id === t.id) && !ownedEff(u).includes(t.id) ? t : null; }
const trialView = () => { const k = currentUser && currentUser.toLowerCase(), u = k && readAuth().users[k], q = (k && trials[k]) || {}, t = u && trialOf(u); return { on: t ? { id: t.id, left: t.left } : null, used: q.used || [], run: !!mcProc }; };
ipcMain.handle('shopTrial', (_e, o) => {
  if (!o) return trialView(); const k = currentUser && currentUser.toLowerCase(), u = k && readAuth().users[k]; if (!u) return { error: 'Bitte zuerst bei Cloudy anmelden.', ...trialView() };
  const q = trials[k] ||= { used: [] }; if (o.stop) delete q.on; else { const it = CATALOG.find(c => c.id === o.id); if (!it || it.gone || it.owner || it.plus || it.excl || !['cape', 'wings', 'hat', 'shield', 'pet', 'trail', 'foot', 'winfx'].includes(it.cat) || shopHidden.includes(it.id) || limList.some(l => l.id === it.id)) return { error: 'Dieses Teil kann man nicht ausprobieren.', ...trialView() }; if (ownedEff(u).includes(it.id)) return { error: 'Das besitzt du schon.', ...trialView() }; if (q.used.includes(it.id)) return { error: 'Dieses Teil hast du schon ausprobiert.', ...trialView() }; q.used.push(it.id); q.on = { id: it.id, cat: it.cat, left: TRIAL_MS }; }
  trialSave(); shopWrite(() => ({}), true); return trialView();
});
setInterval(() => { if (!mcProc || !currentUser) return; const q = trials[currentUser.toLowerCase()]; if (!q || !q.on) return; q.on.left -= 10000; if (q.on.left <= 0) { const id = q.on.id; delete q.on; shopWrite(() => ({}), true); send('trialEnd', id); } trialSave(); }, 10000);
ipcMain.handle('ccHistory', () => { const k = currentUser && currentUser.toLowerCase(); if (!k) return []; try { ccNote(readAuth()); } catch {} return ((ccLog || {})[k] || { l: [] }).l; });
ipcMain.handle('limClaim', async (_e, { id, code }) => { // Limited-Item holen: Der Server zaehlt den Bestand und prueft den Code, der Launcher zieht die Coins ab
  if (!srvCfg() || !srvTok) return { ok: false, error: 'Limited-Items brauchen den Konto-Server und eine Anmeldung.' };
  const a = readAuth(), cu = currentUser && a.users[currentUser.toLowerCase()]; if (!cu) return { ok: false, error: 'Bitte zuerst bei Cloudy anmelden.' };
  shopOf(cu); await limPull(); const off = limList.find(l => l.id === id); if (!off) return { ok: false, error: 'Dieses Limited-Item gibt es nicht mehr.' };
  if (!cu.admin && !cu.infCoins && !cu.owned.includes(id) && off.mode === 'coins' && cu.coins < off.price) return { ok: false, error: `Dir fehlen ${off.price - cu.coins} CC.` };
  const r = await srvCall('/limited/claim', { id, code: String(code || '') }, srvTok).catch(() => null);
  if (!r) return { ok: false, error: 'Der Konto-Server ist nicht erreichbar.' };
  if (!r.ok) return { ok: false, error: r.error || 'Das hat nicht geklappt.' };
  await limPull();
  const res = shopWrite(u => { if (!u.owned.includes(id)) u.owned.push(id); if (!u.admin && !u.infCoins && r.price && !r.already) ccWhy = ['buy', id], u.coins = Math.max(0, u.coins - r.price); }, true);
  try { const a2 = readAuth(), u2 = a2.users[currentUser.toLowerCase()]; await srvPush(u2); } catch {}
  return res;
});
ipcMain.handle('limAdmin', async (_e, o) => { // Admin: Limited-Item anlegen/aendern/beenden
  const a = readAuth(), cu = currentUser && a.users[currentUser.toLowerCase()];
  if (!cu || !cu.admin) return { ok: false, error: 'Nur Admins.' };
  if (!srvCfg() || !srvTok) return { ok: false, error: 'Brauche den Konto-Server.' };
  const r = await srvCall('/admin/limited', { id: String(o.id || ''), del: !!o.del, mode: o.mode, price: o.price, stock: o.stock, code: o.code, hours: o.hours, note: o.note, reset: !!o.reset }, srvTok).catch(() => null);
  if (!r || !r.ok) return { ok: false, error: (r && r.error) || 'Der Server hat das nicht gespeichert (Server aktuell?).' };
  limList = r.items || []; return shopWrite(() => ({}));
});
ipcMain.handle('shopHide', async (_e, { id, on }) => {
  const a = readAuth(), cu = currentUser && a.users[currentUser.toLowerCase()];
  if (!cu || !cu.admin) return { ok: false, error: 'Nur Admins können Items verstecken.' };
  if (!CATALOG.some(c => c.id === id)) return { ok: false, error: 'Unbekanntes Item.' };
  if (srvCfg()) { const r = await srvCall('/admin/hide', { id, on: !!on }, srvTok).catch(() => ({})); if (!r.ok) return { ok: false, error: 'Der Server hat das nicht gespeichert (Server aktuell?).' }; setHidden(r.hidden); }
  else setHidden(shopHidden.filter(x => x !== id).concat(on ? [id] : []));
  return shopWrite(() => ({}));
});
ipcMain.handle('shopPrice', async (_e, { id, price }) => {
  const a = readAuth(), cu = currentUser && a.users[currentUser.toLowerCase()];
  if (!cu || !cu.admin) return { ok: false, error: 'Nur Admins können Preise ändern.' };
  if (!CATALOG.some(c => c.id === id)) return { ok: false, error: 'Unbekanntes Item.' };
  const v = price === null || price === '' ? null : Math.max(0, Math.min(1e6, Math.round(+price)));
  if (v !== null && !Number.isFinite(v)) return { ok: false, error: 'Bitte eine Zahl eingeben.' };
  if (srvCfg()) { const r = await srvCall('/admin/shopprice', { id, price: v }, srvTok).catch(() => ({})); if (!r.ok) return { ok: false, error: 'Der Server hat den Preis nicht gespeichert (Server aktuell?).' }; }
  return shopWrite(u => {
    const pr = shopPrices(); if (v === null) delete pr[id]; else pr[id] = v;
    try { fs.writeFileSync(pricesFile, JSON.stringify(pr, null, 1)); } catch { return { ok: false, error: 'Preis konnte nicht gespeichert werden.' }; }
  });
});
ipcMain.handle('shopRename', async (_e, { id, name }) => {
  const a = readAuth(), cu = currentUser && a.users[currentUser.toLowerCase()];
  if (!cu || !cu.admin) return { ok: false, error: 'Nur Admins können Namen ändern.' };
  if (!CATALOG.some(c => c.id === id)) return { ok: false, error: 'Unbekanntes Item.' };
  const v = String(name || '').trim().slice(0, 40);
  if (srvCfg()) { const r = await srvCall('/admin/shopname', { id, name: v }, srvTok).catch(() => ({})); if (!r.ok) return { ok: false, error: 'Der Server hat den Namen nicht gespeichert.' }; }
  return shopWrite(u => {
    const nm = shopNames(); if (v) nm[id] = v; else delete nm[id];
    try { fs.writeFileSync(namesFile, JSON.stringify(nm, null, 1)); } catch { return { ok: false, error: 'Name konnte nicht gespeichert werden.' }; }
  });
});
ipcMain.handle('shopState', async () => { await srvPull(); await Promise.all([limPull(), salePull()]); await plusFresh(); { const a0 = readAuth(), u0 = currentUser && a0.users[currentUser.toLowerCase()]; await Promise.all([rotFresh(u0), petFresh()]); } const r = shopWrite(() => ({}), true); return r.ok ? r.state : null; });
{ const _ih = ipcMain.handle.bind(ipcMain); ipcMain.handle = (n, f) => _ih(n, ['shopBuy', 'shopEquip', 'shopDaily', 'shopGift', 'limClaim'].includes(n) ? async (...a) => { await srvPull(); return f(...a); } : f); } // vor jeder Shop-Aktion den neuesten Stand vom Server holen (Geschenke, Admin-Änderungen)
async function plusNow() { // hat das angemeldete Konto gerade Cloudy+? (Server entscheidet)
  if (!currentUser || !srvCfg() || !srvTok) return false;
  const r = await srvCall('/pass/state', {}, srvTok).catch(() => null); return !!(r && r.ok && r.plus);
}
ipcMain.handle('shopBuy', async (_e, id) => {
  const pit = CATALOG.find(c => c.id === id), cu = currentUser && readAuth().users[currentUser.toLowerCase()];
  if (pit && pit.gone) return { ok: false, error: 'Dieses Item gibt es nicht mehr im Shop.' };
  if (pit && pit.owner) return { ok: false, error: 'Owner-Items kann man nicht kaufen.' };
  if (pit && pit.plus) return { ok: false, error: (await plusFresh(true)) || (cu && cu.admin) ? 'Das gehört dir schon – mit Cloudy+ ist die ganze Kollektion freigeschaltet.' : 'Die Cloudy+-Kollektion kann man nicht kaufen: Du bekommst sie automatisch mit Cloudy+.' };
  return shopBuyWrite(id);
});
const shopBuyWrite = id => shopWrite(u => {
  const it = CATALOG.find(c => c.id === id); if (!it) return { ok: false, error: 'Unbekanntes Item.' };
  if (u.admin) return {}; if (u.owned.includes(id)) return { ok: false, error: 'Das besitzt du schon.' };
  if (shopHidden.includes(id)) return { ok: false, error: 'Dieses Item ist nicht mehr erhältlich.' };
  if (limList.some(l => l.id === id)) return { ok: false, error: 'Dieses Item gibt es nur als Limited-Item (ganz unten im Shop).' };
  if (it.excl || p4St.plusAll.includes(id)) return { ok: false, error: it.excl === 'weekly' ? 'Dieses Item gibt es nur als Belohnung der Wochenaufgabe.' : 'Dieses Item gibt es nur mit Cloudy+ im jeweiligen Monat.' };
  const price = dealPrice(it, shopPrices()); // Tagesangebot: Rabatt vom Server
  if (u.infCoins) { u.owned.push(id); return {}; } // Tester: unendlich Coins, nichts wird abgezogen
  if (u.coins < price) return { ok: false, error: `Dir fehlen ${price - u.coins} CC.` };
  ccWhy = ['buy', id]; u.coins -= price; u.owned.push(id); tlAdd({ k: 'buy', text: `Gekauft: ${it.name}`, en: `Bought: ${it.name}` });
});
ipcMain.handle('bundleBuy', async (_e, id, code) => { // Limited-Pakete: Der Server zählt den Bestand (erst reservieren, bei Fehlschlag wieder freigeben)
  const bb = shopBundles()[id]; let claimed = false;
  const cu0 = currentUser && readAuth().users[currentUser.toLowerCase()];
  if (bb && cu0 && !cu0.admin && !cu0.infCoins && (cu0.coins || 0) < Math.max(0, Math.round(+bb.price || 0))) return { ok: false, error: `Dir fehlen ${Math.max(0, Math.round(+bb.price || 0)) - (cu0.coins || 0)} CC.` }; // erst Geld prüfen, dann erst Code/Bestand reservieren
  if (bb && ((bb.stock || bb.until || bb.needCode) && srvCfg() && srvTok || (!srvCfg() && bb.codes && bb.codes.length)) && !(cu0 && cu0.admin)) {
    if (!srvCfg()) { const e = (bb.codes || []).find(x => x.c === String(code || '').toUpperCase().replace(/[^A-Z0-9-]/g, '')); if (!e || e.u) return { ok: false, error: e ? 'Dieser Code wurde schon benutzt.' : 'Dieses Paket gibt es nur mit einem gültigen Code.' }; const all = shopBundles(); all[id].codes.find(x => x.c === e.c).u = currentUser || '?'; try { fs.writeFileSync(bundlesFile, JSON.stringify(all)); } catch {} }
    else {
    const c = await srvCall('/bundle/claim', { id, code: String(code || '') }, srvTok).catch(() => null);
    if (!c) return { ok: false, error: 'Der Konto-Server ist nicht erreichbar.' }; if (!c.ok) return { ok: false, error: c.error || 'Das hat nicht geklappt.' }; claimed = !c.already; }
  }
  const res = shopWrite(u => {
  const b = shopBundles()[id]; if (!b) return { ok: false, error: 'Dieses Paket gibt es nicht mehr.' };
  const items = (b.items || []).filter(x => CATALOG.some(c => c.id === x && !c.owner && !c.plus)); if (u.admin) return {};
  const missing = items.filter(x => !u.owned.includes(x)); if (!missing.length) return { ok: false, error: 'Du besitzt schon alles aus diesem Paket.' };
  if (missing.some(x => shopHidden.includes(x) || limList.some(l => l.id === x))) return { ok: false, error: 'Ein Item aus dem Paket ist nicht mehr erhältlich.' };
  const price = Math.max(0, Math.round(+b.price || 0));
  if (!u.infCoins) { if (u.coins < price) return { ok: false, error: `Dir fehlen ${price - u.coins} CC.` }; ccWhy = ['bundle', String(b.name || '').slice(0, 40)]; u.coins -= price; }
  for (const x of missing) u.owned.push(x);
});
  if (claimed && res && res.ok === false) srvCall('/bundle/claim', { id, undo: true }, srvTok).catch(() => {});
  return res;
});
ipcMain.handle('bundleAdmin', async (_e, o) => { // Admin: Paket anlegen / ändern / löschen
  const a = readAuth(), cu = currentUser && a.users[currentUser.toLowerCase()]; if (!cu || !cu.admin) return { ok: false, error: 'Nur Admins können Pakete anlegen.' };
  o = o || {}; const items = (Array.isArray(o.items) ? o.items : []).filter(x => CATALOG.some(c => c.id === x)).slice(0, 12), price = Math.max(0, Math.min(1e6, Math.round(+o.price || 0))), name = String(o.name || '').trim().slice(0, 40);
  if (!o.del && o.hide === undefined && (!name || items.length < 2)) return { ok: false, error: 'Gib einen Namen an und wähle mindestens 2 Items.' };
  let all;
  if (srvCfg()) { const r = await srvCall('/admin/bundle', { id: o.id || '', name, items, price, del: !!o.del, hide: o.hide, hidden: !!o.hidden, stock: o.stock, hours: o.hours, codes: o.codes }, srvTok).catch(() => ({})); if (!r.ok) return { ok: false, error: r.error || 'Der Server hat das nicht gespeichert (Server aktuell?).' }; all = r.bundles || {}; }
  else { all = shopBundles(); const id = String(o.id || '') || 'b' + Date.now().toString(36).slice(-6); if (o.del) delete all[id]; else if (o.hide !== undefined && all[id]) all[id].hidden = !!o.hide; else all[id] = { name, items, price, hidden: !!o.hidden, codes: String(o.codes || '').split(/[\s,;]+/).map(c => c.toUpperCase().replace(/[^A-Z0-9-]/g, '')).filter(c => c.length >= 4).map(c => ({ c, u: '' })), stock: Math.max(0, Math.round(+o.stock || 0)), until: +o.hours ? Date.now() + (+o.hours) * 3600e3 : 0, sold: 0 }; }
  try { fs.writeFileSync(bundlesFile, JSON.stringify(all)); } catch { return { ok: false, error: 'Paket konnte nicht gespeichert werden.' }; }
  return shopWrite(() => ({}), true);
});
ipcMain.handle('shopEquip', (_e, { cat, id }) => shopWrite(u => {
  if (id) { const it = CATALOG.find(c => c.id === id && c.cat === cat); if (!it || !ownedEff(u).includes(id)) return { ok: false, error: it && it.plus ? 'Dieses Item gibt es mit Cloudy+.' : 'Item nicht verfügbar.' }; u.equip[cat] = id; } else delete u.equip[cat];
  try { const k = SKIES[u.equip.sky]; cfgPatch({ skyShop: k ? { sky: [k[0], k[1]], dark: !!k[2] } : null }); } catch {}
}));
ipcMain.handle('shopDaily', () => shopWrite(u => { if (u.admin || u.infCoins || u.daily === todayStr()) return { ok: false, error: 'Heute schon abgeholt.' }; u.daily = todayStr(); ccWhy = ['daily']; u.coins += 50; }));
ipcMain.handle('shopGift', async (_e, { to, id }) => {
  to = String(to || '').trim(); id = String(id || '');
  { const gc = CATALOG.find(c => c.id === id) || {}; if (gc.plus || gc.owner) return { ok: false, error: gc.owner ? 'Owner-Items kann man nicht verschenken.' : 'Cloudy+-Items kann man nicht verschenken.' }; }
  const a0 = readAuth(), me0 = currentUser && a0.users[currentUser.toLowerCase()];
  if (!me0) return { ok: false, error: 'Bitte zuerst bei Cloudy anmelden.' };
  if (srvCfg()) {
    const r = await srvCall('/gift', { to, id }, srvTok).catch(() => null); if (!r) return { ...SRV_DOWN, ok: false };
    if (!r.ok) return { ok: false, error: r.error || 'Geschenk fehlgeschlagen.' };
    await srvPull(); return { ok: true, to: r.to, state: shopWrite(() => ({}), true).state };
  }
  const a = readAuth(), me = a.users[currentUser.toLowerCase()], rc = a.users[to.toLowerCase()];
  if (me.admin) return { ok: false, error: 'Admins besitzen schon alles.' };
  if (!rc || rc.admin) return { ok: false, error: 'Dieses Konto gibt es nicht.' };
  if (rc === me) return { ok: false, error: 'Du kannst dir nichts selbst schenken.' };
  if (!(me.owned || []).includes(id)) return { ok: false, error: 'Das besitzt du nicht.' };
  rc.owned = rc.owned || []; if (rc.owned.includes(id)) return { ok: false, error: rc.name + ' besitzt das schon.' };
  me.owned = me.owned.filter(x => x !== id); for (const k of Object.keys(me.equip || {})) if (me.equip[k] === id) delete me.equip[k];
  rc.owned.push(id); saveAuth(a); return { ok: true, to: rc.name, state: shopWrite(() => ({}), true).state };
});
ipcMain.handle('authAdminGrant', async (_e, { name, amount }) => {
  if (srvCfg()) return adminOnly() && !!(await srvCall('/admin/grant', { name, amount }, srvTok).catch(() => ({}))).ok;
  if (!adminOnly()) return false; const a = readAuth(), u = a.users[String(name).toLowerCase()]; if (!u || u.admin) return false;
  u.coins = Math.max(0, (u.coins == null ? 100 : u.coins) + (parseInt(amount, 10) || 0)); saveAuth(a); return true;
});
// Spielzeit (zählt live mit, auch wenn Cloudy zwischendurch geschlossen wird) und 5 CC pro Minute direkt während des Spielens
const playFile = path.join(app.getPath('userData'), 'playtime.json');
let play = (() => { try { const j = JSON.parse(fs.readFileSync(playFile, 'utf8')); return { ms: +j.ms || 0, last: +j.last || 0 }; } catch { return { ms: 0, last: 0 }; } })();
const playSave = () => { try { fs.writeFileSync(playFile, JSON.stringify(play)); } catch {} };
let playSess = null; // { who, t, coinMs, earned }
ipcMain.handle('playStats', () => ({ ms: play.ms, last: play.last, running: !!mcProc }));
ipcMain.handle('playSeed', (_e, { ms, last }) => { if (!play.ms && +ms > 0) { play.ms = Math.min(+ms, 1e10); play.last = +last || 0; playSave(); } return { ms: play.ms, last: play.last, running: !!mcProc }; });
function playTick(final) {
  if (!playSess) return; const now = Date.now(), d = now - playSess.t; playSess.t = now;
  play.ms += d; play.last = now; playSave(); playSess.coinMs += d; try { X9.addPlay(playSess.v || '?', d, !playSess.n); playSess.n = 1; } catch {}
  const min = Math.floor(playSess.coinMs / 60000);
  if (min >= 1 && playSess.who && playSess.earned < 600) { playSess.coinMs -= min * 60000; const gain = Math.min(min * 5, 600 - playSess.earned); playSess.earned += gain; earnPlay(playSess.who, gain); }
  if (final) playSess = null;
}
let qBeatN = 0;
setInterval(() => { if (mcProc) { if (++qBeatN % 4 === 0) qSend('/quests/beat', { srv: qsMp }); qMcTick(); if (!playSess) playSess = { who: currentUser, t: Date.now(), coinMs: 0, earned: 0 }; if (!playSess.who) playSess.who = currentUser; playTick(false); } }, 15000);
function earnPlay(who, gain) { // gain = fertige CC (max. 600 pro Sitzung)
  try {
    if (!who || gain < 1) return;
    const a = readAuth(), u = a.users[who.toLowerCase()]; if (!u || u.admin || u.infCoins) return;
    u.coins = (u.coins == null ? 100 : u.coins) + gain; ccDo(['play'], () => saveAuth(a)); srvPush(u);
    if (currentUser && currentUser.toLowerCase() === who.toLowerCase()) send('coins', { gain, state: shopOf(u) });
  } catch {}
}


// ---- Skins (Bibliothek, Spielername/Link/Datei, Upload zu Minecraft) ----
const skinDir = path.join(app.getPath('userData'), 'skins'), skinIdx = path.join(skinDir, 'index.json');
const readSkins = () => { try { return JSON.parse(fs.readFileSync(skinIdx, 'utf8')); } catch { return []; } };
const writeSkins = l => { fs.mkdirSync(skinDir, { recursive: true }); fs.writeFileSync(skinIdx, JSON.stringify(l)); };
const skinPng = id => path.join(skinDir, String(id).replace(/[^a-f0-9]/g, '') + '.png');
function addSkin(buf, name, model) {
  const ok = buf.length > 24 && buf.length < 300000 && buf.readUInt32BE(0) === 0x89504e47, w = ok && buf.readUInt32BE(16), h = ok && buf.readUInt32BE(20);
  if (!ok || w !== 64 || (h !== 64 && h !== 32)) throw new Error('Das ist kein gültiger Minecraft-Skin (PNG, 64×64 oder 64×32).');
  const id = crypto.randomBytes(6).toString('hex'); fs.mkdirSync(skinDir, { recursive: true }); fs.writeFileSync(skinPng(id), buf);
  const l = readSkins(); l.unshift({ id, name: String(name || 'Skin').slice(0, 32), model: model === 'slim' ? 'slim' : 'classic' }); writeSkins(l); return id;
}
const getBuf = async u => { const r = await fetch(u, HDR); if (!r.ok) throw new Error('Download fehlgeschlagen (' + r.status + ').'); return Buffer.from(await r.arrayBuffer()); };
ipcMain.handle('skinList', () => readSkins().filter(s => fs.existsSync(skinPng(s.id))).map(s => ({ ...s, data: 'data:image/png;base64,' + fs.readFileSync(skinPng(s.id)).toString('base64') })));
async function fetchSkinByName(name) { // Spielername → Skin-PNG über die Mojang-Server
  const n = String(name || '').trim(); if (!/^[A-Za-z0-9_]{1,16}$/.test(n)) throw new Error('Ungültiger Spielername.');
  const r = await fetch('https://api.mojang.com/users/profiles/minecraft/' + n, HDR);
  if (r.status === 404 || r.status === 204) throw new Error('Spieler nicht gefunden.'); if (!r.ok) throw new Error('Mojang antwortet nicht (' + r.status + ').');
  const p = await r.json(), pr = await (await fetch('https://sessionserver.mojang.com/session/minecraft/profile/' + p.id, HDR)).json();
  const tp = (pr.properties || []).find(x => x.name === 'textures'), sk = tp && JSON.parse(Buffer.from(tp.value, 'base64').toString()).textures.SKIN;
  if (!sk) throw new Error('Dieser Spieler hat keinen eigenen Skin.');
  return { name: p.name, model: sk.metadata && sk.metadata.model === 'slim' ? 'slim' : 'classic', buf: await getBuf(sk.url.replace(/^http:/, 'https:')) };
}
const DISCOVER = ['jeb_', 'Dinnerbone', 'Notch', 'Grumm', 'Dream', 'Technoblade', 'Philza', 'TommyInnit', 'Skeppy', 'GeorgeNotFound', 'Sapnap', 'Wilbur_Soot', 'Ranboo', 'Quackity', 'Fundy', 'Eret'];
ipcMain.handle('skinDiscover', async () => { // beliebte Skins, beim ersten Öffnen geladen und gespeichert
  const f = path.join(skinDir, 'discover.json'); let c = {}; try { c = JSON.parse(fs.readFileSync(f, 'utf8')); } catch {}
  const todo = DISCOVER.filter(n => !c[n]); let dirty = false;
  for (let i = 0; i < todo.length; i += 4) await Promise.all(todo.slice(i, i + 4).map(async n => { try { const s = await fetchSkinByName(n); c[n] = { name: s.name, model: s.model, data: 'data:image/png;base64,' + s.buf.toString('base64') }; dirty = true; } catch {} }));
  if (dirty) { fs.mkdirSync(skinDir, { recursive: true }); fs.writeFileSync(f, JSON.stringify(c)); }
  return DISCOVER.filter(n => c[n]).map(n => c[n]);
});
ipcMain.handle('skinAddName', async (_e, name) => {
  try { const s = await fetchSkinByName(name); addSkin(s.buf, s.name, s.model); return { ok: true }; } catch (e) { return { ok: false, error: String(e.message || e) }; }
});
ipcMain.handle('skinAddNameOld', async (_e, name) => {
  try {
    const n = String(name || '').trim(); if (!/^[A-Za-z0-9_]{1,16}$/.test(n)) return { ok: false, error: 'Ungültiger Spielername.' };
    const r = await fetch('https://api.mojang.com/users/profiles/minecraft/' + n, HDR);
    if (r.status === 404 || r.status === 204) return { ok: false, error: 'Spieler nicht gefunden.' }; if (!r.ok) throw new Error('Mojang antwortet nicht (' + r.status + ').');
    const p = await r.json(), pr = await (await fetch('https://sessionserver.mojang.com/session/minecraft/profile/' + p.id, HDR)).json();
    const tp = (pr.properties || []).find(x => x.name === 'textures'), sk = tp && JSON.parse(Buffer.from(tp.value, 'base64').toString()).textures.SKIN;
    if (!sk) return { ok: false, error: 'Dieser Spieler hat keinen eigenen Skin.' };
    addSkin(await getBuf(sk.url.replace(/^http:/, 'https:')), p.name, sk.metadata && sk.metadata.model); return { ok: true };
  } catch (e) { return { ok: false, error: String(e.message || e) }; }
});
ipcMain.handle('skinAddUrl', async (_e, url) => {
  try {
    if (!/^https?:\/\//i.test(url)) return { ok: false, error: 'Bitte einen Link mit https:// eingeben.' };
    addSkin(await getBuf(url), decodeURIComponent((new URL(url).pathname.split('/').pop() || 'Skin').replace(/\.png$/i, '')), 'classic'); return { ok: true };
  } catch (e) { return { ok: false, error: /gültiger/.test(e.message) ? 'Der Link ist kein direkter Skin (PNG 64×64). Lade das Bild auf der Website herunter und nutze „PNG laden“.' : String(e.message || e) }; }
});
ipcMain.handle('skinPick', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Skin auswählen', filters: [{ name: 'PNG', extensions: ['png'] }], properties: ['openFile', 'multiSelections'] });
  if (r.canceled) return { ok: false, cancel: true };
  try { r.filePaths.forEach(f => addSkin(fs.readFileSync(f), path.basename(f).replace(/\.png$/i, ''), 'classic')); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('skinRemove', (_e, id) => { writeSkins(readSkins().filter(s => s.id !== id)); fs.rmSync(skinPng(id), { force: true }); });
ipcMain.handle('skinModel', (_e, { id, model }) => { writeSkins(readSkins().map(s => s.id === id ? { ...s, model: model === 'slim' ? 'slim' : 'classic' } : s)); });
ipcMain.handle('skinApply', async (_e, id) => {
  const s = readSkins().find(x => x.id === id); if (!s) return { ok: false, error: 'Skin nicht gefunden.' };
  if (!readAcc()) return { ok: false, error: 'Zum Hochladen brauchst du ein Microsoft-Konto (Einstellungen → Konto). Mit einem Offline-Konto kann Minecraft keine eigenen Skins zeigen.' };
  if (!msmc) return { ok: false, error: 'Paket fehlt: führe im Cloudy-Ordner „npm install msmc“ aus.' };
  try {
    const mc = await msAuth(), fd = new FormData();
    fd.append('variant', s.model === 'slim' ? 'slim' : 'classic'); fd.append('file', new Blob([fs.readFileSync(skinPng(s.id))], { type: 'image/png' }), 'skin.png');
    const r = await fetch('https://api.minecraftservices.com/minecraft/profile/skins', { method: 'POST', headers: { Authorization: 'Bearer ' + mc.access_token, 'User-Agent': HDR.headers['User-Agent'] }, body: fd });
    if (!r.ok) return { ok: false, error: 'Minecraft hat den Skin abgelehnt (' + r.status + ').' };
    return { ok: true };
  } catch (e) { return { ok: false, error: 'Upload fehlgeschlagen: ' + String(e.message || e) }; }
});

// ---- Eigener Minecraft-Server auf diesem PC ----
const srvRoot = path.join(app.getPath('userData'), 'servers');
let srvProc = null, srvInfo = null, srvStopTimer = null;
const lanIps = () => { const o = []; for (const l of Object.values(os.networkInterfaces())) for (const a of l || []) if (a.family === 'IPv4' && !a.internal) o.push(a.address); return o; };
// ---- Handy-Fernsteuerung (Standard: aus). Der Browser (z. B. iPhone-Safari) bekommt dieselbe Oberflaeche und ruft die Funktionen des PCs auf. Nur Heimnetz, nur mit PIN. ----
const HANDY = require('./lib/handy')({ root, x9: X9, tripFile: X9.tripFile, send, dataDir: app.getPath('userData') }); // Handy als zweiter Bildschirm
X9.phoneNotes = a => HANDY.api.notes(a || {}); // Notizzettel auf PC und Handy gleich halten
const remote = require('./lib/remote').create({ root: __dirname, handlers: REMOTE_H, stateFile: path.join(app.getPath('userData'), 'cloudy-remote.json'), handy: HANDY });
remoteBus = (ch, d) => remote.broadcast(ch, d);
const remoteView = () => { const s = remote.state(); return { on: s.on, pin: s.pin, devices: s.devices, urls: s.on ? lanIps().map(ip => `http://${ip}:${s.port}`) : [] }; };
ipcMain.handle('remoteGet', () => remoteView());
ipcMain.handle('lanInfo', () => ({ ips: lanIps() }));
// ---- Streaming aufs Handy: Sunshine (Server am PC) einrichten; Moonlight (Handy) koppelt per PIN, die hier eingegeben wird. Nur Windows automatisch. ----
const streamFile = path.join(app.getPath('userData'), 'cloudy-stream.json');
const SUN_WIN = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Sunshine', 'sunshine.exe');
const BREW = ['/opt/homebrew/bin/brew', '/usr/local/bin/brew'].find(p => fs.existsSync(p));
const sunExe = () => process.platform === 'win32' ? (fs.existsSync(SUN_WIN) ? SUN_WIN : '') : process.platform === 'darwin' ? (['/opt/homebrew/bin/sunshine', '/usr/local/bin/sunshine'].find(p => fs.existsSync(p)) || '') : '';
const streamCreds = () => { try { const j = JSON.parse(fs.readFileSync(streamFile, 'utf8')); return j.user && j.pass ? j : null; } catch { return null; } };
function sunReq(method, p, body, c) { // Sunshine hat ein selbst signiertes Zertifikat auf localhost
  return new Promise(res => {
    const d = body ? JSON.stringify(body) : null;
    const r = require('https').request({ host: '127.0.0.1', port: 47990, path: p, method, rejectUnauthorized: false, timeout: 5000,
      headers: { ...(c ? { Authorization: 'Basic ' + Buffer.from(c.user + ':' + c.pass).toString('base64') } : {}), ...(d ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d) } : {}) } },
      rs => { let b = ''; rs.on('data', x => b += x); rs.on('end', () => res({ status: rs.statusCode, body: b })); });
    r.on('error', () => res(null)); r.on('timeout', () => { r.destroy(); res(null); }); if (d) r.write(d); r.end();
  });
}
const sunUp = async () => { const r = await sunReq('GET', '/api/config', null, streamCreds()); return !!(r && r.status === 200); };
const runWait = (cmd, args, ms) => new Promise(res => { let done = false; const f = c => { if (!done) { done = true; res(c); } }; try { const p = spawn(cmd, args, { windowsHide: true, stdio: 'ignore' }); p.on('error', () => f(-1)); p.on('exit', c => f(c)); setTimeout(() => { try { p.kill(); } catch {} f(-2); }, ms); } catch { f(-1); } });
ipcMain.handle('streamStatus', async () => ({ win: process.platform === 'win32' || process.platform === 'darwin', installed: !!sunExe(), ready: !!streamCreds() && await sunUp() }));
ipcMain.handle('streamSetup', async () => {
  const win = process.platform === 'win32', mac = process.platform === 'darwin';
  if (!win && !mac) return { ok: false, error: 'Die automatische Einrichtung gibt es nur unter Windows und macOS. Installiere Sunshine von der Projektseite und folge den Schritten.' };
  try {
    let exe = sunExe();
    if (!exe) {
      send('streamProgress', win ? 'Sunshine wird installiert … (Windows fragt evtl. nach Administrator-Rechten: bitte „Ja“)' : 'Sunshine wird installiert … (das kann ein paar Minuten dauern)');
      if (win) {
        const c = await runWait('winget', ['install', '-e', '--id', 'LizardByte.Sunshine', '--silent', '--accept-package-agreements', '--accept-source-agreements'], 15 * 60 * 1000);
        if (c === -1) return { ok: false, error: 'winget wurde nicht gefunden. Lade Sunshine über den Knopf unten herunter und installiere es von Hand.' };
        if (!sunExe()) return { ok: false, error: 'Die Installation von Sunshine hat nicht geklappt (Code ' + c + '). Lade Sunshine über den Knopf unten herunter.' };
      } else {
        if (!BREW) return { ok: false, error: 'Dafür braucht der Mac „Homebrew“ (brew.sh). Installiere es einmal von dort und drücke den Knopf dann nochmal.' };
        const c = await runWait(BREW, ['install', 'lizardbyte/homebrew/sunshine'], 25 * 60 * 1000);
        if (!sunExe()) return { ok: false, error: 'Die Installation von Sunshine über Homebrew hat nicht geklappt (Code ' + c + ').' };
      }
      exe = sunExe();
    }
    send('streamProgress', 'Zugangsdaten werden angelegt …');
    let c = streamCreds(); if (!c) { c = { user: 'cloudy', pass: crypto.randomBytes(9).toString('hex') }; fs.writeFileSync(streamFile, JSON.stringify(c), { mode: 0o600 }); }
    await runWait(exe, ['--creds', c.user, c.pass], 30000);
    if (!(await sunUp())) {
      send('streamProgress', 'Sunshine wird gestartet …');
      await (win ? runWait('taskkill', ['/IM', 'sunshine.exe', '/F'], 10000) : runWait('pkill', ['-x', 'sunshine'], 10000));
      try { spawn(exe, [], { detached: true, stdio: 'ignore', windowsHide: true, cwd: path.dirname(exe) }).unref(); } catch {}
      for (let i = 0; i < 25 && !(await sunUp()); i++) await wait(1000);
    }
    if (!(await sunUp())) return { ok: false, error: 'Sunshine läuft, aber Cloudy kommt nicht hinein. Öffne unten die Sunshine-Oberfläche und lege dort selbst einen Benutzer an.' };
    return { ok: true, mac };
  } catch (e) { return { ok: false, error: 'Fehler: ' + String(e && e.message || e).slice(0, 120) }; }
});
ipcMain.handle('streamPair', async (_e, pin) => { // PIN aus Moonlight (Handy) an Sunshine geben
  pin = String(pin || '').replace(/\D/g, ''); if (pin.length !== 4) return { ok: false, error: 'Die PIN hat 4 Ziffern.' };
  const r = await sunReq('POST', '/api/pin', { pin, name: 'Handy' }, streamCreds());
  if (!r) return { ok: false, error: 'Sunshine antwortet nicht. Erst „Streaming einrichten“ drücken.' };
  let j = {}; try { j = JSON.parse(r.body); } catch {}
  return r.status === 200 && j.status !== false ? { ok: true } : { ok: false, error: 'Sunshine hat die PIN nicht angenommen. Ist die PIN noch auf dem Handy zu sehen?' };
});
ipcMain.handle('remoteSet', async (_e, o) => {
  o = o || {};
  if (o.revoke) remote.revokeAll();
  if (o.newPin) remote.newPin();
  if (o.on === true) { const r = await remote.start(); if (!r.ok) return { ok: false, error: r.error, ...remoteView() }; }
  if (o.on === false) remote.stop();
  return { ok: true, ...remoteView() };
});
app.whenReady().then(() => { if (remote.wasOn()) remote.start().catch(() => {}); }).catch(() => {});
const srvState = () => ({ running: !!srvProc, ready: !!(srvInfo && srvInfo.ready), type: srvInfo && srvInfo.type, version: srvInfo && srvInfo.version, port: srvInfo && srvInfo.port, ips: lanIps() });
const NET = require('./lib/net');
const srvDir = (v, type) => path.join(srvRoot, String(v).replace(/[^\w.-]/g, '') + (type === 'paper' ? '-paper' : ''));
let presTimer = null;
async function presence(on) { // Freunde im Freundesserver sehen deinen Server und können mit einem Klick beitreten
  const c = frConn(); if (!c) return; try { const pub = await NET.publicIp(); await frFetch(c.url, 'POST', '/presence', on && srvInfo ? { port: srvInfo.port, version: srvInfo.version, hosts: [...(pub ? [pub] : []), ...lanIps()] } : { port: 0 }, c.token); } catch {} }
ipcMain.handle('serverStatus', () => srvState());
// ---- Server-Browser (Phase 5): Minecraft "Server List Ping" – Spieler, Ping, Version, Beschreibung, Bild. Nur lesen, kein Beitritt. ----
const slpCache = new Map();
function slp(host, port) {
  return new Promise(async res => {
    const net = require('net'), dns = require('dns').promises; let h = host, p = port || 25565, done = false;
    try { if (!port) { const r = await Promise.race([dns.resolveSrv('_minecraft._tcp.' + host), new Promise((_, j) => setTimeout(() => j(new Error('t')), 1500))]); if (r && r[0]) { h = r[0].name; p = r[0].port; } } } catch {}
    const vi = n => { const b = []; do { let x = n & 0x7f; n >>>= 7; if (n) x |= 0x80; b.push(x); } while (n); return Buffer.from(b); };
    const pk = (...parts) => { const body = Buffer.concat(parts); return Buffer.concat([vi(body.length), body]); };
    const hb = Buffer.from(host, 'utf8'), pb = Buffer.alloc(2); pb.writeUInt16BE(p);
    const t0 = Date.now(); const so = net.connect({ host: h, port: p }); let buf = Buffer.alloc(0), conMs = 0;
    const fin = v => { if (done) return; done = true; try { so.destroy(); } catch {} res(v); };
    so.setTimeout(4000, () => fin({ ok: false, error: 'Zeitüberschreitung' })); so.on('error', e => fin({ ok: false, error: e.code || 'Fehler' }));
    so.on('connect', () => { conMs = Date.now() - t0; so.write(pk(vi(0), vi(769), vi(hb.length), hb, pb, vi(1))); so.write(pk(vi(0))); });
    so.on('data', d => {
      buf = Buffer.concat([buf, d]); if (buf.length > 2e6) return fin({ ok: false, error: 'zu groß' });
      try { let o = 0; const rv = () => { let n = 0, sh = 0, b; do { if (o >= buf.length) throw new Error('more'); b = buf[o++]; n |= (b & 0x7f) << sh; sh += 7; } while (b & 0x80); return n; };
        const len = rv(); if (buf.length < o + len) return; rv(); const sl = rv(); const j = JSON.parse(buf.slice(o, o + sl).toString('utf8'));
        const txt = x => typeof x === 'string' ? x : x ? (x.text || '') + (Array.isArray(x.extra) ? x.extra.map(txt).join('') : '') : '';
        fin({ ok: true, ping: conMs, online: (j.players && j.players.online) || 0, max: (j.players && j.players.max) || 0, version: String((j.version && j.version.name) || '').slice(0, 40), motd: txt(j.description).replace(/§./g, '').slice(0, 160), icon: /^data:image\/png;base64,/.test(j.favicon || '') && j.favicon.length < 40000 ? j.favicon : '' });
      } catch (e) { if (e.message !== 'more') fin({ ok: false, error: 'Antwort unlesbar' }); }
    });
  });
}
ipcMain.handle('srvBrowse', async (_e, list) => {
  const L0 = (Array.isArray(list) ? list : []).slice(0, 30).filter(x => x && /^[A-Za-z0-9.\-]{3,80}$/.test(String(x.host || ''))); const now = Date.now();
  return Promise.all(L0.map(async x => { const k = x.host + ':' + (x.port || ''); const c = slpCache.get(k); if (c && now - c.t < 60000) return { host: x.host, ...c.v }; const v = await slp(x.host, +x.port || 0); slpCache.set(k, { t: now, v }); return { host: x.host, ...v }; }));
});
ipcMain.handle('serverFolder', (_e, v, type) => { const d = srvDir(v, type); fs.mkdirSync(d, { recursive: true }); return shell.openPath(d); });
let srvStarting = false; // ein Doppelklick während des Downloads darf keinen zweiten Server starten
ipcMain.handle('serverStart', async (_e, { version, ram = 2, port = 25565, online = false, eula, motd, type = 'vanilla' }) => {
  type = type === 'paper' ? 'paper' : 'vanilla';
  if (srvProc) return { ok: false, error: 'Der Server läuft schon.' };
  if (srvStarting) return { ok: false, error: 'Der Server wird schon gestartet.' };
  if (!eula) return { ok: false, error: 'Bitte akzeptiere die Minecraft-EULA.' };
  version = String(version || '').replace(/[^\w.-]/g, ''); port = parseInt(port, 10) || 25565;
  if (!version) return { ok: false, error: 'Wähle eine Version.' };
  if (port < 1024 || port > 65535) return { ok: false, error: 'Der Port muss zwischen 1024 und 65535 liegen.' };
  srvStarting = true;
  try {
    const dir = srvDir(version, type); fs.mkdirSync(dir, { recursive: true });
    const jar = path.join(dir, 'server.jar');
    if (!fs.existsSync(jar) && type === 'paper') {
      send('serverState', { status: 'Lade Paper-Server (für Plugins) …' });
      const bs = (await getJSON(`https://api.papermc.io/v2/projects/paper/versions/${version}/builds`)).builds; if (!bs || !bs.length) throw new Error('Für diese Version gibt es keinen Paper-Server (Plugins).');
      const b = bs[bs.length - 1]; await download(`https://api.papermc.io/v2/projects/paper/versions/${version}/builds/${b.build}/downloads/${b.downloads.application.name}`, jar);
      fs.mkdirSync(path.join(dir, 'plugins'), { recursive: true });
    } else if (!fs.existsSync(jar)) {
      send('serverState', { status: 'Lade Server-Datei …' });
      const entry = (await getJSON('https://launchermeta.mojang.com/mc/game/version_manifest_v2.json')).versions.find(v => v.id === version);
      if (!entry) throw new Error('Version nicht gefunden.');
      const meta = await getJSON(entry.url); if (!meta.downloads || !meta.downloads.server) throw new Error('Für diese Version gibt es keinen Server.');
      await download(meta.downloads.server.url, jar);
    }
    fs.writeFileSync(path.join(dir, 'eula.txt'), 'eula=true\n');
    const pf = path.join(dir, 'server.properties'), props = {};
    try { fs.readFileSync(pf, 'utf8').split('\n').forEach(l => { const m = /^([^#=]+)=(.*)$/.exec(l.trim()); if (m) props[m[1]] = m[2]; }); } catch {}
    Object.assign(props, { 'server-port': String(port), 'online-mode': String(!!online), motd: String(motd || 'Cloudy Server').replace(/[\r\n]/g, ' ').slice(0, 60) });
    fs.writeFileSync(pf, Object.entries(props).map(([k, v]) => k + '=' + v).join('\n') + '\n');
    send('serverState', { status: 'Prüfe Java …' });
    let java = await ensureJava(version); if (IS_WIN) java = java.replace(/javaw\.exe$/i, 'java.exe');
    const proc = spawn(java, [`-Xmx${Math.max(1, Math.min(16, +ram || 2))}G`, '-Xms512M', '-jar', 'server.jar', 'nogui'], { cwd: dir, windowsHide: true });
    srvProc = proc; srvInfo = { version, port, type, ready: false };
    const on = d => String(d).split('\n').map(l => l.trimEnd()).filter(Boolean).forEach(l => { send('serverLog', l); if (/Done \(/.test(l) && srvInfo && !srvInfo.ready) { srvInfo.ready = true; send('serverState', srvState()); presence(true); clearInterval(presTimer); presTimer = setInterval(() => presence(true), 10000); } });
    NET.upnpMap(port).then(r => send('serverLog', r.ok ? '[Cloudy] Port automatisch im Router freigegeben (UPnP).' : `[Cloudy] Keine automatische Port-Freigabe (${r.why}). Nur im selben Netzwerk erreichbar, sonst Port ${port} im Router freigeben.`));
    proc.stdout.on('data', on); proc.stderr.on('data', on);
    proc.on('error', e => send('serverLog', 'Fehler: ' + e.message));
    proc.on('close', code => { if (srvProc === proc) { srvProc = null; srvInfo = null; clearTimeout(srvStopTimer); clearInterval(presTimer); presence(false); } send('serverLog', `Server beendet (Code ${code}).`); send('serverState', srvState()); });
    send('serverState', srvState());
    return { ok: true };
  } catch (e) { send('serverState', { ...srvState(), status: String(e.message || e) }); return { ok: false, error: String(e.message || e) }; }
  finally { srvStarting = false; }
});
// Server sauber beenden: „stop“ schicken und warten, bis er die Welt gespeichert hat. Erst nach 90 Sekunden wird er hart beendet
function stopServer() {
  const p = srvProc; if (!p) return Promise.resolve(); if (p.cloudyStop) return p.cloudyStop;
  return p.cloudyStop = new Promise(ok => { const t = setTimeout(() => { try { p.kill(); } catch {} ok(); }, 90000); p.once('close', () => { clearTimeout(t); ok(); }); try { p.stdin.write('stop\n'); } catch {} });
}
ipcMain.handle('serverStop', () => { if (!srvProc) return false; stopServer(); return true; });
ipcMain.handle('serverCmd', (_e, c) => { if (srvProc && /^[^\r\n]{1,200}$/.test(String(c))) { try { srvProc.stdin.write(c + '\n'); return true; } catch {} } return false; });

// ---- Plugins für den eigenen Server (Paper) ----
ipcMain.handle('pluginSearch', async (_e, { q, version, offset }) => {
  try {
    const facets = encodeURIComponent(JSON.stringify([['project_type:mod'], ['categories:paper'], [`versions:${version || '1.21.4'}`]]));
    const d = await getJSON(`https://api.modrinth.com/v2/search?query=${encodeURIComponent(q || '')}&facets=${facets}&limit=20&offset=${Math.max(0, Math.min(2000, (+offset || 0) | 0))}`);
    return d.hits.map(h => ({ id: h.project_id, title: h.title, desc: h.description, icon: h.icon_url, downloads: h.downloads, author: h.author }));
  } catch { return []; }
});
ipcMain.handle('pluginInstall', async (_e, { id, version }) => {
  try {
    const dir = path.join(srvDir(version, 'paper'), 'plugins'); fs.mkdirSync(dir, { recursive: true });
    const vers = await getJSON(`https://api.modrinth.com/v2/project/${encodeURIComponent(id)}/version?game_versions=${encodeURIComponent(JSON.stringify([version]))}&loaders=${encodeURIComponent('["paper","spigot","bukkit","purpur"]')}`);
    const v = vers.find(x => x.version_type === 'release') || vers[0]; if (!v) return { ok: false, error: 'Für diese Version gibt es kein passendes Plugin.' };
    const f = v.files.find(x => x.primary) || v.files[0]; await download(f.url, path.join(dir, path.basename(f.filename)));
    try { const pr = await getJSON(`https://api.modrinth.com/v2/project/${encodeURIComponent(id)}`), mf = path.join(dir, '.cloudy-icons.json'); let m = {}; try { m = JSON.parse(fs.readFileSync(mf, 'utf8')); } catch {} m[path.basename(f.filename)] = { icon: pr.icon_url || null, title: pr.title }; fs.writeFileSync(mf, JSON.stringify(m)); } catch {}
    for (const d of v.dependencies || []) if (d.dependency_type === 'required' && d.project_id) {
      try { const dv = (await getJSON(`https://api.modrinth.com/v2/project/${d.project_id}/version?game_versions=${encodeURIComponent(JSON.stringify([version]))}&loaders=${encodeURIComponent('["paper","spigot","bukkit"]')}`))[0]; if (dv) { const df = dv.files.find(x => x.primary) || dv.files[0]; await download(df.url, path.join(dir, path.basename(df.filename))); } } catch {}
    }
    return { ok: true };
  } catch (e) { return { ok: false, error: 'Download fehlgeschlagen.' }; }
});
ipcMain.handle('pluginIcons', (_e, version) => { try { return JSON.parse(fs.readFileSync(path.join(srvDir(version, 'paper'), 'plugins', '.cloudy-icons.json'), 'utf8')); } catch { return {}; } });
ipcMain.handle('pluginList', (_e, version) => { try { return fs.readdirSync(path.join(srvDir(version, 'paper'), 'plugins')).filter(f => /\.jar$/i.test(f)); } catch { return []; } });
ipcMain.handle('pluginRemove', (_e, { version, file }) => { try { fs.rmSync(path.join(srvDir(version, 'paper'), 'plugins', path.basename(String(file))), { force: true }); } catch {} return true; });

// ---- Freunde: Freundesserver hosten (lib/relay.js) und mit einem Server verbinden ----
const RELAY_PORT = 7777;
let relaySrv = null;
const frFile = path.join(app.getPath('userData'), 'friends-conn.json');
const frConn = () => { try { return JSON.parse(fs.readFileSync(frFile, 'utf8')); } catch { return null; } };
const relayState = async () => { const pub = await NET.publicIp(), lan = lanIps(); return { running: !!relaySrv, port: RELAY_PORT, ips: lan, code: relaySrv ? NET.encodeCode(pub, lan[0], RELAY_PORT) : '', pub }; };
ipcMain.handle('frHostStatus', () => relayState());
ipcMain.handle('frHost', (_e, on) => new Promise(res => {
  if (!on) { if (relaySrv) relaySrv.close(); relaySrv = null; return relayState().then(s => res({ ok: true, ...s })); }
  if (relaySrv) return relayState().then(s => res({ ok: true, ...s }));
  const s = require('./lib/relay').create({ file: path.join(app.getPath('userData'), 'relay-data.json') });
  s.on('error', e => res({ ok: false, error: e.code === 'EADDRINUSE' ? `Port ${RELAY_PORT} ist schon belegt.` : e.message }));
  s.listen(RELAY_PORT, '0.0.0.0', () => { relaySrv = s; NET.upnpMap(RELAY_PORT).catch(() => {}); relayState().then(st => res({ ok: true, ...st })); });
}));
const frUrl = u => { u = String(u || '').trim().replace(/\/+$/, ''); if (!u) return ''; if (!/^https?:\/\//i.test(u)) u = 'http://' + u; if (!/:\d+$/.test(u)) u += ':' + RELAY_PORT; return u; };
async function frFetch(base, method, p, body, token) {
  const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', 'x-token': token || '' }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(6000) });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}
const frAcc = () => !!(srvCfg() && srvTok && currentUser); // Freunde & Chat laufen über den Konto-Server (kein Freundesserver nötig)
ipcMain.handle('frConn', () => { if (frAcc()) return { connected: true, account: true, url: 'Cloudy', name: currentUser }; const c = frConn(); return c ? { connected: true, url: c.url, name: c.name } : { connected: false, me: currentUser }; });
async function frResolve(url) { // Adresse ODER Freundescode -> Basis-URL
  const code = NET.decodeCode(String(url || '').trim()); if (!code || !/^\s*cld/i.test(String(url))) return frUrl(url);
  for (const h of [...code.hosts].reverse()) { try { const r = await frFetch(`http://${h}:${code.port}`, 'GET', '/ping'); if (r.data && r.data.cloudy) return `http://${h}:${code.port}`; } catch {} }
  return '';
}
ipcMain.handle('srvShareCode', async (_e, { port }) => { const p = Math.max(1, Math.min(65535, +port || 25565)); try { const pub = await NET.publicIp(), lan = lanIps(); return { ok: true, code: NET.encodeCode(pub, lan[0], p) }; } catch { return { ok: false }; } });
ipcMain.handle('srvCodeJoin', async (_e, code) => { const c = NET.decodeCode(String(code || '').trim()); if (!c) return { ok: false, error: 'Der Server-Code ist ungültig.' }; for (const h of [...c.hosts].reverse()) if (await NET.tcpCheck(h, c.port)) return { ok: true, host: h, port: c.port }; return { ok: false, error: 'Der Server ist von hier nicht erreichbar. Der Besitzer muss seinen Server gestartet haben (und der Port muss frei sein).' }; });
ipcMain.handle('frJoin', async (_e, { hosts = [], port }) => { for (const h of [...hosts].reverse()) if (/^[\d.]+$/.test(h) && await NET.tcpCheck(h, port)) return { ok: true, host: h, port }; return { ok: false, error: 'Der Server ist von hier nicht erreichbar (der Gastgeber braucht eine Port-Freigabe).' }; });
ipcMain.handle('frConnect', async (_e, { url, name, pass, mode }) => {
  const base = await frResolve(url); if (!base) return { ok: false, error: String(url || '').trim() ? 'Der Freundesserver ist nicht erreichbar. Prüfe Code und Port.' : 'Trage den Freundescode oder die Adresse ein.' };
  try {
    const r = await frFetch(base, 'POST', mode === 'register' ? '/register' : '/login', { name, pass });
    if (r.status !== 200) return { ok: false, error: r.data.error || 'Anmeldung fehlgeschlagen.' };
    fs.writeFileSync(frFile, JSON.stringify({ url: base, token: r.data.token, name: r.data.name })); return { ok: true };
  } catch { return { ok: false, error: 'Der Freundesserver ist nicht erreichbar. Prüfe Adresse und Port.' }; }
});
ipcMain.handle('frDisconnect', () => { fs.rmSync(frFile, { force: true }); });
ipcMain.handle('frApi', async (_e, { method = 'GET', path: p, body }) => {
  if (frAcc()) {
    try {
      const u = new URL(p, 'http://x'), b = { ...(body || {}) }; u.searchParams.forEach((v, k) => { b[k] = v; });
      const r = await srvCall('/fr' + u.pathname, b, srvTok);
      if (r.status === 401 || r.status === 403) return { ok: false, error: r.error || 'Bitte neu anmelden.' };
      if (r.status === 404 && !r.error) return { ok: false, error: 'Der Konto-Server kennt Freunde noch nicht – bitte die neue app.js einspielen.' };
      const { status, ...data } = r; return { ok: status === 200, data, error: r.error };
    } catch { return { ok: false, offline: true, error: 'Konto-Server nicht erreichbar.' }; }
  }
  const c = frConn(); if (!c) return { ok: false, auth: true };
  try {
    const r = await frFetch(c.url, method, p, body, c.token);
    if (r.status === 401) { fs.rmSync(frFile, { force: true }); return { ok: false, auth: true }; }
    return { ok: r.status === 200, data: r.data, error: r.data.error };
  } catch { return { ok: false, offline: true, error: 'Freundesserver nicht erreichbar.' }; }
});
app.on('before-quit', e => { if (srvProc) { e.preventDefault(); try { win && win.hide(); } catch {} stopServer().then(() => app.quit()); return; } try { discord.stop(); } catch {} try { if (relaySrv) relaySrv.close(); } catch {} });

// Java 19+ : Klassen-Archiv (CDS) beim ersten Beenden anlegen, danach startet Minecraft deutlich schneller
// Abgebrochene Downloads erkennen: eine .jar ohne ZIP-Ende ("zip END header not found") wird gelöscht und beim Start neu geladen
const jarOk = new Map(); // schon geprüfte Dateien (Größe und Änderungszeit): werden in dieser Sitzung nicht noch einmal gelesen
function purgeBrokenJars(dir, depth = 0) {
  let n = 0; if (depth > 12) return n;
  let es = []; try { es = fs.readdirSync(dir, { withFileTypes: true }); } catch { return n; }
  for (const e of es) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { n += purgeBrokenJars(f, depth + 1); continue; }
    if (!/\.jar$/i.test(e.name)) continue;
    try {
      const s = fs.statSync(f), sz = s.size, mark = sz + ':' + s.mtimeMs; if (jarOk.get(f) === mark) continue; let ok = sz >= 22;
      if (ok) { const len = Math.min(sz, 65557), b = Buffer.alloc(len), fd = fs.openSync(f, 'r'); try { fs.readSync(fd, b, 0, len, sz - len); } finally { fs.closeSync(fd); } ok = b.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])) >= 0; }
      if (!ok) { fs.rmSync(f, { force: true }); jarOk.delete(f); n++; } else jarOk.set(f, mark);
    } catch {}
  }
  return n;
}
const FAST_FLAGS = ['-XX:-UsePerfData', '-XX:+DisableAttachMechanism', '-Dlog4j2.disable.jmx=true', '-Djava.net.preferIPv4Stack=true']; // kleinere Startarbeit der JVM
function cdsFlags(version, safe) {
  try {
    if (safe) return [];
    if (javaMajorNow < 19) return FAST_FLAGS;
    const d = path.join(app.getPath('userData'), 'cds'); fs.mkdirSync(d, { recursive: true });
    return [...FAST_FLAGS, '-Xlog:cds=off', '-Xlog:cds+dynamic=off', '-XX:+AutoCreateSharedArchive', '-XX:SharedArchiveFile=' + path.join(d, `mc-${String(version).replace(/[^\w.~-]/g, '_')}-j${javaMajorNow}.jsa`)];
  } catch { return []; }
}

// ---- Spotify-App: Titel lesen und steuern (der volle Song läuft in der Spotify-App, Cloudy zeigt und steuert ihn) ----
const { execFile } = require('child_process');
const mediaNowLocal = () => new Promise(res => {
  const none = { running: false, playing: false };
  try {
    if (IS_WIN) {
      execFile('tasklist', ['/v', '/fi', 'imagename eq Spotify.exe', '/fo', 'csv', '/nh'], { windowsHide: true, timeout: 4000 }, (e, out) => {
        if (e) return res(none);
        const rows = String(out).split(/\r?\n/).filter(l => l.startsWith('"')); if (!rows.length) return res(none);
        let title = '';
        for (const l of rows) { const c = l.slice(1, -1).split('","'), t = c[c.length - 1]; if (t && / - /.test(t) && !/^Spotify/i.test(t)) title = t; }
        if (!title) return res({ running: true, playing: false });
        const i = title.indexOf(' - '); res({ running: true, playing: true, artist: title.slice(0, i), title: title.slice(i + 3) });
      });
    } else if (IS_MAC) {
      const sc = 'if application "Spotify" is running then\ntell application "Spotify"\nif player state is playing then\nset art to ""\ntry\nset art to artwork url of current track\nend try\nreturn (name of current track) & "|" & (artist of current track) & "|" & art & "|" & (player position as text)\nend if\nreturn "paused"\nend tell\nend if\nreturn "off"';
      execFile('osascript', ['-e', sc], { timeout: 4000 }, (e, out) => {
        if (e) return res(none); const t = String(out).trim();
        if (t === 'off') return res(none); if (t === 'paused') return res({ running: true, playing: false });
        const [title, artist, art, pos] = t.split('|'), pm = Math.round(parseFloat(String(pos || '').replace(',', '.')) * 1000); res({ running: true, playing: true, title, artist, art: /^https:/.test(art || '') ? art : null, posMs: Number.isFinite(pm) ? pm : undefined });
      });
    } else res(none);
  } catch { res(none); }
});

// ---- Spotify-Anmeldung (PKCE, kein Geheimnis nötig): liest den laufenden Song samt genauer Position direkt von Spotify – für Lyrics ----
const SP_SCOPES = ['user-read-currently-playing', 'user-read-playback-state', 'user-modify-playback-state', 'playlist-read-private', 'playlist-read-collaborative', 'user-library-read', 'user-read-recently-played'];
const spFile = path.join(app.getPath('userData'), 'spotify.json'), SP_REDIRECT = 'http://127.0.0.1:8898/callback';
const spLoad = () => { try { return JSON.parse(fs.readFileSync(spFile, 'utf8')); } catch { return {}; } };
const spSave = o => { try { fs.writeFileSync(spFile, JSON.stringify(o)); } catch {} };
let spCache = { t: 0, v: null }, spSrv = null, spLast = { ok: null, msg: '' };
async function spToken(force) {
  const j = spLoad(); if (!j.refresh || !j.clientId) return null;
  if (!force && j.access && Date.now() < (j.exp || 0) - 30000) return j.access;
  const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: j.refresh, client_id: j.clientId }) });
  if (!r.ok) { if (r.status === 400 || r.status === 401) spSave({ clientId: j.clientId }); return null; }
  const d = await r.json(); spSave({ ...j, access: d.access_token, exp: Date.now() + d.expires_in * 1000, refresh: d.refresh_token || j.refresh }); return d.access_token;
}
async function spotifyNow() {
  if (Date.now() - spCache.t < 1200) return spCache.v;
  let tok; try { tok = await spToken(); } catch (e) { spLast = { ok: false, msg: 'Token-Fehler: ' + (e && e.message || e) }; return null; }
  if (!tok) return null;
  const t0 = Date.now(); let r;
  try { r = await fetch('https://api.spotify.com/v1/me/player/currently-playing?additional_types=track,episode', { headers: { Authorization: 'Bearer ' + tok } }); }
  catch (e) { spLast = { ok: false, msg: 'Keine Verbindung zu Spotify.' }; return null; }
  let v;
  if (r.status === 204) { v = { running: true, playing: false }; spLast = { ok: true, msg: 'Verbunden, aber gerade läuft nichts (Spotify öffnen und einen Song starten).' }; }
  else if (r.status === 401) { const j = spLoad(); spSave({ ...j, access: '', exp: 0 }); spLast = { ok: false, msg: 'Anmeldung abgelaufen – bitte erneut anmelden.' }; v = null; }
  else if (r.status === 403) { spLast = { ok: false, msg: 'Spotify lehnt ab (403): Im Spotify-Dashboard bei deiner App unter „User Management“ deinen Namen und die E-Mail deines Spotify-Kontos eintragen, danach „Erneut anmelden“.' }; v = null; }
  else if (r.status === 429) { spLast = { ok: false, msg: 'Spotify bremst gerade (zu viele Anfragen) – das legt sich nach kurzer Zeit.' }; spCache = { t: Date.now() + 8000, v: spCache.v }; return spCache.v; }
  else if (!r.ok) { spLast = { ok: false, msg: 'Spotify-Fehler ' + r.status }; v = null; }
  else {
    let d = {}; try { d = await r.json(); } catch {}
    const it = d.item;
    if (it && it.name) { v = { running: true, playing: !!d.is_playing, title: it.name, artist: (it.artists || []).map(a => a.name).join(', ') || (it.show && it.show.name) || '', art: it.album && it.album.images && it.album.images[0] ? it.album.images[0].url : null, posMs: Math.round((d.progress_ms || 0) + (d.is_playing ? (Date.now() - t0) / 2 : 0)), at: Date.now(), durMs: it.duration_ms }; spLast = { ok: true, msg: 'Läuft: ' + v.artist + ' – ' + v.title + (d.is_playing ? '' : ' (pausiert)') }; }
    else { v = { running: true, playing: false }; spLast = { ok: true, msg: 'Verbunden, aber kein Song erkannt (Werbung oder lokale Datei?).' }; }
  }
  spCache = { t: Date.now(), v }; return v;
}
// ---- Web-Player (YouTube, YouTube Music, SoundCloud): Der Mini-Player meldet, was gerade läuft – das dient als dritte Quelle für die Lyrics ----
let webNow = null;
const cleanTrack = (title, author) => {
  let t = String(title || '').replace(/[\[(][^\])]*(official|lyric|lyrics|video|audio|visuali[sz]er|hd|4k|remaster|musikvideo|offizielles)[^\])]*[\])]/gi, '').replace(/\s*\|.*$/, '').replace(/\s{2,}/g, ' ').trim();
  let a = String(author || '').replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, '').trim();
  const i = t.indexOf(' - ');
  if (i > 0) { a = t.slice(0, i).trim(); t = t.slice(i + 3).trim(); }
  t = t.replace(/\s+(ft\.?|feat\.?)\s.*$/i, '').trim();
  return { title: t.slice(0, 120), artist: a.slice(0, 80) };
};
ipcMain.handle('webReport', (_e, o) => {
  try { if (!o || typeof o !== 'object') { webNow = null; return; } const c = cleanTrack(o.title, o.artist); webNow = { ...c, playing: !!o.playing, posMs: Number.isFinite(+o.posMs) ? Math.max(0, +o.posMs) : 0, t: Date.now() }; } catch { webNow = null; }
});
ipcMain.handle('webTitle', async (_e, u) => { // Titel eines YouTube-/SoundCloud-Links für die Schnellauswahl
  try {
    u = String(u); let api = null;
    if (/^https:\/\/(www\.|music\.)?youtube\.com\/(watch\?v=|playlist\?list=)[\w-]+$/.test(u)) api = 'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(u.replace('music.youtube.com', 'www.youtube.com'));
    else if (/^https:\/\/soundcloud\.com\/[\w-]+(\/[\w-]+(\/[\w-]+)?)?$/.test(u)) api = 'https://soundcloud.com/oembed?format=json&url=' + encodeURIComponent(u);
    if (!api) return null; const d = await getJSON(api); return d && d.title ? { title: String(d.title).slice(0, 80), author: String(d.author_name || '').slice(0, 60) } : null;
  } catch { return null; }
});
try { app.whenReady().then(() => { // YouTube verlangt für eingebettete Player einen Referer (sonst „Fehler 153“)
  require('electron').session.defaultSession.webRequest.onBeforeSendHeaders({ urls: ['https://www.youtube.com/embed/*', 'https://www.youtube-nocookie.com/embed/*'] }, (d, cb) => { const h = { ...d.requestHeaders }; if (!h.Referer) h.Referer = 'https://cloudy-launcher.app/'; cb({ requestHeaders: h }); });
}); } catch {}
// ---- YouTube Music für die Lyrics ----
// Windows: Windows-Mediensteuerung (dieselbe Anzeige wie im Lautstärke-Popup) – Titel, Künstler und genaue Position von YouTube Music im Browser oder der YouTube-Music-App.
// Mac: Titel aus dem YouTube-Music-Tab in Chrome/Safari (macOS gibt die Mediensteuerung nicht frei) – Position wird ab Liedwechsel geschätzt.
const ytmOn = () => cfgPatch({}).ytmOn !== false;
ipcMain.handle('ytmCfg', (_e, v) => { if (typeof v === 'boolean') { cfgPatch({ ytmOn: v }); if (!v) ytmStop(); } return ytmOn(); });
const ytm = { proc: null, last: null, used: 0, macT: '', macStart: 0, macAt: 0, macV: null };
const YTM_PS = `$ErrorActionPreference='SilentlyContinue'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$at=([System.WindowsRuntimeSystemExtensions].GetMethods()|?{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1'})[0]
function AW($o,[Type]$t){$k=$at.MakeGenericMethod($t).Invoke($null,@($o));$k.Wait(-1)|Out-Null;$k.Result}
[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]|Out-Null
$m=AW ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
while($true){$o=@();foreach($x in $m.GetSessions()){$p=AW ($x.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties]);$t=$x.GetTimelineProperties();$o+=[pscustomobject]@{app=$x.SourceAppUserModelId;title=$p.Title;artist=$p.Artist;st=[string]$x.GetPlaybackInfo().PlaybackStatus;pos=[long]$t.Position.TotalMilliseconds;dur=[long]$t.EndTime.TotalMilliseconds;upd=$t.LastUpdatedTime.ToUnixTimeMilliseconds()}};[Console]::Out.WriteLine((ConvertTo-Json -Compress -InputObject @($o)));[Console]::Out.Flush();Start-Sleep -Milliseconds 1500}`;
function ytmStop() { try { if (ytm.proc) ytm.proc.kill(); } catch {} ytm.proc = null; ytm.last = null; }
function ytmStart() {
  if (ytm.proc || !IS_WIN) return;
  try {
    const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(YTM_PS, 'utf16le').toString('base64')], { windowsHide: true }); ytm.proc = p; let buf = '';
    p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l.startsWith('[') || l.startsWith('{')) { try { const a = JSON.parse(l); ytm.last = { t: Date.now(), list: Array.isArray(a) ? a : [a] }; } catch {} } } });
    p.on('exit', () => { if (ytm.proc === p) ytm.proc = null; }); p.on('error', () => { if (ytm.proc === p) ytm.proc = null; });
  } catch { ytm.proc = null; }
}
setInterval(() => { if (ytm.proc && Date.now() - ytm.used > 30000) ytmStop(); }, 10000); // nur laufen lassen, solange Lyrics gebraucht werden
async function ytmNow() {
  if (!ytmOn()) return null; ytm.used = Date.now();
  if (IS_WIN) {
    ytmStart(); const L0 = ytm.last && Date.now() - ytm.last.t < 6000 ? ytm.last.list : []; if (!L0.length) return null;
    const ok = L0.filter(x => x && x.title && !/spotify/i.test(x.app || ''));
    const pick = ok.find(x => /youtube|ytmusic|th-ch|pear/i.test(x.app || '') && x.st === 'Playing') || ok.find(x => x.st === 'Playing') || ok.find(x => /youtube|ytmusic|th-ch|pear/i.test(x.app || '')); if (!pick) return null;
    const c = cleanTrack(pick.title, pick.artist), playing = pick.st === 'Playing', pos = Math.max(0, (+pick.pos || 0) + (playing && pick.upd > 0 ? Math.max(0, Math.min(15000, Date.now() - pick.upd)) : 0));
    return { running: true, playing, title: c.title, artist: c.artist, posMs: pick.dur > 0 || pick.pos > 0 ? pos : undefined, durMs: +pick.dur || 0, src: 'ytm' };
  }
  if (IS_MAC) {
    if (Date.now() - ytm.macAt < 2500) return ytm.macV; ytm.macAt = Date.now();
    const sc = 'set r to ""\nif application "Google Chrome" is running then\ntell application "Google Chrome"\nrepeat with w in windows\nrepeat with t in tabs of w\nif URL of t contains "music.youtube.com" then set r to title of t\nend repeat\nend repeat\nend tell\nend if\nif r is "" and application "Safari" is running then\ntell application "Safari"\nrepeat with w in windows\nrepeat with t in tabs of w\nif URL of t contains "music.youtube.com" then set r to name of t\nend repeat\nend repeat\nend tell\nend if\nreturn r';
    const t = await new Promise(res => execFile('osascript', ['-e', sc], { timeout: 4000 }, (e, out) => res(e ? '' : String(out).trim())));
    const raw = t.replace(/\s*[-–]\s*YouTube Music\s*$/i, '').trim(); if (!raw || /^YouTube Music$/i.test(t)) { ytm.macV = null; return null; }
    if (raw !== ytm.macT) { ytm.macT = raw; ytm.macStart = Date.now() - 1500; }
    const c = cleanTrack(raw, ''); ytm.macV = { running: true, playing: true, title: c.title, artist: c.artist, posMs: undefined, src: 'ytm' }; return ytm.macV;
  }
  return null;
}
const mediaNowP = async () => {
  try { const v = await spotifyNow(); if (v && v.playing) return v; } catch {}
  const l = await mediaNowLocal();
  if (l && l.playing) return l;
  try { const y = await ytmNow(); if (y && y.playing) return y; } catch {}
  if (webNow && webNow.playing && Date.now() - webNow.t < 6000 && webNow.title) return { running: true, playing: true, title: webNow.title, artist: webNow.artist, posMs: webNow.posMs + (Date.now() - webNow.t), src: 'web' };
  return l;
};
// Eingebaute Spotify-Client-ID (assets/spotify.json): damit melden sich alle mit einem Klick an, ohne eigene Spotify-App
const SP_CID = (() => { try { const c = String(JSON.parse(fs.readFileSync(path.join(__dirname, 'assets', 'spotify.json'), 'utf8')).clientId || '').trim(); return /^[a-f0-9]{32}$/i.test(c) ? c : ''; } catch { return ''; } })();
ipcMain.handle('spotifyState', () => { const j = spLoad(); return { connected: !!j.refresh, scopeOk: !!j.refresh && SP_SCOPES.every(x => String(j.scope || '').split(' ').includes(x)), clientId: j.clientId || SP_CID, builtin: !!SP_CID, redirect: SP_REDIRECT, last: spLast }; });
ipcMain.handle('spotifyTest', async () => { spCache = { t: 0, v: null }; try { await spotifyNow(); } catch (e) { spLast = { ok: false, msg: String(e && e.message || e) }; } return spLast; });
ipcMain.handle('spotifyDisconnect', () => { const j = spLoad(); spSave({ clientId: j.clientId || '' }); spCache = { t: 0, v: null }; return true; });
ipcMain.handle('spotifyConnect', async (_e, clientId) => {
  clientId = String(clientId || '').trim() || SP_CID; if (!/^[a-f0-9]{32}$/i.test(clientId)) return { ok: false, error: 'Bitte die Client ID (32 Zeichen) aus deiner Spotify-App eintragen.' };
  try { if (spSrv) { spSrv.close(); spSrv = null; } } catch {}
  const verifier = crypto.randomBytes(48).toString('base64url'), challenge = crypto.createHash('sha256').update(verifier).digest('base64url'), state = crypto.randomBytes(8).toString('hex');
  return new Promise(resolve => {
    let done = false; const finish = r => { if (done) return; done = true; try { srv.close(); } catch {} spSrv = null; resolve(r); };
    const srv = require('http').createServer(async (req, res) => {
      const u = new URL(req.url, 'http://127.0.0.1:8898'); if (u.pathname !== '/callback') { res.writeHead(404); return res.end(); }
      const code = u.searchParams.get('code'), ok = code && u.searchParams.get('state') === state;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(`<body style="font-family:system-ui;background:#0b1226;color:#fff;display:grid;place-items:center;height:100vh;margin:0"><div style="text-align:center"><h2>${ok ? 'Cloudy ist mit Spotify verbunden ✓' : 'Anmeldung abgebrochen'}</h2><p>Du kannst dieses Fenster schließen.</p></div></body>`);
      if (!ok) return finish({ ok: false, error: u.searchParams.get('error') === 'access_denied' ? 'Du hast die Anmeldung bei Spotify abgelehnt.' : 'Anmeldung abgebrochen oder ungültig (' + (u.searchParams.get('error') || 'kein Code') + ').' });
      try {
        const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: SP_REDIRECT, client_id: clientId, code_verifier: verifier }) });
        const d = await r.json(); if (!r.ok) throw new Error(d.error_description || d.error || r.status);
        spSave({ clientId, refresh: d.refresh_token, access: d.access_token, exp: Date.now() + d.expires_in * 1000, scope: String(d.scope || '') }); spCache = { t: 0, v: null }; finish({ ok: true });
      } catch (e) { finish({ ok: false, error: 'Spotify hat die Anmeldung abgelehnt: ' + String((e && e.message) || e) }); }
    });
    spSrv = srv; srv.on('error', () => finish({ ok: false, error: 'Port 8898 ist belegt – bitte Cloudy neu starten und erneut versuchen.' }));
    srv.listen(8898, '127.0.0.1', () => {
      shell.openExternal('https://accounts.spotify.com/authorize?' + new URLSearchParams({ client_id: clientId, response_type: 'code', redirect_uri: SP_REDIRECT, code_challenge_method: 'S256', code_challenge: challenge, state, scope: SP_SCOPES.join(' ') }));
      setTimeout(() => finish({ ok: false, error: 'Zeit abgelaufen – bitte erneut versuchen.' }), 180000);
    });
  });
});
ipcMain.handle('mediaNow', mediaNowP);

// ---- Spotify-Seite im Launcher: Playlists, Songs, Favoriten, Zuletzt, Abspielen, Lautstärke (offizielle Web-API, lib/spotapi.js) ----
const spApi = require('./lib/spotapi')({ tok: spToken });
const spNeed = async () => { const j = spLoad(); if (!j.refresh) return { ok: false, code: 'not_connected', error: 'Spotify ist noch nicht verbunden. Einstellungen → Spotify → „Mit Spotify verbinden“.' }; if (!SP_SCOPES.every(x => String(j.scope || '').split(' ').includes(x))) return { ok: false, code: 'scopes', error: 'Für Playlists braucht Cloudy neue Berechtigungen. Bitte Spotify einmal neu verbinden (Einstellungen → Spotify).' }; return null; };
const spWrap = fn => async (_e, a) => { const n = await spNeed(); if (n) return n; try { const r = await fn(a); if (r && r.ok === false && /abgelaufen/.test(r.error || '')) spLast = { ok: false, msg: r.error }; return r; } catch (e) { return { ok: false, error: 'Fehler: ' + String((e && e.message) || e) }; } };
ipcMain.handle('spPlaylists', spWrap(() => spApi.playlists()));
ipcMain.handle('spTracks', spWrap(id => /^(liked|[A-Za-z0-9]{10,40})$/.test(String(id)) ? spApi.tracks(String(id)) : { ok: false, error: 'Ungültige Playlist.' }));
ipcMain.handle('spRecent', spWrap(() => spApi.recent()));
ipcMain.handle('spPlay', spWrap(o => { const r = spApi.play(o && typeof o === 'object' ? { context: o.context, uri: o.uri, uris: o.uris } : {}); spCache = { t: 0, v: null }; return r; }));
ipcMain.handle('spVolume', spWrap(v => spApi.volume(v)));
ipcMain.handle('spPlayer', spWrap(() => spApi.player()));
const spFavFile = path.join(app.getPath('userData'), 'spotify-favs.json');
const spFavs = () => { try { const a = JSON.parse(fs.readFileSync(spFavFile, 'utf8')); return Array.isArray(a) ? a.filter(x => typeof x === 'string').slice(0, 200) : []; } catch { return []; } };
ipcMain.handle('spFavs', () => spFavs());
ipcMain.handle('spFavToggle', (_e, id) => { id = String(id || ''); if (!/^(liked|[A-Za-z0-9]{10,40})$/.test(id)) return spFavs(); let a = spFavs(); a = a.includes(id) ? a.filter(x => x !== id) : [id, ...a]; try { fs.writeFileSync(spFavFile, JSON.stringify(a)); } catch {} return a; });
// Lyrics für die Launcher-Seite: läuft nur, solange die Seite offen ist (sonst nur während Minecraft läuft)
let lyUi = 0;
ipcMain.handle('lyricsUi', (_e, on) => { lyUi = on ? Date.now() : 0; return true; });
ipcMain.handle('lyricsNow', () => { const o = lyricsLast || null; return o ? { ...o, art: (lyr && lyr.art) || '', dur: (lyr && lyr.dur) || 0 } : null; });

// ---- Lyrics: aktueller Spotify-Song -> Textzeilen mit Zeitstempeln (LRCLIB) -> Datei, die die Client-Mod im Spiel anzeigt ----
const lyricsFile = path.join(app.getPath('userData'), 'cloudy-lyrics.json');
let lyr = { key: '', lines: [], start: 0, pausedAt: 0, miss: 0 }, lyBusy = false;
const lyCache = new Map();
const lrcParse = txt => {
  const out = [];
  for (const l of String(txt || '').split(/\r?\n/)) {
    const m = l.match(/^((?:\[\d+:\d+(?:[.:]\d+)?\])+)\s*(.*)$/); if (!m) continue;
    for (const q of m[1].matchAll(/\[(\d+):(\d+)(?:[.:](\d+))?\]/g)) out.push([(+q[1] * 60 + +q[2]) * 1000 + (q[3] ? Math.round(+('0.' + q[3]) * 1000) : 0), m[2].replace(/[\u2018\u2019\u02bc`\u00b4]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u00a0\u2000-\u200a\u202f\u3000]/g, ' ').replace(/[\u200b-\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim()]);
  }
  return out.sort((a, b) => a[0] - b[0]);
};
const LYH = { headers: { 'User-Agent': 'Cloudy-Launcher/1.0 (https://github.com)', 'Accept': 'application/json' } };
let mrCache = { t: 0, ok: true };
async function modrinthUp() { // kurzer Vorab-Test: ist Modrinth erreichbar? (sonst warten Mod-Installationen minutenlang)
  if (Date.now() - mrCache.t < 60000) return mrCache.ok;
  let ok = false;
  for (const f of [net && app.isReady() ? (x, y) => net.fetch(x, y) : null, (x, y) => fetch(x, y)]) { if (!f || ok) continue; const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 6000); try { const r = await f('https://api.modrinth.com/v2/', { ...HDR, signal: ctl.signal }); ok = r.status < 500; } catch {} finally { clearTimeout(t); } }
  if (!ok) { try { const r = await dohFetch('https://api.modrinth.com/v2/', HDR); ok = r.status < 500; } catch {} }
  mrCache = { t: Date.now(), ok }; return ok;
}
async function lyJSON(u, extra) { // erst Chromium (Systemproxy), dann Node – egal was bei einem PC klemmt
  let last; for (const f of [net && app.isReady() ? (x, y) => net.fetch(x, y) : null, (x, y) => fetch(x, y)]) { if (!f) continue; const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000); try { const r = await f(u, { headers: { ...LYH.headers, ...(extra || {}) }, signal: ctl.signal }); if (r.status === 404) return null; if (r.ok) return await r.json(); last = new Error('HTTP ' + r.status); } catch (e) { last = e; } finally { clearTimeout(t); } }
  lyErr = String((last && (last.cause && last.cause.code || last.message)) || 'network').slice(0, 40); throw last || new Error('lyrics');
}
const lyClean = (artist, title) => {
  const clean = t => String(t).replace(/\s*[-–]\s*(remaster(ed)?|live|radio edit|single version|mono|stereo|from .*|\d{4}.*)$/i, '').replace(/\s*[(\[](feat\.?|ft\.?|with|remaster|live|from).*?[)\]]/ig, '').trim();
  return { title: clean(title) || String(title), artist: String(artist).split(/[,&]/)[0].trim() || String(artist) };
};
function lySources(artist0, title0) { // alle Quellen nacheinander: jede liefert [[ms, text], …] oder null
  const { artist, title } = lyClean(artist0, title0), e = encodeURIComponent;
  const pick = d => {
    if (!d) return null;
    if (d.syncedLyrics) return lrcParse(d.syncedLyrics);
    if (d.plainLyrics) { const ls = d.plainLyrics.split(/\r?\n/).filter(x => x.trim()), dur = (d.duration || ls.length * 4) * 1000; return ls.map((x, i) => [Math.round(i * dur / ls.length), x.trim()]); }
    return null;
  };
  const best = l => { l = l || []; for (const d of l.slice(0, 5)) { const r = pick(d); if (r && r.length && d.syncedLyrics) return r; } for (const d of l.slice(0, 5)) { const r = pick(d); if (r && r.length) return r; } return null; };
  const NH = { Referer: 'https://music.163.com/', Cookie: 'appver=2.0.2' };
  return [
    ['lrclib (genau)', async () => pick(await lyJSON(`https://lrclib.net/api/get?artist_name=${e(artist)}&track_name=${e(title)}`))],
    ['lrclib (Suche)', async () => best((await lyJSON(`https://lrclib.net/api/search?q=${e(artist + ' ' + title)}`)) || (await lyJSON(`https://lrclib.net/api/search?track_name=${e(title)}&artist_name=${e(artist)}`)))],
    ['NetEase', async () => {
      const sr = await lyJSON(`https://music.163.com/api/search/get?s=${e(artist + ' ' + title)}&type=1&limit=5`, NH), songs = sr && sr.result && sr.result.songs || [];
      const nz = x => String(x || '').toLowerCase().replace(/\(.*?\)|\[.*?\]|- .*$/g, '').replace(/[^a-z0-9\u00c0-\uffff]/g, ''), cjk = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/, latin = !cjk.test(title + artist), nt = nz(title), na = nz(artist.split(/[,&]/)[0]), allA = String(artist0).split(/[,&]|\bfeat\.?\b/i).map(nz).filter(Boolean);
      for (const sg of songs.filter(sg => { const n = nz(sg.name), ar = (sg.artists || []).map(a => nz(a.name)).join('|'); const dok = !lyr.dur || !sg.duration || Math.abs(sg.duration - lyr.dur) < 8000; return dok && nt && n && (n === nt || n.includes(nt) || nt.includes(n)) && (!na || allA.some(q => ar.includes(q) || q.includes(ar.split('|')[0] || '\0'))); }).slice(0, 3)) { const ly = await lyJSON(`https://music.163.com/api/song/lyric?id=${sg.id}&lv=1&kv=1&tv=-1`, NH), r = ly && ly.lrc && ly.lrc.lyric ? lrcParse(ly.lrc.lyric) : null; const rr = r && latin ? r.filter(x => !cjk.test(x[1])) : r; if (rr && rr.length > 3 && (!latin || rr.length >= r.length * 0.8)) return rr; }
      return null;
    }],
    ['Kugou', async () => {
      const KH = { Referer: 'https://www.kugou.com/' }, sr = await lyJSON(`https://mobileservice.kugou.com/api/v3/search/song?format=json&keyword=${e(artist + ' ' + title)}&page=1&pagesize=6`, KH), list = sr && sr.data && sr.data.info || [];
      const nz = x => String(x || '').toLowerCase().replace(/\(.*?\)|\[.*?\]|- .*$/g, '').replace(/[^a-z0-9\u00c0-\uffff]/g, ''), nt = nz(title);
      for (const it of list.filter(it => { const n = nz(it.songname || it.filename); return nt && (n.includes(nt) || nt.includes(n.split('-').pop() || '\0')) && (!lyr.dur || !it.duration || Math.abs(it.duration * 1000 - lyr.dur) < 8000); }).slice(0, 3)) {
        const ls = await lyJSON(`https://lyrics.kugou.com/search?ver=1&man=yes&client=pc&keyword=${e(artist + ' - ' + title)}&duration=${(it.duration || 0) * 1000}&hash=${it.hash}`, KH), c0 = ls && ls.candidates && ls.candidates[0]; if (!c0) continue;
        const dl = await lyJSON(`https://lyrics.kugou.com/download?ver=1&client=pc&id=${c0.id}&accesskey=${c0.accesskey}&fmt=lrc&charset=utf8`, KH); if (!dl || !dl.content) continue;
        const r = lrcParse(Buffer.from(dl.content, 'base64').toString('utf8').replace(/^\ufeff/, '')); if (r.length > 3) return r;
      }
      return null;
    }],
    ['lyrics.ovh', async () => { const o = await lyJSON(`https://api.lyrics.ovh/v1/${e(artist)}/${e(title)}`); const ls = o && o.lyrics ? String(o.lyrics).split(/\r?\n/).map(x => x.trim()).filter(Boolean) : []; if (ls.length <= 3) return null; const dur = lyr.dur || ls.length * 4000, a0 = Math.min(14000, dur * 0.06), a1 = dur - Math.min(10000, dur * 0.04), W = ls.map(x => Math.max(6, x.length)), tot = W.reduce((p, q) => p + q, 0); let c = 0; lyOvh = true; return ls.map((x, i) => { const t = Math.round(a0 + (a1 - a0) * c / tot); c += W[i]; return [t, x]; }); }]
  ];
}
ipcMain.handle('lyricsTest', async () => { // testet alle Quellen mit dem Song, der gerade läuft (sonst mit einem Beispiel) und zeigt je Quelle Zeilen und Zeit
  let m = null; try { m = await mediaNowP(); } catch {}
  const have = !!(m && m.title), artist = have ? m.artist : 'Coldplay', title = have ? m.title : 'Yellow', out = [];
  for (const [nm, fn] of lySources(artist, title)) { const t = Date.now(); lyErr = ''; try { const r = await fn(); out.push(`${nm}: ${r && r.length ? r.length + ' Zeilen ✓' : '0 Zeilen'} (${Date.now() - t} ms)`); } catch (e) { out.push(`${nm}: Fehler ${lyErr || (e && (e.cause && e.cause.code || e.message)) || e}`); } }
  const det = have ? `${artist} – ${title}` + (m.playing ? '' : ' (pausiert)') : (m && m.running ? 'Spotify läuft, aber nichts spielt' : 'kein Song erkannt (läuft Spotify als App und spielt etwas?) – Test mit Coldplay – Yellow');
  return { song: det, lines: lyr.lines ? lyr.lines.length : 0, tries: lyr.tries || 0, res: out };
});
async function lyricsFetch(artist, title) {
  for (const [, fn] of lySources(artist, title)) { try { const r = await fn(); if (r && r.length) return r; } catch {} }
  return [];
}
let lyOvh = false, lyErr = '';
const { censor: censorTxt } = require('./lib/censor');
const censorFile = path.join(app.getPath('userData'), 'censor.json');
let censorOn = (() => { try { return JSON.parse(fs.readFileSync(censorFile, 'utf8')).on !== false; } catch { return true; } })();
ipcMain.handle('censorSet', (_e, on) => { censorOn = !!on; try { fs.writeFileSync(censorFile, JSON.stringify({ on: censorOn })); } catch {} lyricsLast = null; return censorOn; });
ipcMain.handle('censorGet', () => censorOn);
ipcMain.on('censorText', (e, t) => { e.returnValue = censorOn ? censorTxt(t) : String(t == null ? '' : t); });
let lyricsLast = null;
function lyricsWrite(o) { try { if (censorOn && o.lines && o.lines.length) o = { ...o, lines: o.lines.map(l => [l[0], censorTxt(l[1])]) }; lyricsLast = { ts: Date.now(), ...o }; fs.writeFileSync(lyricsFile, JSON.stringify({ ts: Date.now(), ...o })); } catch {} }
const lyricsCoverFile = path.join(app.getPath('userData'), 'cloudy-cover.png');
async function lyricsCover(url, key) { // Albumcover als kleines PNG fuer die Karte im Spiel
  try {
    const r = await fetch(url); if (!r.ok) return;
    const img = nativeImage.createFromBuffer(Buffer.from(await r.arrayBuffer())); if (img.isEmpty()) return;
    fs.writeFileSync(lyricsCoverFile, img.resize({ width: 64, height: 64, quality: 'good' }).toPNG());
    if (lyr.key === key) lyr.cover = String(Date.now());
  } catch {}
}
async function lyricsTick() {
  const m = await mediaNowP(), now = Date.now();
  if (!m.running) { if (++lyr.miss >= 4) lyricsWrite({ title: '', artist: '', lines: [], playing: false, posMs: 0 }); return; }
  lyr.miss = 0; lyr.dur = m.durMs || lyr.dur || 0; if (m.art) lyr.art = m.art;
  if (m.title) {
    const key = m.artist + '|' + m.title;
    if (key !== lyr.key) { lyr = { key, lines: lyCache.get(key) || [], start: now - 1500, pausedAt: 0, miss: 0, cover: '', art: m.art || '', tries: 0, next: 0, busy: false }; if (m.art) lyricsCover(m.art, key); }
    if (!lyr.lines.length && !lyr.busy && lyr.tries < 8 && now >= lyr.next) { // nichts gefunden oder Netzwerk-Fehler: später erneut versuchen (nicht nur einmal pro Lied)
      const k = key; lyr.busy = true; lyr.tries++; lyr.next = now + 8000 * lyr.tries;
      lyricsFetch(m.artist, m.title).then(l => { lyr.err = lyErr; lyErr = ''; if (l.length) { lyCache.set(k, l); if (lyCache.size > 40) lyCache.delete(lyCache.keys().next().value); } if (lyr.key === k) { lyr.lines = l; lyr.busy = false; } }).catch(() => { if (lyr.key === k) lyr.busy = false; });
    }
  }
  if (!m.playing) { if (!lyr.pausedAt) lyr.pausedAt = now; } else if (lyr.pausedAt) { lyr.start += now - lyr.pausedAt; lyr.pausedAt = 0; }
  const pos = m.posMs != null ? m.posMs : Math.max(0, (lyr.pausedAt || now) - lyr.start);
  const sep = lyr.key.indexOf('|'), artist = lyr.key.slice(0, sep < 0 ? 0 : sep), title = lyr.key.slice(sep + 1);
  lyricsWrite({ ts: m.at || now, title: title || '', artist: artist || '', lines: lyr.lines, status: lyr.lines.length ? '' : (lyr.busy || lyr.tries === 0 ? 'searching lyrics ...' : lyr.tries >= 8 ? 'no lyrics found' : 'not found yet, retrying ...') + (lyr.err ? ' (' + lyr.err + ')' : ''), playing: !!m.playing, posMs: pos, exact: m.posMs != null, dur: m.durMs || 0, cover: lyr.cover || '' });
}
setInterval(() => { if ((!mcProc && !(lyUi && Date.now() - lyUi < 20000)) || lyBusy) return; lyBusy = true; lyricsTick().catch(() => {}).finally(() => { lyBusy = false; }); }, 1500);
const mediaKeyRun = k => new Promise(res => {
  const code = { playpause: 0xB3, next: 0xB0, prev: 0xB1, volup: 0xAF, voldown: 0xAE }[k]; if (!code) return res(false);
  try {
    if (IS_WIN) res(false); // bewusst keine Tastendruck-Simulation per PowerShell (loest Virenscanner aus); Steuerung laeuft ueber die Spotify-Anmeldung
    else if (IS_MAC) execFile('osascript', ['-e', `tell application "Spotify" to ${k === 'playpause' ? 'playpause' : k === 'next' ? 'next track' : k === 'prev' ? 'previous track' : k === 'volup' ? 'set sound volume to (sound volume + 10)' : 'set sound volume to (sound volume - 10)'}`], { timeout: 4000 }, err => res(!err));
    else res(false);
  } catch { res(false); }
});
// Spotify-Steuerung über die Web-API (Premium + Anmeldung). Meldet den genauen Grund, wenn es nicht klappt.
async function spApiControl(k) {
  const a = { playpause: null, next: ['POST', 'next'], prev: ['POST', 'previous'] }[k]; if (a === undefined) return { ok: false, skip: true };
  const tok = await spToken(); if (!tok) return { ok: false, why: 'Nicht bei Spotify angemeldet (Einstellungen → Spotify verbinden).' };
  const H = { Authorization: 'Bearer ' + tok, 'Content-Length': '0' };
  let x = a;
  if (!x) { let pl = false; try { const r = await fetch('https://api.spotify.com/v1/me/player', { headers: { Authorization: 'Bearer ' + tok } }); if (r.status === 200) { const d = await r.json(); pl = !!d.is_playing; } } catch {} x = ['PUT', pl ? 'pause' : 'play']; }
  const call = dev => fetch('https://api.spotify.com/v1/me/player/' + x[1] + (dev ? '?device_id=' + encodeURIComponent(dev) : ''), { method: x[0], headers: H });
  let r = await call();
  if (r.status === 404) { // kein aktives Gerät: erstes Gerät nehmen
    try { const dv = await (await fetch('https://api.spotify.com/v1/me/player/devices', { headers: { Authorization: 'Bearer ' + tok } })).json(); const d = (dv.devices || []).find(q => q.is_active) || (dv.devices || [])[0]; if (d) r = await call(d.id); } catch {}
  }
  if (r.ok || r.status === 204) { spCache = { t: 0, v: null }; return { ok: true }; }
  let reason = ''; try { const e = await r.json(); reason = (e.error && (e.error.reason || e.error.message)) || ''; } catch {}
  const why = r.status === 403 ? (/PREMIUM/i.test(reason) ? 'Spotify Premium wird für die Steuerung gebraucht.' : 'Spotify lehnt die Steuerung ab (' + (reason || '403') + '). Einmal unter Einstellungen → Spotify neu verbinden.')
    : r.status === 404 ? 'Kein aktives Spotify-Gerät – starte die Spotify-App und spiele kurz einen Song.' : r.status === 401 ? 'Spotify-Anmeldung abgelaufen – bitte neu verbinden.' : 'Spotify-Fehler ' + r.status + (reason ? ' (' + reason + ')' : '');
  return { ok: false, why };
}
ipcMain.handle('mediaKey', async (_e, k) => { // erst Spotify direkt (Premium + Anmeldung), sonst (nur Mac) Befehle an die Spotify-App
  let why = '';
  try { const r = await spApiControl(k); if (r.ok) return true; why = r.why || ''; } catch (e) { why = 'Netzwerkfehler: ' + String((e && e.message) || e); }
  const ok = await mediaKeyRun(k);
  if (!ok && why) spLast = { ok: false, msg: why };
  return ok;
});

// ---- Chat-Befehle im Spiel (/pause /resume /skip /prev): der Client schreibt sie in eine Datei, hier werden sie ausgeführt ----
const cmdFile = path.join(app.getPath('userData'), 'cloudy-cmd.txt'); let cmdSeen = 0;
// Spotify-Menue im Spiel (Taste I): der Launcher schreibt Playlists + Meldungen in eine Datei, die Mod schreibt Befehle in cmdFile (pause/resume/skip/prev/play:<uri>/vol:<0-100>)
const spListFile = path.join(app.getPath('userData'), 'cloudy-spotify.json'); let spListAt = 0, spMsg = { t: 0, text: '' }, spTr = null; // spTr: Songs der im Spiel geoeffneten Playlist (/playlist, Cloudify)
async function spWriteList(force) {
  if (!mcProc && !force) return; if (!spLoad().refresh) { try { fs.writeFileSync(spListFile, JSON.stringify({ ts: Date.now(), connected: false, playlists: [], msg: spMsg, tracks: spTr })); } catch {} return; }
  if (!force && Date.now() - spListAt < 45000) return; spListAt = Date.now();
  const r = await spApi.playlists().catch(() => null), pls = r && r.ok ? r.playlists.slice(0, 100).map(p => ({ name: p.name, uri: p.uri, total: p.total == null ? -1 : p.total })) : [];
  try { fs.writeFileSync(spListFile, JSON.stringify({ ts: Date.now(), connected: true, error: r && r.ok ? '' : (r && r.error) || 'Spotify nicht erreichbar.', playlists: pls, msg: spMsg, tracks: spTr })); } catch {}
}
setInterval(() => { spWriteList(false).catch(() => {}); }, 5000);
async function spotifyControl(cmd) {
  let m;
  if ((m = /^tracks:(liked|[A-Za-z0-9]{10,40})$/.exec(cmd))) { // Songs einer Playlist fuer das Spiel holen
    const r = await spApi.tracks(m[1]).catch(e => ({ ok: false, error: String(e && e.message || e) }));
    spTr = { id: m[1], t: Date.now(), ok: !!(r && r.ok), error: r && r.ok ? '' : (r && r.error) || 'Spotify nicht erreichbar.', total: r && r.total || 0, items: r && r.ok ? r.tracks.slice(0, 300).map(t => ({ n: t.name, a: t.artist, u: t.uri })) : [] };
    spListAt = 0; await spWriteList(true).catch(() => {}); return;
  }
  if ((m = /^playtrack:(spotify:(?:playlist|album):[A-Za-z0-9]+),(spotify:track:[A-Za-z0-9]+)$/.exec(cmd))) { // einen Song einer Playlist abspielen (Playlist laeuft weiter)
    const r = await spApi.play({ context: m[1], uri: m[2] }).catch(() => null);
    spMsg = { t: Date.now(), text: r && r.ok ? 'Playing' : (r && r.error) || 'Spotify nicht erreichbar.', ok: !!(r && r.ok) }; spListAt = 0; spWriteList(true).catch(() => {}); spCache = { t: 0, v: null }; return;
  }
  if (/^play:spotify:(playlist|album|artist):[A-Za-z0-9]+$/.test(cmd) || /^vol:\d{1,3}$/.test(cmd)) { // neue Befehle aus dem Spiel
    const r = cmd.startsWith('vol:') ? await spApi.volume(+cmd.slice(4)).catch(() => null) : await spApi.play({ context: cmd.slice(5) }).catch(() => null);
    spMsg = { t: Date.now(), text: r && r.ok ? (cmd.startsWith('vol:') ? 'Volume set' : 'Playing') : (r && r.error) || 'Spotify nicht erreichbar.', ok: !!(r && r.ok) }; spListAt = 0; spWriteList(true).catch(() => {}); spCache = { t: 0, v: null }; return;
  }
  const map = { pause: ['PUT', 'pause'], resume: ['PUT', 'play'], skip: ['POST', 'next'], prev: ['POST', 'previous'] }, a = map[cmd]; if (!a) return;
  try { // 1. Spotify-Anmeldung (braucht Spotify Premium und die Berechtigung "Wiedergabe steuern": einmal neu anmelden)
    const tok = await spToken();
    if (tok) { const r = await fetch('https://api.spotify.com/v1/me/player/' + a[1], { method: a[0], headers: { Authorization: 'Bearer ' + tok, 'Content-Length': '0' } }); if (r.ok) { spCache = { t: 0, v: null }; return; } }
  } catch {}
  // 2. Medientasten (funktionieren mit der Spotify-App ohne Anmeldung)
  const playing = !!lyr.key && !lyr.pausedAt;
  if (cmd === 'skip') await mediaKeyRun('next'); else if (cmd === 'prev') await mediaKeyRun('prev');
  else if (cmd === 'pause' && playing) await mediaKeyRun('playpause'); else if (cmd === 'resume' && !playing) await mediaKeyRun('playpause');
}
setInterval(() => {
  if (!mcProc) return;
  try { const st = fs.statSync(cmdFile); if (st.mtimeMs <= cmdSeen) return; cmdSeen = st.mtimeMs; const [cmd, ts] = fs.readFileSync(cmdFile, 'utf8').trim().split('|'); if (Date.now() - (+ts || 0) > 8000) return; spotifyControl(cmd).catch(() => {}); } catch {}
}, 350);

// ---- Debug-Menü (nur Admin; die Prüfung läuft hier im Hauptprozess) ----
let dbgStat = { t: 0 };
function dirStat(d, depth = 0) { let n = 0, b = 0; if (depth > 12) return { n, b }; try { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { const r = dirStat(f, depth + 1); n += r.n; b += r.b; } else { n++; try { b += fs.statSync(f).size; } catch {} } } } catch {} return { n, b }; }
ipcMain.handle('debugInfo', () => {
  if (!adminOnly()) return null;
  let inst = []; try { inst = fs.readdirSync(path.join(root, 'instances')); } catch {}
  const mem = process.memoryUsage();
  return { app: app.getVersion(), electron: process.versions.electron, chrome: process.versions.chrome, node: process.versions.node, platform: process.platform + ' ' + process.arch,
    userData: app.getPath('userData'), root, user: currentUser, java: javaMajorNow || '–', instances: inst, fast: Object.keys(fastLoad()).length,
    libs: (() => { if (Date.now() - dbgStat.t > 30000) dbgStat = { t: Date.now(), lib: dirStat(path.join(root, 'libraries')), ver: dirStat(path.join(root, 'versions')), inst: dirStat(path.join(root, 'instances')) }; return `${dbgStat.lib.n} Dateien, ${(dbgStat.lib.b / 1048576).toFixed(0)} MB`; })(), versionsDir: `${dbgStat.ver.n} Dateien, ${(dbgStat.ver.b / 1048576).toFixed(0)} MB`, instSize: `${dbgStat.inst.n} Dateien, ${(dbgStat.inst.b / 1048576).toFixed(0)} MB`, names: Object.keys(shopNames()).length, buildCooldown: global.cloudyBuildFail && Date.now() - global.cloudyBuildFail < 600000 ? Math.ceil((600000 - (Date.now() - global.cloudyBuildFail)) / 60000) + ' min' : '–', freeGB: (() => { try { const x = fs.statfsSync(root); return (x.bavail * x.bsize / 1073741824).toFixed(1); } catch { return '–'; } })(), rssMB: Math.round(mem.rss / 1048576), heapMB: Math.round(mem.heapUsed / 1048576), uptimeMin: Math.round(process.uptime() / 60), mc: !!mcProc, server: !!srvProc, tail: lastTail.slice(-40).join('\n') };
});
ipcMain.handle('debugAction', async (_e, name) => {
  if (!adminOnly()) return false;
  if (name === 'openData') { shell.openPath(app.getPath('userData')); return true; }
  if (name === 'openRoot') { shell.openPath(root); return true; }
  if (name === 'devtools') { if (win && !win.isDestroyed()) win.webContents.openDevTools({ mode: 'detach' }); return true; }
  if (name === 'reload') { reloadUi(); return true; }
  if (name === 'openInstances') { shell.openPath(path.join(root, 'instances')); return true; }
  if (name === 'killMc') { try { if (mcProc) { mcProc.kill(); return 'beendet'; } } catch {} return 'läuft nicht'; }
  if (name === 'killServer') { try { if (srvProc) { srvProc.kill(); return 'beendet'; } } catch {} return 'läuft nicht'; }
  if (name === 'repairLibs') { fastAssets.reset(root); const n = purgeBrokenJars(path.join(root, 'libraries')) + purgeBrokenJars(path.join(root, 'versions')); dbgStat.t = 0; return n ? n + ' defekte gelöscht' : 'alles ok'; }
  if (name === 'resetBuild') { global.cloudyBuildFail = 0; return 'Sperre aufgehoben'; }
  if (name === 'resetNames') { try { fs.rmSync(namesFile, { force: true }); } catch {} return 'zurückgesetzt'; }
  if (name === 'clearLog') { lastTail = []; return 'geleert'; }
  if (name === 'openUpdate') { shell.openPath(path.dirname(app.getAppPath())); return true; }
  if (name === 'clearCache') { fastData = {}; try { fs.rmSync(fastFile, { force: true }); fs.rmSync(path.join(app.getPath('userData'), 'cds'), { recursive: true, force: true }); } catch {} return true; }
  return false;
});

ipcMain.handle('bannerPick', async () => { // Animiertes Banner: GIF, WebP, MP4 oder WebM (wird in den Datenordner kopiert)
  const r = await dialog.showOpenDialog(win, { title: 'Animiertes Banner wählen', filters: [{ name: 'GIF / Video', extensions: ['gif', 'webp', 'apng', 'mp4', 'webm'] }], properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return { ok: false, cancel: true };
  const src = r.filePaths[0], ext = path.extname(src).toLowerCase().slice(1);
  try {
    if (fs.statSync(src).size > 60 * 1048576) return { ok: false, error: 'Datei ist größer als 60 MB.' };
    const dir = path.join(app.getPath('userData'), 'banner'); fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir)) try { fs.rmSync(path.join(dir, f)); } catch {}
    const dst = path.join(dir, 'banner-' + Date.now() + '.' + ext); fs.copyFileSync(src, dst);
    return { ok: true, url: require('url').pathToFileURL(dst).href, kind: /^(mp4|webm)$/.test(ext) ? 'video' : 'image' };
  } catch { return { ok: false, error: 'Datei konnte nicht gespeichert werden.' }; }
});

// ---- Start ----
let launchCancelled = false, lastTail = [];
ipcMain.handle('launchCancel', () => { launchCancelled = true; try { if (mcProc && !(launching && mcVer)) mcProc.kill(); } catch {} return true; });
const modernQP = v => { const m = /^1\.(\d+)/.exec(String(v)); return (m && +m[1] >= 20) || /^\d{2}\./.test(String(v)) || /^2\d/.test(String(v)); };
/* Vorbereiten, solange man noch im Launcher ist: Anmeldung, Fabric und Mod-Updates vorab, danach alle Startdateien einmal lesen, damit sie beim Start schon im Arbeitsspeicher liegen */
let warmBusy = null, warmStop = false, warmFor = '';
async function warmMods(version, perf, gfx) {
  const no = handsOff(version), list = (perf && /^1\.(1[7-9]|2[01])(\.|$)/.test(bv(version)) ? (gfx === 'vulkan' ? PERF_VK : PERF) : ['fabric-api']).filter(m => !no.has(plain(m)));
  if (modsFresh(version, list) || !(await modrinthUp())) return;
  for (const m of list) { if (warmStop) return; await installMod(m, version).catch(() => {}); }
}
async function warmFiles(version, custom) {
  const jars = async d => { let l = []; try { l = await fs.promises.readdir(d); } catch {} return l.filter(n => n.endsWith('.jar')).map(n => path.join(d, n)); };
  const major = fastGet('jv:' + bv(version), Infinity), jre = path.join(app.getPath('userData'), 'runtimes', 'java' + major, ...(IS_MAC ? ['Contents', 'Home'] : [])), list = [];
  if (major) list.push(path.join(app.getPath('userData'), 'cds', `mc-${String(version).replace(/[^\w.~-]/g, '_')}-j${major}.jsa`), path.join(jre, 'lib', 'modules'), path.join(jre, ...(IS_WIN ? ['bin', 'server', 'jvm.dll'] : ['lib', 'server', IS_MAC ? 'libjvm.dylib' : 'libjvm.so'])));
  for (const id of new Set([custom, bv(version)])) { if (!id) continue; list.push(path.join(root, 'versions', id, id + '.jar'));
    for (const f of [path.join(root, 'versions', id, id + '.json'), path.join(root, 'versions', custom || id, bv(version) + '.json')]) try { for (const l of JSON.parse(await fs.promises.readFile(f, 'utf8')).libraries || []) { const p = l.downloads && l.downloads.artifact && l.downloads.artifact.path; const [g, a, v, c] = String(l.name).split(':'); list.push(path.join(root, 'libraries', ...(p || `${g.replace(/\./g, '/')}/${a}/${v}/${a}-${v}${c ? '-' + c : ''}.jar`).split('/'))); } } catch {} }
  list.push(...await jars(modsDir(version))); try { const r = path.join(gameDir(version), '.fabric', 'remappedJars'); for (const d of await fs.promises.readdir(r)) list.push(...await jars(path.join(r, d))); } catch {}
  let left = Math.min(900e6, os.freemem() - 2.5e9); const buf = Buffer.allocUnsafe(1 << 20);
  for (const f of new Set(list)) {
    let h; try { h = await fs.promises.open(f, 'r'); } catch { continue; }
    try { for (;;) { if (warmStop || left <= 0) return; const { bytesRead } = await h.read(buf, 0, buf.length, null); if (!bytesRead) break; left -= bytesRead; } } catch {} finally { await h.close().catch(() => {}); }
  }
}
ipcMain.handle('launchWarm', async (_e, { version, fabric, perf, gfx } = {}) => {
  version = String(version || ''); if (!version || launching || mcProc || warmBusy || warmFor === version || !fs.existsSync(gameDir(version))) return false; /* nur für Versionen, die schon einmal gespielt wurden */
  warmStop = false; warmFor = version;
  warmBusy = (async () => {
    if (readAcc() && currentUser) msAuth().catch(() => {});
    let custom; if (fabric) { custom = await ensureFabric(version).catch(() => undefined); if (!warmStop) await warmMods(version, perf, gfx).catch(() => {}); }
    if (!warmStop) await warmFiles(version, custom).catch(() => {});
  })().finally(() => { warmBusy = null; });
  await warmBusy; return !warmStop;
});
let launching = false; // Vorbereitung läuft: ein zweiter Klick (Banner, Server, Dock) darf nicht noch ein Minecraft starten
X9.repair = () => { if (mcProc || launching) throw new Error('Schließe zuerst Minecraft.'); fastAssets.reset(root); return { n: purgeBrokenJars(path.join(root, 'libraries')) + purgeBrokenJars(path.join(root, 'versions')) }; };
ipcMain.handle('launch', async (_e, o) => {
  if (launching) return { ok: false, busy: true, error: launchCancelled ? 'Der abgebrochene Start wird noch beendet. Versuch es gleich noch einmal.' : 'Minecraft wird schon gestartet.' };
  launching = true; try { return await launchGame(o); } finally { launching = false; }
});
const perf26File = path.join(app.getPath('userData'), 'perf26.json'), perf26Bad = () => { try { return JSON.parse(fs.readFileSync(perf26File, 'utf8')) || {}; } catch { return {}; } };
async function launchGame({ username, version, type, ram, world, server, fabric, perf, jvm, ww, wh, minimize, clientMods = [], cheats, syncOpts, preset, safe = 0, hud, gfx, perf26 = 0, second = false }) {
  if (cfgPatch({}).gateOk !== true) throw new Error('Access code required.');
  const two = !!(second && mcProc && mcVer && mcVer !== String(version) && !mcTwo); // zweites Fenster: nur mit einer anderen Version oder einem anderen Profil, damit sich nichts überschreibt
  if (mcProc && second && !two) return { ok: false, error: mcTwo ? 'Es laufen schon zwei Minecraft.' : 'Das zweite Minecraft braucht eine andere Version oder ein anderes Profil.' };
  if (mcTwo && mcTwo.ver === String(version)) return { ok: false, error: 'Diese Version läuft schon.' };
  if (mcProc && !two) return { ok: false, error: 'Minecraft läuft schon. Schließe es zuerst, bevor du es ein zweites Mal startest.' }; // nie zwei Cloudy-Clients gleichzeitig
  if (!currentUser && !offlineMode) return { ok: false, error: 'Bitte zuerst bei Cloudy anmelden.' };
  const off = !currentUser; // Offline-Modus: nur Einzelspieler, ohne Konto-Funktionen
  if (off) { server = null; cheats = false; syncOpts = false; username = /^[A-Za-z0-9_]{3,16}$/.test(String(username || '')) ? username : 'Player'; }
  if (safe >= 1) { fabric = false; perf = false; clientMods = []; cheats = false; } // Sicherer Start: reines Vanilla, ohne Mods und ohne Client
  if (safe >= 2) { syncOpts = false; preset = ''; ram = Math.min(+ram || 4, 4); jvm = (jvm || '').split(/\s+/).filter(a => a && !/ZGC|Shenandoah|Parallel/.test(a)).concat('-XX:+UseG1GC').join(' '); }
  warmStop = true; if (warmBusy) await Promise.race([warmBusy, new Promise(r => setTimeout(r, 20000))]); // gerade laufende Vorbereitung zu Ende bringen, nie dieselbe Mod doppelt laden
  const cap = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]), known = !off && plusSt.user === currentUser && plusSt.t > 0; // Cloudy+ schon bekannt: nur kurz auf Neues warten
  const plusP = off ? null : cap(plusFresh(true).catch(() => {}), known ? 700 : 4000), petP = safe || off ? null : cap(petFresh(), 2500); // beides läuft neben der restlichen Vorbereitung
  const cosEq = (safe || off) ? {} : equipNow(); // gekaufte Cosmetics, die im Spiel gezeigt werden sollen
  if (cosEq.cape && !clientMods.includes('cape')) clientMods = [...clientMods, 'cape'];
  const snd = safe ? { enabled: false } : sndWriteActive(); const sndOn = !!(snd.enabled && snd.ingame); // Creamkeys
  launchCancelled = false;
  const t0 = Date.now();
  const launcher = new Client();
  const tail = []; let use26 = false; // Sodium & Co. in 26.x bei diesem Start aktiv?
  try { const n = new Date(); fs.utimesSync(gameDir(version), n, n); } catch {} // „zuletzt gespielt“ für Bibliothek und Aufräumen
  let ready = false; const log = m => { if (!ready && /Sound engine started|OpenAL initialized/.test(String(m))) { ready = true; if (!two) { send('gameReady', { ms: Date.now() - t0, version }); CLIPS.start(version); } } String(m).split('\n').forEach(l => l.trim() && tail.push(l)); if (tail.length > 80) tail.splice(0, tail.length - 80); };
  launcher.on('progress', p => send('progress', { task: p.task, total: p.total, type: p.type }));
  launcher.on('debug', log);
  launcher.on('data', log);
  launcher.on('close', code => {
    if (two) { mcTwo = null; send('closed2', { version, code }); return; }
    CLIPS.stop();
    if (code && use26 && !launchCancelled && (!ready || code === 3221225477 || code === -1073741819)) { try { fs.writeFileSync(perf26File, JSON.stringify({ ...perf26Bad(), [bv(version)]: Date.now() })); } catch {} send('perf26off', { v: bv(version) }); } // abgestuerzt: beim naechsten Start wieder ohne
    try { X9.saverOff(version); X9.keyBack(String(version)); } catch {}
    try { if (syncOpts !== false) optsSync.snapshot(gameDir(version), sharedDir); } catch {}
    if (win && !win.isDestroyed() && win.isMinimized()) win.restore(); // restore() würde ein maximiertes Fenster verkleinern
    let head = '';
    if (code) try {
      const d = path.join(gameDir(version), 'crash-reports'), f = fs.readdirSync(d).filter(n => fs.statSync(path.join(d, n)).mtimeMs >= t0 - 5000).sort().pop(); // nur Berichte von diesem Start, keinen alten Absturz zeigen
      if (f) head = fs.readFileSync(path.join(d, f), 'utf8').split('\n').slice(0, 30).join('\n') + '\n\n--- Launcher-Log ---\n';
    } catch {}
    let hs = null; // Absturzbericht der Java-Laufzeit (hs_err_pid*.log): Problemstelle auslesen
    if (code) try {
      for (const dir of [gameDir(version), root]) {
        const f = fs.readdirSync(dir).filter(n => /^hs_err_pid.*\.log$/.test(n)).map(n => ({ n, m: fs.statSync(path.join(dir, n)).mtimeMs })).filter(x => x.m >= t0 - 5000).sort((a, b) => b.m - a.m)[0];
        if (!f) continue;
        const lines = fs.readFileSync(path.join(dir, f.n), 'utf8').split('\n'), i = lines.findIndex(l => /Problematic frame/.test(l));
        hs = { file: f.n, frame: i >= 0 ? lines.slice(i + 1, i + 2).join('').replace(/^#\s*/, '').trim() : '' };
        head = `--- ${f.n} ---\n` + lines.slice(0, 22).join('\n') + '\n\n' + head; break;
      }
    } catch {}
    if (!safe) syncCosFromGame();
    lastTail = tail.slice(-60);
    try { if (win && !win.isDestroyed()) win.webContents.setFrameRate(60); } catch {}
    send('closed', { version, code, hs, safe, why: explainCrash(head + '\n' + tail.join('\n'), code), log: head + tail.slice(-30).join('\n') });
  });
  try {
    // Anmeldung läuft gleichzeitig mit Java- und Fabric-Prüfung (spart Wartezeit)
    let authP;
    if (readAcc() && !off) {
      send('status', 'Melde bei Microsoft an …');
      authP = msAuth().catch(() => { throw new Error('Microsoft-Anmeldung abgelaufen. Melde dich in den Einstellungen neu an.'); });
    } else authP = Promise.resolve(Authenticator.getAuth(username || 'Cloudy'));
    authP.catch(() => {});
    send('status', 'Prüfe Java …');
    const javaPath = await ensureJava(bv(version));
    let custom;
    if (fabric) {
      try {
        send('status', 'Richte Fabric ein …');
        custom = await ensureFabric(version);
        fs.mkdirSync(modsDir(version), { recursive: true });
        const perf1 = /^1\.(1[7-9]|2[01])(\.|$)/.test(bv(version)), perfOk = perf1 || (use26 = !!perf && +perf26 > 0 && +bv(version).split('.')[0] >= 26 && !(perf26Bad()[bv(version)] > +perf26)); // 26.x nur, wenn in den Einstellungen erlaubt und noch nicht damit abgestürzt. Sodium & Co. nur für getestete Versionen (1.17–1.21); neue Versionen (z. B. 26.x) stürzen damit auf manchen PCs nativ ab
        if (!perfOk) { // schon installierte Leistungs-Mods für diese Version abschalten (Absturz 0xC0000005 vermeiden)
          try { for (const f of fs.readdirSync(modsDir(version))) if (f.endsWith('.jar') && /^(sodium|lithium|ferritecore|ferrite-core|entityculling|modernfix|iris|trender)/i.test(f)) modOff(modsDir(version), f); } catch {}
          if (perf) send('status', 'Neue Version: Leistungs-Mods werden zur Sicherheit übersprungen …');
        }
        const noTouch = handsOff(version), wantMods = ['fabric-api', ...(perf && perfOk ? (gfx === 'vulkan' && perf1 ? PERF_VK : PERF).slice(1) : [])].filter(m => !noTouch.has(plain(m)));
        const mrOk = (perf || clientMods.length > 0) && !modsFresh(version, wantMods) ? await modrinthUp() : true; // alles frisch geprüft: keine Netzabfrage nötig
        if (!mrOk) send('status', 'Modrinth ist nicht erreichbar – Mod-Downloads werden übersprungen, Minecraft startet trotzdem.');
        if (perf && mrOk) {
          const vk = gfx === 'vulkan' && perf1;
          if (vk) { try { for (const f of fs.readdirSync(modsDir(version))) if (f.endsWith('.jar') && /^(sodium|immediatelyfast|iris)/i.test(f)) modOff(modsDir(version), f); } catch {} send('status', 'Vulkan-Modus (VulkanMod, experimentell) …'); }
          else { try { for (const f of fs.readdirSync(modsDir(version))) if (f.endsWith('.jar.disabled') && /^(sodium|immediatelyfast)/i.test(f) && !noTouch.has(modIdOf(version, f))) fs.renameSync(path.join(modsDir(version), f), path.join(modsDir(version), f.slice(0, -9))); } catch {} try { for (const f of fs.readdirSync(modsDir(version))) if (f.endsWith('.jar') && /^vulkanmod/i.test(f)) modOff(modsDir(version), f); } catch {} }
          send('status', 'Prüfe Leistungs-Mods …'); if (wantMods[0] === 'fabric-api') await installMod(wantMods[0], version).catch(() => {}); await Promise.all(wantMods.filter(m => m !== 'fabric-api').map(m => installMod(m, version).catch(() => {}))); // Fabric API zuerst, weil andere sie als Abhängigkeit laden
          if (!X9.isFrozen(version)) await dropOldMods(version, wantMods).catch(() => {});
          try { // Pruefen, ob die Leistungs-Mods wirklich da sind, und es sichtbar sagen (statt still ohne sie zu starten)
            const have = fs.readdirSync(modsDir(version)).filter(f => f.endsWith('.jar')).map(f => f.toLowerCase());
            const miss = (perfOk ? (vk ? PERF_VK : PERF) : []).filter(m => m !== 'fabric-api' && !noTouch.has(plain(m)) && !have.some(f => f.includes(m.replace('-', '')) || f.includes(m)));
            if (!perfOk) send('status', 'Hinweis: Für ' + bv(version) + ' werden Sodium & Co. nicht installiert – dadurch weniger FPS. (Einstellungen → Spiel)');
            else if (miss.length) send('status', 'Leistungs-Mods fehlen: ' + miss.join(', ') + ' (Modrinth-Download fehlgeschlagen?) – Minecraft startet trotzdem.');
          } catch {}
        }
        const hudOn = !safe && hud && Object.values(hud).some(Boolean);
        const explicit = clientMods.length > 0 || (cheats && unlocked()) || Object.keys(cosEq).length > 0 || hudOn || sndOn;
        let clientStale = false; // Client-Mod automatisch bauen/aktualisieren wie die Leistungs-Mods (Jar fehlt oder ist veraltet)
        make26(bv(version));
        if (mcOk(bv(version)) && (explicit || perf) && !clientHasCosmetics(bv(version)) && isAdminNow() && mrOk && Date.now() - (global.cloudyBuildFail || 0) > 600000 && fs.existsSync(path.join(__dirname, 'client-src', 'build.gradle'))) {
          send('status', 'Cloudy Client wird aktualisiert … (beim ersten Mal einige Minuten)');
          const off = onClientBuild(t => send('status', t)); const r = await buildClient(bv(version)); off();
          if (!r.ok) { global.cloudyBuildFail = Date.now(); clientStale = !!clientJar(bv(version)); send('status', 'Cloudy Client konnte nicht gebaut werden' + (clientStale ? ' – die alte Version wird übersprungen.' : '.')); }
        }
        const wantClient = explicit || (perf && !!clientJar(bv(version)) && mcOk(bv(version))); // Cloudy Client (F7) gehört zu den Auto-Mods
        const dst = path.join(modsDir(version), 'cloudy-client.jar'), src = clientJar(bv(version));
        if (wantClient && !clientStale && mcOk(bv(version)) && src) {
          send('status', 'Installiere Cloudy Client …');
          if (mrOk) await installMod('fabric-api', version).catch(() => {});
          try { const a = fs.statSync(src), b = fs.existsSync(dst) && fs.statSync(dst); if (!b || b.size !== a.size) fs.copyFileSync(src, dst); } catch { fs.copyFileSync(src, dst); } // nur kopieren, wenn geändert: sonst wird das Start-Cache-Archiv (CDS) jedes Mal ungültig und der Start dauert
        } else {
          fs.rmSync(dst, { force: true });
          if (explicit) send('status', !src ? 'Cloudy Client fehlt (client/cloudy-client.jar) – starte ohne.' : `Cloudy Client gibt es ab 1.21.4 (in den Shop-Einstellungen für ${bv(version)} bauen) – starte ohne.`);
        }
      } catch (e) { custom = undefined; send('status', 'Kein Fabric für diese Version – starte Vanilla.'); }
    }
    fs.mkdirSync(gameDir(version), { recursive: true });
    if (safe >= 2) for (const f of ['options.txt', 'optionsshaders.txt']) try { const p = path.join(gameDir(version), f); if (fs.existsSync(p)) fs.renameSync(p, p + '.cloudy-backup'); } catch {} // Einstellungen zurücksetzen (Sicherung bleibt)
    if (syncOpts !== false) try { optsSync.apply(gameDir(version), sharedDir); } catch {}
    let place = null; try { place = X9.winPlace(String(version)); } catch {}
    try { X9.preLaunch(String(version), server && server.host); } catch {} // erst nach dem Abgleich, sonst wird es gleich wieder überschrieben
    try { applyPreset(gameDir(version), preset); } catch {}
    try { syncShopPacks(gameDir(version), equipNow()); } catch {}
    if (minimize && win) win.minimize();
    if (launchCancelled) throw new Error('Start abgebrochen.');
    try { const n = purgeBrokenJars(path.join(root, 'libraries')) + purgeBrokenJars(path.join(root, 'versions')); if (n) send('status', `${n} beschädigte Bibliothek(en) werden neu geladen …`); } catch {}
    if (safe) fastAssets.reset(root); // Sicherer Start prüft jede Spieldatei neu
    const auth = await authP;
    let newClasses = null; // 26.x: eigenen Classpath verwenden
    if (custom && !/^1\./.test(bv(version))) { try { send('status', 'Bibliotheken werden geprüft …'); const cp = await buildClasspath(custom, bv(version)); if (cp.some(f => /fabric-loader/.test(f))) newClasses = cp; } catch (e) { send('status', 'Eigener Classpath nicht möglich: ' + e.message); } }
    try { await plusP; await petP; if (currentUser) shopWrite(() => ({}), true); } catch {} // Cloudy+-Items fuers Spiel freischalten (oder wieder sperren)
    try { if (!fs.existsSync(cosFile)) fs.writeFileSync(cosFile, JSON.stringify({ user: '', equip: {}, owned: [] })); } catch {} // ohne Datei laedt die Mod keine Cosmetics-Anzeige (auch nicht die der anderen)
    const proc = await launcher.launch({
      authorization: auth,
      root, javaPath,
      version: { number: bv(version), type, ...(custom ? { custom } : {}) },
      overrides: { gameDirectory: gameDir(version), ...(newClasses ? { classes: newClasses } : {}) },
      memory: { max: `${ram}G`, min: +ram >= 4 ? '2G' : '1G' },
      customArgs: [...(IS_MAC ? ['-XstartOnFirstThread'] : []), ...cdsFlags(version, safe), ...(/UseZGC|UseG1GC|UseShenandoah|UseParallelGC|UseSerialGC|UseConcMarkSweep/.test(jvm || '') || safe ? [] : GC_FLAGS), ...(jvm ? jvm.split(/\s+/).filter(Boolean) : []),
        `-Dcloudy.mods=${clientMods.join(',')}`, ...(hasCape() ? [`-Dcloudy.cape=${capeFile}`] : []), ...(!safe && fs.existsSync(cosFile) ? [`-Dcloudy.cosmetics=${cosFile}`] : []), `-Dcloudy.cfg=${cfgFile}`, `-Dcloudy.coswant=${cosWant}`, `-Dcloudy.cosoth=${cosOth}`, `-Dcloudy.lyrics=${lyricsFile}`, `-Dcloudy.cmd=${cmdFile}`, `-Dcloudy.spotify=${spListFile}`, ...(two ? [] : [`-Dcloudy.qstat=${qstatFile}`]), `-Dcloudy.trip=${X9.tripFile}`, `-Dcloudy.bin=${path.join(root, 'welten-papierkorb')}`, `-Dcloudy.inst=${version}`, ...(place ? [`-Dcloudy.win=${place.win}`] : []), `-Dcloudy.ver=${CLIENT_BUILD}`, ...(hud && !safe ? [`-Dcloudy.hud=${Object.entries(hud).filter(([, v]) => v).map(([k]) => k).join(',')}`] : []), ...(sndOn ? [`-Dcloudy.sounds=${sndActive}`] : []), ...(cheats && unlocked() ? ['-Dcloudy.cheats=1'] : [])],
      ...(place && place.w ? { window: { width: place.w, height: place.h } } : ww && wh ? { window: { width: +ww, height: +wh } } : {}),
      ...(server && !modernQP(bv(version)) ? { server: { host: server.host, port: String(server.port || 25565) } } : {}),
      ...(!server && world && modernQP(bv(version)) && fs.existsSync(path.join(gameDir(version), 'saves', path.basename(String(world)), 'level.dat')) ? { customLaunchArgs: ['--quickPlaySingleplayer', path.basename(String(world))] } : {}),
      ...(server && modernQP(bv(version)) ? { customLaunchArgs: ['--quickPlayMultiplayer', `${server.host === 'localhost' ? '127.0.0.1' : server.host}:${server.port || 25565}`] } : {})
    });
    if (!proc) throw new Error('Start fehlgeschlagen.');
    if (launchCancelled) { try { proc.kill(); } catch {} throw new Error('Start abgebrochen.'); }
    if (two) { mcTwo = proc; mcTwo.ver = String(version); send('gameStart2', { version }); return { ok: true, second: true }; }
    mcVer = String(version); mcProc = proc; try { fs.rmSync(qstatFile, { force: true }); } catch {} qsLast = { sid: '', d: {} }; qsMp = false; qSend('/quests/event', { type: 'launch' }); playSess = { who: currentUser, v: version, t: Date.now(), coinMs: 0, earned: 0 }; { const hb = setInterval(() => { if (mcProc !== proc) return clearInterval(hb); send('hb', {}); }, 6000); } /* Zeitgeber fuer die Freunde: laeuft auch, wenn das Fenster minimiert ist */ try { send('gameStart', {}); } catch {} try { if (win && !win.isDestroyed()) win.webContents.setFrameRate(15); } catch {} try { dcGame = { version: bv(version), server: server && server.host ? String(server.name || server.host).slice(0, 30) : '' }; dcStart = Date.now(); dcUpdate(); } catch {} try { cosNetStart(auth && auth.name); } catch {} try { diaStart(version, server); } catch {} proc.on('close', () => { try { diaEnd(); } catch {} playTick(true); if (mcProc === proc) { mcProc = null; mcVer = ''; cosNetStop(); dcGame = null; dcStart = Date.now(); dcUpdate(); } });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

// Portable-Update: Die neu geladene Datei kopiert sich über die alte (sobald diese frei ist) und startet sie – ohne Batch-Skript
async function replacePortable() {
  const old = (process.argv.find(x => x.startsWith('--cloudy-replace=')) || '').slice(17), me = process.env.PORTABLE_EXECUTABLE_FILE;
  if (!old || !me) return false;
  for (let i = 0; i < 60; i++) { try { fs.copyFileSync(me, old); break; } catch { await new Promise(r => setTimeout(r, 1000)); } }
  try { spawn(old, [], { detached: true, stdio: 'ignore', windowsHide: false }).unref(); } catch {}
  app.exit(0); return true;
}
app.whenReady().then(async () => { if (await replacePortable()) return; if (!localUpdate.applyOnStart()) createWindow(); });
app.on('window-all-closed', () => app.quit());
app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
