package app.cloudy.client;

import com.google.gson.JsonArray;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.world.item.ItemStack;
import net.minecraft.network.chat.Component;

import java.util.*;

/** Menues und Chat: Todesbild mit Hilfe, Pause mit Ueberblick, Chat behalten, Namen in Farbe, Truhensuche, Ziehen, letztes Rezept, grosse Buecher, weiche Toene, Tastenbild, Ring. */
public final class Menus {
	private Menus() {}
	public static final java.util.regex.Pattern WORD = java.util.regex.Pattern.compile("[A-Za-z0-9_]{3,16}");
	private static final long START = System.currentTimeMillis();
	private static int tick, last = -1; private static String q = "", kind = "", died = ""; private static boolean focus, own; private static long openT, seenT; private static int fx, fy, fw, bx, by, bw; private static double[] grave; private static long graveT; private static java.util.function.BooleanSupplier kRing;
	private static final Map<String, Integer> names = new HashMap<>(); private static final int[] COL = {0x8CCBFF, 0x8CF5C8, 0xFF9EC4, 0xC9A8FF, 0xFFAE8C, 0x7FE8E8, 0xB8E986, 0xF2A0F2};
	private static final ArrayDeque<int[]> jobs = new ArrayDeque<>();

	public static void init() { kRing = W.key("ring", 90); N.hooks(); pages(); }
	private static long now() { return System.currentTimeMillis(); }

	public static void tick() {
		tick++; boolean r = kRing != null && kRing.getAsBoolean(); if (!V.inWorld()) { jobs.clear(); return; }
		if (r && V.noScreen() && ModConfig.isOn("ring")) V.open(new RingScreen());
		if (tick % 20 == 0) Safe.run(Menus::who); if (V.dead()) { if (grave == null) { grave = new double[] {V.x(), V.y(), V.z()}; graveT = now(); } } else { grave = null; graveT = 0; }
		if (V.noScreen()) { jobs.clear(); return; } Safe.run(Menus::bench);
	}

	// ---------- 382, 383 Namen und Koepfe im Chat, 379 Chat behalten ----------
	private static void who() { synchronized (names) { names.clear(); boolean c = ModConfig.isOn("chatnames"), h = ModConfig.isOn("chatheads"); if (!c && !h) return; for (W.Who p : W.players()) if (h) names.put(p.name().toLowerCase(Locale.ROOT), -1); if (c) for (String f : Combat.names()) names.put(f, color(f)); } }
	static int color(String n) { return COL[Math.floorMod(n.toLowerCase(Locale.ROOT).hashCode() * 31, COL.length)]; }
	public static Component paint(Component t) { synchronized (names) { return names.isEmpty() ? t : N.paint(t, names, ModConfig.isOn("chatheads")); } }
	public static boolean keepChat() { return ModConfig.isOn("chatkeep"); }
	/** Letzte Meldung, in der dein Name steht: beim Sterben die Todesnachricht. */
	public static void chat(String s) { if (V.inWorld() && s.contains(W.me()) && !s.contains(":") && s.length() < 200 && (graveT == 0 || now() - graveT < 3000)) { died = s; seenT = now(); } }

	// ---------- 390 weiche Toene ----------
	public static boolean chime() { if (!ModConfig.isOn("softclick")) return false; int h = java.time.LocalTime.now().getHour(); float p = h < 6 || h > 21 ? 0.75f : h < 10 ? 1.25f : h > 17 ? 0.95f : 1.1f; W.sound("minecraft:block.amethyst_block.chime", 0.35f, p + (float) (Math.random() * 0.12)); return true; }

	// ---------- Fenster ----------
	public static void opened(String k) { if (!k.equals("chest") || !kind.equals("chest") || now() - seen > 400) { q = ""; focus = false; jobs.clear(); } kind = k; openT = now(); last = -1; }
	private static long seen;
	public static void over(GuiGraphics c, String k, int w, int h, int mx, int my) {
		fw = bw = 0; kind = k; seen = now(); if (!V.inWorld()) return; Theme.load();
		switch (k) { case "death" -> death(c, w, h); case "pause" -> pause(c, w, h); case "book" -> { if (ModConfig.isOn("bigbook") && !N.book().isEmpty()) button(c, "Read in large letters", w / 2 + 86, 12, mx, my); } case "chest" -> chest(c, w, h, mx, my); default -> { } }
	}
	private static void button(GuiGraphics c, String s, int x, int y, int mx, int my) { String t = Lang.t(s); bw = Ui.w(t) + 14; bx = x; by = y; boolean hv = Ui.in(mx, my, bx, by, bw, 15); W.lift(c, true); Sky.round(c, bx, by, bw, 15, 6, hv ? 0xF02E4A86 : 0xD0121E40); Ui.ctr(c, t, bx + bw / 2, by + 4, 0xFFFFFFFF); W.lift(c, false); }

	// 373: was passiert ist und wo deine Sachen liegen
	private static void death(GuiGraphics c, int w, int h) {
		if (!ModConfig.isOn("deathhelp") || grave == null) return; List<String> l = new ArrayList<>(); if (Math.abs(graveT - seenT) < 3000 && !died.isEmpty()) l.add(died);
		l.add(Lang.t("Your things are at") + " " + Math.round(grave[0]) + " / " + Math.round(grave[1]) + " / " + Math.round(grave[2])); l.add(Lang.t("You have about 5 minutes once you are close to them.")); if (ModConfig.isOn("waypoints")) l.add(Lang.t("A waypoint shows you the way back."));
		int pw = 0; for (String s : l) pw = Math.max(pw, Ui.w(s)); pw = Math.min(w - 16, pw + 24); int ph = l.size() * 12 + 14, y = h - ph - 10; W.lift(c, true); Sky.round(c, w / 2 - pw / 2, y, pw, ph, 9, 0xE00B1530); for (int i = 0; i < l.size(); i++) Ui.ctr(c, Ui.trim(l.get(i), pw - 14), w / 2, y + 8 + i * 12, i == 0 ? 0xFFFFFFFF : 0xFFB8C6E8); W.lift(c, false);
	}

	// 374: Ueberblick in der Pause
	private static void pause(GuiGraphics c, int w, int h) {
		if (!ModConfig.isOn("pauseinfo")) return; int room = w / 2 - 102 - 14; if (room < 84) return; List<String[]> l = new ArrayList<>(); long m = (now() - START) / 60000; l.add(new String[] {java.time.LocalTime.now().format(java.time.format.DateTimeFormatter.ofPattern("HH:mm")), Lang.t("Clock")}); l.add(new String[] {m >= 60 ? m / 60 + " h " + m % 60 + " min" : m + " min", Lang.t("Playing since")}); l.add(new String[] {String.valueOf(U.time() / 24000 + 1), Lang.t("Day in this world")});
		List<String> f = new ArrayList<>(); for (W.Who p : W.players()) if (!p.me() && Combat.friend(p.name())) f.add(p.name()); if (!f.isEmpty()) l.add(new String[] {String.join(", ", f), Lang.t("Friends here")});
		int pw = Math.min(130, room), ph = l.size() * 27 + 10, x = 8, y = h / 2 - ph / 2; Sky.round(c, x, y, pw, ph, 9, 0xB80B1530); for (int i = 0; i < l.size(); i++) { Ui.txt(c, Ui.trim(l.get(i)[0], pw - 18), x + 10, y + 8 + i * 27, 0xFFFFFFFF); Ui.txt(c, Ui.trim(l.get(i)[1], pw - 18), x + 10, y + 19 + i * 27, 0xFF9FB4DE); }
	}

	// 385 Suche, 386 Ziehen, 387 letztes Rezept
	private static void chest(GuiGraphics c, int w, int h, int mx, int my) {
		if (N.creativeTab()) return; int[] f = N.frame(); if (f == null) return; List<Integer> so = W.sortable(); own = so.size() == 27 && so.get(0) == 9; List<int[]> s = N.slots();
		if (ModConfig.isOn("chestsearch") && !so.isEmpty() && !own) {
			fx = f[0]; fy = f[1] - 19; fw = 100; W.lift(c, true); if (!q.isEmpty()) { String k = q.toLowerCase(Locale.ROOT); for (int[] a : s) { if (a[3] == 1) continue; ItemStack i = W.at(a[0]); if (i.isEmpty() || !i.getHoverName().getString().toLowerCase(Locale.ROOT).contains(k)) c.fill(a[1], a[2], a[1] + 16, a[2] + 16, 0xC40B1226); else { c.fill(a[1] - 1, a[2] - 1, a[1] + 17, a[2], 0xFF8CCBFF); c.fill(a[1] - 1, a[2] + 16, a[1] + 17, a[2] + 17, 0xFF8CCBFF); c.fill(a[1] - 1, a[2], a[1], a[2] + 16, 0xFF8CCBFF); c.fill(a[1] + 16, a[2], a[1] + 17, a[2] + 16, 0xFF8CCBFF); } } }
			Sky.round(c, fx, fy, fw, 16, 7, focus ? 0xF82E4A86 : 0xE0121E40); Ui.txt(c, Ui.trim(q.isEmpty() && !focus ? Lang.t("Search") : q + (focus && now() / 500 % 2 == 0 ? "_" : ""), fw - 14), fx + 8, fy + 4, q.isEmpty() && !focus ? 0xFF9FB4DE : 0xFFFFFFFF); W.lift(c, false);
		}
		if (N.bench() && ModConfig.isOn("lastrecipe") && jobs.isEmpty() && recipe().size() == 9) button(c, "Last recipe", f[0] + 88, f[1] + 60, mx, my);
		boolean down = app.cloudy.client.compat.GLFW.glfwGetMouseButton(U.handle(), 0) == 1, sh = app.cloudy.client.compat.GLFW.glfwGetKey(U.handle(), 340) == 1; if (!down || !sh || !ModConfig.isOn("dragmove")) { last = -1; return; }
		for (int[] a : s) if (Ui.in(mx, my, a[1] - 1, a[2] - 1, 18, 18)) { if (last == -1) last = a[0]; else if (a[0] != last && !(N.bench() && a[0] == 0)) { last = a[0]; if (!W.at(a[0]).isEmpty() && W.cursorEmpty()) N.click(a[0], 0, true); } break; }
	}
	private static JsonArray recipe() { return Store.arr(Store.any(), "bench"); }
	private static void bench() {
		if (!N.bench()) { jobs.clear(); return; }
		if (!jobs.isEmpty()) { int[] j = jobs.poll(); N.click(j[0], j[1], false); return; }
		if (tick % 4 != 0 || W.at(0).isEmpty()) return; JsonArray n = new JsonArray(); for (int i = 1; i <= 9; i++) n.add(W.at(i).isEmpty() ? "" : W.id(W.at(i))); if (!n.toString().equals(recipe().toString())) { Store.any().add("bench", n); Store.touch(); }
	}
	private static void again() {
		if (!W.cursorEmpty()) return; for (int i = 1; i <= 9; i++) if (!W.at(i).isEmpty()) { V.msg("Empty the crafting table first.", true); return; }
		JsonArray r = recipe(); Map<Integer, Integer> used = new HashMap<>(); List<int[]> todo = new ArrayList<>();
		for (int i = 0; i < 9; i++) { String id = r.get(i).getAsString(); if (id.isEmpty()) continue; int from = -1; for (int s = 10; s < 46; s++) if (W.id(W.at(s)).equals(id) && W.at(s).getCount() > used.getOrDefault(s, 0)) { from = s; break; } if (from < 0) { V.msg("Something is missing for this recipe.", true); return; } used.merge(from, 1, Integer::sum); todo.add(new int[] {from, i + 1}); }
		for (int[] t : todo) { jobs.add(new int[] {t[0], 0}); jobs.add(new int[] {t[1], 1}); jobs.add(new int[] {t[0], 0}); }
	}

	/** true = Klick verbraucht. */
	public static boolean click(int x, int y) {
		if (fw > 0) { boolean in = Ui.in(x, y, fx, fy, fw, 16); focus = in; if (in) return true; }
		if (bw > 0 && Ui.in(x, y, bx, by, bw, 15)) { W.sound("minecraft:ui.button.click", 0.25f, 1f); if (kind.equals("book")) book(); else again(); return true; } return false;
	}
	/** true = Taste verbraucht (nur solange im Suchfeld geschrieben wird). */
	public static boolean key(int k) {
		if (!focus || fw == 0 || !kind.equals("chest")) return false; if (k == 256) { focus = false; return true; } if (k == 259) { if (!q.isEmpty()) q = q.substring(0, q.length() - 1); return true; } if (k == 257) { focus = false; return true; }
		String s = k == 32 ? " " : k > 32 && k < 162 ? N.letter(k) : ""; if (s.length() == 1 && q.length() < 24) q += s; return true;
	}

	// ---------- 388 Buecher in gross ----------
	private static int page, dir; private static long pageT;
	private static void book() {
		List<String> all = new ArrayList<>(); for (String p : N.book()) { List<String> l = wrap(p, 205); for (int i = 0; i < Math.max(1, l.size()); i += 9) all.add(String.join("\n", l.subList(i, Math.min(l.size(), i + 9)))); } if (all.isEmpty()) return; page = 0; dir = 1; pageT = now();
		new Panel(W.hand().getHoverName().getString(), null, (p, l) -> { }).art(158, (p, c, x, y, w, h, mx, my, d) -> { float t = Math.min(1f, (now() - pageT) / 260f), e = 1f - (1f - t) * (1f - t); Sky.round(c, x, y, w, h, 9, 0xF4F4EEDF); String[] s = all.get(page).split("\n"); for (int i = 0; i < s.length; i++) N.write(c, s[i], x + 16 + (1f - e) * 26 * dir, y + 12 + i * 15, 1.3f, Sky.alpha(0x2B2A33, Math.max(0.05f, e))); Ui.flat(c, page + 1 + " / " + all.size(), x + w - 26, y + h - 13, 0xFF7A7568); })
			.top("Back", () -> { if (page > 0) { page--; dir = -1; pageT = now(); } }).top("Next page", () -> { if (page < all.size() - 1) { page++; dir = 1; pageT = now(); W.sound("minecraft:item.book.page_turn", 0.7f, 1f); } }).show();
	}
	static List<String> wrap(String s, int w) { List<String> l = new ArrayList<>(); for (String para : s.replace("\r", "").split("\n", -1)) { String z = ""; for (String t : para.split(" ")) { String n = z.isEmpty() ? t : z + " " + t; if (Ui.w(n) > w && !z.isEmpty()) { l.add(z); z = t; } else z = n; } l.add(z); } while (!l.isEmpty() && l.get(l.size() - 1).isBlank()) l.remove(l.size() - 1); return l; }

	// ---------- 389 Reisebild ----------
	private static String dim = ""; private static long dimT;
	public static void hud(GuiGraphics c, int w, int h) {
		String d = V.dim(); if (!d.equals(dim)) { if (!dim.isEmpty() && ModConfig.isOn("journey")) dimT = now(); dim = d; } long t = now() - dimT; if (t > 3200) return; float a = t < 1500 ? 1f : Math.max(0f, 1f - (t - 1500) / 1700f); int[] k = d.contains("nether") ? new int[] {0x3A0F14, 0xB4472C} : d.contains("end") ? new int[] {0x120E26, 0x6A5A9E} : new int[] {0x12386E, 0x8CC6F2};
		c.fillGradient(0, 0, w, h, Sky.alpha(k[0], a), Sky.alpha(k[1], a)); for (int i = 0; i < 7; i++) { double x = ((i * 0.37 + t / 26000.0 * (1 + i % 3)) % 1.3 - 0.15) * w, y = h * (0.2 + 0.11 * i); int r = 26 + i % 3 * 12; Sky.round(c, (int) x - r * 2, (int) y, r * 4, r, r / 2, Sky.alpha(0xFFFFFF, 0.07f * a)); Sky.round(c, (int) x - r, (int) y - r / 2, r * 2, r, r / 2, Sky.alpha(0xFFFFFF, 0.06f * a)); }
		if (a > 0.05f) { String s = d.contains("nether") ? "The Nether" : d.contains("end") ? "The End" : "Overworld"; Sky.big(c, Lang.t(s), w / 2f - Sky.bigW(s, 2.5f) / 2f, h / 2f - 14, 2.5f, Sky.alpha(0xFFFFFF, a), false); }
	}

	// ---------- Seiten im Helfer: 375 bis 378, 380 ----------
	private static void pages() {
		Helper.add("Menus", "compass", "Search all settings", "Every Cloudy switch with a short explanation", up -> new Panel("Search all settings", up, (p, l) -> { String k = p.q.toLowerCase(Locale.ROOT).trim(); int n = 0; for (ModConfig.Def d : ModConfig.DEFS) { if (!k.isEmpty() && !(Lang.t(d.name()) + " " + Lang.t(d.desc()) + " " + d.name()).toLowerCase(Locale.ROOT).contains(k)) continue; if (n++ >= 60) break; boolean on = ModConfig.isOn(d.id()); l.add(Panel.row(d.name(), d.desc()).btn(on ? "On" : "Off", () -> ModConfig.set(d.id(), !on))); } if (n == 0) l.add(Panel.row("Nothing found", "Try another word.")); }).search("What are you looking for?"));
		Helper.add("Menus", "lever", "Find double keys", "Two things on the same key", up -> new Panel("Find double keys", up, (p, l) -> { Map<String, List<String[]>> m = new TreeMap<>(); for (String[] k : N.keys()) m.computeIfAbsent(k[2], z -> new ArrayList<>()).add(k); boolean any = false; for (var e : m.values()) if (e.size() > 1) { any = true; List<String> s = new ArrayList<>(); for (String[] k : e) s.add(k[0]); l.add(Panel.row(Lang.t("Key") + " " + e.get(0)[1].toUpperCase(Locale.ROOT), String.join(" · ", s))); } if (!any) l.add(Panel.row("Every key does only one thing.", "")); }).top("Change keys", N::controls));
		Helper.add("Menus", "note_block", "Keyboard picture", "See which keys are in use", up -> new Panel("Keyboard picture", up, (p, l) -> l.add(Panel.row("Point at a key", "Blue keys are in use, pink ones are used twice."))).art(104, Menus::board));
		Helper.add("Menus", "writable_book", "Search the chat", "Find a message again", up -> new Panel("Search the chat", up, (p, l) -> { String k = p.q.toLowerCase(Locale.ROOT).trim(); List<String> a = ChatTabs.lines(); int n = 0; for (int i = a.size() - 1; i >= 0 && n < 60; i--) { String s = a.get(i); if (!k.isEmpty() && !s.toLowerCase(Locale.ROOT).contains(k)) continue; n++; l.add(Panel.row(null, "", s).btn("Copy", () -> { V.clipboard(s); V.msg("Copied.", true); })); } if (n == 0) l.add(Panel.row("Nothing found", "Cloudy remembers the last 300 messages.")); }).search("For example coordinates"));
	}
	private static final String[][] KB = {{"grave.accent", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "minus", "equal", "backspace"}, {"tab", "q", "w", "e", "r", "t", "y", "u", "i", "o", "p", "left.bracket", "right.bracket", "enter"}, {"caps.lock", "a", "s", "d", "f", "g", "h", "j", "k", "l", "semicolon", "apostrophe", "backslash"}, {"left.shift", "z", "x", "c", "v", "b", "n", "m", "comma", "period", "slash", "right.shift"}, {"left.control", "left.alt", "space", "right.alt", "right.control"}};
	private static void board(Panel p, GuiGraphics c, int x, int y, int w, int h, int mx, int my, boolean down) {
		Map<String, List<String[]>> m = new HashMap<>(); for (String[] k : N.keys()) m.computeIfAbsent(k[2].replace("key.keyboard.", ""), z -> new ArrayList<>()).add(k); String tip = "";
		for (int r = 0; r < KB.length; r++) { float all = 0; for (String k : KB[r]) all += wide(k); float cx = x, u = (w - (KB[r].length - 1) * 2) / all; for (String k : KB[r]) { int kw = Math.round(wide(k) * u); List<String[]> l = m.get(k); boolean hv = Ui.in(mx, my, (int) cx, y + r * 18, kw, 16); Sky.round(c, (int) cx, y + r * 18, kw, 16, 4, l == null ? hv ? 0x55FFFFFF : 0x2EFFFFFF : l.size() > 1 ? 0xFFE0709C : 0xFF4B8FE8); String n = l != null ? l.get(0)[1] : k.length() == 1 ? k : ""; if (n.length() <= 2) Ui.ctr(c, n.toUpperCase(Locale.ROOT), (int) cx + kw / 2, y + r * 18 + 4, 0xFFFFFFFF); if (hv && l != null) { List<String> s = new ArrayList<>(); for (String[] a : l) s.add(a[0]); tip = l.get(0)[1].toUpperCase(Locale.ROOT) + ": " + String.join(", ", s); } cx += kw + 2; } }
		if (!tip.isEmpty()) Ui.txt(c, Ui.trim(tip, w), x + 2, y + 94, 0xFFFFFFFF);
	}
	private static float wide(String k) { return switch (k) { case "space" -> 6f; case "backspace", "left.shift", "enter" -> 2f; case "right.shift" -> 2.6f; case "tab", "caps.lock", "left.control", "right.control", "left.alt", "right.alt" -> 1.5f; default -> 1f; }; }
}
