package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;

/** F5 / Inventar: mit angelegtem 3D-Schild das flache Minecraft-Schild in deiner Hand weglassen (das Modell zeichnet CosmeticFeature). */
@Mixin(net.minecraft.client.renderer.entity.layers.ItemInHandLayer.class)
public abstract class ShieldThirdPersonMixin {
	@Inject(method = "submitArmWithItem", at = @At("HEAD"), cancellable = true, require = 0)
	private void cloudy$shield(net.minecraft.client.renderer.entity.state.ArmedEntityRenderState state, net.minecraft.client.renderer.item.ItemStackRenderState item, net.minecraft.world.item.ItemStack st, net.minecraft.world.entity.HumanoidArm arm, com.mojang.blaze3d.vertex.PoseStack ms, net.minecraft.client.renderer.SubmitNodeCollector out, int light, CallbackInfo ci) {
		try {
			if (!ShieldHand.active() || !(state instanceof net.minecraft.client.renderer.entity.state.AvatarRenderState ps) || !ShieldHand.self(ps)) return;
			if (ShieldHand.holds(Minecraft.getInstance().player, arm)) ci.cancel();
		} catch (RuntimeException ignored) {}
	}
}
