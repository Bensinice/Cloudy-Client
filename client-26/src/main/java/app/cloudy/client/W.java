package app.cloudy.client;

import app.cloudy.client.compat.GLFW;
import app.cloudy.client.compat.GuiGraphics;
import app.cloudy.client.compat.MultiBufferSource;
import app.cloudy.client.compat.RenderType;
import app.cloudy.client.compat.WorldRenderContext;
import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.ChatScreen;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.particles.ParticleOptions;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.inventory.*;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.BlockHitResult;
import org.joml.Matrix4f;

import java.util.ArrayList;
import java.util.List;

/** Zweiter Teil von V: Bloecke, Kisten, Items, Tiere, Partikel und Bildschirm-Haken. Je Minecraft-Version eine eigene Datei, der Rest der Mod ist gleich. */
public final class W {
	private W() {}
	private static Minecraft mc() { return Minecraft.getInstance(); }
	private static BlockState st(int id) { return Block.stateById(id); }

	// ---------- Bloecke ----------
	public static int block(int x, int y, int z) { return Block.getId(mc().level.getBlockState(new BlockPos(x, y, z))); }
	public static boolean air(int id) { return st(id).isAir(); }
	public static boolean free(int id) { return st(id).canBeReplaced(); }
	public static boolean sameBlock(int a, int b) { return st(a).getBlock() == st(b).getBlock(); }
	public static int count() { return Block.BLOCK_STATE_REGISTRY.size(); }
	public static String key(int id) { return st(id).toString(); }
	public static String name(int id) { return st(id).getBlock().getName().getString(); }
	public static ItemStack item(int id) { return new ItemStack(st(id).getBlock().asItem()); }
	public static int color(int id) { return st(id).getMapColor(mc().level, BlockPos.ZERO).col; }
	public static int turn(int id) { return Block.getId(st(id).rotate(net.minecraft.world.level.block.Rotation.CLOCKWISE_90)); }
	/** Kann hier (Fuesse) ein Monster entstehen? Kein Blocklicht, fester Boden, Platz. */
	public static boolean spawn(int x, int y, int z) {
		var w = mc().level; BlockPos p = new BlockPos(x, y, z), d = p.below(); BlockState s = w.getBlockState(p), b = w.getBlockState(d);
		return s.getCollisionShape(w, p).isEmpty() && s.getFluidState().isEmpty() && b.isFaceSturdy(w, d, Direction.UP) && b.isValidSpawn(w, d, net.minecraft.world.entity.EntityTypes.ZOMBIE) && w.getBlockState(p.above()).getCollisionShape(w, p.above()).isEmpty() && w.getBrightness(LightLayer.BLOCK, p) == 0;
	}
	/** Block im Fadenkreuz {x, y, z, Seite x, y, z} oder null. */
	public static int[] look() { if (!(mc().hitResult instanceof BlockHitResult h) || h.getType() != net.minecraft.world.phys.HitResult.Type.BLOCK) return null; BlockPos p = h.getBlockPos(); Direction d = h.getDirection(); return new int[] {p.getX(), p.getY(), p.getZ(), d.getStepX(), d.getStepY(), d.getStepZ()}; }
	public static boolean chest(int x, int y, int z) { return mc().level.getBlockEntity(new BlockPos(x, y, z)) instanceof net.minecraft.world.Container; }
	public static boolean loaded(int x, int z) { return mc().level.getChunkSource().hasChunk(x >> 4, z >> 4); }
	public static String biome() { return mc().level.getBiome(mc().player.blockPosition()).unwrapKey().map(k -> k.identifier().getPath()).orElse(""); }

	// ---------- Kaesten im Raum ----------
	private static VertexConsumer bb; private static MultiBufferSource src; private static Matrix4f mat; private static double cx, cy, cz;
	public static boolean begin(Object ctx0) {
		WorldRenderContext ctx = (WorldRenderContext) ctx0; if (ctx.matrixStack() == null || mc().level == null) return false;
		mat = new Matrix4f(ctx.matrixStack().last().pose()); var c = ctx.camera().position(); cx = c.x; cy = c.y; cz = c.z;
		src = new MultiBufferSource(ctx.out()); bb = src.getBuffer(RenderType.color()); return true;
	}
	private static void v(double x, double y, double z, int c) { bb.addVertex(mat, (float) (x - cx), (float) (y - cy), (float) (z - cz)).setColor(c); }
	public static void quad(double[] p, int c) { for (int i = 0; i < 12; i += 3) v(p[i], p[i + 1], p[i + 2], c); }
	public static void end() { src.endBatch(); src = null; bb = null; }

	// ---------- Frei laufende Pets ----------
	/** Hoehe des Bodens unter (x, y, z) bis 6 Bloecke tief oder NaN. */
	public static double floor(double x, double y, double z) { var h = mc().level.clip(new net.minecraft.world.level.ClipContext(new net.minecraft.world.phys.Vec3(x, y, z), new net.minecraft.world.phys.Vec3(x, y - 6, z), net.minecraft.world.level.ClipContext.Block.COLLIDER, net.minecraft.world.level.ClipContext.Fluid.NONE, mc().player)); return h.getType() == net.minecraft.world.phys.HitResult.Type.BLOCK ? h.getLocation().y : Double.NaN; }
	public static boolean asleep() { return mc().player.isSleeping(); }
	public static void pet(Object ctx0, String id, double x, double y, double z, float yaw, float pitch, float roll, float sc, String emo, long start, PetLife.Look l) {
		WorldRenderContext ctx = (WorldRenderContext) ctx0; if (ctx.matrixStack() == null) return; var c = ctx.camera().position(); PoseStack ms = ctx.matrixStack(); BlockPos p = BlockPos.containing(x, y + 0.4, z);
		int light = mc().level.getBrightness(LightLayer.BLOCK, p) << 4 | mc().level.getBrightness(LightLayer.SKY, p) << 20; var vcp = new MultiBufferSource(ctx.out());
		ms.pushPose(); try { ms.translate(x - c.x, y - c.y, z - c.z); ms.rotate(new org.joml.Quaternionf().rotationY(yaw)); ms.translate(0, 0.25 * sc, 0); ms.rotate(new org.joml.Quaternionf().rotationXYZ(pitch, 0, roll)); ms.translate(0, -0.25 * sc, 0); ms.scale(sc, sc, sc); GLB.free(ms, vcp, light, net.minecraft.client.renderer.texture.OverlayTexture.NO_OVERLAY, id, emo, start, l); vcp.endBatch(); } finally { ms.popPose(); }
	}

	/** Bild im Raum: vier Ecken (links oben, links unten, rechts unten, rechts oben), leuchtet von selbst. */
	public static void picture(Object ctx0, String name, double[] p, float u1, float v1) {
		WorldRenderContext ctx = (WorldRenderContext) ctx0; if (ctx.matrixStack() == null) return; var c = ctx.camera().position(); PoseStack ms = ctx.matrixStack(); var vcp = new MultiBufferSource(ctx.out()); VertexConsumer v = vcp.getBuffer(RenderType.entityCutoutNoCull(Identifier.fromNamespaceAndPath("cloudy-client", "dyn/" + name)));
		for (int i = 3; i >= 0; i--) v.addVertex(ms.last().pose(), (float) (p[i * 3] - c.x), (float) (p[i * 3 + 1] - c.y), (float) (p[i * 3 + 2] - c.z)).setColor(-1).setUv(i < 2 ? 0 : u1, i == 0 || i == 3 ? 0 : v1).setOverlay(net.minecraft.client.renderer.texture.OverlayTexture.NO_OVERLAY).setLight(0xF000F0).setNormal(ms.last(), 0, 1, 0); vcp.endBatch();
	}

	// ---------- Modelle am Koerper ----------
	private static Identifier white;
	public static VertexConsumer solid(MultiBufferSource p) { if (white == null) { V.upload("white", new int[] {-1, -1, -1, -1}, 2); white = Identifier.fromNamespaceAndPath("cloudy-client", "dyn/white"); } return p.getBuffer(RenderType.entityCutoutNoCull(white)); }
	public static void vert(VertexConsumer vc, PoseStack m, float x, float y, float z, int argb, float nx, float ny, float nz, int light, int ov) { vc.addVertex(m.last().pose(), x, y, z).setColor(argb).setUv(0.5f, 0.5f).setOverlay(ov).setLight(light).setNormal(m.last(), nx, ny, nz); }

	/** Zubehoer an Kopf, Koerper und Armen (511 bis 530). */
	public static void acc(PoseStack ms, MultiBufferSource p, net.minecraft.client.model.geom.ModelPart head, net.minecraft.client.model.geom.ModelPart body, net.minecraft.client.model.geom.ModelPart armR, net.minecraft.client.model.geom.ModelPart armL, int light, int ov, Acc.Set s, boolean slim, boolean ely) {
		if (s.ids().isEmpty()) return;
		for (int g = 0; g < (Acc.glass(s) ? 2 : 1); g++) { boolean glass = g == 1; VertexConsumer v = glass ? glass(p) : solid(p);
			for (int i = 0; i < 5; i++) { ms.pushPose(); if (i < 4) (i == 0 ? head : i == 1 ? body : i == 2 ? armR : armL).translateAndRotate(ms); Acc.draw(s, new String[] {"head", "body", slim ? "armRs" : "armR", slim ? "armLs" : "armL", "root"}[i], glass, ely, (x, y, z, c, nx, ny, nz, gl) -> vert(v, ms, x, y, z, c, nx, ny, nz, gl ? 0xF000F0 : light, ov)); ms.popPose(); } }
	}
	private static VertexConsumer glass(MultiBufferSource p) { solid(p); return p.getBuffer(RenderType.entityTranslucent(white)); }
	/** PNG lesen: {{Breite, Hoehe}, Punkte 0xAARRGGBB}. */
	public static int[][] png(java.nio.file.Path f) { try (var in = java.nio.file.Files.newInputStream(f); var i = com.mojang.blaze3d.platform.NativeImage.read(in)) { int w = i.getWidth(), h = i.getHeight(); if (w > 1024 || h > 1024) return null; int[] o = new int[w * h]; for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) o[y * w + x] = i.getPixel(x, y); return new int[][] {{w, h}, o}; } catch (Exception e) { return null; } }

	// ---------- Items ----------
	public static ItemStack stack(String id) { try { return new ItemStack(BuiltInRegistries.ITEM.getValue(Identifier.parse(id))); } catch (Throwable t) { return ItemStack.EMPTY; } }
	public static String id(ItemStack s) { return BuiltInRegistries.ITEM.getKey(s.getItem()).toString(); }
	public static List<String> items() { List<String> l = new ArrayList<>(); for (var i : BuiltInRegistries.ITEM) l.add(BuiltInRegistries.ITEM.getKey(i).toString()); return l; }
	/** Alle Items eines Tags ("minecraft:planks"). */
	public static List<String> tag(String t) { List<String> l = new ArrayList<>(); for (var e : BuiltInRegistries.ITEM.getTagOrEmpty(net.minecraft.tags.TagKey.create(net.minecraft.core.registries.Registries.ITEM, Identifier.parse(t)))) l.add(BuiltInRegistries.ITEM.getKey(e.value()).toString()); return l; }
	public static void draw(GuiGraphics c, ItemStack s, int x, int y, boolean num) { c.renderItem(s, x, y); if (num) c.renderItemDecorations(mc().font, s, x, y); }
	/** Hebt Zeichnungen ueber andere Fenster (Itembilder liegen in der alten Version weit vorne). */
	public static void lift(GuiGraphics c, boolean on) { if (on) c.g.nextStratum(); }
	public static ItemStack hand() { return mc().player.getMainHandItem(); }
	public static ItemStack off() { return mc().player.getOffhandItem(); }
	public static float cool(ItemStack s) { return s.isEmpty() ? 0f : mc().player.getCooldowns().getCooldownPercent(s, 0f); }
	public static ItemStack slot(int i) { return mc().player.getInventory().getItem(i); }
	public static int slots() { return 36; }
	/** Rest-Haltbarkeit {uebrig, gesamt} oder null. */
	public static int[] wear(ItemStack s) { return s.isEmpty() || !s.isDamageableItem() ? null : new int[] {s.getMaxDamage() - s.getDamageValue(), s.getMaxDamage()}; }
	/** Inhalt einer Shulkerkiste oder null. */
	public static List<ItemStack> inside(ItemStack s) { var k = s.get(DataComponents.CONTAINER); if (k == null || !id(s).endsWith("shulker_box")) return null; List<ItemStack> l = new ArrayList<>(); k.itemCopies().forEach(l::add); return l.stream().allMatch(ItemStack::isEmpty) ? null : l; }
	/** Verzauberungen {id, Name}. */
	public static List<String[]> magic(ItemStack s) {
		List<String[]> l = new ArrayList<>();
		for (var t : List.of(DataComponents.ENCHANTMENTS, DataComponents.STORED_ENCHANTMENTS)) { var e = s.get(t); if (e != null) for (var r : e.keySet()) r.unwrapKey().ifPresent(k -> l.add(new String[] {k.identifier().getPath(), r.value().description().getString()})); }
		return l;
	}
	public static void line(List<Component> l, String s, int col) { l.add(Component.literal(s).withStyle(z -> z.withColor(col).withItalic(false))); }

	// ---------- Kisten sortieren ----------
	/** Plaetze, die sortiert werden duerfen (leer = dieser Bildschirm geht nicht). */
	public static List<Integer> sortable() {
		List<Integer> l = new ArrayList<>(); if (!(mc().gui.screen() instanceof AbstractContainerScreen<?> s)) return l; var h = s.getMenu();
		boolean own = h instanceof InventoryMenu; if (!own && !(h instanceof ChestMenu) && !(h instanceof ShulkerBoxMenu)) return l;
		for (int i = 0; i < h.slots.size(); i++) { var q = h.slots.get(i); if (own ? i >= 9 && i < 36 : q.container != mc().player.getInventory()) l.add(i); }
		return l;
	}
	public static ItemStack at(int slot) { return mc().player.containerMenu.slots.get(slot).getItem(); }
	public static boolean cursorEmpty() { return mc().player.containerMenu.getCarried().isEmpty(); }
	public static boolean same(ItemStack a, ItemStack b) { return ItemStack.isSameItemSameComponents(a, b); }
	public static int max(ItemStack s) { return s.getMaxStackSize(); }
	public static void click(int slot) { var h = mc().player.containerMenu; mc().gameMode.handleContainerInput(h.containerId, slot, 0, ContainerInput.PICKUP, mc().player); }

	// ---------- Lebewesen ----------
	public static float hp() { return mc().player.getHealth(); }
	public static int food() { return mc().player.getFoodData().getFoodLevel(); }
	public static boolean sneak() { return mc().player.isShiftKeyDown(); }
	public static boolean firstPerson() { return mc().options.getCameraType().isFirstPerson(); }
	/** Ort und Blickrichtung: {x, y, z, yaw, Dimension 0/1/2}. */
	public static double[] spot() { var p = mc().player; var d = mc().level.dimension(); return new double[] {p.getX(), p.getY(), p.getZ(), p.getYRot(), d == net.minecraft.world.level.Level.NETHER ? 1 : d == net.minecraft.world.level.Level.END ? 2 : 0}; }
	public static float bodyYaw() { return mc().player.yBodyRot; }
	/** Leben eines Lebewesens und Ort: {hp, x, y, z} oder null. */
	public static double[] mob(int id) { var e = mc().level.getEntity(id); return e instanceof LivingEntity l ? new double[] {l.getHealth(), l.getX(), l.getY() + l.getBbHeight(), l.getZ()} : null; }
	public record Pet(String uuid, String name, String kind, double x, double y, double z) {}
	/** Deine eigenen Tiere in der Naehe (Hund, Katze, Papagei) und gezaehmte Reittiere. */
	public static List<Pet> pets() {
		List<Pet> l = new ArrayList<>();
		for (var e : mc().level.entitiesForRendering()) {
			boolean mine = e instanceof net.minecraft.world.entity.TamableAnimal t && t.isTame() && t.getOwnerReference() != null && mc().player.getUUID().equals(t.getOwnerReference().getUUID()) || e instanceof net.minecraft.world.entity.animal.equine.AbstractHorse h && h.isTamed();
			if (mine) l.add(new Pet(e.getUUID().toString(), e.getName().getString(), BuiltInRegistries.ENTITY_TYPE.getKey(e.getType()).getPath(), e.getX(), e.getY(), e.getZ()));
		}
		return l;
	}
	/** Zieht gerade ein Fisch an der Angel? */
	public static boolean bite() { var f = mc().player.fishing; return f != null && f.isInWater() && f.getDeltaMovement().y < -0.12; }
	public static boolean fishing() { return mc().player.fishing != null; }
	public record Who(String name, double x, double y, double z, boolean me) {}
	/** Ort und Koerperdrehung eines Spielers genau fuer dieses Bild: {x, y, z, Drehung} oder null. */
	public static double[] where(String name) { float t = mc().getDeltaTracker().getGameTimeDeltaPartialTick(false); for (var p : mc().level.players()) if (p.getName().getString().equalsIgnoreCase(name)) { var q = p.getPosition(t); return new double[] {q.x, q.y, q.z, net.minecraft.util.Mth.rotLerp(t, p.yBodyRotO, p.yBodyRot)}; } return null; }
	public static boolean mounted() { return mc().player.isPassenger(); }
	/** Namen in der Spielerliste. */
	public static java.util.Set<String> online() { java.util.Set<String> l = new java.util.HashSet<>(); for (var e : mc().player.connection.getOnlinePlayers()) l.add(e.getProfile().name()); return l; }
	public static List<Who> players() { List<Who> l = new ArrayList<>(); for (var p : mc().level.players()) l.add(new Who(p.getName().getString(), p.getX(), p.getY(), p.getZ(), p == mc().player)); return l; }
	public static Component plate(Component t, String a, String b, int col) { return Component.literal(a + t.getString() + b).withStyle(z -> z.withColor(col)); }
	public static String me() { return mc().player.getName().getString(); }

	// ---------- Ton und Partikel ----------
	public static void sound(String id, float vol, float pitch) { try { mc().getSoundManager().play(net.minecraft.client.resources.sounds.SimpleSoundInstance.forUI(net.minecraft.core.Holder.direct(net.minecraft.sounds.SoundEvent.createVariableRangeEvent(Identifier.parse(id))), pitch, vol)); } catch (Throwable ignored) {} }
	public static void part(String k, double x, double y, double z, double vx, double vy, double vz) {
		ParticleOptions t = switch (k) { case "leaf" -> ParticleTypes.CHERRY_LEAVES; case "snow" -> ParticleTypes.SNOWFLAKE; case "fire" -> ParticleTypes.SMALL_FLAME; case "glow" -> ParticleTypes.END_ROD; case "heart" -> ParticleTypes.HEART; case "cloud" -> ParticleTypes.CLOUD; case "crit" -> ParticleTypes.ENCHANTED_HIT; default -> ParticleTypes.WAX_OFF; };
		mc().level.addParticle(t, x, y, z, vx, vy, vz);
	}

	// ---------- Pakete ----------
	/** Schaltet genau diese Paketdateien aus dem Launcher an (nur wenn sich etwas aendert). */
	public static void packs(java.util.Set<String> want) {
		var m = mc().getResourcePackRepository(); m.reload(); List<String> now = new ArrayList<>(m.getSelectedIds()), next = new ArrayList<>(); for (String s : now) if (!s.startsWith("file/") || want.contains(s.substring(5))) next.add(s);
		for (String s : want) if (m.isAvailable("file/" + s) && !next.contains("file/" + s)) next.add("file/" + s);
		if (next.equals(now)) return; m.setSelected(next); mc().options.updateResourcePacks(m);
	}

	// ---------- Tasten und Haken ----------
	public static java.util.function.BooleanSupplier key(String name, int glfw) { var k = GLFW.key("key.cloudy." + name, glfw); return k::consumeClick; }
	public static boolean chatOpen() { return mc().gui.screen() instanceof ChatScreen; }
	public static void hooks() {
		net.fabricmc.fabric.api.event.player.AttackEntityCallback.EVENT.register((p, w, h, e, r) -> { try { if (w.isClientSide() && p == mc().player) Fight.hit(e.getId()); } catch (Throwable ignored) {} return net.minecraft.world.InteractionResult.PASS; });
		net.fabricmc.fabric.api.client.message.v1.ClientReceiveMessageEvents.CHAT.register((m, sm, prof, par, ts) -> { try { String wn = prof == null ? "" : prof.name(); ChatTabs.add(m, wn); Poses.said(wn, m.getString()); } catch (Throwable ignored) {} });
		net.fabricmc.fabric.api.client.message.v1.ClientReceiveMessageEvents.GAME.register((m, bar) -> { try { if (!bar) { ChatTabs.add(m, null); Poses.said(null, m.getString()); } } catch (Throwable ignored) {} });
		net.fabricmc.fabric.api.client.screen.v1.ScreenEvents.AFTER_INIT.register((client, s, sw, sh) -> {
			if (s instanceof AbstractContainerScreen<?> || s instanceof ChatScreen) {
				net.fabricmc.fabric.api.client.screen.v1.ScreenEvents.afterExtract(s).register((q, g) -> { try { More.over(GuiGraphics.of(g), s.width, s.height, g.mouseX(), g.mouseY(), s instanceof ChatScreen); } catch (Throwable ignored) {} });
				net.fabricmc.fabric.api.client.screen.v1.ScreenMouseEvents.allowMouseClick(s).register((q, e) -> { try { return !More.click((int) e.x(), (int) e.y()); } catch (Throwable t) { return true; } });
			}
		});
	}
}
