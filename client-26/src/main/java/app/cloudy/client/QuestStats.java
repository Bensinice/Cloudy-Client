package app.cloudy.client;

import java.nio.file.Files;
import java.nio.file.Path;
import net.minecraft.client.Minecraft;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.protocol.game.ServerboundClientCommandPacket;
import net.minecraft.stats.Stats;
import net.minecraft.stats.StatsCounter;
import net.minecraft.tags.BlockTags;
import net.minecraft.world.entity.EntityTypes;
import net.minecraft.world.item.Item;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;

/**
 * Quest-Zaehler: liest die ganz normalen Minecraft-Statistiken (abgebaute Bloecke, besiegte Mobs, gelaufene Strecke, hergestellte Items, Fische)
 * und schreibt, was seit dem Betreten der Welt dazugekommen ist, in eine Datei (-Dcloudy.qstat). Der Launcher leitet die Zuwaechse an den
 * Cloudy-Server weiter; dort werden sie nach Zeit und Tag begrenzt. Funktioniert im Einzelspieler und auf Servern, weil die Statistiken vom
 * (eingebauten) Server kommen. Nichts muss bestaetigt werden. Kein Mixin noetig.
 */
public final class QuestStats {
	private QuestStats() {}

	private static final String[] KEYS = { "logs", "stone", "iron", "diamond", "zombie", "skeleton", "walk", "craft", "fish" };
	private static final long[] RATE = { 3, 8, 2, 2, 2, 2, 40, 300, 1 }; // hoechstens so viele pro Sekunde (gleich wie im Server)
	private static Object world;
	private static long nextReq, baseAt, lastWrite, joinedAt, lastTick, srvMs;
	private static long[] base, last, add;
	private static final String SID = Long.toHexString(System.nanoTime()) + Long.toHexString(System.currentTimeMillis());
	private static boolean dirty;

	private static long[] read(StatsCounter h) {
		long[] v = new long[KEYS.length];
		for (Block b : BuiltInRegistries.BLOCK) {
			int n = h.getValue(Stats.BLOCK_MINED, b); if (n <= 0) continue;
			if (b.defaultBlockState().is(BlockTags.LOGS)) v[0] += n;
			if (b.defaultBlockState().is(BlockTags.BASE_STONE_OVERWORLD)) v[1] += n;
			if (b == Blocks.IRON_ORE || b == Blocks.DEEPSLATE_IRON_ORE) v[2] += n;
			if (b == Blocks.DIAMOND_ORE || b == Blocks.DEEPSLATE_DIAMOND_ORE) v[3] += n;
		}
		v[4] = h.getValue(Stats.ENTITY_KILLED, EntityTypes.ZOMBIE) + h.getValue(Stats.ENTITY_KILLED, EntityTypes.HUSK) + h.getValue(Stats.ENTITY_KILLED, EntityTypes.DROWNED);
		v[5] = h.getValue(Stats.ENTITY_KILLED, EntityTypes.SKELETON) + h.getValue(Stats.ENTITY_KILLED, EntityTypes.STRAY);
		v[6] = ((long) h.getValue(Stats.CUSTOM, Stats.WALK_ONE_CM) + h.getValue(Stats.CUSTOM, Stats.SPRINT_ONE_CM) + h.getValue(Stats.CUSTOM, Stats.CROUCH_ONE_CM)) / 100;
		for (Item it : BuiltInRegistries.ITEM) { int n = h.getValue(Stats.ITEM_CRAFTED, it); if (n > 0) v[7] += n; }
		v[8] = h.getValue(Stats.CUSTOM, Stats.FISH_CAUGHT);
		return v;
	}

	/** Wird jeden Client-Tick aufgerufen (leichtgewichtig: alle 10 Sekunden eine Abfrage). */
	public static void tick(Minecraft mc) {
		String file = System.getProperty("cloudy.qstat", "");
		if (file.isEmpty()) return;
		long now = System.currentTimeMillis();
		if (mc.player == null || mc.level == null) { world = null; lastTick = 0; return; }
		if (lastTick != 0 && !mc.isPaused() && mc.getCurrentServer() != null) srvMs += Math.min(2000, now - lastTick); // Zeit auf einem Server
		lastTick = now;
		if (world != mc.level) { world = mc.level; base = null; last = null; add = new long[KEYS.length]; baseAt = 0; joinedAt = now; nextReq = 0; }
		if (now < nextReq) return;
		nextReq = now + 10000;
		try {
			if (mc.getConnection() != null) mc.getConnection().send(new ServerboundClientCommandPacket(ServerboundClientCommandPacket.Action.REQUEST_STATS));
			StatsCounter h = mc.player.getStats();
			long[] cur = read(h);
			long play = h.getValue(Stats.CUSTOM, Stats.PLAY_TIME);
			if (base == null) { // Ausgangswert erst nehmen, wenn die Statistik vom Server angekommen ist (Spielzeit > 0) oder 12 s vergangen sind (neue Welt)
				if (play > 0 || now - joinedAt > 12000) { base = cur.clone(); last = cur.clone(); baseAt = now; }
				return;
			}
			double sec = Math.max(1, (now - baseAt) / 1000.0); baseAt = now;
			for (int i = 0; i < KEYS.length; i++) {
				long d = cur[i] - last[i]; last[i] = cur[i];
				if (d <= 0) continue;
				if (d > RATE[i] * sec * 1.5 + 5) continue; // unmoeglich schnell (z. B. verspaetet angekommene Statistik): nicht zaehlen
				add[i] += d; dirty = true;
			}
			if (dirty || now - lastWrite > 20000) write(file, now);
		} catch (Throwable ignored) {}
	}

	private static void write(String file, long now) {
		try {
			StringBuilder sb = new StringBuilder("{\"sid\":\"").append(SID).append("\",\"t\":").append(now).append(",\"mp\":").append(Minecraft.getInstance().getCurrentServer() != null).append(",\"srv_s\":").append(srvMs / 1000).append(",\"d\":{");
			for (int i = 0; i < KEYS.length; i++) { if (i > 0) sb.append(','); sb.append('"').append(KEYS[i]).append("\":").append(add == null ? 0 : add[i]); }
			sb.append("}}");
			Path p = Path.of(file), tmp = Path.of(file + ".tmp");
			Files.writeString(tmp, sb.toString()); Files.move(tmp, p, java.nio.file.StandardCopyOption.REPLACE_EXISTING, java.nio.file.StandardCopyOption.ATOMIC_MOVE);
			lastWrite = now; dirty = false;
		} catch (Throwable ignored) {}
	}
}
