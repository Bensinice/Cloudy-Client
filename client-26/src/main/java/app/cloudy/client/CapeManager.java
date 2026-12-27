package app.cloudy.client;

import com.mojang.blaze3d.platform.NativeImage;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import net.minecraft.client.Minecraft;
import app.cloudy.client.compat.DynamicTexture;
import net.minecraft.resources.Identifier;

/** Lädt den eigenen Umhang (PNG) aus -Dcloudy.cape=… und registriert ihn als Textur. */
public final class CapeManager {
	private static Identifier id;
	private static boolean tried;

	public static Identifier get() {
		if (!CloudyClient.CAPE) return null;
		if (!tried) {
			tried = true;
			String p = System.getProperty("cloudy.cape", "");
			if (!p.isEmpty()) {
				try (InputStream in = Files.newInputStream(Path.of(p))) {
					NativeImage img = NativeImage.read(in);
					Identifier i = Identifier.fromNamespaceAndPath("cloudy-client", "cape");
					DynamicTexture.register(i, new DynamicTexture(img));
					id = i;
				} catch (Exception e) {
					CloudyClient.LOG.warn("Umhang konnte nicht geladen werden", e);
				}
			}
		}
		return id;
	}
}
