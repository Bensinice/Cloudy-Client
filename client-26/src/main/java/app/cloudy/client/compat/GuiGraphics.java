package app.cloudy.client.compat;

import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.util.FormattedCharSequence;
import net.minecraft.world.item.ItemStack;
import org.joml.Matrix3x2fStack;

/** Duenne Huelle um den neuen GuiGraphicsExtractor (26.x) mit den alten Methodennamen: so bleibt der Mod-Code in beiden Versionen fast gleich. */
public final class GuiGraphics {
	private static GuiGraphics last;
	public final GuiGraphicsExtractor g;
	private final Pose pose;
	private GuiGraphics(GuiGraphicsExtractor g) { this.g = g; pose = new Pose(g.pose()); }
	/** Pro Bild gibt es nur einen Extractor: Huelle wiederverwenden statt neu anlegen. */
	public static GuiGraphics of(GuiGraphicsExtractor g) { GuiGraphics l = last; return l != null && l.g == g ? l : (last = new GuiGraphics(g)); }

	public int guiWidth() { return g.guiWidth(); }
	public int guiHeight() { return g.guiHeight(); }
	public Pose pose() { return pose; }
	public void flush() {}
	public void fill(int a, int b, int c, int d, int col) { g.fill(a, b, c, d, col); }
	public void fillGradient(int a, int b, int c, int d, int c1, int c2) { g.fillGradient(a, b, c, d, c1, c2); }
	public void enableScissor(int a, int b, int c, int d) { g.enableScissor(a, b, c, d); }
	public void disableScissor() { g.disableScissor(); }
	/** Alte Regel: Farbe ohne Deckkraft heisst voll deckend. */
	private static int op(int col) { return (col & 0xFC000000) == 0 ? col | 0xFF000000 : col; }
	public int drawString(Font f, String s, int x, int y, int col) { return drawString(f, s, x, y, col, true); }
	public int drawString(Font f, String s, int x, int y, int col, boolean sh) { if (s != null) g.text(f, s, x, y, op(col), sh); return x + (s == null ? 0 : f.width(s)); }
	public int drawString(Font f, Component s, int x, int y, int col) { return drawString(f, s, x, y, col, true); }
	public int drawString(Font f, Component s, int x, int y, int col, boolean sh) { g.text(f, s, x, y, op(col), sh); return x + f.width(s); }
	public int drawString(Font f, FormattedCharSequence s, int x, int y, int col, boolean sh) { g.text(f, s, x, y, op(col), sh); return x + f.width(s); }
	public void drawCenteredString(Font f, String s, int x, int y, int col) { g.centeredText(f, s, x, y, op(col)); }
	public void drawCenteredString(Font f, Component s, int x, int y, int col) { g.centeredText(f, s, x, y, op(col)); }
	public void blit(Identifier t, int x, int y, float u, float v, int w, int h, int tw, int th) { g.blit(GuiPipeline.TEXTURED, t, x, y, u, v, w, h, tw, th); }
	public void blit(Identifier t, int x, int y, float u, float v, int w, int h, int tw, int th, int col) { g.blit(GuiPipeline.TEXTURED, t, x, y, u, v, w, h, tw, th, col); }
	public void renderItem(ItemStack s, int x, int y) { g.item(s, x, y); }
	public void renderItemDecorations(Font f, ItemStack s, int x, int y) { g.itemDecorations(f, s, x, y); }

	/** 2D-Matrix mit den alten 3D-Namen (z faellt weg: Reihenfolge = Aufrufreihenfolge). */
	public static final class Pose {
		private final Matrix3x2fStack m;
		Pose(Matrix3x2fStack m) { this.m = m; }
		public void pushPose() { m.pushMatrix(); }
		public void popPose() { m.popMatrix(); }
		public void translate(double x, double y, double z) { m.translate((float) x, (float) y); }
		public void scale(float x, float y, float z) { m.scale(x, y); }
		/** Drehung um die Bildschirm-Achse. */
		public void rotate(org.joml.Quaternionf q) { m.rotate(2f * (float) Math.atan2(q.z, q.w)); }
	}
}
