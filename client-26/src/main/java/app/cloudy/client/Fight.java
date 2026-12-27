package app.cloudy.client;

import app.cloudy.client.compat.GuiGraphics;

import java.util.*;

/** Schadenszahlen und Treffer-Zeichen. Nur deine eigenen Treffer. */
public final class Fight {
	private Fight() {}
	private static final class Num { double x, y, z; float v; long t; }
	private static final Map<Integer, double[]> watch = new HashMap<>(); private static final List<Num> nums = new ArrayList<>(); private static long mark; private static boolean big;
	public static void clear() { watch.clear(); nums.clear(); }
	public static void hit(int id) { Combat.hit(id); double[] m = W.mob(id); if (m == null || m[0] <= 0) return; watch.put(id, new double[] {m[0], System.currentTimeMillis(), m[1], m[2], m[3]}); mark = System.currentTimeMillis(); big = false; if (ModConfig.isOn("hitfx")) W.sound("minecraft:entity.arrow.hit_player", 0.22f, 1.35f); }
	public static void tick() {
		long now = System.currentTimeMillis(); nums.removeIf(n -> now - n.t > 1000);
		for (var it = watch.entrySet().iterator(); it.hasNext(); ) {
			var e = it.next(); double[] w = e.getValue(), m = W.mob(e.getKey()); double hp = m == null ? 0 : m[0]; if (m != null) { w[2] = m[1]; w[3] = m[2]; w[4] = m[3]; }
			if (hp < w[0] - 0.05) { Num n = new Num(); n.x = w[2] + (Math.random() - 0.5) * 0.7; n.y = w[3] + 0.15; n.z = w[4] + (Math.random() - 0.5) * 0.7; n.v = (float) (w[0] - hp); n.t = now; if (ModConfig.isOn("dmgnumbers") && nums.size() < 40) nums.add(n); if (hp <= 0) { big = true; mark = now; } it.remove(); }
			else if (now - w[1] > 900 || m == null) it.remove();
		}
	}
	public static void hud(GuiGraphics c, int w, int h) {
		long now = System.currentTimeMillis();
		for (Num n : nums) { float t = (now - n.t) / 1000f; if (t > 1) continue; int[] p = More.screen(n.x, n.y + t * 0.7, n.z, w, h); if (p == null) continue; int a = (int) (255 * Math.min(1f, (1f - t) * 2.5f)); if (a < 8) continue; String s = n.v >= 10 || Math.abs(n.v - Math.round(n.v)) < 0.05f ? String.valueOf(Math.round(n.v)) : String.format("%.1f", n.v); float k = n.v >= 8 ? 1.5f : 1.15f; k *= 1f + 0.5f * Math.max(0f, 1f - t * 7f); var ms = c.pose(); ms.pushPose(); ms.translate(p[0], p[1], 0); ms.scale(k, k, 1f); Ui.ctr(c, s, 0, -4, a << 24 | (n.v >= 8 ? 0xFFB46B : 0xFFFFFF)); ms.popPose(); }
		if (ModConfig.isOn("hitfx") && now - mark < 260) { float t = (now - mark) / 260f; int a = (int) (240 * (1 - t)), g = 4 + (int) (t * 3), col = a << 24 | (big ? 0xFF7A7A : 0xFFFFFF); if (a > 8) for (int i = 0; i < 4; i++) { int d = g + i, x = w / 2, y = h / 2; c.fill(x - d - 1, y - d - 1, x - d, y - d, col); c.fill(x + d, y - d - 1, x + d + 1, y - d, col); c.fill(x - d - 1, y + d, x - d, y + d + 1, col); c.fill(x + d, y + d, x + d + 1, y + d + 1, col); } }
	}
}
