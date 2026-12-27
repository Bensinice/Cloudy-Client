package app.cloudy.client;

import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.DeathScreen;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.client.gui.screens.inventory.BookViewScreen;
import net.minecraft.core.BlockPos;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.particles.BlockParticleOption;
import net.minecraft.core.particles.ParticleOptions;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.network.chat.Style;
import net.minecraft.resources.Identifier;
import net.minecraft.world.inventory.ContainerInput;
import net.minecraft.world.inventory.CraftingMenu;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** Vierter Teil von V, W und U: Menues, Tasten, Chattexte, feine Partikel. Je Minecraft-Version eine eigene Datei. */
public final class N {
	private N() {}
	private static Minecraft mc() { return Minecraft.getInstance(); }

	// ---------- Tasten ----------
	/** Alle belegten Tasten {Name, Taste, Kennung}. */
	public static List<String[]> keys() { List<String[]> l = new ArrayList<>(); for (var k : mc().options.keyMappings) if (!k.isUnbound()) l.add(new String[] {Component.translatable(k.getName()).getString(), k.getTranslatedKeyMessage().getString(), k.saveString()}); return l; }
	public static void controls() { mc().gui.setScreen(new net.minecraft.client.gui.screens.options.controls.KeyBindsScreen(null, mc().options)); }

	/** Buchstabe zu einer Taste, so wie er auf deiner Tastatur steht. */
	public static String letter(int k) { int c = app.cloudy.client.compat.GLFW.toScan(k); String s = c == 0 ? "" : com.mojang.blaze3d.platform.InputConstants.Type.KEYBOARD.getOrCreate(c).getDisplayName().getString(); return s.length() == 1 ? s.toLowerCase(java.util.Locale.ROOT) : ""; }

	// ---------- Kisten ----------
	/** Ort aller Plaetze {Nummer, x, y, eigenes Inventar}. */
	public static List<int[]> slots() { List<int[]> l = new ArrayList<>(); if (!(mc().gui.screen() instanceof AbstractContainerScreen<?> s)) return l; var a = (app.cloudy.client.mixin.SlotAccessor) s; for (int i = 0; i < s.getMenu().slots.size(); i++) { var q = s.getMenu().slots.get(i); if (q.isActive()) l.add(new int[] {i, a.cloudy$x() + q.x, a.cloudy$y() + q.y, q.container == mc().player.getInventory() ? 1 : 0}); } return l; }
	/** Oben links des Kistenfensters. */
	public static int[] frame() { return mc().gui.screen() instanceof AbstractContainerScreen<?> s ? new int[] {((app.cloudy.client.mixin.SlotAccessor) s).cloudy$x(), ((app.cloudy.client.mixin.SlotAccessor) s).cloudy$y()} : null; }
	public static boolean creativeTab() { return mc().gui.screen() instanceof net.minecraft.client.gui.screens.inventory.CreativeModeInventoryScreen; }
	public static void click(int slot, int button, boolean quick) { var h = mc().player.containerMenu; mc().gameMode.handleContainerInput(h.containerId, slot, button, quick ? ContainerInput.QUICK_MOVE : ContainerInput.PICKUP, mc().player); }
	public static boolean bench() { return mc().player.containerMenu instanceof CraftingMenu; }
	public static String text(String key) { return Component.translatable(key).getString(); }
	public static String title() { return mc().gui.screen() == null ? "" : mc().gui.screen().getTitle().getString(); }

	public static void page(String k) { var mc = mc(); switch (k) { case "mods" -> V.open(new CloudyModsScreen(null)); case "hud" -> V.open(new HudEditorScreen(null)); case "photo" -> PhotoScreen.open(mc); case "way" -> V.open(new WaypointScreen()); case "music" -> V.open(new SpotifyScreen(null)); case "build" -> V.open(new BuildScreen()); default -> { } } }

	// ---------- Buecher ----------
	/** Seiten des Buchs in der Hand oder leer. */
	public static List<String> book() { List<String> l = new ArrayList<>(); for (ItemStack s : new ItemStack[] {W.hand(), W.off()}) { var b = s.get(DataComponents.WRITTEN_BOOK_CONTENT); if (b != null) { for (Component t : b.getPages(false)) l.add(t.getString()); return l; } } return l; }

	/** Normale Schrift in beliebiger Groesse. */
	/** Etwas verschoben und verkleinert zeichnen. */
	public static void scaled(GuiGraphics c, float x, float y, float k, Runnable r) { var m = c.pose(); m.pushPose(); m.translate(x, y, 0); m.scale(k, k, 1f); r.run(); m.popPose(); }
	public static void write(GuiGraphics c, String s, float x, float y, float k, int col) { var m = c.pose(); m.pushPose(); m.translate(x, y, 0); m.scale(k, k, 1f); c.drawString(mc().font, s, 0, 0, col, false); m.popPose(); }

	// ---------- Chat ----------
	/** Faerbt Namen im Text; head setzt den Kopf des Spielers davor. */
	public static Component paint(Component t, java.util.Map<String, Integer> names, boolean head) {
		MutableComponent out = Component.empty(); boolean[] hit = {false}; List<Object[]> parts = new ArrayList<>(); t.visitUnbounded((Style s, String x) -> { parts.add(new Object[] {s, x}); return Optional.empty(); }, Style.EMPTY);
		for (Object[] p : parts) { Style s = (Style) p[0]; String x = (String) p[1]; int at = 0; var m = Menus.WORD.matcher(x); while (m.find()) { Integer c = names.get(m.group().toLowerCase(java.util.Locale.ROOT)); if (c == null) continue; out.append(Component.literal(x.substring(at, m.start())).setStyle(s)); if (head && !hit[0]) out.append(face(m.group())).append(Component.literal(" ")); hit[0] = true; out.append(Component.literal(m.group()).setStyle(c < 0 ? s : s.withColor(c))); at = m.end(); } out.append(Component.literal(x.substring(at)).setStyle(s)); }
		return hit[0] ? out : t;
	}
	private static Component face(String n) { var i = mc().getConnection() == null ? null : mc().getConnection().getPlayerInfo(n); return Component.object(new net.minecraft.network.chat.contents.objects.PlayerSprite(i != null ? net.minecraft.world.item.component.ResolvableProfile.createResolved(i.getProfile()) : net.minecraft.world.item.component.ResolvableProfile.createUnresolved(n), true)); }

	// ---------- Welt ----------
	/** Feine Teilchen, die es in jeder Version gibt. */
	public static void part(String k, double x, double y, double z, double vx, double vy, double vz) {
		ParticleOptions t = switch (k) { case "breath" -> ParticleTypes.WHITE_SMOKE; case "smoke" -> ParticleTypes.CAMPFIRE_COSY_SMOKE; case "firefly" -> ParticleTypes.FIREFLY; case "dust" -> ParticleTypes.WHITE_ASH; case "spark" -> ParticleTypes.SMALL_FLAME; case "lava" -> ParticleTypes.LAVA; case "ice" -> ParticleTypes.WAX_OFF; case "splash" -> ParticleTypes.SPLASH; case "petal" -> ParticleTypes.CHERRY_LEAVES; default -> new BlockParticleOption(ParticleTypes.FALLING_DUST, BuiltInRegistries.BLOCK.getValue(Identifier.parse(k)).defaultBlockState()); };
		mc().level.addParticle(t, x, y, z, vx, vy, vz);
	}
	/** Unsichtbares Licht nur auf diesem PC: setzt oder entfernt einen Lichtblock in der Luft. */
	public static boolean glow(int x, int y, int z, int level) {
		BlockPos p = new BlockPos(x, y, z); var s = mc().level.getBlockState(p); boolean mine = s.is(Blocks.LIGHT); if (!s.is(Blocks.AIR) && !s.is(Blocks.CAVE_AIR) && !mine) return false;
		mc().level.setBlock(p, level <= 0 ? Blocks.AIR.defaultBlockState() : Blocks.LIGHT.defaultBlockState().setValue(net.minecraft.world.level.block.LightBlock.LEVEL, Math.min(15, level)), Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE); return true;
	}
	public static boolean isLight(int x, int y, int z) { return mc().level.getBlockState(new BlockPos(x, y, z)).is(Blocks.LIGHT); }
	/** Leuchtkraft des Blocks in der Hand. */
	public static int shine(ItemStack s) { int h = U.held(s); return h < 0 ? W.id(s).equals("minecraft:lava_bucket") ? 14 : 0 : Block.stateById(h).getLightEmission(); }
	/** Hoehe der obersten Flaeche (erste freie Stelle darueber). */
	public static int top(int x, int z) { return mc().level.getHeight(net.minecraft.world.level.levelgen.Heightmap.Types.MOTION_BLOCKING, x, z); }
	public static boolean water(int x, int y, int z) { return mc().level.getFluidState(new BlockPos(x, y, z)).is(net.minecraft.tags.FluidTags.WATER); }
	public static float rain() { return mc().level.getRainLevel(1f); }
	public static void shot(java.util.function.Consumer<String> done) { net.minecraft.client.Screenshot.grab(mc().gameDirectory, mc().gameRenderer.mainRenderTarget(), t -> mc().execute(() -> done.accept(t.getString()))); }
	public static java.nio.file.Path shots() { return mc().gameDirectory.toPath().resolve("screenshots"); }
	public static void hideHud(boolean on) { app.cloudy.client.compat.Mc.hide(on); }
	public static boolean hudHidden() { return app.cloudy.client.compat.Mc.hidden(); }

	// ---------- Haken ----------
	private static String kind(Screen s) { return s instanceof DeathScreen ? "death" : s instanceof PauseScreen ? "pause" : s instanceof BookViewScreen ? "book" : s instanceof AbstractContainerScreen<?> ? "chest" : ""; }
	public static void hooks() {
		net.fabricmc.fabric.api.client.screen.v1.ScreenEvents.AFTER_INIT.register((c, s, sw, sh) -> { String k = kind(s); if (k.isEmpty()) return; Menus.opened(k);
			net.fabricmc.fabric.api.client.screen.v1.ScreenEvents.afterExtract(s).register((q, g) -> { try { Menus.over(GuiGraphics.of(g), k, s.width, s.height, g.mouseX(), g.mouseY()); } catch (Throwable ignored) {} });
			net.fabricmc.fabric.api.client.screen.v1.ScreenMouseEvents.allowMouseClick(s).register((q, e) -> { try { return !Menus.click((int) e.x(), (int) e.y()); } catch (Throwable t) { return true; } });
			net.fabricmc.fabric.api.client.screen.v1.ScreenKeyboardEvents.allowKeyPress(s).register((q, e) -> { try { return !Menus.key(app.cloudy.client.compat.GLFW.fromScan(e.key())); } catch (Throwable t) { return true; } });
		});
	}
}
