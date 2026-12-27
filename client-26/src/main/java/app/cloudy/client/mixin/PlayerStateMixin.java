package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;

/** Merkt sich, zu welchem Spieler ein Render-Zustand gehoert (damit Cosmetics anderer Cloudy-Spieler dem richtigen Namen zugeordnet werden). */
@Mixin(net.minecraft.client.renderer.entity.player.AvatarRenderer.class)
public abstract class PlayerStateMixin {
	@Inject(method = "extractRenderState(Lnet/minecraft/world/entity/Avatar;Lnet/minecraft/client/renderer/entity/state/AvatarRenderState;F)V", at = @At("TAIL"), require = 0)
	private void cloudy$stash(net.minecraft.world.entity.Avatar player, net.minecraft.client.renderer.entity.state.AvatarRenderState state, float tickDelta, CallbackInfo ci) {
		if (player instanceof net.minecraft.client.player.AbstractClientPlayer p) CosmeticNet.stash(state, p);
	}
}
