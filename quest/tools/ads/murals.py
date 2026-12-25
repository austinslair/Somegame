#!/usr/bin/env python3
"""Paints the murals on the warehouses of Brooklyn and adds them to model/ads.bin, behind the 24 pictures of ads.py (run it after that one; run again, it replaces its own).

usage: murals.py <model/ads.bin> [folder for previews]
"""
import sys, os, struct, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ads import text, wash, mips, fit, N
import astc_encoder as ac
from concurrent.futures import ThreadPoolExecutor
W, H, FIRST = 2048, 1024, 24; rng = np.random.default_rng(11)
def bez(p, n=40): t = np.linspace(0, 1, n)[:, None]; p = [np.array(q, float) for q in p]; return [tuple(v) for v in (1 - t) ** 3 * p[0] + 3 * t * (1 - t) ** 2 * p[1] + 3 * t * t * (1 - t) * p[2] + t ** 3 * p[3]]
def blob(d, cx, cy, r, a, col, k=.45):      # a leaf or a petal
    c, s = math.cos(a), math.sin(a); f = lambda x, y: (cx + x * c - y * s, cy + x * s + y * c); d.polygon(bez([f(0, 0), f(r * .3, -r * k), f(r * .8, -r * k), f(r, 0)]) + bez([f(r, 0), f(r * .8, r * k), f(r * .3, r * k), f(0, 0)]), fill=col)
def birds():
    im = wash(W, H, (12, 44, 74), (232, 128, 84), (0, 1), (54, 128, 150)); d = ImageDraw.Draw(im); d.ellipse([1380, 260, 1940, 820], fill=(250, 206, 110)); d.ellipse([1430, 310, 1890, 770], fill=(252, 224, 150))
    def swallow(x, y, k, a, col, chest):
        c, s = math.cos(a), math.sin(a); f = lambda u, v: (x + (u * c - v * s) * k, y + (u * s + v * c) * k)
        d.polygon(bez([f(-20, 10), f(-90, -160), f(-250, -230), f(-420, -190)]) + bez([f(-420, -190), f(-260, -170), f(-110, -40), f(60, 40)]), fill=col); d.polygon(bez([f(30, 10), f(120, -190), f(60, -340), f(-60, -430)]) + bez([f(-60, -430), f(30, -280), f(-20, -100), f(-60, 20)]), fill=col)
        d.polygon(bez([f(210, -16), f(120, -70), f(-60, -40), f(-200, 40)]) + [f(-430, 120), f(-300, 84), f(-400, 210)] + bez([f(-190, 80), f(-40, 90), f(130, 60), f(210, -16)]), fill=col); d.polygon(bez([f(196, -6), f(120, 40), f(0, 74), f(-150, 70)]) + bez([f(-150, 70), f(-20, 30), f(100, 10), f(196, -6)]), fill=chest); d.ellipse([*f(144, -26), *[v + 12 * k for v in f(144, -26)]], fill=(250, 240, 220))
        for i in range(6): d.line(bez([f(-40 - i * 44, -60 - i * 20), f(-110 - i * 40, -130 - i * 12), f(-170 - i * 34, -170 - i * 6), f(-220 - i * 32, -196)], 12), fill=(66, 132, 170), width=int(7 * k))
    swallow(1290, 520, 1.25, -.25, (16, 26, 52), (222, 92, 60)); swallow(560, 640, .95, -.05, (20, 38, 70), (240, 214, 180)); swallow(430, 250, .5, -.4, (16, 26, 52), (222, 92, 60))
    for k in range(7): d.line(bez([(0, 930 - k * 26), (600, 780 - k * 30), (1300, 1080 - k * 22), (W, 860 - k * 30)], 80), fill=[(12, 44, 74), (24, 82, 110), (240, 190, 120)][k % 3], width=12)
    return im
def koi():
    im = wash(W, H, (6, 60, 72), (4, 28, 48)); d = ImageDraw.Draw(im); [d.arc([x - r, y - r * .5, x + r, y + r * .5], 0, 360, fill=(24, 104, 116), width=7) for x, y in rng.uniform((0, 0), (W, H), (16, 2)) for r in (40, 84, 130)]
    def fish(cx, cy, k, a, body, patch):
        c, s = math.cos(a), math.sin(a); P = lambda t: (cx + ((t - .4) * 1100 * c - math.sin(t * 5) * 90 * s) * k, cy + ((t - .4) * 1100 * s + math.sin(t * 5) * 90 * c) * k); R = lambda t: k * 118 * math.sin(math.pi * min(1, (t + .03) ** .62)) + 7
        for t, e in ((.30, 1), (.30, -1), (.62, 1), (.62, -1)): x, y = P(t); blob(d, x, y, 260 * k * (1 if t < .5 else .6), a + e * 1.15 + .15, tuple(int(v * .82) for v in body), .34)
        x, y = P(.97); [blob(d, x, y, 330 * k, a + e, tuple(int(v * .86) for v in body), .22) for e in (-.42, -.12, .2, .5)]
        for i in range(260): t = i / 259; x, y = P(t); r = R(t); d.ellipse([x - r, y - r, x + r, y + r], fill=body)
        for t0, t1, o in patch:
            for i in range(60): t = t0 + (t1 - t0) * i / 59; x, y = P(t); r = R(t) * .72 * math.sin(math.pi * (i + 1) / 61) ** .5; q = o * R(t) * .3; d.ellipse([x - r - q * s, y - r + q * c, x + r - q * s, y + r + q * c], fill=(222, 62, 28))
        for i in range(9, 84, 4):
            t = i / 90; x, y = P(t); r = R(t) * .8; [d.arc([x + e * r * .5 * -s - 17 * k, y + e * r * .5 * c - 17 * k, x + e * r * .5 * -s + 17 * k, y + e * r * .5 * c + 17 * k], 0, 360, fill=tuple(int(v * .9) for v in body), width=3) for e in (-1, 0, 1)]
        x, y = P(.07); [d.ellipse([x - e * s * 62 * k - 13 * k, y + e * c * 62 * k - 13 * k, x - e * s * 62 * k + 13 * k, y + e * c * 62 * k + 13 * k], fill=(12, 14, 20)) for e in (-1, 1)]
    fish(700, 400, 1.05, .25, (244, 234, 220), [(.08, .26, .2), (.38, .56, -.4), (.66, .82, .3)]); fish(1430, 640, .92, 3.45, (240, 150, 60), [(.2, .4, .3), (.55, .75, -.2)])
    for x, y, r in ((170, 850, 170), (1850, 180, 200), (1130, 120, 120), (1010, 930, 140)): d.pieslice([x - r, y - r * .8, x + r, y + r * .8], 30, 345, fill=(40, 128, 74)); [d.line([(x, y), (x + r * .9 * math.cos(a), y + r * .72 * math.sin(a))], fill=(66, 160, 96), width=5) for a in np.linspace(.8, 5.8, 9)]
    return im
def words():
    im = wash(W, H, (246, 226, 190), (240, 196, 130)); d = ImageDraw.Draw(im); C = [(214, 58, 48), (240, 160, 40), (34, 120, 128), (24, 44, 84)]
    for i in range(26): a0, a1 = i * 2 * math.pi / 26, (i + .5) * 2 * math.pi / 26; d.polygon([(1024, 1000), (1024 + 2400 * math.cos(a0), 1000 + 2400 * math.sin(a0)), (1024 + 2400 * math.cos(a1), 1000 + 2400 * math.sin(a1))], fill=(248, 210, 130))
    for y, s in ((300, 'STAY'), (720, 'LOUD')):
        h = fit(s, 'black', W * .80 if s == 'STAY' else W * .86); h = min(h, 560)
        for k in range(44, 0, -1): text(im, (1024 + k * 1.5, y + k * 1.5), s, 'black', h, C[3] if k > 22 else C[2], 'mm')
        text(im, (1024, y), s, 'black', h, C[0] if s == 'STAY' else C[1], 'mm')
    a = np.asarray(im).copy(); return Image.fromarray(a)
def hills():
    im = wash(W, H, (250, 176, 120), (250, 226, 180)); d = ImageDraw.Draw(im)
    for r, c in ((330, (246, 120, 82)), (270, (248, 150, 92)), (205, (250, 184, 110)), (140, (252, 216, 140))): d.ellipse([1240 - r, 400 - r, 1240 + r, 400 + r], fill=c)
    for i, c in enumerate(((196, 110, 122), (142, 84, 124), (84, 72, 122), (40, 66, 108), (18, 46, 74))):
        y0, x = 520 + i * 95, 0; P = [(0, H)]; r = np.random.default_rng(30 + i)
        while x < W + 200: P.append((x, y0 + r.uniform(-130, 10))); x += r.uniform(110, 230); P.append((x, y0 + r.uniform(20, 90))); x += r.uniform(90, 190)
        P.append((W, H)); d.polygon(P, fill=c)
        for a, b, e in zip(P[1:], P[2:], P[3:]):
            if a[1] < b[1] and b[0] < W: d.polygon([a, b, (a[0] + (b[0] - a[0]) * .25, H)], fill=tuple(int(v * .86) for v in c))
    for k in range(9): d.line([(0, 90 + k * 26), (260 + k * 120, 90 + k * 26)], fill=(250, 226, 180), width=8)
    return im
def flowers():
    im = Image.new('RGB', (W, H), (26, 40, 66)); d = ImageDraw.Draw(im); C = [(232, 84, 100), (246, 182, 70), (244, 232, 214), (236, 128, 160), (96, 150, 210)]
    for _ in range(120): x, y = rng.uniform((0, 0), (W, H)); blob(d, x, y, rng.uniform(120, 260), rng.uniform(0, 6.28), [(30, 98, 78), (46, 128, 92), (20, 74, 74)][rng.integers(3)], .3)
    for x, y, r in ((330, 380, 300), (900, 640, 340), (1500, 380, 320), (1890, 800, 250), (560, 890, 210), (1230, 150, 180), (1290, 930, 190), (60, 850, 190), (1820, 110, 170)):
        c = C[rng.integers(5)]; a0 = rng.uniform(0, 6)
        for ring, n, k in ((1, 11, 1.), (.72, 9, .86), (.46, 7, .74)): [blob(d, x, y, r * ring, a0 + ring * 2 + i * 2 * math.pi / n, tuple(int(v * k * (1 - .08 * (i & 1))) for v in c), .34) for i in range(n)]
        q = r * .15; d.ellipse([x - q, y - q, x + q, y + q], fill=(70, 40, 30)); [d.ellipse([x + q * .7 * math.cos(a) - 6, y + q * .7 * math.sin(a) - 6, x + q * .7 * math.cos(a) + 6, y + q * .7 * math.sin(a) + 6], fill=(250, 210, 90)) for a in np.linspace(0, 6.28, 12)]
    return im
def ghost():      # a sign painted a hundred years ago, most of it gone
    im = Image.new('RGB', (W, H), (52, 46, 42)); d = ImageDraw.Draw(im); w = (206, 196, 172); d.rectangle([34, 34, W - 34, H - 34], outline=w, width=14); text(im, (W / 2, 210), 'BREMER & SONS', 'serifb', fit('BREMER & SONS', 'serifb', W * .84), w, 'mm'); d.rectangle([34, 350, W - 34, 640], fill=(150, 116, 58)); text(im, (W / 2, 495), 'PIANOS', 'slab', 300, (44, 36, 30), 'mm', .12); text(im, (W / 2, 750), 'UPRIGHT  AND  GRAND', 'serifb', 120, w, 'mm', .04); text(im, (W / 2, 905), 'FACTORY AND WAREROOMS   EST. 1889', 'serifb', 74, w, 'mm', .06); return im
def worn(im, k, course=22):      # the wall comes through: joints, rain, flakes
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(.8)), np.float32); y, x = np.mgrid[0:H, 0:W]; n = lambda s, q: np.asarray(Image.fromarray(np.random.default_rng(q).uniform(0, 255, (max(2, H // s), max(2, W // s))).astype(np.uint8)).resize((W, H), Image.BICUBIC), np.float32) / 255
    flake = np.clip((n(5, 1) * .35 + n(24, 2) * .35 + n(110, 3) * .5 - (1.02 - k)) * 9, 0, 1)[..., None]; wall = np.array((112, 66, 50), np.float32) * (.75 + .5 * n(60, 5)[..., None]); a = a * (1 - flake) + wall * flake; a *= (.86 + .22 * n(160, 6))[..., None]; run = np.asarray(Image.fromarray(np.random.default_rng(8).uniform(0, 255, (3, W // 9)).astype(np.uint8)).resize((W, H), Image.BICUBIC), np.float32) / 255; a *= (1 - .22 * np.clip(run - .55, 0, 1) * (1 - y / H))[..., None]
    row = y // course; j = (y % course < 2) | ((x + (row % 2) * course * 1.5) % (course * 3) < 2); a[j] *= .74; return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
if __name__ == '__main__':
    out = sys.argv[1]; show = sys.argv[2] if len(sys.argv) > 2 else None; A = [worn(f(), k) for f, k in ((birds, .10), (koi, .10), (words, .13), (hills, .10), (flowers, .08), (ghost, .36))]
    if show: os.makedirs(show, exist_ok=True); [a.save(os.path.join(show, f'mural{k}.png')) for k, a in enumerate(A)]
    b = open(out, 'rb').read(); n, layers, levels, B = struct.unpack('<iiii', b[4:20]); assert n == N; at = 20; old = []
    for m in range(levels): q = ((n >> m) + B - 1) // B; z = q * q * 16; old.append(b[at:at + z * FIRST]); at += z * layers
    def squeeze(a): k = a.shape[0]; ctx = ac.ASTCContext(ac.ASTCConfig(ac.ASTCProfile.LDR, B, B, 1, 60), 1); return ctx.compress(ac.ASTCImage(ac.ASTCType.U8, k, k, 1, (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8).copy(order='C').tobytes()), ac.ASTCSwizzle.from_str('RGBA'))
    M = [mips(a) for a in A]
    with ThreadPoolExecutor(4) as pool: new = [list(pool.map(squeeze, [m[k] for m in M])) for k in range(levels)]
    with open(out, 'wb') as f: f.write(b'ADS1' + struct.pack('<iiii', N, FIRST + len(A), levels, B)); [(f.write(o), [f.write(l) for l in l_]) for o, l_ in zip(old, new)]; print(FIRST + len(A), 'pictures', f.tell() / 1e6, 'MB')
