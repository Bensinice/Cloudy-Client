package app.cloudy.client.compat;

import com.mojang.blaze3d.pipeline.RenderPipeline;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.VertexFormat;
import com.mojang.renderpearl.api.pipeline.BlendFunction;
import com.mojang.renderpearl.api.pipeline.ColorTargetState;
import com.mojang.renderpearl.api.pipeline.DepthStencilState;
import com.mojang.renderpearl.api.pipeline.PrimitiveTopology;
import net.minecraft.client.renderer.BindGroupLayouts;
import net.minecraft.client.renderer.rendertype.RenderSetup;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.resources.Identifier;
import java.util.HashMap;

/** Zeichenarten: die alten Namen plus eigene ohne Nebel und ohne Tiefe schreiben (Himmel, Wolken, Fussspuren). */
public final class RenderType {
	public final net.minecraft.client.renderer.rendertype.RenderType t;
	private RenderType(net.minecraft.client.renderer.rendertype.RenderType t) { this.t = t; }
	private static final HashMap<Identifier, RenderType> CUT = new HashMap<>(), TR = new HashMap<>(), SKY = new HashMap<>(), PUFF = new HashMap<>();
	public static RenderType entityCutoutNoCull(Identifier i) { RenderType r = CUT.get(i); if (r == null) CUT.put(i, r = new RenderType(RenderTypes.entityCutout(i))); return r; }
	public static RenderType entityTranslucent(Identifier i) { RenderType r = TR.get(i); if (r == null) TR.put(i, r = new RenderType(RenderTypes.entityTranslucent(i))); return r; }

	private static final RenderPipeline P_SKY = pipe("sky", true, null), P_PUFF = pipe("puff", true, BlendFunction.TRANSLUCENT), P_COL = pipe("color", false, BlendFunction.TRANSLUCENT), P_ADD = pipe("add", false, BlendFunction.LIGHTNING);
	private static RenderPipeline pipe(String n, boolean tex, BlendFunction b) {
		String sh = tex ? "core/position_tex_color" : "core/position_color"; VertexFormat f = tex ? DefaultVertexFormat.POSITION_TEX_COLOR : DefaultVertexFormat.POSITION_COLOR;
		var p = RenderPipeline.builder().withLocation(Identifier.fromNamespaceAndPath("cloudy-client", "pipeline/" + n)).withVertexShader(sh).withFragmentShader(sh)
			.withBindGroupLayout(BindGroupLayouts.DYNAMIC_TRANSFORMS).withBindGroupLayout(BindGroupLayouts.PROJECTION).withCull(false).withVertexBinding(0, f).withPrimitiveTopology(PrimitiveTopology.QUADS)
			.withDepthStencilState(new DepthStencilState(DepthStencilState.DEFAULT.depthTest(), false));
		if (tex) p.withBindGroupLayout(BindGroupLayouts.SAMPLER0);
		p.withColorTargetState(b == null ? ColorTargetState.DEFAULT : new ColorTargetState(b));
		return p.build();
	}
	private static RenderType make(String n, RenderPipeline p, Identifier tex) {
		var s = RenderSetup.nonOitBuilder(p); if (tex != null) s.withTexture("Sampler0", tex);
		return new RenderType(app.cloudy.client.mixin.RenderTypeInvoker.cloudy$create("cloudy_" + n, s.createRenderSetup()));
	}
	private static RenderType col, add;
	/** Himmelsseite: deckend, ohne Nebel, hinter dem Gelaende. */
	public static RenderType sky(Identifier i) { RenderType r = SKY.get(i); if (r == null) SKY.put(i, r = make("sky", P_SKY, i)); return r; }
	public static RenderType puff(Identifier i) { RenderType r = PUFF.get(i); if (r == null) PUFF.put(i, r = make("puff", P_PUFF, i)); return r; }
	public static RenderType color() { return col == null ? col = make("color", P_COL, null) : col; }
	public static RenderType add() { return add == null ? add = make("add", P_ADD, null) : add; }
}
