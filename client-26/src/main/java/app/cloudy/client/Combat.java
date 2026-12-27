package app.cloudy.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.world.item.ItemStack;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

/** Kampf: Runden-Statistik, Fadenkreuz zur Waffe und zum Zeichnen, Treffer-Klang, Pause, Ruestung vergleichen, Pfeile, Totem, Schnellleiste, ruhige Sicht, Freunde schonen, Turnier. Nichts davon hilft beim Zielen. */
public final class Combat {
	private Combat() {}
	private static long now() { return System.currentTimeMillis(); } private static int tick;

	// ---------- 342 Freunde ----------
	private static final Set<String> friends = new HashSet<>(); private static long frT;
	/** Die Freundesliste kommt vom Launcher (cloudy.cfg) und bleibt auf diesem PC. */
	static boolean rec; static Set<String> names() { friends(); return friends; }
	static void friends() { try { Path p = Path.of(System.getProperty("cloudy.cfg", "")); long m = Files.getLastModifiedTime(p).toMillis(); if (m == frT) return; frT = m; friends.clear(); var o = JsonParser.parseString(Files.readString(p)).getAsJsonObject(); rec = o.has("rec") && o.get("rec").getAsBoolean(); if (o.has("friends")) for (var e : o.getAsJsonArray("friends")) friends.add(e.getAsString().toLowerCase(Locale.ROOT)); } catch (Exception ignored) {} }
	public static boolean friend(String n) { return friends.contains(n.toLowerCase(Locale.ROOT)); }
	private static long guardT;
	/** true = Schlag gegen einen Freund anhalten. */
	public static boolean guard(String n) { if (!ModConfig.isOn("friendguard") || !friend(n)) return false; if (now() - guardT > 2500) { guardT = now(); V.msg("That is your friend.", true); } return true; }
	static boolean visible() { if (!ModConfig.isOn("friendguard") || friends.isEmpty()) return false; for (W.Who p : W.players()) if (!p.me() && friend(p.name())) return true; return false; }
	static void world() { for (W.Who p : W.players()) { if (p.me() || !friend(p.name()) || More.dist(p.x(), p.y(), p.z()) > 40) continue; for (int i = 0; i < 28; i++) { double a = i * Math.PI / 14, b = a + Math.PI / 14, y = p.y() + 0.03; W.quad(new double[] {p.x() + Math.cos(a) * 0.62, y, p.z() + Math.sin(a) * 0.62, p.x() + Math.cos(b) * 0.62, y, p.z() + Math.sin(b) * 0.62, p.x() + Math.cos(b) * 0.5, y, p.z() + Math.sin(b) * 0.5, p.x() + Math.cos(a) * 0.5, y, p.z() + Math.sin(a) * 0.5}, 0xB05FB4FF); } } }

	// ---------- 332 Runde, 336 Pause ----------
	static int hits, best, combo, wins, kills, deaths; private static long lastHit, start = now(), fightT; private static final List<Long> lost = new ArrayList<>();
	public static void hit(int id) { double[] m = W.mob(id); if (m == null) return; hits++; fightT = now(); combo = now() - lastHit < 3000 ? combo + 1 : 1; best = Math.max(best, combo); lastHit = now(); if (ModConfig.isOn("hitsound")) { int k = ModConfig.num("hitsound", 0) % SOUNDS.length; W.sound(SID[k], SV[k], SP[k]); } }
	public static final String[] SOUNDS = {"Pling", "Plop", "Soft", "Bell"}; private static final String[] SID = {"minecraft:block.note_block.pling", "minecraft:entity.item.pickup", "minecraft:block.wool.hit", "minecraft:block.note_block.chime"}; private static final float[] SV = {0.4f, 0.4f, 0.35f, 0.4f}, SP = {1.8f, 1.1f, 1f, 1.4f};
	static void died() { deaths++; combo = 0; if (now() - fightT > 20000 && U.single()) return; lost.add(now()); lost.removeIf(t -> now() - t > 1200000); if (lost.size() >= 5 && ModConfig.isOn("fightpause")) { lost.clear(); Notes.add(Lang.t("Five in a row. Take a deep breath and drink some water.")); } }
	static void chat(String raw) { if (!V.inWorld()) return; String s = raw.toLowerCase(Locale.ROOT), me = W.me().toLowerCase(Locale.ROOT); if (s.startsWith("<")) return; if (s.matches(".*\\b(slain|killed|shot|getötet|besiegt|erschossen).* (by|von) " + java.util.regex.Pattern.quote(me) + "\\b.*")) kills++; if (s.contains("you won") || s.contains("victory") || s.contains("du hast gewonnen") || s.contains(me + " won the")) { wins++; lost.clear(); } }
	static void bye() { if (hits < 5) return; JsonObject o = new JsonObject(); o.addProperty("t", now()); o.addProperty("sec", (now() - start) / 1000); o.addProperty("hits", hits); o.addProperty("best", best); o.addProperty("kills", kills); o.addProperty("deaths", deaths); o.addProperty("wins", wins); o.addProperty("srv", V.inWorld() ? V.server() : ""); Store.write("cloudy-kampf.json", o); }

	// ---------- 338 Pfeile, 339 Totem, 341 ruhige Sicht, 340 Leiste ----------
	private static int arrows = -1, totems = -1, part = -1; private static boolean bob, calm; private static long popT;
	private static void watch() {
		if (ModConfig.isOn("arrowwarn")) { int n = Life.count(s -> s.endsWith("arrow")); if (arrows > 10 && n <= 10 && n > 0) { Notes.add(Lang.t("Only 10 arrows left")); W.sound("minecraft:block.note_block.hat", 0.6f, 1f); } arrows = n; }
		if (ModConfig.isOn("totemwarn")) { int n = Life.count(s -> s.equals("minecraft:totem_of_undying")); boolean pop = false; if (n < totems && V.noScreen()) for (U.Eff e : U.effects()) if (e.id().equals("absorption") || e.id().equals("fire_resistance")) pop = true; if (pop) { popT = now(); W.sound("minecraft:block.bell.use", 0.8f, 0.7f); } totems = n; }
		boolean fight = ModConfig.isOn("calmfight") && (now() - fightT < 8000 || U.hurt() > 0 && now() - fightT < 20000); if (fight != calm) { calm = fight; if (fight) { part = U.particles(); bob = U.bob(); U.particles(2); U.bob(false); } else unCalm(); }
	}
	private static void unCalm() { if (part >= 0) { U.particles(part); U.bob(bob); part = -1; } calm = false; }
	public static JsonArray plan() { return Store.arr(Store.any(), "bar"); }
	public static void savePlan() { JsonArray a = new JsonArray(); for (int i = 0; i < 9; i++) a.add(W.slot(i).isEmpty() ? "" : W.id(W.slot(i))); Store.any().add("bar", a); Store.touch(); }

	// ---------- 337 Ruestung vergleichen ----------
	public static void tip(ItemStack s, List<net.minecraft.network.chat.Component> lines) {
		if (!ModConfig.isOn("armorcmp")) return; double[] a = U.armor(s); if (a == null) return; ItemStack o = U.worn((int) a[0]); if (o == s) return; double[] b = o.isEmpty() ? new double[] {0, 0, 0} : U.armor(o); if (b == null) return; double d = val(s, a) - val(o, b);
		W.line(lines, Lang.t(Math.abs(d) < 0.05 ? "Protects as well as yours" : d > 0 ? "Protects better than yours" : "Protects less than yours") + (Math.abs(d) < 0.05 ? "" : String.format(" (%+.1f)", d)), Math.abs(d) < 0.05 ? 0xB8C6E8 : d > 0 ? 0x7FE3A8 : 0xFF9A9A);
	}
	private static double val(ItemStack s, double[] a) { double v = a[1] + a[2] * 0.5; if (!s.isEmpty()) for (String[] m : W.magic(s)) if (m[0].endsWith("protection")) { int l = 1; String r = m[1].substring(m[1].lastIndexOf(' ') + 1); for (int i = 0; i < 5; i++) if (r.equals(new String[] {"I", "II", "III", "IV", "V"}[i])) l = i + 1; v += l * (m[0].equals("protection") ? 0.8 : 0.4); } return v; }

	// ---------- 333, 334 Fadenkreuz ----------
	public static final int GRID = 15;
	/** true = eigenes Fadenkreuz gezeichnet. */
	public static boolean cross(GuiGraphics c, int cx, int cy) {
		String map = ModConfig.str("crossmap"); int col = 0xFF000000 | ModConfig.lcol(ModConfig.crossCol, 10);
		if (ModConfig.isOn("crossweapon")) { String i = W.id(W.hand()); if (i.endsWith("bow") || i.endsWith("trident")) { c.fill(cx - 2, cy - 2, cx + 2, cy + 2, 0x88000000); c.fill(cx - 1, cy - 1, cx + 1, cy + 1, col); return true; } }
		if (!ModConfig.isOn("crossdraw") || map.length() != GRID * GRID) return false; int o = GRID / 2;
		for (int i = 0; i < map.length(); i++) if (map.charAt(i) == '1') { int x = cx - o + i % GRID, y = cy - o + i / GRID; c.fill(x, y, x + 1, y + 1, col); } return true;
	}

	public static void tick() { tick++; if (!V.inWorld()) { if (calm) unCalm(); arrows = totems = -1; return; } if (tick % 5 == 0) Safe.run(Combat::watch); if (tick % 100 == 0) Safe.run(Combat::friends); }
	public static void hud(GuiGraphics c, int w, int h) {
		if (now() - popT < 3200) { float t = (now() - popT) / 3200f, a = Math.min(1f, Math.min(t * 8, (1 - t) * 4)); String s = Lang.t("Totem used!") + (totems > 0 ? "  " + totems + " " + Lang.t("left") : "  " + Lang.t("That was your last one.")); int bw = Ui.w(s) + 22; Sky.round(c, w / 2 - bw / 2, h / 2 - 62, bw, 20, 9, Sky.alpha(0x7A1F2B, 0.9f * a)); Ui.ctr(c, s, w / 2, h / 2 - 56, Sky.alpha(0xFFFFFF, Math.max(0.05f, a))); }
		if (ModConfig.isOn("barplan") && V.noScreen()) { JsonArray p = plan(); for (int i = 0; i < Math.min(9, p.size()); i++) { String id = p.get(i).getAsString(); if (id.isEmpty() || !W.slot(i).isEmpty() && W.id(W.slot(i)).equals(id)) continue; int x = w / 2 - 88 + i * 20, y = h - 42; Sky.round(c, x, y, 18, 18, 5, 0x9A7A1F2B); W.draw(c, W.stack(id), x + 1, y + 1, false); } }
		if (ModConfig.isOn("roundstats") && hits > 0 && now() - fightT < 15000) { String s = Lang.t("Hits") + " " + hits + "   " + Lang.t("Best streak") + " " + best + (kills > 0 ? "   " + Lang.t("Wins") + " " + kills : ""); int bw = Ui.w(s) + 14; Sky.round(c, w - bw - 6, h - 24, bw, 16, 7, 0x8A0B1226); Ui.txt(c, s, w - bw + 1, h - 20, 0xFFD6E9FF); }
	}
	/** 343: nur das Noetigste. */
	public static boolean slim(String id) { return ModConfig.isOn("tournament") && !id.matches("fps|ping|cps|keys|armor|arrows|totem|potions|effects|timer|hearts"); }
}
