package app.cloudy.client;

import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

/** Der schnelle Ring: Taste halten, auf etwas zeigen, loslassen. Oder kurz druecken und klicken. */
public final class RingScreen extends app.cloudy.client.compat.CScreen {
	private static final String[][] E = {{"compass", "Helper", "help"}, {"spyglass", "Photo mode", "photo"}, {"writable_book", "Notes", "notes"}, {"filled_map", "Waypoints", "way"}, {"music_disc_cat", "Music", "music"}, {"bricks", "Building helper", "build"}, {"item_frame", "Move the HUD", "hud"}, {"comparator", "Mods", "mods"}};
	private final long t0 = System.currentTimeMillis(); private boolean held, was = true;
	public RingScreen() { super(Component.literal("Quick ring")); }
	@Override public boolean isPauseScreen() { return false; }
	@Override public void renderBackground(GuiGraphics c, int mx, int my, float d) { c.fill(0, 0, this.width, this.height, 0x55050A16); }
	@Override public void render(GuiGraphics c, int mx, int my, float delta) {
		super.render(c, mx, my, delta); Theme.load(); int cx = this.width / 2, cy = this.height / 2, hit = -1; double dx = mx - cx, dy = my - cy; if (Math.hypot(dx, dy) > 26) hit = Math.floorMod((int) Math.round((Math.atan2(dy, dx) + Math.PI / 2) / (Math.PI * 2) * E.length), E.length);
		float p = Math.min(1f, (System.currentTimeMillis() - t0) / 180f), e = 1f - (1f - p) * (1f - p);
		for (int i = 0; i < E.length; i++) { double a = i * Math.PI * 2 / E.length - Math.PI / 2; int x = cx + (int) Math.round(Math.cos(a) * 74 * e), y = cy + (int) Math.round(Math.sin(a) * 74 * e), r = i == hit ? 21 : 18; Sky.round(c, x - r, y - r, r * 2, r * 2, r, i == hit ? 0xFF4B8FE8 : 0xD8122450); W.draw(c, W.stack("minecraft:" + E[i][0]), x - 8, y - 8, false); }
		String s = Lang.t(hit < 0 ? "Quick ring" : E[hit][1]); int w = Ui.w(s) + 18; Sky.round(c, cx - w / 2, cy - 9, w, 18, 8, 0xD80B1530); Ui.ctr(c, s, cx, cy - 4, 0xFFFFFFFF);
		boolean key = app.cloudy.client.compat.GLFW.glfwGetKey(U.handle(), 90) == 1, m = app.cloudy.client.compat.GLFW.glfwGetMouseButton(U.handle(), 0) == 1;
		if (key && System.currentTimeMillis() - t0 > 220) held = true; if (held && !key) { pick(hit); return; } if (m && !was) { pick(hit); return; } was = m;
	}
	private void pick(int i) { V.open(null); if (i < 0) return; W.sound("minecraft:ui.button.click", 0.25f, 1f); if (E[i][2].equals("help")) Helper.home().show(); else if (E[i][2].equals("notes")) Helper.open("Messages"); else N.page(E[i][2]); }
}
