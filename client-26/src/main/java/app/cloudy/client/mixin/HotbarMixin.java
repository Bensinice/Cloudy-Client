package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;

/** Eigene Hotbar und Herzen anstelle der Vanilla-Anzeige. Eigene Mixin-Datei (nicht zwingend): schlaegt sie fehl, bleibt Vanilla. */
@Mixin(net.minecraft.client.gui.Hud.class)
public abstract class HotbarMixin {
	@Inject(method = "extractItemHotbar", at = @At("HEAD"), cancellable = true, require = 0)
	private void cloudy$hotbar(GuiGraphicsExtractor g, CallbackInfo ci) {
		try { if (Hotbar.draw(GuiGraphics.of(g))) ci.cancel(); } catch (Throwable ignored) {}
	}
	@Inject(method = "extractPlayerHealth", at = @At("HEAD"), cancellable = true, require = 0)
	private void cloudy$status(GuiGraphicsExtractor g, CallbackInfo ci) {
		try { if (Hotbar.status(GuiGraphics.of(g))) ci.cancel(); } catch (Throwable ignored) {}
	}
	@Inject(method = "extractCrosshair", at = @At("HEAD"), cancellable = true, require = 0)
	private void cloudy$cross(GuiGraphicsExtractor g, CallbackInfo ci) {
		try { if (Crosshair.draw(GuiGraphics.of(g))) ci.cancel(); } catch (Throwable ignored) {}
	}
	/** Auto GG: grosse Titel (z. B. "VICTORY!") pruefen. */
	@Inject(method = "setTitle", at = @At("HEAD"), require = 0)
	private void cloudy$title(net.minecraft.network.chat.Component title, CallbackInfo ci) {
		try { if (title != null) Extras.ggCheck(title.getString(), true); } catch (Throwable ignored) {}
	}
}
