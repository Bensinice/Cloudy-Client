package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;

/** Creamkeys: Klang bei jedem Tastendruck. */
@Mixin(net.minecraft.client.KeyboardHandler.class)
public abstract class KeyboardMixin {
	@Inject(method = "keyPress", at = @At("HEAD"), require = 0)
	private void cloudy$key(long window, int action, net.minecraft.client.input.KeyEvent e, CallbackInfo ci) {
		if (action == 1 && !e.repeat()) CreamHeist.key(app.cloudy.client.compat.GLFW.fromScan(e.key()));
	}
}
