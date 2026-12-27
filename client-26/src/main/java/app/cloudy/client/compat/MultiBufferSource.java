package app.cloudy.client.compat;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import net.minecraft.client.renderer.SubmitNodeCollector;
import java.util.ArrayList;
import java.util.IdentityHashMap;

/** 26.x zeichnet nicht mehr sofort: Eckpunkte werden hier gesammelt und mit submit() an Minecraft uebergeben (dann schon fertig gedreht, deshalb leere Matrix). */
public final class MultiBufferSource {
	private final IdentityHashMap<RenderType, Rec> open = new IdentityHashMap<>();
	private final ArrayList<RenderType> order = new ArrayList<>();
	private static final PoseStack ID = new PoseStack();
	/** Puffer werden nach dem Zeichnen wiederverwendet, damit pro Bild kein Speicher anfaellt. */
	private static final java.util.concurrent.ConcurrentLinkedQueue<Rec> POOL = new java.util.concurrent.ConcurrentLinkedQueue<>();

	private final net.minecraft.client.renderer.OrderedSubmitNodeCollector out;
	public MultiBufferSource(net.minecraft.client.renderer.OrderedSubmitNodeCollector out) { this.out = out; }
	/** Text im Raum: geht direkt an Minecraft. */
	public void text(net.minecraft.client.gui.Font f, net.minecraft.network.chat.Component t, float x, float y, int col, boolean shadow, org.joml.Matrix4f m, net.minecraft.client.gui.Font.DisplayMode mode, int bg, int light) {
		PoseStack p = new PoseStack(); p.last().pose().set(m); out.submitText(p, x, y, t.getVisualOrderText(), shadow, mode, light, col, bg, 0);
	}
	public VertexConsumer getBuffer(RenderType t) {
		Rec r = open.get(t);
		if (r == null) { r = POOL.poll(); if (r == null) r = new Rec(); r.n = 0; open.put(t, r); order.add(t); }
		return r;
	}
	public void endBatch() {
		for (int i = 0; i < order.size(); i++) {
			RenderType t = order.get(i); Rec r = open.get(t);
			if (r.n == 0) { POOL.add(r); continue; }
			out.submitCustomGeometry(ID, t.t, r);
		}
		open.clear(); order.clear();
	}
	public void discard() { for (Rec r : open.values()) POOL.add(r); open.clear(); order.clear(); }

	/** Aufgezeichnete Eckpunkte: x y z u v nx ny nz (float) + Farbe, Overlay, Licht (int). */
	static final class Rec implements VertexConsumer, SubmitNodeCollector.CustomGeometryRenderer {
		float[] f = new float[8 * 512]; int[] d = new int[3 * 512]; int n;
		@Override public VertexConsumer addVertex(float x, float y, float z) {
			if ((n + 1) * 8 > f.length) { f = java.util.Arrays.copyOf(f, f.length * 2); d = java.util.Arrays.copyOf(d, d.length * 2); }
			int i = n * 8; f[i] = x; f[i + 1] = y; f[i + 2] = z; f[i + 3] = f[i + 4] = f[i + 5] = f[i + 7] = 0f; f[i + 6] = 1f; i = n * 3; d[i] = -1; d[i + 1] = 0; d[i + 2] = 0xF000F0; n++;
			return this;
		}
		@Override public VertexConsumer setColor(int r, int g, int b, int a) { return setColor(a << 24 | r << 16 | g << 8 | b); }
		@Override public VertexConsumer setColor(int argb) { d[n * 3 - 3] = argb; return this; }
		@Override public VertexConsumer setUv(float u, float v) { f[n * 8 - 5] = u; f[n * 8 - 4] = v; return this; }
		@Override public VertexConsumer setUv1(int u, int v) { d[n * 3 - 2] = u & 0xFFFF | v << 16; return this; }
		@Override public VertexConsumer setUv2(int u, int v) { d[n * 3 - 1] = u & 0xFFFF | v << 16; return this; }
		@Override public VertexConsumer setUv3(float u, float v) { return this; }
		@Override public VertexConsumer setNormal(float x, float y, float z) { f[n * 8 - 3] = x; f[n * 8 - 2] = y; f[n * 8 - 1] = z; return this; }
		@Override public VertexConsumer setLineWidth(float w) { return this; }
		@Override public void render(PoseStack.Pose p, VertexConsumer v) {
			for (int i = 0; i < n; i++) { int a = i * 8, b = i * 3; v.addVertex(f[a], f[a + 1], f[a + 2], d[b], f[a + 3], f[a + 4], d[b + 1], d[b + 2], f[a + 5], f[a + 6], f[a + 7]); }
		}
	}
}
