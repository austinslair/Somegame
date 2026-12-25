#!/usr/bin/env python3
"""Paints the surfaces of Queens, the bridge, the trees and the papers in the wind (src/street.cpp) and packs them for the headset: model/queens.bin.

usage: queens.py <folder with ambientCG/ and PolyHaven/> <model/queens.bin> [folder for previews]
needs numpy, scipy, pillow and astc-encoder-py. The photographs are listed in README.md; all are CC0. The file is laid out as walls.py's.
Two pictures a surface: colour + roughness (for leaves: how much of the dot they cover); bumps (two), how open it is, how much of it is bare metal. The top of a picture is v = 1.
"""
import sys, os, struct
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
import astc_encoder as ac
from concurrent.futures import ThreadPoolExecutor
src, out = sys.argv[1:3]; show = sys.argv[3] if len(sys.argv) > 3 else None; N = 1024; rng = np.random.default_rng(11)
def pic(n, k):
    p = os.path.join(src, f'ambientCG/{n}/{n}_1K-JPG_{k}.jpg')
    if not os.path.exists(p): p = os.path.join(src, f'PolyHaven/{n}/{n}_{dict(Color="diff", NormalGL="nor_gl")[k]}_1k.jpg')
    return np.asarray(Image.open(p).convert('RGB').resize((N, N)), np.float32) / 255
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
lum = lambda c: c @ np.array([.2126, .7152, .0722], np.float32); blur = lambda a, s: nd.gaussian_filter(a.astype(np.float32), s, mode='wrap'); st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def fbm(f, o=5, k=.5, fy=None):      # soft noise whose edges meet; fy: another grain up than across
    r = np.zeros((N, N), np.float32); A = 1.; fy = fy or f
    for i in range(o):
        if max(f, fy) > N // 2: break
        g = np.pad(rng.random((fy, f), np.float32), 3, 'wrap'); y, x = np.mgrid[0:N, 0:N].astype(np.float32); r += A * nd.map_coordinates(g, [y / N * fy + 3, x / N * f + 3], order=1 if max(f, fy) > 200 else 3, mode='nearest'); A *= k; f *= 2; fy *= 2
    return (r - r.min()) / (r.max() - r.min())
def bumps(h, k): gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; z = 1 / np.sqrt(gx * gx + gy * gy + 1); return np.stack([gx * z, gy * z], -1)
def nor(a, k=1): v = a[..., :2] * 2 - 1; return (v - v.mean((0, 1))) * k
L = []
def put(c, rough, n, ao=1., metal=0.): b = lambda a: np.broadcast_to(np.asarray(a, np.float32), (N, N)); L.append((np.clip(np.dstack([srgb(np.clip(c, 0, 1)), b(rough)]), 0, 1), np.clip(np.dstack([n * .5 + .5, b(ao), b(metal)]), 0, 1)))
Y, X = np.mgrid[0:N, 0:N].astype(np.float32); X = (X + .5) / N; V = 1 - (Y + .5) / N
C = lambda *v: np.array(v, np.float32); mixc = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]
F = '/usr/share/fonts/truetype/'; font = lambda n, h: ImageFont.truetype(F + n, int(h))
SERIF, SERIFB, SANS, SANSB = ('liberation/LiberationSerif-Regular.ttf', 'liberation/LiberationSerif-Bold.ttf', 'liberation/LiberationSans-Regular.ttf', 'liberation/LiberationSans-Bold.ttf')

# 0 brick, as it is laid here: 20 cm by 7, every sixth course heads out. The bricks are grey (0.42), so that every house can have its own; the last number says where the mortar is, which keeps its colour. 1.4 m
ph = lum(lin(pic('Bricks060', 'Color'))); ph = ph / blur(ph, 24); wob = (fbm(34, 4) - .5) * 5; wo2 = (fbm(31, 4) - .5) * 5; px = X * N + wob; py = V * N + wo2; H20 = N / 20; row = np.floor(py / H20) % 20; fy = (py / H20 % 1) * H20; tone = np.zeros((N, N), np.float32); warm = np.zeros((N, N), np.float32); edge = np.full((N, N), 99., np.float32)
for r in range(20):
    m = row == r; head = r % 6 == 2; n = 14 if head else 7; W = N / n; q = (px + (.25 if head else (.5 if r % 2 else 0.)) * W) / W; i = np.floor(q).astype(int) % n; fx = (q % 1) * W; A = rng.normal(0, .10, n); A[rng.random(n) < .10] -= .30; A[rng.random(n) < .06] += .22; Bw = rng.normal(0, .028, n); tone[m] = A[i][m]; warm[m] = Bw[i][m]; edge[m] = np.minimum(np.minimum(fx, W - fx), np.minimum(fy, H20 - fy))[m]
face = st(3.0, 5.6, edge + 1.6 * (fbm(120, 3) - .5)); grain = fbm(200, 2); pit = st(.70, .80, fbm(110, 3)); br = .43 * (1 + tone) * (.82 + .30 * grain) * np.clip(.55 + .45 * ph, .6, 1.4) * (1 - .35 * pit) * (.90 + .2 * fbm(5, 4)); bc = np.stack([br * (1 + warm), br, br * (1 - .8 * warm)], -1); mo = (C(.40, .385, .355) * (.72 + .35 * grain + .3 * (fbm(9, 5) - .5))[..., None])
put(mixc(mo, bc, face), .90, bumps(blur(face * 1.0 + .10 * grain - .3 * pit * face + tone * .25 * face, .9), 2.6), .62 + .38 * face, 1 - face)

# 1 clapboard: nine boards to a metre, each over the one below, painted white a good while ago
f1, f2, f3 = fbm(4, 6), fbm(40, 4), fbm(3, 5, fy=180); v9 = (V * 9) % 1; row = np.floor(V * 9); joint = np.zeros((N, N), np.float32)
for k in range(9): x0 = rng.random(); joint = np.maximum(joint, (row == k) * st(.0022, .0008, np.abs(((X - x0 + .5) % 1) - .5)))
lip = st(.07, .0, v9); grime = np.clip(.55 * st(.25, .0, v9) * (.4 + f1) + .45 * st(.55, .85, f1 * .6 + f2 * .3), 0, 1); c = C(.70, .70, .69) * (.90 + .10 * f3 + .05 * (f2 - .5))[..., None]; c = mixc(c, C(.33, .31, .27), .42 * grime); c *= (1 - .60 * np.maximum(lip, joint))[..., None]
put(c, .58 + .2 * grime, np.dstack([np.zeros((N, N)), np.full((N, N), -.10) - .75 * lip + .3 * st(.96, 1, v9)]) + bumps(f3, 1.2), 1 - .55 * lip)

# 2 roof shingles: seven courses to a metre, tabs of every width, grit on tar
row = np.floor(V * 7); v7 = (V * 7) % 1; tone = np.zeros((N, N), np.float32); gap = np.zeros((N, N), np.float32)
for k in range(7):
    x = [0]; 
    while x[-1] < .86: x.append(x[-1] + rng.uniform(.10, .24))
    x[-1] = 1.; off = rng.random(); u = (X + off) % 1; m = row == k
    for a, e in zip(x, x[1:]): tone[m & (u >= a) & (u < e)] = rng.random(); gap = np.maximum(gap, m * st(.0045, .002, np.abs(u - a)) * (rng.random() < .8))
grit = rng.random((N, N), np.float32); grit = blur(grit, .7); grit = (grit - grit.mean()) / grit.std(); s1 = fbm(5, 5); lipS = st(.13, .02, v7); c = C(.30, .295, .29) * (.62 + .55 * tone + .16 * grit + .35 * (s1 - .5))[..., None]; c *= (1 - .62 * lipS)[..., None] * (1 - .7 * gap)[..., None]
put(c, .93, bumps(blur(grit * .12 + tone * .9 * (v7 > .06), .8) - gap * .7, 1.1) - np.dstack([np.zeros((N, N)), .55 * lipS]), 1 - .5 * np.maximum(lipS, gap))

# 3 concrete: steps, kerbs, the feet of lamps, garden paths
c3 = lin(pic('Concrete034', 'Color')); c3 = c3 / c3.mean(); st3 = fbm(5, 6); put(np.clip(c3 * .37 * C(1.04, 1., .93) * (.80 + .4 * st3)[..., None], 0, 1), .88, nor(pic('Concrete034', 'NormalGL'), .8), 1)

# 4 grass
g4 = lin(pic('leafy_grass', 'Color')); y4 = fbm(4, 5); g4 = g4 * C(.44, .62, .36) * (.85 + .4 * y4)[..., None]; put(np.clip(g4, 0, 1), .92, nor(pic('leafy_grass', 'NormalGL'), .8), .75 + .25 * st(.02, .12, lum(g4)))

# 5 bark: deep furrows that run up and part round long plates
w = fbm(5, 4, fy=2); u = (X * 15 + (w - .5) * 1.3 + (fbm(24, 4, fy=8) - .5) * .9) ; r = np.abs(((u + .10 * np.sin(V * 2 * np.pi * 3 + np.floor(u) * 2.1)) % 1) - .5) * 2; r2 = fbm(30, 4, fy=9); r3 = fbm(90, 3, fy=30); plate = st(.10, .55, r) * (.6 + .4 * r2); cr = st(.60, .74, fbm(30, 3, fy=22)) * .55
h5 = plate * (1 - cr) + .25 * r3; c = mixc(np.broadcast_to(C(.055, .045, .036), (N, N, 3)), C(.215, .185, .150) * (.7 + .5 * r3)[..., None], np.clip(h5, 0, 1)); c = mixc(c, C(.13, .16, .085) * (.7 + .5 * r3)[..., None], .45 * st(.60, .80, fbm(4, 5))); put(c, .94, bumps(blur(h5, 1.2), 2.8), .45 + .55 * st(.05, .6, h5))

# 6 paint on steel or wood, brushed on more than once: small runs, chips on the high spots, rust that ran. White, so that anything can be painted with it
p1, p2, p3, p4 = fbm(5, 6), fbm(30, 5), fbm(120, 3), fbm(110, 3, fy=3); chip = .75 * st(.765, .80, p2 * .50 + p3 * .25 + p1 * .30); halo = np.clip(blur(chip, 5) * 1.8, 0, 1); run = np.zeros((N, N), np.float32); acc = np.zeros(N, np.float32)
for y in range(-N, N): acc = np.maximum(acc * .985, chip[y % N]); run[y % N] = acc
run = blur(run * st(.4, .7, p4), 1); c = np.ones((N, N, 3), np.float32) * (.76 + .16 * p1 + .06 * p4)[..., None]; c = mixc(c, C(.52, .33, .20), .38 * np.clip(run + halo, 0, 1)); c = mixc(c, C(.24, .095, .045) * (.55 + .8 * p3)[..., None], chip)
put(c, .42 + .16 * p1 + .38 * chip + .2 * run, bumps(blur(p3 * .10 - chip * .35, .8), 1.4) + bumps(blur(p2, 5), 2.2), 1 - .25 * chip, chip)

# 7 what blows about: the front of a newspaper, a page from inside it, a flyer, a menu. A quarter each
def greek(d, x, y, w, h, s=9, lead=12, ink=52):
    while y + s < h:
        q = x
        while q < x + w - 6:
            l = min(rng.integers(8, 46), x + w - q); d.rectangle([q, y, q + l, y + s * .52], fill=(ink + int(rng.integers(0, 34)),) * 3); q += l + 5
        y += lead if rng.random() > .07 else lead * 1.7
def mid(d, s, x, y, f, fill=(24, 24, 26)): d.text((x - f.getlength(s) / 2, y), s, font=f, fill=fill)
def halftone(w, h, kind):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); a = .78 - .25 * y / h; X0 = 0
    while X0 < w: ww = int(rng.integers(w // 14, w // 6)); top = int(h * rng.uniform(.25, .75)); a[top:, X0:X0 + ww] = rng.uniform(.18, .5); a[top:, X0:X0 + ww][::9, ::7] += .25; X0 += ww
    if kind: a[int(h * .8):] = .3 + .12 * np.sin(y[int(h * .8):] * .7 + x[int(h * .8):] * .05)
    dots = .5 + .25 * (np.cos((x + y) * 1.1) + np.cos((x - y) * 1.1)); return Image.fromarray((np.clip(.12 + .80 * (a * .75 + .25 * dots * a * 1.5), 0, 1) * 255).astype(np.uint8)).convert('RGB')
P = Image.new('RGB', (2048, 2048)); 
def page(i, tone): im = Image.new('RGB', (1024, 1024), tone); return im, ImageDraw.Draw(im)
im, d = page(0, (208, 201, 184)); mid(d, 'The Harbor Ledger', 512, 26, font(SERIFB, 104)); d.line([24, 158, 1000, 158], fill=(30, 30, 30), width=3); mid(d, 'NEW YORK    LATE CITY EDITION    TWO DOLLARS', 512, 166, font(SERIF, 24)); d.line([24, 200, 1000, 200], fill=(30, 30, 30), width=2)
mid(d, 'WHO IS THE SWINGER', 512, 214, font(SERIFB, 84)); mid(d, 'OVER MIDTOWN?', 512, 296, font(SERIFB, 84)); im.paste(halftone(560, 330, 1), (24, 402)); d.rectangle([24, 402, 584, 732], outline=(40, 40, 40), width=2); greek(d, 24, 742, 270, 1004); greek(d, 312, 742, 270, 1004); greek(d, 604, 470, 186, 1004); greek(d, 810, 470, 190, 1004); d.text((604, 402), 'Seen from\n40 rooftops', font=font(SERIFB, 34), fill=(28, 28, 30), spacing=0); P.paste(im, (0, 0))
im, d = page(1, (205, 198, 181)); d.text((24, 14), 'B6   METRO', font=font(SERIFB, 34), fill=(30, 30, 30)); d.line([24, 58, 1000, 58], fill=(30, 30, 30), width=2); d.text((24, 66), 'Bridge gets its first new coat in years', font=font(SERIFB, 54), fill=(28, 28, 30)); im.paste(halftone(470, 270, 0), (24, 140)); greek(d, 24, 424, 224, 1004); greek(d, 270, 424, 224, 1004); greek(d, 516, 140, 224, 600); d.rectangle([516, 620, 1000, 1000], outline=(30, 30, 30), width=5); mid(d, 'MATTRESSES', 758, 650, font(SANSB, 70)); mid(d, 'HALF PRICE', 758, 740, font(SANSB, 76)); mid(d, 'THIS WEEKEND ONLY', 758, 850, font(SANSB, 40)); greek(d, 762, 140, 238, 600); P.paste(im, (1024, 0))
im, d = page(2, (226, 222, 206)); mid(d, 'LOST CAT', 512, 40, font(SANSB, 170)); k = 512; d.rounded_rectangle([232, 250, 792, 690], 8, fill=(150, 146, 138)); d.ellipse([350, 380, 674, 700], fill=(70, 62, 56)); d.ellipse([410, 300, 614, 480], fill=(82, 72, 64)); d.polygon([(418, 350), (424, 258), (500, 316)], fill=(82, 72, 64)); d.polygon([(606, 350), (600, 258), (524, 316)], fill=(82, 72, 64)); d.ellipse([452, 372, 486, 400], fill=(196, 190, 90)); d.ellipse([538, 372, 572, 400], fill=(196, 190, 90)); d.ellipse([465, 374, 473, 398], fill=(12, 12, 12)); d.ellipse([551, 374, 559, 398], fill=(12, 12, 12)); d.rectangle([232, 690, 792, 720], fill=(226, 222, 206)); mid(d, 'answers to BISCUIT', 512, 720, font(SANS, 64)); mid(d, 'last seen on a fire escape', 512, 800, font(SANS, 50)); mid(d, 'REWARD', 512, 868, font(SANSB, 104), (170, 30, 26)); P.paste(im, (0, 1024))
im, d = page(3, (222, 206, 158)); d.rectangle([0, 0, 1024, 210], fill=(150, 26, 22)); mid(d, 'MOON GARDEN', 512, 30, font(SERIFB, 112), (240, 220, 160)); mid(d, 'noodles   dumplings   we deliver', 512, 150, font(SERIF, 42), (240, 220, 160))
for q, s in enumerate(('Pork dumplings  8.50', 'Scallion pancake  6.00', 'Beef noodle soup  13.25', 'Cold sesame noodles  9.75', 'Salt fish fried rice  12.50', 'String beans, garlic  10.00', 'Wonton soup  7.25', 'Orange chicken  14.00')): d.text((60, 250 + q * 88), s.split('  ')[0], font=font(SERIFB, 52), fill=(60, 26, 20)); t = s.split('  ')[1]; d.text((960 - font(SERIFB, 52).getlength(t), 250 + q * 88), t, font=font(SERIFB, 52), fill=(150, 26, 22))
P.paste(im, (1024, 1024)); pc = lin(np.asarray(P.resize((N, N), Image.LANCZOS), np.float32) / 255); e1, e2, e3 = fbm(6, 6), fbm(50, 4), fbm(9, 3); crease = np.maximum(st(.006, .0, np.abs(((X * 2) % 1) - .5) / 2), st(.006, .0, np.abs(((V * 2) % 1) - .5) / 2)); ridg = 1 - np.abs(e3 * 2 - 1); wr = st(.93, 1., ridg)
pc = mixc(pc, C(.30, .235, .15), .45 * st(.60, .85, e1)) * (.92 + .1 * e2 - .18 * crease - .12 * wr)[..., None]; put(pc, .86, bumps(blur(e3 * 2 + ridg * .8, 1.5), 7) + bumps(blur(crease, 1), .8), 1)

# 8 leaves on their twigs, four sprays of them
im = Image.new('RGBA', (2048, 2048)); nn = Image.new('RGB', (2048, 2048), (128, 128, 255)); d = ImageDraw.Draw(im); dn = ImageDraw.Draw(nn)
def leaf(x, y, a, l, shade):
    ca, sa = np.cos(a), np.sin(a); T = lambda u, v: (x + (u * ca - v * sa) * l, y + (u * sa + v * ca) * l); up = [(0, 0), (.12, .10), (.30, .21), (.48, .235), (.68, .18), (.86, .08), (1, 0)]; tx, ty = rng.normal(0, .30, 2); base = np.array([62, 92, 30]) * shade * rng.uniform(.85, 1.15) + np.array([rng.uniform(-6, 26), 0, 0]) * shade
    for s, k in ((1, 1.07), (-1, .90)):
        w = rng.uniform(.8, 1.1); p = [T(u, s * v * w) for u, v in up]; d.polygon(p, fill=tuple(int(np.clip(c * k, 0, 255)) for c in base) + (255,)); nx, ny = tx - s * sa * -.28, ty + s * ca * -.28; dn.polygon(p, fill=(int(np.clip(128 + 127 * nx, 0, 255)), int(np.clip(128 - 127 * ny, 0, 255)), 255))
    d.line([T(0, 0), T(.96, 0)], fill=tuple(int(np.clip(c * 1.32, 0, 255)) for c in base) + (255,), width=3)
    for u in (.2, .36, .52, .68):
        for s in (-1, 1): d.line([T(u, 0), T(u + .14, s * .17 * (1 - (u - .4) ** 2 * 2))], fill=tuple(int(np.clip(c * 1.16, 0, 255)) for c in base) + (255,), width=1)
for q in range(4):
    ox, oy = (q % 2) * 1024, (q // 2) * 1024; tw = []
    def twig(x, y, a, l, w):
        n = 7; p = [(x, y)]
        for i in range(n): a += rng.normal(0, .16); x += np.cos(a) * l / n; y += np.sin(a) * l / n; p.append((x, y))
        d.line([(int(a_), int(b_)) for a_, b_ in p], fill=(70, 56, 42, 255), width=w); tw.append((p, a, l)); return p
    for k in range(9): a0 = k * 2 * np.pi / 9 + rng.normal(0, .25); p = twig(ox + 512, oy + 512, a0, rng.uniform(300, 400), 9); m = p[3]; [twig(m[0], m[1], a0 + s * rng.uniform(.5, .9), rng.uniform(150, 220), 5) for s in (-1, 1)]
    todo = []
    for p, a, l in tw:
        for i in range(1, len(p)):
            for s in (-1, 1): dirn = np.arctan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]); todo.append((p[i][0], p[i][1], dirn + s * rng.uniform(.5, 1.25), rng.uniform(80, 128)))
        todo.append((p[-1][0], p[-1][1], a, rng.uniform(100, 130)))
    rng.shuffle(todo); K = len(todo)
    for k, (x, y, a, l) in enumerate(todo):
        ex, ey = x + np.cos(a) * l, y + np.sin(a) * l
        if ox + 14 < min(x, ex) - 20 and max(x, ex) + 20 < ox + 1010 and oy + 14 < min(y, ey) - 20 and max(y, ey) + 20 < oy + 1010: leaf(x, y, a, l, .55 + .62 * k / K)
a = np.asarray(im.resize((N, N), Image.LANCZOS), np.float32) / 255; al = a[..., 3]; far = nd.distance_transform_edt(al < .5, return_indices=True)[1]; col = a[..., :3][far[0], far[1]]; n8 = np.asarray(nn.resize((N, N), Image.LANCZOS), np.float32) / 255; put(lin(col), al, (n8[..., :2] * 2 - 1), .55 + .45 * st(.10, .45, lum(col)))

# 9 behind glass and in doorways. Upper left: four rooms seen through a window; upper right a garage door; lower left a front door with a pane; lower right the grille of an air conditioner
im = Image.new('RGB', (2048, 2048)); d = ImageDraw.Draw(im); hh = Image.new('L', (2048, 2048), 128); dh = ImageDraw.Draw(hh)
for q in range(4):
    x, y = (q % 2) * 512, (q // 2) * 512; r = Image.fromarray(np.uint8(np.clip(np.linspace(46, 20, 512)[:, None, None] * np.array([1.05, .98, .86]) * np.ones((512, 512, 3)), 0, 255))); im.paste(r, (x, y))
    if q == 0:
        for k in range(0, 300, 15): d.rectangle([x, y + k, x + 512, y + k + 11], fill=(172 - k // 12, 168 - k // 12, 156 - k // 12)); d.line([x, y + k + 13, x + 512, y + k + 13], fill=(84, 80, 74), width=3)
        d.rectangle([x, y + 300, x + 512, y + 312], fill=(150, 146, 136))
    if q in (1, 3):
        for s in range(512):
            e = 150 + 26 * np.sin(s * .02) if q == 1 else 256
            if s < e or s > 512 - e: t = .62 + .24 * np.sin(s * .16 + 1.3 * np.sin(s * .045)) + .10 * np.sin(s * .41); cc = np.array([186, 178, 160]) if q == 1 else np.array([196, 196, 194]); d.line([x + s, y, x + s, y + 512], fill=tuple(int(v * t) for v in cc))
    if q == 2: d.rectangle([x, y, x + 512, y + 150], fill=(164, 152, 122)); d.rectangle([x, y + 150, x + 512, y + 160], fill=(120, 110, 88)); d.rectangle([x + 300, y + 300, x + 420, y + 512], fill=(50, 38, 28)); d.ellipse([x + 110, y + 260, x + 220, y + 350], fill=(150, 118, 70)); d.rectangle([x + 158, y + 350, x + 172, y + 512], fill=(60, 48, 36))
d.rectangle([1024, 0, 2048, 1024], fill=(206, 205, 200)); dh.rectangle([1024, 0, 2048, 1024], fill=150)
for r in range(4):
    for k in range(4): x0, y0 = 1024 + k * 256 + 26, r * 256 + 34; d.rectangle([x0, y0, x0 + 204, y0 + 188], fill=(190, 189, 184)); d.rectangle([x0 + 16, y0 + 16, x0 + 188, y0 + 172], fill=(208, 207, 202)); dh.rectangle([x0, y0, x0 + 204, y0 + 188], fill=96); dh.rectangle([x0 + 16, y0 + 16, x0 + 188, y0 + 172], fill=146)
    d.rectangle([1024, r * 256, 2048, r * 256 + 7], fill=(66, 64, 60)); dh.rectangle([1024, r * 256, 2048, r * 256 + 7], fill=30)
d.rectangle([0, 1024, 1024, 2048], fill=(200, 198, 194)); dh.rectangle([0, 1024, 1024, 2048], fill=150); d.rectangle([190, 1100, 834, 1500], fill=(30, 32, 34)); dh.rectangle([190, 1100, 834, 1500], fill=80); d.rectangle([500, 1100, 524, 1500], fill=(200, 198, 194)); d.rectangle([190, 1290, 834, 1312], fill=(200, 198, 194))
for x0 in (150, 550): d.rectangle([x0, 1580, x0 + 330, 1960], fill=(176, 174, 170)); d.rectangle([x0 + 24, 1604, x0 + 306, 1936], fill=(202, 200, 196)); dh.rectangle([x0, 1580, x0 + 330, 1960], fill=92); dh.rectangle([x0 + 24, 1604, x0 + 306, 1936], fill=146)
d.ellipse([890, 1530, 950, 1590], fill=(170, 130, 60)); d.ellipse([904, 1450, 936, 1482], fill=(150, 116, 56)); d.rectangle([1024, 1024, 2048, 2048], fill=(176, 173, 164)); dh.rectangle([1024, 1024, 2048, 2048], fill=150)
for k in range(17): d.rectangle([1090, 1100 + k * 40, 1720, 1100 + k * 40 + 20], fill=(52, 50, 47)); dh.rectangle([1090, 1100 + k * 40, 1720, 1100 + k * 40 + 20], fill=70)
d.rectangle([1770, 1100, 1980, 1400], fill=(60, 58, 56)); d.ellipse([1820, 1460, 1930, 1570], fill=(70, 68, 64)); d.rectangle([1090, 1850, 1980, 1960], fill=(150, 147, 138))
c9 = lin(np.asarray(im.resize((N, N), Image.LANCZOS), np.float32) / 255); h9 = np.asarray(hh.resize((N, N), Image.LANCZOS), np.float32) / 255; dt = fbm(6, 6); c9 *= (.86 + .2 * dt)[..., None]; put(c9, .45 + .15 * dt, bumps(blur(h9, .9), 5), 1)

# 10 woodwork, painted often and well: the brush, a little dirt in the corners, nothing that rusts
w1, w2, w3 = fbm(4, 6), fbm(150, 3, fy=5), fbm(26, 4); c = np.ones((N, N, 3), np.float32) * (.80 + .05 * w1 + .04 * w2 - .03 * w3)[..., None]; c = mixc(c, C(.50, .47, .40), .22 * st(.62, .85, w1 * .7 + w3 * .3)); put(c, .46 + .12 * w1, bumps(blur(w2, .8), .9) + bumps(blur(w3, 4), 1.4), 1)

# 11 small things. Upper left an oak door with a long pane; upper right a garage door with a row of windows; lower left four squares: the lens of a traffic light, the diodes of a street lamp, the hand, the walker; lower right: a shutter, a leaded window, a sign that says ONE WAY and the weave of a wire basket's bag
im = Image.new('RGB', (2048, 2048), (128, 128, 128)); d = ImageDraw.Draw(im); hh = Image.new('L', (2048, 2048), 128); dh = ImageDraw.Draw(hh)
def panel(x0, y0, x1, y1, c, w=16): e = lambda k: tuple(int(v * k) for v in c); d.rectangle([x0, y0, x1, y1], fill=e(.55)); d.polygon([(x0, y1), (x1, y1), (x1 - w, y1 - w), (x0 + w, y1 - w)], fill=e(1.12)); d.rectangle([x0 + w, y0 + w, x1 - w, y1 - w], fill=c); dh.rectangle([x0, y0, x1, y1], fill=70); dh.rectangle([x0 + w, y0 + w, x1 - w, y1 - w], fill=140)
oak = (146, 92, 50); d.rectangle([0, 0, 1024, 1024], fill=oak); dh.rectangle([0, 0, 1024, 1024], fill=128)
for x in (90, 770): panel(x, 70, x + 164, 560, oak); panel(x, 620, x + 164, 950, oak)
panel(300, 620, 724, 950, oak); d.rounded_rectangle([296, 60, 728, 570], 200, fill=(84, 50, 26)); d.rounded_rectangle([322, 86, 702, 544], 180, fill=(196, 176, 130)); dh.rounded_rectangle([296, 60, 728, 570], 200, fill=170); dh.rounded_rectangle([322, 86, 702, 544], 180, fill=70)
for k in range(1, 4): d.line([322 + k * 95, 92, 322 + k * 95, 538], fill=(60, 50, 38), width=7)
for k in range(1, 4): d.line([328, 86 + k * 114, 696, 86 + k * 114], fill=(60, 50, 38), width=7)
d.ellipse([480, 280, 544, 344], fill=(150, 60, 40)); d.ellipse([950, 560, 1000, 610], fill=(196, 156, 74)); d.ellipse([962, 480, 988, 506], fill=(190, 150, 70)); dh.ellipse([950, 560, 1000, 610], fill=230)
W_ = (214, 212, 205); d.rectangle([1024, 0, 2048, 1024], fill=W_)
for r in range(4):
    for k in range(4):
        x0, y0 = 1024 + k * 256 + 22, r * 256 + 26
        if r == 0: d.rectangle([x0, y0 + 20, x0 + 212, y0 + 196], fill=(120, 118, 112)); d.rounded_rectangle([x0 + 12, y0 + 32, x0 + 200, y0 + 184], 60 if k else 60, fill=(34, 38, 44)); d.line([x0 + 106, y0 + 32, x0 + 106, y0 + 184], fill=W_, width=9); d.line([x0 + 12, y0 + 110, x0 + 200, y0 + 110], fill=W_, width=9); dh.rectangle([x0, y0 + 20, x0 + 212, y0 + 196], fill=84)
        else:
            d.rectangle([x0, y0, x0 + 212, y0 + 204], fill=(196, 194, 187)); dh.rectangle([x0, y0, x0 + 212, y0 + 204], fill=104)
            for q in range(1, 6): d.line([x0 + q * 35, y0, x0 + q * 35, y0 + 204], fill=(150, 148, 142), width=4); dh.line([x0 + q * 35, y0, x0 + q * 35, y0 + 204], fill=70, width=5)
    d.rectangle([1024, r * 256, 2048, r * 256 + 6], fill=(80, 78, 72)); dh.rectangle([1024, r * 256, 2048, r * 256 + 6], fill=30)
for x in (1240, 1780): d.rectangle([x, 560, x + 14, 640], fill=(30, 30, 30)); d.rectangle([x - 30, 700, x + 44, 716], fill=(30, 30, 30))
yy, xx = np.mgrid[0:512, 0:512].astype(np.float32); r_ = np.hypot(xx - 256, yy - 256) / 256; g1 = (.62 + .38 * np.cos(xx * 2 * np.pi / 34)) * (.62 + .38 * np.cos((yy + 9 * np.cos(xx * 2 * np.pi / 34)) * 2 * np.pi / 26)); lens = np.clip((.42 + .75 * g1) * (1.12 - .45 * r_ ** 2), 0, 1); im.paste(Image.fromarray(np.uint8(np.dstack([lens] * 3) * 255)), (0, 1024))
u_, v_ = (xx % 64) - 32, (yy % 64) - 32; led = np.exp(-(u_ ** 2 + v_ ** 2) / 150.) + .10 + .05 * (np.maximum(np.abs(u_), np.abs(v_)) < 28); im.paste(Image.fromarray(np.uint8(np.clip(np.dstack([led] * 3), 0, 1) * 255)), (512, 1024))
def dots(draw, col): m = Image.new('L', (512, 512)); draw(ImageDraw.Draw(m)); a = np.asarray(m, np.float32) / 255; q = np.exp(-(((xx % 20) - 10) ** 2 + ((yy % 20) - 10) ** 2) / 34.); return Image.fromarray(np.uint8(np.clip((a * (.22 + .9 * q))[..., None] * np.array(col), 0, 1) * 255))
def hand(m):
    for x, y0, w in ((150, 130, 48), (208, 76, 50), (268, 66, 50), (328, 100, 46)): m.rounded_rectangle([x, y0, x + w, 330], 24, fill=255)
    m.rounded_rectangle([150, 240, 374, 450], 60, fill=255); m.line([(160, 400), (76, 290)], fill=255, width=50); m.ellipse([52, 262, 104, 314], fill=255)
def walker(m): m.ellipse([236, 44, 306, 114], fill=255); m.line([(262, 130), (246, 290)], fill=255, width=74); m.line([(250, 280), (330, 370), (340, 462)], fill=255, width=42, joint='curve'); m.line([(246, 280), (200, 380), (128, 452)], fill=255, width=42, joint='curve'); m.line([(262, 148), (340, 220), (384, 270)], fill=255, width=32, joint='curve'); m.line([(252, 148), (176, 210), (160, 290)], fill=255, width=32, joint='curve')
im.paste(dots(hand, (1., .36, .05)), (0, 1536)); im.paste(dots(walker, (.95, .97, 1.)), (512, 1536)); dh.rectangle([0, 1024, 1024, 2048], fill=128)
d.rectangle([1024, 1024, 1280, 2048], fill=(205, 205, 205)); dh.rectangle([1024, 1024, 1280, 2048], fill=150)      # the shutter
for y0, y1 in ((1064, 1510), (1560, 2008)):
    for y in range(y0, y1, 30): d.rectangle([1064, y, 1240, y + 21], fill=(188, 188, 188)); d.rectangle([1064, y + 21, 1240, y + 30], fill=(74, 74, 74)); [dh.line([1064, y + q, 1240, y + q], fill=60 + q * 5) for q in range(30)]
d.rectangle([1280, 1024, 1792, 2048], fill=(58, 62, 66)); g2 = np.linspace(1.25, .7, 1024)      # leaded glass
gl = Image.new('RGB', (512, 1024), (74, 80, 84)); gd = ImageDraw.Draw(gl)
for y in range(-800, 1100, 74): gd.line([0, y, 512, y + 760], fill=(22, 22, 24), width=9); gd.line([0, y + 760, 512, y], fill=(22, 22, 24), width=9)
im.paste(gl, (1280, 1024))
d.rectangle([1280, 1024, 1300, 2048], fill=(40, 26, 18)); d.rectangle([1772, 1024, 1792, 2048], fill=(40, 26, 18)); d.rectangle([1280, 1024, 1792, 1044], fill=(40, 26, 18)); d.rectangle([1280, 2028, 1792, 2048], fill=(40, 26, 18))
d.rectangle([1792, 1024, 2048, 2048], fill=(20, 20, 22)); sg = Image.new('RGB', (1024, 256), (14, 14, 15)); sd = ImageDraw.Draw(sg); sd.polygon([(40, 128), (190, 30), (190, 78), (984, 78), (984, 178), (190, 178), (190, 226)], fill=(226, 226, 220)); sd.text((270, 74), 'ONE WAY', font=font(SANSB, 96), fill=(14, 14, 15)); im.paste(sg.rotate(90, expand=True), (1792, 1024)); dh.rectangle([1792, 1024, 2048, 2048], fill=128)
big = np.asarray(im, np.float32) / 255; wood = np.asarray(Image.fromarray(np.uint8(fbm(3, 5, fy=90) * 255)).rotate(90).resize((512, 512)), np.float32) / 255; cx = lin(np.asarray(im.resize((N, N), Image.LANCZOS), np.float32) / 255); cx[:512, :512] *= (.55 + .8 * wood)[..., None]; hx = np.asarray(hh.resize((N, N), Image.LANCZOS), np.float32) / 255; put(cx, .42, bumps(blur(hx, .8), 5), 1)

# 12 boards of a garden fence, grey from the weather: seven to a metre
u = X * 7; i = np.floor(u).astype(int) % 7; f = u % 1; tn = rng.uniform(.72, 1.15, 7)[i]; ws = np.arange(7)[i]; z1 = fbm(60, 4, fy=3); z2 = fbm(4, 5); gapb = st(.035, .015, np.minimum(f, 1 - f)); knot = .6 * st(.90, .95, fbm(26, 2, fy=15)); c = C(.30, .245, .185) * (tn * (.62 + .62 * z1) * (.8 + .4 * z2))[..., None]; c = mixc(c, C(.26, .25, .235), .45 * z2); c *= (1 - .5 * knot)[..., None] * (1 - .88 * gapb)[..., None]; put(c, .93, bumps(blur(z1 * .5 - gapb * 1.2, .8), 2.4), 1 - .6 * gapb)

# 13 twigs of a street tree, eight of them side by side, each from its foot at the bottom up: half a metre by one
im = Image.new('RGBA', (2048, 2048)); nn = Image.new('RGB', (2048, 2048), (128, 128, 255)); d = ImageDraw.Draw(im); dn = ImageDraw.Draw(nn)
def blade(x, y, a, l, shade, hue):      # an oval leaf with a drawn-out tip and a toothed edge, its two halves tipped a little against each other
    ca, sa = np.cos(a), np.sin(a); bend = rng.normal(0, .10); T = lambda u, v: (x + (u * ca - (v + bend * u * u) * sa) * l, y + (u * sa + (v + bend * u * u) * ca) * l); us = np.linspace(0, 1, 15); wid = .30 * np.sin(np.pi * us ** .78) ** .85 * (1 - .25 * us); wid[1:-1] += np.where(np.arange(13) % 2, .012, -.012); base = np.array([58 + 26 * hue, 84 + 12 * hue, 34 - 6 * hue]) * shade; tx, ty = rng.normal(0, .26, 2); fold = rng.uniform(.75, 1.05)
    for s, k in ((1, 1.05), (-1, .95)):
        p = [T(u, s * w * (fold if s > 0 else 1)) for u, w in zip(us, wid)]; d.polygon(p, fill=tuple(int(np.clip(c * k, 0, 255)) for c in base) + (255,)); nx, ny = tx + s * sa * .24, ty - s * ca * .24; dn.polygon(p, fill=(int(np.clip(128 + 127 * nx, 0, 255)), int(np.clip(128 - 127 * ny, 0, 255)), 255))
    d.line([T(u, 0) for u in us], fill=tuple(int(np.clip(c * 1.18, 0, 255)) for c in base) + (255,), width=2)
    for u in (.18, .32, .46, .60, .74):
        for s in (-1, 1): d.line([T(u, 0), T(u + .13, s * .20 * (1 - abs(u - .4)))], fill=tuple(int(np.clip(c * 1.08, 0, 255)) for c in base) + (255,), width=1)
for q in range(8):
    ox, oy = (q % 4) * 512, 2048 - (q // 4) * 1024; tw = []
    def shoot(x, y, a, l, w, n=9):
        p = [(x, y)]
        for i in range(n): a += rng.normal(0, .07); x += np.cos(a) * l / n; y += np.sin(a) * l / n; p.append((x, y))
        for i in range(n): d.line([p[i], p[i + 1]], fill=(74, 62, 48, 255), width=max(2, int(w * (1 - .7 * i / n))))
        tw.append((p, a, l)); return p
    p = shoot(ox + 256, oy - 2, -np.pi / 2 + rng.normal(0, .04), 850, 11, 14)
    for k in range(2, 12): s = 1 if (k + q) % 2 else -1; shoot(*p[k], -np.pi / 2 + s * rng.uniform(.62, 1.0), (225 - 11 * abs(k - 5)) * rng.uniform(.8, 1.1), 5, 6)
    todo = []
    for i_, (p, a, l) in enumerate(tw):
        for i in range(1 if i_ else 2, len(p)):
            dirn = np.arctan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0])
            for s in (-1, 1): todo.append((*p[i], dirn + s * rng.uniform(.45, 1.15), rng.uniform(66, 100)))
        todo.append((*p[-1], a, rng.uniform(80, 104)))
    rng.shuffle(todo); K = len(todo)
    for k, (x, y, a, l) in enumerate(todo):
        ex, ey = x + np.cos(a) * l, y + np.sin(a) * l
        if ox + 26 < min(x, ex) and max(x, ex) < ox + 486 and oy - 1000 < min(y, ey) and max(y, ey) < oy - 26: blade(x, y, a, l, .62 + .50 * (k / K) ** 1.3 + rng.normal(0, .04), rng.beta(1.3, 3.2))
a = np.asarray(im.resize((N, N), Image.LANCZOS), np.float32) / 255; al = a[..., 3]; far = nd.distance_transform_edt(al < .5, return_indices=True)[1]; col = a[..., :3][far[0], far[1]]; n8 = np.asarray(nn.resize((N, N), Image.LANCZOS), np.float32) / 255; put(lin(col), al, (n8[..., :2] * 2 - 1), .60 + .40 * st(.10, .40, lum(col)))

if show:
    for i, (a, b) in enumerate(L): x = a[..., :3] * (a[..., 3:] if i in (8, 13) else 1); Image.fromarray((np.hstack([x, b[..., :3]]) * 255).astype(np.uint8)).save(f'{show}/queens{i}.png')
def mips(a, colour, leaf):
    a = a[::-1].astype(np.float32); r = [a]; x = a.copy(); want = (a[..., 3] > .5).mean()
    if colour: x[..., :3] = lin(x[..., :3])
    else: x[..., :2] = x[..., :2] * 2 - 1
    while x.shape[0] > 4:
        x = (x[::2, ::2] + x[1::2, ::2] + x[::2, 1::2] + x[1::2, 1::2]) / 4; y = x.copy()
        if colour: y[..., :3] = srgb(y[..., :3])
        else: y[..., :2] = y[..., :2] * .5 + .5
        if leaf: t = np.quantile(y[..., 3], 1 - want); y[..., 3] = np.clip(y[..., 3] * .5 / max(t, .05), 0, 1)      # as much leaf far off as close by
        r.append(y)
    return r
B = 6; all_ = [[mips(l[k], k == 0, i in (8, 13) and k == 0) for i, l in enumerate(L)] for k in (0, 1)]; lv = len(all_[0][0])
def squeeze(a): a = np.clip(a, 0, 1); n = a.shape[0]; ctx = ac.ASTCContext(ac.ASTCConfig(ac.ASTCProfile.LDR, B, B, 1, 60), 1); return ctx.compress(ac.ASTCImage(ac.ASTCType.U8, n, n, 1, (a * 255 + .5).astype(np.uint8).copy(order='C').tobytes()), ac.ASTCSwizzle.from_str('RGBA'))
with ThreadPoolExecutor(4) as pool: done = [[list(pool.map(squeeze, [l[m] for l in w])) for m in range(lv)] for w in all_]
with open(out, 'wb') as f:
    f.write(b'WALL' + struct.pack('<iii', N, len(L), lv))
    for w in done: f.write(struct.pack('<i', B)); [f.write(l) for m in w for l in m]
    print(f.tell() / 1e6, 'MB')
