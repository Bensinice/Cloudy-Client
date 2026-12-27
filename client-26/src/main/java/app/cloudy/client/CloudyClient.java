package app.cloudy.client;

import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.minecraft.client.KeyMapping;
import app.cloudy.client.compat.GLFW;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import com.mojang.blaze3d.platform.InputConstants;
import java.util.Arrays;
import java.util.List;

/** Einstieg. Cloudy übergibt per -Dcloudy.mods=cape,hud und -Dcloudy.cheats=1, was aktiv ist. */
public class CloudyClient implements ClientModInitializer {
	public static final Logger LOG = LoggerFactory.getLogger("cloudy-client");
	public static boolean TITLE = !"0".equals(System.getProperty("cloudy.title"));
	private static boolean shiftDown;
	public static boolean CAPE, HUD, CHEATS, HUD_FPS, HUD_PING, HUD_ARMOR, HUD_COORDS;
	private static KeyMapping menuKey, reloadKey, cosKey, zoomKey, modsKey, emoteKey, postKey;
	public static String postKeyName() { try { return postKey.getTranslatedKeyMessage().getString(); } catch (Throwable t) { return "Y"; } }
	static KeyMapping spotKey;
	public static boolean STYLE = true;

	private static final java.util.Set<String> WARNED = new java.util.HashSet<>();
	/** Fehler beim Zeichnen nur einmal melden, nicht in jedem Bild. */
	public static void warn(String what, Throwable t) { if (WARNED.add(what)) LOG.warn(what + " nicht verfuegbar", t); }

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
			menuKey = GLFW.key("key.cloudy.menu", GLFW.GLFW_KEY_RIGHT_SHIFT);
			ClientTickEvents.END_CLIENT_TICK.register(mc -> {
				if (mc.player == null || mc.level == null) return;
				while (menuKey.consumeClick()) { if (mc.gui.screen() == null) mc.gui.setScreen(new ClickGui()); }
				try { boolean d = GLFW.glfwGetKey(mc.getWindow().handle(), GLFW.GLFW_KEY_RIGHT_SHIFT) == GLFW.GLFW_PRESS; if (d && !shiftDown && mc.gui.screen() == null) mc.gui.setScreen(new ClickGui()); shiftDown = d; } catch (Throwable ignored) {}
				for (Module m : Modules.all) if (m.enabled) m.tick();
			});
		}
		// F7: Ressourcenpakete und Shader neu laden (neu installierte Pakete ohne Neustart). Mods selbst lassen sich zur Laufzeit nicht nachladen.
		reloadKey = GLFW.key("key.cloudy.reload", GLFW.GLFW_KEY_F7);
		cosKey = GLFW.key("key.cloudy.cosmetics", GLFW.GLFW_KEY_K);
		ClientTickEvents.END_CLIENT_TICK.register(mc -> {
			while (cosKey.consumeClick()) if (mc.gui.screen() == null) mc.gui.setScreen(new CosmeticsScreen(null));
			while (reloadKey.consumeClick()) {
				if (mc.player != null) app.cloudy.client.compat.Mc.msg(net.minecraft.network.chat.Component.literal(Lang.t("Cloudy: reloading lyrics and resources ...")), true);
				try { Lyrics.reload(); } catch (Throwable ignored) {}
				mc.reloadResourcePacks();
			}
		});
		ClientTickEvents.END_CLIENT_TICK.register(mc -> {
			if (TITLE && mc.gui.screen() != null && mc.gui.screen().getClass() == net.minecraft.client.gui.screens.TitleScreen.class) { Theme.load(); mc.gui.setScreen(Sky.on ? new SkyTitleScreen() : new CloudyTitleScreen()); }
		});
		// Ueberschriften und Beschriftungen der Minecraft-Menues in der Cloudy-Schrift
		net.fabricmc.fabric.api.client.screen.v1.ScreenEvents.AFTER_INIT.register((client, screen, sw, sh) -> {
			try {
				if (!Ui.styled()) return;
				for (var w : net.fabricmc.fabric.api.client.screen.v1.Screens.getWidgets(screen)) if (w instanceof net.minecraft.client.gui.components.StringWidget t) {
					var m = t.getMessage(); boolean head = m.getString().equals(screen.getTitle().getString());
					int ow = t.getWidth(); t.setMessage(head ? Ui.title(m) : m.copy().setStyle(Ui.UIFONT.applyTo(m.getStyle()))); if (head) t.setX(t.getX() + (ow - t.getWidth()) / 2);
				}
			} catch (Throwable ignored) {}
		});
		// Vanilla-Menue: oben links ein Knopf, der zurueck zum Cloudy-Menue fuehrt
		net.fabricmc.fabric.api.client.screen.v1.ScreenEvents.AFTER_INIT.register((client, screen, sw, sh) -> {
			if (!TITLE && screen.getClass() == net.minecraft.client.gui.screens.TitleScreen.class) {
				net.fabricmc.fabric.api.client.screen.v1.Screens.getWidgets(screen).add(net.minecraft.client.gui.components.Button.builder(net.minecraft.network.chat.Component.literal("Cloudy menu"), b -> { TITLE = true; client.gui.setScreen(new CloudyTitleScreen()); }).bounds(6, 6, 90, 20).build());
			}
		});
		ClientTickEvents.END_CLIENT_TICK.register(mc -> {
			if (mc.level == null || mc.player == null || (mc.level.getGameTime() % 100) == 0) try { mc.getWindow().setTitle("Minecraft - Cloudy"); } catch (Throwable ignored) {}
		});
		zoomKey = GLFW.key("key.cloudy.zoom", GLFW.GLFW_KEY_C);
		modsKey = GLFW.key("key.cloudy.mods", GLFW.GLFW_KEY_H);
		spotKey = GLFW.key("key.cloudy.spotify", GLFW.GLFW_KEY_I);
		ModConfig.load();
		ClientTickEvents.END_CLIENT_TICK.register(mc -> {
			Hud.pollClicks(mc);
			Qol.tick(mc, zoomKey);
			try { Hotkeys.tick(mc); } catch (Throwable ignored) {}
			while (modsKey.consumeClick()) if (mc.gui.screen() == null) mc.gui.setScreen(new CloudyModsScreen(null));
			while (spotKey.consumeClick()) if (mc.gui.screen() == null) mc.gui.setScreen(new SpotifyScreen(null));
		});
		Cosmetics.init();
		ClientTickEvents.END_CLIENT_TICK.register(mc -> { try { CosmeticNet.tick(mc); } catch (Throwable ignored) {} try { Effects.tick(mc); } catch (Throwable ignored) {} });
		// B: Emote-Rad (gedrueckt halten, Maus auf ein Emote, loslassen – oder klicken)
		emoteKey = GLFW.key("key.cloudy.emotes", GLFW.GLFW_KEY_B);
		// F9 Cinematic-Kamera, F10 Fotomodus, Outfit wechseln und HUD-Editor ohne Standardtaste (in den Steuerungs-Einstellungen belegbar)
		KeyMapping cineKey = GLFW.key("key.cloudy.cinematic", GLFW.GLFW_KEY_F9);
		KeyMapping photoKey = GLFW.key("key.cloudy.photo", GLFW.GLFW_KEY_F10);
		KeyMapping outfitKey = GLFW.key("key.cloudy.outfit", GLFW.GLFW_KEY_UNKNOWN);
		KeyMapping wpKey = GLFW.key("key.cloudy.waypoints", GLFW.GLFW_KEY_J);
		KeyMapping hudKey = GLFW.key("key.cloudy.hudedit", GLFW.GLFW_KEY_UNKNOWN);
		final boolean[] perfDone = {false};
		ClientTickEvents.END_CLIENT_TICK.register(mc -> {
			try {
				if (!perfDone[0]) { perfDone[0] = true; Perf.fromLauncher(); } // Leistungsprofil aus dem Launcher
				while (cineKey.consumeClick()) if (mc.gui.screen() == null) FreeCam.toggleCinematic(mc);
				while (photoKey.consumeClick()) if (mc.gui.screen() == null) PhotoScreen.open(mc);
				while (outfitKey.consumeClick()) { String n = Cosmetics.nextOutfit(); if (mc.player != null) app.cloudy.client.compat.Mc.msg(net.minecraft.network.chat.Component.literal(n != null ? "Outfit: " + n : Lang.t("No outfits saved yet – Shift+click a slot in the cosmetics menu (K)")), true); }
				while (wpKey.consumeClick()) if (mc.gui.screen() == null) mc.gui.setScreen(new WaypointScreen());
				while (hudKey.consumeClick()) if (mc.gui.screen() == null) mc.gui.setScreen(new HudEditorScreen(null));
			} catch (Throwable ignored) {}
		});
		ClientTickEvents.END_CLIENT_TICK.register(mc -> {
			try { Emotes.tick(mc); } catch (Throwable ignored) {}
			while (emoteKey.consumeClick()) if (mc.gui.screen() == null && mc.player != null) mc.gui.setScreen(new EmoteWheelScreen(emoteKey));
		});
		CreamHeist.init();
		net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry.attachElementBefore(net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements.CHAT, net.minecraft.resources.Identifier.fromNamespaceAndPath("cloudy-client", "hud"), g -> Hud.render(app.cloudy.client.compat.GuiGraphics.of(g), g.deltaTracker()));
		try { // Skybox, volumetrische Wolken, Fussspuren, 3D-Lyrics (26.x: alles in einem Schritt uebergeben, Minecraft sortiert nach Reihenfolge)
			net.fabricmc.fabric.api.client.rendering.v1.level.LevelRenderEvents.COLLECT_SUBMITS.register(c -> {
				var ctx = new app.cloudy.client.compat.WorldRenderContext(c.submitNodeCollector(), c.poseStack());
				try { SkyBox.render(ctx); } catch (Throwable t) { warn("Skybox", t); }
				try { CloudyClouds.render(ctx); } catch (Throwable t) { warn("Wolken", t); }
				try { Effects.render(ctx); } catch (Throwable t) { warn("Effekte", t); }
				try { More.world(ctx); } catch (Throwable t) { warn("Helfer", t); }
				try { Lyrics.world(ctx); } catch (Throwable t) { warn("3D-Lyrics", t); }
			});
			net.fabricmc.fabric.api.client.rendering.v1.level.LevelRenderEvents.END_EXTRACTION.register(c -> { try { WorldColors.apply(c.levelState(), c.level()); } catch (Throwable t) { warn("Himmelsfarbe", t); } });
		} catch (Throwable t) { LOG.warn("Skybox/Wolken nicht verfuegbar", t); }
		try { More.init(); ClientTickEvents.END_CLIENT_TICK.register(mc -> { try { More.tick(); } catch (Throwable ignored) {} }); } catch (Throwable t) { LOG.warn("Cloudy: Helfer nicht verfuegbar", t); }
		try { Extras.init(); } catch (Throwable ignored) {}
		try {
			KeyMapping lookKey = GLFW.key("key.cloudy.freelook", GLFW.GLFW_KEY_LEFT_ALT);
			KeyMapping freeKey = GLFW.key("key.cloudy.freecam", GLFW.GLFW_KEY_F6);
			KeyMapping togKey = GLFW.key("key.cloudy.freelook_toggle", GLFW.GLFW_KEY_F8);
			FreeCam.init(lookKey, freeKey, togKey);
		} catch (Throwable t) { LOG.warn("Freelook/Freecam nicht verfuegbar", t); }
		try { // Social: Profilkarte (G), Wolken-Post (Y), /pc /party /post /song
			Social.init();
			KeyMapping profKey = GLFW.key("key.cloudy.profile", GLFW.GLFW_KEY_G);
			postKey = GLFW.key("key.cloudy.post", GLFW.GLFW_KEY_Y);
			ClientTickEvents.END_CLIENT_TICK.register(mc -> {
				while (profKey.consumeClick()) if (mc.gui.screen() == null && ModConfig.isOn("profilecard")) { String n = Social.lookedAt(mc); if (n != null) mc.gui.setScreen(new ProfileScreen(n)); else if (mc.player != null) app.cloudy.client.compat.Mc.msg(net.minecraft.network.chat.Component.literal(Lang.t("Look at a player to open their Cloudy profile")), true); }
				while (postKey.consumeClick()) if (mc.gui.screen() == null && ModConfig.isOn("post")) Social.openMail(mc);
			});
		} catch (Throwable t) { LOG.warn("Social nicht verfuegbar", t); }
		try { SpotifyCmd.init(); } catch (Throwable t) { LOG.warn("Spotify-Befehle nicht verfuegbar", t); }
		LOG.info("Cloudy Client geladen (cape={}, hud={}, cheats={})", CAPE, HUD, CHEATS);
	}
}
