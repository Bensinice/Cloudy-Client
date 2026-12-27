package app.cloudy.client;

import net.minecraft.client.gui.DrawContext;

import java.util.*;

/** Stimmung in der Welt: Blaetter, Atem, Spuren, Pfuetzen, Gluehwuermchen, Rauch, Funken, Handlicht, Wellen, Kerzen, Staub, Glitzer, Biom-Titel, ruhige Welt. Alles nur auf diesem Bildschirm. */
public final class Mood {
	private Mood() {}
	private static final Random R = new Random(); private static int tick; private static String world = "";
	private static boolean on(String id) { return !ModConfig.isOn("calmworld") && ModConfig.isOn(id); }
	private static long now() { return System.currentTimeMillis(); }
	private static double r(double d) { return (R.nextDouble() - 0.5) * 2 * d; }

	public static void tick() {
		tick++; if (!V.inWorld()) { if (!world.isEmpty()) { world = ""; lx = null; steps.clear(); pools.clear(); shore.clear(); lit.clear(); } return; }
		String k = V.world() + V.dim(); if (!k.equals(world)) { world = k; lx = null; steps.clear(); pools.clear(); shore.clear(); lit.clear(); biome = ""; }
		Safe.run(Mood::calm); Safe.run(Mood::hand); if (ModConfig.isOn("calmworld")) { biome(); return; }
		Safe.run(Mood::leaves); Safe.run(Mood::breath); Safe.run(Mood::steps); Safe.run(Mood::seek); Safe.run(Mood::glow); if (tick % 20 == 0) { Safe.run(Mood::pools); Safe.run(Mood::shore); } if (tick % 5 == 0) Safe.run(Mood::biome);
	}
	private static boolean cold() { String b = W.biome(); return b.contains("snow") || b.contains("frozen") || b.contains("ice") || b.equals("grove") || b.contains("jagged"); }
	private static boolean warm() { String b = W.biome(); return !cold() && !b.contains("taiga") && !b.contains("windswept") && !b.contains("desert"); }
	private static boolean night() { long t = U.time() % 24000; return t > 13000 && t < 23000; }
	private static boolean over() { return V.dim().equals("overworld"); }
	private static int bx() { return (int) Math.floor(V.x()); } private static int by() { return (int) Math.floor(V.y()); } private static int bz() { return (int) Math.floor(V.z()); }

	// ---------- 470 ruhige Welt ----------
	private static boolean calmed; private static int oldP; private static boolean oldB;
	private static void calm() { boolean c = ModConfig.isOn("calmworld"); if (c == calmed) return; calmed = c; if (c) { oldP = U.particles(); oldB = U.bob(); U.particles(2); U.bob(false); } else { U.particles(oldP); U.bob(oldB); } }
	/** Beim Beenden die eigenen Einstellungen zurueckgeben. */
	public static void bye() { if (calmed) { U.particles(oldP); U.bob(oldB); calmed = false; } dark(); }

	// ---------- 451 Blaetter ----------
	private static final String[] FALL = {"orange_wool", "red_terracotta", "yellow_wool", "brown_wool", "orange_terracotta"};
	private static void leaves() {
		if (!over() || !on("leaves")) return; int m = java.time.LocalDate.now().getMonthValue(); if (m == 12 || m < 3) return;
		for (int i = 0; i < 26; i++) { int x = bx() + (int) r(20), y = by() + R.nextInt(18) - 3, z = bz() + (int) r(20), b = W.block(x, y, z); if (W.air(b) || !W.key(b).contains("_leaves") || !W.air(W.block(x, y - 1, z))) continue; if (R.nextInt(3) > 0) continue; double px = x + R.nextDouble(), pz = z + R.nextDouble(); if (m < 6) N.part("petal", px, y - 0.1, pz, 0, 0, 0); else N.part("minecraft:" + (m > 8 ? FALL[R.nextInt(FALL.length)] : "moss_block"), px, y - 0.1, pz, 0, 0, 0); }
	}
	// ---------- 452 Atem ----------
	private static void breath() { if (tick % 64 > 5 || !on("breath") || !over() || !cold() || by() < 50) return; double yaw = Math.toRadians(V.yaw()), p = Math.toRadians(U.pitch()), fx = -Math.sin(yaw) * Math.cos(p), fy = -Math.sin(p), fz = Math.cos(yaw) * Math.cos(p); if (tick % 2 == 0) N.part("breath", V.x() + fx * 0.6, V.y() + 1.45 + fy * 0.6, V.z() + fz * 0.6, fx * 0.03, 0.01 + fy * 0.03, fz * 0.03); if (tick % 64 == 1) for (U.Mob a : U.mobs()) if (a.animal() && More.dist(a.x(), a.y(), a.z()) < 12) N.part("breath", a.x() + r(0.2), a.y() + a.h() * 0.85, a.z() + r(0.2), 0, 0.015, 0); }

	// ---------- 453 Spuren im Schnee ----------
	private record Step(double x, double y, double z, double a, double s, long t) {}
	private static final ArrayDeque<Step> steps = new ArrayDeque<>(); private static final Map<Integer, double[]> feet = new HashMap<>();
	private static void steps() {
		if (tick % 3 != 0) return; if (!on("steps")) { steps.clear(); return; } while (!steps.isEmpty() && (now() - steps.peek().t() > 45000 || steps.size() > 500)) steps.poll();
		if (U.ground()) step(-1, V.x(), V.y(), V.z(), 0.13); if (feet.size() > 300) feet.clear(); for (U.Mob m : U.mobs()) if (More.dist(m.x(), m.y(), m.z()) < 24) step(m.id(), m.x(), m.y(), m.z(), m.baby() ? 0.06 : 0.09); for (W.Who p : W.players()) if (!p.me() && More.dist(p.x(), p.y(), p.z()) < 32) step(p.name().hashCode(), p.x(), p.y(), p.z(), 0.13);
	}
	private static void step(int id, double x, double y, double z, double s) {
		double[] o = feet.get(id); if (o == null) { feet.put(id, new double[] {x, z, 0}); return; } double dx = x - o[0], dz = z - o[1], d = Math.hypot(dx, dz); if (d < 0.62) return; if (d > 4) { o[0] = x; o[1] = z; return; } o[0] = x; o[1] = z; o[2] = 1 - o[2];
		int ix = (int) Math.floor(x), iz = (int) Math.floor(z), iy = (int) Math.floor(y + 0.01); String a = W.key(W.block(ix, iy, iz)), b = W.key(W.block(ix, iy - 1, iz)); double h; if (a.contains("minecraft:snow}")) { h = iy + Math.max(0, layers(a) - 1) / 8.0 + 0.125; } else if (b.contains("snow_block") || b.contains("minecraft:snow}")) h = Math.floor(y * 16 + 0.5) / 16; else return;
		double n = Math.atan2(dz, dx), side = (o[2] > 0 ? 1 : -1) * s * 0.9; steps.add(new Step(x - Math.sin(n) * side, h + 0.012, z + Math.cos(n) * side, n, s, now()));
	}
	private static int layers(String k) { int i = k.indexOf("layers="); return i < 0 ? 1 : k.charAt(i + 7) - '0'; }

	// ---------- 454 Pfuetzen, 463 Wellen ----------
	private static final List<double[]> pools = new ArrayList<>(), shore = new ArrayList<>(); private static float wet;
	private static int hash(int x, int z) { int h = x * 374761393 + z * 668265263; h = (h ^ h >>> 13) * 1274126177; return (h ^ h >>> 16) & 0x7FFFFFFF; }
	private static void pools() {
		float rain = N.rain(); wet = rain > 0.2f ? Math.min(1f, wet + 0.05f) : Math.max(0f, wet - 0.008f); pools.clear(); if (wet <= 0f || !on("puddles") || !over() || cold() || W.biome().contains("desert")) return;
		for (int x = bx() - 15; x <= bx() + 15; x++) for (int z = bz() - 15; z <= bz() + 15; z++) { int h = hash(x, z); if (h % 17 != 0 || !W.loaded(x, z)) continue; int y = N.top(x, z) - 1; if (Math.abs(y - by()) > 12 || N.water(x, y, z)) continue; boolean flat = true; for (int[] d : new int[][] {{1, 0}, {-1, 0}, {0, 1}, {0, -1}, {0, 0}}) { String k = W.key(W.block(x + d[0], y, z + d[1])); if (N.top(x + d[0], z + d[1]) - 1 != y || k.contains("_leaves") || k.contains("slab") || k.contains("stairs") || k.contains("fence") || k.contains("farmland") || k.contains("carpet")) flat = false; } if (flat) pools.add(new double[] {x + 0.5, y + 1.013, z + 0.5, 0.55 + h / 17 % 40 / 100.0, h % 628 / 100.0}); }
	}
	private static void shore() {
		shore.clear(); if (!on("waves") || !over()) return; int[][] D = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
		for (int x = bx() - 20; x <= bx() + 20; x++) for (int z = bz() - 20; z <= bz() + 20; z++) { if (!W.loaded(x, z)) continue; int y = N.top(x, z) - 1; if (Math.abs(y - by()) > 10) continue; String k = W.key(W.block(x, y, z)); if (!k.contains("sand") && !k.contains("gravel") || k.contains("stone")) continue; for (int[] d : D) if (N.water(x + d[0], y, z + d[1]) && N.top(x + d[0], z + d[1]) - 1 == y) shore.add(new double[] {x, y + 1.011, z, d[0], d[1]}); if (shore.size() > 400) return; }
	}

	// ---------- 455, 456, 459, 466 bis 468: suchen, wo etwas leuchtet oder raucht ----------
	private static final Map<Long, int[]> lit = new HashMap<>();
	private static long key(int x, int y, int z) { return (x & 0x3FFFFFFL) << 38 | (z & 0x3FFFFFFL) << 12 | y & 0xFFFL; }
	private static int kind(String k) { return k.contains("campfire") && k.contains("lit=true") ? 1 : (k.contains("furnace") || k.contains("smoker")) && !k.contains("minecart") ? 2 : k.contains("candle") && k.contains("lit=true") ? 3 : 0; }
	private static void seek() {
		boolean a = on("campfire"), b = on("chimney"), c = on("candles"); if (!a && !b && !c) { lit.clear(); return; }
		for (int i = 0; i < 700; i++) { int x = bx() + (int) r(26), y = by() + (int) r(10), z = bz() + (int) r(26); int s = W.block(x, y, z); if (W.air(s)) continue; int k = kind(W.key(s)); if (k > 0 && lit.size() < 200) lit.put(key(x, y, z), new int[] {x, y, z, k}); }
		if (tick % 40 == 0) lit.values().removeIf(p -> More.dist(p[0], p[1], p[2]) > 60 || kind(W.key(W.block(p[0], p[1], p[2]))) != p[3]);
		for (int[] p : lit.values()) { double x = p[0] + 0.5, y = p[1], z = p[2] + 0.5; if (p[3] == 1 && a) { if (R.nextInt(5) == 0) N.part("spark", x + r(0.25), y + 0.5, z + r(0.25), r(0.012), 0.03 + R.nextDouble() * 0.04, r(0.012)); if (R.nextInt(70) == 0) N.part("lava", x, y + 0.5, z, 0, 0, 0); } if (p[3] == 3 && c && R.nextInt(14) == 0) N.part("spark", x + r(0.12), y + 0.45, z + r(0.12), 0, 0.004, 0);
			if (p[3] < 3 && b && over() && R.nextInt(p[3] == 1 ? 24 : 12) == 0) { int t = N.top(p[0], p[2]); if (t - p[1] > 2 && t - p[1] < 20) N.part("smoke", x + r(0.2), t + 0.1, z + r(0.2), 0, 0.045, 0); } }
	}
	private static void glow() {
		if (over() && night() && on("fireflies") && warm() && N.rain() < 0.1f && R.nextInt(3) == 0) for (int i = 0; i < 8; i++) { int x = bx() + (int) r(18), z = bz() + (int) r(18), y = N.top(x, z); if (Math.abs(y - by()) > 10) continue; boolean w = false; for (int d = 0; d < 6 && !w; d++) w = N.water(x + (int) r(4.9), y - 1, z + (int) r(4.9)); if (w) { N.part("firefly", x + R.nextDouble(), y + 0.4 + R.nextDouble() * 1.6, z + R.nextDouble(), r(0.03), r(0.01), r(0.03)); break; } }
		if (on("cavedust") && by() < 55 && !U.sky() && tick % 4 == 0) N.part("dust", V.x() + r(6), V.y() + 1 + r(2.5), V.z() + r(6), 0, 0, 0);
		if (on("glitter") && over() && !night() && N.rain() < 0.1f && tick % 2 == 0) for (int i = 0; i < 4; i++) { int x = bx() + (int) r(14), z = bz() + (int) r(14), y = N.top(x, z); String a = W.key(W.block(x, y - 1, z)), s = W.key(W.block(x, y, z)); if (a.contains("snow") || a.contains("ice") || s.contains("minecraft:snow}")) { N.part("ice", x + R.nextDouble(), y + 0.15, z + R.nextDouble(), 0, 0, 0); break; } }
	}

	// ---------- 460 Licht in der Hand ----------
	private static int[] lx; private static int lv;
	private static void dark() { if (lx != null && V.inWorld() && N.isLight(lx[0], lx[1], lx[2])) N.glow(lx[0], lx[1], lx[2], 0); lx = null; }
	private static void hand() {
		if (tick % 2 != 0) return; int l = ModConfig.isOn("handlight") ? Math.max(N.shine(W.hand()), N.shine(W.off())) : 0; if (l < 4) { if (lx != null) dark(); return; }
		int x = bx(), y = by() + 1, z = bz(); if (lx != null && lx[0] == x && lx[1] == y && lx[2] == z && lv == l && N.isLight(x, y, z)) return; dark(); for (int[] d : new int[][] {{0, 0, 0}, {0, -1, 0}, {0, 1, 0}}) if (N.glow(x + d[0], y + d[1], z + d[2], l)) { lx = new int[] {x + d[0], y + d[1], z + d[2]}; lv = l; return; }
	}

	// ---------- 469 Biom-Titel ----------
	private static String biome = "", cand = ""; private static int candN; private static long biomeT;
	private static void biome() { String b = W.biome(); if (b.isEmpty()) return; if (!b.equals(cand)) { cand = b; candN = 0; return; } if (++candN < 4 || b.equals(biome)) return; boolean first = biome.isEmpty(); biome = b; if (ModConfig.isOn("biometitle") && !first) biomeT = now(); }
	public static void hud(DrawContext c, int w, int h) {
		long t = now() - biomeT; if (t > 3600) return; float a = t < 500 ? t / 500f : t > 2600 ? 1f - (t - 2600) / 1000f : 1f; if (a < 0.05f) return; String s = N.text("biome.minecraft." + biome); float k = Math.min(2.2f, (w - 40) / Math.max(1f, Sky.bigW(s, 1f))); Sky.big(c, s, (w - Sky.bigW(s, k)) / 2f, h * 0.2f + (1f - a) * 6, k, Sky.alpha(0xFFFFFF, a), true);
	}

	// ---------- Flaechen in der Welt ----------
	static boolean visible() { return !steps.isEmpty() || !pools.isEmpty() || !shore.isEmpty(); }
	static void world() {
		long n = now(); for (Step s : steps) { float a = Math.min(1f, (45000 - (n - s.t())) / 12000f); if (a <= 0) continue; double c = Math.cos(s.a()) * s.s(), d = Math.sin(s.a()) * s.s(), e = -d * 0.55, f = c * 0.55; W.quad(new double[] {s.x() - c - e, s.y(), s.z() - d - f, s.x() + c - e, s.y(), s.z() + d - f, s.x() + c + e, s.y(), s.z() + d + f, s.x() - c + e, s.y(), s.z() - d + f}, (int) (70 * a) << 24 | 0x5B7896); }
		for (double[] p : pools) { double wob = 1 + 0.015 * Math.sin(n / 700.0 + p[4]); disc(p[0], p[1], p[2], p[3] * wob * Math.sqrt(wet), 0x5E7FA6, (int) (105 * wet)); disc(p[0] - 0.1, p[1] + 0.003, p[2] - 0.08, p[3] * 0.62 * Math.sqrt(wet), night() ? 0x6E86B8 : 0xC4E0F6, (int) (70 * wet)); }
		for (double[] s : shore) { double x = s[0] + 0.5, z = s[2] + 0.5, ph = n / 1500.0 + (s[3] == 0 ? s[0] : s[2]) * 0.35, reach = 0.32 + 0.24 * Math.sin(ph), sx = s[4], sz = s[3]; float al = (float) (0.55 + 0.3 * Math.sin(ph + 0.7)); double ex = x + s[3] * 0.5, ez = z + s[4] * 0.5, ix = ex - s[3] * reach, iz = ez - s[4] * reach, fx = ix - s[3] * 0.09, fz = iz - s[4] * 0.09;
			W.quad(new double[] {ex - sx * 0.5, s[1], ez - sz * 0.5, ex + sx * 0.5, s[1], ez + sz * 0.5, ix + sx * 0.5, s[1], iz + sz * 0.5, ix - sx * 0.5, s[1], iz - sz * 0.5}, (int) (80 * al) << 24 | 0x7FB8E6); W.quad(new double[] {ix - sx * 0.5, s[1] + 0.002, iz - sz * 0.5, ix + sx * 0.5, s[1] + 0.002, iz + sz * 0.5, fx + sx * 0.5, s[1] + 0.002, fz + sz * 0.5, fx - sx * 0.5, s[1] + 0.002, fz - sz * 0.5}, (int) (170 * al) << 24 | 0xF4FAFF); }
	}
	/** Runde Flaeche aus schmalen Vierecken. */
	private static void disc(double x, double y, double z, double r, int col, int al) { int c = al << 24 | col; for (int i = 0; i < 12; i += 2) { double a = i * Math.PI / 6, b = a + Math.PI / 6, d = b + Math.PI / 6; double k = 0.85 + 0.15 * Math.sin(i * 1.7 + x), l = 0.85 + 0.15 * Math.sin(((i + 2) % 12) * 1.7 + x), m = (k + l) / 2 * 1.02; W.quad(new double[] {x, y, z, x + Math.cos(a) * r * k, y, z + Math.sin(a) * r * k, x + Math.cos(b) * r * m, y, z + Math.sin(b) * r * m, x + Math.cos(d) * r * l, y, z + Math.sin(d) * r * l}, c); } }
}
