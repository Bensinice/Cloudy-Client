package app.cloudy.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import app.cloudy.client.compat.GuiGraphics;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

/** Fotos: Ort zu jedem Bild merken, goldene Stunde, Stativ, Selbstausloeser, Kamerafahrt, beste Momente fuer den Clip-Rekorder. */
public final class Shots {
	private Shots() {}
	private static int tick; private static long now() { return System.currentTimeMillis(); }

	public static void init() {
		Helper.add("Photos", "spyglass", "Tripod", "Put the camera down and walk into the picture", up -> new Panel("Tripod", up, (p, l) -> { if (mode == 1) l.add(Panel.row("The camera stands still.", "You can walk around as usual.").btn("Pick up", Shots::stop)); else l.add(Panel.row("Put it down here", "The camera stays where your eyes are now.").btn("Put down", () -> { place(); V.open(null); })); for (int s : new int[] {3, 5, 10}) l.add(Panel.row(Lang.t("Self timer") + ": " + s + " s", mode == 1 ? "Then Cloudy takes the picture" : "Works without a tripod too").btn("Start", () -> { timer(s); V.open(null); })); }));
		Helper.add("Photos", "ender_eye", "Camera flight", "Set points and the camera flies along them", up -> new Panel("Camera flight", up, (p, l) -> { l.add(Panel.row("Add a point", "Where you stand and look right now").btn("Add", () -> pts.add(new double[] {V.x(), V.y() + 1.62, V.z(), V.yaw(), U.pitch()}))); l.add(Panel.row(Lang.t("Time per section") + ": " + sec + " s", "").btn("+", () -> sec = sec >= 10 ? 1 : sec + 1)); if (pts.size() > 1) l.add(Panel.row("Start the flight", "The display is hidden while it flies").btn("Start", () -> { V.open(null); fly(); })); for (int i = 0; i < pts.size(); i++) { int n = i; double[] a = pts.get(i); l.add(Panel.row(Lang.t("Point") + " " + (i + 1), Math.round(a[0]) + " / " + Math.round(a[1]) + " / " + Math.round(a[2])).btn("Remove", () -> pts.remove(n))); } }));
	}

	public static void tick() {
		tick++; if (!V.inWorld()) { if (mode != 0) { mode = 0; restore(); } pts.clear(); at = 0; return; }
		if (tick % 40 == 0) Safe.run(Shots::info); if (tick % 100 == 0) Safe.run(Shots::gold); Safe.run(Shots::close); if (mode == 1 && V.dead()) stop();
		if (at > 0 && now() >= at) { at = 0; hud = N.hudHidden(); N.hideHud(true); snap = tick + 3; } if (snap > 0 && tick >= snap) { snap = 0; N.shot(s -> { N.hideHud(hud); V.msg("Picture saved.", true); }); W.sound("minecraft:block.wooden_button.click_on", 0.6f, 1.6f); }
		else if (at > 0 && (at - now()) / 1000 != lastS) { lastS = (at - now()) / 1000; W.sound("minecraft:block.note_block.hat", 0.6f, lastS == 0 ? 1.6f : 1.1f); }
	}

	// ---------- 396, 400 Ort zum Bild ----------
	private static long dirT; private static Set<String> seen;
	private static void info() {
		if (!ModConfig.isOn("photoinfo")) return; Path d = N.shots(); long m; try { m = Files.getLastModifiedTime(d).toMillis(); } catch (Exception e) { seen = new HashSet<>(); return; } if (m == dirT) return; dirT = m;
		Set<String> f = new HashSet<>(); try (var s = Files.list(d)) { s.forEach(p -> { String n = p.getFileName().toString(); if (n.endsWith(".png")) f.add(n); }); } catch (Exception e) { return; } if (seen == null) { seen = f; return; } JsonObject o = null;
		for (String n : f) if (!seen.contains(n)) { if (o == null) o = Store.read("cloudy-fotos.json"); JsonObject x = new JsonObject(); String w = V.world(); x.addProperty("w", w.startsWith("w:") ? w.substring(2) : w); x.addProperty("b", N.text("biome.minecraft." + W.biome())); JsonArray a = new JsonArray(); for (W.Who p : W.players()) if (!p.me() && Combat.friend(p.name()) && More.dist(p.x(), p.y(), p.z()) < 40) a.add(p.name()); x.add("p", a); o.add(n, x); } seen = f; if (o == null) return;
		List<String> k = new ArrayList<>(o.keySet()); for (int i = 0; i < k.size() - 2000; i++) o.remove(k.get(i)); Store.write("cloudy-fotos.json", o);
	}

	// ---------- 402 goldene Stunde ----------
	private static long goldD = -1;
	private static void gold() { if (!ModConfig.isOn("goldhour") || !V.dim().equals("overworld") || N.rain() > 0.1f || !U.sky()) return; long t = U.time() % 24000, k = U.time() / 12000; if ((t > 11400 && t < 12400 || t > 23000 && t < 23800) && k != goldD) { goldD = k; V.msg("Golden hour: the light is great for a picture right now.", true); W.sound("minecraft:block.amethyst_block.chime", 0.5f, 1.3f); } }

	// ---------- 404 bis 406 Stativ, Ausloeser, Kamerafahrt ----------
	private static int mode, sec = 3, snap; private static boolean hud; private static long at, lastS, flyT; private static double[] cam; private static final List<double[]> pts = new ArrayList<>();
	private static void place() { FreeCam.fix(true); cam = new double[] {V.x(), V.y() + 1.62, V.z(), V.yaw(), U.pitch()}; FreeCam.pose(cam[0], cam[1], cam[2], (float) cam[3], (float) cam[4]); mode = 1; V.msg("The camera stands. Open the helper (M) to pick it up.", true); }
	private static void timer(int s) { at = now() + s * 1000L; lastS = -1; }
	private static void fly() { hud = N.hudHidden(); N.hideHud(true); FreeCam.fix(true); mode = 2; flyT = now(); frame(); }
	private static void restore() { N.hideHud(hud); }
	static void stop() { if (mode == 2) restore(); mode = 0; FreeCam.fix(false); }
	private static double spl(double a, double b, double c, double d, double t) { return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); }
	/** Vor jedem Bild: Ort der festen Kamera. */
	static void frame() {
		if (mode == 0) { FreeCam.fix(false); return; } if (mode == 1) { FreeCam.pose(cam[0], cam[1], cam[2], (float) cam[3], (float) cam[4]); return; }
		double t = (now() - flyT) / (sec * 1000.0); int n = pts.size(); if (n < 2 || t >= n - 1) { stop(); return; } int i = (int) t; double u = t - i; double[] a = pts.get(Math.max(0, i - 1)), b = pts.get(i), c = pts.get(i + 1), d = pts.get(Math.min(n - 1, i + 2)); double[] o = new double[5]; for (int k = 0; k < 5; k++) { double A = a[k], B = b[k], C = c[k], D = d[k]; if (k == 3) { A = near(A, B); C = near(C, B); D = near(D, C); } o[k] = spl(A, B, C, D, u); } FreeCam.pose(o[0], o[1], o[2], (float) o[3], (float) Math.max(-90, Math.min(90, o[4])));
	}
	private static double near(double a, double b) { while (a - b > 180) a -= 360; while (a - b < -180) a += 360; return a; }

	// ---------- 417 bester Moment: knapp ueberlebt oder gewonnen ----------
	private static long low, momT;
	private static void close() { float h = W.hp(); if (h > 0 && h <= 4f) low = now(); if (low > 0 && now() - low < 15000 && h >= U.maxHp() * 0.6f) { low = 0; moment("close"); } if (h <= 0) low = 0; }
	public static void moment(String why) { Poses.moment(why); if (!ModConfig.isOn("bestmoment") || now() - momT < 20000) return; momT = now(); JsonObject o = new JsonObject(); o.addProperty("t", now()); o.addProperty("why", why); Store.write("cloudy-moment.json", o); }

	public static void hud(GuiGraphics c, int w, int h) {
		if (at > 0) { long s = Math.max(1, (at - now() + 999) / 1000); float f = 1f - (at - now()) % 1000 / 1000f; String t = String.valueOf(s); Sky.big(c, t, (w - Sky.bigW(t, 5f)) / 2f, h / 2f - 60, 5f, Sky.alpha(0xFFFFFF, 1f - f * 0.6f), true); }
		if (Combat.rec) { int a = (int) (150 + 90 * Math.sin(now() / 420.0)); Sky.round(c, w - 14, 6, 8, 8, 4, a << 24 | 0xF0455A); }
	}
}
