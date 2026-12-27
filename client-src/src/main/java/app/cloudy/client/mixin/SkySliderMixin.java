package app.cloudy.client.mixin;

import app.cloudy.client.Sky;
import app.cloudy.client.Ui;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.widget.ClickableWidget;
import net.minecraft.client.gui.widget.SliderWidget;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Schieberegler in den Optionen passend zu Project Sky (nur wenn es im Launcher an ist). */
@Mixin(SliderWidget.class)
public abstract class SkySliderMixin {
	@Shadow protected double value;

	@Inject(method = "renderWidget", at = @At("HEAD"), cancellable = true, require = 0)
	private void cloudy$slider(DrawContext c, int mx, int my, float delta, CallbackInfo ci) {
		if (!Sky.on || !Ui.styled()) return;
		ClickableWidget w = (ClickableWidget) (Object) this;
		int x = w.getX(), y = w.getY(), bw = w.getWidth(), bh = w.getHeight(), kx = x + (int) (this.value * (bw - 8));
		boolean hv = w.isHovered() && w.active;
		Sky.button(c, x, y, bw, bh, false, false, w.active);
		int fill = kx + 6 - x; Sky.round(c, x + 1, y + 1, Math.max(12, fill), bh - 2, 7, Sky.alpha(Sky.sun, !w.active ? 0.12f : hv ? 0.42f : 0.28f)); // Fuellung hinter dem Text, damit er immer lesbar bleibt
		Sky.round(c, Math.max(x + 9, kx + 3), y + 4, 2, bh - 8, 1, Sky.alpha(hv ? 0xFFFFFF : Sky.sun, w.active ? 1f : 0.45f));
		Sky.label(c, w.getMessage(), x + bw / 2, y + (bh - 8) / 2, w.active ? 0xFFFFFFFF : 0x6BFFFFFF, true);
		ci.cancel();
	}
}
