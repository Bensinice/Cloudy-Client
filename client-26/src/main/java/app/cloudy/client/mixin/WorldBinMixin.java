package app.cloudy.client.mixin;

import app.cloudy.client.Safe;
import net.minecraft.world.level.storage.LevelResource;
import net.minecraft.world.level.storage.LevelStorageSource;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Geloeschte Welten kommen in den Papierkorb, gesperrte bleiben da. */
@Mixin(LevelStorageSource.LevelStorageAccess.class)
public abstract class WorldBinMixin {
	@Inject(method = "deleteLevel", at = @At("HEAD"), cancellable = true, require = 0)
	private void cloudy$bin(CallbackInfo ci) {
		LevelStorageSource.LevelStorageAccess s = (LevelStorageSource.LevelStorageAccess) (Object) this;
		if (Safe.delete(s.getLevelPath(LevelResource.ROOT).normalize(), () -> { try { s.close(); } catch (java.io.IOException e) { throw new RuntimeException(e); } }) == 1) ci.cancel();
	}
}
