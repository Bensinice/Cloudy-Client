// Erklaert Abstuerze in einfacher Sprache. Eingabe: Log-Text und Exit-Code, Ausgabe: { id, title, text, fix, mod? } oder null.
// title/text sind deutsch, die Oberflaeche uebersetzt sie (i18n-add.js). fix: ram | ramless | nomods | java | conflict | space | driver | removemod | retry
const RULES = [
  [/OutOfMemoryError|There is insufficient memory for the Java Runtime|GC overhead limit/i, l => /insufficient memory for the Java Runtime|Could not reserve enough space/i.test(l)
    ? { id: 'ramless', title: 'Dein PC hatte zu wenig freien Speicher', text: 'Schließe andere Programme oder gib Minecraft etwas weniger Arbeitsspeicher.', fix: 'ramless' }
    : { id: 'ram', title: 'Minecraft hatte zu wenig Arbeitsspeicher', text: 'Gib dem Spiel mehr Arbeitsspeicher, dann läuft es wieder.', fix: 'ram' }],
  [/Could not reserve enough space|Invalid maximum heap size/i, () => ({ id: 'ramless', title: 'Dein PC hatte zu wenig freien Speicher', text: 'Schließe andere Programme oder gib Minecraft etwas weniger Arbeitsspeicher.', fix: 'ramless' })],
  [/UnsupportedClassVersionError|class file version \d+/i, () => ({ id: 'java', title: 'Die falsche Java-Version wurde benutzt', text: 'Cloudy kann Java neu laden. Danach passt es wieder zu deiner Minecraft-Version.', fix: 'java' })],
  [/Unrecognized (VM )?option|Could not create the Java Virtual Machine/i, () => ({ id: 'args', title: 'Ein Java-Argument ist falsch', text: 'In den Einstellungen steht unter „Zusätzliche Java-Argumente“ etwas, das Java nicht kennt.', fix: 'args' })],
  [/No space left on device|not enough space on the disk|Es steht nicht genug Speicherplatz/i, () => ({ id: 'space', title: 'Deine Festplatte ist voll', text: 'Mach etwas Platz frei. Cloudy kann alte Dateien für dich aufräumen.', fix: 'space' })],
  [/Incompatible mods found|ModResolutionException|Mod resolution (failed|encountered)|DuplicateModsFoundException/i, l => {
    const m = /(?:Mod|mod) '([^']{2,60})'[^\n]{0,80}?(?:requires|is incompatible with|breaks)[^\n]{0,60}?(?:'([^']{2,60})'|mod ([\w-]{2,40}))/.exec(l) || /- (?:Install|Replace|Remove) (?:mod )?'?([^'\n,(]{2,60})/.exec(l);
    return { id: 'mods', title: 'Zwei Mods passen nicht zusammen', text: 'Eine Mod fehlt oder verträgt sich nicht mit einer anderen.', mod: m ? [m[1], m[2] || m[3]].filter(Boolean).join(' + ') : '', fix: 'conflict' }; }],
  [/Mixin apply (?:for mod ([\w-]+) )?failed|MixinApplyError|InvalidMixinException|MixinTransformerError/i, l => { const m = /(?:from mod |for mod |\bmod )([a-z][\w-]{1,40})\b/.exec(l.slice(Math.max(0, l.search(/mixin/i) - 200))); return { id: 'mixin', title: 'Eine Mod passt nicht zu dieser Minecraft-Version', text: 'Aktualisiere die Mod oder schalte sie aus.', mod: m ? m[1] : '', fix: 'nomods' }; }],
  [/GLFW error|Failed to (create|initialize) (window|GLFW)|OpenGL.{0,40}not support|WGL: The driver does not appear|Pixel format not accelerated/i, () => ({ id: 'gl', title: 'Dein Grafiktreiber macht Probleme', text: 'Installiere den neuesten Treiber für deine Grafikkarte und starte den PC neu.', fix: 'driver' })],
  [/ZipException|zip END header not found|Invalid or corrupt jarfile|error in opening zip file/i, () => ({ id: 'broken', title: 'Eine Datei ist kaputt', text: 'Beim Herunterladen ging etwas schief. Starte noch einmal, Cloudy lädt die Datei dann neu.', fix: 'retry' })],
  [/session\.lock|The save is being accessed from another location/i, () => ({ id: 'lock', title: 'Die Welt ist noch woanders offen', text: 'Schließe das andere Minecraft und starte noch einmal.', fix: 'retry' })],
  [/NoClassDefFoundError|ClassNotFoundException|NoSuchMethodError|NoSuchFieldError/i, l => { const m = /(?:NoClassDefFoundError|ClassNotFoundException|NoSuchMethodError|NoSuchFieldError)[^\n]*/.exec(l), lib = /fabric\/?\.?api|net[./]fabricmc[./]fabric/i.test(m ? m[0] : ''); return lib
    ? { id: 'fabricapi', title: 'Die Fabric API fehlt oder ist zu alt', text: 'Viele Mods brauchen sie. Aktualisiere deine Mods.', fix: 'conflict' }
    : { id: 'class', title: 'Eine Mod ist für eine andere Version gebaut', text: 'Aktualisiere deine Mods oder starte einmal ohne Mods.', fix: 'nomods' }; }]
];
function explain(log, code) {
  const l = String(log || '').slice(0, 400000); if (!code) return null;
  for (const [re, f] of RULES) if (re.test(l)) return f(l);
  if (code === 3221225477 || code === -1073741819) return { id: 'native', title: 'Der Grafiktreiber oder ein Overlay ist abgestürzt', text: 'Aktualisiere deinen Grafiktreiber und schließe Overlays wie Discord oder MSI Afterburner.', fix: 'driver' };
  if (code === 137 || code === 143 || code === 1073807364 || code === -1073741510 || code === 3221225786) return { id: 'killed', title: 'Minecraft wurde von außen beendet', text: 'Zum Beispiel über den Task-Manager oder weil der Speicher voll war.', fix: 'retry' };
  return null;
}
module.exports = { explain };
