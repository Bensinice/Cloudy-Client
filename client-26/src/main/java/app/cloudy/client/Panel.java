package app.cloudy.client;

import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.world.item.ItemStack;
import net.minecraft.network.chat.Component;

import java.util.ArrayList;
import java.util.List;

/** Ein Fenster fuer alle kleinen Helfer: Titel, Suchfeld, Knoepfe oben und eine Liste aus Zeilen. */
public final class Panel extends app.cloudy.client.compat.CScreen {
	/** Eine Zeile: Bild (oder null), Titel, kleiner Text, Knopf (oder null). bar 0..1 zeichnet einen Balken, col faerbt ein Feld. */
	public static final class Row {
		public ItemStack icon; public String a, b, btn; public Runnable run; public float bar = -1f; public int col; public boolean head;
		public Row(ItemStack icon, String a, String b) { this.icon = icon; this.a = a; this.b = b; }
		public Row btn(String s, Runnable r) { btn = s; run = r; return this; }
		public Row bar(float f) { bar = f; return this; }
		public Row col(int c) { col = 0xFF000000 | c; return this; }
	}
	public static Row row(String a, String b) { return new Row(null, a, b); }
	public static Row row(ItemStack i, String a, String b) { return new Row(i, a, b); }
	public static Row head(String a) { Row r = new Row(null, a, null); r.head = true; return r; }
	public interface Src { void rows(Panel p, List<Row> l); }
	/** Freie Zeichenflaeche oben im Fenster. */
	public interface Art { void draw(Panel p, GuiGraphics c, int x, int y, int w, int h, int mx, int my, boolean down); }
	private record Hit(int x, int y, int w, int h, Runnable run) {}
	private record Top(String s, Runnable run) {}

	private final String title; private final Src src; private final Panel parent; private String search; private Art art; private int artH; private final List<Top> tops = new ArrayList<>();
	private final List<Hit> hits = new ArrayList<>(); private List<Row> rows = List.of(); private long rowsT; private int scroll; private boolean was = true; private final long t0 = System.currentTimeMillis();
	public String q = "";
	public Panel(String title, Panel parent, Src src) { super(Component.literal(title)); this.title = title; this.parent = parent; this.src = src; }
	public Panel search(String hint) { search = hint; return this; }
	public Panel top(String s, Runnable r) { tops.add(new Top(s, r)); return this; }
	public Panel art(int h, Art a) { art = a; artH = h; return this; }
	public void again() { rowsT = 0; }
	public void show() { V.open(this); }

	@Override public boolean isPauseScreen() { return false; }
	@Override public void renderBackground(GuiGraphics c, int mx, int my, float d) { c.fill(0, 0, this.width, this.height, 0x66050A16); }
	@Override public void render(GuiGraphics c, int mx, int my, float delta) {
		super.render(c, mx, my, delta); Theme.load(); hits.clear(); if (!V.inWorld()) return;
		if (System.currentTimeMillis() - rowsT > 500) { rowsT = System.currentTimeMillis(); List<Row> l = new ArrayList<>(); try { src.rows(this, l); } catch (Throwable t) { l.add(row("Something went wrong.", String.valueOf(t.getMessage()))); CloudyClient.LOG.warn("Cloudy: Helfer " + title, t); } rows = l; }
		int pw = Math.min(this.width - 12, 340), ph = Math.min(this.height - 12, 240), x = (this.width - pw) / 2, y = (this.height - ph) / 2; Ui.glass(c, x, y, pw, ph);
		if (Sky.on) Sky.big(c, Lang.t(title), x + 13, y + 12, 1.15f, 0xFFFFFFFF, false); else Ui.txt(c, title, x + 13, y + 13, 0xFFFFFFFF);
		int cw = Ui.w(parent == null ? "Close" : "Back") + 16; but(c, parent == null ? "Close" : "Back", x + pw - cw - 11, y + 9, cw, 17, mx, my, false, () -> V.open(parent));
		int top = y + 33;
		if (search != null) { Sky.field(c, x + 12, top, pw - 24, 18, true); Ui.txt(c, q.isEmpty() ? Lang.t(search) : q + (System.currentTimeMillis() / 500 % 2 == 0 ? "_" : ""), x + 19, top + 5, q.isEmpty() ? 0xFF9FB0D8 : 0xFFFFFFFF); top += 23; }
		if (!tops.isEmpty()) { int bx = x + 12; for (Top t : tops) { int w = Ui.w(t.s()) + 16; if (bx + w > x + pw - 12) { bx = x + 12; top += 21; } but(c, t.s(), bx, top, w, 17, mx, my, true, t.run()); bx += w + 5; } top += 22; }
		boolean d = app.cloudy.client.compat.GLFW.glfwGetMouseButton(U.handle(), 0) == 1;
		if (art != null) { try { art.draw(this, c, x + 12, top, pw - 24, artH, mx, my, d); } catch (Throwable t) { CloudyClient.LOG.debug("Cloudy", t); } top += artH + 5; }
		int bot = y + ph - 10, all = 0; for (Row r : rows) all += hgt(r, pw); scroll = Math.max(0, Math.min(scroll, all - (bot - top))); int ry = top - scroll; c.enableScissor(x + 8, top, x + pw - 8, bot);
		for (Row r : rows) { int h = hgt(r, pw); if (ry + h > top && ry < bot) line(c, r, x + 12, ry, pw - 24, h - 3, mx, my, top, bot); ry += h; }
		c.disableScissor(); if (all > bot - top) { int bh = Math.max(14, (bot - top) * (bot - top) / all); Sky.round(c, x + pw - 7, top + (bot - top - bh) * scroll / (all - (bot - top)), 3, bh, 1, 0x88FFFFFF); }
		if (d && !was) for (Hit z : new ArrayList<>(hits)) if (Ui.in(mx, my, z.x(), z.y(), z.w(), z.h())) { was = d; W.sound("minecraft:ui.button.click", 0.25f, 1f); rowsT = 0; z.run().run(); break; } was = d;
	}
	private void but(GuiGraphics c, String s, int x, int y, int w, int h, int mx, int my, boolean prim, Runnable r) { Ui.button(c, this.font, x, y, w, h, s, Ui.in(mx, my, x, y, w, h), prim); hits.add(new Hit(x, y, w, h, r)); }
	/** Text in Zeilen umbrechen. */
	private static List<String> wrap(String s, int w) { List<String> l = new ArrayList<>(); String z = ""; for (String t : Lang.t(s).split(" ")) { String n = z.isEmpty() ? t : z + " " + t; if (Ui.w(n) > w && !z.isEmpty()) { l.add(z); z = t; } else z = n; } l.add(z); return l; }
	private static int textW(Row r, int pw) { return pw - 24 - 16 - (r.icon != null || r.col != 0 ? 22 : 0) - (r.btn != null ? Ui.w(r.btn) + 22 : 0); }
	private static int hgt(Row r, int pw) { return r.head ? 17 : 14 + 3 + (r.b == null || r.b.isEmpty() ? (r.btn != null || r.icon != null ? 7 : 2) : wrap(r.b, textW(r, pw)).size() * 10 + 5) + (r.bar >= 0 ? 7 : 0); }
	private void line(GuiGraphics c, Row r, int x, int y, int w, int h, int mx, int my, int top, int bot) {
		if (r.head) { Ui.txt(c, r.a, x + 2, y + 4, 0xFF8CCBFF); return; }
		Sky.round(c, x, y, w, h, 6, 0x2EFFFFFF); int tx = x + 8; if (r.icon != null) { W.draw(c, r.icon, x + 5, y + (h - 16) / 2, false); tx += 22; } else if (r.col != 0) { Sky.round(c, x + 5, y + (h - 16) / 2, 16, 16, 5, r.col); tx += 22; }
		int tw = textW(r, w + 24), ty = r.b == null || r.b.isEmpty() ? y + (h - 8 - (r.bar >= 0 ? 6 : 0)) / 2 : y + 5; Ui.txt(c, Ui.trim(r.a, tw), tx, ty, 0xFFFFFFFF); ty += 11;
		if (r.b != null && !r.b.isEmpty()) for (String s : wrap(r.b, tw)) { Ui.txt(c, s, tx, ty, 0xFFB8C6E8); ty += 10; }
		if (r.bar >= 0) { Sky.round(c, tx, y + h - 7, tw, 4, 2, 0x44000000); Sky.round(c, tx, y + h - 7, Math.max(4, Math.round(tw * Math.min(1f, r.bar))), 4, 2, r.bar >= 1f ? 0xFF7FE3A8 : 0xFF6FB4FF); }
		if (r.btn != null) { int bw = Ui.w(r.btn) + 14, by = y + (h - 16) / 2; Ui.button(c, this.font, x + w - bw - 5, by, bw, 16, r.btn, Ui.in(mx, my, x + w - bw - 5, by, bw, 16), false); if (by >= top - 8 && by + 8 <= bot) hits.add(new Hit(x + w - bw - 5, Math.max(top, by), bw, Math.min(bot, by + 16) - Math.max(top, by), r.run)); }
	}
	@Override public boolean charTyped(char ch, int m) { if (search != null && System.currentTimeMillis() - t0 > 80 && ch >= 32 && q.length() < 60) { q += ch; scroll = 0; rowsT = 0; } return true; }
	@Override public boolean keyPressed(int k, int s, int m) { if (search != null && k == 259 && !q.isEmpty()) { q = q.substring(0, q.length() - 1); rowsT = 0; return true; } if (k == 256) { V.open(parent); return true; } return super.keyPressed(k, s, m); }
	@Override public boolean mouseScrolled(double x, double y, double h, double v) { scroll -= (int) Math.signum(v) * 28; return true; }
}
