package app.cloudy.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import net.minecraft.client.gui.DrawContext;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

/** Freunde im Spiel: ein Gruss fliegt durchs Bild (581), kleine Funken beim Treffen (585). */
public final class Friends {
	private Friends() {}
	private static long now() { return System.currentTimeMillis(); } private static int tick; private static final Random R = new Random();
	/** Kennung, Bild (leer = Herz), Text. */
	private static final String[][] KINDS = {{"heart", "\u2764", "Heart"}, {"star", "\u2605", "Star"}, {"clap", "emote-clap", "Applause"}, {"hug", "emote-heart", "Hug"}, {"laugh", "\u263B", "Laugh"}, {"cloud", "\u2601", "Cloud"}};
	private static final Map<String, Integer> COL = Map.of("heart", 0xFF6B8A, "star", 0xBFE3FF, "cloud", 0xFFFFFF, "clap", 0xFFFFFF, "hug", 0xFFFFFF, "laugh", 0xFFE08A, "nudge", 0xFFFFFF);

	// ---------- 581 Gruss vom Launcher (cloudy.cfg, "fx") ----------
	private record Fly(String k, String from, String mc, long t) {} private static final List<Fly> flies = new ArrayList<>(); private static long cfgT = -1, seen = now();
	private static void read() {
		try { Path p = Path.of(System.getProperty("cloudy.cfg", "")); long m = Files.getLastModifiedTime(p).toMillis(); if (m == cfgT) return; cfgT = m; JsonObject o = JsonParser.parseString(Files.readString(p)).getAsJsonObject(); if (!o.has("fx") || !o.get("fx").isJsonObject()) return; JsonObject f = o.getAsJsonObject("fx"); long t = f.get("t").getAsLong(); if (t <= seen) return; seen = t; if (now() - t > 30000 || !ModConfig.isOn("friendfx")) return; flies.add(new Fly(Store.str(f, "k"), Store.str(f, "from"), Store.str(f, "mc"), now())); if (flies.size() > 4) flies.remove(0); W.sound(Store.str(f, "k").equals("nudge") ? "minecraft:block.note_block.pling" : "minecraft:block.amethyst_block.chime", 0.7f, 1.1f); } catch (Exception ignored) {}
	}
	private static String pic(String k) { for (String[] s : KINDS) if (s[0].equals(k)) return s[1]; return k.equals("nudge") ? "emote-wave" : "\u2764"; }
	private static void icon(DrawContext c, String k, int x, int y, int size, int al) { String p = pic(k); if (p.startsWith("emote-")) { if (Ui.sprite(c, p, x - size / 2, y - size / 2, size)) return; p = "\u2764"; } String q = p; N.scaled(c, x, y, size / 9f, () -> Ui.ctr(c, q, 0, -4, al | COL.getOrDefault(k, 0xFFFFFF))); }
	public static void hud(DrawContext c, int w, int h) {
		flies.removeIf(f -> now() - f.t > 4200);
		for (Fly f : flies) {
			float t = (now() - f.t) / 4200f; int n = f.k.equals("nudge") ? 1 : 7; float a = Math.min(1f, Math.min(t * 10, (1 - t) * 4)); int al = Math.max(8, (int) (a * 255)) << 24;
			for (int i = 0; i < n && n > 1; i++) { float q = t * 1.35f - i * 0.05f; if (q <= 0 || q >= 1) continue; int x = (int) (w * (0.2 + i * 0.1) + Math.sin(q * 6 + i) * 9), y = (int) (h - 30 - q * (h - 60)); icon(c, f.k, x, y, 13 + i % 3 * 5, Math.max(8, (int) (Math.min(1f, (1 - q) * 3) * 255)) << 24); }
			String s = f.k.equals("nudge") ? f.from + " " + Lang.t("nudges you") : Lang.t("From") + " " + f.from; int bw = Ui.w(s) + 38, x = w / 2 - bw / 2 + (n == 1 && t < 0.15f ? (int) (Math.sin(now() / 25.0) * 4) : 0), y = 64 + flies.indexOf(f) * 28; Sky.round(c, x, y, bw, 23, 11, Sky.alpha(0x0B1836, 0.88f * a)); icon(c, f.k, x + 15, y + 12, 14, al); Ui.txt(c, s, x + 28, y + 8, al | 0xFFFFFF);
		}
	}
	/** Der Launcher schickt den Gruss weiter. */
	private static void send(String to, String k) {
		try { Path p = Path.of("config", "cloudy-gruss.json"); JsonArray l = new JsonArray(); try { l = JsonParser.parseString(Files.readString(p)).getAsJsonArray(); } catch (Exception ignored) {} JsonObject o = new JsonObject(); o.addProperty("to", to); o.addProperty("k", k); o.addProperty("t", now()); l.add(o); Files.createDirectories(p.getParent()); Files.writeString(p, l.toString()); V.msg(Lang.t("Sent to") + " " + to, true); sentT = now(); } catch (Exception e) { V.msg("That did not work.", true); }
	}
	private static long sentT; private static String kind = "heart";

	// ---------- 585 Begruessung beim Treffen ----------
	private static final Map<String, Long> met = new HashMap<>(); private static final List<Object[]> sparks = new ArrayList<>();
	private static void meet() {
		for (W.Who p : W.players()) { if (p.me() || !Combat.friend(p.name())) continue; String k = p.name().toLowerCase(Locale.ROOT); double d = More.dist(p.x(), p.y(), p.z()); if (d > 24) continue; Long t = met.get(k); if (d < 6 && (t == null || now() - t > 600000)) { sparks.add(new Object[] {p.name(), tick}); W.sound("minecraft:block.amethyst_block.chime", 0.8f, 1.3f); } if (d < 6 || t != null && now() - t < 600000) met.put(k, now()); }
	}
	private static void spark() {
		sparks.removeIf(s -> tick - (int) s[1] > 30);
		for (Object[] s : sparks) { double[] a = W.where((String) s[0]); if (a == null) continue; double q = (tick - (int) s[1]) / 30.0; for (int side = 0; side < (W.firstPerson() ? 1 : 2); side++) { double x = side == 0 ? a[0] : V.x(), y = side == 0 ? a[1] : V.y(), z = side == 0 ? a[2] : V.z(), r = q * Math.PI * 3 + side * Math.PI; W.part("glow", x + Math.cos(r) * 0.7, y + 0.2 + q * 2, z + Math.sin(r) * 0.7, 0, 0.01, 0); } if (tick - (int) s[1] == 26) for (int i = 0; i < 12; i++) W.part("glow", (a[0] + V.x()) / 2, (a[1] + V.y()) / 2 + 2, (a[2] + V.z()) / 2, (R.nextDouble() - 0.5) * 0.16, R.nextDouble() * 0.1, (R.nextDouble() - 0.5) * 0.16); }
	}
	public static void tick() { tick++; if (tick % 10 == 0) Safe.run(Friends::read); if (!V.inWorld()) { met.clear(); sparks.clear(); return; } if (!ModConfig.isOn("friendmeet")) { sparks.clear(); return; } if (tick % 5 == 0) Safe.run(Friends::meet); if (tick % 2 == 0) Safe.run(Friends::spark); }
	public static void init() {
		Helper.add("Friends", "pink_dye", "Send a greeting", "It flies across your friend's screen", up -> new Panel("Send a greeting", up, (p, l) -> {
			if (!ModConfig.isOn("friendfx")) { l.add(Panel.row("This is switched off.", "Switch it on in the mod menu (H).")); return; } int i = 0; for (int j = 0; j < KINDS.length; j++) if (KINDS[j][0].equals(kind)) i = j; int k = i; l.add(Panel.row(Lang.t("Greeting") + ": " + Lang.t(KINDS[i][2]), "Choose what flies").btn("Next", () -> kind = KINDS[(k + 1) % KINDS.length][0]));
			List<String> n = new ArrayList<>(Combat.names()); Collections.sort(n); if (n.isEmpty()) l.add(Panel.row("No friends yet", "Add friends in the Cloudy launcher under Friends.")); for (String f : n) { Panel.Row r = Panel.row(f, now() - sentT < 5000 ? "Wait a moment" : ""); if (now() - sentT >= 5000) r.btn("Send", () -> send(f, kind)); l.add(r); } }));
	}
}
