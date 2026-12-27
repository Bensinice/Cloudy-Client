package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;

/** Schneller Start: Minecraft fragt beim Vorladen des Absturzberichts die ganze Hardware ab (Windows-Leistungsindikatoren, 1-4 s). Beim ersten Mal überspringen, ein echter Absturzbericht danach ist vollständig. */
@Mixin(net.minecraft.SystemReport.class)
public abstract class FastStartMixin {
	@Unique private static boolean cloudy$preloaded;
	@Inject(method = "ignoreErrors", at = @At("HEAD"), cancellable = true, require = 0)
	private void cloudy$skipHardwarePreload(String name, Runnable adder, CallbackInfo ci) {
		if (cloudy$preloaded || !"hardware".equals(name) || Boolean.getBoolean("cloudy.fullstart")) return;
		cloudy$preloaded = true;
		ci.cancel();
	}
}
