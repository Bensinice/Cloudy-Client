package app.cloudy.client.mixin;

import app.cloudy.client.Ui;
import net.minecraft.client.gui.screens.DeathScreen;
import net.minecraft.network.chat.Component;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

/** "Du bist gestorben!" in der Cloudy-Schrift (dieser Bildschirm zeichnet seine Ueberschrift auf eigenem Weg). */
@Mixin(DeathScreen.class)
public abstract class DeathTitleMixin {
	@Redirect(method = "visitText", at = @At(value = "FIELD", target = "Lnet/minecraft/client/gui/screens/DeathScreen;title:Lnet/minecraft/network/chat/Component;"), require = 0)
	private Component cloudy$title(DeathScreen s) { return Ui.styled() ? Ui.title(s.getTitle()) : s.getTitle(); }
}
