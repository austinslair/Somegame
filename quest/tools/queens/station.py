#!/usr/bin/env python3
"""Paints two more surfaces for src/street.cpp and puts them behind the ones queens.py made: 14, steel painted many times over; 15, parts of the station and of the bins.

usage: station.py <model/queens.bin> [folder for previews]      (run it after queens.py; run again, it puts new ones in place of its own)
needs numpy, scipy, pillow and astc-encoder-py. No photographs: all of it is worked out here. Every name and advertisement is made up.
"""
import sys, struct
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
import astc_encoder as ac
from concurrent.futures import ThreadPoolExecutor
path = sys.argv[1]; show = sys.argv[2] if len(sys.argv) > 2 else None; N = 1024; FIRST = 14; rng = np.random.default_rng(5)
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
blur = lambda a, s: nd.gaussian_filter(a.astype(np.float32), s, mode='wrap'); st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(sx, sy=None): a = nd.gaussian_filter(rng.standard_normal((N, N)).astype(np.float32), (sy or sx, sx), mode='wrap'); return a / a.std()      # soft, its edges meet
def bumps(h, k): gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; z = 1 / np.sqrt(gx * gx + gy * gy + 1); return np.stack([gx * z, gy * z], -1)
C = lambda *v: np.array(v, np.float32); mixc = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]; L = []
def put(c, rough, n, ao, bare): b = lambda a: np.broadcast_to(np.asarray(a, np.float32), (N, N)); L.append((np.clip(np.dstack([srgb(np.clip(c, 0, 1)), b(rough)]), 0, 1), np.clip(np.dstack([n * .5 + .5, b(ao), b(bare)]), 0, 1)))

# 14 steel, two metres of it: coat on coat, chalky where the sun gets at it, rain has drawn dirt and rust down it
big, mid, fine, run = noise(90), noise(22), noise(2.2), noise(3.2, 120); chips = st(2.45, 2.75, noise(7) + .35 * noise(2.5)); tail = np.zeros((N, N), np.float32)
for k in range(1, 170, 3): tail = np.maximum(tail, np.roll(chips, k, 0) * (1 - k / 170))
tail = np.clip(blur(tail, 1.6) * (.6 + .4 * np.clip(run, -1, 1)), 0, 1); coat = .70 * (1 + .055 * big + .040 * mid + .018 * fine - .055 * np.clip(run, 0, 2)); c = np.repeat(coat[..., None], 3, 2) * C(1.0, 1.0, .97)
rust = mixc(np.broadcast_to(C(.20, .075, .030), (N, N, 3)), C(.36, .17, .075), np.clip(.5 + .3 * fine, 0, 1)); c = mixc(c, rust * 1.1, .55 * tail); c = mixc(c, rust, chips); edge = np.clip(blur(chips, 2) * 2, 0, 1) * (1 - chips)
put(c * (1 + .12 * edge)[..., None], .62 + .06 * mid * .5 + .28 * np.maximum(chips, .5 * tail), bumps(-chips * 1.2 + .10 * fine + .35 * mid + .05 * noise(1.2), 1.0), 1 - .3 * chips, np.clip(chips + .6 * tail, 0, 1))

# 15 four things. Upper left: a bin's front; upper right: signs and posters; lower left: wired glass; lower right: the knobs along a platform's edge
H = 512; col = np.full((N, N, 3), .72, np.float32); rough = np.full((N, N), .55, np.float32); hgt = np.zeros((N, N), np.float32); bare = np.zeros((N, N), np.float32); ao = np.ones((N, N), np.float32)
F = '/usr/share/fonts/truetype/'; font = lambda n, h: ImageFont.truetype(F + n, int(h)); SANSB, SANS, SERIFB = 'liberation/LiberationSans-Bold.ttf', 'liberation/LiberationSans-Regular.ttf', 'liberation/LiberationSerif-Bold.ttf'
def mask(draw, w=H, h=H): m = Image.new('L', (w, h)); draw(ImageDraw.Draw(m)); return np.asarray(m, np.float32) / 255
n1, n2 = noise(30)[:H, :H], noise(3)[:H, :H]; y, x = np.mgrid[0:H, 0:H].astype(np.float32) / H
# the bin: a sunk field with ribs, a number in white paint, words cast in the plastic, splashes from below
field = blur(np.pad(mask(lambda d: d.rounded_rectangle([40, 40, 472, 472], 30, fill=255)), ((0, H), (0, H))), 2)[:H, :H]; ribs = sum(np.exp(-((x - .5 - k * .20) / .012) ** 2) for k in (-1.5, 1.5)) * st(.55, .6, y); num = mask(lambda d: d.text((256, 200), '38-14', font=font(SANSB, 120), fill=255, anchor='mm')) * (np.clip(.92 + .25 * n2, 0, 1) > .62); cast = mask(lambda d: (d.text((256, 340), 'KEEP LID CLOSED', font=font(SANSB, 36), fill=255, anchor='mm'), d.text((256, 390), 'QUEENS HAULING', font=font(SANSB, 30), fill=255, anchor='mm')))
g = np.repeat((.72 + .03 * n1 + .015 * n2)[..., None], 3, 2); g *= (1 - .16 * num * 0)[..., None]; g = g * (1 - num[..., None]) + C(.78, .77, .72) * num[..., None]; mud = st(.62, 1.05, y + .06 * n1); g = mixc(g, C(.20, .165, .12), .55 * mud); col[:H, :H] = g; bare[:H, :H] = np.maximum(num, .5 * mud); rough[:H, :H] = .50 + .3 * mud; hgt[:H, :H] = -2.2 * field + 1.6 * ribs + .9 * cast + .12 * n2
# signs: two names of this station, then a map and two posters under a pane
im = Image.new('RGB', (H, H), (20, 20, 22)); d = ImageDraw.Draw(im); W_ = (236, 236, 230)
d.rectangle([0, 0, 511, 111], fill=(16, 17, 19)); d.rectangle([0, 6, 511, 9], fill=W_); d.text((24, 62), 'Marlow Av', font=font(SANSB, 62), fill=W_, anchor='lm'); d.ellipse([424, 28, 492, 96], fill=(214, 92, 24)); d.text((458, 62), 'Q', font=font(SANSB, 48), fill=(255, 255, 255), anchor='mm')
d.rectangle([0, 112, 511, 175], fill=(16, 17, 19)); d.rectangle([0, 116, 511, 118], fill=W_); d.text((24, 148), 'Manhattan', font=font(SANSB, 34), fill=W_, anchor='lm'); d.text((490, 148), 'Exit  \u2192', font=font('dejavu/DejaVuSans-Bold.ttf', 28), fill=W_, anchor='rm')
d.rectangle([0, 176, 169, 511], fill=(226, 224, 212)); d.rectangle([8, 184, 161, 206], fill=(24, 40, 84)); d.text((85, 195), 'RAIL MAP', font=font(SANSB, 17), fill=(255, 255, 255), anchor='mm'); d.rectangle([8, 212, 161, 470], fill=(208, 222, 226)); d.polygon([(20, 240), (70, 220), (78, 330), (52, 460), (20, 440)], fill=(238, 234, 218)); d.polygon([(92, 224), (158, 216), (158, 466), (84, 452), (98, 330)], fill=(238, 234, 218))
for p, q in (([(30, 262), (60, 300), (110, 306), (150, 280)], (214, 92, 24)), ([(44, 236), (48, 340), (100, 372), (152, 420)], (28, 110, 170)), ([(34, 430), (62, 350), (118, 330), (150, 246)], (40, 140, 74)), ([(104, 240), (112, 440)], (190, 40, 50))):
    d.line(p, fill=q, width=5, joint='curve')
    for a, b in zip(p, p[1:]):
        for t in (.15, .5, .85): X_, Y_ = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t; d.ellipse([X_ - 3, Y_ - 3, X_ + 3, Y_ + 3], fill=(255, 255, 255), outline=(20, 20, 20))
for k in range(4): d.rectangle([12, 478 + k * 7, 12 + 130 - k * 24, 480 + k * 7], fill=(120, 120, 116))
d.rectangle([171, 176, 340, 511], fill=(18, 60, 74)); [d.ellipse([256 - r, 330 - r, 256 + r, 330 + r], fill=(18 + (90 - r) * 2, 60 + (90 - r), 74)) for r in range(88, 20, -2)]; d.polygon([(200, 420), (232, 300), (256, 350), (284, 270), (316, 420)], fill=(10, 26, 34)); d.text((256, 214), 'HARBOR', font=font(SERIFB, 34), fill=(246, 226, 180), anchor='mm'); d.text((256, 248), 'LIGHTS', font=font(SERIFB, 34), fill=(246, 226, 180), anchor='mm'); d.text((256, 456), 'a new play', font=font(SERIFB, 20), fill=(236, 220, 190), anchor='mm'); d.text((256, 484), 'ROOK THEATER', font=font(SANSB, 14), fill=(200, 190, 170), anchor='mm')
d.rectangle([342, 176, 511, 511], fill=(232, 196, 92)); d.ellipse([372, 270, 482, 380], fill=(196, 70, 36)); d.ellipse([392, 286, 462, 344], fill=(250, 238, 214)); d.text((427, 214), 'Best soup', font=font(SERIFB, 30), fill=(90, 26, 16), anchor='mm'); d.text((427, 244), 'on the avenue', font=font(SERIFB, 20), fill=(90, 26, 16), anchor='mm'); d.text((427, 420), 'MOON GARDEN', font=font(SANSB, 20), fill=(90, 26, 16), anchor='mm'); d.text((427, 450), 'open till late', font=font(SANS, 17), fill=(90, 26, 16), anchor='mm')
for a in (0, 169, 340, 508): d.rectangle([a, 176, a + 3, 511], fill=(120, 124, 124))
d.rectangle([0, 172, 511, 176], fill=(120, 124, 124)); d.rectangle([0, 508, 511, 511], fill=(120, 124, 124)); s = lin(np.asarray(im, np.float32) / 255) * (.94 + .035 * n1 - .02 * n2)[..., None]; col[:H, H:] = s; rough[:H, H:] = .30; bare[:H, H:] = 1
# glass with wire in it, rubbed dull, dirt in its corners and where hands and rain were
wire = np.minimum(np.abs(((x + y) * 14) % 1 - .5), np.abs(((x - y) * 14) % 1 - .5)); wire = st(.045, .015, wire); rim = 1 - np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y)) / .5; dirt = np.clip(.12 * n1 + .8 * rim ** 7 + .22 * st(.6, 1., y), 0, 1); streak = noise(2, 90)[:H, :H]; g = np.repeat((.66 + .035 * n1 + .03 * streak)[..., None], 3, 2) * C(.93, 1.0, .97); g = mixc(g, C(.25, .23, .18), .6 * dirt); g *= (1 - .42 * wire)[..., None]; col[H:, :H] = g; rough[H:, :H] = np.clip(.26 + .4 * dirt, 0, 1); hgt[H:, :H] = .10 * n1 + .05 * n2
# the platform's edge: flat-topped knobs, eight by eight, their tops worn
r = np.hypot((x * 8) % 1 - .5, (y * 8) % 1 - .5); dome = st(.36, .24, r); tile = np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y)); seam = st(.010, .004, tile); wear = np.clip(dome * (.35 + .25 * n1 + .2 * n2), 0, 1); g = np.repeat((.74 + .04 * n1 + .02 * n2 - .16 * st(.42, .34, r) * (1 - dome))[..., None], 3, 2); g = mixc(g, C(.16, .15, .13), np.clip(.20 + .12 * n1, 0, 1) * (1 - dome)); g *= (1 - .6 * seam)[..., None]; col[H:, H:] = g; bare[H:, H:] = np.clip(.45 * wear + .5 * seam, 0, 1); rough[H:, H:] = .7; hgt[H:, H:] = 3.2 * dome - 2 * seam + .08 * n2; ao[H:, H:] = .72 + .28 * dome
nn = bumps(blur(hgt, .8), 1.0)
for a in (0, H - 2, N - 3): nn[a:a + 4] = 0; nn[:, a:a + 4] = 0
put(col, rough, nn, ao, bare)
if show:
    for i, (a, b) in enumerate(L): Image.fromarray((np.hstack([a[..., :3], b[..., :3]]) * 255).astype(np.uint8)).save(f'{show}/station{i}.png')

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
