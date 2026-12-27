# Farben (aus den Kartenbildern) und Geschichten der Shop-Teile -> assets/shopinfo.json   (python3 scripts/build-shopinfo.py)
from PIL import Image
import colorsys, glob, json, os, re
FAM = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'brown', 'white', 'black']
def fam(r, g, b):
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255); h *= 360; c = max(r, g, b) - min(r, g, b)
    if l < .13: return 'black'
    if c < 28: return 'white' if l > .62 else 'black' if l < .3 else None
    if l > .9: return 'white'
    if (h < 45 and l < .38 and h > 12): return 'brown'
    return 'red' if h < 14 or h >= 345 else 'orange' if h < 40 else 'yellow' if h < 68 else 'green' if h < 168 else 'blue' if h < 248 else 'purple' if h < 292 else 'pink'
src = open('assets/js/shop.js', encoding='utf8').read(); out = {}
def put(i, px):
    n = {}; sm = {}
    for (r, g, b), w in px:
        f = fam(r, g, b)
        if f: n[f] = n.get(f, 0) + w; s = sm.setdefault(f, [0, 0, 0]); s[0] += r * w; s[1] += g * w; s[2] += b * w
    t = sum(n.values()) or 1; col = sorted((f for f in n if f not in ('black', 'white')), key=lambda f: -n[f]); keep = [f for f in col if n[f] / t > .12][:3] + [f for f in ('white', 'black') if n.get(f, 0) / t > (.35 if f == 'white' else .6)]
    if not keep: keep = [max(n, key=n.get)]
    out[i] = {'f': keep, 'c': ['#%02x%02x%02x' % tuple(round(v / n[f]) for v in sm[f]) for f in keep]}
for f in sorted(glob.glob('assets/cosmetics3d/icons/*.png')):
    i = os.path.basename(f)[:-4]
    if i.startswith('emote'): continue
    im = Image.open(f).convert('RGBA').resize((64, 64)); put(i, [((r, g, b), a / 255) for r, g, b, a in im.getdata() if a > 90])
for i, f in re.findall(r"'([a-z]+-[a-z0-9]+)': \{[^}]*?img: '(assets/cosmetics/[^']+\.png)'", src):
    if i not in out and os.path.exists(f): put(i, [((r, g, b), a / 255) for r, g, b, a in Image.open(f).convert('RGBA').resize((64, 64)).getdata() if a > 90])
for i, a, b in re.findall(r"'([a-z]+-[a-z0-9]+)': \{[^}]*?c: \['(#[0-9a-fA-F]{6})', ?'(#[0-9a-fA-F]{6})'\]", src):
    if i not in out and not i.startswith('emote'): put(i, [(tuple(int(x[k:k+2], 16) for k in (1, 3, 5)), 1) for x in (a, b)])
for l in open('scripts/data/geschichten.txt', encoding='utf8'):
    if l.strip(): i, d, e = l.strip().split('|'); out.setdefault(i, {'f': [], 'c': []}).update(de=d, en=e)
json.dump(out, open('assets/shopinfo.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'Teile,', sum('de' in v for v in out.values()), 'Geschichten, ohne Farbe:', [k for k, v in out.items() if not v['f']])
