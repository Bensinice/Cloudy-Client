package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;

/** "No hurt cam": die Kamera wackelt nicht mehr, wenn du Schaden nimmst. Nicht zwingend – passt die Methode nicht, bleibt alles wie im Spiel. */
@Mixin(net.minecraft.client.renderer.GameRenderer.class)
public abstract class HurtCamMixin {
	@Inject(method = "bobHurt", at = @At("HEAD"), cancellable = true, require = 0)
	private void cloudy$noHurt(CallbackInfo ci) {
		try { if (ModConfig.isOn("nohurtcam")) ci.cancel(); } catch (Throwable ignored) {}
	}
	/** Keine Hand bei Freelook/Freecam. */
	@Inject(method = "renderItemInHand", at = @At("HEAD"), cancellable = true, require = 0)
	private void cloudy$hand(CallbackInfo ci) {
		try { if (FreeCam.active()) ci.cancel(); } catch (Throwable ignored) {}
	}
}
