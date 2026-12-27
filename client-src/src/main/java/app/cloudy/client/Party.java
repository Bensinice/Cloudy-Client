package app.cloudy.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;

import java.io.RandomAccessFile;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

/** Zusammen im Spiel: Leinwand fuer den Filmabend (602) und die Farbe eurer Gruppe am Namen (606). Beides kommt aus cloudy.cfg vom Launcher. */
public final class Party {
	private Party() {}
	private static long now() { return System.currentTimeMillis(); } private static int tick; private static long cfgT = -1;
	private static final Map<String, Integer> colors = new HashMap<>();
	private static void read() {
		try {
			Path p = Path.of(System.getProperty("cloudy.cfg", "")); long m = Files.getLastModifiedTime(p).toMillis(); if (m == cfgT) return; cfgT = m; JsonObject o = JsonParser.parseString(Files.readString(p)).getAsJsonObject();
			colors.clear(); if (o.has("club") && o.get("club").isJsonObject()) for (var e : o.getAsJsonObject("club").entrySet()) colors.put(e.getKey().toLowerCase(Locale.ROOT), Integer.parseInt(e.getValue().getAsString().substring(1), 16));
			JsonObject f = o.has("film") && o.get("film").isJsonObject() ? o.getAsJsonObject("film") : null; long a = f == null ? 0 : f.get("at").getAsLong(); if (a != at) { at = a; shown = -1; film = f; if (f != null && f.has("pos") && now() - placed > 1800000) { JsonArray q = f.getAsJsonArray("pos"); x = q.get(0).getAsDouble(); y = q.get(1).getAsDouble(); z = q.get(2).getAsDouble(); yaw = q.get(3).getAsFloat(); dim = Store.str(f, "dim"); } }
		} catch (Exception ignored) {}
	}
	/** Farbe der Gruppe oder -1. */
	public static int color(String name) { return ModConfig.isOn("clubcolor") ? colors.getOrDefault(name.toLowerCase(Locale.ROOT), -1) : -1; }

	// ---------- Leinwand ----------
	private static JsonObject film; private static long at, placed; private static int shown = -1; private static boolean ready; private static double x, y, z; private static float yaw; private static String dim = "";
	private static int[] px; private static byte[] raw;
	private static void place() {
		double a = Math.toRadians(V.yaw()), dx = -Math.sin(a), dz = Math.cos(a); x = V.x() + dx * 7; z = V.z() + dz * 7; double g = W.floor(x, V.y() + 1.5, z); y = Double.isNaN(g) ? V.y() : g; yaw = Math.round(V.yaw() + 180); dim = V.dim(); placed = now();
		JsonObject o = new JsonObject(); o.addProperty("x", x); o.addProperty("y", y); o.addProperty("z", z); o.addProperty("yaw", yaw); o.addProperty("dim", dim); o.addProperty("t", placed); Store.write("cloudy-kino.json", o); V.msg("The screen is up. Start a movie night in the Cloudy launcher.", true);
	}
	/** Nur dieses eine Bild lesen: 256 x 144 Punkte, zwei Bytes je Punkt. */
	private static boolean frame(int i, int w, int h) {
		if (i == shown) return true; int n = w * h * 2; if (raw == null || raw.length != n) raw = new byte[n]; if (px == null) px = new int[65536];
		try (RandomAccessFile f = new RandomAccessFile(Path.of(System.getProperty("cloudy.cfg", "")).resolveSibling("cloudy-film.bin").toFile(), "r")) { f.seek((long) i * n); f.readFully(raw); } catch (Exception e) { return false; }
		for (int k = 0, q = 0; k < n; k += 2) { int c = (raw[k] & 255) << 8 | raw[k + 1] & 255, r = c >> 11 << 3, g = (c >> 5 & 63) << 2, b = (c & 31) << 3; px[q / w * 256 + q % w] = 0xFF000000 | (r | r >> 5) << 16 | (g | g >> 6) << 8 | b | b >> 5; q++; }
		V.upload("kino", px, 256); shown = i; return true;
	}
	private static double[] rect(double w, double h0, double h1, double fwd) { double a = Math.toRadians(yaw), fx = -Math.sin(a), fz = Math.cos(a), rx = -fz, rz = fx, cx = x + fx * fwd, cz = z + fz * fwd; return new double[] {cx - rx * w, y + h1, cz - rz * w, cx - rx * w, y + h0, cz - rz * w, cx + rx * w, y + h0, cz + rz * w, cx + rx * w, y + h1, cz + rz * w}; }
	public static void world(Object ctx) {
		if (dim.isEmpty() || !dim.equals(V.dim()) || !ModConfig.isOn("cinema") || More.dist(x, y, z) > 96) return; long t = film == null ? 1 : now() - at; int fps = film == null ? 10 : Math.max(1, Store.num(film, "fps", 10)), n = film == null ? 0 : Store.num(film, "n", 0), i = (int) (t * fps / 1000);
		boolean on = film != null && t >= 0 && i < n, soon = film != null && t < 0; if (!on && !soon && now() - Math.max(placed, at + n * 1000L / fps) > 120000) return;
		if (W.begin(ctx)) { try { W.quad(rect(3.75, 0.85, 5.15, -0.03), 0xFF0B1836); if (!on) { double k = soon ? Math.max(0, Math.min(1, 1 + t / 20000.0)) : 0; W.quad(rect(3.55, 1, 5, 0), 0xFF24508F); if (k > 0) W.quad(rect(3.2 * k, 2.92, 3.08, 0.02), 0xFFDCEBFF); } } finally { W.end(); } }
		if (on && frame(i, Store.num(film, "w", 256), Store.num(film, "h", 144))) W.picture(ctx, "kino", rect(3.55, 1, 5, 0), Store.num(film, "w", 256) / 256f, Store.num(film, "h", 144) / 256f);
	}
	public static void tick() { if (++tick % 20 == 0) Safe.run(Party::read); }
	public static void init() {
		Helper.add("Friends", "painting", "Cinema", "A big screen in your world for your movie night", up -> new Panel("Cinema", up, (p, l) -> {
			if (!ModConfig.isOn("cinema")) { l.add(Panel.row("This is switched off.", "Switch it on in the mod menu (H).")); return; }
			l.add(Panel.row("Put up the screen here", "It stands in front of you and only Cloudy players who watch can see it").btn("Put up", () -> { place(); }));
			if (!dim.isEmpty()) l.add(Panel.row("Take the screen down", dim.equals(V.dim()) ? Math.round(More.dist(x, y, z)) + " m" : Lang.t("In another dimension")).btn("Remove", () -> { dim = ""; placed = 0; Store.write("cloudy-kino.json", new JsonObject()); }));
			l.add(Panel.row("Start a movie", "In the launcher: Friends, open a chat, plus, Movie night")); }));
	}
}
