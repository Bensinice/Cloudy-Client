package app.cloudy.client;

import net.minecraft.client.model.ModelPart;
import net.minecraft.client.render.OverlayTexture;
import net.minecraft.client.render.RenderLayer;
import net.minecraft.client.render.VertexConsumer;
import net.minecraft.client.render.VertexConsumerProvider;
import net.minecraft.client.render.entity.feature.FeatureRenderer;
import net.minecraft.client.render.entity.feature.FeatureRendererContext;
import net.minecraft.client.render.entity.model.PlayerEntityModel;
import net.minecraft.client.render.entity.state.PlayerEntityRenderState;
import net.minecraft.client.util.math.MatrixStack;

/** Zeichnet Hut (am Kopf), Fluegel (am Koerper) und Schild (nur wenn gehalten) fuer dich selbst – im Spiel und in der Cosmetics-Vorschau. */
public class CosmeticFeature extends FeatureRenderer<PlayerEntityRenderState, PlayerEntityModel> {
	public CosmeticFeature(FeatureRendererContext<PlayerEntityRenderState, PlayerEntityModel> context) {
		super(context);
	}

	@Override
	public void render(MatrixStack matrices, VertexConsumerProvider vertexConsumers, int light, PlayerEntityRenderState state, float limbAngle, float limbDistance) {
		try {
			net.minecraft.client.network.AbstractClientPlayerEntity who = CosmeticNet.entityOf(state);
			net.minecraft.client.network.ClientPlayerEntity self0 = net.minecraft.client.MinecraftClient.getInstance().player;
			boolean mine = who != null ? who == self0 : Cosmetics.isSelf(state.skinTextures);
			CapePhys.cur = mine ? self0 : who; // Umhang-Physik fuer genau diesen Spieler
			if (!mine) { renderOther(matrices, vertexConsumers, light, who, limbDistance); return; }
			if (Wear.any() && (self0 == null || !self0.isInvisible())) { var wm = this.getContextModel(); Wear.draw(matrices, vertexConsumers, light, OverlayTexture.DEFAULT_UV, wm.head, wm.body); }
			if (self0 != null && !self0.isInvisible()) { var as = Acc.of(null); if (!as.ids().isEmpty()) { var am = this.getContextModel(); Acc.begin(true, Acc.blade()); W.acc(matrices, vertexConsumers, am.head, am.body, am.rightArm, am.leftArm, light, OverlayTexture.DEFAULT_UV, as, String.valueOf(state.skinTextures.model()).equalsIgnoreCase("slim"), self0.getEquippedStack(net.minecraft.entity.EquipmentSlot.CHEST).isOf(net.minecraft.item.Items.ELYTRA)); } }
			if (!Cosmetics.any() || !Cosmetics.ensure()) return;
			PlayerEntityModel m = this.getContextModel();
			int held = 0; // 0 = nichts, 1 = Schild in der linken, 2 = in der rechten Hand
			if (Cosmetics.shield != null) {
				net.minecraft.client.network.ClientPlayerEntity pl = net.minecraft.client.MinecraftClient.getInstance().player;
				boolean off = pl != null && pl.getOffHandStack().isOf(net.minecraft.item.Items.SHIELD), main = pl != null && pl.getMainHandStack().isOf(net.minecraft.item.Items.SHIELD);
				held = off ? 1 : main ? 2 : 0;
			}
			net.minecraft.client.network.ClientPlayerEntity me = net.minecraft.client.MinecraftClient.getInstance().player;
			boolean ely = me != null && me.getEquippedStack(net.minecraft.entity.EquipmentSlot.CHEST).isOf(net.minecraft.item.Items.ELYTRA); // mit Elytra: Fluegel und Umhang ausblenden (sonst doppelt)
			// Kamera hinter dir stoesst an Boden/Wand (z. B. beim Nach-oben-Schauen in F5): dann ist sie direkt am Umhang und er verdeckt riesig das Bild -> Umhang so lange ausblenden
			boolean camNear = false;
			try { var mcx = net.minecraft.client.MinecraftClient.getInstance(); if (me != null && !mcx.options.getPerspective().isFirstPerson() && !FreeCam.isFree()) { var cp = mcx.gameRenderer.getCamera().getPos(); double dq = cp.squaredDistanceTo(me.getX(), me.getY() + 1.1, me.getZ()); camNear = dq < 1.9 * 1.9 || (mcx.options.getPerspective() == net.minecraft.client.option.Perspective.THIRD_PERSON_BACK && cp.y < me.getY() + 1.15 && dq < 4.6 * 4.6); /* auch: F5 hinten und Kamera unter Brusthoehe (Nach-oben-Schauen) -> Umhang laege riesig vor dem Kopf */ } } catch (Throwable ignored) {}
			DYE = Cosmetics::dye; REACT = Effects.react(me);
			try {
			drawAll(matrices, vertexConsumers, light, OverlayTexture.DEFAULT_UV, m.head, m.body, m.leftArm, m.rightArm, Acc.helmet() ? null : Cosmetics.hat, ely || Acc.wings() ? null : Cosmetics.wings, Cosmetics.shield, held, !ely && !camNear && ZZ4.handles(Cosmetics.cape) && Acc.cape() == null ? Cosmetics.cape : null, limbDistance);
			OWN = true; try { drawPet(matrices, vertexConsumers, light, OverlayTexture.DEFAULT_UV, m.body, m.leftArm, PetLife.roams() ? null : Cosmetics.pet, state.skinTextures != null ? state.skinTextures.texture() : null, Emotes.progress(null), PetEmote.id(null), PetEmote.start(null)); } finally { OWN = false; }
			} finally { DYE = null; REACT = null; }
		} catch (RuntimeException e) { /* Cosmetics duerfen das Spiel nie zum Absturz bringen */ }
	}

	/** Cosmetics eines anderen Cloudy-Spielers (Hut, Fluegel, Z4-Umhang). Schild und normale Umhaenge bleiben nur bei dir selbst sichtbar. */
	private void renderOther(MatrixStack matrices, VertexConsumerProvider vcp, int light, net.minecraft.client.network.AbstractClientPlayerEntity who, float limb) {
		if (who == null || who.isInvisible()) return; { var as = Acc.of(who.getName().getString()); if (!as.ids().isEmpty()) { var am = this.getContextModel(); Acc.begin(false, -1); W.acc(matrices, vcp, am.head, am.body, am.rightArm, am.leftArm, light, OverlayTexture.DEFAULT_UV, as, String.valueOf(who.getSkinTextures().model()).equalsIgnoreCase("slim"), who.getEquippedStack(net.minecraft.entity.EquipmentSlot.CHEST).isOf(net.minecraft.item.Items.ELYTRA)); } }
		if (!Cosmetics.ensure()) return;
		String[] eq = CosmeticNet.get(who.getName().getString());
		if (eq == null || (eq[1] == null && eq[2] == null && (eq.length < 4 || eq[3] == null) && !ZZ4.handles(eq[0]))) return;
		PlayerEntityModel m = this.getContextModel();
		boolean ely = who.getEquippedStack(net.minecraft.entity.EquipmentSlot.CHEST).isOf(net.minecraft.item.Items.ELYTRA);
		final String wn = who.getName().getString(); DYE = id -> CosmeticNet.dyeOf(wn, id); REACT = Effects.react(who);
		try {
		drawAll(matrices, vcp, light, OverlayTexture.DEFAULT_UV, m.head, m.body, m.leftArm, m.rightArm, eq[1], ely ? null : eq[2], null, 0, !ely && ZZ4.handles(eq[0]) ? eq[0] : null, limb);
		if (eq.length > 3 && eq[3] != null) drawPet(matrices, vcp, light, OverlayTexture.DEFAULT_UV, m.body, m.leftArm, eq[3], who.getSkinTextures().texture(), Emotes.progress(wn), PetEmote.id(wn), PetEmote.start(wn));
		} finally { DYE = null; REACT = null; }
	}

	/** Gemeinsamer Zeichencode (Spiel und Vorschau). held: 0 = kein Schild, 1 = links, 2 = rechts. */
	public static boolean PREVIEW; private static boolean OWN;
	/** Farben des gerade gezeichneten Spielers (null = keine) und reaktiver Umhang-Zustand. */
	static java.util.function.Function<String, int[]> DYE; static int[] REACT;
	private static void tintFor(String id, boolean cape) {
		int[] d = DYE == null || id == null ? null : DYE.apply(id);
		int main = d == null ? -1 : d[0], glow = d == null ? -1 : d[1]; boolean full = false;
		if (cape && REACT != null) { main = main == -1 ? REACT[0] : Ui.mix(0xFF000000 | main, 0xFF000000 | REACT[0], 0.55f) & 0xFFFFFF; full = REACT[1] == 1; }
		if (main == -1 && glow == -1 && !full) GLB.untint(); else GLB.tint(main, glow, full);
	}

	/** Pet: am Koerper (schwebend/Schulter) oder am linken Arm (bewegt sich mit). skin = Skin des Spielers (Mini-Ich). */
	public static void drawPet(MatrixStack matrices, VertexConsumerProvider vcp, int light, int ov, ModelPart body, ModelPart leftArm, String pet, net.minecraft.util.Identifier skin) { drawPet(matrices, vcp, light, ov, body, leftArm, pet, skin, -1f, null, 0L); }
	/** emo = Fortschritt (0..1) des Emotes, das der Besitzer gerade spielt, sonst -1: dann huepft das Pet mit (Schalter "Pet emotes"). */
	public static void drawPet(MatrixStack matrices, VertexConsumerProvider vcp, int light, int ov, ModelPart body, ModelPart leftArm, String pet, net.minecraft.util.Identifier skin, float emo, String peId, long peStart) {
		if (pet == null || !GLB.handles(pet)) return;
		try {
			matrices.push();
			boolean arm = "arm_left".equals(GLB.petMount(pet));
			if (arm) leftArm.rotate(matrices); else body.rotate(matrices);
			if (peId == null && emo < 0f) PetMood.apply(matrices, pet, arm || "shoulder".equals(GLB.petMount(pet)), skin == null ? 0 : skin.hashCode());
			if (emo >= 0f && emo <= 1f && ModConfig.isOn("petemote")) {
				float env = Math.min(1f, Math.min(emo, 1f - emo) * 8f); // weich rein und raus
				float hop = Math.abs(net.minecraft.util.math.MathHelper.sin(emo * (float) Math.PI * 6f)) * env;
				matrices.translate(0f, -hop * (arm ? 0.08f : 0.22f), 0f); // Modellraum: y nach unten
				if (!arm) matrices.multiply(net.minecraft.util.math.RotationAxis.POSITIVE_Y.rotation(emo * (float) Math.PI * 2f * env));
			}
			if (!PREVIEW && net.minecraft.client.MinecraftClient.getInstance().currentScreen instanceof net.minecraft.client.gui.screen.ingame.HandledScreen) matrices.scale(0.55f, 0.55f, 0.55f); // Inventar: Pet kleiner und naeher, sonst ragt es aus dem Bildfeld
			tintFor(pet, false); if (OWN || PREVIEW) { PetLife.Look lk = PetLife.look(pet); int[] dy = DYE == null ? null : DYE.apply(pet); if (lk.f() == -1 && lk.e() == -1 && dy != null) lk = new PetLife.Look(dy[0], lk.b(), dy[1], lk.hat(), lk.collar()); GLB.look(lk); }
			try { if (arm) GLB.petOnArm(matrices, vcp, light, ov, pet, skin, peId, peStart); else GLB.pet(matrices, vcp, light, ov, pet, skin, peId, peStart); } finally { GLB.untint(); GLB.look(null); }
			matrices.pop();
		} catch (RuntimeException e) { /* nie abstuerzen */ }
	}

	public static void drawAll(MatrixStack matrices, VertexConsumerProvider vcp, int light, int ov, ModelPart head, ModelPart body, ModelPart leftArm, ModelPart rightArm,
			String hat, String wings, String shield, int held, String cape, float limb) {
		if (!Cosmetics.ensure()) return;
		VertexConsumer vc = vcp.getBuffer(RenderLayer.getEntityCutoutNoCull(Cosmetics.TEX));
		if (cape != null && ZZ4.handles(cape)) { matrices.push(); body.rotate(matrices); tintFor(cape, true); try { ZZ4.cloak(matrices, vcp, light, ov, cape, limb); } finally { GLB.untint(); } matrices.pop(); }
		if (hat != null && GLB.handles(hat)) { matrices.push(); head.rotate(matrices); tintFor(hat, false); try { GLB.hat(matrices, vcp, light, ov, hat); } finally { GLB.untint(); } matrices.pop(); }
		else if (hat != null) draw(matrices, vc, light, ov, head, Cosmetics.parts(hat));
		if (shield != null && held > 0 && ZZ4.handles(shield)) {
			// 3D-Schild-Modell in der Hand (Vorschau und im Spiel); das flache Minecraft-Schild blendet ShieldThirdPersonMixin dabei aus
			{
				matrices.push();
				(held == 1 ? leftArm : rightArm).rotate(matrices);
				ZZ4.shield(matrices, vcp, light, ov, shield, held == 1 ? 0.0625f : -0.0625f, 0.34f, -0.25f);
				matrices.pop();
			}
		} else if (shield != null && held > 0) {
			Cosmetics.Img si = Cosmetics.imgOf(shield);
			if (held == 1) drawShield(matrices, vcp, vc, light, ov, leftArm, si, shield);
			else { matrices.push(); matrices.translate(-0.125f, 0, 0); drawShield(matrices, vcp, vc, light, ov, rightArm, si, shield); matrices.pop(); }
		}
		if (wings != null && ZZ4.handles(wings)) {
			matrices.push(); body.rotate(matrices); tintFor(wings, false); try { ZZ4.wings(matrices, vcp, light, ov, wings); } finally { GLB.untint(); } matrices.pop();
		} else if (wings != null) {
			long t = System.currentTimeMillis();
			Cosmetics.Img wi = Cosmetics.imgOf(wings);
			if (wi != null) {
				Cosmetics.ImgModel im = Cosmetics.imgModel(wi);
				if (im.rs == null) return;
				for (int k = 0; k < 3; k++) { // jedes Glied schlaegt etwas spaeter und schwaecher: wirkt wie ein echter Fluegel
					float f = (float) Math.sin(t / 380.0 - k * 0.5) * 0.36f;
					im.rs[k].yaw = k == 0 ? -(0.4f + f) : -f * 0.7f;
					im.ls[k].yaw = k == 0 ? 0.4f + f : f * 0.7f;
				}
				matrices.push();
				body.rotate(matrices);
				im.rs[0].render(matrices, vcp.getBuffer(RenderLayer.getEntityTranslucent(im.tr)), light, ov);
				im.ls[0].render(matrices, vcp.getBuffer(RenderLayer.getEntityTranslucent(im.tl)), light, ov);
				matrices.pop();
			} else {
				if (!Cosmetics.model.hasChild(wings + ".r0")) return; // unbekanntes Item (aeltere Mod): nie abstuerzen
				float beat = (float) Math.sin(t / 420.0);
				for (int k = 0; k < Cosmetics.FN; k++) {
					float lag = (float) Math.sin(t / 420.0 - k * 0.1), roll = (float) Math.toRadians(Cosmetics.FANG[k]) + lag * 0.05f * (k < 7 ? k : 3);
					float yaw = 0.42f + beat * 0.12f + lag * 0.08f;
					ModelPart r = Cosmetics.model.getChild(wings + ".r" + k), l = Cosmetics.model.getChild(wings + ".l" + k);
					r.roll = roll; r.yaw = -yaw;
					l.roll = -roll; l.yaw = yaw;
				}
				matrices.push();
				body.rotate(matrices);
				for (int k = 0; k < Cosmetics.FN; k++) {
					Cosmetics.model.getChild(wings + ".r" + k).render(matrices, vc, light, ov);
					Cosmetics.model.getChild(wings + ".l" + k).render(matrices, vc, light, ov);
				}
				matrices.pop();
			}
		}
	}

	private static void drawShield(MatrixStack matrices, VertexConsumerProvider vcp, VertexConsumer atlas, int light, int ov, ModelPart anchor, Cosmetics.Img img, String id) {
		if (img == null) { draw(matrices, atlas, light, ov, anchor, Cosmetics.parts(id)); return; }
		Cosmetics.ImgModel im = Cosmetics.imgModel(img);
		if (im.one == null) return;
		matrices.push();
		anchor.rotate(matrices);
		im.one.render(matrices, vcp.getBuffer(RenderLayer.getEntityTranslucent(im.t1)), light, ov);
		matrices.pop();
	}

	private static void draw(MatrixStack matrices, VertexConsumer vc, int light, int ov, ModelPart anchor, String[] parts) {
		matrices.push();
		anchor.rotate(matrices);
		for (String n : parts) if (Cosmetics.model.hasChild(n)) Cosmetics.model.getChild(n).render(matrices, vc, light, ov);
		matrices.pop();
	}
}
