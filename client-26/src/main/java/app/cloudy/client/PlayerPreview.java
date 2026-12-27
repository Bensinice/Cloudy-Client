package app.cloudy.client;

import app.cloudy.client.compat.GuiGraphics;
import app.cloudy.client.compat.Mc;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.entity.state.AvatarRenderState;
import net.minecraft.core.ClientAsset;
import net.minecraft.resources.Identifier;
import net.minecraft.world.entity.EntityTypes;
import net.minecraft.world.entity.player.PlayerSkin;
import org.joml.Quaternionf;
import org.joml.Vector3f;

/** Drehbare 3D-Figur fuer das Cosmetics-Menue. 26.x: Minecraft zeichnet den Spieler selbst in ein Bild, CosmeticFeature haengt Hut, Fluegel, Schild und Pet an. */
public final class PlayerPreview {
	private PlayerPreview() {}
	/** Spieler-Zustand mit den angesehenen Cosmetics. */
	static final class State extends AvatarRenderState { String hat, wings, shield, meshCape, pet; }
	/** Pet in der Vorschau (null = keins); setzt das Cosmetics-Menue vor dem Zeichnen. */
	public static String petId;

	public static boolean draw(GuiGraphics c, int cx, int feetY, float scale, float yaw, String hat, String wings, String shield) { return draw(c, cx, feetY, scale, yaw, hat, wings, shield, Cosmetics.cape); }
	/** cx = Mitte, feetY = Fusshoehe, scale = Pixel pro Block, yaw = Drehung in Radiant (0 = von vorn). capeId: angelegter oder angesehener Umhang. */
	public static boolean draw(GuiGraphics c, int cx, int feetY, float scale, float yaw, String hat, String wings, String shield, String capeId) {
		try {
			PlayerSkin sk = Mc.ownSkin();
			boolean mesh = ZZ4.handles(capeId);
			Identifier cape = mesh || capeId == null ? null : capeId.equals(Cosmetics.cape) && CapeManager.get() != null ? CapeManager.get() : Cosmetics.capeTex(capeId);
			State s = new State(); long t = System.currentTimeMillis();
			s.entityType = EntityTypes.PLAYER; s.skin = new PlayerSkin(sk.body(), cape == null ? null : new ClientAsset.ResourceTexture(cape, cape), null, sk.model(), sk.secure());
			s.hat = hat; s.wings = wings; s.shield = shield; s.meshCape = mesh ? capeId : null; s.pet = petId;
			s.showHat = s.showJacket = s.showLeftPants = s.showRightPants = s.showLeftSleeve = s.showRightSleeve = true; s.showCape = cape != null;
			s.scale = s.ageScale = 1f; s.boundingBoxWidth = 0.6f; s.boundingBoxHeight = 1.8f; s.eyeHeight = 1.62f; s.lightCoords = 0xF000F0;
			s.ageInTicks = t % 100000L / 50f; s.bodyRot = 180f + (float) Math.toDegrees(yaw); s.yRot = (float) Math.sin(t / 1800.0) * 7f;
			if (shield != null) s.leftArmPose = net.minecraft.client.model.HumanoidModel.ArmPose.BLOCK; // Schild vor dem Koerper halten
			int h = (int) (scale * 3.4f), w = (int) (scale * 3.4f), top = feetY - (int) (scale * 2.6f);
			// Mitte des Kastens = Nullpunkt: Fuesse von dort nach unten verschieben
			c.g.entity(s, scale, new Vector3f(0f, (feetY - (top + h / 2f)) / scale, 0f), new Quaternionf().rotateZ((float) Math.PI), null, cx - w / 2, top, cx - w / 2 + w, top + h);
			return true;
		} catch (Throwable e) { CloudyClient.warn("Vorschau", e); return false; }
	}
}
