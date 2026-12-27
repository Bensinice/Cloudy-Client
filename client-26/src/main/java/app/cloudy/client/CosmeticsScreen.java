package app.cloudy.client;

import java.util.ArrayList;
import java.util.List;
import net.minecraft.client.Minecraft;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

/** Cloudy Cosmetics: Kategorien, Item-Karten und eine drehbare 3D-Vorschau mit deinem Skin. Hover = anprobieren, Klick = anziehen/ausziehen. */
public class CosmeticsScreen extends app.cloudy.client.compat.CScreen {
	private int outfitHover = -1;
	private static final String[] CATS = {"hat", "wings", "shield", "cape", "pet"}, LABEL = {"Hats", "Wings", "Shields", "Capes", "Pets"};
	private static final String[] TAB_ICON = {"hat-g3crown", "wings-g7azure", "shield-sun", "cape-g7storm", "pet-cat"};
	private static int tab = 0;
	private record Hit(int x, int y, int w, int h, Runnable run) {}
	private final List<Hit> hits = new ArrayList<>();
	private final Screen parent;
	private int px, py, pw, ph, prevX, prevW, cell = 56, cols, scroll;
	private String hover;
	private float spin = 0.5f;
	private boolean wasDown, drag;
	private int lastMx;
	private long lastInput;

	public CosmeticsScreen(Screen parent) {
		super(Component.literal("Cloudy Cosmetics"));
		this.parent = parent;
	}

	@Override
	protected void init() {
		pw = Math.min(this.width - 16, 540); ph = Math.min(this.height - 16, 300);
		px = (this.width - pw) / 2; py = (this.height - ph) / 2;
		prevW = Math.max(110, Math.min(170, pw / 3)); prevX = px + pw - prevW - 8;
		cols = Math.max(2, (prevX - px - 24) / cell);
	}

	private List<String> items() {
		List<String> l = new ArrayList<>();
		for (String id : Cosmetics.ALL) if (CATS[tab].equals(Cosmetics.catOf(id)) && (!Cosmetics.GONE.contains(id) || id.equals(Cosmetics.get(CATS[tab]))) && (!id.matches("^[a-z]+-(ow|ad)[a-z]+$") || owned(id))) l.add(id); // Owner-Items nur fuer den Owner
		return l;
	}

	/** Schloss, 7 x 9 Pixel. */
	private static void lock(GuiGraphics c, int x, int y) { Ui.box(c, x - 3, y - 2, 13, 13, 5, 0xB00B1226); c.fill(x + 1, y, x + 6, y + 1, 0xFFE4ECFF); c.fill(x + 1, y + 1, x + 2, y + 4, 0xFFE4ECFF); c.fill(x + 5, y + 1, x + 6, y + 4, 0xFFE4ECFF); c.fill(x, y + 4, x + 7, y + 9, 0xFFE4ECFF); c.fill(x + 3, y + 5, x + 4, y + 7, 0xFF0B1226); }
	private boolean owned(String id) { return Cosmetics.owned.contains(id); }

	@Override
	public void renderBackground(GuiGraphics c, int mx, int my, float delta) {
		if (Minecraft.getInstance().level == null) Ui.scene(c, this.width, this.height);
		c.fill(0, 0, this.width, this.height, Minecraft.getInstance().level == null ? 0x44000000 : 0x77050A16);
	}

	@Override
	public void render(GuiGraphics c, int mx, int my, float delta) {
		super.render(c, mx, my, delta);
		Theme.load();
		hits.clear();
		Ui.glass(c, px, py, pw, ph);
		if (Sky.on) Sky.big(c, "Cosmetics", px + 12, py + 9, 1.3f, 0xFFFFFFFF, false); else {
		c.fill(px, py, px + pw, py + 2, Theme.accent);
		Ui.txt(c, "CLOUDY", px + 12, py + 11, Theme.accent);
		Ui.txt(c, "Cosmetics", px + 12 + Ui.w("CLOUDY") + 6, py + 11, 0xFFFFFFFF); }
		// Outfits: Klick = anziehen, Shift+Klick = aktuelle Auswahl speichern
		outfitHover = -1;
		{ int ox = px + 12 + (Sky.on ? (int) Sky.bigW("Cosmetics", 1.3f) : Ui.w("CLOUDY Cosmetics")) + 18;
			Ui.txt(c, "Outfits", ox, py + 11, 0xFF8794B8); ox += Ui.w("Outfits") + 6;
			for (int i = 0; i < Cosmetics.OUTFITS && ox + 18 < prevX; i++) {
				final int ii = i; boolean has = Cosmetics.outfitName(i) != null, hv = Ui.in(mx, my, ox, py + 7, 18, 16);
				if (hv) outfitHover = i;
				if (Sky.on) Sky.round(c, ox, py + 7, 18, 16, 6, hv ? Sky.sun : Sky.alpha(0xFFFFFF, has ? 0.32f : 0.10f)); else c.fill(ox, py + 7, ox + 18, py + 23, hv ? Theme.accent : has ? Ui.mix(0xFF1B2A55, Theme.accent, 0.6f) : 0x88202C4C);
				if (Sky.on && hv) Ui.flat(c, String.valueOf(i + 1), ox + 9, py + 11, Sky.deep); else Ui.ctr(c, String.valueOf(i + 1), ox + 9, py + 11, has || hv ? 0xFFFFFFFF : 0xFF8794B8);
				hits.add(new Hit(ox, py + 7, 18, 16, () -> { if (Minecraft.getInstance().hasShiftDown()) Cosmetics.saveOutfit(ii); else Cosmetics.wearOutfit(ii); }));
				ox += 21;
			}
		}
		// Kategorien
		int tw = (prevX - px - 24 - (CATS.length - 1) * 4) / CATS.length, tx = px + 12, ty = py + 28;
		for (int i = 0; i < CATS.length; i++) {
			final int ii = i;
			boolean on = i == tab, hv = Ui.in(mx, my, tx, ty, tw, 24);
			if (Sky.on) Sky.round(c, tx, ty, tw, 24, 8, on ? Sky.sun : Sky.alpha(0xFFFFFF, hv ? 0.20f : 0.09f)); else c.fill(tx, ty, tx + tw, ty + 24, on ? Ui.mix(0xFF0C1224, Theme.accent, 0.55f) : hv ? 0xCC2A3558 : 0xAA151D38);
			if (on && !Sky.on) c.fill(tx, ty + 22, tx + tw, ty + 24, Theme.accent);
			boolean ic = Ui.w(LABEL[i]) <= tw - 26; // zu eng fuer Bild und Wort: nur das Wort
			if (!ic) { String lb = Ui.trim(LABEL[i], tw - 4); if (Sky.on && on) Ui.flat(c, lb, tx + tw / 2, ty + 8, Sky.deep); else Ui.ctr(c, lb, tx + tw / 2, ty + 8, on ? 0xFFFFFFFF : 0xFFB8C6E8); }
			else if (!Ui.sprite(c, TAB_ICON[i], tx + 4, ty + 4, 16)) Ui.icon(c, TAB_ICON[i], tx + 4, ty + 4, 16);
			if (ic) { String lb = Ui.trim(LABEL[i], tw - 27); if (Sky.on && on) Ui.flat(c, lb, tx + 24 + Ui.w(lb) / 2, ty + 8, Sky.deep); else Ui.txt(c, lb, tx + 24, ty + 8, on ? 0xFFFFFFFF : 0xFFB8C6E8); }
			hits.add(new Hit(tx, ty, tw, 24, () -> { tab = ii; scroll = 0; }));
			tx += tw + 4;
		}
		// Raster mit Scroll
		List<String> items = items();
		int gx = px + 12, gy = py + 60, gh = ph - 60 - 32, rowsVis = Math.max(1, gh / (cell + 2));
		int rows = (items.size() + cols - 1) / cols;
		scroll = Math.max(0, Math.min(scroll, Math.max(0, rows - rowsVis)));
		hover = null;
		c.enableScissor(gx - 2, gy - 2, prevX - 8, gy + gh);
		for (int i = 0; i < items.size(); i++) {
			int r = i / cols - scroll;
			if (r < 0 || r >= rowsVis + 1) continue;
			String id = items.get(i);
			int x = gx + (i % cols) * cell, y = gy + r * (cell + 2), cw = cell - 4;
			boolean on = id.equals(Cosmetics.get(CATS[tab])), has = owned(id), hv = Ui.in(mx, my, x, y, cw, cell - 2) && my < gy + gh;
			if (hv) hover = id;
			if (Sky.on) { if (on) Sky.round(c, x - 1, y - 1, cw + 2, cell, 9, Sky.sun); Sky.round(c, x, y, cw, cell - 2, 8, on ? Ui.mix(Sky.deep, Sky.sun, 0.25f) : Sky.alpha(0xFFFFFF, hv ? 0.20f : 0.09f)); } else c.fill(x, y, x + cw, y + cell - 2, on ? Ui.mix(0xFF0C1224, Theme.accent, 0.5f) : hv ? 0xDD2A3558 : 0xAA151D38);
			if (on && !Sky.on) { c.fill(x, y, x + cw, y + 1, Theme.accent); c.fill(x, y + cell - 3, x + cw, y + cell - 2, Theme.accent); }
			if (!Ui.sprite(c, id, x + (cw - 36) / 2, y + 2, 36)) Ui.icon(c, id, x + (cw - 32) / 2, y + 4, 32);
			String nm = Ui.trim(Cosmetics.nameOf(id), cw - 4);
			Ui.ctr(c, nm, x + cw / 2, y + cell - 14, has ? 0xFFFFFFFF : 0xFF8794B8);
			if (!has) { Ui.box(c, x, y, cw, cell - 2, 8, hv ? 0x18000000 : 0x40000000); lock(c, x + cw - 12, y + 4); } // kleines Schloss in der Ecke, das Item bleibt gut sichtbar
			else if (on) Ui.txt(c, "✓", x + cw - 9, y + 3, 0xFFFFFFFF);
			if (has) hits.add(new Hit(x, y, cw, cell - 2, () -> Cosmetics.set(CATS[tab], on ? null : id)));
		}
		c.disableScissor();
		if (rows > rowsVis) { // Scroll-Hinweis
			int bh = Math.max(12, gh * rowsVis / rows), by = gy + (gh - bh) * scroll / Math.max(1, rows - rowsVis);
			c.fill(prevX - 12, by, prevX - 10, by + bh, 0x88FFFFFF);
		}
		// Vorschau
		Ui.glass(c, prevX, py + 28, prevW, ph - 28 - 36);
		int pcx = prevX + prevW / 2, feet = py + ph - 36 - 34, sc = Math.max(40, (ph - 28 - 36 - 50) / 2.0f > 0 ? (int) ((ph - 28 - 36 - 56) / 2.25f) : 40);
		long now = System.currentTimeMillis();
		String h = Cosmetics.hat, w = Cosmetics.wings, s = Cosmetics.shield, cp = Cosmetics.cape;
		String hcat = hover != null ? Cosmetics.catOf(hover) : null;
		if (hover != null) { if ("hat".equals(hcat)) h = hover; else if ("wings".equals(hcat)) w = hover; else if ("shield".equals(hcat)) s = hover; else if ("cape".equals(hcat)) cp = hover; }
		PlayerPreview.petId = "pet".equals(hcat) ? hover : Cosmetics.pet;
		if (!drag && ("cape".equals(hcat) || "wings".equals(hcat))) { float tgt = (float) (Math.PI + Math.round((spin - Math.PI) / (2 * Math.PI)) * 2 * Math.PI); spin += (tgt - spin) * 0.15f; lastInput = now; } // Umhang/Fluegel: Figur zeigt den Ruecken
		else if (!drag && now - lastInput > 1500) spin += 0.012f;
		boolean ok = false;
		c.enableScissor(prevX, py + 28, prevX + prevW, py + ph - 8);
		ok = PlayerPreview.draw(c, pcx, feet, sc, spin, h, w, s, cp);
		c.disableScissor();
		if (!ok) { Ui.avatar(c, pcx, py + 56, 3); }
		String line = hover != null ? Cosmetics.nameOf(hover) : "Drag to rotate";
		Ui.ctr(c, line, pcx, py + ph - 36 - 14, hover != null ? 0xFFFFFFFF : 0xFF8794B8);
		// Fusszeile
		String info = outfitHover >= 0 ? (Cosmetics.outfitName(outfitHover) != null ? Cosmetics.outfitName(outfitHover) + ": click = wear, Shift+click = save your current look here" : "Empty outfit slot: Shift+click = save your current look here") : hover != null && !owned(hover) ? "Buy this item in the Cloudy launcher shop" : Cosmetics.owned.isEmpty() ? "Buy cosmetics in the Cloudy launcher shop" : CATS[tab].equals("cape") ? "Capes apply on the next game start" : "Click an item to equip or unequip it";
		Ui.txt(c, Ui.trim(info, prevX - px - 100), px + 12, py + ph - 20, 0xFF9FB0D8);
		int bw = 64, by2 = py + ph - 26;
		boolean hvD = Ui.in(mx, my, px + pw - bw - 8, by2, bw, 18), hvU = Ui.in(mx, my, px + pw - bw * 2 - 14, by2, bw + 6, 18);
		Ui.button(c, this.font, px + pw - bw - 8, by2, bw, 18, "Done", hvD, true);
		Ui.button(c, this.font, px + pw - bw * 2 - 14, by2, bw + 6, 18, "Unequip all", hvU, false);
		hits.add(new Hit(px + pw - bw - 8, by2, bw, 18, this::onClose));
		hits.add(new Hit(px + pw - bw * 2 - 14, by2, bw + 6, 18, () -> { for (String cat : CATS) Cosmetics.set(cat, null); }));
		poll(mx, my);
	}

	/** Klicks und Ziehen per GLFW, damit der Bildschirm auf allen Versionen gleich funktioniert. */
	private void poll(int mx, int my) {
		boolean down = false;
		try { down = app.cloudy.client.compat.GLFW.glfwGetMouseButton(Minecraft.getInstance().getWindow().handle(), 0) == 1; } catch (Throwable ignored) {}
		if (down && !wasDown) {
			boolean used = false;
			for (Hit h : hits) if (Ui.in(mx, my, h.x(), h.y(), h.w(), h.h())) { h.run().run(); used = true; break; }
			if (!used && Ui.in(mx, my, prevX, py + 28, prevW, ph - 64)) { drag = true; lastMx = mx; }
		}
		if (down && drag) { spin += (mx - lastMx) * 0.03f; lastMx = mx; lastInput = System.currentTimeMillis(); }
		if (!down) drag = false;
		wasDown = down;
	}

	@Override
	public boolean mouseScrolled(double mx, double my, double hx, double vy) {
		scroll -= (int) Math.signum(vy);
		return true;
	}

	@Override
	public void onClose() {
		if (this.minecraft != null) this.minecraft.gui.setScreen(parent);
	}
}
