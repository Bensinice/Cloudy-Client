package app.cloudy.client;

import app.cloudy.client.compat.GuiGraphics;

import java.util.Arrays;

/** FPS-Vergleich: 10 Sekunden messen, etwas umstellen, nochmal messen, Unterschied ansehen. */
public final class FpsTest {
	private FpsTest() {}
	private static final long LEAD = 2000, LEN = 10000, SHOW = 15000;
	private static final float[] ft = new float[60000]; private static int n; private static long start, last, done;
	private static int[] before, after; // {Durchschnitt, schwaechstes Prozent}

	public static String state() { return start != 0 ? "Running" : before == null || after != null ? "Start" : "Measure again"; }
	public static void begin() { if (!V.inWorld()) { return; } if (after != null) { before = after = null; } n = 0; last = 0; done = 0; start = System.currentTimeMillis(); V.open(null); }
	public static void reset() { before = after = null; start = done = 0; }

	private static int[] result() {
		if (n < 10) return new int[] {0, 0};
		float[] a = Arrays.copyOf(ft, n); Arrays.sort(a);
		double sum = 0, worst = 0; for (float f : a) sum += f;
		int k = Math.max(1, n / 100); for (int i = 0; i < k; i++) worst += a[n - 1 - i];
		return new int[] {(int) Math.round(1000 * n / sum), (int) Math.round(1000 * k / worst)};
	}

	/** Einmal pro Bild aus dem HUD. */
	public static void frame(GuiGraphics c, int w) {
		if (start == 0 && done == 0) return;
		long now = System.currentTimeMillis(), nano = System.nanoTime();
		if (start != 0) {
			if (!V.inWorld()) { start = 0; return; }
			long t = now - start;
			if (t >= LEAD && last != 0 && n < ft.length) ft[n++] = (nano - last) / 1e6f;
			last = nano;
			if (t >= LEAD + LEN) { int[] r = result(); if (before == null) before = r; else after = r; start = 0; done = now; }
			else {
				String s = Lang.t("FPS test") + "  " + (int) Math.ceil((LEAD + LEN - t) / 1000.0) + " s"; int bw = Ui.w(s) + 20;
				Sky.round(c, w / 2 - bw / 2, 40, bw, 18, 8, 0xCC0B1226); Ui.ctr(c, s, w / 2, 45, 0xFFFFFFFF); return;
			}
		}
		if (now - done > SHOW) { done = 0; return; }
		int pw = 190, x = w / 2 - pw / 2, y = 40, h = after == null ? 48 : 60;
		Sky.round(c, x, y, pw, h, 9, 0xDD0B1226);
		line(c, x, y + 8, pw, "Before", before);
		if (after == null) { Ui.ctr(c, "Now change something and measure again (H).", w / 2, y + 28, 0xFFB8C6E8); return; }
		line(c, x, y + 22, pw, "After", after);
		int d = before[0] == 0 ? 0 : Math.round((after[0] - before[0]) * 100f / before[0]);
		Ui.ctr(c, d == 0 ? Lang.t("About the same") : (d > 0 ? "+" : "") + d + " % FPS", w / 2, y + 42, d > 0 ? 0xFF7FE3A8 : d < 0 ? 0xFFFF9A9A : 0xFFFFFFFF);
	}
	private static void line(GuiGraphics c, int x, int y, int w, String n, int[] r) {
		Ui.txt(c, n, x + 12, y, 0xFFB8C6E8); String v = r[0] + " FPS  (min " + r[1] + ")"; Ui.txt(c, v, x + w - 12 - Ui.w(v), y, 0xFFFFFFFF);
	}
}
