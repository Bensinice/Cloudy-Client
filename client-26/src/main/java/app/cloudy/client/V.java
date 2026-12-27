package app.cloudy.client;

import app.cloudy.client.compat.DynamicTexture;
import app.cloudy.client.compat.GuiGraphics;
import app.cloudy.client.compat.Mc;
import com.mojang.blaze3d.platform.NativeImage;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.material.MapColor;
import org.joml.Quaternionf;

/** Alles, was je nach Minecraft-Version anders heisst, an einer Stelle: so sind Karte, Wegpunkte, HUD-Codes usw. in beiden Versionen derselbe Code. */
public final class V {
	private V() {}
	private static Minecraft mc() { return Minecraft.getInstance(); }

	public static String language() { try { return mc().options.languageCode; } catch (Throwable t) { return "en_us"; } }
	public static boolean inWorld() { return mc().level != null && mc().player != null; }
	public static boolean noScreen() { return mc().gui.screen() == null; }
	public static void open(Screen s) { mc().gui.setScreen(s); }
	public static void msg(String s, boolean bar) { if (mc().player != null) Mc.msg(Component.literal(Lang.t(s)), bar); }
	public static String clipboard() { try { return mc().keyboardHandler.getClipboard(); } catch (Throwable t) { return ""; } }
	public static void clipboard(String s) { mc().keyboardHandler.setClipboard(s); }
	public static int fps() { return mc().getFps(); }
	public static double x() { return mc().player.getX(); }
	public static double y() { return mc().player.getY(); }
	public static double z() { return mc().player.getZ(); }
	public static float yaw() { return mc().player.getYRot(); }
	public static boolean dead() { return mc().player.getHealth() <= 0f; }
	public static String dim() { return mc().level.dimension().identifier().getPath(); }
	/** Adresse des Servers oder "" (Einzelspieler, Menue). */
	public static String server() { var e = mc().getCurrentServer(); return mc().level == null || e == null || e.ip == null ? "" : e.ip.toLowerCase(java.util.Locale.ROOT); }
	/** Eindeutiger Name dieser Welt: Server oder Einzelspielerwelt. */
	public static String world() { String s = server(); if (!s.isEmpty()) return s; try { return "w:" + mc().getSingleplayerServer().getWorldData().getLevelName(); } catch (Throwable t) { return "w:?"; } }

	// ---------- Kamera ----------
	public static double[] camPos() { var p = mc().gameRenderer.mainCamera().position(); return new double[] {p.x, p.y, p.z}; }
	public static Quaternionf camRot() { return new Quaternionf(mc().gameRenderer.mainCamera().rotation()); }
	/** Reserve, falls der FOV-Mixin nicht greift. */
	public static float fovOption() { return mc().options.fov().get(); }

	// ---------- Karte ----------
	public static boolean ceiling() { return mc().level.dimensionType().hasCeiling(); }
	/** Oberste sichtbare Flaeche einer Spalte: {Farbe 0xRRGGBB, Hoehe, Wassertiefe}; false = nicht geladen. from = Starthoehe (Hoehlenwelt) oder MIN. */
	public static boolean column(int x, int z, int from, int[] out) {
		var w = mc().level;
		if (!w.getChunkSource().hasChunk(x >> 4, z >> 4)) return false;
		int bottom = w.getMinY(), y = from != Integer.MIN_VALUE ? from : w.getHeight(Heightmap.Types.WORLD_SURFACE, x, z) - 1;
		BlockPos.MutableBlockPos p = new BlockPos.MutableBlockPos(x, y, z);
		if (from != Integer.MIN_VALUE) { int up = 0; while (up++ < 24 && !w.getBlockState(p).isAir()) p.setY(--y); while (y > bottom && w.getBlockState(p).isAir()) p.setY(--y); }
		for (int i = 0; i < 40 && y >= bottom; i++) {
			BlockState s = w.getBlockState(p);
			MapColor m = s.getMapColor(w, p);
			if (m != MapColor.NONE) {
				int depth = 0;
				if (!s.getFluidState().isEmpty() && m == MapColor.WATER) { while (depth < 12 && !w.getBlockState(p.setY(y - depth)).getFluidState().isEmpty()) depth++; }
				out[0] = m.col; out[1] = y; out[2] = depth; return true;
			}
			p.setY(--y);
		}
		out[0] = 0; out[1] = bottom; out[2] = 0; return true;
	}

	// ---------- Bilder ----------
	private static Identifier id(String n) { return Identifier.fromNamespaceAndPath("cloudy-client", "dyn/" + n); }
	/** Bild (0xAARRGGBB, quadratisch) als Textur anlegen oder erneuern (die alte gibt Minecraft beim Ersetzen frei). */
	public static void upload(String name, int[] argb, int size) {
		NativeImage i = new NativeImage(size, size, false);
		for (int y = 0; y < size; y++) for (int x = 0; x < size; x++) i.setPixel(x, y, argb[y * size + x]);
		DynamicTexture.register(id(name), new DynamicTexture(i));
	}
	public static void draw(GuiGraphics c, String name, int x, int y, float u, float v, int w, int h, int size) { c.blit(id(name), x, y, u, v, w, h, size, size); }
}
