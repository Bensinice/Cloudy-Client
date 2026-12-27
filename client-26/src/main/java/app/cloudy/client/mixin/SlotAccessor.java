package app.cloudy.client.mixin;

import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

/** Wo das Kistenfenster gerade steht. */
@Mixin(AbstractContainerScreen.class)
public interface SlotAccessor { @Accessor("leftPos") int cloudy$x(); @Accessor("topPos") int cloudy$y(); }
