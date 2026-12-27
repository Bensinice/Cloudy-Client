package app.cloudy.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import app.cloudy.client.compat.GuiGraphics;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

/** Dein Pet lebt: es laeuft frei mit, hat eigene Gewohnheiten, lernt Tricks, bringt kleine Funde, zeigt den Weg und schlaeft neben dir. */
public final class PetLife {
	private PetLife() {}
	private static final Random R = new Random(); private static int tick, still; private static double lx, lz, dirX, dirZ = 1; private static long now() { return System.currentTimeMillis(); }

	// ---------- Einstellungen aus dem Launcher (cloudy.cfg, "petx") ----------
	/** Aussehen eines Pets: Farben für Fell, Bauch und Augen (-1 = Original), kleiner Hut und Halsband. */
	public record Look(int f, int b, int e, String hat, String collar) {}
	private static JsonObject px = new JsonObject(); private static long cfgT; private static String second;
	private static void cfg() { try { Path p = Path.of(System.getProperty("cloudy.cfg", "")); long m = Files.getLastModifiedTime(p).toMillis(); if (m == cfgT) return; cfgT = m; JsonObject o = JsonParser.parseString(Files.readString(p)).getAsJsonObject(); px = o.has("petx") && o.get("petx").isJsonObject() ? o.getAsJsonObject("petx") : new JsonObject(); second = Store.str(px, "pet2"); if (!second.matches("pet-[a-z]{2,20}") || !GLB.handles(second)) second = null; } catch (Exception ignored) {} }
	private static int hex(JsonObject o, String k) { try { return Integer.parseInt(Store.str(o, k).substring(1), 16); } catch (Exception e) { return -1; } }
	public static Look look(String pet) { JsonObject m = px.has("mix") && px.get("mix").isJsonObject() && px.getAsJsonObject("mix").has(pet) ? px.getAsJsonObject("mix").getAsJsonObject(pet) : new JsonObject(); return new Look(hex(m, "f"), hex(m, "b"), hex(m, "e"), px.has("hat") && px.get("hat").getAsBoolean() ? Cosmetics.hat : null, Store.str(px, "collar")); }

	// ---------- Ein Pet ----------
	private static final Set<String> NEW = Set.of("pet-fox", "pet-owl", "pet-penguin", "pet-whale", "pet-rabbit", "pet-bee", "pet-ghost"), GROUND = Set.of("pet-fox", "pet-penguin", "pet-rabbit", "pet-owdog");
	private static final class P {
		final String id; final int side; final boolean fly; double x, y, z, ox, oy, oz, vy; float yaw, oyaw, pitch, opitch, roll, oroll; String mode = ""; int t, wait = 200, trickT; String trick = "", emo = ""; long emoT = now(); double tx, ty, tz; int mob = -1; long lastT = now(); boolean there; double hop, ohop; int off, trickWait; boolean come;
		P(String id, int side) { this.id = id; this.side = side; fly = !GROUND.contains(id); }
		void emo(String e) { if (!emo.equals(e)) { emo = e; emoT = now(); } }
		void mode(String m, int ticks) { mode = m; t = ticks; }
	}
	private static P one, two; private static String dim = "";
	private static boolean free(String id) { return id != null && GLB.handles(id) && "float".equals(GLB.petMount(id)) && ModConfig.isOn("petroam") && (NEW.contains(id) || ModConfig.isOn("petroamall") || guide != null); }
	/** true = das erste Pet laeuft gerade frei herum und haengt nicht am Koerper. */
	public static boolean roams() { return one != null && one.there; }
	public static double[] pos() { return roams() ? new double[] {one.x, one.y + (one.fly ? 0.1 : 0.2), one.z} : null; }

	private static P keep(P p, String id, int side) { if (!free(id)) return null; return p != null && p.id.equals(id) ? p : new P(id, side); }
	public static void tick() {
		tick++; if (!V.inWorld()) { one = two = null; guide = null; return; } if (tick % 20 == 0) cfg(); if (V.dead()) return;
		double mx = V.x() - lx, mz = V.z() - lz, sp = Math.hypot(mx, mz); lx = V.x(); lz = V.z(); if (sp > 0.03) { still = 0; if (sp < 3) { dirX = dirX * 0.8 + mx / sp * 0.2; dirZ = dirZ * 0.8 + mz / sp * 0.2; } } else still++;
		if (!V.dim().equals(dim)) { dim = V.dim(); one = two = null; }
		one = keep(one, Cosmetics.pet, 1); two = keep(two, second != null && !second.equals(Cosmetics.pet) ? second : null, -1);
		if (one != null) step(one, sp); if (two != null) step(two, sp); book(sp); if (tick % 20 == 0) gifts(); guideTick();
	}
	private static double[] near(P p, String want, double r) { double best = r * r; double[] o = null; for (U.Mob m : U.mobs()) { if (!m.type().contains(want)) continue; double d = d2(m.x(), m.y(), m.z(), V.x(), V.y(), V.z()); if (d < best) { best = d; o = new double[] {m.x(), m.y(), m.z(), m.id()}; } } return o; }
	private static double d2(double a, double b, double c, double x, double y, double z) { return (a - x) * (a - x) + (b - y) * (b - y) + (c - z) * (c - z); }
	private static double[] flower() { int x = (int) Math.floor(V.x()), y = (int) Math.floor(V.y()), z = (int) Math.floor(V.z()); for (int i = 0; i < 160; i++) { int a = x + R.nextInt(15) - 7, b = y + R.nextInt(5) - 2, c = z + R.nextInt(15) - 7; String k = W.key(W.block(a, b, c)); if (k.matches(".*(dandelion|poppy|tulip|daisy|cornflower|allium|orchid|bluet|lily_of|sunflower|lilac|peony|rose|petals|wildflowers).*")) return new double[] {a + 0.5, b + 0.55, c + 0.5}; } return null; }
	private static boolean ice(P p) { return W.key(W.block((int) Math.floor(p.x), (int) Math.floor(p.y - 0.1), (int) Math.floor(p.z))).contains("ice"); }
	private static double[] friendPet() { for (W.Who w : W.players()) { if (w.me() || d2(w.x(), w.y(), w.z(), V.x(), V.y(), V.z()) > 100) continue; String[] eq = CosmeticNet.get(w.name()); if (eq != null && eq.length > 3 && eq[3] != null) return new double[] {w.x(), w.y() + 1, w.z()}; } return null; }

	private static void step(P p, double sp) {
		p.ox = p.x; p.oy = p.y; p.oz = p.z; p.oyaw = p.yaw; p.opitch = p.pitch; p.oroll = p.roll; p.ohop = p.hop; p.lastT = now();
		double a = Math.toRadians(V.yaw()), fx = -Math.sin(a), fz = Math.cos(a), sx = -fz * p.side, sz = fx * p.side; // vorne, Seite
		double far = Math.sqrt(d2(p.x, p.y, p.z, V.x(), V.y() + (p.fly ? 1 : 0), V.z()));
		if (!p.there || far > 16) { p.x = V.x() + sx * 1.3 + fx * 0.8; p.z = V.z() + sz * 1.3 + fz * 0.8; double f = W.floor(p.x, V.y() + 1.2, p.z); p.y = p.fly ? V.y() + 1 : Double.isNaN(f) ? V.y() : f; p.ox = p.x; p.oy = p.y; p.oz = p.z; p.there = true; p.mode(""  , 0); for (int i = 0; i < 6; i++) W.part("cloud", p.x, p.y + 0.3, p.z, 0, 0.02, 0); }
		if (p.t > 0 && --p.t == 0) p.mode("", 0); if (p.wait > 0) p.wait--; double ax = p.x - V.x(), az = p.z - V.z(), al = Math.max(0.01, Math.hypot(ax, az)); boolean seen = (ax * fx + az * fz) / al > 0.74; p.off = seen ? 0 : p.off + 1; if (p.off > 45 && still > 25) p.come = true; if (seen && al > 2.1 || still < 2) p.come = false; // nach kurzer Zeit kommt es wieder in dein Blickfeld
		boolean act = !p.trick.isEmpty() && al < 3.2 && seen; if (p.trickT > 0 && (act || --p.trickWait < 0)) { if (--p.trickT == 0) p.trick = ""; }
		boolean sleep = W.asleep() && ModConfig.isOn("petsleep"), night = U.time() % 24000 > 12800 && U.time() % 24000 < 23200;
		// Gewohnheiten, wenn du kurz stehst
		if (p.mode.isEmpty() && p.wait == 0 && guide == null && !sleep && p.trick.isEmpty()) {
			p.wait = 160 + R.nextInt(260); double[] q;
			if (ModConfig.isOn("petplay") && (q = two != null && one != null ? new double[] {(one.x + two.x) / 2, V.y() + 0.5, (one.z + two.z) / 2} : friendPet()) != null && still > 30 && R.nextBoolean()) { if (two != null && one != null) { one.mode("chase", 130); two.mode("chase", 130); two.wait = one.wait = 400; one.tx = two.tx = q[0]; one.ty = two.ty = q[1]; one.tz = two.tz = q[2]; } else { p.mode("chase", 130); p.tx = q[0]; p.ty = q[1]; p.tz = q[2]; } }
			else if (p.id.equals("pet-fox") && (q = near(p, "chicken", 10)) != null) { p.mode("sneak", 260); p.mob = (int) q[3]; }
			else if (p.id.equals("pet-bee") && (q = flower()) != null) { p.mode("flower", 180); p.tx = q[0]; p.ty = q[1]; p.tz = q[2]; }
			else if (p.id.equals("pet-whale") || p.id.equals("pet-owl") && night) p.mode("circle", 150);
		}
		if (p.mode.equals("nap") && (still == 0 || sleep)) p.mode("", 0); if (p.mode.isEmpty() && still > 700 && p.trick.isEmpty() && !p.id.equals("pet-owl")) p.mode("nap", 1 << 20);
		// Ziel
		double tx, ty, tz, speed = p.fly ? 0.16 : 0.2, stop = p.fly ? 0.12 : 0.5; float look = Float.NaN; boolean run = false;
		if (sleep) { tx = V.x() + sx * 0.95; ty = V.y(); tz = V.z() + sz * 0.95; }
		else if (guide != null && p == one) { double gx = guide.x + 0.5 - V.x(), gz = guide.z + 0.5 - V.z(), gd = Math.max(0.01, Math.hypot(gx, gz)), k = Math.min(4.2, gd); tx = V.x() + gx / gd * k; tz = V.z() + gz / gd * k; ty = V.y() + 1; speed = 0.34; run = true; if (Math.hypot(tx - p.x, tz - p.z) < 1) look = face(V.x() - p.x, V.z() - p.z); }
		else switch (p.mode) {
			case "sneak" -> { double[] m = W.mob(p.mob); if (m == null) { p.mode("", 0); tx = p.x; ty = p.y; tz = p.z; } else { tx = m[1]; ty = m[2] - 0.6; tz = m[3]; double d = Math.hypot(tx - p.x, tz - p.z); look = face(tx - p.x, tz - p.z); speed = 0.055; stop = 1.3; if (d < 1.5) { p.vy = 0.36; p.hop = 0.01; p.mode("happy", 50); W.part("note", p.x, p.y + 0.9, p.z, 0.4, 0, 0); } } }
			case "chase" -> { double w = (tick + (p == two ? 14 : 0)) * 0.21; tx = p.tx + Math.cos(w) * 1.7; tz = p.tz + Math.sin(w) * 1.7; ty = p.ty + 0.4 * Math.sin(w * 0.5); speed = 0.36; stop = 0.05; run = true; }
			case "flower" -> { double w = tick * 0.12; tx = p.tx + Math.cos(w) * 0.75; tz = p.tz + Math.sin(w) * 0.75; ty = p.ty + 0.25 + 0.15 * Math.sin(w * 2.3); stop = 0.02; }
			case "circle" -> { double w = tick * 0.055 * p.side; tx = V.x() + Math.cos(w) * 2.6; tz = V.z() + Math.sin(w) * 2.6; ty = V.y() + 2.1 + 0.4 * Math.sin(w * 1.7); stop = 0.02; speed = 0.2; }
			case "nap" -> { tx = p.x; tz = p.z; ty = p.fly ? V.y() + 0.35 : p.y; }
			default -> {
				if (p.id.equals("pet-rabbit") && sp > 0.03) { tx = V.x() + dirX * 3.6 + sx * 0.6; tz = V.z() + dirZ * 3.6 + sz * 0.6; ty = V.y(); speed = 0.36; }
				else if (p.fly) { double back = p.id.equals("pet-whale") ? 3.1 : 2.4; tx = V.x() + sx * 1.6 + fx * back; tz = V.z() + sz * 1.6 + fz * back; ty = V.y() + 1.05 + (p.id.equals("pet-whale") ? 0.5 : 0) + 0.08 * Math.sin(tick * 0.09); if (still > 20 && !p.come && Math.hypot(tx - p.x, tz - p.z) < 2.4) { tx = p.x; tz = p.z; } }
				else { double d = Math.hypot(V.x() - p.x, V.z() - p.z); if (d > 3.6 || sp > 0.08) { tx = V.x() + sx * 1.5 + fx * 1.7; tz = V.z() + sz * 1.5 + fz * 1.7; } else if (p.come) { tx = V.x() + sx * 1.35 + fx * 2.7; tz = V.z() + sz * 1.35 + fz * 2.7; } else { tx = p.x; tz = p.z; } ty = V.y(); }
				if (p.id.equals("pet-ghost") && ModConfig.isOn("pethabits") && stare(p)) { tx = p.x + (p.x - V.x()) * 0.4 + sx * 0.5; tz = p.z + (p.z - V.z()) * 0.4 + sz * 0.5; ty = p.y + 0.1; speed = 0.05; p.mode("shy", 40); }
			}
		}
		if (!p.trick.isEmpty() && !act) { tx = V.x() + fx * 2.3; tz = V.z() + fz * 2.3; speed = 0.34; look = Float.NaN; } if (act) { tx = p.x; tz = p.z; look = face(V.x() - p.x, V.z() - p.z); }
		double dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), v = 0; speed = Math.max(speed, sp * 1.12); boolean slide = false;
		if (!p.fly && p.id.equals("pet-penguin") && ice(p) && d > 0.4) { slide = true; speed *= 1.5; }
		if (d > stop) { v = Math.min(speed * (d < 1 ? Math.max(0.3, d) : 1), d); p.x += dx / d * v; p.z += dz / d * v; if (Float.isNaN(look)) look = face(dx, dz); } else if (Float.isNaN(look) && p.mode.isEmpty() && tick % 140 < 70) look = face(V.x() - p.x, V.z() - p.z);
		if (!Float.isNaN(look)) { float dy = wrap(look - p.yaw); p.yaw += dy * (run ? 0.35f : 0.22f); }
		if (p.fly) { p.y += (ty - p.y) * 0.14; double f = W.floor(p.x, p.y + 0.9, p.z); if (!Double.isNaN(f) && p.y < f + (p.mode.equals("nap") || sleep ? 0.02 : 0.15)) p.y = f + (p.mode.equals("nap") || sleep ? 0.02 : 0.15); }
		else { double f = W.floor(p.x, Math.max(p.y, V.y() - 1) + 1.4, p.z); if (Double.isNaN(f)) f = V.y(); int bx = (int) Math.floor(p.x), bz = (int) Math.floor(p.z), by = (int) Math.floor(f + 0.1); int up = 0; while (up < 12 && N.water(bx, by, bz)) { by++; up++; } if (up > 0) f = by - 0.42;
			p.vy -= 0.05; p.y += p.vy; if (p.y <= f) { if (f - p.y > 0.55 && f - p.y < 1.4) { p.vy = 0; p.y += 0.3; } else { p.y = f; p.vy = 0; } } }
		boolean rab = p.id.equals("pet-rabbit") || p.id.equals("pet-owdog"); p.hop = !p.fly && rab && v > 0.03 && !slide ? Math.abs(Math.sin(tick * 0.62)) * 0.3 : p.hop * 0.6;
		// Haltung
		float pitch = 0, roll = 0; if (p.mode.equals("flower") && p.t % 90 < 18 && p.t > 20) pitch = (90 - p.t % 90 - 72) / 18f * 6.2832f; if (act && p.trick.equals("roll")) roll = (30 - p.trickT) / 30f * 6.2832f * (p.trickT > 0 ? 1 : 0);
		boolean music = v < 0.02 && p.trick.isEmpty() && !p.mode.equals("nap") && !sleep && ModConfig.isOn("petmusic") && (Lyrics.nowPlaying() || Sounds.lately()); if (music) { pitch += 0.09f * (float) Math.abs(Math.sin(tick * 0.29)); roll += 0.07f * (float) Math.sin(tick * 0.145); if (tick % 50 == 0) W.part("note", p.x, p.y + 0.8, p.z, R.nextDouble(), 0, 0); }
		if (pitch == 0 && Math.abs(p.pitch) > 3) { p.pitch = p.opitch = 0; } if (roll == 0 && Math.abs(p.roll) > 3) p.roll = p.oroll = 0; p.pitch = pitch; p.roll = roll;
		p.emo(sleep || p.mode.equals("nap") ? "_sleep" : act && !p.trick.equals("roll") ? p.trick : p == one && PetEmote.id(null) != null ? PetEmote.id(null) : p.mode.equals("sneak") ? "_sneak" : p.mode.equals("shy") ? "_shy" : slide ? "_slide" : v > 0.035 ? "_walk" : p.id.equals("pet-owl") && !night && ModConfig.isOn("pethabits") ? "_tired" : "");
	}
	private static boolean stare(P p) { double[] l = V.camPos(); double dx = p.x - l[0], dz = p.z - l[2]; if (dx * dx + dz * dz > 30) return false; return Math.abs(wrap((float) (Math.toRadians(V.yaw()) + Math.atan2(dx, dz)))) < 0.16; }
	/** Blickrichtung im Modell: 0 = +Z. */
	private static float face(double dx, double dz) { return (float) Math.atan2(dx, dz); }
	private static float wrap(float a) { while (a > Math.PI) a -= 6.2831855f; while (a < -Math.PI) a += 6.2831855f; return a; }

	public static void world(Object ctx) { if (V.dead()) return; draw(ctx, one); draw(ctx, two); }
	private static void draw(Object ctx, P p) {
		if (p == null || !p.there) return; double k = Math.max(0, Math.min(1, (now() - p.lastT) / 50.0)), x = p.ox + (p.x - p.ox) * k, y = p.oy + (p.y - p.oy) * k + p.ohop + (p.hop - p.ohop) * k, z = p.oz + (p.z - p.oz) * k; float yaw = p.oyaw + wrap(p.yaw - p.oyaw) * (float) k;
		double[] c = V.camPos(); if (d2(x, y + 0.3, z, c[0], c[1], c[2]) < 0.35) return; // direkt vor der Kamera: kurz ausblenden
		int[] col = p == one ? Cosmetics.dye(p.id) : null; Look l = look(p.id); if (l.f() == -1 && l.e() == -1 && col != null) l = new Look(col[0], l.b(), col[1], l.hat(), l.collar());
		W.pet(ctx, p.id, x, y, z, yaw, p.opitch + (p.pitch - p.opitch) * (float) k, p.oroll + (p.roll - p.oroll) * (float) k, 1.15f, p.emo, p.emoT, l);
	}

	// ---------- 507 Den Weg zeigen ----------
	private static Waypoints.P guide; private static void guideTick() { if (guide == null) return; if (!guide.dim.contains(V.dim())) { guide = null; return; } if (Math.hypot(guide.x - V.x(), guide.z - V.z()) < 5) { guide = null; say("We are there!"); if (one != null) for (int i = 0; i < 5; i++) W.part("heart", one.x + R.nextDouble() - 0.5, one.y + 0.7, one.z + R.nextDouble() - 0.5, 0, 0.03, 0); } }
	private static String name() { String n = ModConfig.str("petname"); return n.isBlank() ? Lang.t("Your pet") : n; }
	private static String card; private static String cardItem; private static long cardT; private static void say(String s) { card = Lang.t(s); cardItem = null; cardT = now() + 4500; }

	// ---------- 501 Tricks ----------
	private static final String[][] TRICKS = {{"beg", "Sit up"}, {"roll", "Roll over"}, {"paw", "Give paw"}};
	private static JsonObject tricks() { return Store.obj(Store.obj(Store.any(), "tricks"), Cosmetics.pet == null ? "-" : Cosmetics.pet); }
	private static void trick(String id) { if (one == null) return; JsonObject o = tricks(); int n = Store.num(o, id, 0); boolean ok = R.nextInt(100) < 40 + n * 6; o.addProperty(id, Math.min(10, n + 1)); Store.touch(); one.mode("", 0); one.wait = 200; one.trickWait = 60; V.open(null); if (ok) { one.trick = id; one.trickT = id.equals("roll") ? 30 : 48; say(n + 1 >= 10 ? "Perfect! I can do that in my sleep." : "Done! Did you see that?"); } else { one.trick = R.nextBoolean() ? "beg" : "paw"; if (one.trick.equals(id)) one.trick = "roll"; one.trickT = 30; say("Oops, wrong trick. Practise once more!"); } }

	// ---------- 502 Geschenke, 503 Tagebuch ----------
	private static JsonObject bk; private static long nextGift, saveT; private static double dist; private static final String[] GIFTS = {"poppy", "dandelion", "cornflower", "oxeye_daisy", "blue_orchid", "azure_bluet", "pebble", "feather", "stick", "sweet_berries", "flint", "nautilus_shell", "amethyst_shard", "lily_of_the_valley"};
	private static JsonObject bookOf() { if (bk == null) bk = Store.read("cloudy-pet.json"); return Store.obj(bk, Cosmetics.pet == null ? "-" : Cosmetics.pet); }
	private static void book(double sp) {
		if (Cosmetics.pet == null || !ModConfig.isOn("petbook")) return; if (sp < 3) dist += sp; if (tick % 200 != 0) return; JsonObject o = bookOf(); if (!o.has("first")) o.addProperty("first", now()); o.addProperty("name", ModConfig.str("petname")); o.addProperty("dist", (o.has("dist") ? o.get("dist").getAsDouble() : 0) + dist); dist = 0; o.addProperty("sec", Store.num(o, "sec", 0) + 10);
		JsonObject p = Store.obj(o, "places"); String b = W.biome(); if (!b.isEmpty()) { boolean neu = !p.has(b); p.addProperty(b, Store.num(p, b, 0) + 10); if (neu) { JsonArray t = Store.arr(o, "trips"); JsonObject e = new JsonObject(); e.addProperty("b", b); e.addProperty("t", now()); t.add(e); while (t.size() > 60) t.remove(0); } } if (now() - saveT > 60000) { saveT = now(); Store.write("cloudy-pet.json", bk); }
	}
	private static void gifts() { if (one == null || !ModConfig.isOn("petgift")) return; if (nextGift == 0) nextGift = now() + (6 + R.nextInt(8)) * 60000L; if (now() < nextGift || guide != null || !V.noScreen()) return; nextGift = now() + (14 + R.nextInt(14)) * 60000L; gift(); }
	private static void gift() { String g = GIFTS[R.nextInt(GIFTS.length)], id = "minecraft:" + (g.equals("pebble") ? "cobblestone_slab" : g); JsonObject o = Store.obj(bookOf(), "gifts"); o.addProperty(g, Store.num(o, g, 0) + 1); Store.write("cloudy-pet.json", bk); card = Lang.t("Look what I found:") + " " + giftName(g); cardItem = id; cardT = now() + 6500; one.mode("happy", 60); W.sound("minecraft:entity.item.pickup", 0.35f, 1.3f); for (int i = 0; i < 4; i++) W.part("heart", one.x + R.nextDouble() - 0.5, one.y + 0.7, one.z + R.nextDouble() - 0.5, 0, 0.02, 0); }
	private static String giftName(String g) { return g.equals("pebble") ? Lang.t("Pebble") : W.stack("minecraft:" + g).getHoverName().getString(); }

	public static void hud(GuiGraphics c, int w, int h) {
		if (now() > cardT || card == null) return; float a = Math.min(1f, (cardT - now()) / 300f); String n = name(); int ic = cardItem == null ? 0 : 24, bw = Math.max(Ui.w(card), Ui.w(n)) + 22 + ic, x = w / 2 - bw / 2, y = h / 2 + 26; Sky.round(c, x, y, bw, 32, 10, Sky.alpha(0x0B1836, 0.88f * a)); int al = Math.max(8, (int) (a * 255)) << 24; if (ic > 0) W.draw(c, W.stack(cardItem), x + 9, y + 8, false); Ui.txt(c, n, x + 11 + ic, y + 6, al | 0x8CCBFF); Ui.txt(c, card, x + 11 + ic, y + 18, al | 0xFFFFFF);
	}

	private static String km(double m) { return m >= 1000 ? String.format(Locale.ROOT, "%.1f km", m / 1000) : (int) m + " m"; }
	private static String biome(String b) { String k = "biome.minecraft." + b, t = N.text(k); return t.equals(k) ? b.replace('_', ' ') : t; }
	public static void init() {
		Helper.add("Your pet", "lead", "Tricks", "Sit up, roll over and give paw", up -> new Panel("Tricks", up, (p, l) -> { if (one == null) { l.add(Panel.row("Put on a pet first (K).", "It has to be able to walk freely.")); return; } for (String[] t : TRICKS) { int n = Store.num(tricks(), t[0], 0); l.add(Panel.row(W.stack("minecraft:bone"), t[1], n >= 10 ? "Learned perfectly" : Lang.t("Practised") + ": " + n + " / 10").bar(n / 10f).btn("Practise", () -> trick(t[0]))); } }));
		Helper.add("Your pet", "compass", "Pet shows the way", "It runs ahead to a waypoint", up -> new Panel("Pet shows the way", up, (p, l) -> { if (guide != null) l.add(Panel.row(W.stack("minecraft:compass"), guide.name, "Your pet is leading you there.").btn("Stop", () -> guide = null)); if (Cosmetics.pet == null) { l.add(Panel.row("Put on a pet first (K).", "")); return; } int n = 0; for (Waypoints.P q : Waypoints.list()) if (q.dim.contains(V.dim())) { n++; l.add(Panel.row(q.name, km(Math.hypot(q.x - V.x(), q.z - V.z()))).col(q.col).btn("Lead me", () -> { guide = q; V.open(null); say("Follow me!"); })); } if (n == 0) l.add(Panel.row("No waypoints here yet.", "Create one first, then your pet can lead you.")); }));
		Helper.add("Your pet", "writable_book", "Pet diary", "First day, favourite place and gifts", up -> new Panel("Pet diary", up, (p, l) -> { if (Cosmetics.pet == null) { l.add(Panel.row("Put on a pet first (K).", "")); return; } JsonObject o = bookOf(); long f = o.has("first") ? o.get("first").getAsLong() : now(); l.add(Panel.row(W.stack("minecraft:cake"), "First day together", new java.text.SimpleDateFormat("dd.MM.yyyy").format(new Date(f)))); l.add(Panel.row(W.stack("minecraft:leather_boots"), "Travelled together", km((o.has("dist") ? o.get("dist").getAsDouble() : 0) + dist)));
			String best = null; int bs = 0; for (var e : Store.obj(o, "places").entrySet()) if (e.getValue().getAsInt() > bs) { bs = e.getValue().getAsInt(); best = e.getKey(); } if (best != null) l.add(Panel.row(W.stack("minecraft:filled_map"), "Favourite place", biome(best))); JsonObject g = Store.obj(o, "gifts"); l.add(Panel.head("Gifts from your pet")); if (g.size() == 0) l.add(Panel.row("Nothing yet.", "Your pet brings you something now and then.")); for (var e : g.entrySet()) l.add(Panel.row(W.stack("minecraft:" + (e.getKey().equals("pebble") ? "cobblestone_slab" : e.getKey())), giftName(e.getKey()), e.getValue().getAsInt() + "x")); }));
	}
}
