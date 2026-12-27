package app.cloudy.client;

import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

import java.util.ArrayList;
import java.util.List;

/** Fenster des Bau-Helfers (Taste N): Formen, Material, Bauplaene. */
public final class BuildScreen extends app.cloudy.client.compat.CScreen {
	private record Hit(int x, int y, int w, int h, Runnable run) {}
	private final List<Hit> hits = new ArrayList<>(); private boolean was = true; private static int tab; private int scroll; private String note, ask; private List<String> plans = Build.plans(); private List<int[]> mat, matOf;
	public BuildScreen() { super(Component.literal("Building helper")); }
	@Override public boolean isPauseScreen() { return false; }
	@Override public void renderBackground(GuiGraphics c, int mx, int my, float d) { c.fill(0, 0, this.width, this.height, 0x44050A16); }
	private void btn(GuiGraphics c, int mx, int my, int x, int y, int w, String s, boolean p, Runnable r) { Ui.button(c, this.font, x, y, w, 18, s, Ui.in(mx, my, x, y, w, 18), p); hits.add(new Hit(x, y, w, 18, r)); }
	private void step(GuiGraphics c, int mx, int my, int x, int y, int w, String n, int v, int min, int max, java.util.function.IntConsumer f) { Ui.txt(c, n, x, y + 5, 0xFFB8C6E8); btn(c, mx, my, x + w - 74, y, 20, "-", false, () -> f.accept(Math.max(min, v - 1))); Ui.ctr(c, String.valueOf(v), x + w - 37, y + 5, 0xFFFFFFFF); btn(c, mx, my, x + w - 20, y, 20, "+", false, () -> f.accept(Math.min(max, v + 1))); }

	@Override public void render(GuiGraphics c, int mx, int my, float delta) {
		super.render(c, mx, my, delta); Theme.load(); hits.clear(); if (!V.inWorld()) return;
		int pw = Math.min(this.width - 12, 390), ph = Math.min(this.height - 12, 236), x = (this.width - pw) / 2, y = (this.height - ph) / 2; Ui.glass(c, x, y, pw, ph);
		if (Sky.on) Sky.big(c, Lang.t("Building helper"), x + 13, y + 12, 1.2f, 0xFFFFFFFF, false); else Ui.txt(c, "Building helper", x + 13, y + 13, 0xFFFFFFFF);
		btn(c, mx, my, x + pw - 162, y + 9, 72, "Shapes", tab == 0, () -> { tab = 0; note = null; }); btn(c, mx, my, x + pw - 86, y + 9, 74, "Blueprints", tab == 1, () -> { tab = 1; note = null; });
		int top = y + 40, lw = 168;
		if (tab == 0) {
			for (int i = 0; i < Build.FORMS.length; i++) { int k = i; btn(c, mx, my, x + 12 + i % 2 * 86, top + i / 2 * 21, 82, Build.FORMS[i], Build.form == i, () -> Build.form = k); }
			int sy = top + 88; step(c, mx, my, x + 12, sy, lw, "Width", Build.a, 3, 41, v -> Build.a = v); if (Build.form == 4 || Build.form == 5) step(c, mx, my, x + 12, sy + 22, lw, "Height", Build.h, 2, 40, v -> Build.h = v);
			List<int[]> l = Build.shape(Build.form, Build.a, Build.h); int bx = x + 196, bw = pw - 208, bh = 104; Sky.round(c, bx, top, bw, bh, 8, 0x22FFFFFF); preview(c, l, bx + bw / 2, top + bh / 2, Math.min(bw, bh) - 16);
			Ui.txt(c, "You need", bx, top + bh + 9, 0xFFB8C6E8); Ui.txt(c, Build.stacks(l.size()) + " " + Lang.t("blocks"), bx, top + bh + 21, 0xFFFFFFFF);
			btn(c, mx, my, x + pw - 128, y + ph - 27, 116, "Show in the world", true, () -> { Build.place(l); V.open(null); });
		} else {
			btn(c, mx, my, x + 12, top, 82, Build.p1 == null ? "Corner 1" : "Corner 1 set", Build.p1 == null, () -> corner(true)); btn(c, mx, my, x + 98, top, 82, Build.p2 == null ? "Corner 2" : "Corner 2 set", Build.p1 != null && Build.p2 == null, () -> corner(false));
			btn(c, mx, my, x + 12, top + 21, lw, "Save as blueprint", Build.p1 != null && Build.p2 != null, () -> { if (Build.p1 == null || Build.p2 == null) { note = "Mark two corners first."; return; } V.open(new AskScreen("Name of the blueprint", "", 30, s -> { String e = Build.save(s); V.msg(e == null ? "Blueprint saved." : e, true); })); });
			int ly = top + 46, lh = ph - 40 - 46 - 34; if (plans.isEmpty()) for (int i = 0; i < 3; i++) Ui.txt(c, new String[] {"Look at a block and press", "Corner 1, then look at the", "opposite one: Corner 2."}[i], x + 12, ly + 6 + i * 12, 0xFFB8C6E8);
			scroll = Math.max(0, Math.min(scroll, Math.max(0, plans.size() * 20 - lh))); c.enableScissor(x + 10, ly, x + 184, ly + lh);
			for (int i = 0; i < plans.size(); i++) { String n = plans.get(i); int ry = ly + i * 20 - scroll; if (ry < ly - 18 || ry > ly + lh) continue; boolean vis = my >= ly && my < ly + lh, hv = vis && Ui.in(mx, my, x + 12, ry, lw, 18); Sky.round(c, x + 12, ry, lw, 18, 6, n.equals(Build.planName) ? 0x553F7CD8 : hv ? 0x33FFFFFF : 0x18FFFFFF); Ui.txt(c, Ui.trim(n, 100), x + 19, ry + 5, 0xFFFFFFFF); String d = n.equals(ask) ? "Sure?" : "Delete"; Ui.txt(c, d, x + 12 + lw - 6 - Ui.w(d), ry + 5, n.equals(ask) ? 0xFFFF9A9A : 0xFF9FB0D8); if (vis) { hits.add(new Hit(x + 12 + lw - 46, ry, 46, 18, () -> { if (n.equals(ask)) { Build.delete(n); plans = Build.plans(); ask = null; } else ask = n; })); hits.add(new Hit(x + 12, ry, lw - 46, 18, () -> { ask = null; if (!Build.open(n)) note = "This blueprint is broken."; })); } }
			c.disableScissor();
			int bx = x + 196, bw = pw - 208;
			if (Build.plan != null) {
				if (matOf != Build.plan) { matOf = Build.plan; mat = Build.material(matOf); } Ui.txt(c, Ui.trim(Build.planName, bw), bx, top + 4, 0xFFFFFFFF); int n = Math.min(mat.size(), (ph - 40 - 24 - 60) / 18);
				for (int i = 0; i < n; i++) { int ry = top + 18 + i * 18; W.draw(c, W.item(mat.get(i)[0]), bx, ry, false); Ui.txt(c, Ui.trim(W.name(mat.get(i)[0]), bw - 60), bx + 21, ry + 5, 0xFFFFFFFF); String s = String.valueOf(mat.get(i)[1]); Ui.txt(c, s, bx + bw - Ui.w(s), ry + 5, 0xFF8CCBFF); }
				if (mat.size() > n) Ui.txt(c, "+ " + (mat.size() - n), bx, top + 20 + n * 18, 0xFF9FB0D8); btn(c, mx, my, bx, y + ph - 49, 60, "Turn", false, Build::turn);
				btn(c, mx, my, x + pw - 128, y + ph - 27, 116, "Show in the world", true, () -> { Build.place(Build.plan); V.open(null); });
			} else { Ui.txt(c, "Pick a blueprint", bx, top + 6, 0xFFB8C6E8); Ui.txt(c, "to see the material.", bx, top + 18, 0xFFB8C6E8); }
		}
		if (Build.active()) { btn(c, mx, my, x + 12, y + ph - 27, 54, "Hide", false, Build::hide); String[] n = {"\u2191", "\u2193", "\u2190", "\u2192", "\u25B2", "\u25BC"}; for (int i = 0; i < 6; i++) { int k = i; btn(c, mx, my, x + 72 + i * 21, y + ph - 27, 18, n[i], false, () -> shift(k)); } }
		if (note != null) Ui.txt(c, note, x + 12, y + ph - 40, 0xFFFFC98A);
		boolean d = app.cloudy.client.compat.GLFW.glfwGetMouseButton(net.minecraft.client.Minecraft.getInstance().getWindow().handle(), 0) == 1; if (d && !was) for (Hit z : hits) if (Ui.in(mx, my, z.x(), z.y(), z.w(), z.h())) { W.sound("minecraft:ui.button.click", 0.25f, 1f); z.run().run(); break; } was = d;
	}
	/** Pfeile bewegen den Umriss so, wie du gerade schaust. */
	private static void shift(int k) { if (k == 4) { Build.move(0, 1, 0); return; } if (k == 5) { Build.move(0, -1, 0); return; } int d = Math.floorMod(Math.round(V.yaw() / 90f) + new int[] {0, 2, 3, 1}[k], 4); Build.move(new int[] {0, -1, 0, 1}[d], 0, new int[] {1, 0, -1, 0}[d]); }
	private void corner(boolean one) { int[] l = W.look(); if (l == null) { note = "Look at a block first, then open this window."; return; } int[] p = {l[0], l[1], l[2]}; if (one) Build.p1 = p; else Build.p2 = p; note = null; V.open(null); V.msg(one ? "Corner 1 set. Now look at the opposite corner and press N." : "Corner 2 set. Press N and save.", true); }
	/** Kleines Bild der Form, schraeg von oben, dreht sich langsam. */
	private static void preview(GuiGraphics c, List<int[]> l, int cx, int cy, int size) {
		double t = System.currentTimeMillis() / 3500.0, ca = Math.cos(t), sa = Math.sin(t), mr = 1; int my = 0; for (int[] p : l) { mr = Math.max(mr, Math.hypot(p[0], p[2]) + 1); my = Math.max(my, p[1]); } boolean flat = my == 0; double tilt = flat ? 0.95 : 0.45, s = size / (2 * Math.max(mr, (my + 1) * 0.55 + mr * tilt * 0.6)); int px = Math.max(2, (int) Math.ceil(s * 1.12));
		List<double[]> d = new ArrayList<>(); for (int[] p : l) { double x = p[0] * ca - p[2] * sa, z = p[0] * sa + p[2] * ca; d.add(new double[] {cx + x * s, cy + (z * tilt - (p[1] - my / 2.0) * (flat ? 0 : 0.9)) * s, z + p[1] * 0.6, p[1]}); }
		d.sort((x, z) -> Double.compare(x[2], z[2])); int st = Math.max(1, d.size() / 1400); double lo = -mr, hi = mr + my * 0.6; for (int i = 0; i < d.size(); i += st) { double[] p = d.get(i); float k = (float) Math.max(0, Math.min(1, (p[2] - lo) / (hi - lo))); int x = (int) Math.round(p[0] - px / 2.0), y = (int) Math.round(p[1] - px / 2.0); c.fill(x, y, x + px, y + px, Ui.mix(0xFF2E5FA8, 0xFFCFE6FF, k)); }
	}
	@Override public boolean mouseScrolled(double x, double y, double h, double v) { if (tab == 0) Build.a = Math.max(3, Math.min(41, Build.a + (int) Math.signum(v))); else scroll -= (int) Math.signum(v) * 20; return true; }
}
