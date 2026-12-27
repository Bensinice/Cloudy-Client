// Minecraft 26.3: Maus und Zeit kommen noch als Parameter statt aus dem Extractor, Texturen und Zeichenarten haben noch die alten Namen.
const M = 'int mx = g.mouseX(), my = g.mouseY();';
module.exports = {
  mc: '26.3', api: '0.170.0+26.3', range: '>=26.3 <26.4',
  rules: [
    ['U.java', 'register((q, g) -> { try { if (lost)', 'register((q, g, gx, gy, gt) -> { try { if (lost)'],
    ['N.java', 'visitUnbounded(', 'visit('], ['N.java', 'register((q, g) -> { try { Menus.over(GuiGraphics.of(g), k, s.width, s.height, g.mouseX(), g.mouseY());', 'register((q, g, mx, my, dt) -> { try { Menus.over(GuiGraphics.of(g), k, s.width, s.height, mx, my);'],
    ['compat/CScreen.java', 'extractRenderState(GuiGraphicsExtractor g) { render(GuiGraphics.of(g), g.mouseX(), g.mouseY(), g.partialTicks()); }', 'extractRenderState(GuiGraphicsExtractor g, int mx, int my, float d) { lx = mx; ly = my; ld = d; render(GuiGraphics.of(g), mx, my, d); }\n\tprivate int lx, ly; private float ld;'],
    ['compat/CScreen.java', 'extractBackground(GuiGraphicsExtractor g) { renderBackground(GuiGraphics.of(g), g.mouseX(), g.mouseY(), g.partialTicks()); }', 'extractBackground(GuiGraphicsExtractor g, int mx, int my, float d) { lx = mx; ly = my; ld = d; renderBackground(GuiGraphics.of(g), mx, my, d); }'],
    ['compat/CScreen.java', 'super.extractRenderState(c.g)', 'super.extractRenderState(c.g, lx, ly, ld)'],
    ['compat/CScreen.java', 'super.extractBackground(c.g)', 'super.extractBackground(c.g, lx, ly, ld)'],
    ['CloudyClient.java', 'g -> Hud.render(app.cloudy.client.compat.GuiGraphics.of(g), g.deltaTracker())', '(g, dt) -> Hud.render(app.cloudy.client.compat.GuiGraphics.of(g), dt)'],
    ['Social.java', '"social"), g -> {', '"social"), (g, dt) -> {'],
    ['Cosmetics.java', 'register((s, g) -> { var ctx = app.cloudy.client.compat.GuiGraphics.of(g); ' + M, 'register((s, g, mx, my, dt) -> { var ctx = app.cloudy.client.compat.GuiGraphics.of(g);'],
    ['W.java', 'register((q, g) -> { try { More.over(GuiGraphics.of(g), s.width, s.height, g.mouseX(), g.mouseY(),', 'register((q, g, mx, my, dt) -> { try { More.over(GuiGraphics.of(g), s.width, s.height, mx, my,'],
    ['W.java', 'net.minecraft.core.Holder.direct(net.minecraft.sounds.SoundEvent.createVariableRangeEvent(Identifier.parse(id)))', 'net.minecraft.sounds.SoundEvent.createVariableRangeEvent(Identifier.parse(id))'],
    ['SkyTitleScreen.java', 'SoundEvents.UI_BUTTON_CLICK, 1f', 'SoundEvents.UI_BUTTON_CLICK.value(), 1f'],
    ['Ui.java', '.getString(Integer.MAX_VALUE)', '.getString()'],
    ['SpotifyScreen.java', '.getString(Integer.MAX_VALUE)', '.getString()'],
    ['compat/GuiGraphics.java', 'net.minecraft.client.gui.GuiPipeline', 'net.minecraft.client.renderer.RenderPipelines'],
    ['compat/GuiGraphics.java', 'GuiPipeline.TEXTURED', 'RenderPipelines.GUI_TEXTURED'],
    ['mixin/FieldLookMixin.java', 'Lnet/minecraft/client/gui/GuiPipeline;', 'Lcom/mojang/renderpearl/api/pipeline/RenderPipeline;'],
    ['mixin/FieldLookMixin.java', 'net.minecraft.client.gui.GuiPipeline', 'com.mojang.renderpearl.api.pipeline.RenderPipeline'],
    ['mixin/KeyboardMixin.java', ' && !e.repeat()', ''],
    ['compat/RenderType.java', 'com.mojang.blaze3d.pipeline.RenderPipeline', 'com.mojang.renderpearl.api.pipeline.RenderPipeline'],
    ['compat/RenderType.java', 'com.mojang.blaze3d.vertex.VertexFormat', 'com.mojang.renderpearl.api.vertex.VertexFormat'],
    ['mixin/HotbarMixin.java', 'cloudy$hotbar(GuiGraphicsExtractor g, CallbackInfo ci)', 'cloudy$hotbar(GuiGraphicsExtractor g, net.minecraft.client.DeltaTracker dt, CallbackInfo ci)'],
    ['mixin/HotbarMixin.java', 'cloudy$cross(GuiGraphicsExtractor g, CallbackInfo ci)', 'cloudy$cross(GuiGraphicsExtractor g, net.minecraft.client.DeltaTracker dt, CallbackInfo ci)'],
    ['mixin/ScreenBgMixin.java', '(GuiGraphicsExtractor g, CallbackInfo ci)', '(GuiGraphicsExtractor g, int mx, int my, float dt, CallbackInfo ci)'],
    ['mixin/SkySliderMixin.java', '(GuiGraphicsExtractor g, CallbackInfo ci)', '(GuiGraphicsExtractor g, int mx, int my, float dt, CallbackInfo ci)'],
    ['compat/RenderType.java', 'RenderSetup.nonOitBuilder(p)', 'RenderSetup.builder(p)']
  ]
};
