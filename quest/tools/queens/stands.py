#!/usr/bin/env python3
"""Paints what the stands on the pavements show, for src/parks.inc and src/wind.inc, and puts it behind what queens.py and station.py made: 16, magazines and newspapers; 17, posters, signs and the parts of a food cart; 18, the washing and a pigeon's feathers.

usage: stands.py <model/queens.bin> [folder for previews]      (run it last; run again, it puts new ones in place of its own)
needs numpy, scipy, pillow and astc-encoder-py. The four views of the city were taken in the game itself. Every title, name and price is made up.
"""
import sys, struct, os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as nd
from concurrent.futures import ThreadPoolExecutor
path = sys.argv[1]; show = sys.argv[2] if len(sys.argv) > 2 else None; N = 1024; FIRST = 16; Q = 3; rng = np.random.default_rng(11); HERE = os.path.dirname(os.path.abspath(__file__))
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); blur = lambda a, s: nd.gaussian_filter(np.asarray(a, np.float32), s)
def noise(w, h, sx, sy=None): a = nd.gaussian_filter(rng.standard_normal((h, w)).astype(np.float32), (sy or sx, sx), mode='wrap'); return a / a.std()
def bumps(h, k=1.): gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; z = 1 / np.sqrt(gx * gx + gy * gy + 1); return np.stack([gx * z, gy * z], -1)
T = '/usr/share/fonts/truetype/'; O = '/usr/share/fonts/opentype/'
FONTS = {'sans': T + 'liberation/LiberationSans-Bold.ttf', 'thin': T + 'liberation/LiberationSans-Regular.ttf', 'serif': T + 'liberation/LiberationSerif-Bold.ttf', 'book': T + 'liberation/LiberationSerif-Regular.ttf', 'ital': T + 'liberation/LiberationSerif-BoldItalic.ttf', 'black': O + 'inter/InterDisplay-Black.otf', 'inter': O + 'inter/Inter-Bold.otf', 'slab': T + 'crosextra/Caladea-Bold.ttf', 'loma': O + 'tlwg/Loma-Bold.otf', 'deja': T + 'dejavu/DejaVuSerif-Bold.ttf'}
font = lambda n, h: ImageFont.truetype(FONTS[n], max(4, int(h)))
def fit(n, s, w, h): f = font(n, h); l = f.getlength(s); return font(n, h * w / l) if l > w else f
view = {k: Image.open(f'{HERE}/../ads/{k}.jpg').convert('RGB') for k in ('bridge', 'clouds', 'night', 'sunset')}
def crop(k, w, h, x=.5): im = view[k]; a = min(im.width, int(im.height * w / h)); b = int(a * h / w); l = int((im.width - a) * x); return im.crop((l, im.height - b, l + a, im.height)).resize((w, h), Image.LANCZOS)
def ramp(w, h, a, b): t = np.linspace(0, 1, h)[:, None, None]; return Image.fromarray((np.broadcast_to(np.array(a) * (1 - t) + np.array(b) * t, (h, w, 3))).astype(np.uint8))
def soft(im, shape, fill, r, alpha=1.):      # a soft-edged spot
    m = Image.new('L', im.size); shape(ImageDraw.Draw(m)); im.paste(Image.new('RGB', im.size, fill), (0, 0), m.filter(ImageFilter.GaussianBlur(r)).point(lambda v: int(v * alpha)))
def ball(im, cx, cy, r, c, light=(-.5, -.6), lines=0):      # a lit round thing: a planet, an orange, a ball
    y, x = np.mgrid[-1:1:2 * r * 1j, -1:1:2 * r * 1j] if False else np.meshgrid(np.linspace(-1, 1, 2 * r), np.linspace(-1, 1, 2 * r), indexing='ij'); z = np.sqrt(np.clip(1 - x * x - y * y, 0, 1)); l = np.clip(x * light[0] + y * light[1] + z * .62, 0, 1); a = np.array(c)[None, None] * (.16 + 1.0 * l)[..., None]
    if lines: a *= (1 + .16 * np.sin(y * lines + 2 * np.sin(x * 3)))[..., None]
    a += (np.clip(l, 0, 1) ** 14 * 90)[..., None]; m = (np.clip((1 - np.sqrt(x * x + y * y)) * r, 0, 1) * 255).astype(np.uint8); im.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (cx - r, cy - r), Image.fromarray(m))

# ------------------------------------------------------------------ 16: forty magazines, three newspapers, a shelf of sweets
W, H, S = 128, 171, 5; w, h = W * S, H * S
LINES = ['50 rooftops worth the climb', 'The last ferry', 'Bread, slowly', 'How to sleep better', 'New York by night', 'Small rooms, big ideas', 'Your best garden yet', 'The long way home', 'Who owns the sky?', 'Soup for a cold week', '12 walks under an hour', 'Inside the tunnels', 'Winter coats', 'Seven quiet beaches', 'What the river hides', 'A guide to old brick']
INKS = [(196, 32, 28), (18, 52, 120), (14, 14, 16), (244, 240, 230), (238, 186, 30), (22, 100, 72), (226, 96, 32), (120, 40, 110)]
def person(im, k, tone, hair, coat):
    r = np.random.default_rng(k); cx = w * (.48 + .08 * r.random()); s = w * .20; y = h * .47; tone, hair, coat = np.array(tone), np.array(hair), np.array(coat); t = lambda c, q: tuple(int(min(255, v * q)) for v in c); d = ImageDraw.Draw(im)
    if k & 1: soft(im, lambda g: g.ellipse([cx - s * 1.45, y - s * 1.75, cx + s * 1.45, y + s * 2.0], fill=255), t(hair, .8), 7)
    soft(im, lambda g: g.polygon([(cx - s * .42, y + s * .7), (cx + s * .42, y + s * .7), (cx + s * .6, y + s * 1.9), (cx - s * .6, y + s * 1.9)], fill=255), t(tone, .72), 5)
    soft(im, lambda g: g.polygon([(cx - s * .55, y + s * 1.55), (cx, y + s * 2.1), (cx + s * .55, y + s * 1.55), (cx + s * 2.0, y + s * 2.1), (cx + s * 2.5, h), (cx - s * 2.5, h), (cx - s * 2.0, y + s * 2.1)], fill=255), t(coat, 1), 6)
    soft(im, lambda g: g.polygon([(cx - s * 2.1, y + s * 2.3), (cx - s * .5, y + s * 1.8), (cx - s * .3, h), (cx - s * 2.5, h)], fill=255), t(coat, 1.5), 26, .6)
    soft(im, lambda g: g.ellipse([cx - s * .95, y - s * 1.25, cx + s * .95, y + s * 1.25], fill=255), t(tone, .95), 4); soft(im, lambda g: g.ellipse([cx - s * .85, y - s * .9, cx + s * .15, y + s * .9], fill=255), t(tone, 1.22), 26, .7); soft(im, lambda g: g.ellipse([cx + s * .35, y - s * 1.0, cx + s * 1.1, y + s * 1.1], fill=255), t(tone, .55), 18, .6)
    soft(im, lambda g: g.chord([cx - s * 1.08, y - s * 1.5, cx + s * 1.08, y + s * .5], 185, 355, fill=255), t(hair, 1), 6); soft(im, lambda g: g.ellipse([cx - s * .8, y - s * 1.45, cx + s * .1, y - s * .95], fill=255), t(hair + 40, 1.2), 14, .5)
    for e in (-.42, .42):
        soft(im, lambda g: g.ellipse([cx + (e - .20) * s, y - s * .16, cx + (e + .20) * s, y + s * .06], fill=255), (238, 232, 226), 2); soft(im, lambda g: g.ellipse([cx + (e - .09) * s, y - s * .17, cx + (e + .09) * s, y + s * .06], fill=255), (36, 24, 20), 1); soft(im, lambda g: g.line([cx + (e - .24) * s, y - s * .32, cx + e * s, y - s * .40, cx + (e + .24) * s, y - s * .32], fill=255, width=int(s * .09)), t(hair, .8), 2); soft(im, lambda g: g.line([cx + (e - .22) * s, y - s * .12, cx + e * s, y - s * .20, cx + (e + .22) * s, y - s * .10], fill=255, width=int(s * .05)), (24, 16, 14), 1)
    soft(im, lambda g: g.line([cx + s * .05, y - s * .1, cx + s * .14, y + s * .38, cx - s * .1, y + s * .42], fill=255, width=int(s * .09)), t(tone, .6), 5, .8); soft(im, lambda g: g.chord([cx - s * .32, y + s * .55, cx + s * .32, y + s * .85], 0, 180, fill=255), (164, 58, 56), 2); soft(im, lambda g: g.ellipse([cx - s * .30, y + s * .60, cx + s * .30, y + s * .74], fill=255), (190, 76, 70), 2)
def cover(k):
    r = np.random.default_rng(100 + k); kind = [0, 1, 2, 3, 1, 4, 0, 5, 1, 6, 2, 7][k % 12]; bg = [(214, 206, 192), (150, 176, 190), (226, 190, 176), (40, 52, 70), (190, 70, 50), (232, 204, 110), (120, 150, 120), (236, 236, 232)][int(r.integers(8))]; im = ramp(w, h, bg, [int(v * .72) for v in bg]); d = ImageDraw.Draw(im)
    if kind == 0: im = crop(['bridge', 'clouds', 'night', 'sunset'][k // 6 % 4], w, h, r.random())
    if kind == 1: person(im, k, [(222, 172, 140), (150, 98, 70), (96, 62, 46), (236, 194, 164)][k % 4], [(40, 26, 20), (120, 70, 34), (20, 18, 20), (190, 150, 90)][k // 4 % 4], INKS[k % 8])
    if kind == 2:      # a plate from above
        cx, cy, R = int(w * .5), int(h * .60), int(w * .40); soft(im, lambda g: g.ellipse([cx - R + 14, cy - R + 24, cx + R + 14, cy + R + 24], fill=255), (20, 16, 12), 16, .55); d = ImageDraw.Draw(im); d.ellipse([cx - R, cy - R, cx + R, cy + R], fill=(240, 238, 232)); d.ellipse([cx - R * .72, cy - R * .72, cx + R * .72, cy + R * .72], fill=(222, 218, 208)); c = [(196, 70, 30), (222, 160, 50), (90, 120, 40), (150, 60, 40)]
        for q in range(46): a, s = r.random() * 6.28, R * .60 * math.sqrt(r.random()); ball(im, int(cx + s * math.cos(a)), int(cy + s * math.sin(a)), int(R * (.07 + .09 * r.random())), c[int(r.integers(4))])
        for q in range(26): a, s = r.random() * 6.28, R * .55 * r.random(); x, y = cx + s * math.cos(a), cy + s * math.sin(a); d.ellipse([x - 9, y - 4, x + 9, y + 4], fill=(70, 130, 40))
    if kind == 3: im = ramp(w, h, (8, 10, 22), (22, 26, 50)); d = ImageDraw.Draw(im); [d.point((int(r.integers(w)), int(r.integers(h))), fill=(230, 230, 240)) for _ in range(900)]; ball(im, int(w * .55), int(h * .62), int(w * .36), [(210, 150, 100), (110, 150, 200), (190, 90, 60)][k % 3], lines=14); d = ImageDraw.Draw(im); d.arc([w * .02, h * .55, w * 1.08, h * .69], 20, 175, fill=(220, 200, 170), width=9)
    if kind == 4:      # a room with a window
        d.polygon([(0, 0), (w * .28, h * .16), (w * .28, h * .70), (0, h)], fill=tuple(int(v * .8) for v in bg)); d.polygon([(0, h), (w * .28, h * .70), (w, h * .70), (w, h)], fill=(128, 88, 56)); [d.line([(w * .28 + q * 60, h * .70), (q * 150 - 200, h)], fill=(96, 62, 38), width=3) for q in range(14)]; im.paste(crop('clouds', 220, 300), (330, 190)); d.rectangle([330, 190, 550, 490], outline=(246, 244, 238), width=12); d.line([440, 190, 440, 490], fill=(246, 244, 238), width=8)
        soft(im, lambda g: g.rounded_rectangle([230, 560, 610, 720], 30, fill=255), INKS[k % 6], 3); soft(im, lambda g: g.rounded_rectangle([250, 520, 590, 640], 26, fill=255), tuple(min(255, int(v * 1.25 + 20)) for v in INKS[k % 6]), 3); soft(im, lambda g: g.polygon([(560, 60), (610, 200), (520, 200)], fill=255), (250, 236, 190), 5)
    if kind == 5:      # big letters and stripes
        [d.polygon([(q * 130 - 200, h), (q * 130 - 135, h), (q * 130 + 165, 0), (q * 130 + 100, 0)], fill=INKS[(k + q) % 7]) for q in range(9)]; d.ellipse([w * .14, h * .33, w * .86, h * .33 + w * .72], fill=(246, 242, 232)); d.text((w / 2, h * .33 + w * .36), str(20 + k * 7 % 80), font=font('black', 270), fill=(16, 16, 18), anchor='mm')
    if kind == 6:      # flowers
        im = ramp(w, h, (60, 90, 50), (24, 44, 26))
        for q in range(15):
            cx, cy, R = r.random() * w, h * (.25 + .75 * r.random()), w * (.09 + .10 * r.random()); c = [(236, 120, 140), (246, 210, 90), (240, 236, 230), (190, 90, 170)][int(r.integers(4))]
            for p in range(9): a = p * .698 + q; soft(im, lambda g: g.ellipse([cx + math.cos(a) * R * .6 - R * .38, cy + math.sin(a) * R * .6 - R * .38, cx + math.cos(a) * R * .6 + R * .38, cy + math.sin(a) * R * .6 + R * .38], fill=255), tuple(int(v * (.72 + .28 * (p % 3) / 2)) for v in c), 4)
            ball(im, int(cx), int(cy), int(R * .28), (220, 160, 40))
    if kind == 7:      # puzzles
        im = Image.new('RGB', (w, h), (240, 236, 222)); d = ImageDraw.Draw(im); d.rectangle([0, 0, w, 210], fill=INKS[k % 3]); [d.rectangle([48 + x * 50, 260 + y * 50, 97 + x * 50, 309 + y * 50], fill=(16, 16, 18) if r.random() < .24 else (252, 250, 244), outline=(30, 30, 30), width=3) for x in range(11) for y in range(10)]
    d = ImageDraw.Draw(im); lum = np.asarray(im.crop((0, 0, w, 190)).convert('L')).mean(); ink = (250, 248, 240) if lum < 120 else INKS[[0, 1, 2, 5, 7][k % 5]]; low = np.asarray(im.crop((0, h // 2, w, h)).convert('L')).mean(); ink2 = (250, 248, 240) if low < 135 else (18, 18, 20)
    if k % 5 == 0 and kind not in (7, 3): d.rectangle([0, 0, w, 182], fill=INKS[k // 5 % 3]); ink = (250, 248, 240)
    name = {0: ['HARBOR', 'TRACK', 'BOROUGH', 'NIGHT OWL', 'Atlas'], 1: ['Tall City', 'Sundae', 'SCOPE', 'Avenue', 'Weekender', 'Stride', 'STAGE'], 2: ['KITCHEN', 'Harvest', 'SUPPER', 'Pantry', 'BREAD'], 3: ['ORBIT', 'DEEP SKY', 'Far Out'], 4: ['Loft', 'Porch', 'Quiet'], 5: ['GOAL', 'NUMBERS', 'MOTOR ROW'], 6: ['Garden', 'Bloom', 'Trail'], 7: ['CROSSWORD', 'PUZZLES', 'Riddle']}[kind]; name = name[(k * 5 // 12 + k) % len(name)]; f = fit(['black', 'serif', 'inter', 'slab', 'ital', 'deja', 'loma'][k % 7], name, w - 56, 180); d.text((w / 2, 104), name, font=f, fill=ink, anchor='mm'); d.text((30, 18), 'No. %d' % (40 + k * 13 % 300), font=font('inter', 20), fill=ink, anchor='lm'); d.text((w - 30, 18), '$%d.99' % (4 + k % 6), font=font('inter', 20), fill=ink, anchor='rm')
    if kind != 7:
        for q in range(3): s = LINES[(k * 3 + q * 5) % 16]; left = (k + q) % 2 == 0; words = s.split(); a = len(words) // 2 + 1; y = 270 + q * 175 + k % 3 * 20; [d.text((30 if left else w - 30, y + z * 44), ' '.join(t), font=font(['inter', 'serif', 'slab'][k % 3], 42 if z == 0 else 36), fill=ink2 if y > h / 2 else ink2, anchor='lm' if left else 'rm') for z, t in enumerate((words[:a], words[a:])) if t] if q != 1 or kind in (0, 3) else None
    d.rectangle([w - 160, h - 110, w - 24, h - 24], fill=(250, 250, 248)); x = w - 150
    while x < w - 36: t = int(r.integers(2, 7)); d.rectangle([x, h - 102, x + t, h - 36], fill=(10, 10, 10)); x += t + int(r.integers(3, 8))
    a = np.asarray(im.resize((W, H), Image.LANCZOS), np.float32) / 255; return np.clip(a * (.97 + .03 * r.random()), 0, 1)
A = np.zeros((N, N, 3), np.float32)
for k in range(40): A[k // 8 * H:(k // 8 + 1) * H, k % 8 * W:(k % 8 + 1) * W] = cover(k)
WORDS = 'the of a and city water said they for from bridge night street more years train would new last people house river to in on it was at by station council roof window mayor winter noon'.split()
def paper(name, head, k):
    im = Image.new('RGB', (1024, 676), (222, 217, 203)); d = ImageDraw.Draw(im); r = np.random.default_rng(k); d.text((512, 62), name, font=fit(['serif', 'black', 'slab'][k], name, 940, 100), fill=(20, 20, 22) if k != 1 else (178, 24, 22), anchor='mm'); d.line([20, 120, 1004, 120], fill=(30, 30, 30), width=4); d.text((512, 138), 'NEW YORK          LATE EDITION          TWO DOLLARS', font=font('book', 20), fill=(40, 40, 40), anchor='mm'); d.line([20, 156, 1004, 156], fill=(30, 30, 30), width=2)
    d.text((512, 208), head, font=fit('black' if k == 1 else 'serif', head, 980, 84), fill=(18, 18, 20), anchor='mm'); g = crop(['night', 'bridge', 'sunset'][k], 560, 380).convert('L'); im.paste(Image.merge('RGB', [g.point(lambda v, q=q: int(v * q)) for q in (.94, .92, .86)]), (24, 262))
    for col in range(2 if k != 1 else 1):
        x0 = 606 + col * 204; y = 264
        while y < 660: s = ''; [s := s + WORDS[int(r.integers(len(WORDS)))] + ' ' for _ in range(3 if k != 1 else 6)]; d.text((x0, y), s[:26 if k != 1 else 46], font=font('book', 19), fill=(56, 55, 52)); y += 21
    return np.asarray(im.resize((256, 169), Image.LANCZOS), np.float32) / 255
for k, (n, t) in enumerate((('The Harbor Ledger', 'WHO IS THE SWINGER?'), ('CITY POST', 'UP ON THE ROOF'), ('Borough Times', 'Bridge to stay open all winter'))): A[855:, k * 256:(k + 1) * 256] = paper(n, t, k)
def sweets():
    im = Image.new('RGB', (1024, 676), (30, 24, 22)); d = ImageDraw.Draw(im); r = np.random.default_rng(3); C = [(206, 40, 34), (240, 180, 30), (40, 90, 170), (60, 140, 60), (120, 60, 30), (236, 110, 40), (150, 60, 140), (236, 230, 216)]; NM = ['ZIP', 'MINTO', 'Chewy', 'NUTTO', 'BIG BAR', 'Plum', 'COLA', 'Wafer', 'GUM', 'Lemon', 'SNAP', 'Toffee']
    for row in range(5):
        y = row * 135; x = 6
        while x < 1010:
            q = int(r.integers(12)); c = C[int(r.integers(8))]; n = 3 if row % 2 else 2; t = 38 if row % 2 else 60
            for z in range(n):
                if x + t > 1020: x = 2000; break
                g = ramp(t, 104, [min(255, int(v * 1.2)) for v in c], [int(v * .62) for v in c]); im.paste(g, (x, y + 12)); m = Image.new('L', (100, t)); ImageDraw.Draw(m).text((50, t / 2), NM[q], font=fit('black', NM[q], 92, t * .72), fill=255, anchor='mm'); m = m.rotate(90, expand=True); im.paste(Image.new('RGB', m.size, (250, 248, 240) if sum(c) < 520 else (30, 30, 40)), (x, y + 14), m); d.line([x + t, y + 12, x + t, y + 116], fill=(14, 10, 10), width=3); d.rectangle([x, y + 12, x + t, y + 18], fill=(230, 230, 230)); x += t + 2
            x += 6
        d.rectangle([0, y + 116, 1024, y + 134], fill=(168, 170, 172)); d.rectangle([0, y + 116, 1024, y + 119], fill=(226, 228, 230))
    return np.asarray(im.resize((256, 169), Image.LANCZOS), np.float32) / 255
A[855:, 768:] = sweets(); L = []
def put(c, rough, hgt, cover_=0., ao=1., k=1.): b = lambda a: np.broadcast_to(np.asarray(a, np.float32), (N, N)); L.append((np.clip(np.dstack([c, b(rough)]), 0, 1), np.clip(np.dstack([bumps(b(hgt), k) * .5 + .5, b(ao), b(cover_)]), 0, 1)))
g = np.asarray(Image.fromarray((A * 255).astype(np.uint8)).filter(ImageFilter.UnsharpMask(1, 60, 0)), np.float32) / 255; ro = np.full((N, N), .30, np.float32); ro[855:, :768] = .85; put(g, ro, noise(N, N, 14) * .25)

# ------------------------------------------------------------------ 17: posters, signs, the parts of a cart
B = np.full((N, N, 3), .5, np.float32); ro = np.full((N, N), .4, np.float32); hg = np.zeros((N, N), np.float32); X4 = 4
def lay(x, y, w_, h_, im, rough=.35): B[y:y + h_, x:x + w_] = np.asarray(im.resize((w_, h_), Image.LANCZOS), np.float32) / 255; ro[y:y + h_, x:x + w_] = rough
im = crop('night', 1120, 2048, .3); im = Image.blend(im, Image.new('RGB', im.size, (16, 24, 60)), .25); d = ImageDraw.Draw(im); d.text((560, 330), 'NIGHT', font=font('black', 330), fill=(250, 196, 70), anchor='mm'); d.text((560, 600), 'FERRY', font=font('black', 330), fill=(250, 196, 70), anchor='mm'); d.text((560, 800), 'Nobody gets off before dawn', font=font('ital', 72), fill=(240, 236, 226), anchor='mm'); ball(im, 860, 1060, 110, (238, 232, 214)); d = ImageDraw.Draw(im); d.rectangle([0, 1760, 1120, 2048], fill=(10, 12, 24)); d.text((560, 1840), 'IN THEATERS JANUARY 9', font=font('inter', 72), fill=(250, 246, 236), anchor='mm'); d.text((560, 1940), 'a ROOK STREET picture', font=font('thin', 44), fill=(190, 190, 200), anchor='mm'); lay(0, 0, 280, 512, im, .16)
im = ramp(1120, 2048, (250, 214, 90), (240, 150, 60)); d = ImageDraw.Draw(im); d.text((560, 220), 'Squeeze', font=font('ital', 290), fill=(150, 34, 24), anchor='mm'); d.text((560, 430), 'the morning.', font=font('ital', 160), fill=(150, 34, 24), anchor='mm')
soft(im, lambda g: g.ellipse([170, 1620, 1000, 1760], fill=255), (120, 60, 10), 30, .6); soft(im, lambda g: g.polygon([(330, 800), (790, 800), (740, 1690), (380, 1690)], fill=255), (246, 150, 24), 5); soft(im, lambda g: g.polygon([(350, 830), (440, 830), (450, 1660), (400, 1660)], fill=255), (255, 226, 150), 14, .8); soft(im, lambda g: g.polygon([(700, 830), (770, 830), (720, 1680), (670, 1680)], fill=255), (190, 90, 10), 20, .7); d = ImageDraw.Draw(im); d.ellipse([330, 760, 790, 850], fill=(255, 196, 80), outline=(255, 240, 200), width=10); d.line([640, 800, 760, 560], fill=(210, 40, 40), width=26); ball(im, 250, 1560, 170, (250, 140, 20)); ball(im, 880, 1590, 150, (250, 150, 20)); d = ImageDraw.Draw(im); d.text((560, 1900), 'GROVE & SONS  JUICE', font=font('inter', 78), fill=(120, 30, 20), anchor='mm'); lay(280, 0, 280, 512, im, .16)
# the menu of the cart
im = Image.new('RGB', (1856, 896), (178, 26, 22)); d = ImageDraw.Draw(im); d.rectangle([18, 18, 1837, 877], outline=(250, 206, 60), width=12); d.text((928, 120), 'HOT DOGS & PRETZELS', font=fit('black', 'HOT DOGS & PRETZELS', 1700, 170), fill=(252, 214, 70), anchor='mm')
def dog(im, cx, cy, s):
    soft(im, lambda g: g.ellipse([cx - 210 * s, cy + 20 * s, cx + 210 * s, cy + 110 * s], fill=255), (60, 6, 6), 14, .6)
    for yy, c in ((40, (206, 136, 62)), (-34, (226, 162, 86))): soft(im, lambda g: g.rounded_rectangle([cx - 200 * s, cy + (yy - 44) * s, cx + 200 * s, cy + (yy + 44) * s], 44 * s, fill=255), c, 4)
    soft(im, lambda g: g.rounded_rectangle([cx - 225 * s, cy - 34 * s, cx + 225 * s, cy + 34 * s], 34 * s, fill=255), (150, 48, 24), 4); soft(im, lambda g: g.rounded_rectangle([cx - 200 * s, cy - 24 * s, cx + 200 * s, cy - 8 * s], 8 * s, fill=255), (226, 120, 80), 6, .8); ImageDraw.Draw(im).line([(cx + (q * 4 - 190) * s, cy + 13 * s * math.sin(q * .42)) for q in range(96)], fill=(246, 196, 30), width=int(13 * s), joint='curve')
def pretzel(im, cx, cy, s):
    G = [(-.62, -.66), (-.45, -.60), (-.08, -.12), (.20, .18), (.55, .70), (1.0, .42), (.82, -.32), (0, -.78), (-.82, -.32), (-1.0, .42), (-.55, .70), (-.20, .18), (.08, -.12), (.45, -.60), (.62, -.66)]; P = []
    for q in range(1, len(G) - 2):
        for z in range(10): t = z / 10; P.append([cx + s * 150 * .5 * (2 * b[0] + (c[0] - a[0]) * t + (2 * a[0] - 5 * b[0] + 4 * c[0] - d_[0]) * t * t + (3 * b[0] - a[0] - 3 * c[0] + d_[0]) * t ** 3) for a, b, c, d_ in [G[q - 1:q + 3]]] + [cy - s * 120 * .5 * (2 * b[1] + (c[1] - a[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d_[1]) * t * t + (3 * b[1] - a[1] - 3 * c[1] + d_[1]) * t ** 3) for a, b, c, d_ in [G[q - 1:q + 3]]])
    P = [tuple(p) for p in P]
    for wd, c in ((46, (92, 40, 14)), (36, (168, 88, 34)), (12, (220, 144, 76))): d = ImageDraw.Draw(im); d.line(P, fill=c, width=int(wd * s), joint='curve'); [d.ellipse([p[0] - wd * s / 2, p[1] - wd * s / 2, p[0] + wd * s / 2, p[1] + wd * s / 2], fill=c) for p in (P[::3])]
    r = np.random.default_rng(1); [d.rectangle([p[0] + a, p[1] + b, p[0] + a + 7 * s, p[1] + b + 6 * s], fill=(252, 250, 244)) for p in P[::3] for a, b in [(r.integers(-16, 14) * s, r.integers(-16, 14) * s)]]
dog(im, 330, 400, 1.1); pretzel(im, 330, 690, 1.05); d = ImageDraw.Draw(im)
for q, (a, b) in enumerate((('Hot dog', '3.50'), ('With onions', '4.00'), ('Sausage', '5.00'), ('Big pretzel', '4.00'), ('Knish', '3.75'), ('Soda or water', '2.00'))): y = 280 + q * 98; d.text((690, y), a, font=font('inter', 74), fill=(252, 246, 232), anchor='lm'); d.text((1770, y), b, font=font('black', 80), fill=(252, 214, 70), anchor='rm'); d.line([690, y + 48, 1770, y + 48], fill=(140, 16, 14), width=4)
lay(560, 0, 464, 224, im, .28)
# the flag of a bus stop, and what hangs in the shelter
im = Image.new('RGB', (640, 1152), (20, 52, 130)); d = ImageDraw.Draw(im); d.rounded_rectangle([40, 40, 600, 330], 30, fill=(246, 246, 242)); d.rounded_rectangle([130, 90, 510, 260], 36, fill=(20, 52, 130)); d.rectangle([160, 120, 480, 185], fill=(190, 214, 236)); [d.ellipse([x - 28, 238, x + 28, 294], fill=(20, 20, 24)) for x in (210, 430)]; d.text((320, 410), 'BUS STOP', font=font('black', 104), fill=(246, 246, 242), anchor='mm')
for q, (a, b, c) in enumerate((('M18', 'Harbor Pt', (214, 92, 24)), ('M42', 'Queens Br', (28, 130, 90)), ('X9', 'Express', (170, 30, 50)))): y = 500 + q * 170; d.rounded_rectangle([40, y, 270, y + 140], 24, fill=c); d.text((155, y + 70), a, font=font('black', 96), fill=(255, 255, 255), anchor='mm'); d.text((295, y + 70), b, font=fit('inter', b, 300, 66), fill=(246, 246, 242), anchor='lm')
d.text((320, 1085), 'No standing', font=font('inter', 60), fill=(240, 210, 90), anchor='mm'); lay(560, 224, 160, 288, im, .32)
im = Image.new('RGB', (1216, 1152), (240, 238, 230)); d = ImageDraw.Draw(im); d.rectangle([0, 0, 1216, 130], fill=(20, 52, 130)); d.text((608, 66), 'Buses from here', font=font('black', 92), fill=(250, 250, 246), anchor='mm'); d.rectangle([40, 170, 640, 1110], fill=(206, 222, 228)); r = np.random.default_rng(5)
d.polygon([(110, 170), (420, 170), (460, 560), (360, 1110), (200, 1110), (90, 700)], fill=(248, 246, 236)); d.polygon([(560, 170), (640, 170), (640, 1110), (480, 1110), (520, 600)], fill=(248, 246, 236))
for q in range(20): d.line([(96, 190 + q * 46), (440, 190 + q * 46 - 20)], fill=(222, 218, 204), width=5)
for q in range(8): d.line([(130 + q * 42, 170), (150 + q * 34, 1110)], fill=(222, 218, 204), width=5)
for p, c in (([(150, 240), (170, 620), (260, 900), (300, 1080)], (214, 92, 24)), ([(400, 200), (380, 480), (600, 520), (620, 900)], (28, 130, 90)), ([(120, 700), (300, 690), (420, 400), (610, 300)], (170, 30, 50))): d.line(p, fill=c, width=18, joint='curve'); [d.ellipse([x - 16, y - 16, x + 16, y + 16], fill=(255, 255, 255), outline=(30, 30, 30), width=5) for x, y in p]
for q, c in enumerate(((214, 92, 24), (28, 130, 90), (170, 30, 50))):
    y = 180 + q * 320; d.rounded_rectangle([680, y, 860, y + 80], 18, fill=c); d.text((770, y + 40), ('M18', 'M42', 'X9')[q], font=font('black', 62), fill=(255, 255, 255), anchor='mm'); [d.text((690 + z % 4 * 128, y + 120 + z // 4 * 44), '%d:%02d' % (6 + z, (q * 17 + z * 13) % 60), font=font('thin', 40), fill=(40, 40, 44), anchor='lm') for z in range(16)]
lay(720, 224, 304, 288, im, .18)
# the fronts of four boxes for free papers
F4 = [('CITY', 'WEEKLY', (30, 74, 160), (250, 246, 236)), ('FREE', 'JOBS', (176, 30, 28), (250, 246, 236)), ('LOUD', 'music & more', (236, 178, 24), (24, 22, 24)), ('Homes', 'to rent', (36, 98, 62), (250, 240, 200))]
for k, (a, b, c, i_) in enumerate(F4):
    im = Image.new('RGB', (512, 960), c); d = ImageDraw.Draw(im); r = np.random.default_rng(40 + k); d.text((256, 640), a, font=fit('ital' if k == 3 else 'black', a, 430, 190), fill=i_, anchor='mm'); d.text((256, 760), b, font=fit('inter', b, 400, 84), fill=i_, anchor='mm'); d.text((256, 835), 'TAKE ONE', font=font('sans', 44), fill=i_, anchor='mm')
    for q in range(5): x, y, s = r.integers(20, 420), r.integers(560, 900), int(r.integers(40, 80)); st_ = Image.new('RGBA', (s * 2, s)); e = ImageDraw.Draw(st_); e.rounded_rectangle([0, 0, s * 2 - 1, s - 1], 10, fill=tuple(int(v) for v in r.integers(30, 240, 3)) + (235,)); e.text((s, s / 2), ['KAY', 'ok?', 'ZERO', 'hi', 'NOPE'][q], font=font('black', s * .6), fill=(250, 250, 246, 240), anchor='mm'); st_ = st_.rotate(float(r.integers(-25, 25)), expand=True); im.paste(st_, (int(x), int(y)), st_) if q < 2 + k % 3 else None
    d.line([(r.integers(40, 470), r.integers(560, 900)) for _ in range(7)], fill=(20, 20, 24) if k != 0 else (230, 230, 236), width=7, joint='curve') if k in (0, 2) else None
    a_ = np.asarray(im.resize((128, 240), Image.LANCZOS), np.float32) / 255; dirt = np.clip(st(.55, 1.05, np.linspace(0, 1, 240))[:, None] * .7 + .16 * noise(128, 240, 9) + .14 * noise(128, 240, 2, 30), 0, 1)[..., None]; chip = (noise(128, 240, 1.3) > 3.0)[..., None]; g3 = a_.mean(2, keepdims=True); a_ = (a_ * .86 + g3 * .14) * .93; a_ = a_ * (1 - .5 * dirt) + np.array([.30, .26, .20]) * .5 * dirt; a_ = np.where(chip, np.array([.42, .36, .30]), a_); B[512:752, k * 128:(k + 1) * 128] = a_; ro[512:752, k * 128:(k + 1) * 128] = .36 + .3 * dirt[..., 0]; hg[512:752, k * 128:(k + 1) * 128] = noise(128, 240, 10) * .4 - chip[..., 0] * .5
# what lies under a grating: dust, leaves, cups, cigarette ends
im = Image.new('RGB', (1024, 1024), (20, 19, 18)); d = ImageDraw.Draw(im); r = np.random.default_rng(8)
for q in range(260): x, y = r.integers(0, 1024, 2); a = r.random() * 6.28; s = r.integers(6, 34); c = [(60, 42, 24), (44, 36, 28), (70, 60, 44), (90, 84, 74)][int(r.integers(4))]; d.line([x, y, x + math.cos(a) * s, y + math.sin(a) * s], fill=c, width=int(r.integers(4, 14)))
for q in range(16): x, y = r.integers(60, 960, 2); s = int(r.integers(26, 56)); d.rounded_rectangle([x, y, x + s * 1.7, y + s], 8, fill=[(120, 40, 34), (130, 130, 126), (60, 80, 110), (120, 110, 60)][q % 4]); d.line([x, y + s / 2, x + s * 1.7, y + s / 2], fill=(150, 148, 140), width=4)
soft(im, lambda g: [g.ellipse([x, y, x + 300, y + 200], fill=255) for x, y in ((100, 200), (600, 600), (500, 40))], (6, 6, 7), 60, .8); lay(512, 512, 256, 256, im, .8)
# quilted steel, as every cart has it: eight diamonds across, a rivet where they meet
y, x = np.mgrid[0:256, 0:256].astype(np.float32) / 256; u, v = ((x + y) * 6) % 1, ((x - y) * 6) % 1; seam = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)); puff = st(0, .5, seam); grain = noise(256, 256, .7, 9); c = .70 + .02 * grain - .20 * st(.07, .0, seam) + .03 * noise(256, 256, 24); B[512:768, 768:] = c[..., None] * np.array([1, .995, .98]); ro[512:768, 768:] = .26 + .05 * grain * .5 + .25 * st(.06, 0, seam); hg[512:768, 768:] = puff * 5.5
# the board over the newspaper stand
im = Image.new('RGB', (4096, 384), (20, 60, 42)); d = ImageDraw.Draw(im); d.rectangle([14, 14, 4081, 369], outline=(232, 200, 110), width=14); d.text((2048, 196), 'NEWS   \u2022   MAGAZINES   \u2022   CANDY   \u2022   COLD DRINKS', font=fit('slab', 'NEWS   \u2022   MAGAZINES   \u2022   CANDY   \u2022   COLD DRINKS', 3860, 250), fill=(244, 224, 160), anchor='mm'); lay(0, 768, 1024, 96, im, .35)
# the edges of the umbrella: two sorts, with their scallops drawn in by the shape
for k, (s, c, i_) in enumerate((('HOT DOGS', (240, 184, 30), (170, 24, 20)), ('PRETZELS', (182, 28, 24), (250, 220, 90)))):
    im = Image.new('RGB', (2048, 320), c); d = ImageDraw.Draw(im); d.text((1024, 165), s, font=font('black', 215), fill=i_, anchor='mm'); [d.line([x, 0, x, 320], fill=tuple(int(v * .8) for v in c), width=4) for x in (6, 2042)]; d.line([0, 296, 2048, 296], fill=tuple(int(v * .7) for v in c), width=5); lay(k * 512, 864, 512, 80, im, .8)
weave = noise(1024, 80, .8) * .012 + noise(1024, 80, 30, 14) * .03; B[864:944] *= (1 + weave)[..., None]; hg[864:944] = noise(1024, 80, 26, 10) * 1.0
# brushed steel, and a row of cans in the cold
y, x = np.mgrid[0:80, 0:512].astype(np.float32); g_ = noise(512, 80, 60, .8); c = .66 + .035 * g_ + .02 * noise(512, 80, 30); B[944:, :512] = c[..., None] * np.array([1, .997, .985]); ro[944:, :512] = .30 + .05 * g_; hg[944:, :512] = g_ * .12
im = Image.new('RGB', (2048, 320), (24, 28, 34)); d = ImageDraw.Draw(im); r = np.random.default_rng(12)
for k in range(17):
    x = 12 + k * 120; c = np.array([(196, 34, 30), (30, 90, 170), (40, 140, 70), (236, 150, 30), (226, 228, 230), (120, 60, 150)][int(r.integers(6))]); t = np.linspace(-1, 1, 104); sh = np.clip(.35 + .75 * np.sqrt(np.clip(1 - t * t, 0, 1)) + .5 * np.exp(-((t + .45) / .12) ** 2), 0, 2); a = np.broadcast_to((c[None] * sh[:, None])[None], (250, 104, 3)); im.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (x, 50)); d.ellipse([x + 4, 36, x + 100, 66], fill=(190, 194, 198), outline=(90, 94, 98), width=4); m = Image.new('L', (220, 90)); s = ['FIZZ', 'Kola', 'LIME', 'Peach', 'SELTZ'][k % 5]; ImageDraw.Draw(m).text((110, 45), s, font=fit('black', s, 210, 76), fill=255, anchor='mm'); m = m.rotate(90, expand=True); im.paste(Image.new('RGB', m.size, (252, 252, 250) if c.sum() < 560 else (30, 60, 140)), (x + 8, 68), m)
lay(512, 944, 512, 80, im, .2)
put(B, ro, hg)

# ------------------------------------------------------------------ 18: washing (greys, tinted later; last channel: where there is cloth), and feathers
C_ = np.full((N, N, 3), .8, np.float32); cl = np.zeros((N, N), np.float32); hg = np.zeros((N, N), np.float32); ro = np.full((N, N), .9, np.float32); ao = np.ones((N, N), np.float32); CW, CH = 256, 384; K = 4
def poly(*ps, r=0): m = Image.new('L', (CW * K, CH * K)); d = ImageDraw.Draw(m); [d.polygon([(x * CW * K, y * CH * K) for x, y in p], fill=255) for p in ps]; return np.asarray(m.filter(ImageFilter.GaussianBlur(r * K + 2)).point(lambda v: 255 if v > 127 else 0).resize((CW, CH), Image.LANCZOS), np.float32) / 255
def strokes(ls, wd): m = Image.new('L', (CW * K, CH * K)); d = ImageDraw.Draw(m); [d.line([(x * CW * K, y * CH * K) for x, y in l], fill=255, width=int(wd * K), joint='curve') for l in ls]; return np.asarray(m.resize((CW, CH), Image.LANCZOS), np.float32) / 255
yy, xx = np.mgrid[0:CH, 0:CW].astype(np.float32); yy /= CH; xx /= CW
def folds(pins, k):      # cloth hangs from its pegs: ridges run down from them and fade
    h_ = np.zeros((CH, CW), np.float32)
    for p in pins:
        for q in range(7): a = (q - 3) * .16 + .03 * rng.standard_normal(); h_ += np.exp(-((xx - p - a * yy * 1.3) / (.012 + .05 * yy)) ** 2) * (1 - .72 * yy) * (.7 + .6 * rng.random())
    return h_ * k + noise(CW, CH, 14, 46) * .6 + noise(CW, CH, 5) * .16
def cloth(i, m, seams, stitch, pins, tone=.86, extra=None):
    f = folds(pins, 2.6); edge = np.clip(blur(1 - m, 2.2) * 1.6, 0, 1) * m; sm = strokes(seams, 1.6); sg = strokes(stitch, .8) * (np.sin((xx * CW + yy * CH) * 1.7) > -.2); g_ = tone * (1 + .035 * blur(f, 3) - .10 * edge - .22 * sm + .16 * sg + .02 * noise(CW, CH, .7))
    c = np.repeat(g_[..., None], 3, 2)
    if extra is not None: c = extra(c)
    s = np.s_[0:CH, i * CW:(i + 1) * CW]; C_[s] = c; cl[s] = m; hg[s] = f * 1.5 - sm * 1.6 + .10 * noise(CW, CH, .8); ao[s] = 1 - .25 * sm - .3 * edge
tee = poly([(.30, .015), (.10, .07), (.0, .30), (.17, .37), (.235, .27), (.235, .985), (.765, .985), (.765, .27), (.83, .37), (1., .30), (.90, .07), (.70, .015), (.62, .015), (.58, .075), (.5, .10), (.42, .075), (.38, .015)], r=3)
def badge(c): m = Image.new('L', (CW * K, CH * K)); d = ImageDraw.Draw(m); d.ellipse([.34 * CW * K, .30 * CH * K, .66 * CW * K, .30 * CH * K + .32 * CW * K], outline=255, width=20); d.text((.5 * CW * K, .30 * CH * K + .16 * CW * K), 'NY', font=font('black', 170), fill=255, anchor='mm'); a = np.asarray(m.resize((CW, CH), Image.LANCZOS), np.float32) / 255 * (np.clip(.8 + .3 * noise(CW, CH, 2), 0, 1)); return c * (1 - .72 * a[..., None])
cloth(0, tee, [[(.38, .02), (.43, .095), (.5, .118), (.57, .095), (.62, .02)], [(.235, .27), (.27, .06)], [(.765, .27), (.73, .06)], [(.235, .955), (.765, .955)], [(.012, .275), (.18, .345)], [(.988, .275), (.82, .345)]], [[(.235, .95), (.765, .95)]], (.13, .87), extra=badge)
shirt = poly([(.33, .01), (.12, .06), (.0, .60), (.13, .625), (.225, .30), (.215, .97), (.5, .99), (.785, .97), (.775, .30), (.87, .625), (1., .60), (.88, .06), (.67, .01)], r=3); but = np.zeros((CH, CW), np.float32)
for q in range(7): but += np.exp(-(((xx - .513) * CW) ** 2 + ((yy - .14 - q * .118) * CH) ** 2) / 7)
def check(c): l = (np.abs((xx * 13) % 1 - .5) < .13) * .20 + (np.abs((yy * 19.5) % 1 - .5) < .13) * .20; return (c * (1 - l[..., None]) * (1 + .0 * l[..., None])) * (1 - .55 * np.clip(but, 0, 1))[..., None]
cloth(1, shirt, [[(.485, .07), (.485, .985)], [(.54, .07), (.54, .985)], [(.33, .02), (.42, .13), (.5, .07), (.58, .13), (.67, .02)], [(.225, .30), (.27, .05)], [(.775, .30), (.73, .05)], [(.02, .54), (.145, .57)], [(.98, .54), (.855, .57)], [(.60, .27), (.60, .42), (.72, .42), (.72, .27), (.60, .27)]], [[(.47, .08), (.47, .98)]], (.15, .85), extra=check)
jean = poly([(.08, .0), (.92, .0), (.955, .22), (.90, .985), (.575, .985), (.515, .34), (.485, .34), (.425, .985), (.10, .985), (.045, .22)], r=1.5)
def wash_(c): f = .66 + .30 * np.exp(-((xx - .27) / .11) ** 2 - ((yy - .42) / .30) ** 2) + .30 * np.exp(-((xx - .73) / .11) ** 2 - ((yy - .42) / .30) ** 2); return c * f[..., None] * (1 + .05 * noise(CW, CH, .6, 3))[..., None]
cloth(2, jean, [[(.07, .055), (.93, .055)], [(.5, .055), (.5, .34)], [(.10, .07), (.17, .17), (.30, .18)], [(.90, .07), (.83, .17), (.70, .18)], [(.40, .06), (.42, .24), (.5, .30)], [(.10, .955), (.43, .955)], [(.57, .955), (.90, .955)], [(.075, .2), (.13, .95)], [(.925, .2), (.87, .95)]], [[(.07, .062), (.93, .062)], [(.10, .08), (.18, .18), (.30, .19)], [(.90, .08), (.82, .18), (.70, .19)], [(.42, .08), (.435, .24)]], (.12, .88), extra=wash_)
towel = np.ones((CH, CW), np.float32); fr = (yy > .955) & (np.sin(xx * CW * 1.1) < -.1); towel[fr] = 0
def band(c): b_ = ((np.abs(yy - .82) < .035) | (np.abs(yy - .74) < .010) | (np.abs(yy - .90) < .010)); return np.where(b_[..., None], c * .62, c) * (1 + .07 * noise(CW, CH, 1.1))[..., None]
cloth(3, towel, [[(0, .02), (1, .02)], [(.012, 0), (.012, 1)], [(.988, 0), (.988, 1)]], [], (.06, .94), extra=band)
# a sheet with small flowers, 512 by 384
s = np.s_[384:768, 0:512]; f = np.zeros((384, 512), np.float32); y2, x2 = np.mgrid[0:384, 0:512].astype(np.float32); y2 /= 384; x2 /= 512
for p in (.05, .5, .95):
    for q in range(9): a = (q - 4) * .10; f += np.exp(-((x2 - p - a * y2 * 1.6) / (.008 + .035 * y2)) ** 2) * (1 - .7 * y2) * (.6 + .7 * rng.random())
f = f * 2.4 + noise(512, 384, 18, 60) * .6; m = Image.new('L', (2048, 1536)); d = ImageDraw.Draw(m)
for a in range(16):
    for b in range(12):
        cx, cy = a * 128 + (b % 2) * 64 + 40, b * 128 + 64; [d.ellipse([cx + 24 * math.cos(t * 1.257) - 15, cy + 24 * math.sin(t * 1.257) - 15, cx + 24 * math.cos(t * 1.257) + 15, cy + 24 * math.sin(t * 1.257) + 15], fill=170) for t in range(5)]; d.line([cx + 30, cy + 30, cx + 70, cy + 62], fill=120, width=6)
fl = np.asarray(m.resize((512, 384), Image.LANCZOS), np.float32) / 255; hem = ((y2 > .955) & (y2 < .962)) | (np.abs(y2 - .03) < .004); C_[s] = (.88 * (1 + .035 * blur(f, 3) - .25 * hem) * (1 - .42 * fl))[..., None]; cl[s] = 1; hg[s] = f * 1.5
# a pigeon. The wing: from the shoulder to its tip, front edge at the top; two dark bars, long dark feathers at the end
def feathers(w_, h_, rows, base):      # round-tipped feathers in rows, each over the next
    y, x = np.mgrid[0:h_, 0:w_].astype(np.float32); y /= h_; x /= w_; g_ = np.full((h_, w_), base, np.float32); hh = np.zeros((h_, w_), np.float32)
    for y0, y1, n in rows[::-1]:
        c = x * n; k = np.floor(c); u_ = c - k - .5; tip = y1 - .22 * (y1 - y0) * (2 * u_) ** 2; on = (y >= y0) & (y < tip); e = st(.0, .045, tip - y) * st(.5, .40, np.abs(u_)); shade = .82 + .18 * e + .05 * np.sin(k * 7.1) - .10 * (np.abs(u_) < .03); g_ = np.where(on, base * shade, g_); hh = np.where(on, e * 1.4 - (np.abs(u_) < .03) * .3, hh)
    return g_, hh, y, x
g_, hh, y, x = feathers(512, 256, [(0, .16, 26), (.08, .30, 22), (.22, .46, 18), (.36, 1.02, 17)], .74); prim = st(.50, .62, x); bars = ((np.abs(y - .56) < .045) | (np.abs(y - .80) < .05)) & (x < .56); g_ = g_ * (1 - .42 * prim * st(.15, .5, y)); g_ = np.where(bars, g_ * .24, g_); g_ *= 1 - .35 * st(.86, 1., y) * prim; n_ = 17; u_ = np.abs((x * n_) % 1 - .5); gap = (y > .97 - .42 * prim * (u_ * 2) ** 2.2 - .0 * x); s = np.s_[384:640, 512:1024]; C_[s] = g_[..., None] * np.array([.97, 1., 1.04]); cl[s] = np.where(gap, 0, 1); hg[s] = hh; ro[s] = .62
g_, hh, y, x = feathers(256, 256, [(0, .25, 9), (.15, 1.02, 8)], .60); g_ = np.where((y > .70) & (y < .90), g_ * .22, g_); s = np.s_[640:896, 512:768]; C_[s] = g_[..., None] * np.array([.97, 1., 1.04]); cl[s] = np.where(y > .985 - .10 * (np.abs((x * 8) % 1 - .5) * 2) ** 2, 0, 1); hg[s] = hh; ro[s] = .62
g_, hh, y, x = feathers(256, 256, [(k * .09 - .04, k * .09 + .13, 20) for k in range(11)], .74); s = np.s_[640:896, 768:1024]; C_[s] = (g_ * (1 + .03 * noise(256, 256, 20)))[..., None]; cl[s] = 1; hg[s] = hh * .8; ro[s] = .7
put(C_, ro, hg, cl, ao, .8)

if show:
    for i, (a, b) in enumerate(L): Image.fromarray((np.hstack([a[..., :3], b[..., :3]]) * 255).astype(np.uint8)).save(f'{show}/stands{i}.png')
import astc_encoder as ac
def mips(a, colour):
    a = a[::-1].astype(np.float32); r = [a]; x = a.copy()
    if colour: x[..., :3] = lin(x[..., :3])
    else: x[..., :2] = x[..., :2] * 2 - 1
    while x.shape[0] > 4:
        x = (x[::2, ::2] + x[1::2, ::2] + x[::2, 1::2] + x[1::2, 1::2]) / 4; q = x.copy()
        if colour: q[..., :3] = srgb(q[..., :3])
        else: q[..., :2] = q[..., :2] * .5 + .5
        r.append(q)
    return r
def squeeze(a, B): a = np.clip(a, 0, 1); n = a.shape[0]; ctx = ac.ASTCContext(ac.ASTCConfig(ac.ASTCProfile.LDR, B, B, 1, 60), 1); return ctx.compress(ac.ASTCImage(ac.ASTCType.U8, n, n, 1, (a * 255 + .5).astype(np.uint8).copy(order='C').tobytes()), ac.ASTCSwizzle.from_str('RGBA'))
b = open(path, 'rb').read(); assert b[:4] == b'WALL'; w, have, lv = struct.unpack('<iii', b[4:16]); assert w == N; at = 16; out = [b'WALL' + struct.pack('<iii', N, FIRST + len(L), lv)]
with ThreadPoolExecutor(4) as pool:
    for k in (0, 1):
        B_, = struct.unpack('<i', b[at:at + 4]); at += 4; out.append(struct.pack('<i', B_)); m_ = [mips(l[k], k == 0) for l in L]; new = [list(pool.map(lambda a: squeeze(a, B_), [l[m] for l in m_])) for m in range(lv)]
        for m in range(lv): q = ((N >> m) + B_ - 1) // B_; z = q * q * 16; out.append(b[at:at + z * FIRST]); at += z * have; assert all(len(a) == z for a in new[m]); out += new[m]
assert at == len(b); open(path, 'wb').write(b''.join(out)); print(sum(map(len, out)) / 1e6, 'MB')
