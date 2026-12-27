package app.cloudy.client;

import net.minecraft.client.gui.DrawContext;

/** Dein Cloudy-Pet: Name, Streicheln und Fuettern (Taste V), und es passt auf dich auf. */
public final class PetCare {
	private PetCare() {}
	private static String say; private static long sayT, hpT, foodT, touchT; private static int hearts;
	private static String name() { String n = ModConfig.str("petname"); return n.isBlank() ? Lang.t("Your pet") : n; }
	private static double[] at() { double[] r = PetLife.pos(); if (r != null) return r; double a = Math.toRadians(W.bodyYaw()); return new double[] {V.x() + Math.cos(a) * 0.8, V.y() + 1.55, V.z() + Math.sin(a) * 0.8}; }
	private static void talk(String s, long ms) { say = Lang.t(s); sayT = System.currentTimeMillis() + ms; }
	/** Laune 0..100, sinkt langsam. */
	public static int mood() { long days = ModConfig.num("pett", 0) == 0 ? 0 : Math.max(0, (System.currentTimeMillis() / 60000 - ModConfig.num("pett", 0)) / 180); return (int) Math.max(0, Math.min(100, ModConfig.num("petmood", 50) - days * 2)); }
	private static void sound() { String p = Cosmetics.pet == null ? "" : Cosmetics.pet; W.sound(p.contains("fox") ? "minecraft:entity.fox.ambient" : p.contains("owl") ? "minecraft:entity.parrot.ambient" : p.contains("rabbit") ? "minecraft:entity.rabbit.ambient" : p.contains("bee") ? "minecraft:entity.bee.loop" : p.contains("whale") ? "minecraft:entity.dolphin.ambient_water" : p.contains("penguin") ? "minecraft:entity.chicken.ambient" : p.contains("cat") ? "minecraft:entity.cat.purr" : p.contains("dog") ? "minecraft:entity.wolf.ambient" : p.contains("dragon") ? "minecraft:entity.ender_dragon.ambient" : p.contains("devil") ? "minecraft:entity.vex.ambient" : "minecraft:entity.allay.ambient_without_item", p.contains("dragon") ? 0.16f : 0.5f, p.contains("dragon") ? 1.9f : 1.15f); }
	public static void touch() {
		if (!ModConfig.isOn("petcare")) return; if (Cosmetics.pet == null) { V.msg("Put on a pet first (K).", true); return; }
		long now = System.currentTimeMillis(); if (now - touchT < 900) return; touchT = now; hearts = 14;
		String id = W.id(W.hand()); boolean feed = id.matches(".*(bread|apple|cooked_.*|beef|porkchop|chicken|mutton|cod|salmon|carrot|cookie|melon_slice|berries|bone|cake)$");
		ModConfig.setNum("petmood", Math.min(100, mood() + (feed ? 15 : 6))); ModConfig.setNum("pett", (int) (now / 60000));
		sound(); if (feed) W.sound("minecraft:entity.generic.eat", 0.5f, 1.3f); talk(feed ? "Yummy, thank you!" : mood() > 85 ? "I love you!" : "That feels good!", 2600);
	}
	public static void tick() {
		if (Cosmetics.pet == null) return; long now = System.currentTimeMillis();
		if (hearts > 0 && hearts-- % 3 == 0) { double[] p = at(); W.part("heart", p[0] + (Math.random() - 0.5) * 0.5, p[1] + 0.35, p[2] + (Math.random() - 0.5) * 0.5, 0, 0.03, 0); }
		if (!ModConfig.isOn("petguard") || V.dead()) return;
		if (W.hp() <= 6 && now - hpT > 45000) { hpT = now; talk("Careful! You are almost out of hearts!", 4500); sound(); }
		else if (W.food() <= 6 && now - foodT > 90000) { foodT = now; talk("Eat something, you are hungry!", 4500); sound(); }
	}
	public static void hud(DrawContext c, int w, int h) {
		if (Cosmetics.pet == null) return; long now = System.currentTimeMillis();
		if (now < sayT && say != null) { float a = Math.min(1f, (sayT - now) / 300f); String n = name(); int bw = Math.max(Ui.w(say), Ui.w(n) + 60) + 22, x = w / 2 - bw / 2, y = h / 2 + 26; Sky.round(c, x, y, bw, 32, 10, Sky.alpha(0x0B1836, 0.88f * a)); int al = Math.max(8, (int) (a * 255)) << 24; Ui.txt(c, n, x + 11, y + 6, al | 0x8CCBFF); Ui.txt(c, say, x + 11, y + 18, al | 0xFFFFFF); int m = mood(); Sky.round(c, x + bw - 51, y + 8, 40, 4, 2, Sky.alpha(0xFFFFFF, 0.2f * a)); if (m > 5) Sky.round(c, x + bw - 51, y + 8, Math.max(4, 40 * m / 100), 4, 2, al | 0xFF8FA3); }
		String n = ModConfig.str("petname"); if (n.isBlank() || W.firstPerson() && !PetLife.roams() || !ModConfig.isOn("petname")) return; double[] p = at(); int[] s = More.screen(p[0], p[1] + 0.75, p[2], w, h); if (s != null) More.tag(c, n, s[0], s[1], 0, 0.85f);
	}
}
