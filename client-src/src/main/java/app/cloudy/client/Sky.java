package app.cloudy.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.render.RenderLayer;
import net.minecraft.text.Style;
import net.minecraft.text.Text;
import net.minecraft.util.Identifier;

/** Project Sky im Spiel: derselbe Himmel wie im Launcher (Farben, Sonne und Mond kommen von dort) und runde, helle Bedienelemente.
 *  Nur aktiv, wenn Project Sky im Launcher eingeschaltet ist, sonst bleibt alles wie bisher. */
public final class Sky {
	private Sky() {}

	public static boolean on = false;
	/** Farben der Tageszeit, 0xFFRRGGBB: Himmel oben/Mitte/Horizont, Akzent, Wolkenlicht, dunkles Glas, Zahl. */
	public static int top = 0xFF040A1A, mid = 0xFF0E2347, hor = 0xFF34638F, sun = 0xFFDBE8FF, lit = 0xFF8BADD9, deep = 0xFF091632, num = 0xFFE3EEFF;
	private static float stars = 1f, sx = 0.78f, sy = 0.2f, low = 0f, glow = 1f;
	private static boolean moon = true;

	private static final Identifier FAR = id("far"), MID = id("mid"), NEAR = id("near"), MOON = id("moon"), SUN = id("sun"), ROUND = id("round");
	private static final Style BIG = Style.EMPTY.withFont(Identifier.of("cloudy-client", "lf_unbounded"));
	private static float px = 0f, py = 0f; // weich nachlaufende Maus: die Wolkenlagen verschieben sich unterschiedlich stark
	private static long last = 0;

	private static Identifier id(String n) { return Identifier.of("cloudy-client", "textures/sky/" + n + ".png"); }

	/** Liest den Himmel aus der Launcher-Datei (Aufruf nur, wenn sie sich geaendert hat). */
	static void read(JsonObject o) {
		if (!o.has("sky2") || !o.get("sky2").isJsonObject()) { on = false; return; }
		try {
			JsonObject k = o.getAsJsonObject("sky2");
			JsonArray a = k.getAsJsonArray("c");
			top = hex(a, 0, top); mid = hex(a, 1, mid); hor = hex(a, 2, hor); sun = hex(a, 3, sun); lit = hex(a, 4, lit); deep = hex(a, 5, deep); num = hex(a, 6, num);
			stars = f(k, "stars", 0f); sx = f(k, "x", 0.78f); sy = f(k, "y", 0.2f); low = f(k, "low", 0f); glow = f(k, "b", 1f);
			moon = k.has("moon") && k.get("moon").getAsBoolean();
			on = k.has("on") && k.get("on").getAsBoolean();
		} catch (Exception e) { on = false; }
	}
	private static int hex(JsonArray a, int i, int def) { try { return 0xFF000000 | Integer.parseInt(a.get(i).getAsString().substring(1), 16); } catch (Exception e) { return def; } }
	private static float f(JsonObject o, String k, float def) { return o.has(k) ? o.get(k).getAsFloat() : def; }

	public static int alpha(int rgb, float a) { return Math.max(0, Math.min(255, (int) (a * 255))) << 24 | (rgb & 0xFFFFFF); }

	// ---------- Schrift ----------
	private static net.minecraft.client.font.TextRenderer tr() { return MinecraftClient.getInstance().textRenderer; }
	public static float bigW(String s, float k) { s = Lang.t(s); return tr().getWidth(Text.literal(s).setStyle(BIG)) * k; }
	/** Grosse Ueberschrift in der Schrift von Project Sky, linksbuendig, k = Groesse (1 = normale Texthoehe). */
	public static void big(DrawContext c, String s, float x, float y, float k, int col, boolean shadow) {
		s = Lang.t(s);
		var m = c.getMatrices(); m.push(); m.translate(x, y, 0); m.scale(k, k, 1f);
		c.drawText(tr(), Text.literal(s).setStyle(BIG), 0, 0, col, shadow); m.pop();
	}

	/** Versionsnummer aus einer glatten Ziffern-Textur (Zellen 256 px, Grundlinie bei 205, Versalhoehe 160). Andere Zeichen (Snapshots) kommen aus der Schrift. */
	private static final Identifier DIGITS = id("digits");
	private static final Identifier GRAIN = id("grain");
	private static int arc(float t) { t = Math.min(1f, t); float u = 1f - t; return Ui.mix(Ui.mix(top, mid, 2f * t * u / Math.max(0.0001f, 1f - t * t)), hor, t * t); }
	private static final String CHARS = "0123456789.";
	private static final int[] ADV = {194, 109, 175, 176, 181, 169, 180, 158, 187, 180, 63};
	private static boolean plain(String s) { for (int i = 0; i < s.length(); i++) if (CHARS.indexOf(s.charAt(i)) < 0) return false; return true; }
	/** Breite im Verhaeltnis zur Versalhoehe. */
	public static float numberW(String s) { if (!plain(s)) return bigW(s, 1f) / 6.6f; float w = 0; for (int i = 0; i < s.length(); i++) w += ADV[CHARS.indexOf(s.charAt(i))]; return w / 160f; }
	/** x = linker Rand, base = Unterkante, cap = Hoehe der Ziffern. */
	private static void number(DrawContext c, String s, float x, float base, float cap, int col) {
		if (!plain(s)) { big(c, s, x, base - cap - cap * 0.18f, cap / 6.6f, col, false); return; }
		float k = cap / 160f;
		var m = c.getMatrices(); m.push(); m.translate(x, base, 0); m.scale(k, k, 1f);
		int at = 0;
		for (int i = 0; i < s.length(); i++) { int d = CHARS.indexOf(s.charAt(i)); c.drawTexture(RenderLayer::getGuiTextured, DIGITS, at + ADV[d] / 2 - 128, -205, d % 6 * 256f, d / 6 * 256f, 256, 256, 1536, 512, col); at += ADV[d]; }
		m.pop();
	}

	// ---------- Himmel ----------
	/** Ganzer Hintergrund. number = grosse Zahl zwischen den Wolken (oder null). nx/nw = linker Rand und Breite der Zahl, ny = Unterkante. */
	public static void scene(DrawContext c, int w, int h, String number, int nx, int nw, int ny) {
		long now = System.currentTimeMillis();
		float dt = Math.min(0.1f, (now - last) / 1000f); last = now;
		var mc = MinecraftClient.getInstance();
		float tx = 0f, ty = 0f;
		try { tx = (float) (mc.mouse.getX() / Math.max(1, mc.getWindow().getWidth())) * 2 - 1; ty = (float) (mc.mouse.getY() / Math.max(1, mc.getWindow().getHeight())) * 2 - 1; } catch (Throwable ignored) {}
		px += (Math.max(-1, Math.min(1, tx)) - px) * Math.min(1f, dt * 2.4f); py += (Math.max(-1, Math.min(1, ty)) - py) * Math.min(1f, dt * 2.4f);

		int hz = h * 62 / 100;
		// Ein einziger weicher Verlauf (oben -> Mitte -> Horizont) ohne Knick, dazu ganz feines Korn gegen sichtbare Farbstufen
		for (int i = 0; i < 16; i++) c.fillGradient(0, hz * i / 16, w, hz * (i + 1) / 16, arc(i / 16f), arc((i + 1) / 16f));
		c.fill(0, hz, w, h, hor);
		for (int gy = 0; gy < h; gy += 128) for (int gx = 0; gx < w; gx += 128) tex(c, GRAIN, gx, gy, 128, 128, 0xFFFFFFFF);
		if (stars > 0.02f) for (int i = 0; i < 70; i++) {
			int x = (int) ((i * 7919L + 13) % Math.max(1, w)), y = (int) ((i * 104729L + 7) % Math.max(1, hz * 7 / 10));
			float a = stars * (0.25f + 0.55f * (0.5f + 0.5f * (float) Math.sin(now / 900.0 + i * 1.7))) * (1f - (float) y / hz);
			c.fill(x, y, x + 1, y + 1, alpha(0xFFFFFF, a));
		}
		if (glow > 0.02f) {
			int d = Math.round(h * (moon ? 0.27f : 0.56f)), ox = Math.round(w * sx + px * 3), oy = Math.round(h * sy + py * 2);
			tex(c, moon ? MOON : SUN, ox - d / 2, oy - d / 2, d, d, alpha(moon ? 0xFFFFFF : Ui.mix(sun, 0xFFFFA860, low * 0.75f), glow));
		}
		double t = now / 1000.0;
		int far = Ui.mix(lit, hor, 0.42f), md = Ui.mix(lit, hor, 0.16f);
		cloud(c, FAR, w, h, h * 52 / 100, Math.round(h * 0.32f + py * 2), t * 1.6 + px * 5, 1536f / 320f, alpha(far, 0.92f));
		cloud(c, MID, w, h, h * 58 / 100, Math.round(h * 0.43f + py * 4), t * 2.6 + 340 + px * 10, 1536f / 384f, alpha(md, 1f));
		if (number != null) {
			number(c, number, nx, ny, nw / Math.max(1f, numberW(number)), num);
		}
		cloud(c, NEAR, w, h, h * 57 / 100, Math.round(h * (number != null ? 0.47f : 0.50f) + py * 7), t * 4.2 + 120 + px * 18, 1024f / 320f, alpha(lit, 0.95f));
		c.fillGradient(0, h * 80 / 100, w, h, alpha(deep, 0f), alpha(deep, 0.55f));
	}
	/** Hintergrund fuer Untermenues: derselbe Himmel, abgedunkelt, damit Listen gut lesbar bleiben. */
	public static void backdrop(DrawContext c, int w, int h) { scene(c, w, h, null, 0, 0, 0); c.fill(0, 0, w, h, alpha(deep, 0.58f)); }

	/** Wolkenlage: laeuft endlos nach links, darunter gefuellt bis zum Rand. */
	private static void cloud(DrawContext c, Identifier t, int w, int h, int ch, int y, double off, float ratio, int col) {
		int cw = Math.max(1, Math.round(ch * ratio)), x = -(int) (((off % cw) + cw) % cw);
		float frac = (float) (((off % cw) + cw) % cw) + x; // Bruchteil fuer ruckelfreies Gleiten
		var m = c.getMatrices(); m.push(); m.translate(-frac, 0f, 0f);
		for (int i = x; i < w + 1; i += cw) tex(c, t, i, y, cw, ch, col);
		m.pop();
		int b = y + ch; if (b < h) c.fill(0, b, w, h, col & 0xFF000000 | (col >> 16 & 255) * 110 / 255 << 16 | (col >> 8 & 255) * 129 / 255 << 8 | (col & 255) * 172 / 255); // derselbe Schattenton wie der untere Rand der Textur
	}
	private static void tex(DrawContext c, Identifier t, int x, int y, int w, int h, int col) { c.drawTexture(RenderLayer::getGuiTextured, t, x, y, 0f, 0f, w, h, w, h, col); }

	// ---------- Bedienelemente ----------
	/** Rechteck mit runden Ecken (Radius r) in einer Farbe: vier Viertel einer Scheibe plus drei Flaechen. */
	public static void round(DrawContext c, int x, int y, int w, int h, int r, int col) {
		if (w <= 0 || h <= 0 || (col >>> 24) == 0) return;
		r = Math.max(0, Math.min(r, Math.min(w, h) / 2));
		if (r == 0) { c.fill(x, y, x + w, y + h, col); return; }
		c.fill(x + r, y, x + w - r, y + h, col); c.fill(x, y + r, x + r, y + h - r, col); c.fill(x + w - r, y + r, x + w, y + h - r, col);
		corner(c, x, y, r, 0, 0, col); corner(c, x + w - r, y, r, r, 0, col); corner(c, x, y + h - r, r, 0, r, col); corner(c, x + w - r, y + h - r, r, r, r, col);
	}
	private static void corner(DrawContext c, int x, int y, int r, int u, int v, int col) { c.drawTexture(RenderLayer::getGuiTextured, ROUND, x, y, u, v, r, r, 2 * r, 2 * r, col); }

	/** Getoentes Glas mit feiner heller Kante. */
	public static void pane(DrawContext c, int x, int y, int w, int h) { int r = Math.min(9, h / 3); round(c, x, y, w, h, r, alpha(0xFFFFFF, 0.13f)); round(c, x + 1, y + 1, w - 2, h - 2, r - 1, alpha(deep, 0.80f)); }

	/** Project Sky an und Cloudy-Menues eingeschaltet? (Suchfelder, Item-Infos) */
	public static boolean look() { return on && ModConfig.menu; }
	public static void field(DrawContext c, int x, int y, int w, int h, boolean focus) { int r = Math.min(8, h / 2); round(c, x, y, w, h, r, focus ? sun : alpha(0xFFFFFF, 0.22f)); round(c, x + 1, y + 1, w - 2, h - 2, r - 1, Ui.mix(deep, 0xFF000000, 0.15f)); }
	public static void tip(DrawContext c, int x, int y, int w, int h) { int r = Math.min(7, h / 2); round(c, x, y, w, h, r, alpha(sun, 0.42f)); round(c, x + 1, y + 1, w - 2, h - 2, r - 1, alpha(deep, 0.95f)); }

	/** Knopf: hell gefuellt als Hauptaktion oder unter der Maus, sonst dunkles Glas. */
	public static void button(DrawContext c, int x, int y, int w, int h, boolean hv, boolean primary, boolean active) {
		int r = Math.min(h / 2, 8);
		if (primary) { if (hv) round(c, x - 2, y - 2, w + 4, h + 4, r + 2, alpha(sun, 0.30f)); round(c, x, y, w, h, r, hv ? 0xFFFFFFFF : sun); return; }
		if (hv) { round(c, x, y, w, h, r, sun); return; }
		round(c, x, y, w, h, r, alpha(0xFFFFFF, active ? 0.17f : 0.07f)); round(c, x + 1, y + 1, w - 2, h - 2, r - 1, alpha(deep, active ? 0.74f : 0.45f));
	}
	public static int buttonInk(boolean hv, boolean primary, boolean active) { return !active ? alpha(0xFFFFFF, 0.42f) : hv || primary ? deep : 0xFFFFFFFF; }

	/** Beschriftung ohne Schatten auf hellen Knoepfen, sonst mit. */
	/** Beschriftung, die Minecraft schon uebersetzt hat. */
	public static void raw(DrawContext c, Text t, int cx, int y, int col, boolean shadow) { Text q = t.copy().setStyle(Ui.UIFONT.withParent(t.getStyle())); c.drawText(tr(), q, cx - tr().getWidth(q) / 2, y, col, shadow); }
	public static void label(DrawContext c, Text t, int cx, int y, int col, boolean shadow) { String s0 = t.getString(), s1 = Lang.t(s0); if (s0 != s1) t = Text.literal(s1); Text q = t.copy().setStyle(Ui.UIFONT.withParent(t.getStyle())); c.drawText(tr(), q, cx - tr().getWidth(q) / 2, y, col, shadow); }
}
