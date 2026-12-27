package app.cloudy.client;

import net.minecraft.client.gui.DrawContext;
import org.joml.Quaternionf;

/** Kleine Karte der Oberflaeche um dich herum (Norden oben). Zeigt nur Bloecke und deine Wegpunkte, keine Hoehlen, Spieler oder Monster. */
public final class Minimap {
	private Minimap() {}
	private static final int N = 160, VIEW = 84;
	public static final int SIZE = VIEW + 4;
	private static final int[] work = new int[N * N], hgt = new int[N];
	private static int row = N, wx, wz, sx, sz; // laufender Aufbau (wx/wz) und fertiges Bild (sx/sz), jeweils Mitte
	private static boolean ready; private static String dim = "";
	private static final int[] o = new int[3];

	/** Jeden Tick ein paar Zeilen, damit nie ein Ruckler entsteht. */
	public static void tick() {
		if (!V.inWorld() || !ModConfig.isOn("minimap")) { row = N; ready = false; return; }
		int px = (int) Math.floor(V.x()), pz = (int) Math.floor(V.z());
		if (!V.dim().equals(dim)) { dim = V.dim(); ready = false; row = N; }
		if (row >= N) { row = 0; wx = px; wz = pz; }
		int from = V.ceiling() ? (int) Math.floor(V.y()) + 1 : Integer.MIN_VALUE;
		for (int n = 0; n < 10 && row < N; n++, row++) {
			int z = wz - N / 2 + row;
			for (int i = 0; i < N; i++) {
				if (!V.column(wx - N / 2 + i, z, from, o)) { work[row * N + i] = 0xFF1A2238; hgt[i] = Integer.MIN_VALUE; continue; }
				float k = o[2] > 0 ? 0.95f - Math.min(12, o[2]) * 0.035f : hgt[i] == Integer.MIN_VALUE || hgt[i] == o[1] || row == 0 ? 0.88f : o[1] > hgt[i] ? 1.02f : 0.74f; // Haenge heller und dunkler
				hgt[i] = o[1]; work[row * N + i] = 0xFF000000 | mul(o[0] >> 16 & 255, k) << 16 | mul(o[0] >> 8 & 255, k) << 8 | mul(o[0] & 255, k);
			}
		}
		if (row >= N) { V.upload("minimap", work, N); sx = wx; sz = wz; ready = true; }
	}
	private static int mul(int c, float k) { return Math.min(255, (int) (c * k)); }

	/** Zeichnet die Karte an 0/0 in Groesse SIZE. */
	public static void draw(DrawContext c, boolean preview) {
		boolean round = ModConfig.num("mapround", 0) == 1; Sky.round(c, 0, 0, SIZE, SIZE, round ? SIZE / 2 : 7, round ? 0xE6D6E9FF : 0xCC0B1226);
		if (preview || !ready || !V.inWorld()) { if (round) Sky.round(c, 2, 2, VIEW, VIEW, VIEW / 2, 0xFF5E8F4A); else { c.fill(2, 2, SIZE - 2, SIZE - 2, 0xFF5E8F4A); c.fill(2, 50, SIZE - 2, 66, 0xFF3F66C8); } c.fill(28, 18, 46, 34, 0xFF3C6B2F); if (!preview) return; }
		else {
			double ox = V.x() - sx + N / 2.0 - VIEW / 2.0, oz = V.z() - sz + N / 2.0 - VIEW / 2.0;
			float mu = (float) Math.max(0, Math.min(N - VIEW, ox)), mv = (float) Math.max(0, Math.min(N - VIEW, oz));
			if (!round) V.draw(c, "minimap", 2, 2, mu, mv, VIEW, VIEW, N); else for (int i = 0; i < VIEW; i += 2) { double q = i + 1 - VIEW / 2.0; int e = VIEW / 2 - (int) Math.round(Math.sqrt(VIEW * VIEW / 4.0 - q * q)); if (e < VIEW / 2) V.draw(c, "minimap", 2 + e, 2 + i, mu + e, mv + i, VIEW - 2 * e, 2, N); }
			if (ModConfig.isOn("waypoints")) for (Waypoints.P p : Waypoints.list()) {
				if (!p.on || !p.dim.equals(dim)) continue;
				int x = (int) Math.round(Math.max(-VIEW / 2 + 3, Math.min(VIEW / 2 - 3, p.x + 0.5 - V.x()))) + SIZE / 2, z = (int) Math.round(Math.max(-VIEW / 2 + 3, Math.min(VIEW / 2 - 3, p.z + 0.5 - V.z()))) + SIZE / 2;
				Sky.round(c, x - 3, z - 3, 6, 6, 3, 0xFF0B1226); Sky.round(c, x - 2, z - 2, 4, 4, 2, 0xFF000000 | Waypoints.COL[p.col]);
			}
		}
		Ui.ctr(c, "N", SIZE / 2, 4, 0xFFFFFFFF);
		var m = c.getMatrices(); m.push(); m.translate(SIZE / 2f, SIZE / 2f, 0); m.multiply(new Quaternionf().rotationZ((float) Math.toRadians((preview ? 30f : V.yaw()) + 180f)));
		m.scale(0.5f, 0.5f, 1f); // feiner: halbe Pixel. Pfeil mit dunklem Rand und Kerbe hinten
		for (int i = 0; i < 20; i++) c.fill(-(i * 9 / 20) - 2, i - 11, i * 9 / 20 + 2, i - 10, 0xFF0B1226);
		for (int i = 0; i < 17; i++) { int b = i * 7 / 17 + 1, n = Math.max(0, i - 12); c.fill(-b, i - 9, -n, i - 8, 0xFFFFFFFF); c.fill(n, i - 9, b, i - 8, 0xFFD6E4FF); }
		m.pop();
	}
}
