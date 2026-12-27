package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;
import net.minecraft.client.gui.components.AbstractWidget;

/** Zeichnet Vanilla-Buttons im Cloudy-Glasstil (nur ausserhalb einer Welt). */
@Mixin(net.minecraft.client.gui.components.AbstractButton.class)
public abstract class PressableMixin {
	@Unique private static GuiGraphicsExtractor cloudy$g; // nur gesetzt, solange DIESER Knopf seinen Text zeichnet
	@Unique private static Object cloudy$of;
	/** Nur der Hintergrund wird ersetzt: Knoepfe mit Symbol (Pausemenue, Titel) behalten ihr Symbol. */
	@Inject(method = "extractDefaultSprite", at = @At("HEAD"), cancellable = true, require = 0)
	private void cloudy$btn(GuiGraphicsExtractor g, CallbackInfo ci) {
		cloudy$of = null; cloudy$g = null;
		if (!Ui.styled()) return;
		GuiGraphics c = GuiGraphics.of(g);
		AbstractWidget w = (AbstractWidget) (Object) this;
		int x = w.getX(), y = w.getY(), bw = w.getWidth(), bh = w.getHeight();
		boolean hv = w.active && (w.isHovered() || Sky.on && w.isFocused());
		if (Sky.on) Sky.button(c, x, y, bw, bh, hv, false, w.active);
		else {
			c.fill(x, y, x + bw, y + bh, !w.active ? 0x66121A30 : hv ? 0xCC2A3558 : 0x99101A36);
			c.fill(x, y, x + bw, y + 1, 0x22FFFFFF);
			if (hv) c.fill(x, y + bh - 2, x + bw, y + bh, Theme.accent);
		}
		cloudy$g = g; cloudy$of = this;
		ci.cancel();
	}
	@Inject(method = "extractDefaultLabel", at = @At("HEAD"), cancellable = true, require = 0)
	private void cloudy$label(net.minecraft.client.gui.ActiveTextCollector out, CallbackInfo ci) {
		if (cloudy$of != this || cloudy$g == null) return;
		GuiGraphics c = GuiGraphics.of(cloudy$g); cloudy$of = null; cloudy$g = null;
		AbstractWidget w = (AbstractWidget) (Object) this;
		if (Minecraft.getInstance().font.width(w.getMessage()) > w.getWidth() + 8) return; // sehr lange Texte: Minecraft laesst sie laufen
		int cx = w.getX() + w.getWidth() / 2, ty = w.getY() + (w.getHeight() - 8) / 2;
		boolean hv = w.active && (w.isHovered() || w.isFocused());
		if (Sky.on) Sky.label(c, w.getMessage(), cx, ty, Sky.buttonInk(hv, false, w.active), !hv);
		else Ui.ctr(c, w.getMessage(), cx, ty, w.active ? 0xFFFFFFFF : 0xFF6F7A99);
		ci.cancel();
	}
}
