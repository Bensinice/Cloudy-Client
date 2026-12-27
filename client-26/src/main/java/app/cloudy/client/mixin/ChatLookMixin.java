package app.cloudy.client.mixin;

import app.cloudy.client.Menus;
import net.minecraft.client.gui.components.ChatComponent;
import net.minecraft.network.chat.Component;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.ModifyVariable;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Chat bleibt nach dem Serverwechsel stehen, Namen bekommen ihre Farbe. */
@Mixin(ChatComponent.class)
public abstract class ChatLookMixin {
	@Inject(method = "clearMessages", at = @At("HEAD"), cancellable = true, require = 0)
	private void cloudy$keep(boolean history, CallbackInfo ci) { if (history && Menus.keepChat()) ci.cancel(); }
	@ModifyVariable(method = "addMessage", at = @At("HEAD"), argsOnly = true, require = 0)
	private Component cloudy$paint(Component t) { try { return Menus.paint(t); } catch (Throwable e) { return t; } }
}
