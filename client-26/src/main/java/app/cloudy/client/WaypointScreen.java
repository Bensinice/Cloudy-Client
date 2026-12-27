package app.cloudy.client;

import net.minecraft.client.Minecraft;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

import java.util.ArrayList;
import java.util.List;

/** Liste der Wegpunkte (Taste J): hinzufuegen, umbenennen, Farbe, an/aus, loeschen. */
public final class WaypointScreen extends app.cloudy.client.compat.CScreen {
	private record Hit(int x, int y, int w, int h, Runnable run) {}
	private final List<Hit> hits = new ArrayList<>();
	private boolean wasDown = true; private int scroll; private Waypoints.P edit, ask;
	public WaypointScreen() { super(Component.literal("Waypoints")); }

	@Override public boolean isPauseScreen() { return false; }
	@Override public void renderBackground(GuiGraphics c, int mx, int my, float d) { c.fill(0, 0, this.width, this.height, 0x66050A16); }

	private void btn(GuiGraphics c, int mx, int my, int x, int y, int w, String s, boolean primary, Runnable r) { Ui.button(c, this.font, x, y, w, 18, s, Ui.in(mx, my, x, y, w, 18), primary); hits.add(new Hit(x, y, w, 18, r)); }

	@Override public void render(GuiGraphics c, int mx, int my, float delta) {
		super.render(c, mx, my, delta); Theme.load(); hits.clear();
		if (!V.inWorld()) return;
		List<Waypoints.P> l = Waypoints.list();
		int pw = Math.min(this.width - 16, 380), ph = Math.min(this.height - 16, 250), px = (this.width - pw) / 2, py = (this.height - ph) / 2, top = py + 34, bot = py + ph - 32, rh = 24;
		Ui.glass(c, px, py, pw, ph);
		if (Sky.on) Sky.big(c, Lang.t("Waypoints"), px + 12, py + 11, 1.2f, 0xFFFFFFFF, false); else Ui.txt(c, "Waypoints", px + 12, py + 12, 0xFFFFFFFF);
		scroll = Math.max(0, Math.min(scroll, Math.max(0, l.size() * rh - (bot - top))));
		if (l.isEmpty()) { Ui.ctr(c, "No waypoints yet.", px + pw / 2, py + ph / 2 - 14, 0xFFFFFFFF); Ui.ctr(c, "Stand at a place you want to find again and press Add here.", px + pw / 2, py + ph / 2 + 2, 0xFFB8C6E8); }
		c.enableScissor(px + 8, top, px + pw - 8, bot);
		for (int i = 0; i < l.size(); i++) {
			Waypoints.P p = l.get(i); int y = top + i * rh - scroll; if (y + rh < top || y > bot) continue;
			boolean vis = my >= top && my < bot, hv = vis && Ui.in(mx, my, px + 10, y, pw - 20, rh - 3);
			if (Sky.on) Sky.round(c, px + 10, y, pw - 20, rh - 3, 7, Sky.alpha(0xFFFFFF, hv ? 0.16f : 0.09f)); else c.fill(px + 10, y, px + pw - 10, y + rh - 3, hv ? 0x88283760 : 0x66141E3A);
			Sky.round(c, px + 17, y + 6, 9, 9, 4, (p.on ? 0xFF000000 : 0x55000000) | Waypoints.COL[p.col]);
			String nm = edit == p ? p.name + (System.currentTimeMillis() / 500 % 2 == 0 ? "_" : "") : Ui.trim(p.name, pw - 220);
			Ui.txt(c, nm, px + 34, y + 7, p.on ? 0xFFFFFFFF : 0xFF8794B8);
			double dx = p.x - V.x(), dy = p.y - V.y(), dz = p.z - V.z();
			String s = p.dim.equals(V.dim()) ? Math.round(Math.sqrt(dx * dx + dy * dy + dz * dz)) + " m" : p.dim.equals("the_nether") ? "Nether" : p.dim.equals("the_end") ? "End" : "Overworld";
			int rx = px + pw - 16, bx = rx - 52, tx = bx - 40;
			String del = ask == p ? "Sure?" : "Delete", vis2 = p.on ? "On" : "Off";
			boolean hd = vis && Ui.in(mx, my, bx, y, 52, rh - 3), hs = vis && Ui.in(mx, my, tx, y, 36, rh - 3);
			Ui.ctr(c, del, bx + 26, y + 7, hd || ask == p ? 0xFFFF9A9A : 0xFFB8C6E8); Ui.ctr(c, vis2, tx + 18, y + 7, hs ? 0xFFFFFFFF : p.on ? 0xFF7FE3A8 : 0xFF8794B8);
			Ui.txt(c, s, tx - 8 - Ui.w(s), y + 7, 0xFFB8C6E8);
			if (vis) {
				hits.add(new Hit(bx, y, 52, rh - 3, () -> { if (ask == p) { l.remove(p); ask = null; Waypoints.save(); } else ask = p; }));
				hits.add(new Hit(tx, y, 36, rh - 3, () -> { p.on = !p.on; Waypoints.save(); }));
				hits.add(new Hit(px + 12, y, 19, rh - 3, () -> { p.col = (p.col + 1) % Waypoints.COL.length; Waypoints.save(); }));
				hits.add(new Hit(px + 32, y, tx - px - 40, rh - 3, () -> edit = p));
			}
		}
		c.disableScissor();
		Ui.txt(c, Ui.trim(Lang.t("Click a name to rename it, the dot changes the color."), pw - 190), px + 12, py + ph - 21, 0xFF9FB0D8);
		btn(c, mx, my, px + pw - 90 - 8, py + ph - 26, 90, "Add here", true, () -> { ModConfig.set("waypoints", true); edit = Waypoints.add(null, false); scroll = 99999; });
		btn(c, mx, my, px + pw - 90 - 8 - 66, py + ph - 26, 60, "Close", false, this::onClose);
		boolean down = app.cloudy.client.compat.GLFW.glfwGetMouseButton(Minecraft.getInstance().getWindow().handle(), 0) == 1;
		if (down && !wasDown) { stop(); Waypoints.P a = ask; for (Hit h : hits) if (Ui.in(mx, my, h.x(), h.y(), h.w(), h.h())) { h.run().run(); break; } if (ask == a) ask = null; }
		wasDown = down;
	}
	private void stop() { if (edit != null) { if (edit.name.isBlank()) edit.name = Lang.t("Point"); edit = null; Waypoints.save(); } }

	@Override public boolean charTyped(char ch, int m) { if (edit != null) { if (ch >= 32 && edit.name.length() < 24) edit.name += ch; return true; } return super.charTyped(ch, m); }
	@Override public boolean keyPressed(int k, int s, int m) {
		if (edit != null) { if (k == 259 && !edit.name.isEmpty()) edit.name = edit.name.substring(0, edit.name.length() - 1); else if (k == 256 || k == 257) stop(); return true; }
		return super.keyPressed(k, s, m);
	}
	@Override public boolean mouseScrolled(double x, double y, double h, double v) { scroll -= (int) Math.signum(v) * 24; return true; }
	@Override public void onClose() { stop(); if (this.minecraft != null) this.minecraft.gui.setScreen(null); }
}
