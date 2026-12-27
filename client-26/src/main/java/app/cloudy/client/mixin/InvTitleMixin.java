package app.cloudy.client.mixin;

import app.cloudy.client.*;
import app.cloudy.client.compat.GuiGraphics;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.*;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.client.gui.screens.inventory.CreativeModeInventoryScreen;
import net.minecraft.client.gui.screens.inventory.InventoryScreen;

/** Dunkles Inventar (Texturen vom Launcher): Titel wie „Inventar“ oder „Truhe“ sind sonst dunkelgrau auf dunkel -> hell zeichnen. */
@Mixin({ AbstractContainerScreen.class, InventoryScreen.class, CreativeModeInventoryScreen.class })
public abstract class InvTitleMixin {
	@ModifyConstant(method = "extractLabels", constant = @Constant(intValue = -12566464), require = 0)
	private int cloudy$lightTitle(int c) { return ModConfig.invDark ? 0xFFE4E6EE : c; }
}
