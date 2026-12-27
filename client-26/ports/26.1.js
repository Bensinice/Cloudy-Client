// Minecraft 26.1 bis 26.1.2: wie 26.2, dazu liegen Fenster und HUD noch an der alten Stelle.
const B = require('./26.2.js');
module.exports = {
  mc: '26.1.2', api: '0.155.5+26.1.2', range: '>=26.1 <26.2', own: ['26.3'],
  rules: [
    ...B.rules,
    ['compat/Mc.java', 'mc.gui.hud.', 'mc.gui.'], ['compat/Mc.java', 'Minecraft.getInstance().gui.hud.isHidden()', 'Minecraft.getInstance().options.hideGui'], ['compat/Mc.java', 'if (hidden() != on) Minecraft.getInstance().gui.hud.toggle();', 'Minecraft.getInstance().options.hideGui = on;'],
    ['*', 'gui.setScreen(', 'setScreen('], ['*', 'gui.screen()', 'screen'], ['*', 'gameRenderer.mainCamera()', 'gameRenderer.getMainCamera()'], ['*', 'EntityTypes', 'EntityType'], ['N.java', 'mc().gameRenderer.mainRenderTarget()', 'mc().getMainRenderTarget()'], ['PhotoScreen.java', 'mc.gameRenderer.mainRenderTarget()', 'mc.getMainRenderTarget()'],
    ['mixin/ScreenBgMixin.java', 'mc.gui.hud.', 'mc.gui.'], ['mixin/HotbarMixin.java', 'net.minecraft.client.gui.Hud', 'net.minecraft.client.gui.Gui'],
    ['mixin/ShieldFirstPersonMixin.java', 'submitArmWithItem', 'renderArmWithItem'],
    ['compat/RenderType.java', 'import com.mojang.blaze3d.PrimitiveTopology;\n', ''], ['compat/RenderType.java', 'import net.minecraft.client.renderer.BindGroupLayouts;\n', ''],
    ['compat/RenderType.java', '.withBindGroupLayout(BindGroupLayouts.DYNAMIC_TRANSFORMS).withBindGroupLayout(BindGroupLayouts.PROJECTION)', '.withUniform("DynamicTransforms", com.mojang.blaze3d.shaders.UniformType.UNIFORM_BUFFER).withUniform("Projection", com.mojang.blaze3d.shaders.UniformType.UNIFORM_BUFFER)'],
    ['compat/RenderType.java', '.withVertexBinding(0, f).withPrimitiveTopology(PrimitiveTopology.QUADS)', '.withVertexFormat(f, VertexFormat.Mode.QUADS)'], ['compat/RenderType.java', 'p.withBindGroupLayout(BindGroupLayouts.SAMPLER0)', 'p.withSampler("Sampler0")']
  ]
};
