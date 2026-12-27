package app.cloudy.client.mixin;

import app.cloudy.client.Sounds;
import net.minecraft.client.Minecraft;
import net.minecraft.core.Holder;
import net.minecraft.sounds.Music;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.resources.Identifier;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** Musik passend zum Ort (abschaltbar). */
@Mixin(Minecraft.class)
public abstract class SongMixin {
	@Unique private static final java.util.Map<String, Music> CLOUDY$M = new java.util.HashMap<>();
	@Inject(method = "getSituationalMusic", at = @At("RETURN"), cancellable = true, require = 0)
	private void cloudy$place(CallbackInfoReturnable<Music> ci) { try { String s = Sounds.place(); if (!s.isEmpty()) ci.setReturnValue(CLOUDY$M.computeIfAbsent(s, k -> new Music(Holder.direct(SoundEvent.createVariableRangeEvent(Identifier.parse(k))), 6000, 12000, false))); } catch (Throwable ignored) {} }
}
