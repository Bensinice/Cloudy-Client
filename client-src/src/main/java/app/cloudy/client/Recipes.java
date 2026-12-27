package app.cloudy.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import net.fabricmc.loader.api.FabricLoader;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

/** Alle Rezepte aus Minecraft selbst (liegen im Spiel), geht deshalb auch auf Servern. */
public final class Recipes {
	private Recipes() {}
	/** kind: "Crafting table", "Furnace" ...; grid: 9 Felder mit moeglichen Items; w = Breite. */
	public record R(String kind, String out, int n, List<List<String>> grid) {}
	private static Map<String, List<R>> all; private static volatile boolean busy;
	public static boolean ready() { return all != null; }
	public static void load() { if (all != null || busy) return; busy = true; Thread t = new Thread(() -> { try { read(); } catch (Throwable e) { CloudyClient.LOG.warn("Rezepte", e); all = new HashMap<>(); } busy = false; }, "Cloudy-Rezepte"); t.setDaemon(true); t.start(); }
	public static List<R> of(String item) { return all == null ? List.of() : all.getOrDefault(item, List.of()); }
	public static boolean has(String item) { return all != null && all.containsKey(item); }
	private static void read() throws Exception {
		Map<String, List<R>> m = new HashMap<>(); Path d = FabricLoader.getInstance().getModContainer("minecraft").orElseThrow().findPath("data/minecraft/recipe").orElseThrow();
		try (var s = Files.walk(d)) { for (Path p : (Iterable<Path>) s.filter(q -> q.toString().endsWith(".json"))::iterator) try { R r = one(JsonParser.parseString(Files.readString(p)).getAsJsonObject()); if (r != null) m.computeIfAbsent(r.out(), k -> new ArrayList<>()).add(r); } catch (Exception ignored) {} } all = m;
	}
	private static List<String> ing(JsonElement e) { List<String> l = new ArrayList<>(); if (e == null) return l; if (e.isJsonArray()) { for (JsonElement x : e.getAsJsonArray()) l.addAll(ing(x)); return l; } String s = e.isJsonObject() ? e.getAsJsonObject().has("tag") ? "#" + e.getAsJsonObject().get("tag").getAsString() : e.getAsJsonObject().get("item").getAsString() : e.getAsString(); l.add(s); return l; }
	private static R one(JsonObject o) {
		String t = o.get("type").getAsString().replace("minecraft:", ""); JsonElement re = o.get("result"); if (re == null) return null; String out = re.isJsonPrimitive() ? re.getAsString() : re.getAsJsonObject().get("id").getAsString(); int n = re.isJsonObject() && re.getAsJsonObject().has("count") ? re.getAsJsonObject().get("count").getAsInt() : 1; if (!out.contains(":")) out = "minecraft:" + out;
		List<List<String>> g = new ArrayList<>(); for (int i = 0; i < 9; i++) g.add(List.of());
		switch (t) {
			case "crafting_shaped" -> { JsonArray p = o.getAsJsonArray("pattern"); JsonObject k = o.getAsJsonObject("key"); for (int y = 0; y < p.size(); y++) { String r = p.get(y).getAsString(); for (int x = 0; x < r.length(); x++) if (r.charAt(x) != ' ') g.set(y * 3 + x, ing(k.get(String.valueOf(r.charAt(x))))); } return new R("Crafting table", out, n, g); }
			case "crafting_shapeless", "crafting_transmute" -> { if (o.has("ingredients")) { JsonArray a = o.getAsJsonArray("ingredients"); for (int i = 0; i < a.size() && i < 9; i++) g.set(i, ing(a.get(i))); } else { g.set(0, ing(o.get("input"))); g.set(1, ing(o.get("material"))); } return new R("Crafting table (any order)", out, n, g); }
			case "smelting", "blasting", "smoking", "campfire_cooking", "stonecutting" -> { g.set(4, ing(o.get("ingredient"))); return new R(switch (t) { case "smelting" -> "Furnace"; case "blasting" -> "Blast furnace"; case "smoking" -> "Smoker"; case "stonecutting" -> "Stonecutter"; default -> "Campfire"; }, out, n, g); }
			case "smithing_transform" -> { g.set(3, ing(o.get("template"))); g.set(4, ing(o.get("base"))); g.set(5, ing(o.get("addition"))); return new R("Smithing table", out, n, g); }
			default -> { return null; }
		}
	}
	private static final Map<String, List<String>> TAGS = new HashMap<>();
	/** Welches Item gerade gezeigt wird (bei mehreren Moeglichkeiten wechselt es jede Sekunde). */
	public static String pick(List<String> l) { if (l.isEmpty()) return null; List<String> r = new ArrayList<>(); for (String s : l) if (s.startsWith("#")) r.addAll(TAGS.computeIfAbsent(s, k -> W.tag(k.substring(1)))); else r.add(s); return r.isEmpty() ? null : r.get((int) (System.currentTimeMillis() / 1000 % r.size())); }
}
