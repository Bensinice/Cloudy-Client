package app.cloudy.client;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/** Sprache der Cloudy-Menues: alle Texte stehen im Code auf Englisch, Deutsch kommt aus cloudy-cos/lang-de.json. Ui.t() uebersetzt beim Zeichnen. */
public final class Lang {
	private Lang() {}
	private static final Map<String, String> DE = new HashMap<>();
	private static final Map<String, String> CACHE = new HashMap<>();
	/** Sprache des Launchers ("de" oder "en"), leer = unbekannt (dann zaehlt die Sprache von Minecraft). */
	public static String launcher = "";
	private static final String[][] NUM = {{"Day ", "Tag "}, {"Food ", "Hunger "}, {"Session ", "Spielzeit "}, {"HP ", "Leben "}};
	private static boolean loaded;
	private static long checked; private static boolean de;

	public static boolean german() {
		if (ModConfig.menuLang != 0) return ModConfig.menuLang == 1;
		long now = System.currentTimeMillis();
		if (now - checked > 1000) { checked = now; de = launcher.isEmpty() ? V.language().startsWith("de") : launcher.equals("de"); }
		return de;
	}
	private static void load() {
		loaded = true;
		try (InputStream in = Lang.class.getResourceAsStream("/cloudy-cos/lang-de.json")) {
			if (in == null) return;
			JsonObject o = JsonParser.parseString(new String(in.readAllBytes(), StandardCharsets.UTF_8)).getAsJsonObject();
			for (var e : o.entrySet()) DE.put(e.getKey(), e.getValue().getAsString());
		} catch (Exception e) { CloudyClient.LOG.warn("Deutsche Texte nicht ladbar", e); }
	}

	/** Uebersetzt einen ganzen Text; bei "Titel: Wert" die beiden Teile einzeln. Unbekanntes bleibt, wie es ist. */
	public static String t(String s) {
		if (s == null || s.length() < 2 || !german()) return s;
		if (!loaded) load();
		String r = DE.get(s);
		if (r != null) return r;
		for (String[] p : NUM) if (s.startsWith(p[0]) && s.length() > p[0].length() && Character.isDigit(s.charAt(p[0].length()))) return p[1] + s.substring(p[0].length()).replace("  Sat ", "  Satt ");
		int k = s.indexOf(": ");
		if (k < 1 && !s.endsWith(" options")) return s;
		r = CACHE.get(s);
		if (r != null) return r;
		if (k >= 1) { String a = s.substring(0, k), b = s.substring(k + 2); r = DE.getOrDefault(a, a) + ": " + DE.getOrDefault(b, b); }
		else { String a = s.substring(0, s.length() - 8); r = DE.getOrDefault(a, a) + ": Optionen"; }
		if (CACHE.size() > 1500) CACHE.clear();
		CACHE.put(s, r);
		return r;
	}
}
