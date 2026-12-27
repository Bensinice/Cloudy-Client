package app.cloudy.client;

import net.minecraft.block.BlockState;
import net.minecraft.block.MapColor;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.render.RenderLayer;
import net.minecraft.client.texture.NativeImage;
import net.minecraft.client.texture.NativeImageBackedTexture;
import net.minecraft.text.Text;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.BlockPos;
import net.minecraft.world.Heightmap;
import org.joml.Quaternionf;

import java.util.HashMap;
import java.util.Map;

/** Alles, was je nach Minecraft-Version anders heisst, an einer Stelle: so sind Karte, Wegpunkte, HUD-Codes usw. in beiden Versionen derselbe Code. */
public final class V {
	private V() {}
	private static MinecraftClient mc() { return MinecraftClient.getInstance(); }

	public static String language() { try { return mc().options.language; } catch (Throwable t) { return "en_us"; } }
	public static boolean inWorld() { return mc().world != null && mc().player != null; }
	public static boolean noScreen() { return mc().currentScreen == null; }
	public static void open(Screen s) { mc().setScreen(s); }
	public static void msg(String s, boolean bar) { if (mc().player != null) mc().player.sendMessage(Text.literal(Lang.t(s)), bar); }
	public static String clipboard() { try { return mc().keyboard.getClipboard(); } catch (Throwable t) { return ""; } }
	public static void clipboard(String s) { mc().keyboard.setClipboard(s); }
	public static int fps() { return mc().getCurrentFps(); }
	public static double x() { return mc().player.getX(); }
	public static double y() { return mc().player.getY(); }
	public static double z() { return mc().player.getZ(); }
	public static float yaw() { return mc().player.getYaw(); }
	public static boolean dead() { return mc().player.getHealth() <= 0f; }
	public static String dim() { return mc().world.getRegistryKey().getValue().getPath(); }
	/** Adresse des Servers oder "" (Einzelspieler, Menue). */
	public static String server() { var e = mc().getCurrentServerEntry(); return mc().world == null || e == null || e.address == null ? "" : e.address.toLowerCase(java.util.Locale.ROOT); }
	/** Eindeutiger Name dieser Welt: Server oder Einzelspielerwelt. */
	public static String world() { String s = server(); if (!s.isEmpty()) return s; try { return "w:" + mc().getServer().getSaveProperties().getLevelName(); } catch (Throwable t) { return "w:?"; } }

	// ---------- Kamera ----------
	public static double[] camPos() { var p = mc().gameRenderer.getCamera().getPos(); return new double[] {p.x, p.y, p.z}; }
	public static Quaternionf camRot() { return mc().gameRenderer.getCamera().getRotation(); }
	/** Reserve, falls der FOV-Mixin nicht greift. */
	public static float fovOption() { return mc().options.getFov().getValue(); }

	// ---------- Karte ----------
	public static boolean ceiling() { return mc().world.getDimension().hasCeiling(); }
	/** Oberste sichtbare Flaeche einer Spalte: {Farbe 0xRRGGBB, Hoehe, Wassertiefe}; false = nicht geladen. from = Starthoehe (Hoehlenwelt) oder MIN. */
	public static boolean column(int x, int z, int from, int[] out) {
		var w = mc().world;
		if (!w.getChunkManager().isChunkLoaded(x >> 4, z >> 4)) return false;
		int bottom = w.getBottomY(), y = from != Integer.MIN_VALUE ? from : w.getTopY(Heightmap.Type.WORLD_SURFACE, x, z) - 1;
		BlockPos.Mutable p = new BlockPos.Mutable(x, y, z);
		if (from != Integer.MIN_VALUE) { int up = 0; while (up++ < 24 && !w.getBlockState(p).isAir()) p.setY(--y); while (y > bottom && w.getBlockState(p).isAir()) p.setY(--y); }
		for (int i = 0; i < 40 && y >= bottom; i++) {
			BlockState s = w.getBlockState(p);
			MapColor m = s.getMapColor(w, p);
			if (m != MapColor.CLEAR) {
				int depth = 0;
				if (!s.getFluidState().isEmpty() && m == MapColor.WATER_BLUE) { while (depth < 12 && !w.getBlockState(p.setY(y - depth)).getFluidState().isEmpty()) depth++; }
				out[0] = m.color; out[1] = y; out[2] = depth; return true;
			}
			p.setY(--y);
		}
		out[0] = 0; out[1] = bottom; out[2] = 0; return true;
	}

	// ---------- Bilder ----------
	private static final Map<String, NativeImageBackedTexture> TEX = new HashMap<>();
	private static Identifier id(String n) { return Identifier.of("cloudy-client", "dyn/" + n); }
	/** Bild (0xAARRGGBB, quadratisch) als Textur anlegen oder erneuern. */
	public static void upload(String name, int[] argb, int size) {
		NativeImageBackedTexture t = TEX.get(name);
		if (t == null) { t = new NativeImageBackedTexture(new NativeImage(size, size, false)); mc().getTextureManager().registerTexture(id(name), t); TEX.put(name, t); }
		NativeImage i = t.getImage();
		if (i == null) return;
		for (int y = 0; y < size; y++) for (int x = 0; x < size; x++) i.setColorArgb(x, y, argb[y * size + x]);
		t.upload();
	}
	public static void draw(DrawContext c, String name, int x, int y, float u, float v, int w, int h, int size) { c.drawTexture(RenderLayer::getGuiTextured, id(name), x, y, u, v, w, h, size, size); }
}
