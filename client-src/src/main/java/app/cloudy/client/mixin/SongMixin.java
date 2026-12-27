package app.cloudy.client.mixin;

import app.cloudy.client.Sounds;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.sound.MusicInstance;
import net.minecraft.registry.entry.RegistryEntry;
import net.minecraft.sound.MusicSound;
import net.minecraft.sound.SoundEvent;
import net.minecraft.util.Identifier;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** Musik passend zum Ort (abschaltbar). */
@Mixin(MinecraftClient.class)
public abstract class SongMixin {
	@Unique private static final java.util.Map<String, MusicInstance> CLOUDY$M = new java.util.HashMap<>();
	@Inject(method = "getMusicInstance", at = @At("RETURN"), cancellable = true, require = 0)
	private void cloudy$place(CallbackInfoReturnable<MusicInstance> ci) { try { String s = Sounds.place(); if (!s.isEmpty()) ci.setReturnValue(CLOUDY$M.computeIfAbsent(s, k -> new MusicInstance(new MusicSound(RegistryEntry.of(SoundEvent.of(Identifier.of(k))), 6000, 12000, false)))); } catch (Throwable ignored) {} }
}
