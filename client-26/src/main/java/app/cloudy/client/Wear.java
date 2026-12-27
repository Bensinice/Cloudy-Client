package app.cloudy.client;

import net.minecraft.client.model.geom.ModelPart;
import com.mojang.blaze3d.vertex.VertexConsumer;
import app.cloudy.client.compat.MultiBufferSource;
import com.mojang.blaze3d.vertex.PoseStack;
import org.joml.Quaternionf;

/** Rucksaecke, Brillen und Masken aus kleinen farbigen Kaesten im Minecraft-Stil. Einheit: Skin-Pixel, y zeigt nach unten, +z ist hinten. */
public final class Wear {
	private Wear() {}
	public static final String[] BACK = {"Backpack", "Quiver", "Guitar"}, FACE = {"Sunglasses", "Diving mask", "Fox mask"};
	// x, y, z, Breite, Hoehe, Tiefe, Farbe
	private static final float[][] PACK = {{-3.6f, 1.2f, 2.1f, 7.2f, 8.6f, 3f, 0x3F6FA8}, {-3.8f, 0.7f, 1.95f, 7.6f, 2.9f, 3.5f, 0x2C5486}, {-3.8f, 3.6f, 4.9f, 7.6f, .5f, .55f, 0x234572}, {-2.6f, 5.4f, 5.1f, 5.2f, 3.6f, 1.2f, 0x5587C2}, {-2.6f, 5.2f, 5.2f, 5.2f, .9f, 1.25f, 0x3F6FA8}, {-.5f, 5.8f, 6.35f, 1, .7f, .25f, 0xE8C88A}, {-2.3f, 2.4f, 5.4f, .7f, 1.6f, .25f, 0xE8C88A}, {1.6f, 2.4f, 5.4f, .7f, 1.6f, .25f, 0xE8C88A}, {-3.4f, -1.2f, 2.5f, 6.8f, 2, 2, 0xC96F5A}, {-2.2f, -1.3f, 2.4f, .7f, 2.2f, 2.2f, 0x5C3A2A}, {1.5f, -1.3f, 2.4f, .7f, 2.2f, 2.2f, 0x5C3A2A}, {-4.5f, 5.6f, 2.8f, 1, 3.4f, 1.7f, 0x9FD8E8}, {-4.45f, 5, 3.05f, .9f, .7f, 1.2f, 0xF1F5FA}, {-3.4f, -.15f, -2.35f, 1.3f, 7.4f, .3f, 0x2C5486}, {2.1f, -.15f, -2.35f, 1.3f, 7.4f, .3f, 0x2C5486}, {-3.4f, -.35f, -2.35f, 1.3f, .35f, 4.7f, 0x2C5486}, {2.1f, -.35f, -2.35f, 1.3f, .35f, 4.7f, 0x2C5486}, {-3.45f, 4.6f, -2.5f, 1.4f, .8f, .2f, 0xE8C88A}, {2.05f, 4.6f, -2.5f, 1.4f, .8f, .2f, 0xE8C88A}},
		QUIVER = {{-1.7f, -4.5f, 0, 3.4f, 10, 2.8f, 0x7A4A2C}, {-1.95f, -4.8f, -.25f, 3.9f, 1.1f, 3.3f, 0xA56B3F}, {-1.95f, 4.6f, -.25f, 3.9f, 1.2f, 3.3f, 0x5A3520}, {-1.75f, -.6f, -.1f, 3.5f, .8f, 3, 0xE0B878}, {-1.2f, -8, .4f, .4f, 3.6f, .4f, 0xD9C7A3}, {.1f, -8.6f, 1.5f, .4f, 4.2f, .4f, 0xD9C7A3}, {1, -7.7f, .7f, .4f, 3.3f, .4f, 0xD9C7A3}, {-1.5f, -8.6f, .45f, 1, 1.9f, .3f, 0xF4F7FB}, {-.2f, -9.2f, 1.55f, 1, 1.9f, .3f, 0xE96A6A}, {.7f, -8.3f, .75f, 1, 1.9f, .3f, 0xF4F7FB}},
		GUITAR = {{-3.2f, 1.2f, 0, 6.4f, 5.2f, 1.7f, 0xC98242}, {-2.6f, -2.2f, 0, 5.2f, 3.9f, 1.7f, 0xC98242}, {-3.45f, 1.5f, .3f, 6.9f, 4.6f, 1.1f, 0x7C4622}, {-2.85f, -1.9f, .3f, 5.7f, 3.4f, 1.1f, 0x7C4622}, {-1.1f, .1f, 1.65f, 2.2f, 2.2f, .15f, 0x3A2010}, {-1.5f, 4.2f, 1.65f, 3, .8f, .35f, 0x3A2010}, {-.7f, -10.2f, .6f, 1.4f, 9.4f, .8f, 0x6B4024}, {-.55f, -9.8f, 1.35f, 1.1f, 9.6f, .2f, 0x2A1A12}, {-1, -12.4f, .5f, 2, 2.5f, .9f, 0x8C5630}, {-1.6f, -12, .75f, .6f, .5f, .4f, 0xF0F0F0}, {-1.6f, -11, .75f, .6f, .5f, .4f, 0xF0F0F0}, {1, -12, .75f, .6f, .5f, .4f, 0xF0F0F0}, {1, -11, .75f, .6f, .5f, .4f, 0xF0F0F0}, {-.35f, -10, 1.56f, .14f, 14.4f, .1f, 0xF4F4F4}, {-.03f, -10, 1.56f, .14f, 14.4f, .1f, 0xF4F4F4}, {.27f, -10, 1.56f, .14f, 14.4f, .1f, 0xF4F4F4}},
		SUN = {{-3.8f, -4.9f, -4.75f, 3.3f, 2.1f, .5f, 0x14171F}, {.5f, -4.9f, -4.75f, 3.3f, 2.1f, .5f, 0x14171F}, {-3.5f, -4.6f, -4.85f, 1, .5f, .15f, 0x6E83A8}, {.8f, -4.6f, -4.85f, 1, .5f, .15f, 0x6E83A8}, {-.6f, -4.7f, -4.7f, 1.2f, .6f, .4f, 0x2A2F3C}, {-4.4f, -4.8f, -4.6f, .4f, .7f, 5.6f, 0x2A2F3C}, {4, -4.8f, -4.6f, .4f, .7f, 5.6f, 0x2A2F3C}, {-4.4f, -4.9f, -4.7f, .7f, .8f, .4f, 0x2A2F3C}, {3.7f, -4.9f, -4.7f, .7f, .8f, .4f, 0x2A2F3C}},
		DIVE = {{-3.9f, -5.7f, -4.9f, 7.8f, .8f, .9f, 0xF2B63C}, {-3.9f, -2.9f, -4.9f, 7.8f, .8f, .9f, 0xF2B63C}, {-3.9f, -5.7f, -4.9f, .8f, 3.6f, .9f, 0xF2B63C}, {3.1f, -5.7f, -4.9f, .8f, 3.6f, .9f, 0xF2B63C}, {-3.2f, -5, -4.55f, 6.4f, 2.2f, .4f, 0x7FCBE8}, {-2.7f, -4.7f, -4.65f, 1.6f, .5f, .15f, 0xDDF5FF}, {-.6f, -3.3f, -5.1f, 1.2f, 1.2f, .6f, 0xD99B24}, {-4.35f, -4.5f, -4.4f, .35f, 1.1f, 8.8f, 0x222B3A}, {4, -4.5f, -4.4f, .35f, 1.1f, 8.8f, 0x222B3A}, {-4.35f, -4.5f, 4.05f, 8.7f, 1.1f, .35f, 0x222B3A}, {4.4f, -9.6f, -2, 1, 8.8f, 1, 0xE9553F}, {4.4f, -10.6f, -2, 1, 1, 1, 0xF4F7FB}, {1.2f, -1.7f, -4.9f, 4.2f, .9f, .9f, 0xE9553F}, {4.4f, -1.7f, -4.9f, 1, .9f, 3.9f, 0xE9553F}},
		FOX = {{-4.3f, -7.2f, -4.7f, 8.6f, 4.4f, .6f, 0xE8803A}, {-3.6f, -2.8f, -4.7f, 7.2f, 1.7f, .6f, 0xFFF4E8}, {-4.3f, -4, -4.8f, 2.6f, 1.5f, .5f, 0xFFF4E8}, {1.7f, -4, -4.8f, 2.6f, 1.5f, .5f, 0xFFF4E8}, {-1.4f, -3.9f, -6.4f, 2.8f, 2, 1.8f, 0xFFF4E8}, {-1.4f, -4.3f, -6.3f, 2.8f, .6f, 1.7f, 0xE8803A}, {-.6f, -4.3f, -6.75f, 1.2f, .9f, .5f, 0x1C1A20}, {-3, -5.4f, -4.85f, 1.6f, .8f, .2f, 0x1C1A20}, {1.4f, -5.4f, -4.85f, 1.6f, .8f, .2f, 0x1C1A20}, {-4.3f, -10, -4.6f, 2.6f, 2.9f, .9f, 0xE8803A}, {1.7f, -10, -4.6f, 2.6f, 2.9f, .9f, 0xE8803A}, {-3.6f, -9.1f, -4.75f, 1.2f, 1.9f, .3f, 0x3A2622}, {2.4f, -9.1f, -4.75f, 1.2f, 1.9f, .3f, 0x3A2622}, {-.45f, -7.2f, -4.8f, .9f, 1.6f, .2f, 0xF6A968}, {-4.35f, -5, -4.4f, .3f, .7f, 8.7f, 0x7A2E2E}, {4.05f, -5, -4.4f, .3f, .7f, 8.7f, 0x7A2E2E}, {-4.35f, -5, 4.05f, 8.7f, .7f, .3f, 0x7A2E2E}};

	public static boolean any() { return ModConfig.isOn("backpack") || ModConfig.isOn("facewear"); }
	public static void draw(PoseStack m, MultiBufferSource p, int light, int ov, ModelPart head, ModelPart body) {
		VertexConsumer v = W.solid(p);
		if (ModConfig.isOn("backpack")) { int k = ModConfig.num("backpack", 0) % 3; m.pushPose(); body.translateAndRotate(m); if (k == 0) boxes(m, v, PACK, light, ov); else { m.translate(0f, 5.2f / 16f, 3.3f / 16f); m.rotate(new Quaternionf().rotationZ(k == 1 ? -0.42f : 0.5f)); if (k == 2) m.scale(0.86f, 0.86f, 0.86f); boxes(m, v, k == 1 ? QUIVER : GUITAR, light, ov); if (k == 1) { m.rotate(new Quaternionf().rotationZ(0.42f)); } } m.popPose(); }
		if (ModConfig.isOn("facewear")) { m.pushPose(); head.translateAndRotate(m); boxes(m, v, new float[][][] {SUN, DIVE, FOX}[ModConfig.num("facewear", 0) % 3], light, ov); m.popPose(); }
	}
	private static int sh(float col, float f) { int c = (int) col; return 0xFF000000 | (int) Math.min(255, (c >> 16 & 255) * f) << 16 | (int) Math.min(255, (c >> 8 & 255) * f) << 8 | (int) Math.min(255, (c & 255) * f); }
	private static void boxes(PoseStack m, VertexConsumer v, float[][] l, int light, int ov) {
		for (float[] b : l) {
			float x = b[0] / 16, y = b[1] / 16, z = b[2] / 16, X = (b[0] + b[3]) / 16, Y = (b[1] + b[4]) / 16, Z = (b[2] + b[5]) / 16; int t = sh(b[6], 1.05f), s = sh(b[6], .97f), u = sh(b[6], .8f);
			q(m, v, light, ov, t, 0, -1, 0, x, y, z, X, y, z, X, y, Z, x, y, Z); q(m, v, light, ov, u, 0, 1, 0, x, Y, Z, X, Y, Z, X, Y, z, x, Y, z); q(m, v, light, ov, s, 0, 0, -1, X, y, z, x, y, z, x, Y, z, X, Y, z); q(m, v, light, ov, s, 0, 0, 1, x, y, Z, X, y, Z, X, Y, Z, x, Y, Z); q(m, v, light, ov, s, -1, 0, 0, x, y, z, x, y, Z, x, Y, Z, x, Y, z); q(m, v, light, ov, s, 1, 0, 0, X, y, Z, X, y, z, X, Y, z, X, Y, Z);
		}
	}
	private static void q(PoseStack m, VertexConsumer v, int l, int o, int c, float nx, float ny, float nz, float... p) { for (int i = 0; i < 12; i += 3) W.vert(v, m, p[i], p[i + 1], p[i + 2], c, nx, ny, nz, l, o); }
}
