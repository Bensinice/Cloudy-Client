package app.cloudy.client.compat;

import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.Camera;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.SubmitNodeCollector;

/** Was die Welt-Effekte von Cloudy brauchen (26.x: Formen werden uebergeben statt sofort gezeichnet). Matrix = relativ zur Kamera. */
public final class WorldRenderContext {
	private final SubmitNodeCollector out; private final PoseStack ms;
	public WorldRenderContext(SubmitNodeCollector out, PoseStack ms) { this.out = out; this.ms = ms; }
	public Camera camera() { return Minecraft.getInstance().gameRenderer.mainCamera(); }
	public PoseStack matrixStack() { return ms; }
	public DeltaTracker tickCounter() { return Minecraft.getInstance().getDeltaTracker(); }
	public SubmitNodeCollector out() { return out; }
}
