package app.cloudy.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.gui.DrawContext;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

/** Bau-Helfer: runde und eckige Formen, Material zaehlen, Bauplaene speichern und als durchsichtige Bloecke zeigen. Baut nie selbst, zeigt nur. */
public final class Build {
	private Build() {}
	public static final String[] FORMS = {"Circle", "Disc", "Ball", "Dome", "Tower", "House", "Pyramid"};
	public static int form = 0, a = 9, h = 5; // Breite, Hoehe
	/** Bauplan: {x, y, z, Zustand}; name = angezeigter Plan. */
	public static List<int[]> plan; public static String planName = ""; public static int[] p1, p2;
	private static int[] anchor; private static String dim = ""; private static List<int[]> ghost = List.of(); private static List<int[]> shown = List.of(); private static int left;

	private static double q(double v) { return v * v; }
	/** Alle Stellen einer Form, Mitte bei 0, unten bei y = 0. */
	public static List<int[]> shape(int f, int a, int h) {
		List<int[]> l = new ArrayList<>(); double r = a / 2.0, m = (a - 1) / 2.0; int off = a / 2, top = switch (f) { case 0, 1 -> 1; case 2 -> a; case 3 -> (a + 1) / 2; case 6 -> (a + 1) / 2; default -> h; };
		for (int y = 0; y < top; y++) for (int x = 0; x < a; x++) for (int z = 0; z < a; z++) {
			double fy = f == 2 ? y - m : f == 3 ? y + (a % 2 == 0 ? 0.5 : 0) : 0; boolean in, edge;
			if (f <= 4) { in = in(x - m, fy, z - m, r); edge = f == 1 || !(in(x - m - 1, fy, z - m, r) && in(x - m + 1, fy, z - m, r) && in(x - m, fy, z - m - 1, r) && in(x - m, fy, z - m + 1, r) && (f == 0 || f == 4 || in(x - m, fy + 1, z - m, r) && in(x - m, fy - 1, z - m, r))); }
			else if (f == 5) { in = true; edge = x == 0 || z == 0 || x == a - 1 || z == a - 1 || y == 0 || y == h - 1; }
			else { in = x >= y && z >= y && x < a - y && z < a - y; edge = x == y || z == y || x == a - 1 - y || z == a - 1 - y; }
			if (in && edge) l.add(new int[] {x - off, y, z - off, -1});
		}
		return l;
	}
	private static boolean in(double x, double y, double z, double r) { return q(x) + q(y) + q(z) <= q(r - 0.05) + 0.2; }

	public static void place(List<int[]> l) {
		int[] k = W.look(); boolean near = k != null && More.dist(k[0], k[1], k[2]) < 8; anchor = near ? new int[] {k[0] + k[3], k[1] + k[4], k[2] + k[5]} : new int[] {(int) Math.floor(V.x()), (int) Math.floor(V.y()), (int) Math.floor(V.z())};
		ghost = l; dim = V.dim(); refresh();
	}
	public static void hide() { ghost = List.of(); shown = List.of(); anchor = null; }
	public static boolean active() { return !ghost.isEmpty(); }
	public static boolean visible() { return !shown.isEmpty() && ModConfig.isOn("build") && dim.equals(V.dim()); }
	public static void move(int x, int y, int z) { if (anchor != null) { anchor[0] += x; anchor[1] += y; anchor[2] += z; refresh(); } }

	/** Alle halbe Sekunde: was fehlt noch, was ist falsch? */
	public static void refresh() {
		if (ghost.isEmpty() || !V.inWorld() || !dim.equals(V.dim())) { shown = List.of(); return; }
		List<int[]> l = new ArrayList<>(); left = 0;
		for (int[] g : ghost) { int x = anchor[0] + g[0], y = anchor[1] + g[1], z = anchor[2] + g[2]; if (!W.loaded(x, z)) { left++; continue; } int b = W.block(x, y, z); boolean free = W.free(b), ok = g[3] < 0 ? !free : W.sameBlock(b, g[3]); if (ok) continue; left++; if (Math.abs(x - V.x()) < 48 && Math.abs(y - V.y()) < 48 && Math.abs(z - V.z()) < 48) l.add(new int[] {x, y, z, free ? g[3] < 0 ? 0x7FC4FF : lift(W.color(g[3])) : 0xFF5A5A}); }
		if (l.size() > 2200) { l.sort(Comparator.comparingDouble(p -> q(p[0] - V.x()) + q(p[1] - V.y()) + q(p[2] - V.z()))); l = l.subList(0, 2200); }
		if (left == 0) { V.msg("Done! Everything is built.", true); W.sound("minecraft:entity.player.levelup", 0.6f, 1.2f); hide(); return; } shown = l;
	}
	private static int lift(int c) { return c == 0 ? 0x9FD3FF : Ui.mix(0xFF000000 | c, 0xFFFFFFFF, 0.18f) & 0xFFFFFF; }
	/** Zeichnet die durchsichtigen Bloecke; W.begin ist schon offen. */
	static void draw() {
		int al = (int) (92 + 26 * Math.sin(System.currentTimeMillis() / 600.0)); Set<Long> has = new HashSet<>(shown.size() * 2); for (int[] p : shown) has.add(k(p[0], p[1], p[2])); double e = 0.04;
		for (int[] p : shown) {
			double x = p[0] + e, y = p[1] + e, z = p[2] + e, X = p[0] + 1 - e, Y = p[1] + 1 - e, Z = p[2] + 1 - e; int c = p[3], t = al << 24 | c, s = al << 24 | sh(c, 0.82f), u = al << 24 | sh(c, 0.62f);
			if (!has.contains(k(p[0], p[1] + 1, p[2]))) W.quad(new double[] {x, Y, z, X, Y, z, X, Y, Z, x, Y, Z}, t); if (!has.contains(k(p[0], p[1] - 1, p[2]))) W.quad(new double[] {x, y, z, X, y, z, X, y, Z, x, y, Z}, u);
			if (!has.contains(k(p[0], p[1], p[2] - 1))) W.quad(new double[] {x, y, z, X, y, z, X, Y, z, x, Y, z}, s); if (!has.contains(k(p[0], p[1], p[2] + 1))) W.quad(new double[] {x, y, Z, X, y, Z, X, Y, Z, x, Y, Z}, s);
			if (!has.contains(k(p[0] - 1, p[1], p[2]))) W.quad(new double[] {x, y, z, x, y, Z, x, Y, Z, x, Y, z}, s); if (!has.contains(k(p[0] + 1, p[1], p[2]))) W.quad(new double[] {X, y, z, X, y, Z, X, Y, Z, X, Y, z}, s);
		}
	}
	private static long k(int x, int y, int z) { return (x & 0x3FFFFFFL) << 38 | (z & 0x3FFFFFFL) << 12 | y & 0xFFFL; }
	private static int sh(int c, float f) { return (int) ((c >> 16 & 255) * f) << 16 | (int) ((c >> 8 & 255) * f) << 8 | (int) ((c & 255) * f); }
	public static void hud(DrawContext c, int w, int hh) { if (!active() || !ModConfig.isOn("build") || !dim.equals(V.dim())) return; String s = Lang.t("Blocks left") + ": " + left; int bw = Ui.w(s) + 14; Sky.round(c, w - bw - 6, hh - 24, bw, 16, 7, 0xC00B1836); Ui.txt(c, s, w - bw + 1, hh - 20, 0xFFFFFFFF); }

	// ---------- Material ----------
	/** {Zustand, Anzahl}, das Haeufigste zuerst. */
	public static List<int[]> material(List<int[]> l) { Map<String, int[]> m = new LinkedHashMap<>(); for (int[] p : l) if (p[3] >= 0) m.computeIfAbsent(W.name(p[3]), q -> new int[] {p[3], 0})[1]++; List<int[]> r = new ArrayList<>(m.values()); r.sort((x, y) -> y[1] - x[1]); return r; }
	public static String stacks(int n) { int s = n / 64, r = n % 64; return s == 0 ? String.valueOf(n) : n + "  (" + s + " x 64" + (r > 0 ? " + " + r : "") + ")"; }

	// ---------- Bauplaene ----------
	private static Path dir() { return FabricLoader.getInstance().getConfigDir().resolve("cloudy-plaene"); }
	public static List<String> plans() { List<String> l = new ArrayList<>(); try (var s = Files.list(dir())) { s.map(p -> p.getFileName().toString()).filter(n -> n.endsWith(".json")).sorted().forEach(n -> l.add(n.substring(0, n.length() - 5))); } catch (Exception ignored) {} return l; }
	private static String safe(String n) { String s = n.replaceAll("[^\\p{L}\\p{N} _-]", "").trim(); return s.isEmpty() ? "Plan" : s.length() > 30 ? s.substring(0, 30) : s; }
	/** Speichert den markierten Bereich; Fehlertext oder null. */
	public static String save(String name) {
		if (p1 == null || p2 == null) return "Mark two corners first."; int x0 = Math.min(p1[0], p2[0]), y0 = Math.min(p1[1], p2[1]), z0 = Math.min(p1[2], p2[2]), x1 = Math.max(p1[0], p2[0]), y1 = Math.max(p1[1], p2[1]), z1 = Math.max(p1[2], p2[2]);
		if ((long) (x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > 262144) return "That is too big. 64 x 64 x 64 blocks at most.";
		List<int[]> l = new ArrayList<>(); int mx = (x1 - x0) / 2, mz = (z1 - z0) / 2; for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) for (int z = z0; z <= z1; z++) { int b = W.block(x, y, z); if (!W.air(b)) l.add(new int[] {x - x0 - mx, y - y0, z - z0 - mz, b}); }
		if (l.isEmpty()) return "There is nothing in between.";
		try {
			List<Integer> pal = new ArrayList<>(); Map<Integer, Integer> ix = new HashMap<>(); JsonArray b = new JsonArray(), ps = new JsonArray(); for (int[] p : l) { int i = ix.computeIfAbsent(p[3], q -> { pal.add(q); return pal.size() - 1; }); b.add(p[0]); b.add(p[1]); b.add(p[2]); b.add(i); } for (int q : pal) ps.add(W.key(q));
			JsonObject o = new JsonObject(); o.add("palette", ps); o.add("blocks", b); Files.createDirectories(dir()); Files.writeString(dir().resolve(safe(name) + ".json"), o.toString()); plan = l; planName = safe(name); return null;
		} catch (Exception e) { CloudyClient.LOG.warn("Bauplan", e); return "Saving did not work."; }
	}
	private static Map<String, Integer> states;
	public static boolean open(String name) {
		try {
			if (states == null) { states = new HashMap<>(); for (int i = 0; i < W.count(); i++) states.put(W.key(i), i); }
			JsonObject o = JsonParser.parseString(Files.readString(dir().resolve(safe(name) + ".json"))).getAsJsonObject(); JsonArray ps = o.getAsJsonArray("palette"), b = o.getAsJsonArray("blocks"); int[] pal = new int[ps.size()]; for (int i = 0; i < pal.length; i++) pal[i] = states.getOrDefault(ps.get(i).getAsString(), -1);
			List<int[]> l = new ArrayList<>(); for (int i = 0; i + 3 < b.size() && l.size() < 262144; i += 4) l.add(new int[] {b.get(i).getAsInt(), b.get(i + 1).getAsInt(), b.get(i + 2).getAsInt(), pal[b.get(i + 3).getAsInt()]}); plan = l; planName = name; return true;
		} catch (Exception e) { CloudyClient.LOG.warn("Bauplan", e); return false; }
	}
	public static void delete(String name) { try { Files.deleteIfExists(dir().resolve(safe(name) + ".json")); } catch (Exception ignored) {} if (name.equals(planName)) { plan = null; planName = ""; } }
	public static void turn() { if (plan == null) return; List<int[]> l = new ArrayList<>(plan.size()); for (int[] p : plan) l.add(new int[] {-p[2], p[1], p[0], p[3] < 0 ? -1 : W.turn(p[3])}); boolean on = ghost == plan; plan = l; if (on) { ghost = l; refresh(); } }
}
