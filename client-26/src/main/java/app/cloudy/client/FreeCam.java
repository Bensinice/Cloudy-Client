package app.cloudy.client;

import com.mojang.blaze3d.platform.InputConstants;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.minecraft.client.CameraType;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.RemotePlayer;
import net.minecraft.network.chat.Component;

/**
 * Freelook (Taste halten): Kamera kreist 360 Grad um dich, dein Kopf und deine Blickrichtung bewegen sich nicht.
 * Freecam (Taste druecken): freie Kamera, die du mit WASD / Leertaste / Shift durch die Welt fliegst, waehrend dein Spieler stehen bleibt.
 * Beides nutzt eine unsichtbare Kamera-Figur (setCameraEntity); die Mausbewegung wird von deinem Spieler auf diese Figur umgeleitet.
 */
public final class FreeCam {
	private FreeCam() {}

	private static KeyMapping lookKey, freeKey, toggleKey;
	private static boolean toggled;
	private static RemotePlayer cam;
	private static boolean look, free;
	private static float lockYaw, lockPitch, cyaw, cpitch;
	private static double fx, fy, fz;
	private static CameraType prevPersp;
	private static long lastNs;

	public static boolean active() { return look || free || cine || fixed; }
	// Cinematic-Kamera (weiche Fahrt um den Spieler mit Filmbalken) und Fotomodus (freie Kamera ohne HUD, Filter, Screenshot)
	private static boolean cine, photo, hudWas; private static double cang;
	/** Feste Kamera (Stativ, Kamerafahrt): Shots gibt den Ort vor, der Spieler laeuft normal weiter. */
	private static boolean fixed;
	public static boolean fixed() { return fixed; }
	public static void fix(boolean on) { Minecraft mc = Minecraft.getInstance(); if (mc.player == null) return; if (on) { if (active()) stop(mc); begin(mc); fixed = true; } else { fixed = false; } }
	public static void pose(double x, double y, double z, float yaw, float pitch) { fx = x; fy = y; fz = z; cyaw = yaw; cpitch = pitch; }
	public static boolean cinematic() { return cine; }
	public static boolean photoMode() { return photo; }

	/** Vom Kamera-Mixin gelesen. mixinHit zeigt, dass der Mixin laeuft; sonst schaltet FreeCam nach kurzer Zeit auf den Kompatibilitaetsmodus (Kamerafigur) um. */
	public static volatile boolean mixinHit;
	private static int frames;
	private static boolean fallback;
	public static boolean inFallback() { return fallback; }
	public static boolean isFree() { return free || cine || fixed; }
	public static float yaw() { return cyaw; }
	public static float pitch() { return cpitch; }
	public static double fx() { return fx; }
	public static double fy() { return fy; }
	public static double fz() { return fz; }

	public static void init(KeyMapping lk, KeyMapping fk, KeyMapping tk) {
		lookKey = lk; freeKey = fk; toggleKey = tk;
		ClientTickEvents.START_CLIENT_TICK.register(FreeCam::tick);
		try { net.fabricmc.fabric.api.client.rendering.v1.level.LevelRenderEvents.END_EXTRACTION.register(ctx -> frame()); } catch (Throwable t) { CloudyClient.LOG.warn("Freecam-Frame nicht verfuegbar", t); }
	}

	private static void tick(Minecraft mc) {
		try {
			if (mc.player == null || mc.level == null) { if (active()) stop(mc); return; }
			if (photo && !(mc.gui.screen() instanceof PhotoScreen)) stop(mc); // Fotomodus-Fenster geschlossen
			while (freeKey.consumeClick()) {
				if (free) stop(mc);
				else if (ModConfig.isOn("freecam")) { if (look) stop(mc); startFree(mc); }
			}
			while (toggleKey.consumeClick()) {
				if (look) stop(mc);
				else if (!free && ModConfig.isOn("freelook")) { startLook(mc); toggled = true; }
			}
			boolean down = lookKey.isDown() && mc.gui.screen() == null;
			if (down && !look && !free && ModConfig.isOn("freelook")) { startLook(mc); toggled = false; }
			else if (!down && look && !toggled) stop(mc);
			if (free || cine) { // Spielersteuerung sperren: der Spieler bleibt stehen, die Tasten steuern nur die Kamera
				var o = mc.options;
				for (KeyMapping k : new KeyMapping[] {o.keyUp, o.keyDown, o.keyLeft, o.keyRight, o.keyJump, o.keyShift, o.keySprint, o.keyAttack, o.keyUse}) { k.setDown(false); while (k.consumeClick()) { } }
			}
		} catch (Throwable t) { fail(mc, "tick", t); }
	}

	/** Fehler nicht verschlucken: ins Log und als Meldung im Spiel zeigen, damit man sieht, woran es liegt. */
	private static void fail(Minecraft mc, String where, Throwable t) {
		CloudyClient.LOG.warn("Freelook/Freecam Fehler in " + where, t);
		try { if (mc.player != null) app.cloudy.client.compat.Mc.msg(Component.literal("Cloudy Freelook/Freecam Fehler (" + where + "): " + t), false); } catch (Throwable ignored) {}
		try { stop(mc); } catch (Throwable ignored) {}
	}

	private static void begin(Minecraft mc) {
		cam = null; fallback = false; mixinHit = false; frames = 0;
		lockYaw = mc.player.getYRot(); lockPitch = mc.player.getXRot();
		cyaw = lockYaw; cpitch = lockPitch;
		lastNs = System.nanoTime();
	}

	private static void startLook(Minecraft mc) {
		begin(mc);
		look = true;
		app.cloudy.client.compat.Mc.msg(Component.literal(Lang.t("Freelook on (press the key again to turn it off)")), true);
	}

	private static void startFree(Minecraft mc) {
		begin(mc);
		free = true;
		fx = mc.player.getX(); fy = mc.player.getEyeY(); fz = mc.player.getZ();
		app.cloudy.client.compat.Mc.msg(Component.literal(Lang.t("Freecam: fly with WASD / Space / Shift, Ctrl is faster. Same key again = back")), true);
	}

	/** Taste fuer die Cinematic-Kamera: an/aus. */
	public static void toggleCinematic(Minecraft mc) {
		if (mc.player == null) return;
		if (cine) { stop(mc); return; }
		if (active()) stop(mc);
		begin(mc); cine = true; cang = Math.toRadians(mc.player.getYRot()) + Math.PI; // vorne starten
		hudWas = app.cloudy.client.compat.Mc.hidden(); app.cloudy.client.compat.Mc.hide(true);
		place3(mc, 0f);
	}

	/** Fotomodus: freie Kamera ab der aktuellen Blickposition, HUD aus; das Fenster PhotoScreen steuert Filter und Ausloeser. */
	public static void startPhoto(Minecraft mc) {
		if (mc.player == null) return;
		if (active()) stop(mc);
		begin(mc); free = true; photo = true;
		fx = mc.player.getX(); fy = mc.player.getEyeY(); fz = mc.player.getZ();
		hudWas = app.cloudy.client.compat.Mc.hidden(); app.cloudy.client.compat.Mc.hide(true);
	}

	public static void endPhoto(Minecraft mc) { if (photo) stop(mc); }

	/** Im Fotomodus mit gedrueckter Maus drehen (der Mauszeiger ist sichtbar). */
	public static void turn(double dx, double dy) { cyaw += (float) dx * 0.25f; cpitch = Math.max(-90f, Math.min(90f, cpitch + (float) dy * 0.25f)); }

	private static void place3(Minecraft mc, float dt) {
		var p = mc.player; if (p == null) return;
		cang += dt * 0.32; // ca. 20 s pro Runde
		double tx = p.getX(), ty = p.getEyeY() - 0.15, tz = p.getZ(), r = 4.2, h = 0.9 + 0.35 * Math.sin(cang * 0.5);
		fx = tx + Math.sin(cang) * r; fz = tz + Math.cos(cang) * r; fy = ty + h;
		double dx = tx - fx, dy = ty - fy, dz = tz - fz, hd = Math.sqrt(dx * dx + dz * dz);
		cyaw = (float) Math.toDegrees(Math.atan2(-dx, dz)); cpitch = (float) Math.toDegrees(-Math.atan2(dy, hd));
	}

	private static void stop(Minecraft mc) {
		boolean wasFree = free;
		if (cine || photo) { app.cloudy.client.compat.Mc.hide(hudWas); wasFree = false; }
		cine = false; photo = false; fixed = false;
		look = false; free = false; toggled = false;
		if (mc.player != null) {
			mc.player.setYRot(lockYaw); mc.player.setXRot(lockPitch);
			if (fallback) mc.setCameraEntity(mc.player);
		}
		if (fallback && prevPersp != null) mc.options.setCameraType(prevPersp);
		prevPersp = null; cam = null; fallback = false;
		if (wasFree && mc.player != null) app.cloudy.client.compat.Mc.msg(Component.literal(Lang.t("Freecam off")), true);
	}

	/** Kompatibilitaetsmodus: falls der Kamera-Mixin nicht greift, wird eine unsichtbare Kamerafigur genutzt. */
	private static void activateFallback(Minecraft mc) {
		fallback = true;
		cam = new RemotePlayer(mc.level, mc.player.getGameProfile());
		cam.setInvisible(true);
		prevPersp = mc.options.getCameraType();
		mc.options.setCameraType(free || cine ? CameraType.FIRST_PERSON : CameraType.THIRD_PERSON_BACK);
		if (free) fy = mc.player.getEyeY() - cam.getEyeHeight();
		place(mc);
		mc.setCameraEntity(cam);
	}

	private static void place(Minecraft mc) {
		if (cam == null) return;
		if (free || cine) {
			cam.xo = fx; cam.yo = fy; cam.zo = fz;
			cam.setPos(fx, fy, fz);
		} else {
			var p = mc.player;
			cam.xo = p.xo; cam.yo = p.yo; cam.zo = p.zo;
			cam.setPos(p.getX(), p.getY(), p.getZ());
		}
		cam.setYRot(cyaw); cam.setXRot(cpitch);
		cam.yRotO = cyaw; cam.xRotO = cpitch;
	}

	/** Pro Bild: Mausbewegung auf die Kamera umleiten, Kamera bewegen. */
	private static void frame() {
		if (fixed) { Shots.frame(); return; }
		Minecraft mc = Minecraft.getInstance();
		try {
			if (!active() || mc.player == null) return;
			if (!fallback && !mixinHit && ++frames == 12) activateFallback(mc);
			long now = System.nanoTime();
			float dt = Math.min(0.1f, (now - lastNs) / 1e9f);
			lastNs = now;
			boolean ui = mc.gui.screen() == null || mc.gui.screen() instanceof PhotoScreen;
			if (cine) { place3(mc, dt); mc.player.setYRot(lockYaw); mc.player.setXRot(lockPitch); mc.player.yRotO = lockYaw; mc.player.xRotO = lockPitch; if (cam != null) place(mc); return; }
			if (mc.gui.screen() == null) {
				cyaw += mc.player.getYRot() - lockYaw;
				cpitch = Math.max(-90f, Math.min(90f, cpitch + (mc.player.getXRot() - lockPitch)));
			}
			mc.player.setYRot(lockYaw); mc.player.setXRot(lockPitch);
			mc.player.yRotO = lockYaw; mc.player.xRotO = lockPitch;
			if (free && ui) {
				long w = mc.getWindow().handle();
				var o = mc.options;
				double yr = Math.toRadians(cyaw), pr = Math.toRadians(cpitch);
				double fwdX = -Math.sin(yr) * Math.cos(pr), fwdY = -Math.sin(pr), fwdZ = Math.cos(yr) * Math.cos(pr);
				double rtX = -Math.cos(yr), rtZ = -Math.sin(yr);
				double f = (down(w, o.keyUp) ? 1 : 0) - (down(w, o.keyDown) ? 1 : 0), s = (down(w, o.keyRight) ? 1 : 0) - (down(w, o.keyLeft) ? 1 : 0), u = (down(w, o.keyJump) ? 1 : 0) - (down(w, o.keyShift) ? 1 : 0);
				double sp = (photo ? (down(w, o.keySprint) ? 9 : 2.5) : down(w, o.keySprint) ? 40 : 14) * dt; // Fotomodus: langsam und genau
				fx += (fwdX * f + rtX * s) * sp; fy += (fwdY * f + u) * sp; fz += (fwdZ * f + rtZ * s) * sp;
			}
			if (cam != null) place(mc);
		} catch (Throwable t) { fail(mc, "frame", t); }
	}

	private static boolean down(long w, KeyMapping k) {
		try {
			int s = app.cloudy.client.compat.Mc.bound(k);
			return s > 0 && InputConstants.isKeyDown(s);
		} catch (Throwable t) { return false; }
	}
}
