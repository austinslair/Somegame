#!/usr/bin/env python3
"""Paints the surfaces of the real building (src/house.cpp) and packs them for the headset: model/walls.bin.

usage: walls.py <folder with ambientCG/ and PolyHaven/> <model/walls.bin> [folder for previews]
needs numpy, scipy, pillow and astc-encoder-py. The photographs are listed in README.md; all are CC0.

The file: 'WALL', then size, layers, mip levels, then for each of the two pictures (colour + roughness; bumps) block size, and every level with all its layers, as ASTC.
"""
import sys, os, struct
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as nd
import astc_encoder as ac
src, out = sys.argv[1:3]; show = sys.argv[3] if len(sys.argv) > 3 else None; N = 1024; rng = np.random.default_rng(1911)
def pic(p, mode='RGB'):
    a = np.asarray(Image.open(os.path.join(src, p)).convert(mode), np.float32) / 255
    if a.shape[0] != N or a.shape[1] != N: a = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((N, N), Image.LANCZOS), np.float32) / 255
    return a
cg = lambda n, k: pic(f'ambientCG/{n}/{n}_1K-JPG_{k}.jpg'); ph = lambda n, k: pic(f'PolyHaven/{n}/{n}_{k}_1k.jpg')
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
lum = lambda c: c @ np.array([.2126, .7152, .0722], np.float32); blur = lambda a, s: nd.gaussian_filter(a, s, mode='wrap')
def fbm(f, o=5, n=N, k=.5):      # soft noise whose edges meet
    r = np.zeros((n, n), np.float32); A = 1.
    for i in range(o):
        g = rng.random((f, f), np.float32); r += A * nd.zoom(np.pad(g, 3, 'wrap'), n / f, order=3, mode='grid-wrap', grid_mode=True)[int(3 * n / f):int(3 * n / f) + n, int(3 * n / f):int(3 * n / f) + n]; A *= k; f *= 2
        if f > n // 2: break
    return (r - r.min()) / (r.max() - r.min())
def even(c, s=90): l = lum(c); return c * (l.mean() / np.maximum(blur(l, s), .02))[..., None]     # no big light and dark patches, or you see it repeat
def bumps(h, k): gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * k; z = 1 / np.sqrt(gx * gx + gy * gy + 1); return np.stack([-gx * z, -gy * z], -1)
def nor(a, k=1): v = a[..., :2] * 2 - 1; v -= v.mean((0, 1)); return v * k
L = []; put = lambda c, rough, n, ao: L.append((np.clip(np.dstack([srgb(np.clip(c, 0, 1)), np.broadcast_to(rough, (N, N))]), 0, 1), np.clip(np.dstack([n * .5 + .5, np.broadcast_to(ao, (N, N))]), 0, 1)))
# 0 brick: which spots are brick and which are mortar, then every brick its own colour out of the kiln
c = lin(cg('Bricks051', 'Color')); bn = cg('Bricks051', 'NormalGL'); red = c[..., 0] / (c.sum(-1) + 1e-4); brick = blur((red > .55).astype(np.float32), 1.2); solid = brick > .6; lab, n = nd.label(solid); w = lab.copy()
for a, b in [(lab[0], lab[-1]), (lab[:, 0], lab[:, -1])]:      # bricks that go over the edge are one brick
    for p, q in zip(a, b):
        if p and q and w[lab == p].size and p != q: w[w == max(p, q)] = min(p, q); lab[lab == max(p, q)] = min(p, q)
grain = lum(c) / np.maximum(blur(lum(c), 14), .01); pits = fbm(128, 3); worn = fbm(12, 5); base = np.array([.215, .072, .044]); col = base * grain[..., None] ** 1.5 * (.80 + .4 * worn[..., None]) * (.84 + .32 * pits[..., None]); col = np.where((pits > .80)[..., None], col * .55, col)
mort = np.array([.27, .245, .205]) * (.55 + .75 * fbm(64, 4)[..., None]) * grain[..., None]; edge = np.clip((blur(brick, 5) - .55) * 2.2, 0, 1)[..., None]; c0 = mort * (1 - brick[..., None]) + col * brick[..., None] * (.80 + .20 * edge)
h = brick * .9 + .12 * pits * brick + .10 * fbm(200, 2); put(c0, .90 - .10 * brick * worn, nor(bn, 1.25) * .8 + bumps(blur(h, .8), 1.1) * .45, np.clip(.62 + .42 * blur(brick, 3), 0, 1))
big = nd.distance_transform_edt(~solid, return_indices=True)[1]; whole = w[big[0], big[1]]      # for the tints: the nearest brick to every spot
# 1 limestone: fine-grained, warm grey, faint bedding and pores
p = even(lin(ph('plaster_grey_04', 'diff')), 60); g = lum(p) / lum(p).mean(); k2 = lum(even(lin(cg('Concrete034', 'Color')), 70)); k2 /= k2.mean(); bed = nd.zoom(fbm(32, 4), (1, 1)); bed = nd.gaussian_filter(bed, (0, 22), mode='wrap'); pore = fbm(256, 2) > .86; sh = fbm(90, 4)
c1 = np.array([.505, .452, .362]) * (g ** .55 * k2 ** .5 * (.86 + .28 * bed) * (.90 + .2 * sh))[..., None]; c1 = np.where(blur(pore.astype(np.float32), .7)[..., None] > .55, c1 * .72, c1); put(c1, .84 + .08 * sh, nor(ph('plaster_grey_04', 'nor_gl'), .55) + bumps(blur(sh - pore * .5, .8), .8) * .30, 1 - .25 * blur(pore.astype(np.float32), 1))
# 2 paint on iron: thick coats, runs, chips down to rust. Grey, the shader gives it its colour; how rusty is in how rough
pl = lum(even(lin(cg('PaintedPlaster004', 'Color')), 60)); pl /= pl.mean(); coat = fbm(20, 5); chip = np.clip((fbm(40, 5) * .6 + fbm(9, 4) * .5 - .70) * 14, 0, 1); rust = np.array([.16, .062, .026]) * (.5 + 1.0 * fbm(110, 3)[..., None]); paint = np.ones(3) * (.55 * pl ** .4 * (.86 + .28 * coat))[..., None]
put(paint * (1 - chip[..., None]) + rust * chip[..., None], .42 + .10 * coat + .42 * chip, bumps(blur(coat * .5 + fbm(150, 2) * .12 - chip * .22, .9), 2.0) * .8, 1 - .2 * blur(chip, 2))
# 3 cedar staves of the tank, gone grey in the rain; boards run upwards, ten to a metre and a quarter
wd = np.rot90(lin(cg('Wood048', 'Color'))); wn = np.rot90(cg('Wood048', 'NormalGL')); wl = lum(wd); wl = wl / np.maximum(nd.gaussian_filter(wl, (40, 40), mode='wrap'), .01); x = np.arange(N) / N * 10; bi = x.astype(int); tone = rng.uniform(.62, 1.25, 10)[bi]; warm = rng.uniform(0, 1, 10)[bi]; joint = np.clip(np.minimum(x % 1, 1 - x % 1) * 28, 0, 1)
sh2 = np.stack([np.roll(wl[:, i], int(bi[i]) * 173) for i in range(N)], 1); drip = nd.gaussian_filter1d(nd.zoom(rng.random((8, 256)), (N / 8, N / 256), order=1, mode='grid-wrap'), 30, 0, mode='wrap')[:N, :N]
c3 = (np.array([.145, .118, .092]) * (1 - warm)[None, :, None] + np.array([.165, .105, .062]) * warm[None, :, None]) * (sh2 ** 1.6 * tone * (.55 + .9 * drip))[..., None] * (.18 + .82 * joint)[None, :, None]; put(c3, .88, np.stack([-(wn[..., 1] - .5) * 1.2, (wn[..., 0] - .5) * 1.2], -1) + np.dstack([np.broadcast_to(np.where(joint < .99, np.where(x % 1 < .5, .55, -.55), 0) * -1, (N, N)), np.zeros((N, N))]), np.broadcast_to(.45 + .55 * joint, (N, N)))
# 4 the roof: tar with grit rolled into it
a = lin(ph('clean_asphalt', 'diff')); a = even(a, 60); c4 = a / a.mean() * np.array([.098, .096, .093]) * (.70 + .6 * fbm(6, 5)[..., None]); put(c4, .93, nor(ph('clean_asphalt', 'nor_gl'), 1.2), lum(ph('clean_asphalt', 'ao')))
# 5 the sidewalk
s = lin(ph('concrete_pavement_02', 'diff')); s = lum(even(s, 120)); s /= s.mean(); gum = np.zeros((N, N), np.float32)
for _ in range(26): yy, xx = np.ogrid[:N, :N]; cx, cy, r = rng.integers(0, N, 2).tolist() + [rng.uniform(5, 11)]; dx = np.minimum(abs(xx - cx), N - abs(xx - cx)); dy = np.minimum(abs(yy - cy), N - abs(yy - cy)); gum = np.maximum(gum, np.clip((r - np.hypot(dx, dy * rng.uniform(.8, 1.2))) / 2, 0, 1))
put(np.array([.265, .255, .235]) * (s ** .6 * (.82 + .36 * fbm(8, 5)))[..., None] * (1 - .55 * gum[..., None]), .90, nor(ph('concrete_pavement_02', 'nor_gl'), .35) + bumps(blur(fbm(220, 2), .8), .8) * .3, 1 - .2 * gum)
# 6 what is painted and written: strips of 128 dots, eight of them
F = '/usr/share/fonts/truetype/'; im = Image.new('RGB', (N * 2, N * 2), (20, 20, 20)); d = ImageDraw.Draw(im); T = 256
def strip(i, bg, words, font, fg, size, gap=0, line=None, y=0):
    d.rectangle([0, i * T, N * 2, i * T + T - 1], fill=bg)
    if line: d.rectangle([22, i * T + 20, N * 2 - 23, i * T + T - 21], outline=line, width=5)
    f = ImageFont.truetype(F + font, size); W = sum(f.getlength(ch) + gap for ch in words) - gap; X = N - W / 2; b = f.getbbox('H')
    for ch in words: d.text((X + 4, i * T + T / 2 - (b[1] + b[3]) / 2 + 5 + y), ch, font=f, fill=tuple(int(v * .45) for v in bg)); d.text((X, i * T + T / 2 - (b[1] + b[3]) / 2 + y), ch, font=f, fill=fg); X += f.getlength(ch) + gap
strip(0, (24, 58, 40), 'MULBERRY & SONS  DELI', 'liberation/LiberationSerif-Bold.ttf', (226, 196, 120), 138, 6, (196, 164, 92)); strip(1, (120, 24, 22), 'HARBOR HARDWARE', 'liberation/LiberationSans-Bold.ttf', (240, 232, 214), 150, 14, (240, 232, 214))
strip(2, (26, 34, 58), 'SECOND STORY BOOKS', 'freefont/FreeSerifBold.ttf', (232, 224, 200), 140, 10, (188, 178, 148)); strip(3, (34, 32, 30), 'LANTERN COFFEE', 'freefont/FreeSerifBoldItalic.ttf', (232, 206, 160), 160, 12); strip(4, (150, 136, 112), 'THE  HALLORAN', 'liberation/LiberationSerif-Bold.ttf', (58, 48, 36), 150, 34)
strip(5, (52, 26, 40), 'AVENUE TAILORS', 'liberation/LiberationSerif-Bold.ttf', (226, 206, 170), 150, 12, (180, 150, 110)); strip(6, (58, 38, 24), 'SHOE REPAIR', 'freefont/FreeSansBold.ttf', (236, 214, 160), 150, 22, (200, 160, 90)); strip(7, (214, 206, 186), 'JUNIPER FLOWERS', 'freefont/FreeSerifBoldItalic.ttf', (34, 70, 48), 160, 8, (90, 116, 90))
tile = im.crop((0, 0, N * 2, N * 2)).resize((N, N), Image.LANCZOS); c6 = lin(np.asarray(tile, np.float32) / 255); dirt = fbm(10, 6); put(c6 * (.72 + .4 * dirt[..., None]), .45 + .2 * dirt, bumps(blur(lum(c6), 1), .5) * .4, 1.)
# 7 not a surface: r the tint of each brick over eight tiles each way, g soot that ran down, b big soft blotches, a small ones
M = 8; r = np.zeros((N, N), np.float32); q = N // M; ids = np.unique(whole); small = whole[::M, ::M]
for j in range(M):
    for i in range(M): t = rng.normal(.5, .15, whole.max() + 1); odd = rng.random(whole.max() + 1); t = np.where(odd < .06, rng.uniform(.02, .16, t.size), t); t = np.where(odd > .965, rng.uniform(.84, .98, t.size), t); r[j * q:j * q + q, i * q:i * q + q] = t[small]
run = nd.gaussian_filter(nd.zoom(rng.random((16, 256)), (N / 16, N / 256), order=1, mode='grid-wrap')[:N, :N], (70, 1.4), mode='wrap'); run = (run - run.min()) / (run.max() - run.min()); L.append((np.dstack([np.clip(r, 0, 1), run, fbm(3, 5), fbm(24, 5)]), np.dstack([np.full((N, N), .5)] * 2 + [np.ones((N, N))])))
if show:
    for i, (a, b) in enumerate(L): Image.fromarray((np.hstack([a[..., :3], np.repeat(a[..., 3:], 3, 2), np.dstack([b])]) * 255).astype(np.uint8)).resize((1536, 512), Image.LANCZOS).save(f'{show}/wall{i}.png')
# ---- small and smaller, then packed
def mips(a, kind):
    r = [a]; x = a.copy()
    if kind == 'c': x[..., :3] = lin(x[..., :3])
    if kind == 'n': x[..., :2] = x[..., :2] * 2 - 1
    while x.shape[0] > 4:
        x = (x[::2, ::2] + x[1::2, ::2] + x[::2, 1::2] + x[1::2, 1::2]) / 4; y = x.copy()
        if kind == 'c': y[..., :3] = srgb(y[..., :3])
        if kind == 'n': y[..., :2] = y[..., :2] * .5 + .5
        r.append(y)
    return r
f = open(out, 'wb'); f.write(b'WALL'); lv = len(mips(L[0][0], 'x')); f.write(struct.pack('<iii', N, len(L), lv))
for which, B in ((0, 6), (1, 6)):
    f.write(struct.pack('<i', B)); all_ = [mips(l[which].astype(np.float32), ('c' if i < 7 else 'x') if which == 0 else 'n') for i, l in enumerate(L)]
    for m in range(lv):
        for l in all_:
            a = np.clip(l[m], 0, 1); n = a.shape[0]; a = a if a.shape[2] == 4 else np.dstack([a, np.ones((n, n))]); cfg = ac.ASTCConfig(ac.ASTCProfile.LDR, B, B, 1, 60); ctx = ac.ASTCContext(cfg, 4); im = ac.ASTCImage(ac.ASTCType.U8, n, n, 1, (a * 255 + .5).astype(np.uint8).tobytes()); f.write(ctx.compress(im, ac.ASTCSwizzle.from_str('RGBA')))
print(f.tell() / 1e6, 'MB')
