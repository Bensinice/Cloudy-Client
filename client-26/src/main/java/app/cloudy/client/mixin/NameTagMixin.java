package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;

/** Zeigt die Cloudy-Tags (Rang, Clan) vor dem Namen über dem Kopf. Nicht zwingend – passt die Methode nicht, bleibt der Name wie im Spiel. */
@Mixin(net.minecraft.world.entity.player.Player.class)
public abstract class NameTagMixin {
	@Inject(method = "getDisplayName", at = @At("RETURN"), cancellable = true, require = 0)
	private void cloudy$tags(CallbackInfoReturnable<net.minecraft.network.chat.Component> cir) {
		try {
			var pre = CosmeticNet.tagPrefix(((net.minecraft.world.entity.player.Player) (Object) this).getGameProfile().name());
			cir.setReturnValue(More.plate(((net.minecraft.world.entity.player.Player) (Object) this).getGameProfile().name(), cir.getReturnValue()));
			if (pre != null) cir.setReturnValue(pre.append(cir.getReturnValue()));
		} catch (Throwable ignored) {}
	}
}
