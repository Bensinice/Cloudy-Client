package app.cloudy.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.TreeMap;

/** Handy als zweiter Bildschirm (633): schreibt einmal pro Sekunde Ort, Leben und Rucksack in eine Datei. Nur solange die Handy-Seite offen ist. */
public final class Phone {
	private Phone() {}
	public static void tick() {
		String f = System.getProperty("cloudy.trip", ""); if (f.isEmpty() || !ModConfig.isOn("phone")) return; Path dir = Path.of(f).getParent();
		try {
			if (System.currentTimeMillis() - Files.getLastModifiedTime(dir.resolve("handy-an")).toMillis() > 20000) return;
			double[] p = W.spot(); JsonObject o = new JsonObject(); o.addProperty("t", System.currentTimeMillis()); o.addProperty("x", (int) Math.floor(p[0])); o.addProperty("y", (int) Math.floor(p[1])); o.addProperty("z", (int) Math.floor(p[2])); o.addProperty("yaw", Math.round(p[3])); o.addProperty("dim", (int) p[4]); o.addProperty("hp", Math.round(W.hp())); o.addProperty("food", W.food()); o.addProperty("biome", W.biome());
			Map<String, Integer> m = new TreeMap<>(); for (int i = 0; i < 36; i++) { var s = W.slot(i); if (!s.isEmpty()) m.merge(W.id(s).replace("minecraft:", ""), s.getCount(), Integer::sum); } JsonArray a = new JsonArray(); m.entrySet().stream().sorted((x, y) -> y.getValue() - x.getValue()).forEach(q -> { JsonArray b = new JsonArray(); b.add(q.getKey()); b.add(q.getValue()); a.add(b); }); o.add("inv", a);
			Path t = dir.resolve("handy.json.neu"); Files.writeString(t, o.toString()); Files.move(t, dir.resolve("handy.json"), java.nio.file.StandardCopyOption.REPLACE_EXISTING);
		} catch (Exception ignored) {}
	}
}
