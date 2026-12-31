#!/usr/bin/env python3
"""Paints the murals of the city and adds them to model/ads.bin, behind the 24 pictures of ads.py (run it after that one; run again, it replaces its own).

usage: murals.py <model/ads.bin> [folder for previews]
"""
import sys, os, struct, math
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ads import text, fit, N
import astc_encoder as ac
from concurrent.futures import ThreadPoolExecutor
W, H, FIRST = 2048, 1024, 24; M_ = 1024      # a mural is square and M_ dots wide; the old sign is painted W by H
Y, X = np.mgrid[0:M_, 0:M_].astype(np.float32); X = (X + .5) / M_; Y = (Y + .5) / M_      # from the upper left, 0 to 1
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * t
def C(*c): return np.array(c, np.float32) / 255
def noise(f, seed, oct=4, x=None, y=None):      # soft clouds, 0 to 1
    x = X if x is None else x; y = Y if y is None else y; r = np.zeros_like(x); a, n = 1., 0.
    for o in range(oct):
        g = np.random.default_rng(seed * 31 + o).uniform(0, 1, (64, 64)).astype(np.float32); u, v = x * f * 2 ** o, y * f * 2 ** o; i, j = np.floor(u).astype(int), np.floor(v).astype(int); fu, fv = u - i, v - j; fu, fv = fu * fu * (3 - 2 * fu), fv * fv * (3 - 2 * fv); G = lambda a, b: g[(j + b) & 63, (i + a) & 63]
        r += a * mix(mix(G(0, 0), G(1, 0), fu), mix(G(0, 1), G(1, 1), fu), fv); n += a; a *= .5
    return r / n
def over(im, col, a): return im + (col - im) * (a[..., None] if a.ndim == 2 else a)
def grad(t, *cs): t = np.clip(t, 0, 1) * (len(cs) - 1); i = np.minimum(t.astype(int), len(cs) - 2); cs = np.stack(cs); return mix(cs[i], cs[i + 1], (t - i)[..., None])
def petal(im, cx, cy, a, L, k, base, tip, shade=1.):      # one petal with its hollow, its veins, a light edge, and the shadow it throws
    m = L * 1.15; x0, x1, y0, y1 = [int(np.clip(v * M_, 0, M_)) for v in (cx - m, cx + m, cy - m, cy + m)]
    if x1 <= x0 or y1 <= y0: return
    x, y, q = X[y0:y1, x0:x1] - cx, Y[y0:y1, x0:x1] - cy, im[y0:y1, x0:x1]; c, s = math.cos(a), math.sin(a)
    for ox, soft in ((.035 * L, 1), (0, 0)):
        xx, yy = x - ox * .6, y - ox; u, v = (xx * c + yy * s) / L, (-xx * s + yy * c) / L; w = k * np.clip(np.sin(np.pi * np.clip(u, 0, 1) ** .72), 0, 1) ** .75 + 1e-4; e = np.abs(v) / w; px = 1.6 / (M_ * L * k)
        if soft: q[:] = over(q, q * .35, (1 - ss(.80, 1.12, e)) * ss(0, .08, u) * (1 - ss(.94, 1.04, u)) * .75)
        else:
            z = np.sign(v) * e; l = .60 + .55 * ss(.05, .95, u) - .30 * (1 - ss(0, .22, np.abs(v) / w)) + .16 * z * (-s * .4 + c * -.9) + .05 * np.sin(z * 17 + u * 3); col = mix(base, tip, ss(.0, 1., u)[..., None]) * (l * shade)[..., None] + (ss(.80, .97, e) * .20 * ss(.3, .9, u))[..., None]
            q[:] = over(q, np.clip(col, 0, 1), (1 - ss(1 - px, 1 + px, e)) * (u > 0) * (u < 1))
def dahlia(im, cx, cy, r, base, tip, seed):
    g = np.random.default_rng(seed); a0 = g.uniform(0, 6)
    for ring, (l, n) in enumerate(((1, 15), (.84, 14), (.68, 13), (.52, 11), (.37, 9), (.23, 7))):
        for i in range(n): petal(im, cx, cy, a0 + ring * .37 + i * 2 * math.pi / n + g.uniform(-.05, .05), r * l * g.uniform(.95, 1.04), .24 + .03 * ring, base, tip, .80 + .05 * ring)
    d = np.hypot(X - cx, Y - cy) / r; im[:] = over(im, grad(d / .10, C(255, 226, 120), C(214, 140, 40), C(90, 46, 22)), 1 - ss(.085, .10, d))
def leaf(im, cx, cy, a, L, dark, light): petal(im, cx, cy, a, L, .20, dark, light, .95)
def garden():
    im = grad(Y * .6 + .4 * noise(3, 5), C(16, 26, 52), C(24, 52, 70), C(12, 30, 44)); g = np.random.default_rng(4)
    for _ in range(150): leaf(im, g.uniform(-.05, 1.05), g.uniform(-.05, 1.05), g.uniform(0, 6.28), g.uniform(.14, .30), *((C(10, 58, 50), C(56, 150, 104)) if g.uniform() < .6 else (C(20, 44, 74), C(66, 132, 160))))
    for k, (x, y, r, b, t) in enumerate(((.14, .16, .20, C(126, 28, 74), C(250, 150, 170)), (.90, .20, .19, C(196, 84, 20), C(255, 214, 110)), (.10, .80, .22, C(190, 70, 24), C(255, 190, 96)), (.88, .86, .23, C(120, 24, 80), C(246, 130, 178)), (.62, .10, .13, C(170, 160, 150), C(255, 250, 240)), (.34, .94, .14, C(60, 50, 130), C(176, 160, 250)), (.50, .50, .37, C(150, 14, 36), C(255, 112, 92)))): dahlia(im, x, y, r, b, t, 20 + k)
    return im
def astronaut():      # somebody in a helmet, the city in the glass of it, flowers round the collar
    n = noise(2.2, 8, 5); im = grad(.15 + Y * .55 + .5 * (n - .5), C(20, 14, 58), C(74, 30, 112), C(214, 66, 120), C(255, 150, 96)); g = np.random.default_rng(3)
    for _ in range(260): x, y, r = g.uniform(), g.uniform(0, .7), g.uniform(.0008, .0030); x0, y0 = int(x * M_), int(y * M_); q = np.s_[max(0, y0 - 12):y0 + 12, max(0, x0 - 12):x0 + 12]; im[q] = over(im[q], C(255, 244, 226), np.exp(-((X[q] - x) ** 2 + (Y[q] - y) ** 2) / r ** 2))
    d = np.hypot(X - .80, Y - .17); im = over(im, grad(np.clip((X - .72) * 5, 0, 1) * .5 + .5 * noise(9, 6), C(255, 226, 168), C(236, 150, 110), C(150, 70, 110)), 1 - ss(.118, .121, d)); im = im + (np.exp(-np.maximum(d - .12, 0) * 16) * .16 * (d > .12))[..., None] * C(255, 200, 150)
    # the suit: shoulders, the ring of the neck, straps
    sh = np.abs(X - .5) / .47; top = .80 + .20 * np.clip(sh, 0, 1) ** 2.4; a = ss(top - .002, top + .002, Y) * (sh < 1.02); l = .50 + .5 * np.clip(1 - np.abs(X - .36) * 1.5, 0, 1) + .10 * np.sin((Y - top) * 74 + np.abs(X - .5) * 13) - .35 * ss(.0, .20, Y - top); im = over(im, C(236, 232, 226) * l[..., None], a)
    for s_ in (-1, 1): b = np.abs(X - .5 - s_ * (.20 + (Y - .8) * .25)); im = over(im, C(232, 92, 48) * (.7 + .5 * (1 - b / .026))[..., None], a * (1 - ss(.024, .027, b)))
    e = np.hypot((X - .5) / .27, (Y - .79) / .062); im = over(im, C(150, 156, 170) * (.45 + .75 * np.clip(1.1 - np.abs(X - .40) * 2.6, 0, 1))[..., None], 1 - ss(.99, 1.01, e)); im = over(im, C(40, 44, 58), 1 - ss(.86, .88, e))
    # the helmet and its glass
    x, y = (X - .5) / .305, (Y - .485) / .315; r = np.hypot(x, y); z = np.sqrt(np.clip(1 - r * r, 0, 1)); l = np.clip(-.50 * x - .55 * y + .67 * z, 0, 1); im = over(im, C(244, 240, 234) * (.26 + .86 * l)[..., None] + C(255, 120, 130) * (.25 * (1 - z) ** 2 * ss(0, .5, x))[..., None], 1 - ss(.995, 1.005, r))
    vx, vy = x / .80, (y + .02) / .72; p = (np.abs(vx) ** 2.7 + np.abs(vy) ** 2.7) ** (1 / 2.7); im = over(im, C(206, 158, 66) * (.5 + .8 * l)[..., None], 1 - ss(1.07, 1.085, p)); bx, by = vx * (1 + .22 * vy * vy), vy * (1 + .28 * vx * vx)
    gl = grad((by + 1) * .52, C(18, 26, 78), C(70, 60, 160), C(236, 104, 120), C(255, 196, 110)); h = np.random.default_rng(12)
    for lay, (q, c0, c1) in enumerate(((22, C(122, 60, 130), C(196, 96, 130)), (15, C(48, 34, 92), C(92, 54, 122)), (10, C(16, 18, 52), C(40, 30, 78)))):
        i = np.floor((bx + 1.2) * q / 2).astype(int); tall = h.uniform(.1, .74 - .13 * lay, 64); roof = .52 + .12 * lay - tall[i % 64]; fx = (bx + 1.2) * q / 2 - i; gl = over(gl, mix(c0, c1, np.clip(fx, 0, 1)[..., None]), ss(-.006, .006, by - roof)); win = (np.abs(np.mod(fx * 5, 1) - .5) < .27) * (np.abs(np.mod(by * 34, 1) - .5) < .27) * (h.uniform(0, 1, (64, 64))[np.floor(by * 34).astype(int) % 64, (i * 5 + np.floor(fx * 5).astype(int)) % 64] > .55) * (by > roof + .03) * (fx > .1) * (fx < .9); gl = over(gl, C(255, 212, 130), win * .85)
    gl = gl * (1 - .55 * ss(.72, 1., p))[..., None]; gl = gl + (np.exp(-(((vx + .52) / .10) ** 2 + ((vy + .20) / .42) ** 2) ** 1.4) * .62)[..., None] + (np.exp(-(((vx + .30) / .045) ** 2 + ((vy + .52) / .16) ** 2) ** 1.4) * .4)[..., None]; im = over(im, np.clip(gl, 0, 1), 1 - ss(.99, 1.005, p))
    for k, (cx, cy, r, b, t) in enumerate(((.10, .93, .17, C(150, 18, 50), C(255, 120, 110)), (.90, .95, .18, C(200, 90, 20), C(255, 214, 110)), (.29, 1.0, .13, C(70, 50, 150), C(180, 170, 255)), (.70, 1.01, .13, C(160, 30, 90), C(255, 160, 190)))):
        for i in range(7): leaf(im, cx, cy, -2.8 + i * .42, r * 1.5, C(8, 60, 60), C(60, 170, 130))
        dahlia(im, cx, cy, r, b, t, 60 + k)
    return im
def ribbons():      # bands of colour that roll over one another
    wx, wy = noise(1.6, 21, 3), noise(1.6, 22, 3); f = noise(1.25, 23, 3, X + .75 * wx, Y * .8 + .75 * wy) * 1.0 + .55 * X - .25 * Y; f = (f - f.min()) / (f.max() - f.min()) * 13; i = np.floor(f).astype(int); u = f - i
    P = np.stack([C(18, 34, 88), C(24, 110, 160), C(70, 200, 196), C(250, 238, 214), C(255, 190, 70), C(244, 104, 62), C(214, 40, 86), C(110, 30, 110)]); c = P[(i * 3) % 8]; l = .52 + .62 * np.sin(np.pi * np.clip(u, 0, 1) ** .62) - .42 * ss(.72, 1., u); im = np.clip(c * l[..., None] + (.32 * np.exp(-((u - .30) / .07) ** 2))[..., None], 0, 1)
    gy, gx = np.gradient(f); w = np.hypot(gx, gy) + 1e-5; return over(im, C(12, 16, 40), 1 - ss(1.2, 2.6, np.minimum(u, 1 - u) / w))
def koi():      # two carp from above, each of its scales painted
    n = noise(3, 31, 4); im = grad(.5 * Y + .6 * n, C(4, 40, 62), C(8, 92, 104), C(24, 150, 140)); v = noise(5, 33, 3, X + .12 * noise(4, 34, 2), Y); im = im + (np.exp(-np.abs(v - .5) * 46) * .20)[..., None] * C(170, 255, 236); g = np.random.default_rng(6)
    def pad(cx, cy, r, a):
        d, t = np.hypot(X - cx, Y - cy) / r, np.angle(np.exp(1j * (np.arctan2(Y - cy, X - cx) - a))); sh = np.hypot(X - cx - .02, Y - cy - .03) / r; im[:] = over(im, im * .4, (1 - ss(.9, 1.1, sh)) * .8); im[:] = over(im, grad(d * .8 + .2 * noise(12, 40), C(150, 206, 96), C(60, 150, 76), C(18, 88, 62)) * (.82 + .18 * np.cos(t * 22))[..., None], (1 - ss(.99, 1.01, d)) * ss(.12, .15, np.abs(t)))
    def fish(cx, cy, k, a, base, spot, seed):
        S = np.linspace(0, 1, 90); px = (S - .45) * 1.0; py = .11 * np.sin(S * 5.2 + .6); c, s = math.cos(a), math.sin(a); P = np.stack([cx + (px * c - py * s) * k, cy + (px * s + py * c) * k], 1); T = np.gradient(P, axis=0); T /= np.hypot(*T.T)[:, None]; R = k * .115 * np.sin(np.pi * np.clip(S * .97 + .03, 0, 1) ** .58) ** .8 + .004
        for off in (1, 0):
            best = np.full(X.shape, 9., np.float32); tt = np.zeros_like(X); sd = np.zeros_like(X); xx, yy = X - off * .025, Y - off * .045
            for q in range(90): dx, dy = xx - P[q, 0], yy - P[q, 1]; d = np.hypot(dx, dy) / R[q]; m = d < best; best = np.where(m, d, best); tt = np.where(m, S[q], tt); sd = np.where(m, (-dx * T[q, 1] + dy * T[q, 0]) / R[q], sd)
            if off: im[:] = over(im, im * .30, (1 - ss(.8, 1.35, best)) * .85); continue
            for t0, e, L, w in ((.26, 1, .30, .9), (.26, -1, .30, .9), (.58, 1, .17, .8), (.58, -1, .17, .8), (.97, .55, .30, .22), (.97, -.5, .30, .22), (.97, .12, .25, .2)):
                q = int(t0 * 89); b = math.atan2(T[q, 1], T[q, 0]) + (e * 1.0 if t0 < .9 else e); petal(im, P[q, 0], P[q, 1], b, k * L, .26 if t0 < .9 else .18, base * .75, np.clip(base * 1.15, 0, 1), .95)
            z = np.sqrt(np.clip(1 - sd * sd, 0, 1)); pt = ss(.50, .56, noise(5.5 / k, seed, 3, xx, yy)); col = mix(np.broadcast_to(base, im.shape), spot, (pt * (tt < .93))[..., None]); u, w = tt * 34, np.arcsin(np.clip(sd, -1, 1)) * 5.2; row = np.floor(u); r = np.hypot(u - row - .1, np.mod(w + .5 * np.mod(row, 2), 1) - .5); col = col * (1 - .30 * ss(.42, .60, r) * (tt > .20) * (tt < .92))[..., None]; l = .34 + .74 * z - .22 * sd * (c * .8); col = np.clip(col * l[..., None] + (.38 * np.exp(-((sd + .28) / .13) ** 2) * (tt > .03) * (tt < .9))[..., None], 0, 1); im[:] = over(im, col, 1 - ss(.97, 1.03, best))
            for e in (-1, 1): q = 6; ex, ey = P[q, 0] - T[q, 1] * e * R[q] * .62, P[q, 1] + T[q, 0] * e * R[q] * .62; d = np.hypot(X - ex, Y - ey) / k; im[:] = over(im, C(14, 14, 20), 1 - ss(.0125, .0145, d)); im[:] = over(im, C(255, 255, 255), 1 - ss(.003, .005, np.hypot(X - ex + .003, Y - ey + .004) / k))
    pad(.12, .12, .15, .8); pad(.90, .90, .17, 3.6); pad(.94, .10, .10, 2.2); fish(.40, .36, .78, .55, C(250, 240, 228), C(226, 58, 26), 71); fish(.60, .70, .74, 3.55, C(255, 168, 50), C(200, 50, 20), 72); pad(.10, .92, .13, 5.4); return im
def edt(m, far=20):      # how far each dot that is set lies from one that is not, up to far
    r = np.where(m, float(far), 0.).astype(np.float32); g = [(x, y, math.hypot(x, y)) for y in range(-far, far + 1) for x in range(-far, far + 1) if 0 < math.hypot(x, y) < far]
    edge = m & ~(np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)); ys, xs = np.nonzero(edge)
    for x, y, d in g: v, u = np.clip(ys + y, 0, M_ - 1), np.clip(xs + x, 0, M_ - 1); r[v, u] = np.minimum(r[v, u], d + .5)
    return np.where(m, r, 0)
def words():      # letters as big as a floor, a morning in them
    a = np.arctan2(Y - 1.05, X - .5); im = grad(.5 + .5 * np.sin(a * 26), C(20, 30, 92), C(34, 60, 150)); im = over(im, C(250, 110, 90), (np.hypot(np.mod(X * 46, 1) - .5, np.mod(Y * 46, 1) - .5) < .46 * np.clip(Y * 1.1 - .15, 0, 1)) * .9); K = Image.new('L', (M_, M_), 0); I = Image.new('RGB', (M_, M_))
    for y, t in ((.24, 'NEW'), (.68, 'YORK')): text(I, (M_ * .47, M_ * y), t, 'black', min(fit(t, 'black', M_ * .80), 470), (255, 255, 255), 'mm')
    m = np.asarray(I)[..., 0] > 127; out = np.zeros_like(m); N_ = 66
    for k in range(N_, 0, -1): o = np.roll(np.roll(m, k, 0), k, 1); f = k / N_; im = over(im, mix(C(255, 120, 60), C(110, 14, 70), f), o.astype(np.float32)); out |= o
    ring = edt(~(m | out)); im = over(im, C(250, 244, 232), (1 - ss(11, 13, ring)) * (~(m | out))); din = edt(m); y = np.where(Y < .46, (Y - .06) / .36, (Y - .50) / .36); face = grad(y, C(255, 246, 200), C(255, 206, 90), C(250, 120, 80), C(196, 40, 120), C(90, 30, 140)); hill = .62 + .10 * np.sin(X * 19) + .05 * np.sin(X * 43 + 1); face = over(face, grad((y - hill) * 3, C(60, 26, 110), C(24, 16, 70)), ss(-.005, .005, y - hill)); gy, gx = np.gradient(np.minimum(din, 16.)); face = np.clip(face * (1 + .55 * (gx + gy) * (din < 15))[..., None], 0, 1); return over(im, face, m.astype(np.float32))
def ghost():      # a sign painted a hundred years ago, most of it gone
    im = Image.new('RGB', (W, H), (52, 46, 42)); d = ImageDraw.Draw(im); w = (206, 196, 172); d.rectangle([34, 34, W - 34, H - 34], outline=w, width=14); text(im, (W / 2, 210), 'BREMER & SONS', 'serifb', fit('BREMER & SONS', 'serifb', W * .84), w, 'mm'); d.rectangle([34, 350, W - 34, 640], fill=(150, 116, 58)); text(im, (W / 2, 495), 'PIANOS', 'slab', 300, (44, 36, 30), 'mm', .12); text(im, (W / 2, 750), 'UPRIGHT  AND  GRAND', 'serifb', 120, w, 'mm', .04); text(im, (W / 2, 905), 'FACTORY AND WAREROOMS   EST. 1889', 'serifb', 74, w, 'mm', .06); return im
def worn(a, k, big=1.):      # paint on a wall: rain, dust, and how much of it still holds (the last channel). The bricks are the wall's own: the game lays the paint over them
    h, w = a.shape[:2]; n = lambda s, q: np.asarray(Image.fromarray(np.random.default_rng(q).uniform(0, 255, (max(2, h // s), max(2, w // s))).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255
    run = np.asarray(Image.fromarray(np.random.default_rng(9).uniform(0, 255, (6, w // 16)).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255; a = np.clip(a * (.90 + .16 * n(150, 6) - .06 * run)[..., None], 0, 1); hold = 1 - np.clip((n(4, 1) * .35 + n(18, 2) * .35 + n(90, 3) * .5 - (1.02 - k)) * 7, 0, 1); return np.dstack([a, hold])
def sizes(a):      # smaller and smaller, the holes with them
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA'); a = np.dstack([np.asarray(im.convert('RGB').resize((N, N), Image.LANCZOS)), np.asarray(im.getchannel('A').resize((N, N), Image.LANCZOS))]).astype(np.float32)[::-1] / 255; c, h = a[..., :3], a[..., 3:]; x = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); r = []
    while True:
        r.append(np.dstack([np.where(x <= .0031308, x * 12.92, 1.055 * np.clip(x, 0, None) ** (1 / 2.4) - .055), h]).astype(np.float32))
        if x.shape[0] <= 4: return r
        x, h = [(q[::2, ::2] + q[1::2, ::2] + q[::2, 1::2] + q[1::2, 1::2]) / 4 for q in (x, h)]
if __name__ == '__main__':
    out = sys.argv[1]; show = sys.argv[2] if len(sys.argv) > 2 else None; A = [worn(f(), k) for f, k in ((garden, .06), (astronaut, .05), (ribbons, .07), (koi, .06), (words, .08))] + [worn(np.asarray(ghost(), np.float32) / 255, .34)]
    if show: os.makedirs(show, exist_ok=True); [Image.fromarray((np.clip(a[..., :3] * a[..., 3:] + (1 - a[..., 3:]) * .45, 0, 1) * 255).astype(np.uint8)).save(os.path.join(show, f'mural{k}.png')) for k, a in enumerate(A)]
    b = open(out, 'rb').read(); n, layers, levels, B = struct.unpack('<iiii', b[4:20]); assert n == N; at = 20; old = []
    for m in range(levels): q = ((n >> m) + B - 1) // B; z = q * q * 16; old.append(b[at:at + z * FIRST]); at += z * layers
    def squeeze(a): k = a.shape[0]; ctx = ac.ASTCContext(ac.ASTCConfig(ac.ASTCProfile.LDR, B, B, 1, 60), 1); return ctx.compress(ac.ASTCImage(ac.ASTCType.U8, k, k, 1, (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8).copy(order='C').tobytes()), ac.ASTCSwizzle.from_str('RGBA'))
    M = [sizes(a) for a in A]
    with ThreadPoolExecutor(4) as pool: new = [list(pool.map(squeeze, [m[k] for m in M])) for k in range(levels)]
    with open(out, 'wb') as f: f.write(b'ADS1' + struct.pack('<iiii', N, FIRST + len(A), levels, B)); [(f.write(o), [f.write(l) for l in l_]) for o, l_ in zip(old, new)]; print(FIRST + len(A), 'pictures', f.tell() / 1e6, 'MB')
