package app.cloudy.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import app.cloudy.client.compat.GuiGraphics;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

/** Klang im Spiel: Lautstaerke je Art, einzelne Geraeusche stumm, Musik je Ort, Hoehle, Wald, Regen auf dem Dach, Lied merken, Notenblock-Lieder. */
public final class Sounds {
	private Sounds() {}
	private static final Random R = new Random(); private static int tick; private static boolean mine; private static long now() { return System.currentTimeMillis(); }

	// ---------- 477 Regler, 478 einzelne Geraeusche ----------
	private static final String[][] G = {{"steps", "Footsteps"}, {"animals", "Animals"}, {"monsters", "Monsters"}, {"rain", "Rain and thunder"}, {"chests", "Chests"}, {"doors", "Doors"}, {"water", "Water and lava"}, {"portal", "Portals"}, {"machines", "Pistons and machines"}, {"build", "Placing and breaking"}};
	private static final int[] vol = new int[G.length]; private static final Set<String> mute = new HashSet<>(); private static boolean loaded; private static final LinkedHashMap<String, Long> heard = new LinkedHashMap<>();
	private static void load() { if (loaded) return; loaded = true; JsonObject o = Store.obj(Store.any(), "laut"); for (int i = 0; i < G.length; i++) vol[i] = Math.max(0, Math.min(100, Store.num(o, G[i][0], 100))); for (var e : Store.arr(Store.any(), "stumm")) mute.add(e.getAsString()); }
	private static void save() { JsonObject o = Store.obj(Store.any(), "laut"); for (int i = 0; i < G.length; i++) o.addProperty(G[i][0], vol[i]); JsonArray a = Store.arr(Store.any(), "stumm"); while (a.size() > 0) a.remove(0); for (String s : mute) a.add(s); Store.touch(); }
	private static int group(String p, String cat) {
		if (p.startsWith("weather.")) return 3; if (p.contains("chest") || p.contains("barrel") || p.contains("shulker_box")) return 4; if (p.contains("door") || p.contains("fence_gate")) return 5; if (p.contains("portal")) return 7;
		if (p.endsWith(".step") || p.endsWith(".fall")) return p.startsWith("entity.") && !p.startsWith("entity.player") ? mob(cat) : 0; if (p.startsWith("block.water") || p.startsWith("block.lava") || p.contains("bubble_column") || p.contains("splash") || p.contains("swim")) return 6;
		if (p.contains("piston") || p.contains("dispenser") || p.contains("minecart") || p.contains("furnace") || p.contains("hopper") || p.contains("crafter")) return 8; if (p.startsWith("block.") && (p.endsWith(".place") || p.endsWith(".break") || p.endsWith(".hit"))) return 9; return p.startsWith("entity.") && !p.startsWith("entity.player") ? mob(cat) : -1;
	}
	private static int mob(String cat) { return cat.equals("hostile") ? 2 : cat.equals("neutral") ? 1 : -1; }
	/** Faktor fuer die Lautstaerke eines Klangs (id ohne minecraft:). */
	public static float factor(String id, String cat) {
		if (id.startsWith("ui.")) return 1f; load(); String p = path(id); float f = 1f; if (ModConfig.isOn("soundmix")) { if (mute.contains(id)) return 0f; int g = group(p, cat); if (g >= 0) f = vol[g] / 100f; }
		if (p.startsWith("weather.rain") && under && ModConfig.isOn("roofrain")) f *= 0.62f; if (talk && (cat.equals("music") || cat.equals("record"))) f *= 0.3f; return f;
	}
	public static float pitch(String id) { return under && path(id).startsWith("weather.rain") && ModConfig.isOn("roofrain") ? 0.72f : 1f; }
	private static String path(String id) { return id.startsWith("minecraft:") ? id.substring(10) : id; }
	/** Jeder gespielte Klang; Musik und Knoepfe zaehlen nicht zur Liste. */
	public static void heard(String id, String cat) { if (mine || cat.equals("music") || cat.equals("record") || path(id).startsWith("ui.")) return; synchronized (heard) { heard.remove(id); heard.put(id, now()); if (heard.size() > 40) heard.remove(heard.keySet().iterator().next()); } }
	private static final Map<String, String> WHAT = Map.ofEntries(Map.entry("ambient", "Voice"), Map.entry("step", "Steps"), Map.entry("hurt", "Hurt"), Map.entry("death", "Death"), Map.entry("open", "Opening"), Map.entry("close", "Closing"), Map.entry("break", "Breaking"), Map.entry("place", "Placing"), Map.entry("hit", "Hitting"), Map.entry("fall", "Falling"), Map.entry("eat", "Eating"), Map.entry("click_on", "Click"), Map.entry("click_off", "Click"));
	private static String nice(String s) { s = s.replace('_', ' ').replace('.', ' '); return s.isEmpty() ? s : Character.toUpperCase(s.charAt(0)) + s.substring(1); }
	static String name(String id) { String p = path(id); String[] a = p.split("\\."); if (a.length < 2) return nice(p); String k = a[0] + ".minecraft." + a[1], t = N.text(k); if (t.equals(k)) t = nice(a[1]); String e = a[a.length - 1]; return a.length < 3 ? t : t + " · " + Lang.t(WHAT.getOrDefault(e, nice(e))); }
	private static int drag = -1;
	private static void mixer(Panel p, GuiGraphics c, int x, int y, int w, int h, int mx, int my, boolean down) {
		load(); int cw = (w - 12) / 2; if (!down) { if (drag >= 0) { drag = -1; save(); } }
		for (int i = 0; i < G.length; i++) { int cx = x + i % 2 * (cw + 12), cy = y + i / 2 * 24, bx = cx + 2, bw = cw - 4; Ui.txt(c, G[i][1], cx + 2, cy, 0xFFFFFFFF); String v = vol[i] + " %"; Ui.txt(c, v, cx + cw - Ui.w(v) - 2, cy, 0xFFB8C6E8);
			if (down && drag < 0 && Ui.in(mx, my, cx, cy + 8, cw, 13)) drag = i; if (drag == i) vol[i] = Math.max(0, Math.min(100, Math.round((mx - bx) * 20f / bw) * 5)); int k = Math.round(bw * vol[i] / 100f);
			Sky.round(c, bx, cy + 13, bw, 4, 2, 0x44000000); if (k > 3) Sky.round(c, bx, cy + 13, k, 4, 2, 0xFF6FB4FF); Sky.round(c, Math.max(bx, Math.min(bx + bw - 8, bx + k - 4)), cy + 11, 8, 8, 4, 0xFFFFFFFF); }
	}

	// ---------- 471 Musik nach Ort, 485 Lied merken, 486 mitzaehlen ----------
	static String song = ""; private static long songT; public static boolean lately() { return now() - songT < 120000; } private static JsonObject songs; private static JsonObject songs() { if (songs == null) songs = Store.read("cloudy-lieder.json"); return songs; }
	/** Die Musik wechselt (Datei des Liedes, zum Beispiel minecraft:music/game/sweden). */
	public static void song(String file) { song = file; songT = now(); JsonObject n = Store.obj(songs(), "n"), l = new JsonObject(); n.addProperty(file, Store.num(n, file, 0) + 1); l.addProperty("s", file); l.addProperty("t", now()); JsonArray a = Store.arr(songs(), "l"); a.add(l); while (a.size() > 400) a.remove(0); Store.write("cloudy-lieder.json", songs()); }
	static String title(String f) { return nice(f.substring(f.lastIndexOf('/') + 1)); }
	private static boolean fav(String f) { for (var e : Store.arr(songs(), "f")) if (e.getAsString().equals(f)) return true; return false; }
	private static void keep(String f) { JsonArray a = Store.arr(songs(), "f"); if (fav(f)) { for (int i = a.size() - 1; i >= 0; i--) if (a.get(i).getAsString().equals(f)) a.remove(i); } else a.add(f); Store.write("cloudy-lieder.json", songs()); }
	private static double[] home() { JsonArray a = Store.arr(Store.world(), "heim"); return a.size() < 3 ? null : new double[] {a.get(0).getAsDouble(), a.get(1).getAsDouble(), a.get(2).getAsDouble()}; }
	private static void home(boolean set) { JsonArray a = Store.arr(Store.world(), "heim"); while (a.size() > 0) a.remove(0); if (set) { a.add(Math.floor(V.x())); a.add(Math.floor(V.y())); a.add(Math.floor(V.z())); } Store.touch(); }
	private static String spot = "";
	/** Welche Musik hier passt; leer = Minecraft entscheidet. */
	public static String place() { return ModConfig.isOn("placemusic") && V.inWorld() ? spot : ""; }
	private static void spot() {
		spot = ""; if (!V.dim().equals("overworld")) return; double[] h = home(); if (h == null) for (Waypoints.P p : Waypoints.list()) if (p.dim.contains("overworld") && p.name.toLowerCase(Locale.ROOT).matches(".*(home|haus|zuhause|heim|basis|base).*")) { h = new double[] {p.x, p.y, p.z}; break; }
		if (h != null && Math.hypot(h[0] - V.x(), h[2] - V.z()) < 56 && Math.abs(h[1] - V.y()) < 40) spot = "minecraft:music.creative"; else if (V.y() < 0 && roof) spot = "minecraft:music.overworld.deep_dark"; else if (V.y() < 45 && roof) spot = "minecraft:music.overworld.dripstone_caves";
	}

	// ---------- 476 leiser beim Reden: der Launcher meldet, ob gerade jemand spricht ----------
	private static boolean talk; private static long cfgT;
	private static void talk() { if (!ModConfig.isOn("talkduck")) { talk = false; return; } try { Path p = Path.of(System.getProperty("cloudy.cfg", "")); long m = Files.getLastModifiedTime(p).toMillis(); if (m != cfgT) { cfgT = m; JsonObject o = JsonParser.parseString(Files.readString(p)).getAsJsonObject(); talk = o.has("talk") && o.get("talk").getAsBoolean(); } if (talk && now() - cfgT > 120000) talk = false; } catch (Exception e) { talk = false; } }

	// ---------- 480 Hoehle, 481 Wald, 482 Dach ----------
	private static boolean roof, under; private static double size; private record Late(int t, String id, float v, float p) {} private static final List<Late> late = new ArrayList<>(); private static int next = 200, bird = 100, leaf = 60, brook = 60;
	private static void play(String id, float v, float p) { mine = true; try { W.sound(id, v, p); } finally { mine = false; } }
	private static void echo(String id, float v, float p) { late.add(new Late(tick, id, v, p)); if (size < 5) return; int gap = 2 + (int) (size / 4), n = size > 14 ? 3 : size > 9 ? 2 : 1; for (int i = 1; i <= n; i++) late.add(new Late(tick + gap * i, id, v * (float) Math.pow(0.42, i), p * 0.97f)); }
	private static final double[][] DIR = new double[12][]; static { for (int i = 0; i < 12; i++) { double a = i * Math.PI / 6, y = i % 3 == 0 ? 0.6 : i % 3 == 1 ? 0 : -0.15, h = Math.sqrt(1 - y * y); DIR[i] = new double[] {Math.cos(a) * h, y, Math.sin(a) * h}; } }
	private static void around() {
		int x = (int) Math.floor(V.x()), y = (int) Math.floor(V.y() + 1), z = (int) Math.floor(V.z()); int t = N.top(x, z); roof = t > y + 5 && V.y() < 60 || V.dim().equals("overworld") && t > y + 14; under = t > y + 1; if (!roof) { size = 0; return; }
		double s = 0; for (double[] d : DIR) { int i = 1; while (i < 26 && W.free(W.block((int) Math.floor(V.x() + d[0] * i), (int) Math.floor(V.y() + 1.2 + d[1] * i), (int) Math.floor(V.z() + d[2] * i)))) i++; s += i; } size = s / DIR.length;
	}
	private static boolean wood() { String b = W.biome(); return b.contains("forest") || b.contains("taiga") || b.contains("birch") || b.contains("cherry") || b.contains("grove") || b.contains("jungle") || b.contains("meadow"); }
	private static void air() {
		for (int i = late.size() - 1; i >= 0; i--) if (tick >= late.get(i).t()) { Late l = late.remove(i); play(l.id(), l.v(), l.p()); }
		if (tick % 20 == 0) around(); if (!V.dim().equals("overworld")) return;
		if (ModConfig.isOn("cavesound") && roof && V.y() < 60 && tick >= next) { next = tick + 90 + R.nextInt(200); if (size > 11 && R.nextInt(3) == 0) echo("minecraft:block.beacon.ambient", 0.05f, 0.5f); else { int n = 1 + R.nextInt(2); for (int i = 0; i < n; i++) echo("minecraft:block.pointed_dripstone.drip_water" + (size > 7 ? "_into_cauldron" : ""), 0.12f + R.nextFloat() * 0.12f, 0.8f + R.nextFloat() * 0.5f); } }
		if (!ModConfig.isOn("woodsound") || under || N.rain() > 0.2f || !wood()) return; long t = U.time() % 24000;
		if ((t < 6000 || t > 23000) && tick >= bird) { bird = tick + 70 + R.nextInt(190); float p = 1.75f + R.nextFloat() * 0.25f, v = 0.05f + R.nextFloat() * 0.07f; int n = 1 + R.nextInt(4); for (int i = 0; i < n; i++) late.add(new Late(tick + i * (3 + R.nextInt(3)), "minecraft:entity.parrot.ambient", v, Math.min(2f, p + (R.nextFloat() - 0.5f) * 0.2f))); }
		if (tick >= leaf) { leaf = tick + 80 + R.nextInt(160); play("minecraft:block.azalea_leaves.step", 0.05f, 0.55f + R.nextFloat() * 0.2f); }
		if (tick >= brook) { brook = tick + 50; int x = (int) Math.floor(V.x()), y = (int) Math.floor(V.y()), z = (int) Math.floor(V.z()); for (int i = 0; i < 40; i++) { int a = R.nextInt(17) - 8, b = R.nextInt(6) - 4, d = R.nextInt(17) - 8; if (N.water(x + a, y + b, z + d)) { play("minecraft:block.water.ambient", 0.05f * (1f - (float) Math.hypot(a, d) / 14f) + 0.02f, 1.1f + R.nextFloat() * 0.3f); break; } } }
	}

	// ---------- 487 Notenbloecke mit Liedern: gemeinfreie Melodien, Zahl = Klicks, Komma-Teil = Laenge in Vierteln ----------
	private static final Object[][] SONGS = {
		{"Ode to Joy", 5, "10 10 11 13 13 11 10 8 6 6 8 10 10:1.5 8:.5 8:2 10 10 11 13 13 11 10 8 6 6 8 10 8:1.5 6:.5 6:2"}, {"Twinkle, twinkle, little star", 5, "6 6 13 13 15 15 13:2 11 11 10 10 8 8 6:2 13 13 11 11 10 10 8:2 13 13 11 11 10 10 8:2 6 6 13 13 15 15 13:2 11 11 10 10 8 8 6:2"},
		{"Jingle Bells", 4, "10 10 10:2 10 10 10:2 10 13 6:1.5 8:.5 10:4 11 11 11:1.5 11:.5 11 10 10 10:.5 10:.5 10 8 8 10 8:2 13:2"}, {"Brother John", 5, "6 8 10 6 6 8 10 6 10 11 13:2 10 11 13:2 13:.5 15:.5 13:.5 11:.5 10 6 13:.5 15:.5 13:.5 11:.5 10 6 6 1 6:2 6 1 6:2"},
		{"All my little ducklings", 5, "6 8 10 11 13:2 13:2 15 15 15 15 13:4 15 15 15 15 13:4 11 11 11 11 10:2 10:2 8 8 8 8 6:4"}, {"Happy Birthday", 5, "1:.5 1:.5 3 1 6 5:2 1:.5 1:.5 3 1 8 6:2 1:.5 1:.5 13 10 6 5 3 11:.5 11:.5 10 6 8 6:2"}};
	private static int sel = -1, at; private static int[] note; private static double[] len; private static int from = -1; private static boolean guide; private static int[] last;
	private static void pick(int i) { sel = i; at = 0; from = -1; String[] a = ((String) SONGS[i][2]).split(" "); note = new int[a.length]; len = new double[a.length]; for (int k = 0; k < a.length; k++) { String[] q = a[k].split(":"); note[k] = Integer.parseInt(q[0]); len[k] = q.length > 1 ? Double.parseDouble("0" + q[1]) : 1; } }
	private static int ticks(int i) { return (int) Math.max(2, Math.round(len[i] * 8)); }
	/** Verstaerker hinter diesem Block: eine Stufe sind zwei Ticks, mehr als vier Stufen brauchen einen zweiten. */
	private static String wait(int i) { int r = ticks(i) / 2; StringBuilder s = new StringBuilder(); while (r > 0) { if (s.length() > 0) s.append(" + "); s.append(Math.min(4, r)); r -= 4; } return s.toString(); }
	private static void playSong() { if (from < 0 || note == null) return; int t = tick - from, k = 0; for (int i = 0; i < note.length; i++) { if (t == k) { at = i; play("minecraft:block.note_block.harp", 0.7f, (float) Math.pow(2, (note[i] - 12) / 12.0)); } k += ticks(i); } if (t > k) from = -1; }
	private static void check() { if (!guide || note == null || at >= note.length) return; int[] p = W.look(); if (p == null) return; String k = W.key(W.block(p[0], p[1], p[2])); int i = k.indexOf("note="); if (!k.contains("note_block") || i < 0) return; int n = Integer.parseInt(k.substring(i + 5).split("[^0-9]")[0]); if (last != null && last[0] == p[0] && last[1] == p[1] && last[2] == p[2]) return; if (n != note[at]) return; last = p; at++; W.sound("minecraft:entity.experience_orb.pickup", 0.3f, 1.4f); if (at >= note.length) { guide = false; at = 0; V.msg("Your song is finished. Press the first block!", true); } }
	private static Panel songPage(Panel up) {
		return new Panel("Note block songs", up, (p, l) -> { if (sel < 0) { for (int i = 0; i < SONGS.length; i++) { int k = i; l.add(Panel.row(W.stack("minecraft:note_block"), (String) SONGS[i][0], ((String) SONGS[i][2]).split(" ").length + " " + Lang.t("note blocks")).btn("Choose", () -> pick(k))); } return; }
			l.add(Panel.row(W.stack("minecraft:music_disc_cat"), (String) SONGS[sel][0], "Listen to it first").btn(from < 0 ? "Listen" : "Stop", () -> from = from < 0 ? tick + 1 : -1)); l.add(Panel.row(W.stack("minecraft:note_block"), "Build along", "Cloudy shows each block on screen. Tune it and look at it, then the next one appears.").btn(guide ? "Stop" : "Start", () -> { guide = !guide; last = null; if (guide) V.open(null); })); l.add(Panel.row("Another song", "").btn("Choose", () -> { sel = -1; guide = false; from = -1; }));
			l.add(Panel.head("All blocks in order")); for (int i = 0; i < note.length; i++) { int k = i; l.add(Panel.row(i + 1 + ". " + note[i] + " " + Lang.t("clicks"), Lang.t("Repeater after it") + ": " + wait(i)).col(i == at ? 0x7FE3A8 : 0x3D6FB8).btn("Here", () -> { at = k; last = null; })); } });
	}
	public static void hud(GuiGraphics c, int w, int h) {
		if (!guide || note == null || at >= note.length || !V.noScreen()) return; String a = Lang.t("Block") + " " + (at + 1) + " / " + note.length + ":  " + note[at] + " " + Lang.t("clicks"), b = Lang.t("Repeater after it") + ": " + wait(at); int bw = Math.max(Ui.w(a), Ui.w(b)) + 38, x = (w - bw) / 2, y = h - 92;
		Sky.round(c, x, y, bw, 28, 8, 0xC00B1C3F); W.draw(c, W.stack("minecraft:note_block"), x + 7, y + 6, false); Ui.txt(c, a, x + 29, y + 5, 0xFFFFFFFF); Ui.txt(c, b, x + 29, y + 16, 0xFFB8C6E8);
	}

	// ---------- Seiten im Helfer ----------
	public static void init() {
		Helper.add("Sound", "jukebox", "Volume for everything", "Footsteps, animals, rain and chests one by one", up -> new Panel("Volume for everything", up, (p, l) -> { l.add(Panel.row(W.stack("minecraft:clock"), "Everything back to 100 %", "").btn("Reset all", () -> { Arrays.fill(vol, 100); save(); })); }).art(122, Sounds::mixer));
		Helper.add("Sound", "bell", "Mute one sound", "Choose from the sounds you just heard", up -> new Panel("Mute one sound", up, (p, l) -> { load(); if (!mute.isEmpty()) { l.add(Panel.head("Muted")); for (String s : new ArrayList<>(mute)) l.add(Panel.row(name(s), "").btn("Turn on", () -> { mute.remove(s); save(); })); } l.add(Panel.head("Just heard")); List<String> k; synchronized (heard) { k = new ArrayList<>(heard.keySet()); } Collections.reverse(k); for (String s : k) if (!mute.contains(s)) l.add(Panel.row(name(s), Lang.t("seconds ago") + ": " + (now() - heard.getOrDefault(s, now())) / 1000).btn("Mute", () -> { mute.add(s); save(); })); if (k.isEmpty()) l.add(Panel.row("Nothing yet.", "Walk around a little.")); }));
		Helper.add("Sound", "music_disc_cat", "Minecraft music", "Remember songs and choose music for your home", up -> new Panel("Minecraft music", up, (p, l) -> { if (song.isEmpty()) l.add(Panel.row("No song has played yet.", "Minecraft plays music every few minutes.")); else l.add(Panel.row(W.stack("minecraft:music_disc_cat"), title(song), "Last song").btn(fav(song) ? "Forget" : "Remember", () -> keep(song)));
			l.add(home() == null ? Panel.row(W.stack("minecraft:red_bed"), "This is my home", "Calm music plays around here.").btn("Set", () -> home(true)) : Panel.row(W.stack("minecraft:red_bed"), "Your home is set.", "Calm music plays around it.").btn("Remove", () -> home(false)));
			JsonArray f = Store.arr(songs(), "f"); if (f.size() > 0) l.add(Panel.head("Remembered songs")); for (int i = f.size() - 1; i >= 0; i--) { String s = f.get(i).getAsString(); l.add(Panel.row(title(s), "").btn("Remove", () -> keep(s))); } }));
		Helper.add("Sound", "note_block", "Note block songs", "Shows you block by block how a song goes", Sounds::songPage);
	}
	public static void tick() { tick++; if (!V.inWorld()) { spot = ""; late.clear(); under = roof = false; guide = false; from = -1; return; } if (tick % 10 == 0) Safe.run(Sounds::talk); if (tick % 40 == 0) Safe.run(Sounds::spot); Safe.run(Sounds::air); Safe.run(Sounds::playSong); if (tick % 4 == 0) Safe.run(Sounds::check); }
}
