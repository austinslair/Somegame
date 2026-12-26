#!/usr/bin/env python3
"""Paints what the player's home is made of (src/home.inc) and packs it for the headset: model/home.bin.

usage: home.py <folder with ambientCG/ and PolyHaven/> <model/home.bin> [folder for previews]
needs numpy, scipy, pillow and astc-encoder-py. The photographs are listed in README.md; all are CC0. The file is laid out as walls.py's.
Two pictures a surface: colour + roughness; bumps (two), how open it is, how much of it keeps its own colour when painted. The top of a picture is v = 1. Every name on a book, a poster or a box is made up.
"""
import sys, os, struct
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as nd
import astc_encoder as ac
from concurrent.futures import ThreadPoolExecutor
src, out = sys.argv[1:3]; show = sys.argv[3] if len(sys.argv) > 3 else None; N = 1024; rng = np.random.default_rng(23)
def pic(n, k):
    p = os.path.join(src, f'ambientCG/{n}/{n}_1K-JPG_{k}.jpg')
    if not os.path.exists(p): p = os.path.join(src, f'PolyHaven/{n}/{n}_{dict(Color="diff", NormalGL="nor_gl")[k]}_1k.jpg')
    return np.asarray(Image.open(p).convert('RGB').resize((N, N)), np.float32) / 255
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
lum = lambda c: c @ np.array([.2126, .7152, .0722], np.float32); blur = lambda a, s: nd.gaussian_filter(a.astype(np.float32), s, mode='wrap'); st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def fbm(f, o=5, k=.5, fy=None):
    r = np.zeros((N, N), np.float32); A = 1.; fy = fy or f
    for i in range(o):
        if max(f, fy) > N // 2: break
        g = np.pad(rng.random((fy, f), np.float32), 3, 'wrap'); y, x = np.mgrid[0:N, 0:N].astype(np.float32); r += A * nd.map_coordinates(g, [y / N * fy + 3, x / N * f + 3], order=1 if max(f, fy) > 200 else 3, mode='nearest'); A *= k; f *= 2; fy *= 2
    return (r - r.min()) / (r.max() - r.min())
def bumps(h, k): gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; z = 1 / np.sqrt(gx * gx + gy * gy + 1); return np.stack([gx * z, gy * z], -1)
def nor(a, k=1): v = a[..., :2] * 2 - 1; return (v - v.mean((0, 1))) * k
L = []
def put(c, rough, n, ao=1., keep=0.): b = lambda a: np.broadcast_to(np.asarray(a, np.float32), (N, N)); L.append((np.clip(np.dstack([srgb(np.clip(c, 0, 1)), b(rough)]), 0, 1), np.clip(np.dstack([n * .5 + .5, b(ao), b(keep)]), 0, 1)))
Y, X = np.mgrid[0:N, 0:N].astype(np.float32); X = (X + .5) / N; V = 1 - (Y + .5) / N
C = lambda *v: np.array(v, np.float32); mixc = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]; NO = np.zeros((N, N, 2), np.float32); grey = lambda a: np.repeat(a[..., None], 3, -1)
F = '/usr/share/fonts/truetype/'; font = lambda n, h: ImageFont.truetype(F + n, int(h))
SERIF, SERIFB, SANS, SANSB, MONO = ('liberation/LiberationSerif-Regular.ttf', 'liberation/LiberationSerif-Bold.ttf', 'liberation/LiberationSans-Regular.ttf', 'liberation/LiberationSans-Bold.ttf', 'liberation/LiberationMono-Regular.ttf')

# 0 the floor: oak boards 18 cm wide, two metres of them, oiled and walked on
w0 = lin(pic('Wood048', 'Color')); wl = lum(w0); wl = wl / blur(wl, 60); R = 11; row = np.floor(V * R).astype(int); fy = (V * R) % 1; tone = np.zeros((N, N), np.float32); hue = np.zeros((N, N), np.float32); gap = np.zeros((N, N), np.float32); g = np.ones((N, N), np.float32)
for r in range(R):
    m = row == r; o = rng.random(); cut = [o, (o + rng.uniform(.38, .62)) % 1]; cut.sort(); a = (X >= cut[0]) & (X < cut[1])
    for k, s in enumerate((a, ~a)):
        q = m & s; tone[q] = rng.normal(0, .13); hue[q] = rng.normal(0, .05); yy = (np.arange(N)[:, None] + rng.integers(N)) % N; xx = (np.arange(N)[None] + rng.integers(N)) % N; g[q] = wl[yy, xx][q]
    for c in cut: gap = np.maximum(gap, m * st(.0016, .0006, np.abs((X - c + .5) % 1 - .5)))
gap = np.maximum(gap, st(.014, .005, np.minimum(fy, 1 - fy))); wear = fbm(3, 5); fine = fbm(6, 6, fy=220); c = C(.335, .185, .088) * (np.clip(g, .4, 1.6) ** .85 * (1 + tone) * (.86 + .22 * fine) * (.90 + .20 * wear))[..., None]; c = c * np.stack([1 + hue, np.ones_like(hue), 1 - hue], -1) * (1 - .80 * gap)[..., None]
put(c, .30 + .18 * wear + .12 * (1 - np.clip(g, 0, 1)) + .3 * gap, bumps(blur(g * .10 + fine * .06 - gap * .9 + tone * .25, .7), 1.3), 1 - .55 * gap)
# 1 plaster, white; two metres
pn = pic('plaster_grey_04', 'NormalGL'); p5 = fbm(4, 6); p6 = fbm(60, 3); put(grey(.80 * (.93 + .07 * p5 + .04 * (p6 - .5))), .86, nor(pn, .30) + bumps(p6, .5), 1)
# 2 old brick, bare: a metre
b0 = lin(pic('Bricks051', 'Color')); bl = lum(b0); sat = b0[..., 0] / (b0[..., 2] + .02); face = st(1.7, 2.8, blur(sat, 1)); lab, n_ = nd.label(face > .5); t_ = rng.normal(1, .17, n_ + 1); t_[0] = 1; h_ = rng.normal(0, .10, n_ + 1); h_[0] = 0; tn = blur(t_[lab], .8); hn = h_[lab]; soot = fbm(3, 6); chalk = st(.60, .86, fbm(5, 6))
bc = C(.36, .155, .098) * (bl / bl[face > .5].mean() * tn * (.75 + .40 * fbm(90, 4)) * (.80 + .36 * soot))[..., None] * np.stack([1 + hn * .3, np.ones_like(hn), 1 - hn], -1); mo = C(.40, .37, .325) * (.62 + .55 * fbm(120, 3))[..., None]; bc = mixc(mo, bc, face); bc = mixc(bc, C(.56, .53, .48), .30 * chalk)
put(bc, .88, nor(pic('Bricks051', 'NormalGL'), 1.0) + bumps(fbm(100, 4), .8), .55 + .45 * blur(face, 2))
# 3 plain cloth, half a metre: grey, to be dyed
f3 = lum(lin(pic('Fabric031', 'Color'))); f3 = f3 / f3.mean(); wv = (np.sin(X * 2 * np.pi * 128) * np.sin(V * 2 * np.pi * 128)).astype(np.float32); put(grey(np.clip(.78 * (.55 + .45 * f3) * (1 + .13 * wv) * (.90 + .2 * fbm(9, 5)), 0, 1)), .93, bumps(wv, .35) + nor(pic('Fabric031', 'NormalGL'), .7), .86 + .14 * (wv * .5 + .5))
# 4 knitted wool, 40 cm
f4 = lum(lin(pic('Fabric019', 'Color'))); f4 = f4 / f4.mean(); put(grey(np.clip(.74 * f4 ** 1.5, 0, 1)), .96, nor(pic('Fabric019', 'NormalGL'), 1.1), np.clip(f4, .5, 1))
# 5 a sheet of wood, a metre, the grain along u: to be stained
put(grey(np.clip(.60 * wl ** 1.05 * (.88 + .20 * fine) * (.92 + .16 * fbm(3, 4, fy=12)), 0, 1)), .42 + .10 * fine, bumps(blur(wl, 1) * .12 + fine * .05, 1.2), 1)
# 6 paint or metal, half a metre: nearly nothing on it
s6 = fbm(8, 6); scr = blur((rng.random((N, N)) > .9994).astype(np.float32), (.5, 9)); scr = np.clip(scr * 9, 0, 1); put(grey(.84 * (.95 + .08 * s6 + .10 * scr)), .33 + .16 * s6 + .2 * scr, bumps(fbm(120, 3), .22), 1)
# 7 tiles as in an old station, 15 by 7.5: ten courses in 75 cm
U7 = X * 5; W7 = V * 10; r7 = np.floor(W7); u7 = (U7 + .5 * (r7 % 2)) % 1; i7 = np.floor(U7 + .5 * (r7 % 2)) % 5; v7 = W7 % 1; e7 = np.minimum(np.minimum(u7, 1 - u7) * .15, np.minimum(v7, 1 - v7) * .075); jt = st(.0022, .0010, e7); rim = st(.0075, .0020, e7); T7 = rng.normal(1, .045, (10, 5)); tt = T7[r7.astype(int), i7.astype(int)]
put(mixc(grey(.80 * tt * (.98 + .03 * fbm(6, 4))), C(.33, .32, .30) * (.8 + .3 * fbm(60, 3))[..., None], jt), .10 + .75 * jt, bumps(blur(1 - rim, 1.2) * 1.2 + .10 * fbm(9, 3), 1.6), 1 - .5 * jt, jt)
# 8 the rug: a picture of all of it, 2.8 by 2; woven, faded where people sit
u, v = X - .5, V - .5; R8 = 2.8 / 2.; au, av = np.abs(u) * R8, np.abs(v); ed = np.minimum(.5 * R8 - au, .5 - av); NAVY, RED, CREAM_, GOLD, TEAL = C(.030, .045, .090), C(.30, .035, .028), C(.60, .50, .36), C(.52, .27, .075), C(.045, .16, .17)
def dia(x, y, a, b): return 1 - (np.abs(x) / a + np.abs(y) / b)
rc = np.broadcast_to(RED, (N, N, 3)).copy(); per = lambda x, p: (x / p + .5) % 1 * p - p / 2; g1 = dia(per(au, .14), per(av, .14), .062, .062); g2 = dia(per(au + .07, .14), per(av + .07, .14), .035, .035); rc = mixc(rc, NAVY, (g1 > 0).astype(np.float32)); rc = mixc(rc, GOLD, (g1 > .45).astype(np.float32)); rc = mixc(rc, CREAM_, (g2 > 0).astype(np.float32)); rc = mixc(rc, TEAL, (g2 > .5).astype(np.float32))
for a, b, col in ((.52, .36, NAVY), (.48, .33, CREAM_), (.465, .318, TEAL), (.36, .245, GOLD), (.345, .232, RED), (.20, .135, NAVY), (.18, .118, CREAM_), (.10, .064, RED)): st8 = np.floor(dia(au, av, a, b) * 26) / 26; rc = mixc(rc, col, (st8 > 0).astype(np.float32))
fl = dia(per(np.where(au > av * R8, av, au), .055), np.minimum(np.abs(au - .30), np.abs(av - .20)), .022, .022); rc = mixc(rc, CREAM_, ((fl > 0) & (dia(au, av, .465, .318) > 0) & (dia(au, av, .36, .245) < 0)).astype(np.float32) * .8)
for a, b, col in ((.115, 0, NAVY), (.108, .100, GOLD), (.030, .022, CREAM_), (.022, 0, RED)): rc = mixc(rc, col, ((ed < a) & (ed > b)).astype(np.float32))
al = np.where(.5 * R8 - au < .5 - av, av, au); z8 = per(al, .075); zb = dia(z8, ed - .064, .030, .030); rc = mixc(rc, CREAM_, ((zb > 0) & (ed < .10) & (ed > .03)).astype(np.float32)); rc = mixc(rc, RED, ((zb > .42) & (ed < .10) & (ed > .03)).astype(np.float32))
kn = (np.sin(X * 2 * np.pi * 300) * .5 + np.sin(V * 2 * np.pi * 256)).astype(np.float32); fade = fbm(4, 6); pile = fbm(150, 2); rc = rc * (.72 + .34 * fade + .12 * kn + .22 * (pile - .5))[..., None]; rc = mixc(rc, grey(lum(rc)) * C(1.1, 1., .85) + .03, .12 + .16 * fade); put(rc, .97, bumps(kn * .5 + pile, .5), .84 + .16 * pile)

# ---- pictures: posters, screens, sleeves. Drawn four times too big
class Page:
    def __init__(s, w, h, bg): s.k = 2; s.w, s.h = w, h; s.i = Image.new('RGB', (w * 2, h * 2), bg); s.d = ImageDraw.Draw(s.i)
    def r(s, x, y, a, b, f, rad=0): s.d.rounded_rectangle([x * 2, y * 2, a * 2, b * 2], rad * 2, fill=f) if rad else s.d.rectangle([x * 2, y * 2, a * 2, b * 2], fill=f)
    def p(s, P, f): s.d.polygon([(x * 2, y * 2) for x, y in P], fill=f)
    def l(s, P, f, w=1): s.d.line([(x * 2, y * 2) for x, y in P], fill=f, width=max(1, int(w * 2)), joint='curve')
    def e(s, x, y, r, f=None, o=None, w=1, ry=None): ry = ry or r; s.d.ellipse([(x - r) * 2, (y - ry) * 2, (x + r) * 2, (y + ry) * 2], fill=f, outline=o, width=int(w * 2))
    def t(s, x, y, txt, h, f, fn=SANSB, a='mm'): s.d.text((x * 2, y * 2), txt, font=font(fn, h * 2), fill=f, anchor=a)
    def grad(s, y0, y1, a, b):
        for y in range(int(y0 * 2), int(y1 * 2)): t = (y / 2 - y0) / (y1 - y0); s.d.line([(0, y), (s.w * 2, y)], fill=tuple(int(p + (q - p) * t) for p, q in zip(a, b)))
    def sky(s, y, f, seed, lo, hi, lit=None):
        r = np.random.default_rng(seed); x = -5
        while x < s.w:
            w = r.uniform(.05, .12) * s.w; h = r.uniform(lo, hi); s.r(x, y - h, x + w, s.h, f)
            if r.random() < .3: s.l([(x + w / 2, y - h), (x + w / 2, y - h - .05 * s.h)], f, 1.5)
            if lit:
                for a in np.arange(x + 3, x + w - 4, 6):
                    for b in np.arange(y - h + 5, s.h, 9):
                        if r.random() < .42: s.r(a, b, a + 3, b + 4, lit)
            x += w * r.uniform(.8, 1.05)
    def out(s): return lin(np.asarray(s.i.resize((s.w, s.h), Image.LANCZOS), np.float32) / 255)
def bird(p, x, y, s, f, tip, head):      # a gannet, wings wide
    p.p([(x - 1.0 * s, y - .34 * s), (x - .5 * s, y - .30 * s), (x - .12 * s, y - .06 * s), (x + .12 * s, y - .06 * s), (x + .5 * s, y - .30 * s), (x + 1.0 * s, y - .34 * s), (x + .52 * s, y - .14 * s), (x + .14 * s, y + .13 * s), (x, y + .55 * s), (x - .14 * s, y + .13 * s), (x - .52 * s, y - .14 * s)], f)
    for q in (-1, 1): p.p([(x + q * 1.0 * s, y - .34 * s), (x + q * .70 * s, y - .325 * s), (x + q * .66 * s, y - .205 * s)], tip)
    p.e(x, y - .13 * s, .10 * s, head, ry=.15 * s); p.p([(x - .035 * s, y - .25 * s), (x + .035 * s, y - .25 * s), (x, y - .42 * s)], (150, 165, 175))
def sheet(cells, k):
    n = N // k; c = np.zeros((N, N, 3), np.float32)
    for i, q in enumerate(cells): y, x = i // k * n, i % k * n; c[y:y + n, x:x + n] = q[:n, :n]
    return c
P = []; q = Page(512, 512, (0, 0, 0)); q.grad(0, 512, (238, 120, 60), (250, 205, 120)); q.e(256, 235, 120, (252, 236, 190)); q.sky(420, (170, 62, 50), 3, 60, 190); q.sky(470, (62, 28, 48), 5, 60, 150, (250, 200, 110)); bird(q, 256, 190, 110, (62, 28, 48), (62, 28, 48), (62, 28, 48)); q.t(256, 468, 'SKYLINE', 54, (250, 226, 170), SERIFB); P.append(q.out())
q = Page(512, 512, (16, 28, 52)); [q.e(330, 210, 170 - k * 22, None, (60 + k * 22, 90 + k * 14, 130), 6) for k in range(7)]; q.p([(90, 400), (210, 130), (236, 142), (130, 412)], (214, 160, 60)); q.e(110, 410, 46, (214, 160, 60), ry=34); q.e(110, 410, 20, (16, 28, 52)); q.r(205, 100, 250, 138, (214, 160, 60), 8); q.t(306, 452, 'BLUE HERON TRIO', 36, (240, 232, 210)); q.t(306, 484, 'LATE SETS  *  THURSDAYS  *  PIER ROW', 15, (214, 160, 60)); q.t(40, 40, 'JAZZ', 60, (240, 232, 210), SERIFB, 'lt'); P.append(q.out())
q = Page(512, 512, (232, 224, 204)); q.r(16, 16, 496, 496, (120, 104, 80)); q.r(19, 19, 493, 493, (232, 224, 204)); q.t(256, 52, 'BIRDS OF THE HARBOR', 34, (60, 48, 36), SERIFB); bird(q, 256, 190, 170, (248, 246, 238), (30, 30, 34), (226, 178, 84)); q.l([(86, 132), (171, 136), (244, 180), (268, 180), (341, 136), (426, 132)], (120, 116, 104), 1.4); q.t(256, 312, 'Northern gannet', 26, (60, 48, 36), SERIF)
for k, (n, a, b) in enumerate((('Herring gull', (236, 238, 238), (120, 130, 140)), ('Cormorant', (34, 40, 44), (34, 40, 44)), ('Common tern', (240, 240, 240), (30, 30, 30)))): bird(q, 105 + k * 151, 392, 58, a, b, a if k < 2 else (30, 30, 30)); q.t(105 + k * 151, 452, n, 18, (60, 48, 36), SERIF)
P.append(q.out())
q = Page(512, 512, (214, 206, 184)); q.p([(0, 0), (120, 0), (95, 180), (130, 330), (90, 512), (0, 512)], (150, 178, 190)); q.p([(330, 0), (395, 0), (372, 200), (410, 380), (385, 512), (320, 512), (345, 370), (310, 190)], (150, 178, 190))
for a in range(8): q.l([(118 + a * 28, 0), (112 + a * 28, 512)], (246, 243, 232), 3)
for a in range(16): q.l([(110, 12 + a * 33), (335, 20 + a * 33)], (246, 243, 232), 2 if a % 4 else 5)
for a in range(5): q.l([(405 + a * 24, 0), (415 + a * 24, 512)], (246, 243, 232), 2)
for a in range(13): q.l([(388, 10 + a * 41), (512, 4 + a * 41)], (246, 243, 232), 2)
q.r(196, 96, 262, 232, (152, 178, 120)); q.l([(330, 262), (400, 258)], (90, 84, 74), 6); pts = [(150, 70), (290, 150), (228, 262), (440, 300), (180, 400), (300, 440)]
for a, b in ((0, 1), (1, 2), (2, 3), (2, 4), (4, 5), (3, 5)): q.l([pts[a], pts[b]], (190, 30, 28), 2.2)
for x, y in pts: q.e(x, y, 7, (200, 34, 30)); q.e(x - 2, y - 2, 2, (250, 190, 180))
for (x, y), (n, c_) in zip([(52, 40), (330, 60), (420, 200), (60, 300), (330, 350)], (('crane?', (250, 232, 120)), ('fast line', (250, 232, 120)), ('10.40 pm', (246, 246, 240)), ('ask T.', (170, 214, 226)), ('water!', (250, 232, 120)))): q.r(x, y, x + 78, y + 62, c_); q.t(x + 39, y + 30, n, 17, (50, 46, 60), SERIF); q.e(x + 39, y + 4, 4, (40, 90, 160))
P.append(q.out()); q_ = sheet(P, 2); put(q_, .55, NO, 1)
# small ones, sixteen
n = 256; T = []; K = (26, 30, 38)
q = Page(n, n, (12, 16, 24)); q.r(0, 0, 256, 14, (34, 40, 54)); [q.e(9 + k * 11, 7, 3, c_) for k, c_ in enumerate(((236, 96, 86), (240, 190, 80), (100, 200, 110)))]; r = np.random.default_rng(4); y = 24
while y < 246: x = 8 + 8 * int(r.integers(0, 4)); [(q.r(x + a, y, x + a + b, y + 3.4, c_)) for a, b, c_ in ((0, r.uniform(8, 26), (120, 170, 240)), (30, r.uniform(12, 46), (200, 206, 214)), (80, r.uniform(6, 34), (230, 170, 110)))]; y += 7.2
q.r(150, 24, 250, 120, (20, 27, 40)); q.l([(152 + k * 4, 88 - 22 * np.sin(k * .5) * np.exp(-k * .05) - k * .8) for k in range(24)], (90, 220, 190), 1.8); q.l([(152, 110), (248, 110)], (90, 100, 120)); q.r(150, 128, 250, 246, (20, 27, 40)); [q.l([(200, 187), (200 + 46 * np.cos(a), 187 + 46 * np.sin(a))], (210, 214, 224), .8) for a in np.linspace(0, 6.28, 13)]; [q.l([(200 + b * np.cos(a), 187 + b * np.sin(a)) for a in np.linspace(0, 6.284, 13)], (210, 214, 224), .8) for b in (12, 24, 36, 46)]; T.append(q.out())
q = Page(n, n, (18, 24, 34)); [q.r(20 + a * 30, 10 + b * 24, 44 + a * 30, 28 + b * 24, (38, 48, 64)) for a in range(8) for b in range(10)]; q.r(110, 82, 134, 148, (30, 70, 54)); q.l([(32, 30), (92, 80), (150, 126), (152, 200), (212, 224)], (240, 92, 70), 2.4); [q.e(x, y, 4, (250, 210, 90)) for x, y in ((32, 30), (150, 126), (212, 224))]; q.r(180, 10, 250, 60, (10, 14, 20)); q.t(215, 24, '21:47', 18, (120, 220, 200), MONO); q.t(215, 44, '14 mph NW', 10, (170, 180, 190), MONO); T.append(q.out())
q = Page(n, n, (30, 31, 34)); [[q.r(6 + c_ * 16.4 + (r_ % 2) * 0, 10 + r_ * 48, 6 + c_ * 16.4 + 13.6, 10 + r_ * 48 + 40, (62, 64, 69) if (c_, r_) != (0, 0) else (170, 70, 40), 2.5) for c_ in range(15)] for r_ in range(4)]; q.r(6, 202, 50, 244, (62, 64, 69), 2.5); q.r(56, 202, 180, 244, (62, 64, 69), 2.5); q.r(186, 202, 249, 244, (62, 64, 69), 2.5); [[q.t(12 + c_ * 16.4, 26 + r_ * 48, w_, 9, (220, 222, 226), SANS) for c_, w_ in enumerate(z)] for r_, z in enumerate(('1234567890-= ', 'QWERTYUIOP[] ', 'ASDFGHJKL; ', 'ZXCVBNM,. '))]; T.append(q.out())
q = Page(n, n, (208, 211, 214)); [[q.r(24 + c_ * 14, 18 + r_ * 20, 36 + c_ * 14, 35 + r_ * 20, (40, 42, 46), 2) for c_ in range(15)] for r_ in range(6)]; q.r(82, 150, 174, 226, (190, 193, 197), 5); T.append(q.out())
q = Page(n, n, (0, 0, 0)); q.grad(0, 160, (60, 90, 150), (246, 176, 120)); q.grad(160, 256, (120, 110, 130), (40, 50, 74)); q.e(190, 140, 15, (255, 236, 190)); q.sky(160, (62, 60, 82), 9, 10, 44); [q.r(x, 60, x + 9, 190, (44, 34, 38)) for x in (70, 176)]; q.l([(0, 130), (30, 106), (74, 62), (124, 132), (180, 62), (226, 106), (256, 130)], (44, 34, 38), 2); q.r(0, 150, 256, 157, (44, 34, 38)); T.append(q.out())
q = Page(n, n, (0, 0, 0)); q.grad(0, 256, (10, 14, 34), (60, 46, 80)); q.sky(200, (16, 18, 32), 12, 40, 150, (250, 206, 120)); T.append(q.out())
q = Page(n, n, (0, 0, 0)); q.grad(0, 130, (120, 176, 214), (214, 226, 226)); q.grad(130, 190, (54, 110, 130), (110, 160, 160)); q.grad(190, 256, (222, 202, 160), (200, 172, 128)); [q.l([(0, y), (90, y + 3), (256, y - 2)], (236, 244, 240), 1.4) for y in (166, 180, 192)]; [(q.e(x, 196, 5, (90, 60, 46)), q.r(x - 6, 201, x + 6, 232, f, 3)) for x, f in ((110, (190, 60, 50)), (132, (60, 90, 150)), (150, (230, 190, 80)))]; T.append(q.out())
q = Page(n, n, (24, 24, 26)); q.e(128, 128, 124, (240, 236, 224)); [q.l([(128 + a_ * np.sin(k * np.pi / 30), 128 - a_ * np.cos(k * np.pi / 30)) for a_ in ((96 if k % 5 == 0 else 108), 116)], (30, 30, 32), 4 if k % 5 == 0 else 1.4) for k in range(60)]; [q.t(128 + 80 * np.sin(k * np.pi / 6), 128 - 80 * np.cos(k * np.pi / 6), str(k or 12), 22, (30, 30, 32)) for k in range(12)]; q.l([(128, 128), (96, 82)], (20, 20, 22), 8); q.l([(128, 128), (178, 74)], (20, 20, 22), 5); q.l([(118, 150), (150, 60)], (190, 40, 30), 2); q.e(128, 128, 7, (20, 20, 22)); T.append(q.out())
q = Page(n, n, (226, 220, 204)); q.t(128, 24, 'The Harbor Ledger', 25, (30, 28, 26), SERIFB); q.l([(8, 42), (248, 42)], (30, 28, 26)); q.t(128, 58, 'WHO IS THE GANNET?', 19, (30, 28, 26), SERIFB); q.r(10, 74, 140, 162, (120, 118, 112)); q.sky(162, (84, 82, 78), 7, 10, 60) if 0 else [q.r(10 + k * 13, 162 - h, 20 + k * 13, 162, (70, 68, 66)) for k, h in enumerate((30, 52, 40, 64, 34, 46, 58, 28, 44, 36))]; bird(q, 76, 100, 20, (30, 30, 32), (30, 30, 32), (30, 30, 32)); r = np.random.default_rng(2); [[q.r(x, y, x + w_ * r.uniform(.75, 1), y + 1.6, (96, 92, 86)) for y in np.arange(y0, 250, 5)] for x, w_, y0 in ((10, 62, 170), (78, 62, 170), (148, 98, 76))]; T.append(q.out())
q = Page(n, n, (196, 40, 34)); q.r(8, 8, 248, 248, (246, 236, 212)); q.e(128, 88, 62, (214, 150, 70)); q.e(128, 88, 53, (232, 190, 96)); [q.e(x, y, 9, (178, 44, 30)) for x, y in ((106, 70), (150, 66), (128, 98), (98, 106), (160, 104), (130, 124))]; q.p([(128, 88), (196, 60), (196, 120)], (246, 236, 212)); q.t(128, 176, 'CORNER SLICE', 28, (178, 44, 30)); q.t(128, 204, 'WE COME TO THE ROOF', 14, (60, 50, 44)); q.t(128, 228, '555-0142', 20, (60, 50, 44)); T.append(q.out())
q = Page(n, n, (240, 170, 40)); q.p([(0, 120), (256, 60), (256, 256), (0, 256)], (208, 60, 40)); q.t(128, 46, 'MORNING', 34, (120, 30, 24)); q.t(128, 80, 'HOOPS', 44, (252, 246, 230)); q.e(128, 178, 74, (246, 246, 240), ry=52); q.e(128, 170, 60, (250, 236, 200), ry=36); r = np.random.default_rng(5); [q.e(128 + 46 * r.normal(0, .45), 170 + 26 * r.normal(0, .45), 8, None, c_, 3) for c_ in ((232, 140, 40), (214, 60, 50), (240, 190, 60)) * 9]; T.append(q.out())
q = Page(n, n, (16, 16, 18)); q.r(0, 0, 256, 40, (188, 190, 192)); [(q.e(28 + k * 40, 20, 12, (30, 30, 32)), q.l([(28 + k * 40, 20), (28 + k * 40, 10)], (230, 230, 230), 2)) for k in range(6)]; q.r(14, 66, 242, 236, (34, 33, 32), 6); q.r(22, 74, 234, 228, (18, 15, 13), 4); [q.l([(24, y), (232, y)], (96, 92, 88), 1.6) for y in (120, 170)]; q.p([(40, 74), (90, 74), (60, 228), (22, 228), (22, 170)], (30, 27, 25)); T.append(q.out())
q = Page(n, n, (24, 60, 64)); [q.e(128, 112, 104 - k * 14, None, (236, 180 - k * 12, 90 + k * 8), 5) for k in range(7)]; q.t(128, 238, 'LOW TIDE RADIO', 20, (240, 230, 210)); T.append(q.out())
q = Page(n, n, (222, 210, 190)); [q.r(20 + k * 28, 40 + k * 14, 40 + k * 28, 220 - k * 8, c_) for k, c_ in enumerate(((190, 60, 44), (30, 40, 70), (224, 160, 50), (60, 110, 100), (190, 60, 44), (30, 40, 70), (224, 160, 50)))]; q.t(128, 22, 'The Fire Escapes', 24, (40, 36, 34), SERIFB); T.append(q.out())
q = Page(n, n, (30, 26, 44)); q.grad(0, 256, (200, 70, 90), (40, 28, 60)); q.e(128, 120, 56, (250, 200, 120)); [q.r(60, y, 196, y + 4 + k, (100, 44, 76)) for k, y in enumerate((116, 130, 145, 160))]; q.t(128, 214, 'NIGHT FERRY', 28, (250, 226, 190)); T.append(q.out())
q = Page(n, n, (28, 62, 112)); [q.l([(k * 16, 0), (k * 16, 256)], (44, 80, 132), .6) for k in range(17)]; [q.l([(0, k * 16), (256, k * 16)], (44, 80, 132), .6) for k in range(17)]; W_ = (214, 226, 240); q.d.rounded_rectangle([80, 140, 400, 260], 20, outline=W_, width=3); [q.e(70 + k * 34, 100, 13, None, W_, 1.5) for k in range(3)]; q.l([(200, 100), (236, 100)], W_, 1.5); q.e(128, 190, 40, None, W_, 1.5); q.e(128, 190, 26, None, W_, 1); q.l([(128, 140), (128, 242)], W_, .7); q.l([(76, 190), (180, 190)], W_, .7); q.t(128, 34, 'CARTRIDGE, MK 6', 17, W_, MONO); q.t(196, 224, '1.4 mm', 13, W_, MONO); q.l([(40, 146), (200, 146)], W_, .8); T.append(q.out())
c10 = sheet(T, 4); put(c10, .42, NO, 1)
# 11 the backs of books: three shelves of them, a metre each and 25 cm high, and one of records
c11 = np.zeros((N, N, 3), np.float32); a11 = np.ones((N, N), np.float32); h11 = np.zeros((N, N), np.float32); D = [(120, 34, 30), (30, 44, 74), (200, 176, 130), (40, 70, 54), (212, 206, 192), (176, 100, 40), (60, 56, 60), (150, 140, 120), (80, 40, 70), (24, 24, 28), (196, 150, 50), (96, 128, 140), (222, 214, 200)]
W1 = ['ROPE', 'THE LONG PIER', 'STATICS', 'HARBOR LIGHTS', 'WIND', 'KNOTS', 'MECHANICS', 'NIGHT BUS', 'FIELD NOTES', 'POLYMERS', 'TIDES', 'BRICK CITY', 'SEABIRDS', 'OPTICS', 'LOW ROOFS', 'STEEL', 'PASTA', 'WEATHER', 'RIVETS', 'TWELVE STOPS']
for rw in range(4):
    x = 0; r = np.random.default_rng(40 + rw); im = Image.new('RGB', (N * 2, 512), (10, 9, 8)); d = ImageDraw.Draw(im)
    while x < N * 2:
        w = int(r.uniform(5, 9) * 1) if rw == 3 else int(r.uniform(38, 92)); w = min(w, N * 2 - x); 
        if N * 2 - x - w < 30 and rw < 3: w = N * 2 - x
        top = int(r.uniform(14, 26)) if rw == 3 else int(r.uniform(20, 170)); f = D[r.integers(len(D))]; d.rectangle([x, top, x + w - 2, 511], fill=f); ink = (236, 226, 200) if sum(f) < 330 else (36, 32, 32)
        if rw < 3 and w > 30:
            bands = r.integers(0, 3); [d.rectangle([x, y, x + w - 2, y + 5], fill=ink if r.random() < .5 else (200, 160, 70)) for y in ([top + 26, 470] if bands else [])]; t_ = W1[r.integers(len(W1))]; hh = int(min(w * .52, 34)); fo = font(SERIFB if r.random() < .5 else SANSB, hh); L_ = int(d.textlength(t_, font=fo)) + 8; R_ = 512 - top - 110
            if L_ < R_: j = Image.new('RGBA', (L_, hh + 12), (0, 0, 0, 0)); ImageDraw.Draw(j).text((4, 2), t_, font=fo, fill=ink); j = j.rotate(-90, expand=True); im.paste(j, (x + (w - j.width) // 2, top + 46), j)
        a = slice(rw * 256, (rw + 1) * 256); x0, x1 = x // 2, max(x // 2 + 1, (x + w - 1) // 2); xs = (np.arange(x0, x1) + .5 - x0) / max(x1 - x0, 1); h11[a, x0:x1] = np.sqrt(np.clip(1 - (xs * 2 - 1) ** 2, 0, 1)) * (2.2 if rw < 3 else .7) * (np.arange(256)[:, None] * 2 > top); a11[a, x0:x1] = np.where(np.arange(256)[:, None] * 2 > top, .55 + .45 * np.clip(np.minimum(xs, 1 - xs) * 6, 0, 1), .25); x += w
    c11[rw * 256:(rw + 1) * 256] = lin(np.asarray(im.resize((N, 256), Image.LANCZOS), np.float32) / 255)
put(c11 * (.80 + .3 * fbm(60, 3))[..., None], .55, bumps(blur(h11, .6), .55), a11)
# 12 stone of the worktops, a metre: nearly black, or white when painted so
m12 = lum(lin(pic('Marble012', 'Color'))); m12 = m12 / m12.mean(); put(grey(np.clip(.62 * m12 ** 1.6, 0, 1)), .14 + .06 * fbm(20, 4), NO, 1)
# 13 the bathroom floor: small six-sided tiles, white with a black one now and then; 60 cm
S13 = 20; hx = X * S13; hy = V * S13; Q = 24; best = np.full((N, N), 9., np.float32); second = best.copy(); idn = np.zeros((N, N), int); hy = V * Q * 1.0; 
for dy in (-1, 0, 1, 2):
    j = np.floor(hy) + dy; o = .5 * (j % 2)
    for dx in (-1, 0, 1): i = np.round(hx - o) + dx; ddx = hx - (i + o); ddy = (hy - j) * np.sqrt(3) / 2; dd = ddx ** 2 + ddy ** 2; near = dd < best; second = np.where(near, best, np.minimum(second, dd)); idn = np.where(near, ((i % S13) + (j % Q) * S13).astype(int), idn); best = np.where(near, dd, best)
e13 = (second - best) / 2; jt = st(.050, .020, e13); blk = (rng.random(int(S13 * Q) + 1) < .09)[idn]; t13 = rng.normal(1, .04, int(S13 * Q) + 1)[idn]; put(mixc(np.where(blk[..., None], C(.03, .03, .033), C(.76, .75, .72)) * t13[..., None], C(.30, .29, .27) * np.ones((N, N, 1), np.float32), jt), .16 + .7 * jt, bumps(blur(1 - st(.12, .02, e13), 1), 1.2), 1 - .45 * jt)
# 14 a leaf, its stalk at the bottom, the rib up the middle
u = (X - .5) * 2; vein = st(.030, .008, np.abs(u)); side = np.abs(((V * 9 - np.abs(u) * 2.6) % 1) - .5); vs = st(.47, .497, side) * st(1., .85, np.abs(u)); f14 = fbm(12, 5); c14 = C(.095, .215, .048) * (.72 + .5 * f14)[..., None]; c14 = mixc(c14, C(.24, .36, .11), np.clip(vein + .55 * vs, 0, 1)); put(c14, .34 + .2 * f14, bumps(blur(-vein * 1.4 - vs * .8 + .8 * (.5 - side) + f14 * .4, 1.5), 1.4), 1 - .2 * vs)
# 15 leather, worn; 60 cm
g15 = fbm(70, 3); cr = np.abs(fbm(26, 4) - .5) * 2; cr = st(.10, .0, cr); w15 = fbm(4, 6); put(grey(np.clip(.52 * (.70 + .55 * w15) * (1 - .13 * cr) * (.88 + .24 * g15), 0, 1)), .42 + .18 * w15 + .12 * cr, bumps(blur(g15 - cr * .5, .8), .9), 1 - .22 * cr)
if show:
    for i, (a, b) in enumerate(L): Image.fromarray((a[..., :3] * 255).astype(np.uint8)).save(f'{show}/h{i:02d}.png')
def mips(a, colour):
    a = a[::-1].astype(np.float32); r = [a]; x = a.copy()
    if colour: x[..., :3] = lin(x[..., :3])
    else: x[..., :2] = x[..., :2] * 2 - 1
    while x.shape[0] > 4: x = (x[::2, ::2] + x[1::2, ::2] + x[::2, 1::2] + x[1::2, 1::2]) / 4; y = x.copy(); y[..., :3 if colour else 2] = srgb(y[..., :3]) if colour else y[..., :2] * .5 + .5; r.append(y)
    return r
B = 6; all_ = [[mips(l[k], k == 0) for l in L] for k in range(2)]; lv = len(all_[0][0])
def squeeze(a): a = np.clip(a, 0, 1); n = a.shape[0]; ctx = ac.ASTCContext(ac.ASTCConfig(ac.ASTCProfile.LDR, B, B, 1, 60), 1); return ctx.compress(ac.ASTCImage(ac.ASTCType.U8, n, n, 1, (a * 255 + .5).astype(np.uint8).copy(order='C').tobytes()), ac.ASTCSwizzle.from_str('RGBA'))
with ThreadPoolExecutor(4) as pool: done = [[list(pool.map(squeeze, [l[m] for l in w])) for m in range(lv)] for w in all_]
with open(out, 'wb') as f:
    f.write(b'WALL' + struct.pack('<iii', N, len(L), lv))
    for w in done: f.write(struct.pack('<i', B)); [f.write(l) for m in w for l in m]
    print(f.tell() / 1e6, 'MB', len(L), 'pictures')
