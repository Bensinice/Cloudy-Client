package app.cloudy.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import net.fabricmc.loader.api.FabricLoader;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.world.item.ItemStack;
import net.minecraft.network.chat.Component;
import org.joml.Quaternionf;
import org.joml.Vector3f;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

/** Kleine Helfer im Spiel: Monster-Licht, Truhennamen, Tier-Finder, Angel-Alarm, Werkzeug-Warnung, Abklingzeiten, Kisten sortieren, Shulker-Inhalt, Verzauberungen, Auren, Auftritt. Jeder hat einen eigenen Schalter. */
public final class More {
	private More() {}
	private static java.util.function.BooleanSupplier kBuild, kRecipe, kName, kPet;
	private static int tick; private static String world = "";

	public static void init() {
		kBuild = W.key("build", 78); kRecipe = W.key("recipes", 82); kName = W.key("chestname", 85); kPet = W.key("pet", 86);
		Helper.init(); net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientLifecycleEvents.CLIENT_STOPPING.register(q -> { Combat.bye(); Life.bye(); Safe.bye(); Mood.bye(); });
		try { W.hooks(); } catch (Throwable t) { CloudyClient.LOG.warn("Cloudy: Bildschirm-Haken nicht verfuegbar", t); }
	}

	public static void tick() {
		tick++;
		boolean n = kName.getAsBoolean(), p = kPet.getAsBoolean(), b = kBuild.getAsBoolean(), r = kRecipe.getAsBoolean();
		Safe.tick(); Life.tick(); Combat.tick(); Builder.tick(); Helper.tick(); Menus.tick(); Mood.tick(); Shots.tick(); Sounds.tick(); PetLife.tick(); Poses.tick(); Friends.tick(); Party.tick();
		if (!V.inWorld()) { if (!world.isEmpty()) leave(); return; }
		if (!V.world().equals(world)) join();
		if (V.noScreen()) {
			if (b && ModConfig.isOn("build")) V.open(new BuildScreen());
			if (r && ModConfig.isOn("recipes")) V.open(new RecipeScreen());
			if (n && ModConfig.isOn("chestnames")) name();
			if (p) PetCare.touch();
		}
		run(More::sortStep); run(More::fish); run(More::tools); run(More::aura); run(More::entrance); run(Fight::tick); run(PetCare::tick); run(ChatTabs::tick);
		if (tick % 8 == 0) run(More::scanLight); if (tick % 10 == 0) run(Build::refresh);
		if (tick % 20 == 0) { run(More::animals); run(More::trip); run(Phone::tick); run(More::packs); }
	}
	private static void run(Runnable r) { try { r.run(); } catch (Throwable t) { if (tick % 200 == 0) CloudyClient.LOG.debug("Cloudy", t); } }
	private static void join() { world = V.world(); seen.clear(); first = tick; load(); if (!Menus.keepChat()) ChatTabs.clear(); }
	private static void leave() { saveWorld(); world = ""; seen.clear(); light.clear(); Fight.clear(); }

	// ---------- Welt zu Bild ----------
	/** Ort in der Welt -> Punkt im Bild oder null (hinter dir). */
	public static int[] screen(double x, double y, double z, int w, int h) {
		double[] cam = V.camPos(); float f = Waypoints.fov > 1f ? Waypoints.fov : V.fovOption(), k = h / 2f / (float) Math.tan(Math.toRadians(f) / 2);
		Vector3f v = new Vector3f((float) (x - cam[0]), (float) (y - cam[1]), (float) (z - cam[2])); new Quaternionf(V.camRot()).conjugate().transform(v);
		return v.z > -0.05f ? null : new int[] {Math.round(w / 2f + v.x / -v.z * k), Math.round(h / 2f - v.y / -v.z * k)};
	}
	public static double dist(double x, double y, double z) { double a = x - V.x(), b = y - V.y(), c = z - V.z(); return Math.sqrt(a * a + b * b + c * c); }
	public static void tag(GuiGraphics c, String s, int x, int y, int dot, float a) {
		int w = Ui.w(s) + (dot == 0 ? 10 : 18), al = Math.max(8, (int) (a * 255));
		Sky.round(c, x - w / 2, y - 7, w, 14, 6, (int) (al * 0.72f) << 24 | 0x0B1226); if (dot != 0) Sky.round(c, x - w / 2 + 5, y - 3, 6, 6, 3, al << 24 | (dot & 0xFFFFFF)); Ui.txt(c, s, x - w / 2 + (dot == 0 ? 5 : 14), y - 4, al << 24 | 0xFFFFFF);
	}

	// ---------- 84 Wo Monster entstehen ----------
	private static final List<int[]> light = new ArrayList<>(); private static int sweep;
	private static final List<int[]> next = new ArrayList<>();
	private static void scanLight() {
		if (!ModConfig.isOn("spawnlight")) { light.clear(); return; }
		int r = 14, px = (int) Math.floor(V.x()), py = (int) Math.floor(V.y()), pz = (int) Math.floor(V.z()); // in 4 Streifen, damit nichts ruckelt
		if (sweep == 0) next.clear();
		for (int x = -r + sweep; x <= r; x += 4) for (int z = -r; z <= r; z++) if (x * x + z * z <= r * r) for (int y = -6; y <= 4; y++) if (next.size() < 1500 && W.spawn(px + x, py + y, pz + z)) next.add(new int[] {px + x, py + y, pz + z});
		if (++sweep == 4) { sweep = 0; light.clear(); light.addAll(next); }
	}

	/** Durchsichtige Formen in der Welt. */
	public static void world(Object ctx) {
		try { Party.world(ctx); } catch (Throwable t) { Safe.run(() -> { throw new RuntimeException(t); }); }
		try { PetLife.world(ctx); } catch (Throwable t) { Safe.run(() -> { throw new RuntimeException(t); }); }
		boolean l = !light.isEmpty() && ModConfig.isOn("spawnlight"), g = Build.visible(), x1 = Life.visible(), x2 = Combat.visible(), x3 = Builder.visible(), x4 = Mood.visible();
		if (!l && !g && !x1 && !x2 && !x3 && !x4 || !W.begin(ctx)) return;
		try {
			if (l) { int a = (int) (105 + 40 * Math.sin(System.currentTimeMillis() / 450.0)); for (int[] p : light) { double y = p[1] + 0.02, x = p[0] + 0.1, z = p[2] + 0.1; W.quad(new double[] {x, y, z, x + 0.8, y, z, x + 0.8, y, z + 0.8, x, y, z + 0.8}, a << 24 | 0xFF3B3B); } }
			if (g) Build.draw(); if (x1) Life.world(); if (x2) Combat.world(); if (x3) Builder.world(); if (x4) Mood.world();
		} finally { W.end(); }
	}

	// ---------- 93 Truhen mit Namen, 90 Tier-Finder (je Welt gespeichert) ----------
	private static final Map<String, String> chests = new HashMap<>(); // "dim x y z" -> Name
	private static final class Animal { String name, kind, dim; double x, y, z; long t; }
	private static final Map<String, Animal> animals = new LinkedHashMap<>(); private static boolean dirty;
	private static Path file() { return FabricLoader.getInstance().getConfigDir().resolve("cloudy-orte.json"); }
	private static JsonObject all() { try { return JsonParser.parseString(Files.readString(file())).getAsJsonObject(); } catch (Exception e) { return new JsonObject(); } }
	private static void load() {
		chests.clear(); animals.clear(); dirty = false; JsonObject a = all(); if (!a.has(world)) return;
		try { JsonObject o = a.getAsJsonObject(world); for (var e : o.getAsJsonObject("c").entrySet()) chests.put(e.getKey(), e.getValue().getAsString());
			for (var e : o.getAsJsonObject("a").entrySet()) { JsonObject q = e.getValue().getAsJsonObject(); Animal n = new Animal(); n.name = q.get("n").getAsString(); n.kind = q.get("k").getAsString(); n.dim = q.get("d").getAsString(); n.x = q.get("x").getAsDouble(); n.y = q.get("y").getAsDouble(); n.z = q.get("z").getAsDouble(); animals.put(e.getKey(), n); } } catch (Exception ignored) {}
	}
	private static void saveWorld() {
		if (!dirty || world.isEmpty()) return; dirty = false;
		try {
			JsonObject a = all(), o = new JsonObject(), c = new JsonObject(), m = new JsonObject(); chests.forEach(c::addProperty);
			animals.forEach((k, n) -> { JsonObject q = new JsonObject(); q.addProperty("n", n.name); q.addProperty("k", n.kind); q.addProperty("d", n.dim); q.addProperty("x", Math.round(n.x)); q.addProperty("y", Math.round(n.y)); q.addProperty("z", Math.round(n.z)); m.add(k, q); });
			o.add("c", c); o.add("a", m); a.add(world, o); Files.writeString(file(), a.toString());
		} catch (Exception e) { CloudyClient.LOG.warn("Cloudy: Orte nicht gespeichert", e); }
	}
	private static void name() {
		int[] l = W.look(); if (l == null || !W.chest(l[0], l[1], l[2])) { V.msg("Look at a chest or barrel to give it a name.", true); return; }
		String k = V.dim() + " " + l[0] + " " + l[1] + " " + l[2];
		V.open(new AskScreen("What is inside?", chests.getOrDefault(k, ""), 28, s -> { if (s.isBlank()) chests.remove(k); else chests.put(k, s.trim()); dirty = true; saveWorld(); }));
	}
	private static void animals() {
		if (!ModConfig.isOn("petfinder")) return;
		for (W.Pet p : W.pets()) { Animal a = animals.computeIfAbsent(p.uuid(), q -> new Animal()); if (a.dim == null || dist2(a, p) > 9 || !p.name().equals(a.name)) dirty = true; a.name = p.name(); a.kind = p.kind(); a.dim = V.dim(); a.x = p.x(); a.y = p.y(); a.z = p.z(); a.t = System.currentTimeMillis(); }
		// war das Tier dort, wo du jetzt stehst, und ist nicht mehr zu sehen? Dann vergessen.
		animals.values().removeIf(a -> { boolean gone = a.dim.equals(V.dim()) && System.currentTimeMillis() - a.t > 8000 && dist(a.x, a.y, a.z) < 12; if (gone) dirty = true; return gone; });
		while (animals.size() > 80) animals.remove(animals.keySet().iterator().next());
		if (tick % 600 == 0) saveWorld();
	}
	private static double dist2(Animal a, W.Pet p) { double x = a.x - p.x(), y = a.y - p.y(), z = a.z - p.z(); return x * x + y * y + z * z; }

	// ---------- 89 Angeln ----------
	private static long bite;
	private static void fish() { if (ModConfig.isOn("fishalert") && W.bite() && System.currentTimeMillis() - bite > 1500) { bite = System.currentTimeMillis(); W.sound("minecraft:block.note_block.bell", 0.7f, 1.5f); } }

	// ---------- 92 Werkzeug ----------
	private static String toolKey = ""; private static boolean warn;
	private static void tools() {
		int[] w = ModConfig.isOn("toolwarn") ? W.wear(W.hand()) : null; warn = w != null && w[0] <= Math.max(6, w[1] / 25);
		if (!warn) return; String k = W.id(W.hand()); if (!k.equals(toolKey)) { toolKey = k; W.sound("minecraft:block.note_block.pling", 0.5f, 0.7f); }
	}

	// ---------- 115 Auren ----------
	public static final String[] AURAS = {"Soft glow", "Petals", "Snowflakes", "Embers", "Sparkle"};
	private static final String[] AP = {"glow", "leaf", "snow", "fire", "spark"};
	private static void aura() {
		if (tick % 5 != 0 || !ModConfig.isOn("aura") || W.firstPerson()) return; // in der Ich-Ansicht wuerde es nur im Bild stoeren
		int k = ModConfig.num("aura", 0) % AURAS.length; double a = tick * 0.17 + (tick / 5 % 3) * Math.PI * 2 / 3, r = 0.75 + 0.12 * Math.sin(tick * 0.05), h = k == 1 || k == 2 ? 2.2 : 0.2 + (tick * 0.03 % 1.7);
		W.part(AP[k], V.x() + Math.cos(a) * r, V.y() + h, V.z() + Math.sin(a) * r, 0, k == 3 ? 0.012 : k == 1 || k == 2 ? -0.02 : 0.004, 0);
	}

	// ---------- 117 Auftritt ----------
	public static final String[] ENTR = {"Cloud", "Stars", "Snow"};
	private static final Map<String, Integer> seen = new HashMap<>(); private static int first;
	private static void entrance() {
		if (tick % 2 != 0) return; boolean on = ModConfig.isOn("entrance"); Set<String> now = new HashSet<>();
		for (W.Who p : W.players()) {
			now.add(p.name()); int t0 = seen.computeIfAbsent(p.name(), q -> p.me() || tick - first > 60 ? tick : tick - 1000), age = tick - t0 - (p.me() ? 14 : 4); // wer schon da war, bekommt keinen Auftritt
			if (!on || age < 0 || age > 16 || !p.me() && !CosmeticNet.isCloudy(p.name())) continue;
			String k = new String[] {"cloud", "glow", "snow"}[ModConfig.num("entrance", 0) % 3]; double r = 0.4 + age * 0.09;
			for (int i = 0; i < 8; i++) { double a = i * Math.PI / 4 + age * 0.12; W.part(k, p.x() + Math.cos(a) * r, p.y() + 0.15 + age * 0.03, p.z() + Math.sin(a) * r, Math.cos(a) * 0.03, 0.02, Math.sin(a) * 0.03); }
		}
		seen.keySet().retainAll(now);
	}

	// ---------- 116 Namensschild ----------
	public static final String[] PCOL = {"Sky blue", "Mint", "Pink", "Violet", "Orange", "White"}, PSHAPE = {"Plain", "Stars", "Hearts", "Diamonds", "Brackets"};
	private static final int[] PC = {0x8CCBFF, 0x8CF5C8, 0xFF9ECF, 0xC09CFF, 0xFFB46B, 0xFFFFFF}; private static final String[][] PS = {{"", ""}, {"\u2726 ", " \u2726"}, {"\u2764 ", " \u2764"}, {"\u25C6 ", " \u25C6"}, {"\u300C", "\u300D"}};
	public static Component plate(String name, Component t) { int pc = Party.color(name); if (pc >= 0) t = W.plate(t, "\u2758 ", " \u2758", pc); if (!ModConfig.isOn("nameplate") || !V.inWorld() || !W.me().equals(name)) return t; String[] s = PS[ModConfig.num("plateshape", 1) % PS.length]; return W.plate(t, s[0], s[1], PC[ModConfig.num("platecol", 0) % PC.length]); }
	public static boolean ownName() { return ModConfig.isOn("nameplate") && !W.firstPerson(); }

	// ---------- 86 Sortieren ----------
	private static List<Integer> job; private static String jobKey; private static int guard;
	private static String skey(ItemStack s) { return s.isEmpty() ? "\uFFFF" : group(W.id(s)) + W.id(s) + String.format("%03d", 999 - s.getCount()); }
	/** Gleiche Dinge zusammen: erst Bloecke und Rohstoffe, dann Essen, dann Werkzeug. */
	private static String group(String id) { return id.matches(".*(sword|pickaxe|_axe|shovel|_hoe|bow|shield|trident|mace|spear|helmet|chestplate|leggings|boots).*") ? "3" : id.matches(".*(bread|apple|cooked|beef|pork|carrot|potato|cookie|stew|soup|melon_slice|berries|cake).*") ? "2" : "1"; }
	private static void sortStep() {
		if (job == null) return; if (!W.sortable().equals(job) || !W.cursorEmpty() || guard++ > 400) { job = null; return; }
		for (int n = 0; n < 3; n++) if (!sortOne()) { job = null; return; }
	}
	private static boolean sortOne() {
		int m = job.size();
		for (int i = 0; i < m; i++) { ItemStack a = W.at(job.get(i)); if (a.isEmpty() || a.getCount() >= W.max(a)) continue; for (int j = i + 1; j < m; j++) { ItemStack b = W.at(job.get(j)); if (!b.isEmpty() && b.getCount() < W.max(b) && W.same(a, b)) { W.click(job.get(j)); W.click(job.get(i)); if (!W.cursorEmpty()) W.click(job.get(j)); return true; } } }
		for (int i = 0; i < m; i++) { int best = i; for (int j = i + 1; j < m; j++) if (skey(W.at(job.get(j))).compareTo(skey(W.at(job.get(best)))) < 0) best = j; if (best != i) { boolean e = W.at(job.get(i)).isEmpty(); W.click(job.get(best)); W.click(job.get(i)); if (!e) W.click(job.get(best)); return true; } }
		return false;
	}

	// ---------- Ueber Kisten und Chat ----------
	private static int bx, by, bw; private static boolean chat; private static List<ItemStack> box; private static long boxT; private static String boxN = "";
	public static void over(GuiGraphics c, int w, int h, int mx, int my, boolean isChat) {
		chat = isChat; bw = 0; Theme.load(); if (isChat) { ChatTabs.draw(c, w, h, mx, my); return; }
		if (ModConfig.isOn("sorter")) {
			List<Integer> l = W.sortable();
			if (!l.isEmpty() && System.currentTimeMillis() - tipT > 80) { boolean own = l.size() == 27 && l.get(0) == 9; int gh = own ? 166 : 114 + l.size() / 9 * 18; String s = Lang.t("Sort"); bw = Ui.w(s) + 14; bx = w / 2 + 88 - bw; by = own ? h / 2 + gh / 2 + 3 : h / 2 - gh / 2 - 17; boolean hv = Ui.in(mx, my, bx, by, bw, 15); W.lift(c, true); Sky.round(c, bx, by, bw, 15, 6, hv ? 0xF02E4A86 : 0xD0121E40); Ui.ctr(c, s, bx + bw / 2, by + 4, 0xFFFFFFFF); W.lift(c, false); }
		}
		if (box != null && System.currentTimeMillis() - boxT < 120 && ModConfig.isOn("shulker")) {
			int pw = 9 * 18 + 12, ph = 3 * 18 + 24, x = Math.max(4, Math.min(w - pw - 4, mx - pw / 2)), y = my - ph - 22 < 4 ? Math.min(h - ph - 4, my + 24) : my - ph - 22;
			W.lift(c, true); Sky.round(c, x, y, pw, ph, 8, 0xF20B1530); Ui.txt(c, Ui.trim(boxN, pw - 14), x + 7, y + 7, 0xFFFFFFFF);
			for (int i = 0; i < 27; i++) { int sx = x + 6 + i % 9 * 18, sy = y + 19 + i / 9 * 18; Sky.round(c, sx, sy, 17, 17, 3, 0x26FFFFFF); if (i < box.size() && !box.get(i).isEmpty()) W.draw(c, box.get(i), sx, sy, true); }
			W.lift(c, false);
		}
	}
	/** true = Klick verbraucht. */
	public static boolean click(int x, int y) {
		if (chat) return ChatTabs.click(x, y); if (bw == 0 || !Ui.in(x, y, bx, by, bw, 15) || !W.cursorEmpty()) return false;
		job = W.sortable(); guard = 0; W.sound("minecraft:ui.button.click", 0.25f, 1f); return true;
	}
	private static long tipT;
	public static void tip(ItemStack s, List<Component> lines) { tipT = System.currentTimeMillis(); Combat.tip(s, lines);
		if (ModConfig.isOn("shulker")) { List<ItemStack> l = W.inside(s); if (l != null) { box = l; boxT = System.currentTimeMillis(); boxN = s.getHoverName().getString(); } }
		if (ModConfig.isOn("enchinfo")) for (String[] m : W.magic(s)) { String e = ENCH.get(m[0]); if (e != null) W.line(lines, m[1] + ": " + Lang.t(e), 0x9FC4F2); }
	}
	public static final Map<String, String> ENCH = new HashMap<>();
	static { String[] e = {"aqua_affinity", "You mine faster under water", "bane_of_arthropods", "More damage to spiders and other insects", "binding_curse", "You cannot take it off until it breaks", "blast_protection", "Less damage from explosions", "breach", "Your hits go through armor better", "channeling", "Calls lightning during a thunderstorm", "density", "The deeper you fall, the harder you hit", "depth_strider", "You walk faster in water", "efficiency", "You mine faster", "feather_falling", "Less damage when you fall", "fire_aspect", "Sets enemies on fire", "fire_protection", "Less damage from fire", "flame", "Your arrows burn", "fortune", "More ores and crops drop", "frost_walker", "Water under your feet turns to ice", "impaling", "More damage to sea creatures", "infinity", "You only need one arrow", "knockback", "Pushes enemies further away", "looting", "Mobs drop more", "loyalty", "The trident comes back to you", "luck_of_the_sea", "Better treasure while fishing", "lunge", "You dash forward when you attack", "lure", "Fish bite faster", "mending", "Repairs itself with experience", "multishot", "Shoots three arrows at once", "piercing", "Arrows go through several enemies", "power", "Your arrows do more damage", "projectile_protection", "Less damage from arrows", "protection", "Less damage from almost everything", "punch", "Arrows push enemies back", "quick_charge", "The crossbow loads faster", "respiration", "You can breathe under water longer", "riptide", "The trident pulls you along in water and rain", "sharpness", "More damage", "silk_touch", "Mines blocks exactly as they are", "smite", "More damage to zombies and skeletons", "soul_speed", "You run faster on soul sand", "sweeping_edge", "Hits several enemies harder", "swift_sneak", "You sneak faster", "thorns", "Whoever hits you gets hurt too", "unbreaking", "Lasts longer", "vanishing_curse", "Disappears when you die", "wind_burst", "Throws you up after a hit"}; for (int i = 0; i < e.length; i += 2) ENCH.put(e[i], e[i + 1]); }

	// ---------- HUD ----------
	public static void hud(GuiGraphics c, int w, int h) {
		long now = System.currentTimeMillis();
		if (ModConfig.isOn("chestnames")) for (var e : chests.entrySet()) { String[] k = e.getKey().split(" "); if (!k[0].equals(V.dim())) continue; double x = Integer.parseInt(k[1]) + 0.5, y = Integer.parseInt(k[2]) + 1.25, z = Integer.parseInt(k[3]) + 0.5, d = dist(x, y, z); if (d > 24) continue; int[] p = screen(x, y, z, w, h); if (p != null && p[0] > -40 && p[0] < w + 40 && p[1] > -10 && p[1] < h + 10) tag(c, e.getValue(), p[0], p[1], 0, (float) Math.min(1, (24 - d) / 6)); }
		if (ModConfig.isOn("petfinder")) { int n = 0; for (Animal a : animals.values()) { if (!a.dim.equals(V.dim())) continue; double d = dist(a.x, a.y, a.z); if (d < 14 || n >= 6) continue; int[] p = screen(a.x, a.y + 1.2, a.z, w, h); if (p == null || p[0] < -40 || p[0] > w + 40) continue; n++; tag(c, a.name + "  " + (d >= 1000 ? String.format("%.1f km", d / 1000) : Math.round(d) + " m"), p[0], Math.max(16, Math.min(h - 50, p[1])), 0x8CF5C8, 0.9f); } }
		if (now - bite < 1100 && ModConfig.isOn("fishalert")) { float t = (now - bite) / 1100f; int y = h / 2 - 34 - (int) (6 * Math.sin(Math.min(1, t * 3) * Math.PI)); String s = Lang.t("Fish on the hook!"); int bw = Ui.w(s) + 26; Sky.round(c, w / 2 - bw / 2, y, bw, 18, 8, 0xE0123C6E); Sky.round(c, w / 2 - bw / 2 + 7, y + 6, 6, 6, 3, 0xFF7FD4FF); Ui.txt(c, s, w / 2 - bw / 2 + 18, y + 5, 0xFFFFFFFF); }
		if (warn) { int[] q = W.wear(W.hand()); if (q != null) { float a = 0.7f + 0.3f * (float) Math.sin(now / 160.0); String s = Lang.t("Almost broken") + ": " + q[0]; int bw = Ui.w(s) + 14; Sky.round(c, w / 2 - bw / 2, h - 74, bw, 16, 7, Sky.alpha(0x7A1F2B, 0.85f * a)); Ui.ctr(c, s, w / 2, h - 70, 0xFFFFFFFF); } }
		if (ModConfig.isOn("cooldowns")) cool(c, w, h);
		Fight.hud(c, w, h); PetCare.hud(c, w, h); Build.hud(c, w, h); Safe.frame(); Life.hud(c, w, h); Combat.hud(c, w, h); Builder.hud(c, w, h); Mood.hud(c, w, h); Shots.hud(c, w, h); Sounds.hud(c, w, h); PetLife.hud(c, w, h); Poses.hud(c, w, h); Friends.hud(c, w, h); Menus.hud(c, w, h);
	}
	private static void cool(GuiGraphics c, int w, int h) {
		Set<String> done = new HashSet<>(); int x = w / 2 + 104;
		for (int i = 0; i <= 9; i++) { ItemStack s = i == 9 ? W.off() : W.slot(i); if (s.isEmpty() || !done.add(W.id(s))) continue; float f = W.cool(s); if (f <= 0f) continue; if (i == 9 && ModConfig.isOn("hotbar")) x += 0;
			int cx = x + 12, cy = h - 46; Sky.round(c, cx - 12, cy - 12, 24, 24, 12, 0xA00B1226); W.draw(c, s, cx - 8, cy - 8, false); for (int k = 0; k < 28; k++) { double a = k / 28.0 * Math.PI * 2 - Math.PI / 2; Sky.round(c, (int) Math.round(cx + Math.cos(a) * 12) - 1, (int) Math.round(cy + Math.sin(a) * 12) - 1, 2, 2, 1, k / 28f < 1f - f ? 0xFF8CCBFF : 0x40FFFFFF); } x += 28; }
	}

	// ---------- Reise fuer den Launcher (Biome-Album, Himmel) und Pakete ----------
	private static Set<String> biomes; private static String lastBiome = "";
	private static void trip() {
		String f = System.getProperty("cloudy.trip", ""); if (f.isEmpty()) return;
		if (biomes == null) { biomes = new TreeSet<>(); try { for (var e : JsonParser.parseString(Files.readString(Path.of(f))).getAsJsonObject().getAsJsonArray("biomes")) biomes.add(e.getAsString()); } catch (Exception ignored) {} }
		String b = W.biome(); if (b.isEmpty() || b.equals(lastBiome) && !biomes.add(b)) return; biomes.add(b); lastBiome = b;
		try { JsonObject o = new JsonObject(); JsonArray a = new JsonArray(); biomes.forEach(a::add); o.addProperty("last", b); o.add("biomes", a); JsonObject p = new JsonObject(); p.addProperty("name", ModConfig.str("petname")); o.add("pet", p); Path t = Path.of(f + ".neu"); Files.writeString(t, o.toString()); Files.move(t, Path.of(f), java.nio.file.StandardCopyOption.REPLACE_EXISTING); } catch (Exception ignored) {}
	}
	private static long packT = -1, cfgT;
	private static void packs() {
		String p = System.getProperty("cloudy.cfg", ""); if (p.isEmpty()) return;
		try { long m = Files.getLastModifiedTime(Path.of(p)).toMillis(); if (m == cfgT) return; cfgT = m; JsonObject o = JsonParser.parseString(Files.readString(Path.of(p))).getAsJsonObject(); if (!o.has("packs")) { if (packT < 0) packT = 0; return; }
			JsonObject q = o.getAsJsonObject("packs"); long t = q.get("t").getAsLong(); boolean start = packT < 0; if (t == packT) return; packT = t; if (start && System.currentTimeMillis() - t > 60000) return; // alter Auftrag von vor dem Start
			Set<String> want = new LinkedHashSet<>(); for (var e : q.getAsJsonArray("on")) want.add(e.getAsString()); W.packs(want); V.msg("Resource packs switched.", true); } catch (Exception ignored) {}
	}
}
