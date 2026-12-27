package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

/** Freelook / Freecam: Kamera von der Blickrichtung des Spielers loesen. Eigene Mixin-Datei (nicht zwingend): schlaegt sie fehl, bleibt das Spiel normal und FreeCam nutzt den Kompatibilitaetsmodus. */
@Mixin(net.minecraft.client.Camera.class)
public abstract class CameraMixin {
	@Shadow protected abstract void setRotation(float yaw, float pitch);
	@Shadow protected abstract void setPosition(double x, double y, double z);
	@Shadow public abstract Entity entity();
	@Shadow private boolean detached;
	@Inject(method = "alignWithEntity", at = @At("TAIL"), require = 0)
	private void cloudy$cam(float td, CallbackInfo ci) {
		try {
			if (!FreeCam.active() || FreeCam.inFallback()) return;
			detached = true; // dein Spieler bleibt sichtbar, die Hand wird ausgeblendet
			FreeCam.mixinHit = true;
			setRotation(FreeCam.yaw(), FreeCam.pitch());
			if (FreeCam.isFree()) { setPosition(FreeCam.fx(), FreeCam.fy(), FreeCam.fz()); return; }
			Vec3 eye = entity().getEyePosition(td);
			Vec3 dir = Vec3.directionFromRotation(FreeCam.pitch(), FreeCam.yaw());
			double dist = 4.0;
			try {
				var hit = entity().level().clip(new ClipContext(eye, eye.subtract(dir.scale(4.0)), ClipContext.Block.VISUAL, ClipContext.Fluid.NONE, entity()));
				if (hit.getType() != HitResult.Type.MISS) dist = Math.max(0.3, hit.getLocation().distanceTo(eye) - 0.3);
			} catch (Throwable ignored) {}
			Vec3 p = eye.subtract(dir.scale(dist));
			setPosition(p.x, p.y, p.z);
		} catch (Throwable ignored) {}
	}
}
