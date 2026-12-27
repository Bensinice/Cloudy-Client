package app.cloudy.client;

import com.mojang.blaze3d.systems.RenderSystem;
import net.fabricmc.fabric.api.client.rendering.v1.WorldRenderContext;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gl.ShaderProgramKeys;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.ChatScreen;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.screen.ingame.HandledScreen;
import net.minecraft.client.render.*;
import net.minecraft.component.DataComponentTypes;
import net.minecraft.entity.LivingEntity;
import net.minecraft.item.ItemStack;
import net.minecraft.item.Items;
import net.minecraft.particle.ParticleEffect;
import net.minecraft.particle.ParticleTypes;
import net.minecraft.registry.Registries;
import net.minecraft.screen.GenericContainerScreenHandler;
import net.minecraft.screen.PlayerScreenHandler;
import net.minecraft.screen.ShulkerBoxScreenHandler;
import net.minecraft.screen.slot.SlotActionType;
import net.minecraft.text.Text;
import net.minecraft.util.Identifier;
import net.minecraft.util.hit.BlockHitResult;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import net.minecraft.world.LightType;
import org.joml.Matrix4f;

import java.util.ArrayList;
import java.util.List;

/** Zweiter Teil von V: Bloecke, Kisten, Items, Tiere, Partikel und Bildschirm-Haken. Je Minecraft-Version eine eigene Datei, der Rest der Mod ist gleich. */
public final class W {
	private W() {}
	private static MinecraftClient mc() { return MinecraftClient.getInstance(); }
	private static BlockState st(int id) { return Block.getStateFromRawId(id); }

	// ---------- Bloecke ----------
	public static int block(int x, int y, int z) { return Block.getRawIdFromState(mc().world.getBlockState(new BlockPos(x, y, z))); }
	public static boolean air(int id) { return st(id).isAir(); }
	public static boolean free(int id) { return st(id).isReplaceable(); }
	public static boolean sameBlock(int a, int b) { return st(a).getBlock() == st(b).getBlock(); }
	public static int count() { return Block.STATE_IDS.size(); }
	public static String key(int id) { return st(id).toString(); }
	public static String name(int id) { return st(id).getBlock().getName().getString(); }
	public static ItemStack item(int id) { return new ItemStack(st(id).getBlock().asItem()); }
	public static int color(int id) { return st(id).getMapColor(mc().world, BlockPos.ORIGIN).color; }
	public static int turn(int id) { return Block.getRawIdFromState(st(id).rotate(net.minecraft.util.BlockRotation.CLOCKWISE_90)); }
	/** Kann hier (Fuesse) ein Monster entstehen? Kein Blocklicht, fester Boden, Platz. */
	public static boolean spawn(int x, int y, int z) {
		var w = mc().world; BlockPos p = new BlockPos(x, y, z), d = p.down(); BlockState s = w.getBlockState(p), b = w.getBlockState(d);
		return s.getCollisionShape(w, p).isEmpty() && s.getFluidState().isEmpty() && b.isSideSolidFullSquare(w, d, Direction.UP) && b.allowsSpawning(w, d, net.minecraft.entity.EntityType.ZOMBIE) && w.getBlockState(p.up()).getCollisionShape(w, p.up()).isEmpty() && w.getLightLevel(LightType.BLOCK, p) == 0;
	}
	/** Block im Fadenkreuz {x, y, z, Seite x, y, z} oder null. */
	public static int[] look() { if (!(mc().crosshairTarget instanceof BlockHitResult h) || h.getType() != net.minecraft.util.hit.HitResult.Type.BLOCK) return null; BlockPos p = h.getBlockPos(); Direction d = h.getSide(); return new int[] {p.getX(), p.getY(), p.getZ(), d.getOffsetX(), d.getOffsetY(), d.getOffsetZ()}; }
	public static boolean chest(int x, int y, int z) { return mc().world.getBlockEntity(new BlockPos(x, y, z)) instanceof net.minecraft.inventory.Inventory; }
	public static boolean loaded(int x, int z) { return mc().world.getChunkManager().isChunkLoaded(x >> 4, z >> 4); }
	public static String biome() { return mc().world.getBiome(mc().player.getBlockPos()).getKey().map(k -> k.getValue().getPath()).orElse(""); }

	// ---------- Kaesten im Raum ----------
	private static BufferBuilder bb; private static Matrix4f mat; private static double cx, cy, cz;
	public static boolean begin(Object ctx0) {
		WorldRenderContext ctx = (WorldRenderContext) ctx0; if (ctx.matrixStack() == null || mc().world == null) return false;
		mat = new Matrix4f(ctx.matrixStack().peek().getPositionMatrix()); var c = ctx.camera().getPos(); cx = c.x; cy = c.y; cz = c.z;
		RenderSystem.enableBlend(); RenderSystem.defaultBlendFunc(); RenderSystem.enableDepthTest(); RenderSystem.depthMask(false); RenderSystem.disableCull(); RenderSystem.setShader(ShaderProgramKeys.POSITION_COLOR);
		bb = Tessellator.getInstance().begin(VertexFormat.DrawMode.QUADS, VertexFormats.POSITION_COLOR); return true;
	}
	private static void v(double x, double y, double z, int c) { bb.vertex(mat, (float) (x - cx), (float) (y - cy), (float) (z - cz)).color(c); }
	public static void quad(double[] p, int c) { for (int i = 0; i < 12; i += 3) v(p[i], p[i + 1], p[i + 2], c); }
	public static void end() { try { var b = bb.endNullable(); if (b != null) BufferRenderer.drawWithGlobalProgram(b); } finally { bb = null; RenderSystem.depthMask(true); RenderSystem.enableCull(); RenderSystem.disableBlend(); } }

	// ---------- Frei laufende Pets ----------
	/** Hoehe des Bodens unter (x, y, z) bis 6 Bloecke tief oder NaN. */
	public static double floor(double x, double y, double z) { var h = mc().world.raycast(new net.minecraft.world.RaycastContext(new net.minecraft.util.math.Vec3d(x, y, z), new net.minecraft.util.math.Vec3d(x, y - 6, z), net.minecraft.world.RaycastContext.ShapeType.COLLIDER, net.minecraft.world.RaycastContext.FluidHandling.NONE, mc().player)); return h.getType() == net.minecraft.util.hit.HitResult.Type.BLOCK ? h.getPos().y : Double.NaN; }
	public static boolean asleep() { return mc().player.isSleeping(); }
	public static void pet(Object ctx0, String id, double x, double y, double z, float yaw, float pitch, float roll, float sc, String emo, long start, PetLife.Look l) {
		WorldRenderContext ctx = (WorldRenderContext) ctx0; if (ctx.matrixStack() == null) return; var c = ctx.camera().getPos(); var ms = ctx.matrixStack(); BlockPos p = BlockPos.ofFloored(x, y + 0.4, z);
		int light = mc().world.getLightLevel(net.minecraft.world.LightType.BLOCK, p) << 4 | mc().world.getLightLevel(net.minecraft.world.LightType.SKY, p) << 20; var vcp = mc().getBufferBuilders().getEntityVertexConsumers();
		ms.push(); try { ms.translate(x - c.x, y - c.y, z - c.z); ms.multiply(new org.joml.Quaternionf().rotationY(yaw)); ms.translate(0, 0.25 * sc, 0); ms.multiply(new org.joml.Quaternionf().rotationXYZ(pitch, 0, roll)); ms.translate(0, -0.25 * sc, 0); ms.scale(sc, sc, sc); GLB.free(ms, vcp, light, net.minecraft.client.render.OverlayTexture.DEFAULT_UV, id, emo, start, l); vcp.draw(); } finally { ms.pop(); }
	}

	/** Bild im Raum: vier Ecken (links oben, links unten, rechts unten, rechts oben), leuchtet von selbst. */
	public static void picture(Object ctx0, String name, double[] p, float u1, float v1) {
		WorldRenderContext ctx = (WorldRenderContext) ctx0; if (ctx.matrixStack() == null) return; var c = ctx.camera().getPos(); var ms = ctx.matrixStack(); var vcp = mc().getBufferBuilders().getEntityVertexConsumers(); VertexConsumer v = vcp.getBuffer(RenderLayer.getEntityCutoutNoCull(Identifier.of("cloudy-client", "dyn/" + name)));
		for (int i = 0; i < 4; i++) v.vertex(ms.peek().getPositionMatrix(), (float) (p[i * 3] - c.x), (float) (p[i * 3 + 1] - c.y), (float) (p[i * 3 + 2] - c.z)).color(-1).texture(i < 2 ? 0 : u1, i == 0 || i == 3 ? 0 : v1).overlay(net.minecraft.client.render.OverlayTexture.DEFAULT_UV).light(0xF000F0).normal(ms.peek(), 0, 1, 0); vcp.draw();
	}

	// ---------- Modelle am Koerper ----------
	private static Identifier white;
	public static VertexConsumer solid(VertexConsumerProvider p) { if (white == null) { V.upload("white", new int[] {-1, -1, -1, -1}, 2); white = Identifier.of("cloudy-client", "dyn/white"); } return p.getBuffer(RenderLayer.getEntityCutoutNoCull(white)); }
	public static void vert(VertexConsumer vc, net.minecraft.client.util.math.MatrixStack m, float x, float y, float z, int argb, float nx, float ny, float nz, int light, int ov) { vc.vertex(m.peek().getPositionMatrix(), x, y, z).color(argb).texture(0.5f, 0.5f).overlay(ov).light(light).normal(m.peek(), nx, ny, nz); }

	/** Zubehoer an Kopf, Koerper und Armen (511 bis 530). */
	public static void acc(net.minecraft.client.util.math.MatrixStack ms, VertexConsumerProvider p, net.minecraft.client.model.ModelPart head, net.minecraft.client.model.ModelPart body, net.minecraft.client.model.ModelPart armR, net.minecraft.client.model.ModelPart armL, int light, int ov, Acc.Set s, boolean slim, boolean ely) {
		if (s.ids().isEmpty()) return;
		for (int g = 0; g < (Acc.glass(s) ? 2 : 1); g++) { boolean glass = g == 1; VertexConsumer v = glass ? glass(p) : solid(p);
			for (int i = 0; i < 5; i++) { ms.push(); if (i < 4) (i == 0 ? head : i == 1 ? body : i == 2 ? armR : armL).rotate(ms); Acc.draw(s, new String[] {"head", "body", slim ? "armRs" : "armR", slim ? "armLs" : "armL", "root"}[i], glass, ely, (x, y, z, c, nx, ny, nz, gl) -> vert(v, ms, x, y, z, c, nx, ny, nz, gl ? 0xF000F0 : light, ov)); ms.pop(); } }
	}
	private static VertexConsumer glass(VertexConsumerProvider p) { solid(p); return p.getBuffer(RenderLayer.getEntityTranslucent(white)); }
	/** PNG lesen: {{Breite, Hoehe}, Punkte 0xAARRGGBB}. */
	public static int[][] png(java.nio.file.Path f) { try (var in = java.nio.file.Files.newInputStream(f); var i = net.minecraft.client.texture.NativeImage.read(in)) { int w = i.getWidth(), h = i.getHeight(); if (w > 1024 || h > 1024) return null; int[] o = new int[w * h]; for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) o[y * w + x] = i.getColorArgb(x, y); return new int[][] {{w, h}, o}; } catch (Exception e) { return null; } }

	// ---------- Items ----------
	public static ItemStack stack(String id) { try { return new ItemStack(Registries.ITEM.get(Identifier.of(id))); } catch (Throwable t) { return ItemStack.EMPTY; } }
	public static String id(ItemStack s) { return Registries.ITEM.getId(s.getItem()).toString(); }
	public static List<String> items() { List<String> l = new ArrayList<>(); for (var i : Registries.ITEM) l.add(Registries.ITEM.getId(i).toString()); return l; }
	/** Alle Items eines Tags ("minecraft:planks"). */
	public static List<String> tag(String t) { List<String> l = new ArrayList<>(); for (var e : Registries.ITEM.iterateEntries(net.minecraft.registry.tag.TagKey.of(net.minecraft.registry.RegistryKeys.ITEM, Identifier.of(t)))) l.add(Registries.ITEM.getId(e.value()).toString()); return l; }
	public static void draw(DrawContext c, ItemStack s, int x, int y, boolean num) { c.drawItem(s, x, y); if (num) c.drawStackOverlay(mc().textRenderer, s, x, y); }
	/** Hebt Zeichnungen ueber andere Fenster (Itembilder liegen in der alten Version weit vorne). */
	public static void lift(DrawContext c, boolean on) { if (on) { c.getMatrices().push(); c.getMatrices().translate(0f, 0f, 420f); } else c.getMatrices().pop(); }
	public static ItemStack hand() { return mc().player.getMainHandStack(); }
	public static ItemStack off() { return mc().player.getOffHandStack(); }
	public static float cool(ItemStack s) { return s.isEmpty() ? 0f : mc().player.getItemCooldownManager().getCooldownProgress(s, 0f); }
	public static ItemStack slot(int i) { return mc().player.getInventory().getStack(i); }
	public static int slots() { return 36; }
	/** Rest-Haltbarkeit {uebrig, gesamt} oder null. */
	public static int[] wear(ItemStack s) { return s.isEmpty() || !s.isDamageable() ? null : new int[] {s.getMaxDamage() - s.getDamage(), s.getMaxDamage()}; }
	/** Inhalt einer Shulkerkiste oder null. */
	public static List<ItemStack> inside(ItemStack s) { var k = s.get(DataComponentTypes.CONTAINER); if (k == null || !id(s).endsWith("shulker_box")) return null; List<ItemStack> l = new ArrayList<>(); k.stream().forEach(l::add); return l.stream().allMatch(ItemStack::isEmpty) ? null : l; }
	/** Verzauberungen {id, Name}. */
	public static List<String[]> magic(ItemStack s) {
		List<String[]> l = new ArrayList<>();
		for (var t : List.of(DataComponentTypes.ENCHANTMENTS, DataComponentTypes.STORED_ENCHANTMENTS)) { var e = s.get(t); if (e != null) for (var r : e.getEnchantments()) r.getKey().ifPresent(k -> l.add(new String[] {k.getValue().getPath(), r.value().description().getString()})); }
		return l;
	}
	public static void line(List<Text> l, String s, int col) { l.add(Text.literal(s).styled(z -> z.withColor(col).withItalic(false))); }

	// ---------- Kisten sortieren ----------
	/** Plaetze, die sortiert werden duerfen (leer = dieser Bildschirm geht nicht). */
	public static List<Integer> sortable() {
		List<Integer> l = new ArrayList<>(); if (!(mc().currentScreen instanceof HandledScreen<?> s)) return l; var h = s.getScreenHandler();
		boolean own = h instanceof PlayerScreenHandler; if (!own && !(h instanceof GenericContainerScreenHandler) && !(h instanceof ShulkerBoxScreenHandler)) return l;
		for (int i = 0; i < h.slots.size(); i++) { var q = h.slots.get(i); if (own ? i >= 9 && i < 36 : q.inventory != mc().player.getInventory()) l.add(i); }
		return l;
	}
	public static ItemStack at(int slot) { return mc().player.currentScreenHandler.slots.get(slot).getStack(); }
	public static boolean cursorEmpty() { return mc().player.currentScreenHandler.getCursorStack().isEmpty(); }
	public static boolean same(ItemStack a, ItemStack b) { return ItemStack.areItemsAndComponentsEqual(a, b); }
	public static int max(ItemStack s) { return s.getMaxCount(); }
	public static void click(int slot) { var h = mc().player.currentScreenHandler; mc().interactionManager.clickSlot(h.syncId, slot, 0, SlotActionType.PICKUP, mc().player); }

	// ---------- Lebewesen ----------
	public static float hp() { return mc().player.getHealth(); }
	public static int food() { return mc().player.getHungerManager().getFoodLevel(); }
	public static boolean sneak() { return mc().player.isSneaking(); }
	public static boolean firstPerson() { return mc().options.getPerspective().isFirstPerson(); }
	/** Ort und Blickrichtung: {x, y, z, yaw, Dimension 0/1/2}. */
	public static double[] spot() { var p = mc().player; var d = mc().world.getRegistryKey(); return new double[] {p.getX(), p.getY(), p.getZ(), p.getYaw(), d == net.minecraft.world.World.NETHER ? 1 : d == net.minecraft.world.World.END ? 2 : 0}; }
	public static float bodyYaw() { return mc().player.getBodyYaw(); }
	/** Leben eines Lebewesens und Ort: {hp, x, y, z} oder null. */
	public static double[] mob(int id) { var e = mc().world.getEntityById(id); return e instanceof LivingEntity l ? new double[] {l.getHealth(), l.getX(), l.getY() + l.getHeight(), l.getZ()} : null; }
	public record Pet(String uuid, String name, String kind, double x, double y, double z) {}
	/** Deine eigenen Tiere in der Naehe (Hund, Katze, Papagei) und gezaehmte Reittiere. */
	public static List<Pet> pets() {
		List<Pet> l = new ArrayList<>();
		for (var e : mc().world.getEntities()) {
			boolean mine = e instanceof net.minecraft.entity.passive.TameableEntity t && t.isTamed() && mc().player.getUuid().equals(t.getOwnerUuid()) || e instanceof net.minecraft.entity.passive.AbstractHorseEntity h && h.isTame();
			if (mine) l.add(new Pet(e.getUuid().toString(), e.getName().getString(), Registries.ENTITY_TYPE.getId(e.getType()).getPath(), e.getX(), e.getY(), e.getZ()));
		}
		return l;
	}
	/** Zieht gerade ein Fisch an der Angel? */
	public static boolean bite() { var f = mc().player.fishHook; return f != null && f.isTouchingWater() && f.getVelocity().y < -0.12; }
	public static boolean fishing() { return mc().player.fishHook != null; }
	public record Who(String name, double x, double y, double z, boolean me) {}
	/** Ort und Koerperdrehung eines Spielers genau fuer dieses Bild: {x, y, z, Drehung} oder null. */
	public static double[] where(String name) { float t = mc().getRenderTickCounter().getTickDelta(false); for (var p : mc().world.getPlayers()) if (p.getName().getString().equalsIgnoreCase(name)) { var q = p.getLerpedPos(t); return new double[] {q.x, q.y, q.z, net.minecraft.util.math.MathHelper.lerpAngleDegrees(t, p.prevBodyYaw, p.bodyYaw)}; } return null; }
	public static boolean mounted() { return mc().player.hasVehicle(); }
	/** Namen in der Spielerliste. */
	public static java.util.Set<String> online() { java.util.Set<String> l = new java.util.HashSet<>(); for (var e : mc().player.networkHandler.getPlayerList()) l.add(e.getProfile().getName()); return l; }
	public static List<Who> players() { List<Who> l = new ArrayList<>(); for (var p : mc().world.getPlayers()) l.add(new Who(p.getName().getString(), p.getX(), p.getY(), p.getZ(), p == mc().player)); return l; }
	public static Text plate(Text t, String a, String b, int col) { return Text.literal(a + t.getString() + b).styled(z -> z.withColor(col)); }
	public static String me() { return mc().player.getName().getString(); }

	// ---------- Ton und Partikel ----------
	public static void sound(String id, float vol, float pitch) { try { mc().getSoundManager().play(net.minecraft.client.sound.PositionedSoundInstance.master(net.minecraft.sound.SoundEvent.of(Identifier.of(id)), pitch, vol)); } catch (Throwable ignored) {} }
	public static void part(String k, double x, double y, double z, double vx, double vy, double vz) {
		ParticleEffect t = switch (k) { case "leaf" -> ParticleTypes.CHERRY_LEAVES; case "snow" -> ParticleTypes.SNOWFLAKE; case "fire" -> ParticleTypes.SMALL_FLAME; case "glow" -> ParticleTypes.END_ROD; case "heart" -> ParticleTypes.HEART; case "cloud" -> ParticleTypes.CLOUD; case "crit" -> ParticleTypes.ENCHANTED_HIT; default -> ParticleTypes.WAX_OFF; };
		mc().world.addParticle(t, x, y, z, vx, vy, vz);
	}

	// ---------- Pakete ----------
	/** Schaltet genau diese Paketdateien aus dem Launcher an (nur wenn sich etwas aendert). */
	public static void packs(java.util.Set<String> want) {
		var m = mc().getResourcePackManager(); m.scanPacks(); List<String> now = new ArrayList<>(m.getEnabledIds()), next = new ArrayList<>(); for (String s : now) if (!s.startsWith("file/") || want.contains(s.substring(5))) next.add(s);
		for (String s : want) if (m.hasProfile("file/" + s) && !next.contains("file/" + s)) next.add("file/" + s);
		if (next.equals(now)) return; m.setEnabledProfiles(next); mc().options.refreshResourcePacks(m);
	}

	// ---------- Tasten und Haken ----------
	public static java.util.function.BooleanSupplier key(String name, int glfw) { var k = net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper.registerKeyBinding(new net.minecraft.client.option.KeyBinding("key.cloudy." + name, net.minecraft.client.util.InputUtil.Type.KEYSYM, glfw, "category.cloudy")); return k::wasPressed; }
	public static boolean chatOpen() { return mc().currentScreen instanceof ChatScreen; }
	public static void hooks() {
		net.fabricmc.fabric.api.event.player.AttackEntityCallback.EVENT.register((p, w, h, e, r) -> { try { if (w.isClient() && p == mc().player) Fight.hit(e.getId()); } catch (Throwable ignored) {} return net.minecraft.util.ActionResult.PASS; });
		net.fabricmc.fabric.api.client.message.v1.ClientReceiveMessageEvents.CHAT.register((m, sm, prof, par, ts) -> { try { String wn = prof == null ? "" : prof.getName(); ChatTabs.add(m, wn); Poses.said(wn, m.getString()); } catch (Throwable ignored) {} });
		net.fabricmc.fabric.api.client.message.v1.ClientReceiveMessageEvents.GAME.register((m, bar) -> { try { if (!bar) { ChatTabs.add(m, null); Poses.said(null, m.getString()); } } catch (Throwable ignored) {} });
		net.fabricmc.fabric.api.client.screen.v1.ScreenEvents.AFTER_INIT.register((client, s, sw, sh) -> {
			if (s instanceof HandledScreen<?> || s instanceof ChatScreen) {
				net.fabricmc.fabric.api.client.screen.v1.ScreenEvents.afterRender(s).register((q, c, mx, my, d) -> { try { More.over(c, s.width, s.height, mx, my, s instanceof ChatScreen); } catch (Throwable ignored) {} });
				net.fabricmc.fabric.api.client.screen.v1.ScreenMouseEvents.allowMouseClick(s).register((q, x, y, b) -> { try { return !More.click((int) x, (int) y); } catch (Throwable t) { return true; } });
			}
		});
	}
}
