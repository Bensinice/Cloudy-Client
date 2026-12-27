package app.cloudy.client;

import net.minecraft.block.Block;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.DeathScreen;
import net.minecraft.client.gui.screen.GameMenuScreen;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.screen.ingame.BookScreen;
import net.minecraft.client.gui.screen.ingame.HandledScreen;
import net.minecraft.component.DataComponentTypes;
import net.minecraft.item.ItemStack;
import net.minecraft.particle.BlockStateParticleEffect;
import net.minecraft.particle.ParticleEffect;
import net.minecraft.particle.ParticleTypes;
import net.minecraft.registry.Registries;
import net.minecraft.screen.CraftingScreenHandler;
import net.minecraft.screen.slot.SlotActionType;
import net.minecraft.text.MutableText;
import net.minecraft.text.Style;
import net.minecraft.text.Text;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.BlockPos;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** Vierter Teil von V, W und U: Menues, Tasten, Chattexte, feine Partikel. Je Minecraft-Version eine eigene Datei. */
public final class N {
	private N() {}
	private static MinecraftClient mc() { return MinecraftClient.getInstance(); }

	// ---------- Tasten ----------
	/** Alle belegten Tasten {Name, Taste, Kennung}. */
	public static List<String[]> keys() { List<String[]> l = new ArrayList<>(); for (var k : mc().options.allKeys) if (!k.isUnbound()) l.add(new String[] {Text.translatable(k.getTranslationKey()).getString(), k.getBoundKeyLocalizedText().getString(), k.getBoundKeyTranslationKey()}); return l; }
	public static void controls() { mc().setScreen(new net.minecraft.client.gui.screen.option.KeybindsScreen(null, mc().options)); }

	/** Buchstabe zu einer Taste, so wie er auf deiner Tastatur steht. */
	public static String letter(int k) { String s = org.lwjgl.glfw.GLFW.glfwGetKeyName(k, 0); return s == null ? "" : s; }

	// ---------- Kisten ----------
	/** Platz unter der Maus oder -1; sonst Ort aller Plaetze {Nummer, x, y, eigenes Inventar}. */
	public static List<int[]> slots() { List<int[]> l = new ArrayList<>(); if (!(mc().currentScreen instanceof HandledScreen<?> s)) return l; var a = (app.cloudy.client.mixin.SlotAccessor) s; for (int i = 0; i < s.getScreenHandler().slots.size(); i++) { var q = s.getScreenHandler().slots.get(i); if (q.isEnabled()) l.add(new int[] {i, a.cloudy$x() + q.x, a.cloudy$y() + q.y, q.inventory == mc().player.getInventory() ? 1 : 0}); } return l; }
	/** Oben links und Breite des Kistenfensters. */
	public static int[] frame() { return mc().currentScreen instanceof HandledScreen<?> s ? new int[] {((app.cloudy.client.mixin.SlotAccessor) s).cloudy$x(), ((app.cloudy.client.mixin.SlotAccessor) s).cloudy$y()} : null; }
	public static boolean creativeTab() { return mc().currentScreen instanceof net.minecraft.client.gui.screen.ingame.CreativeInventoryScreen; }
	public static void click(int slot, int button, boolean quick) { var h = mc().player.currentScreenHandler; mc().interactionManager.clickSlot(h.syncId, slot, button, quick ? SlotActionType.QUICK_MOVE : SlotActionType.PICKUP, mc().player); }
	public static boolean bench() { return mc().player.currentScreenHandler instanceof CraftingScreenHandler; }
	public static String text(String key) { return Text.translatable(key).getString(); }
	public static String title() { return mc().currentScreen == null ? "" : mc().currentScreen.getTitle().getString(); }

	public static void page(String k) { var mc = mc(); switch (k) { case "mods" -> V.open(new CloudyModsScreen(null)); case "hud" -> V.open(new HudEditorScreen(null)); case "photo" -> PhotoScreen.open(mc); case "way" -> V.open(new WaypointScreen()); case "music" -> V.open(new SpotifyScreen(null)); case "build" -> V.open(new BuildScreen()); default -> { } } }

	// ---------- Buecher ----------
	/** Seiten des Buchs in der Hand oder leer. */
	public static List<String> book() { List<String> l = new ArrayList<>(); for (ItemStack s : new ItemStack[] {W.hand(), W.off()}) { var b = s.get(DataComponentTypes.WRITTEN_BOOK_CONTENT); if (b != null) { for (Text t : b.getPages(false)) l.add(t.getString()); return l; } } return l; }

	/** Normale Schrift in beliebiger Groesse. */
	/** Etwas verschoben und verkleinert zeichnen. */
	public static void scaled(DrawContext c, float x, float y, float k, Runnable r) { var m = c.getMatrices(); m.push(); m.translate(x, y, 0); m.scale(k, k, 1f); r.run(); m.pop(); }
	public static void write(DrawContext c, String s, float x, float y, float k, int col) { var m = c.getMatrices(); m.push(); m.translate(x, y, 0); m.scale(k, k, 1f); c.drawText(mc().textRenderer, s, 0, 0, col, false); m.pop(); }

	// ---------- Chat ----------
	/** Faerbt Namen im Text; dot setzt davor einen kleinen Punkt (in neueren Versionen den Kopf). */
	public static Text paint(Text t, java.util.Map<String, Integer> names, boolean head) {
		MutableText out = Text.empty(); boolean[] hit = {false}; List<Object[]> parts = new ArrayList<>(); t.visit((Style s, String x) -> { parts.add(new Object[] {s, x}); return Optional.empty(); }, Style.EMPTY);
		for (Object[] p : parts) { Style s = (Style) p[0]; String x = (String) p[1]; int at = 0; var m = Menus.WORD.matcher(x); while (m.find()) { Integer c = names.get(m.group().toLowerCase(java.util.Locale.ROOT)); if (c == null) continue; out.append(Text.literal(x.substring(at, m.start())).setStyle(s)); if (head && !hit[0]) out.append(Text.literal("\u25CF ").setStyle(Style.EMPTY.withColor(c < 0 ? 0x9FB0D8 : c))); hit[0] = true; out.append(Text.literal(m.group()).setStyle(c < 0 ? s : s.withColor(c))); at = m.end(); } out.append(Text.literal(x.substring(at)).setStyle(s)); }
		return hit[0] ? out : t;
	}

	// ---------- Welt ----------
	/** Feine Teilchen, die es in jeder Version gibt. */
	public static void part(String k, double x, double y, double z, double vx, double vy, double vz) {
		ParticleEffect t = switch (k) { case "breath" -> ParticleTypes.WHITE_SMOKE; case "smoke" -> ParticleTypes.CAMPFIRE_COSY_SMOKE; case "firefly" -> ParticleTypes.GLOW; case "dust" -> ParticleTypes.WHITE_ASH; case "spark" -> ParticleTypes.SMALL_FLAME; case "lava" -> ParticleTypes.LAVA; case "ice" -> ParticleTypes.WAX_OFF; case "splash" -> ParticleTypes.SPLASH; case "petal" -> ParticleTypes.CHERRY_LEAVES; default -> new BlockStateParticleEffect(ParticleTypes.FALLING_DUST, Registries.BLOCK.get(Identifier.of(k)).getDefaultState()); };
		mc().world.addParticle(t, x, y, z, vx, vy, vz);
	}
	/** Unsichtbares Licht nur auf diesem PC: setzt oder entfernt einen Lichtblock in der Luft. */
	public static boolean glow(int x, int y, int z, int level) {
		BlockPos p = new BlockPos(x, y, z); var s = mc().world.getBlockState(p); boolean mine = s.isOf(net.minecraft.block.Blocks.LIGHT); if (!s.isOf(net.minecraft.block.Blocks.AIR) && !s.isOf(net.minecraft.block.Blocks.CAVE_AIR) && !mine) return false;
		mc().world.setBlockState(p, level <= 0 ? net.minecraft.block.Blocks.AIR.getDefaultState() : net.minecraft.block.Blocks.LIGHT.getDefaultState().with(net.minecraft.block.LightBlock.LEVEL_15, Math.min(15, level)), Block.NOTIFY_LISTENERS | Block.FORCE_STATE); return true;
	}
	public static boolean isLight(int x, int y, int z) { return mc().world.getBlockState(new BlockPos(x, y, z)).isOf(net.minecraft.block.Blocks.LIGHT); }
	/** Leuchtkraft des Blocks in der Hand. */
	public static int shine(ItemStack s) { int h = U.held(s); return h < 0 ? W.id(s).equals("minecraft:lava_bucket") ? 14 : 0 : Block.getStateFromRawId(h).getLuminance(); }
	/** Hoehe der obersten Flaeche (erste freie Stelle darueber). */
	public static int top(int x, int z) { return mc().world.getTopY(net.minecraft.world.Heightmap.Type.MOTION_BLOCKING, x, z); }
	public static boolean water(int x, int y, int z) { return mc().world.getFluidState(new BlockPos(x, y, z)).isIn(net.minecraft.registry.tag.FluidTags.WATER); }
	public static float rain() { return mc().world.getRainGradient(1f); }
	public static void shot(java.util.function.Consumer<String> done) { net.minecraft.client.util.ScreenshotRecorder.saveScreenshot(mc().runDirectory, mc().getFramebuffer(), t -> mc().execute(() -> done.accept(t.getString()))); }
	public static java.nio.file.Path shots() { return mc().runDirectory.toPath().resolve("screenshots"); }
	public static void hideHud(boolean on) { mc().options.hudHidden = on; }
	public static boolean hudHidden() { return mc().options.hudHidden; }

	// ---------- Haken ----------
	private static String kind(Screen s) { return s instanceof DeathScreen ? "death" : s instanceof GameMenuScreen ? "pause" : s instanceof BookScreen ? "book" : s instanceof HandledScreen<?> ? "chest" : ""; }
	public static void hooks() {
		net.fabricmc.fabric.api.client.screen.v1.ScreenEvents.AFTER_INIT.register((c, s, sw, sh) -> { String k = kind(s); if (k.isEmpty()) return; Menus.opened(k);
			net.fabricmc.fabric.api.client.screen.v1.ScreenEvents.afterRender(s).register((q, g, mx, my, d) -> { try { Menus.over(g, k, s.width, s.height, mx, my); } catch (Throwable ignored) {} });
			net.fabricmc.fabric.api.client.screen.v1.ScreenMouseEvents.allowMouseClick(s).register((q, x, y, b) -> { try { return !Menus.click((int) x, (int) y); } catch (Throwable t) { return true; } });
			net.fabricmc.fabric.api.client.screen.v1.ScreenKeyboardEvents.allowKeyPress(s).register((q, a, b, m) -> { try { return !Menus.key(a); } catch (Throwable t) { return true; } });
		});
	}
}
