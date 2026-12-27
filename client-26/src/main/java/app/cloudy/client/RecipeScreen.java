package app.cloudy.client;

import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.world.item.ItemStack;
import net.minecraft.network.chat.Component;

import java.util.*;

/** Rezeptbuch (Taste R): Item suchen, anklicken, sehen, wie man es macht. */
public final class RecipeScreen extends app.cloudy.client.compat.CScreen {
	private record E(String id, ItemStack s, String name) {}
	private static List<E> items; private static String q = "", sel; private static final ArrayDeque<String> back = new ArrayDeque<>(); private static int page;
	private List<E> list = List.of(); private String listQ; private int scroll; private boolean was = true; private final long t0 = System.currentTimeMillis();
	private record Hit(int x, int y, int w, int h, Runnable run) {}
	private final List<Hit> hits = new ArrayList<>();
	public RecipeScreen() { super(Component.literal("Recipes")); Recipes.load(); }
	@Override public boolean isPauseScreen() { return false; }
	@Override public void renderBackground(GuiGraphics c, int mx, int my, float d) { c.fill(0, 0, this.width, this.height, 0x66050A16); }
	private void open(String id) { if (id == null || id.equals(sel)) return; if (sel != null) back.push(sel); while (back.size() > 30) back.removeLast(); sel = id; page = 0; }
	private void filter() {
		if (items == null) { items = new ArrayList<>(); for (String i : W.items()) { ItemStack s = W.stack(i); if (!s.isEmpty()) items.add(new E(i, s, s.getHoverName().getString())); } } String k = q.toLowerCase(Locale.ROOT).trim(); listQ = q + Recipes.ready(); list = new ArrayList<>();
		for (E e : items) if (Recipes.has(e.id()) && (k.isEmpty() || e.name().toLowerCase(Locale.ROOT).contains(k) || e.id().contains(k.replace(' ', '_')))) list.add(e); list.sort(Comparator.comparingInt((E e) -> k.isEmpty() ? 0 : e.name().toLowerCase(Locale.ROOT).startsWith(k) ? 0 : 1).thenComparing(e -> k.isEmpty() ? "" : e.name())); scroll = 0;
	}
	@Override public void render(GuiGraphics c, int mx, int my, float delta) {
		super.render(c, mx, my, delta); Theme.load(); hits.clear(); if (!V.inWorld()) return; if (!(q + Recipes.ready()).equals(listQ)) filter();
		int pw = Math.min(this.width - 12, 400), ph = Math.min(this.height - 12, 238), x = (this.width - pw) / 2, y = (this.height - ph) / 2, cols = 10, gw = cols * 19; Ui.glass(c, x, y, pw, ph);
		if (Sky.on) Sky.big(c, Lang.t("Recipes"), x + 13, y + 12, 1.2f, 0xFFFFFFFF, false); else Ui.txt(c, "Recipes", x + 13, y + 13, 0xFFFFFFFF);
		Sky.field(c, x + pw - 172, y + 9, 160, 18, true); Ui.txt(c, q.isEmpty() ? "Type to search" : q + (System.currentTimeMillis() / 500 % 2 == 0 ? "_" : ""), x + pw - 165, y + 14, q.isEmpty() ? 0xFF9FB0D8 : 0xFFFFFFFF);
		int gx = x + 12, gy = y + 36, gh = (ph - 48) / 19 * 19; scroll = Math.max(0, Math.min(scroll, Math.max(0, (list.size() + cols - 1) / cols * 19 - gh))); String tip = null; c.enableScissor(gx, gy, gx + gw, gy + gh);
		for (int i = scroll / 19 * cols; i < list.size(); i++) { int ix = gx + i % cols * 19, iy = gy + i / cols * 19 - scroll; if (iy > gy + gh) break; E e = list.get(i); boolean hv = my >= gy && my < gy + gh && Ui.in(mx, my, ix, iy, 18, 18); Sky.round(c, ix, iy, 18, 18, 4, e.id().equals(sel) ? 0x883F7CD8 : hv ? 0x44FFFFFF : 0x14FFFFFF); W.draw(c, e.s(), ix + 1, iy + 1, false); if (hv) { tip = e.name(); hits.add(new Hit(ix, iy, 18, 18, () -> open(e.id()))); } }
		c.disableScissor(); if (!Recipes.ready()) Ui.ctr(c, "One moment ...", gx + gw / 2, gy + 40, 0xFFFFFFFF); else if (list.isEmpty()) Ui.ctr(c, "Nothing found.", gx + gw / 2, gy + 40, 0xFFB8C6E8);
		int rx = gx + gw + 14, rw = x + pw - 12 - rx; List<Recipes.R> l = sel == null ? List.of() : Recipes.of(sel);
		if (sel == null) { Ui.txt(c, "Pick an item on", rx, gy + 6, 0xFFB8C6E8); Ui.txt(c, "the left.", rx, gy + 18, 0xFFB8C6E8); }
		else if (l.isEmpty()) { Ui.txt(c, Ui.trim(W.stack(sel).getHoverName().getString(), rw), rx, gy + 4, 0xFFFFFFFF); Ui.txt(c, "You cannot craft this.", rx, gy + 20, 0xFFB8C6E8); Ui.txt(c, "You find it in the world.", rx, gy + 32, 0xFFB8C6E8); }
		else {
			Recipes.R r = l.get(page % l.size()); Ui.txt(c, Ui.trim(W.stack(sel).getHoverName().getString(), rw), rx, gy + 4, 0xFFFFFFFF); Ui.txt(c, Ui.trim(r.kind(), rw), rx, gy + 17, 0xFF8CCBFF); boolean one = !r.kind().startsWith("Crafting") && !r.kind().startsWith("Smithing");
			for (int i = 0; i < 9; i++) { if (one && i != 4 || r.kind().startsWith("Smithing") && i / 3 != 1) continue; int ix = rx + i % 3 * 22, iy = gy + 34 + i / 3 * 22; boolean hv = Ui.in(mx, my, ix, iy, 20, 20); Sky.round(c, ix, iy, 20, 20, 5, hv ? 0x44FFFFFF : 0x22FFFFFF); String p = Recipes.pick(r.grid().get(i)); if (p == null) continue; ItemStack s = W.stack(p); W.draw(c, s, ix + 2, iy + 2, false); if (hv) { tip = s.getHoverName().getString(); hits.add(new Hit(ix, iy, 20, 20, () -> open(p))); } }
			int ox = rx + 88; Ui.txt(c, "\u2192", rx + 71, gy + 60, 0xFFB8C6E8); Sky.round(c, ox, gy + 53, 26, 26, 7, 0x553F7CD8); W.draw(c, W.stack(sel), ox + 5, gy + 58, false); if (r.n() > 1) Ui.txt(c, "x" + r.n(), ox + 30, gy + 62, 0xFFFFFFFF);
			if (l.size() > 1) { Ui.button(c, this.font, rx, gy + 108, rw, 17, Lang.t("Other way") + " (" + (page % l.size() + 1) + "/" + l.size() + ")", Ui.in(mx, my, rx, gy + 108, rw, 17), false); hits.add(new Hit(rx, gy + 108, rw, 17, () -> page++)); }
		}
		if (!back.isEmpty()) { Ui.button(c, this.font, rx, y + ph - 28, 70, 17, "Back", Ui.in(mx, my, rx, y + ph - 28, 70, 17), false); hits.add(new Hit(rx, y + ph - 28, 70, 17, () -> { sel = back.pop(); page = 0; })); }
		if (tip != null) { W.lift(c, true); int tw = Ui.w(tip) + 12, tx = Math.min(this.width - tw - 4, mx + 10); Sky.round(c, tx, my - 16, tw, 15, 6, 0xF50B1530); Ui.txt(c, tip, tx + 6, my - 12, 0xFFFFFFFF); W.lift(c, false); }
		boolean d = app.cloudy.client.compat.GLFW.glfwGetMouseButton(net.minecraft.client.Minecraft.getInstance().getWindow().handle(), 0) == 1; if (d && !was) for (Hit z : hits) if (Ui.in(mx, my, z.x(), z.y(), z.w(), z.h())) { z.run().run(); break; } was = d;
	}
	@Override public boolean charTyped(char ch, int m) { if (System.currentTimeMillis() - t0 > 80 && ch >= 32 && q.length() < 24) q += ch; return true; }
	@Override public boolean keyPressed(int k, int s, int m) { if (k == 259 && !q.isEmpty()) { q = q.substring(0, q.length() - 1); return true; } return super.keyPressed(k, s, m); }
	@Override public boolean mouseScrolled(double x, double y, double h, double v) { scroll -= (int) Math.signum(v) * 38; return true; }
}
