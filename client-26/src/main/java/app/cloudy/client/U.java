package app.cloudy.client;

import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.DisconnectedScreen;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.core.BlockPos;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.inventory.AbstractFurnaceMenu;
import net.minecraft.world.inventory.MerchantMenu;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.context.BlockPlaceContext;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.EntityHitResult;

import java.util.ArrayList;
import java.util.List;

/** Dritter Teil von V und W: Spieler, Tiere, Handel, Optionen, Verbindung. Je Minecraft-Version eine eigene Datei. */
public final class U {
	private U() {}
	private static Minecraft mc() { return Minecraft.getInstance(); }

	// ---------- Spieler und Welt ----------
	public static int level() { return mc().player.experienceLevel; }
	public static float progress() { return mc().player.experienceProgress; }
	public static long time() { return mc().level.getOverworldClockTime(); }
	public static boolean raining() { return mc().level.isRaining(); }
	public static boolean sky() { return mc().level.canSeeSky(mc().player.blockPosition().above()); }
	public static boolean ground() { return mc().player.onGround(); }
	public static boolean gliding() { return mc().player.isFallFlying(); }
	public static double[] speed() { var v = mc().player.getDeltaMovement(); return new double[] {v.x * 20, v.y * 20, v.z * 20}; }
	public static float pitch() { return mc().player.getXRot(); }
	public static float maxHp() { return mc().player.getMaxHealth(); }
	public static float shield() { return mc().player.getAbsorptionAmount(); }
	public static float sat() { return mc().player.getFoodData().getSaturationLevel(); }
	public static int hurt() { return mc().player.hurtTime; }
	public static boolean creative() { return mc().player.isCreative(); }
	public static boolean single() { return mc().hasSingleplayerServer(); }
	public static boolean focused() { return mc().isWindowActive(); }
	public static int selected() { return mc().player.getInventory().getSelectedSlot(); }
	public static void select(int i) { mc().player.getInventory().setSelectedSlot(i); }
	public static void cmd(String s) { if (mc().player.connection != null) mc().player.connection.sendCommand(s); }
	public static void say(String s) { if (mc().player.connection != null) mc().player.connection.sendChat(s); }
	public static boolean using() { return mc().options.keyUse.isDown(); }
	public static boolean attacking() { return mc().options.keyAttack.isDown(); }
	public static String version() { return net.minecraft.SharedConstants.getCurrentVersion().name(); }

	// ---------- Items ----------
	/** {Hunger, Saettigung} oder null. */
	public static float[] food(ItemStack s) { var f = s.get(DataComponents.FOOD); return f == null ? null : new float[] {f.nutrition(), f.saturation()}; }
	private static final EquipmentSlot[] AS = {EquipmentSlot.FEET, EquipmentSlot.LEGS, EquipmentSlot.CHEST, EquipmentSlot.HEAD};
	/** {Platz 0 Schuhe .. 3 Helm, Ruestung, Haerte} oder null. */
	public static double[] armor(ItemStack s) {
		var q = s.get(DataComponents.EQUIPPABLE); if (q == null) return null; int n = -1; for (int i = 0; i < 4; i++) if (AS[i] == q.slot()) n = i; if (n < 0) return null; double[] o = {n, 0, 0};
		s.forEachModifier(q.slot(), (a, m) -> { if (a.equals(Attributes.ARMOR)) o[1] += m.amount(); if (a.equals(Attributes.ARMOR_TOUGHNESS)) o[2] += m.amount(); }); return o[1] == 0 ? null : o;
	}
	public static ItemStack worn(int slot) { return mc().player.getItemBySlot(AS[slot]); }

	// ---------- Lebewesen ----------
	public record Mob(int id, String kind, String type, String name, boolean baby, boolean animal, boolean enemy, double x, double y, double z, double h, float hp) {}
	private static Mob mob(LivingEntity l) { return new Mob(l.getId(), BuiltInRegistries.ENTITY_TYPE.getKey(l.getType()).getPath(), l.getType().getDescription().getString(), l.getName().getString(), l.isBaby(), l instanceof net.minecraft.world.entity.animal.Animal, l instanceof net.minecraft.world.entity.monster.Enemy, l.getX(), l.getY(), l.getZ(), l.getBbHeight(), l.getHealth()); }
	public static List<Mob> mobs() { List<Mob> l = new ArrayList<>(); for (Entity e : mc().level.entitiesForRendering()) if (e instanceof LivingEntity q && e != mc().player) l.add(mob(q)); return l; }
	/** Lebewesen im Fadenkreuz oder null. */
	public static Mob aim() { return mc().hitResult instanceof EntityHitResult h && h.getEntity() instanceof LivingEntity l ? mob(l) : null; }
	/** Reittier {Bloecke je Sekunde, Sprunghoehe, Leben, volles Leben} oder null. */
	public static double[] ride() {
		if (!(mc().player.getVehicle() instanceof LivingEntity l)) return null; double j = 0; try { j = l.getAttributeValue(Attributes.JUMP_STRENGTH); } catch (Exception ignored) {}
		return new double[] {l.getAttributeValue(Attributes.MOVEMENT_SPEED) * 42.16, j <= 0 ? 0 : -0.1817584952 * j * j * j + 3.689713992 * j * j + 2.128599134 * j - 0.343930367, l.getHealth(), l.getMaxHealth()};
	}
	public record Eff(String id, String name, int amp, int ticks, boolean good) {}
	public static List<Eff> effects() { List<Eff> l = new ArrayList<>(); for (var e : mc().player.getActiveEffects()) l.add(new Eff(e.getEffect().unwrapKey().map(k -> k.identifier().getPath()).orElse(""), e.getEffect().value().getDisplayName().getString(), e.getAmplifier(), e.isInfiniteDuration() ? -1 : e.getDuration(), e.getEffect().value().isBeneficial())); return l; }

	// ---------- Fenster im Spiel ----------
	/** "furnace", "merchant", "chest", "" */
	public static String screen() { if (!(mc().gui.screen() instanceof AbstractContainerScreen<?> s)) return ""; var h = s.getMenu(); return h instanceof AbstractFurnaceMenu ? "furnace" : h instanceof MerchantMenu ? "merchant" : W.sortable().isEmpty() ? "other" : h instanceof net.minecraft.world.inventory.InventoryMenu ? "inventory" : "chest"; }
	public static float cook() { return mc().player.containerMenu instanceof AbstractFurnaceMenu h ? h.getBurnProgress() : 0f; }
	/** Angebote des offenen Haendlers {Preis 1, Preis 2, Ware}. */
	public static List<ItemStack[]> offers() { List<ItemStack[]> l = new ArrayList<>(); if (mc().player.containerMenu instanceof MerchantMenu h) for (var o : h.getOffers()) l.add(new ItemStack[] {o.getCostA(), o.getCostB(), o.getResult()}); return l; }

	// ---------- Bloecke ----------
	/** Alle vollen Bloecke, die man als Item hat (Grundzustand). */
	public static List<Integer> cubes() { List<Integer> l = new ArrayList<>(); for (Block b : BuiltInRegistries.BLOCK) { BlockState s = b.defaultBlockState(); if (b.asItem() != net.minecraft.world.item.Items.AIR && !s.hasBlockEntity() && s.isSolidRender()) l.add(Block.getId(s)); } return l; }
	public static int held(ItemStack s) { return s.getItem() instanceof BlockItem b ? Block.getId(b.getBlock().defaultBlockState()) : -1; }
	/** Wie der Block in der Hand gesetzt wuerde: {x, y, z, Zustand} oder null. */
	public static int[] preview() {
		if (!(mc().hitResult instanceof BlockHitResult h) || h.getType() != net.minecraft.world.phys.HitResult.Type.BLOCK) return null; ItemStack s = W.hand(); if (!(s.getItem() instanceof BlockItem b)) return null;
		BlockPlaceContext c = new BlockPlaceContext(mc().player, InteractionHand.MAIN_HAND, s, h); if (!c.canPlace()) return null; BlockState t = b.getBlock().getStateForPlacement(c); BlockPos p = c.getClickedPos(); return t == null ? null : new int[] {p.getX(), p.getY(), p.getZ(), Block.getId(t)};
	}
	/** Kaesten eines Blocks (0..1) als {x1, y1, z1, x2, y2, z2}. */
	public static List<double[]> boxes(int id, int x, int y, int z) { List<double[]> l = new ArrayList<>(); Block.stateById(id).getShape(mc().level, new BlockPos(x, y, z)).forAllBoxes((a, b, c, d, e, f) -> l.add(new double[] {a, b, c, d, e, f})); return l; }
	public static int light(int x, int y, int z) { return mc().level.getBrightness(net.minecraft.world.level.LightLayer.BLOCK, new BlockPos(x, y, z)); }

	// ---------- Fortschritte ----------
	public record Adv(String id, String title, String text, ItemStack icon, String parent, boolean known) {}
	public static List<Adv> advancements() { List<Adv> l = new ArrayList<>(); for (var a : mc().player.connection.getAdvancements().tree().nodes()) { var e = a.holder(); e.value().display().ifPresent(d -> l.add(new Adv(e.id().toString(), d.title().getString(), d.description().getString(), d.icon().create(), e.value().parent().map(Object::toString).orElse(""), true))); } return l; }

	// ---------- Einstellungen ----------
	public static int view() { return mc().options.renderDistance().get(); }
	public static void view(int n) { mc().options.renderDistance().set(n); }
	public static int fps() { return mc().options.framerateLimit().get(); }
	public static void fps(int n) { mc().getFramerateLimitTracker().setFramerateLimit(n); }
	public static int particles() { return mc().options.particles().get().ordinal(); }
	public static void particles(int n) { mc().options.particles().set(net.minecraft.server.level.ParticleStatus.values()[n]); }
	public static boolean bob() { return mc().options.bobView().get(); }
	public static void bob(boolean b) { mc().options.bobView().set(b); }
	public static int graphics() { return -1; }
	public static void graphics(int n) {}
	/** {x, y, Breite, Hoehe, Vollbild} */
	public static int[] window() { var w = mc().getWindow(); return new int[] {w.getX(), w.getY(), w.getScreenWidth(), w.getScreenHeight(), mc().options.fullscreen().get() ? 1 : 0}; }
	public static long handle() { return mc().getWindow().handle(); }

	// ---------- Verbindung ----------
	public static boolean lost() { return mc().gui.screen() instanceof DisconnectedScreen; }
	public static void connect(String host) {
		var a = net.minecraft.client.multiplayer.resolver.ServerAddress.parseString(host); var i = new net.minecraft.client.multiplayer.ServerData(host, host, net.minecraft.client.multiplayer.ServerData.Type.OTHER);
		net.minecraft.client.gui.screens.ConnectScreen.startConnecting(new net.minecraft.client.gui.screens.TitleScreen(), mc(), a, i, false, null);
	}

	// ---------- Haken ----------
	public static void hooks() {
		net.fabricmc.fabric.api.event.player.AttackEntityCallback.EVENT.register((p, w, h, e, r) -> { try { if (w.isClientSide() && p == mc().player && e instanceof net.minecraft.world.entity.player.Player q && Combat.guard(q.getName().getString())) return net.minecraft.world.InteractionResult.FAIL; } catch (Throwable ignored) {} return net.minecraft.world.InteractionResult.PASS; });
		net.fabricmc.fabric.api.event.player.UseBlockCallback.EVENT.register((p, w, h, r) -> { try { if (w.isClientSide() && p == mc().player && h == InteractionHand.MAIN_HAND) Builder.used(); } catch (Throwable ignored) {} return net.minecraft.world.InteractionResult.PASS; });
		net.fabricmc.fabric.api.client.message.v1.ClientReceiveMessageEvents.GAME.register((m, bar) -> { try { if (!bar) Safe.chat(m.getString()); } catch (Throwable ignored) {} });
		net.fabricmc.fabric.api.client.message.v1.ClientReceiveMessageEvents.CHAT.register((m, s, prof, par, t) -> { try { Safe.chat(m.getString()); } catch (Throwable ignored) {} });
		net.fabricmc.fabric.api.client.screen.v1.ScreenEvents.AFTER_INIT.register((c, s, sw, sh) -> { boolean lost = s instanceof DisconnectedScreen; net.fabricmc.fabric.api.client.screen.v1.ScreenEvents.afterExtract(s).register((q, g) -> { try { if (lost) Safe.lost(app.cloudy.client.compat.GuiGraphics.of(g), s.width, s.height); if (!V.inWorld()) Safe.menu(app.cloudy.client.compat.GuiGraphics.of(g), s.width, s.height); } catch (Throwable ignored) {} }); });
	}
}
