package app.cloudy.client.compat;

import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.CharacterEvent;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.input.MouseButtonInfo;
import net.minecraft.network.chat.Component;

/** Uebersetzt die neuen Bildschirm-Aufrufe (26.x) in die alten Signaturen, mit denen die Cloudy-Bildschirme geschrieben sind. */
public abstract class CScreen extends Screen {
	private KeyEvent key; private MouseButtonEvent mouse; private boolean dbl;
	protected CScreen(Component t) { super(t); }
	/** 26.x schickt getippte Buchstaben nur, wenn ein Textfeld sie anfordert. Die Cloudy-Fenster zeichnen ihre Felder selbst, also hier fuer das ganze Fenster. */
	@Override public void added() { super.added(); try { net.minecraft.client.Minecraft.getInstance().textInputManager().startTextInput(this); } catch (Throwable ignored) {} }
	@Override public void removed() { try { net.minecraft.client.Minecraft.getInstance().textInputManager().stopTextInput(this); } catch (Throwable ignored) {} super.removed(); }

	@Override public final void extractRenderState(GuiGraphicsExtractor g) { render(GuiGraphics.of(g), g.mouseX(), g.mouseY(), g.partialTicks()); }
	@Override public final void extractBackground(GuiGraphicsExtractor g) { renderBackground(GuiGraphics.of(g), g.mouseX(), g.mouseY(), g.partialTicks()); }
	public void render(GuiGraphics c, int mx, int my, float delta) { super.extractRenderState(c.g); }
	public void renderBackground(GuiGraphics c, int mx, int my, float delta) { super.extractBackground(c.g); }

	@Override public final boolean keyPressed(KeyEvent e) { key = e; return keyPressed(GLFW.fromScan(e.key()), e.key(), e.modifiers()); }
	public boolean keyPressed(int k, int scan, int mods) { return super.keyPressed(key); }
	@Override public final boolean keyReleased(KeyEvent e) { key = e; return keyReleased(GLFW.fromScan(e.key()), e.key(), e.modifiers()); }
	public boolean keyReleased(int k, int scan, int mods) { return super.keyReleased(key); }
	@Override public final boolean charTyped(CharacterEvent e) { boolean r = false; for (char c : Character.toChars(e.codepoint())) r |= charTyped(c, 0); return r; }
	public boolean charTyped(char c, int mods) { return super.charTyped(new CharacterEvent(c)); }
	@Override public final boolean mouseClicked(MouseButtonEvent e, boolean d) { mouse = e; dbl = d; return mouseClicked(e.x(), e.y(), GLFW.btn(e.button())); }
	public boolean mouseClicked(double x, double y, int b) { return super.mouseClicked(mouse, dbl); }
	@Override public final boolean mouseReleased(MouseButtonEvent e) { mouse = e; return mouseReleased(e.x(), e.y(), GLFW.btn(e.button())); }
	public boolean mouseReleased(double x, double y, int b) { return super.mouseReleased(mouse); }
	@Override public final boolean mouseDragged(MouseButtonEvent e, double dx, double dy) { mouse = e; return mouseDragged(e.x(), e.y(), GLFW.btn(e.button()), dx, dy); }
	public boolean mouseDragged(double x, double y, int b, double dx, double dy) { return super.mouseDragged(mouse, dx, dy); }
}
