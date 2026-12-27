package app.cloudy.client.mixin;

import app.cloudy.client.Sky;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.inventory.tooltip.TooltipRenderUtil;
import net.minecraft.resources.Identifier;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Item-Infos in Project Sky: rundes dunkles Glas. Items mit eigenem Rahmen (Ressourcenpakete) behalten ihn. */
@Mixin(TooltipRenderUtil.class)
public abstract class TipLookMixin {
	@Inject(method = "extractTooltipBackground", at = @At("HEAD"), cancellable = true, require = 0)
	private static void cloudy$tip(GuiGraphicsExtractor g, int x, int y, int w, int h, Identifier style, CallbackInfo ci) {
		if (style != null || !Sky.look()) return;
		Sky.tip(GuiGraphics.of(g), x - 5, y - 5, w + 10, h + 10);
		ci.cancel();
	}
}
