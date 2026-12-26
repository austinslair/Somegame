#!/usr/bin/env python3
"""Paints what doors, bicycles, trains, hydrants and lawns are made of, for src/goods.inc, src/rail.inc and src/grass.inc, behind what stands.py made: 19, clean paint; 20, black rubber and vinyl; 21, labels and signs; 22, grass from above; 23, ballast; 24, the slabs of a platform; 25, ribbed boards beside a track; 26, brushed steel.

usage: goods.py <model/queens.bin> [folder for previews]      (after stands.py; run again, it puts new ones in place of its own)
needs numpy, scipy, pillow and astc-encoder-py. Every name is made up.
"""
import sys, struct, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as nd
from concurrent.futures import ThreadPoolExecutor
path = sys.argv[1]; show = sys.argv[2] if len(sys.argv) > 2 else None; N = 1024; FIRST = 19; rng = np.random.default_rng(23)
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(sx, sy=None): a = nd.gaussian_filter(rng.standard_normal((N, N)).astype(np.float32), (sy or sx, sx), mode='wrap'); return a / a.std()
def bumps(h, k=1.): gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; z = 1 / np.sqrt(gx * gx + gy * gy + 1); return np.stack([gx * z, gy * z], -1)
L = []
def put(c, rough, n, ao=1., metal=0.): b = lambda a: np.broadcast_to(np.asarray(a, np.float32), (N, N)); L.append((np.clip(np.dstack([srgb(np.clip(c, 0, 1)), b(rough)]), 0, 1), np.clip(np.dstack([n * .5 + .5, b(ao), b(metal)]), 0, 1)))
T = '/usr/share/fonts/truetype/'; O = '/usr/share/fonts/opentype/'
FONTS = {'sans': T + 'liberation/LiberationSans-Bold.ttf', 'thin': T + 'liberation/LiberationSans-Regular.ttf', 'black': O + 'inter/InterDisplay-Black.otf', 'inter': O + 'inter/Inter-Bold.otf', 'mono': T + 'liberation/LiberationMono-Bold.ttf'}
font = lambda n, h: ImageFont.truetype(FONTS[n], int(h))

# 19 paint, a few years old: the skin of an orange, thin dust, streaks where rain ran, hair scratches. Nothing has rusted
peel = noise(3.2) * .5 + noise(1.6) * .25; dust = noise(60) * .6 + noise(17) * .4; run = noise(5, 90); scr = Image.new('L', (N, N)); d = ImageDraw.Draw(scr)
for _ in range(70): x, y, a, l = rng.random() * N, rng.random() * N, rng.random() * 6.3, 10 + 60 * rng.random(); d.line([x, y, x + math.cos(a) * l, y + math.sin(a) * l], fill=int(60 + 120 * rng.random()))
scr = np.asarray(scr, np.float32) / 255; g = .93 + .022 * dust + .018 * run + .05 * scr; put(np.repeat(g[..., None], 3, 2) * np.array([1.0, .995, .985]), np.clip(.36 + .05 * dust + .03 * run + .15 * scr, .2, .7), bumps(peel, .028) - bumps(scr, .10))

# 20 rubber and vinyl: pebbles of a millimetre or two
p = rng.random((2600, 2)) * N; from scipy.spatial import cKDTree; t = cKDTree(np.concatenate([p + [i * N, j * N] for i in (-1, 0, 1) for j in (-1, 0, 1)])); y, x = np.mgrid[0:N, 0:N]; q, _ = t.query(np.stack([y, x], -1).reshape(-1, 2), k=2); e = (q[:, 1] - q[:, 0]).reshape(N, N).astype(np.float32); h = nd.gaussian_filter(st(0, 9, e), 1.0)
put(np.repeat((.80 + .20 * h + .03 * noise(30))[..., None], 3, 2), .62 - .08 * h, bumps(h, 1.1), .72 + .28 * h)

# 21 labels and signs
im = Image.new('RGB', (N, N), (120, 120, 118)); d = ImageDraw.Draw(im)
def txt(s, f, h, cx, cy, c, w=None):
    F = font(f, h); l = F.getlength(s)
    if w and l > w: F = font(f, h * w / l)
    d.text((cx, cy), s, font=F, fill=c, anchor='mm')
def box(x, y, w, h, c, **k): d.rectangle([x, y, x + w - 1, y + h - 1], fill=c, **k)
# a drinking bottle, unrolled: 512 x 256 at 0, 0
for k in range(256): t_ = k / 255; box(0, k, 512, 1, tuple(int(a * (1 - t_) + b * t_) for a, b in zip((26, 120, 168), (10, 38, 78))))
for ox in (0, 256):
    d.polygon([(ox + 20, 210), (ox + 92, 92), (ox + 124, 142), (ox + 154, 106), (ox + 232, 210)], fill=(238, 240, 236)); d.polygon([(ox + 92, 92), (ox + 74, 124), (ox + 92, 134), (ox + 108, 120)], fill=(236, 96, 34)); txt('ROOFLINE', 'black', 40, ox + 128, 48, (246, 246, 240), 220); txt('CYCLING CLUB', 'inter', 17, ox + 128, 74, (246, 188, 60), 200); txt('600 ml', 'thin', 18, ox + 128, 232, (220, 228, 232))
# a backboard: 512 x 300 at 512, 0
box(512, 0, 512, 300, (232, 232, 226)); d.rectangle([520, 8, 1015, 291], outline=(206, 72, 24), width=12); d.rectangle([683, 136, 852, 262], outline=(206, 72, 24), width=12)
# along a train, over its windows: 512 x 64 each, from 0, 256 on: letters of light
for k, s in enumerate(('BAY RIDGE  EXPRESS', 'ASTORIA NORTH', 'NEXT: HARBOR ST')): box(0, 256 + k * 64, 512, 64, (9, 9, 10)); txt(s, 'mono', 44, 256, 289 + k * 64, (255, 150, 30), 480)
# round signs of the lines: 128 at 0..511, 448
for k, (s, c) in enumerate((('H', (28, 92, 170)), ('9', (206, 84, 24)), ('K', (34, 128, 74)), ('3', (150, 40, 110)))): box(k * 128, 448, 128, 128, (20, 20, 22)); d.ellipse([k * 128 + 6, 454, k * 128 + 121, 569], fill=c); txt(s, 'black', 90, k * 128 + 64, 511, (250, 250, 246))
# on doors: 256 x 128 each, from 512, 300 on
for k, (a, b, bg, fg) in enumerate((('DELIVERIES', 'ring bell', (24, 26, 28), (240, 240, 234)), ('NO PARKING', 'active driveway', (196, 30, 26), (250, 250, 246)), ('STAFF ONLY', 'alarm will sound', (236, 236, 230), (190, 28, 24)), ('KEEP CLEAR', 'loading at all hours', (232, 178, 28), (20, 20, 20)))): x, y = 512 + (k & 1) * 256, 300 + (k >> 1) * 128; box(x, y, 256, 128, bg); d.rectangle([x + 5, y + 5, x + 250, y + 122], outline=fg, width=3); txt(a, 'black', 40, x + 128, y + 50, fg, 226); txt(b, 'inter', 24, x + 128, y + 92, fg, 220)
# numbers of cars and houses: 128 x 64 each at 0, 576
for k, s in enumerate(('4071', '4072', '4073', '4074', '214', '37', '1180', '52')): x, y = k % 4 * 128, 576 + k // 4 * 64; box(x, y, 128, 64, (188, 190, 190) if k < 4 else (22, 22, 24)); txt(s, 'black', 46, x + 64, y + 33, (18, 20, 24) if k < 4 else (222, 196, 120), 112)
# by the doors of a train: 512 x 40 at 512, 556 on; a map of the line 512 x 128 at 512, 640
box(512, 556, 512, 84, (244, 244, 240)); txt('Stand clear of the closing doors', 'inter', 30, 768, 578, (30, 34, 40), 480); txt('Let others off first', 'thin', 26, 768, 614, (30, 34, 40)); box(512, 640, 512, 128, (244, 244, 240)); d.line([540, 716, 996, 716], fill=(28, 92, 170), width=9)
for k, s in enumerate(('Astoria N.', 'Mill Ln', 'Harbor St', 'Grove', 'Bay Ridge')): x = 540 + k * 114; d.ellipse([x - 8, 708, x + 8, 724], fill=(250, 250, 250), outline=(20, 20, 20), width=3); txt(s, 'inter', 18, min(max(x, 566), 972), 688 if k & 1 else 746, (20, 20, 20), 100)
# on the front of a train: its number twice, a flag; 128 x 64 each at 0, 704
for k, s in enumerate(('4071', '4074')): box(k * 128, 704, 128, 64, (20, 21, 22)); txt(s, 'sans', 50, k * 128 + 64, 737, (206, 206, 200), 116)
for k in range(13): box(256, 704 + round(k * 64 / 13), 128, 6, (170, 34, 44) if k % 2 == 0 else (236, 236, 232))
box(256, 704, 52, 34, (30, 44, 92))
for j in range(5):
    for i in range(6 if j % 2 == 0 else 5): d.ellipse([260 + i * 8 + (j % 2) * 4, 707 + j * 6, 262 + i * 8 + (j % 2) * 4, 709 + j * 6], fill=(240, 240, 240))
a = lin(np.asarray(im, np.float32) / 255); H = np.zeros((N, N), np.float32); rough = np.full((N, N), .42, np.float32); metal = np.zeros((N, N), np.float32); wear = np.ones((N, N), np.float32); wear[:300, 512:] = (.97 + .03 * np.clip(noise(20), -1.5, 1.5) - .10 * st(1.0, 2.0, noise(8)))[:300, 512:]
# plate with raised bars to walk on: 256 square at 0, 768; ribbed rubber of a floor: 256 square at 256, 768; bright steel, brushed: 512 x 256 at 512, 768
y, x = np.mgrid[0:256, 0:256].astype(np.float32); c1 = np.zeros((256, 256), np.float32)
for i in range(-1, 9):
    for j in range(-1, 9):
        u, v = x - (i + .5) * 32, y - (j + .5) * 32; s = 1 if (i + j) & 1 else -1; m, n = (u + s * v) * .7071, (u - s * v) * .7071; c1 = np.maximum(c1, 1 - st(.75, 1.05, np.sqrt((m / 14) ** 2 + (n / 3.6) ** 2)))
H[768:, :256] = c1 * 2.2; a[768:, :256] = np.repeat((.30 + .16 * c1 + .03 * noise(6)[:256, :256])[..., None], 3, 2); rough[768:, :256] = .55 - .2 * c1
rib = .5 + .5 * np.cos(x / 16 * 2 * np.pi); H[768:, 256:512] = st(.3, .7, rib) * 1.6; a[768:, 256:512] = np.repeat((.055 + .03 * rib + .008 * noise(9)[:256, :256])[..., None], 3, 2); rough[768:, 256:512] = .75
b = noise(70, .7)[:256, :512]; a[768:, 512:] = np.repeat((.56 + .022 * b)[..., None], 3, 2) * np.array([1., 1., 1.01]); rough[768:, 512:] = .30 + .03 * b
put(a * wear[..., None], rough, bumps(H, .55), 1)

# 22 grass, from right above: 1.1 m. Forty thousand blades, the low ones dark, the high ones in the light
col = Image.new('RGB', (N, N), (30, 34, 16)); hi = Image.new('L', (N, N), 0); dc, dh = ImageDraw.Draw(col), ImageDraw.Draw(hi); patch = noise(90); flow = noise(70) * .9; M = 46000
for k in range(M):
    z = (k / M) ** .8; X, Y = rng.random() * N, rng.random() * N; i, j = int(Y) % N, int(X) % N; A = rng.random() * 2 * math.pi if rng.random() < .55 else flow[i, j] * 1.2 + rng.normal() * .5; l = 15 + 30 * rng.random(); w = 1.5 + 1.5 * rng.random(); bend = rng.normal() * .5; m = patch[i, j]; r = rng.random()
    if r < .014: c = np.array([128, 122, 66.])
    else: c = np.array([74 + 16 * m, 104 + 9 * m, 36 + 2 * m]) + rng.normal(size=3) * [9, 9, 5]
    c = c * (.42 + .68 * z) * (.86 + .22 * rng.random()); cs, sn = math.cos(A), math.sin(A); P = [(X, Y)]; bx, by = X + cs * l * .55, Y + sn * l * .55; ex, ey = bx + math.cos(A + bend) * l * .45, by + math.sin(A + bend) * l * .45
    poly = [(X - sn * w, Y + cs * w), (bx - sn * w * .8, by + cs * w * .8), (ex, ey), (bx + sn * w * .8, by - cs * w * .8), (X + sn * w, Y - cs * w)]; half = [(X, Y), (bx, by), (ex, ey), (bx + sn * w * .8, by - cs * w * .8), (X + sn * w, Y - cs * w)]
    for ox in ((0, N) if min(X, ex) < 8 + w else (0, -N) if max(X, ex) > N - 8 - w else (0,)):
        for oy in ((0, N) if min(Y, ey) < 8 + w else (0, -N) if max(Y, ey) > N - 8 - w else (0,)):
            dc.polygon([(a_ + ox, b_ + oy) for a_, b_ in poly], fill=tuple(int(v) for v in np.clip(c, 0, 255))); dc.polygon([(a_ + ox, b_ + oy) for a_, b_ in half], fill=tuple(int(v) for v in np.clip(c * .80, 0, 255))); dh.polygon([(a_ + ox, b_ + oy) for a_, b_ in poly], fill=int(40 + 200 * z))
c = lin(np.asarray(col, np.float32) / 255); h = np.asarray(hi, np.float32) / 255; h1 = nd.gaussian_filter(h, 1.1, mode='wrap'); c = np.stack([nd.gaussian_filter(c[..., q], .45, mode='wrap') for q in range(3)], -1); print('grass, on the average', c.mean((0, 1))); put(c, .86, bumps(h1, 1.4), .45 + .55 * h1)

# 23 ballast: broken stone of three to six centimetres, 1.6 m
p = rng.random((1500, 2)) * N; P9 = np.concatenate([p + [i * N, j * N] for i in (-1, 0, 1) for j in (-1, 0, 1)]); t = cKDTree(P9); y, x = np.mgrid[0:N, 0:N]; wx, wy = noise(7) * 3, noise(7) * 3; q, id_ = t.query(np.stack([y + wy, x + wx], -1).reshape(-1, 2), k=2); e = (q[:, 1] - q[:, 0]).reshape(N, N).astype(np.float32); id_ = id_[:, 0].reshape(N, N) % 1500
tone = rng.random(1500); tilt = rng.normal(size=(1500, 2)); dy, dx = ((y - P9[t.query(np.stack([y + wy, x + wx], -1).reshape(-1, 2))[1]].reshape(N, N, 2)[..., 0]), (x - P9[t.query(np.stack([y + wy, x + wx], -1).reshape(-1, 2))[1]].reshape(N, N, 2)[..., 1])); h = st(0, 8, e); lift = rng.random(1500)[id_]; h2 = h * (6 + 5 * lift) + (dy * tilt[id_, 0] + dx * tilt[id_, 1]) * .22 * h
g = (.13 + .20 * tone[id_] ** 1.4 + .012 * noise(1.5) + .015 * noise(5)) * (.35 + .65 * h); warm = rng.random(1500)[id_][..., None]; c = g[..., None] * (np.array([1.0, .97, .92]) * (1 - warm * .5) + np.array([1.10, .93, .76]) * warm * .5); rust = st(.6, 2.2, noise(60))[..., None]; c = c * (1 - .35 * rust * np.array([.2, .6, 1.])); put(c, .88, bumps(nd.gaussian_filter(h2.astype(np.float32), .8, mode='wrap'), .30), .30 + .70 * h * (.7 + .3 * lift))

# 24 the slabs of a platform: 2.4 m, four by four, each cast on another day; joints, worn corners, stains, old gum
u, v = x % 256, y % 256; j_ = np.minimum(np.minimum(u, 255 - u), np.minimum(v, 255 - v)).astype(np.float32) + noise(4) * .5; gap = 1 - st(1.6, 3.2, j_); edge = st(3, 9, j_); tone = rng.random((4, 4))[(y // 256), (x // 256)]; grit = noise(.8); stain = st(.5, 2.4, noise(48)) * .6 + st(.9, 2.2, noise(14)) * .3; g = .30 + .07 * tone + .016 * grit + .018 * noise(7) - .10 * stain
gum = np.zeros((N, N), np.float32); im2 = Image.new('L', (N, N)); d2 = ImageDraw.Draw(im2)
for _ in range(34): X, Y, r = 20 + rng.random() * 984, 20 + rng.random() * 984, 3 + 4 * rng.random(); d2.ellipse([X - r, Y - r * (.7 + .3 * rng.random()), X + r, Y + r], fill=int(120 + 130 * rng.random()))
cr = Image.new('L', (N, N)); d3 = ImageDraw.Draw(cr)
for (cx, cy) in ((300, 40), (840, 560), (90, 800)):
    X, Y, A = cx, cy, rng.random() * 6.3
    for _ in range(26): A += rng.normal() * .5; X2, Y2 = X + math.cos(A) * 9, Y + math.sin(A) * 9; d3.line([X, Y, X2, Y2], fill=210, width=2); X, Y = X2, Y2
gum = nd.gaussian_filter(np.asarray(im2, np.float32) / 255, .8); crack = nd.gaussian_filter(np.asarray(cr, np.float32) / 255, .6); g = g * (1 - .55 * gum) * (1 - .6 * crack) * (1 - .72 * gap) * (.9 + .1 * edge); put(g[..., None] * np.array([1.0, .975, .93]), np.clip(.78 - .22 * stain - .2 * gum, .4, .9), bumps(edge * 2.2 - gap * 3 + grit * .16 - crack * 1.5, .5), (1 - .6 * gap) * (1 - .4 * crack))

# 25 boards beside a track: ribs across, 1.2 m, four panels with a seam and screws
r_ = .5 + .5 * np.cos(x / 1024 * 48 * 2 * np.pi); rib = st(.25, .75, r_); s_ = np.minimum(x % 512, 511 - x % 512); seam = 1 - st(1.5, 3.5, s_.astype(np.float32)); worn = st(.3, 2., noise(50)); dirt = st(.4, 2.2, noise(26, 60)); g = (.42 + .07 * rib - .05 * (1 - rib)) * (1 - .30 * dirt) * (1 - .7 * seam) + .012 * noise(2); c = g[..., None] * np.array([.86, .80, .54]); c = c * (1 - worn[..., None] * .35) + worn[..., None] * .35 * np.array([.26, .25, .22]); put(c, .66 + .14 * dirt, bumps(rib * 1.8 - seam * 3, .5), (.62 + .38 * rib) * (1 - .5 * seam))

# 26 brushed steel, washed every week and never clean: hairlines along it, a bloom of dust, runs from the roof
b = noise(110, .6); b2 = noise(26, .9); dust = noise(70, 46); run = st(.6, 2.4, noise(5, 120)); g = .45 + .020 * b + .012 * b2 - .035 * st(0, 2, dust) - .014 * run; put(g[..., None] * np.array([1., .995, .975]), np.clip(.30 + .03 * b + .10 * st(0, 2, dust) + .03 * run, .2, .7), bumps(b * .5 + b2 * .3, .05), 1)

if show:
    for i, (a, b) in enumerate(L): Image.fromarray((np.hstack([a[..., :3], b[..., :3]]) * 255).astype(np.uint8)).save(f'{show}/goods{i}.png')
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
