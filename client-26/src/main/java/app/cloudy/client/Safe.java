package app.cloudy.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import app.cloudy.client.compat.GuiGraphics;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;
import java.util.regex.Pattern;

/** Schnell und sicher: Sparmodus, leises Menue, schlaue Sichtweite, Ruckler-Protokoll, neu verbinden, Betrugs-Warnung, Fenster merken, Welten-Sperre und -Papierkorb. */
public final class Safe {
	private Safe() {}
	private static int tick; private static long now() { return System.currentTimeMillis(); }

	// ---------- 253 im Hintergrund, 254 leise im Menue ----------
	private static int lim = -1;
	private static void limit() {
		int want = -1; if (!U.focused() && ModConfig.isOn("bgsave")) want = 10; else if (!V.inWorld() && ModConfig.isOn("quietmenu")) want = 60;
		int own = U.fps(); if (want > own) want = -1; if (want == lim) return; U.fps(want < 0 ? own : want); lim = want;
	}

	// ---------- 255 schlaue Sichtweite, 266 vorausladen, 182 sanfter Start ----------
	private static int base = -1, cur = -1, still; private static boolean soft; private static long softT;
	private static void view() {
		boolean smart = ModConfig.isOn("smartview"), ahead = ModConfig.isOn("aheadload"), s = ModConfig.isOn("softstart");
		if (!smart && !ahead && !s || !V.inWorld()) { restore(); return; }
		if (base < 0) { base = U.view(); cur = base; softT = now(); soft = s; } else if (U.view() != cur) { base = cur = U.view(); soft = false; } // von Hand umgestellt: das zaehlt
		int want = base; double[] v = U.speed(); double sp = Math.hypot(v[0], v[2]);
		if (soft) { long t = (now() - softT) / 4000; want = Math.min(base, 4 + (int) t * 2); if (want >= base) soft = false; }
		else if (smart && !U.sky() && V.y() < 50 && V.dim().equals("overworld")) want = Math.max(4, Math.min(base, 6));
		else if (smart && U.gliding()) want = Math.min(32, base + 4);
		else if (ahead && sp > 9) want = Math.min(32, base + 2);
		if (want != cur) { if (++still < (soft ? 1 : 4)) return; still = 0; U.view(want); cur = want; } else still = 0;
	}
	private static void restore() { if (base >= 0) { if (cur != base) U.view(base); base = cur = -1; soft = false; } }
	/** Beim Beenden: die eigene Sichtweite wiederherstellen und das Fenster merken. */
	public static void bye() { try { restore(); } catch (Throwable ignored) {} try { round(); } catch (Throwable ignored) {} }

	// ---------- 180, 181 Fenster ----------
	private static int[] win; private static boolean placed;
	private static void window() {
		if (!placed) { placed = true; String p = System.getProperty("cloudy.win", ""); if (!p.isEmpty()) try { String[] a = p.split(","); move(Integer.parseInt(a[0].trim()), Integer.parseInt(a[1].trim())); } catch (Exception ignored) {} }
		int[] w = U.window(); if (w[4] == 1 || w[2] < 300 || w[0] < -20000 || win != null && java.util.Arrays.equals(w, win)) return; boolean first = win == null; win = w; if (first) return;
		JsonObject o = new JsonObject(); o.addProperty("x", w[0]); o.addProperty("y", w[1]); o.addProperty("w", w[2]); o.addProperty("h", w[3]); Store.write("cloudy-fenster.json", o);
	}
	private static void move(int x, int y) {
		for (String[] c : new String[][] {{"org.lwjgl.glfw.GLFW", "glfwSetWindowPos"}, {"org.lwjgl.sdl.SDLVideo", "SDL_SetWindowPosition"}})
			try { Class.forName(c[0]).getMethod(c[1], long.class, int.class, int.class).invoke(null, U.handle(), x, y); return; } catch (Throwable ignored) {}
	}

	// ---------- 252, 267 Bilder pro Sekunde und Haenger ----------
	private static final int[] ms = new int[2001]; private static long t0, last, gc0, lastPos; private static int frames; private static JsonArray hang = new JsonArray(); private static int cx, cz;
	private static long gc() { long s = 0; for (var g : java.lang.management.ManagementFactory.getGarbageCollectorMXBeans()) if (!g.getName().contains("Concurrent") && !g.getName().contains("Cycles")) s += Math.max(0, g.getCollectionTime()); return s; }
	/** Einmal pro Bild, nur in einer Welt. */
	public static void frame() {
		if (!V.noScreen() || !U.focused()) { last = 0; return; } long n = System.nanoTime(); if (t0 == 0) { t0 = now(); gc0 = gc(); } if (last == 0) { last = n; return; }
		int d = (int) ((n - last) / 100000); last = n; if (now() - t0 < 15000) return; ms[Math.min(2000, d)]++; frames++; // Zehntel-Millisekunden, die ersten 15 Sekunden laedt die Welt
		int x = (int) V.x() >> 4, z = (int) V.z() >> 4; if (x != cx || z != cz) { cx = x; cz = z; lastPos = now(); }
		if (d > 1200) { long g = gc(); if (hang.size() < 60) { JsonObject h = new JsonObject(); h.addProperty("s", (now() - t0) / 1000); h.addProperty("ms", d / 10); h.addProperty("w", g - gc0 > d / 30 ? "gc" : now() - lastPos < 2500 ? "chunk" : near() > 120 ? "mobs" : U.single() && now() / 1000 % 300 < 4 ? "save" : "other"); hang.add(h); } gc0 = g; }
	}
	private static int near() { int n = 0; for (U.Mob m : U.mobs()) if (More.dist(m.x(), m.y(), m.z()) < 48) n++; return n; }
	private static void round() {
		if (t0 != 0 && frames > 2000) { long sum = 0; for (int i = 0; i <= 2000; i++) sum += (long) ms[i] * Math.max(1, i); int k = Math.max(1, frames / 100), c = 0, i = 2000; while (i > 0 && (c += ms[i]) < k) i--; JsonObject o = new JsonObject(); o.addProperty("fps", 10000.0 * frames / sum); o.addProperty("low", 10000 / Math.max(1, i)); o.addProperty("sec", (now() - t0) / 1000); o.add("h", hang); Store.write("cloudy-lauf.json", o); }
	}

	// ---------- 277 neu verbinden ----------
	private static String srv = ""; private static long lostT; private static int tries;
	private static void again() {
		if (V.inWorld()) { srv = V.server(); lostT = 0; if (tick % 1200 == 0) tries = 0; return; }
		if (!U.lost()) { lostT = 0; return; } if (srv.isEmpty() || !ModConfig.isOn("reconnect")) return; if (lostT == 0) lostT = now(); if (tries < 6 && now() - lostT > pause()) { tries++; lostT = 0; U.connect(srv); }
	}
	private static long pause() { return 8000L + tries * 6000L; }
	/** Auf dem "Verbindung verloren"-Bild. */
	public static void lost(GuiGraphics c, int w, int h) {
		if (srv.isEmpty() || !ModConfig.isOn("reconnect") || lostT == 0) return; Theme.load(); String s = tries >= 6 ? Lang.t("The server is not coming back right now.") : Lang.t("Connecting again in") + " " + Math.max(1, (pause() - (now() - lostT) + 999) / 1000) + " s"; int bw = Ui.w(s) + 26; Sky.round(c, w / 2 - bw / 2, h - 40, bw, 20, 9, 0xE0123C6E); Ui.ctr(c, s, w / 2, h - 34, 0xFFFFFFFF);
	}

	// ---------- 269 Betrug im Chat ----------
	private static final Pattern LINK = Pattern.compile("(?:https?://)?((?:[a-z0-9-]+\\.)+[a-z]{2,12})(/\\S*)?"), BAIT = Pattern.compile("free (rank|nitro|minecon|cape|vbucks|robux|coins)|gratis (rang|umhang|nitro|coins)|(verify|verifizier|bestaetig|bestätig).{0,30}(account|konto|discord)|(enter|send|give|gib|schick).{0,20}(code|password|passwort|login)|claim your|hol dir (deine|deinen)");
	private static final String[] REAL = {"minecraft", "mojang", "microsoft", "discord", "hypixel", "youtube", "twitch"}, OK = {"minecraft.net", "mojang.com", "microsoft.com", "live.com", "discord.com", "discord.gg", "hypixel.net", "youtube.com", "youtu.be", "twitch.tv"};
	private static String norm(String s) { return s.replace('0', 'o').replace('1', 'l').replace('3', 'e').replace('5', 's').replace("rn", "m").replace("vv", "w").replace("-", ""); }
	static boolean bad(String m) {
		String s = m.toLowerCase(Locale.ROOT).replaceAll("\u00a7.", ""); boolean bait = BAIT.matcher(s).find(), link = false; var f = LINK.matcher(s);
		while (f.find()) { String h = f.group(1); boolean good = false; for (String o : OK) if (h.equals(o) || h.endsWith("." + o)) good = true; if (good) continue; link = true; String n = norm(h); for (String r : REAL) if (n.contains(norm(r))) return true; }
		return bait && link || s.contains("password") && s.contains("http") && link;
	}
	private static long warned;
	public static void chat(String s) { try { Combat.chat(s); Menus.chat(s); } catch (Throwable ignored) {} if (!ModConfig.isOn("scamwarn") || !V.inWorld() || now() - warned < 1500 || s.length() > 1000 || !bad(s)) return; warned = now(); V.msg("Careful! This message looks like a scam. Never enter your password or a code there.", false); W.sound("minecraft:block.note_block.didgeridoo", 0.6f, 0.8f); }

	// ---------- 243, 244 Welten schuetzen ----------
	/** Vor dem Loeschen einer Welt: 0 = normal loeschen, 1 = erledigt (gesperrt oder im Papierkorb). close loest zuerst die Sperre der Datei. */
	public static int delete(Path dir, Runnable close) {
		String n = dir.getFileName().toString();
		try { for (var e : com.google.gson.JsonParser.parseString(Files.readString(Store.dir().resolve("cloudy-sperre.json"))).getAsJsonArray()) if (e.getAsString().equals(n)) { note = Lang.t("This world is locked. Unlock it in the Cloudy launcher."); noteT = now(); return 1; } } catch (Exception ignored) {}
		String bin = System.getProperty("cloudy.bin", ""); if (bin.isEmpty() || !ModConfig.isOn("worldbin")) return 0;
		try { close.run(); String t = String.valueOf(now()); Path d = Path.of(bin).resolve(t); Files.createDirectories(d); Files.move(dir, d.resolve("welt")); JsonObject o = new JsonObject(); o.addProperty("v", System.getProperty("cloudy.inst", U.version())); o.addProperty("w", n); o.addProperty("t", now()); Files.writeString(d.resolve("info.json"), o.toString()); note = Lang.t("The world is in the trash for 30 days. Get it back in the Cloudy launcher."); noteT = now(); return 1; }
		catch (Exception e) { CloudyClient.LOG.warn("Cloudy: Welt nicht in den Papierkorb gelegt", e); return Files.exists(dir) ? 0 : 1; }
	}
	private static String note = ""; private static long noteT;
	/** Hinweis ueber dem Menue. */
	public static void menu(GuiGraphics c, int w, int h) { long t = now() - noteT; if (t > 7000) return; Theme.load(); int bw = Ui.w(note) + 26; Sky.round(c, w / 2 - bw / 2, h - 90, bw, 20, 9, 0xE8123C6E); Ui.ctr(c, note, w / 2, h - 84, 0xFFFFFFFF); }

	public static void tick() {
		tick++; run(Safe::limit); run(Safe::again); if (tick % 10 == 0) run(Safe::view); if (tick % 40 == 0) run(Safe::window); if (tick % 100 == 0) run(Store::flush);
		if (!V.inWorld()) last = 0;
	}
	static void run(Runnable r) { try { r.run(); } catch (Throwable t) { if (tick % 200 == 0) CloudyClient.LOG.debug("Cloudy", t); } }
}
