package app.cloudy.client;

import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.rendering.v1.HudRenderCallback;
import net.minecraft.client.option.KeyBinding;
import net.minecraft.client.util.InputUtil;
import org.lwjgl.glfw.GLFW;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.Arrays;
import java.util.List;

/** Einstieg. Cloudy übergibt per -Dcloudy.mods=cape,hud und -Dcloudy.cheats=1, was aktiv ist. */
public class CloudyClient implements ClientModInitializer {
	public static final Logger LOG = LoggerFactory.getLogger("cloudy-client");
	public static boolean TITLE = !"0".equals(System.getProperty("cloudy.title"));
	private static boolean shiftDown;
	public static boolean CAPE, HUD, CHEATS, HUD_FPS, HUD_PING, HUD_ARMOR, HUD_COORDS;
	private static KeyBinding menuKey, reloadKey, cosKey, zoomKey, modsKey, emoteKey, postKey;
	public static String postKeyName() { try { return postKey.getBoundKeyLocalizedText().getString(); } catch (Throwable t) { return "Y"; } }
	static KeyBinding spotKey;
	public static boolean STYLE = true;

	@Override
	public void onInitializeClient() {
		List<String> mods = Arrays.asList(System.getProperty("cloudy.mods", "").split(","));
		CAPE = mods.contains("cape");
		List<String> hud = Arrays.asList(System.getProperty("cloudy.hud", "").split(","));
		HUD_FPS = hud.contains("fps");
		HUD_PING = hud.contains("ping");
		HUD_ARMOR = hud.contains("armor");
		HUD_COORDS = hud.contains("coords");
		HUD = mods.contains("hud") || HUD_FPS || HUD_PING || HUD_ARMOR || HUD_COORDS;
		if (mods.contains("hud") && System.getProperty("cloudy.hud") == null) HUD_FPS = HUD_COORDS = true;
		CHEATS = "1".equals(System.getProperty("cloudy.cheats"));

		if (CHEATS) {
			Modules.init();
			menuKey = KeyBindingHelper.registerKeyBinding(
				new KeyBinding("key.cloudy.menu", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_RIGHT_SHIFT, "category.cloudy"));
			ClientTickEvents.END_CLIENT_TICK.register(mc -> {
				if (mc.player == null || mc.world == null) return;
				while (menuKey.wasPressed()) { if (mc.currentScreen == null) mc.setScreen(new ClickGui()); }
				try { boolean d = GLFW.glfwGetKey(mc.getWindow().getHandle(), GLFW.GLFW_KEY_RIGHT_SHIFT) == GLFW.GLFW_PRESS; if (d && !shiftDown && mc.currentScreen == null) mc.setScreen(new ClickGui()); shiftDown = d; } catch (Throwable ignored) {}
				for (Module m : Modules.all) if (m.enabled) m.tick();
			});
		}
		// F7: Ressourcenpakete und Shader neu laden (neu installierte Pakete ohne Neustart). Mods selbst lassen sich zur Laufzeit nicht nachladen.
		reloadKey = KeyBindingHelper.registerKeyBinding(new KeyBinding("key.cloudy.reload", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_F7, "category.cloudy"));
		cosKey = KeyBindingHelper.registerKeyBinding(new KeyBinding("key.cloudy.cosmetics", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_K, "category.cloudy"));
		ClientTickEvents.END_CLIENT_TICK.register(mc -> {
			while (cosKey.wasPressed()) if (mc.currentScreen == null) mc.setScreen(new CosmeticsScreen(null));
			while (reloadKey.wasPressed()) {
				if (mc.player != null) mc.player.sendMessage(net.minecraft.text.Text.literal(Lang.t("Cloudy: reloading lyrics and resources ...")), true);
				try { Lyrics.reload(); } catch (Throwable ignored) {}
				mc.reloadResources();
			}
		});
		ClientTickEvents.END_CLIENT_TICK.register(mc -> {
			if (TITLE && mc.currentScreen != null && mc.currentScreen.getClass() == net.minecraft.client.gui.screen.TitleScreen.class) { Theme.load(); mc.setScreen(Sky.on ? new SkyTitleScreen() : new CloudyTitleScreen()); }
		});
		// Ueberschriften und Beschriftungen der Minecraft-Menues in der Cloudy-Schrift
		net.fabricmc.fabric.api.client.screen.v1.ScreenEvents.AFTER_INIT.register((client, screen, sw, sh) -> {
			try {
				if (!Ui.styled()) return;
				for (var w : net.fabricmc.fabric.api.client.screen.v1.Screens.getButtons(screen)) if (w instanceof net.minecraft.client.gui.widget.TextWidget t) {
					var m = t.getMessage(); boolean head = m.getString().equals(screen.getTitle().getString());
					var n = head ? Ui.title(m) : m.copy().setStyle(Ui.UIFONT.withParent(m.getStyle())); int ow = t.getWidth(), nw = Math.max(head ? 0 : ow, client.textRenderer.getWidth(n) + 2);
					t.setMessage(n); t.setWidth(nw); if (head) t.setX(t.getX() + (ow - nw) / 2);
				}
			} catch (Throwable ignored) {}
		});
		// Vanilla-Menue: oben links ein Knopf, der zurueck zum Cloudy-Menue fuehrt
		net.fabricmc.fabric.api.client.screen.v1.ScreenEvents.AFTER_INIT.register((client, screen, sw, sh) -> {
			if (!TITLE && screen.getClass() == net.minecraft.client.gui.screen.TitleScreen.class) {
				net.fabricmc.fabric.api.client.screen.v1.Screens.getButtons(screen).add(net.minecraft.client.gui.widget.ButtonWidget.builder(net.minecraft.text.Text.literal("Cloudy menu"), b -> { TITLE = true; client.setScreen(new CloudyTitleScreen()); }).dimensions(6, 6, 90, 20).build());
			}
		});
		ClientTickEvents.END_CLIENT_TICK.register(mc -> {
			if (mc.world == null || mc.player == null || (mc.world.getTime() % 100) == 0) try { mc.getWindow().setTitle("Minecraft - Cloudy"); } catch (Throwable ignored) {}
		});
		zoomKey = KeyBindingHelper.registerKeyBinding(new KeyBinding("key.cloudy.zoom", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_C, "category.cloudy"));
		modsKey = KeyBindingHelper.registerKeyBinding(new KeyBinding("key.cloudy.mods", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_H, "category.cloudy"));
		spotKey = KeyBindingHelper.registerKeyBinding(new KeyBinding("key.cloudy.spotify", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_I, "category.cloudy"));
		ModConfig.load();
		ClientTickEvents.END_CLIENT_TICK.register(mc -> {
			Hud.pollClicks(mc);
			Qol.tick(mc, zoomKey);
			try { Hotkeys.tick(mc); } catch (Throwable ignored) {}
			while (modsKey.wasPressed()) if (mc.currentScreen == null) mc.setScreen(new CloudyModsScreen(null));
			while (spotKey.wasPressed()) if (mc.currentScreen == null) mc.setScreen(new SpotifyScreen(null));
		});
		Cosmetics.init();
		ClientTickEvents.END_CLIENT_TICK.register(mc -> { try { CosmeticNet.tick(mc); } catch (Throwable ignored) {} try { Effects.tick(mc); } catch (Throwable ignored) {} });
		// B: Emote-Rad (gedrueckt halten, Maus auf ein Emote, loslassen – oder klicken)
		emoteKey = KeyBindingHelper.registerKeyBinding(new KeyBinding("key.cloudy.emotes", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_B, "category.cloudy"));
		// F9 Cinematic-Kamera, F10 Fotomodus, Outfit wechseln und HUD-Editor ohne Standardtaste (in den Steuerungs-Einstellungen belegbar)
		KeyBinding cineKey = KeyBindingHelper.registerKeyBinding(new KeyBinding("key.cloudy.cinematic", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_F9, "category.cloudy"));
		KeyBinding photoKey = KeyBindingHelper.registerKeyBinding(new KeyBinding("key.cloudy.photo", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_F10, "category.cloudy"));
		KeyBinding outfitKey = KeyBindingHelper.registerKeyBinding(new KeyBinding("key.cloudy.outfit", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_UNKNOWN, "category.cloudy"));
		KeyBinding wpKey = KeyBindingHelper.registerKeyBinding(new KeyBinding("key.cloudy.waypoints", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_J, "category.cloudy"));
		KeyBinding hudKey = KeyBindingHelper.registerKeyBinding(new KeyBinding("key.cloudy.hudedit", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_UNKNOWN, "category.cloudy"));
		final boolean[] perfDone = {false};
		ClientTickEvents.END_CLIENT_TICK.register(mc -> {
			try {
				if (!perfDone[0]) { perfDone[0] = true; Perf.fromLauncher(); } // Leistungsprofil aus dem Launcher
				while (cineKey.wasPressed()) if (mc.currentScreen == null) FreeCam.toggleCinematic(mc);
				while (photoKey.wasPressed()) if (mc.currentScreen == null) PhotoScreen.open(mc);
				while (outfitKey.wasPressed()) { String n = Cosmetics.nextOutfit(); if (mc.player != null) mc.player.sendMessage(net.minecraft.text.Text.literal(n != null ? "Outfit: " + n : Lang.t("No outfits saved yet – Shift+click a slot in the cosmetics menu (K)")), true); }
				while (wpKey.wasPressed()) if (mc.currentScreen == null) mc.setScreen(new WaypointScreen());
				while (hudKey.wasPressed()) if (mc.currentScreen == null) mc.setScreen(new HudEditorScreen(null));
			} catch (Throwable ignored) {}
		});
		ClientTickEvents.END_CLIENT_TICK.register(mc -> {
			try { Emotes.tick(mc); } catch (Throwable ignored) {}
			while (emoteKey.wasPressed()) if (mc.currentScreen == null && mc.player != null) mc.setScreen(new EmoteWheelScreen(emoteKey));
		});
		CreamHeist.init();
		HudRenderCallback.EVENT.register(Hud::render);
		try { net.fabricmc.fabric.api.client.rendering.v1.WorldRenderEvents.AFTER_TRANSLUCENT.register(ctx -> { try { Lyrics.world(ctx); } catch (Throwable ignored) {} }); } catch (Throwable t) { LOG.warn("3D-Lyrics nicht verfuegbar", t); }
		try { // Skybox (vor den Entities, nur wo Himmel ist) und volumetrische Wolken
			net.fabricmc.fabric.api.client.rendering.v1.WorldRenderEvents.BEFORE_ENTITIES.register(ctx -> { try { SkyBox.render(ctx); } catch (Throwable ignored) {} });
			net.fabricmc.fabric.api.client.rendering.v1.WorldRenderEvents.AFTER_ENTITIES.register(ctx -> { try { CloudyClouds.render(ctx); } catch (Throwable ignored) {} try { Effects.render(ctx); } catch (Throwable ignored) {} try { More.world(ctx); } catch (Throwable ignored) {} });
		} catch (Throwable t) { LOG.warn("Skybox/Wolken nicht verfuegbar", t); }
		try { More.init(); ClientTickEvents.END_CLIENT_TICK.register(mc -> { try { More.tick(); } catch (Throwable ignored) {} }); } catch (Throwable t) { LOG.warn("Cloudy: Helfer nicht verfuegbar", t); }
		try { Extras.init(); } catch (Throwable ignored) {}
		try {
			KeyBinding lookKey = KeyBindingHelper.registerKeyBinding(new KeyBinding("key.cloudy.freelook", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_LEFT_ALT, "category.cloudy"));
			KeyBinding freeKey = KeyBindingHelper.registerKeyBinding(new KeyBinding("key.cloudy.freecam", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_F6, "category.cloudy"));
			KeyBinding togKey = KeyBindingHelper.registerKeyBinding(new KeyBinding("key.cloudy.freelook_toggle", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_F8, "category.cloudy"));
			FreeCam.init(lookKey, freeKey, togKey);
		} catch (Throwable t) { LOG.warn("Freelook/Freecam nicht verfuegbar", t); }
		try { // Social: Profilkarte (G), Wolken-Post (Y), /pc /party /post /song
			Social.init();
			KeyBinding profKey = KeyBindingHelper.registerKeyBinding(new KeyBinding("key.cloudy.profile", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_G, "category.cloudy"));
			postKey = KeyBindingHelper.registerKeyBinding(new KeyBinding("key.cloudy.post", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_Y, "category.cloudy"));
			ClientTickEvents.END_CLIENT_TICK.register(mc -> {
				while (profKey.wasPressed()) if (mc.currentScreen == null && ModConfig.isOn("profilecard")) { String n = Social.lookedAt(mc); if (n != null) mc.setScreen(new ProfileScreen(n)); else if (mc.player != null) mc.player.sendMessage(net.minecraft.text.Text.literal(Lang.t("Look at a player to open their Cloudy profile")), true); }
				while (postKey.wasPressed()) if (mc.currentScreen == null && ModConfig.isOn("post")) Social.openMail(mc);
			});
		} catch (Throwable t) { LOG.warn("Social nicht verfuegbar", t); }
		try { SpotifyCmd.init(); } catch (Throwable t) { LOG.warn("Spotify-Befehle nicht verfuegbar", t); }
		LOG.info("Cloudy Client geladen (cape={}, hud={}, cheats={})", CAPE, HUD, CHEATS);
	}
}
