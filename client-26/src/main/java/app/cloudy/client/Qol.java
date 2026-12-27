package app.cloudy.client;

import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;

/** Komfort-Funktionen von Cloudy Mods: Auto-Sprint, Zoom, Fullbright. */
public final class Qol {
	private static boolean zooming, fb, toggled, active, fovEver, levelDirty;
	private static int savedFov;
	public static volatile boolean fovHit;
	private static float shown = 1f;
	private static long lastFrame, zoomSince;

	/** Aktueller Zoomfaktor (1 = kein Zoom). Wird pro Bild weich nachgefuehrt (zeitbasiert, unabhaengig von FPS und Ticks). Vom FOV-Mixin gelesen. */
	public static float zoomFactor() {
		long now = System.nanoTime();
		float dt = lastFrame == 0 ? 0.016f : Math.min(0.1f, (now - lastFrame) / 1e9f);
		lastFrame = now;
		float target = active ? ModConfig.zoomLevel : 1f;
		shown += (target - shown) * (1f - (float) Math.exp(-dt * 14f));
		if (Math.abs(target - shown) < 0.005f) shown = target;
		return shown;
	}

	/** Gerade gezoomt? (fuer die ruhigere Maus) */
	public static boolean zooming() { return shown > 1.01f; }

	/** Mausrad: bei aktivem Zoom naeher (hoch) oder weiter weg (runter). Gibt true zurueck, wenn das Rad verbraucht wurde. */
	public static boolean scroll(double dy) {
		if (!active || Minecraft.getInstance().gui.screen() != null) return false;
		ModConfig.zoomLevel = Math.max(1.2f, Math.min(30f, ModConfig.zoomLevel * (dy > 0 ? 1.2f : 1f / 1.2f)));
		levelDirty = true;
		return true;
	}

	private static void raw(net.minecraft.client.OptionInstance<Integer> o, int v) {
		try { ((app.cloudy.client.mixin.OptionAccessor) (Object) o).cloudy$setRaw(v); } catch (Throwable t) { try { o.set(Math.max(30, v)); } catch (Throwable ignored) {} }
	}

	/** FOV-Reserve zuruecksetzen (z. B. beim Verlassen der Welt), damit nie ein verstellter FOV-Wert gespeichert bleibt. */
	private static void restoreFov(Minecraft mc) {
		if (zooming) { raw(mc.options.fov(), savedFov); zooming = false; }
	}

	public static void tick(Minecraft mc, KeyMapping zoomKey) {
		if (mc.player == null) { active = false; toggled = false; restoreFov(mc); if (zoomKey != null) while (zoomKey.consumeClick()) {} return; }
		boolean allowed = ModConfig.isOn("zoom") && mc.gui.screen() == null; // Menue offen: Zoom aus (nichts haengt nach)
		if (zoomKey != null) while (zoomKey.consumeClick()) if (allowed && !ModConfig.zoomHold) toggled = !toggled;
		if (!ModConfig.isOn("zoom")) toggled = false;
		boolean zw = allowed && (ModConfig.zoomHold ? zoomKey != null && zoomKey.isDown() : toggled);
		if (zw && !active) zoomSince = System.currentTimeMillis();
		if (!zw && active && levelDirty) { levelDirty = false; ModConfig.save(); } // gescrollte Stufe merken
		active = zw;
		if (fovHit) fovEver = true;
		// Reserve nur, wenn der FOV-Mixin nie gegriffen hat (sonst doppelter Zoom oder Flackern)
		boolean viaOption = !fovEver && shown > 1.001f && System.currentTimeMillis() - zoomSince > 300;
		var fov = mc.options.fov();
		if (viaOption && !zooming) { savedFov = fov.get(); zooming = true; }
		if (zooming) { if (viaOption) raw(fov, Math.max(5, Math.round(savedFov / shown))); else restoreFov(mc); }
		fovHit = false;
		if (ModConfig.isOn("sprint") && mc.player.input != null && mc.player.input.getMoveVector().y > 0 && !mc.player.horizontalCollision && !mc.player.isShiftKeyDown()) mc.player.setSprinting(true);
		boolean want = ModConfig.isOn("fullbright");
		if (want) {
			MobEffectInstance cur = mc.player.getEffect(MobEffects.NIGHT_VISION);
			if (cur == null || cur.getDuration() < 220) mc.player.addEffect(new MobEffectInstance(MobEffects.NIGHT_VISION, 400, 0, false, false));
			fb = true;
		} else if (fb) { mc.player.removeEffect(MobEffects.NIGHT_VISION); fb = false; }
	}
}
