package app.cloudy.client.mixin;

import net.minecraft.client.gui.components.AbstractWidget;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Weicher Klang statt Klick (abschaltbar). */
@Mixin(AbstractWidget.class)
public abstract class ClickSoundMixin {
	@Inject(method = "playDownSound", at = @At("HEAD"), cancellable = true, require = 0)
	private void cloudy$soft(net.minecraft.client.sounds.SoundManager m, CallbackInfo ci) { try { if (app.cloudy.client.Menus.chime()) ci.cancel(); } catch (Throwable ignored) {} }
}
