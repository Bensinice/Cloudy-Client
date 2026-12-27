package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;

/** Creamkeys: Klang bei jedem Mausklick. */
@Mixin(net.minecraft.client.MouseHandler.class)
public abstract class MouseMixin {
	@Inject(method = "onButton", at = @At("HEAD"), require = 0)
	private void cloudy$click(long window, net.minecraft.client.input.MouseButtonInfo b, int action, CallbackInfo ci) {
		if (action == 1) CreamHeist.mouse(app.cloudy.client.compat.GLFW.btn(b.button()));
	}
	/** Zoom: Mausrad aendert die Zoomstufe, solange gezoomt wird (Hotbar bleibt unveraendert). */
	@Inject(method = "onScroll", at = @At("HEAD"), cancellable = true, require = 0)
	private void cloudy$scroll(long window, double h, double v, CallbackInfo ci) {
		try { if (Qol.scroll(v)) ci.cancel(); } catch (Throwable ignored) {}
	}
}
