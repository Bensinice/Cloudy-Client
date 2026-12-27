package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;
import net.minecraft.client.CloudStatus;

/** Volumetrische Cloudy-Wolken aktiv: die flachen Minecraft-Wolken aus (ohne die gespeicherte Einstellung zu aendern). */
@Mixin(net.minecraft.client.Options.class)
public abstract class CloudsOffMixin {
	@Inject(method = "getCloudStatus", at = @At("RETURN"), cancellable = true, require = 0)
	private void cloudy$cloudsOff(CallbackInfoReturnable<CloudStatus> cir) {
		try { if (CloudyClouds.active()) cir.setReturnValue(CloudStatus.OFF); } catch (Throwable ignored) {}
	}
}
