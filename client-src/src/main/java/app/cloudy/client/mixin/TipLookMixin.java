package app.cloudy.client.mixin;

import app.cloudy.client.Sky;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.tooltip.TooltipBackgroundRenderer;
import net.minecraft.util.Identifier;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Item-Infos in Project Sky: rundes dunkles Glas. Items mit eigenem Rahmen (Ressourcenpakete) behalten ihn. */
@Mixin(TooltipBackgroundRenderer.class)
public abstract class TipLookMixin {
	@Inject(method = "render", at = @At("HEAD"), cancellable = true, require = 0)
	private static void cloudy$tip(DrawContext c, int x, int y, int w, int h, int z, Identifier style, CallbackInfo ci) {
		if (style != null || !Sky.look()) return;
		var m = c.getMatrices(); m.push(); m.translate(0f, 0f, z); Sky.tip(c, x - 5, y - 5, w + 10, h + 10); m.pop();
		ci.cancel();
	}
}
