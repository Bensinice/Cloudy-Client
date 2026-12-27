package app.cloudy.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.world.item.ItemStack;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

/** Bauen: passende Farben, Verlaeufe, Mitte, Symmetrie, Dach, Zimmer, Pixelbilder, Licht-Plan, gemischte Hand, Vorschau beim Setzen, Messen, Foto-Platz. Zeigt nur, baut nie selbst. */
public final class Builder {
	private Builder() {}
	private static int tick;

	// ---------- 291, 292 Farben ----------
	private static List<Integer> cubes;
	static List<Integer> cubes() { if (cubes == null) { cubes = new ArrayList<>(); for (int i : U.cubes()) if (!W.id(W.item(i)).matches(".*(_ore|infested_.*|command_block|structure_block|jigsaw|bedrock|spawner|barrier|reinforced.*|budding.*|test_.*)$") && W.color(i) != 0) cubes.add(i); } return cubes; }
	static double far(int a, int b) { int r = (a >> 16 & 255) - (b >> 16 & 255), g = (a >> 8 & 255) - (b >> 8 & 255), l = (a & 255) - (b & 255), m = ((a >> 16 & 255) + (b >> 16 & 255)) / 2; return Math.sqrt((2 + m / 256.0) * r * r + 4 * g * g + (2 + (255 - m) / 256.0) * l * l); }
	/** Naechste Bloecke zu einer Farbe. */
	static List<Integer> near(int col, int n, Set<Integer> not) { List<Integer> l = new ArrayList<>(cubes()); l.removeIf(not::contains); l.sort(Comparator.comparingDouble(i -> far(W.color(i), col))); return l.subList(0, Math.min(n, l.size())); }
	private static int hsv(float h, float s, float v) { return java.awt.Color.HSBtoRGB(h, s, v) & 0xFFFFFF; }
	static List<Panel.Row> palette(int id) {
		int c = W.color(id); float[] q = java.awt.Color.RGBtoHSB(c >> 16 & 255, c >> 8 & 255, c & 255, null); Set<Integer> done = new HashSet<>(Set.of(id)); List<Panel.Row> l = new ArrayList<>(); l.add(Panel.row(W.item(id), W.name(id), "Your block"));
		Object[][] k = {{"Lighter", hsv(q[0], q[1] * 0.7f, Math.min(1, q[2] * 1.28f))}, {"Same shade", c}, {"Darker", hsv(q[0], q[1], q[2] * 0.68f)}, {"Neighbour colour", hsv(q[0] + 0.08f, q[1], q[2])}, {"Strong contrast", q[1] < 0.12f ? q[2] > 0.5f ? 0x30343C : 0xE8E8E8 : hsv(q[0] + 0.5f, q[1] * 0.8f, q[2])}};
		for (Object[] e : k) for (int i : near((Integer) e[1], 2, done)) { done.add(i); l.add(Panel.row(W.item(i), W.name(i), (String) e[0])); } return l;
	}
	static List<Integer> blend(int a, int b, int n) { List<Integer> l = new ArrayList<>(); Set<Integer> done = new HashSet<>(Set.of(a, b)); l.add(a); int ca = W.color(a), cb = W.color(b); for (int i = 1; i <= n; i++) { int m = Ui.mix(0xFF000000 | ca, 0xFF000000 | cb, i / (n + 1f)) & 0xFFFFFF; List<Integer> x = near(m, 1, done); if (x.isEmpty()) break; done.add(x.get(0)); l.add(x.get(0)); } l.add(b); return l; }

	// ---------- 294 Mitte, 295 Symmetrie, 309 Messen ----------
	static int[] m1, m2; static int axis = -1; static double line;
	static void mark(boolean first) { int[] l = W.look(); if (l == null) { V.msg("Look at a block first.", true); return; } int[] p = {l[0], l[1], l[2]}; if (first) { m1 = p; m2 = null; } else m2 = p; W.sound("minecraft:block.note_block.hat", 0.5f, first ? 1f : 1.3f); }
	static int[] lo() { return new int[] {Math.min(m1[0], m2[0]), Math.min(m1[1], m2[1]), Math.min(m1[2], m2[2])}; } static int[] hi() { return new int[] {Math.max(m1[0], m2[0]), Math.max(m1[1], m2[1]), Math.max(m1[2], m2[2])}; }
	static Map<String, int[]> measure() { Map<String, int[]> m = new LinkedHashMap<>(); int[] a = lo(), b = hi(); if ((long) (b[0] - a[0] + 1) * (b[1] - a[1] + 1) * (b[2] - a[2] + 1) > 1500000) return null; for (int x = a[0]; x <= b[0]; x++) for (int z = a[2]; z <= b[2]; z++) for (int y = a[1]; y <= b[1]; y++) { int i = W.block(x, y, z); if (!W.air(i)) m.computeIfAbsent(W.name(i), k -> new int[] {0, i})[0]++; } return m; }
	/** Spiegel: Ebene durch deinen Standort, quer zur Blickrichtung. */
	static void mirror() { float y = ((V.yaw() % 360) + 360) % 360; boolean x = y > 315 || y < 45 || y > 135 && y < 225; axis = x ? 0 : 2; line = Math.floor((axis == 0 ? V.x() : V.z()) * 2 + 0.5) / 2.0; ghosts.clear(); }
	private static final List<int[]> ghosts = new ArrayList<>();
	private static void scan() { ghosts.clear(); if (axis < 0 || !ModConfig.isOn("symmetry")) return; int px = (int) Math.floor(V.x()), py = (int) Math.floor(V.y()), pz = (int) Math.floor(V.z()), r = 12;
		for (int x = px - r; x <= px + r; x++) for (int z = pz - r; z <= pz + r; z++) for (int y = py - 3; y <= py + 9 && ghosts.size() < 400; y++) { int i = W.block(x, y, z); if (W.air(i) || W.item(i).isEmpty()) continue; int ox = axis == 0 ? (int) Math.round(2 * line - x - 1) : x, oz = axis == 2 ? (int) Math.round(2 * line - z - 1) : z; if (ox == x && oz == z || !W.loaded(ox, oz) || !W.free(W.block(ox, y, oz)) || y < py) continue; ghosts.add(new int[] {ox, y, oz, W.color(i)}); } }

	// ---------- 303 gemischte Hand ----------
	static final Set<Integer> mix = new TreeSet<>(); private static long useT; private static final Random R = new Random();
	static void used() { if (ModConfig.isOn("mixhand") && mix.size() > 1 && U.held(W.hand()) >= 0) useT = System.currentTimeMillis(); }
	private static void swap() { if (useT == 0 || System.currentTimeMillis() - useT < 40) return; useT = 0; List<Integer> l = new ArrayList<>(); for (int i : mix) if (!W.slot(i).isEmpty() && U.held(W.slot(i)) >= 0) l.add(i); if (l.size() > 1 && l.contains(U.selected())) U.select(l.get(R.nextInt(l.size()))); }

	// ---------- 301 Licht-Plan ----------
	static final List<int[]> lamps = new ArrayList<>();
	/** Schlaegt Stellen fuer Laternen vor, bis die Umgebung hell genug ist. */
	static int lights() { lamps.clear(); List<int[]> dark = new ArrayList<>(); int px = (int) Math.floor(V.x()), py = (int) Math.floor(V.y()), pz = (int) Math.floor(V.z()), r = 20; for (int x = -r; x <= r; x++) for (int z = -r; z <= r; z++) for (int y = -4; y <= 4; y++) if (x * x + z * z <= r * r && W.spawn(px + x, py + y, pz + z)) dark.add(new int[] {px + x, py + y, pz + z}); int all = dark.size();
		while (!dark.isEmpty() && lamps.size() < 40) { int[] b = null; int bn = -1; for (int i = 0; i < dark.size(); i += Math.max(1, dark.size() / 60)) { int[] d = dark.get(i); int n = 0; for (int[] e : dark) if (dst(d, e) < 13) n++; if (n > bn) { bn = n; b = d; } } final int[] f = b; lamps.add(f); dark.removeIf(e -> dst(f, e) < 13); } return all; } // Laterne: Helligkeit 15, nach 13 Bloecken noch ueber 0
	private static int dst(int[] a, int[] b) { return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]); }

	// ---------- 296 Dach, 302 Zimmer, 299, 300 Bilder ----------
	private static int id(String key) { for (int i = 0; i < W.count(); i++) if (W.key(i).equals(key)) return i; return -1; }
	private static int first(String name) { ItemStack s = W.stack("minecraft:" + name); return s.isEmpty() ? -1 : U.held(s); }
	static final String[] ROOF = {"Gable roof", "Hip roof", "Steep roof", "Flat roof with rim"};
	static List<int[]> roof(int kind, int w, int d, int step) { List<int[]> l = new ArrayList<>(); int st = first("dark_oak_planks"); if (kind == 3) { for (int x = 0; x < w; x++) for (int z = 0; z < d; z++) { l.add(new int[] {x, 0, z, st}); if (x == 0 || z == 0 || x == w - 1 || z == d - 1) l.add(new int[] {x, 1, z, st}); } } else for (int y = 0; ; y++) { int in = kind == 2 ? y / 2 : y; if (in * 2 >= w) break; for (int x = in; x < w - in; x++) for (int z = kind == 1 ? in : 0; z < d - (kind == 1 ? in : 0); z++) { boolean e = x == in || x == w - 1 - in || kind == 1 && (z == in || z == d - 1 - in); boolean g = kind != 1 && (z == 0 || z == d - 1); if (e || g) l.add(new int[] {x, y, z, st}); } }
		int top = 0; for (int[] p : l) top = Math.max(top, p[1]); if (step > 0) { int s = step; l.removeIf(p -> p[1] >= s); } return centre(l, w, d); }
	private static List<int[]> centre(List<int[]> l, int w, int d) { for (int[] p : l) { p[0] -= w / 2; p[2] -= d / 2; } return l; }
	/** Zimmer: Reihen von hinten nach vorn, Buchstabe = Block; Ebenen mit | getrennt. */
	static final String[][] ROOMS = {
		{"Reading corner", "b=bookshelf,c=red_carpet,l=lantern,p=oak_planks,s=oak_stairs", "bbbb/cccc/cs.c|bbbb/..../....|bblb/..../...."},
		{"Kitchen", "f=furnace,s=smoker,k=smooth_stone,c=crafting_table,b=barrel,t=oak_trapdoor,l=lantern", "kfskc/...../.....|t...b/...../.....|btttb/..l../....."},
		{"Bedroom", "w=white_wool,p=spruce_planks,c=light_blue_carpet,l=lantern,b=bookshelf", "bwwb/cwwc/cccc|l..l/..../....|pppp/..../...."},
		{"Workshop", "c=crafting_table,a=anvil,g=grindstone,s=smithing_table,b=barrel,l=lantern", "csgab/...../b...b|b...b/...../b...b|..l../...../....."},
		{"Enchanting room", "b=bookshelf,e=enchanting_table,c=purple_carpet", "bbbbb/bcccb/bcecb/bcccb/bb.bb|bbbbb/b...b/b...b/b...b/bb.bb"},
		{"Garden seat", "o=oak_leaves,s=oak_stairs,f=oak_fence,l=lantern,g=moss_block", "ogogo/gssgg/ggggo|o...o/...../....o|l.../...../....."}};
	static List<int[]> room(int n) { Map<Character, Integer> m = new HashMap<>(); for (String e : ROOMS[n][1].split(",")) m.put(e.charAt(0), first(e.substring(2))); List<int[]> l = new ArrayList<>(); String[] ys = ROOMS[n][2].split("\\|"); int w = 0, d = 0; for (int y = 0; y < ys.length; y++) { String[] zs = ys[y].split("/"); d = Math.max(d, zs.length); for (int z = 0; z < zs.length; z++) { w = Math.max(w, zs[z].length()); for (int x = 0; x < zs[z].length(); x++) if (zs[z].charAt(x) != '.' && m.getOrDefault(zs[z].charAt(x), -1) >= 0) l.add(new int[] {x, y, z, m.get(zs[z].charAt(x))}); } } return centre(l, w, d); }
	static Path pics() { return Store.dir().resolve("cloudy-bilder"); }
	static List<String> images() { List<String> l = new ArrayList<>(); try { Files.createDirectories(pics()); } catch (Exception ignored) {} try (var s = Files.list(pics())) { s.map(p -> p.getFileName().toString()).filter(n -> n.toLowerCase(Locale.ROOT).matches(".*\\.(png|jpg|jpeg|bmp|gif)")).sorted().forEach(l::add); } catch (Exception ignored) {} return l; }
	/** Bild als Wand aus Bloecken, hoechstens size breit und hoch. */
	static List<int[]> image(String f, int size, boolean flat) throws Exception {
		var im = javax.imageio.ImageIO.read(pics().resolve(f).toFile()); if (im == null) throw new java.io.IOException("Bild nicht lesbar"); int w = im.getWidth(), h = im.getHeight(); double k = Math.max(1.0, Math.max(w, h) / (double) size); int nw = Math.max(1, (int) (w / k)), nh = Math.max(1, (int) (h / k)); List<int[]> l = new ArrayList<>(); Map<Integer, Integer> memo = new HashMap<>();
		for (int y = 0; y < nh; y++) for (int x = 0; x < nw; x++) { long r = 0, g = 0, b = 0, a = 0, n = 0; for (int yy = (int) (y * k); yy < Math.max((int) (y * k) + 1, (int) ((y + 1) * k)) && yy < h; yy++) for (int xx = (int) (x * k); xx < Math.max((int) (x * k) + 1, (int) ((x + 1) * k)) && xx < w; xx++) { int c = im.getRGB(xx, yy), al = c >>> 24; a += al; r += (long) (c >> 16 & 255) * al; g += (long) (c >> 8 & 255) * al; b += (long) (c & 255) * al; n++; } if (n == 0 || a / n < 110) continue; int c = (int) (r / a) << 16 | (int) (g / a) << 8 | (int) (b / a); int q = memo.computeIfAbsent(c & 0xF8F8F8, z -> near(z, 1, Set.of()).get(0)); l.add(flat ? new int[] {x - nw / 2, 0, y - nh / 2, q} : new int[] {x - nw / 2, nh - 1 - y, 0, q}); } return l;
	}

	// ---------- 310 Foto-Platz ----------
	static void spot() { JsonObject o = new JsonObject(); o.addProperty("x", V.x()); o.addProperty("y", V.y()); o.addProperty("z", V.z()); o.addProperty("a", V.yaw()); o.addProperty("p", U.pitch()); o.addProperty("d", V.dim()); Store.world().add("photo", o); Store.touch(); }
	static boolean guide;

	public static void tick() { tick++; if (!V.inWorld()) { ghosts.clear(); lamps.clear(); m1 = m2 = null; axis = -1; guide = false; return; } Safe.run(Builder::swap); if (tick % 20 == 0) Safe.run(Builder::scan); if (tick % 40 == 0 && !lamps.isEmpty()) lamps.removeIf(p -> U.light(p[0], p[1], p[2]) > 12); }
	static boolean visible() { return !ghosts.isEmpty() || !lamps.isEmpty() || m1 != null || ModConfig.isOn("placeview"); }
	private static void box(double a, double b, double c, double x, double y, double z, int col) { W.quad(new double[] {a, y, c, x, y, c, x, y, z, a, y, z}, col); W.quad(new double[] {a, b, c, x, b, c, x, b, z, a, b, z}, col); W.quad(new double[] {a, b, c, x, b, c, x, y, c, a, y, c}, col); W.quad(new double[] {a, b, z, x, b, z, x, y, z, a, y, z}, col); W.quad(new double[] {a, b, c, a, b, z, a, y, z, a, y, c}, col); W.quad(new double[] {x, b, c, x, b, z, x, y, z, x, y, c}, col); }
	static void world() {
		for (int[] g : ghosts) box(g[0] + 0.08, g[1] + 0.08, g[2] + 0.08, g[0] + 0.92, g[1] + 0.92, g[2] + 0.92, 0x70000000 | g[3]);
		for (int[] p : lamps) box(p[0] + 0.3, p[1], p[2] + 0.3, p[0] + 0.7, p[1] + 0.6, p[2] + 0.7, 0xA0FFD98A);
		if (m1 != null) { int[] a = m2 == null ? m1 : lo(), b = m2 == null ? m1 : hi(); box(a[0] - 0.01, a[1] - 0.01, a[2] - 0.01, b[0] + 1.01, b[1] + 1.01, b[2] + 1.01, 0x306FC8FF); if (m2 != null && ModConfig.isOn("middle")) { double x = (a[0] + b[0] + 1) / 2.0, y = (a[1] + b[1] + 1) / 2.0, z = (a[2] + b[2] + 1) / 2.0, t = 0.05; box(x - t, a[1] - 0.05, z - t, x + t, b[1] + 1.05, z + t, 0xD0FFFFFF); box(a[0] - 0.05, y - t, z - t, b[0] + 1.05, y + t, z + t, 0xD0FF9ECF); box(x - t, y - t, a[2] - 0.05, x + t, y + t, b[2] + 1.05, 0xD08CF5C8); } }
		if (ModConfig.isOn("placeview") && V.noScreen()) { int[] p = U.preview(); if (p != null) for (double[] q : U.boxes(p[3], p[0], p[1], p[2])) box(p[0] + q[0] + 0.004, p[1] + q[1] + 0.004, p[2] + q[2] + 0.004, p[0] + q[3] - 0.004, p[1] + q[4] - 0.004, p[2] + q[5] - 0.004, 0x55000000 | 0x9FD3FF); }
	}
	public static void hud(GuiGraphics c, int w, int h) {
		if (guide) { JsonObject o = Store.obj(Store.world(), "photo"); if (!o.has("x") || !Store.str(o, "d").equals(V.dim())) return; double x = o.get("x").getAsDouble(), y = o.get("y").getAsDouble(), z = o.get("z").getAsDouble(), d = More.dist(x, y, z); float da = ((o.get("a").getAsFloat() - V.yaw()) % 360 + 540) % 360 - 180, dp = o.get("p").getAsFloat() - U.pitch(); String s = d > 0.35 ? Lang.t("Go to the blue light") + "  " + String.format("%.1f m", d) : Math.abs(da) > 1 ? Lang.t(da > 0 ? "Turn right" : "Turn left") + "  " + Math.round(Math.abs(da)) + "\u00b0" : Math.abs(dp) > 1 ? Lang.t(dp > 0 ? "Look down" : "Look up") + "  " + Math.round(Math.abs(dp)) + "\u00b0" : Lang.t("Perfect! Press F2 for your picture."); int bw = Ui.w(s) + 18; Sky.round(c, w / 2 - bw / 2, h / 2 + 30, bw, 18, 8, 0xD0123C6E); Ui.ctr(c, s, w / 2, h / 2 + 35, 0xFFFFFFFF); if (d > 0.35 && tick % 4 == 0) W.part("glow", x, y + 0.3 + Math.random() * 1.4, z, 0, 0.01, 0); }
	}
}
