package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;

/** Cloudy-Tags auch in der Spielerliste (Tab). Nicht zwingend. */
@Mixin(net.minecraft.client.gui.components.PlayerTabOverlay.class)
public abstract class TabTagMixin {
	@Inject(method = "getNameForDisplay", at = @At("RETURN"), cancellable = true, require = 0)
	private void cloudy$tabTags(net.minecraft.client.multiplayer.PlayerInfo entry, CallbackInfoReturnable<net.minecraft.network.chat.Component> cir) {
		try {
			var pre = CosmeticNet.tagPrefix(entry.getProfile().name());
			if (pre != null) cir.setReturnValue(pre.append(cir.getReturnValue()));
		} catch (Throwable ignored) {}
	}
}
