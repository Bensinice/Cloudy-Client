package app.cloudy.client.mixin;

import app.cloudy.client.Ui;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.text.Text;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

/** Ueberschriften, die ein Bildschirm selbst zeichnet (z. B. Welt auswaehlen), in der Cloudy-Schrift. */
@Mixin(DrawContext.class)
public abstract class TitleLookMixin {
	@ModifyVariable(method = "drawCenteredTextWithShadow(Lnet/minecraft/client/font/TextRenderer;Lnet/minecraft/text/Text;III)V", at = @At("HEAD"), argsOnly = true, require = 0)
	private Text cloudy$title(Text t) {
		var s = MinecraftClient.getInstance().currentScreen;
		return s != null && t == s.getTitle() && Ui.styled() ? Ui.title(t) : t;
	}
}
