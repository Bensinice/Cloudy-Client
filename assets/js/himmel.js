// Cloudy Himmel – das ganze Fenster ist ein Ort: jede Seite liegt auf einer eigenen Höhe, die Sonne ist der Startknopf, beim Laden geht es bis ins All.
// Schalter: Cloudy 2.0 (Einstellungen → Darstellung). Zeichnet höchstens 30 Bilder/s, passt die Auflösung an die Grafikkarte an und steht still, sobald das Spiel läuft.
(function () {
  const root = document.documentElement, $ = s => document.querySelector(s), ls = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const T = s => (window.t ? window.t(s) : s);
  if (!root.dataset.sky) return;
  root.dataset.layout = 'cloudy';

  // ---------- Licht: vier Tageszeiten ----------
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const LIGHT = {
    morning: { n: 'Morgen', top: '#2f6198', mid: '#8fb9cf', hor: '#ffdcc4', sun: '#fff3dd', lit: '#fff0e4', shade: '#6d88b0', num: '#173a63', stars: 0, deep: '#1b3d66', css: '#fff3dd' },
    day: { n: 'Tag', top: '#1763b8', mid: '#55a6e4', hor: '#d5effb', sun: '#fffef4', lit: '#ffffff', shade: '#6f9fd4', num: '#0f4384', stars: 0, deep: '#0d3c74', css: '#ffffff' },
    evening: { n: 'Abend', top: '#10294a', mid: '#4b7f9f', hor: '#ffbf8f', sun: '#ffe9c4', lit: '#ffc4a0', shade: '#2f4a73', num: '#fff3e6', stars: .35, deep: '#0c1f3a', css: '#ffe9c4' },
    night: { n: 'Nacht', top: '#040a1a', mid: '#0e2347', hor: '#34638f', sun: '#e6efff', lit: '#8badd9', shade: '#0b1833', num: '#e3eeff', stars: 1, deep: '#091632', css: '#dbe8ff' }
  };
  // Theme-Farbe: Helligkeit der Tageszeit bleibt, nur der Farbton wandert zum Theme (OKLCH). Hell und Dunkel behalten den natürlichen Himmel.
  const lin = v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), gam = v => { v = Math.max(0, Math.min(1, v)); return v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055; };
  const lch = c => { const [r, g, b] = c.map(lin), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b), A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s; return [.2104542553 * l + .793617785 * m - .0040720468 * s, Math.hypot(A, B), Math.atan2(B, A)]; };
  const unlch = ([L0, C, H]) => { const A = C * Math.cos(H), B = C * Math.sin(H), l = (L0 + .3963377774 * A + .2158037573 * B) ** 3, m = (L0 - .1055613458 * A - .0638541728 * B) ** 3, s = (L0 - .0894841775 * A - 1.291485548 * B) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(gam); };
  const probe = document.createElement('i'); probe.style.display = 'none'; document.body.append(probe); let banner = null;
  const css = v => { probe.style.color = v; const c = getComputedStyle(probe).color, k = /^color\(/.test(c) ? 1 : 255; return c.replace(/^[^(]*\(\s*(srgb)?/, '').match(/[\d.]+/g).slice(0, 3).map(x => x / k); };
  function tint() {
    const id = root.dataset.theme || 'light', own = st.get('accent', ''); if (banner) return css(banner); if (own) return css(own); if (['light', 'dark', 'glass'].includes(id)) return null;
    probe.dataset.theme = id; const c = css('var(--accent)'); delete probe.dataset.theme; return c;
  }
  const POWER = { top: 1, mid: .95, shade: .95, hor: .8, lit: .55, sun: .45, num: .8 };
  function palette(base) {
    const o = {}, c = tint(), a = c && lch(c); for (const k in POWER) { o[k] = rgb(base[k]); if (!a) continue; const p = lch(o[k]), w = POWER[k]; o[k] = unlch([p[0], p[1] * (1 - w) + Math.min(a[1], .19) * w * (k === 'lit' || k === 'sun' || k === 'num' ? .45 : k === 'hor' ? .7 : .62), a[2]]); }
    o.stars = base.stars; o.deep = a ? unlch([.24, Math.min(a[1], .16) * .5, a[2]]) : rgb(base.deep); o.css = a ? o.sun : rgb(base.css); o.themed = !!a; return o;
  }
  const sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

  // ---------- Echter Sonnenstand: Land + Uhrzeit des PCs ----------
  // Hauptstadt als Breite,Länge. Ohne Länge = sehr breites Land, dann kommt die Länge aus der Zeitzone des PCs.
  const LAND = Object.fromEntries('AD42.5,1.5 AE24.5,54.4 AF34.5,69.2 AG17.1,-61.8 AL41.3,19.8 AM40.2,44.5 AO-8.8,13.2 AR-34.6,-58.4 AT48.2,16.4 AU-33.9 AZ40.4,49.9 BA43.9,18.4 BB13.1,-59.6 BD23.8,90.4 BE50.8,4.4 BF12.4,-1.5 BG42.7,23.3 BH26.2,50.6 BI-3.4,29.4 BJ6.5,2.6 BN4.9,114.9 BO-16.5,-68.1 BR-23.5 BS25,-77.4 BT27.5,89.6 BW-24.7,25.9 BY53.9,27.6 BZ17.3,-88.8 CA45.4 CD-4.3,15.3 CF4.4,18.6 CG-4.3,15.3 CH46.9,7.4 CI5.3,-4 CL-33.5,-70.7 CM3.9,11.5 CN39.9,116.4 CO4.7,-74.1 CR9.9,-84.1 CU23.1,-82.4 CV14.9,-23.5 CY35.2,33.4 CZ50.1,14.4 DE51.2,10.4 DJ11.6,43.1 DK55.7,12.6 DM15.3,-61.4 DO18.5,-69.9 DZ36.8,3.1 EC-.2,-78.5 EE59.4,24.8 EG30,31.2 ER15.3,38.9 ES40.4,-3.7 ET9,38.7 FI60.2,24.9 FJ-18.1,178.4 FM6.9,158.2 FR48.9,2.4 GA.4,9.5 GB51.5,-.1 GD12.1,-61.7 GE41.7,44.8 GH5.6,-.2 GL64.2,-51.7 GM13.5,-16.6 GN9.6,-13.6 GQ3.8,8.8 GR38,23.7 GT14.6,-90.5 GW11.9,-15.6 GY6.8,-58.2 HK22.3,114.2 HN14.1,-87.2 HR45.8,16 HT18.5,-72.3 HU47.5,19 ID-6.2 IE53.3,-6.3 IL31.8,35.2 IN28.6,77.2 IQ33.3,44.4 IR35.7,51.4 IS64.1,-21.9 IT41.9,12.5 JM18,-76.8 JO31.9,35.9 JP35.7,139.7 KE-1.3,36.8 KG42.9,74.6 KH11.6,104.9 KI1.3,173 KM-11.7,43.3 KN17.3,-62.7 KP39,125.8 KR37.6,127 KW29.4,48 KZ51.2,71.4 LA18,102.6 LB33.9,35.5 LC14,-61 LI47.1,9.5 LK6.9,79.9 LR6.3,-10.8 LS-29.3,27.5 LT54.7,25.3 LU49.6,6.1 LV56.9,24.1 LY32.9,13.2 MA34,-6.8 MC43.7,7.4 MD47,28.9 ME42.4,19.3 MG-18.9,47.5 MH7.1,171.4 MK42,21.4 ML12.6,-8 MM19.8,96.1 MN47.9,106.9 MR18.1,-16 MT35.9,14.5 MU-20.2,57.5 MV4.2,73.5 MW-14,33.8 MX19.4,-99.1 MY3.1,101.7 MZ-26,32.6 NA-22.6,17.1 NE13.5,2.1 NG9.1,7.5 NI12.1,-86.3 NL52.4,4.9 NO59.9,10.8 NP27.7,85.3 NR-.5,166.9 NZ-41.3,174.8 OM23.6,58.4 PA9,-79.5 PE-12,-77 PG-9.4,147.2 PH14.6,121 PK33.7,73.1 PL52.2,21 PS31.9,35.2 PT38.7,-9.1 PW7.5,134.6 PY-25.3,-57.6 QA25.3,51.5 RO44.4,26.1 RS44.8,20.5 RU55.8 RW-1.9,30.1 SA24.7,46.7 SB-9.4,160 SC-4.6,55.5 SD15.6,32.5 SE59.3,18.1 SG1.3,103.8 SI46.1,14.5 SK48.1,17.1 SL8.5,-13.2 SM43.9,12.4 SN14.7,-17.4 SO2,45.3 SR5.9,-55.2 SS4.9,31.6 ST.3,6.7 SV13.7,-89.2 SY33.5,36.3 SZ-26.3,31.1 TD12.1,15 TG6.1,1.2 TH13.8,100.5 TJ38.6,68.8 TL-8.6,125.6 TM37.9,58.4 TN36.8,10.2 TO-21.1,-175.2 TR39.9,32.9 TT10.7,-61.5 TV-8.5,179.2 TW25,121.6 TZ-6.2,35.7 UA50.5,30.5 UG.3,32.6 US38.9 UY-34.9,-56.2 UZ41.3,69.2 VA41.9,12.5 VC13.2,-61.2 VE10.5,-66.9 VN21,105.8 VU-17.7,168.3 WS-13.8,-171.8 XK42.7,21.2 YE15.4,44.2 ZA-25.7,28.2 ZM-15.4,28.3 ZW-17.8,31'.split(' ').map(x => [x.slice(0, 2), x.slice(2).split(',').map(Number)]));
  const guess = () => { try { const r = new Intl.Locale(navigator.language).region; return LAND[r] ? r : 'DE'; } catch { return 'DE'; } };
  let land = ls('cloudy.land', ''); if (!LAND[land]) land = guess();
  const RAD = Math.PI / 180, wrap = a => ((a + 540) % 360 + 360) % 360 - 180;
  // Höhe (el) und Himmelsrichtung der Sonne in Grad, rel/mrel = seitlicher Abstand zur Bildmitte für Sonne und Mond (Blick nach Süden, auf der Südhalbkugel nach Norden)
  function sunAt(t, lat, lon) {
    const d = t / 864e5 - 10957.5, g = (357.529 + .98560028 * d) * RAD, l = (280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD, dec = Math.asin(Math.sin(e) * Math.sin(l));
    const H = ((280.46062 + 360.98564737 * d + lon) % 360) * RAD - Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), p = lat * RAD;
    const el = Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H)) / RAD, az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(p) - Math.sin(p) * Math.cos(H)) / RAD;
    return { el, rel: wrap(az - (p >= dec ? 180 : 0)), mrel: wrap(az + 180 - (p >= -dec ? 180 : 0)) }; // shortcut: Mond steht immer gegenüber der Sonne (Vollmond), echte Mondphasen erst, wenn sie jemand will
  }
  window.cloudySunAt = sunAt;
  // Derselbe Himmel im Spiel: Farben und Sonnenstand an die Mod geben (nur bei Änderung)
  let sent = ''; function toGame() {
    if (lapse >= 0) return; const hx = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join(''), r = v => Math.round(v * 100) / 100, w = innerWidth, x = (geo.sun[0] * innerHeight + w) / 2, left = geo.left || 236;
    const o = { on: true, c: [L.top, L.mid, L.hor, L.css, L.lit, L.deep, L.num].map(hx), stars: r(L.stars), moon: !!geo.moon, low: r(geo.low), b: r(geo.b), x: r(.3 + .65 * (x - left) / Math.max(1, w - left)), y: r((1 - geo.sun[1]) / 2) }, j = JSON.stringify(o);
    if (j !== sent) { sent = j; try { window.cloudy.clientCfg({ sky2: o }); } catch {} }
  }
  const FIXED = { morning: { el: 4, rel: -55 }, day: { el: 38, rel: 15 }, evening: { el: 3, rel: 45 }, night: { el: -32, mrel: 35 } };
  let mode = ls('cloudy.light', 'auto'), lapse = -1, sunNow = FIXED.day; // lapse = Stunden im Zeitraffer, -1 = echte Zeit
  // Anschluss fuer Zusatzeffekte (y1sky.js): Mondphase, Milchstrasse, Luecken im Wolkenmeer, Wolkenmenge, Weltraum-Hoehe, eigene Farben
  const SX = window.cloudySkyX = { moon: .5, milky: 0, gap: 0, clouds: 0, up: 0, sun: null, pal: null, sunAt, wake: () => wake(), light: () => light(), left: () => geo.left || 236, land: () => { const [a, b] = LAND[land], n = new Date(); return [a, b ?? -n.getTimezoneOffset() / 4]; }, now: () => sunNow, busy: () => up || intro >= 0 || lapse >= 0, level: () => level };
  function look() {
    if (SX.sun && lapse < 0) return SX.sun;
    if (lapse < 0 && FIXED[mode]) return FIXED[mode];
    const [lat, lon] = LAND[land], n = new Date(), off = Math.max(new Date(n.getFullYear(), 0, 1).getTimezoneOffset(), new Date(n.getFullYear(), 6, 1).getTimezoneOffset());
    return sunAt(lapse < 0 ? +n : new Date(n.getFullYear(), n.getMonth(), n.getDate(), 5).getTime() + lapse * 36e5, lat, lon ?? -off / 4);
  }
  // Mischt die vier Farbwelten stufenlos nach Sonnenhöhe: Nacht unter -10°, Dämmerung um 0°, voller Tag ab 12°
  function blend(s) {
    const day = sm(4, 12, s.el), night = 1 - sm(-10, -1, s.el), pm = sm(-15, 15, s.rel ?? 0), low = 1 - day - night, w = { morning: low * (1 - pm), day, evening: low * pm, night }, key = Object.keys(w).reduce((a, k) => (w[k] > w[a] ? k : a));
    if (w[key] > .999) return { ...palette(LIGHT[key]), key, pure: true };
    const p = Object.keys(w).filter(k => w[k] > .001).map(k => [w[k], palette(LIGHT[k])]), o = { key, themed: p[0][1].themed, stars: p.reduce((a, [v, q]) => a + v * q.stars, 0) };
    for (const c of ['top', 'mid', 'hor', 'sun', 'lit', 'shade', 'deep', 'css']) o[c] = [0, 1, 2].map(i => p.reduce((a, [v, q]) => a + v * q[c][i], 0));
    const dark = pm < .5 ? sm(.67, .69, w.morning + w.day) : sm(.18, .2, w.day), A = palette(LIGHT[pm < .5 || day > .5 ? 'day' : 'morning']).num, B = palette(LIGHT[night > .5 ? 'night' : 'evening']).num; o.num = A.map((v, i) => B[i] + (v - B[i]) * dark); return o; // Zahl wechselt in kurzer Zeit von hell zu dunkel, damit sie nie grau im Himmel verschwindet
  }
  function own(o) { const p = SX.pal; if (!p) return o; const q = { ...o, pure: false, themed: true, stars: p.stars }; q.top = rgb(p.top); q.mid = rgb(p.mid); q.hor = rgb(p.hor); q.lit = rgb(p.lit); const l = c => .3 * c[0] + .59 * c[1] + .11 * c[2]; q.shade = q.lit.map((v, i) => v * .45 + q.top[i] * .4); q.deep = q.top.map(v => v * .42); q.num = l(q.mid) > .5 ? q.top.map(v => v * .55) : [.93, .96, 1]; q.sun = l(q.hor) > .75 ? [1, .99, .94] : q.hor.map(v => .6 + v * .4); q.css = q.sun; return q; }
  let L = own(blend(look())); const cur = { ...L };
  function light() {
    sunNow = look(); L = own(blend(sunNow)); root.dataset.light = L.key; const hex = c => 'rgb(' + c.map(v => Math.round(v * 255)) + ')';
    { const i = palette(LIGHT.evening); root.style.setProperty('--icon1', hex(i.mid.map((v, k) => (v + i.top[k]) / 2))); root.style.setProperty('--icon2', hex(i.hor)); } /* App-Symbol: Abendhimmel in der Theme-Farbe */
    for (const [k, v] of [['--sun', L.css], ['--deep', L.deep]]) L.themed || !L.pure ? root.style.setProperty(k, hex(v)) : root.style.removeProperty(k);
    const b = $('#themeBtn'); if (b) b.title = T('Licht') + ': ' + (LIGHT[mode] ? T(LIGHT[mode].n) : T('Echte Sonne')); place(); toGame(); wake();
  }

  // ---------- Höhen: Reihenfolge der Seitenleiste, oben = hoch ----------
  const ALT = [12000, 9400, 7600, 5800, 4100, 2600, 1200, 0], CAM = [1.75, 1.2, .75, .3, -.2, -.9, -2.9, -4.05], PITCH = [-.16, .02, .0, .04, .08, .16, .24, .2];
  const navs = [...document.querySelectorAll('.nav')], calm = matchMedia('(prefers-reduced-motion: reduce)'), still = () => weak || calm.matches || root.classList.contains('perf');
  let weak = false, level = 0, y = CAM[0], pitch = PITCH[0], alt = ALT[0], vel = 0;

  // ---------- Bild ----------
  const cv = document.createElement('canvas'); cv.id = 'hz'; cv.setAttribute('aria-hidden', 'true'); document.body.prepend(cv);
  const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  const FS = `precision highp float;
uniform vec2 R, M, Sp, Tc, Th; uniform float T, Z, Y, W, K, Sr, Dt, St, Ho, Fv, Ph, Dz, Po, Dk, Li, Lx, Wp, Fl, Sb, Mo, Lw, Mp, Mw, Gp, Cl; uniform vec3 top, mid, hor, sunC, lit, shade, num; uniform sampler2D tx;
const float F = 1.9;
float h(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 q){ float f = .5 * n(q); q *= 2.03; f += .25 * n(q); q *= 2.02; f += .125 * n(q); q *= 2.01; return f + .0625 * n(q); }
float dens(vec3 p, bool fine){
  float far = smoothstep(4.5, 11., p.z - Z), tower = smoothstep(.45, .8, n(vec3(p.xz * .19, 4.))) * 1.9 * far;
  vec3 q = p * .95 + vec3(T * .035, -T * .02, 0.); float f = .5 * n(q); q *= 2.03; f += .25 * n(q);
  if (fine) { q *= 2.02; f += .125 * n(q); q *= 2.01; f += .0625 * n(q); q *= 2.03; f += .03 * n(q); } else f += .109;
  tower += 1.3 * Ho * smoothstep(2., 3.6, p.z - Z) * (1. - smoothstep(4.6, 5.8, p.z - Z)) * smoothstep(.34, .74, n(vec3(p.xz * .55, 2.)));
  if (Gp > 0.) tower -= Gp * 2.6 * smoothstep(.3, .52, n(vec3(p.xz * vec2(.42, .2), 9.)));
  return clamp((tower * (1. + Dk * .5) + Cl + Dk * .25 - .72 - p.y + 3. * (f - .485)) * 1.5, 0., 1.) * smoothstep(-2.1, -1.35, p.y + .5 * f);
}
vec3 stars(vec2 g, float k){ g *= 95.; float s = h(vec3(floor(g), 7.)); return vec3(k * step(.982, s) * smoothstep(.42, .0, length(fract(g) - .5)) * (.7 + .3 * sin(T * 1.7 + s * 900.)) * fract(s * 517.)); }
// Sonne: kleiner heller Kern mit weichem Schein, am Horizont orange mit Farbverlauf. Mond: matte Scheibe mit Flecken, kaum Schein.
vec3 orb(vec2 d){ vec2 q = d / Sr; vec3 s = mix(mix(sunC, vec3(1.), .8 - .5 * dot(q, q)), mix(vec3(1., .6, .36), vec3(1., .93, .74), smoothstep(-1., .7, q.y)), Lw);
  float sea = smoothstep(.42, .66, fbm(vec3(mat2(.8, .6, -.6, .8) * q * 1.5 + 5.3, 1.7)) + .06); return mix(s, mix(vec3(.97, .98, 1.), vec3(.68, .75, .87), sea) * (1. - .22 * dot(q, q)), Mo); }
// Mondphase: Kugel, von der Seite beleuchtet (Mp = 0 Neumond, .5 Vollmond)
float moonlit(vec2 d){ if (Mo < .5 || abs(Mp - .5) < .01) return 1.; vec2 q = mat2(.94, .34, -.34, .94) * d / Sr; float a = Mp * 6.28318, z = sqrt(max(0., 1. - dot(q, q))); return .05 + .95 * smoothstep(-.05, .13, q.x * sin(a) - z * cos(a)); }
// Milchstraße: breites, weiches Band mit dunklen Staubstreifen
vec3 milky(vec2 g){ vec2 q = mat2(.79, .61, -.61, .79) * (g - vec2(.1, .42)); float w = q.y + .07 * sin(q.x * 3.), b = exp(-w * w * 16.); if (b < .02) return vec3(0.); float f = fbm(vec3(q * vec2(2.4, 5.) + 3., .5)), dk = smoothstep(.42, .66, fbm(vec3(q * vec2(3.2, 9.) + 11., 2.))) * exp(-w * w * 90.); vec3 c = mix(vec3(.42, .55, .9), vec3(.95, .82, .78), exp(-w * w * 60.)); return c * b * (.12 + .5 * f * f * 1.6) * (1. - .75 * dk) + stars(q * 2.3, .55 * b) + stars(q * 1.6 + 4., .4 * b); }
vec3 heaven(vec3 rd, vec2 d, float low, float disc){
  float e = rd.y, sl = length(d); vec3 sky = mix(hor, mid, smoothstep(-.02, .2, e)); sky = mix(sky, top, smoothstep(.12, .52, e)); sky = mix(sky, hor * .9, smoothstep(.0, -.3, e) * .5);
  float wide = length(d * vec2(1. - .45 * Lw, 1.)), g = (exp(-max(0., sl / Sr - .95) * 1.7) * .62 * Ho + exp(-wide * 3.) * .34) * Sb * (1. - .72 * Mo) * (1. - Mo * (1. - moonlit(d)) * .5 * smoothstep(1.04, .96, sl / Sr)) * mix(1., .35 + .65 * (.5 - .5 * cos(Mp * 6.28318)), Mo);
  sky = mix(sky, mix(sunC, vec3(1., .72, .45), Lw * .55), clamp(g, 0., 1.) * (1. - low * .6)); return mix(sky, orb(d), disc * moonlit(d));
}
// Lichtstreifen, die vom Fluchtpunkt wegschießen
float streaks(vec2 d, float dens0, float speed){ float a = atan(d.y, d.x) * 38., r = log(length(d) + .02), o = 0.; for (int i = 0; i < 2; i++) { float c = floor(a), k = h(vec3(c, float(i), 2.)); float l = fract(r * .55 - T * speed * (.6 + k) + k * 9.); o += step(1. - dens0, k) * smoothstep(.5, .0, abs(fract(a) - .5)) * smoothstep(.55, 1., l) * smoothstep(1., .985, l); a = a * 1.7 + 11.; } return o * smoothstep(.08, .6, length(d)); }
void main(){
  vec2 u0 = (gl_FragCoord.xy * 2. - R) / R.y, u = u0; float jit = h(vec3(gl_FragCoord.xy, 3.));
  vec2 dv = u - Sp; float ring = 0.; if (Ph > 0. && Ph < 3.) { float rr = Ph * Ph * .9 + Ph * .5; ring = exp(-pow((length(dv) - rr) * 6., 2.)) * exp(-Ph * 1.3); u -= normalize(dv) * ring * .09; } // Druckwelle verbiegt das Bild
  vec2 dr = M * vec2(.3, .12); /* Kamera kreist um die Zahl: Wolken bewegen sich, die Zahl bleibt stehen */
  vec3 ro = vec3(dr.x, Y + dr.y, Z), rd = normalize(vec3(u - dr * F / 5.4 + vec2(0., W), Fv));
  vec3 sun = normalize(vec3(Sp.x, Sp.y + W, F)); float sl = length(Sp - u), low = smoothstep(-1.3, -2.6, Y), e = rd.y;
  float aur = exp(-sl * 1.55) * Sb * (1. - .7 * Mo), ball = smoothstep(Sr * 1.03, Sr * mix(.78, .92, max(Lw * .6, Mo)), sl) * max(Ho, step(.2, K)) * Sb, disc = ball * smoothstep(-.05, .06, e);
  vec3 sky = heaven(rd, u - Sp, low, disc * (1. - low)); sky += stars(rd.xy / rd.z, St * smoothstep(.05, .4, e) * (1. - low) * (1. - ball * Mo)); if (Mw > .01) sky += milky(rd.xy / rd.z) * Mw * St * smoothstep(.0, .3, e) * (1. - low) * (1. - ball * Mo);
  vec3 gloom = vec3(.045, .058, .085); sky = mix(sky, gloom + sky * .1, Dk);
  float bolt = 0., bx = 0.;
  if (Li > .01) { bx = Lx + (n(vec3(u.y * 2.2, Lx * 9., 1.)) - .5) * .7 + (n(vec3(u.y * 11., Lx * 5., 2.)) - .5) * .13; float w = abs(u.x - bx), b2 = abs(u.x - bx - (.55 - u.y) * .5 * sign(Lx) - (n(vec3(u.y * 9., Lx, 6.)) - .5) * .16);
    bolt = (.006 / (w + .003) + .0022 / (b2 + .003) * step(u.y, .55) * smoothstep(-.3, .1, u.y)) * Li * smoothstep(-.75, -.45, u.y); sky += vec3(.72, .84, 1.) * (min(bolt, 2.5) + Li * .16); }
  vec3 col = sky;
  // Ruhiges Meer unter den Wolken: spiegelt Himmel und Horizontlicht
  if ((Y < -1.2 || Gp > .01) && e < 0.) {
    float t = (ro.y + 5.1) / -e; vec3 p = ro + rd * t; float fade = 1. / (1. + t * .16); vec2 w = p.xz * vec2(.9, 1.5);
    vec2 g = vec2(n(vec3(w, T * .55)) - n(vec3(w + vec2(.35, 0.), T * .55)), n(vec3(w * 1.1 + 7., T * .5)) - n(vec3(w * 1.1 + vec2(7., 7.35), T * .5)));
    g += .45 * vec2(n(vec3(w * 4.3, T * 1.1)) - n(vec3(w * 4.3 + vec2(.4, 0.), T * 1.1)), n(vec3(w * 4.7 + 3., T)) - n(vec3(w * 4.7 + vec2(3., 3.4), T)));
    vec3 N = normalize(vec3(g.x * .5 * fade, 1., g.y * .75 * fade)), rf = reflect(rd, N); rf.y = abs(rf.y); vec2 ur = rf.xy / max(rf.z, .05) * F - vec2(0., W);
    float fr = .1 + .9 * pow(1. - clamp(dot(N, -rd), 0., 1.), 4.); vec3 deep = mix(shade * .42, top * .5, .4);
    col = mix(deep, heaven(rf, (ur - Sp) * vec2(1.6, .45), .35, 0.), fr); col += sunC * pow(clamp(1. - abs(ur.x - Sp.x) * .85, 0., 1.), 5.) * smoothstep(.55, .95, n(vec3(p.xz * vec2(2.2, 5.), T * 1.3))) * .5 * Sb * exp(-t * .03); col = mix(col, sky, 1. - exp(-t * t * .0011));
  }
  float sp = smoothstep(.2, .5, K);
  if (sp < 1.) {
    float hi = 2.1 + Dk, lo = -2.1, t = 0.; if (ro.y > hi && e < 0.) t = (hi - ro.y) / e; if (ro.y < lo && e > 0.) t = (lo - ro.y) / e;
    float base = t; t += .25 + .11 * jit; vec4 sum = vec4(0.); float tt = Dt / rd.z; bool put = Dt < .05 || Ho < .01 || Dz > .99; vec3 cl = mix(lit, vec3(.47, .53, .64), Dk * .9), cs = mix(shade, gloom * .85, Dk * .92);
    for (int i = 0; i < 72; i++) {
      if (!put && t > tt) { put = true; vec2 q = ((ro + rd * tt).xy - Tc) / Th; if (abs(q.x) < 1. && abs(q.y) < 1.) { float mist = 1.; if (Dz > 0.) mist = smoothstep(0., .22, fbm(vec3(q * vec2(9., 4.) + vec2(0., -Dz * 2.), Dz)) * .75 + .3 - Dz * 1.25); float a = texture2D(tx, q * .5 + .5).a * smoothstep(.05, 1.2, Dt) * Ho * mist; vec3 nc = num * (.82 + .18 * smoothstep(-1., 1., q.y)) + sunC * (exp(-sl * 2.2) * .14 * Sb + (1. - mist) * .4); sum += vec4(nc * a, a) * (1. - sum.a); } }
      vec3 p = ro + rd * t; if (sum.a > .985 || t > 40. || (put && p.y > hi && e > 0.) || (put && p.y < lo && e < 0.)) break;
      float d = dens(p, t - base < 13.);
      if (d > .01) {
        float dif = clamp((d - dens(p + sun * .55, false)) * 1.15 + .1, 0., 1.);
        vec3 c = mix(cs, cl, clamp(.08 + .62 * dif + .34 * smoothstep(-1.3, 1.5, p.y), 0., 1.));
        c += sunC * exp(-sl * 1.9) * (1. - d) * .3 * Sb * (1. - .6 * Mo) * (1. - Dk); if (Li > .01) c += vec3(.55, .68, .95) * Li * exp(-abs(u.x - bx) * 1.8) * (.35 + .9 * (1. - d)); c *= 1. - .25 * low; c = mix(c, mix(sky, mix(hor, gloom, Dk), .4), 1. - exp(-(.0021 + .003 * low) * t * t));
        float a = min(1., d * (.3 + .05 * t)) * (1. - smoothstep(16., 40., t)); sum += vec4(c * a, a) * (1. - sum.a);
      }
      t += max(.105, .045 * (t - base * .75));
    }
    col = col * (1. - sum.a) + sum.rgb;
  }
  // All: Planet unter dir, dünne Lufthülle
  if (K > .2) {
    float up = 1. - .42 * smoothstep(.3, 1., K); vec3 ce = vec3(0., -9.2 + 1.15 * up, 6.5); float Rp = 8.; vec3 r2 = normalize(vec3(u.x, u.y - .05, Fv)); float b = dot(r2, ce), d2 = dot(ce, ce) - b * b, q = Rp * Rp - d2, lim = sqrt(d2) - Rp;
    float band = fbm(vec3(r2.xy * 3., 2.)); vec3 sc = mix(top * .25, vec3(.004, .007, .018), smoothstep(.3, .75, K)) + stars(r2.xy / r2.z, 1.) + mix(mid, sunC, band) * smoothstep(.45, .8, band) * exp(-pow((u.y - u.x * .45 - .25) * 1.6, 2.)) * .16; sc = mix(sc, sunC, clamp(exp(-max(0., sl / Sr - .95) * 1.7) * .45 * Sb * (1. - .7 * Mo) + aur * .1, 0., 1.)); sc = mix(sc, orb(u - Sp), ball * moonlit(u - Sp));
    vec3 air = mix(mid, vec3(.45, .75, 1.), .5); sc += air * exp(-max(lim, 0.) * 4.5) * .85 * step(q, 0.);
    if (q > 0.) { vec3 P = r2 * (b - sqrt(q)), N = normalize(P - ce); vec3 m = N * 5. + vec3(T * .006, 0., Z * .02); float cl = smoothstep(.46, .68, fbm(m + 1.6 * fbm(m * 1.7))), lg = clamp(dot(N, normalize(vec3(sun.x, .55, -.25))), 0., 1.);
      sc = mix(mix(shade * .35, mid * .55, .6), lit * .95, cl) * (.18 + 1.05 * lg); sc = mix(sc, air, pow(1. - clamp(dot(N, -r2), 0., 1.), 3.) * .85); }
    col = mix(col, sc, sp);
  }
  // Portal: reißt aus der Sonne auf und wird zum Tunnel
  if (Po > .001) {
    vec2 d = u - Sp * (1. - .0 * Po); float rr = length(d), a = atan(d.y, d.x), open = mix(Sr * .98, 3.6, Po * Po), edge = open * (1. + .16 * (n(vec3(cos(a) * 2.4, sin(a) * 2.4, T * 1.6)) - .5) * (1. - Po));
    float inp = smoothstep(edge, edge - .035, rr), dep = .42 / (rr + .05), tw = a + dep * .9 + T * .5; vec3 q = vec3(cos(tw) * 1.7, sin(tw) * 1.7, dep * 1.5 + T * (1.1 + 2.6 * Po));
    float v = fbm(q + 1.5 * fbm(q * 1.25 + 4.)), fil = pow(1. - abs(v * 2. - .98), 9.); vec3 pc = mix(vec3(.05, .01, .14), vec3(.4, .1, .85), smoothstep(.32, .72, v)); pc += vec3(.95, .55, 1.) * fil * .9; pc *= .35 + .9 * smoothstep(.0, 1.1, rr);
    pc = mix(pc, sunC, exp(-max(0., rr - Sr) * 6.) * .85); pc = mix(pc, sunC, smoothstep(Sr + 2.5 / R.y, Sr - 1.5 / R.y, rr));
    vec2 g = vec2(a * 7.64, log(rr + .001) * 6. - T * (2.2 + 3. * Po)), id = floor(g); vec2 fg = abs(fract(g) - .5); pc += vec3(.8, .45, 1.) * step(.9, h(vec3(id, 3.))) * step(max(fg.x, fg.y), .13 + .12 * h(vec3(id, 4.))) * smoothstep(.2, .7, rr);
    col = mix(col, pc, inp); col += vec3(.75, .4, 1.) * exp(-abs(rr - edge) * 16.) * (1. - Po) * .9;
  }
  if (Dk > .02) { vec2 g = vec2(u.x + u.y * .16, u.y) * vec2(62., 1.7) + vec2(0., T * 7.); float c = h(vec3(floor(g), 5.)); col += vec3(.6, .7, .85) * step(.86, c) * smoothstep(.5, .1, abs(fract(g.x) - .5)) * smoothstep(.0, .5, fract(g.y)) * smoothstep(1., .6, fract(g.y)) * .16 * Dk; }
  if (Wp > .01) col += mix(vec3(1.), sunC, .5) * streaks(u - Sp * .6, .12 + .3 * Wp, 1.4 + 1.6 * Wp) * Wp;
  col += sunC * ring * .55; col = mix(col, vec3(1., .985, .96), clamp(Fl * (1.15 - .25 * length(u0 - Sp)), 0., 1.));
  float v = length(u0 * vec2(.55, .8)); col *= 1. - .16 * smoothstep(.6, 1.5, v);
  gl_FragColor = vec4(col + (jit - .5) / 130., 1.);
}`;
  let U = {}, ok = false, tex = null;
  function init() {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn('Himmel', gl.getShaderInfoLog(o)); return o; }, p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); ok = gl.getProgramParameter(p, gl.LINK_STATUS); if (!ok) return;
    gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    U = {}; 'R,M,Sp,Tc,Th,T,Z,Y,W,K,Sr,Dt,St,Ho,Fv,Ph,Dz,Po,Dk,Li,Lx,Wp,Fl,Sb,Mo,Lw,Mp,Mw,Gp,Cl,top,mid,hor,sunC,lit,shade,num,tx'.split(',').forEach(k => { U[k] = gl.getUniformLocation(p, k); });
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  if (gl) init(); root.dataset.sky = ok ? '1' : 'flat'; // ohne WebGL: ruhiger Farbverlauf, Zahl als normaler Text
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; }); cv.addEventListener('webglcontextrestored', () => { init(); word = ''; layout(); });

  // ---------- Startseite: Sonne = Startknopf, Version = Zahl im Himmel ----------
  const homeP = $('#p-home'), hero = $('.hero'), sunB = $('#heroPlay'), numB = hero.querySelector('[data-go=versions]'), play = $('#play'); sunB.classList.add('hzsun'); numB.classList.add('hznum');
  const fl = document.createElement('div'); fl.className = 'hzfl'; fl.setAttribute('role', 'status'); fl.innerHTML = '<b></b><span></span>'; hero.append(fl);
  const tc = document.createElement('canvas'); tc.width = 2048; tc.height = 512; let word = '', ratio = 4; const D0 = 5.4, geo = { sun: [0, 0], r: .2, c: [0, 0], h: [1, .25], b: 1, moon: 0, low: 0 };
  // Sucht im gezeichneten Schriftzug die breiteste ebene Fläche ganz oben (z. B. das Dach der 1 oder 4): dort steht der Skin. Ergebnis: Mitte und Breite in Textur-Pixeln
  function spot(g, wd) {
    const W = Math.ceil(wd), d = g.getImageData(0, 0, W, 512).data, top = new Int16Array(W).fill(999); for (let x = 0; x < W; x += 2) for (let y0 = 0; y0 < 512; y0 += 2) if (d[(y0 * W + x) * 4 + 3] > 128) { top[x] = top[x + 1] = y0; break; }
    const min = Math.min(...top); const flat = []; let from = 0; for (let x = 1; x <= W; x++) { if (x < W && Math.abs(top[x] - top[from]) <= 1) continue; const w = x - from; if (top[from] <= min + 16) flat.push({ x: from + w / 2, w, y: top[from] }); from = x; } const wide = Math.max(...flat.map(f => f.w)); return flat.find(f => f.w > wide * .55); // die erste, die breit genug ist: links, weg von der Sonne
  }
  function layout() {
    const w = innerWidth, hh = innerHeight, narrow = w < 980 || ls('cloudy.layout', '') === 'compact', left = narrow ? 96 : 236, v = intro >= 0 ? 'Cloudy' : String((typeof version !== 'undefined' && version && bvr(version)) || 'Cloudy'), full = intro < 0 && typeof version !== 'undefined' && version ? iname(version) : v;
    if (v !== word && ok) { word = v; const g = tc.getContext('2d'); g.clearRect(0, 0, 2048, 512); g.font = '800 400px Unbounded'; g.letterSpacing = '-14px'; const m = g.measureText(v), k = Math.min(1, 1960 / m.width); g.font = `800 ${400 * k}px Unbounded`; g.letterSpacing = -14 * k + 'px'; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; const wd = g.measureText(v).width; g.fillText(v, 0, 440); ratio = wd / (300 * k); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tc); tc.k = k; tc.w = wd; tc.spot = spot(g, wd); }
    root.classList.toggle('hzrail', narrow);
    const px = Math.min(w - left - 40, hh * .26 * ratio), cap = px / ratio, base = Math.min(hh * .755, hh - 168); // px = Breite der Zahl, cap = Höhe der Ziffern
    const ux = x => (x * 2 - w) / hh, uy = q => (hh - q * 2) / hh, F = 1.9, s = px / (tc.w || px);
    const cx = left + 1024 * s, cy = base + (256 - 440) * s;
    geo.c = [ux(cx) * D0 / F, (uy(cy) + PITCH[0]) * D0 / F + CAM[0]]; geo.h = [2048 * s / hh * D0 / F, 512 * s / hh * D0 / F];
    const st = root.style; st.setProperty('--nx', left + 'px'); st.setProperty('--ny', base - cap + 'px'); st.setProperty('--nw', px + 'px'); st.setProperty('--nh', cap + 'px');
    const sp = tc.spot || { x: px / s / 4, w: 200, y: 140 }, feet = 74; /* Fußbreite der Figur bei Größe 1 */ st.setProperty('--fx', left + sp.x * s + 'px'); st.setProperty('--fy', base + (sp.y - 440) * s + 'px'); st.setProperty('--sk', Math.max(.2, Math.min(.75, (base - cap - 150) / 375, sp.w * s * .92 / feet)).toFixed(3)); numB.setAttribute('aria-label', T('Version wechseln') + ' ' + full); numB.dataset.v = v; geo.left = left; place(); foot(); fitHi(); wake();
  }
  // Begrüßung bleibt einzeilig: lange Namen werden kleiner geschrieben, statt auf die Zeile darunter zu rutschen
  const hi = $('#hi');
  function fitHi() { if (!hi) return; hi.style.fontSize = ''; const r = hi.getBoundingClientRect(), nb = $('#newsBtn'), end = (nb && nb.offsetWidth ? nb.getBoundingClientRect().left : innerWidth - 150) - 24, room = end - r.left; if (r.width && hi.scrollWidth > room) hi.style.fontSize = Math.max(15, parseFloat(getComputedStyle(hi).fontSize) * room / hi.scrollWidth * .985) + 'px'; hi.style.maxWidth = room + 'px'; }
  if (hi) new MutationObserver(fitHi).observe(hi, { childList: true, characterData: true, subtree: true });
  // Sonne oder Mond an die richtige Stelle setzen; seitlich nur rechts der Begrüßung, damit nichts den Text überstrahlt
  function place() {
    const s = sunNow, moon = s.el < -7.5, el = moon ? -s.el : s.el, w = innerWidth, hh = innerHeight, left = geo.left || 236;
    const x = left + (w - left) * (.71 + .2 * Math.max(-1, Math.min(1, (moon ? s.mrel : s.rel) / 100))), y = hh * (el > 0 ? .41 - .28 * (1 - Math.exp(-el / 30)) : .41 - .012 * el);
    geo.low = moon ? 0 : 1 - sm(1, 9, el); geo.moon = moon ? 1 : 0; geo.b = moon ? sm(8, 13, el) : sm(-7, -1, el); geo.r = Math.min(150, hh * (moon ? .1 : .1 + .02 * geo.low)) / hh; geo.sun = [(x * 2 - w) / hh, (hh - y * 2) / hh];
    root.style.setProperty('--sx', x + 'px'); root.style.setProperty('--sy', y + 'px');
  }

  // Skin mit den Füßen genau auf die Oberkante der Zahl stellen (Figur und Cosmetics sind unterschiedlich hoch)
  const skin = $('#heroSkin'); let footT = 0;
  function foot() { // Fußpunkt der Figur in ihrem 230×330-Kasten: rein relativ gemessen, also unabhängig von Seitenwechsel, Fenstergröße und Animation
    clearTimeout(footT); footT = setTimeout(() => { if (!skin) return; const st = root.style; if (skin.querySelector('canvas')) { st.setProperty('--ft', (skin._feet || .93) * 330 + 'px'); st.setProperty('--fcx', (skin._cx || .5) * 230 + 'px'); return; }
      const k = skin.getBoundingClientRect(), b = [...skin.querySelectorAll('*')].map(e => e.getBoundingClientRect()).filter(r => r.width && r.height).reduce((a, r) => Math.max(a, r.bottom), 0); st.setProperty('--fcx', '115px'); if (k.height && b && !up) st.setProperty('--ft', (b - k.top) / k.height * 330 - 3 + 'px'); }, 60); }
  if (skin) new MutationObserver(foot).observe(skin, { childList: true });

  // Die Zahl liegt im Himmelsbild und muss beim Scrollen mitwandern; weiter unten übernimmt die Leiste den Startknopf
  homeP.addEventListener('scroll', () => { root.classList.toggle('hzscr', homeP.scrollTop > innerHeight * .4); wake(); }, { passive: true });

  // ---------- Bildschleife ----------
  let real = 0, raf = 0, last = 0, scale = 1, slow = 0, good = 0, ups = 0, z = 0, K = 0, Kt = 0, up = false, shift = 0, home = 1, kind = 'space', ph = 0, dz = 0, po = 0, dk = 0, li = 0, lx = .4, warp = 0, fin = -1, fl0 = 0, fov = 1.9, nextBolt = 0, demo = null, intro = -1, sunUp = 1, bootY = 0, time = Math.random() * 300; const m = [0, 0], mt = [0, 0];
  const run = () => ok && !document.hidden && !(root.dataset.own && home === 1 && !up) && !(root.classList.contains('gaming') && !up);
  function size() { const w = innerWidth, hh = innerHeight, k = weak ? Math.min(devicePixelRatio || 1, Math.sqrt(1.4e6 / (w * hh))) : Math.min(1, Math.sqrt(6.5e5 / (w * hh))) * scale, /* Standbild: wird nur einmal gezeichnet, deshalb ganz scharf */ a = Math.max(2, w * k | 0), b = Math.max(2, hh * k | 0); if (cv.width !== a || cv.height !== b) { cv.width = a; cv.height = b; gl.viewport(0, 0, a, b); } }
  function draw() {
    size(); const f = (k, v) => gl.uniform1f(U[k], v), f2 = (k, v) => gl.uniform2f(U[k], v[0], v[1]);
    f2('R', [cv.width, cv.height]); f2('M', m); f('T', time); f('Z', z); const space = kind === 'space' || !up && K > 0; f('Y', y + bootY + (space ? Math.min(K, .4) * 6 : 0)); f('Fv', fov); f('Ph', ph); f('Dz', dz); f('Po', po); f('Dk', dk); f('Li', li); f('Lx', lx); f('Wp', warp); f('Fl', fl0); f('W', pitch); f('K', space ? K : 0); f('Sr', geo.r); f('Dt', D0 - shift); f('St', cur.stars); f('Ho', home);
    f2('Sp', [geo.sun[0], geo.sun[1] + (PITCH[0] - pitch) + (CAM[0] - y) * .12 - (1 - sunUp) * 1.1]); f('Sb', geo.b); f('Mo', geo.moon); f('Lw', geo.low); f('Mp', SX.moon); f('Mw', SX.milky); f('Gp', SX.gap); f('Cl', SX.clouds); f2('Tc', [geo.c[0], geo.c[1] + homeP.scrollTop * 2 / innerHeight * D0 / 1.9]); f2('Th', geo.h);
    for (const [k, q] of [['top', 'top'], ['mid', 'mid'], ['hor', 'hor'], ['sunC', 'sun'], ['lit', 'lit'], ['shade', 'shade'], ['num', 'num']]) gl.uniform3fv(U[k], cur[q]); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // Himmel ohne Schrift als Bild in Wunschgröße (für ein Hintergrundbild), und der Ort der Sonne für die Zusatzeffekte
  window.cloudySunXY = () => (ok && !geo.moon && geo.b > .2 ? { x: (geo.sun[0] * innerHeight + innerWidth) / 2, y: (1 - geo.sun[1]) / 2 * innerHeight, r: geo.r * innerHeight / 2 } : null);
  window.cloudySkyShot = async (w, h) => {
    if (!ok || !gl) return null; const max = Math.min(...gl.getParameter(gl.MAX_VIEWPORT_DIMS)), k = Math.min(1, max / Math.max(w, h)), a = Math.round(w * k), b = Math.round(h * k), c0 = geo.c, s0 = geo.sun, r0 = geo.r, h0 = home, sz = size;
    try { geo.c = [60, 60]; geo.sun = [a / b * .32, geo.sun[1]]; home = 1; size = () => { if (cv.width !== a || cv.height !== b) { cv.width = a; cv.height = b; gl.viewport(0, 0, a, b); } }; draw(); gl.finish(); const o = document.createElement('canvas'); o.width = w; o.height = h; const g = o.getContext('2d'); g.drawImage(cv, 0, 0, w, h); return o; }
    catch { return null; } finally { geo.c = c0; geo.sun = s0; geo.r = r0; home = h0; size = sz; draw(); wake(); }
  };
  const altEl = document.createElement('output'), mark = document.createElement('i'); altEl.className = 'hzalt'; mark.className = 'hzmark'; $('.side').append(mark, altEl);
  function gauge() { const n = navs[level]; if (!n) return; const km = K > .02 && kind === 'space'; altEl.innerHTML = km ? `<b>${(12 + K * 88).toFixed(0)}</b> km` : `<b>${(Math.round(alt / 10) * 10).toLocaleString(root.lang === 'en' ? 'en' : 'de')}</b> m`; }
  const lg = $('#login'), atHome = () => intro >= 0 || root.classList.contains('hzhome') && (!lg || lg.classList.contains('off')) && !$('#cdGate,#cdIntro'); if (lg) new MutationObserver(wake).observe(lg, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(() => { if ((atHome() ? 1 : 0) !== home) wake(); }).observe(document.body, { childList: true }); // Intro oder Sperre verschwindet: im Sparmodus steht das Bild sonst ohne Zahl, Sonne und Mond still
  function step(dt) {
    const e = (a, b, s) => a + (b - a) * (1 - Math.exp(-dt * s)), J = still() ? 999 : 1; time += dt;
    if (lapse >= 0) { lapse += real * 24 / 26; if (lapse >= 24) lapse = -1; light(); }
    const y0 = y; y = e(y, CAM[level], 2.6 * J); pitch = e(pitch, PITCH[level], 2.2 * J); vel = Math.abs(y - y0) / Math.max(dt, .001); if (Math.abs(alt - ALT[level]) > .5) { alt = e(alt, ALT[level], 3 * J); if (Math.abs(alt - ALT[level]) < 6) alt = ALT[level]; gauge(); }
    const k0 = K; K = e(K, up && kind !== 'off' && ph > .5 ? Kt : up ? 0 : SX.up, (up ? .55 : 1.5) * J); if (K < .002) K = 0; if (K !== k0) gauge();
    shift = up && kind !== 'off' ? Math.min(D0, shift + dt * (ph < .45 ? -.5 : 1.2 + shift * 1.6) * J) : e(shift, 0, 2.4 * J); z += dt * (.13 + Math.min(vel, 3) * .7 + (up && kind !== 'off' ? (ph < .45 ? 0 : 3.4) : 0));
    m[0] = e(m[0], mt[0], 2); m[1] = e(m[1], mt[1], 2); for (const q of ['top', 'mid', 'hor', 'sun', 'lit', 'shade', 'num']) { const g = L[q]; cur[q] = cur[q].map((v, i) => e(v, g[i], 2.2 * J)); } cur.stars = e(cur.stars, L.stars, 2.2 * J);
    home = e(home, atHome() ? 1 : 0, 3.2 * J); if (home < .004) home = 0;
    if (up && kind !== 'off') launchStep(dt, J); else { ph = 0; po = e(po, 0, 3 * J); dk = e(dk, 0, 2 * J); li = 0; warp = e(warp, 0, 4 * J); fl0 = e(fl0, 0, 1.6 * J); fov = e(fov, 1.9, 3 * J); if (intro < 0) dz = e(dz, 0, 1.6 * J); bootY = intro < 0 ? e(bootY, 0, 3 * J) : bootY; }
    for (const k of [0]) { if (po < .002) po = 0; if (dk < .004) dk = 0; if (dz < .004) dz = 0; if (fl0 < .003) fl0 = 0; if (warp < .004) warp = 0; }
    if (intro >= 0) introStep(dt);
    if (up) paintFlight();
  }
  // Die drei Starts teilen sich Druckwelle, Auflösen der Zahl und das Finale; dazwischen macht jeder sein eigenes Wetter
  function launchStep(dt, J) {
    const e = (a, b, s) => a + (b - a) * (1 - Math.exp(-dt * s * J)); ph += dt; dz = e(dz, sm(.35, 1.5, ph), 8); const P = kind === 'space' ? K : progress() / 100, end = fin >= 0; if (end) fin += dt;
    warp = e(warp, end ? 1 : kind === 'space' ? .55 * sm(.5, 1.2, ph) * (1 - sm(.18, .34, P)) : kind === 'storm' ? .1 * sm(.6, 1.4, ph) : 0, 3); fov = e(fov, end ? 1.05 : 1.9 - .55 * sm(.3, 1.3, ph) * (kind === 'space' ? 1 - .8 * sm(.2, .45, P) : 1), 2.5);
    fl0 = end ? (fin < 1.5 ? sm(.75, 1.5, fin) : 1 - sm(1.7, 3.4, fin)) : 0;
    if (kind === 'portal') { po = end && fin > 1.6 ? 0 : e(po, sm(.55, 3.4, ph), 5); }
    if (kind === 'storm') {
      const clear = end || P > .8; dk = e(dk, clear ? 0 : sm(.4, 1.6, ph), clear ? 1.1 : 3); bootY = e(bootY, clear ? .1 : -.75 * sm(.5, 2, ph), 1.3); li *= Math.exp(-dt * 4.2);
      if (!clear && ph > 1.5 && time > nextBolt) { nextBolt = time + .7 + Math.random() * 1.6; li = 1; lx = (Math.random() < .5 ? -1 : 1) * (.25 + Math.random() * .8); setTimeout(() => { if (up) li = Math.max(li, .8); }, 110); if (window.cloudySnd) setTimeout(() => window.cloudySnd('thunder'), 180 + Math.random() * 350); }
    }
    if (end && fin > 1.6 && kind === 'portal') bootY = 0;
  }
  // Intro: über das dunkle Meer, hoch durch die Wolken, oben geht mit „Cloudy“ die Sonne auf
  function introStep(dt) {
    dt *= 1.6; intro += dt; const t = intro; bootY = (-4.3 - CAM[0]) * (1 - sm(.9, 3.3, t)); pitch = PITCH[0] + .26 * (1 - sm(1.4, 3.5, t)); sunUp = sm(2.7, 4.6, t); dz = 1 - sm(3, 4.4, t); warp = .3 * sm(1.1, 1.7, t) * (1 - sm(2.4, 3.1, t)); z += dt * 2.2 * sm(.8, 1.6, t) * (1 - sm(2.6, 3.8, t)); home = sm(2.5, 3.4, t);
  }
  window.cloudySkyIntro = { ok: () => ok && !still(), start() { intro = 0; layout(); if (window.cloudySnd) window.cloudySnd('intro'); wake(); }, end() { const early = intro < 4.4; intro = -1; sunUp = 1; dz = 1; home = 1; if (early || still()) { bootY = 0; pitch = PITCH[level]; } /* übersprungen oder Sparmodus: gleich oben sein */ layout(); if (window.cloudySnd) window.cloudySnd('stop'); wake(); } };
  function frame(now) {
    raf = 0; if (!run()) return; const gap = now - last, calmed = !up && home === 0 && vel < .01; if (gap < (calmed ? 62 : 31)) { raf = requestAnimationFrame(frame); return; } last = now;
    if (gap < 3000 && !calmed && !up && now > (gap > 150 ? 3000 : 9000)) { // die ersten Sekunden zählen nicht, da lädt noch alles andere
      slow = Math.max(0, slow + (gap > 150 ? 3 : gap > 52 ? 1 : -.3)); good = gap < 40 ? good + 1 : 0;
      if (slow > 12) { slow = 0; if (scale > .6) scale *= .75; else weak = true; } // schwache Grafikkarte: etwas gröber, dann ein scharfes Standbild statt Ruckeln oder grober Pixel
      else if (good > 900 && scale < 1 && ups < 2) { ups++; good = 0; scale = Math.min(1, scale / .75); } // läuft es wieder flüssig, kommt die Schärfe zurück
    }
    real = Math.min(1, gap / 1000); step(Math.min(.1, gap / 1000)); draw(); if (!still() || intro >= 0 || lapse >= 0) raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf && run()) raf = requestAnimationFrame(frame); }

  // ---------- Fliegen zwischen den Seiten ----------
  function fly(first) {
    const i = navs.findIndex(n => n.classList.contains('on')); root.classList.toggle('hzhome', $('#p-home').classList.contains('on')); if (i < 0) return;
    if (!first && i !== level) { root.style.setProperty('--dir', i > level ? 1 : -1); if (window.cloudySnd) window.cloudySnd('wind', Math.abs(i - level)); }
    level = i; if (root.classList.contains('hzhome')) foot(); const n = navs[i]; mark.style.transform = altEl.style.transform = `translateY(${n.offsetTop + n.offsetHeight / 2}px)`; if (!ok) alt = ALT[i]; gauge(); wake();
  }
  const mo = new MutationObserver(() => fly()); navs.forEach(n => mo.observe(n, { attributes: true, attributeFilter: ['class'] })); mo.observe($('#p-home'), { attributes: true, attributeFilter: ['class'] });

  // ---------- Aufstieg: Minecraft lädt ----------
  const fill = $('#fill'), stat = $('#status');
  const KINDS = ['space', 'portal', 'storm']; let lastKind = '';
  const progress = () => demo ? demo.p : parseFloat(fill.style.width) || 0;
  function paintFlight() {
    const p = progress(); root.style.setProperty('--p', p); root.style.setProperty('--pt', `"${Math.round(p)} %"`); fl.children[1].textContent = demo ? T('Vorschau der Start-Animation') : stat.textContent;
    fl.children[0].textContent = kind === 'space' ? (12 + K * 88).toFixed(0) + ' km' : kind === 'storm' ? (40 + Math.min(1, ph / 3) * 210 + Math.sin(time * 3) * 9).toFixed(0) + ' km/h' : kind === 'portal' ? (ph * ph * 38 | 0).toLocaleString(root.lang === 'en' ? 'en' : 'de') + ' ' + T('Blöcke') : 'Minecraft';
  }
  function ascend(v, test) {
    if (up === v) return; up = v; root.classList.toggle('hzup', v);
    if (v) {
      const w = test || ls('cloudy.launchAnim', 'random'); kind = w === 'off' || KINDS.includes(w) ? w : KINDS.filter(k => k !== lastKind)[Math.random() * (lastKind ? 2 : 3) | 0]; lastKind = kind; root.dataset.launch = kind;
      Kt = .12; shift = ph = 0; fin = -1; nextBolt = 0; if (!root.classList.contains('hzhome') && window.go) go('home'); homeP.scrollTop = 0; lapse = -1; light(); if (window.cloudySnd) window.cloudySnd('launch', kind); paintFlight();
    } else { delete root.dataset.launch; if (window.cloudySnd) window.cloudySnd('stop'); }
    wake();
  }
  function finale() { if (!up) return; Kt = 1; fin = 0; root.classList.add('hzfin'); if (window.cloudySnd) window.cloudySnd('ready'); setTimeout(() => { ascend(false); root.classList.remove('hzfin'); }, 3800); wake(); }
  function preview(k) { if (up || play.disabled) return; demo = { p: 0 }; go('home'); ascend(true, k); const t = setInterval(() => { if (!up || play.disabled) { clearInterval(t); demo = null; return; } demo.p = Math.min(100, demo.p + 1.25); Kt = Math.max(Kt, .12 + .0072 * demo.p); if (demo.p >= 100) { clearInterval(t); finale(); setTimeout(() => { demo = null; }, 3900); } }, 90); }
  window.cloudyLaunchPreview = preview;
  new MutationObserver(() => { if (play.disabled && up && demo) { demo = null; return; } ascend(play.disabled && !root.classList.contains('gaming')); }).observe(play, { attributes: true, attributeFilter: ['disabled'] });
  new MutationObserver(() => { if (up) { Kt = Math.max(Kt, .12 + .0072 * progress()); paintFlight(); wake(); } }).observe(fill, { attributes: true, attributeFilter: ['style'] });
  window.cloudy.on('gameStart', finale);
  const sel = $('#launchAnim'), go1 = $('#launchAnimTry'); if (sel) { sel.value = ls('cloudy.launchAnim', 'random'); sel.onchange = () => put('cloudy.launchAnim', sel.value); } if (go1) go1.onclick = () => { const v = sel.value; if (v !== 'off') preview(KINDS.includes(v) ? v : undefined); };

  const skyM = $('#skyMode'), skyL = $('#skyLand'), setMode = v => { mode = v; lapse = -1; put('cloudy.light', v); skyM.value = v; skyL.disabled = v !== 'auto'; light(); };
  const lands = () => { const n = new Intl.DisplayNames([root.lang || 'de'], { type: 'region' }); skyL.replaceChildren(...Object.keys(LAND).map(k => [n.of(k), k]).sort((a, b) => a[0].localeCompare(b[0], root.lang || 'de')).map(([t, k]) => new Option(t, k))); skyL.value = land; };
  lands(); new MutationObserver(lands).observe(root, { attributes: true, attributeFilter: ['lang'] }); skyM.value = LIGHT[mode] ? mode : 'auto'; skyL.disabled = skyM.value !== 'auto';
  skyM.onchange = () => setMode(skyM.value); skyL.onchange = () => { land = skyL.value; put('cloudy.land', land); light(); };
  $('#skyDay').onclick = () => { if (up) return; go('home'); lapse = 0; light(); };
  $('#themeBtn').onclick = e => { e.stopPropagation(); const o = ['auto', ...Object.keys(LIGHT)]; setMode(o[(o.indexOf(mode) + 1) % o.length]); if (window.toast) window.toast($('#themeBtn').title); };
  addEventListener('pointermove', e => { mt[0] = e.clientX / innerWidth * 2 - 1; mt[1] = 1 - e.clientY / innerHeight * 2; }, { passive: true });
  addEventListener('resize', () => { layout(); fly(true); }); document.addEventListener('visibilitychange', wake); setInterval(light, 60000);
  new MutationObserver(wake).observe(root, { attributes: true, attributeFilter: ['class'] });
  const pv = window.paintVersion; if (pv) window.paintVersion = function () { const r = pv.apply(this, arguments); layout(); return r; }; new MutationObserver(layout).observe($('#vchip'), { childList: true, characterData: true, subtree: true });
  // ---------- Einstellungen, die hier anders wirken ----------
  const lay = $('#layout'); if (lay) { [...lay.options].forEach(o => { if (!['cloudy', 'compact'].includes(o.value)) o.remove(); else o.textContent = T(o.value === 'compact' ? 'Höhenmesser schmal' : 'Höhenmesser mit Namen'); }); lay.value = ls('cloudy.layout', '') === 'compact' ? 'compact' : 'cloudy'; lay.onchange = () => { put('cloudy.layout', lay.value); layout(); fly(true); }; }
  const bannerSky = $('#skyOn'); if (bannerSky) bannerSky.closest('label').remove();
  new MutationObserver(light).observe(root, { attributes: true, attributeFilter: ['data-theme'] }); new MutationObserver(gauge).observe(root, { attributes: true, attributeFilter: ['lang'] }); const ac = $('#accCol'); if (ac) ac.addEventListener('input', () => setTimeout(light));
  // Eigenes Banner (Bild, GIF, Video) füllt auf der Startseite das ganze Fenster, beim Abflug übernimmt der Himmel
  const bg = document.createElement('div'); bg.id = 'hzbg'; bg.setAttribute('aria-hidden', 'true'); cv.after(bg); let bgKey = '';
  window.cloudySky = (vis, pair) => {
    const h = st.get('home', {}), a = h.anim && h.anim.url ? h.anim : null, src = a ? a.url : h.img || ''; banner = pair ? pair[1] : null;
    if (src !== bgKey) { bgKey = src; bg.replaceChildren(); if (src) { const e = document.createElement(a && a.kind === 'video' ? 'video' : 'img'); if (a && a.kind === 'video') { e.muted = e.loop = e.autoplay = e.playsInline = true; } e.src = src; e.onerror = () => { delete root.dataset.own; wake(); }; bg.append(e); } }
    if (src) root.dataset.own = '1'; else delete root.dataset.own; light();
  };
  if (window.paintHome) window.paintHome();
  light(); Object.assign(cur, L); layout(); fly(true); alt = ALT[level]; y = CAM[level]; pitch = PITCH[level]; home = atHome() ? 1 : 0; gauge(); document.fonts.load('800 100px Unbounded').then(() => { word = ''; layout(); });
})();
