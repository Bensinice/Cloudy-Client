package app.cloudy.client.compat;

import com.mojang.blaze3d.platform.NativeImage;
import net.minecraft.client.Minecraft;
import net.minecraft.resources.Identifier;

/** Textur aus einem Bild im Speicher (bis 26.3: eigene Textur-Klasse des Spiels). */
public final class DynamicTexture {
	private final NativeImage img; private boolean smooth;
	public DynamicTexture(NativeImage img) { this.img = img; }
	public void setFilter(boolean blur, boolean mip) { smooth = blur; }
	public void bind() {}
	public static void register(Identifier id, DynamicTexture t) { Minecraft.getInstance().getTextureManager().register(id, new Tex(id, t.img, t.smooth)); }
	private static final class Tex extends net.minecraft.client.renderer.texture.DynamicTexture {
		Tex(Identifier id, NativeImage i, boolean smooth) {
			super(id::toString, i);
			if (smooth) sampler = com.mojang.blaze3d.systems.RenderSystem.getSamplerCache().getClampToEdge(com.mojang.renderpearl.api.textures.FilterMode.LINEAR);
		}
	}
}
