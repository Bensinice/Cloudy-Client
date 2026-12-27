package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;
import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.state.level.FirstPersonHandsAndItemsRenderState;
import net.minecraft.client.renderer.state.level.PlayerRenderState;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

/** Ich-Sicht: mit angelegtem 3D-Schild das flache Minecraft-Schild durch das echte Modell ersetzen. */
@Mixin(net.minecraft.client.renderer.FirstPersonHandsAndItemsRenderer.class)
public abstract class ShieldFirstPersonMixin {
	@Inject(method = "submitArmWithItem", at = @At("HEAD"), cancellable = true, require = 0)
	private void cloudy$shield(PlayerRenderState ps, FirstPersonHandsAndItemsRenderState fs, float a, float b, InteractionHand hand, float swing, ItemStack item, float equip, PoseStack ms, SubmitNodeCollector out, int light, CallbackInfo ci) {
		try {
			if (!item.is(Items.SHIELD) || !ShieldHand.active() || Minecraft.getInstance().player == null) return;
			var buf = new app.cloudy.client.compat.MultiBufferSource(out);
			ShieldHand.firstPerson(Minecraft.getInstance().player, hand, equip, ms, buf, light); buf.endBatch();
			ci.cancel();
		} catch (RuntimeException ignored) {}
	}
}
