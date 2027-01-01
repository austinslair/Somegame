#!/usr/bin/env python3
"""Paints what the castle in the park and the subway under it are made of (src/folly.inc, src/subway.inc) and packs it for the headset: model/park.bin.

usage: stone.py <model/park.bin> [folder for previews]
needs numpy, scipy, pillow and astc-encoder-py. Nothing is photographed: every stone, tile and leaf is worked out here. The file is laid out as walls.py's.
Two pictures a surface: colour + roughness; bumps (two), how open it is, and a mask (ivy: where the leaves are; else how much of it is painted in the colour of the thing). The top of a picture is v = 1.
"""
import sys, os, struct
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
from concurrent.futures import ThreadPoolExecutor
out = sys.argv[1]; show = sys.argv[2] if len(sys.argv) > 2 else None; N = 1024; rng = np.random.default_rng(41)
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-9, None) ** (1 / 2.4) - .055)
blur = lambda a, s: nd.gaussian_filter(a.astype(np.float32), s, mode='wrap'); st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); C = lambda *c: np.array(c, np.float32); mixc = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]; mul = lambda c, m: c * m[..., None]
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) / N
def fbm(f, o=5, k=.5, fy=None):
    r = np.zeros((N, N), np.float32); A = 1.; fy = fy or f
    for i in range(o):
        if max(f, fy) > N // 2: break
        g = np.pad(rng.random((fy, f), np.float32), 3, 'wrap'); r += A * nd.map_coordinates(g, [yy * fy + 3, xx * f + 3], order=1 if max(f, fy) > 200 else 3, mode='nearest'); A *= k; f *= 2; fy *= 2
    r -= r.min(); return r / r.max()
def bumps(h, k): gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; z = 1 / np.sqrt(gx * gx + gy * gy + 1); return np.stack([gx * z, gy * z], -1)
def hollow(h, k=1.): return np.clip(1 - k * np.clip(blur(h, 9) - h, 0, 1) - .6 * k * np.clip(blur(h, 28) - h, 0, 1), .15, 1)      # low spots get less of the sky
L = []
def put(name, c, rough, n, ao=1., mask=0.): b = lambda a: np.broadcast_to(np.asarray(a, np.float32), (N, N)); L.append((np.clip(np.dstack([srgb(np.clip(c, 0, 1)), b(rough)]), 0, 1), np.clip(np.dstack([n * .5 + .5, b(ao), b(mask)]), 0, 1), name))
def stones(rows, many, wob, p=5., tall=.5):      # laid by hand: rows of uneven height, stones of uneven length, joints that wander. Which one, how far to its edge, where in it
    wx = xx + wob * (fbm(7, 4) - .5) + wob * .35 * (fbm(34, 3) - .5); wy = yy + wob * (fbm(7, 4) - .5) + wob * .35 * (fbm(34, 3) - .5); S = []
    h = rng.uniform(.6, 1.45, rows); h /= h.sum(); y = 0
    for r in range(rows):
        w = rng.uniform(.45, 1.7, max(2, int(round(many * (.0 + 1) * rng.uniform(.75, 1.2))))); w /= w.sum(); x = rng.random()
        for k in w: S.append((x + k / 2, y + h[r] / 2 + rng.uniform(-.18, .18) * h[r], k / 2, h[r] / 2 * (rng.uniform(.95, 1.25) if rng.random() < .8 else 1.55))); x += k
        y += h[r]
    a = np.full((N, N), 9e9, np.float32); b = a.copy(); who = np.zeros((N, N), np.int32); U = np.zeros((N, N), np.float32); V = U.copy()
    for i, (cx, cy, rx, ry) in enumerate(S):
        dx = (wx - cx + .5) % 1 - .5; dy = (wy - cy + .5) % 1 - .5; d = ((np.abs(dx) / rx) ** p + (np.abs(dy) / ry) ** p) ** (1 / p); d = 1 + (d - 1) * min(rx, ry) * 24; m = d < a; b = np.where(m, a, np.minimum(b, d)); a = np.where(m, d, a); who = np.where(m, i, who); U = np.where(m, dx / rx, U); V = np.where(m, dy / ry, V)
    return who, b - a, U, V, len(S)
pick = lambda who, n, lo, hi: rng.uniform(lo, hi, n).astype(np.float32)[who]
# 0 the wall: rubble of grey schist in lime mortar, 2.4 m
who, e, U, V, n = stones(9, 5.2, .030); e = e + .10 * (fbm(60, 3) - .5); joint = st(.17, .05, e); fol = fbm(5, 6, .62, 46); g = fbm(90, 3); big = fbm(4, 6); chip = np.abs(fbm(22, 5, .55) - .5) * 2
tilt = pick(who, n, -1, 1) * U * .10 + pick(who, n, -1, 1) * V * .10; h = st(.0, .75, e) * .55 + .45 * st(0, 2.2, e) * .5 + pick(who, n, -.12, .16) + tilt + .20 * (fol - .5) + .16 * st(.16, .0, chip) * -1 + .05 * g; h = h * (1 - joint) + joint * (-.10 + .10 * g + .06 * big)
t = pick(who, n, 0, 1); k = pick(who, n, .62, 1.38); c = mixc(C(.150, .147, .142), C(.215, .185, .145), t); c = mixc(c, C(.105, .108, .115), pick(who, n, -.7, 1).clip(0, 1) * .8); c = mul(c, k * (.55 + .62 * fol + .28 * g)); rust = st(.55, .80, fbm(6, 6)) * (pick(who, n, 0, 1) > .52); c = mixc(c, C(.200, .105, .048), rust * .50); mica = st(.80, .92, fbm(150, 2)) * .5; c = c + (mica * .10)[..., None]
c = mixc(c, mul(C(.250, .222, .180)[None, None], .55 + .55 * g + .30 * big), joint); lich = st(.60, .70, fbm(9, 7, .6)) * (1 - joint * .4); c = mixc(c, C(.235, .245, .190), lich * .30); lich2 = st(.71, .76, fbm(17, 6, .62)); c = mixc(c, C(.30, .22, .07), lich2 * .16); ao = hollow(h, 1.5); c = mul(c, (.62 + .38 * ao) * (.80 + .40 * big)); put('rubble', c, .86 - .10 * mica, bumps(blur(h, .7), 5.5), ao)
# 1 dressed granite, tooled by hand: 1.2 m
g1, g2, g3, big = fbm(190, 2), fbm(120, 3), fbm(330, 1), fbm(3, 7); tool = st(.35, .65, fbm(70, 3, .5, 12)); c = mul(C(.275, .258, .228)[None, None], .70 + .42 * g2 + .16 * big); c = mixc(c, C(.080, .078, .075), st(.62, .74, g1) * .60); c = mixc(c, C(.40, .36, .31), st(.66, .78, g3) * .40); c = mixc(c, C(.150, .135, .100), st(.50, .85, fbm(5, 7)) * .50); pit = st(.70, .80, fbm(46, 4)); h = .22 * tool + .20 * g2 - .35 * pit + .3 * big; put('granite', mul(c, 1 - .4 * pit), .80 - .12 * g1, bumps(blur(h, .8), 4.), 1 - .45 * pit)
# 2 flagstones, worn smooth in the middle: 3.2 m
who, e, U, V, n = stones(5, 3.6, .012, 9.); joint = st(.26, .10, e); fol = fbm(6, 7, .6); g = fbm(110, 3); big = fbm(3, 6); h = st(.05, .8, e) * .35 + pick(who, n, -.06, .06) + .16 * (fol - .5) + .05 * g + pick(who, n, -1, 1) * U * .03; h = h * (1 - joint) + joint * (-.10 + .1 * g)
c = mul(mixc(C(.200, .190, .172), C(.158, .165, .176), pick(who, n, 0, 1)), pick(who, n, .72, 1.25) * (.66 + .46 * fol + .18 * g)); c = mixc(c, mul(C(.085, .078, .055)[None, None], .6 + .8 * g), joint); c = mixc(c, C(.050, .072, .020), joint * st(.42, .62, fbm(8, 6)) * .85); c = mixc(c, C(.085, .080, .070), st(.55, .8, fbm(5, 7)) * .45); put('flags', c, .74 - .14 * st(.5, 2, e) + .1 * g, bumps(blur(h, .8), 4.5), hollow(h, 1.3))
# 3 slates on the roof, nailed in rows: 1.6 m, 8 rows
r = 8; q = 9; v = yy * r; row = np.floor(v).astype(int); f = v - row; u = xx * q + (row % 2) * .5; col = np.floor(u).astype(int) % q; fu = u - np.floor(u); d = rng.random((r, q)).astype(np.float32); sl = d[row % r, col]; low = f + .05 * (fbm(60, 3) - .5) + .05 * (sl - .5); gap = np.minimum(fu, 1 - fu) * 1 / q; side = st(.0035, .0010, gap); edge = st(.985, 1.0, low) + st(.015, 0., low); h = f * .55 + .12 * sl + .10 * (fbm(24, 5, .6) - .5) - .5 * side - .3 * edge
c = mul(mixc(C(.066, .072, .084), C(.092, .083, .088), sl), .62 + .55 * d[(row * 3 + 1) % r, col] + .30 * (fbm(20, 6) - .5)); c = mixc(c, C(.085, .100, .060), st(.60, .78, fbm(7, 7, .6)) * .5); c = mul(c, (1 - .75 * side) * (1 - .55 * np.clip(edge, 0, 1)) * (.72 + .28 * st(0, .35, f))); put('slates', c, .52 + .2 * fbm(40, 3), bumps(blur(h, .7), 4.5), (1 - .6 * side) * (.60 + .40 * st(0, .3, f)))
# 4 oak planks, old, unpainted: 1 m, 6 planks, the grain up and down
q = 6; col = np.floor(xx * q).astype(int); fu = xx * q - col; d = rng.random(q).astype(np.float32)[col]; gr = nd.map_coordinates(fbm(46, 4, .6, 2), [(yy + d) % 1 * (N - 1), xx * (N - 1)], order=1); fine = fbm(170, 2, .5, 5); gap = st(.035, .008, np.minimum(fu, 1 - fu)); crack = st(.80, .90, fbm(70, 3, .5, 3)); c = mul(mixc(C(.105, .060, .030), C(.175, .108, .056), np.clip(gr * .8 + .3 * fine, 0, 1)), .70 + .55 * d); c = mixc(c, C(.150, .140, .125), st(.45, .8, fbm(5, 6)) * .40); c = mul(c, (1 - .85 * gap) * (1 - .6 * crack)); h = .35 * gr + .15 * fine - .9 * gap - .4 * crack; put('oak', c, .62 + .2 * fine, bumps(blur(h, .7), 3.2), (1 - .7 * gap) * (1 - .4 * crack))
# 5 ivy: leaves with five points, laid over each other from the wall outwards; the mask says where there are any
S = 2; im = np.zeros((N, N, 3), np.float32); hh = np.zeros((N, N), np.float32); mask = np.zeros((N, N), np.float32); nn = np.zeros((N, N, 2), np.float32)
def leaf(cx, cy, r, a, bright, tone, z):
    m = int(r * 1.35) + 2; Y, X = np.mgrid[-m:m + 1, -m:m + 1].astype(np.float32); x = (X * np.cos(a) + Y * np.sin(a)) / r; y = (-X * np.sin(a) + Y * np.cos(a)) / r; y = y + .05; R = np.hypot(x, y) + 1e-5; w = np.arctan2(x, y); edge = np.zeros_like(R)
    for c0, l, k in ((0, 1.0, 2.6), (1.08, .80, 2.7), (-1.08, .80, 2.7), (2.12, .52, 2.6), (-2.12, .52, 2.6)): dw = np.abs((w - c0 + np.pi) % (2 * np.pi) - np.pi); edge = np.maximum(edge, l * (np.clip(1 - dw / .95, 0, 1) ** .72 * .72 + .28 * (dw < 1.0)))
    ins = np.clip((edge - R) * r * .9, 0, 1); vein = np.zeros_like(R)
    for c0 in (0, 1.08, -1.08, 2.12, -2.12): dw = (w - c0 + np.pi) % (2 * np.pi) - np.pi; vein = np.maximum(vein, st(.030, .010, np.abs(np.sin(dw)) * R) * (np.abs(dw) < 1.2) * (R < .85))
    fold = 1 - .30 * np.abs(np.sin(w * 2.9)) * np.clip(R, 0, 1); col = tone * (bright * (.70 + .35 * fold))[..., None] if np.ndim(bright) else tone * (bright * (.62 + .45 * fold))[..., None]; col = mixc(col, C(.24, .30, .13), vein * .55); col = col * (1 - .25 * st(.75, 1., R / np.maximum(edge, .05)))[..., None]; X0 = (int(cx) + np.arange(-m, m + 1)) % N; Y0 = (int(cy) + np.arange(-m, m + 1)) % N; I = np.ix_(Y0, X0)
    sh = np.clip((edge * 1.12 - np.hypot(x, y - .10)) * 5, 0, 1) * .45; im[I] *= (1 - sh)[..., None]; im[I] = im[I] * (1 - ins)[..., None] + col * ins[..., None]; hh[I] = hh[I] * (1 - ins) + (z + .35 * (1 - R) - .12 * vein) * ins; mask[I] = np.maximum(mask[I], ins); tx, ty = rng.normal(0, .26, 2); nn[I] = nn[I] * (1 - ins)[..., None] + np.array([tx, ty]) * ins[..., None]
for z, m, r0, r1 in ((.0, 260, 40, 58), (.33, 170, 40, 62), (.66, 105, 34, 60)):
    for k in range(m):
        tone = [C(.040, .088, .022), C(.055, .110, .026), C(.034, .070, .024), C(.085, .125, .034)][rng.integers(4)]; leaf(rng.random() * N, rng.random() * N, rng.uniform(r0, r1), np.pi + rng.normal(0, .55), (.42 + .30 * z / .66 + .30 * rng.random()) * 1.15, tone, z)
put('ivy', im, .42 + .15 * fbm(40, 3), np.clip(bumps(blur(hh, 1.0), 2.4) + nn, -.8, .8), np.clip(.45 + .7 * hh, 0, 1), mask)
# 6 white tiles, glazed by hand a hundred years ago: 1.2192 m, 8 by 16, half over half
r = 16; q = 8; v = yy * r; row = np.floor(v).astype(int); f = v - row; u = xx * q + (row % 2) * .5; col = np.floor(u).astype(int) % q; fu = u - np.floor(u); d1, d2, d3 = (rng.random((r, q)).astype(np.float32)[row % r, col] for _ in range(3)); ed = np.minimum(np.minimum(fu, 1 - fu) / q, np.minimum(f, 1 - f) / r) * 1219; joint = st(1.7, .9, ed); bev = st(.9, 5.5, ed); wav = fbm(20, 4); crz = fbm(90, 3); crz = st(.035, .008, np.abs(crz - .5)) * st(.45, .6, d3); chip = st(.985, .992, d2) * st(.66, .70, fbm(30, 5)) * 0
c = mul(mixc(C(.72, .70, .62), C(.64, .63, .58), d1), .90 + .14 * d2); c = mixc(c, C(.40, .35, .24), crz * .20); c = mixc(c, C(.36, .29, .19), st(.55, .95, fbm(4, 7)) * .30); c = mixc(c, C(.33, .27, .20), chip); c = mixc(c, mul(C(.205, .185, .150)[None, None], .7 + .5 * fbm(60, 3)), joint); h = .55 * bev + .05 * wav - .4 * chip; no = bumps(blur(h, .9), 3.2) * (1 - joint[..., None] * .6) + np.stack([(d1 - .5) * .035, (d2 - .5) * .035], -1); put('tiles', c, np.clip(.13 + .10 * wav + .6 * joint + .5 * chip + .15 * crz, 0, 1), no, 1 - .45 * joint)
# 7 the platform: old cement, polished by feet, black spots of gum: 3 m
big, mid, g, gg = fbm(3, 7), fbm(12, 6), fbm(200, 2), fbm(60, 4); c = mul(C(.215, .205, .188)[None, None], .62 + .42 * big + .26 * mid + .18 * g); crack = st(.008, .003, np.abs(fbm(4, 7, .55) - .5)) * st(.76, .84, fbm(3, 4)); gum = np.zeros((N, N), np.float32)
for k in range(95):
    x, y, rr = rng.random(), rng.random(), rng.uniform(.0028, .0060); d = np.hypot((xx - x + .5) % 1 - .5, ((yy - y + .5) % 1 - .5) * rng.uniform(.8, 1.2)); gum = np.maximum(gum, st(rr, rr * .75, d + .0016 * (gg - .5)) * rng.uniform(.3, .9) * (k % 2))
c = mul(c, (1 - .35 * crack) * (1 - .55 * gum)); c = mixc(c, C(.075, .068, .056), st(.62, .85, fbm(5, 7)) * .45); put('platform', c, np.clip(.62 - .22 * big + .2 * g, .2, 1), bumps(blur(.15 * mid + .10 * g - .25 * crack + .12 * gum, .9), 2.4), 1 - .4 * crack)
# 8 the yellow edge you feel through your shoes: .6 m, 10 by 10 studs
u = xx * 10 - np.floor(xx * 10) - .5; v = yy * 10 - np.floor(yy * 10) - .5; d = np.hypot(u, v); dome = st(.24, .13, d); wear = fbm(9, 6); c = mul(C(.62, .36, .030)[None, None], .70 + .34 * wear); c = mixc(c, C(.13, .11, .08), np.clip(st(.45, .8, fbm(7, 7)) * .65 * (1 - .5 * dome) + st(.30, .20, np.abs(d - .25)) * .18, 0, 1)); seam = st(.010, .004, np.minimum(np.minimum(xx, 1 - xx), np.minimum(yy, 1 - yy))); put('studs', mul(c, 1 - .7 * seam), .55 + .2 * wear, bumps(blur(dome + .05 * wear - seam * .5, 1.2), 5.), (1 - .30 * st(.32, .24, d) * (1 - dome)) * (1 - .5 * seam))
# 9 steel under many coats of paint, 1 m: takes the colour of the thing where the mask is
o1, o2 = fbm(26, 5), fbm(5, 7); flake = st(.90, .91, fbm(23, 6, .6)); c = np.broadcast_to(mul(C(.92, .92, .92)[None, None], .80 + .22 * o2), (N, N, 3)); c = mixc(c, mul(C(.10, .09, .075)[None, None], .5 + .9 * o1), flake); put('steel', c, .30 + .22 * o1 + .45 * flake, bumps(blur(.35 * o1 - .5 * flake + .2 * o2, 1.2), 2.2), 1 - .3 * flake, 1 - flake)
# 10 the bed of the track: stone broken small, black with brake dust: 1.6 m
pts = 900; P = rng.random((pts, 2)); from scipy.spatial import cKDTree; tree = cKDTree(np.concatenate([P + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)])); d, w = tree.query(np.stack([yy.ravel(), xx.ravel()], 1), k=2, workers=-1); w = (w[:, 0] % pts).reshape(N, N); e = (d[:, 1] - d[:, 0]).reshape(N, N) * 34; tn = rng.normal(0, .45, (pts, 2)).astype(np.float32); k = rng.uniform(.45, 1.5, pts).astype(np.float32)[w]; c = mul(C(.066, .060, .053)[None, None], k * (.6 + .6 * fbm(60, 4))); c = mixc(c, C(.085, .042, .020), st(.55, .8, fbm(5, 6)) * .45); s = st(0, .5, e); put('bed', mul(c, .25 + .75 * s), .85, np.clip(tn[w] * .8 * s[..., None] + bumps(blur(s, 1.2), 2.5), -.85, .85), .25 + .75 * s)
# 11 walls of the tunnel: cement cast between boards, water and soot down it: 3 m
b = yy * 12; row = np.floor(b).astype(int); f = b - row; d = rng.random(12).astype(np.float32)[row % 12]; line = st(.05, .01, np.minimum(f, 1 - f)); wood = fbm(3, 5, .6, 90); run = fbm(60, 4, .6, 2); big = fbm(3, 7); c = mul(C(.150, .143, .130)[None, None], .55 + .25 * d + .25 * wood + .45 * big); c = mixc(c, C(.030, .028, .026), st(.45, .85, run) * .75); c = mixc(c, C(.33, .31, .27), st(.70, .82, fbm(40, 4, .6, 2)) * .45); c = mixc(c, C(.14, .065, .028), st(.74, .84, fbm(34, 4, .6, 1)) * .5); put('cast', mul(c, 1 - .5 * line), .80 - .30 * st(.6, .85, run), bumps(blur(.25 * wood + .3 * d - .5 * line + .2 * big, 1.), 3.), 1 - .4 * line)
# 12 plaster on the ceiling, painted cream over and over, brown where it leaked: 3 m
big, mid = fbm(3, 7), fbm(14, 6); lk = fbm(4, 7, .58); c = mul(C(.60, .565, .47)[None, None], .80 + .20 * big + .08 * mid); ring = st(.030, .0, np.abs(lk - .66)); c = mixc(c, C(.33, .225, .11), np.clip(st(.70, .78, lk) * .25 + ring * .20, 0, 1)); fl = st(.93, .94, fbm(13, 7, .6)); c = mixc(c, mul(C(.24, .22, .19)[None, None], .7 + .5 * mid), fl); put('plaster', c, .70, bumps(blur(.25 * mid - .5 * fl, 1.1), 2.6), 1 - .25 * fl)
# 13 signs: mosaic tablets, enamel, a map. Top down in shares of the picture: two tablets, two small ones, then the map, the posters
P_ = Image.new('RGB', (N * 2, N * 2), (120, 114, 100)); D = ImageDraw.Draw(P_); FB = next(p for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf') if os.path.exists(p)); SF = next((p for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf') if os.path.exists(p)), FB)
def text(x, y, s, size, f, font=FB, w=None):
    F = ImageFont.truetype(font, size)
    while w and D.textlength(s, font=F) > w: size -= 2; F = ImageFont.truetype(font, size)
    D.text((x, y), s, font=F, fill=f, anchor='mm')
def tablet(y0, y1, s, a, b, gold):
    D.rectangle([0, y0, 2048, y1], fill=b); D.rectangle([18, y0 + 18, 2030, y1 - 18], fill=gold); D.rectangle([36, y0 + 36, 2012, y1 - 36], fill=b); D.rectangle([64, y0 + 64, 1984, y1 - 64], fill=gold); D.rectangle([74, y0 + 74, 1974, y1 - 74], fill=a); text(1024, (y0 + y1) / 2 + 4, s, 250, (236, 228, 204), SF, 1700)
    for x in range(36, 2012, 56): D.polygon([(x + 14, y0 + 50), (x + 28, y0 + 38), (x + 42, y0 + 50), (x + 28, y0 + 62)], fill=(150, 40, 28)); D.polygon([(x + 14, y1 - 50), (x + 28, y1 - 38), (x + 42, y1 - 50), (x + 28, y1 - 62)], fill=(150, 40, 28))
tablet(0, 410, 'CASTLE HILL', (22, 62, 48), (16, 40, 34), (178, 134, 52)); tablet(410, 820, 'GREAT MEADOW', (24, 46, 84), (18, 30, 58), (178, 134, 52))
D.rectangle([0, 820, 2048, 1024], fill=(18, 18, 20)); D.rectangle([0, 836, 2048, 842], fill=(235, 235, 230)); text(330, 932, 'EXIT', 120, (240, 240, 236)); D.polygon([(560, 940), (610, 880), (660, 940), (628, 940), (628, 985), (592, 985), (592, 940)], fill=(240, 240, 236)); text(1360, 932, 'PARK LINE  \u2013  ALL TRAINS', 96, (240, 240, 236), FB, 1200)
D.rectangle([0, 1024, 1024, 2048], fill=(224, 222, 210)); D.rectangle([0, 1024, 1024, 1120], fill=(28, 58, 92)); text(512, 1074, 'THE LINES', 64, (240, 240, 236)); D.polygon([(150, 1160), (420, 1140), (560, 1320), (500, 1700), (330, 2010), (170, 1960), (110, 1600)], fill=(238, 234, 218), outline=(150, 176, 196)); D.rectangle([560, 1130, 1010, 2040], fill=(176, 203, 220)); D.polygon([(640, 1150), (1000, 1140), (1000, 2030), (720, 2030), (600, 1700)], fill=(238, 234, 218)); D.rectangle([215, 1270, 330, 1560], fill=(170, 200, 140))
for c1, pts_ in (((200, 50, 40), [(180, 1180), (190, 1500), (260, 1900)]), ((240, 130, 30), [(400, 1170), (400, 1450), (330, 1700), (720, 1760), (960, 1900)]), ((30, 120, 70), [(340, 1180), (345, 1600), (300, 1960)]), ((40, 80, 160), [(120, 1640), (440, 1560), (700, 1500), (980, 1420)]), ((110, 110, 116), [(272, 1300), (272, 1530)])): D.line(pts_, fill=c1, width=14, joint='curve'); [D.ellipse([x - 13, y - 13, x + 13, y + 13], fill=(250, 250, 246), outline=(20, 20, 20), width=4) for x, y in pts_]
for i, (bg, fg, a1, b1) in enumerate((((168, 44, 30), (244, 232, 206), 'JAZZ', 'IN THE BANDSHELL'), ((26, 64, 74), (238, 206, 120), 'ROW', 'BOATS ON THE LAKE'))): x0 = 1024 + i * 512; D.rectangle([x0, 1024, x0 + 512, 1800], fill=bg); [D.pieslice([x0 + 70, 1250, x0 + 442, 1622], 180 + q * 12, 186 + q * 12, fill=fg) for q in range(15)] if i == 0 else [D.polygon([(x0 + 60 + q * 14, 1470 + q * 34), (x0 + 452 - q * 14, 1470 + q * 34), (x0 + 430 - q * 14, 1492 + q * 34), (x0 + 82 + q * 14, 1492 + q * 34)], fill=fg) for q in range(4)] + [D.polygon([(x0 + 262, 1220), (x0 + 262, 1440), (x0 + 400, 1440)], fill=fg)]; text(x0 + 256, 1125, a1, 150, fg, SF, 440); text(x0 + 256, 1690, b1, 48, fg, FB, 450)
D.rectangle([1024, 1800, 2048, 2048], fill=(24, 74, 52)); text(1536, 1924, 'TICKETS', 130, (238, 230, 204), SF)
a = lin(np.asarray(P_.resize((N, N), Image.LANCZOS), np.float32) / 255); mos = np.zeros((N, N), np.float32); m = 5.12; cy = np.floor(yy * N / m).astype(int); cx = np.floor(xx * N / m).astype(int); part = yy < .4004; ay = np.clip(((cy + .5) * m).astype(int), 0, N - 1); ax = np.clip(((cx + .5) * m).astype(int), 0, N - 1); aa = nd.uniform_filter(a, (5, 5, 1))[ay, ax]; dd = rng.random((400, 400)).astype(np.float32)[cy, cx]; a = np.where(part[..., None], aa * (.72 + .5 * dd)[..., None], a * (.90 + .12 * fbm(6, 6))[..., None]); fx = xx * N / m - cx; fy = yy * N / m - cy; jj = st(.16, .07, np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy))) * part; a = mixc(a, C(.14, .125, .10), jj * .8); d4 = rng.random((400, 400)).astype(np.float32)[cy, cx]; put('signs', a, np.where(part, .22 + .5 * jj, .35), np.stack([(dd - .5) * .16, (d4 - .5) * .16], -1) * part[..., None] + bumps(blur(-jj, .6), .5), 1 - .3 * jj)
if show:
    os.makedirs(show, exist_ok=True); S_ = norm = C(-.45, .55, .70); S_ = S_ / np.linalg.norm(S_); W = Image.new('RGB', (512 * 5, 512 * 3))
    for i, (a, b, name) in enumerate(L):
        q = b[..., :2] * 2 - 1; z = np.sqrt(np.clip(1 - (q ** 2).sum(-1), .05, 1)); l = np.clip(q[..., 0] * S_[0] + q[..., 1] * S_[1] + z * S_[2], 0, 1); im_ = lin(a[..., :3]) * (l * 2.2 + .7 * b[..., 2])[..., None]; im_ = srgb(np.clip(im_, 0, 1)); im_ = im_ * b[..., 3:4] + .5 * (1 - b[..., 3:4]) if name == 'ivy' else im_; W.paste(Image.fromarray((im_ * 255).astype(np.uint8)).resize((506, 506)), (i % 5 * 512, i // 5 * 512))
    W.save(f'{show}/park.jpg', quality=88)
    if out == '-': sys.exit()
import astc_encoder as ac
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
