package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;

/** Zoom: Sichtfeld durch den Zoomfaktor teilen; Hand ausblenden bei Freelook/Freecam. */
@Mixin(net.minecraft.client.Camera.class)
public abstract class FovMixin {
	@Inject(method = "calculateFov", at = @At("RETURN"), cancellable = true, require = 0)
	private void cloudy$zoom(CallbackInfoReturnable<Float> cir) {
		try {
			Qol.fovHit = true;
			float z = Qol.zoomFactor();
			if (z > 1.001f) cir.setReturnValue(cir.getReturnValue() / z);
			app.cloudy.client.Waypoints.fov = cir.getReturnValue();
		} catch (Throwable ignored) {}
	}
}
