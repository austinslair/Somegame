#!/usr/bin/env python3
"""Paints what the screens and billboards show (src/ads.cpp) and packs it for the headset: model/ads.bin. Every brand, film, play and number is made up.

usage: ads.py <model/ads.bin> [folder for previews]
needs numpy, pillow and astc-encoder-py. The four photographs beside this file were taken in the game itself (test/picture.cpp, HANDS=47); the things for sale are little scenes traced here.
"""
import sys, os, struct, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); N = 1024
O, T = '/usr/share/fonts/opentype/inter/', '/usr/share/fonts/truetype/'
FONT = dict(black=O + 'InterDisplay-Black.otf', blacki=O + 'InterDisplay-BlackItalic.otf', bold=O + 'InterDisplay-Bold.otf', med=O + 'InterDisplay-Medium.otf', light=O + 'InterDisplay-Light.otf', thin=O + 'InterDisplay-Thin.otf', serif=T + 'liberation/LiberationSerif-Regular.ttf', serifb=T + 'liberation/LiberationSerif-Bold.ttf', serifi=T + 'liberation/LiberationSerif-Italic.ttf', slab=T + 'crosextra/Caladea-Bold.ttf', slabi=T + 'crosextra/Caladea-BoldItalic.ttf', cond=T + 'liberation/LiberationSansNarrow-Bold.ttf')
def font(n, h): return ImageFont.truetype(FONT[n], int(h))
def photo(n, w, h, at=.5, zoom=1.):      # cut to fit
    p = Image.open(os.path.join(HERE, n + '.jpg')).convert('RGB'); k = max(w / p.width, h / p.height) * zoom; p = p.resize((round(p.width * k), round(p.height * k)), Image.LANCZOS); x = int((p.width - w) * at); y = int((p.height - h) * .5); return p.crop((x, y, x + w, y + h))
def wash(w, h, a, b, way=(0, 1), mid=None):      # from one colour to another
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); t = np.clip((x / w - .5) * way[0] + (y / h - .5) * way[1] + .5, 0, 1)[..., None]; a, b = np.array(a, np.float32), np.array(b, np.float32); c = a * (1 - t) + b * t
    if mid: m = np.array(mid, np.float32); c = np.where(t < .5, a * (1 - 2 * t) + m * 2 * t, m * (2 - 2 * t) + b * (2 * t - 1))
    return Image.fromarray(np.clip(c, 0, 255).astype(np.uint8))
def glow(im, cx, cy, r, col, k=1.):      # light added round a spot
    h, w = im.height, im.width; y, x = np.mgrid[0:h, 0:w].astype(np.float32); g = np.exp(-(((x - cx) ** 2 + (y - cy) ** 2) / r ** 2))[..., None] * k; return Image.fromarray(np.clip(np.asarray(im, np.float32) + g * np.array(col, np.float32), 0, 255).astype(np.uint8))
def text(im, xy, s, f, h, col, anchor='la', space=0., shade=None, wide=1.):      # space: more room between the letters, in heights
    f = font(f, h); d = ImageDraw.Draw(im); ws = [f.getlength(c) for c in s]; W = f.getlength(s) if not space else sum(ws) + space * h * (len(s) - 1); x = xy[0] - (W / 2 if anchor[0] == 'm' else W if anchor[0] == 'r' else 0); y = xy[1]
    def go(dr, dx, dy, c):
        if not space: dr.text((x + dx, y + dy), s, font=f, fill=c, anchor='l' + anchor[1]); return
        q = x + dx
        for ch, w in zip(s, ws): dr.text((q, y + dy), ch, font=f, fill=c, anchor='l' + anchor[1]); q += w + space * h
    if shade: m = Image.new('L', im.size, 0); go(ImageDraw.Draw(m), 0, h * .03, 255); m = m.filter(ImageFilter.GaussianBlur(h * .09)); im.paste(Image.new('RGB', im.size, shade), (0, 0), m.point(lambda v: int(v * .75))); d = ImageDraw.Draw(im)
    go(d, 0, 0, col); return W
def fit(s, f, w):      # the height at which a line is so wide
    return 100 * w / font(f, 100).getlength(s)
def put(im, rgba, cx, cy, h, shade=0.):      # something traced, standing at a spot
    a = Image.fromarray(rgba); w = round(a.width * h / a.height); a = a.resize((w, round(h)), Image.LANCZOS); x, y = round(cx - w / 2), round(cy - h / 2)
    if shade: m = Image.new('L', im.size, 0); m.paste(a.getchannel('A'), (x + round(h * .02), y + round(h * .03))); m = m.filter(ImageFilter.GaussianBlur(h * .035)); im.paste(Image.new('RGB', im.size, (0, 0, 0)), (0, 0), m.point(lambda v: int(v * shade)))
    im.paste(a, (x, y), a)

# ------------------------------------------------------------------ things for sale, traced: shapes as distances, a studio round them
ln = lambda p: np.sqrt((p * p).sum(-1)); vec = lambda *v: np.array(v, np.float32); nrm = lambda p: p / np.maximum(ln(p), 1e-9)[..., None]
def cyl(p, r, h, e=.02): a = np.hypot(p[..., 0], p[..., 2]) - r + e; b = np.abs(p[..., 1]) - h + e; return np.minimum(np.maximum(a, b), 0) + np.hypot(np.maximum(a, 0), np.maximum(b, 0)) - e
def box(p, s, e=.02): q = np.abs(p) - vec(*s) + e; return ln(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - e
def torus(p, R, r, ax=1): i, j = [k for k in range(3) if k != ax]; return np.hypot(np.hypot(p[..., i], p[..., j]) - R, p[..., ax]) - r
def turn(p, a, ax=1): c, s = math.cos(a), math.sin(a); i, j = [k for k in range(3) if k != ax]; q = p.copy(); q[..., i] = c * p[..., i] - s * p[..., j]; q[..., j] = s * p[..., i] + c * p[..., j]; return q
def near(*L): d = np.stack([l[0] for l in L]); k = d.argmin(0); return d.min(0), np.array([l[1] for l in L])[k]
def studio(d):      # a dark room with two tall soft lamps, one overhead and a warm floor
    x, y, z = d[..., 0], d[..., 1], d[..., 2]; soft = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1); s = .10 + .22 * soft(-1, 1, y); s = s + 3.2 * soft(.05, .0, np.abs(x + .72) - .13) * soft(-.45, -.3, y) * (z > -.3) + 1.7 * soft(.05, 0, np.abs(x - .82) - .08) * soft(-.5, -.3, y) * (z > -.4) + 2.4 * soft(.80, .90, y); return s
def trace(scene, paint, w=620, h=760, eye=(0, .5, 5), at=(0, 0, 0), wide=.42):      # paint(k, p, n) gives colour, how much it mirrors, how rough
    eye, at = vec(*eye), vec(*at); f = nrm(at - eye); r = nrm(np.cross(f, vec(0, 1, 0))); u = np.cross(r, f); A = 2; H, W = h * A, w * A; y, x = np.mgrid[0:H, 0:W].astype(np.float32); x = (x + .5 - W / 2) / H * 2 * wide; y = -(y + .5 - H / 2) / H * 2 * wide; d = nrm(f + x[..., None] * r + y[..., None] * u).reshape(-1, 3); t = np.full(len(d), max(np.linalg.norm(at - eye) - 2.2, .1), np.float32); live = np.arange(len(d)); hit = np.zeros(len(d), bool)
    for _ in range(90):
        q = scene(eye + d[live] * t[live, None])[0]; t[live] += q * .85; ok = q < .0012; hit[live[ok]] = True; live = live[~ok & (t[live] < 9)]
        if not len(live): break
    i = np.nonzero(hit)[0]; p = eye + d[i] * t[i, None]; e = .002; D = lambda q: scene(q)[0]; n = nrm(np.stack([D(p + vec(*(e if k == j else 0 for j in range(3)))) - D(p - vec(*(e if k == j else 0 for j in range(3)))) for k in range(3)], -1)); k = scene(p)[1]; col, mir, rough = paint(k, p, n)
    sun = nrm(vec(-.55, .75, .6)); sh = np.ones(len(i), np.float32); m = np.full(len(i), .03, np.float32)
    for _ in range(26): q = D(p + n * .01 + sun * m[:, None]); sh = np.minimum(sh, np.clip(9 * q / m, 0, 1)); m += np.clip(q, .02, .25)
    ao = np.ones(len(i), np.float32)
    for s in (.05, .14, .3): ao -= np.clip(s - D(p + n * s), 0, 1) * .9 / (1 + 4 * s)
    ao = np.clip(ao, .15, 1); v = d[i]; ref = v - 2 * (v * n).sum(-1, keepdims=True) * n; fr = (1 - np.abs((v * n).sum(-1))) ** 5; en = sum(studio(nrm(ref + rough[:, None] * vec(*o))) for o in ((0, 0, 0), (.6, 0, 0), (-.6, 0, 0), (0, .6, 0), (0, -.6, 0))) / 5
    dif = .30 + .22 * n[:, 1] + 1.15 * np.clip((n * sun).sum(-1), 0, 1) * sh; F = np.clip(mir + (1 - mir) * fr, 0, 1); metal = mir > .5; c = col * (dif * ao * np.where(metal, .25, 1))[:, None] + np.where(metal[:, None], col, 1.) * (en * F * (.45 + .55 * ao))[:, None]
    out = np.zeros((H * W, 4), np.float32); c = np.clip(c, 0, None); c = c * (1 + c * .18) / (1 + c * .55); out[i, :3] = np.clip(c * 1.25, 0, 1) ** (1 / 2.2); out[i, 3] = 1; out = out.reshape(H, W, 4); a = out.reshape(h, A, w, A, 4).mean((1, 3)); a[..., :3] /= np.maximum(a[..., 3:], 1e-4); return (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
def lab(img, u, v): a = np.asarray(img.convert('RGB'), np.float32) / 255; h, w = a.shape[:2]; return a[np.clip(((1 - v) * h).astype(int), 0, h - 1), np.clip((u * w).astype(int), 0, w - 1)] ** 2.2
def can(col, col2, name):
    L = wash(1400, 900, col, col2, (0, 1)); d = ImageDraw.Draw(L)
    for k in range(9): d.polygon([(k * 180 - 260, 900), (k * 180 - 200, 900), (k * 180 + 160, 0), (k * 180 + 60, 0)], fill=tuple(min(255, int(c * 1.12 + 10)) for c in col))
    for x in (350, 1050): text(L, (x, 400), name, 'blacki', fit(name, 'blacki', 560), (255, 255, 255), 'mm', shade=(40, 0, 0)); text(L, (x, 560), 'SPARKLING ORANGE' if col[0] > 150 else 'SPARKLING LIME', 'bold', 44, (255, 240, 200), 'mm', .12); text(L, (x, 790), '12 FL OZ', 'med', 34, (255, 255, 255), 'mm', .1)
    rng = np.random.default_rng(4); a = rng.uniform(0, 2 * math.pi, 240); y = rng.uniform(-.92, .92, 240); s = rng.uniform(.010, .034, 240); C = np.stack([.62 * np.cos(a), y, .62 * np.sin(a)], -1).astype(np.float32); C = C[C[:, 2] > -.1]; s = s[:len(C)].astype(np.float32)
    def scene(p):
        r = np.hypot(p[..., 0], p[..., 2]); body = cyl(p, .62, 1.0, .06); neck = np.maximum(r - (.62 - np.clip(np.abs(p[..., 1]) - .94, 0, .2) * .62), np.abs(p[..., 1]) - 1.12); body = np.minimum(body, neck * .8); rim = torus(p - vec(0, 1.12, 0), .515, .022); top = cyl(p - vec(0, 1.07, 0), .5, .02, .01); tab = np.minimum(torus(turn(p - vec(.10, 1.115, 0), 0) * vec(1, 1, 1.3), .10, .02), cyl(p - vec(-.06, 1.105, 0), .05, .02, .01)); low = torus(p + vec(0, 1.12, 0), .50, .025)
        q = p.reshape(-1, 3); w = np.full(len(q), 9., np.float32); m = np.nonzero(np.abs(np.hypot(q[:, 0], q[:, 2]) - .62) < .05)[0]
        for b in range(0, len(m), 40000): j = m[b:b + 40000]; w[j] = (np.sqrt(((q[j, None] - C[None]) ** 2).sum(-1)) - s).min(1)
        w = w.reshape(p.shape[:-1]); w = np.where(w > 8, np.maximum(.03, np.abs(r - .62) - .04), w); return near((body, 0), (rim, 1), (top, 1), (tab, 1), (low, 1), (w, 2))
    def paint(k, p, n):
        u = (np.arctan2(p[:, 0], p[:, 2]) / (2 * math.pi) + .25 + .0) % 1; c = lab(L, (u * 1.0) % 1, np.clip((p[:, 1] + .96) / 1.92, 0, 1)); al = np.abs(p[:, 1]) > .985; c = np.where((k == 1)[:, None] | al[:, None], vec(.72, .73, .75), c); c = np.where((k == 2)[:, None], c * .9 + .05, c); return c, np.where((k == 1) | al, .85, np.where(k == 2, .22, .16)), np.where(k == 1, .16, .10)
    return trace(scene, paint, 480, 860, (.0, .9, 5), (0, .02, 0), .275)
def perfume():
    def scene(p):
        g = box(p + vec(0, .25, 0), (.62, .80, .26), .10); lip = cyl(p - vec(0, .60, 0), .20, .07, .02); cap = box(p - vec(0, .93, 0), (.27, .27, .24), .03); pl = box(p - vec(0, -.28, .265), (.36, .24, .012), .008); return near((g, 0), (lip, 1), (cap, 2), (pl, 1))
    L = wash(800, 520, (214, 170, 96), (232, 200, 140)); text(L, (400, 210), 'OSTELINE', 'serifb', 120, (60, 36, 10), 'mm', .06); text(L, (400, 350), 'No. 14', 'serifi', 90, (60, 36, 10), 'mm')
    def paint(k, p, n):
        y = np.clip((p[:, 1] + 1.05) / 1.5, 0, 1)[:, None]; amber = vec(.62, .22, .035) * (.35 + 1.1 * y) + vec(.5, .3, .1) * np.exp(-((p[:, :1] + .28) / .09) ** 2) + .25 * np.exp(-((np.abs(p[:, :1]) - .54) / .03) ** 2); amber = np.where(y > .84, vec(.55, .42, .32), amber); lb = lab(L, np.clip((p[:, 0] + .36) / .72, 0, 1), np.clip((p[:, 1] + .52) / .48, 0, 1)); c = np.where((k == 0)[:, None], amber, np.where((k == 2)[:, None], vec(.018, .016, .018), np.where((p[:, 1] < .1)[:, None], lb, vec(.85, .62, .28)))); return c, np.where(k == 1, .62, np.where(k == 0, .12, .10)), np.where(k == 0, .03, .08)
    return trace(scene, paint, 600, 820, (.55, .55, 5), (0, .02, 0), .30)
def phones():
    def scene(p):
        p = turn(p, .62); L = []; q = p - vec(0, .10, 0); R = np.hypot(q[..., 0], q[..., 1]); band = np.maximum(np.hypot(np.maximum(np.abs(R - .98) - .022, 0), np.maximum(np.abs(q[..., 2]) - .13, 0)) - .018, -q[..., 1] - .05); pad = np.maximum(np.hypot(np.maximum(np.abs(R - .92) - .03, 0), np.maximum(np.abs(q[..., 2]) - .10, 0)) - .03, .55 - q[..., 1]); L += [(band, 0), (pad, 2)]
        for s in (-1, 1):
            c = p - vec(s * .94, -.42, 0); c = turn(c, s * .10, 2); w = c[..., [1, 0, 2]] * vec(.86, 1, 1); L += [(cyl(w - vec(0, s * .10, 0), .43, .11, .07), 0), (cyl(w + vec(0, s * .09, 0), .41, .10, .09), 2), (torus(w - vec(0, s * .205, 0), .30, .012), 1)]; a = p - vec(s * .985, -.02, 0); L += [(box(a, (.022, .22, .045), .015), 1)]
        return near(*L)
    def paint(k, p, n): return np.where((k == 0)[:, None], vec(.60, .56, .86), np.where((k == 1)[:, None], vec(.9, .78, .62), vec(.055, .05, .075))), np.where(k == 1, .8, np.where(k == 0, .10, .03)), np.where(k == 2, .6, .22)
    return trace(scene, paint, 820, 820, (.2, .5, 5), (0, .06, 0), .30)
def burger():
    rng = np.random.default_rng(9); a = rng.uniform(0, 6.28, 150); e = rng.uniform(.25, 1.5, 150); SE = np.stack([np.cos(a) * np.cos(e) * .985, .27 + np.sin(e) * .64, np.sin(a) * np.cos(e) * .985], -1).astype(np.float32)
    def scene(p):
        an = np.arctan2(p[..., 2], p[..., 0]); r = np.hypot(p[..., 0], p[..., 2]); t = p - vec(0, .27, 0); top = np.maximum((ln(t * vec(1 / .98, 1 / .63, 1 / .98)) - 1) * .60, -t[..., 1] - .0) - .015; lum = .035 * np.sin(an * 7) + .02 * np.sin(an * 13 + 1); leaf = (np.hypot(np.maximum(r - 1.04 - lum, 0), np.maximum(np.abs(p[..., 1] - .20 - lum * 1.1 * r) - .012, 0)) - .012) * .6; tom = cyl(p - vec(0, .115, 0), .93, .045, .03); ch = np.maximum(np.abs(p[..., 0] * .96 + p[..., 2] * .28), np.abs(p[..., 2] * .96 - p[..., 0] * .28)); dr = .16 * np.clip(ch - .80, 0, .3) ** .8; chz = (np.hypot(np.maximum(ch - .93, 0), np.maximum(np.abs(p[..., 1] - .045 + dr * 1.6) - .012, 0)) - .016) * .6; meat = (cyl(p + vec(0, .12, 0), .97, .13, .09) + .012 * np.sin(p[..., 0] * 31) * np.sin(p[..., 1] * 37 + 1) * np.sin(p[..., 2] * 29)) * .8; meat2 = (cyl(p + vec(0, .43, 0), .97, .13, .09) + .012 * np.sin(p[..., 0] * 27 + 2) * np.sin(p[..., 1] * 33) * np.sin(p[..., 2] * 31)) * .8; ch2 = np.maximum(np.abs(p[..., 0] * .8 + p[..., 2] * .6), np.abs(p[..., 2] * .8 - p[..., 0] * .6)); dr2 = .16 * np.clip(ch2 - .8, 0, .3) ** .8; chz2 = (np.hypot(np.maximum(ch2 - .93, 0), np.maximum(np.abs(p[..., 1] + .27 + dr2 * 1.6) - .012, 0)) - .016) * .6; bun = cyl(p + vec(0, .72, 0), .97, .16, .13)
        q = p.reshape(-1, 3); w = np.full(len(q), 9., np.float32); m = np.nonzero(top.reshape(-1) < .06)[0]
        for b in range(0, len(m), 40000): j = m[b:b + 40000]; w[j] = (np.sqrt((((q[j, None] - SE[None]) * vec(1, 1.5, 1.4)) ** 2).sum(-1)) - .034).min(1) * .7
        w = np.where(w > 8, np.maximum(top.reshape(-1), .03), w).reshape(p.shape[:-1]); return near((top, 0), (leaf, 1), (tom, 2), (chz, 3), (meat, 4), (meat2, 4), (chz2, 3), (bun, 5), (w, 6))
    def paint(k, p, n):
        h = np.clip((p[:, 1] - .27) / .62, 0, 1)[:, None]; C = [vec(.72, .36, .10) * (1 - .45 * h) + vec(.12, .04, 0) * h, np.tile(vec(.20, .46, .05), (len(p), 1)), np.tile(vec(.70, .055, .03), (len(p), 1)), np.tile(vec(1., .50, .03), (len(p), 1)), vec(.13, .050, .022) * (.8 + .6 * np.sin(p[:, :1] * 40) * np.sin(p[:, 2:] * 37 + p[:, 1:2] * 30)), np.tile(vec(.74, .42, .14), (len(p), 1)), np.tile(vec(.93, .80, .55), (len(p), 1))]; c = np.zeros_like(p)
        for i, q in enumerate(C): c = np.where((k == i)[:, None], q, c)
        return c, np.where((k == 0) | (k == 3), .055, np.where(k == 2, .12, .03)), np.where(k == 0, .25, .3)
    return trace(scene, paint, 860, 760, (0, 1.1, 5), (0, -.02, 0), .235)
def watch():
    D = Image.new('RGB', (900, 900), (8, 16, 34)); d = ImageDraw.Draw(D); c = 450
    for k in range(60): a = k * math.pi / 30; r0 = 400; r1 = 378 if k % 5 else 330; d.line([(c + r0 * math.sin(a), c - r0 * math.cos(a)), (c + r1 * math.sin(a), c - r1 * math.cos(a))], fill=(235, 235, 235), width=4 if k % 5 else 15)
    text(D, (c, 290), 'DOVREL', 'serifb', 62, (240, 240, 240), 'mm', .1); text(D, (c, 345), 'AUTOMATIC', 'med', 24, (200, 200, 200), 'mm', .16)
    for a, l, w in ((-1.02, 210, 26), (1.05, 330, 18)): d.polygon([(c + w / 2 * math.cos(a), c + w / 2 * math.sin(a)), (c + l * math.sin(a), c - l * math.cos(a)), (c - w / 2 * math.cos(a), c - w / 2 * math.sin(a)), (c - 50 * math.sin(a), c + 50 * math.cos(a))], fill=(240, 240, 240))
    d.line([(c + 60, c - 80), (c - 210, c + 280)], fill=(230, 90, 30), width=6); d.ellipse([c - 18, c - 18, c + 18, c + 18], fill=(240, 240, 240))
    def scene(p):
        q = p[..., [0, 2, 1]]; case = cyl(q, .80, .15, .05); bez = torus(q - vec(0, .15, 0), .74, .055); dial = cyl(q - vec(0, .145, 0), .70, .02, .01); crown = cyl((p - vec(.88, 0, 0))[..., [1, 0, 2]], .085, .07, .02); y = np.abs(p[..., 1]); z = p[..., 2] + .10 + .22 * np.clip(y - .8, 0, 9) ** 1.6; s = np.hypot(np.maximum(np.abs(p[..., 0]) - (.46 - .05 * np.clip(y - .8, 0, 2)), 0), np.maximum(np.abs(z) - .035, 0)) - .03; strap = np.maximum(s * .7, .74 - y); lug = box((np.abs(p) - vec(.42, .84, 0)) * vec(1, 1, 0) + p * vec(0, 0, 1) + vec(0, 0, .05), (.07, .16, .08), .04); return near((case, 0), (bez, 0), (dial, 1), (crown, 0), (strap, 2), (lug, 0))
    def paint(k, p, n): f = (k == 1) & (n[:, 2] > .7); c = np.where(f[:, None], lab(D, np.clip(p[:, 0] / 1.44 + .5, 0, 1), np.clip(p[:, 1] / 1.44 + .5, 0, 1)), np.where((k == 0)[:, None], vec(.80, .80, .82), vec(.20, .085, .035))); st = (k == 2) & (np.abs(np.abs(p[:, 0]) - .38) < .010) & (np.sin(p[:, 1] * 60) > -.3); c = np.where(st[:, None], vec(.75, .6, .4), c); return c, np.where(k == 0, .82, .05), np.where(k == 0, .10, .3)
    return trace(scene, paint, 560, 980, (.95, .45, 5), (0, 0, 0), .345)
def cup():
    L = wash(1200, 600, (20, 66, 58), (14, 50, 44)); d = ImageDraw.Draw(L)
    for x in (300, 900): d.ellipse([x - 190, 110, x + 190, 490], fill=(240, 228, 200)); d.ellipse([x - 174, 126, x + 174, 474], outline=(20, 66, 58), width=6); text(L, (x, 255), 'OLD PIER', 'slab', 78, (20, 66, 58), 'mm'); text(L, (x, 335), 'COFFEE', 'slab', 62, (20, 66, 58), 'mm', .1); d.line([(x - 90, 395), (x + 90, 395)], fill=(20, 66, 58), width=6)
    def scene(p): y = p[..., 1]; r = np.hypot(p[..., 0], p[..., 2]); body = np.maximum(r - (.50 + .13 * (y + 1) / 2), np.abs(y + .08) - .98) * .95; sl = np.maximum(np.abs(r - (.515 + .13 * (y + 1) / 2)) - .012, np.abs(y + .12) - .42) * .9; lid = cyl(p - vec(0, .94, 0), .66, .055, .03); up = cyl(p - vec(0, 1.05, 0), .58, .075, .04); return near((body, 0), (sl, 1), (lid, 2), (up, 2))
    def paint(k, p, n): u = np.arctan2(p[:, 0], p[:, 2]) / (2 * math.pi) + .25; c = np.where((k == 1)[:, None], lab(L, u % 1, np.clip((p[:, 1] + .54) / .84, 0, 1)), np.where((k == 0)[:, None], vec(.86, .83, .76), vec(.03, .03, .03))); return c, np.where(k == 2, .08, .02), np.where(k == 2, .12, .5)
    return trace(scene, paint, 520, 860, (0, 1.0, 5), (0, .05, 0), .29)
SCENES = dict(can1=lambda: can((226, 66, 14), (170, 20, 20), 'FIZZLO'), can2=lambda: can((60, 150, 20), (14, 84, 40), 'FIZZLO'), perfume=perfume, phones=phones, burger=burger, watch=watch, cup=cup)
def run(n): return n, SCENES[n]()

# ------------------------------------------------------------------ the pictures
def paint_all(X):
    W, H = 1820, 1024; A = []; add = A.append; white = (255, 255, 255)
    # screens
    im = glow(wash(W, H, (255, 122, 20), (214, 24, 20), (.6, .8)), 1300, 480, 520, (120, 90, 20)); text(im, (W / 2, H * .47), 'FIZZLO', 'blacki', fit('FIZZLO', 'blacki', W * .96), (255, 214, 120), 'mm'); put(im, X['can1'], 1240, 520, 1000, .5); text(im, (90, 790), 'Loud.', 'black', 150, white, 'la'); add(im)
    im = photo('clouds', W, H); im = Image.blend(im, wash(W, H, (10, 60, 130), (180, 210, 235)), .18); text(im, (110, 110), 'AERMERE', 'bold', 74, white, 'la', .28); text(im, (110, 610), 'Somewhere is', 'light', 150, white, 'la', shade=(10, 40, 80)); text(im, (110, 770), 'closer than you think.', 'bold', 150, white, 'la', shade=(10, 40, 80)); add(im)
    im = glow(glow(wash(W, H, (36, 14, 84), (10, 6, 30), (.5, 1)), 1250, 500, 520, (150, 70, 220)), 500, 1000, 500, (190, 30, 120)); put(im, X['phones'], 1270, 510, 1060, .4); text(im, (110, 330), 'HEAR', 'black', 210, white, 'la'); text(im, (110, 520), 'NOTHING', 'black', 150, (196, 170, 255), 'la'); text(im, (114, 760), 'KOVAQ ONE  quiet, at last', 'med', 56, white, 'la'); add(im)
    im = photo('night', W, H); im = ImageChops.multiply(im, wash(W, H, (255, 255, 255), (70, 90, 130))); text(im, (W / 2, 560), 'NIGHT FERRY', 'serif', fit('NIGHT FERRY', 'serif', W * .74), (238, 232, 214), 'mm', shade=(0, 0, 0)); text(im, (W / 2, 730), 'THE LAST BOAT LEAVES AT ONE', 'med', 44, (238, 232, 214), 'mm', .30); text(im, (W / 2, 930), 'ONLY IN THEATERS   FRIDAY', 'bold', 58, (240, 186, 90), 'mm', .16); add(im)
    im = glow(wash(W, H, (255, 206, 40), (250, 160, 10)), 1200, 560, 560, (60, 60, 60)); put(im, X['burger'], 1330, 560, 820, .45); text(im, (80, 150), 'TWO', 'black', 250, (150, 24, 12), 'la'); text(im, (80, 370), 'HANDS', 'black', 250, (150, 24, 12), 'la'); text(im, (86, 650), 'REQUIRED', 'black', 128, (150, 24, 12), 'la'); text(im, (90, 860), "BUNWICK'S", 'slabi', 90, (90, 14, 8), 'la'); add(im)
    im = glow(wash(W, H, (16, 10, 8), (44, 22, 8), (1, .4)), 560, 520, 420, (190, 104, 30)); put(im, X['perfume'], 560, 520, 980, .5); text(im, (1290, 430), 'OSTELINE', 'serif', 170, (240, 212, 160), 'mm', .08); text(im, (1290, 590), 'the new evening', 'serifi', 84, (240, 212, 160), 'mm'); add(im)
    im = photo('sunset', W, H); d = ImageDraw.Draw(im); d.rectangle([0, 770, W, 930], fill=(10, 24, 66)); d.rectangle([0, 756, W, 770], fill=(230, 40, 40)); d.rectangle([70, 730, 400, 960], fill=(230, 40, 40)); text(im, (235, 818), 'WNQ', 'black', 120, white, 'mm'); text(im, (235, 912), 'NEWS 8', 'bold', 58, white, 'mm', .06); text(im, (460, 850), 'GOOD EVENING, NEW YORK', 'bold', 92, white, 'lm'); text(im, (W - 80, 120), 'LIVE', 'black', 70, white, 'rm', .08, (0, 0, 0)); d.ellipse([W - 330, 96, W - 282, 144], fill=(230, 40, 40)); add(im)
    im = Image.new('RGB', (W, H), (238, 232, 222)); d = ImageDraw.Draw(im); d.rectangle([W * .56, 0, W, H], fill=(196, 28, 44)); text(im, (W * .78, 440), '50', 'black', 640, white, 'mm'); text(im, (W * .78, 830), 'PERCENT OFF', 'bold', 86, white, 'mm', .10); text(im, (90, 210), 'PELL &', 'serif', 190, (30, 26, 24), 'la'); text(im, (90, 420), 'HARROW', 'serif', 190, (30, 26, 24), 'la'); text(im, (98, 740), 'The winter coats, all of them.', 'serifi', 72, (30, 26, 24), 'la'); add(im)
    im = glow(glow(wash(W, H, (150, 216, 255), (255, 178, 208), (1, .5), (226, 206, 255)), 300, 200, 400, (60, 60, 60)), 1500, 900, 500, (40, 30, 0)); s = Image.new('RGBA', (560, 1060), (0, 0, 0, 0)); d = ImageDraw.Draw(s); d.rounded_rectangle([0, 0, 559, 1059], 84, fill=(24, 24, 28, 255)); m = Image.new('L', (520, 1020), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, 519, 1019], 66, fill=255); s.paste(photo('sunset', 520, 1020, .42), (20, 20), m); d.rounded_rectangle([200, 44, 360, 82], 19, fill=(0, 0, 0, 255)); text(s, (280, 240), '7:42', 'light', 170, (255, 255, 255, 255), 'mm'); s = s.rotate(-11, Image.BICUBIC, expand=True); put(im, np.asarray(s), 1320, 540, 1190, .4); text(im, (110, 330), 'quillo 5', 'bold', 230, (40, 30, 70), 'la'); text(im, (120, 600), 'Sees in the dark.', 'med', 96, (40, 30, 70), 'la'); add(im)
    def rays(w, h, cx, cy, a, b, n):
        y, x = np.mgrid[0:h, 0:w].astype(np.float32); t = np.arctan2(y - cy, x - cx); k = np.clip(np.sin(t * n) * 9 + .5, 0, 1)[..., None]; r = np.exp(-np.hypot(x - cx, y - cy) / h * 1.1)[..., None]; return Image.fromarray(np.clip((np.array(a, np.float32) * k + np.array(b, np.float32) * (1 - k)) * (.45 + .9 * r), 0, 255).astype(np.uint8))
    def lamp(im, cx, cy, k): d = ImageDraw.Draw(im); g = (252, 206, 110); d.rectangle([cx - 90 * k, cy - 120 * k, cx + 90 * k, cy + 130 * k], fill=(255, 238, 180)); [d.rectangle([cx + x * k - 7 * k, cy - 130 * k, cx + x * k + 7 * k, cy + 135 * k], fill=(30, 20, 20)) for x in (-90, -30, 30, 90)]; d.polygon([(cx - 130 * k, cy - 125 * k), (cx + 130 * k, cy - 125 * k), (cx + 50 * k, cy - 215 * k), (cx - 50 * k, cy - 215 * k)], fill=(30, 20, 20)); d.rectangle([cx - 120 * k, cy + 128 * k, cx + 120 * k, cy + 165 * k], fill=(30, 20, 20)); d.arc([cx - 55 * k, cy - 310 * k, cx + 55 * k, cy - 200 * k], 180, 360, fill=(30, 20, 20), width=max(2, int(13 * k))); return glow(im, cx, cy, 330 * k, (150, 100, 20))
    im = lamp(rays(W, H, 1330, 500, (190, 30, 40), (110, 10, 34), 14), 1330, 520, 1.35); text(im, (100, 230), 'THE LAST', 'slab', 180, (255, 226, 150), 'la', shade=(30, 0, 0)); text(im, (100, 410), 'LANTERN', 'slab', 230, (255, 226, 150), 'la', shade=(30, 0, 0)); text(im, (106, 720), 'A NEW MUSICAL', 'bold', 70, white, 'la', .16); text(im, (106, 820), 'Corwin Theater   nightly at 8', 'med', 56, (255, 220, 200), 'la'); add(im)
    # upright ones
    W, H = 1024, 2048; im = glow(wash(W, H, (18, 10, 8), (60, 28, 8)), W / 2, 1180, 620, (200, 110, 30)); put(im, X['perfume'], W / 2, 1210, 1240, .5); text(im, (W / 2, 290), 'OSTELINE', 'serif', 168, (244, 216, 164), 'mm', .06); text(im, (W / 2, 450), 'the new evening', 'serifi', 96, (244, 216, 164), 'mm'); add(im)
    im = rays(W, H, W / 2, 1250, (20, 70, 120), (8, 24, 66), 16); d = ImageDraw.Draw(im); rng = np.random.default_rng(3)
    for _ in range(420): x, y, r = rng.uniform(0, W), rng.uniform(0, H), rng.uniform(2, 9); d.ellipse([x - r, y - r, x + r, y + r], fill=[(255, 214, 110), (255, 240, 200), (240, 150, 60)][rng.integers(3)])
    for i, (s, h) in enumerate((('BRASS', 330), ('&', 220), ('GLITTER', 252))): text(im, (W / 2, 560 + i * 300), s, 'slab', h, (255, 220, 120), 'mm', shade=(0, 0, 0))
    text(im, (W / 2, 1500), '"I could not sit down"', 'serifi', 84, white, 'mm', shade=(0, 0, 0)); text(im, (W / 2, 1800), 'HOLLIS THEATER', 'bold', 84, white, 'mm', .08, (0, 0, 0)); add(im)
    im = glow(wash(W, H, (6, 14, 34), (18, 40, 84)), W / 2, 900, 560, (60, 90, 150)); put(im, X['watch'], W / 2, 930, 1560, .5); text(im, (W / 2, 1840), 'DOVREL', 'serifb', 170, white, 'mm', .14, (0, 0, 0)); text(im, (W / 2, 1960), 'on time since forever', 'serifi', 66, (190, 206, 236), 'mm'); add(im)
    im = photo('night', W, H, .62); im = ImageChops.multiply(im, wash(W, H, (255, 255, 255), (60, 80, 120))); text(im, (W / 2, 420), 'NIGHT', 'serif', 285, (240, 232, 214), 'mm', shade=(0, 0, 0)); text(im, (W / 2, 720), 'FERRY', 'serif', 285, (240, 232, 214), 'mm', shade=(0, 0, 0)); text(im, (W / 2, 1760), 'FRIDAY', 'black', 180, (240, 186, 90), 'mm', .1); text(im, (W / 2, 1900), 'ONLY IN THEATERS', 'med', 62, (240, 232, 214), 'mm', .2); add(im)
    im = glow(wash(W, H, (236, 222, 192), (206, 178, 132)), W / 2, 1150, 700, (30, 28, 20)); put(im, X['cup'], W / 2, 1290, 1330, .4); text(im, (W / 2, 250), 'Up early?', 'slab', 190, (20, 66, 58), 'mm'); text(im, (W / 2, 440), 'So are we.', 'slab', 180, (20, 66, 58), 'mm'); add(im)
    im = glow(wash(W, H, (170, 224, 50), (16, 120, 60)), W / 2, 1050, 600, (70, 70, 20)); text(im, (W / 2, 330), 'LIME.', 'blacki', 340, white, 'mm'); put(im, X['can2'], W / 2, 1230, 1500, .45); add(im)
    # billboards
    W, H = 2048, 603; im = wash(W, H, (20, 30, 70), (70, 26, 90), (1, .3)); d = ImageDraw.Draw(im); d.rectangle([22, 22, W - 22, H - 22], outline=(255, 90, 90), width=12); d.rectangle([46, 46, W - 46, H - 46], outline=(110, 230, 240), width=6); text(im, (W * .46, 270), 'COMET DINER', 'blacki', fit('COMET DINER', 'blacki', W * .74), (255, 240, 210), 'mm', shade=(255, 60, 90)); text(im, (W * .46, 475), 'QUEENS   UNDER THE EL   OPEN 24 HOURS', 'bold', 58, (110, 230, 240), 'mm', .08); c = (1850, 220); [d.polygon([(c[0] + r * math.cos(a), c[1] + r * math.sin(a)) for a, r in ((k * math.pi / 5 - math.pi / 2, 105 if k % 2 == 0 else 42) for k in range(10))], fill=(255, 214, 90)) for _ in (0,)]; add(im)
    im = photo('bridge', W, H); im = Image.blend(im, wash(W, H, (110, 60, 140), (240, 170, 120), (1, 0)), .15); text(im, (90, 90), 'Live over there.', 'bold', 170, white, 'la', shade=(60, 20, 60)); text(im, (90, 290), 'Work over here.', 'bold', 170, white, 'la', shade=(60, 20, 60)); text(im, (W - 90, 535), 'VERNON & VINE SAVINGS BANK', 'serifb', 58, white, 'rm', .03, (60, 20, 60)); add(im)
    im = Image.new('RGB', (W, H), (250, 212, 20)); d = ImageDraw.Draw(im); d.rectangle([0, 430, W, H], fill=(14, 20, 50)); text(im, (W / 2, 125), 'FELL OFF SOMETHING?', 'black', fit('FELL OFF SOMETHING?', 'black', W * .90), (190, 16, 16), 'mm'); text(im, (W / 2, 335), 'CALL MORTY BLUM, ATTORNEY', 'black', 118, (14, 20, 50), 'mm'); text(im, (W / 2, 517), '1-800-555-0142', 'black', 150, white, 'mm', .06); add(im)
    im = wash(W, H, (16, 28, 74), (72, 96, 170)); im = glow(im, 1700, 170, 90, (255, 240, 190), 1.); d = ImageDraw.Draw(im); [d.ellipse([x, y, x + 4, y + 4], fill=white) for x, y in np.random.default_rng(5).uniform((0, 0), (W, H * .6), (90, 2))]; text(im, (100, 110), 'You look tired.', 'light', 230, white, 'la'); text(im, (108, 420), 'NODD MATTRESS CO.', 'bold', 80, (255, 236, 190), 'la', .08); add(im)
    im = Image.new('RGB', (W, H), (176, 24, 20)); d = ImageDraw.Draw(im); [d.rectangle([x * 60, y * 60 + 483, x * 60 + 60, y * 60 + 543], fill=white if (x + y) % 2 else (24, 110, 50)) for x in range(35) for y in range(2)]; text(im, (90, 40), "SALVATO'S", 'slabi', 270, (255, 240, 210), 'la', shade=(60, 0, 0)); text(im, (100, 340), 'a slice the size of your head', 'serifi', 100, (255, 226, 170), 'la'); d.polygon([(1560, 60), (1980, 130), (1650, 460)], fill=(238, 180, 70)); d.line([(1552, 52), (1990, 124)], fill=(170, 96, 30), width=46); [d.ellipse([x - 32, y - 32, x + 32, y + 32], fill=(168, 30, 20)) for x, y in ((1680, 170), (1800, 200), (1700, 290), (1880, 176), (1665, 380))]; add(im)
    im = Image.new('RGB', (W, H), (246, 246, 242)); d = ImageDraw.Draw(im); [d.rectangle([1480 + (k % 4) * 130, 60 + (k // 4) * 165, 1590 + (k % 4) * 130, 205 + (k // 4) * 165], fill=[(240, 110, 40), (40, 120, 190), (240, 190, 50), (60, 150, 110)][(k * 7 + k // 4) % 4]) for k in range(12)]; text(im, (90, 90), 'Your closet called.', 'black', 145, (24, 24, 28), 'la'); text(im, (90, 260), 'It quit.', 'black', 145, (240, 110, 40), 'la'); text(im, (96, 470), 'CUBBY SELF STORAGE   first month $1', 'bold', 62, (24, 24, 28), 'la'); add(im)
    im = glow(wash(W, H, (250, 196, 40), (246, 150, 16)), 1600, 300, 420, (50, 50, 50)); put(im, X['burger'], 1610, 300, 640, .4); text(im, (90, 70), 'STILL HUNGRY?', 'black', 150, (150, 24, 12), 'la'); text(im, (96, 300), "BUNWICK'S", 'slabi', 200, (90, 14, 8), 'la'); add(im)
    # the running letters: eight rows, one long line
    im = Image.new('RGB', (N, N), (4, 3, 2)); S = ['SNOW BY MORNING, SAYS THE CITY   *   BRIDGE TO QUEENS OPEN ALL NIGHT   *   ', 'CHESS CLUB OF ASTORIA WINS CITY CUP   *   ', 'PIGEON RIDES THE SEVEN MILE LINE, PAYS FARE   *   ', 'MARKETS: AERM +2.1   DOVR -0.4   FZLO +8.8   KOVQ +1.3   *   ', 'NIGHT FERRY OPENS FRIDAY   *   ', 'MASKED FIGURE SEEN OVER THE SQUARE, AGAIN   *   ', 'HAPPY HOLIDAYS, NEW YORK   *   ']; f = font('bold', 92); s = ''.join(S); L = f.getlength(s); strip = Image.new('RGB', (N * 8, 128), (4, 3, 2)); t = Image.new('RGB', (int(L), 128), (4, 3, 2)); ImageDraw.Draw(t).text((0, 64), s, font=f, fill=(255, 150, 30), anchor='lm'); strip.paste(t.resize((N * 8, 128), Image.LANCZOS)); [im.paste(strip.crop((k * N, 0, k * N + N, 128)), (0, k * 128)) for k in range(8)]; A.append(im); return A
def mips(im):
    a = np.asarray(im.resize((N, N), Image.LANCZOS), np.float32)[::-1] / 255; x = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); r = []
    while True:
        s = np.where(x <= .0031308, x * 12.92, 1.055 * np.clip(x, 0, None) ** (1 / 2.4) - .055); r.append(np.dstack([s, np.ones(x.shape[:2])]).astype(np.float32))
        if x.shape[0] <= 4: return r
        x = (x[::2, ::2] + x[1::2, ::2] + x[::2, 1::2] + x[1::2, 1::2]) / 4
if __name__ == '__main__':
    import astc_encoder as ac
    out = sys.argv[1]; show = sys.argv[2] if len(sys.argv) > 2 else None
    with ProcessPoolExecutor(4) as pool: X = dict(pool.map(run, SCENES))
    A = paint_all(X); assert len(A) == 24, len(A)
    if show: os.makedirs(show, exist_ok=True); [a.save(os.path.join(show, f'ad{k:02d}.png')) for k, a in enumerate(A)]
    B = 6; M = [mips(a) for a in A]
    def squeeze(a): n = a.shape[0]; ctx = ac.ASTCContext(ac.ASTCConfig(ac.ASTCProfile.LDR, B, B, 1, 60), 1); return ctx.compress(ac.ASTCImage(ac.ASTCType.U8, n, n, 1, (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8).copy(order='C').tobytes()), ac.ASTCSwizzle.from_str('RGBA'))
    with ThreadPoolExecutor(4) as pool: done = [list(pool.map(squeeze, [m[k] for m in M])) for k in range(len(M[0]))]
    with open(out, 'wb') as f: f.write(b'ADS1' + struct.pack('<iiii', N, len(A), len(done), B)); [f.write(l) for m in done for l in m]; print(f.tell() / 1e6, 'MB')
