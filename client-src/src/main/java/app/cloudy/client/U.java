package app.cloudy.client;

import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.screen.DisconnectedScreen;
import net.minecraft.client.gui.screen.ingame.HandledScreen;
import net.minecraft.component.DataComponentTypes;
import net.minecraft.entity.Entity;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.attribute.EntityAttributes;
import net.minecraft.item.BlockItem;
import net.minecraft.item.ItemPlacementContext;
import net.minecraft.item.ItemStack;
import net.minecraft.registry.Registries;
import net.minecraft.screen.AbstractFurnaceScreenHandler;
import net.minecraft.screen.MerchantScreenHandler;
import net.minecraft.util.Hand;
import net.minecraft.util.hit.BlockHitResult;
import net.minecraft.util.hit.EntityHitResult;
import net.minecraft.util.math.BlockPos;

import java.util.ArrayList;
import java.util.List;

/** Dritter Teil von V und W: Spieler, Tiere, Handel, Optionen, Verbindung. Je Minecraft-Version eine eigene Datei. */
public final class U {
	private U() {}
	private static MinecraftClient mc() { return MinecraftClient.getInstance(); }

	// ---------- Spieler und Welt ----------
	public static int level() { return mc().player.experienceLevel; }
	public static float progress() { return mc().player.experienceProgress; }
	public static long time() { return mc().world.getTimeOfDay(); }
	public static boolean raining() { return mc().world.isRaining(); }
	public static boolean sky() { return mc().world.isSkyVisible(mc().player.getBlockPos().up()); }
	public static boolean ground() { return mc().player.isOnGround(); }
	public static boolean gliding() { return mc().player.isGliding(); }
	public static double[] speed() { var v = mc().player.getVelocity(); return new double[] {v.x * 20, v.y * 20, v.z * 20}; }
	public static float pitch() { return mc().player.getPitch(); }
	public static float maxHp() { return mc().player.getMaxHealth(); }
	public static float shield() { return mc().player.getAbsorptionAmount(); }
	public static float sat() { return mc().player.getHungerManager().getSaturationLevel(); }
	public static int hurt() { return mc().player.hurtTime; }
	public static boolean creative() { return mc().player.isCreative(); }
	public static boolean single() { return mc().isInSingleplayer(); }
	public static boolean focused() { return mc().isWindowFocused(); }
	public static int selected() { return mc().player.getInventory().selectedSlot; }
	public static void select(int i) { mc().player.getInventory().selectedSlot = i; }
	public static void cmd(String s) { if (mc().player.networkHandler != null) mc().player.networkHandler.sendChatCommand(s); }
	public static void say(String s) { if (mc().player.networkHandler != null) mc().player.networkHandler.sendChatMessage(s); }
	public static boolean using() { return mc().options.useKey.isPressed(); }
	public static boolean attacking() { return mc().options.attackKey.isPressed(); }
	public static String version() { return net.minecraft.SharedConstants.getGameVersion().getName(); }

	// ---------- Items ----------
	/** {Hunger, Saettigung} oder null. */
	public static float[] food(ItemStack s) { var f = s.get(DataComponentTypes.FOOD); return f == null ? null : new float[] {f.nutrition(), f.saturation()}; }
	/** {Platz 0 Schuhe .. 3 Helm, Ruestung, Haerte} oder null. */
	public static double[] armor(ItemStack s) {
		var q = s.get(DataComponentTypes.EQUIPPABLE); if (q == null || !q.slot().isArmorSlot() || q.slot().getEntitySlotId() > 3) return null; double[] o = {q.slot().getEntitySlotId(), 0, 0};
		s.applyAttributeModifiers(q.slot(), (a, m) -> { if (a.equals(EntityAttributes.ARMOR)) o[1] += m.value(); if (a.equals(EntityAttributes.ARMOR_TOUGHNESS)) o[2] += m.value(); }); return o[1] == 0 ? null : o;
	}
	public static ItemStack worn(int slot) { return mc().player.getInventory().getArmorStack(slot); }

	// ---------- Lebewesen ----------
	public record Mob(int id, String kind, String type, String name, boolean baby, boolean animal, boolean enemy, double x, double y, double z, double h, float hp) {}
	private static Mob mob(LivingEntity l) { return new Mob(l.getId(), Registries.ENTITY_TYPE.getId(l.getType()).getPath(), l.getType().getName().getString(), l.getName().getString(), l.isBaby(), l instanceof net.minecraft.entity.passive.AnimalEntity, l instanceof net.minecraft.entity.mob.Monster, l.getX(), l.getY(), l.getZ(), l.getHeight(), l.getHealth()); }
	public static List<Mob> mobs() { List<Mob> l = new ArrayList<>(); for (Entity e : mc().world.getEntities()) if (e instanceof LivingEntity q && e != mc().player) l.add(mob(q)); return l; }
	/** Lebewesen im Fadenkreuz oder null. */
	public static Mob aim() { return mc().crosshairTarget instanceof EntityHitResult h && h.getEntity() instanceof LivingEntity l ? mob(l) : null; }
	/** Reittier {Bloecke je Sekunde, Sprunghoehe, Leben, volles Leben} oder null. */
	public static double[] ride() {
		if (!(mc().player.getVehicle() instanceof LivingEntity l)) return null; double j = 0; try { j = l.getAttributeValue(EntityAttributes.JUMP_STRENGTH); } catch (Exception ignored) {}
		return new double[] {l.getAttributeValue(EntityAttributes.MOVEMENT_SPEED) * 42.16, j <= 0 ? 0 : -0.1817584952 * j * j * j + 3.689713992 * j * j + 2.128599134 * j - 0.343930367, l.getHealth(), l.getMaxHealth()};
	}
	public record Eff(String id, String name, int amp, int ticks, boolean good) {}
	public static List<Eff> effects() { List<Eff> l = new ArrayList<>(); for (var e : mc().player.getStatusEffects()) l.add(new Eff(e.getEffectType().getKey().map(k -> k.getValue().getPath()).orElse(""), e.getEffectType().value().getName().getString(), e.getAmplifier(), e.isInfinite() ? -1 : e.getDuration(), e.getEffectType().value().isBeneficial())); return l; }

	// ---------- Fenster im Spiel ----------
	/** "furnace", "merchant", "chest", "" */
	public static String screen() { if (!(mc().currentScreen instanceof HandledScreen<?> s)) return ""; var h = s.getScreenHandler(); return h instanceof AbstractFurnaceScreenHandler ? "furnace" : h instanceof MerchantScreenHandler ? "merchant" : W.sortable().isEmpty() ? "other" : h instanceof net.minecraft.screen.PlayerScreenHandler ? "inventory" : "chest"; }
	public static float cook() { return mc().player.currentScreenHandler instanceof AbstractFurnaceScreenHandler h ? h.getCookProgress() : 0f; }
	/** Angebote des offenen Haendlers {Preis 1, Preis 2, Ware}. */
	public static List<ItemStack[]> offers() { List<ItemStack[]> l = new ArrayList<>(); if (mc().player.currentScreenHandler instanceof MerchantScreenHandler h) for (var o : h.getRecipes()) l.add(new ItemStack[] {o.getDisplayedFirstBuyItem(), o.getDisplayedSecondBuyItem(), o.getSellItem()}); return l; }

	// ---------- Bloecke ----------
	/** Alle vollen Bloecke, die man als Item hat (Grundzustand). */
	public static List<Integer> cubes() { List<Integer> l = new ArrayList<>(); for (Block b : Registries.BLOCK) { BlockState s = b.getDefaultState(); if (b.asItem() != net.minecraft.item.Items.AIR && !b.getDefaultState().hasBlockEntity() && s.isOpaqueFullCube()) l.add(Block.getRawIdFromState(s)); } return l; }
	public static int held(ItemStack s) { return s.getItem() instanceof BlockItem b ? Block.getRawIdFromState(b.getBlock().getDefaultState()) : -1; }
	/** Wie der Block in der Hand gesetzt wuerde: {x, y, z, Zustand} oder null. */
	public static int[] preview() {
		if (!(mc().crosshairTarget instanceof BlockHitResult h) || h.getType() != net.minecraft.util.hit.HitResult.Type.BLOCK) return null; ItemStack s = W.hand(); if (!(s.getItem() instanceof BlockItem b)) return null;
		ItemPlacementContext c = new ItemPlacementContext(mc().player, Hand.MAIN_HAND, s, h); if (!c.canPlace()) return null; BlockState t = b.getBlock().getPlacementState(c); BlockPos p = c.getBlockPos(); return t == null ? null : new int[] {p.getX(), p.getY(), p.getZ(), Block.getRawIdFromState(t)};
	}
	/** Kaesten eines Blocks (0..1) als {x1, y1, z1, x2, y2, z2}. */
	public static List<double[]> boxes(int id, int x, int y, int z) { List<double[]> l = new ArrayList<>(); Block.getStateFromRawId(id).getOutlineShape(mc().world, new BlockPos(x, y, z)).forEachBox((a, b, c, d, e, f) -> l.add(new double[] {a, b, c, d, e, f})); return l; }
	public static int light(int x, int y, int z) { return mc().world.getLightLevel(net.minecraft.world.LightType.BLOCK, new BlockPos(x, y, z)); }

	// ---------- Fortschritte ----------
	public record Adv(String id, String title, String text, ItemStack icon, String parent, boolean known) {}
	public static List<Adv> advancements() { List<Adv> l = new ArrayList<>(); for (var a : mc().player.networkHandler.getAdvancementHandler().getManager().getAdvancements()) { var e = a.getAdvancementEntry(); e.value().display().ifPresent(d -> l.add(new Adv(e.id().toString(), d.getTitle().getString(), d.getDescription().getString(), d.getIcon(), e.value().parent().map(Object::toString).orElse(""), true))); } return l; }

	// ---------- Einstellungen ----------
	public static int view() { return mc().options.getViewDistance().getValue(); }
	public static void view(int n) { mc().options.getViewDistance().setValue(n); }
	public static int fps() { return mc().options.getMaxFps().getValue(); }
	public static void fps(int n) { mc().getInactivityFpsLimiter().setMaxFps(n); }
	public static int particles() { return mc().options.getParticles().getValue().ordinal(); }
	public static void particles(int n) { mc().options.getParticles().setValue(net.minecraft.particle.ParticlesMode.values()[n]); }
	public static boolean bob() { return mc().options.getBobView().getValue(); }
	public static void bob(boolean b) { mc().options.getBobView().setValue(b); }
	public static int graphics() { return mc().options.getGraphicsMode().getValue().getId(); }
	public static void graphics(int n) { mc().options.getGraphicsMode().setValue(net.minecraft.client.option.GraphicsMode.byId(n)); }
	/** {x, y, Breite, Hoehe, Vollbild} */
	public static int[] window() { var w = mc().getWindow(); return new int[] {w.getX(), w.getY(), w.getWidth(), w.getHeight(), w.isFullscreen() ? 1 : 0}; }
	public static long handle() { return mc().getWindow().getHandle(); }

	// ---------- Verbindung ----------
	public static boolean lost() { return mc().currentScreen instanceof DisconnectedScreen; }
	public static void connect(String host) {
		var a = net.minecraft.client.network.ServerAddress.parse(host); var i = new net.minecraft.client.network.ServerInfo(host, host, net.minecraft.client.network.ServerInfo.ServerType.OTHER);
		net.minecraft.client.gui.screen.multiplayer.ConnectScreen.connect(new net.minecraft.client.gui.screen.TitleScreen(), mc(), a, i, false, null);
	}

	// ---------- Haken ----------
	public static void hooks() {
		net.fabricmc.fabric.api.event.player.AttackEntityCallback.EVENT.register((p, w, h, e, r) -> { try { if (w.isClient() && p == mc().player && e instanceof net.minecraft.entity.player.PlayerEntity q && Combat.guard(q.getName().getString())) return net.minecraft.util.ActionResult.FAIL; } catch (Throwable ignored) {} return net.minecraft.util.ActionResult.PASS; });
		net.fabricmc.fabric.api.event.player.UseBlockCallback.EVENT.register((p, w, h, r) -> { try { if (w.isClient() && p == mc().player && h == Hand.MAIN_HAND) Builder.used(); } catch (Throwable ignored) {} return net.minecraft.util.ActionResult.PASS; });
		net.fabricmc.fabric.api.client.message.v1.ClientReceiveMessageEvents.GAME.register((m, bar) -> { try { if (!bar) Safe.chat(m.getString()); } catch (Throwable ignored) {} });
		net.fabricmc.fabric.api.client.message.v1.ClientReceiveMessageEvents.CHAT.register((m, s, prof, par, t) -> { try { Safe.chat(m.getString()); } catch (Throwable ignored) {} });
		net.fabricmc.fabric.api.client.screen.v1.ScreenEvents.AFTER_INIT.register((c, s, sw, sh) -> { boolean lost = s instanceof DisconnectedScreen; net.fabricmc.fabric.api.client.screen.v1.ScreenEvents.afterRender(s).register((q, g, mx, my, d) -> { try { if (lost) Safe.lost(g, s.width, s.height); if (!V.inWorld()) Safe.menu(g, s.width, s.height); } catch (Throwable ignored) {} }); });
	}
}
