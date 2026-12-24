#!/usr/bin/env python3
"""Sculpts Gannet, the player's body, and writes model/gannet.bin. Run it after changing anything here: sculpt.py [output]
Muscles are soft blobs melted together (a distance field); that is turned into a mesh, thinned out, coloured and tied to the bones that body.cpp moves.
The model faces +z with y up, feet at y = -.013, and stands with its arms held away from its sides."""
import sys, os, re, numpy as np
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
FL = np.array([[.044, .027, .022], [.048, .031, .023], [.045, .029, .022], [.036, .022, .020], [.037, .032, .025]]); FB = np.array([[-.0296, -.0062, -.024], [-.0105, -.0047, -.028], [.0104, -.0053, -.026], [.0296, -.0073, -.019], [-.0285, -.0152, .024]])
FR = np.array([[.0100, .0091, .0082, .0070], [.0102, .0093, .0084, .0072], [.0099, .0090, .0081, .0069], [.0088, .0080, .0072, .0062], [.0132, .0113, .0106, .0084]]); FAN = [.085, .02, -.045, -.13, .52]; ROLL = -.85
Marm = frame(rot('z', TH), SHO); Mfore = Marm @ frame(np.eye(3), (0, -L1, 0)); Mcuff = Mfore @ frame(rot('x', -np.pi / 2) @ rot('z', -1.35), (0, -L2, 0)); Mhand = Mcuff @ frame(np.eye(3), (0, -.001, -.062))   # left arm of the model, x > 0. The hand: fingers along -z, palm down -y
Mleg = frame(np.eye(3), HIP); Mshin = Mleg @ frame(np.eye(3), (0, -LA, 0)); Mfoot = Mshin @ frame(np.eye(3), (0, -LB, 0))
fingers = [frame(rot('y', FAN[f]) @ rot('z', -ROLL if f == 4 else 0), FB[f]) for f in range(5)]   # in the space of the hand; every joint straight
WEB = .0070                                                                             # the joints of the fingers sit this deep in the hand: the skin between them reaches out past the joint, as on a real hand
# ---------------------------------------------------------------- the body
def arm(p):
    q = into(Marm, p) / V(1.08, 1, 1.09); d = stack(.035, cone(q, (0, -.01, 0), (0, -.27, 0), .040, .034), blob(q, (-.003, -.165, .021), (.035, .078, .035)), blob(q, (.010, -.135, -.022), (.031, .090, .031)), blob(q, (-.014, -.150, -.020), (.028, .092, .029)))
    delt = stack(.022, blob(q, (.018, -.040, .002), (.052, .072, .050)), blob(q, (.022, -.085, .002), (.034, .072, .030)), blob(q, (.004, -.040, .032), (.038, .064, .032)), blob(q, (.004, -.042, -.032), (.038, .064, .032))); return melt(d, delt, .012)
def fore(p):
    q = into(Mfore, p); k = sm(-L2 + .090, -L2 + .060, q[..., 1]); d = forearm(q); return d * (1 - k) + (cone(into(Mhand, p), (0, .001, .066), (0, .001, .166), .0205, .0244, (1.17, .90, 1)) + .0013) * k      # under the glove the arm has the glove's own shape, a millimetre in: no lip where it ends
def forearm(q):
    g = np.interp(-q[..., 1], [0, .06, .17, L2], [1.05, 1.06, 1.00, .97]).astype(np.float32); q = np.stack([q[..., 0] / g, q[..., 1], q[..., 2] / g], -1); return stack(.03, cone(q, (0, .015, 0), (0, -.10, 0), .035, .033), cone(q, (0, -.09, 0), (0, -L2 - .02, 0), .033, .0160, (.90, 1, 1.18)), blob(q, (.018, -.050, .012), (.024, .085, .027)), blob(q, (-.015, -.068, .002), (.024, .080, .029)), blob(q, (.004, -.075, -.018), (.024, .085, .020)), blob(q, (0, .004, -.022), (.018, .024, .016)))
side = lambda f: lambda p: f(np.concatenate([np.abs(p[..., :1]), p[..., 1:]], -1))
def torso(p):
    p = p / np.stack([np.interp(p[..., 1], [1.0, 1.15, 1.32, 1.45, 1.5], [1.02, 1.00, 1.09, 1.10, 1.0]).astype(np.float32)] + [np.ones(p.shape[:-1], np.float32)] * 2, -1)
    # the core follows a curved spine: deep chest leaning back, small of the back drawn in, hips tipped
    d = stack(.085, blob(p, (0, 1.290, -.010), (.140, .175, .108), rot('x', -.13)), blob(p, (0, 1.095, .014), (.108, .150, .076)), blob(p, (0, .968, .000), (.120, .095, .086)), cone(p, (.02, 1.395, -.026), (.150, 1.405, -.020), .060, .046))
    d = melt(d, cone(p, (.128, 1.350, -.044), (.080, 1.085, -.022), .046, .030), .06)                                                        # the back muscles that make the V, armpit to waist
    d = melt(d, blob(p, (.078, 1.350, -.084), (.056, .070, .028), rot('z', .22)), .040)                                                      # shoulder blades
    d = melt(d, cone(p, (.014, 1.470, -.058), (.008, 1.250, -.092), .034, .020), .055); d = melt(d, cone(p, (.034, 1.260, -.066), (.034, .985, -.060), .030, .029), .070)
    d = melt(d, cone(p, (.020, 1.488, -.036), (.172, 1.440, -.018), .036, .036), .045); neck = cone(p, (0, 1.40, -.026), (0, 1.60, -.012), .056, .050); neck = melt(neck, cone(p, (.012, 1.430, .020), (.040, 1.590, -.022), .010, .013), .03); d = melt(d, neck, .04)
    d = melt(d, blob(p, (.092, 1.045, .016), (.030, .066, .058)), .040)                                                                      # the sides of the waist
    for y, w, h, z in ((1.216, .034, .0285, .0885), (1.156, .035, .0285, .0835), (1.096, .034, .0290, .0775), (1.012, .032, .052, .0720)): d = melt(d, blob(p, (.0345, y, z), (w * .96, h * 1.10, .0130), rot('z', .06)), .024)
    pec = melt(blob(p, (.070, 1.336, .062), (.086, .060, .029), rot('z', .14) @ rot('x', -.16)), blob(p, (.126, 1.366, .036), (.060, .040, .034), rot('z', .5)), .050); d = melt(d, pec, .022)
    spine = np.minimum(cone(p, (0, 1.43, -.124), (0, 1.28, -.145), .003, .003), cone(p, (0, 1.28, -.147), (0, 1.02, -.122), .003, .003)); d = carve(d, spine, .046); return carve(d, cone(p, (0, 1.37, .119), (0, 1.03, .1045), .003, .003), .020)
def leg(p):
    q = into(Mleg, p); g = np.interp(-q[..., 1], [0, .2, .41, .50, .56, .66, .80], [1.05, 1.08, 1.05, 1.09, 1.16, 1.12, 1.06]).astype(np.float32); q = np.stack([q[..., 0] / g, q[..., 1], q[..., 2] / g], -1); d = stack(.045, cone(q, (-.008, .0, -.004), (0, -.41, 0), .066, .043), blob(q, (-.026, .008, -.044), (.066, .078, .062)), blob(q, (-.002, -.03, .0), (.056, .10, .060)))
    d = stack(.040, d, blob(q, (.026, -.215, .014), (.036, .160, .046), rot('z', .03)), blob(q, (.004, -.190, .042), (.034, .160, .032)), blob(q, (-.026, -.340, .022), (.026, .058, .030), rot('z', -.2)), blob(q, (.016, -.215, -.038), (.033, .155, .036)), blob(q, (-.022, -.215, -.034), (.031, .150, .036)), blob(q, (-.030, -.095, .004), (.040, .110, .050)))
    d = melt(d, blob(q, (0, -.425, .030), (.026, .032, .022)), .02)
    s = stack(.03, cone(q, (0, -.42, -.002), (0, -.83, -.006), .041, .027), blob(q, (0, -.47, .024), (.022, .035, .018))); s = stack(.03, s, blob(q, (-.019, -.545, -.026), (.030, .092, .034)), blob(q, (.020, -.530, -.025), (.028, .085, .032)), blob(q, (.012, -.58, .014), (.022, .125, .020)), cone(q, (0, -.66, -.028), (0, -.86, -.032), .012, .010)); return melt(d, s, .03)
def foot(p):
    q = into(Mfoot, p); d = stack(.035, cone(q, (0, .035, -.006), (0, -.02, -.004), .029, .033), blob(q, (0, -.042, -.036), (.031, .038, .038)), cone(q, (0, -.022, .006), (.004, -.054, .11), .033, .023), blob(q, (.004, -.058, .112), (.043, .024, .046)), blob(q, (-.004, -.062, .152), (.036, .019, .036)), blob(q, (.020, -.058, .035), (.022, .022, .06)))
    d = melt(d, melt(blob(q, (-.024, .002, -.004), (.013, .016, .014)), blob(q, (.024, -.006, -.010), (.012, .016, .013)), .005), .014); return carve(d, q[..., 1] + .076, .008)
# The head is built from its outlines: at each height how far it reaches to the front, to the back and to the side (metres), with round sections between them
def _outline():
    f = np.array([[0, 53, 77], [2.5, 41, 93], [8.5, 32.5, 99.5], [14.5, 26.5, 104.5], [20.5, 21.5, 107.5], [26.5, 18.5, 109.8], [32.5, 16.8, 111.5], [38.5, 16.4, 112.5], [44.5, 16.9, 112.7], [50.5, 17.0, 112], [56.5, 16.3, 110.7], [62.5, 14.8, 109], [68.5, 13.5, 106.3], [74.5, 13.4, 102.7], [80.5, 14.3, 98.6], [86.5, 15.4, 94.6], [92.5, 16.7, 91.5], [98.5, 18.3, 87], [104.5, 20.6, 76], [110.5, 25, 60], [115, 33, 47]], float)
    w = np.array([[0, 9], [3.5, 19.5], [8.5, 26.8], [13.5, 31.3], [18.5, 34.7], [23.5, 37], [28.5, 38.6], [33.5, 39.5], [38.5, 40], [44, 40.1], [54, 40], [64, 39.6], [73, 38.9], [78, 38], [83, 36.8], [88, 35], [93, 32.6], [98, 29.4], [103, 25.4], [110, 17.6], [115, 9]], float)
    t = np.linspace(0, 115, 461); k = np.exp(-.5 * (np.arange(-24, 25) / 8.) ** 2); k /= k.sum(); g = lambda x, y: np.convolve(np.pad(np.interp(t, x, y), 24, mode='reflect', reflect_type='odd'), k, 'valid')
    return 1.764 - t * .002017, .100 - (g(f[:, 0], f[:, 1]) - 13.4) * .002017, .100 - (g(f[:, 0], f[:, 2]) - 13.4) * .002017, g(w[:, 0], w[:, 1]) * .00201
HY, HF, HB, HW = [v[::-1].astype(np.float32) for v in _outline()]
def section(y): f, b, w = [np.interp(y, HY, v).astype(np.float32) for v in (HF, HB, HW)]; c = b + (f - b) * .56; return f - c, c - b, w, c
def loft(p):
    y = np.clip(p[..., 1], HY[0], HY[-1]); f, b, w, c = section(y); z = p[..., 2] - c; h = np.hypot(p[..., 0], z) + 1e-6; a = np.where(z > 0, f, b); r = ((np.abs(p[..., 0]) / w) ** 2.15 + (np.abs(z) / a) ** 2.15) ** (1 / 2.15) + 1e-6
    d = h - h / r; o = np.abs(p[..., 1] - y); return np.where(o > 0, np.hypot(np.maximum(d, 0), o) + np.minimum(d, 0) * 0, d)
BIG = 1.11; NAPE = np.array([0, 1.545, -.012], np.float32)                                                    # drawn at one size, worn at another
def own(p): return ((p - NAPE) / BIG + NAPE).astype(np.float32)
def head(p):
    p = own(p); e = .0012; d = loft(p); g = np.sqrt(sum(((loft(p + V(*v)) - d) / e) ** 2 for v in ((e, 0, 0), (0, e, 0), (0, 0, e)))); d = d / np.clip(g, 1, 6)                                       # a true distance, also on the crown
    d = carve(d, blob(p, (.034, 1.646, .112), (.022, .016, .020)), .016); return melt(d, cone(p, (0, 1.650, .086), (0, 1.628, .0925), .0045, .0075), .020) * BIG          # shallow hollows for the eyes, and the bridge of the nose
# the lenses: an outline as you see it from the front (across, up), laid round the head and pressed out of the mask
def wrap(P):
    P = np.array(P, float); X = (P[:, 0] - 297) / 5.8 * .00201; Y = 1.764 - (P[:, 1] / 5.8 - 8.5) * .00199; f, b, w, c = section(Y); z = c + f * np.maximum(1 - (X / w) ** 2.15, 0) ** (1 / 2.15); return np.stack([np.arctan2(X, z + .012) * .088, Y], 1)
LENS = wrap([[341, 418], [365, 440], [400, 454], [437, 446], [468, 420], [482, 380], [486, 334], [484, 332], [440, 349], [388, 380]])
BROW = wrap([[318, 402], [330, 442], [368, 470], [425, 481], [474, 456], [496, 412], [500, 350], [505, 292], [509, 262], [507, 260], [470, 284], [420, 302], [370, 330], [330, 370]])
def outline(p, P=LENS):
    p = own(p); q = np.stack([np.arctan2(np.abs(p[..., 0]), p[..., 2] + .012) * .088, p[..., 1]], -1); n = 10; c = []                                    # a smooth closed curve through the points
    for i in range(len(P)):
        A, B, C, D = P[i - 1], P[i], P[(i + 1) % len(P)], P[(i + 2) % len(P)]
        for t in np.arange(n) / n: c.append(.5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - D) * t * t + (3 * B - A - 3 * C + D) * t ** 3))
    c = np.array(c, np.float32); d = np.full(q.shape[:-1], 9., np.float32); ins = np.zeros(q.shape[:-1], bool)
    for i in range(len(c)):
        a, b = c[i], c[(i + 1) % len(c)]; e = b - a; w = q - a; t = np.clip((w @ e) / (e @ e), 0, 1); r = w - t[..., None] * e; d = np.minimum(d, np.sqrt((r * r).sum(-1))); y = (a[1] > q[..., 1]) != (b[1] > q[..., 1]); ins ^= y & (w[..., 0] < e[0] * w[..., 1] / (e[1] if abs(e[1]) > 1e-9 else 1e-9))
    return np.where(ins, -d, d)
def lens(p): return np.maximum(np.maximum(carve(side(head)(p) - .0032, -outline(p), .0035), -p[..., 2] - .03), -side(head)(p) - .004)
def rim(p): h = side(head)(p); return np.maximum(np.maximum(carve(h - .0013, -outline(p, BROW), .0025), -p[..., 2] - .03), -h - .004)          # the black round each eye, heaviest above
BOOT = 0.395
def boot_v(p): return np.where(p[..., 1] < .6, np.clip((p[..., 2] + .02) * 12, -1, 1), 0)                                   # the boots stand a little higher in front
def body(p):
    d = melt(torso(p), leg(p), .035); a = melt(arm(p), fore(p), .02); d = melt(d, a, .035); d = melt(d, foot(p), .02) - .0012 * sm(BOOT + .003, BOOT - .001, p[..., 1] - .022 * boot_v(p)); return melt(d, head(p), .012)
# ---------------------------------------------------------------- the hand, in its own space
def finger(p, f):
    q = into(fingers[f], p); z = [0, -FL[f][0], -FL[f][0] - FL[f][1], -FL[f].sum()]; r = FR[f]; tip = z[3] + r[3]
    d = stack(.0008, cone(q, (0, 0, z[0]), (0, 0, z[1]), r[0], r[1], (1, .98, 1)), cone(q, (0, 0, z[1]), (0, 0, z[2]), r[1], r[2] * .98), cone(q, (0, 0, z[2]), (0, -.0004, tip), r[2], r[3], (1, .92, 1)))
    for k in (1, 2): d = melt(d, blob(q, (0, r[k] * .34, z[k]), (r[k] * .66, r[k] * .70, r[k] * .95)), .0025)                              # knuckles
    d = melt(d, blob(q, (0, -r[3] * .32, tip + .003), (r[3] * .92, r[3] * .75, r[3] * 1.25)), .002)                                          # the pad of the tip
    for k, w in ((0, .8), (1, .9)): d = melt(d, blob(q, (0, -r[k] * .42, (z[k] * (.35 if k == 0 else .5) + z[k + 1] * (.65 if k == 0 else .5))), (r[k] * w * .9, r[k] * .70, FL[f][k] * .36)), .002)
    for k in (1, 2): d = carve(d, cone(q, (-.012, -r[k] * 1.24, z[k]), (.012, -r[k] * 1.24, z[k]), .0022, .0022), .003)                        # the creases underneath
    return d
def palm(p, FB=FB - V(0, 0, WEB)):                                                                        # a thick palm: a smooth back with four knuckles, the big muscle of the thumb, the heel under the little finger, a hollow between
    d = stack(.016, blob(p, (.001, -.002, .000), (.0350, .0112, .039)), blob(p, (.000, -.001, .026), (.0250, .0116, .034)), cone(p, (.0235, -.0035, -.020), (.0145, -.0050, .040), .0098, .0105))
    for f in range(4): b = FB[f]; r = FR[f][0]; d = melt(d, cone(p, (b[0] * (.93 if f == 0 else .62), -.0022 if f == 0 else -.0010, .010), (b[0] * (1.0 if f == 0 else .97), b[1] - .0002, b[2] + .010), .0108 if f == 0 else .0098, r * (.95 if f == 0 else .86)), .007)      # each finger runs on into the palm as thick as it is: no neck behind it and no ball at its root
    for f in range(4): b = FB[f]; d = melt(d, cone(p, (b[0] * .95, b[1] + .0076, b[2] + .018), (b[0] + np.sin(FAN[f]) * -.016, b[1] + .0042, b[2] - .016), .0060, .0052), .003); d = melt(d, cone(p, (b[0] * .62, .0100, .014), (b[0] * .95, b[1] + .0086, b[2] + .014), .0010, .0012), .012)      # long knuckles, so the back of the hand slopes down into the finger in one line, and a hint of the tendons behind them
    for f in range(3): b, c = FB[f], FB[f + 1]; m = (b + c) / 2; d = melt(d, cone(p, (m[0] * .92, .0012, .004), (m[0], m[1] + .0042, m[2] + .0085), .0092, .0068), .010)      # the skin between the knuckles, filled up to where the fingers part: a deep groove there cuts the fingers loose from the hand
    d = melt(d, blob(p, (0, -.0066, -.020), (.0290, .0058, .0135)), .010)                                                                       # the pads under the fingers
    d = melt(d, cone(p, (-.009, -.005, .042), (-.0275, -.0125, .024), .0102, .0112), .012); d = melt(d, blob(p, (-.0212, -.0115, .025), (.0140, .0102, .025), rot('y', .45)), .012)      # the ball of the thumb
    d = melt(d, cone(p, (-.0302, -.0055, -.013), (-.0335, -.0092, .008), .0066, .0076), .018); d = carve(d, blob(p, (.003, -.0262, .000), (.016, .0115, .028)), .012)                         # skin between thumb and finger; the hollow
    w = melt(cone(p, (0, .001, .034), (0, .001, .068), .0202, .0205, (1.20, .86, 1)), cone(p, (0, .001, .066), (0, .001, .135), .0205, .0232, (1.17, .90, 1)), .006); w = melt(w, blob(p, (.0190, .0078, .074), (.0075, .0075, .010)), .010); return melt(d, w, .016)
def hand(p):
    fs = [finger(p, f) for f in range(5)]; g = fs[0]
    for f in fs[1:4]: g = np.minimum(g, f)
    h = palm(p); a = melt(h, g, .005); return melt(a, fs[4], .012)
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
    ang = np.abs(np.arctan2(q[:, 2], q[:, 0])); red_arm = (np.interp(t, [-.1, .03, .08, .17, .32, .355, .375], [4, 2.0, 1.30, 1.02, .95, .97, .98]) - ang) * .045; red_arm = -melt(-red_arm, -(t - .366), .016)          # the stripe down the arm runs into the glove, whose edge goes straight round
    half = np.interp(y, [1.00, 1.05, 1.14, 1.22, 1.30, 1.365, 1.41], [.052, .055, .067, .086, .108, .134, .34]); mid = 1.022 - .040 * np.clip(1 - ax / .13, 0, 1) * sm(-.02, .05, z); belt = .022 - np.abs(y - mid); tors = np.where(y > mid, half - ax, -.05); tors = np.maximum(tors, belt); boot = BOOT + .022 * boot_v(p) - y; tors = np.maximum(tors, boot)
    red = np.clip(tors * (1 - inarm) + red_arm * inarm, -.05, .05); tau = 2 * np.pi; sx = np.where(p[:, 0] < 0, -1, 1)
    U = np.zeros((4, len(p))); W = np.zeros((4, len(p))); N = np.array([16, 8, 8, 14])
    U[0] = np.arctan2(p[:, 0], z + .012) / tau * 16; W[0] = ((1.50 - y) + .8 * np.maximum(np.hypot(p[:, 0], z * 1.3) - .07, 0)) / .054
    U[1] = np.arctan2(q[:, 2], q[:, 0]) / tau * 8; W[1] = t / .050 + .45
    U[2] = np.arctan2(ax - .09, z + .012) / tau * 8; W[2] = (.40 - y + .9 * np.maximum(z - .03, 0)) / .052
    d = norm(own(p) - V(0, 1.654, -.004)); bk = (1 - d[:, 2]) / 2; bk = 1.6 * bk * bk; dy, dz = d[:, 1] * np.cos(bk) - d[:, 2] * np.sin(bk), d[:, 2] * np.cos(bk) + d[:, 1] * np.sin(bk)                     # the lines start between the eyes, go over the crown and run down the back of the neck
    U[3] = np.arctan2(d[:, 0], dy) / tau * 14; W[3] = np.arccos(np.clip(dz, -1, 1)) / .42 + 100                                              # 100 and up: the head
    c = np.where((y > np.where(z < -.02, 1.602, 1.532)) | ((z > .032) & (y > 1.514)), 3, np.where(y < .5, 2, np.where((inarm > .5), 1, 0))); return U, W, N, c, red
CAP = .40                                                                           # how much of the bend of the shoulder its cap takes
def bones(p, t):                                                                    # 0 hips 1 chest 2,3 arms 4,5 forearms (wrist end) 6,7 thighs 8,9 shins 10,11 feet 12 head 13,14 elbow end 15,16 middle of the forearm
    B = np.zeros((len(p), 23)); y, z = p[:, 1], p[:, 2]; q, a, rr = armchart(p); R = p[:, 0] > 0; under = sm(.015, -.045, q[:, 0]); arm_ = np.where((a > .14) & (rr < .11), 1, np.clip((a + .105 - .060 * under) / (.205 - .040 * under), 0, 1) * sm(.190 - .042 * under, .070 - .010 * under, rr)) * (y > .8); fo = sm(L1 - .035, L1 + .035, a); f = np.clip((a - L1) / L2, 0, 1); mid = np.clip(1 - np.where(f > .5, (f - .5) / .25, (.5 - f) / .42), 0, 1); end = np.clip((f - .5) / .25, 0, 1); el = np.clip(1 - mid - end, 0, 1)
    g = np.clip((a - .05) / (L1 - .07), 0, 1); half = np.clip(1 - np.abs(g - .5) / .5, 0, 1); tip = np.clip((g - .5) / .5, 0, 1); root = 1 - half - tip                    # the upper arm: 2,3 its shoulder end, 17,18 the middle, 19,20 the elbow end, 21,22 the shoulder cap
    hd = np.maximum(sm(1.478, 1.575, y), sm(.015, .04, z) * sm(1.51, 1.535, y)); ch = sm(1.0, 1.17, y); lg = sm(1.000, .800, y + .25 * np.maximum(-z - .03, 0)); kn = sm(.485 + .05, .485 - .05, y); an = np.maximum(sm(.115, .055, y), sm(.045, .07, z) * (y < .12)); r = sm(-.022, .022, p[:, 0])
    core = CAP * np.maximum(1 - 2 * arm_, 0) + (1 - CAP) * (1 - arm_); B[:, 12] = core * hd; B[:, 1] = core * (1 - hd) * ch; low = core * (1 - hd) * (1 - ch); B[:, 0] = low * (1 - lg)
    for i, m in ((0, 1 - r), (1, r)): B[:, 6 + i] = low * lg * m * (1 - kn); B[:, 8 + i] = low * lg * m * kn * (1 - an); B[:, 10 + i] = low * lg * m * kn * an
    for i, m in ((0, ~R), (1, R)): up = (1 - fo) * m; cap = CAP * np.clip(1 - np.abs(2 * arm_ - 1), 0, 1); whole = CAP * np.maximum(2 * arm_ - 1, 0) + (1 - CAP) * arm_; B[:, 21 + i] = up * cap; B[:, 2 + i] = up * whole * root; B[:, 17 + i] = up * whole * half; B[:, 19 + i] = up * whole * tip; B[:, 13 + i] = arm_ * m * fo * el; B[:, 15 + i] = arm_ * m * fo * mid; B[:, 4 + i] = arm_ * m * fo * end
    B = smooth(t, B, 14); o = np.argsort(-B, 1)[:, :4]; w = np.take_along_axis(B, o, 1); return o.astype(np.int8), w / w.sum(1, keepdims=True)
def split(v, t, n, d, X=None):                                                              # new corners exactly where the field d crosses nought, so a border between two charts is a clean line
    d = np.where(np.abs(d) < .00006, 0, d); e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); e = np.unique(e[d[e[:, 0]] * d[e[:, 1]] < 0], axis=0); k = (d[e[:, 0]] / (d[e[:, 0]] - d[e[:, 1]]))[:, None]
    at = {(a, b): len(v) + i for i, (a, b) in enumerate(e.tolist())}; mid = lambda a, b: at.get((min(a, b), max(a, b))); out = []
    for a, b, c in t.tolist():
        m = [mid(a, b), mid(b, c), mid(c, a)]; hit = [i for i in range(3) if m[i] is not None]
        if not hit: out.append((a, b, c)); continue
        if len(hit) == 1:
            i = hit[0]; T = (a, b, c); p, q, o = T[i], T[(i + 1) % 3], T[(i + 2) % 3]; out += [(p, m[i], o), (m[i], q, o)]
        else:
            i = ({0, 1, 2} - set(hit)).pop(); T = (a, b, c); p, q, o = T[i], T[(i + 1) % 3], T[(i + 2) % 3]; x, y = m[(i + 1) % 3], m[(i + 2) % 3]; out += [(p, q, x), (p, x, y), (y, x, o)]
    return np.vstack([v, v[e[:, 0]] * (1 - k) + v[e[:, 1]] * k]).astype(np.float32), np.array(out, np.int32), norm(np.vstack([n, n[e[:, 0]] * (1 - k) + n[e[:, 1]] * k])).astype(np.float32), np.concatenate([d, np.zeros(len(e))]), *([] if X is None else [np.vstack([X, X[e[:, 0]] * (1 - k) + X[e[:, 1]] * k])])
def finer(v, t, n, X, o, most):                                                       # halves every edge between thumb and hand that is pulled longer than this when the hand closes
    e = np.unique(np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0); L = lambda P: np.linalg.norm(P[e[:, 0]] - P[e[:, 1]], axis=1); e = e[(L(o) > most) & (L(o) > 1.4 * L(v)) & (np.linalg.norm(v[e[:, 0]] - V(-.036, -.006, -.010), axis=1) < .054)]; at = {(a, b): len(v) + i for i, (a, b) in enumerate(e.tolist())}; mid = lambda a, b: at.get((min(a, b), max(a, b))); out = []
    for T in t.tolist():
        m = [mid(T[0], T[1]), mid(T[1], T[2]), mid(T[2], T[0])]; hit = [i for i in range(3) if m[i] is not None]
        if not hit: out.append(tuple(T))
        elif len(hit) == 3: out += [(T[0], m[0], m[2]), (m[0], T[1], m[1]), (m[2], m[1], T[2]), (m[0], m[1], m[2])]
        elif len(hit) == 1: i = hit[0]; p, q, c = T[i], T[(i + 1) % 3], T[(i + 2) % 3]; out += [(p, m[i], c), (m[i], q, c)]
        else: i = ({0, 1, 2} - set(hit)).pop(); p, q, c = T[i], T[(i + 1) % 3], T[(i + 2) % 3]; x, y = m[(i + 1) % 3], m[(i + 2) % 3]; out += [(p, q, x), (p, x, y), (y, x, c)]
    h = lambda a: np.vstack([a, (a[e[:, 0]] + a[e[:, 1]]) / 2]); return h(v).astype(np.float32), np.array(out, np.int32), norm(h(n)).astype(np.float32), h(X)
def cut(t, c, U, W, N, ct=None):                                                             # one chart for each triangle; corners are doubled where charts meet and where a chart closes on itself
    ct = np.sort(c[t], 1)[:, 1] if ct is None else ct; u = U[ct[:, None], t]; far = (u.max(1) - u.min(1)) > N[ct] / 2; up = (far[:, None] & (u < 0)).astype(int); key = t.astype(np.int64) * 16 + ct[:, None] * 2 + up; k, inv = np.unique(key.ravel(), return_inverse=True); vi, ci, w = k // 16, (k % 16) // 2, k % 2
    return vi, inv.reshape(-1, 3).astype(np.uint16), U[ci, vi] + w * N[ci], W[ci, vi]
i8 = lambda a: np.clip(np.round(a * 127), -127, 127).astype(np.int8)
half = lambda a: a.astype(np.float16)
def pack(*c): n = len(c[0]); return np.hstack([np.frombuffer(np.ascontiguousarray(a).tobytes(), np.uint8).reshape(n, -1) for a in c]).tobytes(), n
z4 = lambda n: np.hstack([i8(n), np.zeros((len(n), 1), np.int8)])
kind = lambda n, k: np.tile(np.array([k, 0, 0, 0], np.int8), (n, 1))
def make_body():
    B = side(body); v, t, n = mesh(B, (-.66, -.03, -.18), (.66, 1.83, .24), .0055, 33000); a = shade(B, v, n) ** 1.35 * np.clip(.5 + .5 * shade(B, v, n, .4), 0, 1); k = sm(.185, .105, np.linalg.norm(np.abs(v) * V(1, 1, 0) - V(.150, 1.375, 0), axis=1)); a = a + (np.maximum(a, .92) - a) * k;          # the crease of the shoulder opens when an arm goes up: no deep shadow painted into it
    n = norm(n + (norm(smooth(t, n, 24)) - n) * k[:, None]).astype(np.float32)
    U, W, N, c, red = suit(v, n); I, w = bones(v, t); vi, tt, u, vv = cut(t, c, U, W, N)
    parts = [(v[vi], n[vi], u, vv, red[vi], a[vi], np.zeros(len(vi)), I[vi], w[vi], tt)]
    for f, lo, hi, h, keep, k, b in ((lens, (-.10, 1.57, -.05), (.10, 1.75, .145), .0011, 1500, 1, 12), (rim, (-.10, 1.57, -.05), (.10, 1.75, .145), .0009, 3400, 2, 12), (mark, (-.07, 1.23, .0), (.07, 1.415, .17), .0008, 6400, 2, 1)):
        v, t, n = mesh(f, lo, hi, h, keep)
        if b == 1: n = grad(B, v); I, w = bones(v, t)
        else: I = np.tile(np.array([b, 0, 0, 0], np.int8), (len(v), 1)); w = np.tile([1., 0, 0, 0], (len(v), 1))
        z = np.zeros(len(v)); parts.append((v, n, z, z, z, z + 1, z + k, I, w, t.astype(np.uint16)))
    C = [np.concatenate([p[k] for p in parts]) for k in range(9)]; o = 0; T = []
    for p in parts: T.append(p[9].astype(np.uint32) + o); o += len(p[0])
    m0 = C[0][T[0]].mean(1); top = m0[:, 1] > 1.488 + .5 * np.maximum(np.abs(m0[:, 0]) - .05, 0); low, up = T[0][~top], np.vstack([T[0][top], T[1], T[2]]); low = np.vstack([low, T[3]])                             # you never see your own head: it is a piece of its own
    data, nv = pack(C[0].astype(np.float32), z4(C[1]), np.stack([C[2], C[3]], 1).astype(np.float32), half(np.stack([C[4], C[5]], 1)), np.stack([C[6]] + [C[6] * 0] * 3, 1).astype(np.int8), C[7], i8(C[8])); assert nv < 65536
    UN = [frame(np.eye(3), (0, .95, 0)), frame(np.eye(3), (0, 1.07, 0))]; mir = np.diag([-1., 1, 1, 1]); L = lambda M: mir @ M @ mir; two = lambda M: [L(M), M]; UN += two(Marm) + two(Mfore) + two(Mleg) + two(Mshin) + two(Mfoot) + [frame(np.eye(3), (0, 1.475, -.006))] + two(Mfore) + two(Mfore) + two(Marm) * 3
    return data, nv, low.astype(np.uint16), up.astype(np.uint16), np.stack([np.linalg.inv(m).T for m in UN]).astype(np.float32)
def roots(v, o, w4, turn):                                                                       # how far past the root of its finger each spot is: at nought a ring of web runs round the finger, and the lines of finger and palm end on it
    M, a = turn; q = (o - FB[4]) @ M; c, n = np.cos(a), np.sin(a); along, side = -(n * q[:, 1] + c * q[:, 2]), np.hypot(q[:, 0], c * q[:, 1] - n * q[:, 2]); q = into(fingers[4], v)          # the thumb's ring is laid out on the closed fist, where a crooked one would show; with the hand open the skin there is bunched up small
    thumb = melt(-melt(-melt(along - .0270, .0208 - side, .012), -melt(-q[:, 2] - .040, .0185 - np.hypot(q[:, 0], q[:, 1]), .006), .008), (w4 - .5) * .05, .008)
    L = [into(fingers[f], v) for f in range(5)]; ring = lambda f, z, r, k: melt(-L[f][:, 2] - z, r - np.hypot(L[f][:, 0], L[f][:, 1]), k); near = sm(.030, .012, np.hypot(q[:, 0], q[:, 1])); thumb = thumb + (ring(4, .0215, .0215, .006) - thumb) * .5 * near; return np.stack([ring(f, .0125 + WEB, FR[f][0] * 1.7, .002) for f in range(4)] + [thumb]).max(0)      # past the part that stretches when the finger bends
def hang(own):                                                                      # the two fingers each spot of skin hangs on, and how much: the thumb always comes first, for only it can turn at its root
    k = np.arange(len(own)); g = np.where(own[:, 4] > .004, 4, own.argmax(1)); r = own.copy(); r[:, 4] = 0; r[k, g] = 0; g2 = r[:, :4].argmax(1); w, w2 = own[k, g], r[k, g2]; s = np.maximum(w + w2, 1); return g, w / s, g2, w2 / s
def closed(v, own):                                                                  # where the skin is when the hand is a fist: the same bends as the shader's
    src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../src/game.cpp')).read(); num = lambda x: float(x.split('*')[0].strip().rstrip('f')); x, y, z, s = [num(k) for k in re.search(r'Q4 over\{([^}]*)\}', src)[1].split(',')]; thumb, tight = [float(k) for k in re.search(r'THUMB = ([\d.]+)f, TIGHT = ([\d.]+)f', src).groups()]
    over = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * s), 2 * (x * z + y * s)], [2 * (x * y + z * s), 1 - 2 * (x * x + z * z), 2 * (y * z - x * s)], [2 * (x * z - y * s), 2 * (y * z + x * s), 1 - 2 * (x * x + y * y)]]); o = v.astype(float).copy()
    g, w, g2, w2 = hang(own); o *= (1 - w - w2)[:, None]
    for f in range(5):
        p = into(fingers[f], v).astype(float); z0 = p[:, 2].copy(); M = over if f == 4 else fingers[f][:3, :3]
        for at, k in ((FL[f][0] + FL[f][1], .34 if f == 4 else 1.10), (FL[f][0], .75 if f == 4 else 1.65), (0, .45 if f == 4 else 1.58)):
            a = k * (thumb if f == 4 else tight) * sm(at - (.0065 if at else .011), at + (.0065 if at else .011), -z0); c, n = np.cos(a), np.sin(a); Z = p[:, 2] + at; Y = p[:, 1].copy(); p[:, 1] = c * Y + n * Z; p[:, 2] = -n * Y + c * Z - at
        o += (p @ M.T + FB[f]) * (w * (g == f) + w2 * ((g2 == f) & (w2 > 0)))[:, None]
    return o, (over, .45 * thumb)
def spread(v, t, o, vi, tt, tc, U):                                                    # in a fist the skin between thumb and hand is pulled long: how far its web lines must slide so they stay evenly spaced there
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); L = lambda P: np.linalg.norm(P[e[:, 0]] - P[e[:, 1]], axis=1); k = L(o) / np.maximum(L(v), .0004); m = np.ones(len(v)); np.maximum.at(m, e[:, 0], k); np.maximum.at(m, e[:, 1], k); m = sm(1.6, 2.4, m) * sm(.052, .036, np.linalg.norm(v - V(-.036, -.006, -.010), axis=1)); m = smooth(t, m[:, None], 25)[:, 0] > .02
    key = tc.astype(np.int64)[:, None] * len(v) + vi[tt]; ids, k = np.unique(key, return_inverse=True); k = k.reshape(-1, 3); free = m[ids % len(v)]; A = []; b = np.zeros((len(ids), 2)); P = o[vi[tt]]
    for a, c, d in ((0, 1, 2), (1, 2, 0), (2, 0, 1)):
        x, y = P[:, a] - P[:, d], P[:, c] - P[:, d]; q = np.clip((x * y).sum(1) / np.maximum(np.linalg.norm(np.cross(x, y), axis=1), 1e-12), .05, 8); i, j = k[:, a], k[:, c]; D = (U[tt[:, a]] - U[tt[:, c]]) * q[:, None]
        A += [(i, j, -q), (j, i, -q), (i, i, q), (j, j, q)]; np.add.at(b, i, -D); np.add.at(b, j, D)
    A = coo_matrix((np.concatenate([a[2] for a in A]), (np.concatenate([a[0] for a in A]), np.concatenate([a[1] for a in A]))), (len(ids),) * 2).tocsr(); F = np.where(free)[0]; from scipy.sparse.linalg import spsolve; X = np.zeros((len(ids), 2)); X[F] = spsolve((A[F][:, F] + diags(np.full(len(F), 1e-9))).tocsc(), b[F])
    out = np.zeros((len(vi), 2)); out[tt.ravel()] = X[k.ravel()]; print('lines slide up to', np.abs(out).max(0).round(2), 'on', len(F)); return out
def make_hand():
    v, t, n = mesh(hand, (-.120, -.06, -.17), (.07, .05, .118), .0012, 15000); v, t, n, e = split(v, t, n, v[:, 2].astype(float) - .1160); t = t[e[t].sum(1) < 0]; F = np.stack([finger(v, f) for f in range(5)], 1); L = [into(fingers[f], v) for f in range(5)]; H = palm(v); W5 = np.zeros((len(v), 5))
    for f in range(5): q = L[f]; low = sm(.002, -.008, q[:, 1]) * (f < 4); r = np.hypot(q[:, 0], q[:, 1] * (1 - .5 * low)); near = (F[:, f] <= np.delete(F, f, 1).min(1)); W5[:, f] = near * sm((.010 if f < 4 else .012) + .008 * low, -.010, q[:, 2]) * sm(FR[f][0] * 2.3, FR[f][0] * 1.35, r) * np.where(q[:, 2] < -.012, 1, 1)
    q = L[4]; T = sm(-.006, .007, F[:, :4].min(1) - F[:, 4]) * sm(.016, -.016, q[:, 2]) * sm(.044, .018, np.hypot(q[:, 0], q[:, 1])); W5[:, 4] = 0; W5 = smooth(t, W5, 9); W5[:, :4] *= (1 - sm(.15, .8, T))[:, None]; W5[:, 4] = T; W5[:, 4] = smooth(t, W5[:, 4:], 4)[:, 0]
    own = W5 / np.maximum(W5.sum(1, keepdims=True), 1);         # the skin between thumb and hand is handed over bit by bit, so it never tears
    o, turn = closed(v, own)
    for most in (.0045, .0030, .0024):          # the skin that stretches gets smaller triangles, and its weights run smoothly over them
        v, t, n, own = finer(v, t, n, own, o, most); far = np.linalg.norm(v - V(-.036, -.006, -.010), axis=1); k = sm(.054, .042, far)[:, None]; own += (smooth(t, own, 6) - own) * k; o, turn = closed(v, own)
    rd = roots(v, o, own[:, 4], turn); v, t, n, rd, own = split(v, t, n, rd, own); g, w, g2, w2 = hang(own); a = shade(hand, v, n, .3); F = np.stack([finger(v, f) for f in range(5)], 1); L = [into(fingers[f], v) for f in range(5)]
   
    q = np.stack(L)[g, np.arange(len(v))]; nq = np.stack([n @ fingers[f][:3, :3] for f in range(5)])[g, np.arange(len(v))]
    U = np.zeros((6, len(v))); W = np.zeros((6, len(v))); N = np.array([8] + [4] * 5); U[0] = np.arctan2(v[:, 0], v[:, 1] - .001) / 2 / np.pi * 8 + .281; W[0] = (.308 - v[:, 2]) / .050 + .45 + np.maximum(.062 - v[:, 2], 0) / .111
    for f in range(5): U[1 + f] = np.arctan2(L[f][:, 0], L[f][:, 1]) / 2 / np.pi * 4; W[1 + f] = (L[f][:, 2] + (.0125 + WEB if f < 4 else .0270)) / (FL[f].sum() - (.0145 + WEB if f < 4 else .0290)) * [3.6, 4.6, 3.6, 2.6, 2.6][f]          # a whole number and a half of rings, so none lands on the tip
    G = F.argmin(1); m = rd[t].sum(1) > 0; ct = np.where(m, 1 + np.sort(G[t], 1)[:, 1], 0); vi, tt, u, vv = cut(t, None, U, W, N, ct); hem = np.clip(np.minimum(np.abs(rd), np.maximum(.1160 - v[:, 2], 0)) * 1.3, 0, .05); out = []
    pull = np.zeros((len(vi), 4), np.int8); sl = spread(v, t, closed(v, own)[0], vi, tt, ct, np.stack([u, vv], 1)); pull[:, 1:3] = np.clip(np.round(sl * 60), -127, 127)
    for s in (-1, 1):
        m = V(s, 1, 1); pull[:, 1] *= -1; data, nv = pack((v[vi] * m).astype(np.float32), np.hstack([i8(n[vi] * m), i8(w2[vi])[:, None]]), np.stack([u * s, vv], 1).astype(np.float32), half(np.stack([hem[vi], a[vi]], 1)), pull, (q[vi] * m).astype(np.float32), z4(nq[vi] * m), half(np.stack([g[vi] * 8. + g2[vi], w[vi]], 1))); out.append((data, nv, tt if s > 0 else tt[:, ::-1]))
    return out
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(2) as ex: b, h = ex.submit(make_body), ex.submit(make_hand); body_, (left, right) = b.result(), h.result()
    vb, nb, low, up, un = body_; out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'model', 'gannet.bin'); os.makedirs(os.path.dirname(out), exist_ok=True)
    head_ = np.array([nb, low.size, up.size, left[1], left[2].size, un.size // 16], np.int32); 
    with open(out, 'wb') as f:
        f.write(head_.tobytes() + un.tobytes()); f.write(vb)
        for d in (low, up): f.write(np.ascontiguousarray(d).tobytes())
        for d, n, t in (left, right): f.write(d); f.write(np.ascontiguousarray(t).astype(np.uint16).tobytes())
    print('body', nb, 'corners,', low.size // 3, '+', up.size // 3, 'triangles; hand', left[1], left[2].size // 3, ';', os.path.getsize(out) // 1000, 'kB')
