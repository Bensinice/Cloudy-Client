package app.cloudy.client.mixin;

import net.minecraft.client.gui.screen.ingame.HandledScreen;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

/** Wo das Kistenfenster gerade steht. */
@Mixin(HandledScreen.class)
public interface SlotAccessor { @Accessor("x") int cloudy$x(); @Accessor("y") int cloudy$y(); }
