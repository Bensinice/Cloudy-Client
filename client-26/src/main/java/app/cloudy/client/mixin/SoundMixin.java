package app.cloudy.client.mixin;

import app.cloudy.client.Sounds;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.client.sounds.SoundEngine;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** Lautstaerke und Tonhoehe je Geraeusch, und welche Musik gerade laeuft. */
@Mixin(SoundEngine.class)
public abstract class SoundMixin {
	@Inject(method = "calculateVolume(Lnet/minecraft/client/resources/sounds/SoundInstance;)F", at = @At("RETURN"), cancellable = true, require = 0)
	private void cloudy$vol(SoundInstance s, CallbackInfoReturnable<Float> ci) { try { float f = Sounds.factor(s.getIdentifier().toString(), s.getSource().getName()); if (f != 1f) ci.setReturnValue(ci.getReturnValue() * f); } catch (Throwable ignored) {} }
	@Inject(method = "calculatePitch", at = @At("RETURN"), cancellable = true, require = 0)
	private void cloudy$pitch(SoundInstance s, CallbackInfoReturnable<Float> ci) { try { float f = Sounds.pitch(s.getIdentifier().toString()); if (f != 1f) ci.setReturnValue(ci.getReturnValue() * f); } catch (Throwable ignored) {} }
	@Inject(method = "play(Lnet/minecraft/client/resources/sounds/SoundInstance;)Lnet/minecraft/client/sounds/SoundEngine$PlayResult;", at = @At("RETURN"), require = 0)
	private void cloudy$played(SoundInstance s, CallbackInfoReturnable<SoundEngine.PlayResult> ci) { try { String c = s.getSource().getName(); if (c.equals("music")) { if (s.getSound() != null) Sounds.song(s.getSound().getLocation().toString()); } else Sounds.heard(s.getIdentifier().toString(), c); } catch (Throwable ignored) {} }
}
