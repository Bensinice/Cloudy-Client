// Cloudy – lebender Wolkenhimmel im Banner: echte 3D-Wolken (WebGL) in den Farben des Themes. Beim Start von Minecraft fliegt die Kamera hindurch.
// Sparsam: halbe Auflösung, höchstens 30 Bilder/s, steht still, sobald das Banner nicht zu sehen ist oder das Spiel läuft. Abschaltbar in Einstellungen → Darstellung.
(function () {
  const hero = document.querySelector('.hero'), root = document.documentElement; if (!hero) return;
  const cv = document.createElement('canvas'); cv.id = 'heroSky'; cv.setAttribute('aria-hidden', 'true');
  const scrim = document.createElement('i'); scrim.className = 'skyscrim';
  const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }); if (!gl) return; // ohne WebGL bleibt das bisherige Banner
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const FS = `precision highp float;
uniform vec2 R, M; uniform float T, Z, L, N, S; uniform vec3 A, B, C;
float h(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
float dens(vec3 p, int o){
  float tower = smoothstep(.42, .78, n(vec3(p.xz * .21, 4.))) * 1.7 * smoothstep(-1.5, 3.5, p.x + (p.z - Z) * .12);
  vec3 q = p * 1.05 + vec3(T * .04, -T * .025, 0.); float f = .5 * n(q); q *= 2.03; f += .25 * n(q);
  if (o > 2) { q *= 2.02; f += .125 * n(q); q *= 2.01; f += .0625 * n(q); } else f += .094;
  return clamp((tower - .75 - p.y + 3.1 * (f - .47)) * 1.5, 0., 1.);
}
void main(){
  vec2 u = (gl_FragCoord.xy * 2. - R) / R.y;
  vec3 ro = vec3(M.x * .25, 1.25 - L * 1.05 + M.y * .12, Z), rd = normalize(vec3(u.x + M.x * .05, u.y * .92 - .2 + L * .2, 1.9));
  vec3 sun = normalize(vec3(.72, .2 + S * .22, 1.35));
  float sd = clamp(dot(rd, sun), 0., 1.), up = smoothstep(-.12, .55, rd.y);
  vec3 ink = vec3(.02, .04, .11);
  vec3 day = mix(mix(B, vec3(1), .3), mix(A, C, .3), pow(up, .8)), night = mix(mix(A, ink, .55), mix(C, ink, .9), pow(up, .7));
  vec3 sky = mix(day, night, N), glow = mix(vec3(1., .96, .88), mix(B, vec3(1), .6), N);
  sky = mix(sky, glow, min(1., pow(sd, 9.) * mix(.3, .12, N) + pow(sd, 90.) * .4 + smoothstep(.066, .062, length((rd.xy / rd.z - sun.xy / sun.z) * vec2(1., 1.087)))));
  if (N > .01 && rd.y > 0.) { vec2 g = rd.xy / rd.z * 95.; float st = h(vec3(floor(g), 7.)); sky += N * step(.985, st) * smoothstep(.45, .0, length(fract(g) - .5)) * (.65 + .35 * sin(T * 1.6 + st * 900.)) * up; }
  vec3 lit = mix(vec3(1., .99, .97), mix(B, vec3(1), .45), N), shade = mix(mix(A, vec3(.1, .2, .5), .22), mix(A, ink, .84), N);
  float top = 2.1, t = 0.; if (ro.y > top && rd.y < 0.) t = (top - ro.y) / rd.y;
  t += .1 * h(vec3(gl_FragCoord.xy, 3.)) + .5 - L * .4;
  vec4 sum = vec4(0.);
  for (int i = 0; i < 56; i++) {
    vec3 p = ro + rd * t; if (sum.a > .985 || t > 24. || (p.y > top && rd.y > 0.)) break;
    float d = dens(p, t < 11. ? 4 : 2);
    if (d > .01) {
      float dif = clamp((d - dens(p + sun * .5, 2)) * 1.1 + .12, 0., 1.);
      float k = clamp(.12 + .62 * dif + .3 * smoothstep(-1.3, 1.4, p.y), 0., 1.);
      vec3 c = mix(shade, lit, k) + glow * pow(sd, 6.) * .3 * (1. - d);
      c = mix(c, sky, 1. - exp(-.0035 * t * t)); float a = min(1., d * (.35 + .035 * t)); sum += vec4(c * a, a) * (1. - sum.a);
    }
    t += max(.11, .05 * t);
  }
  vec3 col = sky * (1. - sum.a) + sum.rgb;
  gl_FragColor = vec4(col + (h(vec3(gl_FragCoord.xy, 1.)) - .5) / 160., 1.);
}`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const U = {}; let ok = false;
  function init() {
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
    ok = gl.getProgramParameter(p, gl.LINK_STATUS); if (!ok) return;
    gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    'RMTZLNSABC'.split('').forEach(k => { U[k] = gl.getUniformLocation(p, k); });
  }
  init(); if (!ok) return;
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; }); cv.addEventListener('webglcontextrestored', () => { init(); colors(); wake(); });

  let on = true, shown = true, pair = null, raf = 0, last = 0, scale = .7, slow = 0, z = 0, launch = 0, flying = false, night = 0, landAt = 0; const time = Math.random() * 400, m = [0, 0], mt = [0, 0];
  try { on = localStorage.getItem('cloudy.sky') !== '0'; } catch {}
  const probe = document.createElement('i'); probe.style.display = 'none'; hero.appendChild(probe);
  const rgb = c => { probe.style.color = c; const v = getComputedStyle(probe).color, k = /^color\(/.test(v) ? 1 : 255; return v.replace(/^[^(]*\(\s*(srgb)?/, '').match(/[\d.]+/g).slice(0, 3).map(x => x / k); };
  function colors() {
    const cs = getComputedStyle(root); night = cs.getPropertyValue('--mode').trim() === 'dark' ? 1 : 0;
    const a = rgb(pair ? pair[1] : 'var(--accent)'), b = rgb(pair ? pair[0] : 'var(--accent2)');
    gl.uniform3fv(U.A, a); gl.uniform3fv(U.B, b); gl.uniform3fv(U.C, pair ? a : rgb('var(--accent3)'));
  }
  const visible = () => ok && on && shown && !document.hidden && hero.offsetParent && !(root.classList.contains('gaming') && !flying);
  const still = () => calm.matches || root.classList.contains('perf');
  function size() { const w = Math.max(2, Math.round(hero.clientWidth * scale)), h = Math.max(2, Math.round(hero.clientHeight * scale)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); } }
  function draw(now) {
    const hr = new Date().getHours() + new Date().getMinutes() / 60; size();
    gl.uniform2f(U.R, cv.width, cv.height); gl.uniform2f(U.M, m[0], m[1]); gl.uniform1f(U.T, time + now / 1000); gl.uniform1f(U.Z, z); gl.uniform1f(U.L, launch); gl.uniform1f(U.N, night);
    gl.uniform1f(U.S, night ? .3 : Math.max(0, Math.sin(Math.PI * (hr - 5) / 16))); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(now) {
    raf = 0; if (!visible()) return;
    const gap = now - last; if (gap < 31) { raf = requestAnimationFrame(frame); return; }
    const dt = Math.min(.1, gap / 1000); last = now;
    if (gap < 500) { slow += gap > 55 ? 1 : slow > 0 ? -.25 : 0; if (slow > 20 && scale > .25) { scale *= .75; slow = 0; } } // schwache Grafik: gröber zeichnen statt ruckeln
    if (flying && landAt && Date.now() > landAt) fly(false);
    launch += ((flying ? 1 : 0) - launch) * Math.min(1, dt * 1.6); z += dt * (.16 + launch * launch * 5.5);
    m[0] += (mt[0] - m[0]) * .06; m[1] += (mt[1] - m[1]) * .06;
    draw(now); if (!still()) raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf && visible()) raf = requestAnimationFrame(frame); }
  function apply() { const a = on && shown && ok && !root.dataset.sky; /* Cloudy Himmel zeichnet selbst */ hero.classList.toggle('sky3d', a); if (a) { if (!cv.isConnected) { hero.prepend(scrim); hero.prepend(cv); } colors(); wake(); } else { cv.remove(); scrim.remove(); } }

  // ---- Abflug: solange Minecraft lädt, zeigt das Banner den Stand aus der Spielen-Leiste groß an ----
  const fl = document.createElement('div'); fl.className = 'flight'; fl.innerHTML = '<b></b><div class="fbar"><i></i></div><small></small>'; hero.appendChild(fl);
  const dockT = document.querySelector('#dockT'), stat = document.querySelector('#status'), fill = document.querySelector('#fill'), play = document.querySelector('#play');
  const mirror = () => { if (!flying) return; fl.children[0].textContent = dockT.textContent; fl.children[2].textContent = stat.textContent; fl.querySelector('i').style.width = fill.style.width; };
  function fly(v) { if (flying === v) return; flying = v; landAt = 0; hero.classList.toggle('fly', v); mirror(); wake(); }
  if (dockT && stat && fill && play) {
    const mo = new MutationObserver(mirror); [dockT, stat].forEach(e => mo.observe(e, { childList: true, characterData: true, subtree: true })); mo.observe(fill, { attributes: true, attributeFilter: ['style'] });
    new MutationObserver(() => { if (play.disabled) { if (!root.classList.contains('gaming')) fly(true); } else fly(false); }).observe(play, { attributes: true, attributeFilter: ['disabled'] });
    window.cloudy.on('gameStart', () => { landAt = Date.now() + 6000; setTimeout(() => fly(false), 6200); }); // Minecraft-Fenster kommt: ausrollen, danach steht das Bild und die Grafikkarte gehört dem Spiel
  }

  hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(); mt[0] = (e.clientX - r.left) / r.width * 2 - 1; mt[1] = 1 - (e.clientY - r.top) / r.height * 2; });
  hero.addEventListener('pointerleave', () => { mt[0] = mt[1] = 0; });
  new MutationObserver(() => { if (cv.isConnected) { colors(); wake(); } }).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-ui', 'class', 'style'] });
  new IntersectionObserver(wake).observe(hero); new ResizeObserver(wake).observe(hero); document.addEventListener('visibilitychange', wake);
  // Startseite (home.js) meldet, ob ein eigenes Bild gewählt ist und welche Banner-Farbe gilt
  window.cloudySky = (vis, colorsPair) => { shown = vis; pair = colorsPair || null; apply(); };
  const cb = document.querySelector('#skyOn'); if (cb) { cb.checked = on; cb.onchange = () => { on = cb.checked; try { localStorage.setItem('cloudy.sky', on ? '1' : '0'); } catch {} apply(); }; }
  apply(); if (window.paintHome) window.paintHome();
})();
