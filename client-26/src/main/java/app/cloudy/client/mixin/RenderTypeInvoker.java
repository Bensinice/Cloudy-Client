package app.cloudy.client.mixin;

import net.minecraft.client.renderer.rendertype.RenderSetup;
import net.minecraft.client.renderer.rendertype.RenderType;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Invoker;

/** Eigene Zeichenarten anlegen (Himmel, Wolken): der Weg dorthin ist in Minecraft nicht oeffentlich. */
@Mixin(RenderType.class)
public interface RenderTypeInvoker {
	@Invoker("create") static RenderType cloudy$create(String name, RenderSetup setup) { throw new AssertionError(); }
}
