package app.cloudy.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.world.item.ItemStack;

import java.util.*;

/** Ueberleben und Anzeigen: Uhr nach dem Tod, Heimweg, Erntezeit, Futter, Ofen, Ziele, Hoehlen-Faden, Haendler, Kompass-Streifen, Pferd, Elytra, Wecker und mehr. */
public final class Life {
	private Life() {}
	private static int tick; private static long now() { return System.currentTimeMillis(); }
	public static final String[] HUD = {"itemsgone", "xpcalc", "bestfood", "harvest", "animals", "furnace", "goal", "moon", "slimes", "horse", "elytra", "counter", "hearts", "realclock"};
	public static boolean is(String id) { for (String s : HUD) if (s.equals(id)) return true; return false; }
	public static String sample(String id) { return switch (id) { case "itemsgone" -> "Your things: 4:12"; case "xpcalc" -> "Level 30: 820 XP"; case "bestfood" -> "Best food: Steak"; case "harvest" -> "Ripe: 34 of 60"; case "animals" -> "Cow 6  Sheep 4"; case "furnace" -> "Furnace: 1:20"; case "goal" -> "Oak Log 120 / 500"; case "moon" -> "Full moon"; case "slimes" -> "Slimes: many"; case "horse" -> "12.4 b/s  4.1 blocks"; case "elytra" -> "31 b/s  12 rockets"; case "counter" -> "Torch 64"; case "hearts" -> "17 / 20"; default -> "21:30"; }; }
	static String mmss(long s) { return s / 60 + ":" + String.format("%02d", s % 60); }
	static int count(java.util.function.Predicate<String> p) { int n = 0; for (int i = 0; i < W.slots(); i++) { ItemStack s = W.slot(i); if (!s.isEmpty() && p.test(W.id(s))) n += s.getCount(); } ItemStack o = W.off(); if (!o.isEmpty() && p.test(W.id(o))) n += o.getCount(); return n; }
	static String nm(String id) { ItemStack s = W.stack(id); return s.isEmpty() ? id.replace("minecraft:", "") : s.getHoverName().getString(); }

	/** XP bis zu einer Stufe (Regel von Minecraft). */
	static int xp(int l) { return l <= 16 ? l * l + 6 * l : l <= 31 ? (int) (2.5 * l * l - 40.5 * l + 360) : (int) (4.5 * l * l - 162.5 * l + 2220); }
	static int need(int to) { int l = U.level(); return Math.max(0, xp(to) - xp(l) - Math.round(U.progress() * (xp(l + 1) - xp(l)))); }
	static final String[] MOON = {"Full moon", "Waning gibbous", "Last quarter", "Waning crescent", "New moon", "Waxing crescent", "First quarter", "Waxing gibbous"};
	static int moon() { return (int) Math.floorMod(U.time() / 24000L, 8L); }

	/** Text einer Anzeige oder null (dann bleibt sie weg). Langsame Dinge werden im Takt gerechnet. */
	public static String text(String id) {
		switch (id) {
			case "itemsgone": return deadT == 0 ? null : Lang.t("Your things") + ": " + mmss(Math.max(0, (deadLeft + 19) / 20));
			case "xpcalc": { int to = U.level() < 30 ? 30 : (U.level() / 10 + 1) * 10; return Lang.t("Level") + " " + to + ": " + need(to) + " XP"; }
			case "bestfood": return food == null ? null : Lang.t("Best food") + ": " + food;
			case "harvest": return ripeAll == 0 ? null : Lang.t("Ripe") + ": " + ripe + " / " + ripeAll;
			case "animals": return herd.isEmpty() ? null : herd;
			case "furnace": { long b = Long.MAX_VALUE; int done = 0; for (long t : ovens.values()) if (t <= now()) done++; else b = Math.min(b, t); return ovens.isEmpty() ? null : done > 0 ? Lang.t("Furnace is done") + (done > 1 ? " (" + done + ")" : "") : Lang.t("Furnace") + ": " + mmss((b - now()) / 1000); }
			case "goal": { JsonObject g = Store.any(); String it = Store.str(g, "goalItem"); return it.isEmpty() ? null : nm(it) + " " + Store.num(g, "goalHas", 0) + " / " + Store.num(g, "goalN", 1); }
			case "moon": return Lang.t(MOON[moon()]);
			case "slimes": { if (!W.biome().contains("swamp")) return null; int m = moon(); return Lang.t("Slimes") + ": " + Lang.t(m == 4 ? "none tonight" : m == 0 ? "very many tonight" : m == 1 || m == 7 ? "many tonight" : "a few tonight"); }
			case "horse": { double[] r = U.ride(); return r == null ? null : String.format("%.1f b/s  %.1f %s  %.0f/%.0f", r[0], r[1], Lang.t("blocks high"), r[2], r[3]); }
			case "elytra": { if (!U.gliding()) return null; double[] v = U.speed(); int n = count(s -> s.equals("minecraft:firework_rocket")); double sp = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); return String.format("%.0f b/s  Y %.0f  ", sp, V.y()) + n + " " + Lang.t("rockets") + (n > 0 ? "  ~" + Math.round(n * 1.6 * 33 / 100f) / 10f + " km" : ""); }
			case "counter": { StringBuilder b = new StringBuilder(); for (var e : Store.arr(Store.any(), "count")) { String i = e.getAsString(); if (b.length() > 0) b.append("  "); b.append(nm(i)).append(" ").append(count(s -> s.equals(i))); } return b.length() == 0 ? null : b.toString(); }
			case "hearts": { int hp = Math.round(W.hp()), mx = Math.round(U.maxHp()), sh = Math.round(U.shield()); if (ModConfig.num("hearts", 0) == 1) { StringBuilder b = new StringBuilder(); for (int i = 0; i < 10; i++) b.append(i * mx < hp * 10 ? "\u2588" : "\u2591"); return b.toString(); } return hp + (sh > 0 ? " + " + sh : "") + " / " + mx; }
			default: return java.time.LocalTime.now().format(java.time.format.DateTimeFormatter.ofPattern("HH:mm"));
		}
	}

	// ---------- 311 Sachen nach dem Tod ----------
	private static long deadT; private static int deadLeft, dx, dz; private static String dd = ""; private static boolean dead;
	private static void death() {
		if (V.dead()) { if (!dead) { deadT = now(); deadLeft = 6000; dx = (int) V.x(); dz = (int) V.z(); dd = V.dim(); Combat.died(); } dead = true; return; } dead = false; if (deadT == 0) return;
		boolean near = V.dim().equals(dd) && Math.max(Math.abs(V.x() - dx), Math.abs(V.z() - dz)) < U.view() * 16; if (near) deadLeft -= 10; if (deadLeft <= 0 || near && More.dist(dx, V.y(), dz) < 3) deadT = 0; // die Uhr laeuft nur, solange die Gegend geladen ist
	}

	// ---------- 315 Futter, 325 Tiere, 314 Ernte ----------
	private static String food, herd = ""; private static int ripe, ripeAll; private static final Map<String, Integer> MAX = Map.of("wheat", 7, "carrots", 7, "potatoes", 7, "beetroots", 3, "nether_wart", 3, "cocoa", 2, "sweet_berry_bush", 3, "torchflower_crop", 2);
	static double worth(ItemStack s) { float[] f = U.food(s); if (f == null) return -1; String i = W.id(s); return i.matches(".*(rotten_flesh|spider_eye|poisonous_potato|pufferfish|chorus_fruit|suspicious_stew)") ? 0 : f[0] + f[1]; }
	private static void look() {
		food = null; double best = 0; for (int i = 0; i < W.slots(); i++) { ItemStack s = W.slot(i); if (s.isEmpty()) continue; double v = worth(s); if (v > best) { best = v; food = s.getHoverName().getString(); } }
		if (ModConfig.isOn("animals")) { Map<String, Integer> m = new TreeMap<>(); for (U.Mob q : U.mobs()) if (q.animal() && More.dist(q.x(), q.y(), q.z()) < 24) m.merge(q.type(), 1, Integer::sum); StringBuilder b = new StringBuilder(); m.entrySet().stream().sorted((a, z) -> z.getValue() - a.getValue()).limit(4).forEach(e -> b.append(b.length() > 0 ? "  " : "").append(e.getKey()).append(" ").append(e.getValue())); herd = b.toString(); }
		if (ModConfig.isOn("harvest")) { ripe = ripeAll = 0; crops.clear(); int px = (int) Math.floor(V.x()), py = (int) Math.floor(V.y()), pz = (int) Math.floor(V.z()); for (int x = -10; x <= 10; x++) for (int z = -10; z <= 10; z++) for (int y = -2; y <= 2; y++) { int a = age(W.block(px + x, py + y, pz + z)); if (a < 0) continue; ripeAll++; if (a == 1) { ripe++; if (crops.size() < 400) crops.add(new int[] {px + x, py + y, pz + z}); } } }
	}
	static String cap(String s) { s = s.replace('_', ' '); return Character.toUpperCase(s.charAt(0)) + s.substring(1); }
	private static final Map<Integer, Integer> AGE = new HashMap<>(); static final List<int[]> crops = new ArrayList<>();
	/** 1 = reif, 0 = waechst noch, -1 = keine Pflanze zum Ernten. */
	private static int age(int id) { return AGE.computeIfAbsent(id, i -> { String k = W.key(i); int a = k.indexOf("minecraft:"), b = k.indexOf('}'), g = k.indexOf("age="); if (a < 0 || b < 0 || g < 0) return -1; Integer m = MAX.get(k.substring(a + 10, b)); if (m == null) return -1; int e = g + 4; while (e < k.length() && Character.isDigit(k.charAt(e))) e++; return Integer.parseInt(k.substring(g + 4, e)) >= m ? 1 : 0; }); }

	// ---------- 321 Ofen, 317 Haendler, 368 Kisten merken ----------
	private static final Map<String, Long> ovens = new LinkedHashMap<>(); private static int[] at; private static boolean told;
	private static void windows() {
		String s = U.screen(); if (s.isEmpty()) { int[] l = W.look(); at = l == null ? null : new int[] {l[0], l[1], l[2]}; aim = U.aim(); return; }
		String k = at == null ? null : V.dim() + " " + at[0] + " " + at[1] + " " + at[2];
		if (s.equals("furnace") && k != null && ModConfig.isOn("furnace")) { ItemStack in = W.at(0); String b = W.name(W.block(at[0], at[1], at[2])) + W.key(W.block(at[0], at[1], at[2])); double one = b.contains("blast") || b.contains("smoker") ? 5 : 10; boolean lit = b.contains("lit=true"); if (in.isEmpty() || !lit) { if (W.at(2).isEmpty() || in.isEmpty()) ovens.remove(k); } else { ovens.put(k, now() + (long) ((in.getCount() - U.cook()) * one * 1000)); told = false; } }
		if (s.equals("merchant") && ModConfig.isOn("trades") && aim != null) { List<ItemStack[]> o = U.offers(); if (o.isEmpty()) return; JsonObject t = Store.obj(Store.world(), "trades"), q = new JsonObject(); q.addProperty("n", aim.name()); q.addProperty("x", (int) aim.x()); q.addProperty("y", (int) aim.y()); q.addProperty("z", (int) aim.z()); q.addProperty("d", V.dim()); JsonArray a = new JsonArray(); for (ItemStack[] p : o) { a.add(W.id(p[2]) + "|" + p[2].getCount() + "|" + W.id(p[0]) + "|" + p[0].getCount() + (p[1].isEmpty() ? "" : "|" + W.id(p[1]) + "|" + p[1].getCount()) + (W.magic(p[2]).isEmpty() ? "" : "#" + W.magic(p[2]).get(0)[1])); } q.add("o", a); t.add((int) aim.x() / 2 + " " + (int) aim.z() / 2 + " " + W.id(o.get(0)[2]), q); while (t.size() > 200) t.remove(t.keySet().iterator().next()); Store.touch(); }
		if (s.equals("chest") && k != null && ModConfig.isOn("chestpeek") && W.chest(at[0], at[1], at[2])) { Map<String, Integer> m = new LinkedHashMap<>(); for (int i : W.sortable()) { ItemStack q = W.at(i); if (!q.isEmpty()) m.merge(W.id(q), q.getCount(), Integer::sum); } JsonObject c = Store.obj(Store.world(), "chests"), j = new JsonObject(); m.forEach(j::addProperty); if (!j.equals(c.get(k))) { c.add(k, j); while (c.size() > 400) c.remove(c.keySet().iterator().next()); Store.touch(); } }
	}
	private static U.Mob aim;
	private static void ovenBell() { if (told || ovens.isEmpty() || !ModConfig.isOn("furnace")) return; for (long t : ovens.values()) if (t <= now()) { told = true; W.sound("minecraft:block.note_block.bell", 0.6f, 1.2f); Notes.add(Lang.t("Furnace is done")); return; } }

	// ---------- 322 Sammel-Ziel ----------
	private static int had = -1; private static String hadI = "";
	private static void goal() {
		JsonObject g = Store.any(); String it = Store.str(g, "goalItem"); if (it.isEmpty() || !ModConfig.isOn("goal")) { had = -1; return; } if (!U.screen().isEmpty()) return; int n = count(s -> s.equals(it)); if (!it.equals(hadI)) had = -1; hadI = it;
		if (had >= 0 && n > had) { int b = Store.num(g, "goalHas", 0), c = b + n - had, m = Store.num(g, "goalN", 1); g.addProperty("goalHas", c); Store.touch(); if (b < m && c >= m) { W.sound("minecraft:entity.player.levelup", 0.6f, 1f); Notes.add(Lang.t("Goal reached") + ": " + nm(it)); } } had = n;
	}

	// ---------- 313 Nacht, 328 Reiseapotheke, 362 Wecker, 367 Trank endet ----------
	private static long nightDay = -1; private static boolean medSaid; private static final Set<String> endSaid = new HashSet<>(); private static float blink; private static String blinkS = "";
	private static void remind() {
		long t = U.time(), d = t / 24000, h = t % 24000; if (ModConfig.isOn("nightplan") && V.dim().equals("overworld") && h > 11000 && h < 12500 && nightDay != d) { nightDay = d; Notes.add(Lang.t("It gets dark in about a minute.")); W.sound("minecraft:block.note_block.chime", 0.5f, 0.8f); }
		if (ModConfig.isOn("medicine")) { boolean away = More.dist(home()[0], V.y(), home()[2]) > 300; if (!away) medSaid = false; else if (!medSaid) { medSaid = true; List<String> miss = new ArrayList<>(); if (count(s -> s.endsWith("potion")) == 0) miss.add(Lang.t("potions")); if (count(s -> s.equals("minecraft:milk_bucket")) == 0) miss.add(Lang.t("milk")); if (count(s -> s.endsWith("golden_apple")) == 0) miss.add(Lang.t("golden apple")); if (!miss.isEmpty()) Notes.add(Lang.t("Far from home without") + ": " + String.join(", ", miss)); } }
		String a = ModConfig.str("alarm"); if (!a.isEmpty() && ModConfig.isOn("realclock")) { String n = java.time.LocalTime.now().format(java.time.format.DateTimeFormatter.ofPattern("HH:mm")); if (n.equals(a)) { ModConfig.setStr("alarm", ""); Notes.add(Lang.t("Your alarm") + ": " + a); for (int i = 0; i < 3; i++) W.sound("minecraft:block.bell.use", 1f, 1f + i * 0.1f); } }
		blink = 0; if (ModConfig.isOn("effectend")) { Set<String> cur = new HashSet<>(); for (U.Eff e : U.effects()) { cur.add(e.id()); if (e.good() && e.ticks() > 0 && e.ticks() <= 200) { blink = 1; blinkS = e.name() + " " + (e.ticks() + 19) / 20 + " s"; if (endSaid.add(e.id())) W.sound("minecraft:block.note_block.hat", 0.6f, 0.8f); } else endSaid.remove(e.id()); } endSaid.retainAll(cur); }
	}

	// ---------- 312 Heimweg, 326 Faden, 330 Rueckblick ----------
	static double[] home() { JsonObject o = Store.world(); return o.has("hx") ? new double[] {o.get("hx").getAsInt(), o.get("hy").getAsInt(), o.get("hz").getAsInt()} : new double[] {start[0], start[1], start[2]}; }
	private static double[] start = {0, 64, 0}; private static String wld = "";
	static final List<double[]> thread = new ArrayList<>(); private static boolean in; private static final JsonArray way = new JsonArray(); private static int lx, lz;
	private static void path() {
		if (!V.world().equals(wld)) { Store.flush(); wld = V.world(); start = new double[] {V.x(), V.y(), V.z()}; thread.clear(); ovens.clear(); deadT = 0; dead = V.dead(); nightDay = -1; had = -1; medSaid = false; }
		boolean cave = !U.sky() && V.dim().equals("overworld") && V.y() < 62 || V.dim().equals("the_nether"); if (ModConfig.isOn("cavethread")) { if (cave) { if (!in) thread.clear(); double[] l = thread.isEmpty() ? null : thread.get(thread.size() - 1); if (l == null || More.dist(l[0], l[1], l[2]) > 1.6 && U.ground()) { for (int i = 0; i < thread.size() - 6; i++) if (More.dist(thread.get(i)[0], thread.get(i)[1], thread.get(i)[2]) < 1.5) { thread.subList(i + 1, thread.size()).clear(); break; } thread.add(new double[] {V.x(), V.y() + 0.08, V.z()}); if (thread.size() > 4000) thread.remove(0); } in = true; } else if (U.sky()) in = false; } else thread.clear();
		if (ModConfig.isOn("triplog") && Math.abs(V.x() - lx) + Math.abs(V.z() - lz) > 12) { lx = (int) V.x(); lz = (int) V.z(); if (way.size() < 6000) { JsonArray a = new JsonArray(); a.add(lx); a.add(lz); a.add(V.dim().equals("overworld") ? 0 : V.dim().equals("the_nether") ? 1 : 2); way.add(a); } }
	}
	public static void bye() { if (way.size() > 5) { JsonObject o = new JsonObject(); o.addProperty("t", now()); o.addProperty("w", wld); o.add("p", way); Store.write("cloudy-weg.json", o); } Store.flush(); }

	public static void tick() {
		tick++; if (!V.inWorld()) return; Safe.run(Life::windows); Safe.run(Arena::tick); if (tick % 10 == 0) { Safe.run(Life::path); Safe.run(Life::death); Safe.run(Life::goal); Safe.run(Life::ovenBell); } if (tick % 20 == 0) Safe.run(Life::remind); if (tick % 40 == 0) Safe.run(Life::look);
	}

	/** Formen in der Welt: reife Pflanzen und der Hoehlen-Faden. */
	static boolean visible() { return !crops.isEmpty() && ModConfig.isOn("harvest") || thread.size() > 1 && in; }
	static void world() {
		if (ModConfig.isOn("harvest")) for (int[] p : crops) if (More.dist(p[0], p[1], p[2]) < 14) W.quad(new double[] {p[0] + 0.1, p[1] + 0.03, p[2] + 0.1, p[0] + 0.9, p[1] + 0.03, p[2] + 0.1, p[0] + 0.9, p[1] + 0.03, p[2] + 0.9, p[0] + 0.1, p[1] + 0.03, p[2] + 0.9}, 0x668CF5A8);
		if (in) for (int i = Math.max(1, thread.size() - 400); i < thread.size(); i++) { double[] a = thread.get(i - 1), b = thread.get(i); double dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz); if (l > 6 || l < 0.01) continue; double nx = -dz / l * 0.06, nz = dx / l * 0.06; W.quad(new double[] {a[0] + nx, a[1], a[2] + nz, b[0] + nx, b[1], b[2] + nz, b[0] - nx, b[1], b[2] - nz, a[0] - nx, a[1], a[2] - nz}, 0xCC6FC8FF); }
	}

	// ---------- 351 verstecktes HUD, 369 HUD fuer Zuschauer, 366 Freunde am Rand ----------
	static float shown = 1f; private static long seenT = now(), fadeT;
	static void fade() { long n = now(); if (!ModConfig.isOn("hudhide")) { shown = 1f; return; } if (W.sneak() || U.hurt() > 0 || W.hp() <= U.maxHp() * 0.4f || !V.noScreen()) seenT = n; float d = Math.min(0.2f, (n - fadeT) / 350f); fadeT = n; shown = n - seenT < 4000 ? Math.min(1f, shown + d) : Math.max(0f, shown - d); }
	static void stream(GuiGraphics c, int w, int h) {
		int x = 10, y = h - 58, pw = 150; Sky.round(c, x, y, pw, 48, 10, 0xB00B1530); ItemStack s = W.hand(); Sky.round(c, x + 6, y + 8, 32, 32, 8, 0x33FFFFFF); if (!s.isEmpty()) W.draw(c, s, x + 14, y + 16, true); Ui.txt(c, Ui.trim(W.me(), pw - 50), x + 45, y + 8, 0xFFFFFFFF);
		float f = Math.min(1f, W.hp() / Math.max(1f, U.maxHp())), g = W.food() / 20f; Sky.round(c, x + 45, y + 22, pw - 54, 6, 3, 0x44FFFFFF); if (f > 0) Sky.round(c, x + 45, y + 22, Math.max(6, Math.round((pw - 54) * f)), 6, 3, 0xFFFF7A8A); Sky.round(c, x + 45, y + 32, pw - 54, 4, 2, 0x44FFFFFF); if (g > 0) Sky.round(c, x + 45, y + 32, Math.max(4, Math.round((pw - 54) * g)), 4, 2, 0xFFFFB46B);
	}
	private static void edge(GuiGraphics c, int w, int h) { int n = 0; for (W.Who p : W.players()) { if (p.me() || !Combat.friend(p.name()) || n++ > 8) continue; int[] q = More.screen(p.x(), p.y() + 2.3, p.z(), w, h); double d = More.dist(p.x(), p.y(), p.z()); String s = p.name() + "  " + Math.round(d) + " m"; if (q != null && q[0] > 30 && q[0] < w - 30 && q[1] > 20 && q[1] < h - 60) { if (d > 12) More.tag(c, s, q[0], q[1], 0x6FC8FF, 0.8f); continue; } float a = turn(p.x(), p.z())[0]; int bw = Ui.w(s) + 20; More.tag(c, s, a < 0 ? bw / 2 + 4 : w - bw / 2 - 4, h / 2 - 20 + n * 16, 0x6FC8FF, 0.9f); } }

	// ---------- Zeichnen ----------
	static float[] turn(double x, double z) { double a = Math.toDegrees(Math.atan2(z - V.z(), x - V.x())) - 90 - V.yaw(); a = ((a % 360) + 540) % 360 - 180; return new float[] {(float) a, (float) Math.hypot(x - V.x(), z - V.z())}; }
	public static void hud(GuiGraphics c, int w, int h) {
		if (ModConfig.isOn("compass")) strip(c, w); if (ModConfig.isOn("friendedge")) edge(c, w, h);
		if (ModConfig.isOn("homearrow") && V.dim().equals("overworld")) { double[] p = home(); float[] t = turn(p[0], p[2]); if (t[1] > 24) { int cx = w / 2, cy = h - 88; double a = Math.toRadians(t[0]); for (int i = 0; i < 12; i++) { double r = 9 - i, s = Math.min(5, i * 0.55); for (double j = -s; j <= s; j++) { int px = (int) Math.round(cx + Math.sin(a) * r + Math.cos(a) * j), py = (int) Math.round(cy - Math.cos(a) * r + Math.sin(a) * j); c.fill(px, py, px + 1, py + 1, 0xE08CD0FF); } } Ui.ctr(c, t[1] >= 1000 ? String.format("%.1f km", t[1] / 1000) : Math.round(t[1]) + " m", cx, cy + 12, 0xFFD6E9FF); } }
		if (blink > 0) { float a = 0.65f + 0.35f * (float) Math.sin(now() / 180.0); int bw = Ui.w(blinkS) + 16; Sky.round(c, w / 2 - bw / 2, h - 108, bw, 16, 7, Sky.alpha(0x3A2A78, 0.85f * a)); Ui.ctr(c, blinkS, w / 2, h - 104, 0xFFFFFFFF); }
		if (ModConfig.isOn("chestpeek") && V.noScreen()) { int[] l = W.look(); if (l != null) { JsonObject o = Store.obj(Store.world(), "chests"); String k = V.dim() + " " + l[0] + " " + l[1] + " " + l[2]; if (o.has(k) && W.chest(l[0], l[1], l[2])) { var m = o.getAsJsonObject(k); int n = Math.min(12, m.size()), pw = Math.max(40, Math.min(6, Math.max(1, n)) * 20 + 10), ph = n == 0 ? 20 : (n + 5) / 6 * 20 + 8, x = w / 2 + 14, y = h / 2 + 10; Sky.round(c, x, y, n == 0 ? Ui.w("Empty") + 16 : pw, ph, 7, 0xD80B1530); if (n == 0) Ui.txt(c, "Empty", x + 8, y + 6, 0xFFB8C6E8); int i = 0; for (var e : m.entrySet()) { if (i >= n) break; ItemStack s = W.stack(e.getKey()); s.setCount(Math.max(1, Math.min(99, e.getValue().getAsInt()))); W.draw(c, s, x + 6 + i % 6 * 20, y + 5 + i / 6 * 20, true); i++; } } } }
		Notes.hud(c, w, h);
	}
	private static void strip(GuiGraphics c, int w) {
		int sw = 180, x0 = w / 2 - sw / 2, y = 4; float yaw = V.yaw(); Sky.round(c, x0, y, sw, 15, 7, 0x8A0B1226); boolean de = !Lang.t("NE").equals("NE"); String[] n = {"S", "SW", "W", "NW", "N", "NE", de ? "O" : "E", "SE"};
		for (int i = 0; i < 24; i++) { float a = ((i * 15 - yaw) % 360 + 540) % 360 - 180; if (Math.abs(a) > 76) continue; int x = w / 2 + Math.round(a * 1.12f); float f = 1f - Math.max(0f, (Math.abs(a) - 50) / 26f); if (i % 3 == 0) Ui.ctr(c, n[i / 3], x, y + 4, Sky.alpha(i % 6 == 0 ? 0xFFFFFF : 0xB8C6E8, Math.max(0.05f, f))); else c.fill(x, y + 6, x + 1, y + 9, Sky.alpha(0xB8C6E8, 0.6f * f)); }
		c.fill(w / 2, y + 13, w / 2 + 1, y + 15, 0xFFFFFFFF); for (Waypoints.P p : Waypoints.list()) if (p.on && p.dim.equals(V.dim())) { float[] t = turn(p.x + 0.5, p.z + 0.5); if (Math.abs(t[0]) < 76) { int x = w / 2 + Math.round(t[0] * 1.12f); Sky.round(c, x - 2, y + 11, 5, 5, 2, 0xFF000000 | Waypoints.COL[p.col]); } }
	}
}
