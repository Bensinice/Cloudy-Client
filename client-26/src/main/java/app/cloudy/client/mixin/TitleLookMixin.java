package app.cloudy.client.mixin;

import app.cloudy.client.Ui;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.network.chat.Component;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

/** Ueberschriften, die ein Bildschirm selbst zeichnet (z. B. Welt auswaehlen), in der Cloudy-Schrift. */
@Mixin(GuiGraphicsExtractor.class)
public abstract class TitleLookMixin {
	@ModifyVariable(method = "centeredText(Lnet/minecraft/client/gui/Font;Lnet/minecraft/network/chat/Component;III)V", at = @At("HEAD"), argsOnly = true, require = 0)
	private Component cloudy$title(Component t) {
		var s = Minecraft.getInstance().gui.screen();
		return s != null && t == s.getTitle() && Ui.styled() ? Ui.title(t) : t;
	}
}
