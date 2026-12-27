package app.cloudy.client;

import com.google.gson.JsonParser;
import net.minecraft.client.Minecraft;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.network.chat.Component;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.ConcurrentLinkedQueue;

/** Chat mit Reitern (Alle, Privat, Party, Server) und Uebersetzer (nur wenn eingeschaltet). */
public final class ChatTabs {
	private ChatTabs() {}
	private record L(Component t, int k) {} // 0 Spieler, 1 privat, 2 Party, 3 Server
	private static final ArrayDeque<L> log = new ArrayDeque<>(); private static int tab; private static final int[][] pos = new int[4][]; private static final int[] news = new int[4];
	private static final String[] T = {"All", "Private", "Party", "Server"};
	private static final java.util.regex.Pattern PRIV = java.util.regex.Pattern.compile("(whispers to you|You whisper to|fl\u00fcstert dir zu|Du fl\u00fcsterst|^\\W*(From|To|Von|An|PM|MSG)\\b.{0,40}:|^\\W*\\w{3,16} (->|\u00bb|\u2192) (me|mir|dir|you)\\b|^\\[?(me|ich) (->|\u2192))", java.util.regex.Pattern.CASE_INSENSITIVE), PARTY = java.util.regex.Pattern.compile("^\\W*(party|p|gruppe|team)\\b\\W{1,4}", java.util.regex.Pattern.CASE_INSENSITIVE), PLAYER = java.util.regex.Pattern.compile("^(\\[[^\\]]{1,24}\\]\\s*)*<?\\w{3,16}>?\\s*(:|\u00bb|>|->)\\s");
	public static void clear() { log.clear(); tab = 0; Arrays.fill(news, 0); }
	/** who = Spielername, "" = Spieler unbekannt, null = Servermeldung. */
	public static void add(Component t, String who) {
		String s = t.getString(); int k = PRIV.matcher(s).find() ? 1 : PARTY.matcher(s).find() ? 2 : who != null || PLAYER.matcher(s).find() ? 0 : 3; put(t, k); if (k != 3 && !(who != null && V.inWorld() && who.equals(W.me()))) translate(s, k);
	}
	public static java.util.List<String> lines() { java.util.List<String> l = new ArrayList<>(); for (L x : log) l.add(x.t().getString()); return l; }
	public static void party(Component t) { put(t, 2); }
	private static void put(Component t, int k) { log.addLast(new L(t, k)); while (log.size() > 300) log.removeFirst(); if (k > 0 && tab != k) news[k]++; }

	public static void draw(GuiGraphics c, int w, int h, int mx, int my) {
		if (!ModConfig.isOn("chattabs")) { tab = 0; pos[0] = null; return; }
		int x = 4, y = h - 31; W.lift(c, true);
		if (tab > 0) {
			int pw = Math.min(330, w - 8), ph = 176, py = y - ph - 3; Sky.round(c, 2, py, pw + 4, ph, 7, 0xF00B1530); int ly = py + ph - 12; var tr = Minecraft.getInstance().font; List<L> l = new ArrayList<>(log); boolean any = false;
			for (int i = l.size() - 1; i >= 0 && ly > py + 4; i--) { if (l.get(i).k() != tab) continue; any = true; var rows = tr.split(l.get(i).t(), pw - 8); for (int r = rows.size() - 1; r >= 0 && ly > py + 4; r--) { c.drawString(tr, rows.get(r), 8, ly, 0xFFFFFFFF, true); ly -= 10; } }
			if (!any) Ui.ctr(c, "Nothing here yet.", 4 + pw / 2, py + ph / 2 - 4, 0xFFB8C6E8);
		}
		for (int i = 0; i < 4; i++) { String s = Lang.t(T[i]) + (news[i] > 0 ? " " + Math.min(99, news[i]) : ""); int bw = Ui.w(s) + 14; boolean hv = Ui.in(mx, my, x, y, bw, 14); Sky.round(c, x, y, bw, 14, 6, tab == i ? 0xFFDCE9FF : hv ? 0xF02E4A86 : 0xD0121E40); Ui.flat(c, s, x + bw / 2, y + 3, tab == i ? 0xFF0B1836 : news[i] > 0 ? 0xFF8CF5C8 : 0xFFFFFFFF); pos[i] = new int[] {x, y, bw}; x += bw + 4; }
		W.lift(c, false);
	}
	public static boolean click(int mx, int my) { if (!ModConfig.isOn("chattabs")) return false; for (int i = 0; i < 4; i++) if (pos[i] != null && Ui.in(mx, my, pos[i][0], pos[i][1], pos[i][2], 14)) { tab = i; news[i] = 0; return true; } return false; }

	// ---------- 95 Uebersetzen: der Component geht dafuer an den Dienst MyMemory, deshalb nur mit Schalter ----------
	private static HttpClient http; private static final ConcurrentLinkedQueue<Object[]> out = new ConcurrentLinkedQueue<>(); private static long lastT; private static int fails;
	private static final Set<String> DE = Set.of("der", "die", "das", "und", "ist", "ich", "du", "nicht", "ein", "eine", "wir", "mit", "auf", "kommst", "was", "wie", "ja", "nein", "hallo", "danke", "bitte"), EN = Set.of("the", "and", "is", "you", "not", "a", "we", "with", "on", "what", "how", "yes", "no", "hello", "thanks", "please", "i", "to", "are");
	private static void translate(String raw, int k) {
		if (!ModConfig.isOn("translate") || fails > 4) return; long now = System.currentTimeMillis(); if (now - lastT < 700) return;
		String s = raw.replaceFirst("^(\\[[^\\]]{1,24}\\]\\s*)*<?\\w{3,16}>?\\s*(:|\u00bb|>|->)?\\s*", "").trim(); if (s.length() < 4 || s.length() > 200 || s.startsWith("/")) return;
		int own = 0; Set<String> my = Lang.german() ? DE : EN; for (String q : s.toLowerCase(Locale.ROOT).split("[^\\p{L}]+")) if (my.contains(q)) own++; if (own > 0) return; lastT = now; // schon in deiner Sprache
		try {
			if (http == null) http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(6)).build();
			var rq = HttpRequest.newBuilder(URI.create("https://api.mymemory.translated.net/get?q=" + URLEncoder.encode(s, StandardCharsets.UTF_8) + "&langpair=" + URLEncoder.encode("Autodetect|" + (Lang.german() ? "de" : "en"), StandardCharsets.UTF_8))).timeout(Duration.ofSeconds(8)).header("User-Agent", "minecraft-chat").build();
			http.sendAsync(rq, HttpResponse.BodyHandlers.ofString()).whenComplete((r, e) -> { try { if (e != null || r.statusCode() != 200) { fails++; return; } fails = 0; String o = JsonParser.parseString(r.body()).getAsJsonObject().getAsJsonObject("responseData").get("translatedText").getAsString().trim(); if (!o.isEmpty() && o.length() < 400 && !o.equalsIgnoreCase(s) && !o.contains("INVALID") && !o.startsWith("MYMEMORY")) out.add(new Object[] {o, k}); } catch (Throwable t) { fails++; } });
		} catch (Throwable t) { fails++; }
	}
	public static void tick() { Object[] o; while ((o = out.poll()) != null) V.msg("  \u21B3 " + o[0], false); }
}
