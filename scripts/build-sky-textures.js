// Erzeugt die Himmel-Texturen der Mod (Wolkenbänke, Sonne, Mond, runde Ecke) im Stil von Project Sky. Aufruf: NODE_PATH=$(npm root -g) node scripts/build-sky-textures.js
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), out = path.join(__dirname, '../client-src/src/main/resources/assets/cloudy-client/textures/sky');
const FONT = path.join(__dirname, '../client-src/src/main/resources/assets/cloudy-client/font/lf_unbounded.ttf');
const HEAD = `precision highp float; uniform vec2 R; uniform float S;
float h(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n(vec3 x, float per){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); float a = mod(i.x, per), b = mod(i.x + 1., per);
 return mix(mix(mix(h(vec3(a, i.yz)), h(vec3(b, i.yz)), f.x), mix(h(vec3(a, i.y + 1., i.z)), h(vec3(b, i.y + 1., i.z)), f.x), f.y), mix(mix(h(vec3(a, i.y, i.z + 1.)), h(vec3(b, i.y, i.z + 1.)), f.x), mix(h(vec3(a, i.yz + 1.)), h(vec3(b, i.yz + 1.)), f.x), f.y), f.z); }`;
const CLOUD = HEAD + `
const float P = 14.;
float fb(vec3 q, int oct){ float f = 0., a = .5, per = P; for (int i = 0; i < 6; i++) { if (i >= oct) break; f += a * n(q, per); q = vec3(q.x * 2., q.y * 2. + 7.3, q.z * 2. + 3.1); per *= 2.; a *= .5; } return f; }
float dens(vec3 p, int oct){ float tower = smoothstep(.3, .85, n(vec3(p.x, 2. + S, p.z * .5), P)) * .95; return clamp((tower - .25 - p.y + 3.5 * (fb(p * vec3(1., 1.25, 1.25) + vec3(0., S * 5., S * 9.), oct) - .47)) * 1.5, 0., 1.); }
void main(){ vec2 uv = gl_FragCoord.xy / R; vec3 ro = vec3(uv.x * P, uv.y * P * R.y / R.x * 1.1 - .85, 0.), L = normalize(vec3(.45, .8, -.45)); vec4 s = vec4(0.);
 for (int i = 0; i < 56; i++) { vec3 p = ro + vec3(0., 0., float(i) * .055 + .03 * h(vec3(gl_FragCoord.xy, 1.))); float d = dens(p, 6); if (d > .01) { float sh = 0.; for (int k = 1; k < 5; k++) sh += dens(p + L * float(k) * .16, 4); float li = exp(-sh * .75); li = li * .82 + .18 * smoothstep(-.6, 1.6, p.y);
   vec3 c = mix(vec3(.40, .48, .66), vec3(1.), clamp(li * 1.25, 0., 1.)); float a = min(1., d * .26); s += vec4(c * a, a) * (1. - s.a); } }
 float al = smoothstep(.02, .97, s.a); gl_FragColor = vec4(s.a > .001 ? s.rgb / s.a : vec3(.7, .78, .9), al); }`;
const MOON = HEAD + `
float fb(vec3 q){ return .5 * n(q, 999.) + .25 * n(q * 2.03, 999.) + .125 * n(q * 4.1, 999.) + .06 * n(q * 8.3, 999.); }
void main(){ vec2 q = (gl_FragCoord.xy / R * 2. - 1.) * 1.9; float l = length(q), disc = smoothstep(1.02, .97, l), sea = smoothstep(.42, .66, fb(vec3(mat2(.8, .6, -.6, .8) * q * 1.5 + 5.3, 1.7)) + .06);
 vec3 c = mix(vec3(.97, .98, 1.), vec3(.68, .75, .87), sea) * (1. - .22 * dot(q, q) * disc); float g = exp(-max(0., l - .95) * 4.2) * .34 * smoothstep(1.9, 1.2, l); gl_FragColor = vec4(mix(vec3(.86, .92, 1.), c, disc), max(disc, g)); }`;
const SUN = HEAD + `void main(){ float l = length(gl_FragCoord.xy / R * 2. - 1.) * 4., d = smoothstep(1.03, .86, l), g = exp(-max(0., l - .95) * 1.5) * .6 * smoothstep(4., 2.2, l); gl_FragColor = vec4(1., 1., 1., max(d, g)); }`;
const ROUND = HEAD + `void main(){ gl_FragColor = vec4(1., 1., 1., clamp(R.x * .5 - length(gl_FragCoord.xy - R * .5) + .5, 0., 1.)); }`;
(async () => {
  const b = await chromium.launch({ args: ['--ignore-gpu-blocklist'] }), p = await b.newPage(); fs.mkdirSync(out, { recursive: true });
  if (!process.argv.includes('digits')) for (const [name, w, h, fs1, seed] of [['far', 1536, 320, CLOUD, 1], ['mid', 1536, 384, CLOUD, 2.6], ['near', 1024, 320, CLOUD, 4.2], ['moon', 256, 256, MOON, 0], ['sun', 256, 256, SUN, 0], ['round', 64, 64, ROUND, 0]]) {
    const url = await p.evaluate(([w, h, src, seed]) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: true }), P = g.createProgram();
      for (const [t, s] of [[g.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [g.FRAGMENT_SHADER, src]]) { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); g.attachShader(P, o); }
      g.linkProgram(P); g.useProgram(P); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
      g.uniform2f(g.getUniformLocation(P, 'R'), w, h); g.uniform1f(g.getUniformLocation(P, 'S'), seed); g.enable(g.SCISSOR_TEST);
      for (let y = 0; y < h; y += 32) { g.scissor(0, y, w, 32); g.drawArrays(g.TRIANGLES, 0, 3); g.finish(); } return c.toDataURL('image/png');
    }, [w, h, fs1, seed]);
    const f = path.join(out, name + '.png'); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); fs.writeFileSync(f + '.mcmeta', JSON.stringify({ texture: { blur: true, clamp: !['far', 'mid', 'near'].includes(name) } })); console.log(name, fs.statSync(f).size);
  }
  // Ziffern der großen Versionszahl in der Überschrift-Schrift (weiß, glatt in jeder Größe). Die Laufweiten stehen in Sky.java (DIGITS/ADV).
  const font = fs.readFileSync(FONT).toString('base64'), dig = await p.evaluate(async font => {
    const f = new FontFace('Big', 'url(data:font/ttf;base64,' + font + ')'); await f.load(); document.fonts.add(f);
    const S = '0123456789.', c = document.createElement('canvas'); c.width = 1536; c.height = 512; const g = c.getContext('2d'), adv = []; g.fillStyle = '#fff'; g.font = '700 210px Big';
    [...S].forEach((ch, i) => { const m = g.measureText(ch); adv.push(Math.round(m.width) + '/' + Math.round(m.actualBoundingBoxAscent)); g.fillText(ch, (i % 6) * 256 + 128 - m.width / 2, (i / 6 | 0) * 256 + 205); });
    return { url: c.toDataURL('image/png'), adv };
  }, font); fs.writeFileSync(path.join(out, 'digits.png'), Buffer.from(dig.url.split(',')[1], 'base64')); fs.writeFileSync(path.join(out, 'digits.png.mcmeta'), JSON.stringify({ texture: { blur: true, clamp: true } })); console.log('digits', dig.adv.join(' '));
  await b.close();
})();
