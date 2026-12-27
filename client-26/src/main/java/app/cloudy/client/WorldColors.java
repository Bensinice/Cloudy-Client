package app.cloudy.client;

import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.state.level.LevelRenderState;
import net.minecraft.world.level.Level;
import org.joml.Vector3f;

/** Himmel- und Wolkenfarbe der Oberwelt (26.x). Die fertigen Werte des Bildes werden eingefaerbt, Tag/Nacht/Regen bleiben erhalten (Helligkeit kommt vom Original). */
public final class WorldColors {
	private WorldColors() {}
	private static final Vector3f OUT = new Vector3f();

	static void apply(LevelRenderState st, ClientLevel w) {
		if (w == null || w.dimension() != Level.OVERWORLD) return;
		CloudyClouds.cloudY = st.cloudHeight; 
		var s = st.skyRenderState.skyColor;
		if (s != null) { int o = rgb(s.x(), s.y(), s.z()), n = beat(sky(o)); if (n != o) st.skyRenderState.skyColor = OUT.set((n >> 16 & 255) / 255f, (n >> 8 & 255) / 255f, (n & 255) / 255f); }
		st.cloudColor = clouds(st.cloudColor); CloudyClouds.cloudCol = st.cloudColor & 0xFFFFFF;
	}
	private static int rgb(float r, float g, float b) { return Math.min(255, (int) (r * 255)) << 16 | Math.min(255, (int) (g * 255)) << 8 | Math.min(255, (int) (b * 255)); }
	private static int src() {
		int src = ModConfig.skySrc;
		return src == 0 ? Theme.worldSky : src == 1 ? (Theme.tSky1 & 0xFFFFFF) : ModConfig.lcol(ModConfig.skyCol, 2);
	}
	private static int sky(int o) {
		if (!ModConfig.isOn("sky")) return o;
		Theme.load();
		int t = src(), src = ModConfig.skySrc; if (t == 0) return o;
		float or = (o >> 16 & 255) / 255f, og = (o >> 8 & 255) / 255f, ob = (o & 255) / 255f, k = Math.min(1f, Math.max(or, Math.max(og, ob)) / 0.72f); // 0 in der Nacht
		int c2 = src == 0 && Theme.worldSky2 != 0 ? Theme.worldSky2 : src == 1 ? (Theme.tSky2 & 0xFFFFFF) : t;
		float st = ModConfig.skyStr / 100f;
		float r = ((t >> 16 & 255) * 0.65f + (c2 >> 16 & 255) * 0.35f) * k, g = ((t >> 8 & 255) * 0.65f + (c2 >> 8 & 255) * 0.35f) * k, b = ((t & 255) * 0.65f + (c2 & 255) * 0.35f) * k;
		return rgb(or * (1 - st) + r / 255f * st, og * (1 - st) + g / 255f * st, ob * (1 - st) + b / 255f * st);
	}
	/** Himmel pulsiert im Takt des Songs (heller bei jedem gesungenen Wort). */
	private static int beat(int o) {
		int m = ModConfig.skyBeat; if (m == 0) return o;
		float f = Lyrics.beat() * (m == 1 ? 0.22f : 0.5f); if (f < 0.01f) return o;
		return Ui.mix(0xFF000000 | o, 0xFFFFFFFF, f) & 0xFFFFFF;
	}
	/** Wolkenfarbe: Vanilla, passend zum Himmel oder eigene Farbe. */
	private static int clouds(int o) {
		int mode = ModConfig.cloudMode; if (mode == 0 || !ModConfig.isOn("sky")) return o;
		Theme.load();
		int t = src(), tint = t == 0 ? 0xFFFFFF : t & 0xFFFFFF, base = mode == 2 ? ModConfig.lcol(ModConfig.cloudCol, 3) : Ui.mix(0xFF000000 | tint, 0xFFFFFFFF, 0.55f);
		float k = Math.max(0.12f, Math.max((o >> 16 & 255) / 255f, Math.max((o >> 8 & 255) / 255f, (o & 255) / 255f)));
		return (o & 0xFF000000) | rgb((base >> 16 & 255) / 255f * k, (base >> 8 & 255) / 255f * k, (base & 255) / 255f * k);
	}
}
