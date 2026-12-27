package app.cloudy.client;

import app.cloudy.client.compat.MultiBufferSource;
import app.cloudy.client.compat.RenderType;
import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.blaze3d.vertex.PoseStack;
import app.cloudy.client.compat.WorldRenderContext;
import net.minecraft.client.Minecraft;
import app.cloudy.client.compat.DynamicTexture;
import net.minecraft.resources.Identifier;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4f;
import org.joml.Vector3f;

import java.util.Arrays;

/**
 * Volumetrische Wolken (Mod "clouds3d"): weiche, aufgetuermte Wolken aus vielen Licht-Wolkenbaellen statt der flachen Minecraft-Bloecke.
 * Jede Wolke = 8–16 Baelle (Billboards) mit weicher Rauschtextur, oben hell (Sonne), unten dunkler (Eigenschatten), Farbe nach Tageszeit,
 * langsam im Wind treibend, zum Rand hin ausgeblendet. Die normalen Wolken werden solange ausgeschaltet (GameOptionsCloudsMixin).
 */
public final class CloudyClouds {
	private CloudyClouds() {}

	private static Identifier tex;
	private static boolean failed;
	private static float[] buf = new float[0]; // je Ball: x, y, z, r, dist2, shade, seed
	private static long[] keys = new long[0];
	private static float[] pw = new float[0]; // zwischengespeicherte Baelle (Welt, ohne Wind): x, y, z, r, shade, wolkeX, wolkeZ
	private static int pn; private static String cacheKey = "";
	private static final boolean MAC = System.getProperty("os.name", "").toLowerCase().contains("mac");

	private static void build(long cx0, long cz0, int cell, int rc, float cover, float SZ, float LEN, float H, float R) {
		int n = 0;
		for (long gx = cx0 - rc; gx <= cx0 + rc; gx++) for (long gz = cz0 - rc; gz <= cz0 + rc; gz++) {
			if (hash(gx, gz, 1) > cover) continue;
			float s = (16f + hash(gx, gz, 2) * 30f) * SZ;
			double ccx = gx * cell + hash(gx, gz, 3) * cell, ccz = gz * cell + hash(gx, gz, 4) * cell, ccy = H + hash(gx, gz, 5) * 14f;
			int puffs = Math.min(48, (int) ((8 + (int) (hash(gx, gz, 6) * 9)) * Math.max(1f, LEN)));
			for (int i = 0; i < puffs; i++) {
				float px = (hash(gx, gz, 10 + i) * 2f - 1f) * s * LEN, pz = (hash(gx, gz, 40 + i) * 2f - 1f) * s * 0.75f;
				float qx = px / LEN, edge = 1f - Math.min(1f, (float) Math.sqrt(qx * qx + pz * pz) / (s * 1.1f));
				float py = hash(gx, gz, 70 + i) * s * 0.55f * (0.35f + edge); // in der Mitte hoeher aufgetuermt
				float pr = s * (0.32f + 0.38f * hash(gx, gz, 100 + i)) * (0.6f + 0.4f * edge);
				if (n * 7 + 7 > pw.length) pw = Arrays.copyOf(pw, Math.max(7 * 1024, pw.length * 2));
				int o = n * 7;
				pw[o] = (float) (ccx + px); pw[o + 1] = (float) (ccy + py); pw[o + 2] = (float) (ccz + pz); pw[o + 3] = pr;
				pw[o + 4] = Math.max(0f, Math.min(1f, py / (s * 0.55f))); // weiter oben = heller
				pw[o + 5] = (float) ccx; pw[o + 6] = (float) ccz;
				n++;
			}
		}
		pn = n;
	}

	public static boolean active() {
		Minecraft mc = Minecraft.getInstance();
		return ModConfig.isOn("clouds3d") && !failed && mc.level != null && mc.level.dimension() == Level.OVERWORLD;
	}

	private static float hash(long x, long z, int salt) {
		long h = x * 0x9E3779B97F4A7C15L ^ z * 0xC2B2AE3D27D4EB4FL ^ salt * 0x165667B19E3779F9L;
		h ^= h >>> 31; h *= 0x7FB5D329728EA185L; h ^= h >>> 27; h *= 0x81DADEF4BC2DD44DL; h ^= h >>> 33;
		return (h & 0xFFFFFF) / (float) 0xFFFFFF;
	}

	/** Weiche Wolkenball-Textur: runder Verlauf mit etwas Rauschen am Rand (wird einmal erzeugt). */
	private static boolean texture() {
		if (tex != null) return true;
		if (failed) return false;
		try {
			int n = 128;
			NativeImage img = new NativeImage(NativeImage.Format.RGBA, n, n, false);
			for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) {
				float dx = (x + 0.5f) / n * 2f - 1f, dy = (y + 0.5f) / n * 2f - 1f, r = (float) Math.sqrt(dx * dx + dy * dy);
				float noise = 0f, amp = 0.5f, f = 3f;
				for (int o = 0; o < 4; o++) { noise += amp * (hash((long) (x * f / n * 8), (long) (y * f / n * 8), o) - 0.5f); amp *= 0.5f; f *= 2f; }
				float a = 1f - smooth(0.25f, 1f, r + noise * 0.35f);
				int al = Math.max(0, Math.min(255, (int) (a * 235)));
				img.setPixel(x, y, al << 24 | 0xFFFFFF);
			}
			DynamicTexture t = new DynamicTexture(img);
			tex = Identifier.fromNamespaceAndPath("cloudy-client", "clouds/puff");
			t.setFilter(true, false);
			DynamicTexture.register(tex, t);
			return true;
		} catch (Throwable e) { failed = true; CloudyClient.LOG.warn("Wolken-Textur nicht erzeugt", e); return false; }
	}

	private static float smooth(float a, float b, float x) { float t = Math.max(0f, Math.min(1f, (x - a) / (b - a))); return t * t * (3f - 2f * t); }

	/** Hoehe und Farbe der Minecraft-Wolken (setzt WorldColors in jedem Bild). */
	static float cloudY; static int cloudCol = 0xFFFFFF;
	public static void render(WorldRenderContext ctx) {
		if (!active() || !texture() || ctx.camera() == null) return;
		Minecraft mc = Minecraft.getInstance();
		Matrix4f m = ctx.matrixStack().last().pose();
		Vec3 cam = ctx.camera().position();
		float H = 192f;
		if (cloudY > 0f) H = cloudY;
		H += 8f;
		double t = (mc.level.getGameTime() + ctx.tickCounter().getGameTimeDeltaPartialTick(false)) / 20.0;
		double wind = t * 1.3; // Bloecke pro Sekunde nach Osten
		float R = Math.min(MAC ? 480f : 720f, Math.max(320f, mc.options.getEffectiveRenderDistance() * 16f * 1.7f));
		float SZ = ModConfig.cloudsSize / 100f, LEN = ModConfig.cloudsLength / 100f; // Groesse und Laenge (in Windrichtung gestreckt)
		int cell = Math.max(48, Math.round(72 * Math.max(SZ, SZ * (0.5f + 0.5f * LEN)))), rc = (int) Math.ceil(R / cell) + 1;
		long cx0 = (long) Math.floor((cam.x - wind) / cell), cz0 = (long) Math.floor(cam.z / cell);
		float cover = ModConfig.cloudsAmount / 100f;
		// Baelle nur neu berechnen, wenn sich das Raster/die Einstellungen aendern (vorher: jedes Bild tausende Hash-Rechnungen + Objekte)
		String key = cx0 + "," + cz0 + "," + cell + "," + rc + "," + cover + "," + SZ + "," + LEN + "," + H;
		if (!key.equals(cacheKey)) { build(cx0, cz0, cell, rc, cover, SZ, LEN, H, R); cacheKey = key; }
		int n0 = pn, cnt = 0;
		if (n0 == 0) return;
		if (buf.length < n0 * 7) buf = new float[n0 * 7];
		if (keys.length < n0) keys = new long[n0];
		for (int i = 0; i < n0; i++) {
			int q = i * 7;
			double ddx = pw[q + 5] + wind - cam.x, ddz = pw[q + 6] - cam.z; float cd = (float) Math.sqrt(ddx * ddx + ddz * ddz);
			if (cd > R + pw[q + 3] * 2f) continue;
			double x = pw[q] + wind - cam.x, y = pw[q + 1] - cam.y, z = pw[q + 2] - cam.z;
			int o = cnt * 7; float d2 = (float) (x * x + y * y + z * z);
			buf[o] = (float) x; buf[o + 1] = (float) y; buf[o + 2] = (float) z; buf[o + 3] = pw[q + 3]; buf[o + 4] = d2; buf[o + 5] = pw[q + 4]; buf[o + 6] = cd;
			keys[cnt] = ((long) Float.floatToIntBits(d2) << 32) | cnt; cnt++; // positive floats sortieren als Bits richtig
		}
		if (cnt == 0) return;
		Arrays.sort(keys, 0, cnt); // nah -> fern, ohne Objekte
		int draw = Math.min(cnt, MAC ? 1800 : 3600); // ganz ferne Baelle weglassen, wenn es sehr viele sind (Fuellrate)
		final float[] b = buf;
		// Kamera-Achsen fuer Billboards
		Vector3f right = new Vector3f(1, 0, 0), up = new Vector3f(0, 1, 0);
		try { ctx.camera().rotation().transform(right); ctx.camera().rotation().transform(up); } catch (Throwable ignored) {}
		// Farben: Tageszeit (Abendrot faerbt mit), Unterseite dunkler
		int cc;
		cc = cloudCol;
		if (SkyBox.active()) cc = Ui.mix(0xFF000000 | cc, 0xFF000000 | SkyBox.horizon, 0.35f) & 0xFFFFFF;
		float tr = ((cc >> 16) & 255) / 255f, tg = ((cc >> 8) & 255) / 255f, tb = (cc & 255) / 255f;
		MultiBufferSource out = new MultiBufferSource(ctx.out());
		{
			var bb = out.getBuffer(RenderType.puff(tex));
			for (int k = draw - 1; k >= 0; k--) { // hinten zuerst
				int o = (int) (keys[k] & 0xFFFFFFFFL) * 7;
				float x = b[o], y = b[o + 1], z = b[o + 2], r = b[o + 3], sh = b[o + 5], dist = b[o + 6];
				float fade = Math.max(0f, Math.min(1f, (R - dist) / (R * 0.3f)));
				float near = Math.max(0f, Math.min(1f, ((float) Math.sqrt(b[o + 4]) - r * 0.6f) / (r * 0.8f))); // in der Wolke: durchsichtig statt Wand
				int a = (int) (215 * fade * near);
				if (a < 3) continue;
				float top = 0.88f + 0.12f * sh, bot = 0.60f + 0.18f * sh;
				int ct = col(tr * top, tg * top, tb * top, a), cbm = col(tr * bot * 0.95f, tg * bot * 0.97f, tb * bot * 1.05f, a);
				float rx = right.x * r, ry = right.y * r, rz = right.z * r, ux = up.x * r, uy = up.y * r, uz = up.z * r;
				bb.addVertex(m, x - rx - ux, y - ry - uy, z - rz - uz).setUv(0, 1).setColor(cbm);
				bb.addVertex(m, x + rx - ux, y + ry - uy, z + rz - uz).setUv(1, 1).setColor(cbm);
				bb.addVertex(m, x + rx + ux, y + ry + uy, z + rz + uz).setUv(1, 0).setColor(ct);
				bb.addVertex(m, x - rx + ux, y - ry + uy, z - rz + uz).setUv(0, 0).setColor(ct);
			}
			out.endBatch();
		}
	}

	private static int col(float r, float g, float b, int a) {
		return a << 24 | Math.min(255, (int) (r * 255)) << 16 | Math.min(255, (int) (g * 255)) << 8 | Math.min(255, (int) (b * 255));
	}
}
