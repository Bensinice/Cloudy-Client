package app.cloudy.client;

import com.google.gson.JsonObject;
import app.cloudy.client.compat.GuiGraphics;
import org.joml.Quaternionf;
import org.joml.Vector3f;

import java.util.*;
import java.util.function.BooleanSupplier;

/** Haltungen (552 bis 570): sitzen, liegen, Huckepack, Haendchen halten, Pause-Haltung, Sprechblasen, Stimmung und Emotes auf Tasten.
 *  Rechnet nur mit Zahlen; Emotes.pose holt die Werte aus dem Spielermodell und setzt sie wieder. Alles ist nur Aussehen, der Server sieht einen stehenden Spieler. */
public final class Poses {
	private Poses() {}
	private static final float D = (float) (Math.PI / 180), PX = 17.07f; private static int tick, still; private static double lx, lz; private static long now() { return System.currentTimeMillis(); }
	public static final int HEAD = 0, BODY = 1, AR = 2, AL = 3, LR = 4, LL = 5;
	/** Emotes, die laufen, bis du sie beendest. */
	public static boolean holds(String id) { return id != null && List.of("emote-sit", "emote-lie", "emote-hand", "emote-carry", "emote-piggy").contains(id); }
	/** Emotes, bei denen du laufen darfst. */
	public static boolean walks(String id) { return id != null && List.of("emote-hand", "emote-carry", "emote-piggy").contains(id); }

	// ---------- Haltung berechnen ----------
	/** p: Kopf, Koerper, Arm rechts/links, Bein rechts/links mit {x, y, z, pitch, yaw, roll}. who = null fuer dich. true = etwas geaendert. */
	public static boolean apply(String who, String id, float[][] p) {
		if (id == null) { return who == null && own(p); }
		String me = who == null ? W.me() : who;
		switch (id) {
			case "emote-sit" -> { sit(me, p, false); return true; }
			case "emote-lie" -> { lie(p); return true; }
			case "emote-hand" -> { return hand(me, p); }
			case "emote-carry" -> { if (partner(me, "emote-piggy") == null) return false; arm(p[AR], 42, 14, 4, 1); arm(p[AL], 42, 14, 4, -1); return true; }
			case "emote-piggy" -> { return ride(me, p); }
			default -> { return false; }
		}
	}
	private static void arm(float[] a, float pitch, float in, float out, int side) { a[3] = pitch * D; a[4] = -side * in * D; a[5] = side * out * D; }
	private static void move(float[][] p, float x, float y, float z) { for (float[] a : p) { a[0] += x; a[1] += y; a[2] += z; } }
	/** Ganzen Koerper um einen Punkt drehen. */
	private static void turn(float[][] p, Quaternionf q, float cy) {
		for (float[] a : p) { Vector3f v = new Vector3f(a[0], a[1] - cy, a[2]); q.transform(v); a[0] = v.x; a[1] = v.y + cy; a[2] = v.z; Vector3f e = new Quaternionf(q).mul(new Quaternionf().rotationZYX(a[5], a[4], a[3])).getEulerAnglesZYX(new Vector3f()); a[3] = e.x; a[4] = e.y; a[5] = e.z; }
	}
	private static final Map<String, double[]> ledge = new HashMap<>();
	/** Kante vor dir suchen: {Abstand zur Kante, Hoehe bis zum Boden darunter}. 0 = keine Kante. */
	private static double[] ledge(String who) {
		double[] o = ledge.get(who); if (o != null && now() - o[2] < 600) return o; double[] w = W.where(who), r = {0, 0, now()}; if (w != null) { double a = Math.toRadians(w[3]), fx = -Math.sin(a), fz = Math.cos(a);
			for (double d = 0.05; d < 0.95; d += 0.1) { double f = W.floor(w[0] + fx * d, w[1] + 0.3, w[2] + fz * d), drop = Double.isNaN(f) ? 6 : w[1] - f; if (drop > 0.3) { r[0] = d; r[1] = drop; break; } } } ledge.put(who, r); return r;
	}
	private static void sit(String who, float[][] p, boolean busy) {
		double[] k = ledge(who); double t = now() / 1000.0; boolean hang = k[1] > 0; float down = -86, sw = 0;
		if (hang) { down = -(float) Math.toDegrees(Math.acos(Math.min(1, k[1] * 16 / 12))); sw = k[1] > 0.9 ? 1 : 0; }
		for (int s = 1; s >= -1; s -= 2) { float[] l = p[s > 0 ? LR : LL]; l[0] = -s * 1.9f; l[1] = 12; l[2] = 0; arm(l, down + (float) (sw * 14 * Math.sin(t * 2.1 + s)), 0, hang ? 3 : 9, s); }
		if (!busy) { arm(p[AR], -26, 10, 0, 1); arm(p[AL], -26, 10, 0, -1); }
		move(p, 0, 10, hang ? -(float) (k[0] * PX) - 1 : 5);
	}
	private static void lie(float[][] p) {
		float br = (float) Math.sin(now() / 1100.0); p[HEAD][3] = 8 * D; p[HEAD][4] *= 0.4f; p[HEAD][5] = 0; arm(p[AR], -176 + br, 0, -34, 1); arm(p[AL], -176 + br, 0, -34, -1); arm(p[LR], -3, 0, 3, 1); arm(p[LL], -9, 9, 0, -1);
		turn(p, new Quaternionf().rotationX(-90 * D), 24); move(p, 0, -2, -12);
	}
	private static String partner(String me, String want) {
		double[] a = W.where(me); if (a == null) return null; String best = null; double bd = 3.2; for (W.Who w : W.players()) { if (w.name().equalsIgnoreCase(me) || !want.equals(Emotes.now(w.me() ? null : w.name()))) continue; double d = Math.sqrt((w.x() - a[0]) * (w.x() - a[0]) + (w.y() - a[1]) * (w.y() - a[1]) + (w.z() - a[2]) * (w.z() - a[2])); if (d < bd) { bd = d; best = w.name(); } } return best;
	}
	/** Weg von a nach b im Koerper-Raum von a: {links, unten, hinten} in Modell-Pixeln. */
	private static float[] rel(double[] a, double[] b) { double r = Math.toRadians(a[3]), fx = -Math.sin(r), fz = Math.cos(r), dx = b[0] - a[0], dz = b[2] - a[2]; return new float[] {(float) (dx * fz - dz * fx) * PX, (float) (a[1] - b[1]) * PX, -(float) (dx * fx + dz * fz) * PX}; }
	private static boolean hand(String me, float[][] p) {
		String o = partner(me, "emote-hand"); if (o == null) return false; float[] r = rel(W.where(me), W.where(o)); int s = r[0] > 0 ? -1 : 1; float[] a = p[s > 0 ? AR : AL]; double side = Math.max(0, Math.abs(r[0]) / 2 - 5), fwd = -r[2] / 2;
		a[3] = -(float) Math.atan2(fwd, 11); a[4] = 0; a[5] = s * (float) Math.min(1.35, Math.atan2(side, 10)); return true;
	}
	private static boolean ride(String me, float[][] p) {
		String o = partner(me, "emote-carry"); if (o == null) return false; double[] a = W.where(me), b = W.where(o); if (a == null || b == null) return false;
		arm(p[AR], -72, 24, 0, 1); arm(p[AL], -72, 24, 0, -1); arm(p[LR], -58, 0, 22, 1); arm(p[LL], -58, 0, 22, -1); p[HEAD][3] = Math.max(-0.4f, Math.min(0.5f, p[HEAD][3])); move(p, 0, -9, 6.5f);
		float dy = (float) Math.toRadians(b[3] - a[3]); turn(p, new Quaternionf().rotationY(dy), 24); float[] r = rel(a, b); move(p, r[0], r[1], r[2]); return true;
	}

	// ---------- Eigene Haltungen ohne Emote: Angeln, Bauplan, Fernglas, Pause ----------
	private static int fish, build; private static long idleT;
	/** true = du baust gerade und haeltst den Plan in der linken Hand. */
	public static boolean plan() { return build > 0 && ModConfig.isOn("buildpose") && W.off().isEmpty() && U.held(W.hand()) >= 0; }
	private static boolean own(float[][] p) {
		if (U.gliding() || W.asleep()) return false;
		if (fish > 30 && still > 20 && ModConfig.isOn("fishsit")) { sit(W.me(), p, true); arm(p[AL], -30, 12, 0, -1); return true; }
		if (Qol.zooming() && ModConfig.isOn("scoutpose") && !U.using()) { arm(p[AR], -132 + (float) (p[HEAD][3] / D) * 0.6f, 44, 0, 1); return true; }
		if (plan()) { arm(p[AL], -52 + (float) Math.sin(now() / 900.0) * 2, 26, 0, -1); if (still > 10 && now() / 1000 % 9 < 3) p[HEAD][3] += 14 * D; return true; }
		if (still < 160 || !ModConfig.isOn("idlepose") || W.mounted() || W.sneak()) { idleT = 0; return false; }
		if (idleT == 0) idleT = now(); long t = now() - idleT; float q = t % 13000 / 1000f; if (q > 4.4f) return false; float k = Math.min(1, Math.min(q / 0.6f, (4.4f - q) / 0.6f)); k = k * k * (3 - 2 * k);
		float[][] w = new float[6][]; for (int i = 0; i < 6; i++) w[i] = p[i].clone();
		switch ((int) (t / 13000 % 3)) {
			case 0 -> { arm(w[AL], -62, 50, 0, -1); w[HEAD][3] = (28 + (q > 2.4f ? 4 * (float) Math.sin(q * 7) : 0)) * D; w[HEAD][4] = 14 * D; } // Blick auf die Uhr
			case 1 -> { float s = (float) Math.sin(q * 2.2f) * 4; arm(w[AR], -174, 0, 10 + s, 1); arm(w[AL], -174, 0, 10 - s, -1); w[HEAD][3] = -20 * D; w[HEAD][5] = s * D; } // strecken
			default -> { float f = Math.max(0, (float) Math.sin(q * 9)); arm(w[LR], -13 * f, 0, 5, 1); w[LR][1] -= f * 0.5f; arm(w[AR], 18, -26, 30, 1); arm(w[AL], 18, -26, 30, -1); w[HEAD][5] = 7 * D; } // Fuss wippen, Haende an die Huefte
		}
		for (int i = 0; i < 6; i++) for (int j = 0; j < 6; j++) p[i][j] += (w[i][j] - p[i][j]) * k; return true;
	}

	// ---------- 559 Emotes auf Tasten, 560 Emote zum Moment, 556 Gruppentanz ----------
	private static final BooleanSupplier[] keys = new BooleanSupplier[4]; private static BooleanSupplier nowKey, sitKey, lieKey; private static JsonObject fav() { return Store.obj(Store.any(), "emotekeys"); }
	private static String card, cardEmote, cardWho = ""; private static long cardT, cardStart, cardLast;
	private static String key(String name) { for (String[] k : N.keys()) if (k[0].equals(N.text("key.cloudy." + name))) return k[1]; return ""; }
	private static String best(String... ids) { List<String> l = Emotes.owned(); for (String s : ids) if (l.contains(s)) return s; return "emote-clap"; }
	private static void offer(String text, String emote, long start) { String k = key("emotenow"); if (k.isEmpty() || !Emotes.idle()) return; card = text; cardEmote = emote; cardStart = start; cardT = now() + 6000; cardLast = now(); }
	/** Etwas Schoenes ist passiert: passendes Emote vorschlagen. */
	public static void moment(String why) {
		if (!V.inWorld() || !ModConfig.isOn("emotemoment") || now() - cardLast < 45000) return;
		switch (why) { case "win" -> offer("You won!", best("emote-cheer", "emote-jump", "emote-dance", "emote-flex", "emote-clap"), 0); case "diamond" -> offer("Your first diamond!", best("emote-jump", "emote-cheer", "emote-clap"), 0); case "nether", "end" -> offer("A new world!", best("emote-point", "emote-salute", "emote-wave"), 0); case "close" -> offer("Phew, that was close!", best("emote-facepalm", "emote-flex", "emote-clap"), 0); default -> {} }
	}
	private static void group() {
		if (!ModConfig.isOn("groupdance") || card != null && now() < cardT) return; for (W.Who w : W.players()) { if (w.me() || More.dist(w.x(), w.y(), w.z()) > 10) continue; String id = Emotes.now(w.name()); if (id == null || Emotes.start(w.name()) == 0 || !Emotes.owned().contains(id) || walks(id)) continue; String k = w.name() + Emotes.start(w.name()) / 4000; if (k.equals(cardWho)) continue; cardWho = k; offer(Lang.t("Join in") + ": " + w.name(), id, Emotes.start(w.name())); return; }
	}

	// ---------- 569 Jahreszeiten: Schneeball, Blumen, Wasser, Laub fliegen wirklich ----------
	private static void season() {
		for (W.Who w : W.players()) { String n = w.me() ? null : w.name(), id = Emotes.now(n); float t = Emotes.progress(n); if (id == null || t < 0 || More.dist(w.x(), w.y(), w.z()) > 40) continue; double[] a = W.where(w.name()); if (a == null) continue; double r = Math.toRadians(a[3]), fx = -Math.sin(r), fz = Math.cos(r);
			switch (id) {
				case "emote-snowball" -> { if (t > 0.6f && t < 0.95f) { double k = (t - 0.6) / 0.35 * 5, y = a[1] + 1.7 + k * 0.35 - k * k * 0.11; for (int i = 0; i < 3; i++) W.part("snow", a[0] + fx * k + Math.random() * 0.12, y + Math.random() * 0.12, a[2] + fz * k + Math.random() * 0.12, 0, 0, 0); } }
				case "emote-flowers" -> { for (float s : new float[] {0.22f, 0.48f, 0.74f}) if (t > s && t < s + 0.1f) for (int i = 0; i < 4; i++) N.part("petal", a[0] + fx * 0.6 - fz * 0.5 + Math.random() * 0.8 - 0.4, a[1] + 1.5 + Math.random() * 0.4, a[2] + fz * 0.6 + fx * 0.5 + Math.random() * 0.8 - 0.4, 0, 0, 0); }
				case "emote-splash" -> { if (t > 0.2f && t < 0.38f || t > 0.52f && t < 0.72f) for (int i = 0; i < 10; i++) N.part("splash", a[0] + fx * (0.6 + Math.random()) + Math.random() * 0.8 - 0.4, a[1] + 0.8 + Math.random(), a[2] + fz * (0.6 + Math.random()) + Math.random() * 0.8 - 0.4, fx * 0.2, 0.2, fz * 0.2); }
				case "emote-leaves" -> { if (t > 0.18f && t < 0.36f || t > 0.64f && t < 0.82f) for (int i = 0; i < 4; i++) N.part("leaf", a[0] + fx * 0.8 + Math.random() - 0.5, a[1] + 0.3 + Math.random() * 0.9, a[2] + fz * 0.8 + Math.random() - 0.5, fx * 0.1, 0.15, fz * 0.1); }
				default -> {}
			} }
	}

	// ---------- 566 Sprechblasen, 567 Stimmung, 570 Winken beim Gehen ----------
	private record Say(List<String> l, long t, long end) {}
	private static final Map<String, Say> says = new HashMap<>();
	/** who = Name laut Chat oder null (dann steht er im Text). */
	public static void said(String who, String raw) {
		if (!ModConfig.isOn("bubbles") || !V.inWorld() || raw == null) return; String s = raw, n = who;
		if (n == null || n.isEmpty()) { n = null; int b = 99; for (W.Who w : W.players()) { int i = raw.indexOf(w.name()); if (i >= 0 && i < 28 && i < b) { b = i; n = w.name(); } } if (n == null) return; }
		int i = s.indexOf(n); if (i >= 0 && i < 30) { String r = s.substring(i + n.length()); int c = -1; for (int j = 0; j < Math.min(14, r.length()); j++) if (">:\u00BB\u203A".indexOf(r.charAt(j)) >= 0) { c = j; break; } if (c >= 0) s = r.substring(c + 1); else if (who == null || who.isEmpty()) return; }
		s = s.trim(); if (s.isEmpty()) return; List<String> l = new ArrayList<>(); String z = ""; for (String t : s.split(" ")) { if (Ui.w(t) > 120) t = Ui.trim(t, 118); String q = z.isEmpty() ? t : z + " " + t; if (Ui.w(q) > 124 && !z.isEmpty()) { l.add(z); z = t; } else z = q; } l.add(z); if (l.size() > 3) { l = new ArrayList<>(l.subList(0, 3)); l.set(2, l.get(2) + " ..."); }
		says.put(n.toLowerCase(Locale.ROOT), new Say(l, now(), now() + Math.min(9000, 3200 + s.length() * 55L)));
	}
	public static final String[][] MOODS = {{"", "No symbol"}, {"\u2764", "In love"}, {"?", "I have a question"}, {"!", "Watch out"}, {"\u266A", "Listening to music"}, {"\u2600", "Good mood"}, {"zZ", "Tired"}, {"\u2694", "Looking for a duel"}, {"\u2692", "I am building"}};
	private static final int[] MC = {0, 0xF05A7E, 0x3B82D6, 0xE0662F, 0x7A5CD6, 0xD98A1F, 0x5C6E93, 0xC0392B, 0x3E8E5A};
	private static int mood = -1; public static int mood() { if (!ModConfig.isOn("moodsign")) return 0; if (mood < 0) mood = Math.floorMod(Store.num(Store.any(), "mood", 0), MOODS.length); return mood; }
	private static void mood(int i) { mood = i; Store.any().addProperty("mood", i); Store.touch(); Emotes.dirty = true; }
	private record Seen(double x, double y, double z, int since) {}
	private static Map<String, Seen> near = new HashMap<>(); private record Bye(String n, double x, double y, double z, long t) {} private static final List<Bye> byes = new ArrayList<>();
	private static void leave() {
		Map<String, Seen> m = new HashMap<>(); for (W.Who w : W.players()) if (!w.me()) { Seen o = near.get(w.name()); m.put(w.name(), new Seen(w.x(), w.y(), w.z(), o == null ? tick : o.since)); }
		if (ModConfig.isOn("byewave")) { Set<String> on = null; for (var e : near.entrySet()) { Seen s = e.getValue(); if (m.containsKey(e.getKey()) || tick - s.since < 200 || More.dist(s.x, s.y, s.z) > 28) continue; if (on == null) on = W.online(); if (on.contains(e.getKey())) continue; byes.add(new Bye(e.getKey(), s.x, s.y, s.z, now())); for (int i = 0; i < 14; i++) W.part("cloud", s.x + Math.random() - 0.5, s.y + 0.3 + Math.random() * 1.4, s.z + Math.random() - 0.5, 0, 0.02, 0); } }
		near = m; byes.removeIf(b -> now() - b.t > 4500);
	}

	// ---------- Zeichnen ----------
	private static float size(double d) { return (float) Math.max(0.55, Math.min(1.1, 1.5 - d / 14)); }
	private static void bubble(GuiGraphics c, List<String> l, double x, double y, double z, float a, int w, int h) {
		int[] q = More.screen(x, y, z, w, h); double d = More.dist(x, y, z); if (q == null || d > 26) return; int bw = 0; for (String s : l) bw = Math.max(bw, Ui.w(s)); bw += 14; int bh = l.size() * 10 + 7, al = Math.max(8, (int) (a * 255)) << 24;
		N.scaled(c, q[0], q[1], size(d), () -> { Sky.round(c, -bw0(l) / 2, -bh - 5, bw0(l), bh, 7, (int) (a * 235) << 24 | 0xF7FAFF); for (int i = 0; i < 4; i++) c.fill(-3 + i, -5 + i, 3 - i + 1, -4 + i, (int) (a * 235) << 24 | 0xF7FAFF); for (int i = 0; i < l.size(); i++) Ui.flat(c, l.get(i), 0, -bh - 1 + i * 10, al | 0x1B2A48); });
	}
	private static int bw0(List<String> l) { int b = 0; for (String s : l) b = Math.max(b, Ui.w(s)); return b + 14; }
	private static void sign(GuiGraphics c, int m, double x, double y, double z, int w, int h) { int[] q = More.screen(x, y + Math.sin(now() / 500.0) * 0.04, z, w, h); double d = More.dist(x, y, z); if (q == null || d > 22) return; N.scaled(c, q[0], q[1], size(d) * 1.15f, () -> { Sky.round(c, -9, -18, 18, 18, 9, 0xF2F7FAFF); Ui.flat(c, MOODS[m][0], 0, -13, 0xFF000000 | MC[m]); }); }
	public static void hud(GuiGraphics c, int w, int h) {
		long n = now(); boolean first = W.firstPerson();
		for (W.Who p : W.players()) {
			if (p.me() && first) continue; String k = p.name().toLowerCase(Locale.ROOT), em = Emotes.now(p.me() ? null : p.name()); Say s = says.get(k); int m = p.me() ? mood() : ModConfig.isOn("moodsign") && em != null && em.matches("emote-mood[1-8]") ? em.charAt(10) - '0' : 0; if (s == null && m == 0) continue;
			double[] a = W.where(p.name()); if (a == null) continue; double y = a[1] + ("emote-lie".equals(em) ? 0.9 : "emote-sit".equals(em) ? 1.75 : 2.35);
			if (s != null && n < s.end) bubble(c, s.l, a[0], y, a[2], Math.min(1f, Math.min((n - s.t) / 150f, (s.end - n) / 400f)), w, h); else { if (s != null) says.remove(k); if (m > 0 && !N.hudHidden()) sign(c, m, a[0], y, a[2], w, h); }
		}
		for (Bye b : byes) { float t = (n - b.t) / 4500f, a = Math.min(1f, Math.min(t * 8, (1 - t) * 4)); if (a <= 0) continue; int[] q = More.screen(b.x, b.y + 1.5 + t * 0.7, b.z, w, h); if (q == null) continue; int off = (int) (Math.sin(n / 110.0) * 3); if (!Ui.sprite(c, "emote-wave", q[0] - 11 + off, q[1] - 26, 22)) Ui.ctr(c, "\u2601", q[0] + off, q[1] - 14, -1); More.tag(c, b.n + " " + Lang.t("waves goodbye"), q[0], q[1] + 6, 0, a); }
		if (card != null && n < cardT) { float a = Math.min(1f, Math.min((cardT - n) / 300f, (n - cardLast) / 200f)); String t = "[" + key("emotenow") + "] " + Emotes.label(cardEmote); int bw = Math.max(Ui.w(card), Ui.w(t)) + 46, x = w / 2 - bw / 2, y = h / 2 + 22, al = Math.max(8, (int) (a * 255)) << 24; Sky.round(c, x, y, bw, 32, 11, Sky.alpha(0x0B1836, 0.88f * a)); Ui.sprite(c, cardEmote, x + 7, y + 4, 24); Ui.txt(c, card, x + 37, y + 7, al | 0xFFFFFF); Ui.txt(c, t, x + 37, y + 18, al | 0x9FD3FF); }
	}

	public static void tick() {
		tick++; if (!V.inWorld()) { near.clear(); byes.clear(); says.clear(); ledge.clear(); still = 0; card = null; return; }
		double d = Math.hypot(V.x() - lx, V.z() - lz); lx = V.x(); lz = V.z(); still = d > 0.02 || U.attacking() || U.using() || !U.ground() ? 0 : still + 1; fish = W.fishing() ? fish + 1 : 0; if (U.using() && U.held(W.hand()) >= 0) build = 240; else if (build > 0) build--;
		if (tick % 2 == 0) Safe.run(Poses::season); if (tick % 5 == 0) Safe.run(Poses::leave); if (tick % 10 == 0) Safe.run(Poses::group);
		if (!V.noScreen()) return; if (nowKey != null && nowKey.getAsBoolean() && card != null && now() < cardT) { cardT = 0; if (cardStart > 0) Emotes.join(cardEmote, cardStart); else Emotes.play(cardEmote); }
		if (sitKey != null && sitKey.getAsBoolean()) Emotes.play("emote-sit"); if (lieKey != null && lieKey.getAsBoolean()) Emotes.play("emote-lie");
		for (int i = 0; i < 4; i++) if (keys[i] != null && keys[i].getAsBoolean()) { String e = Store.str(fav(), "k" + i); if (Emotes.owned().contains(e)) Emotes.play(e); else V.msg("Choose an emote for this key first: Helper (M), Emote keys", true); }
	}
	public static void init() {
		for (int i = 0; i < 4; i++) keys[i] = W.key("emotefav" + (i + 1), -1); nowKey = W.key("emotenow", 79); sitKey = W.key("sit", -1); lieKey = W.key("lie", -1);
		Helper.add("Emotes", "oak_button", "Emote keys", "Your favourite emotes without the wheel", up -> new Panel("Emote keys", up, (p, l) -> { List<String> o = Emotes.owned();
			for (int i = 0; i < 4; i++) { int k = i; String e = Store.str(fav(), "k" + i), b = key("emotefav" + (i + 1)); l.add(Panel.row(Lang.t("Favourite") + " " + (i + 1) + ": " + Lang.t(e.isEmpty() ? "None" : Emotes.label(e)), b.isEmpty() ? Lang.t("No key yet. Set it with \"Choose keys\".") : Lang.t("Key") + ": " + b).btn("Next emote", () -> { fav().addProperty("k" + k, o.get((o.indexOf(e) + 1) % o.size())); Store.touch(); })); }
			l.add(Panel.head("More keys")); for (String[] z : new String[][] {{"sit", "Sit down"}, {"lie", "Lie down"}, {"emotenow", "Emote for the moment"}}) { String b = key(z[0]); l.add(Panel.row(z[1], b.isEmpty() ? Lang.t("No key yet. Set it with \"Choose keys\".") : Lang.t("Key") + ": " + b)); } }).top("Choose keys", N::controls));
		Helper.add("Emotes", "name_tag", "Mood symbol", "A small symbol above your head", up -> new Panel("Mood symbol", up, (p, l) -> { if (!ModConfig.isOn("moodsign")) { l.add(Panel.row("This is switched off.", "Switch it on in the mod menu (H).")); return; } for (int i = 0; i < MOODS.length; i++) { int k = i; Panel.Row r = Panel.row(MOODS[i][0].isEmpty() ? Lang.t(MOODS[i][1]) : MOODS[i][0] + "  " + Lang.t(MOODS[i][1]), mood() == i ? "Chosen" : ""); if (mood() != i) r.btn("Choose", () -> mood(k)); l.add(r); } }));
		Helper.add("Emotes", "oak_stairs", "Poses", "Sit, lie down, piggyback and hold hands", up -> new Panel("Poses", up, (p, l) -> { for (String[] z : new String[][] {{"emote-sit", "Sit down", "On stairs, meadows and walls"}, {"emote-lie", "Lie down", "Look at the sky"}, {"emote-hand", "Hold hands", "Both choose this and stand close together"}, {"emote-carry", "Carry a friend", "Your friend chooses \"Piggyback\""}, {"emote-piggy", "Piggyback", "Your friend chooses \"Carry a friend\". Keep walking behind them."}}) l.add(Panel.row(z[1], z[2]).btn(z[0].equals(Emotes.now(null)) ? "Stop" : "Start", () -> { V.open(null); Emotes.play(z[0]); })); }));
	}
}
