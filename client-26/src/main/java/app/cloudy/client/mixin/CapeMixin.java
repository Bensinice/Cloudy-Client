package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.world.entity.player.PlayerSkin;

/** Ersetzt nur für dich selbst den Umhang (clientseitig, andere sehen ihn nicht). */
@Mixin(AbstractClientPlayer.class)
public abstract class CapeMixin {
	@Inject(method = "getSkin", at = @At("RETURN"), cancellable = true)
	private void cloudy$cape(CallbackInfoReturnable<PlayerSkin> cir) {
		AbstractClientPlayer self = (AbstractClientPlayer) (Object) this;
		Minecraft mc = Minecraft.getInstance();
		if (mc.player == null) return;
		if (!self.getUUID().equals(mc.player.getUUID())) { // andere Cloudy-Spieler: Texturumhang aus dem Mod
			try {
				String[] eq = app.cloudy.client.CosmeticNet.get(self.getName().getString());
				net.minecraft.resources.Identifier ot = eq != null && eq[0] != null ? app.cloudy.client.Cosmetics.capeTex(eq[0]) : null;
				if (ot != null) { PlayerSkin o = cir.getReturnValue(); cir.setReturnValue(cape(o, ot)); }
			} catch (Throwable ignored) {}
			return;
		}
		String acc = app.cloudy.client.Acc.cape(); if (acc != null) { PlayerSkin o = cir.getReturnValue(); cir.setReturnValue(cape(o, net.minecraft.resources.Identifier.fromNamespaceAndPath("cloudy-client", "dyn/" + acc))); return; }
		net.minecraft.resources.Identifier mine = app.cloudy.client.Cosmetics.capeTex(app.cloudy.client.Cosmetics.cape);
		if (mine != null) { PlayerSkin o = cir.getReturnValue(); cir.setReturnValue(cape(o, mine)); return; }
		if (app.cloudy.client.ZZ4.handles(app.cloudy.client.Cosmetics.cape)) { // Z4-Umhang wird als 3D-Modell gezeichnet: den normalen Umhang ausblenden
			PlayerSkin o = cir.getReturnValue();
			cir.setReturnValue(cape(o, null));
			return;
		}
		net.minecraft.resources.Identifier cape = CapeManager.get();
		if (cape == null) return;
		PlayerSkin o = cir.getReturnValue();
		cir.setReturnValue(cape(o, cape));
	}
	@Unique private static PlayerSkin cape(PlayerSkin o, net.minecraft.resources.Identifier c) { return new PlayerSkin(o.body(), c == null ? null : new net.minecraft.core.ClientAsset.ResourceTexture(c, c), o.elytra(), o.model(), o.secure()); }
}
