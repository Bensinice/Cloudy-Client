package app.cloudy.client;

import com.google.gson.JsonObject;

/** Uebungsraum in der Luft (nur eigene Welten mit Cheats): Sprungstrecke mit Zeit und eine Wand mit Zielscheiben. Beim Verlassen wird alles wieder entfernt. */
public final class Arena {
	private Arena() {}
	private static long run; private static int[] o() { JsonObject a = Store.obj(Store.world(), "arena"); return a.has("x") ? new int[] {Store.num(a, "x", 0), Store.num(a, "y", 0), Store.num(a, "z", 0)} : null; }
	static boolean there() { return o() != null; }
	static int best() { return Store.num(Store.any(), "arenaBest", 0); }
	private static final int[][] JUMP = {{4, 1, 3}, {7, 1, 5}, {10, 2, 4}, {13, 2, 7}, {16, 3, 6}, {18, 4, 9}, {16, 4, 12}, {12, 5, 13}, {8, 5, 14}};
	static void build() {
		if (!U.single()) { V.msg("This only works in your own world.", false); return; } if (there()) { V.msg("The training room is already there.", false); return; }
		int x = (int) Math.floor(V.x()), y = Math.min(290, (int) Math.floor(V.y()) + 60), z = (int) Math.floor(V.z()); for (int dx = 0; dx <= 22; dx += 11) for (int dz = 0; dz <= 24; dz += 8) for (int dy = 0; dy <= 9; dy += 3) if (!W.air(W.block(x + dx, y + dy, z + dz))) { V.msg("There is no free space above you.", false); return; }
		JsonObject a = Store.obj(Store.world(), "arena"); a.addProperty("x", x); a.addProperty("y", y); a.addProperty("z", z); a.addProperty("bx", V.x()); a.addProperty("by", V.y()); a.addProperty("bz", V.z()); Store.touch(); Store.flush();
		String f = "fill " + x + " " + y + " " + z + " " + (x + 22) + " " + y + " " + (z + 24) + " minecraft:light_blue_concrete"; U.cmd(f); U.cmd("fill " + x + " " + (y + 1) + " " + (z + 24) + " " + (x + 22) + " " + (y + 8) + " " + (z + 24) + " minecraft:white_concrete");
		for (int i = 0; i < 6; i++) U.cmd("setblock " + (x + 3 + i * 3) + " " + (y + 2 + (i * 5) % 6) + " " + (z + 24) + " minecraft:target");
		U.cmd("setblock " + (x + 2) + " " + (y + 1) + " " + (z + 2) + " minecraft:emerald_block"); for (int[] j : JUMP) U.cmd("setblock " + (x + j[0]) + " " + (y + j[1] + 1) + " " + (z + j[2]) + " minecraft:quartz_block"); U.cmd("setblock " + (x + 4) + " " + (y + 6) + " " + (z + 15) + " minecraft:gold_block");
		U.cmd("tp @s " + (x + 2.5) + " " + (y + 2) + " " + (z + 2.5) + " -45 0"); V.open(null);
	}
	static void leave() { int[] p = o(); if (p == null) return; JsonObject a = Store.obj(Store.world(), "arena"); U.cmd("tp @s " + a.get("bx").getAsString() + " " + a.get("by").getAsString() + " " + a.get("bz").getAsString()); for (int y = 0; y < 9; y++) U.cmd("fill " + p[0] + " " + (p[1] + y) + " " + p[2] + " " + (p[0] + 22) + " " + (p[1] + y) + " " + (p[2] + 24) + " minecraft:air"); Store.world().remove("arena"); Store.touch(); run = 0; V.open(null); }
	static void tick() {
		if (!U.single()) return; int[] p = o(); if (p == null || !U.ground()) return; int x = (int) Math.floor(V.x()) - p[0], y = (int) Math.floor(V.y() + 0.01) - p[1], z = (int) Math.floor(V.z()) - p[2]; if (x == 2 && z == 2 && y == 2) run = System.currentTimeMillis(); else if (y == 1) run = 0;
		else if (x == 4 && z == 15 && y == 7 && run != 0) { int t = (int) (System.currentTimeMillis() - run); run = 0; boolean b = best() == 0 || t < best(); if (b) { Store.any().addProperty("arenaBest", t); Store.touch(); } Notes.add(Lang.t(b ? "New best time" : "Finished") + ": " + String.format("%.1f s", t / 1000f)); W.sound("minecraft:entity.player.levelup", 0.6f, 1.2f); }
	}
}
