package app.cloudy.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import org.joml.Matrix4f;
import org.joml.Vector3f;

import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Zubehoer (511 bis 530): Schal, Handschuhe, Helm, Buecher, Schmetterlinge ... Modelle aus cloudy-cos/acc.json (scripts/build-acc.js), der Launcher zeichnet dieselben. Auswahl kommt aus cloudy.cfg ("acc"). */
public final class Acc {
	private Acc() {}
	public interface Sink { void v(float x, float y, float z, int argb, float nx, float ny, float nz, boolean glow); }
	/** Auswahl eines Spielers: Teile mit Farbe (-1 = Standard). */
	public record Set(List<String> ids, List<Integer> cols, boolean wings) {}
	private record Move(int axis, String op, float amp, float sp, float ph) {}
	private static final class Node { float[] p, r, seat; boolean fly, sword; Move[] a; float[][] b, q; Node[] k; }
	private record Item(int col, Map<String, Node[]> parts) {}
	private static final Set NONE = new Set(List.of(), List.of(), false);
	private static Map<String, Item> items; private static Set mine = NONE; private static final Map<String, Set> peers = new HashMap<>();
	private static String cape = ""; private static List<float[][][]> stars = new ArrayList<>(); private static long cfgT = -1, checkT; private static int clipN = 1, clipMs = 100; private static int[] clip; private static long clipT = -2;
	private static final int[][] LEAF = {{0xf3f8ff, 0xc5dbf2, 0x9fc3e8}, {0xf7b7d2, 0xe68fb6, 0x9fd37c}, {0x5fb354, 0x3f8f45, 0x8acb5a}, {0xe08a35, 0xc4532f, 0xe9b949}};

	// ---------- Laden ----------
	private static float f(JsonObject o, String k, int i) { return o.has(k) ? o.getAsJsonArray(k).get(i).getAsFloat() : 0; }
	private static Node node(JsonObject o) {
		Node n = new Node(); n.p = new float[] {f(o, "p", 0), f(o, "p", 1), f(o, "p", 2)}; n.r = new float[] {f(o, "r", 0), f(o, "r", 1), f(o, "r", 2)}; n.seat = o.has("seat") ? new float[] {f(o, "seat", 0), f(o, "seat", 1), f(o, "seat", 2)} : null; n.fly = o.has("fly"); n.sword = o.has("sword");
		List<Move> l = new ArrayList<>(); if (o.has("a")) for (JsonElement e : o.getAsJsonArray("a")) { JsonArray m = e.getAsJsonArray(); l.add(new Move(List.of("x", "y", "z", "tx", "ty", "tz", "fy").indexOf(m.get(0).getAsString()), m.get(1).getAsString(), m.get(2).getAsFloat(), m.size() > 3 ? m.get(3).getAsFloat() : 0, m.size() > 4 ? m.get(4).getAsFloat() : 0)); }
		n.a = l.toArray(new Move[0]); n.b = rows(o, "b"); n.q = rows(o, "q"); n.k = o.has("k") ? nodes(o.getAsJsonArray("k")) : new Node[0]; return n;
	}
	private static Node[] nodes(JsonArray a) { Node[] r = new Node[a.size()]; for (int i = 0; i < r.length; i++) r[i] = node(a.get(i).getAsJsonObject()); return r; }
	private static float[][] rows(JsonObject o, String k) { if (!o.has(k)) return new float[0][]; JsonArray a = o.getAsJsonArray(k); float[][] r = new float[a.size()][]; for (int i = 0; i < r.length; i++) { JsonArray l = a.get(i).getAsJsonArray(); r[i] = new float[l.size()]; for (int j = 0; j < r[i].length; j++) r[i][j] = l.get(j).getAsFloat(); } return r; }
	private static int hex(String s) { try { return Integer.parseInt(s.substring(1), 16); } catch (Exception e) { return -1; } }
	private static Map<String, Item> items() {
		if (items != null) return items; items = new HashMap<>();
		try (var in = new InputStreamReader(Acc.class.getResourceAsStream("/cloudy-cos/acc.json"), StandardCharsets.UTF_8)) { for (var e : JsonParser.parseReader(in).getAsJsonObject().getAsJsonObject("items").entrySet()) { JsonObject o = e.getValue().getAsJsonObject(); Map<String, Node[]> m = new HashMap<>(); for (var p : o.getAsJsonObject("parts").entrySet()) m.put(p.getKey(), nodes(p.getValue().getAsJsonArray())); items.put(e.getKey(), new Item(o.has("col") ? hex(o.getAsJsonArray("col").get(0).getAsString()) : 0xd9475a, m)); } } catch (Exception e) { CloudyClient.LOG.warn("Zubehoer konnte nicht geladen werden", e); }
		return items;
	}
	private static Set set(JsonElement e) {
		if (e == null || !e.isJsonArray()) return NONE; List<String> i = new ArrayList<>(); List<Integer> c = new ArrayList<>(); boolean w = false;
		for (JsonElement x : e.getAsJsonArray()) { JsonArray a = x.getAsJsonArray(); String id = a.get(0).getAsString(); if (!items().containsKey(id) || i.size() > 12) continue; i.add(id); c.add(a.size() > 1 && !a.get(1).isJsonNull() ? hex(a.get(1).getAsString()) : -1); w |= id.startsWith("wings-"); }
		return new Set(i, c, w);
	}
	private static void cfg() {
		long n = System.currentTimeMillis(); if (n - checkT < 1000) return; checkT = n;
		try { Path p = Path.of(System.getProperty("cloudy.cfg", "")); long m = Files.getLastModifiedTime(p).toMillis(); if (m == cfgT) return; cfgT = m; JsonObject o = JsonParser.parseString(Files.readString(p)).getAsJsonObject(), a = o.has("acc") && o.get("acc").isJsonObject() ? o.getAsJsonObject("acc") : new JsonObject();
			mine = set(a.get("list")); String c = a.has("cape") ? a.get("cape").getAsString() : ""; if (!c.equals(cape)) { cape = c; clipT = -2; } clipN = a.has("clipN") ? Math.max(1, Math.min(48, a.get("clipN").getAsInt())) : 1; clipMs = a.has("clipMs") ? Math.max(40, a.get("clipMs").getAsInt()) : 100;
			stars.clear(); if (a.has("stars")) for (JsonElement s : a.getAsJsonArray("stars")) { JsonArray q = s.getAsJsonArray(); JsonObject w = new JsonObject(); w.add("p", q.get(0)); w.add("e", q.get(1)); stars.add(new float[][][] {rows(w, "p"), rows(w, "e")}); }
			peers.clear(); if (o.has("accp") && o.get("accp").isJsonObject()) for (var e : o.getAsJsonObject("accp").entrySet()) peers.put(e.getKey().toLowerCase(java.util.Locale.ROOT), set(e.getValue()));
		} catch (Exception ignored) {}
	}
	/** Auswahl fuer einen Spieler (null = du selbst). */
	public static Set of(String name) { if (name == null && Poses.plan()) { Set s = ModConfig.isOn("acc") ? mine : NONE; List<String> i = new ArrayList<>(s.ids); List<Integer> c = new ArrayList<>(s.cols); i.add("plan"); c.add(-1); return new Set(i, c, s.wings); } if (!ModConfig.isOn("acc")) return NONE; cfg(); return name == null ? mine : peers.getOrDefault(name.toLowerCase(java.util.Locale.ROOT), NONE); }
	public static boolean helmet() { return of(null).ids.contains("astro"); }
	public static boolean wings() { return of(null).wings; }
	/** Name der Umhang-Textur ("acccape") oder null. */
	public static String cape() { if (!ModConfig.isOn("acc")) return null; cfg(); return cape.isEmpty() || cape.equals("clip") && !clipOk() ? null : paint(); }

	// ---------- Zeichnen ----------
	private static float run, side, fly = 1, beat; private static double still; private static long lastT; private static int sword = -1, swordD, sky = 0x9fd2ff, season; private static float hour, min;
	/** Vor dem Zeichnen eines Spielers. blade = Farbe des Schwerts in der Leiste oder -1. */
	public static void begin(boolean self, int blade) {
		float[] ph = CapePhys.now(); run = Math.max(0, Math.min(1.1f, ph[0])); side = Math.max(-1, Math.min(1, ph[1])); long n = System.currentTimeMillis(); sword = blade; swordD = mul(blade, 0.68f);
		if (self) { double dt = Math.min(0.1, (n - lastT) / 1000.0); lastT = n; still = run > 0.09f ? 0 : still + dt; float to = still > 2.5 ? 0 : 1; fly += (to - fly) * (float) Math.min(1, dt * 1.6); }
		double h = V.inWorld() ? (U.time() / 1000.0 + 6) % 24 : 12; hour = (float) (h / 12 * 2 * Math.PI); min = (float) (h % 1 * 2 * Math.PI); beat = Sounds.lately() ? Lyrics.beat() : 0.5f + 0.5f * (float) Math.sin(n % 100000 / 700.0); season = java.time.LocalDate.now().getMonthValue() % 12 / 3; sky = mix(at(1, h), at(2, h), 0.5f);
	}
	private static int col(int c, int m) { return c >= 0 ? c : c == -1 ? m : c == -2 ? mul(m, 0.72f) : c == -3 ? mix(m, 0xFFFFFF, 0.55f) : c >= -6 ? LEAF[season][-4 - c] : c == -7 ? sword : c == -8 ? swordD : sky; }
	public static boolean glass(Set s) { return s.ids.contains("astro") || s.ids.contains("lantern"); }
	private static final Map<String, Integer> BLADE = Map.of("wooden", 0x9a7a4a, "stone", 0xa3a7ad, "copper", 0xe08a5c, "iron", 0xe6eaf0, "golden", 0xf7dc6a, "diamond", 0x6fe3d8, "netherite", 0x6a6168);
	/** Farbe des besten Schwerts in der Leiste, das gerade nicht in der Hand ist (528), sonst -1. */
	public static int blade() { int best = -1, r = -1; List<String> o = List.of("wooden", "golden", "stone", "copper", "iron", "diamond", "netherite"); for (int i = 0; i < 9; i++) { if (i == U.selected()) continue; String d = W.id(W.slot(i)); if (!d.endsWith("_sword")) continue; String k = d.substring(d.indexOf(':') + 1, d.length() - 6); int q = o.indexOf(k); if (q > r) { r = q; best = BLADE.getOrDefault(k, 0xe6eaf0); } } return best; }
	/** glass = zweiter Durchgang nur fuer Durchsichtiges. */
	public static void draw(Set s, String part, boolean glass, boolean ely, Sink out) { for (int i = 0; i < s.ids.size(); i++) { if (ely && s.ids.get(i).startsWith("wings-")) continue; Item it = items().get(s.ids.get(i)); Node[] l = it == null ? null : it.parts.get(part); if (l != null) for (Node n : l) node(n, new Matrix4f().scale(1 / 16f), s.cols.get(i) == -1 ? it.col : s.cols.get(i), glass, out); } }
	private static void node(Node n, Matrix4f up, int main, boolean glass, Sink out) {
		if (n.sword && sword < 0) return; double t = System.currentTimeMillis() % 10000000 / 1000.0; float[] v = {n.r[0], n.r[1], n.r[2], 0, 0, 0, 0};
		for (Move m : n.a) v[m.axis] += switch (m.op) { case "sin" -> m.amp * (float) Math.sin(t * m.sp + m.ph); case "rsin" -> m.amp * run * (float) Math.sin(t * m.sp + m.ph); case "fsin" -> m.amp * fly * (float) Math.sin(t * m.sp + m.ph); case "flap" -> m.amp * (0.5f + 0.5f * (float) Math.sin(t * (fly > 0.5f ? m.sp : 2.2) + m.ph)); case "run" -> m.amp * run; case "side" -> m.amp * side; case "hour" -> m.amp * hour; case "min" -> m.amp * min; case "spin" -> (float) ((t * m.amp + m.ph) % (2 * Math.PI)); default -> 0; };
		float k = n.fly ? fly : 1; float[] p = n.p; if (n.seat != null) { p = n.seat; k = 1 - fly; v[1] += (float) (((v[6] + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) * fly; }
		Matrix4f m = new Matrix4f(up).translate(p[0] * k + v[3], p[1] * k + v[4], p[2] * k + v[5]).rotateZ(v[2]).rotateY(v[1]).rotateX(v[0]);
		for (float[] b : n.b) { int fl = (int) b[7]; if (fl == 2 != glass) continue; int c = col((int) b[6], main); float x = b[0], y = b[1], z = b[2], X = x + b[3], Y = y + b[4], Z = z + b[5];
			quad(m, out, c, fl, x, y, z, X, y, z, X, y, Z, x, y, Z); quad(m, out, c, fl, x, Y, Z, X, Y, Z, X, Y, z, x, Y, z); quad(m, out, c, fl, X, y, z, x, y, z, x, Y, z, X, Y, z); quad(m, out, c, fl, x, y, Z, X, y, Z, X, Y, Z, x, Y, Z); quad(m, out, c, fl, x, y, z, x, y, Z, x, Y, Z, x, Y, z); quad(m, out, c, fl, X, y, Z, X, y, z, X, Y, z, X, Y, Z); }
		for (float[] q : n.q) if ((int) q[13] == 2 == glass) quad(m, out, col((int) q[12], main), (int) q[13], q);
		for (Node c : n.k) node(c, m, main, glass, out);
	}
	private static void quad(Matrix4f m, Sink out, int c, int fl, float... q) {
		Vector3f a = m.transformPosition(new Vector3f(q[0], q[1], q[2])), b = m.transformPosition(new Vector3f(q[3], q[4], q[5])), d = m.transformPosition(new Vector3f(q[6], q[7], q[8])), e = m.transformPosition(new Vector3f(q[9], q[10], q[11])), n = new Vector3f(b).sub(a).cross(new Vector3f(d).sub(a)); if (n.lengthSquared() < 1e-12f) n.set(0, -1, 0); n.normalize();
		if (fl == 3) c = mul(c, 0.45f + 0.55f * beat); int o = (fl == 2 ? 0x58 : 0xFF) << 24 | c & 0xFFFFFF; for (Vector3f p : new Vector3f[] {a, b, d, e}) out.v(p.x, p.y, p.z, o, n.x, n.y, n.z, fl == 1 || fl == 3);
	}
	private static int mul(int c, float f) { return (int) Math.min(255, (c >> 16 & 255) * f) << 16 | (int) Math.min(255, (c >> 8 & 255) * f) << 8 | (int) Math.min(255, (c & 255) * f); }
	private static int mix(int a, int b, float f) { return Math.round((a >> 16 & 255) + ((b >> 16 & 255) - (a >> 16 & 255)) * f) << 16 | Math.round((a >> 8 & 255) + ((b >> 8 & 255) - (a >> 8 & 255)) * f) << 8 | Math.round((a & 255) + ((b & 255) - (a & 255)) * f); }

	// ---------- Umhaenge: Himmel (516), Clip (517), Sternbilder (520). Gleiche Rechnung wie assets/js/acc3d.js ----------
	private static final double[][] ST = {{0, 0x0b1230, 0x1f2f5e}, {5, 0x0b1230, 0x24356a}, {6.5, 0x3c5a9e, 0xffb98a}, {8, 0x3b8ae0, 0xc4e5ff}, {17, 0x3b8ae0, 0xc4e5ff}, {18.8, 0x3b4f97, 0xff9a6a}, {20.2, 0x0b1230, 0x1f2f5e}, {24, 0x0b1230, 0x1f2f5e}};
	private static int at(int k, double h) { int i = 0; while (i < ST.length - 2 && h >= ST[i + 1][0]) i++; return mix((int) ST[i][k], (int) ST[i + 1][k], (float) ((h - ST[i][0]) / (ST[i + 1][0] - ST[i][0]))); }
	private static double hash(int x, int y) { int h = x * 374761393 + y * 668265263; h = (h ^ h >>> 13) * 1274126177; return Integer.toUnsignedLong(h ^ h >>> 16) / 4294967296.0; }
	private static double sm(double f) { return f * f * (3 - 2 * f); }
	private static double noise(double x, double y) { int a = (int) Math.floor(x), b = (int) Math.floor(y); double u = sm(x - a), v = sm(y - b), p = hash(a, b), q = hash(a + 1, b), r = hash(a, b + 1), s = hash(a + 1, b + 1); return p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v; }
	private static long step = -1; private static int[] tex;
	private static String paint() {
		long now = System.currentTimeMillis(), s = now / (cape.equals("clip") ? Math.max(66, clipMs) : 160); if (s == step) return "acccape"; step = s; double t = now % 100000000 / 1000.0; int[] o = new int[2560];
		if (cape.equals("clip")) { int i = (int) (now / clipMs % clipN); for (int y = 0; y < 64; y++) for (int x = 0; x < 40; x++) o[y * 40 + x] = clip[(i / 8 * 64 + y) * 320 + i % 8 * 40 + x] & 0xFFFFFF; } else if (cape.equals("stars")) night(o, t); else sky(o, t);
		if (tex == null) tex = new int[65536]; int edge = 0xFF000000 | mul(o[1300], 0.6f); java.util.Arrays.fill(tex, edge); for (int y = 0; y < 128; y++) for (int x = 0; x < 40; x++) tex[(y + 8) * 256 + x + 4] = 0xFF000000 | o[y / 2 * 40 + x]; V.upload("acccape", tex, 256); return "acccape";
	}
	private static void sky(int[] o, double t) {
		double h = V.inWorld() ? (U.time() / 1000.0 + 6) % 24 : 12; boolean rain = V.inWorld() && U.raining(); int top = at(1, h), bot = at(2, h); double night = h < 5 || h > 20 ? 1 : h < 6.5 ? 1 - (h - 5) / 1.5 : h > 18.8 ? (h - 18.8) / 1.2 : 0; if (rain) { top = mix(top, 0x4b5568, .75f); bot = mix(bot, 0x8792a5, .7f); } int cl = mix(mix(0xffffff, bot, .25f), 0x2c3a66, (float) night * .8f);
		for (int y = 0; y < 64; y++) for (int x = 0; x < 40; x++) { int c = mix(top, bot, y / 63f); if (night > 0 && hash(x, y + 91) > .978) c = mix(c, 0xffffff, (float) (night * (.55 + .4 * Math.sin(t * 1.7 + x * 3 + y)))); if (!rain) { double d = Math.hypot(x - 27.5, y - 14.5); boolean n = night > .5; if (d < 4.6) c = n ? Math.hypot(x - 29.8, y - 13.2) < 3.9 ? c : 0xf4f1e4 : 0xfff6dc; else if (d < 13) c = mix(c, n ? 0xaebfe8 : 0xfff0c8, (float) ((1 - (d - 4.6) / 8.4) * (n ? .25 : .5))); }
			double q = noise(x * .085 + t * .16, y * .15) * .65 + noise(x * .2 + t * .24 + 40, y * .32 + 9) * .35, a = Math.max(0, Math.min(1, (q - (rain ? .3 : .47) - (1 - y / 63.0) * .1) / .16)); c = mix(c, cl, (float) (sm(a) * .92)); if (rain && ((x * 5 + y - (int) Math.floor(t * 38)) & 15) == 0 && hash(x, 3) > .45) c = mix(c, 0xd6e4f5, .5f); o[y * 40 + x] = c; }
	}
	private static void pt(int[] o, double x, double y, int c, double a) { int i = (int) Math.round(x), j = (int) Math.round(y); if (i >= 0 && j >= 0 && i < 40 && j < 64) o[j * 40 + i] = mix(o[j * 40 + i], c, (float) Math.max(0, Math.min(1, a))); }
	private static void night(int[] o, double t) {
		for (int y = 0; y < 64; y++) for (int x = 0; x < 40; x++) { int c = mix(0x080d26, 0x233268, y / 63f); double m = noise(x * .07 + 3, y * .06 + t * .02); c = mix(c, 0x5a4aa8, (float) (Math.max(0, m - .5) * .8)); if (hash(x, y + 17) > .985) c = mix(c, 0xffffff, (float) (.35 + .2 * Math.sin(t * 1.3 + x * 2 + y))); o[y * 40 + x] = c; }
		int pg = Math.max(1, (stars.size() + 1) / 2), p = (int) (t / 9) % pg; double f = Math.min(1, Math.min(t % 9, 9 - t % 9) * 1.2);
		for (int i = 0; i < 2 && p * 2 + i < stars.size(); i++) { float[][] P = stars.get(p * 2 + i)[0], E = stars.get(p * 2 + i)[1]; double oy = 4 + i * 30; for (float[] e : E) { if (e[0] >= P.length || e[1] >= P.length) continue; float[] a = P[(int) e[0]], b = P[(int) e[1]]; for (int k = 0; k <= 40; k++) pt(o, 6 + (a[0] + (b[0] - a[0]) * k / 40) * .28, oy + (a[1] + (b[1] - a[1]) * k / 40) * .25, 0x9db9ff, .3 * f); }
			for (int j = 0; j < P.length; j++) { double g = f * (.8 + .2 * Math.sin(t * 2 + j * 2)), x = 6 + P[j][0] * .28, y = oy + P[j][1] * .25; pt(o, x, y, 0xffffff, g); for (int[] u : new int[][] {{1, 0}, {-1, 0}, {0, 1}, {0, -1}}) pt(o, x + u[0], y + u[1], 0xcfe0ff, g * .5); } }
	}
	private static boolean clipOk() {
		try { Path p = Path.of(System.getProperty("cloudy.cfg", "")).resolveSibling("cloudy-clip.png"); if (clipT == -2) { clipT = Files.exists(p) ? 1 : 0; clip = null; if (clipT == 1) { int[][] r = W.png(p); if (r != null && r[0][0] == 320 && r[0][1] >= 64 * ((clipN + 7) / 8)) clip = r[1]; } } } catch (Exception e) { clip = null; } return clip != null;
	}
}
