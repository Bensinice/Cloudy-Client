package app.cloudy.client.compat;

import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.player.PlayerSkin;

/** Kleine Helfer fuer Dinge, die in 26.x umgezogen sind. */
public final class Mc {
	/** Nachricht ueber der Hotbar (bar) oder im Chat. */
	public static void msg(Component t, boolean bar) { Minecraft mc = Minecraft.getInstance(); if (bar) mc.gui.hud.setOverlayMessage(t, false); else mc.gui.hud.getChat().addClientSystemMessage(t); }
	public static boolean hidden() { return Minecraft.getInstance().gui.hud.isHidden(); }
	public static void hide(boolean on) { if (hidden() != on) Minecraft.getInstance().gui.hud.toggle(); }
	public static void swing(LocalPlayer p, InteractionHand h) { p.swing(h, net.minecraft.world.item.component.SwingAnimation.DEFAULT, true); }
	public static Identifier skin(PlayerSkin s) { return s.body().texturePath(); }
	private static java.util.function.Supplier<PlayerSkin> own; private static com.mojang.authlib.GameProfile ownOf;
	public static PlayerSkin ownSkin() {
		Minecraft mc = Minecraft.getInstance(); var p = mc.getGameProfile();
		if (own == null || p != ownOf) { ownOf = p; own = mc.getSkinManager().createLookup(p, false); }
		return own.get();
	}
	/** Mausposition 0..1 ueber dem Fenster. */
	public static float mouseX() { Minecraft mc = Minecraft.getInstance(); return (float) (mc.mouseHandler.getScaledXPos(mc.getWindow()) / Math.max(1, mc.getWindow().getGuiScaledWidth())); }
	public static float mouseY() { Minecraft mc = Minecraft.getInstance(); return (float) (mc.mouseHandler.getScaledYPos(mc.getWindow()) / Math.max(1, mc.getWindow().getGuiScaledHeight())); }
	public static int bound(KeyMapping k) { var b = net.fabricmc.fabric.api.client.keymapping.v1.KeyMappingHelper.getBoundKeyOf(k); return b.getType() == com.mojang.blaze3d.platform.InputConstants.Type.KEYBOARD ? b.getValue() : -1; }
	public static net.minecraft.network.chat.FontDescription font(String name) { return new net.minecraft.network.chat.FontDescription.Resource(Identifier.fromNamespaceAndPath("cloudy-client", name)); }
}
