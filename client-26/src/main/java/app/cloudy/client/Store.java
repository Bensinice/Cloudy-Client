package app.cloudy.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import net.fabricmc.loader.api.FabricLoader;

import java.nio.file.Files;
import java.nio.file.Path;

/** Kleiner Merkzettel der Helfer: config/cloudy-helfer.json, je Welt ein Bereich. */
public final class Store {
	private Store() {}
	private static JsonObject all; private static boolean dirty;
	public static Path dir() { return FabricLoader.getInstance().getConfigDir(); }
	public static JsonObject read(String file) { try { return JsonParser.parseString(Files.readString(dir().resolve(file))).getAsJsonObject(); } catch (Exception e) { return new JsonObject(); } }
	public static void write(String file, JsonElement o) { try { Path f = dir().resolve(file), t = dir().resolve(file + ".neu"); Files.writeString(t, o.toString()); Files.move(t, f, java.nio.file.StandardCopyOption.REPLACE_EXISTING); } catch (Exception e) { CloudyClient.LOG.warn("Cloudy: " + file + " nicht gespeichert", e); } }
	private static JsonObject root() { if (all == null) all = read("cloudy-helfer.json"); return all; }
	/** Bereich dieser Welt. */
	public static JsonObject world() { return obj(root(), V.world()); }
	/** Bereich fuer alle Welten. */
	public static JsonObject any() { return obj(root(), "*"); }
	public static JsonObject obj(JsonObject o, String k) { if (!o.has(k) || !o.get(k).isJsonObject()) o.add(k, new JsonObject()); return o.getAsJsonObject(k); }
	public static JsonArray arr(JsonObject o, String k) { if (!o.has(k) || !o.get(k).isJsonArray()) o.add(k, new JsonArray()); return o.getAsJsonArray(k); }
	public static int num(JsonObject o, String k, int d) { try { return o.has(k) ? o.get(k).getAsInt() : d; } catch (Exception e) { return d; } }
	public static String str(JsonObject o, String k) { try { return o.has(k) ? o.get(k).getAsString() : ""; } catch (Exception e) { return ""; } }
	public static void touch() { dirty = true; }
	public static void flush() { if (dirty) { dirty = false; write("cloudy-helfer.json", root()); } }
}
