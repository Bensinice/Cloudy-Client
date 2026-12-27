package app.cloudy.client;

import net.minecraft.client.util.math.MatrixStack;
import org.joml.Quaternionf;

/** Kleine eigene Bewegungen je Haustier (Mod "petmoods"): der Drache fliegt Bogen, die Katze streckt sich, der Teufel huepft frech ... Danach ist es wieder ruhig. */
public final class PetMood {
	private PetMood() {}
	private static float bump(float t, float a, float b) { if (t < a || t > b) return 0f; float x = (t - a) / (b - a); return (float) Math.sin(x * Math.PI); } // weich rein und raus
	private static float ease(float t, float a, float b) { float x = Math.max(0f, Math.min(1f, (t - a) / (b - a))); return x * x * (3f - 2f * x); }

	/** Modellraum: y zeigt nach unten. arm = sitzt auf Arm oder Schulter (kleinere Bewegungen). */
	public static void apply(MatrixStack m, String pet, boolean arm, int seed) {
		if (!ModConfig.isOn("petmoods")) return;
		long now = System.currentTimeMillis() + (seed & 0xFFF) * 7L; float px = arm ? 0f : GLB.PET_X;
		switch (pet) {
			case "pet-dragon" -> { // alle 11 s eine Runde mit Schraube
				float t = now % 11000 / 1000f, a = ease(t, 6f, 9f) * (float) Math.PI * 2, k = bump(t, 6f, 9f);
				m.translate(Math.sin(a) * 0.25f * k, -0.28f * k, (1 - Math.cos(a)) * 0.18f * k); spin(m, px, 0f, 0f, k * 0.5f); spin(m, px, a, 0f, 0f);
			}
			case "pet-cat" -> { // strecken: vorne runter, hinten hoch, dann kurz schuetteln
				float t = now % 9000 / 1000f, k = bump(t, 4f, 6f), s = bump(t, 6.2f, 7f);
				m.translate(0f, 0.03f * k, 0f); spin(m, px, 0f, 0.28f * k, 0f); spin(m, px, (float) Math.sin(now / 45.0) * 0.16f * s, 0f, 0f);
			}
			case "pet-devil" -> { // zwei freche Hopser mit Drehung
				float t = now % 8000 / 1000f, h = bump(t, 4f, 4.6f) + bump(t, 4.7f, 5.3f);
				m.translate(0f, -0.2f * h, 0f); spin(m, px, ease(t, 4.7f, 5.3f) * (float) Math.PI * 2, 0f, 0f); spin(m, px, 0f, 0f, 0.14f * (float) Math.sin(now / 700.0));
			}
			case "pet-chameleon" -> { // wiegt sich langsam vor und zurueck, wie ein Blatt im Wind
				float s = (float) Math.sin(now / 900.0), k = 0.5f + 0.5f * (float) Math.sin(now / 4300.0);
				m.translate(0f, 0f, 0.03f * s * k); spin(m, px, 0f, 0.09f * s * k, 0.05f * s * k);
			}
			case "pet-minime" -> { // Freudensprung und Salto
				float t = now % 12000 / 1000f, k = bump(t, 7f, 8f);
				m.translate(0f, -0.4f * k, 0f); m.translate(px, -0.3f, 0f); m.multiply(new Quaternionf().rotationX(-ease(t, 7f, 8f) * (float) Math.PI * 2)); m.translate(-px, 0.3f, 0f);
			}
			default -> { float t = now % 10000 / 1000f; m.translate(0f, -0.08f * (bump(t, 5f, 5.4f) + bump(t, 5.5f, 5.9f)), 0f); } // Hund und alle anderen: zwei kleine Huepfer
		}
	}
	private static void spin(MatrixStack m, float px, float yaw, float pitch, float roll) {
		if (yaw == 0f && pitch == 0f && roll == 0f) return;
		m.translate(px, 0f, 0f); m.multiply(new Quaternionf().rotationYXZ(yaw, pitch, roll)); m.translate(-px, 0f, 0f);
	}
}
