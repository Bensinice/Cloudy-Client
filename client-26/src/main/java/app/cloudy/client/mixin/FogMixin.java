package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;

/** Nebel: aus, eigene Farbe, Entfernung. Das Nebel-Objekt wird ohne feste Klassennamen neu aufgebaut, damit es auf verschiedenen Versionen laeuft. */
@Mixin(net.minecraft.client.renderer.fog.FogRenderer.class)
public abstract class FogMixin {
	@Unique private static final float[] DIST = {0.5f, 0.75f, 1f, 1.5f, 2f};
	@Inject(method = "setupFog", at = @At("RETURN"), require = 0)
	private void cloudy$fog(CallbackInfoReturnable<net.minecraft.client.renderer.fog.FogData> cir) {
		try {
			var f = cir.getReturnValue(); if (f == null) return;
			if (f.environmentalEnd < 30f) return; // Wasser-, Lava- und Blindheitsnebel bleiben unveraendert
			if (SkyBox.active() && f.color != null) { int c = SkyBox.horizon; f.color.set((c >> 16 & 255) / 255f, (c >> 8 & 255) / 255f, (c & 255) / 255f, f.color.w); } // Skybox: Nebel in der Horizontfarbe, keine Kante
			if (!ModConfig.isOn("sky")) return;
			if (ModConfig.fogMode == 1) { f.environmentalStart = f.renderDistanceStart = 1e9f; f.environmentalEnd = f.renderDistanceEnd = 2e9f; }
			else if (ModConfig.fogDist != 2) { float d = DIST[Math.max(0, Math.min(4, ModConfig.fogDist))]; f.environmentalStart *= d; f.environmentalEnd *= d; f.renderDistanceStart *= d; f.renderDistanceEnd *= d; }
			if (ModConfig.fogMode == 2 && f.color != null && !SkyBox.active()) {
				int c = ModConfig.lcol(ModConfig.fogCol, 4); var v = f.color;
				float k = Math.min(1f, Math.max(0.15f, Math.max(v.x, Math.max(v.y, v.z)) / 0.75f)); // Nacht bleibt dunkel
				v.set((c >> 16 & 255) / 255f * k, (c >> 8 & 255) / 255f * k, (c & 255) / 255f * k, v.w);
			}
		} catch (Throwable ignored) {}
	}
}
