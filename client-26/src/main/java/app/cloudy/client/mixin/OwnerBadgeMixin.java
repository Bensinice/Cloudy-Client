package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;
import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.gui.Font;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.entity.state.AvatarRenderState;
import net.minecraft.network.chat.Component;

/** Owner-Abzeichen eine Zeile ueber dem Namensschild. Owner kommt vom Konto-Server (Rang am Cloudy-Konto), nicht vom Spielernamen. Nicht zwingend. */
@Mixin(net.minecraft.client.renderer.entity.player.AvatarRenderer.class)
public abstract class OwnerBadgeMixin {
	@Inject(method = "submitNameDisplay(Lnet/minecraft/client/renderer/entity/state/AvatarRenderState;Lcom/mojang/blaze3d/vertex/PoseStack;Lnet/minecraft/client/renderer/SubmitNodeCollector;Lnet/minecraft/client/renderer/state/level/CameraRenderState;)V", at = @At("TAIL"), require = 0)
	private void cloudy$ownerBadge(AvatarRenderState state, PoseStack ms, SubmitNodeCollector out, net.minecraft.client.renderer.state.level.CameraRenderState cam, CallbackInfo ci) {
		try {
			if (state == null || state.nameTag == null || state.nameTagAttachment == null) return;
			var who = CosmeticNet.entityOf(state); if (who == null) return;
			String name = who.getName().getString(); boolean owner = CosmeticNet.isOwner(name);
			String[] song = Social.songOf(name); // Song-Bubble (Schalter "Song bubbles", Standard aus)
			if (!owner && song == null) return;
			ms.pushPose();
			ms.translate(state.nameTagAttachment.x, state.nameTagAttachment.y + 0.5, state.nameTagAttachment.z);
			ms.rotate(cam.orientation);
			ms.scale(0.025f, -0.025f, 0.025f);
			int bg = (int) (Minecraft.getInstance().options.getBackgroundOpacity(0.25f) * 255f) << 24;
			float y = -12f; // eine Zeile ueber dem Namen
			if (owner) { cloudy$line(ms, out, Component.literal("\u2605 OWNER \u2605").withStyle(s -> s.withColor(0xFF3B4A).withBold(true)), y, bg, state.lightCoords); y -= 12f; }
			if (song != null) { String t = song[0] + (song[1].isEmpty() ? "" : " \u2013 " + song[1]); if (t.length() > 42) t = t.substring(0, 41) + "\u2026"; cloudy$line(ms, out, Component.literal("\u266B " + t).withStyle(s -> s.withColor(0x8CF5C8)), y, bg, state.lightCoords); }
			ms.popPose();
		} catch (Throwable ignored) {}
	}
	@Unique private static void cloudy$line(PoseStack ms, SubmitNodeCollector out, Component t, float y, int bg, int light) {
		float x = -Minecraft.getInstance().font.width(t) / 2f; var s = t.getVisualOrderText();
		out.submitText(ms, x, y, s, false, Font.DisplayMode.SEE_THROUGH, light, 0x40FFFFFF, bg, 0);
		out.submitText(ms, x, y, s, false, Font.DisplayMode.NORMAL, light, 0xFFFFFFFF, 0, 0);
	}
}
