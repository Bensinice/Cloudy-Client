package app.cloudy.client.mixin;

import app.cloudy.client.Menus;
import net.minecraft.client.gui.hud.ChatHud;
import net.minecraft.text.Text;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.ModifyVariable;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Chat bleibt nach dem Serverwechsel stehen, Namen bekommen ihre Farbe. */
@Mixin(ChatHud.class)
public abstract class ChatLookMixin {
	@Inject(method = "clear", at = @At("HEAD"), cancellable = true, require = 0)
	private void cloudy$keep(boolean history, CallbackInfo ci) { if (history && Menus.keepChat()) ci.cancel(); }
	@ModifyVariable(method = "addMessage(Lnet/minecraft/text/Text;Lnet/minecraft/network/message/MessageSignatureData;Lnet/minecraft/client/gui/hud/MessageIndicator;)V", at = @At("HEAD"), argsOnly = true, require = 0)
	private Text cloudy$paint(Text t) { try { return Menus.paint(t); } catch (Throwable e) { return t; } }
}
