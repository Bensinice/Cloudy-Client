package app.cloudy.client.compat;

import com.mojang.blaze3d.platform.InputConstants;
import net.minecraft.client.KeyMapping;
import net.minecraft.resources.Identifier;

/** Minecraft 26.x nutzt SDL statt GLFW: andere Tastencodes. Cloudy speichert weiter GLFW-Codes (gleiche Einstellungen in allen Versionen) und rechnet hier um. */
public final class GLFW {
	public static final int GLFW_PRESS = 1, GLFW_KEY_UNKNOWN = -1, GLFW_KEY_1 = 49, GLFW_KEY_6 = 54, GLFW_KEY_B = 66, GLFW_KEY_C = 67, GLFW_KEY_G = 71, GLFW_KEY_H = 72, GLFW_KEY_I = 73, GLFW_KEY_J = 74, GLFW_KEY_K = 75, GLFW_KEY_V = 86, GLFW_KEY_Y = 89,
		GLFW_KEY_ESCAPE = 256, GLFW_KEY_ENTER = 257, GLFW_KEY_TAB = 258, GLFW_KEY_F6 = 295, GLFW_KEY_F7 = 296, GLFW_KEY_F8 = 297, GLFW_KEY_F9 = 298, GLFW_KEY_F10 = 299, GLFW_KEY_KP_ENTER = 335, GLFW_KEY_LEFT_ALT = 342, GLFW_KEY_RIGHT_SHIFT = 344;
	/** Paare: GLFW-Code, SDL-Scancode. */
	private static final int[] MAP = {32, 44, 39, 52, 44, 54, 45, 45, 46, 55, 47, 56, 48, 39, 49, 30, 50, 31, 51, 32, 52, 33, 53, 34, 54, 35, 55, 36, 56, 37, 57, 38, 59, 51, 61, 46, 65, 4, 66, 5, 67, 6, 68, 7, 69, 8, 70, 9, 71, 10, 72, 11, 73, 12, 74, 13, 75, 14, 76, 15, 77, 16, 78, 17, 79, 18, 80, 19, 81, 20, 82, 21, 83, 22, 84, 23, 85, 24, 86, 25, 87, 26, 88, 27, 89, 28, 90, 29, 91, 47, 92, 49, 93, 48, 96, 53, 256, 41, 257, 40, 258, 43, 259, 42, 260, 73, 261, 76, 262, 79, 263, 80, 264, 81, 265, 82, 266, 75, 267, 78, 268, 74, 269, 77, 280, 57, 281, 71, 282, 83, 283, 70, 284, 72, 290, 58, 291, 59, 292, 60, 293, 61, 294, 62, 295, 63, 296, 64, 297, 65, 298, 66, 299, 67, 300, 68, 301, 69, 302, 104, 303, 105, 304, 106, 305, 107, 306, 108, 307, 109, 308, 110, 309, 111, 310, 112, 311, 113, 312, 114, 313, 115, 320, 98, 321, 89, 322, 90, 323, 91, 324, 92, 325, 93, 326, 94, 327, 95, 328, 96, 329, 97, 332, 85, 334, 87, 335, 88, 336, 103, 340, 225, 341, 224, 342, 226, 343, 227, 344, 229, 345, 228, 346, 230, 347, 231};
	private static final int[] TO = new int[400], FROM = new int[512];
	static { java.util.Arrays.fill(FROM, -1); for (int i = 0; i < MAP.length; i += 2) { TO[MAP[i]] = MAP[i + 1]; FROM[MAP[i + 1]] = MAP[i]; } }
	private static final KeyMapping.Category CAT = KeyMapping.Category.register(Identifier.fromNamespaceAndPath("cloudy-client", "cloudy"));

	public static int toScan(int glfw) { return glfw < 0 || glfw >= TO.length ? 0 : TO[glfw]; }
	public static int fromScan(int scan) { return scan < 0 || scan >= FROM.length ? -1 : FROM[scan]; }
	/** Maustaste -> alte Nummer (0 links, 1 rechts, 2 Mitte). */
	public static int btn(int b) { return b == InputConstants.MOUSE_BUTTON_LEFT ? 0 : b == InputConstants.MOUSE_BUTTON_RIGHT ? 1 : b == InputConstants.MOUSE_BUTTON_MIDDLE ? 2 : b; }
	public static int glfwGetKey(long win, int glfw) { int s = toScan(glfw); return s != 0 && InputConstants.isKeyDown(s) ? 1 : 0; }
	public static int glfwGetMouseButton(long win, int b) {
		int m = org.lwjgl.sdl.SDLMouse.SDL_GetMouseState((java.nio.FloatBuffer) null, (java.nio.FloatBuffer) null);
		return (m & (b == 0 ? 1 : b == 1 ? 4 : 2)) != 0 ? 1 : 0;
	}
	public static KeyMapping key(String name, int glfw) {
		KeyMapping k = new KeyMapping(name, toScan(glfw), CAT);
		return net.fabricmc.fabric.api.client.keymapping.v1.KeyMappingHelper.registerKeyMapping(k);
	}
}
