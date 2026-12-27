package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;
import net.minecraft.client.gui.screens.Screen;

/** Gibt Singleplayer-, Multiplayer- und Optionen-Menues den Cloudy-Hintergrund (nur ausserhalb einer Welt). */
@Mixin(Screen.class)
public abstract class ScreenBgMixin {
	@Inject(method = "extractBackground", at = @At("HEAD"), cancellable = true, require = 0)
	private void cloudy$bg(GuiGraphicsExtractor g, CallbackInfo ci) {
		GuiGraphics c = GuiGraphics.of(g);
		Minecraft mc = Minecraft.getInstance();
		if (!Ui.styled()) return;
		Screen s = (Screen) (Object) this;
		if (s.isInGameUi()) return; // Inventar, Truhen usw.
		if (mc.level == null) { Ui.scene(c, s.width, s.height); if (!Sky.on) c.fill(0, 0, s.width, s.height, 0x55000000); }
		else if (Sky.on) { c.fillGradient(0, 0, s.width, s.height, Sky.alpha(Sky.deep, 0.78f), Sky.alpha(Sky.deep, 0.46f)); Sky.big(c, "Cloudy", 12, 10, 1.5f, 0xFFFFFFFF, false); }
		else { c.fill(0, 0, s.width, s.height, 0x77050A16); c.fill(0, 0, s.width, 2, 0xFF000000 | app.cloudy.client.Theme.accent); Ui.txt(c, "CLOUDY", 10, 9, app.cloudy.client.Theme.accent); }
		if (mc.level != null) mc.gui.hud.extractDeferredSubtitles();
		ci.cancel();
	}
}
