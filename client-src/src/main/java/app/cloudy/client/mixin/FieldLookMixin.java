package app.cloudy.client.mixin;

import app.cloudy.client.Sky;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.widget.ClickableWidget;
import net.minecraft.client.gui.widget.TextFieldWidget;
import net.minecraft.client.render.RenderLayer;
import net.minecraft.util.Identifier;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

import java.util.function.Function;

/** Suchfelder und Eingaben in Project Sky: rundes Glas statt schwarzem Kasten. */
@Mixin(TextFieldWidget.class)
public abstract class FieldLookMixin {
	@Redirect(method = "renderWidget", at = @At(value = "INVOKE", target = "Lnet/minecraft/client/gui/DrawContext;drawGuiTexture(Ljava/util/function/Function;Lnet/minecraft/util/Identifier;IIII)V"), require = 0)
	private void cloudy$field(DrawContext c, Function<Identifier, RenderLayer> layer, Identifier id, int x, int y, int w, int h) {
		if (Sky.look()) Sky.field(c, x, y, w, h, ((ClickableWidget) (Object) this).isFocused()); else c.drawGuiTexture(layer, id, x, y, w, h);
	}
}
