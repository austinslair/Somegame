#!/usr/bin/env python3
"""Paints two more surfaces for the inside of the trains, src/cars.inc, behind what goods.py made: 27, the floor; 28, cards, signs, screens and dials.

usage: cars.py <model/queens.bin> [folder for previews]      (after goods.py; run again, it puts new ones in place of its own)
needs numpy, scipy, pillow and astc-encoder-py. Every name and advertisement is made up.
"""
import sys, struct, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
import astc_encoder as ac
from concurrent.futures import ThreadPoolExecutor
path = sys.argv[1]; show = sys.argv[2] if len(sys.argv) > 2 else None; N = 1024; FIRST = 27; rng = np.random.default_rng(41)
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(sx, sy=None): a = nd.gaussian_filter(rng.standard_normal((N, N)).astype(np.float32), (sy or sx, sx), mode='wrap'); return a / a.std()
def bumps(h, k=1.): gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; z = 1 / np.sqrt(gx * gx + gy * gy + 1); return np.stack([gx * z, gy * z], -1)
L = []
def put(c, rough, n, ao=1., metal=0.): b = lambda a: np.broadcast_to(np.asarray(a, np.float32), (N, N)); L.append((np.clip(np.dstack([srgb(np.clip(c, 0, 1)), b(rough)]), 0, 1), np.clip(np.dstack([n * .5 + .5, b(ao), b(metal)]), 0, 1)))
T = '/usr/share/fonts/truetype/'; O = '/usr/share/fonts/opentype/'
FONTS = {'sans': T + 'liberation/LiberationSans-Bold.ttf', 'thin': T + 'liberation/LiberationSans-Regular.ttf', 'black': O + 'inter/InterDisplay-Black.otf', 'inter': O + 'inter/Inter-Bold.otf', 'mono': T + 'liberation/LiberationMono-Bold.ttf'}
font = lambda n, h: ImageFont.truetype(FONTS[n], int(h))


# 27 the floor of a train: hard rubber with chips of three colours pressed into it, polished where people walk
from scipy.spatial import cKDTree
y, x = np.mgrid[0:N, 0:N]; q = np.stack([y, x], -1).reshape(-1, 2)
def chips(n, size, seed):
    r = np.random.default_rng(seed); p = r.random((n, 2)) * N; t = cKDTree(np.concatenate([p + [i * N, j * N] for i in (-1, 0, 1) for j in (-1, 0, 1)])); d, i = t.query(q, k=1); i = i % n; a = r.random(n) * 6.3; w = size * (.45 + .75 * r.random(n)); e = .45 + .5 * r.random(n); c = p[i]; v = (q - c + N / 2) % N - N / 2; ca, sa = np.cos(a[i]), np.sin(a[i]); u0 = v[:, 0] * ca + v[:, 1] * sa; u1 = (v[:, 1] * ca - v[:, 0] * sa) / e[i]; d = np.abs(u0) ** 1.4 + np.abs(u1) ** 1.4; return (d < w[i] ** 1.4).reshape(N, N).astype(np.float32)
A, B_, D = nd.gaussian_filter(chips(5200, 4.6, 1), .6), nd.gaussian_filter(chips(3600, 4.0, 2), .6), nd.gaussian_filter(chips(5200, 3.2, 3), .6); big, mid, fine = noise(120), noise(24), noise(1.6)
c = np.repeat((.052 * (1 + .10 * big + .07 * mid + .05 * fine))[..., None], 3, 2) * np.array([.92, 1.0, 1.14]); mix = lambda a, b, t: a * (1 - t[..., None]) + np.array(b) * t[..., None]; c = mix(c, (.30, .31, .32), .85 * A); c = mix(c, (.045, .10, .19), .9 * B_); c = mix(c, (.018, .019, .022), .8 * D)
scr = Image.new('L', (N, N)); d = ImageDraw.Draw(scr)
for _ in range(90): X, Y, a, l = rng.random() * N, rng.random() * N, rng.random() * 6.3, 20 + 120 * rng.random(); d.line([X, Y, X + math.cos(a) * l, Y + math.sin(a) * l], fill=int(40 + 90 * rng.random()))
scr = nd.gaussian_filter(np.asarray(scr, np.float32) / 255, .7); c = c * (1 + .5 * scr)[..., None]; put(c, np.clip(.40 + .07 * mid + .06 * big + .25 * scr, .25, .75), bumps(fine * .10 + mid * .03 + A * .25, .35), 1 - .05 * np.clip(mid, 0, 2))

# 28 what is printed, and what glows, in a train: cards along the ceiling, the line, screens, the dials of the driver
im = Image.new('RGB', (N, N), (20, 21, 23)); d = ImageDraw.Draw(im)
def txt(s, f, h, cx, cy, c, w=None, anchor='mm'):
    F = font(f, h); l = F.getlength(s)
    if w and l > w: F = font(f, h * w / l)
    d.text((cx, cy), s, font=F, fill=c, anchor=anchor)
def box(x, y, w, h, c): d.rectangle([x, y, x + w - 1, y + h - 1], fill=c)
def fade(x, y, w, h, a, b):
    for k in range(h): t = k / (h - 1); d.line([x, y + k, x + w - 1, y + k], fill=tuple(int(p * (1 - t) + r * t) for p, r in zip(a, b)))
# six cards, 320 x 100 each, from 0, 0
def card(k): return k % 3 * 340 + 2, k // 3 * 104 + 2
x0, y0 = card(0); fade(x0, y0, 320, 100, (246, 176, 74), (232, 104, 52)); d.ellipse([x0 + 26, y0 + 22, x0 + 98, y0 + 94], fill=(252, 236, 190)); box(x0, y0 + 74, 320, 26, (40, 72, 92)); [d.arc([x0 + k * 26 - 6, y0 + 74, x0 + k * 26 + 22, y0 + 90], 180, 360, fill=(120, 164, 176), width=3) for k in range(13)]; txt('Ride the wheel', 'black', 30, x0 + 210, y0 + 30, (255, 250, 236), 200); txt('at the beach, end of the line', 'inter', 15, x0 + 210, y0 + 56, (255, 246, 224), 200)
x0, y0 = card(1); box(x0, y0, 320, 100, (238, 236, 226)); [d.rounded_rectangle([x0 + 18 + k * 34, y0 + 20 + k % 2 * 8, x0 + 44 + k * 34, y0 + 84], 5, fill=c) for k, c in enumerate(((178, 58, 44), (34, 88, 116), (214, 160, 52)))]; txt('Read more.', 'black', 34, x0 + 218, y0 + 36, (24, 40, 60), 180); txt('Your library card is free', 'inter', 15, x0 + 218, y0 + 68, (24, 40, 60), 180)
x0, y0 = card(2); fade(x0, y0, 320, 100, (20, 58, 62), (8, 26, 32)); d.polygon([(x0 + 20, y0 + 84), (x0 + 52, y0 + 30), (x0 + 84, y0 + 84)], fill=(236, 190, 90)); d.polygon([(x0 + 52, y0 + 30), (x0 + 84, y0 + 84), (x0 + 60, y0 + 84)], fill=(190, 136, 50)); txt('PIKE & ROWAN', 'black', 27, x0 + 206, y0 + 34, (240, 214, 150), 200); txt('Accident? Talk to us first.', 'inter', 15, x0 + 206, y0 + 64, (226, 230, 226), 200)
x0, y0 = card(3); fade(x0, y0, 320, 100, (206, 226, 232), (150, 196, 208)); d.ellipse([x0 + 30, y0 + 18, x0 + 94, y0 + 82], outline=(24, 82, 104), width=9); d.line([x0 + 62, y0 + 50, x0 + 62, y0 + 30], fill=(24, 82, 104), width=6); d.line([x0 + 62, y0 + 50, x0 + 78, y0 + 58], fill=(24, 82, 104), width=6); txt('Night classes', 'black', 31, x0 + 214, y0 + 34, (16, 54, 72), 190); txt('Harbor College, from September', 'inter', 14, x0 + 214, y0 + 64, (16, 54, 72), 190)
x0, y0 = card(4); box(x0, y0, 320, 100, (180, 40, 44)); d.rounded_rectangle([x0 + 22, y0 + 34, x0 + 98, y0 + 76], 20, fill=(250, 226, 170)); [d.ellipse([x0 + 30 + k * 16, y0 + 40, x0 + 36 + k * 16, y0 + 46], fill=(214, 160, 90)) for k in range(4)]; d.rectangle([x0 + 22, y0 + 58, x0 + 98, y0 + 64], fill=(96, 150, 60)); txt('Hot at midnight', 'black', 28, x0 + 212, y0 + 34, (255, 240, 214), 196); txt('Moon Garden, open till late', 'inter', 15, x0 + 212, y0 + 64, (255, 226, 200), 196)
x0, y0 = card(5); box(x0, y0, 320, 100, (246, 246, 242)); d.rounded_rectangle([x0 + 24, y0 + 18, x0 + 88, y0 + 82], 8, fill=(232, 178, 28)); txt('!', 'black', 54, x0 + 56, y0 + 51, (20, 20, 20)); txt('See a bag nobody owns?', 'black', 22, x0 + 206, y0 + 36, (24, 26, 30), 206); txt('Tell the driver or call the desk', 'inter', 15, x0 + 206, y0 + 64, (24, 26, 30), 206)
# the line over the doors, 1024 x 64 at 0, 212: lamps for the stops
box(0, 212, 1024, 64, (12, 13, 15)); d.line([60, 252, 964, 252], fill=(36, 116, 200), width=6)
for k, s in enumerate(('Astoria N', 'Mill Ln', 'Marlow Av', 'Harbor St', 'Grove', 'Quarry Rd', 'Union Yard', 'Bay Ridge')): X = 60 + k * 129; d.ellipse([X - 9, 243, X + 9, 261], fill=(255, 176, 40) if k < 4 else (70, 230, 110), outline=(236, 236, 232), width=3); txt(s, 'inter', 19, min(max(X, 52), 970), 226, (236, 238, 236), 120)
# signs that hang from the ceiling, 512 x 160 each at 0, 280 and 512, 280
for k, (a, b) in enumerate((('Next stop', 'Harbor St'), ('This train goes to', 'Bay Ridge'))): X = k * 512; box(X, 280, 512, 160, (8, 10, 14)); d.ellipse([X + 24, 306, X + 132, 414], fill=(206, 84, 24)); txt('9', 'black', 82, X + 78, 360, (252, 252, 248)); txt(a, 'inter', 30, X + 158, 324, (150, 176, 200), 330, 'lm'); txt(b, 'inter', 58, X + 158, 376, (250, 250, 246), 330, 'lm')
# how fast: 256 x 256 at 0, 448, from 0 to 80 over 270 degrees; the air in the brakes at 256, 448
for g_, (X, top, step, small, name, red) in enumerate(((0, 80, 10, 2, 'km/h', 99), (256, 10, 2, .5, 'bar', 8))):
    cx, cy = X + 128, 576; box(X, 448, 256, 256, (16, 17, 19)); d.ellipse([X + 4, 452, X + 252, 700], fill=(10, 11, 13), outline=(70, 72, 74), width=4); m = int(round(top / small))
    for k in range(m + 1):
        v = k * small; a = math.radians(135 + 270 * v / top); long = abs(v / step - round(v / step)) < 1e-6; r0 = 90 if long else 100; col = (236, 60, 40) if v >= red else (244, 244, 238); d.line([cx + math.cos(a) * r0, cy + math.sin(a) * r0, cx + math.cos(a) * 112, cy + math.sin(a) * 112], fill=col, width=5 if long else 2)
        if long: txt(str(int(round(v))), 'inter', 24, cx + math.cos(a) * 68, cy + math.sin(a) * 68, col)
    txt(name, 'inter', 19, cx, cy + 50, (190, 194, 196))
# the driver's screen, 384 x 256 at 512, 448
X, Y = 512, 448; box(X, Y, 384, 256, (6, 14, 22)); box(X, Y, 384, 30, (20, 62, 104)); txt('CAR 4071    LINE 9    READY', 'inter', 17, X + 12, Y + 15, (232, 240, 246), 350, 'lm')
for k in range(3):
    a = X + 18 + k * 118; d.rounded_rectangle([a, Y + 50, a + 110, Y + 92], 6, outline=(120, 190, 220), width=3); [box(a + 14 + j * 32, Y + 62, 18, 28, (60, 200, 96)) for j in range(3)]; txt(('4071', '4072', '4073')[k], 'inter', 14, a + 55, Y + 106, (170, 200, 214))
for k, (s, v, c) in enumerate((('MOTORS', .72, (60, 200, 96)), ('BRAKE AIR', .86, (60, 160, 230)), ('BATTERY', .94, (60, 200, 96)), ('HEATING', .38, (240, 170, 50)))): b = Y + 128 + k * 30; txt(s, 'inter', 15, X + 18, b + 9, (190, 206, 214), 100, 'lm'); box(X + 130, b, 234, 18, (22, 38, 50)); box(X + 130, b, int(234 * v), 18, c)
# small signs, 256 x 96 each from 0, 712
for k, (a, b, bg, fg) in enumerate((('DRIVER ONLY', 'keep this door shut', (196, 30, 26), (250, 250, 246)), ('EMERGENCY BRAKE', 'pull the handle down', (240, 240, 234), (190, 26, 22)), ('FIRE', 'extinguisher', (196, 30, 26), (250, 250, 246)), ('Please offer this seat', 'to someone who needs it', (22, 66, 128), (246, 248, 250)), ('No smoking', 'no loud music', (240, 240, 234), (30, 34, 40)), ('CAR 4071', 'seats 38', (188, 190, 190), (20, 22, 26)))): X, Y = k % 3 * 256, 712 + k // 3 * 96; box(X, Y, 256, 96, bg); d.rectangle([X + 5, Y + 5, X + 250, Y + 90], outline=fg, width=3); txt(a, 'black', 32, X + 128, Y + 38, fg, 224); txt(b, 'inter', 19, X + 128, Y + 70, fg, 220)
# the switches of the driver's cupboard, 256 x 256 at 768, 712
X, Y = 768, 712; box(X, Y, 256, 256, (54, 57, 60))
for j in range(4):
    for i in range(8): a, b = X + 12 + i * 30, Y + 12 + j * 61; box(a, b, 24, 46, (22, 23, 25)); up = (i * 3 + j) % 11 != 0; box(a + 6, b + (6 if up else 24), 12, 16, (222, 222, 214) if up else (206, 48, 36)); box(a + 2, b + 49, 20, 6, (210, 210, 200))
# rows of round buttons' names, 512 x 56 at 0, 908
box(0, 908, 512, 56, (30, 31, 34)); [txt(s, 'inter', 17, 32 + k * 64, 936, (224, 226, 222), 58) for k, s in enumerate(('DOORS L', 'DOORS R', 'LIGHTS', 'WIPER', 'HORN', 'HEAT', 'RADIO', 'RESET'))]
s = lin(np.asarray(im, np.float32) / 255); put(s * (1 + .02 * noise(40))[..., None], .32 + .04 * noise(20), bumps(noise(2), .01))
if show:
    for i, (a, b) in enumerate(L): Image.fromarray((np.hstack([a[..., :3], b[..., :3]]) * 255).astype(np.uint8)).save(f'{show}/cars{i}.png')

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
        B, = struct.unpack('<i', b[at:at + 4]); at += 4; out.append(struct.pack('<i', B)); m_ = [mips(l[k], k == 0) for l in L]; new = [list(pool.map(lambda a: squeeze(a, B), [l[m] for l in m_])) for m in range(lv)]
        for m in range(lv): q = ((N >> m) + B - 1) // B; z = q * q * 16; out.append(b[at:at + z * FIRST]); at += z * have; assert all(len(a) == z for a in new[m]); out += new[m]
assert at == len(b); open(path, 'wb').write(b''.join(out)); print(sum(map(len, out)) / 1e6, 'MB')
