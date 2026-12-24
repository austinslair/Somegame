#!/usr/bin/env python3
"""Sculpts Gannet, the player's body, and writes model/gannet.bin. Run it after changing anything here: sculpt.py [output]
Muscles are soft blobs melted together (a distance field); that is turned into a mesh, thinned out, coloured and tied to the bones that body.cpp moves.
The model faces +z with y up, feet at y = -.013, and stands with its arms held away from its sides."""
import sys, os, numpy as np
from concurrent.futures import ThreadPoolExecutor
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix, diags
import fast_simplification
V = lambda *a: np.array(a, np.float32)
norm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def rot(ax, a): c, s = np.cos(a), np.sin(a); return np.array({'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[ax])
def frame(R, t): M = np.eye(4); M[:3, :3] = R; M[:3, 3] = t; return M
def into(M, p): return ((p - M[:3, 3]) @ M[:3, :3]).astype(np.float32)          # world to local, for frames without scale
# ---------------------------------------------------------------- soft shapes
def cone(p, a, b, ra, rb, flat=None):                                             # a tapering limb. flat: squash along an axis
    a, b = V(*a), V(*b); ba = b - a; t = np.clip(((p - a) @ ba) / (ba @ ba), 0, 1); d = p - a - t[..., None] * ba
    if flat: d = d / V(*flat)
    return np.sqrt((d * d).sum(-1)) - (ra + (rb - ra) * t)
def blob(p, c, r, R=None):                                                        # an egg
    q = p - V(*c); q = q @ R.astype(np.float32) if R is not None else q; r = V(*r); k0 = np.sqrt(((q / r) ** 2).sum(-1)); k1 = np.sqrt(((q / (r * r)) ** 2).sum(-1)); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def melt(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def carve(a, b, k): return -melt(-a, b, k)
def stack(k, *s):
    d = s[0]
    for q in s[1:]: d = melt(d, q, k)
    return d
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
# ---------------------------------------------------------------- the skeleton as body.cpp has it, arms swung out
L1, L2, LA, LB = .29, .255, .43, .42; SHO, HIP = V(.188, 1.415, -.012), V(.09, .915, 0); TH = np.radians(48)
FL = np.array([[.043, .026, .021], [.047, .03, .022], [.044, .028, .021], [.035, .021, .019], [.029, .025, .019]]); FB = np.array([[-.0315, .001, -.043], [-.0105, .004, -.047], [.0105, .002, -.045], [.0305, -.002, -.039], [-.0335, -.0105, .012]])
FR = np.array([[.0098, .0092, .0084, .0074], [.0101, .0096, .0088, .0077], [.0098, .0092, .0084, .0074], [.0086, .008, .0073, .0066], [.0128, .0112, .0106, .0088]]); FAN = [.2, .055, -.105, -.27, .6]; ROLL = .85
Marm = frame(rot('z', TH), SHO); Mfore = Marm @ frame(np.eye(3), (0, -L1, 0)); Mcuff = Mfore @ frame(rot('x', -np.pi / 2) @ rot('z', -1.35), (0, -L2, 0)); Mhand = Mcuff @ frame(np.eye(3), (0, -.001, -.062))   # left arm of the model, x > 0. The hand: fingers along -z, palm down -y
Mleg = frame(np.eye(3), HIP); Mshin = Mleg @ frame(np.eye(3), (0, -LA, 0)); Mfoot = Mshin @ frame(np.eye(3), (0, -LB, 0))
fingers = [frame(rot('y', FAN[f]) @ rot('z', -ROLL if f == 4 else 0), FB[f]) for f in range(5)]   # in the space of the hand; every joint straight
# ---------------------------------------------------------------- the body
def arm(p):
    q = into(Marm, p) / V(1.08, 1, 1.09); d = stack(.035, cone(q, (0, -.01, 0), (0, -.27, 0), .040, .034), blob(q, (-.003, -.165, .021), (.035, .078, .035)), blob(q, (.010, -.135, -.022), (.031, .090, .031)), blob(q, (-.014, -.150, -.020), (.028, .092, .029)))
    delt = stack(.022, blob(q, (.016, -.046, .002), (.050, .086, .048)), blob(q, (.004, -.048, .030), (.036, .070, .030)), blob(q, (.004, -.050, -.030), (.036, .070, .030))); return melt(d, delt, .014)
def fore(p):
    q = into(Mfore, p); g = np.interp(-q[..., 1], [0, .06, .17, L2], [1.09, 1.16, 1.09, .97]).astype(np.float32); q = np.stack([q[..., 0] / g, q[..., 1], q[..., 2] / g], -1); return stack(.03, cone(q, (0, .015, 0), (0, -.10, 0), .035, .033), cone(q, (0, -.09, 0), (0, -L2 - .02, 0), .033, .0225, (.86, 1, 1.22)), blob(q, (.018, -.050, .012), (.024, .085, .027)), blob(q, (-.015, -.068, .002), (.024, .080, .029)), blob(q, (.004, -.075, -.018), (.024, .085, .020)), blob(q, (0, .004, -.022), (.018, .024, .016)))
side = lambda f: lambda p: f(np.concatenate([np.abs(p[..., :1]), p[..., 1:]], -1))
def torso(p):
    p = p / np.stack([np.interp(p[..., 1], [1.0, 1.15, 1.32, 1.45, 1.5], [1.02, 1.00, 1.09, 1.10, 1.0]).astype(np.float32)] + [np.ones(p.shape[:-1], np.float32)] * 2, -1)
    # the core follows a curved spine: deep chest leaning back, small of the back drawn in, hips tipped
    d = stack(.085, blob(p, (0, 1.290, -.010), (.140, .175, .108), rot('x', -.13)), blob(p, (0, 1.095, .014), (.108, .150, .076)), blob(p, (0, .968, .000), (.120, .095, .086)), cone(p, (.02, 1.395, -.026), (.150, 1.405, -.020), .060, .046))
    d = melt(d, cone(p, (.128, 1.350, -.044), (.080, 1.085, -.022), .046, .030), .06)                                                        # the back muscles that make the V, armpit to waist
    d = melt(d, blob(p, (.078, 1.350, -.084), (.056, .070, .028), rot('z', .22)), .040)                                                      # shoulder blades
    d = melt(d, cone(p, (.014, 1.470, -.058), (.008, 1.250, -.092), .034, .020), .055); d = melt(d, cone(p, (.032, 1.190, -.074), (.034, 1.000, -.064), .024, .022), .050)
    d = melt(d, cone(p, (.020, 1.488, -.036), (.172, 1.440, -.018), .036, .036), .045); neck = cone(p, (0, 1.40, -.026), (0, 1.60, -.018), .056, .049); neck = melt(neck, cone(p, (.012, 1.430, .020), (.040, 1.590, -.022), .010, .013), .03); d = melt(d, neck, .04)
    d = melt(d, blob(p, (.092, 1.045, .016), (.030, .066, .058)), .040)                                                                      # the sides of the waist
    for y, w, h, z in ((1.216, .034, .0285, .0885), (1.156, .035, .0285, .0835), (1.096, .034, .0290, .0775), (1.012, .032, .052, .0720)): d = melt(d, blob(p, (.0345, y, z), (w * 1.05, h * 1.08, .0145), rot('z', .06)), .017)
    pec = melt(blob(p, (.070, 1.336, .062), (.086, .060, .029), rot('z', .14) @ rot('x', -.16)), blob(p, (.126, 1.366, .036), (.060, .040, .034), rot('z', .5)), .050); d = melt(d, pec, .022)
    spine = np.minimum(cone(p, (0, 1.43, -.124), (0, 1.28, -.145), .003, .003), cone(p, (0, 1.28, -.145), (0, 1.04, -.109), .003, .003)); d = carve(d, spine, .034); return carve(d, cone(p, (0, 1.37, .119), (0, 1.03, .1045), .003, .003), .020)
def leg(p):
    q = into(Mleg, p); g = np.interp(-q[..., 1], [0, .2, .41, .50, .56, .66, .80], [1.05, 1.08, 1.05, 1.09, 1.16, 1.12, 1.06]).astype(np.float32); q = np.stack([q[..., 0] / g, q[..., 1], q[..., 2] / g], -1); d = stack(.045, cone(q, (-.008, .0, -.004), (0, -.41, 0), .066, .043), blob(q, (-.026, .008, -.044), (.066, .078, .062)), blob(q, (-.002, -.03, .0), (.056, .10, .060)))
    d = stack(.040, d, blob(q, (.026, -.215, .014), (.036, .160, .046), rot('z', .03)), blob(q, (.004, -.190, .042), (.034, .160, .032)), blob(q, (-.026, -.340, .022), (.026, .058, .030), rot('z', -.2)), blob(q, (.016, -.215, -.038), (.033, .155, .036)), blob(q, (-.022, -.215, -.034), (.031, .150, .036)), blob(q, (-.030, -.095, .004), (.040, .110, .050)))
    d = melt(d, blob(q, (0, -.425, .030), (.026, .032, .022)), .02)
    s = stack(.03, cone(q, (0, -.42, -.002), (0, -.83, -.006), .041, .027), blob(q, (0, -.47, .024), (.022, .035, .018))); s = stack(.03, s, blob(q, (-.019, -.545, -.026), (.030, .092, .034)), blob(q, (.020, -.530, -.025), (.028, .085, .032)), blob(q, (.012, -.58, .014), (.022, .125, .020)), cone(q, (0, -.66, -.028), (0, -.86, -.032), .012, .010)); return melt(d, s, .03)
def foot(p):
    q = into(Mfoot, p); d = stack(.035, cone(q, (0, .035, -.006), (0, -.02, -.004), .029, .033), blob(q, (0, -.042, -.036), (.031, .038, .038)), cone(q, (0, -.022, .006), (.004, -.054, .11), .033, .023), blob(q, (.004, -.058, .112), (.043, .024, .046)), blob(q, (-.004, -.062, .152), (.036, .019, .036)), blob(q, (.020, -.058, .035), (.022, .022, .06)))
    d = melt(d, melt(blob(q, (-.024, .002, -.004), (.013, .016, .014)), blob(q, (.024, -.006, -.010), (.012, .016, .013)), .005), .014); return carve(d, q[..., 1] + .076, .008)
DROP = .007
BIG = 1.075; NAPE = V(0, 1.565, -.012)
def small(p): return (p - NAPE) / BIG + NAPE + V(0, DROP, 0)
def head(p):                                                                       # a face under tight cloth: skull, brow, nose, lips, square jaw
    p = small(p); d = stack(.05, blob(p, (0, 1.676, -.012), (.0765, .083, .096)), blob(p, (0, 1.644, .016), (.064, .076, .072)), cone(p, (.047, 1.606, -.006), (.020, 1.568, .054), .0185, .0185), blob(p, (0, 1.570, .064), (.025, .018, .018)), blob(p, (0, 1.602, .060), (.030, .026, .026)))
    d = melt(d, blob(p, (.044, 1.630, .044), (.021, .016, .026)), .035); d = melt(d, cone(p, (.006, 1.676, .082), (.047, 1.688, .056), .011, .010), .030)
    d = melt(d, melt(cone(p, (0, 1.664, .084), (0, 1.630, .0945), .0055, .0085), blob(p, (.007, 1.627, .088), (.007, .006, .008)), .010), .022)
    d = melt(d, blob(p, (0, 1.6035, .0855), (.020, .0048, .008)), .012); return melt(d, blob(p, (0, 1.5935, .0835), (.017, .0050, .008)), .012)
# the lenses: an outline drawn round the side of the head (how far round, how high), pressed out of the mask
LENS = np.array([[.0160, 1.6350], [.0265, 1.6265], [.0410, 1.6240], [.0540, 1.6310], [.0610, 1.6480], [.0590, 1.6670], [.0440, 1.6620], [.0285, 1.6500]])
BROW = np.array([[.0095, 1.6350], [.0205, 1.6205], [.0400, 1.6155], [.0580, 1.6225], [.0680, 1.6420], [.0710, 1.6650], [.0705, 1.6870], [.0670, 1.6925], [.0560, 1.6830], [.0410, 1.6690], [.0240, 1.6550]])
def outline(p, P=LENS):
    p = small(p); q = np.stack([np.arctan2(np.abs(p[..., 0]), p[..., 2] + .012) * .088, p[..., 1]], -1); n = 10; c = []                                    # a smooth closed curve through the points
    for i in range(len(P)):
        A, B, C, D = P[i - 1], P[i], P[(i + 1) % len(P)], P[(i + 2) % len(P)]
        for t in np.arange(n) / n: c.append(.5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - D) * t * t + (3 * B - A - 3 * C + D) * t ** 3))
    c = np.array(c, np.float32); d = np.full(q.shape[:-1], 9., np.float32); ins = np.zeros(q.shape[:-1], bool)
    for i in range(len(c)):
        a, b = c[i], c[(i + 1) % len(c)]; e = b - a; w = q - a; t = np.clip((w @ e) / (e @ e), 0, 1); r = w - t[..., None] * e; d = np.minimum(d, np.sqrt((r * r).sum(-1))); y = (a[1] > q[..., 1]) != (b[1] > q[..., 1]); ins ^= y & (w[..., 0] < e[0] * w[..., 1] / (e[1] if abs(e[1]) > 1e-9 else 1e-9))
    return np.where(ins, -d, d)
def lens(p): return np.maximum(np.maximum(carve(side(head)(p) - .0032, -outline(p), .0035), -p[..., 2] - .03), -side(head)(p) - .004)
def rim(p): h = side(head)(p); return np.maximum(np.maximum(carve(h - .0013, -outline(p, BROW), .0025), -p[..., 2] - .03), -h - .004)          # the black round each eye, heaviest above
BOOT = .435
def boot_v(p): return np.where(p[..., 1] < .6, np.clip((p[..., 2] + .02) * 12, -1, 1), 0)                                   # the boots stand a little higher in front
def body(p):
    d = melt(torso(p), leg(p), .035); a = melt(arm(p), fore(p), .02); d = melt(d, a, .035); d = melt(d, foot(p), .02) - .0022 * sm(BOOT + .003, BOOT - .001, p[..., 1] - .022 * boot_v(p)); return melt(d, head(p), .012)
# ---------------------------------------------------------------- the hand, in its own space
def finger(p, f):
    q = into(fingers[f], p); z = [0, -FL[f][0], -FL[f][0] - FL[f][1], -FL[f].sum()]; r = FR[f]; tip = z[3] + r[3]
    d = stack(.0008, cone(q, (0, 0, z[0]), (0, 0, z[1]), r[0], r[1], (1, .98, 1)), cone(q, (0, 0, z[1]), (0, 0, z[2]), r[1], r[2] * .98), cone(q, (0, 0, z[2]), (0, -.0004, tip), r[2], r[3], (1, .92, 1)))
    for k in (1, 2): d = melt(d, blob(q, (0, r[k] * .34, z[k]), (r[k] * .72, r[k] * .74, r[k] * .95)), .0025)                              # knuckles
    d = melt(d, blob(q, (0, -r[3] * .32, tip + .003), (r[3] * .92, r[3] * .75, r[3] * 1.25)), .002)                                          # the pad of the tip
    for k, w in ((0, .8), (1, .9)): d = melt(d, blob(q, (0, -r[k] * .42, (z[k] * (.35 if k == 0 else .5) + z[k + 1] * (.65 if k == 0 else .5))), (r[k] * w * .9, r[k] * .70, FL[f][k] * .36)), .002)
    for k in (1, 2): d = carve(d, cone(q, (-.012, -r[k] * 1.24, z[k]), (.012, -r[k] * 1.24, z[k]), .0022, .0022), .003)                        # the creases underneath
    return d
def palm(p):
    d = None
    for f in range(4):
        b = FB[f]; c = cone(p, (b[0] * .50, .004, .046), (b[0], b[1] - .0015, b[2] + .004), .0115, .0105 if f < 3 else .0095); d = c if d is None else melt(d, c, .012)
        d = melt(d, blob(p, (b[0], b[1] + .0045, b[2] + .002), (.0078, .0072, .0095)), .007)                                                  # the row of knuckles
        d = melt(d, cone(p, (b[0] * .55, .0125, .030), (b[0], b[1] + .0085, b[2] + .006), .0018, .0022), .006)                               # tendons
    d = stack(.014, d, blob(p, (0, -.004, .004), (.034, .0125, .046)), blob(p, (.024, -.009, .022), (.0145, .0135, .036)), blob(p, (0, -.0095, -.030), (.034, .0085, .0125)))
    d = melt(d, cone(p, (-.012, -.008, .044), (-.0325, -.0105, .010), .0135, .0135), .014); d = melt(d, blob(p, (-.024, -.013, .020), (.0155, .0125, .027), rot('y', .45)), .012)   # the ball of the thumb
    web = cone(p, (-.030, -.006, -.016), (-.036, -.009, -.002), .0065, .0075); d = melt(d, web, .016)                                          # skin between thumb and finger
    d = carve(d, blob(p, (.002, -.0265, .000), (.017, .0095, .028)), .014)
    w = cone(p, (0, .001, .040), (0, .001, .13), .0240, .0272, (1.20, .90, 1)); w = melt(w, blob(p, (.021, .008, .066), (.009, .009, .010)), .012); return melt(d, w, .026)
def hand(p):
    fs = [finger(p, f) for f in range(5)]; g = fs[0]
    for f in fs[1:4]: g = np.minimum(g, f)
    h = palm(p); a = melt(h, g, .009); return melt(a, fs[4], .016)
# the mark on the chest: a gannet folding its wings into a dive
def mark2(x, y):
    x = np.abs(x); q = np.stack([x, y], -1)
    def limb(*P):
        d = np.full(x.shape, 9., np.float32)
        for (ax, ay, ra), (bx, by, rb) in zip(P, P[1:]): e = V(bx - ax, by - ay); w = q - V(ax, ay); t = np.clip((w @ e) / (e @ e), 0, 1); d = np.minimum(d, np.sqrt(((w - t[..., None] * e) ** 2).sum(-1)) - (ra + (rb - ra) * t))
        return d
    return np.minimum.reduce([limb((0, .024, .0024), (0, .014, .0044), (0, .002, .0036), (0, -.012, .0066), (0, -.028, .0052), (0, -.040, .0012)),
        limb((.002, .012, .0020), (.017, .024, .0021), (.029, .041, .0018), (.019, .066, .0006)), limb((.002, .008, .0020), (.026, .013, .0021), (.041, .027, .0018), (.040, .051, .0006)),
        limb((.002, .003, .0022), (.030, .005, .0024), (.050, -.014, .0022), (.054, -.055, .0016), (.047, -.098, .0005)), limb((.002, -.002, .0020), (.021, -.004, .0021), (.034, -.022, .0019), (.035, -.048, .0013), (.031, -.074, .0005))])
def mark(p): h = side(body)(p); return np.maximum(np.maximum(mark2(p[..., 0], p[..., 1] - 1.338), np.abs(h) - .0014), -p[..., 2])
# ---------------------------------------------------------------- from field to mesh
def mesh(f, lo, hi, h, keep):
    lo, hi = V(*lo), V(*hi); n = np.ceil((hi - lo) / h).astype(int) + 1; B = 24; D = np.full(n, 1., np.float32); jobs = [(i, j, k) for i in range(0, n[0], B) for j in range(0, n[1], B) for k in range(0, n[2], B)]
    def one(o):
        c = lo + (np.array(o) + B / 2) * h; r = B * h * .87 + .01
        if abs(f(c[None].astype(np.float32))[0]) > r * 1.6: D[o[0]:o[0] + B, o[1]:o[1] + B, o[2]:o[2] + B] = f(c[None].astype(np.float32))[0]; return
        g = [np.arange(o[a], min(o[a] + B, n[a])) for a in range(3)]; P = np.stack(np.meshgrid(*[lo[a] + g[a] * h for a in range(3)], indexing='ij'), -1).astype(np.float32); D[g[0][0]:g[0][-1] + 1, g[1][0]:g[1][-1] + 1, g[2][0]:g[2][-1] + 1] = f(P)
    with ThreadPoolExecutor(4) as ex: list(ex.map(one, jobs))
    v, t, _, _ = marching_cubes(D, 0); v = (lo + v * h).astype(np.float32); t = t.astype(np.int32)
    if len(t) > keep: v, t = fast_simplification.simplify(v, t, target_count=keep, agg=4)
    for _ in range(3): v = v - grad(f, v) * f(v)[:, None]                          # back onto the surface
    n = grad(f, v); a = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); 
    if (a * n[t[:, 0]]).sum() < 0: t = t[:, ::-1]
    return v.astype(np.float32), t.astype(np.int32), n.astype(np.float32)
def grad(f, v, e=.0006):
    v = v.astype(np.float32); return norm(np.stack([f(v + V(*(e * (a == k) for a in range(3)))) - f(v - V(*(e * (a == k) for a in range(3)))) for k in range(3)], -1))
def shade(f, v, n, s=1.):                                                            # how open each spot is to the sky, felt out along the normal
    o = np.zeros(len(v)); w = 1.
    for h in (.006, .014, .03, .06): o += w * np.maximum(h * s - f((v + n * h * s).astype(np.float32)), 0) / (h * s); w *= .6
    return np.clip(1 - o * .62, .15, 1)
def smooth(t, W, n, k=.5):                                                         # let weights run into each other along the surface
    N = len(W); e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (N, N)).tocsr(); A = diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
    for _ in range(n): W = W * (1 - k) + (A @ W) * k
    return W

# ---------------------------------------------------------------- the suit: which chart of web lines each spot is on, red or blue, and which bones move it
def armchart(p): q = into(Marm, np.concatenate([np.abs(p[:, :1]), p[:, 1:]], -1)); return q, -q[:, 1], np.hypot(q[:, 0], q[:, 2])
def suit(p, n):
    ax = np.abs(p[:, 0]); y, z = p[:, 1], p[:, 2]; q, t, rr = armchart(p); inarm = sm(-.05, .06, t) * sm(.135, .085, rr); inarm = np.where(t > .20, 1, inarm) * (y > .8) ; inarm = np.where((t > .2) & (rr > .13), 0, inarm)
    ang = np.abs(np.arctan2(q[:, 2], q[:, 0])); red_arm = (np.interp(t, [-.1, .03, .08, .17, .32, .355, .375], [4, 2.0, 1.30, 1.02, .95, 1.3, 4]) - ang) * .045
    half = np.interp(y, [1.00, 1.05, 1.14, 1.22, 1.30, 1.365, 1.41], [.052, .055, .067, .086, .108, .134, .34]); mid = 1.022 - .040 * np.clip(1 - ax / .13, 0, 1) * sm(-.02, .05, z); belt = .022 - np.abs(y - mid); tors = np.where(y > mid, half - ax, -.05); tors = np.maximum(tors, belt); boot = BOOT + .022 * boot_v(p) - y; tors = np.maximum(tors, boot)
    red = np.clip(tors * (1 - inarm) + red_arm * inarm, -.05, .05); tau = 2 * np.pi; sx = np.where(p[:, 0] < 0, -1, 1)
    U = np.zeros((4, len(p))); W = np.zeros((4, len(p))); N = np.array([16, 8, 8, 14])
    U[0] = np.arctan2(p[:, 0], z + .012) / tau * 16; W[0] = ((1.50 - y) + .8 * np.maximum(np.hypot(p[:, 0], z * 1.3) - .07, 0)) / .054
    U[1] = np.arctan2(q[:, 2], q[:, 0]) / tau * 8; W[1] = t / .050 + .45
    U[2] = np.arctan2(ax - .09, z + .012) / tau * 8; W[2] = (.40 - y + .9 * np.maximum(z - .03, 0)) / .052
    d = norm(p - V(0, 1.650 - DROP, -.012)); U[3] = np.arctan2(p[:, 0], y - 1.650 + DROP) / tau * 14; W[3] = np.arccos(np.clip(d[:, 2], -1, 1)) / .46 + 100                                 # 100 and up: the head, whose lines all start from one spot between the eyes
    c = np.where((y > 1.532) | ((z > .032) & (y > 1.514)), 3, np.where(y < .5, 2, np.where((inarm > .5), 1, 0))); return U, W, N, c, red
def bones(p, t):                                                                    # 0 hips 1 chest 2,3 arms 4,5 forearms (wrist end) 6,7 thighs 8,9 shins 10,11 feet 12 head 13,14 elbow end 15,16 middle of the forearm
    B = np.zeros((len(p), 17)); y, z = p[:, 1], p[:, 2]; q, a, rr = armchart(p); R = p[:, 0] > 0; arm_ = np.where((a > .16) & (rr < .12), 1, sm(-.035, .085, a) * sm(.135, .075, rr)) * (y > .8); fo = sm(L1 - .035, L1 + .035, a); f = np.clip((a - L1) / L2, 0, 1); mid = np.clip(1 - np.abs(f - .5) / .42, 0, 1); end = np.clip((f - .5) / .42, 0, 1); el = np.clip(1 - mid - end, 0, 1)
    hd = np.maximum(sm(1.478, 1.575, y), sm(.015, .04, z) * sm(1.51, 1.535, y)); ch = sm(1.0, 1.17, y); lg = sm(.975, .835, y + .25 * np.maximum(-z - .03, 0)); kn = sm(.485 + .05, .485 - .05, y); an = np.maximum(sm(.115, .055, y), sm(.045, .07, z) * (y < .12)); r = sm(-.022, .022, p[:, 0])
    core = 1 - arm_; B[:, 12] = core * hd; B[:, 1] = core * (1 - hd) * ch; low = core * (1 - hd) * (1 - ch); B[:, 0] = low * (1 - lg)
    for i, m in ((0, 1 - r), (1, r)): B[:, 6 + i] = low * lg * m * (1 - kn); B[:, 8 + i] = low * lg * m * kn * (1 - an); B[:, 10 + i] = low * lg * m * kn * an
    for i, m in ((0, ~R), (1, R)): B[:, 2 + i] = arm_ * m * (1 - fo); B[:, 13 + i] = arm_ * m * fo * el; B[:, 15 + i] = arm_ * m * fo * mid; B[:, 4 + i] = arm_ * m * fo * end
    B = smooth(t, B, 6); o = np.argsort(-B, 1)[:, :4]; w = np.take_along_axis(B, o, 1); return o.astype(np.int8), w / w.sum(1, keepdims=True)
def cut(t, c, U, W, N):                                                             # one chart for each triangle; corners are doubled where charts meet and where a chart closes on itself
    ct = np.sort(c[t], 1)[:, 1]; u = U[ct[:, None], t]; far = (u.max(1) - u.min(1)) > N[ct] / 2; up = (far[:, None] & (u < 0)).astype(int); key = t.astype(np.int64) * 16 + ct[:, None] * 2 + up; k, inv = np.unique(key.ravel(), return_inverse=True); vi, ci, w = k // 16, (k % 16) // 2, k % 2
    return vi, inv.reshape(-1, 3).astype(np.uint16), U[ci, vi] + w * N[ci], W[ci, vi]
i8 = lambda a: np.clip(np.round(a * 127), -127, 127).astype(np.int8)
half = lambda a: a.astype(np.float16)
def pack(*c): n = len(c[0]); return np.hstack([np.frombuffer(np.ascontiguousarray(a).tobytes(), np.uint8).reshape(n, -1) for a in c]).tobytes(), n
z4 = lambda n: np.hstack([i8(n), np.zeros((len(n), 1), np.int8)])
kind = lambda n, k: np.tile(np.array([k, 0, 0, 0], np.int8), (n, 1))
def make_body():
    B = side(body); v, t, n = mesh(B, (-.66, -.03, -.18), (.66, 1.80, .24), .0055, 33000); a = shade(B, v, n) ** 1.35 * np.clip(.5 + .5 * shade(B, v, n, .4), 0, 1); U, W, N, c, red = suit(v, n); I, w = bones(v, t); vi, tt, u, vv = cut(t, c, U, W, N)
    parts = [(v[vi], n[vi], u, vv, red[vi], a[vi], np.zeros(len(vi)), I[vi], w[vi], tt)]
    for f, lo, hi, h, keep, k, b in ((lens, (-.09, 1.58, -.05), (.09, 1.71, .13), .0011, 1500, 1, 12), (rim, (-.09, 1.58, -.05), (.09, 1.72, .13), .0009, 3400, 2, 12), (mark, (-.07, 1.23, .0), (.07, 1.415, .17), .0008, 6400, 2, 1)):
        v, t, n = mesh(f, lo, hi, h, keep)
        if b == 1: n = grad(B, v); I, w = bones(v, t)
        else: I = np.tile(np.array([b, 0, 0, 0], np.int8), (len(v), 1)); w = np.tile([1., 0, 0, 0], (len(v), 1))
        z = np.zeros(len(v)); parts.append((v, n, z, z, z, z + 1, z + k, I, w, t.astype(np.uint16)))
    C = [np.concatenate([p[k] for p in parts]) for k in range(9)]; o = 0; T = []
    for p in parts: T.append(p[9].astype(np.uint32) + o); o += len(p[0])
    m0 = C[0][T[0]].mean(1); top = m0[:, 1] > 1.488 + .5 * np.maximum(np.abs(m0[:, 0]) - .05, 0); low, up = T[0][~top], np.vstack([T[0][top], T[1], T[2]]); low = np.vstack([low, T[3]])                             # you never see your own head: it is a piece of its own
    data, nv = pack(C[0].astype(np.float32), z4(C[1]), np.stack([C[2], C[3]], 1).astype(np.float32), half(np.stack([C[4], C[5]], 1)), np.stack([C[6]] + [C[6] * 0] * 3, 1).astype(np.int8), C[7], i8(C[8])); assert nv < 65536
    UN = [frame(np.eye(3), (0, .95, 0)), frame(np.eye(3), (0, 1.07, 0))]; mir = np.diag([-1., 1, 1, 1]); L = lambda M: mir @ M @ mir; two = lambda M: [L(M), M]; UN += two(Marm) + two(Mfore) + two(Mleg) + two(Mshin) + two(Mfoot) + [frame(np.eye(3), (0, 1.475, -.006))] + two(Mfore) + two(Mfore)
    return data, nv, low.astype(np.uint16), up.astype(np.uint16), np.stack([np.linalg.inv(m).T for m in UN]).astype(np.float32)
def make_hand():
    v, t, n = mesh(hand, (-.10, -.05, -.17), (.07, .05, .118), .0012, 11000); a = shade(hand, v, n, .3); t = t[(v[t][:, :, 2] < .1165).all(1)]; F = np.stack([finger(v, f) for f in range(5)], 1); L = [into(fingers[f], v) for f in range(5)]; H = palm(v); W5 = np.zeros((len(v), 5))
    for f in range(5): q = L[f]; r = np.hypot(q[:, 0], q[:, 1]); near = (F[:, f] <= np.delete(F, f, 1).min(1)); W5[:, f] = near * sm(.010 if f < 4 else .012, -.010, q[:, 2]) * sm(FR[f][0] * 2.3, FR[f][0] * 1.35, r) * np.where(q[:, 2] < -.012, 1, 1)
    W5 = smooth(t, W5, 3); g = W5.argmax(1); w = np.clip(W5.max(1), 0, 1); q = np.stack(L)[g, np.arange(len(v))]; nq = np.stack([n @ fingers[f][:3, :3] for f in range(5)])[g, np.arange(len(v))]
    U = np.zeros((6, len(v))); W = np.zeros((6, len(v))); N = np.array([8] + [4] * 5); U[0] = np.arctan2(v[:, 0], v[:, 1] - .001) / 2 / np.pi * 8; W[0] = (v[:, 2] - .001) / .0270
    for f in range(5): U[1 + f] = np.arctan2(L[f][:, 0], L[f][:, 1]) / 2 / np.pi * 4; W[1 + f] = L[f][:, 2] / .0190
    c = np.where((w > .55) & (q[:, 2] < -.002), 1 + g, 0); vi, tt, u, vv = cut(t, c, U, W, N); hem = np.clip(.1145 - v[:, 2], -.05, .05); out = []
    for s in (-1, 1):
        m = V(s, 1, 1); data, nv = pack((v[vi] * m).astype(np.float32), z4(n[vi] * m), np.stack([u * s, vv], 1).astype(np.float32), half(np.stack([hem[vi], a[vi]], 1)), kind(len(vi), 0), (q[vi] * m).astype(np.float32), z4(nq[vi] * m), half(np.stack([g[vi].astype(float), w[vi]], 1))); out.append((data, nv, tt if s > 0 else tt[:, ::-1]))
    return out
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(2) as ex: b, h = ex.submit(make_body), ex.submit(make_hand); body_, (left, right) = b.result(), h.result()
    vb, nb, low, up, un = body_; out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'model', 'gannet.bin'); os.makedirs(os.path.dirname(out), exist_ok=True)
    head_ = np.array([nb, low.size, up.size, left[1], left[2].size, 17], np.int32); 
    with open(out, 'wb') as f:
        f.write(head_.tobytes() + un.tobytes()); f.write(vb)
        for d in (low, up): f.write(np.ascontiguousarray(d).tobytes())
        for d, n, t in (left, right): f.write(d); f.write(np.ascontiguousarray(t).astype(np.uint16).tobytes())
    print('body', nb, 'corners,', low.size // 3, '+', up.size // 3, 'triangles; hand', left[1], left[2].size // 3, ';', os.path.getsize(out) // 1000, 'kB')
