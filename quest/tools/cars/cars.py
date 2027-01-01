# The cars of the traffic: bodies as real ones are drawn, from sections and profiles, and then cut: windows, lamps, doors, grille and wheel arches are all cut out of one smooth skin.
# usage: cars.py <model/cars.bin> [names, comma between]     needs numpy, scipy, scikit-image, fast-simplification
# A body is a function f(x, y, z) < 0 inside it: x to the side, y up from the road, z forward from half way between the axles. Every corner sits on it and takes its light from it, however few there are
import sys, struct
import numpy as np
from multiprocessing import Pool
from skimage.measure import marching_cubes
import fast_simplification
from scipy.ndimage import gaussian_filter1d
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree
# what it is made of. The same numbers stand in traffic.cpp
MATS = ['PAINT', 'GLASS', 'PLASTIC', 'GLOSS', 'CHROME', 'GAP', 'LENS', 'DRL', 'BOWL', 'TAIL', 'STOP', 'AMBER', 'BACKUP', 'PLATE', 'TYRE', 'RIM', 'DISC', 'INSIDE', 'SEAT', 'SKIN', 'CLOTH', 'MESH', 'TAXI', 'UNDER', 'BOX', 'BAR', 'SIGN', 'SEATB', 'HIDE']
M = {n: i for i, n in enumerate(MATS)}; globals().update(M)
def cs(pts, s=.05):      # a smooth curve through or close by points
    a = np.array(sorted(pts), float); q = np.linspace(a[0, 0] - .6, a[-1, 0] + .6, 2400); f = PchipInterpolator(a[:, 0], a[:, 1]); v = f(np.clip(q, a[0, 0], a[-1, 0]))
    lo, hi = f.derivative()(a[0, 0]), f.derivative()(a[-1, 0]); v = np.where(q < a[0, 0], v + lo * (q - a[0, 0]), np.where(q > a[-1, 0], v + hi * (q - a[-1, 0]), v)); v = gaussian_filter1d(v, s / (q[1] - q[0]), mode='nearest')
    return lambda x: np.interp(x, q, v)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def rmax(a, b, r): return np.minimum(np.maximum(a, b), -r) + np.hypot(np.maximum(a + r, 0), np.maximum(b + r, 0))
def smin(a, b, r): h = np.clip(.5 + .5 * (b - a) / r, 0, 1); return b + (a - b) * h - r * h * (1 - h)
def poly(P, r=0):      # how far a spot of the plane is outside a shape with corners rounded by r
    P = np.array(P, float); A = P; B = np.roll(P, -1, 0); ar = .5 * np.sum(A[:, 0] * B[:, 1] - B[:, 0] * A[:, 1])
    if r:      # drawn in by r, blown up again
        n = len(P); Q = []; s = 1 if ar > 0 else -1
        for i in range(n):
            a, b, c = P[i - 1], P[i], P[(i + 1) % n]; u = (b - a) / np.linalg.norm(b - a); v = (c - b) / np.linalg.norm(c - b); nu = np.array([-u[1], u[0]]) * s; nv = np.array([-v[1], v[0]]) * s; h = nu + nv; Q.append(b + h * r / max(.2, np.dot(h, nu)))
        P = np.array(Q); A = P; B = np.roll(P, -1, 0)
    def f(x, y):
        d = np.full(x.shape, 1e9); c = np.zeros(x.shape, bool)
        for (ax, ay), (bx, by) in zip(A, B):
            ex, ey = bx - ax, by - ay; t = np.clip(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey), 0, 1); d = np.minimum(d, np.hypot(x - ax - t * ex, y - ay - t * ey)); k = (ay > y) != (by > y); c ^= k & (x < ex * (y - ay) / (ey if ey else 1e-9) + ax)
        return np.where(c, -d, d) - r
    f.box = (*(A.min(0) - r), *(A.max(0) + r)); return f
def line(P, w):      # a line of half the width w
    P = np.array(P, float)
    def f(x, y):
        d = np.full(x.shape, 1e9)
        for (ax, ay), (bx, by) in zip(P[:-1], P[1:]): ex, ey = bx - ax, by - ay; t = np.clip(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey), 0, 1); d = np.minimum(d, np.hypot(x - ax - t * ex, y - ay - t * ey))
        return d - w
    def mid(x, y):      # which side of it: cut along here first, so that no face steps over it
        d = np.full(x.shape, 1e9); g = np.zeros(x.shape)
        for (ax, ay), (bx, by) in zip(P[:-1], P[1:]): ex, ey = bx - ax, by - ay; l = np.hypot(ex, ey); t = ((x - ax) * ex + (y - ay) * ey) / (l * l); q = np.hypot(x - ax - np.clip(t, 0, 1) * ex, y - ay - np.clip(t, 0, 1) * ey); k = q < d; d = np.where(k, q, d); g = np.where(k, ((x - ax) * ey - (y - ay) * ex) / l, g)
        return g
    f.mid = mid; f.w = w; f.box = (*(P.min(0) - w), *(P.max(0) + w)); return f
def smooth(P, n=8):      # a line with its corners run together
    P = np.array(P, float); t = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; q = np.linspace(0, t[-1], n * (len(P) - 1) + 1); return np.c_[PchipInterpolator(t, P[:, 0])(q), PchipInterpolator(t, P[:, 1])(q)]
class Skin:
    def __init__(s, f): s.f = f
    def grad(s, p, e=.0025): d = np.stack([s.f(p[:, 0] + (k == 0) * e, p[:, 1] + (k == 1) * e, p[:, 2] + (k == 2) * e) - s.f(p[:, 0] - (k == 0) * e, p[:, 1] - (k == 1) * e, p[:, 2] - (k == 2) * e) for k in range(3)], 1) / (2 * e); return d
    def on(s, p, n=5):      # the nearest spot of the skin
        p = p.copy(); mid = p[:, 0] < 1e-4
        for _ in range(n): g = s.grad(p); g[mid, 0] = 0; p -= g * (np.clip(s.f(*p.T), -.05, .05) / np.maximum((g * g).sum(1), .05))[:, None]
        p[mid, 0] = 0; return p
    def normal(s, p): g = s.grad(p); g[p[:, 0] < 1e-4, 0] = 0; return g / np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]
    def mesh(s, lo, hi, h, tris):      # half of it, x from 0 up
        ax = [np.arange(l, t + h, h) for l, t in zip(lo, hi)]; X, Y, Z = np.meshgrid(*ax, indexing='ij'); v, f, _, _ = marching_cubes(s.f(X.ravel(), Y.ravel(), Z.ravel()).reshape(X.shape), 0, spacing=(h, h, h)); v += np.array(lo); v = s.on(v); f = f.astype(np.int32)
        v, f = fast_simplification.simplify(v.astype(np.float32), f, target_reduction=max(0, 1 - tris / len(f)), agg=4); v = v.astype(float); v[v[:, 0] < h * .3, 0] = 0; v = s.on(v, 3); return fixed(v, f.astype(int), s)
def fixed(v, f, skin):      # every face looks outward; the ones that are nothing are dropped
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; n = np.cross(b - a, c - a); A = np.linalg.norm(n, axis=1); k = A > 1e-9; f, n = f[k], n[k]; m = skin.normal(v[f].mean(1)); w = (n * m).sum(1) < 0; f[w] = f[w][:, ::-1]; return v, f
def clip(v, f, mat, d, skin, where=None, tol=.0006):      # cuts every face along d = 0. Gives back which faces are inside
    use = np.ones(len(f), bool) if where is None else where(v[f].mean(1)); D = d(v); D[np.abs(D) < tol] = 0; ds = D[f]; cross_ = use & (ds.min(1) < 0) & (ds.max(1) > 0); keep = ~cross_; V = [v]; n = len(v); memo = {}; new = []; F = []; MT = []
    edges = {}
    for t in np.nonzero(cross_)[0]:
        for i in range(3):
            a, b = f[t, i], f[t, (i + 1) % 3]
            if D[a] * D[b] < 0: edges.setdefault((min(a, b), max(a, b)), len(edges))
    if edges:
        E = np.array(list(edges)); a, b = v[E[:, 0]], v[E[:, 1]]; lo = np.zeros(len(E)); hi = np.ones(len(E)); sa = np.sign(D[E[:, 0]]); t = D[E[:, 0]] / (D[E[:, 0]] - D[E[:, 1]])
        for _ in range(12): p = skin.on(a + (b - a) * t[:, None], 2); q = np.sign(d(p)) == sa; lo = np.where(q, t, lo); hi = np.where(q, hi, t); t = (lo + hi) / 2
        V.append(skin.on(a + (b - a) * np.clip(t, .004, .996)[:, None], 3))
    for t in np.nonzero(cross_)[0]:
        P = []
        for i in range(3):
            a, b = f[t, i], f[t, (i + 1) % 3]; P.append((a, D[a]))
            if D[a] * D[b] < 0: P.append((n + edges[(min(a, b), max(a, b))], 0))
        for s in (-1, 1):
            Q = [p for p, e in P if e * s >= 0]
            if len(Q) >= 3 and any(e * s > 0 for p, e in P):
                for k in range(1, len(Q) - 1): F.append((Q[0], Q[k], Q[k + 1])); MT.append((mat[t], s < 0))
    nv = np.concatenate(V); ins = use & (ds.max(1) <= 0) & (ds.min(1) < 0); f2 = np.concatenate([f[keep], np.array(F, int).reshape(-1, 3)]); m2 = np.concatenate([mat[keep], np.array([m for m, _ in MT], int)]); i2 = np.concatenate([ins[keep], np.array([i for _, i in MT], bool)]); return nv, f2, m2, i2
# ---- pieces made of rings, boxes and tubes
class Mesh:
    def __init__(s): s.v, s.n, s.f, s.m, s.a, s.t, s.u = [], [], [], [], [], [], []; s.c = 0
    def add(s, v, n, f, mat, ao=1., tag=(0, 0, 0, 0), uv=None):
        v = np.asarray(v, float); k = len(v); s.v.append(v); s.n.append(np.asarray(n, float)); s.f.append(np.asarray(f, int).reshape(-1, 3) + s.c); s.m.append(np.full(k, mat) if np.isscalar(mat) else mat); s.a.append(np.full(k, ao) if np.isscalar(ao) else ao); s.t.append(np.tile(np.array(tag, float), (k, 1))); s.u.append(np.zeros((k, 2)) if uv is None else uv); s.c += k
    def out(s): return [np.concatenate(x) for x in (s.v, s.n, s.f, s.m, s.a, s.t, s.u)]
def lathe(m, prof, n, mat, c, side, tag, ao=1., cut=0):      # prof: (out along the axle, radius). side: which way the axle looks
    p = np.array(prof, float); k = len(p); d = np.diff(p, axis=0); d /= np.maximum(np.linalg.norm(d, axis=1), 1e-9)[:, None]; V, N, F = [], [], []
    for i in range(k - 1):
        nn = np.array([-d[i, 1], d[i, 0]]); a = [nn, nn]
        for q, j in ((0, i - 1), (1, i + 1)):
            if 0 <= j < k - 1:
                o = np.array([-d[j, 1], d[j, 0]])
                if np.dot(o, nn) > .55: a[q] = (nn + o) / np.linalg.norm(nn + o)
        b = len(V)
        for j in range(n + 1):
            t = 2 * np.pi * j / n; cs_, sn = np.cos(t), np.sin(t)
            for q in (0, 1): x, r = p[i + q]; V.append([c[0] + side * x, c[1] + r * sn, c[2] + r * cs_]); N.append([side * a[q][0], a[q][1] * sn, a[q][1] * cs_])
        for j in range(n): o = b + j * 2; F += [(o, o + 1, o + 3), (o, o + 3, o + 2)]
    V, N, F = np.array(V), np.array(N), np.array(F); turn(V, N, F); m.add(V, N, F, mat, ao, tag)
def turn(V, N, F):      # every face to the side its corners look to
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; w = (np.cross(b - a, c - a) * (N[F[:, 0]] + N[F[:, 1]] + N[F[:, 2]])).sum(1) < 0; F[w] = F[w][:, ::-1]
def rbox(m, lo, hi, r, mat, n=2, ao=1., tag=(0, 0, 0, 0), shape=None, R=None, at=None):      # a box with round edges; shape: bends it
    lo, hi = np.array(lo, float), np.array(hi, float); r = min(r, *((hi - lo) / 2 * .999)); g = []; k = n + 1
    for ax in range(3):
        for s in (-1, 1):
            u, v = (ax + 1) % 3, (ax + 2) % 3; L = [np.r_[lo[q] + r * (1 - np.cos(np.linspace(0, np.pi / 4, k)) * 0 - np.tan(np.pi / 4 - np.linspace(0, np.pi / 4, k))), hi[q] - r * (1 - np.tan(np.linspace(0, np.pi / 4, k)))] for q in (u, v)]; A, B = np.meshgrid(*L, indexing='ij'); p = np.zeros(A.shape + (3,)); p[..., u] = A; p[..., v] = B; p[..., ax] = hi[ax] if s > 0 else lo[ax]; q = np.clip(p, lo + r, hi - r); d = p - q; nn = d / np.maximum(np.linalg.norm(d, axis=-1), 1e-9)[..., None]; P = (q + nn * r).reshape(-1, 3); N = nn.reshape(-1, 3); w = A.shape[1]; I = np.array([(i * w + j, (i + 1) * w + j, (i + 1) * w + j + 1, i * w + j + 1) for i in range(A.shape[0] - 1) for j in range(w - 1)]); F = np.concatenate([I[:, [0, 1, 2]], I[:, [0, 2, 3]]]); g.append((P, N, F))
    for P, N, F in g:
        F = F.copy(); turn(P, N, F)
        if shape is not None: P0 = shape(P); e = 1e-3; J = np.stack([(shape(P + np.eye(3)[k_] * e) - P0) / e for k_ in range(3)], -1); N = np.einsum('nji,nj->ni', np.linalg.inv(J), N); N /= np.linalg.norm(N, axis=1)[:, None]; P = P0
        if R is not None: P = P @ R.T; N = N @ R.T
        if at is not None: P = P + np.array(at)
        m.add(P, N, F, mat, ao, tag)
def tube(m, P, r, n, mat, ao=1., tag=(0, 0, 0, 0), flat=1., up=(0, 1, 0)):      # along points; flat: how high for its width
    P = np.array(P, float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; U = np.cross(T, (0, 0, 1.) if np.abs(T @ np.array(up, float)).max() > .97 else up); U /= np.linalg.norm(U, axis=1)[:, None]; W = np.cross(U, T); r = np.broadcast_to(r, len(P)); a = np.linspace(0, 2 * np.pi, n + 1); c, s_ = np.cos(a), np.sin(a); V = P[:, None] + (U[:, None] * c[None, :, None] + W[:, None] * (s_ * flat)[None, :, None]) * r[:, None, None]; N = U[:, None] * c[None, :, None] * flat + W[:, None] * s_[None, :, None]; N /= np.linalg.norm(N, axis=-1)[..., None]; w = n + 1; F = [(i * w + j, i * w + j + 1, (i + 1) * w + j + 1, (i + 1) * w + j) for i in range(len(P) - 1) for j in range(n)]; F = np.array(F); F = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); V = V.reshape(-1, 3); N = N.reshape(-1, 3); turn(V, N, F); m.add(V, N, F, mat, ao, tag)
    for e, s in ((0, -1), (-1, 1)): v = V.reshape(len(P), w, 3)[e][:-1]; q = np.r_[v, v.mean(0)[None]]; f = np.array([(j, (j + 1) % n, n) for j in range(n)]); nn = np.tile(T[e] * s, (n + 1, 1)); turn(q, nn, f); m.add(q, nn, f, mat, ao, tag)
def mirrored(m, build):      # build(m, side) for both sides
    for s in (1, -1): build(m, s)
exec(open(__file__.replace('cars.py', 'kinds.py')).read())
def welded(L):      # corners that are the same are kept once, in the order they are needed
    v, n, f, m, a, t, u = L; n = np.nan_to_num(n); k = np.c_[np.round(v * 8000), np.round(n * 60), m, np.round(a * 20), np.round(t * 1000), np.round(u * 2000) * (np.isin(m, (PLATE,)))[:, None]].astype(np.int64); _, ix, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); f = inv.ravel()[f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 2] != f[:, 0])]; f = f[np.lexsort((f.min(1),))]; o, first = np.unique(f.ravel(), return_index=True); o = o[np.argsort(first)]; new = np.zeros(len(ix), int); new[o] = np.arange(len(o)); ix = ix[o]; return v[ix], n[ix], new[f], m[ix], a[ix], t[ix], u[ix]
# ---- the picture laid on every body: seen from the side, from above, from in front and from behind, half of it each, for both halves. Red: how dark a line or a corner is, green: how open a spot lies, blue: what is black trim there, last: letters and stripes
PX = 1024
def views(wide): k = PX / wide; return dict(side=(0, 0, 1., k), top=(0, 512, 1., k), front=(0, 768, 1., k), rear=(512, 768, 1., k))      # where each begins; side and top run along z from -wide/2, front and rear along y from 0
def letters(words, n=(1024, 512)):      # words: (text, middle along the picture, middle up, height, face, turned)
    from PIL import Image, ImageDraw, ImageFont; im = Image.new('L', (n[0] * 3, n[1] * 3), 0); d = ImageDraw.Draw(im)
    for w in words:
        if w[0] == '#': d.polygon([(x * 3, y * 3) for x, y in w[1]], fill=w[2]); continue
        t, x, y, h, face, gap = w; f = ImageFont.truetype(face, 100); b = f.getbbox('H'); f = ImageFont.truetype(face, int(100 * h * 3 / (b[3] - b[1]))); W = sum(f.getlength(c) + gap * 3 for c in t) - gap * 3; X = x * 3 - W / 2
        for c in t: d.text((X, y * 3), c, font=f, fill=255, anchor='ls'); X += f.getlength(c) + gap * 3
    return np.asarray(im.resize(n, Image.LANCZOS), float) / 255
def picture(name):
    K = KINDS[name](); P = K['P']; sk = Skin(K.get('skin') or body(P)); wide = K.get('wide', 5.2); k = wide / PX; A = np.ones((PX, PX, 4)) * (1, 1, 0, 0); Z0 = K.get('room'); za, zb = P['za'], P['zb']; R, Ra = P['R'], P['arch']
    def at(view, u, v):      # the spot of the skin under a dot of a view
        n = len(u); lo = np.zeros(n); hi = np.full(n, {'side': 1.7, 'top': 3.6, 'front': 7., 'rear': 7.}[view]); base = .7 if view == 'top' else 0
        mk = {'side': lambda t: (t, v, u), 'top': lambda t: (v, base + t, u), 'front': lambda t: (v, u, t), 'rear': lambda t: (v, u, -t)}[view]
        for c in np.linspace(0, hi[0], 60)[1:-1]: i = sk.f(*mk(np.full(n, c))) < 0; lo = np.where(i, c, lo)      # from outside: the first wall it meets, not one further in
        hi = lo + hi[0] / 59
        for _ in range(8): c = (lo + hi) / 2; i = sk.f(*mk(c)) < 0; lo = np.where(i, c, lo); hi = np.where(i, hi, c)
        return np.stack(np.broadcast_arrays(*mk((lo + hi) / 2)), 1)
    S_ = 2      # the skin is smooth: every second dot will do, the rest lie between
    from scipy.ndimage import zoom
    for view, (x0, y0, w, h) in dict(side=(0, 0, 1024, 512), top=(0, 512, 1024, 256), front=(0, 768, 512, 256), rear=(512, 768, 512, 256)).items():
        gu = (np.arange(0, w, S_) + S_ / 2) * k; gv = (np.arange(0, h, S_) + S_ / 2) * k; U, V = np.meshgrid(gu, gv); off = wide / 2 if view in ('side', 'top') else 0; p = at(view, U.ravel() - off, V.ravel()); n = sk.normal(p)
        ao = np.ones(len(p)); g = lambda q: np.minimum(sk.f(*q.T), np.maximum(q[:, 1], 0))      # how much of the sky and the street a spot sees: the road is near below it
        occ = 0
        for d, wt in ((.04, .30), (.10, .30), (.22, .30), (.45, .28), (.8, .22)): occ = occ + wt * np.clip((d - g(p + n * d)) / d, 0, 1)
        ao = np.clip(1 - occ, .10, 1); up = lambda a: np.stack([zoom(a[..., i].reshape(len(gv), len(gu)), S_, order=1, mode='nearest', grid_mode=True) for i in range(a.shape[-1])], -1); q = up(p).reshape(-1, 3); nn = up(n).reshape(-1, 3); ao = up(ao[:, None]).ravel(); dark = np.ones(len(q)); trim = np.zeros(len(q)); px = k
        f_ = np.abs(sk.f(*q.T)) < .02
        for lv, vw, d, o, mt, dep, gate in K['cut'] + K.get('marks', []):
            if mt in (GLASS, PAINT, HIDE) or getattr(d, 'pane', False): continue
            e = d(*vw(q)) + o; ok = gate(q) & f_; cov = np.clip(.5 - e / px, 0, 1) * ok
            if mt == GAP: wd = getattr(d, 'w', .003); dark = np.minimum(dark, 1 - .96 * np.clip((.0029 + max(0, wd - .003) - (e + wd)) / px + .5, 0, 1) * ok); dark = np.minimum(dark, 1 - .16 * np.exp(-np.maximum(e, 0) / .009) * ok)
            elif mt in (PLASTIC, GLOSS, MESH): trim = np.maximum(trim, cov); dark = np.minimum(dark, 1 - .45 * np.exp(-np.abs(e) / .007) * ok)
            else: dark = np.minimum(dark, 1 - .6 * np.exp(-np.abs(e) / .006) * ok)
        I = A[y0:y0 + h, x0:x0 + w]; I[..., 0] = dark.reshape(h, w); I[..., 1] = ao.reshape(h, w); I[..., 2] = trim.reshape(h, w)
        if view == 'side' and Z0: a, b = int((Z0[3] + wide / 2) / k), int((Z0[4] + wide / 2) / k); yy = (np.arange(h) + .5) * k; I[:, a:b, 0] = 1; I[:, a:b, 2] = 0; I[:, a:b, 1] = np.clip(.45 + .55 * (yy[:, None] - .5) / 1.3, .4, 1)
    if 'words' in K:
        L = letters(K['words'](lambda z, y: ((z + wide / 2) / k, 512 - y / k), k)); A[:512, :, 3] = L[::-1]
    return A
def pack(path, names, pool):      # size, layers, mip levels, then every level with all its layers, as ASTC 6x6
    L = pool.map(picture, names)
    def mips(a):
        r = [a]
        while r[-1].shape[0] > 4: x = r[-1]; r.append((x[::2, ::2] + x[1::2, ::2] + x[::2, 1::2] + x[1::2, 1::2]) / 4)
        return r
    with open(path, 'wb') as f:
        T_ = [mips(a) for a in L]; f.write(struct.pack('<iii', PX, len(L), len(T_[0]))); [f.write(z) for z in pool.map(squeeze, [T_[i][l] for l in range(len(T_[0])) for i in range(len(T_))])]
def squeeze(a): import astc_encoder as ac; n = a.shape[0]; c = ac.ASTCContext(ac.ASTCConfig(ac.ASTCProfile.LDR, 6, 6, 1, 60), 1); return c.compress(ac.ASTCImage(ac.ASTCType.U8, n, n, 1, (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8).tobytes()), ac.ASTCSwizzle.from_str('RGBA'))
def save(path, cars):
    with open(path, 'wb') as o:
        o.write(struct.pack('<i', len(cars)))
        for c in cars:
            big_ = max(np.abs(l[0]).max() for l in c['lods']); unit = 8000. if big_ < 4 else 32000 / big_; o.write(struct.pack('<9f', *c['head'][:7], unit, c['wide'])); o.write(struct.pack('<i', len(c['lods'])))
            for v, n, f, m, a, t, u in map(welded, c['lods']):
                assert len(v) < 65000, len(v); o.write(struct.pack('<2i', len(v), f.size)); P = np.clip(np.round(v * unit), -32767, 32767).astype('<i2'); N = np.clip(np.round(n * 127), -127, 127).astype('i1'); T = np.round(t[:, :3] * unit).astype('<i2'); U = np.round(np.clip(u, -4, 4) * 8000).astype('<i2')
                o.write(P.tobytes()); o.write(N.tobytes()); o.write(m.astype('u1').tobytes()); o.write(np.clip(a * 255, 0, 255).astype('u1').tobytes()); o.write(T.tobytes()); o.write(np.round(t[:, 3]).astype('u1').tobytes()); o.write(U.tobytes()); o.write(f.astype('<u2').tobytes())
            g = c['grid']; o.write(struct.pack('<3i4f', *g['n'], *g['lo'], g['h'])); o.write(np.clip(np.round(g['d'] * 8000), -32767, 32767).astype('<i2').tobytes())
if __name__ == '__main__':
    names = sys.argv[2].split(',') if len(sys.argv) > 2 else list(KINDS)
    with Pool(min(4, len(names) * 2)) as pool: R = {(n, l): pool.apply_async(make, (n, l)) for n in names for l in range(4)}; G = {n: pool.apply_async(grid, (n,)) for n in names}; cars = [dict(head=KINDS[n]()['head'], wide=KINDS[n]().get('wide', 5.2), lods=[R[n, l].get() for l in range(4)], grid=G[n].get()) for n in names]
    for n, c in zip(names, cars): print(n, [f'{len(l[0])}/{len(l[2])}' for l in map(welded, c['lods'])])
    save(sys.argv[1], cars)
    with Pool(4) as pool: pack(sys.argv[1].replace('cars.bin', 'carskin.bin'), names, pool)
