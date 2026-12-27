package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;

/** Zoom: Maus beim Zoomen ruhiger (Bewegung durch den Zoomfaktor teilen), damit Zielen bei starker Vergroesserung moeglich bleibt. Nicht zwingend. */
@Mixin(net.minecraft.world.entity.Entity.class)
public abstract class ZoomLookMixin {
	@ModifyVariable(method = "turn", at = @At("HEAD"), argsOnly = true, ordinal = 0, require = 0)
	private double cloudy$zoomX(double v) { return scale(v); }

	@ModifyVariable(method = "turn", at = @At("HEAD"), argsOnly = true, ordinal = 1, require = 0)
	private double cloudy$zoomY(double v) { return scale(v); }

	private double scale(double v) {
		try {
			if (!ModConfig.zoomSens || !Qol.zooming() || (Object) this != Minecraft.getInstance().player) return v;
			return v / Math.max(1f, Qol.zoomFactor() * 0.85f);
		} catch (Throwable t) { return v; }
	}
}
