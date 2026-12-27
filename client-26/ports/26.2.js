// Minecraft 26.2: wie 26.3, dazu noch GLFW statt SDL (Tastencodes bleiben gleich) und die alten Pakete der Zeichenarten.
const B = require('./26.3.js'), PIPE = 'com.mojang.renderpearl.api.pipeline.', OLD = 'com.mojang.blaze3d.pipeline.';
const turn = f => [f, '.rotate(new Quaternionf', '.mulPose(new Quaternionf'];
module.exports = {
  mc: '26.2', api: '0.161.2+26.2', range: '>=26.2 <26.3', own: ['26.3'],
  rules: [
    ['U.java', 'getAdvancements().tree()', 'getAdvancements().getTree()'], ['U.java', 'd.title().getString(), d.description().getString(), d.icon()', 'd.getTitle().getString(), d.getDescription().getString(), d.getIcon()'],
    ...B.rules.filter(r => !(r[0] === 'compat/RenderType.java' && /blaze3d/.test(r[1]))).map(r => r.map(x => x.split(PIPE).join(OLD).split('com/mojang/renderpearl/api/pipeline/').join('com/mojang/blaze3d/pipeline/'))),
    ['compat/RenderType.java', PIPE + 'PrimitiveTopology', 'com.mojang.blaze3d.PrimitiveTopology'], ['compat/RenderType.java', PIPE, OLD],
    ['compat/CScreen.java', 'startTextInput(this)', 'startTextInput()'], ['compat/CScreen.java', 'stopTextInput(this)', 'stopTextInput()'],
    ['compat/MultiBufferSource.java', '@Override public VertexConsumer setUv3(', 'public VertexConsumer setUv3('],
    ['compat/GLFW.java', 'return glfw < 0 || glfw >= TO.length ? 0 : TO[glfw];', 'return glfw;'], ['compat/GLFW.java', 'return scan < 0 || scan >= FROM.length ? -1 : FROM[scan];', 'return scan;'],
    ['compat/GLFW.java', 'return s != 0 && InputConstants.isKeyDown(s)', 'return s > 0 && InputConstants.isKeyDown(net.minecraft.client.Minecraft.getInstance().getWindow(), s)'],
    ['compat/GLFW.java', 'int m = org.lwjgl.sdl.SDLMouse.SDL_GetMouseState((java.nio.FloatBuffer) null, (java.nio.FloatBuffer) null);\n\t\treturn (m & (b == 0 ? 1 : b == 1 ? 4 : 2)) != 0 ? 1 : 0;', 'return org.lwjgl.glfw.GLFW.glfwGetMouseButton(net.minecraft.client.Minecraft.getInstance().getWindow().handle(), b);'],
    ['FreeCam.java', 'InputConstants.isKeyDown(s)', 'InputConstants.isKeyDown(net.minecraft.client.Minecraft.getInstance().getWindow(), s)'],
    ['compat/Mc.java', 'InputConstants.Type.KEYBOARD', 'InputConstants.Type.KEYSYM'], ['N.java', 'InputConstants.Type.KEYBOARD', 'InputConstants.Type.KEYSYM'], ['ModConfig.java', 'InputConstants.Type.KEYBOARD', 'InputConstants.Type.KEYSYM'],
    ['compat/Mc.java', 'p.swing(h, net.minecraft.world.item.component.SwingAnimation.DEFAULT, true)', 'p.swing(h)'],
    ['CloudyTitleScreen.java', 'new OptionsScreen(this, mc.options)', 'new OptionsScreen(this, mc.options, false)'], ['SkyTitleScreen.java', 'new OptionsScreen(this, mc.options)', 'new OptionsScreen(this, mc.options, false)'],
    ['W.java', 'ms.rotate(new org.joml.Quaternionf', 'ms.mulPose(new org.joml.Quaternionf'], turn('GLB.java'), turn('PetMood.java'), turn('Wear.java'), turn('ZZ4.java'),
    ['CosmeticFeature.java', 'matrices.rotate(com.mojang.math.Axis', 'matrices.mulPose(com.mojang.math.Axis'], ['Lyrics.java', 'ms.rotate(new org.joml.Quaternionf', 'ms.mulPose(new org.joml.Quaternionf'], ['ShieldHand.java', 'ms.rotate(Axis', 'ms.mulPose(Axis'], ['mixin/OwnerBadgeMixin.java', 'ms.rotate(cam', 'ms.mulPose(cam'],
    ['mixin/ItemPhysicsMixin.java', 'PoseStack;rotate(Lcom/mojang/math/Axis;F)V', 'PoseStack;mulPose(Lorg/joml/Quaternionfc;)V'], ['mixin/ItemPhysicsMixin.java', '(PoseStack ms, Axis a, float r)', '(PoseStack ms, org.joml.Quaternionfc r)'], ['mixin/ItemPhysicsMixin.java', 'ms.rotate(Axis.XP, (float) (-Math.PI / 2)); else ms.rotate(a, r);', 'ms.mulPose(Axis.XP.rotationDegrees(-90f)); else ms.mulPose(r);'],
    ['mixin/ShieldFirstPersonMixin.java', 'import net.minecraft.client.renderer.state.level.FirstPersonHandsAndItemsRenderState;\nimport net.minecraft.client.renderer.state.level.PlayerRenderState;\n', ''], ['mixin/ShieldFirstPersonMixin.java', 'FirstPersonHandsAndItemsRenderer.class', 'ItemInHandRenderer.class'], ['mixin/ShieldFirstPersonMixin.java', 'PlayerRenderState ps, FirstPersonHandsAndItemsRenderState fs,', 'net.minecraft.client.player.AbstractClientPlayer ps,'],
    ['Social.java', 'com.mojang.blaze3d.Blaze3D.openUri', 'net.minecraft.util.Util.getPlatform().openUri'], ['W.java', 'k.itemCopies()', 'k.allItemsCopyStream()'],
    ['WorldColors.java', 'if (s != null) { int o = rgb(s.x(), s.y(), s.z()), n = beat(sky(o)); if (n != o) st.skyRenderState.skyColor = OUT.set((n >> 16 & 255) / 255f, (n >> 8 & 255) / 255f, (n & 255) / 255f); }', '{ int o = s & 0xFFFFFF, n = beat(sky(o)); if (n != o) st.skyRenderState.skyColor = 0xFF000000 | n; }'],
    ['compat/DynamicTexture.java', 'com.mojang.renderpearl.api.textures', 'com.mojang.blaze3d.textures']
  ]
};
