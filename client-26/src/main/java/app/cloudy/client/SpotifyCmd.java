package app.cloudy.client;

import com.mojang.brigadier.Command;
import net.fabricmc.fabric.api.client.command.v2.ClientCommands;
import net.fabricmc.fabric.api.client.command.v2.ClientCommandRegistrationCallback;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.ClickEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.HoverEvent;
import net.minecraft.network.chat.MutableComponent;
import com.mojang.brigadier.arguments.IntegerArgumentType;

import java.nio.file.Files;
import java.nio.file.Path;

/** Chat-Befehle fuer Spotify: /pause, /resume, /skip, /prev und /playlist (Uebersicht, Songs, Abspielen). Der Befehl wird in eine Datei geschrieben, die der Launcher ausfuehrt (-Dcloudy.cmd). */
public final class SpotifyCmd {
	private SpotifyCmd() {}

	private static boolean chatWait;
	private static int page;

	public static void init() {
		ClientCommandRegistrationCallback.EVENT.register((dispatcher, registryAccess) -> {
			reg(dispatcher, "pause", "Spotify pausiert");
			reg(dispatcher, "resume", "Spotify spielt weiter");
			reg(dispatcher, "skip", "Naechster Song");
			reg(dispatcher, "prev", "Vorheriger Song");
			// /playlist: Uebersicht -> Playlist anklicken -> Songs -> Song anklicken -> Wiedergabe
			dispatcher.register(ClientCommands.literal("playlist")
				.executes(ctx -> { listPlaylists(); return Command.SINGLE_SUCCESS; })
				.then(ClientCommands.literal("open").then(ClientCommands.argument("n", IntegerArgumentType.integer(1)).executes(ctx -> { openNr(IntegerArgumentType.getInteger(ctx, "n")); return Command.SINGLE_SUCCESS; })))
				.then(ClientCommands.literal("play").then(ClientCommands.argument("n", IntegerArgumentType.integer(1)).executes(ctx -> { playNr(IntegerArgumentType.getInteger(ctx, "n")); return Command.SINGLE_SUCCESS; })))
				.then(ClientCommands.literal("page").then(ClientCommands.argument("n", IntegerArgumentType.integer(1)).executes(ctx -> { page = IntegerArgumentType.getInteger(ctx, "n") - 1; showSongs(); return Command.SINGLE_SUCCESS; })))
				.then(ClientCommands.literal("all").executes(ctx -> { SpotifyData.Pl p = SpotifyData.current(); if (p == null) say(Component.literal("Open a playlist first: /playlist").withStyle(ChatFormatting.GRAY)); else if (SpotifyData.playAll(p)) say(Component.literal("\u266B Playing " + p.name()).withStyle(ChatFormatting.GREEN)); else noLauncher(); return Command.SINGLE_SUCCESS; }))
				.then(ClientCommands.literal("next").executes(ctx -> { if (send("skip")) say(Component.literal("\u266B Next song").withStyle(ChatFormatting.GREEN)); else noLauncher(); return Command.SINGLE_SUCCESS; }))
				.then(ClientCommands.literal("prev").executes(ctx -> { if (send("prev")) say(Component.literal("\u266B Previous song").withStyle(ChatFormatting.GREEN)); else noLauncher(); return Command.SINGLE_SUCCESS; })));
		});
		// Songs erscheinen, sobald der Launcher sie geliefert hat
		net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents.END_CLIENT_TICK.register(mc -> {
			if (!chatWait) return;
			SpotifyData.read();
			if (SpotifyData.trLoading) return;
			chatWait = false; page = 0; showSongs();
		});
	}

	private static void say(Component t) { var mc = net.minecraft.client.Minecraft.getInstance(); if (mc.gui != null) app.cloudy.client.compat.Mc.msg(t, false); }
	private static void noLauncher() { say(Component.literal("Spotify control only works when Minecraft was started from the Cloudy launcher.").withStyle(ChatFormatting.RED)); }

	private static MutableComponent click(String label, String cmd, String hover, ChatFormatting col) {
		return Component.literal(label).withStyle(s -> s.withColor(col).withClickEvent(new ClickEvent.RunCommand(cmd)).withHoverEvent(new HoverEvent.ShowText(Component.literal(hover))));
	}

	private static void listPlaylists() {
		SpotifyData.read();
		if (!SpotifyData.launcher) { noLauncher(); return; }
		if (!SpotifyData.connected) { say(Component.literal("Spotify is not connected. Connect it in the launcher: Settings > Spotify.").withStyle(ChatFormatting.RED)); return; }
		if (SpotifyData.pls.isEmpty()) { say(Component.literal(SpotifyData.err.isEmpty() ? "No playlists found yet. The launcher loads them every few seconds - try again in a moment." : SpotifyData.err).withStyle(ChatFormatting.GRAY)); return; }
		say(Component.literal("\u266B Your playlists").withStyle(ChatFormatting.AQUA, ChatFormatting.BOLD).append(Component.literal("  (click one to see its songs)").withStyle(ChatFormatting.GRAY)));
		for (int i = 0; i < SpotifyData.pls.size(); i++) {
			SpotifyData.Pl p = SpotifyData.pls.get(i);
			say(Component.literal(" " + (i + 1) + ". ").withStyle(ChatFormatting.DARK_GRAY).append(click(p.name(), "/playlist open " + (i + 1), "Show the songs of " + p.name(), ChatFormatting.WHITE)).append(Component.literal(p.total() >= 0 ? "  " + p.total() + " songs" : "").withStyle(ChatFormatting.GRAY)));
		}
	}

	private static void openNr(int n) {
		SpotifyData.read();
		if (n < 1 || n > SpotifyData.pls.size()) { say(Component.literal("There is no playlist " + n + ". Type /playlist for the list.").withStyle(ChatFormatting.RED)); return; }
		SpotifyData.Pl p = SpotifyData.pls.get(n - 1);
		if (!SpotifyData.open(p)) { noLauncher(); return; }
		say(Component.literal("\u266B Loading " + p.name() + " ...").withStyle(ChatFormatting.GRAY));
		chatWait = true;
	}

	private static void showSongs() {
		SpotifyData.Pl p = SpotifyData.current();
		if (p == null) { say(Component.literal("Open a playlist first: /playlist").withStyle(ChatFormatting.GRAY)); return; }
		if (!SpotifyData.trErr.isEmpty()) { say(Component.literal(SpotifyData.trErr).withStyle(ChatFormatting.RED)); return; }
		int per = 20, n = SpotifyData.tracks.size(), pages = Math.max(1, (n + per - 1) / per);
		page = Math.max(0, Math.min(pages - 1, page));
		say(Component.literal("\u266B " + p.name()).withStyle(ChatFormatting.AQUA, ChatFormatting.BOLD).append(Component.literal("  " + n + " songs  ").withStyle(ChatFormatting.GRAY)).append(click("[\u25B6 Play all]", "/playlist all", "Play the whole playlist", ChatFormatting.GREEN)));
		for (int i = page * per; i < Math.min(n, (page + 1) * per); i++) {
			SpotifyData.Tr t = SpotifyData.tracks.get(i);
			say(Component.literal(" " + (i + 1) + ". ").withStyle(ChatFormatting.DARK_GRAY).append(click(t.name(), "/playlist play " + (i + 1), "Play " + t.name(), ChatFormatting.WHITE)).append(Component.literal(t.artist().isEmpty() ? "" : "  " + t.artist()).withStyle(ChatFormatting.GRAY)));
		}
		if (pages > 1) {
			MutableComponent nav = Component.literal(" Page " + (page + 1) + "/" + pages + "  ").withStyle(ChatFormatting.GRAY);
			if (page > 0) nav.append(click("[< Back]", "/playlist page " + page, "Previous page", ChatFormatting.YELLOW)).append(Component.literal(" "));
			if (page < pages - 1) nav.append(click("[Next >]", "/playlist page " + (page + 2), "Next page", ChatFormatting.YELLOW));
			say(nav);
		}
	}

	private static void playNr(int n) {
		SpotifyData.Pl p = SpotifyData.current();
		if (p == null || n < 1 || n > SpotifyData.tracks.size()) { say(Component.literal("Open a playlist first: /playlist").withStyle(ChatFormatting.GRAY)); return; }
		SpotifyData.Tr t = SpotifyData.tracks.get(n - 1);
		if (SpotifyData.play(p, t)) say(Component.literal("\u266B Playing " + t.name() + (t.artist().isEmpty() ? "" : " - " + t.artist())).withStyle(ChatFormatting.GREEN)); else noLauncher();
	}

	/** Befehl an den Launcher (pause, resume, skip, prev, play:spotify:playlist:ID, vol:0-100). Gibt false zurueck, wenn das Spiel nicht ueber Cloudy gestartet wurde. */
	public static boolean send(String cmd) {
		String p = System.getProperty("cloudy.cmd", "");
		if (p.isEmpty()) return false;
		try { Files.writeString(Path.of(p), cmd + "|" + System.currentTimeMillis()); return true; } catch (Exception e) { return false; }
	}

	private static void reg(com.mojang.brigadier.CommandDispatcher<net.fabricmc.fabric.api.client.command.v2.FabricClientCommandSource> d, String name, String msg) {
		d.register(ClientCommands.literal(name).executes(ctx -> {
			String p = System.getProperty("cloudy.cmd", "");
			if (p.isEmpty()) { ctx.getSource().sendFeedback(Component.literal("Spotify-Steuerung nur ueber den Cloudy-Launcher verfuegbar.")); return 0; }
			try { Files.writeString(Path.of(p), name + "|" + System.currentTimeMillis()); }
			catch (Exception e) { ctx.getSource().sendFeedback(Component.literal("Spotify-Befehl fehlgeschlagen: " + e.getMessage())); return 0; }
			ctx.getSource().sendFeedback(Component.literal("\u266B " + msg));
			return Command.SINGLE_SUCCESS;
		}));
	}
}
