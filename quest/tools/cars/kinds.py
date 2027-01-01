# The kinds of car and what is cut out of each (read by cars.py)
def side(p): return p[:, 2], p[:, 1]
def face(p): return p[:, 0], p[:, 1]
def above(p): return p[:, 0], p[:, 2]
def solid(p): return p.T
def nose(z0, k=.8): return lambda p: (p[:, 0] + np.maximum(0, z0 - p[:, 2]) * k, p[:, 1])      # the front unrolled: on round the corner
def tail(z0, k=.8): return lambda p: (p[:, 0] + np.maximum(0, p[:, 2] - z0) * k, p[:, 1])
def body(P):      # the skin from its profiles
    X, sec, Zf, Zr, T = cs(P['plan'], .10), cs(P['section'], .022), cs(P['front'], .03), cs(P['rear'], .03), cs(P['top'], .06); ZA, ZB, RA = P['za'], P['zb'], P['arch']; yc = cs(P['crease'], .2); lo = P['low']; hc = cs(P['hood'], .1); cab = P.get('cabin'); yl = cs(P['under'], .12)
    if cab: Xc, Zw, Yr = cs(cab['side'], .05), cs(cab['screen'], .05), cs(cab['roof'], .12); Zb = cs(cab['back'], .05) if 'back' in cab else None; Pc = cs(cab['plan'], .15)
    def f(x, y, z):
        x = np.abs(x); w = X(z) + sec(y)
        rf = np.minimum(np.hypot(z - ZA, y - P['R']), np.hypot(z - ZB, y - P['R'])); w += P['flare'] * (1 - ss(RA + .03, RA + .20, rf)) * ss(1.10, .80, y)      # the wings stand out round the wheels
        mid = ss(ZA - .42, ZA - .85, z) * ss(ZB + .42, ZB + .85, z); w -= P['scoop'] * np.exp(-((y - P['scoopy'] - .05 * z * P.get('rake', .6)) / .085) ** 2) * mid
        e = y - yc(z); w += P['edge'] * np.where(e > 0, np.exp(-e / .05), np.exp(-(e / .012) ** 2 * .5)) * ss(P['creasez'][0], P['creasez'][0] + .25, z) * ss(P['creasez'][1], P['creasez'][1] - .35, z)      # a fold runs along under the windows
        g = (x - w) * .985; u = x / .9
        fr = (z - Zf(y) + P['bow'] * u ** 2.3 + P['turn'] * u ** 8 - P.get('beak', 0) * np.exp(-(x / .10) ** 2) * ss(.3, .55, y) * ss(1.0, .8, y)) * .95; bk = (-z + Zr(y) + P['bowr'] * u ** 2.6 + P['turnr'] * u ** 8) * .95
        hx = hc(z); t = T(z) - P['crown'] * u * u + P['bulge'] * ss(hx + .05, hx - .02, x) * ss(P['cowl'] - .1, P['cowl'] + .1, z) * ss(P['front'][-1][1] + .1, P['front'][-1][1] - .35, z); tp = (y - t) * .98
        b = rmax(rmax(g, tp, P.get('rs', .05)), fr, P.get('rf', .07)); b = rmax(b, bk, P.get('rb', .06)); b = rmax(b, (yl(z) - y), .03)
        if cab:
            r = Yr(z) - cab['crown'] * (x / .6) ** 2; c = rmax((x - Xc(y) - Pc(z)) * .96, (y - r) * .99, cab.get('rr', .10)); c = rmax(c, (z - Zw(y) + cab['bow'] * (x / .7) ** 2.2) * cab['cos'], cab.get('ra', .06)); c = rmax(c, (-z + Zb(y) + cab['bowb'] * (x / .7) ** 2.2) * cab.get('cosb', .8) if Zb else bk, cab.get('rc', .07)); c = rmax(c, cab.get('base', .9) - y, .01); b = smin(b, c, cab.get('blend', .03))
        return b
    return f
def wheel(m, c, s, R, W, tag, lod, style):      # a tyre with its grooves, a wheel of cast spokes, a disc and its caliper behind
    n = [44, 22, 12, 8][lod]; w = W / 2; r = R - .125 if style != 'steel' else R - .11
    if lod == 0: pr = [(-w + .012, r), (-w + .002, r + .02), (-w, r + .055), (-w + .006, R - .03), (-w + .022, R - .006), (-w * .55, R), (-w * .55 + .004, R - .008), (-w * .55 + .012, R - .008), (-w * .55 + .016, R), (-.008, R), (-.005, R - .008), (.005, R - .008), (.008, R), (w * .55 - .016, R), (w * .55 - .012, R - .008), (w * .55 - .004, R - .008), (w * .55, R), (w - .022, R - .006), (w - .006, R - .03), (w, r + .06), (w - .002, r + .03), (w - .006, r + .024), (w - .010, r + .004), (w - .014, r)]
    elif lod == 1: pr = [(-w, r + .04), (-w + .02, R - .005), (w - .02, R - .005), (w, r + .055), (w - .012, r)]
    else: pr = [(-w, R * .8), (-w + .015, R), (w - .015, R), (w - .005, r)]
    lathe(m, pr, n, TYRE, c, s, tag, .9); q = w - .014
    if lod > 1: lathe(m, [(q, r + .004), (q - .02, r - .03), (q - .03, 0.)], n, RIM if style != 'steel' else DISC, c, s, tag, .55); return
    lathe(m, [(q, r + .003), (q + .004, r - .006), (q - .004, r - .016), (q - .05, r - .024), (-w + .03, r - .03)], n, RIM, c, s, tag, .8)
    lathe(m, [(-w + .03, r - .03), (-w + .03, 0)], n // 2, UNDER, c, s, tag, .3); lathe(m, [(-w + .028, 0), (-w + .028, r - .03), (-w + .004, r)], n // 2, UNDER, c, s, tag, .5)      # and its inner side, for when it is lifted
    if lod == 0: lathe(m, [(q - .085, .155), (q - .075, .158), (q - .073, .150), (q - .073, .085), (q - .055, .075), (q - .055, 0)], 28, DISC, c, s, tag, .7)
    else: lathe(m, [(q - .075, .155), (q - .075, 0)], 14, DISC, c, s, tag, .6)
    hub = .052; k = {'five': 5, 'ten': 5, 'steel': 8, 'multi': 9}[style]
    for i in range(k):
        for d in ((-.075, .075) if style in ('five', 'ten') and lod == 0 else (0,)):
            a = 2 * np.pi * i / k; e0 = hub * .7; e1 = r - .008; ts = np.linspace(0, 1, 7 if lod == 0 else 3); wide = {'five': .030, 'ten': .021, 'steel': .050, 'multi': .018}[style] * (1 if lod == 0 or style not in ('five', 'ten') else 2.0)
            b = a + d * (1.9 if style == 'ten' else 1.25); A, B = a + d * .55, b; V, N, F = [], [], []
            for j, t in enumerate(ts):
                rr = e0 + (e1 - e0) * t; an = A + (B - A) * t; x = q - .006 - .020 * (1 - t) ** 2 - .012 * np.sin(np.pi * t) - (.02 if style == 'steel' else 0); hw = wide * (.75 + .25 * t + .5 * max(0, t - .8)); u = np.array([0, np.sin(an), np.cos(an)]); v = np.array([0, np.cos(an), -np.sin(an)]); ce = np.array(c) + u * rr + np.array([s * x, 0, 0]); X = np.array([s, 0, 0])
                for o, h, nn in ((-hw, -.030, -v), (-hw, -.004, -v), (-hw, -.004, X * .8 - v * .6), (-hw * .72, 0, X * .95 - v * .3), (hw * .72, 0, X * .95 + v * .3), (hw, -.004, X * .8 + v * .6), (hw, -.004, v), (hw, -.030, v)): V.append(ce + v * o + X * h); N.append(nn / np.linalg.norm(nn))
            for j in range(len(ts) - 1):
                for g in (0, 2, 3, 4, 6): p = j * 8 + g; F += [(p, p + 1, p + 9), (p, p + 9, p + 8)]
            V, N, F = np.array(V), np.array(N), np.array(F); turn(V, N, F); m.add(V, N, F, RIM, 1, tag)
    lathe(m, [(q - .05, hub), (q - .020, hub), (q - .012, hub - .008), (q - .012, .028), (q - .006, .026), (q - .004, 0)], 20 if lod == 0 else 10, RIM, c, s, tag, 1)
    if lod == 0:
        for i in range(5): a = 2 * np.pi * (i + .5) / 5; lathe(m, [(q - .025, .0085), (q - .010, .0085), (q - .008, .005), (q - .008, 0)], 6, CHROME, (c[0], c[1] + .039 * np.sin(a), c[2] + .039 * np.cos(a)), s, tag, 1)
        rbox(m, (-.03, -.055, -.03), (.03, .055, .03), .01, DISC, 1, .5, (tag[0], tag[1], tag[2], 3 if tag[3] == 1 else 0), at=(c[0] + s * (q - .075), c[1] + .02, c[2] - .135 * np.sign(c[2])))
def suv():
    R = .358; za, zb = 1.3625, -1.3625
    P = dict(R=R, za=za, zb=zb, arch=.412, low=.2, flare=.016, scoop=.020, scoopy=.47, edge=.011, crown=.050, bulge=.016, cowl=1.0, bow=.115, turn=.135, bowr=.060, turnr=.115, beak=.008, rs=.055, rf=.055, rb=.05,
        plan=[(-2.4, .80), (-1.95, .875), (-1.36, .902), (-.4, .905), (.6, .905), (1.36, .902), (1.85, .880), (2.3, .80)], section=[(.18, -.055), (.28, -.022), (.42, -.006), (.62, .004), (.82, .002), (.95, -.006), (1.05, -.024), (1.13, -.056), (1.25, -.14)],
        under=[(-2.4, .42), (-2.1, .30), (-1.8, .23), (1.8, .20), (2.1, .215), (2.3, .25)], front=[(.18, 2.06), (.26, 2.18), (.35, 2.240), (.46, 2.275), (.60, 2.290), (.76, 2.287), (.87, 2.272), (.95, 2.240), (1.02, 2.17), (1.12, 2.0)], rear=[(.25, -2.14), (.36, -2.285), (.50, -2.345), (.60, -2.350), (.66, -2.325), (.90, -2.315), (1.06, -2.300), (1.16, -2.275), (1.26, -2.225), (1.4, -2.135), (1.55, -2.03), (1.68, -1.94)],
        top=[(2.3, .945), (2.15, 1.002), (1.9, 1.045), (1.5, 1.083), (1.1, 1.118), (.9, 1.138), (.4, 1.145), (-1.0, 1.155), (-2.3, 1.16)], crease=[(1.9, .895), (1.2, .925), (0, .965), (-1.3, 1.005), (-2.2, 1.025)], creasez=(-2.15, 1.75), hood=[(2.3, .40), (1.9, .47), (1.0, .60)],
        cabin=dict(side=[(.95, .848), (1.11, .818), (1.25, .785), (1.45, .724), (1.60, .664), (1.75, .59)], plan=[(1.0, -.05), (.3, 0), (-1.0, 0), (-1.7, -.03), (-2.2, -.085)], screen=[(1.0, 1.32), (1.11, 1.13), (1.17, 1.03), (1.35, .715), (1.55, .335), (1.68, .07)], cos=.50, bow=.17, roof=[(.6, 1.53), (.25, 1.625), (-.2, 1.672), (-.8, 1.683), (-1.4, 1.666), (-1.9, 1.628), (-2.2, 1.59)], crown=.045, rr=.085, ra=.05, rc=.05, blend=.022))
    dlo = [(.80, 1.140), (.135, 1.522), (-.15, 1.570), (-.75, 1.583), (-1.30, 1.562), (-1.76, 1.500), (-1.985, 1.345), (-1.94, 1.215)]; lamp = [(.500, .880), (.525, .805), (.80, .792), (1.02, .836), (1.20, .912), (1.16, .936), (.80, .912)]; gr = [(-.6, .884), (.478, .880), (.515, .838), (.405, .540), (-.6, .530)]; tl = [(.50, .995), (.53, 1.105), (.90, 1.125), (1.16, 1.110), (1.22, 1.06), (.95, 1.005)]
    F = lambda p: p[:, 2] > 1.7; B = lambda p: p[:, 2] < -1.75; S = lambda p: p[:, 0] > .45
    cut = [(0, side, poly(dlo, .025), -.014, GLOSS, 0, S), (0, side, poly(dlo, .025), 0, GLASS, .004, S), (1, side, post([(-.225, 1.05), (-.32, 1.66)], .038), 0, GLOSS, 0, S), (1, side, post([(-1.20, 1.05), (-1.355, 1.66)], .030), 0, GLOSS, 0, S),
        (0, face, poly([(-.7, 1.146), (.715, 1.168), (.690, 1.21), (.565, 1.565), (.53, 1.588), (-.7, 1.620)], .03), 0, GLASS, .003, lambda p: p[:, 2] > 0),
        (0, face, poly([(-.7, 1.185), (.640, 1.190), (.655, 1.22), (.550, 1.505), (.505, 1.530), (-.7, 1.560)], .03), 0, GLASS, .003, lambda p: p[:, 2] < -1.6),
        (0, nose(2.2), poly(lamp, .012), 0, LENS, .004, F), (0, nose(2.2), line([(.545, .888), (.80, .900), (1.13, .925)], .0065), 0, DRL, 0, F),
        (1, face, poly(gr, .03), -.020, CHROME, 0, F), (0, face, poly(gr, .03), 0, MESH, .030, F), (1, face, poly([(-.6, .415), (.50, .418), (.575, .350), (.50, .300), (-.6, .296)], .02), 0, MESH, .030, F),
        (1, nose(2.2), poly([(.700, .600), (.93, .640), (.95, .440), (.73, .420)], .03), 0, GLOSS, .012, F), (1, nose(2.2), line([(.735, .575), (.765, .455)], .012), 0, DRL, 0, F),
        (0, tail(-2.2), poly(tl, .015), 0, TAIL, .003, B), (1, tail(-2.2), line([(.56, 1.055), (.95, 1.077), (1.14, 1.077)], .011), 0, STOP, 0, B), (1, tail(-2.2), line([(.57, 1.018), (.74, 1.026)], .010), 0, BACKUP, 0, B),
        (1, face, poly([(-.6, .700), (.285, .700), (.265, .875), (-.6, .875)], .02), 0, PAINT, .022, B), (1, side, line([(1.860, .66), (1.880, .78)], .011), 0, AMBER, 0, S),
        (1, solid, lambda x, y, z: rmax(rmax(y - .505 - .10 * ss(.55, .8, x) * 0, x - .74, .05), z + 2.0, .01), 0, PLASTIC, 0, B),
        (1, side, lambda z, y: np.minimum(np.minimum(np.hypot(z - za, y - R), np.hypot(z - zb, y - R)) - .458, y - .305), 0, PLASTIC, 0, lambda p: (p[:, 0] > .55) & (p[:, 2] < 2.02) & (p[:, 2] > -2.12)), (1, face, lambda x, y: y - .262, 0, PLASTIC, 0, F),
        (0, above, line(smooth([(.700, .99), (.765, 1.25), (.775, 1.6), (.735, 1.93), (.60, 2.10), (.35, 2.165), (-.1, 2.185)]), .0026), 0, GAP, .008, lambda p: (p[:, 2] > .9) & (p[:, 1] > .82)),
        (0, side, line(smooth([(.66, .310), (.69, .60), (.68, .90), (.745, 1.135)]), .0028), 0, GAP, .008, S), (0, side, line([(-.245, .310), (-.25, 1.15)], .0028), 0, GAP, .008, S), (0, side, line(smooth([(-.905, .310), (-.905, .52), (-.985, .72), (-1.15, .90), (-1.215, 1.15)]), .0028), 0, GAP, .008, S), (0, side, line([(.66, .312), (-.905, .312)], .0028), 0, GAP, .008, S),
        (0, face, line(smooth([(-.1, .556), (.60, .556), (.665, .63), (.700, .90), (.695, 1.15)]), .0025), 0, GAP, .008, B), (0, face, line([(-.1, .470), (.30, .470)], .0015), 0, GAP, .005, F)]
    def more(m, lod, sk):
        if lod < 3: mirror(m, lod, sk, .74, 1.185, .990); sign(m, lod, sk, -.35)
        if lod > 1: return
        grille(m, sk, [(y, .385 + (y - .53) * .36 if y < .83 else .465) for y in np.arange(.565, .88, .046)], lod, True); grille(m, sk, [(.325, .50), (.355, .50), (.385, .49)], lod, False, .016)
        plate(m, .788, zb=sk_z(sk, 0, .788, -1) + .004); rails(m, lod, .600, [(.10, 1.610), (.02, 1.672), (-.5, 1.712), (-1.1, 1.706), (-1.64, 1.668), (-1.72, 1.620)])
        handles(m, sk, [(-.10, 1.035), (-1.06, 1.058)], lod); fin(m, sk, -1.72); wipers(m, sk, 1.148, lod); bowls(m, sk, [(.63, .842), (.755, .846)], lod)
        mirrored(m, lambda m, s: rbox(m, (-.36, -.012, -.010), (.36, .012, .010), .008, CHROME, 1, at=(0, .318, 2.262)) if s > 0 else None)
        if lod == 0: cabin(m, sk, cut, dict(seat=.66, dash=1.02, rows=((.16, .40), (-.80, .42)), wheel=(.37, 1.04, .62)))
    return dict(P=P, cut=cut, more=more, wheels=(.795, R, .225, 'ten'), box=((0, .17, -2.42), (.98, 1.76, 2.36)), well=.60, head=(za, .795, R, 4.68, 1.84, 1.69, 1.12, 0))
def post(P, w): f = line(P, w); f.pane = True; return f
def sk_z(sk, x, y, s):      # where along z the skin is, from the front (1) or the back
    a, b = (0., 3.5) if s > 0 else (0., -3.5)
    for _ in range(40): c = (a + b) / 2; a, b = (c, b) if sk.f(np.array([x]), np.array([y]), np.array([c]))[0] < 0 else (a, c)
    return a
def sk_x(sk, y, z):
    a, b = 0., 1.6
    for _ in range(40): c = (a + b) / 2; a, b = (c, b) if sk.f(np.array([c]), np.array([y]), np.array([z]))[0] < 0 else (a, c)
    return a
def sk_y(sk, x, z):
    a, b = .6, 3.5
    for _ in range(40): c = (a + b) / 2; a, b = (c, b) if sk.f(np.array([x]), np.array([c]), np.array([z]))[0] < 0 else (a, c)
    return a
def mirror(m, lod, sk, z, y, x):
    def b(m, s):
        bend = lambda p: np.c_[s * (x + p[:, 0]), y + p[:, 1] * (1 - .25 * np.clip(p[:, 0] / .12, -1, 1)) + .02 * p[:, 0] / .1, z + p[:, 2] * (1 - .35 * np.clip(p[:, 0] / .12, 0, 1)) - .10 * p[:, 0] * p[:, 0] / .1 * .5 - .25 * p[:, 0]]
        if lod > 1: rbox(m, (-.10, -.07, -.06), (.12, .07, .06), .03, PAINT, 1, shape=bend); return
        rbox(m, (-.105, -.072, -.055), (.125, .075, .075), .045, PAINT, 4 if lod == 0 else 2, shape=bend); rbox(m, (-.085, -.055, -.062), (.105, .060, -.050), .006, CHROME, 1, shape=bend); rbox(m, (-.1, -.078, -.05), (.10, -.060, .06), .012, GLOSS, 1, shape=bend)
        xs = sk_x(sk, y - .05, z); tube(m, [(s * (xs - .02), y - .060, z + .01), (s * (x - .03), y - .055, z + .01)], .024, 10 if lod == 0 else 6, GLOSS, flat=.7)
        if lod == 0: rbox(m, (.02, -.012, .062), (.115, .004, .079), .005, AMBER, 1, shape=bend)
    mirrored(m, b)
def grille(m, sk, rows, lod, shine, back=.022):
    for i, (y, w) in enumerate(rows):
        n = 17 if lod == 0 else 7; X = np.linspace(-w, w, n); P = np.array([(x, y, sk_z(sk, abs(x), y, 1) - back + .010) for x in X]); tube(m, P, .0075, 6 if lod == 0 else 4, CHROME if shine and i % 3 == 2 else GLOSS, .9, flat=1)
def plate(m, y, zf=None, zb=None):
    for z, s in ((zf, 1), (zb, -1)):
        if z is None: continue
        rbox(m, (-.1525, y - .076, min(z, z + s * .010)), (.1525, y + .076, max(z, z + s * .010)), .003, PLASTIC, 1); V = np.array([(-s * .150, y - .0735, z + s * .0108), (s * .150, y - .0735, z + s * .0108), (s * .150, y + .0735, z + s * .0108), (-s * .150, y + .0735, z + s * .0108)]) * (1, 1, 1); V = V if s < 0 else V; F = np.array([(0, 1, 2), (0, 2, 3)]); N = np.tile((0, 0, s), (4, 1)).astype(float); turn(V, N, F); x = V[:, 0] * (1 if s > 0 else -1); m.add(V, N, F, PLATE, 1, uv=np.c_[(x + .15) / .3, (V[:, 1] - y + .0735) / .147])
def rails(m, lod, x, P): mirrored(m, lambda m, s: tube(m, [(s * x, y, z) for z, y in smooth([(a, b) for a, b in P][::-1], 4 if lod == 0 else 2)], .013, 8 if lod == 0 else 5, CHROME, flat=.9))
def handles(m, sk, H, lod):
    for z, y in H:
        x = sk_x(sk, y, z); nn = sk.normal(np.array([[x, y, z]]))[0]; lean = lambda q, s: None
        for s in (1, -1):
            f = lambda p: np.c_[s * (x + .002 + p[:, 0] - .30 * p[:, 2] ** 2 * 2.4 - (p[:, 1]) * nn[1]), y + p[:, 1], z + p[:, 2]]; rbox(m, (.012, -.0135, -.112), (.034, .0135, .112), .009, PAINT, 2 if lod == 0 else 1, shape=f)
            if lod == 0: rbox(m, (-.012, -.022, -.050), (.0015, .022, .060), .012, UNDER, 2, .4, shape=f)
def fin(m, sk, z): y = sk_y(sk, 0, z); rbox(m, (-.022, 0, -.085), (.022, .062, .075), .018, PAINT, 2, shape=lambda p: np.c_[p[:, 0] * (1 - .6 * p[:, 1] / .062), y - .006 + p[:, 1], z + p[:, 2] * (1 - .35 * p[:, 1] / .062) - p[:, 1] * .75])
def wipers(m, sk, y0, lod):
    for x0, x1 in ((.52, .02), (-.08, -.60)):
        P = []
        for t in np.linspace(0, 1, 9 if lod == 0 else 4): x = x0 + (x1 - x0) * t; y = y0 + .015 + .085 * t * (1 - .35 * t); P.append((x, y, sk_z(sk, abs(x), y, 1) + .014))
        tube(m, P, .0055, 5, PLASTIC, flat=1.4)
def bowls(m, sk, L, lod):      # behind the clear cover: the round eyes of the lamps
    if lod: return
    for x, y in L: z = sk_z(sk, x, y, 1); mirrored(m, lambda m, s: lathe2(m, (s * x, y, z + .0015), .021, CHROME))
def lathe2(m, c, r, mat):
    n = 20; V, N, F = [], [], []; pr = [(0.0, r), (.003, r * .92), (.0015, r * .78), (.0055, r * .5), (.007, 0)]
    for i, (o, q) in enumerate(pr):
        for j in range(n): a = 2 * np.pi * j / n; V.append((c[0] + q * np.cos(a), c[1] + q * np.sin(a), c[2] + o)); N.append((np.cos(a) * .6 * (q / r), np.sin(a) * .6 * (q / r), 1))
    for i in range(len(pr) - 1):
        for j in range(n): a, b = i * n + j, i * n + (j + 1) % n; F += [(a, b, b + n), (a, b + n, a + n)]
    V, N, F = np.array(V, float), np.array(N, float), np.array(F); N /= np.linalg.norm(N, axis=1)[:, None]; turn(V, N, F); mt = np.full(len(V), mat); mt[2 * n:] = LENS; m.add(V, N, F, mt, 1)
def cabin(m, sk, cut, K):      # what you make out through the glass: the lining, a dashboard, seats, a wheel and who drives
    v, f = sk.mesh(*K.get('box', ((0, .17, -2.6), (1.0, 2.7, 2.6))), .05, 2200); mat = np.zeros(len(f), int)
    for lv, view, d, off, mt, dep, gate in cut:
        if mt == GLASS: v, f, mat, i = clip(v, f, mat, lambda p: d(*view(p)) - .012, sk, gate); mat[i] = HIDE
    f = f[mat != HIDE]; n = sk.normal(v); w = v - n * .045; w[:, 0] = np.maximum(w[:, 0], 0); k = (v[f][:, :, 1].min(1) > .5) & (v[f][:, :, 2].max(1) < K['dash'] + (.30 if K['dash'] < 1.5 else -.05)); f = f[k]
    for s in (1, -1): m.add(w * (s, 1, 1), -n * (s, 1, 1), f[:, ::-1] if s > 0 else f, INSIDE, .45)
    y = K['seat'] - .22; V = np.array([(-.72, y, -1.95), (.72, y, -1.95), (.72, y, 1.3), (-.72, y, 1.3)]); m.add(V, np.tile((0., 1, 0), (4, 1)), [(0, 2, 1), (0, 3, 2)], UNDER, .3)
    d = K['dash']; rbox(m, (-.74, .62, d - .33), (.74, 1.02, d + .25), .07, INSIDE, 3, .55, shape=lambda p: np.c_[p[:, 0], p[:, 1] - .10 * ss(d - .1, d + .3, p[:, 2]), p[:, 2] - .10 * (p[:, 0] / .74) ** 2]); rbox(m, (-.16, .72, d - .37), (.16, .93, d - .32), .02, GLOSS, 1, .8)
    for r, (z, wd) in enumerate(K['rows']):
        for x in ((-.37, .37) if r == 0 else (-.38, 0, .38)):
            h = .24 if r == 0 else .185; yb = K['seat']; rbox(m, (x - h, yb - .16, z - .24), (x + h, yb, z + .28), .06, SEAT, 3, .7); tl = lambda p, x=x, z=z, yb=yb: np.c_[p[:, 0], p[:, 1], p[:, 2] - .28 * (p[:, 1] - yb)]; rbox(m, (x - h, yb - .04, z - .30), (x + h, yb + .56, z - .17), .055, SEAT, 3, .8, shape=tl); rbox(m, (x - .13, yb + .60, z - .285), (x + .13, yb + .78, z - .19), .045, SEAT, 3, .9, shape=tl)
            tube(m, [(x - .05, yb + .5, z - .24 - .14), (x - .05, yb + .66, z - .24 - .185)], .007, 5, CHROME); tube(m, [(x + .05, yb + .5, z - .24 - .14), (x + .05, yb + .66, z - .24 - .185)], .007, 5, CHROME)
    xw, yw, zw = K['wheel']; a = np.linspace(0, 2 * np.pi, 25); U = np.array([1, 0, 0]); W = np.array([0, .88, -.47]); tube(m, [np.array((xw, yw, zw)) + U * np.cos(t) * .18 + W * np.sin(t) * .18 for t in a], .014, 7, INSIDE, 1.); rbox(m, (-.06, -.05, -.02), (.06, .05, .05), .02, INSIDE, 2, 1, at=(xw, yw, zw)); [tube(m, [np.array((xw, yw, zw)) + U * np.cos(t) * .04 + W * np.sin(t) * .04, np.array((xw, yw, zw)) + U * np.cos(t) * .175 + W * np.sin(t) * .175], .012, 5, INSIDE) for t in (0, np.pi, -np.pi / 2)]
    # whoever drives. The fourth number 4 lets the game leave them out of a parked car
    z = K['rows'][0][0]; yb = K['seat']; T = (0, 0, 0, 4); lean = lambda p: np.c_[p[:, 0], p[:, 1], p[:, 2] - .22 * (p[:, 1] - yb)]; rbox(m, (xw - .20, yb - .01, z - .17), (xw + .20, yb + .50, z + .05), .095, CLOTH, 4, .9, T, shape=lambda p: lean(np.c_[xw + (p[:, 0] - xw) * (1 - .25 * ss(yb + .34, yb + .5, p[:, 1])), p[:, 1], p[:, 2]])); tube(m, [(xw, yb + .47, z - .165), (xw, yb + .58, z - .165)], .052, 10, SKIN, tag=T)
    rbox(m, (xw - .078, yb + .55, z - .245), (xw + .078, yb + .79, z - .055), .075, SKIN, 5, 1, T); rbox(m, (xw - .086, yb + .64, z - .262), (xw + .086, yb + .805, z - .085), .078, UNDER, 5, .7, T)
    for s in (-1, 1): tube(m, smooth3([(xw + s * .205, yb + .43, z - .15), (xw + s * .25, yb + .20, z + .03), (xw + s * .17, yw + .02, zw - .03)]), np.r_[np.linspace(.055, .042, 6), np.linspace(.042, .032, 7)], 9, CLOTH, tag=T); rbox(m, (-.035, -.03, -.045), (.035, .04, .03), .028, SKIN, 3, 1, T, at=(xw + s * .165, yw + .035, zw - .015)); tube(m, smooth3([(xw + s * .10, yb + .07, z - .06), (xw + s * .12, yb + .09, z + .36), (xw + s * .10, yb - .18, z + .58)]), .07, 8, CLOTH, .6, T)
def smooth3(P, n=6): P = np.array(P, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; q = np.linspace(0, t[-1], n * (len(P) - 1) + 1); return np.stack([PchipInterpolator(t, P[:, k])(q) for k in range(3)], 1)
def skinned(name, lod):      # the body, cut and closed
    K = KINDS[name](); P = K['P']; sk = Skin(K.get('skin') or body(P)); h, tris = [(.022, 7000), (.03, 2000), (.045, 560), (.06, 150)][lod]; v, f = sk.mesh(*K['box'], h, tris); mat = np.zeros(len(f), int); R, Ra, wl = P['R'], P['arch'], K['well']
    if lod < 3:
        ar = lambda p: np.maximum(np.minimum.reduce([np.maximum(np.minimum(np.hypot(p[:, 2] - z, p[:, 1] - R), np.where(p[:, 1] < R, np.abs(p[:, 2] - z), 9)) - Ra, -9) for z in (P['za'], P['zb'])]), wl - p[:, 0]); v, f, mat, i = clip(v, f, mat, ar, sk); f, mat = f[~i], mat[~i]
    if lod < 2:
        yc = cs(P['crease'], .2)
        for o in ((.0, -.022, .05) if lod == 0 else (0.,)): v, f, mat, _ = clip(v, f, mat, lambda p: p[:, 1] - yc(p[:, 2]) - o, sk, lambda p: (p[:, 0] > .5) & (p[:, 2] < P['creasez'][1]) & (p[:, 2] > P['creasez'][0]) & (np.abs(p[:, 1] - yc(p[:, 2]) - o) < .06))
    for lv, view, d, off, mt, dep, gate in sorted(K['cut'], key=lambda c: 0):
        if (lod > 0 and mt == GAP) or (lod > 1 and lv) or (lod > 2 and mt in (GLOSS, DRL)): continue
        if hasattr(d, 'mid'): v, f, mat, i = clip(v, f, mat, lambda p: d.mid(*view(p)), sk, lambda p: gate(p) & (d(*view(p)) < [.12, .2, .3, .4][lod]))
        v, f, mat, i = clip(v, f, mat, lambda p: d(*view(p)) + off, sk, gate); keep = np.isin(mat, (GLASS, HIDE)) & (mt in (PLASTIC,)); i &= ~keep
        if mt == PLASTIC: i &= mat == PAINT
        if getattr(d, 'pane', False): i &= np.isin(mat % 100, (GLASS, GLOSS))
        mat[i] = mt + (100 * int(round(dep * 1000)) if lod < 2 else 0)
    v, f, mat, i = clip(v, f, mat, lambda p: p[:, 1] - P['low'] - .045, sk); mat[i] = UNDER      # the floor
    return K, sk, v, f, mat
def make(name, lod):
    K, sk, v, f, mat = skinned(name, lod); m = Mesh(); N = sk.normal(v); P = K['P']
    for q in np.unique(mat):
        dep, mt = q // 100 / 1000, q % 100; g = f[mat == q]; ids, inv = np.unique(g, return_inverse=True); g = inv.reshape(-1, 3); p, n = v[ids], N[ids]; ao = .42 + .58 * ss(.12, .75, p[:, 1]); ao = np.where(n[:, 1] < -.6, .25, ao); mm = UNDER if mt == PAINT and False else mt; w = p - n * dep
        uv = np.c_[p[:, 0] * 1., p[:, 1]]
        for s in (1, -1): m.add(w * (s, 1, 1), n * (s, 1, 1), g if s > 0 else g[:, ::-1], mm, ao * (.5 if mt in (GAP, MESH) else 1), uv=uv * (s, 1))
        if dep and mt != GAP and lod < 2:      # the sides of a hollow
            e = np.concatenate([g[:, [0, 1]], g[:, [1, 2]], g[:, [2, 0]]]); key = np.sort(e, 1); _, ix, ct = np.unique(key, axis=0, return_index=True, return_counts=True); e = e[ix[ct == 1]]; e = e[~((p[e[:, 0], 0] < 1e-4) & (p[e[:, 1], 0] < 1e-4))]; A, B = p[e[:, 0]], p[e[:, 1]]; C, D = w[e[:, 1]], w[e[:, 0]]; nn = np.cross(n[e[:, 0]], B - A); nn /= np.maximum(np.linalg.norm(nn, axis=1), 1e-9)[:, None]; V = np.stack([A, B, C, D], 1).reshape(-1, 3); k = np.arange(len(e))[:, None] * 4; ff = np.concatenate([k + [0, 2, 1], k + [0, 3, 2]]); NN = np.repeat(nn, 4, 0); turn(V, NN, ff)      # they look into the hollow
            side_ = GLOSS if mt in (GLASS, LENS, TAIL, GLOSS, DRL) else PLASTIC if mt == MESH else mt
            for s in (1, -1): m.add(V * (s, 1, 1), NN * (s, 1, 1), ff if s > 0 else ff[:, ::-1], side_, .6)
    x, R, W, style = K['wheels']; x += .055 * (lod > 2); za, zb = P['za'], P['zb']; twin = K.get('twin')
    for s in (1, -1):
        for z, t in ((za, 1), (zb, 2)):
            if t == 2 and twin:
                for o in (0, W + .03): wheel(m, (s * (x - o + .06), R, z), s, R, W, (s * (x - o + .06), R, z, t), lod, style)
                continue
            wheel(m, (s * x, R, z), s, R, W, (s * x, R, z, t), lod, style)
            if lod < 2:      # the dark of the arch
                n = 20 if lod == 0 else 10; a = np.linspace(0, np.pi, n + 1); Ra = P['arch']; q = [(z + Ra, .20)] + [(z + Ra * np.cos(t_), R + Ra * np.sin(t_)) for t_ in a] + [(z - Ra, .20)]; V, NN, F = [], [], []; wl = K['well'] - .005
                for (z0, y0), (z1, y1) in zip(q[:-1], q[1:]):
                    b = len(V); d = np.array([0, z1 - z0, -(y1 - y0)]); d = d / max(np.linalg.norm(d), 1e-9); d = d if np.dot(d, [0, R - (y0 + y1) / 2, z - (z0 + z1) / 2]) > 0 else -d
                    for zz, yy in ((z0, y0), (z1, y1)):
                        xe = sk_x(sk, max(yy, P['low'] + .08), zz) - .002; V += [(s * xe, yy, zz), (s * wl, yy, zz)]; NN += [d, d]
                    F += [(b, b + 1, b + 3), (b, b + 3, b + 2)]
                b = len(V); V += [(s * wl, yy, zz) for zz, yy in q] + [(s * wl, R, z)]; NN += [(s, 0, 0)] * (len(q) + 1); F += [(b + i, b + i + 1, b + len(q)) for i in range(len(q) - 1)]; V, NN, F = np.array(V), np.array(NN, float), np.array(F); turn(V, NN, F); m.add(V, NN, F, UNDER, .28)
    if lod < 2:      # what is under it: axles, arms, the pipe with its silencer
        q = .30 if twin else P['low'] + .05
        for z in (za, zb): tube(m, [(-x + .1, R, z), (x - .1, R, z)], .038, 8, UNDER, .7); [tube(m, [(s * (x - .12), R - .05, z), (s * .25, q - .02, z - .22)], .024, 6, UNDER, .7) for s in (1, -1)]
        y = P['low'] + (.02 if not twin else .12); tube(m, smooth3([(.28, y, za - .5), (.26, y, 0), (.30, y, zb + .75)]), .028, 7, DISC, .7); rbox(m, (-.02, y - .07, zb + .20), (.52, y + .05, zb + .62), .05, DISC, 2, .7); rbox(m, (-.40, y - .03, za - .55), (.12, y + .03, za + .25), .04, UNDER, 1, .8)
    K['more'](m, lod, sk); return m.out()
def grid(name):      # how far every spot round it is from its surface, for hands and feet
    K = KINDS[name](); P = K['P']; sk = Skin(K.get('skin') or body(P)); lo, hi = np.array(K['box'][0], float), np.array(K['box'][1], float); h = .08; lo = np.minimum(lo, K.get('reach', (lo, hi))[0]); hi = np.maximum(hi, K.get('reach', (lo, hi))[1]); lo[1] = 0; lo[2] -= .16; hi += (.24, .24, .16); n = np.ceil((hi - lo) / h).astype(int) + 1; v, f = sk.mesh(*K['box'], .03, 60000); ax = [lo[k] + np.arange(n[k]) * h for k in range(3)]; X, Y, Z = [a.ravel() for a in np.meshgrid(*ax, indexing='ij')]; p = np.c_[X, Y, Z]; t = cKDTree(np.r_[v, v * (-1, 1, 1)]); d = t.query(p)[0]; s = sk.f(X, Y, Z); g = np.linalg.norm(sk.grad(p), axis=1); d = np.where(np.abs(s) < .05, np.abs(s) / np.maximum(g, .5), d) * np.sign(s); x, R, W, _ = K['wheels']
    for z in (P['za'], P['zb']): a = np.hypot(Y - R, Z - z) - R; b = np.abs(X - x) - W / 2; d = np.minimum(d, np.minimum(np.maximum(a, b), 0) + np.hypot(np.maximum(a, 0), np.maximum(b, 0)))
    if 'solid' in K: d = np.minimum(d, K['solid'](X, Y, Z))
    return dict(n=n, lo=lo, h=h, d=d)
def sign(m, lod, sk, z):      # what stands on the roof of a cab: only cabs show it (5)
    y = sk_y(sk, 0, z); T = (0, 0, 0, 5)
    if lod == 0: rbox(m, (-.20, -.02, -.10), (.20, .012, .10), .01, PLASTIC, 1, 1, T, at=(0, y, z))
    rbox(m, (-.33, .008, -.085), (.33, .165, .085), .03, TAXI, 2 if lod == 0 else 1, 1, T, shape=lambda p: np.c_[p[:, 0] * (1 - .22 * p[:, 1] / .165), y + p[:, 1], z + p[:, 2] * (1 - .45 * p[:, 1] / .165)])
def sedan():
    R = .342; za, zb = 1.4125, -1.4125
    P = dict(R=R, za=za, zb=zb, arch=.385, low=.16, flare=.014, scoop=.017, scoopy=.42, edge=.011, crown=.050, bulge=.013, cowl=1.05, bow=.130, turn=.150, bowr=.085, turnr=.130, beak=.006, rs=.055, rf=.05, rb=.045, rake=.4,
        plan=[(-2.5, .79), (-2.0, .870), (-1.41, .902), (-.4, .908), (.6, .908), (1.41, .902), (1.9, .875), (2.35, .79)], section=[(.14, -.055), (.24, -.020), (.38, -.006), (.56, .003), (.72, .002), (.84, -.008), (.92, -.026), (1.0, -.060), (1.1, -.14)],
        under=[(-2.5, .30), (-2.1, .22), (-1.8, .17), (1.8, .15), (2.1, .16), (2.35, .18)], front=[(.14, 2.10), (.20, 2.24), (.28, 2.305), (.40, 2.335), (.52, 2.345), (.64, 2.335), (.74, 2.305), (.81, 2.255), (.87, 2.17), (.97, 1.95)], rear=[(.18, -2.26), (.28, -2.42), (.42, -2.485), (.52, -2.492), (.58, -2.470), (.75, -2.458), (.90, -2.450), (1.0, -2.430), (1.05, -2.39), (1.15, -2.30)],
        top=[(2.35, .775), (2.15, .840), (1.9, .880), (1.5, .922), (1.1, .958), (.9, .975), (.4, .985), (-1.0, 1.000), (-1.6, 1.055), (-2.0, 1.062), (-2.35, 1.050), (-2.5, 1.035)], crease=[(1.9, .760), (1.2, .795), (0, .835), (-1.4, .875), (-2.3, .895)], creasez=(-2.25, 1.75), hood=[(2.35, .38), (1.9, .46), (1.0, .60)],
        cabin=dict(side=[(.85, .838), (.98, .808), (1.10, .768), (1.25, .700), (1.38, .628), (1.5, .55)], plan=[(1.05, -.06), (.3, 0), (-.8, 0), (-1.5, -.05), (-2.0, -.13)], screen=[(.90, 1.40), (.98, 1.20), (1.04, 1.06), (1.18, .71), (1.32, .32), (1.42, .0)], cos=.42, bow=.18, roof=[(.6, 1.26), (.2, 1.375), (-.2, 1.420), (-.6, 1.427), (-1.0, 1.400), (-1.4, 1.33)], crown=.045, rr=.085, ra=.05, rc=.06, blend=.022,
            back=[(.95, -2.10), (1.06, -1.925), (1.15, -1.735), (1.28, -1.43), (1.38, -1.14), (1.48, -.80)], bowb=.16, cosb=.42))
    dlo = [(.86, .995), (.50, 1.160), (.09, 1.318), (-.22, 1.348), (-.62, 1.346), (-1.02, 1.300), (-1.36, 1.195), (-1.585, 1.085), (-1.53, 1.040)]; lamp = [(.46, .715), (.50, .655), (.80, .648), (1.02, .690), (1.28, .775), (1.24, .800), (.86, .762)]; gr = [(-.6, .700), (.430, .695), (.455, .655), (.36, .590), (-.6, .586)]; tl = [(.40, .925), (.42, 1.005), (.90, 1.020), (1.24, 1.005), (1.34, .955), (1.0, .860), (.60, .862)]
    F = lambda p: p[:, 2] > 1.7; B = lambda p: p[:, 2] < -1.9; S = lambda p: p[:, 0] > .45
    cut = [(0, side, poly(dlo, .025), -.012, CHROME, 0, S), (0, side, poly(dlo, .025), 0, GLASS, .004, S), (1, side, post([(-.235, .95), (-.33, 1.45)], .038), 0, GLOSS, 0, S), (1, side, post([(-1.20, .95), (-1.235, 1.45)], .020), 0, GLOSS, 0, S),
        (0, face, poly([(-.7, .992), (.720, 1.015), (.700, 1.055), (.560, 1.325), (.525, 1.345), (-.7, 1.372)], .03), 0, GLASS, .003, lambda p: p[:, 2] > 0), (0, above, poly([(-.7, -1.945), (.60, -1.870), (.655, -1.80), (.545, -1.165), (.50, -1.13), (-.7, -1.070)], .035), 0, GLASS, .003, lambda p: (p[:, 2] < -.9) & (p[:, 1] > .98)),
        (0, nose(2.25), poly(lamp, .012), 0, LENS, .004, F), (0, nose(2.25), line([(.50, .708), (.84, .752), (1.20, .790)], .0065), 0, DRL, 0, F),
        (1, face, poly(gr, .02), -.014, CHROME, 0, F), (0, face, poly(gr, .02), 0, MESH, .025, F), (0, face, poly([(-.6, .480), (.44, .480), (.62, .300), (.60, .235), (-.6, .232)], .03), 0, MESH, .030, F), (1, nose(2.25), poly([(.72, .47), (.90, .50), (.94, .30), (.79, .285)], .025), 0, GLOSS, .012, F), (1, nose(2.25), line([(.80, .345), (.89, .355)], .018), 0, LENS, 0, F),
        (0, tail(-2.35), poly(tl, .015), 0, TAIL, .003, B), (1, tail(-2.35), line([(.46, .965), (.95, .975), (1.22, .965)], .011), 0, STOP, 0, B), (1, tail(-2.35), line([(.62, .895), (.80, .892)], .012), 0, BACKUP, 0, B),
        (1, face, poly([(-.6, .600), (.285, .600), (.265, .765), (-.6, .765)], .02), 0, PAINT, .020, B), (1, side, line([(1.935, .56), (1.965, .64)], .010), 0, AMBER, 0, S), (1, solid, lambda x, y, z: rmax(rmax(y - .345, x - .68, .05), z + 2.0, .01), 0, PLASTIC, 0, B),
        (1, side, lambda z, y: y - .195, 0, PLASTIC, 0, lambda p: (p[:, 0] > .45) & (p[:, 2] < 2.02) & (p[:, 2] > -2.12)), (1, face, lambda x, y: y - .185, 0, PLASTIC, 0, F),
        (0, above, line(smooth([(.700, 1.06), (.755, 1.3), (.760, 1.65), (.715, 1.95), (.58, 2.13), (.35, 2.200), (-.1, 2.222)]), .0026), 0, GAP, .008, lambda p: (p[:, 2] > .98) & (p[:, 1] > .74)),
        (0, side, line(smooth([(.70, .235), (.73, .50), (.72, .80), (.79, 1.01)]), .0028), 0, GAP, .008, S), (0, side, line([(-.255, .235), (-.26, 1.03)], .0028), 0, GAP, .008, S), (0, side, line(smooth([(-.97, .235), (-.97, .44), (-1.04, .62), (-1.20, .79), (-1.275, 1.03)]), .0028), 0, GAP, .008, S), (0, side, line([(.70, .237), (-.97, .237)], .0028), 0, GAP, .008, S),
        (0, above, line(smooth([(.668, -1.84), (.705, -2.0), (.700, -2.20), (.690, -2.395)]), .0025), 0, GAP, .008, lambda p: (p[:, 2] < -1.7) & (p[:, 1] > .95)), (0, face, line([(.400, .575), (.395, .99)], .0025), 0, GAP, .008, B), (0, face, line([(-.1, .575), (.400, .575)], .0025), 0, GAP, .008, B)]
    def more(m, lod, sk):
        if lod < 3: mirror(m, lod, sk, .80, 1.045, .985); sign(m, lod, sk, -.35)
        if lod > 1: return
        grille(m, sk, [(.607, .36), (.638, .40), (.669, .43)], lod, True, .018); grille(m, sk, [(y, .44 + (.48 - y) * .72 - .01) for y in np.arange(.265, .48, .048)], lod, False, .020); plate(m, .686, zb=sk_z(sk, 0, .686, -1) + .004); handles(m, sk, [(-.12, .905), (-1.10, .925)], lod); fin(m, sk, -1.02); wipers(m, sk, 1.0, lod); bowls(m, sk, [(.62, .695), (.74, .703)], lod)
        if lod == 0: cabin(m, sk, cut, dict(seat=.50, dash=1.05, rows=((.14, .40), (-.80, .42)), wheel=(.37, .87, .62), box=((0, .12, -2.6), (.98, 1.5, 2.42))))
    return dict(P=P, cut=cut, more=more, wheels=(.800, R, .215, 'five'), box=((0, .12, -2.56), (.98, 1.5, 2.40)), well=.60, head=(za, .800, R, 4.84, 1.84, 1.43, .98, 0))
def van():
    R = .350; za, zb = 1.75, -1.75
    P = dict(R=R, za=za, zb=zb, arch=.405, low=.24, flare=.012, scoop=.012, scoopy=.52, edge=.008, crown=.050, bulge=.012, cowl=2.0, bow=.110, turn=.130, bowr=.012, turnr=.045, rs=.05, rf=.06, rb=.035, rake=0,
        plan=[(-2.8, .955), (-2.0, .975), (.5, .985), (1.75, .970), (2.2, .930), (2.65, .84)], section=[(.22, -.050), (.32, -.018), (.46, -.004), (.66, .004), (.95, .002), (1.15, -.008), (1.30, -.030), (1.4, -.07)],
        under=[(-2.8, .40), (-2.5, .32), (2.2, .28), (2.6, .30)], front=[(.24, 2.44), (.32, 2.54), (.44, 2.590), (.62, 2.600), (.85, 2.585), (.98, 2.550), (1.08, 2.48), (1.18, 2.34)], rear=[(.3, -2.66), (.40, -2.755), (.50, -2.770), (.58, -2.745), (1.2, -2.740), (2.0, -2.715), (2.5, -2.68)],
        top=[(2.6, 1.02), (2.4, 1.100), (2.15, 1.185), (1.95, 1.245), (1.6, 1.28), (-2.8, 1.30)], crease=[(2.1, .99), (1.2, 1.03), (-2.5, 1.03)], creasez=(-2.6, 2.1), hood=[(2.6, .44), (1.9, .62)],
        cabin=dict(side=[(1.1, .965), (1.3, .950), (1.7, .915), (2.1, .872), (2.4, .830), (2.6, .79)], plan=[(2.3, -.13), (1.9, -.06), (1.4, -.015), (.9, 0), (-2.8, -.012)], screen=[(1.15, 2.34), (1.25, 2.18), (1.45, 1.99), (1.75, 1.72), (2.05, 1.44), (2.3, 1.14), (2.45, .85)], cos=.68, bow=.17, roof=[(1.6, 2.17), (1.1, 2.400), (.5, 2.475), (-.5, 2.492), (-2.0, 2.480), (-2.7, 2.455)], crown=.032, rr=.10, ra=.07, rc=.05, blend=.03, base=1.14))
    dlo = [(2.02, 1.300), (1.80, 1.545), (1.50, 1.845), (1.36, 1.890), (.86, 1.905), (.84, 1.255), (1.60, 1.235)]; lamp = [(.62, 1.010), (.64, .825), (.84, .805), (1.06, .900), (1.20, 1.060), (1.10, 1.105), (.80, 1.055)]
    F = lambda p: p[:, 2] > 2.0; B = lambda p: p[:, 2] < -2.5; S = lambda p: p[:, 0] > .5
    cut = [(0, side, poly(dlo, .03), -.012, GLOSS, 0, S), (0, side, poly(dlo, .03), 0, GLASS, .004, S), (0, face, poly([(-.8, 1.275), (.800, 1.300), (.805, 1.36), (.715, 1.93), (.67, 1.965), (-.8, 2.020)], .04), 0, GLASS, .003, lambda p: p[:, 2] > 1.0),
        (0, nose(2.5), poly(lamp, .02), 0, LENS, .004, F), (1, nose(2.5), line([(.665, 1.005), (.680, .855), (.84, .835)], .009), 0, DRL, 0, F), (0, face, poly([(-.6, .985), (.53, .985), (.56, .95), (.49, .740), (-.6, .735)], .03), 0, MESH, .030, F), (0, face, poly([(-.7, .655), (.60, .655), (.70, .50), (.66, .36), (-.7, .36)], .04), 0, PLASTIC, .006, F), (1, face, poly([(-.6, .600), (.44, .600), (.50, .50), (.46, .42), (-.6, .42)], .03), 0, MESH, .035, F),
        (0, tail(-2.72), poly([(.925, .72), (1.035, .72), (1.035, 1.30), (.925, 1.30)], .015), 0, TAIL, .003, B), (1, tail(-2.72), line([(.98, 1.08), (.98, 1.26)], .026), 0, STOP, 0, B), (1, tail(-2.72), line([(.98, .77), (.98, .85)], .026), 0, BACKUP, 0, B),
        (1, solid, lambda x, y, z: np.maximum(y - .545, z + 2.42), 0, PLASTIC, 0, lambda p: p[:, 2] < -2.2), (1, side, lambda z, y: np.minimum(y - .36, np.maximum(np.abs(y - .62) - .045, np.maximum(z - 1.28, -z - 1.28))), 0, PLASTIC, 0, lambda p: (p[:, 0] > .55) & (p[:, 2] < 2.2) & (p[:, 2] > -2.62)), (1, side, line([(2.24, .74), (2.26, .80)], .014), 0, AMBER, 0, S),
        (0, above, line(smooth([(.800, 2.03), (.795, 2.18), (.73, 2.33), (.55, 2.44), (.3, 2.475), (-.1, 2.485)]), .003), 0, GAP, .008, lambda p: (p[:, 2] > 1.9) & (p[:, 1] > .9)), (0, side, line(smooth([(1.25, .400), (1.25, .62), (1.33, .86), (1.62, 1.00), (1.98, 1.06), (2.08, 1.24)]), .003), 0, GAP, .008, S), (0, side, line([(.80, .400), (.79, 1.95)], .003), 0, GAP, .008, S), (0, side, line([(.80, .402), (1.25, .402)], .003), 0, GAP, .008, S),
        (0, side, line([(.72, .400), (.71, 2.20)], .003), 0, GAP, .008, S), (0, side, line([(.71, 2.20), (-.60, 2.20)], .003), 0, GAP, .008, S), (0, side, line([(-.58, .400), (-.60, 2.20)], .003), 0, GAP, .008, S), (0, side, line([(-.55, 1.20), (-2.45, 1.20)], .008), 0, GAP, .006, S),
        (0, face, line([(-.01, .56), (-.01, 2.33)], .012), 0, GAP, .006, B), (0, face, line([(.865, .56), (.865, 1.9), (.80, 2.33)], .003), 0, GAP, .008, B), (0, face, line([(-.1, 2.33), (.80, 2.33)], .003), 0, GAP, .008, B)]
    def more(m, lod, sk):
        if lod < 3: mirror(m, lod, sk, 1.86, 1.42, 1.13)
        if lod > 1: return
        grille(m, sk, [(y, .49 + (y - .74) * .22) for y in np.arange(.775, .97, .052)], lod, False); grille(m, sk, [(.46, .46), (.51, .47), (.56, .45)], lod, False); plate(m, .66, zb=sk_z(sk, .35, .66, -1) + .004); handles(m, sk, [(.98, 1.085), (.54, 1.085)], lod); wipers(m, sk, 1.30, lod); bowls(m, sk, [(.77, .93), (.87, .985)], lod)
        if lod == 0:
            for y in (.95, 1.65): mirrored(m, lambda m, s: rbox(m, (min(s * .84, s * .89), y - .05, sk_z(sk, .865, y, -1) - .010), (max(s * .84, s * .89), y + .05, sk_z(sk, .865, y, -1) + .01), .008, GLOSS, 1))
            rbox(m, (.05, 1.0, -2.775), (.10, 1.16, -2.74), .01, GLOSS, 1); cabin(m, sk, cut, dict(seat=.86, dash=2.06, rows=((1.05, .40),), wheel=(.42, 1.26, 1.62), box=((0, .2, -2.9), (1.06, 2.6, 2.7))))
    return dict(P=P, cut=cut, more=more, wheels=(.870, R, .225, 'steel'), box=((0, .2, -2.84), (1.06, 2.56, 2.66)), well=.66, head=(za, .870, R, 5.36, 1.98, 2.49, 1.30, 0))
def truck():      # the cab of a van, and behind it a box on a frame
    K = van(); P = dict(K['P']); d = .25; zx = lambda L: [(a + d, b) for a, b in L]; xz = lambda L: [(a, b + d) for a, b in L]; za, zb = 2.0, -2.0; R = .385
    P.update(R=R, za=za, zb=zb, arch=.435, plan=zx(P['plan']), under=zx(P['under']), front=xz(P['front']), top=zx(P['top']), crease=zx(P['crease']), creasez=(.6, 2.3), hood=zx(P['hood']), cowl=2.25, rear=[(.3, .46), (2.4, .44)], scoop=0, bowr=.02, turnr=.03)
    c = dict(P['cabin']); c.update(plan=[(2.55, -.13), (2.15, -.06), (1.65, -.015), (1.1, 0), (.4, -.03)], screen=xz(c['screen']), roof=[(1.9, 2.17), (1.45, 2.33), (1.0, 2.385), (.4, 2.38)]); P['cabin'] = c; out = []
    for lv, view, f, off, mt, dep, gate in K['cut']:      # what the van has in front of its back doors
        if gate.__code__.co_consts and (-2.5 in gate.__code__.co_consts or -2.2 in gate.__code__.co_consts): continue
        if view is side and mt == GAP and dep == .006: continue
        if view is solid: continue
        mv = lambda p: p - np.array([0, 0, d]); w = (lambda view: lambda p: view(mv(p)))(view); g = (lambda gate: lambda p: gate(mv(p)))(gate); out.append((lv, w, f, off, mt, dep, g))
    keep = []
    for q in out:      # its sliding door and what runs along its side it has not
        lv, w, f, off, mt, dep, g = q; t = np.array([[.95, 1.5, .715 + d], [.95, 1.5, -.59 + d], [.95, 2.2, .1 + d], [.95, .62, .3 + d]])
        if mt in (GAP, PLASTIC) and hasattr(f, 'w') and (np.abs(f(*w(t[:3]))) < .03).any(): continue
        keep.append(q)
    X, Y0, Y1, Z0, Z1 = 1.13, 1.06, 3.22, -3.35, .34
    def more(m, lod, sk):
        if lod < 3: mirror(m, lod, sk, 1.86 + d, 1.42, 1.17)
        n = 2 if lod == 0 else 1; rbox(m, (-X, Y0, Z0), (X, Y1, Z1), .025, BOX, n); rbox(m, (-.42, .62, Z0 + .1), (-.30, Y0, 1.2), .01, UNDER, 1, .4); rbox(m, (.30, .62, Z0 + .1), (.42, Y0, 1.2), .01, UNDER, 1, .4)
        if lod > 1: return
        for x in (-X, X):      # rails of aluminium along its edges, lamps in them
            for y in (Y0, Y1 - .09): rbox(m, (x - .012, y, Z0 - .004), (x + .012, y + .09, Z1 + .004), .006, CHROME, 1)
            for z in (Z0, Z1 - .07): rbox(m, (x - .013, Y0, z), (x + .013, Y1, z + .07), .006, CHROME, 1)
            for z in (Z0 + .18, Z1 - .18, (Z0 + Z1) / 2): rbox(m, (x - .022, Y1 - .065, z - .045), (x + .022, Y1 - .030, z + .045), .006, AMBER if z > Z0 + .3 else TAIL, 1)
            e = np.sign(x); tube(m, [(x * .96, .62, -1.45), (x * .96, .62, .85)], .022, 6, CHROME); [tube(m, [(x * .96, .62, z), (x * .7, Y0, z)], .016, 5, UNDER) for z in (-1.3, -.3, .7)]
            rbox(m, (x * .86 - .17, .10, zb - .66), (x * .86 + .17, .78, zb - .645), .004, GUMMY, 1, .7)
        for y in (Y0, Y1 - .11): rbox(m, (-X, y, Z0 - .012), (X, y + .11, Z0 + .02), .006, CHROME, 1)
        k = 9
        for i in range(k): y = Y0 + .13 + i * (Y1 - Y0 - .26) / k; rbox(m, (-X + .09, y, Z0 - .006), (X - .09, y + (Y1 - Y0 - .26) / k - .012, Z0 + .03), .010, BOX, 1, .95)      # the door that rolls up
        rbox(m, (-.09, Y0 + .17, Z0 - .035), (.09, Y0 + .22, Z0), .008, CHROME, 1); rbox(m, (-X + .05, .50, Z0 - .06), (X - .05, .60, Z0 + .06), .015, UNDER, 1, .8); [rbox(m, (x - .04, .55, Z0 - .02), (x + .04, Y0, Z0 + .05), .01, UNDER, 1, .6) for x in (-.5, .5)]; rbox(m, (-X + .03, Y0 - .10, Z0 - .10), (X - .03, Y0 - .02, Z0 + .05), .015, UNDER, 1, .8)
        for s in (1, -1):
            for x0, mt in ((.90, TAIL), (.76, STOP), (.62, BACKUP)): rbox(m, (min(s * x0, s * (x0 + .12)), Y0 - .095, Z0 - .118), (max(s * x0, s * (x0 + .12)), Y0 - .025, Z0 - .09), .012, mt, 2 if lod == 0 else 1)
        plate(m, .74, zb=Z0 - .02); grille(m, sk, [(y, .49 + (y - .74) * .22) for y in np.arange(.775, .97, .052)], lod, False); grille(m, sk, [(.46, .46), (.51, .47), (.56, .45)], lod, False); handles(m, sk, [(.98 + d, 1.085)], lod); wipers(m, sk, 1.30, lod); bowls(m, sk, [(.77, .93), (.87, .985)], lod)
        if lod == 0: cabin(m, sk, keep, dict(seat=.86, dash=2.06 + d, rows=((1.05 + d, .40),), wheel=(.42, 1.26, 1.62 + d), box=((0, .2, .2), (1.06, 2.5, 3.0))))
    def solid_(x, y, z): q = np.stack([np.abs(x) - X, np.abs(y - (Y0 + Y1) / 2) - (Y1 - Y0) / 2, np.abs(z - (Z0 + Z1) / 2) - (Z1 - Z0) / 2]); return np.minimum(q.max(0), 0) + np.linalg.norm(np.maximum(q, 0), axis=0)
    return dict(P=P, cut=keep, more=more, wheels=(.870, R, .235, 'steel'), twin=True, solid=solid_, reach=((0, 0, Z0 - .2), (X + .24, Y1 + .24, 3.0)), box=((0, .2, .30), (1.06, 2.5, 2.95)), well=.66, head=(za, .870, R, 6.2, 2.26, 3.22, 1.06, 1))
GUMMY = PLASTIC
KINDS = dict(suv=suv, sedan=sedan, van=van, truck=truck)
