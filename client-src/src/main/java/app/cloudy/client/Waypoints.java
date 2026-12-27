package app.cloudy.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.gui.DrawContext;
import org.joml.Quaternionf;
import org.joml.Vector3f;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Wegpunkte: Name, Farbe und Entfernung schweben an der richtigen Stelle im Bild. Gespeichert je Welt oder Server in config/cloudy-waypoints.json. */
public final class Waypoints {
	private Waypoints() {}
	public static final int[] COL = {0x8CCBFF, 0xFF8FA3, 0x8CF5C8, 0xFFB46B, 0xC09CFF, 0xFFFFFF};
	public static final class P { public String name, dim; public int x, y, z, col; public boolean on = true, death; }
	private static final Map<String, List<P>> ALL = new HashMap<>();
	private static boolean loaded, wasDead;
	/** Zuletzt benutztes Sichtfeld in Grad (vom FOV-Mixin). */
	public static volatile float fov = 0f;

	private static Path file() { return FabricLoader.getInstance().getConfigDir().resolve("cloudy-waypoints.json"); }
	public static List<P> list() { load(); return ALL.computeIfAbsent(V.world(), k -> new ArrayList<>()); }

	private static void load() {
		if (loaded) return; loaded = true;
		try {
			if (!Files.exists(file())) return;
			for (var e : JsonParser.parseString(Files.readString(file())).getAsJsonObject().entrySet()) {
				List<P> l = new ArrayList<>();
				for (var q : e.getValue().getAsJsonArray()) {
					JsonObject o = q.getAsJsonObject(); P p = new P();
					p.name = o.get("n").getAsString(); p.dim = o.get("d").getAsString(); p.x = o.get("x").getAsInt(); p.y = o.get("y").getAsInt(); p.z = o.get("z").getAsInt();
					p.col = Math.floorMod(o.get("c").getAsInt(), COL.length); p.on = o.get("on").getAsBoolean(); p.death = o.has("t"); l.add(p);
				}
				ALL.put(e.getKey(), l);
			}
		} catch (Exception e) { CloudyClient.LOG.warn("Wegpunkte nicht lesbar", e); }
	}
	public static void save() {
		try {
			JsonObject r = new JsonObject();
			for (var e : ALL.entrySet()) {
				if (e.getValue().isEmpty()) continue;
				JsonArray a = new JsonArray();
				for (P p : e.getValue()) { JsonObject o = new JsonObject(); o.addProperty("n", p.name); o.addProperty("d", p.dim); o.addProperty("x", p.x); o.addProperty("y", p.y); o.addProperty("z", p.z); o.addProperty("c", p.col); o.addProperty("on", p.on); if (p.death) o.addProperty("t", 1); a.add(o); }
				r.add(e.getKey(), a);
			}
			Files.createDirectories(file().getParent()); Files.writeString(file(), r.toString());
		} catch (Exception e) { CloudyClient.LOG.warn("Wegpunkte nicht gespeichert", e); }
	}

	public static P add(String name, boolean death) {
		List<P> l = list(); P p = new P();
		p.name = name != null ? name : Lang.t("Point") + " " + (l.size() + 1); p.dim = V.dim(); p.death = death;
		p.x = (int) Math.floor(V.x()); p.y = (int) Math.floor(V.y()); p.z = (int) Math.floor(V.z()); p.col = death ? 1 : l.size() % COL.length;
		if (death) l.removeIf(q -> q.death); // nur der letzte Todespunkt bleibt
		if (l.size() < 200) l.add(p);
		save(); return p;
	}

	/** Jeden Tick: Todespunkt merken. */
	public static void tick() {
		if (!V.inWorld()) { wasDead = false; return; }
		boolean d = V.dead();
		if (d && !wasDead && ModConfig.isOn("waypoints")) add(Lang.t("Last death"), true);
		wasDead = d;
	}

	/** Zeichnet alle Punkte dieser Dimension ins Bild (w, h = GUI-Groesse). */
	public static void render(DrawContext c, int w, int h) {
		List<P> l = list(); if (l.isEmpty()) return;
		double[] cam = V.camPos(); String dim = V.dim();
		Quaternionf inv = new Quaternionf(V.camRot()).conjugate();
		float f = fov > 1f ? fov : V.fovOption(), k = h / 2f / (float) Math.tan(Math.toRadians(f) / 2);
		Vector3f v = new Vector3f();
		for (P p : l) {
			if (!p.on || !p.dim.equals(dim)) continue;
			double dx = p.x + 0.5 - cam[0], dy = p.y + 1.4 - cam[1], dz = p.z + 0.5 - cam[2], dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
			if (dist < 3) continue;
			v.set((float) (dx / dist), (float) (dy / dist), (float) (dz / dist)); inv.transform(v);
			if (v.z > -0.05f) continue; // hinter dir
			int x = Math.round(w / 2f + v.x / -v.z * k), y = Math.round(h / 2f - v.y / -v.z * k);
			if (x < -40 || x > w + 40 || y < -20 || y > h + 20) continue;
			boolean near = Math.abs(x - w / 2) < 60 && Math.abs(y - h / 2) < 40;
			int col = COL[p.col], a = near ? 0xFF : 0xC0;
			Sky.round(c, x - 5, y - 5, 10, 10, 5, 0x990B1226); Sky.round(c, x - 3, y - 3, 6, 6, 3, a << 24 | col);
			String m = dist >= 1000 ? String.format("%.1f km", dist / 1000) : Math.round(dist) + " m", t = near ? p.name + "  " + m : m;
			int tw = Ui.w(t) + 8;
			Sky.round(c, x - tw / 2, y + 7, tw, 12, 5, near ? 0xB00B1226 : 0x700B1226);
			Ui.ctr(c, t, x, y + 9, a << 24 | 0xFFFFFF);
		}
	}
}
