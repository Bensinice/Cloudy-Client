package app.cloudy.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.AbstractClientPlayer;
import app.cloudy.client.compat.MultiBufferSource;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.HumanoidArm;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

/**
 * 3D-Schild (ZZ4/ZZ3/ZZ5/YY) statt des flachen Minecraft-Schilds: das normale Schild wird bei dir ausgeblendet
 * (Ich-Sicht und F5), stattdessen sitzt das echte Schild-Modell in der Hand. Andere Spieler behalten ihr normales Schild.
 */
public final class ShieldHand {
	private ShieldHand() {}

	/** Hast du gerade ein 3D-Schild angelegt? */
	public static boolean active() {
		String s = Cosmetics.shield;
		return s != null && ZZ4.handles(s);
	}

	/** Haelt dieser Arm deines Spielers gerade ein Schild? */
	public static boolean holds(AbstractClientPlayer p, HumanoidArm arm) {
		if (p == null) return false;
		HumanoidArm main = p.getMainArm();
		ItemStack st = arm == main ? p.getMainHandItem() : p.getOffhandItem();
		return st.is(Items.SHIELD);
	}

	/** Ich-Sicht: das 3D-Schild an der Hand zeichnen. */
	public static void firstPerson(AbstractClientPlayer p, InteractionHand hand, float equip, PoseStack ms, MultiBufferSource vcp, int light) {
		if (!Cosmetics.ensure()) return;
		boolean right = (hand == InteractionHand.MAIN_HAND) == (p.getMainArm() == HumanoidArm.RIGHT);
		float i = right ? 1f : -1f;
		boolean block = p.isUsingItem() && p.getUsedItemHand() == hand;
		ms.pushPose();
		ms.translate(i * 0.56f, -0.52f - equip * 0.6f, -0.72f); // gleiche Grundlage wie bei Minecraft
		if (block) {
			ms.translate(-i * 0.30f, 0.16f, 0.06f); // beim Blocken vor die Mitte
			ms.rotate(Axis.YP.rotationDegrees(i * 8f));
		} else {
			ms.translate(-i * 0.06f, 0.08f, 0f);
			ms.rotate(Axis.YP.rotationDegrees(i * 24f));
		}
		ms.scale(1f, -1f, -1f); // Modellraum (y nach unten, Vorderseite -z) -> Vorderseite zur Kamera
		ZZ4.shield(ms, vcp, light, OverlayTexture.NO_OVERLAY, Cosmetics.shield, 0f, 0f, 0f);
		ms.popPose();
	}

	public static boolean self(net.minecraft.client.renderer.entity.state.AvatarRenderState ps) {
		var who = CosmeticNet.entityOf(ps);
		var me = Minecraft.getInstance().player;
		return who != null ? who == me : Cosmetics.isSelf(ps.skin);
	}
}
