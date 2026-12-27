package app.cloudy.client.mixin;

import app.cloudy.client.Emotes;
import net.minecraft.client.render.VertexConsumerProvider;
import net.minecraft.client.render.entity.feature.CapeFeatureRenderer;
import net.minecraft.client.render.entity.feature.FeatureRenderer;
import net.minecraft.client.render.entity.model.PlayerEntityModel;
import net.minecraft.client.render.entity.state.PlayerEntityRenderState;
import net.minecraft.client.util.math.MatrixStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Sitzen, Liegen, Huckepack: der normale Umhang folgt dem Koerper (ab 26.x macht Minecraft das selbst). */
@Mixin(CapeFeatureRenderer.class)
public abstract class CapePoseMixin {
	@Unique private boolean cloudy$moved;
	@Inject(method = "render(Lnet/minecraft/client/util/math/MatrixStack;Lnet/minecraft/client/render/VertexConsumerProvider;ILnet/minecraft/client/render/entity/state/PlayerEntityRenderState;FF)V", at = @At("HEAD"), require = 0)
	private void cloudy$push(MatrixStack m, VertexConsumerProvider v, int light, PlayerEntityRenderState s, float a, float b, CallbackInfo ci) {
		cloudy$moved = Emotes.moved(s); if (!cloudy$moved) return; m.push(); ((PlayerEntityModel) ((FeatureRenderer) (Object) this).getContextModel()).body.rotate(m);
	}
	@Inject(method = "render(Lnet/minecraft/client/util/math/MatrixStack;Lnet/minecraft/client/render/VertexConsumerProvider;ILnet/minecraft/client/render/entity/state/PlayerEntityRenderState;FF)V", at = @At("RETURN"), require = 0)
	private void cloudy$pop(MatrixStack m, VertexConsumerProvider v, int light, PlayerEntityRenderState s, float a, float b, CallbackInfo ci) { if (cloudy$moved) { cloudy$moved = false; m.pop(); } }
}
