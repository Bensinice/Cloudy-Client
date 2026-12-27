package app.cloudy.client.mixin;

import app.cloudy.client.Safe;
import net.minecraft.world.level.storage.LevelStorage;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Geloeschte Welten kommen in den Papierkorb, gesperrte bleiben da. */
@Mixin(LevelStorage.Session.class)
public abstract class WorldBinMixin {
	@Inject(method = "deleteSessionLock", at = @At("HEAD"), cancellable = true, require = 0)
	private void cloudy$bin(CallbackInfo ci) {
		LevelStorage.Session s = (LevelStorage.Session) (Object) this;
		if (Safe.delete(s.getDirectory().path(), () -> { try { s.close(); } catch (java.io.IOException e) { throw new RuntimeException(e); } }) == 1) ci.cancel();
	}
}
