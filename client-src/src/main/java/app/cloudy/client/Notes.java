package app.cloudy.client;

import net.minecraft.client.gui.DrawContext;

import java.util.ArrayList;
import java.util.List;

/** Kleine Meldungen: rutschen kurz ins Bild und bleiben danach in einer Liste, statt sich zu stapeln. */
public final class Notes {
	private Notes() {}
	public record N(String s, long t) {}
	public static final List<N> ALL = new ArrayList<>(); private static long shown;
	public static void add(String s) { ALL.add(0, new N(s, System.currentTimeMillis())); while (ALL.size() > 60) ALL.remove(ALL.size() - 1); shown = System.currentTimeMillis(); }
	public static void hud(DrawContext c, int w, int h) {
		long d = System.currentTimeMillis() - shown; if (ALL.isEmpty() || d > 5000) return; int n = 0; for (N q : ALL) if (System.currentTimeMillis() - q.t() < 5000) n++; boolean one = ModConfig.isOn("noteslist"); float in = Math.min(1f, d / 220f), out = Math.min(1f, (5000 - d) / 300f), k = Math.min(in, out); k = k * k * (3 - 2 * k);
		for (int i = 0; i < (one ? 1 : Math.min(3, n)); i++) { String s = ALL.get(i).s() + (one && n > 1 ? "  +" + (n - 1) : ""); int bw = Ui.w(s) + 24; int x = Math.round(w - (bw + 6) * k), y = 40 + i * 22; Sky.round(c, x, y, bw, 19, 8, 0xE0123C6E); Sky.round(c, x + 7, y + 7, 5, 5, 2, 0xFF7FD4FF); Ui.txt(c, s, x + 17, y + 6, 0xFFFFFFFF); }
	}
}
