#!/usr/bin/env python3
"""Paints what lies behind the shop windows of the city (src/town.cpp): seven shops, in the order of their signs in tools/walls/walls.py, and the lobby of an office house; then what the small buildings of Queens have besides (src/small.inc): a laundry, a pizzeria, a barber, a diner, and three pages of signs.

usage: shops.py <model/shops.bin> [folder for previews]
needs numpy, scipy, pillow and astc-encoder-py. Each picture has the back wall of the room in its upper half and what stands in the window, cut out, in its lower half; both are 6.4 by 2.8 m.
Everything is put down as a shape with a depth of its own; light, shade and the dark in the corners are worked out from those depths. Every name on a box is made up.
"""
import sys, struct
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
import astc_encoder as ac
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
W, H, N = 6.4, 2.8, 1024; QX, QY = N * 2, N; PX = QX / W; PY = QY / H
F = '/usr/share/fonts/truetype/'; C = lambda *v: np.array(v, np.float32)
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055); st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
class Pic:
    def __init__(s, seed, col=None):
        s.r = np.random.default_rng(seed); s.c = np.zeros((QY, QX, 3), np.float32); s.a = np.zeros((QY, QX), np.float32); s.h = np.zeros((QY, QX), np.float32); s.e = np.zeros((QY, QX), np.float32); s.n = nd.gaussian_filter(s.r.random((QY, QX), np.float32), (1, 1)); s.n = (s.n - .5) * 2.6
        g = s.r.random((QY // 4, QX), np.float32); s.wood = nd.zoom(nd.gaussian_filter(g, (.6, 60), mode='wrap'), (4, 1), order=1); s.wood = (s.wood - s.wood.mean()) / s.wood.std() * .10; s.up = nd.zoom(nd.gaussian_filter(s.r.random((QY, QX // 4), np.float32), (60, .6), mode='wrap'), (1, 4), order=1); s.up = (s.up - s.up.mean()) / s.up.std() * .10
        s.cloud = nd.gaussian_filter(s.r.random((QY, QX), np.float32), 40); s.cloud = (s.cloud - s.cloud.mean()) / s.cloud.std() * .06
        if col is not None: s.c[:] = col; s.a[:] = 1; s.c *= (1 + s.cloud + s.n * .06)[..., None]
    def win(s, x0, x1, y0, y1): a, b, c, d = max(0, int(x0 * PX)), min(QX, int(np.ceil(x1 * PX))), max(0, int((H - y1) * PY)), min(QY, int(np.ceil((H - y0) * PY))); return (slice(c, d), slice(a, b)) if b > a and d > c else None
    def xy(s, q): y, x = np.mgrid[q[0], q[1]].astype(np.float32); return (x + .5) / PX, H - (y + .5) / PY
    def lay(s, q, m, col, z, shade=1., glow=0.):
        m = np.clip(m, 0, 1)[..., None]; col = np.broadcast_to(col, m.shape[:2] + (3,)) * np.asarray(shade)[..., None] if np.ndim(shade) else col * shade
        s.c[q] = s.c[q] * (1 - m) + col * m; s.a[q] = np.maximum(s.a[q], m[..., 0]); hard = m[..., 0] > .5; s.h[q] = np.where(hard, z, s.h[q]); s.e[q] = s.e[q] * (1 - m[..., 0]) + glow * m[..., 0]
    def box(s, x0, x1, y0, y1, z, col, tex=None, glow=0., edge=.10):
        q = s.win(x0, x1, y0, y1)
        if not q: return
        x, y = s.xy(q); e = np.minimum(np.minimum(x - x0, x1 - x), np.minimum(y - y0, y1 - y)); t = 1 + s.n[q] * .05 + s.cloud[q]
        if tex == 'wood': t = t + s.wood[q] * 1.6
        if tex == 'up': t = t + s.up[q] * 1.6
        s.lay(q, np.ones(x.shape), col, z, t * (1 + edge * st(.006, 0, y1 - y) - edge * 1.5 * st(.008, 0, e)), glow)
    def cyl(s, x, r, y0, y1, z, col, prof=None, gloss=.35, glow=0.):      # prof: how wide it is from the bottom (0) to the top (1)
        q = s.win(x - r, x + r, y0, y1)
        if not q: return
        X, Y = s.xy(q); k = np.clip((Y - y0) / (y1 - y0), 0, 1); w = r * (prof(k) if prof else 1.); u = (X - x) / np.maximum(w, 1e-4); n = np.sqrt(np.clip(1 - u * u, 0, 1)); m = np.clip((w - np.abs(X - x)) * PX + .5, 0, 1); sh = .45 + .6 * n + .12 * u; hi = gloss * np.exp(-((u + .38) / .13) ** 2)
        s.lay(q, m, np.broadcast_to(col, m.shape + (3,)) * sh[..., None] + hi[..., None] * .5, z + n * r, 1., glow)
    def ball(s, x, y, r, z, col, gloss=.3, sq=1., rough=0.):
        q = s.win(x - r, x + r, y - r * sq, y + r * sq)
        if not q: return
        X, Y = s.xy(q); u, v = (X - x) / r, (Y - y) / r / sq; d = u * u + v * v; n = np.sqrt(np.clip(1 - d, 0, 1)); m = np.clip((1 - np.sqrt(d)) * r * PX + .5, 0, 1); sh = .40 + .45 * n + .30 * v; s.lay(q, m, np.broadcast_to(col, m.shape + (3,)) * (sh * (1 + rough * s.n[q]))[..., None] + (gloss * np.exp(-((u + .3) ** 2 + (v - .4) ** 2) / .035))[..., None] * .5, z + n * r)
    def cut(s, pts, z, col, blur=0., tex=None, sm=1, fold=0.):      # any outline, in metres; fold: how much its middle bulges
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]; q = s.win(min(xs) - .02, max(xs) + .02, min(ys) - .02, max(ys) + .02)
        if not q: return
        hh, ww = q[0].stop - q[0].start, q[1].stop - q[1].start; im = Image.new('L', (ww * 3, hh * 3)); ImageDraw.Draw(im).polygon([((p[0] * PX - q[1].start) * 3, ((H - p[1]) * PY - q[0].start) * 3) for p in pts], fill=255); m = np.asarray(im.resize((ww, hh), Image.BOX), np.float32) / 255
        if sm > 1: m = st(.35, .65, nd.gaussian_filter(m, sm))
        d = np.minimum(nd.distance_transform_edt(m > .5) / PX / max(fold, .001), 1) if fold else 1; t = 1 + s.n[q] * .05
        if tex == 'cloth': t = t + s.up[q] * 1.3 + .10 * np.sin(s.xy(q)[0] * 38 + 2 * np.sin(s.xy(q)[1] * 3))
        s.lay(q, m, col, z + (np.sqrt(1 - (1 - d) ** 2) * fold if fold else 0), t * (.62 + .38 * np.sqrt(np.clip(1 - (1 - d) ** 2, 0, 1)) if fold else 1) * np.ones(m.shape))
    def text(s, x, y, size, word, col, font='liberation/LiberationSans-Bold.ttf', z=None, glow=0., wide=None, slim=1.):
        f = ImageFont.truetype(F + font, max(6, int(size * PY * 1.35 * 2))); b = f.getbbox(word); w, h = b[2] - b[0] + 8, b[3] - b[1] + 8; im = Image.new('L', (w, h)); ImageDraw.Draw(im).text((4 - b[0], 4 - b[1]), word, 255, font=f); w2, h2 = max(1, int(w / 2 * PX / PY / slim)), max(1, h // 2)
        if wide and w2 > wide * PX: h2 = max(1, int(h2 * wide * PX / w2)); w2 = int(wide * PX)
        m = np.asarray(im.resize((w2, h2), Image.BOX), np.float32) / 255; a, c = int(x * PX - w2 / 2), int((H - y) * PY - h2 / 2); A, B = max(a, 0), max(c, 0); m = m[B - c:QY - c, A - a:QX - a]
        if m.size == 0 or min(m.shape) < 1: return
        q = (slice(B, B + m.shape[0]), slice(A, A + m.shape[1])); s.lay(q, m, col, s.h[q] if z is None else z, 1., glow)
    def done(s, warm, lamps=(), base=.42, cutout=False):      # light from the ceiling, what lies under a board in the dark, darker where it is hemmed in
        h = s.h; sh = np.zeros_like(h)
        for k in range(1, 26): d = k * 3; up = np.vstack([np.repeat(h[:1] * 0, d, 0), h[:-d]]); sh = np.maximum(sh, np.clip((up - h - d / PY * .55) * 14, 0, 1) * (1 - k / 34))
        ao = np.ones_like(h)
        for r, k in ((3, 1.6), (9, 1.3), (26, 1.0)): ao *= 1 / (1 + k * 6 * np.clip(nd.gaussian_filter(h, r) - h, 0, None))
        y, x = np.mgrid[0:QY, 0:QX].astype(np.float32); x = x / PX; y = H - y / PY; L = base * (.72 + .28 * y / H)
        for lx, ly, r, k in lamps: d = np.hypot(x - lx, (y - ly) * .62); L = L + k / (1 + (d / r) ** 2.2)
        c = s.c * .84 + s.c.mean(-1, keepdims=True) * .16; c = c * (L * ao * (1 - .62 * nd.gaussian_filter(sh, 1.6)))[..., None] * warm; c = c * (1 - s.e[..., None]) + s.c * s.e[..., None] * 1.6; return np.dstack([c, s.a if cutout else np.ones_like(s.a)])
INK = [C(.42, .05, .04), C(.05, .16, .30), C(.06, .22, .10), C(.55, .36, .05), C(.55, .50, .40), C(.30, .07, .20), C(.05, .28, .28), C(.60, .20, .04), C(.10, .09, .09), C(.70, .66, .58)]; WALNUT, OAK, PINE, STEEL, BRASS = C(.085, .045, .024), C(.26, .15, .072), C(.40, .26, .135), C(.36, .37, .38), C(.48, .32, .10)
WORDS = 'BASIL OLIVE ROSA NORTH CORVO TAMBER SALT RYE PEPPER MOLLE PLUM KETTLE AMBER FENN TIDE CLOVE'.split()
def label(p, x, y, w, h, i, z):      # a band of paper with a name and small print
    a, b = INK[i % 10], INK[(i * 3 + 4) % 10]; p.box(x - w / 2, x + w / 2, y - h / 2, y + h / 2, z, b * 1.15, edge=.02); p.box(x - w / 2, x + w / 2, y + h * .30, y + h / 2, z, a, edge=0)
    if w > .05: p.text(x, y + h * .06, h * .24, WORDS[i % 16], a * .7, z=z, wide=w * .84); [p.box(x - w * .34, x + w * (.34 - .12 * (k % 2)), y - h * (.18 + .1 * k) - .003, y - h * (.18 + .1 * k), z, a * .8, edge=0) for k in range(2)]
def cans(p, x0, x1, y, z, h=.115, r=.038):
    x = x0 + r
    while x < x1 - r:
        i = int(p.r.integers(0, 30)); n = int(p.r.integers(2, 5))
        for k in range(n):
            if x > x1 - r: break
            for l in range(int(p.r.integers(1, 3))):
                b = y + l * h
                if b + h > y + .30: break
                q = p.win(x - r, x + r, b, b + h); p.cyl(x, r, b, b + h, z, STEEL * 1.2, gloss=.5); p.cyl(x, r * 1., b + .012, b + h - .012, z, INK[i % 10] * 1.05, gloss=.18); p.cyl(x, r, b + h * .30, b + h * .62, z, INK[(i * 3 + 4) % 10] * 1.1, gloss=.12)
                if q: p.text(x, b + h * .47, .020, WORDS[i % 16], INK[i % 10] * .6, wide=r * 1.5)
            x += r * 2.08
        x += .012
def bottles(p, x0, x1, y, z, h=.29, r=.036, cols=None):
    x = x0 + r; cols = cols or [C(.03, .10, .035), C(.12, .045, .012), C(.42, .40, .30), C(.20, .02, .02)]
    while x < x1 - r:
        i = int(p.r.integers(0, 40)); c = cols[i % len(cols)]; hh = h * p.r.uniform(.82, 1.)
        for k in range(int(p.r.integers(2, 5))):
            if x > x1 - r: break
            p.cyl(x, r, y, y + hh, z, c, lambda k: np.where(k < .62, 1., np.where(k < .78, 1 - (k - .62) / .16 * .64, .36)), .7); p.cyl(x, r, y + hh * .16, y + hh * .50, z, INK[(i + 4) % 10] * 1.2, gloss=.10); p.text(x, y + hh * .35, .022, WORDS[i % 16], INK[i % 10] * .5, wide=r * 1.5); p.cyl(x, r * .42, y + hh * .90, y + hh, z, INK[i % 10]); x += r * 2.1
        x += .012
def boxes(p, x0, x1, y, z, h=.27, w=(.10, .20)):
    x = x0
    while x < x1 - .05:
        i = int(p.r.integers(0, 60)); ww = p.r.uniform(*w); hh = h * p.r.uniform(.70, 1.)
        for k in range(int(p.r.integers(1, 4))):
            if x + ww > x1: break
            p.box(x, x + ww - .004, y, y + hh, z + p.r.uniform(-.02, .02), INK[i % 10] * p.r.uniform(.9, 1.1), edge=.2); label(p, x + ww / 2, y + hh * .55, ww * .84, hh * .5, i, z); x += ww
        x += .008 + (.03 if p.r.random() < .2 else 0)
        if ww > x1 - x: break
def books(p, x0, x1, y, z, h=.27):
    x = x0
    while x < x1 - .02:
        w = p.r.uniform(.016, .046); hh = h * p.r.uniform(.68, 1.)
        if p.r.random() < .04: x += p.r.uniform(.03, .09); continue
        i = int(p.r.integers(0, 10)); c = INK[i] * p.r.uniform(.5, 1.05) + .01; p.box(x, x + w - .002, y, y + hh, z + p.r.uniform(-.02, .02), c, edge=.45)
        if w > .022:
            g = BRASS * 1.3 if p.r.random() < .5 else C(.6, .56, .46); [p.box(x + .002, x + w - .004, y + hh * k, y + hh * k + .005, z, g, edge=0) for k in ((.80, .86) if i % 2 else (.14, .86))]
            for k in range(6): p.box(x + w * .34, x + w * .62, y + hh * (.34 + k * .07), y + hh * (.34 + k * .07) + hh * .045, z, g * .85, edge=0)
        x += w
def shelves(p, x0, x1, ys, z, fill, wood, back=None, posts=True):
    if back is not None: p.box(x0, x1, ys[0] - .1, ys[-1] + .36, .02, back, 'up')
    for i, y in enumerate(ys): fill[i % len(fill)](p, x0 + .045, x1 - .045, y, z * .6)
    for y in ys: p.box(x0, x1, y - .032, y, z, wood, 'wood')
    p.box(x0, x1, ys[-1] + .36, ys[-1] + .40, z, wood, 'wood')
    if posts: [p.box(x - .022, x + .022, 0, ys[-1] + .40, z + .01, wood * .92, 'up') for x in (x0 + .022, x1 - .022)]
def counter(p, x0, x1, h, z, body, top, panels=4):
    p.box(x0, x1, 0, h, z, body, 'up'); w = (x1 - x0) / panels
    for k in range(panels): a = x0 + k * w; p.box(a + .06, a + w - .06, .16, h - .12, z - .02, body * .82, 'up', edge=.3); p.box(a + .09, a + w - .09, .19, h - .15, z, body * 1.05, 'up', edge=.2)
    p.box(x0, x1, 0, .10, z - .04, body * .4); p.box(x0 - .03, x1 + .03, h - .045, h, z + .05, top, 'wood', edge=.25)
def pend(p, x, y, r, col, z=.9): p.box(x - .004, x + .004, y, H, z, C(.02, .02, .02)); p.cyl(x, r, y, y + r * 1.1, z, col, lambda k: np.clip(1.02 - k * .98, .14, 1) ** .62, .5); p.ball(x, y + .005, r * .42, z, C(1.6, 1.25, .75), 0); q = p.win(x - r * .4, x + r * .4, y - r * .4, y + r * .1); p.e[q] = np.where(p.h[q] > z + .001, .9, p.e[q])
def frame(p, x, y, w, h, z, wood, inner): p.box(x - w / 2, x + w / 2, y - h / 2, y + h / 2, z, wood, edge=.4); p.box(x - w / 2 + .03, x + w / 2 - .03, y - h / 2 + .03, y + h / 2 - .03, z - .01, inner, edge=.05)
def leaves(p, x, y, r, z, col, n=60, long=.16, wide=.035, up=.5):
    for i in range(n):
        a = p.r.uniform(-1.9, 1.9); l = long * p.r.uniform(.6, 1.1); bx, by = x + p.r.normal(0, r * .35), y + abs(p.r.normal(0, r * .5)); dx, dy = np.sin(a), np.cos(a) * up + .25; m = np.hypot(dx, dy); dx, dy = dx / m, dy / m; w = wide * p.r.uniform(.7, 1.2); P = []
        for k in np.linspace(0, 1, 9): b = np.sin(k * np.pi) ** .8 * w; s_ = k * l; P.append((bx + dx * s_ - dy * b, by + dy * s_ + dx * b - .25 * l * k * k))
        for k in np.linspace(1, 0, 9): b = np.sin(k * np.pi) ** .8 * w; s_ = k * l; P.append((bx + dx * s_ + dy * b, by + dy * s_ - dx * b - .25 * l * k * k))
        p.cut(P, z + p.r.uniform(0, .10), col * p.r.uniform(.55, 1.35), fold=.012)
def bloom(p, x, y, r, z, c):
    for ring, k in ((1., 9), (.66, 7), (.36, 5)):
        for i in range(k): a = i / k * 6.283 + ring * 2; p.ball(x + np.cos(a) * r * ring * .62, y + np.sin(a) * r * ring * .55, r * .42 * (.6 + ring * .4), z + (1 - ring) * r, c * p.r.uniform(.75, 1.15) * (1.15 - .3 * ring), .02)
    p.ball(x, y, r * .2, z + r, c * .5 + C(.2, .14, .02), 0)
def pot(p, x, y, r, h, z, col): p.cyl(x, r, y, y + h, z, col, lambda k: .72 + .28 * k, .12); p.cyl(x, r * 1.07, y + h * .82, y + h, z, col * 1.1, None, .12)
def wall(p, col, dado, h=1.0): p.box(0, W, 0, h, .02, dado, 'up'); [p.box(x, x + .006, 0, h, .012, dado * .5, edge=0) for x in np.arange(.1, W, .16)]; p.box(0, W, h, h + .05, .05, dado * 1.15, 'wood'); p.box(0, W, 2.66, H, .06, C(.55, .52, .46))
CREAMY = C(.55, .48, .36)
def deli(b, f):
    wall(b, CREAMY, C(.10, .17, .12)); [b.box(x, x + .148, 1.05 + k * .152, 1.05 + k * .152 + .148, .03, C(.62, .61, .56) * b.r.uniform(.92, 1.04), edge=.12) for x in np.arange(0, W, .152) for k in range(5)]
    shelves(b, .1, 2.35, [.42, .80, 1.18, 1.58, 1.98], .34, [boxes, cans, bottles, cans, boxes], C(.42, .41, .38)); shelves(b, 4.6, 6.3, [1.35, 1.72, 2.08], .30, [bottles, boxes, cans], PINE)
    b.box(2.55, 4.45, 1.62, 2.52, .10, C(.022, .026, .024), edge=.3); b.text(3.5, 2.38, .12, 'TODAY', C(.75, .70, .56), 'freefont/FreeSerifBoldItalic.ttf')
    for k, t in enumerate(['PASTRAMI ON RYE   9', 'EGG & CHEESE   5', 'SOUP OF THE DAY   6', 'PICKLES   2', 'COLD BREW   4']): b.text(3.5, 2.20 - k * .115, .062, t, C(.70, .68, .62), 'freefont/FreeSans.ttf')
    counter(b, 2.5, 6.4, .62, .80, C(.42, .40, .36), STEEL, 6); b.box(2.5, 6.4, .62, 1.18, .72, C(.10, .11, .11)); b.box(2.5, 6.4, .64, 1.10, .74, C(.50, .52, .50))
    for x in np.arange(2.68, 6.3, .27): k = int(b.r.integers(0, 4)); [b.ball(x + b.r.uniform(-.07, .07), .72 + b.r.uniform(0, .07), .055, .78, [C(.50, .10, .07), C(.62, .46, .16), C(.45, .20, .12), C(.55, .50, .36)][k], .2, .7, .06) for _ in range(6)]; b.box(x - .12, x + .12, .64, .69, .84, STEEL * 1.2)
    for x in np.arange(2.8, 6.3, .34): b.cyl(x, .07, .92, 1.06, .76, [C(.42, .16, .10), C(.58, .42, .14), C(.46, .24, .14)][int(b.r.integers(0, 3))], None, .25)
    b.box(2.47, 6.4, 1.16, 1.21, .88, STEEL * 1.3, edge=.3); [b.cyl(x, .055, 1.72, 2.08 + b.r.uniform(-.06, .06), .4, C(.30, .07, .045), lambda k: np.sin(np.clip(k, .04, .96) * np.pi) ** .35, .2) for x in ()]
    for x0, x1 in ((.38, 2.5), (3.9, 6.02)):
        f.box(x0, x1, .62, .72, .5, PINE, 'wood'); x = x0 + .22
        for k in range(4):      # crates of fruit, tilted towards the street
            col = [C(.55, .06, .03), C(.62, .27, .02), C(.25, .36, .04), C(.60, .46, .05)][(k + (x0 > 3)) % 4]; [f.ball(x + dx * .062 - .15 + .031 * (r % 2), .84 + r * .050, .036, .55 - r * .03, col * f.r.uniform(.8, 1.15), .45) for r in range(4) for dx in range(6)]
            f.box(x - .22, x + .22, .72, .85, .62, PINE * 1.1, 'wood', edge=.3); f.box(x - .22, x + .22, .78, .787, .625, PINE * .4, edge=0); f.box(x - .055, x + .055, .90, .985, .66, C(.66, .62, .5)); f.text(x, .943, .036, ['.79', '1.25', '.99', '2.10'][k], C(.05, .04, .04)); x += .53
        f.text((x0 + x1) / 2, 2.36, .105, 'FRESH  ·  COLD CUTS  ·  COFFEE', C(.74, .60, .24), 'liberation/LiberationSerif-Bold.ttf', z=.6, wide=1.7)
        for x in np.linspace(x0 + .25, x1 - .25, 5): f.cyl(x, .045, 1.78, 2.16, .3, C(.32, .075, .045), lambda k: np.sin(np.clip(k, .03, .97) * np.pi) ** .30, .22); f.box(x - .003, x + .003, 2.15, H, .3, C(.4, .36, .28))
    return dict(warm=C(1.12, 1.0, .82), lamps=[(1.2, 2.7, .9, .9), (3.4, 2.7, .9, 1.0), (5.4, 2.7, .9, .9)])
def tool(p, x, y, k, z):
    if k == 0: p.box(x - .014, x + .014, y - .30, y, z, OAK * 1.2, 'up'); p.box(x - .065, x + .055, y - .02, y + .035, z + .02, STEEL * .7, edge=.4)      # hammer
    elif k == 1: p.cut([(x - .03, y), (x + .03, y), (x + .055, y - .38), (x - .02, y - .38)], z, STEEL * 1.3); p.cut([(x - .05, y + .10), (x + .06, y + .10), (x + .035, y - .01), (x - .04, y - .01)], z + .01, WALNUT * 2, sm=3, fold=.02)      # saw
    elif k == 2: p.cyl(x, .013, y - .16, y + .02, z, STEEL * 1.2, None, .6); p.cyl(x, .022, y + .0, y + .11, z, INK[int(p.r.integers(0, 10))], None, .4)      # screwdriver
    elif k == 3: p.cyl(x, .016, y - .24, y, z, STEEL, None, .6); p.ball(x, y + .02, .038, z, STEEL, .6); p.ball(x, y - .24, .034, z, STEEL, .6)      # spanner
    else: a = np.linspace(0, 6.283, 40); p.cut([(x + np.cos(t) * .11, y - .1 + np.sin(t) * .11) for t in a], z, C(.55, .20, .02)); p.cut([(x + np.cos(t) * .066, y - .1 + np.sin(t) * .066) for t in a], z - .02, C(.05, .05, .05))      # a coil
def hardware(b, f):
    wall(b, CREAMY, C(.16, .13, .10)); b.box(2.3, 4.7, 1.05, 2.60, .05, C(.33, .24, .15)); ys, xs = np.mgrid[1.10:2.60:.05, 2.34:4.70:.05]; [b.ball(x, y, .006, .04, C(.05, .035, .025), 0) for x, y in zip(xs.ravel(), ys.ravel())]
    for r, y in enumerate((2.42, 1.98, 1.50)): [tool(b, x, y - .02, int(b.r.integers(0, 5)) if r else int(k % 2), .09) for k, x in enumerate(np.arange(2.46, 4.65, .20))]
    shelves(b, .1, 2.2, [.38, .76, 1.14, 1.54, 1.96], .36, [boxes, cans, boxes, cans, boxes], STEEL * .8); shelves(b, 4.8, 6.3, [.38, .76, 1.14, 1.54, 1.96], .36, [lambda p, a, c, y, z: cans(p, a, c, y, z, .19, .085), boxes, lambda p, a, c, y, z: cans(p, a, c, y, z, .15, .06), boxes, cans], STEEL * .8)
    counter(b, 2.4, 4.6, .98, .85, OAK, WALNUT * 1.6, 4); b.box(3.1, 3.5, .98, 1.22, .9, C(.10, .10, .105), edge=.3); b.box(3.14, 3.46, 1.09, 1.20, .93, C(.05, .14, .10)); [b.cyl(x, .05, .98, 1.12, .9, C(.45, .40, .3), None, .5) for x in (3.8, 3.95, 4.1)]
    for x0, x1 in ((.38, 2.5), (3.9, 6.02)):
        f.box(x0, x1, .62, .70, .5, OAK, 'wood')
        for k in range(5): f.cyl(x0 + .20 + k * .19, .085, .70, .89, .5, STEEL * 1.3, None, .7); f.cyl(x0 + .20 + k * .19, .085, .735, .85, .5, INK[(k * 3 + int(x0)) % 10] * 1.1, None, .2); f.text(x0 + .20 + k * .19, .80, .034, 'FENN', C(.75, .73, .66), wide=.12)
        for k in range(4): f.cyl(x0 + .29 + k * .19, .085, .89, 1.08, .5, STEEL * 1.3, None, .7); f.cyl(x0 + .29 + k * .19, .085, .925, 1.04, .5, INK[(k * 7 + 2) % 10] * 1.1, None, .2)
        for k in range(3): x = x0 + 1.28 + k * .27; f.cyl(x, .016, .70, 1.95, .4, PINE * 1.1, None, .2); f.cut([(x - .09, .74), (x + .09, .74), (x + .10, 1.0), (x + .03, 1.08), (x - .03, 1.08), (x - .10, 1.0)], .44, [STEEL * .6, C(.40, .05, .03), STEEL * .5][k], sm=3, fold=.03)
        f.box(x0 + .22, x0 + 1.05, 1.52, 1.98, .3, C(.52, .06, .03)); f.text(x0 + .635, 1.83, .11, 'PAINT', C(.8, .76, .64)); f.text(x0 + .635, 1.65, .085, 'MIXED HERE', C(.8, .76, .64), wide=.72); [f.box(x0 + a, x0 + a + .005, 1.98, H, .3, C(.4, .4, .4)) for a in (.3, .97)]
    return dict(warm=C(1.02, 1.0, .94), lamps=[(1.2, 2.7, 1., .9), (3.5, 2.6, 1., 1.1), (5.5, 2.7, 1., .9)])
def bookshop(b, f):
    b.box(0, W, 0, H, .01, WALNUT * 1.2, 'up'); Y = [.16, .50, .84, 1.18, 1.52, 1.86, 2.20]; [shelves(b, a, c, Y, .32, [books], OAK * .72, WALNUT) for a, c in ((.05, 1.65), (1.67, 3.27), (3.29, 4.89), (4.91, 6.35))]
    b.box(2.9, 2.94, 0, 2.5, .55, OAK, 'up'); b.box(3.26, 3.30, 0, 2.5, .55, OAK, 'up'); [b.box(2.9, 3.3, y, y + .03, .56, OAK * 1.1, 'wood') for y in np.arange(.25, 2.5, .28)]
    b.box(4.2, 6.0, .72, .78, .9, OAK, 'wood'); [b.box(x, x + .06, 0, .72, .9, OAK * .8, 'up') for x in (4.25, 5.88)]
    for x in np.arange(4.32, 5.8, .27):
        y = .78
        for k in range(int(b.r.integers(2, 6))): h = b.r.uniform(.025, .05); o = b.r.uniform(-.015, .015); b.box(x + o, x + o + .21, y, y + h, .95, INK[int(b.r.integers(0, 10))] * .9, edge=.3); b.box(x + o + .004, x + o + .20, y + .006, y + h - .006, .94, C(.55, .50, .40), edge=0) if k % 2 else None; y += h
    for x0, x1 in ((.38, 2.5), (3.9, 6.02)):
        f.box(x0, x1, .62, .74, .5, WALNUT * 1.6, 'wood')
        for k in range(6):
            x = x0 + .20 + k * .345; w, h = f.r.uniform(.20, .25), f.r.uniform(.30, .36); i = int(f.r.integers(0, 10)); c = INK[i]; f.box(x - w / 2, x + w / 2, .74, .74 + h, .45, c * 1.1, edge=.25); f.box(x - w / 2, x - w / 2 + .012, .74, .74 + h, .455, c * .6, edge=0); g = INK[(i * 3 + 4) % 10] * 1.3 + .05; f.text(x, .74 + h * .78, .044, ['TIDES', 'ASHWAY', 'THE FERRY', 'NOVEMBER', 'SMALL HOURS', 'KITE'][k], g, 'liberation/LiberationSerif-Bold.ttf', wide=w * .8); f.ball(x, .74 + h * .42, w * .25, .44, g * .8, 0) if k % 2 else f.box(x - w * .3, x + w * .3, .74 + h * .28, .74 + h * .55, .455, g * .7); f.box(x - w * .25, x + w * .25, .74 + h * .10, .74 + h * .125, .455, g, edge=0)
        for k in range(4):
            x, y = x0 + .3 + k * .5, 1.13; f.box(x - .20, x + .20, 1.13, 1.16, .35, WALNUT * 1.6, 'wood')
            for j in range(int(f.r.integers(3, 6))): h = f.r.uniform(.028, .05); f.box(x - .13, x + .13, y + .03, y + .03 + h, .38, INK[int(f.r.integers(0, 10))], edge=.3); y += h
        f.text((x0 + x1) / 2, 2.38, .11, 'New  &  Used  Books', C(.74, .60, .30), 'freefont/FreeSerifBoldItalic.ttf', z=.6, wide=1.5)
    return dict(warm=C(1.22, .98, .68), lamps=[(1., 2.5, .8, 1.), (2.6, 2.5, .8, 1.), (4.2, 2.5, .8, 1.), (5.7, 2.5, .8, 1.)], base=.30)
def cafe(b, f):
    b.box(0, W, 0, H, .0, C(.20, .07, .045)); [b.box(x + (.12 if k % 2 else 0) - .12, x + (.12 if k % 2 else 0) + .108, k * .078, k * .078 + .068, .02, C(.27, .098, .062) * b.r.uniform(.7, 1.2), edge=.12) for k in range(36) for x in np.arange(0, W + .2, .24)]
    [b.box(.5, 2.7, y - .035, y, .3, OAK, 'wood') for y in (1.52, 1.94)]; bottles(b, .55, 1.6, 1.52, .2, .27); [b.cyl(x, .045, 1.52, 1.62, .2, C(.62, .59, .52), lambda k: .72 + .28 * k, .4) for x in np.arange(1.7, 2.65, .11)]; [b.cyl(x, .055, 1.94, 2.13, .2, C(.16, .075, .03), None, .6) for x in np.arange(.6, 2.6, .14)]
    b.box(3.1, 5.5, 1.45, 2.45, .08, C(.020, .022, .021), edge=.4); b.text(4.3, 2.29, .13, 'Lantern', C(.8, .62, .34), 'freefont/FreeSerifBoldItalic.ttf')
    for k, t in enumerate(['ESPRESSO  3', 'FLAT WHITE  4', 'FILTER  3', 'COCOA  4']): b.text(3.72, 2.08 - k * .14, .068, t, C(.70, .68, .62), 'freefont/FreeSans.ttf')
    for k, t in enumerate(['CROISSANT  3', 'RYE TOAST  4', 'PLUM CAKE  4', 'COOKIE  2']): b.text(4.88, 2.08 - k * .14, .068, t, C(.70, .68, .62), 'freefont/FreeSans.ttf')
    counter(b, .3, 5.4, 1.02, .8, WALNUT * 1.6, OAK * 1.2, 8); b.box(1.2, 2.1, 1.02, 1.42, .85, STEEL * 1.25, edge=.35); b.box(1.24, 2.06, 1.30, 1.38, .87, STEEL * .5); [b.cyl(x, .04, 1.14, 1.24, .9, C(.06, .06, .06), None, .5) for x in (1.45, 1.85)]; [b.cyl(x, .035, 1.02, 1.09, .92, C(.66, .63, .56), lambda k: .75 + .25 * k, .4) for x in (1.45, 1.85)]; [b.cyl(1.27 + k * .1, .04, 1.42, 1.50, .8, C(.62, .59, .52), None, .4) for k in range(8)]; b.cyl(2.35, .09, 1.02, 1.52, .85, C(.05, .05, .055), lambda k: np.where(k > .55, 1.1, .8), .5)
    b.box(2.7, 4.2, 1.02, 1.36, .84, C(.17, .15, .12)); [b.ball(x, 1.09 + r * .15, .055, .86, [C(.45, .24, .07), C(.36, .16, .05), C(.20, .09, .04)][int(b.r.integers(0, 3))] * b.r.uniform(.9, 1.2), .15, .62, .08) for r in range(2) for x in np.arange(2.8, 4.15, .125)]; b.box(2.7, 4.2, 1.19, 1.205, .88, STEEL * 1.4); b.box(2.68, 4.22, 1.35, 1.375, .9, STEEL * 1.3)
    [pend(b, x, 1.92 + (k % 2) * .05, .15, C(.02, .05, .045), 1.) for k, x in enumerate((.9, 2.1, 3.3, 4.5, 5.7))]
    for x0, x1 in ((.38, 2.5), (3.9, 6.02)):
        f.box(x0, x1, .98, 1.03, .5, OAK * 1.2, 'wood', edge=.3)      # a bar along the window, stools, cups, a plant
        for k in range(3): x = x0 + .38 + k * .68; f.cyl(x, .16, .74, .79, .40, WALNUT * 2, None, .3); [f.box(x + a - .009, x + a + .009, .55, .75, .38, C(.03, .03, .03)) for a in (-.11, .11)]
        for x in (x0 + .5, x0 + 1.42): f.cyl(x, .075, 1.03, 1.042, .52, C(.66, .63, .56), None, .3); f.cyl(x, .042, 1.04, 1.12, .52, C(.66, .63, .56), lambda k: .7 + .3 * k, .4)
        pot(f, x0 + .98, 1.03, .075, .13, .5, C(.40, .16, .08)); leaves(f, x0 + .98, 1.15, .06, .5, C(.045, .15, .035), 46, .17, .022, 1.); [pend(f, x, 1.98, .13, BRASS * .8, .3) for x in (x0 + .45, x0 + 1.65)]
    return dict(warm=C(1.30, .96, .62), lamps=[(x, 2.0, .55, 1.15) for x in (.9, 2.1, 3.3, 4.5, 5.7)], base=.26)
def lobby(b, f):
    for i, x in enumerate(np.arange(0, W, .8)): [b.box(x, x + .796, y, y + .926, .01, C(.46, .43, .38) * b.r.uniform(.94, 1.05), 'wood' if (i + k) % 2 else 'up', edge=.1) for k, y in enumerate((0, .93, 1.86))]
    b.box(1.9, 4.5, .0, 2.55, .05, WALNUT * 1.5, 'up'); [b.box(x, x + .008, 0, 2.55, .03, WALNUT * .4, edge=0) for x in np.arange(1.9, 4.5, .13)]
    for x in (.35, 5.15): b.box(x, x + .92, 0, 2.18, .06, STEEL * 1.1, edge=.3); [b.box(x + a, x + a + .40, 0, 2.10, .02, C(.44, .36, .22), 'up', edge=.2) for a in (.05, .46)]; b.box(x + .30, x + .62, 2.26, 2.36, .07, C(.02, .02, .02)); b.text(x + .46, 2.31, .06, '12' if x < 1 else '3', C(1., .30, .05), glow=.9)
    b.text(3.2, 1.98, .20, '1 2 0', BRASS * 1.7, 'liberation/LiberationSerif-Bold.ttf', z=.09); counter(b, 2.3, 4.1, 1.06, .9, C(.30, .29, .27), C(.06, .06, .065), 1); b.box(2.3, 4.1, .30, .315, .92, C(1., .8, .5), glow=.8); b.box(2.75, 3.1, 1.06, 1.30, .92, C(.03, .03, .035)); b.cyl(3.7, .06, 1.06, 1.22, .92, C(.6, .58, .54), None, .5); leaves(b, 3.7, 1.22, .06, .92, C(.05, .14, .04), 30, .18, .02, 1.2)
    for x in (1.55, 4.85): pot(b, x, 0, .19, .42, .6, C(.06, .06, .065)); leaves(b, x, .42, .22, .6, C(.045, .13, .035), 110, .42, .045, 1.5)
    for x0 in (.55, 4.4): f.box(x0 + .05, x0 + 1.45, .20, .44, .5, C(.13, .14, .16), edge=.25); f.box(x0, x0 + 1.5, .42, .86, .42, C(.15, .16, .18), 'up', edge=.25); [f.box(x0 + a, x0 + a + .12, .20, .62, .55, C(.12, .13, .15), edge=.3) for a in (0, 1.38)]; [f.box(x0 + a, x0 + a + .03, .02, .20, .5, STEEL) for a in (.1, 1.37)]
    return dict(warm=C(1.12, 1.0, .84), lamps=[(1., 2.6, .8, .9), (3.2, 2.4, .7, 1.2), (5.4, 2.6, .8, .9)])
def suit(p, x, y, z, col, s=1., shirt=C(.62, .60, .56), tie=None):      # a jacket on a tailor's bust
    P = lambda *v: [(x + a * s, y + b * s) for a, b in v]; p.cyl(x, .05 * s, y + .66 * s, y + .74 * s, z, OAK, None, .3); p.cyl(x, .014, y - .5 * s, y + .05, z - .05, BRASS, None, .6)
    p.cut(P((-.25, .56), (-.10, .66), (.10, .66), (.25, .56), (.30, .10), (.33, -.10), (.24, -.12), (.225, .22), (.21, -.18), (-.21, -.18), (-.225, .22), (-.24, -.12), (-.33, -.10), (-.30, .10)), z, col, tex='cloth', sm=4, fold=.07); p.cut(P((-.075, .665), (.075, .665), (.0, .26)), z + .075, shirt, sm=2)
    if tie is not None: p.cut(P((-.022, .60), (.022, .60), (.03, .33), (0, .27), (-.03, .33)), z + .085, tie, fold=.02)
    for q in (-1, 1): p.cut(P((q * .08, .665), (q * .145, .50), (q * .10, .47), (q * .125, .43), (0, .24)), z + .09, col * 1.25, fold=.02)
    [p.ball(x + .012, y + k * s, .010, z + .09, col * .4, .5) for k in (.17, .06)]; p.box(x + .10 * s, x + .16 * s, y + .37 * s, y + .39 * s, z + .09, shirt)
def tailor(b, f):
    wall(b, CREAMY, C(.15, .10, .075), 1.0); b.box(0, W, 1.05, 2.66, .015, C(.16, .20, .19)); [b.box(x, x + .02, 1.05, 2.66, .016, C(.19, .235, .22), edge=0) for x in np.arange(0, W, .12)]
    for x0, x1 in ((.2, 2.3), (4.1, 6.2)):
        b.box(x0, x1, 2.30, 2.34, .35, OAK, 'wood'); b.cyl((x0 + x1) / 2, 0.001, 2.2, 2.21, .3, BRASS); b.box(x0, x1, 2.10, 2.125, .30, BRASS, edge=.4); x = x0 + .07
        while x < x1 - .05: c = [C(.045, .055, .09), C(.09, .09, .095), C(.17, .13, .09), C(.05, .05, .05), C(.24, .22, .19), C(.13, .035, .04)][int(b.r.integers(0, 6))] * b.r.uniform(.8, 1.3); w = b.r.uniform(.06, .09); L = b.r.uniform(.88, 1.); b.cut([(x - w * .2, 2.10), (x + w * .5, 2.06), (x + w * .62, 2.0), (x + w * .6, 2.1 - L), (x - w * .6, 2.1 - L), (x - w * .55, 2.0)], .30, c, tex='cloth', sm=2, fold=.03); x += w * .92
        [b.box(x, x + .30, 2.34, 2.34 + h, .3, c, edge=.2) for x, h, c in zip(np.arange(x0 + .1, x1 - .3, .34), b.r.uniform(.12, .2, 9), [INK[i] * .8 for i in b.r.integers(0, 10, 9)])]
    b.box(2.55, 3.85, .1, 2.35, .06, BRASS * .7, edge=.4); b.box(2.62, 3.78, .17, 2.28, .04, C(.24, .27, .28)); y = np.linspace(0, 1, 5); b.cut([(2.7, 2.2), (3.2, 2.2), (2.75, .3), (2.66, .3)], .045, C(.32, .35, .36)); counter(b, 2.0, 4.4, .92, .9, WALNUT * 1.5, OAK, 4)
    for x in np.arange(2.1, 4.2, .30): k = int(b.r.integers(1, 4)); [b.cyl(x + .12, .13, .92 + i * .07, .985 + i * .07, .92, INK[int(b.r.integers(0, 10))] * .6 + .02, None, .05) for i in range(k)]
    for x0, k in ((.38, 0), (3.9, 1)):
        f.box(x0, x0 + 2.12, .62, .70, .5, WALNUT * 1.6, 'wood')
        for i in range(3): suit(f, x0 + .38 + i * .68, 1.14, .35, [C(.035, .045, .085), C(.20, .185, .165), C(.045, .045, .048), C(.15, .085, .05), C(.075, .085, .10), C(.12, .03, .04)][i + k * 3], 1., tie=INK[(i * 3 + k) % 10] * .8)
        [f.box(x0 + .14 + i * .34, x0 + .34 + i * .34, .70, .76, .6, INK[(i * 3 + 1) % 10] * .7, edge=.3) for i in range(6)]
    return dict(warm=C(1.16, 1.0, .80), lamps=[(1.2, 2.5, .8, 1.1), (3.2, 2.5, .8, .9), (5.2, 2.5, .8, 1.1)], base=.34)
def shoe(p, x, y, z, col, s=1., boot=False, d=1):
    P = lambda *v: [(x + a * s * d, y + b * s) for a, b in v]; p.cut(P((-.14, .035), (-.145, .10), (-.13, .20 if boot else .115), (-.045, .20 if boot else .11), (-.02, .10), (.06, .075), (.13, .055), (.145, .03), (.14, .012), (-.14, .012)), z, col, sm=3, fold=.035); p.cut(P((-.145, .014), (.147, .014), (.145, 0), (-.06, 0), (-.062, -.0), (-.145, -.0)), z + .01, col * .25); p.cut(P((-.145, .016), (-.075, .016), (-.078, -.012), (-.14, -.012)), z + .01, C(.02, .015, .012))
    [p.box(x + d * s * a - .010, x + d * s * a + .010, y + s * h, y + s * h + .004, z + .04, col * .35, edge=0) for a, h in ((-.005, .098), (.012, .090), (.03, .082))]
def shoes(p, x0, x1, y, z):
    x = x0 + .13
    while x < x1 - .12: c = [C(.16, .065, .025), C(.025, .022, .022), C(.28, .15, .06), C(.10, .025, .022)][int(p.r.integers(0, 4))]; b = p.r.random() < .35; shoe(p, x, y + .012, z, c, .82, b); shoe(p, x + .035, y + .012, z + .05, c * 1.1, .82, b); x += .30
def cobbler(b, f):
    wall(b, CREAMY, C(.14, .085, .05)); shelves(b, .1, 2.4, [.36, .68, 1.00, 1.32, 1.64, 1.98], .34, [shoes], OAK); shelves(b, 4.2, 6.3, [1.15, 1.50, 1.85], .30, [boxes, cans, shoes], OAK)
    b.box(2.6, 4.0, 1.25, 2.45, .06, C(.30, .21, .13)); [b.cut([(x + np.cos(t) * r * .55, 1.95 + k * .0 - (k * .42) + np.sin(t) * r) for t in np.linspace(0, 6.283, 30)], .09, C(.20, .09, .035) * b.r.uniform(.6, 1.3), fold=.01) for k in (0, 1) for x, r in zip(np.arange(2.74, 3.95, .19), b.r.uniform(.12, .16, 9))]; [tool(b, x, 2.40, 0 if i % 2 else 2, .1) for i, x in enumerate(np.arange(2.72, 3.95, .17))]
    counter(b, 2.6, 6.2, 1.0, .85, OAK * .8, WALNUT * 1.6, 6); b.cyl(3.2, .10, 1.0, 1.10, .9, STEEL * .5, None, .3); b.box(3.05, 3.42, 1.12, 1.34, .9, C(.03, .055, .045), edge=.3); b.ball(3.52, 1.24, .09, .9, STEEL * .8, .6); [shoe(b, x, 1.012, .92, C(.17, .07, .03), 1.) for x in (4.0, 4.36)]; [b.cyl(x, .03, 1.0, 1.06, .92, INK[i], None, .5) for i, x in enumerate((4.8, 4.88, 4.96, 5.04))]
    for x0, x1 in ((.38, 2.5), (3.9, 6.02)):
        f.box(x0, x1, .62, .72, .5, OAK, 'wood'); f.box(x0 + .1, x1 - .1, 1.12, 1.145, .4, OAK, 'wood'); [f.box(x, x + .012, 1.145, H, .4, BRASS, edge=.3) for x in (x0 + .15, x1 - .16)]
        for k in range(5): c = [C(.18, .07, .028), C(.025, .022, .024), C(.30, .16, .07), C(.11, .025, .022), C(.05, .055, .09)][k]; shoe(f, x0 + .24 + k * .41, .735, .45, c, 1.05, k % 3 == 1); shoe(f, x0 + .28 + k * .41, .735, .50, c * 1.1, 1.05, k % 3 == 1); shoe(f, x0 + .28 + k * .39, 1.158, .38, C(.20, .09, .04) if k % 2 else C(.03, .028, .03), 1., k == 2)
        f.box(x0 + .55, x1 - .55, 1.72, 2.12, .3, C(.045, .075, .06)); f.text((x0 + x1) / 2, 2.0, .10, 'SOLES & HEELS', C(.78, .66, .36), 'liberation/LiberationSerif-Bold.ttf', wide=.9); f.text((x0 + x1) / 2, 1.83, .075, 'while you wait', C(.72, .68, .56), 'freefont/FreeSerifBoldItalic.ttf', wide=.8); [f.box(x, x + .005, 2.12, H, .3, BRASS) for x in (x0 + .65, x1 - .65)]
    return dict(warm=C(1.22, 1.0, .74), lamps=[(1.2, 2.6, .8, 1.), (3.4, 2.5, .8, 1.1), (5.3, 2.6, .8, 1.)], base=.32)
def florist(b, f):
    wall(b, CREAMY, C(.40, .44, .36), 1.1); b.box(0, W, 1.15, 2.66, .015, C(.46, .47, .38)); COL = [C(.62, .06, .10), C(.68, .30, .38), C(.70, .62, .50), C(.66, .42, .03), C(.34, .12, .42), C(.64, .22, .06)]
    def bunch(p, x, y, z, c, r=.13, h=.26, n=11): p.cyl(x, r * .62, y, y + h * .85, z, STEEL * 1.25, lambda k: .8 + .2 * k, .5); leaves(p, x, y + h * .75, r, z, C(.05, .16, .04), 26, .20, .022, 1.2); [bloom(p, x + p.r.normal(0, r * .55), y + h + .10 + p.r.uniform(-.05, .13), p.r.uniform(.030, .044), z + .12 + p.r.uniform(0, .04), c) for _ in range(n)]
    for j, y in enumerate((.42, 1.0, 1.58)): [bunch(b, x, y, .3 - j * .05, COL[int(b.r.integers(0, 6))]) for x in np.arange(.28, 2.7, .31)]; b.box(.1, 2.75, y - .035, y, .42 - j * .05, PINE, 'wood')
    for x in np.arange(4.4, 6.3, .42): pot(b, x, 1.62, .10, .16, .3, C(.42, .17, .085)); leaves(b, x, 1.76, .10, .3, C(.05, .17, .045) * b.r.uniform(.8, 1.3), 40, .24, .026, 1.)
    b.box(4.2, 6.35, 1.585, 1.62, .4, PINE, 'wood'); counter(b, 3.1, 6.2, .95, .8, C(.42, .44, .37), PINE, 5); [bunch(b, x, .95, .85, COL[k % 6], .12, .2) for k, x in enumerate((3.4, 5.3, 5.8))]; b.cyl(4.4, .09, .98, 1.10, .85, C(.42, .32, .2), None, .1); [b.box(4.0 + k * .02, 4.6, .95, .952 + k * .006, .9, C(.62, .55, .42)) for k in range(3)]
    for x0, x1 in ((.38, 2.5), (3.9, 6.02)):
        f.box(x0, x1, .62, .70, .5, PINE, 'wood')
        for k in range(6): bunch(f, x0 + .20 + k * .345, .70, .45, COL[(k * 5 + int(x0)) % 6], .15, .26, 13)
        for x in (x0 + .5, x0 + 1.6): [f.box(x + a, x + a + .004, 2.12, H, .3, C(.35, .28, .18)) for a in (-.1, .1)]; f.cyl(x, .13, 2.0, 2.14, .3, C(.26, .17, .09), lambda k: np.sqrt(np.clip(k, .02, 1)), .1); leaves(f, x, 2.10, .16, .35, C(.055, .18, .045), 80, .34, .024, .2)
    return dict(warm=C(1.06, 1.02, .90), lamps=[(1.2, 2.6, 1., 1.), (3.4, 2.6, 1., 1.), (5.4, 2.6, 1., 1.)], base=.44)
def laundry(b, f):
    wall(b, C(.50, .56, .55), C(.40, .47, .47)); [b.box(x, x + .197, y, y + .097, .03, C(.55, .61, .60) * b.r.uniform(.94, 1.04), edge=.10) for y in np.arange(0, 2.2, .10) for x in np.arange(0, W, .20)]
    b.box(0, W, 2.24, 2.52, .06, C(.04, .16, .30)); b.text(3.2, 2.38, .125, 'WASH   ·   DRY   ·   FOLD', C(.78, .78, .72), z=.07)
    for r, y in enumerate((.06, 1.10)):
        for k in range(8):
            x = .18 + k * .76; b.box(x, x + .72, y, y + 1.0, .5, C(.47, .48, .49) * b.r.uniform(.95, 1.05), 'up', edge=.25); b.box(x + .04, x + .68, y + .84, y + .97, .53, C(.10, .11, .12)); b.box(x + .08, x + .26, y + .875, y + .935, .54, C(.10, .55, .40) * .6, glow=.6); [b.ball(x + q, y + .905, .024, .55, STEEL * 1.3, .5) for q in (.40, .50, .60)]
            b.ball(x + .36, y + .44, .285, .52, STEEL * 1.25, .5); b.ball(x + .36, y + .44, .225, .55, C(.030, .035, .042), .15)
            if (k * 5 + r * 3) % 3: [b.ball(x + .36 + b.r.normal(0, .07), y + .37 + b.r.normal(0, .045), b.r.uniform(.05, .10), .53 + b.r.uniform(0, .01), INK[int(b.r.integers(0, 10))] * .55, .05, .7, .1) for _ in range(9)]
            b.box(x + .585, x + .625, y + .36, y + .52, .60, STEEL * 1.4, edge=.4)
    b.box(1.5, 4.9, .78, .84, 1.6, C(.60, .58, .52), edge=.3); b.box(1.6, 4.8, .10, .78, 1.5, C(.13, .20, .26)); [b.cut([(x - .19, .84), (x + .19, .84), (x + .17, .84 + h), (x - .17, .84 + h)], 1.65, INK[(i * 3 + 1) % 10] * 1.3, sm=3, fold=.05) for i, (x, h) in enumerate(((1.9, .16), (2.4, .24), (3.3, .12), (3.8, .28), (4.5, .18)))]
    for x0, x1 in ((.38, 2.5), (3.9, 6.02)):
        [f.box(x0 + .1 + k * .50, x0 + .52 + k * .50, .42, .48, .5, C(.55, .20, .03), edge=.3) for k in range(4)]; [f.box(x0 + .1 + k * .50, x0 + .52 + k * .50, .52, .92, .45, C(.60, .23, .04), edge=.25) for k in range(4)]; f.box(x0 + .05, x1 - .05, .34, .40, .44, STEEL * .6); [f.box(x, x + .05, 0, .36, .44, STEEL * .6) for x in (x0 + .3, x1 - .4)]
        f.text((x0 + x1) / 2, 1.98, .20, 'COIN LAUNDRY' if x0 < 3 else 'OPEN 6 - 11', C(.74, .76, .74), z=.6, wide=1.8); f.text((x0 + x1) / 2, 1.72, .085, 'drop off service  ·  same day', C(.70, .72, .70), 'liberation/LiberationSerif-Italic.ttf', z=.6, wide=1.5)
    return dict(warm=C(.94, 1.0, 1.0), lamps=[(1.2, 2.7, 1.2, 1.1), (3.2, 2.7, 1.2, 1.1), (5.2, 2.7, 1.2, 1.1)])
def pie(p, x, y, r, z):
    p.ball(x, y, r, z, C(.42, .22, .07), .2, .34, .08); p.ball(x, y + .008, r * .88, z + .01, C(.55, .10, .02), .1, .30, .1); p.ball(x, y + .012, r * .82, z + .02, C(.66, .46, .14), .25, .28, .16); [p.ball(x + np.cos(a) * r * .55 * q, y + .02 + np.sin(a) * r * .15 * q, r * .11, z + .03, C(.40, .05, .02), .3, .5) for a, q in zip(p.r.uniform(0, 6.28, 9), p.r.uniform(.2, 1.1, 9))]
def pizza(b, f):
    wall(b, C(.52, .50, .44), C(.42, .05, .03)); [b.box(x + .10 * (k % 2), x + .10 * (k % 2) + .196, 1.05 + k * .10, 1.146 + k * .10, .03, C(.62, .60, .54) * b.r.uniform(.93, 1.04), edge=.12) for x in np.arange(-.2, W, .20) for k in range(16)]; [b.box(0, W, y, y + .096, .035, C(.44, .05, .03), edge=.1) for y in (1.05, 2.45)]
    b.box(.25, 2.35, .0, 1.98, .7, STEEL * 1.0, 'up', edge=.2); b.box(.35, 2.25, 1.98, 2.62, .6, STEEL * .8, 'up', edge=.2)      # two ovens over one another
    for y in (.62, 1.22): b.box(.42, 2.18, y, y + .46, .74, STEEL * 1.25, 'up', edge=.3); b.box(.58, 2.02, y + .10, y + .34, .76, C(.62, .22, .04), glow=.55); b.box(.55, 2.05, y + .36, y + .39, .80, STEEL * 1.6, edge=.4); pie(b, 1.0, y + .16, .26, .77); pie(b, 1.62, y + .16, .26, .77)
    b.box(2.75, 6.15, 1.62, 2.40, .10, C(.020, .022, .021), edge=.3); b.box(2.72, 6.18, 2.40, 2.44, .12, OAK, 'wood'); b.text(4.45, 2.28, .13, 'PIES & SLICES', C(.72, .20, .08))
    for k, (t, c) in enumerate((('PLAIN   3', 0), ('GRANDMA   4', 0), ('WHITE   4', 0), ('SICILIAN   4', 1), ('GARLIC KNOTS   3', 1), ('CALZONE   8', 1))): b.text(3.6 + c * 1.7, 2.08 - (k % 3) * .15, .075, t, C(.72, .70, .62), 'freefont/FreeSans.ttf')
    counter(b, 2.6, 6.4, .95, 1.0, C(.44, .42, .38), STEEL, 6); b.box(2.6, 6.4, 1.0, 1.42, 1.05, C(.20, .19, .17), edge=.2); b.box(2.6, 6.4, 1.40, 1.44, 1.15, STEEL * 1.4, edge=.4); [pie(b, x, 1.12, .30, 1.10) for x in np.arange(2.98, 6.3, .70)]
    for x in (2.9, 4.4, 5.9): pend(b, x, 2.02, .15, C(.40, .05, .03))
    for x0, x1 in ((.38, 2.5), (3.9, 6.02)):
        f.box(x0, x1, .60, .66, .5, STEEL * 1.2, edge=.3)
        for k in range(6 if x0 < 3 else 4): f.box(x0 + .18, x0 + .66, .66 + k * .055, .71 + k * .055, .5, C(.55, .48, .36) * f.r.uniform(.9, 1.05), edge=.35)
        f.cyl(x0 + .95, .05, .66, .92, .5, C(.40, .06, .03), lambda k: np.clip(1.5 - k, .3, 1), .5); f.cyl(x0 + 1.10, .035, .66, .84, .5, C(.60, .58, .50), None, .5); pot(f, x1 - .30, .66, .11, .16, .5, C(.33, .13, .06)); leaves(f, x1 - .30, .95, .20, .55, C(.06, .17, .03), 60, .12, .045)
        a = np.linspace(-.5, .5, 14); f.text((x0 + x1) / 2, 2.02, .27, 'PIZZA' if x0 < 3 else 'SLICES', C(.66, .07, .03), 'liberation/LiberationSerif-BoldItalic.ttf', z=.6, wide=1.5); f.text((x0 + x1) / 2, 1.76, .085, 'brick oven  ·  since 1961', C(.72, .66, .46), 'liberation/LiberationSerif-Italic.ttf', z=.6, wide=1.4)
    return dict(warm=C(1.15, 1.0, .80), lamps=[(1.2, 2.7, .9, .8), (2.9, 2.1, .9, .8), (4.4, 2.1, .9, .9), (5.9, 2.1, .9, .8)])
def barber(b, f):
    wall(b, C(.22, .30, .28), C(.36, .35, .31)); b.box(0, W, .98, 1.06, .30, C(.62, .60, .55), edge=.3); b.box(0, W, .62, .98, .24, WALNUT * 1.6, 'wood'); [b.box(x, x + .50, .66, .94, .26, WALNUT * 2, 'wood', edge=.4) for x in np.arange(.08, W, .56)]
    for i, x in enumerate((1.05, 3.2, 5.35)):
        b.box(x - .60, x + .60, 1.14, 2.36, .10, OAK, 'wood', edge=.4); q = b.win(x - .54, x + .54, 1.20, 2.30); X, Y = b.xy(q); b.lay(q, np.ones(X.shape), C(.30, .34, .35), .08, .55 + .5 * st(-.5, .6, (Y - 1.75) + (X - x) * .5) + .25 * np.exp(-((X - x) * .8 + (Y - 1.75) - .1) ** 2 / .006))
        [b.ball(x + e * .66, y, .045, .2, C(1.7, 1.35, .85), 0) for e in (-1, 1) for y in (1.3, 1.6, 1.9, 2.2)]; bottles(b, x - .5, x + .5, 1.06, .34, .19, .028); b.box(x + .30, x + .40, 1.06, 1.24, .4, C(.05, .22, .34), glow=.2)
        b.cyl(x, .24, .0, .05, 1.4, STEEL * 1.3, None, .6); b.cyl(x, .05, .05, .42, 1.4, STEEL * 1.4, None, .8); b.box(x - .30, x + .30, .42, .58, 1.45, C(.34, .035, .025), edge=.4); b.cut([(x - .26, .58), (x + .26, .58), (x + .23, 1.14), (x - .23, 1.14)], 1.42, C(.36, .04, .03), sm=4, fold=.07); b.box(x - .13, x + .13, 1.17, 1.33, 1.42, C(.34, .035, .025), edge=.4); [b.box(x + e * .34 - .045, x + e * .34 + .045, .72, .77, 1.5, STEEL * 1.5, edge=.4) for e in (-1, 1)]; b.box(x - .22, x + .22, .14, .20, 1.7, STEEL * 1.4, edge=.4)
    for x0, x1 in ((.38, 2.5), (3.9, 6.02)):
        x = x0 + .22 if x0 < 3 else x1 - .22; f.cyl(x, .075, 1.05, 1.75, .5, C(.62, .60, .56), None, .4); q = f.win(x - .075, x + .075, 1.05, 1.75); X, Y = f.xy(q); p = np.mod(Y * 5.2 + (X - x) * 4.5, 1); sh = .5 + .55 * np.sqrt(np.clip(1 - ((X - x) / .075) ** 2, 0, 1)); f.lay(q, (p < .28) * 1., C(.50, .03, .02), .52, sh, .25); f.lay(q, ((p > .5) & (p < .78)) * 1., C(.03, .09, .34), .52, sh, .25); [f.cyl(x, .095, y, y + .10, .53, STEEL * 1.4, None, .7) for y in (.95, 1.75)]; f.ball(x, 1.90, .07, .52, STEEL * 1.4, .7)
        c = (x0 + x1) / 2; f.text(c, 2.12, .17, 'BARBER' if x0 < 3 else 'HAIRCUTS', C(.70, .52, .20), 'liberation/LiberationSerif-Bold.ttf', z=.6, wide=1.3); f.text(c, 1.90, .075, 'hot towel shaves  ·  walk in', C(.70, .66, .52), 'liberation/LiberationSerif-Italic.ttf', z=.6, wide=1.3)
        [f.box(x0 + .55 + k * .52, x0 + .98 + k * .52, .40, .46, .45, C(.05, .05, .05), edge=.3) for k in range(3)]; [f.box(x0 + .55 + k * .52, x0 + .98 + k * .52, .48, .86, .42, C(.055, .05, .048), edge=.3) for k in range(3)]; f.box(x0 + .5, x1 - .1, .32, .38, .42, STEEL * .9)
    return dict(warm=C(1.10, 1.0, .84), lamps=[(1.05, 2.4, .9, .9), (3.2, 2.4, .9, .9), (5.35, 2.4, .9, .9)])
def diner(b, f):
    wall(b, C(.46, .53, .50), C(.38, .05, .04)); [b.box(x, x + .148, 1.02 + k * .152, 1.168 + k * .152, .03, C(.58, .60, .56) * b.r.uniform(.93, 1.04), edge=.12) for x in np.arange(0, W, .152) for k in range(4)]; b.box(0, W, 1.63, 1.70, .06, STEEL * 1.4, edge=.4)
    b.box(.4, 6.0, 1.80, 2.46, .10, C(.60, .56, .46), glow=.25, edge=.1); [b.box(x - .012, x + .012, 1.80, 2.46, .12, STEEL * .8) for x in (1.8, 3.2, 4.6)]
    for k, t in enumerate(('BURGERS', 'EGGS ALL DAY', 'MALTS', 'PIE & COFFEE')): x = 1.1 + k * 1.4; b.text(x, 2.32, .105, t, C(.45, .04, .03), z=.12, glow=.2, wide=1.2); [b.box(x - .5, x + .5 - .2 * (j % 2), 2.16 - j * .075, 2.175 - j * .075, .12, C(.10, .08, .07), glow=.1, edge=0) for j in range(4)]
    b.box(0, W, .86, .94, .40, STEEL * 1.3, 'wood', edge=.3); b.box(.3, 1.3, .94, 1.52, .42, STEEL * 1.3, 'up', edge=.35); [b.cyl(x, .16, .94, 1.44, .45, STEEL * 1.5, lambda k: np.clip(1.15 - k * .3, 0, 1), .8) for x in (1.65, 2.05)]; b.box(2.6, 4.1, .94, 1.50, .42, STEEL * 1.2, edge=.3); b.box(2.66, 4.04, .98, 1.46, .43, C(.46, .42, .32), glow=.2, edge=.05); [pie(b, x, y, .17, .46) for x in (2.92, 3.36, 3.80) for y in (1.05, 1.28)]; [b.box(2.66, 4.04, y - .05, y - .04, .47, STEEL * 1.5) for y in (1.05, 1.28)]; bottles(b, 4.4, 6.2, .94, .42, .22, .03)
    counter(b, 0, W, 1.02, 1.3, C(.42, .05, .035), C(.62, .60, .55), 8); b.box(0, W, .94, 1.01, 1.36, STEEL * 1.5, edge=.5); [b.box(0, W, y, y + .02, 1.34, STEEL * 1.4) for y in (.30, .42, .54)]
    for x in np.arange(.4, 6.3, .72): b.cyl(x, .17, 0, .04, 1.9, STEEL * 1.2, None, .6); b.cyl(x, .035, .04, .62, 1.9, STEEL * 1.5, None, .8); b.cyl(x, .19, .62, .66, 1.92, STEEL * 1.6, None, .8); b.cyl(x, .185, .66, .76, 1.92, C(.44, .035, .025), lambda k: np.clip(1.1 - k * .22, 0, 1), .5)
    for x in np.arange(.8, 6.4, 1.2): pend(b, x, 2.18, .13, C(.42, .05, .03))
    for x in (.0, 1.6, 3.2, 4.8):      # booths along the glass
        f.cut([(x + .04, .1), (x + .24, .1), (x + .26, 1.02), (x + .06, 1.02)], .6, C(.42, .035, .025), sm=3, fold=.05); f.cut([(x + 1.36, .1), (x + 1.56, .1), (x + 1.54, 1.02), (x + 1.34, 1.02)], .6, C(.42, .035, .025), sm=3, fold=.05); f.box(x + .03, x + .28, 1.0, 1.05, .62, STEEL * 1.4, edge=.4); f.box(x + 1.32, x + 1.57, 1.0, 1.05, .62, STEEL * 1.4, edge=.4); f.box(x + .42, x + 1.18, .72, .765, .66, C(.58, .56, .50), edge=.3); f.box(x + .42, x + 1.18, .70, .725, .67, STEEL * 1.6, edge=.3); f.box(x + .77, x + .83, .1, .70, .5, STEEL); f.cyl(x + .72, .032, .765, .93, .66, C(.46, .04, .02), lambda k: np.where(k > .8, .4, 1.), .4); f.cyl(x + .81, .032, .765, .93, .66, C(.55, .36, .03), lambda k: np.where(k > .8, .4, 1.), .4); f.box(x + .87, x + .97, .765, .90, .65, STEEL * 1.4, edge=.4); f.cyl(x + .56, .045, .765, .85, .66, C(.62, .60, .54), None, .4)
    return dict(warm=C(1.12, 1.0, .83), lamps=[(x, 2.3, .9, .75) for x in np.arange(.8, 6.4, 1.2)])
SE, SI, SA, SB = 'liberation/LiberationSerif-Bold.ttf', 'liberation/LiberationSerif-BoldItalic.ttf', 'liberation/LiberationSans-Bold.ttf', 'freefont/FreeSansBold.ttf'; RD, GR, NV, BK, CRM, YL, WH, GD, TL = C(.40, .030, .020), C(.018, .11, .050), C(.018, .040, .13), C(.022, .022, .024), C(.62, .57, .43), C(.68, .42, .035), C(.66, .65, .62), C(.62, .42, .12), C(.02, .20, .21)
# the signs: for each of the ten shops two names, in the order of the shops (see small.inc), then those that belong to one building
SIGNS = [('CORNER DELI & GROCERY', 'cold beer  ·  hot coffee  ·  sandwiches', SA, YL, RD), ('MARISOL MARKET', 'fruit  ·  vegetables  ·  meats', SI, GR, YL), ('DITMAS HARDWARE', 'keys cut  ·  paint  ·  plumbing', SA, RD, WH), ('FIVE BOLTS SUPPLY', 'tools and house wares', SB, BK, YL), ('PAPER LANE BOOKS', 'used and rare', SE, NV, CRM), ('THE BACK SHELF', 'books bought and sold', SI, CRM, GR), ('BLUE CUP COFFEE', 'roasted here', SE, CRM, NV), ('MORNING LINE CAFE', 'espresso  ·  pastry', SI, BK, GD),
    ('STAVROS TAILOR', 'alterations  ·  dry cleaning', SE, WH, RD), ('NEEDLE & THREAD', 'suits  ·  gowns  ·  zippers', SI, NV, GD), ('QUICK HEEL', 'shoe repair while you wait', SB, YL, BK), ('GRAND SHOE REPAIR', 'leather  ·  luggage  ·  shine', SE, BK, RD * 1.7), ('ROSE & FERN', 'flowers for every day', SI, CRM, RD), ('SUNNY FLORIST', 'weddings  ·  funerals  ·  plants', SA, GR, WH), ('BUBBLE BROS LAUNDROMAT', 'open early  ·  big machines', SA, NV, WH), ('SPIN CITY LAUNDRY', 'drop off  ·  wash  ·  fold', SB, TL, WH),
    ('TONY & LENA PIZZA', 'pies  ·  slices  ·  heros', SI, WH, RD), ('SLICE ON 31ST', 'brick oven', SA, RD, CRM), ('NICK THE BARBER', 'no appointment', SE, BK, WH), ('CLEAN CUT', 'barber shop  ·  est. 1974', SB, WH, NV), ('CASTELLO AUTO REPAIR', 'BRAKES  ·  TIRES  ·  INSPECTION', SA, YL, BK), ('ENGINE 88     LADDER 41', '', SE, RD, GD), ('HARROW & SONS STORAGE', 'SHIPPING    RECEIVING    ALL FREIGHT AT REAR', SA, CRM, BK), ('NORTH SHORE PLUMBING SUPPLY', 'TRADE COUNTER OPEN 6 AM', SB, NV, WH)]
def boards(i):      # eight of them on a page, 6.4 by .8 m each
    pic = np.ones((N, N, 4), np.float32)
    for k in range(8):
        name, small, font, col, ink = SIGNS[i * 8 + k]; p = Pic(900 + i * 8 + k); p.box(0, W, 0, H, 0, col, edge=0); q = p.win(0, W, 0, H); X, Y = p.xy(q); Y = Y * .8 / H; e = np.minimum(np.minimum(X, W - X), np.minimum(Y, .8 - Y)); p.c *= (1 + .10 * p.cloud / .06 * .5 + .04 * p.n)[..., None]; line = np.clip((.007 - np.abs(e - .055)) * 220, 0, 1); p.c = p.c * (1 - line[..., None]) + ink * line[..., None]; p.c *= (1 - .55 * st(.022, .0, e))[..., None]
        sy = H / .8; p.text(3.2, (.47 if small else .40) * sy, (.33 if small else .38) * sy, name, ink, font, z=0, wide=5.7, slim=sy)
        if small: p.text(3.2, .155 * sy, .095 * sy, small, ink * .9 + col * .1, SB if small.isupper() else 'freefont/FreeSans.ttf', z=0, wide=5.2, slim=sy)
        run = nd.gaussian_filter(p.r.random((QY, QX), np.float32), (160, 2)); run = np.clip((run - run.mean()) / run.std(), 0, 3) * st(.0, .8, .8 - Y); p.c = p.c * (1 - .07 * run[..., None]) + C(.10, .08, .06) * .035 * run[..., None]
        im = p.c.reshape(QY // 8, 8, QX // 2, 2, 3).mean((1, 3)); pic[k * 128:(k + 1) * 128, :, :3] = im
    return pic
ALL = [deli, hardware, bookshop, cafe, lobby, tailor, cobbler, florist, laundry, pizza, barber, diner]; PAGES = len(ALL) + len(SIGNS) // 8
def half(a): return (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
def paint(i):
    if i >= len(ALL): return boards(i - len(ALL))
    b, f = Pic(100 + i, CREAMY * .9), Pic(200 + i); s = ALL[i](b, f); B, G = b.done(**s), f.done(**{**s, 'base': s.get('base', .42) + .25}, cutout=True); pic = np.zeros((N, N, 4), np.float32)
    for k, p in enumerate((B, G)): p = p.copy(); p[..., :3] *= p[..., 3:]; q = (p[:, ::2] + p[:, 1::2]) / 2; q = (q[::2] + q[1::2]) / 2; pic[k * N // 2:(k + 1) * N // 2] = q      # each metre is 160 dots across and 183 up
    return pic      # colour already times how much of it is there
if __name__ == '__main__':
    out = sys.argv[1]; show = sys.argv[2] if len(sys.argv) > 2 else None
    with ProcessPoolExecutor(4) as pool: pics = list(pool.map(paint, range(PAGES)))
    if show:
        for i, p in enumerate(pics[:len(ALL)]): B, G = p[:N // 2, :, :3], p[N // 2:]; c = np.vstack([B, B * .8 * (1 - G[..., 3:]) + G[..., :3]]); Image.fromarray((np.clip(srgb(c), 0, 1) * 255).astype(np.uint8)).save(f'{show}/shop{i}.png')
    if show: [Image.fromarray((np.clip(srgb(p[..., :3]), 0, 1) * 255).astype(np.uint8)).save(f'{show}/sign{i}.png') for i, p in enumerate(pics[len(ALL):])]
    M = []
    for p in pics:
        r = [p]
        while r[-1].shape[0] > 4: r.append(half(r[-1]))
        M.append([np.concatenate([srgb(np.clip(x[..., :3], 0, 1)), x[..., 3:]], -1)[::-1] for x in r])
    def squeeze(a): n = a.shape[0]; ctx = ac.ASTCContext(ac.ASTCConfig(ac.ASTCProfile.LDR_SRGB, 6, 6, 1, 60), 1); return ctx.compress(ac.ASTCImage(ac.ASTCType.U8, n, n, 1, (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8).copy(order='C').tobytes()), ac.ASTCSwizzle.from_str('RGBA'))
    with open(out, 'wb') as f, ThreadPoolExecutor(4) as pool:
        f.write(b'SHOP' + struct.pack('<iii', N, PAGES, len(M[0])))
        for l in range(len(M[0])): [f.write(z) for z in pool.map(squeeze, [m[l] for m in M])]
        print(f.tell() / 1e6, 'MB')
