#!/usr/bin/env python3
"""Paints the surfaces of the things you can pick up (src/loose.cpp) and packs them for the headset: model/things.bin.

usage: things.py <folder with ambientCG/> <model/things.bin> [folder for previews]
needs numpy, scipy, pillow and astc-encoder-py. The photographs are listed in README.md; all are CC0.
The file is laid out as walls.py's. Two pictures a surface: colour + roughness; bumps (two), how open it is, how much of it is bare metal. The top of a picture is v = 1.
"""
import sys, os, struct
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
import astc_encoder as ac
from concurrent.futures import ThreadPoolExecutor
src, out = sys.argv[1:3]; show = sys.argv[3] if len(sys.argv) > 3 else None; N = 1024; rng = np.random.default_rng(47)
pic = lambda n, k: np.asarray(Image.open(os.path.join(src, f'ambientCG/{n}/{n}_1K-JPG_{k}.jpg')).convert('RGB').resize((N, N)), np.float32) / 255
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
lum = lambda c: c @ np.array([.2126, .7152, .0722], np.float32); blur = lambda a, s: nd.gaussian_filter(a.astype(np.float32), s, mode='wrap'); st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def fbm(f, o=5, k=.5, fy=None):      # soft noise whose edges meet; fy: another grain up than across
    r = np.zeros((N, N), np.float32); A = 1.; fy = fy or f
    for i in range(o):
        if max(f, fy) > N // 2: break
        g = np.pad(rng.random((fy, f), np.float32), 3, 'wrap'); y, x = np.mgrid[0:N, 0:N].astype(np.float32); r += A * nd.map_coordinates(g, [y / N * fy + 3, x / N * f + 3], order=1 if max(f, fy) > 200 else 3, mode='nearest'); A *= k; f *= 2; fy *= 2
    return (r - r.min()) / (r.max() - r.min())
def bumps(h, k): gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; z = 1 / np.sqrt(gx * gx + gy * gy + 1); return np.stack([gx * z, gy * z], -1)      # y is up
def nor(a, k=1): v = a[..., :2] * 2 - 1; v = v - v.mean((0, 1)); return v * k
def scratches(n, lo, hi, w=1, slant=.5):      # thin lines over the edge and back in on the other side
    im = Image.new('L', (N * 2, N * 2)); d = ImageDraw.Draw(im)
    for _ in range(n):
        x, y, a, l = rng.uniform(0, N), rng.uniform(0, N), rng.normal(0, slant), rng.uniform(lo, hi) * 2; p = [(x * 2, y * 2)]
        for k in range(4): a += rng.normal(0, .08); p.append((p[-1][0] + np.cos(a) * l / 4, p[-1][1] + np.sin(a) * l / 4))
        for ox in (0, -N * 2): d.line([(q[0] + ox, q[1]) for q in p], fill=int(rng.uniform(90, 255)), width=w)
    return np.asarray(im.resize((N, N), Image.LANCZOS), np.float32) / 255
F = '/usr/share/fonts/truetype/'
def text(size, items):      # size: of the whole picture; items: (words, x, y middle, font, height, gap)
    im = Image.new('L', (size * 2, size * 2)); d = ImageDraw.Draw(im)
    for s, x, y, font, h, gap in items:
        f = ImageFont.truetype(F + font, int(h * 2)); W = sum(f.getlength(c) + gap * 2 for c in s) - gap * 2; X = x * 2 - W / 2; b = f.getbbox('H')
        for c in s: d.text((X, y * 2 - (b[1] + b[3]) / 2), c, font=f, fill=255); X += f.getlength(c) + gap * 2
    return im
L = []
def put(c, rough, n, ao=1., metal=0.): b = lambda a: np.broadcast_to(np.asarray(a, np.float32), (N, N)); L.append((np.clip(np.dstack([srgb(np.clip(c, 0, 1)), b(rough)]), 0, 1), np.clip(np.dstack([n * .5 + .5, b(ao), b(metal)]), 0, 1)))
Y, X = np.mgrid[0:N, 0:N].astype(np.float32); X = (X + .5) / N; V = 1 - (Y + .5) / N
mixc = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]; C = lambda *v: np.array(v, np.float32)

# 0 pine boards, four of them half a metre long, sawn rough, gone grey where hands and weather got at them. 1 the same with the stencil on
wc = lin(pic('Wood048', 'Color')); wn = pic('Wood048', 'NormalGL'); old = lin(pic('PaintedWood009C', 'Color')); old = lum(old) / lum(old).mean(); q = N // 4; col = np.zeros((N, N, 3), np.float32); nn = np.zeros((N, N, 2), np.float32); hh = np.zeros((N, N), np.float32)
for i in range(4):
    y0 = [40, 330, 560, 760][i]; b = np.roll(wc[y0:y0 + q], int(rng.integers(N)), 1); g = lum(b); g = g / g.mean(); tone = [C(.46, .315, .175), C(.40, .285, .170), C(.49, .345, .20), C(.37, .255, .145)][i]
    col[i * q:i * q + q] = tone * (g ** .85)[..., None]; hh[i * q:i * q + q] = g
nn = np.concatenate([nor(wn[y0:y0 + q], .55) for y0 in (40, 330, 560, 760)]); saw = np.sin(X * 2 * np.pi * 96 + fbm(4, 3) * 9) * fbm(5, 3); v4 = (V * 4) % 1; edge = np.minimum(v4, 1 - v4) * 125      # mm in from the board's edge
grey = st(.42, .85, fbm(6, 5) * .6 + fbm(3, 4, fy=24) * .5) ; col = mixc(col, C(.30, .275, .235) * (.55 + .45 * hh)[..., None], .62 * grey); col *= (.80 + .30 * fbm(3, 4, fy=40) + .10 * old)[..., None]
stain = st(.66, .80, fbm(5, 6)); col = mixc(col, col * C(.45, .38, .32), .7 * stain); check = st(.80, .86, fbm(3, 5, fy=90)) * st(.45, .6, fbm(4, 3)); col *= (1 - .72 * check)[..., None]; col *= (.45 + .55 * st(0, 3.2, edge))[..., None]; col = mixc(col, col * 1.35 + .02, .45 * st(2.5, 5, edge) * st(9, 5, edge) * fbm(40, 3))
col *= C(.74, .72, .70); wood = col; wr = .80 + .12 * grey - .06 * hh; wb = nn + bumps(blur(hh * .5 + saw * .10 - check * .8 + fbm(256, 1) * .25, .7), 1.3) + np.dstack([np.zeros((N, N)), np.where(v4 < .5, -1, 1) * st(5, 0, edge) * .7]); wa = (1 - .6 * check) * (.45 + .55 * st(0, 4, edge)); put(wood, wr, wb, wa)
im = text(N, [('ATLANTIC PIER LINES', 512, 190, 'liberation/LiberationSans-Bold.ttf',  76, 4), ('PIER 41   NEW YORK', 512, 318, 'liberation/LiberationSans-Bold.ttf',  56, 6), ('FRAGILE', 632, 640, 'liberation/LiberationSans-Bold.ttf',  134, 6), ('NET 48 LBS     No. 1047', 640, 806, 'liberation/LiberationSans-Bold.ttf',  46, 2)]); d = ImageDraw.Draw(im)
for x in (110, 220): d.polygon([(x * 2 - 84, 1200), (x * 2, 1060), (x * 2 + 84, 1200), (x * 2 + 36, 1200), (x * 2 + 36, 1500), (x * 2 - 36, 1500), (x * 2 - 36, 1200)], fill=255)
d.rectangle([110, 1550, 560, 1580], fill=255); d.rectangle([90, 780, 1958, 792], fill=255)
for x in range(60, 2000, 118): d.rectangle([x, 200, x + 9, 1720], fill=0)      # the bridges that hold a stencil together
ink = blur(np.asarray(im.resize((N, N), Image.LANCZOS), np.float32) / 255, 1.1); ink = st(.32, .62, ink + (fbm(60, 4) - .5) * .35) * (.55 + .45 * st(.25, .6, fbm(9, 5))) * st(0, 3, edge) * (1 - .8 * check) * st(.35, .75, hh * .6 + fbm(120, 2) * .5)
put(mixc(wood, C(.030, .028, .030), .88 * ink), wr - .08 * ink, wb, wa)

# 2 a steel drum: 84 cm up, 90 cm round. Blue paint over grey primer, scraped on the hoops, rust where it was scraped long ago
H = .84; h = V * H; f1 = fbm(5, 6); f2 = fbm(24, 5); f3 = fbm(90, 3); hoop = np.maximum(np.exp(-((h - .285) / .011) ** 2), np.exp(-((h - .555) / .011) ** 2)); rim = np.maximum(st(.030, .004, h), st(H - .030, H - .004, h)); streak = fbm(110, 3, fy=3)
sc = np.maximum(scratches(150, 20, 170, 2, .35), scratches(26, 80, 420, 4, .25)); worn = np.clip(st(.60, .72, f2 * .55 + f3 * .25 + hoop * .36 + rim * .42 + .02) , 0, 1); bare = np.clip(worn + sc * st(.35, .6, f1) * .9, 0, 1); rust = np.clip(st(.52, .70, f2 * .5 + f1 * .45 + rim * .22 + hoop * .10) * st(.05, .5, blur(bare, 5) * 2.4) + .85 * st(.70, .80, f1 * .55 + f3 * .2 + f2 * .25), 0, 1)
drip = np.zeros((N, N), np.float32); r0 = rust * (hoop + rim > .25); acc = np.zeros(N, np.float32)
for y in range(-N, N): acc = np.maximum(acc * .9925, r0[y % N]); drip[y % N] = acc
drip = blur(drip * st(.42, .70, streak), .8); paint = C(.020, .105, .235) * (.82 + .30 * f1 + .10 * streak)[..., None]; dust = st(.35, .9, f1 * .6 + streak * .35) * .30 + .35 * st(.12, .0, h); paint = mixc(paint, C(.24, .225, .20), dust * .55); rc = C(.21, .078, .030) * (.35 + 1.1 * f3 + .4 * f2)[..., None]; c = mixc(paint, C(.40, .39, .375) * (.7 + .5 * f3)[..., None], bare); c = mixc(c, rc, np.clip(rust + drip * .55, 0, 1))
lab = Image.new('RGB', (N * 2, N * 2), (0, 0, 0)); m = Image.new('L', (N * 2, N * 2)); d = ImageDraw.Draw(lab); md = ImageDraw.Draw(m); x0, x1, y0, y1 = 620, 1420, 820, 1220; md.rounded_rectangle([x0, y0, x1, y1], 14, fill=255); d.rectangle([x0, y0, x1, y1], fill=(222, 216, 200)); d.rectangle([x0, y0, x1, y0 + 92], fill=(196, 58, 28)); ff = lambda n, s: ImageFont.truetype(F + 'liberation/' + n, s)
d.text((x0 + 26, y0 + 12), 'MERIDIAN LUBRICANTS', font=ff('LiberationSans-Bold.ttf', 60), fill=(240, 234, 220)); d.text((x0 + 26, y0 + 108), 'HYDRAULIC OIL  ISO 46', font=ff('LiberationSans-Bold.ttf', 52), fill=(34, 34, 36)); d.text((x0 + 26, y0 + 176), '55 US GAL  /  208 L', font=ff('LiberationSans-Regular.ttf', 42), fill=(50, 50, 52))
for k, s in enumerate(('KEEP CONTAINER CLOSED.  STORE UPRIGHT.', 'AVOID CONTACT WITH SKIN.  LOT 7731-B')): d.text((x0 + 26, y0 + 240 + k * 34), s, font=ff('LiberationSans-Regular.ttf', 27), fill=(60, 60, 62))
x = x0 + 26
while x < x1 - 330: w = int(rng.integers(3, 10)); d.rectangle([x, y0 + 318, x + w, y0 + 380], fill=(30, 30, 32)); x += w + int(rng.integers(3, 9))
dx, dy = x1 - 100, y0 + 270; d.polygon([(dx, dy - 72), (dx + 72, dy), (dx, dy + 72), (dx - 72, dy)], fill=(206, 62, 30)); d.polygon([(dx, dy - 40), (dx + 26, dy + 26), (dx - 26, dy + 26)], fill=(240, 234, 220))
lc = lin(np.asarray(lab.resize((N, N), Image.LANCZOS), np.float32) / 255); lm = np.asarray(m.resize((N, N), Image.LANCZOS), np.float32) / 255; tear = st(.70, .64, f2 * .5 + f3 * .2 + f1 * .25 + .16 * np.clip(1 - blur(lm, 14) * 1.05, 0, 1)); lm = lm * tear * (1 - .8 * sc); c = mixc(c, lc * (.62 + .30 * f1)[..., None] * C(1, .95, .84), lm * (1 - .35 * drip))
ht = -bare * .12 + rust * (.10 + .30 * f3) + lm * .10; dent = blur(fbm(7, 2), 10); metal = np.clip(bare - rust - lm, 0, 1) * .85; put(c, .36 + .10 * f2 + .22 * dust + .42 * rust + .14 * drip + .22 * lm - .02 * bare, bumps(blur(ht, .7), 1.8) + bumps(dent, 9), 1 - .25 * rust, metal)

# 3 zinc, dipped hot: crystals as big as a thumb, white bloom, drips of dirt. A trash can's side, ribs and all, 73 cm up
def spangle(n, sz): P = rng.random((n, 2)) * N; tr = np.concatenate([P + [a, b] for a in (-N, 0, N) for b in (-N, 0, N)]); from scipy.spatial import cKDTree; d, i = cKDTree(tr).query(np.stack([X.ravel() * N, Y.ravel()], -1), 2); return rng.random(n)[i[:, 0] % n].reshape(N, N), (d[:, 1] - d[:, 0]).reshape(N, N)
s1, e1 = spangle(1500, 0); s2, _ = spangle(9000, 0); mt = lum(lin(pic('Metal032', 'Color'))); mt /= mt.mean(); z1, z2, z3 = fbm(5, 6), fbm(26, 5), fbm(100, 3); zc = C(.52, .535, .54) * (.82 + .16 * s1 + .08 * s2 + .10 * (mt - 1))[..., None]; bloom = st(.55, .80, z1 * .5 + z2 * .5); zc = mixc(zc, C(.58, .585, .57), .45 * bloom)
grime = st(.40, .85, fbm(120, 3, fy=3) * .45 + z1 * .5) * (.35 + .65 * st(.55, 0, V)) + .5 * st(.10, 0, V); rs = st(.70, .80, z2 * .5 + z1 * .3 + .24 * st(.12, 0, V) + .06); sc3 = scratches(170, 15, 190, 2, .4); zc = mixc(zc, C(.115, .10, .08) * (.7 + .5 * z3)[..., None], .72 * grime); zc = mixc(zc, C(.19, .075, .032) * (.5 + z3)[..., None], .85 * rs); zc = mixc(zc, C(.68, .69, .70), .45 * sc3 * (1 - grime))
put(zc, .34 + .12 * s1 + .20 * bloom + .34 * grime + .35 * rs - .08 * sc3, bumps(blur(s1 * .10 + z3 * .10 * rs - sc3 * .10, .8), 1.4) + bumps(blur(fbm(9, 2), 8), 7), 1 - .2 * grime, np.clip(.86 - .35 * bloom - .95 * grime - rs, 0, 1))

# 4 a road cone: soft orange plastic, two white collars that throw light back, tyre marks. Below v = .22 the black foot of old rubber
pc = lin(pic('Plastic007', 'Color')); pn = pic('Plastic007', 'NormalGL'); o1, o2, o3 = fbm(6, 6), fbm(30, 5), fbm(110, 2); sc4 = np.maximum(scratches(260, 10, 120, 2, .9), scratches(30, 60, 300, 5, .6)); fade = st(.3, .9, o1); oc = pc * C(1.02, .92, 1.0) * (.86 + .24 * o2)[..., None]; oc = mixc(oc, C(.80, .235, .085), .40 * fade)
u = np.clip((V - .22) / .78, 0, 1); col1 = st(.455, .461, u) * st(.655, .649, u); col2 = st(.735, .741, u) * st(.855, .849, u); band = np.maximum(col1, col2); hx = X * N / 7.; hy = Y / 6.062; hex_ = np.minimum.reduce([np.abs(((hx + a * hy * .5) % 1) - .5) for a in (1, -1)] + [np.abs((hy % 1) - .5)]); cell = st(.02, .14, hex_); refl = C(.66, .665, .67) * (.80 + .20 * cell)[..., None]; oc = mixc(oc, refl * (.80 + .22 * o2)[..., None], band * st(.80, .70, o2 * .55 + o3 * .25 + sc4 * .3))
dirt = np.clip(st(.45, .95, o1 * .5 + fbm(70, 3, fy=3) * .5) * .7 + st(.30, .0, u) * .55 * (.4 + o2) + .25 * st(.5, .8, o2), 0, 1); oc = mixc(oc, C(.075, .062, .050), .62 * dirt); mark = st(.60, .72, fbm(3, 4, fy=7) * .7 + o2 * .3) * st(.3, .7, o3 + .15); oc = mixc(oc, C(.03, .028, .028), .55 * mark); oc = mixc(oc, oc * .5 + C(.40, .17, .10) * .9, .5 * sc4 * (1 - band))
rb = lin(pic('Rubber004', 'Color')); rl = lum(rb) / lum(rb).mean(); foot = V < .22; bc = C(.030, .030, .032) * (rl ** .7 * (.75 + .6 * o2))[..., None]; bc = mixc(bc, C(.13, .118, .10), .55 * st(.35, .8, o1 * .6 + o2 * .4)); c = np.where(foot[..., None], bc, oc)
put(c, np.where(foot, .86, .46 + .10 * o2 + .30 * dirt + .12 * sc4 - .10 * band), nor(pn, .5) + bumps(blur(o3 * .10 - sc4 * .22 + band * .15 + cell * band * .05, .7), 1.6) + bumps(blur(o2, 5), 3), np.where(foot, .95, 1), 0)

# 5 a tyre, a quarter of the way round (54 cm), and across it from bead to bead (.50 m): sidewall .0-.29, tread .29-.71, sidewall
t1, t2, t3 = fbm(6, 6), fbm(40, 5), fbm(180, 2); hgt = np.zeros((N, N), np.float32); a = (V - .5) * .50; tr = np.abs(a) < .105; k = X * 18; zz = a * 26; blk = lambda off, sl: st(.055, .085, np.abs(((k + off + sl * np.abs(zz)) % 1) - .5) * -1 + .5)      # cross cuts between the blocks
cut = np.where(np.abs(a) > .058, 1 - blk(0, .35), np.where(np.abs(a) > .020, 1 - blk(.4, -.6), 0)); sipe = st(.030, .012, np.abs(((k * 2 + .25 + .7 * np.abs(zz)) % 1) - .5)) * (np.abs(a) < .095); groove = np.maximum(st(.0052, .0040, np.abs(np.abs(a) - .020)), st(.0052, .0040, np.abs(np.abs(a) - .058))); hgt = np.where(tr, 1 - np.maximum(cut * .9, groove) - .45 * sipe * (1 - cut) * (1 - groove), 0)
wall = ~tr; w = (np.abs(a) - .105) / .145; ribs = np.where(wall & (w > .06) & (w < .20), .20 * st(.2, .5, np.abs(((X * 90) % 1) - .5) * 2), 0); ring = sum(np.exp(-((w - q) / .012) ** 2) for q in (.24, .74, .80, .93)) * .22; hgt = hgt + np.where(wall, ribs + ring, 0)
def around(items): im = text(N, items); return np.asarray(im.resize((N, N), Image.LANCZOS), np.float32) / 255
words = around([('LONGLINE', 260, 868, 'liberation/LiberationSans-BoldItalic.ttf', 74, 8), ('CITY GRIP  205/55 R16  91V', 752, 862, 'liberation/LiberationSans-Bold.ttf', 27, 2), ('TUBELESS  RADIAL', 752, 896, 'liberation/LiberationSans-Regular.ttf', 21, 3)]); words = words + words[::-1, ::-1]; hgt = hgt + words * .30
base = C(.026, .026, .027) * (.72 + .45 * rl * .6 + .30 * t2)[..., None]; dust = np.clip(st(.35, .85, t1 * .6 + t2 * .4) * .55 + np.where(tr, .30 * (.5 + t2) * st(.35, .95, hgt), .1), 0, 1); base = mixc(base, C(.085, .078, .069), .50 * dust); base = mixc(base, C(.030, .030, .031), .5 * words); low = blur(hgt, 3); ao = np.where(tr, .35 + .65 * st(.1, .95, hgt * .6 + low * .4), 1 - .15 * ribs * 4)
put(base * np.where(tr, .55 + .45 * st(0, .9, hgt), 1)[..., None], np.where(tr, .88, .70) + .12 * dust - .10 * words, bumps(blur(hgt, .8), 1.5) + bumps(blur(t3, .7), .5), ao, 0)

# 6 four round things seen from above, 512 dots each: the drum's lid (upper left), the can's lid (upper right), the drum's bottom (lower left), plain steel for nails, bungs and handles (lower right)
c6 = np.zeros((N, N, 3), np.float32); r6 = np.zeros((N, N), np.float32); m6 = np.zeros((N, N), np.float32); h6 = np.zeros((N, N), np.float32); a6 = np.ones((N, N), np.float32); hN = N // 2; sl = {'tl': (slice(0, hN), slice(0, hN)), 'tr': (slice(0, hN), slice(hN, N)), 'bl': (slice(hN, N), slice(0, hN)), 'br': (slice(hN, N), slice(hN, N))}; yy, xx = np.mgrid[0:hN, 0:hN]; px = (xx + .5) / hN * 2 - 1; py = 1 - (yy + .5) / hN * 2; R = np.hypot(px, py); sq = lambda a: a[:hN, :hN]
sc6 = np.maximum(scratches(300, 15, 220, 2, 1.5), 0); f1s, f2s, f3s, s6 = sq(fbm(4, 6)), sq(fbm(20, 5)), sq(fbm(90, 3)), sq(sc6)
pud = st(.45, .62, f1s * .7 + f2s * .3 + .05 * R); ru = np.clip(st(.55, .72, f2s * .5 + f1s * .45 + .10 * st(.80, .95, R)) + .5 * st(.5, .1, np.abs(pud - .5)), 0, 1); br = np.clip(st(.62, .74, f2s * .6 + f3s * .3 + .10 * st(.85, .97, R)) + s6 * .8, 0, 1)
cc = C(.020, .105, .235) * (.8 + .3 * f1s)[..., None]; cc = mixc(cc, C(.22, .205, .18), .22 + .40 * pud); cc = mixc(cc, C(.40, .39, .375), br * (1 - .5 * pud)); cc = mixc(cc, C(.21, .078, .030) * (.35 + 1.1 * f3s)[..., None], .9 * ru); c6[sl['tl']] = cc; r6[sl['tl']] = .42 + .25 * pud + .30 * ru; m6[sl['tl']] = np.clip(br - ru, 0, 1) * .8; h6[sl['tl']] = ru * .3 * f3s - .1 * br + .5 * np.exp(-((R - .70) / .02) ** 2); a6[sl['tl']] = 1 - .5 * st(.90, .97, R) * st(1.0, .97, R)
cc = C(.022, .024, .028) * (.7 + .6 * f2s)[..., None]; cc = mixc(cc, C(.21, .078, .030) * (.3 + 1.1 * f3s)[..., None], st(.35, .75, f1s * .5 + f2s * .5)); c6[sl['bl']] = cc; r6[sl['bl']] = .8; h6[sl['bl']] = .3 * f3s
g1, g2 = sq(s1), sq(z2); gr = st(.40, .80, sq(z1) * .6 + g2 * .4) * .7 + .35 * st(.30, .05, np.abs(R - .30)); cc = C(.52, .535, .54) * (.84 + .14 * g1)[..., None]; cc = mixc(cc, C(.115, .10, .08) * (.7 + .5 * f3s)[..., None], .6 * gr); cc = mixc(cc, C(.70, .71, .72), .5 * s6); c6[sl['tr']] = cc; r6[sl['tr']] = .36 + .12 * g1 + .32 * gr - .06 * s6; m6[sl['tr']] = np.clip(.88 - .9 * gr, 0, 1); h6[sl['tr']] = g1 * .08 - .1 * s6
cc = C(.42, .42, .415) * (.75 + .4 * f2s)[..., None]; cc = mixc(cc, C(.17, .075, .035) * (.5 + f3s)[..., None], .75 * st(.5, .8, f1s * .5 + f2s * .5)); c6[sl['br']] = cc; r6[sl['br']] = .42 + .3 * st(.5, .8, f1s * .5 + f2s * .5); m6[sl['br']] = .85 - .85 * st(.5, .8, f1s * .5 + f2s * .5); h6[sl['br']] = .1 * f3s
put(c6, r6, bumps(blur(h6, .7), 1.6), a6, m6)

# 7 a playground ball: red rubber with a fine diamond grip, two smooth belts, scuffed white by the asphalt
b1, b2, b3 = fbm(6, 6), fbm(36, 5), fbm(150, 3); wide = np.sin(np.pi * V); k = 88; du = (X * k + V * k * .5) % 1; dv = (X * k - V * k * .5) % 1; dia = st(.0, .34, np.minimum(np.minimum(du, 1 - du), np.minimum(dv, 1 - dv))) * st(.35, .6, wide); belt = np.maximum(st(.030, .026, np.abs(V - .5)), st(.016, .013, np.abs(np.abs(V - .5) - .30))); logo = np.asarray(text(N, [('RALLY', 512, 512, 'liberation/LiberationSans-BoldItalic.ttf', 56, 10)]).resize((N, N), Image.LANCZOS), np.float32) / 255; lp = st(.052, .048, np.maximum(np.abs(V - .5), np.abs(X - .5) * .28)); belt = np.maximum(belt * (1 - lp), 0); smooth_ = np.maximum(belt, lp)
hb = dia * (1 - smooth_) * .5 + belt * .6 + logo * .5 + lp * .1; sc7 = scratches(420, 8, 110, 2, 1.4); bcol = C(.40, .030, .022) * (.80 + .30 * b1 + .12 * dia)[..., None]; scuff = np.clip(st(.55, .80, b1 * .5 + b2 * .5) * (.35 + .65 * dia) * .75 + .55 * sc7, 0, 1); bcol = mixc(bcol, C(.52, .27, .23), .45 * scuff); dt = st(.55, .85, b1 * .4 + b2 * .4 + b3 * .2); bcol = mixc(bcol, C(.075, .055, .045), .50 * dt + .25 * (1 - dia) * (1 - smooth_)); bcol = mixc(bcol, C(.72, .69, .62) * (.8 + .2 * b2)[..., None], np.clip(logo * 1.1, 0, 1) * (1 - .6 * scuff))
put(bcol, .44 + .22 * scuff + .24 * dt, bumps(blur(hb, .8), 1.0) + bumps(blur(b3, .7), .3), .75 + .25 * np.maximum(dia, smooth_), 0)
if show:
    for i, (a, b) in enumerate(L): Image.fromarray((np.hstack([a[..., :3], b[..., :3]]) * 255).astype(np.uint8)).save(f'{show}/thing{i}.png')
def mips(a, colour):
    a = a[::-1].astype(np.float32); r = [a]; x = a.copy()
    if colour: x[..., :3] = lin(x[..., :3])
    else: x[..., :2] = x[..., :2] * 2 - 1
    while x.shape[0] > 4:
        x = (x[::2, ::2] + x[1::2, ::2] + x[::2, 1::2] + x[1::2, 1::2]) / 4; y = x.copy()
        if colour: y[..., :3] = srgb(y[..., :3])
        else: y[..., :2] = y[..., :2] * .5 + .5
        r.append(y)
    return r
B = 6; all_ = [[mips(l[k], k == 0) for l in L] for k in (0, 1)]; lv = len(all_[0][0])
def squeeze(a): a = np.clip(a, 0, 1); n = a.shape[0]; ctx = ac.ASTCContext(ac.ASTCConfig(ac.ASTCProfile.LDR, B, B, 1, 60), 1); return ctx.compress(ac.ASTCImage(ac.ASTCType.U8, n, n, 1, (a * 255 + .5).astype(np.uint8).copy(order='C').tobytes()), ac.ASTCSwizzle.from_str('RGBA'))
with ThreadPoolExecutor(4) as pool: done = [[list(pool.map(squeeze, [l[m] for l in w])) for m in range(lv)] for w in all_]
with open(out, 'wb') as f:
    f.write(b'WALL' + struct.pack('<iii', N, len(L), lv))
    for w in done: f.write(struct.pack('<i', B)); [f.write(l) for m in w for l in m]
    print(f.tell() / 1e6, 'MB')
