package app.cloudy.client;

import app.cloudy.client.compat.GLFW;
import com.mojang.blaze3d.platform.InputConstants;
import java.util.HashMap;
import java.util.Map;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.network.chat.Component;

/** Eigene Tastenkuerzel fuer Cloudy-Mods: schalten einen Mod im Spiel an oder aus. Belegungen, die mit Minecraft-Tasten oder anderen Mods kollidieren, werden abgelehnt. */
public final class Hotkeys {
	private Hotkeys() {}
	private static final Map<String, Boolean> down = new HashMap<>();

	public static void tick(Minecraft mc) {
		try { Waypoints.tick(); Minimap.tick(); HudProfiles.tick(); } catch (Throwable ignored) {}
		try { Timer.tick(mc); } catch (Throwable ignored) {}
		try { QuestStats.tick(mc); } catch (Throwable ignored) {}
		if (mc.player == null || mc.gui.screen() != null) { down.clear(); return; }
		long w = mc.getWindow().handle();
		for (var e : ModConfig.keys.entrySet()) {
			boolean d = GLFW.glfwGetKey(w, e.getValue()) == GLFW.GLFW_PRESS, was = down.getOrDefault(e.getKey(), false);
			down.put(e.getKey(), d);
			if (d && !was) {
				if (e.getKey().equals("timer.reset")) { Timer.reset(); app.cloudy.client.compat.Mc.msg(Component.literal(Lang.t("Timer: reset")), true); continue; }
				if (e.getKey().equals("timer")) { Timer.toggle(); app.cloudy.client.compat.Mc.msg(Component.literal(Lang.t("Timer: " + (Timer.running ? "started" : "stopped"))), true); continue; }
				boolean now = !ModConfig.isOn(e.getKey());
				ModConfig.set(e.getKey(), now);
				String n = e.getKey();
				for (var df : ModConfig.DEFS) if (df.id().equals(e.getKey())) n = df.name();
				app.cloudy.client.compat.Mc.msg(Component.literal(Lang.t(n + ": " + (now ? "ON" : "OFF"))), true);
			}
		}
	}

	/** null = frei, sonst Grund der Ablehnung. */
	public static String conflict(String modId, int code) {
		if (code == GLFW.GLFW_KEY_ESCAPE) return "Escape is reserved";
		for (var e : ModConfig.keys.entrySet()) if (e.getValue() == code && !e.getKey().equals(modId)) {
			String n = e.getKey();
			for (var df : ModConfig.DEFS) if (df.id().equals(e.getKey())) n = df.name();
			return "Already used by " + n;
		}
		try {
			for (KeyMapping k : Minecraft.getInstance().options.keyMappings) {
				if (GLFW.fromScan(app.cloudy.client.compat.Mc.bound(k)) == code) return "Used by Minecraft: " + Component.translatable(k.getName()).getString();
			}
		} catch (Throwable ignored) {}
		return null;
	}
}
