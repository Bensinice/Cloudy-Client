package app.cloudy.client.mixin;

import net.minecraft.util.SystemDetails;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Schneller Start: Minecraft fragt beim Vorladen des Absturzberichts die ganze Hardware ab (Windows-Leistungsindikatoren, 1-4 s). Beim ersten Mal überspringen, ein echter Absturzbericht danach ist vollständig. */
@Mixin(SystemDetails.class)
public abstract class FastStartMixin {
	@Unique private static boolean cloudy$preloaded;

	@Inject(method = "tryAddGroup", at = @At("HEAD"), cancellable = true, require = 0)
	private void cloudy$skipHardwarePreload(String name, Runnable adder, CallbackInfo ci) {
		if (cloudy$preloaded || !"hardware".equals(name) || Boolean.getBoolean("cloudy.fullstart")) return;
		cloudy$preloaded = true;
		ci.cancel();
	}
}
