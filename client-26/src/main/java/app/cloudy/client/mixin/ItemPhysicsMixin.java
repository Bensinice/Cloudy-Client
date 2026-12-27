package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;
import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;

/** Item-Physik: abgeworfene Items liegen flach auf dem Boden, ohne Drehen und Schweben. */
@Mixin(net.minecraft.client.renderer.entity.ItemEntityRenderer.class)
public abstract class ItemPhysicsMixin {
	@Redirect(method = "submit(Lnet/minecraft/client/renderer/entity/state/ItemEntityRenderState;Lcom/mojang/blaze3d/vertex/PoseStack;Lnet/minecraft/client/renderer/SubmitNodeCollector;Lnet/minecraft/client/renderer/state/level/CameraRenderState;)V", at = @At(value = "INVOKE", target = "Lcom/mojang/blaze3d/vertex/PoseStack;translate(FFF)V"), require = 0)
	private void cloudy$lift(PoseStack ms, float x, float y, float z) { ms.translate(x, ModConfig.isOn("itemphysics") ? 0.08f : y, z); } // flach direkt ueber dem Boden
	@Redirect(method = "submit(Lnet/minecraft/client/renderer/entity/state/ItemEntityRenderState;Lcom/mojang/blaze3d/vertex/PoseStack;Lnet/minecraft/client/renderer/SubmitNodeCollector;Lnet/minecraft/client/renderer/state/level/CameraRenderState;)V", at = @At(value = "INVOKE", target = "Lcom/mojang/blaze3d/vertex/PoseStack;rotate(Lcom/mojang/math/Axis;F)V"), require = 0)
	private void cloudy$flat(PoseStack ms, Axis a, float r) { if (ModConfig.isOn("itemphysics")) ms.rotate(Axis.XP, (float) (-Math.PI / 2)); else ms.rotate(a, r); }
}
