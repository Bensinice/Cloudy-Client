package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;

/** Emotes: nach der normalen Pose (Laufen, Schauen) die Emote-Pose darueberlegen. */
@Mixin(net.minecraft.client.model.player.PlayerModel.class)
public abstract class EmoteMixin {
	@Inject(method = "setupAnim(Lnet/minecraft/client/renderer/entity/state/AvatarRenderState;)V", at = @At("TAIL"), require = 0)
	private void cloudy$emote(net.minecraft.client.renderer.entity.state.AvatarRenderState state, CallbackInfo ci) {
		Emotes.pose((net.minecraft.client.model.player.PlayerModel) (Object) this, state);
	}
}
