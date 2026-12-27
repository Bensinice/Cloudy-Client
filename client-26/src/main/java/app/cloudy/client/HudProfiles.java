package app.cloudy.client;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import net.fabricmc.loader.api.FabricLoader;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Base64;
import java.util.zip.DeflaterOutputStream;
import java.util.zip.InflaterInputStream;

/** HUD-Code zum Teilen und ein eigenes HUD je Server (Mod "hudprofiles"). */
public final class HudProfiles {
	private HudProfiles() {}
	private static final String PRE = "CLOUDY-HUD-";
	private static String cur = ""; // "" = Standard-HUD
	private static JsonObject all;

	/** Aktuelles HUD als kurzer Code. */
	public static String code() {
		try {
			ByteArrayOutputStream b = new ByteArrayOutputStream();
			try (DeflaterOutputStream d = new DeflaterOutputStream(b)) { d.write(ModConfig.hudSnapshot().toString().getBytes(StandardCharsets.UTF_8)); }
			return PRE + Base64.getUrlEncoder().withoutPadding().encodeToString(b.toByteArray());
		} catch (Exception e) { return ""; }
	}
	/** Code uebernehmen; false = kein gueltiger Code (dann bleibt alles, wie es war). */
	public static boolean apply(String s) {
		try {
			s = s == null ? "" : s.replaceAll("\\s", "");
			if (!s.startsWith(PRE) || s.length() > 8000) return false;
			byte[] b;
			try (InflaterInputStream in = new InflaterInputStream(new ByteArrayInputStream(Base64.getUrlDecoder().decode(s.substring(PRE.length()))))) { b = in.readNBytes(30000); }
			ModConfig.hudApply(JsonParser.parseString(new String(b, StandardCharsets.UTF_8)).getAsJsonObject());
			ModConfig.save(); return true;
		} catch (Exception e) { return false; }
	}

	private static Path file() { return FabricLoader.getInstance().getConfigDir().resolve("cloudy-hud-profiles.json"); }
	private static JsonObject all() {
		if (all != null) return all;
		try { all = JsonParser.parseString(Files.readString(file())).getAsJsonObject(); } catch (Exception e) { all = new JsonObject(); }
		return all;
	}
	/** Jeden Tick: beim Betreten eines Servers dessen HUD laden, beim Verlassen das Standard-HUD zurueckholen. */
	public static void tick() {
		String k = ModConfig.isOn("hudprofiles") ? V.server() : "";
		if (k.equals(cur)) return;
		JsonObject a = all();
		a.add(cur.isEmpty() ? "*" : cur, ModConfig.hudSnapshot());
		String n = k.isEmpty() ? "*" : k; cur = k;
		if (a.has(n)) { ModConfig.hudApply(a.getAsJsonObject(n)); ModConfig.save(); }
		try { Files.createDirectories(file().getParent()); Files.writeString(file(), a.toString()); } catch (Exception e) { CloudyClient.LOG.warn("HUD-Profile nicht gespeichert", e); }
	}
}
