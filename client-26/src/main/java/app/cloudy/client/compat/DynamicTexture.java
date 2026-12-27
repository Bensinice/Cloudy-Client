package app.cloudy.client.compat;

import com.mojang.blaze3d.platform.NativeImage;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.texture.ExternalTextureProvider;
import net.minecraft.client.renderer.texture.TextureResources;
import net.minecraft.resources.Identifier;

/** Textur aus einem Bild im Speicher (26.x: TextureResources + Provider). */
public final class DynamicTexture {
	private final NativeImage img; private boolean smooth;
	public DynamicTexture(NativeImage img) { this.img = img; }
	public void setFilter(boolean blur, boolean mip) { smooth = blur; }
	public void bind() {}
	public static void register(Identifier id, DynamicTexture t) {
		TextureResources r = t.smooth ? TextureResources.from2dImage(id::toString, t.img, com.mojang.blaze3d.systems.RenderSystem.getSamplerCache().getClampToEdge(renderpearl()))
			: TextureResources.from2dImage(id::toString, t.img);
		t.img.close();
		Minecraft.getInstance().getTextureManager().registerProvider(id, new ExternalTextureProvider(r));
	}
	private static com.mojang.renderpearl.api.textures.FilterMode renderpearl() { return com.mojang.renderpearl.api.textures.FilterMode.LINEAR; }
}
