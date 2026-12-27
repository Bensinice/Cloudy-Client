package app.cloudy.client.mixin;

import app.cloudy.client.Sky;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.resources.Identifier;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;


/** Suchfelder und Eingaben in Project Sky: rundes Glas statt schwarzem Kasten. */
@Mixin(EditBox.class)
public abstract class FieldLookMixin {
	@Redirect(method = "extractWidgetRenderState", at = @At(value = "INVOKE", target = "Lnet/minecraft/client/gui/GuiGraphicsExtractor;blitSprite(Lnet/minecraft/client/gui/GuiPipeline;Lnet/minecraft/resources/Identifier;IIII)V"), require = 0)
	private void cloudy$field(GuiGraphicsExtractor g, net.minecraft.client.gui.GuiPipeline layer, Identifier id, int x, int y, int w, int h) {
		if (Sky.look()) Sky.field(GuiGraphics.of(g), x, y, w, h, ((AbstractWidget) (Object) this).isFocused()); else g.blitSprite(layer, id, x, y, w, h);
	}
}
