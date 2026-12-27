package app.cloudy.client;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.screen.TitleScreen;
import net.minecraft.client.gui.screen.multiplayer.MultiplayerScreen;
import net.minecraft.client.gui.screen.option.OptionsScreen;
import net.minecraft.client.gui.screen.world.SelectWorldScreen;
import net.minecraft.text.Text;

import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

/** Startbildschirm von Project Sky: dieselbe Komposition wie im Launcher. Oben die Begruessung, in der Mitte die Version zwischen den Wolken,
 *  unten links schlichte Links, unten rechts die Hauptaktion. */
public class SkyTitleScreen extends Screen {
	private static final int MAIN = 0, SIDE = 1, LINK = 2;
	private static final class Btn {
		final int kind, x, y, w, h; final String label; final Runnable run; float hot;
		Btn(int kind, int x, int y, int w, int h, String label, Runnable run) { this.kind = kind; this.x = x; this.y = y; this.w = w; this.h = h; this.label = label; this.run = run; }
	}
	private final List<Btn> btns = new ArrayList<>();
	private int pad, focus = -1;
	private float gk;
	private String hello = "", ver = "";
	private final long born = System.currentTimeMillis();
	private long last = born;

	public SkyTitleScreen() { super(Text.literal("Cloudy")); }

	@Override
	protected void init() {
		Theme.load();
		btns.clear(); focus = -1;
		MinecraftClient mc = MinecraftClient.getInstance();
		pad = Math.max(12, this.width / 22);
		ver = net.minecraft.SharedConstants.getGameVersion().getName();
		int hour = LocalTime.now().getHour();
		String who = mc.getSession().getUsername();
		hello = Lang.t(hour < 5 || hour >= 22 ? "Good night, " : hour < 11 ? "Good morning, " : hour < 17 ? "Good afternoon, " : "Good evening, ") + who + "!";
		gk = Math.min(Math.max(1.2f, this.height / 170f), (this.width - 2 * pad) * 0.8f / Math.max(1f, Sky.bigW(hello, 1f))); // langer Name: kleiner statt zweizeilig

		int bh = this.height < 230 ? 24 : 30, by = this.height - bh - Math.max(12, this.height / 14);
		int mw = Math.max(92, Math.min(150, this.width / 4)), sw = Math.max(78, mw * 4 / 5), mx = this.width - pad - mw;
		btns.add(new Btn(MAIN, mx, by, mw, bh, "Singleplayer", () -> mc.setScreen(new SelectWorldScreen(this))));
		btns.add(new Btn(SIDE, mx - 8 - sw, by, sw, bh, "Multiplayer", () -> mc.setScreen(new MultiplayerScreen(this))));
		String[] l = {"Cosmetics", "Mods", "Options", "Vanilla menu", "Quit"};
		Runnable[] r = {() -> mc.setScreen(new CosmeticsScreen(this)), () -> mc.setScreen(new CloudyModsScreen(this)), () -> mc.setScreen(new OptionsScreen(this, mc.options)),
			() -> { CloudyClient.TITLE = false; mc.setScreen(new TitleScreen()); }, mc::scheduleStop};
		int room = mx - 8 - sw - 16 - pad, need = 0; for (String s : l) need += Ui.w(s) + 16;
		boolean topRow = need > room; // schmales Fenster: Links oben unter die Begruessung statt neben die Knoepfe
		int x = pad, y = topRow ? Math.round(pad * 0.8f + 10 * gk + 22) : by + (bh - 18) / 2;
		for (int i = 0; i < l.length; i++) { int w = Ui.w(l[i]); btns.add(new Btn(LINK, x - 4, y, w + 8, 18, l[i], r[i])); x += w + 16; }
	}

	@Override
	public void renderBackground(DrawContext c, int mx, int my, float delta) {
		int by = btns.isEmpty() ? this.height - 50 : btns.get(0).y;
		int full = this.width - 2 * pad, maxH = Math.round(this.height * 0.30f); // hoechstens 30 % der Hoehe
		int nw = Math.min(full, Math.round(maxH * Sky.numberW(ver)));
		Sky.scene(c, this.width, this.height, ver, pad, nw, by - Math.max(10, this.height / 18));
	}

	@Override
	public void render(DrawContext c, int mx, int my, float delta) {
		Theme.load();
		if (!Sky.on) { MinecraftClient.getInstance().setScreen(new CloudyTitleScreen()); return; }
		super.render(c, mx, my, delta);
		long now = System.currentTimeMillis(); float dt = Math.min(0.1f, (now - last) / 1000f); last = now;
		int ty = Math.round(pad * 0.8f);
		Sky.big(c, hello, pad, ty, gk, 0xFFFFFFFF, false);
		Ui.txt(c, "Cloudy Client  ·  Minecraft " + ver, pad, Math.round(ty + 10 * gk + 4), 0xFFFFFFFF);
		for (int i = 0; i < btns.size(); i++) {
			Btn b = btns.get(i);
			boolean hv = Ui.in(mx, my, b.x, b.y, b.w, b.h) || i == focus;
			b.hot += ((hv ? 1f : 0f) - b.hot) * Math.min(1f, dt * 14f);
			int tyy = b.y + (b.h - 8) / 2;
			if (b.kind == LINK) {
				Ui.txt(c, b.label, b.x + 4, tyy, 0xFFFFFFFF);
				int lw = Math.round((b.w - 8) * b.hot); if (lw > 0) Sky.round(c, b.x + 4, b.y + b.h - 3, lw, 2, 1, Sky.sun);
			} else {
				int up = Math.round(b.hot * 2);
				Sky.button(c, b.x, b.y - up, b.w, b.h, hv, b.kind == MAIN, true);
				Sky.label(c, Text.literal(b.label), b.x + b.w / 2, tyy - up, Sky.buttonInk(hv, b.kind == MAIN, true), false);
			}
		}
		String legal = "Not affiliated with Mojang or Microsoft.";
		int lw = Ui.w(legal); if (lw + 2 * pad < this.width) Ui.txt(c, legal, this.width - pad - lw, this.height - 11, 0xB3FFFFFF);
		float in = 1f - Math.min(1f, (now - born) / 700f); if (in > 0f) c.fill(0, 0, this.width, this.height, Sky.alpha(Sky.deep, in * in)); // weich einblenden
	}

	@Override
	public boolean mouseClicked(double mx, double my, int button) {
		if (button == 0) for (Btn b : btns) if (Ui.in((int) mx, (int) my, b.x, b.y, b.w, b.h)) { press(b); return true; }
		return super.mouseClicked(mx, my, button);
	}
	@Override
	public boolean keyPressed(int key, int scan, int mods) {
		int n = btns.size();
		if (n > 0 && (key == 258 || key == 262 || key == 264)) { focus = (focus + ((mods & 1) != 0 ? n - 1 : 1)) % n; return true; } // Tab, Pfeil rechts/unten
		if (n > 0 && (key == 263 || key == 265)) { focus = (Math.max(0, focus) + n - 1) % n; return true; }
		if (focus >= 0 && (key == 257 || key == 335 || key == 32)) { press(btns.get(focus)); return true; }
		return super.keyPressed(key, scan, mods);
	}
	private static void press(Btn b) {
		MinecraftClient.getInstance().getSoundManager().play(net.minecraft.client.sound.PositionedSoundInstance.master(net.minecraft.sound.SoundEvents.UI_BUTTON_CLICK, 1f));
		b.run.run();
	}

	@Override public boolean shouldCloseOnEsc() { return false; }
}
