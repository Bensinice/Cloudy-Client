package app.cloudy.client;

import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

import java.util.function.Consumer;

/** Eine Frage mit einem Textfeld. */
public final class AskScreen extends app.cloudy.client.compat.CScreen {
	private final String q; private final int max; private final Consumer<String> done; private String v; private boolean was = true;
	public AskScreen(String q, String v, int max, Consumer<String> done) { super(Component.literal(q)); this.q = q; this.v = v; this.max = max; this.done = done; }
	@Override public boolean isPauseScreen() { return false; }
	@Override public void renderBackground(GuiGraphics c, int mx, int my, float d) { c.fill(0, 0, this.width, this.height, 0x66050A16); }
	private void ok() { V.open(null); done.accept(v); }
	@Override public void render(GuiGraphics c, int mx, int my, float delta) {
		super.render(c, mx, my, delta); Theme.load(); int w = 250, h = 92, x = (this.width - w) / 2, y = (this.height - h) / 2; Ui.glass(c, x, y, w, h);
		if (Sky.on) Sky.big(c, Lang.t(q), x + 13, y + 12, 1.1f, 0xFFFFFFFF, false); else Ui.txt(c, q, x + 13, y + 13, 0xFFFFFFFF);
		Sky.field(c, x + 12, y + 34, w - 24, 20, true); Ui.txt(c, v + (System.currentTimeMillis() / 500 % 2 == 0 ? "_" : ""), x + 19, y + 40, 0xFFFFFFFF);
		boolean a = Ui.in(mx, my, x + w - 92, y + h - 27, 80, 18), b = Ui.in(mx, my, x + w - 166, y + h - 27, 68, 18); Ui.button(c, this.font, x + w - 92, y + h - 27, 80, 18, "Save", a, true); Ui.button(c, this.font, x + w - 166, y + h - 27, 68, 18, "Cancel", b, false);
		boolean d = app.cloudy.client.compat.GLFW.glfwGetMouseButton(net.minecraft.client.Minecraft.getInstance().getWindow().handle(), 0) == 1; if (d && !was) { if (a) ok(); else if (b) V.open(null); } was = d;
	}
	private long t0 = System.currentTimeMillis();
	@Override public boolean charTyped(char ch, int m) { if (System.currentTimeMillis() - t0 > 80 && ch >= 32 && v.length() < max) v += ch; return true; } // die Taste, die das Fenster geoeffnet hat, nicht mitschreiben
	@Override public boolean keyPressed(int k, int s, int m) { if (k == 259 && !v.isEmpty()) v = v.substring(0, v.length() - 1); else if (k == 257 || k == 335) ok(); else if (k == 256) V.open(null); return true; }
}
