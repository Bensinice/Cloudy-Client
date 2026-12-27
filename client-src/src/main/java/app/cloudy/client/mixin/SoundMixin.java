package app.cloudy.client.mixin;

import app.cloudy.client.Sounds;
import net.minecraft.client.sound.SoundInstance;
import net.minecraft.client.sound.SoundSystem;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** Lautstaerke und Tonhoehe je Geraeusch, und welche Musik gerade laeuft. */
@Mixin(SoundSystem.class)
public abstract class SoundMixin {
	@Inject(method = "getAdjustedVolume(Lnet/minecraft/client/sound/SoundInstance;)F", at = @At("RETURN"), cancellable = true, require = 0)
	private void cloudy$vol(SoundInstance s, CallbackInfoReturnable<Float> ci) { try { float f = Sounds.factor(s.getId().toString(), s.getCategory().getName()); if (f != 1f) ci.setReturnValue(ci.getReturnValue() * f); } catch (Throwable ignored) {} }
	@Inject(method = "getAdjustedPitch", at = @At("RETURN"), cancellable = true, require = 0)
	private void cloudy$pitch(SoundInstance s, CallbackInfoReturnable<Float> ci) { try { float f = Sounds.pitch(s.getId().toString()); if (f != 1f) ci.setReturnValue(ci.getReturnValue() * f); } catch (Throwable ignored) {} }
	@Inject(method = "play(Lnet/minecraft/client/sound/SoundInstance;)V", at = @At("RETURN"), require = 0)
	private void cloudy$played(SoundInstance s, CallbackInfo ci) { try { String c = s.getCategory().getName(); if (c.equals("music")) { if (s.getSound() != null) Sounds.song(s.getSound().getIdentifier().toString()); } else Sounds.heard(s.getId().toString(), c); } catch (Throwable ignored) {} }
}
