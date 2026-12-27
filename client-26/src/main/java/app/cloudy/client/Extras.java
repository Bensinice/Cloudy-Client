package app.cloudy.client;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import net.minecraft.client.Minecraft;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;

/** Zusatz-Mods von Cloudy Mods: Anzeigen (Biom, Licht, Nether-Koordinaten, Tag, Haltbarkeit, Pfeile, Traenke, Effekte, Server, Spielzeit, Todespunkt, Essen, Leben, Blickziel)
 *  und Komfort (Tooltips mit Haltbarkeit, Todespunkt im Chat, Auto-GG). Alles eigener Code, jeder Schalter steht in Cloudy Mods und ist standardmaessig aus. */
public final class Extras {
	private static final long START = System.currentTimeMillis();
	private static String death;
	private static boolean wasDead;
	private static long lastGg;

	public static void init() {
		try {
			net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents.END_CLIENT_TICK.register(Extras::tick);
		} catch (Throwable ignored) {}
		// Tooltips: je nach Fabric-API-Version liegt der Callback in einem anderen Paket – darum ueber Reflection, damit der Build nie daran scheitert
		for (String cn : new String[]{"net.fabricmc.fabric.api.client.item.v1.ItemTooltipCallback", "net.fabricmc.fabric.api.item.v1.ItemTooltipCallback"}) {
			try {
				Class<?> cb = Class.forName(cn);
				Object ev = cb.getField("EVENT").get(null);
				Object proxy = java.lang.reflect.Proxy.newProxyInstance(cb.getClassLoader(), new Class<?>[]{cb}, (pr, m, a) -> {
					if (m.getDeclaringClass() == Object.class) return m.getName().equals("hashCode") ? System.identityHashCode(pr) : m.getName().equals("equals") ? pr == a[0] : "tooltip";
					try { tooltip((ItemStack) a[0], (List<Component>) a[a.length - 1]); } catch (Throwable ignored) {}
					return null;
				});
				ev.getClass().getMethod("register", Object.class).invoke(ev, proxy);
				break;
			} catch (Throwable ignored) {}
		}
		try {
			net.fabricmc.fabric.api.client.message.v1.ClientReceiveMessageEvents.GAME.register((msg, overlay) -> { try { if (!overlay) ggCheck(msg.getString(), false); } catch (Throwable ignored) {} });
		} catch (Throwable ignored) {}
	}

	// ---- Auto GG: nur bei echtem Spielende, einmal pro Spiel, nie bei normalem Chat ----
	private static long ggAt;
	/** Typische Spielende-Meldungen (Hypixel, Minemen, Mineplex, BlocksMC, viele Minigame-Plugins). Kleingeschrieben. */
	private static final String[] GG_END = {"you won", "you win", "victory!", "victory royale", "game over", "won the game", "has won the game", "wins the game", "winner:", "winner -", "winners:", "1st killer", "1st place", "#1 -", "reward summary", "game ended", "the game has ended", "match over", "you are the last one standing"};
	/** Sieht aus wie eine Chatnachricht eines Spielers ("<Name> ...", "[Rang] Name: ...")? Dann nie ausloesen. */
	private static final java.util.regex.Pattern PLAYER_CHAT = java.util.regex.Pattern.compile("^\\s*(\\[[^\\]]{1,24}\\]\\s*)*<?[a-z0-9_]{3,16}>?\\s*(:|»|>>|->)\\s");

	/** Chat- oder Titelzeile pruefen. title = grosser Titel in der Bildschirmmitte (dort stehen viele Siegmeldungen). */
	public static void ggCheck(String raw, boolean title) {
		if (raw == null) return;
		Minecraft mc = Minecraft.getInstance();
		if (mc.player == null || mc.getConnection() == null || mc.isLocalServer()) return; // nur auf Servern
		String s = raw.toLowerCase(Locale.ROOT).replaceAll("\u00a7.", "").trim();
		if (s.isEmpty() || s.length() > 160) return;
		if (!title && (s.startsWith("<") || PLAYER_CHAT.matcher(s).find())) return;
		String me = mc.player.getName().getString().toLowerCase(Locale.ROOT);
		if (!title && s.contains(me + ":")) return; // eigene Nachricht
		try { Effects.chat(s, me, title); } catch (Throwable ignored) {} // Sieg-/Kill-Effekt (Phase 3)
		if (!ModConfig.isOn("autogg")) return;
		boolean end = false;
		for (String k : GG_END) if (s.contains(k)) { end = true; break; }
		if (!end) return;
		long now = System.currentTimeMillis();
		if (now - lastGg < 20000 || ggAt != 0) return; // pro Spielende nur einmal (Titel + Chat kommen oft zusammen)
		lastGg = now;
		ggAt = now + 900; // kurz warten: viele Server sperren den Chat genau im Moment des Spielendes
	}

	private static void ggTick(Minecraft mc) {
		if (ggAt == 0 || System.currentTimeMillis() < ggAt) return;
		ggAt = 0;
		try {
			if (mc.player == null || mc.getConnection() == null || !ModConfig.isOn("autogg")) return;
			String m = ModConfig.GG_MSGS[Math.max(0, Math.min(ModConfig.GG_MSGS.length - 1, ModConfig.autoggMsg))];
			mc.getConnection().sendChat(m);
		} catch (Throwable ignored) {}
	}

	@SuppressWarnings("unchecked")
	private static void tooltip(ItemStack stack, List<Component> lines) {
		if (!ModConfig.isOn("tooltips") || stack == null || stack.isEmpty()) return;
		if (stack.isDamageableItem()) lines.add(Component.literal("Durability: " + (stack.getMaxDamage() - stack.getDamageValue()) + " / " + stack.getMaxDamage()).withStyle(net.minecraft.ChatFormatting.GRAY));
		lines.add(Component.literal(net.minecraft.core.registries.BuiltInRegistries.ITEM.getKey(stack.getItem()).toString()).withStyle(net.minecraft.ChatFormatting.DARK_GRAY));
	}

	private static void tick(Minecraft mc) {
		ggTick(mc);
		try {
			if (mc.player == null) { wasDead = false; return; }
			boolean dead = mc.player.getHealth() <= 0f || mc.player.isDeadOrDying();
			if (dead && !wasDead) {
				death = String.format("%.0f / %.0f / %.0f", mc.player.getX(), mc.player.getY(), mc.player.getZ());
				if (ModConfig.isOn("deathpos")) app.cloudy.client.compat.Mc.msg(Component.literal(Lang.t("Cloudy: you died at") + " " + death), false);
			}
			wasDead = dead;
		} catch (Throwable ignored) {}
	}

	private static int count(Minecraft mc, java.util.function.Predicate<ItemStack> p) {
		int n = 0; var inv = mc.player.getInventory();
		for (int i = 0; i < inv.getContainerSize(); i++) { ItemStack st = inv.getItem(i); if (!st.isEmpty() && p.test(st)) n += st.getCount(); }
		return n;
	}

	private static String time(int ticks) { int s = Math.max(0, ticks / 20); return (s / 60) + ":" + String.format("%02d", s % 60); }

	/** Text eines Extras-Chips oder null (dann wird nichts angezeigt). */
	public static String text(String id, Minecraft mc) {
		try {
			var p = mc.player; var w = mc.level;
			switch (id) {
				case "biome": { var k = w.getBiome(p.blockPosition()).unwrapKey(); return k.isPresent() ? "Biome: " + pretty(k.get().identifier().getPath()) : null; }
				case "light": return "Light: " + w.getMaxLocalRawBrightness(p.blockPosition());
				case "nether": {
					boolean nether = w.dimension() == net.minecraft.world.level.Level.NETHER;
					return nether ? String.format("Overworld %.0f / %.0f", p.getX() * 8, p.getZ() * 8) : String.format("Nether %.0f / %.0f", p.getX() / 8, p.getZ() / 8);
				}
				case "day": { long t = w.getOverworldClockTime(); long d = t / 24000L, tod = t % 24000L; int h = (int) ((tod / 1000 + 6) % 24), m = (int) ((tod % 1000) * 60 / 1000); return String.format("Day %d  %02d:%02d", d + 1, h, m); }
				case "durability": { ItemStack st = p.getMainHandItem(); return st.isDamageableItem() ? "Durability: " + (st.getMaxDamage() - st.getDamageValue()) + "/" + st.getMaxDamage() : null; }
				case "arrows": return "Arrows: " + count(mc, s -> s.is(Items.ARROW) || s.is(Items.SPECTRAL_ARROW) || s.is(Items.TIPPED_ARROW));
				case "potions": return "Potions: " + count(mc, s -> s.is(Items.POTION) || s.is(Items.SPLASH_POTION) || s.is(Items.LINGERING_POTION));
				case "held": { ItemStack st = p.getMainHandItem(); if (st.isEmpty()) return null; Object it = st.getItem(); int n = count(mc, s -> s.getItem() == it); return st.getHoverName().getString() + ": " + n; }
				case "server": { var e = mc.getCurrentServer(); return e == null ? "Singleplayer" : e.ip; }
				case "session": { long s = (System.currentTimeMillis() - START) / 1000; return String.format("Session %d:%02d:%02d", s / 3600, (s / 60) % 60, s % 60); }
				case "effects": {
					List<String> l = new ArrayList<>();
					for (MobEffectInstance e : p.getActiveEffects()) { if (l.size() >= 3) break; l.add(e.getEffect().value().getDisplayName().getString() + (e.getAmplifier() > 0 ? " " + (e.getAmplifier() + 1) : "") + " " + (e.isInfiniteDuration() ? "∞" : time(e.getDuration()))); }
					return l.isEmpty() ? null : String.join("  ·  ", l);
				}
				case "timer": return Timer.text();
				case "death": return death == null ? null : "Death: " + death;
				case "food": return String.format("Food %d  Sat %.1f", p.getFoodData().getFoodLevel(), p.getFoodData().getSaturationLevel());
				case "health": return String.format("HP %.1f", p.getHealth() + p.getAbsorptionAmount());
				case "target": {
					HitResult h = mc.hitResult;
					if (h instanceof BlockHitResult bh && h.getType() == HitResult.Type.BLOCK) { BlockPos bp = bh.getBlockPos(); return "Looking at: " + w.getBlockState(bp).getBlock().getName().getString(); }
					return null;
				}
				default: return null;
			}
		} catch (Throwable t) { return null; }
	}

	private static String pretty(String s) { String[] a = s.split("_"); StringBuilder b = new StringBuilder(); for (String x : a) { if (x.isEmpty()) continue; if (b.length() > 0) b.append(' '); b.append(Character.toUpperCase(x.charAt(0))).append(x.substring(1)); } return b.toString(); }

	public static final String[] IDS = {"biome", "light", "nether", "day", "durability", "arrows", "potions", "held", "server", "session", "effects", "death", "food", "health", "target", "timer"};
	public static boolean is(String id) { for (String s : IDS) if (s.equals(id)) return true; return false; }
	public static String sample(String id) {
		return switch (id) {
			case "biome" -> "Biome: Plains"; case "light" -> "Light: 15"; case "nether" -> "Nether 16 / -4"; case "day" -> "Day 12  06:30"; case "durability" -> "Durability: 231/250";
			case "arrows" -> "Arrows: 64"; case "potions" -> "Potions: 6"; case "held" -> "Cobblestone: 128"; case "server" -> "play.example.net"; case "session" -> "Session 0:42:10";
			case "effects" -> "Speed 2 1:42"; case "death" -> "Death: 128 / 64 / -32"; case "food" -> "Food 20  Sat 5.0"; case "health" -> "HP 20.0"; case "target" -> "Looking at: Stone"; case "timer" -> Timer.sample(); default -> id;
		};
	}
}
