# The kinds of car and what is cut out of each (read by cars.py)
def side(p): return p[:, 2], p[:, 1]
def face(p): return p[:, 0], p[:, 1]
def above(p): return p[:, 0], p[:, 2]
def solid(p): return p.T
def nose(z0, k=.8): return lambda p: (p[:, 0] + np.maximum(0, z0 - p[:, 2]) * k, p[:, 1])      # the front unrolled: on round the corner
def tail(z0, k=.8): return lambda p: (p[:, 0] + np.maximum(0, p[:, 2] - z0) * k, p[:, 1])
def body(P):      # the skin from its profiles
    X, sec, Zf, Zr, T = cs(P['plan'], .10), cs(P['section'], .022), cs(P['front'], .03), cs(P['rear'], .03), cs(P['top'], .06); ZA, ZB, RA = P['za'], P['zb'], P['arch']; yc = cs(P['crease'], .2); lo = P['low']; hc = cs(P['hood'], .1); cab = P.get('cabin'); yl = cs(P['under'], .12); fw = P.get('fold', .05)
    if cab: Xc, Zw, Yr = cs(cab['side'], .05), cs(cab['screen'], .05), cs(cab['roof'], .12); Zb = cs(cab['back'], .05) if 'back' in cab else None; Pc = cs(cab['plan'], .15)
    def f(x, y, z):
        x = np.abs(x); w = X(z) + sec(y)
        rf = np.minimum(np.hypot(z - ZA, y - P['R']), np.hypot(z - ZB, y - P['R'])); w += P['flare'] * (1 - ss(RA + .03, RA + .20, rf)) * ss(1.10, .80, y)      # the wings stand out round the wheels
        mid = ss(ZA - .42, ZA - .85, z) * ss(ZB + .42, ZB + .85, z); w -= P['scoop'] * np.exp(-((y - P['scoopy'] - .05 * z * P.get('rake', .6)) / .085) ** 2) * mid
        e = y - yc(z); w += P['edge'] * np.where(e > 0, np.exp(-e / fw), np.exp(-(e / .024) ** 2 * .5)) * ss(P['creasez'][0], P['creasez'][0] + .25, z) * ss(P['creasez'][1], P['creasez'][1] - .35, z)      # a fold runs along under the windows
        if 'keel' in P: kl = P['keel'][0] + P['keel'][1] * z; q = y - kl; w += P['keel'][2] * np.where(q > 0, np.exp(-q / .075), np.exp(-(q / .026) ** 2 * .5)) * mid - P['keel'][2] * .8 * ss(0, -.09, q) * mid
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
    P = dict(R=R, za=za, zb=zb, arch=.412, low=.2, flare=.022, scoop=.022, scoopy=.60, edge=.019, fold=.07, keel=(.455, -.028, .015), crown=.042, bulge=.022, cowl=.85, bow=.100, turn=.120, bowr=.050, turnr=.100, beak=.006, rs=.042, rf=.040, rb=.040,
        plan=[(-2.4, .80), (-1.95, .875), (-1.36, .902), (-.4, .905), (.6, .905), (1.36, .902), (1.85, .880), (2.3, .80)], section=[(.18, -.055), (.28, -.022), (.42, -.006), (.62, .004), (.82, .002), (.95, -.006), (1.05, -.024), (1.13, -.056), (1.25, -.14)],
        under=[(-2.4, .42), (-2.1, .30), (-1.8, .23), (1.8, .20), (2.1, .215), (2.3, .25)], front=[(.18, 2.06), (.26, 2.18), (.35, 2.245), (.46, 2.280), (.60, 2.290), (.80, 2.288), (.92, 2.276), (1.00, 2.248), (1.06, 2.18), (1.14, 2.0)], rear=[(.25, -2.14), (.36, -2.285), (.50, -2.335), (.60, -2.335), (.66, -2.305), (.90, -2.292), (1.06, -2.285), (1.18, -2.255), (1.28, -2.195), (1.4, -2.10), (1.55, -1.975), (1.68, -1.87)],
        top=[(2.3, .985), (2.15, 1.040), (1.9, 1.072), (1.5, 1.098), (1.1, 1.124), (.8, 1.145), (.4, 1.155), (-1.0, 1.175), (-2.3, 1.19)], crease=[(2.0, .945), (1.2, .960), (0, .985), (-1.3, 1.025), (-2.2, 1.055)], creasez=(-2.2, 2.0), hood=[(2.3, .42), (1.9, .48), (.8, .58)],
        cabin=dict(side=[(.95, .850), (1.12, .826), (1.25, .788), (1.45, .722), (1.58, .668), (1.72, .59)], plan=[(.8, -.045), (.1, 0), (-1.0, 0), (-1.7, -.03), (-2.2, -.085)], screen=[(1.0, 1.06), (1.12, .855), (1.18, .760), (1.35, .480), (1.53, .165), (1.66, -.07)], cos=.52, bow=.17, roof=[(.4, 1.51), (.05, 1.600), (-.4, 1.645), (-.9, 1.652), (-1.4, 1.634), (-1.9, 1.592), (-2.2, 1.55)], crown=.042, rr=.070, ra=.045, rc=.045, blend=.016))
    dlo = [(.625, 1.172), (.02, 1.492), (-.20, 1.534), (-.75, 1.550), (-1.30, 1.524), (-1.68, 1.462), (-1.86, 1.335), (-1.72, 1.262), (-1.20, 1.212)]; lamp = [(.560, .945), (.575, .900), (.80, .893), (1.02, .912), (1.24, .962), (1.22, .990), (.84, .966)]; eye_ = [(.640, .790), (.655, .665), (.90, .680), (.985, .735), (.975, .815), (.80, .815)]; gr = [(-.6, .862), (.500, .858), (.560, .800), (.470, .480), (-.6, .470)]; tl = [(.42, 1.010), (.44, 1.108), (.90, 1.130), (1.16, 1.122), (1.27, 1.085), (1.02, 1.035)]
    F = lambda p: p[:, 2] > 1.7; B = lambda p: p[:, 2] < -1.75; S = lambda p: p[:, 0] > .45
    cut = [(0, side, poly(dlo, .022), -.016, GLOSS, 0, S), (0, side, poly(dlo, .022), 0, GLASS, .004, S), (1, side, post([(-.285, 1.05), (-.36, 1.66)], .042), 0, GLOSS, 0, S), (1, side, post([(-1.19, 1.05), (-1.345, 1.66)], .034), 0, GLOSS, 0, S),
        (0, face, poly([(-.7, 1.150), (.715, 1.172), (.695, 1.21), (.575, 1.530), (.54, 1.553), (-.7, 1.586)], .03), 0, GLASS, .003, lambda p: p[:, 2] > 0),
        (0, face, poly([(-.7, 1.222), (.640, 1.226), (.655, 1.255), (.555, 1.480), (.510, 1.505), (-.7, 1.530)], .03), 0, GLASS, .003, lambda p: p[:, 2] < -1.6),
        (0, nose(2.2), poly(lamp, .010), 0, GLOSS, .004, F), (0, nose(2.2), line([(.590, .925), (.84, .932), (1.18, .968)], .0085), 0, DRL, 0, F), (1, nose(2.2), poly(eye_, .025), -.020, GLOSS, 0, F), (0, nose(2.2), poly(eye_, .025), 0, LENS, .006, F),
        (1, face, poly(gr, .035), -.014, CHROME, 0, F), (0, face, poly(gr, .035), 0, MESH, .035, F), (1, face, poly([(-.6, .385), (.56, .388), (.62, .340), (.54, .290), (-.6, .286)], .02), 0, MESH, .030, F),
        (1, nose(2.2), poly([(.690, .530), (.93, .560), (.955, .420), (.72, .400)], .025), 0, GLOSS, .014, F),
        (0, tail(-2.2), poly(tl, .015), 0, TAIL, .003, B), (1, tail(-2.2), line([(.47, 1.072), (.95, 1.092), (1.19, 1.092)], .011), 0, STOP, 0, B), (1, tail(-2.2), line([(.50, 1.032), (.72, 1.042)], .010), 0, BACKUP, 0, B),
        (1, face, poly([(-.6, .700), (.285, .700), (.265, .875), (-.6, .875)], .02), 0, PAINT, .022, B), (1, side, line([(1.860, .66), (1.880, .78)], .011), 0, AMBER, 0, S),
        (1, solid, lambda x, y, z: rmax(rmax(y - .505 - .10 * ss(.55, .8, x) * 0, x - .74, .05), z + 2.0, .01), 0, PLASTIC, 0, B),
        (1, side, lambda z, y: np.minimum(np.minimum(np.hypot(z - za, y - R), np.hypot(z - zb, y - R)) - .458, y - .305), 0, PLASTIC, 0, lambda p: (p[:, 0] > .55) & (p[:, 2] < 2.02) & (p[:, 2] > -2.12)), (1, face, lambda x, y: y - .262, 0, PLASTIC, 0, F),
        (0, above, line(smooth([(.700, .80), (.775, 1.15), (.785, 1.6), (.755, 1.95), (.64, 2.13), (.35, 2.205), (-.1, 2.225)]), .0026), 0, GAP, .008, lambda p: (p[:, 2] > .72) & (p[:, 1] > .88)),
        (0, side, line(smooth([(.70, .330), (.72, .60), (.70, .90), (.60, 1.160)]), .0028), 0, GAP, .008, S), (0, side, line([(-.300, .330), (-.305, 1.19)], .0028), 0, GAP, .008, S), (0, side, line(smooth([(-.905, .330), (-.905, .52), (-.985, .72), (-1.15, .92), (-1.215, 1.20)]), .0028), 0, GAP, .008, S), (0, side, line([(.70, .332), (-.905, .332)], .0028), 0, GAP, .008, S),
        (0, face, line(smooth([(-.1, .556), (.60, .556), (.665, .63), (.700, .90), (.695, 1.15)]), .0025), 0, GAP, .008, B), (0, face, line([(-.1, .430), (.56, .430)], .0015), 0, GAP, .005, F)]
    def more(m, lod, sk):
        if lod < 3: mirror(m, lod, sk, .56, 1.215, .990); sign(m, lod, sk, -.45); bar(m, lod, sk, -.40)
        if lod > 1: return
        grille(m, sk, [(y, .445 + (y - .48) * .27) for y in np.arange(.505, .85, .0365)], lod, True, .026); grille(m, sk, [(.312, .54), (.338, .56), (.364, .56)], lod, False, .016)
        plate(m, .788, zb=sk_z(sk, 0, .788, -1) + .004); rails(m, lod, .600, [(-.10, 1.560), (-.18, 1.632), (-.6, 1.680), (-1.1, 1.678), (-1.64, 1.636), (-1.72, 1.580)])
        handles(m, sk, [(-.16, 1.052), (-1.05, 1.080)], lod); fin(m, sk, -1.66); wipers(m, sk, 1.152, lod); bowls(m, sk, [(.700, .742), (.790, .750)], lod); spoiler(m, sk, lod, 1.560, .56)
        mirrored(m, lambda m, s: rbox(m, (-.36, -.012, -.010), (.36, .012, .010), .008, CHROME, 1, at=(0, .318, 2.262)) if s > 0 else None)
        if lod == 0: cabin(m, sk, cut, dict(seat=.66, dash=.78, rows=((.00, .40), (-.84, .42)), wheel=(.37, 1.05, .42)))
    return dict(P=P, cut=cut, more=more, wheels=(.795, R, .225, 'ten'), box=((0, .17, -2.42), (.98, 1.76, 2.36)), well=.60, head=(za, .795, R, 4.66, 1.86, 1.66, 1.14, 0))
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
def spoiler(m, sk, lod, y, w):      # the lip at the end of the roof
    if lod > 1: return
    z = sk_z(sk, 0, y - .03, -1); rbox(m, (-w, -.018, -.10), (w, .012, .16), .012, PAINT, 2 if lod == 0 else 1, shape=lambda p: np.c_[p[:, 0], y + .020 + p[:, 1] - .030 * (p[:, 0] / w) ** 2 - .10 * (p[:, 2] + .1) * 0 + .06 * (p[:, 2] + .10), z + p[:, 2] + .09 * (p[:, 0] / w) ** 2]); rbox(m, (-.13, -.006, -.102), (.13, .006, -.090), .003, STOP, 1, shape=lambda p: np.c_[p[:, 0], y + .016 + p[:, 1], z + p[:, 2]])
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
    jaw = lambda p: np.c_[xw + (p[:, 0] - xw) * (1 - .30 * ss(yb + .66, yb + .55, p[:, 1])), p[:, 1], p[:, 2]]; rbox(m, (xw - .074, yb + .55, z - .235), (xw + .074, yb + .775, z - .050), .070, SKIN, 5, .9, T, shape=jaw); rbox(m, (xw - .084, yb + .60, z - .262), (xw + .084, yb + .800, z - .125), .070, UNDER, 5, .7, T); rbox(m, (xw - .080, yb + .725, z - .20), (xw + .080, yb + .803, z - .045), .038, UNDER, 4, .7, T); rbox(m, (xw - .014, yb + .635, z - .062), (xw + .014, yb + .680, z - .030), .012, SKIN, 2, .9, T, shape=jaw); [rbox(m, (xw + e * .079 - .008, yb + .645, z - .165), (xw + e * .079 + .008, yb + .700, z - .130), .008, SKIN, 2, .8, T) for e in (-1, 1)]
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
        v2 = clip(v, f, mat, lambda p: d(*view(p)) + off, sk, gate)
        if hasattr(d, 'box') and mt != GAP and (not v2[3].any() or (0 < lod < 3 and mt in (LENS, TAIL, SIGN))):      # a lamp may lie wholly inside one large face: that one is divided round it first
            x0, y0, x1, y1 = d.box; w_ = [.3, .5, 1., 2.][lod]; near = lambda p: gate(p) & (lambda a, b: (a > x0 - w_) & (a < x1 + w_) & (b > y0 - w_) & (b < y1 + w_))(*view(p))
            for ax, at in ((0, x0), (0, x1), (1, y0), (1, y1), (0, (x0 + x1) / 2), (1, (y0 + y1) / 2)): v, f, mat, _ = clip(v, f, mat, lambda p: view(p)[ax] - at, sk, near)
            v2 = clip(v, f, mat, lambda p: d(*view(p)) + off, sk, gate)
        v, f, mat, i = v2; keep = np.isin(mat, (GLASS, HIDE)) & (mt in (PLASTIC,)); i &= ~keep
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
    P = dict(R=R, za=za, zb=zb, arch=.385, low=.16, flare=.014, scoop=.018, scoopy=.50, edge=.018, fold=.06, keel=(.350, -.030, .014), crown=.045, bulge=.020, cowl=.85, bow=.130, turn=.150, bowr=.085, turnr=.130, beak=.006, rs=.042, rf=.040, rb=.036, rake=.4,
        plan=[(-2.5, .79), (-2.0, .870), (-1.41, .902), (-.4, .908), (.6, .908), (1.41, .902), (1.9, .875), (2.35, .79)], section=[(.14, -.055), (.24, -.020), (.38, -.006), (.56, .003), (.72, .002), (.84, -.008), (.92, -.026), (1.0, -.060), (1.1, -.14)],
        under=[(-2.5, .30), (-2.1, .22), (-1.8, .17), (1.8, .15), (2.1, .16), (2.35, .18)], front=[(.14, 2.10), (.20, 2.24), (.28, 2.305), (.40, 2.335), (.52, 2.345), (.64, 2.335), (.74, 2.305), (.81, 2.255), (.87, 2.17), (.97, 1.95)], rear=[(.18, -2.26), (.28, -2.42), (.42, -2.485), (.52, -2.492), (.58, -2.470), (.75, -2.458), (.90, -2.450), (1.0, -2.430), (1.05, -2.39), (1.15, -2.30)],
        top=[(2.35, .800), (2.15, .862), (1.9, .898), (1.5, .934), (1.1, .966), (.8, .990), (.4, .995), (-1.0, 1.000), (-1.6, 1.055), (-2.0, 1.062), (-2.35, 1.050), (-2.5, 1.035)], crease=[(2.0, .782), (1.2, .808), (0, .842), (-1.4, .890), (-2.4, .920)], creasez=(-2.40, 2.0), hood=[(2.35, .38), (1.9, .46), (1.0, .60)],
        cabin=dict(side=[(.85, .838), (.98, .808), (1.10, .768), (1.25, .700), (1.38, .628), (1.5, .55)], plan=[(.85, -.06), (.1, 0), (-.8, 0), (-1.5, -.05), (-2.0, -.13)], screen=[(.90, 1.14), (.98, .955), (1.04, .825), (1.18, .505), (1.32, .145), (1.42, -.15)], cos=.44, bow=.18, roof=[(.35, 1.26), (0, 1.372), (-.35, 1.418), (-.7, 1.424), (-1.05, 1.396), (-1.4, 1.33)], crown=.042, rr=.072, ra=.045, rc=.05, blend=.016,
            back=[(.95, -2.10), (1.06, -1.925), (1.15, -1.735), (1.28, -1.43), (1.38, -1.14), (1.48, -.80)], bowb=.16, cosb=.42))
    dlo = [(.655, 1.004), (.32, 1.168), (-.06, 1.306), (-.32, 1.336), (-.68, 1.334), (-1.05, 1.290), (-1.38, 1.192), (-1.62, 1.092), (-1.56, 1.052)]; lamp = [(.50, .742), (.52, .665), (.80, .655), (1.02, .700), (1.34, .792), (1.30, .818), (.86, .782)]; gr = [(-.6, .715), (.440, .710), (.500, .660), (.36, .560), (-.6, .548)]; tl = [(.34, .945), (.36, 1.012), (.90, 1.026), (1.24, 1.015), (1.40, .972), (1.10, .890), (.62, .905)]
    F = lambda p: p[:, 2] > 1.7; B = lambda p: p[:, 2] < -1.9; S = lambda p: p[:, 0] > .45
    cut = [(0, side, poly(dlo, .025), -.012, CHROME, 0, S), (0, side, poly(dlo, .025), 0, GLASS, .004, S), (1, side, post([(-.285, .95), (-.355, 1.45)], .040), 0, GLOSS, 0, S), (1, side, post([(-1.20, .95), (-1.235, 1.45)], .020), 0, GLOSS, 0, S),
        (0, face, poly([(-.7, 1.000), (.720, 1.022), (.700, 1.058), (.565, 1.315), (.53, 1.335), (-.7, 1.364)], .03), 0, GLASS, .003, lambda p: p[:, 2] > 0), (0, above, poly([(-.7, -1.945), (.60, -1.870), (.655, -1.80), (.545, -1.165), (.50, -1.13), (-.7, -1.070)], .035), 0, GLASS, .003, lambda p: (p[:, 2] < -.9) & (p[:, 1] > .98)),
        (0, nose(2.25), poly(lamp, .012), 0, LENS, .004, F), (0, nose(2.25), line([(.53, .728), (.84, .768), (1.26, .805)], .0075), 0, DRL, 0, F),
        (1, face, poly(gr, .02), -.014, CHROME, 0, F), (0, face, poly(gr, .02), 0, MESH, .025, F), (0, face, poly([(-.6, .480), (.44, .480), (.62, .300), (.60, .235), (-.6, .232)], .03), 0, MESH, .030, F), (1, nose(2.25), poly([(.72, .47), (.90, .50), (.94, .30), (.79, .285)], .025), 0, GLOSS, .012, F), (1, nose(2.25), line([(.80, .345), (.89, .355)], .018), 0, LENS, 0, F),
        (0, tail(-2.35), poly(tl, .015), 0, TAIL, .003, B), (1, tail(-2.35), line([(.38, .982), (.95, .994), (1.28, .984)], .010), 0, STOP, 0, B), (1, tail(-2.35), line([(.66, .930), (.86, .922)], .011), 0, BACKUP, 0, B),
        (1, face, poly([(-.6, .600), (.285, .600), (.265, .765), (-.6, .765)], .02), 0, PAINT, .020, B), (1, side, line([(1.935, .56), (1.965, .64)], .010), 0, AMBER, 0, S), (1, solid, lambda x, y, z: rmax(rmax(y - .345, x - .68, .05), z + 2.0, .01), 0, PLASTIC, 0, B),
        (1, side, lambda z, y: y - .195, 0, PLASTIC, 0, lambda p: (p[:, 0] > .45) & (p[:, 2] < 2.02) & (p[:, 2] > -2.12)), (1, face, lambda x, y: y - .185, 0, PLASTIC, 0, F),
        (0, above, line(smooth([(.700, .88), (.765, 1.2), (.772, 1.65), (.735, 1.97), (.60, 2.15), (.35, 2.225), (-.1, 2.245)]), .0026), 0, GAP, .008, lambda p: (p[:, 2] > .80) & (p[:, 1] > .76)),
        (0, side, line(smooth([(.74, .255), (.77, .50), (.75, .76), (.64, .995)]), .0028), 0, GAP, .008, S), (0, side, line([(-.300, .255), (-.305, 1.03)], .0028), 0, GAP, .008, S), (0, side, line(smooth([(-.97, .255), (-.97, .44), (-1.04, .62), (-1.20, .79), (-1.275, 1.03)]), .0028), 0, GAP, .008, S), (0, side, line([(.74, .257), (-.97, .257)], .0028), 0, GAP, .008, S),
        (0, above, line(smooth([(.668, -1.84), (.705, -2.0), (.700, -2.20), (.690, -2.395)]), .0025), 0, GAP, .008, lambda p: (p[:, 2] < -1.7) & (p[:, 1] > .95)), (0, face, line([(.400, .575), (.395, .99)], .0025), 0, GAP, .008, B), (0, face, line([(-.1, .575), (.400, .575)], .0025), 0, GAP, .008, B)]
    def more(m, lod, sk):
        if lod < 3: mirror(m, lod, sk, .60, 1.052, .985); sign(m, lod, sk, -.45); bar(m, lod, sk, -.40)
        if lod > 1: return
        grille(m, sk, [(.578, .36), (.604, .39), (.630, .42), (.656, .45), (.682, .44)], lod, True, .018); grille(m, sk, [(y, .44 + (.48 - y) * .72 - .01) for y in np.arange(.265, .48, .048)], lod, False, .020); plate(m, .686, zb=sk_z(sk, 0, .686, -1) + .004); handles(m, sk, [(-.16, .902), (-1.10, .928)], lod); fin(m, sk, -1.02); wipers(m, sk, 1.004, lod); bowls(m, sk, [(.64, .708), (.75, .716)], lod)
        if lod == 0: cabin(m, sk, cut, dict(seat=.50, dash=.84, rows=((-.02, .40), (-.86, .42)), wheel=(.37, .88, .42), box=((0, .12, -2.6), (.98, 1.5, 2.42))))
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
def truck(amb=False):      # the cab of a van, and behind it a box on a frame; or the room of an ambulance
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
    X, Y0, Y1, Z0, Z1 = (1.13, .72, 2.78, -3.25, .34) if amb else (1.13, 1.06, 3.22, -3.35, .34)
    def more(m, lod, sk):
        if lod < 3: mirror(m, lod, sk, 1.86 + d, 1.42, 1.17)
        n = 2 if lod == 0 else 1; rbox(m, (-X, Y0, Z0), (X, Y1, Z1), .025, BOX, n); rbox(m, (-.42, .62, Z0 + .1), (-.30, Y0, 1.2), .01, UNDER, 1, .4); rbox(m, (.30, .62, Z0 + .1), (.42, Y0, 1.2), .01, UNDER, 1, .4)
        if lod > 1: return
        if amb: room(m, lod, sk, X, Y0, Y1, Z0, Z1); handles(m, sk, [(.98 + d, 1.085)], lod); wipers(m, sk, 1.30, lod); bowls(m, sk, [(.77, .93), (.87, .985)], lod); grille(m, sk, [(y, .49 + (y - .74) * .22) for y in np.arange(.775, .97, .052)], lod, False); return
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
    return dict(P=P, cut=keep, more=more, room=(X, Y0, Y1, Z0, Z1), wheels=(.870, R, .235, 'steel'), twin=True, solid=solid_, reach=((0, 0, Z0 - .2), (X + .24, Y1 + .24, 3.0)), box=((0, .2, .30), (1.06, 2.5, 2.95)), well=.66, head=(za, .870, R, 6.2, 2.26, Y1, 1.06, 1))
def room(m, lod, sk, X, Y0, Y1, Z0, Z1):      # what an ambulance has round its box: lamps that flash, doors, a step, black wheel arches
    n = 2 if lod == 0 else 1
    for x in (-X, X):
        e = np.sign(x)
        for z, w in ((Z0 + .25, .13), (Z1 - .28, .13), ((Z0 + Z1) / 2, .10)): rbox(m, (min(x, x + e * .035), Y1 - .25, z - w), (max(x, x + e * .035), Y1 - .11, z + w), .012, BAR, n)
        rbox(m, (min(x * .62, x * 1.012), Y0 - .10, Z0 + .02), (max(x * .62, x * 1.012), Y0 + .012, -2.50), .02, PLASTIC, 1); rbox(m, (min(x * .62, x * 1.012), Y0 - .10, -1.50), (max(x * .62, x * 1.012), Y0 + .012, Z1), .02, PLASTIC, 1)
        a = np.linspace(0, np.pi, 13); tube(m, [(x * 1.004, max(.385 + .50 * np.sin(t), Y0 - .05), -2.0 + .50 * np.cos(t)) for t in a], .030, 6, PLASTIC)
        rbox(m, (min(x, x + e * .010), 1.55, -1.05), (max(x, x + e * .010), 2.15, -.45), .02, GLASS, 1); rbox(m, (min(x, x + e * .02), 1.30, -.30), (max(x, x + e * .02), 1.36, -.14), .008, CHROME, 1)
        for y, mt in ((1.10, TAIL), (1.28, AMBER), (.96, BACKUP)): rbox(m, (min(x * .86, x * .97), y, Z0 - .03), (max(x * .86, x * .97), y + .12, Z0 + .01), .012, mt, n)
        rbox(m, (min(e * .10, e * .62), 1.72, Z0 - .010), (max(e * .10, e * .62), 2.28, Z0 + .01), .03, GLASS, 1); rbox(m, (min(e * .06, e * .10), 1.25, Z0 - .035), (max(e * .06, e * .10), 1.55, Z0), .008, CHROME, 1); rbox(m, (min(e * .55, e * 1.0), Y1 - .25, Z0 - .035), (max(e * .55, e * 1.0), Y1 - .11, Z0 + .01), .012, BAR, n)
    rbox(m, (-X * .92, Y0 - .16, Z0 - .20), (X * .92, Y0 - .11, Z0 + .05), .015, PLASTIC, 1); rbox(m, (-.62, Y1 - .36, Z1 - .01), (.62, Y1 - .16, Z1 + .05), .02, BAR, n); plate(m, .86, zb=Z0 - .006)
def bar(m, lod, sk, z):      # the lamps on the roof of the police (6)
    y = sk_y(sk, 0, z); T = (0, 0, 0, 6); rbox(m, (-.50, .012, -.12), (.50, .045, .12), .012, PLASTIC, 1, 1, T, at=(0, y, z)); rbox(m, (-.56, .040, -.135), (.56, .115, .135), .035, BAR, 2 if lod == 0 else 1, 1, T, shape=lambda p: np.c_[p[:, 0], y + p[:, 1], z + p[:, 2] - .25 * np.maximum(np.abs(p[:, 0]) - .25, 0) ** 2 * 4 * .3])
    if lod == 0: [rbox(m, (s * .45 - .03, -.03, -.05), (s * .45 + .03, .03, .05), .01, PLASTIC, 1, 1, T, at=(0, y, z)) for s in (-1, 1)]
def big(bed=False):      # the large square ones: seven seats, or a cab with an open bed behind it
    R = .405; za, zb = (1.84, -1.84) if bed else (1.535, -1.535); k = za - 1.535; fwd = lambda L: [(a + k, b) for a, b in L]; zf = lambda L: [(a, b + k) for a, b in L]; E = zb - 1.10
    P = dict(R=R, za=za, zb=zb, arch=.468, low=.26, flare=.026, scoop=.016, scoopy=.72, edge=.016, fold=.07, keel=(.535, -.012, .016), crown=.034, bulge=.026, cowl=1.0 + k, bow=.075, turn=.095, bowr=.035, turnr=.070, beak=0, rs=.040, rf=.040, rb=.032, rake=.2,
        plan=[(E - .1, .945), (-1.5, .985), (0, .990), (1.5 + k, .985), (2.1 + k, .965), (2.6 + k, .90)], section=[(.25, -.05), (.34, -.022), (.50, -.006), (.72, .003), (.95, .002), (1.08, -.006), (1.18, -.022), (1.27, -.055), (1.4, -.14)],
        under=[(E - .1, .52), (E + .3, .40), (E + .6, .30), (2.0 + k, .27), (2.3 + k, .28), (2.6 + k, .32)], front=[(.24, 2.36 + k), (.32, 2.47 + k), (.42, 2.53 + k), (.60, 2.55 + k), (.95, 2.55 + k), (1.08, 2.535 + k), (1.16, 2.50 + k), (1.22, 2.42 + k), (1.30, 2.25 + k)], rear=[(.3, E + .12), (.42, E - .01), (.55, E - .04), (.66, E - .03), (.72, E), (1.1, E + .005), (1.3, E + .02), (1.5, E + .06), (1.75, E + .13), (1.95, E + .20)],
        top=[(2.55 + k, 1.150), (2.35 + k, 1.195), (2.0 + k, 1.215), (1.5 + k, 1.235), (1.05 + k, 1.262), (.6, 1.285), (-1.0, 1.290), (E, 1.295)], crease=[(2.2 + k, 1.085), (1.2, 1.095), (0, 1.105), (-1.5, 1.120), (E, 1.130)], creasez=(E + .05, 2.25 + k), hood=fwd([(2.5, .52), (1.9, .58), (.9, .64)]),
        cabin=dict(side=[(1.05, .925), (1.24, .902), (1.40, .862), (1.60, .806), (1.78, .745), (1.95, .67)], plan=[(1.1 + k, -.05), (.4, 0), (-1.2, 0), (-2.2, -.02), (-2.7, -.05)], screen=zf([(1.1, 1.18), (1.24, 1.00), (1.32, .88), (1.50, .625), (1.72, .315), (1.88, .10)]), cos=.57, bow=.15, roof=[(.65 + k, 1.75), (.30 + k, 1.850), (-.1, 1.900), (-.8, 1.912), (-1.6, 1.900), (-2.4, 1.868), (-2.8, 1.83)], crown=.036, rr=.065, ra=.045, rc=.045, blend=.016, base=1.15))
    if bed: P['cabin'].update(back=[(1.2, -.84), (1.5, -.82), (1.75, -.77), (1.95, -.70)], bowb=.05, cosb=.95, roof=[(.65 + k, 1.75), (.30 + k, 1.850), (.05, 1.892), (-.3, 1.898), (-.9, 1.875)])
    a = k; dlo = [(.80 + a, 1.300), (.30 + a, 1.668), (.05 + a, 1.738)] + ([(-.35, 1.746), (-.58, 1.700), (-.68, 1.560), (-.66, 1.322)] if bed else [(-.90, 1.752), (-2.05, 1.728), (-2.28, 1.640), (-2.36, 1.345)]); bp = .18 if bed else -.20; rp = None if bed else -1.24
    lamp = [(.640, 1.095), (.640, .800), (.90, .790), (1.00, .84), (1.10, 1.02), (1.08, 1.100)]; gr = [(-.6, 1.110), (.615, 1.105), (.615, .800), (.55, .690), (-.6, .680)]; tl = [(.862, .80), (1.02, .79), (1.09, .82), (1.10, 1.235), (.90, 1.240), (.862, 1.21)]
    F = lambda p: p[:, 2] > 1.9 + k; B = lambda p: p[:, 2] < E + .45; O = lambda p: (p[:, 2] < E + .45) & (p[:, 0] > .80); K_ = lambda p: p[:, 2] < E + .05 + .9 * np.maximum(p[:, 1] - 1.3, 0) * .5; S = lambda p: p[:, 0] > .5; G = lambda q, **w: (0, side, line(smooth(q), .0028), 0, GAP, .008, S); rd = .72 if not bed else .05 
    cut = [(0, side, poly(dlo, .025), -.014, GLOSS, 0, S), (0, side, poly(dlo, .025), 0, GLASS, .004, S), (1, side, post([(bp, 1.2), (bp - .03, 1.85)], .050), 0, GLOSS, 0, S)] + ([] if bed else [(1, side, post([(rp, 1.2), (rp - .03, 1.85)], .050), 0, GLOSS, 0, S)]) + [
        (0, face, poly([(-.8, 1.292), (.790, 1.312), (.770, 1.35), (.665, 1.725), (.63, 1.748), (-.8, 1.782)], .035), 0, GLASS, .003, lambda p: (p[:, 2] > .2) & (p[:, 1] > 1.2)), (0, face, poly([(-.8, 1.352), (.72, 1.356), (.735, 1.39), (.655, 1.700), (.61, 1.730), (-.8, 1.752)], .035), 0, GLASS, .003, (lambda p: (p[:, 2] < -.5) & (p[:, 2] > -1.1) & (p[:, 1] > 1.31)) if bed else lambda p: p[:, 2] < E + .5),
        (1, nose(2.45 + k), poly(lamp, .02), -.022, GLOSS, 0, F), (0, nose(2.45 + k), poly(lamp, .02), 0, LENS, .006, F), (1, nose(2.45 + k), line([(.665, 1.06), (.668, .835), (.885, .822)], .0095), 0, DRL, 0, F), (1, nose(2.45 + k), line([(.66, .945), (1.02, .955)], .006), 0, GLOSS, .003, F),
        (1, face, poly(gr, .03), -.020, CHROME, 0, F), (0, face, poly(gr, .03), 0, MESH, .035, F), (1, face, poly([(-.6, .505), (.58, .505), (.62, .46), (.58, .405), (-.6, .40)], .02), 0, MESH, .03, F), (0, face, lambda x, y: np.maximum(y - .385, .30 - y), 0, PLASTIC, 0, F), (1, nose(2.45 + k), poly([(.74, .60), (.92, .60), (.93, .49), (.75, .485)], .02), 0, GLOSS, .012, F),
        (0, tail(E + .15), poly(tl, .02), 0, TAIL, .003, O), (1, tail(E + .15), line([(.92, .99), (.925, 1.19)], .024), 0, STOP, 0, O), (1, tail(E + .15), line([(.92, .86), (.92, .92)], .024), 0, BACKUP, 0, O), (1, side, line([(2.02 + k, .80), (2.10 + k, .80)], .012), 0, AMBER, 0, S),
        (1, solid, lambda x, y, z: rmax(y - .66, z - (E + .35), .01), 0, PLASTIC if not bed else CHROME, 0, B), (1, side, lambda z, y: np.minimum(np.minimum(np.hypot(z - za, y - R), np.hypot(z - zb, y - R)) - .505, y - .385), 0, PLASTIC, 0, lambda p: (p[:, 0] > .6) & (p[:, 2] < 2.2 + k) & (p[:, 2] > E + .25)),
        (0, above, line(smooth([(.80, .98 + k), (.865, 1.3 + k), (.875, 1.9 + k), (.84, 2.30 + k), (.74, 2.44 + k), (.3, 2.485 + k), (-.1, 2.49 + k)]), .0028), 0, GAP, .008, lambda p: (p[:, 2] > .9 + k) & (p[:, 1] > 1.10)), G([(.86 + k, .395), (.86 + k, .70), (.84 + k, 1.0), (.76 + k, 1.30)]), G([(bp, .395), (bp, 1.32)]), G([(.86 + k, .397), (-.70 if bed else -1.06, .397)])]
    cut += [G([(-.70, .395), (-.70, 1.32)]), (0, side, line([(-.795, .36), (-.795, 1.285)], .009), 0, GAP, .02, S), (0, face, line([(.825, .68), (.825, 1.26)], .003), 0, GAP, .008, K_), (0, face, line([(-.1, .675), (.825, .675)], .003), 0, GAP, .008, K_)] if bed else [G([(-1.06, .395), (-1.06, .62), (-1.14, .86), (-1.24, 1.05), (-1.25, 1.33)]), (0, face, line(smooth([(-.1, .69), (.76, .69), (.825, .76), (.825, 1.25), (.755, 1.72)]), .0028), 0, GAP, .008, K_)]
    skin = body(P)
    if bed:      # the bed is hollow
        def q(x, y, z): b = np.stack([np.abs(x) - .78, np.abs(z - (E + .15 - .86) / 2) - (-.86 - E - .15) / 2, .82 - y]); return np.minimum(b.max(0), 0) + np.linalg.norm(np.maximum(b, 0), axis=0)
        f0 = skin; skin = lambda x, y, z: rmax(f0(x, y, z), -q(x, y, z), .012); cut.append((0, solid, lambda x, y, z: q(x, y, z) - .010, 0, PLASTIC, 0, lambda p: p[:, 1] > .7))
    def more(m, lod, sk):
        if lod < 3: mirror(m, lod, sk, .72 + k, 1.375, 1.085)
        if lod < 3 and not bed: bar(m, lod, sk, .05)
        if lod > 1: return
        grille(m, sk, [(y, .575 if y > .78 else .52) for y in np.arange(.722, 1.09, .047)], lod, True, .026); grille(m, sk, [(.435, .57), (.470, .57)], lod, False, .016); plate(m, .535 if bed else .93, zb=sk_z(sk, .2, .535 if bed else .93, -1) + .004); handles(m, sk, [(bp + .17, 1.165), (-.50 if bed else -1.06, 1.175)], lod); fin(m, sk, -.35 if bed else -1.9); wipers(m, sk, 1.285, lod); bowls(m, sk, [(.79, .895), (.79, 1.025), (.90, .90)], lod)
        if not bed: rails(m, lod, .700, [(.10, 1.822), (.02, 1.895), (-.8, 1.945), (-1.6, 1.938), (-2.24, 1.905), (-2.32, 1.835)]); spoiler(m, sk, lod, 1.825, .64)
        mirrored(m, lambda m, s: tube(m, [(s * .98, .36, .80 + k), (s * 1.0, .35, 0), (s * .98, .36, -.60 if bed else -.98)], .035, 8 if lod == 0 else 5, PLASTIC, flat=.55))
        if lod == 0: cabin(m, sk, cut, dict(seat=.86, dash=.98 + k, rows=((.22 + k, .44),) if bed else ((.20, .44), (-.72, .42), (-1.55, .40)), wheel=(.42, 1.22, .60 + k), box=((0, .22, E - .2), (1.06, 2.05, 2.75 + k))))
    return dict(P=P, cut=cut, more=more, skin=skin, wheels=(.865, R, .275, 'multi'), box=((0, .22, E - .12), (1.06, 2.0, 2.62 + k)), well=.64, head=(za, .865, R, (2.55 + k) - E + .04, 2.06, 1.91, 1.27, 0))
def bus():      # a city bus: twelve metres, low floor, two doors on the right
    R = .480; za, zb = 3.30, -2.75; X0, H, ZF, ZB = 1.275, 3.06, 5.98, -5.98; P = dict(R=R, za=za, zb=zb, arch=.575, low=.27, crease=[(-5, -2), (5, -2)], creasez=(-5, 5))
    xs = cs([(.25, 1.235), (.45, 1.268), (1.0, 1.275), (1.9, 1.270), (2.6, 1.215), (2.9, 1.165), (3.1, 1.12)], .05); zs = cs([(.25, 5.86), (.5, 5.955), (.95, 5.985), (1.25, 5.965), (2.4, 5.80), (2.75, 5.73), (3.1, 5.62)], .06); zr = cs([(.25, -5.88), (.6, -5.97), (2.0, -5.97), (2.9, -5.88), (3.1, -5.84)], .06)
    def skin(x, y, z): x = np.abs(x); b = rmax(x - xs(y), (y - H + .05 * (x / 1.2) ** 2), .11); b = rmax(b, z - zs(y) + .10 * (x / 1.2) ** 2.4, .13); b = rmax(b, -z + zr(y) + .03 * (x / 1.2) ** 2.4, .09); return rmax(b, .27 + .10 * ss(4.2, 5.9, np.abs(z)) - y, .03)
    F = lambda p: p[:, 2] > 5.2; B = lambda p: p[:, 2] < -5.4; S = lambda p: p[:, 0] > .9; cut = []; band = (1.28, 2.47)
    cut.append((0, side, poly([(5.40, band[0] - .30), (5.30, 2.52), (-4.62, 2.52), (-4.62, band[0] - .05), (4.62, band[0] - .05), (4.72, band[0] - .30)], .05), 0, GLOSS, 0, S))
    edge_ = [5.22, 4.62, 2.30, 1.02, -.26, -1.56, -2.86, -3.72, -4.54]
    for i, (a, b) in enumerate(zip(edge_[:-1], edge_[1:])):
        if i == 1: continue
        cut.append((1 if i else 0, side, poly([(a - .03, band[0] + .02), (a - .03, band[1]), (b + .03, band[1]), (b + .03, band[0] + .02)], .06), 0, GLASS, .004, S))
    cut.append((1, side, poly([(4.56, band[0] + .02), (4.56, band[1]), (2.36, band[1]), (2.36, band[0] + .02)], .06), 0, GLASS, .004, S))
    cut += [(0, face, poly([(-.9, .98), (1.10, 1.02), (1.13, 1.12), (1.075, 2.86), (1.00, 2.93), (-.9, 2.95)], .06), 0, GLOSS, 0, F), (0, face, poly([(-.9, 1.05), (1.02, 1.09), (1.055, 1.16), (1.02, 2.42), (.96, 2.47), (-.9, 2.49)], .06), 0, GLASS, .004, F), (0, face, poly([(-.9, 2.58), (.86, 2.58), (.86, 2.84), (-.9, 2.84)], .02), 0, SIGN, .004, F),
        (0, face, poly([(.66, .92), (.66, .66), (1.00, .66), (1.10, .74), (1.10, .90)], .04), 0, LENS, .005, F), (1, face, line([(.69, .605), (1.06, .625)], .014), 0, DRL, 0, F), (1, face, line([(-.5, .47), (.72, .47)], .055), 0, MESH, .02, F), (0, face, lambda x, y: y - .37, 0, PLASTIC, 0, F), (0, side, lambda z, y: y - .37, 0, PLASTIC, 0, S),
        (0, face, poly([(-.9, 1.72), (.90, 1.72), (.90, 2.62), (-.9, 2.62)], .06), 0, GLOSS, .003, B), (0, face, poly([(.94, .92), (1.16, .92), (1.16, 1.62), (.94, 1.62)], .03), 0, GLOSS, 0, B), (0, face, line([(1.05, 1.36), (1.05, 1.52)], .055), 0, STOP, 0, B), (0, face, line([(1.05, 1.16), (1.05, 1.24)], .055), 0, TAIL, 0, B), (1, face, line([(1.05, 1.0), (1.05, 1.03)], .05), 0, AMBER, 0, B), (1, face, lambda x, y: y - .52, 0, PLASTIC, 0, B),
        (0, face, line([(-.2, .78), (.86, .78), (.86, 1.60), (-.2, 1.60)], .003), 0, GAP, .008, B)] + [(0, side, line([(z, .38), (z, 1.20)], .003), 0, GAP, .008, S) for z in (2.3, 1.02, -.26, -1.56, -3.72, -4.62)] + [(0, side, line([(4.6, .72), (-5.8, .72)], .003), 0, GAP, .006, S)]
    def more(m, lod, sk):
        rbox(m, (-.95, H - .05, -4.6), (.95, H + .19, -2.1), .07, PAINT, 2 if lod == 0 else 1); rbox(m, (-.80, H - .05, 1.2), (.80, H + .12, 3.0), .05, PAINT, 1)
        if lod < 3:      # two doors in the right side (-x), each of two leaves of glass
            for z in (4.97, .38):
                x = -sk_x(sk, 1.4, z) - .004; w = .62
                for s in (-1, 1): a, b = (z - w, z - .012) if s < 0 else (z + .012, z + w); rbox(m, (x, .36, a), (x + .02, 2.50, b), .008, GLOSS, 1); rbox(m, (x - .006, .46, a + .055), (x + .01, 2.42, b - .055), .006, GLASS, 1); lod == 0 and tube(m, [(x - .022, .95, (b if s < 0 else a) - s * -.03), (x - .022, 1.65, (b if s < 0 else a) - s * -.03)], .012, 6, TAXI)
            for s in (1, -1): rbox(m, (min(s * 1.30, s * 1.50), 2.02, 5.72), (max(s * 1.30, s * 1.50), 2.42, 5.80), .03, GLOSS, 1); tube(m, [(s * 1.15, 2.62, 5.66), (s * 1.40, 2.60, 5.84), (s * 1.40, 2.40, 5.77)], .018, 6, GLOSS)
        if lod > 1: return
        for z in (4.6, 2.3, -.26, -2.86, -4.6): mirrored(m, lambda m, s: rbox(m, (min(s * 1.265, s * 1.283), .80, z - .04), (max(s * 1.265, s * 1.283), .83, z + .04), .005, AMBER, 1))
        tube(m, [(x, 1.12 + .03, sk_z(sk, abs(x), 1.15, 1) + .02) for x in (-.05, -.02, 0)], .012, 5, PLASTIC)
        for s in (-1, 1): tube(m, [(s * .52 + t * .45, 1.18 + .9 * t * 0 + .03, sk_z(sk, abs(s * .52 + t * .45), 1.2, 1) + .02) for t in np.linspace(-1, 1, 7)], .008, 5, PLASTIC, flat=1.5)
        plate(m, .62, zb=sk_z(sk, .1, .62, -1) + .004); bowls(m, sk, [(.76, .79), (.93, .80)], lod); tube(m, [(-.95, .56, 6.02), (0, .56, 6.10), (.95, .56, 6.02)], .018, 6, PLASTIC); tube(m, [(-.95, .78, 6.02), (0, .78, 6.10), (.95, .78, 6.02)], .018, 6, PLASTIC)      # a rack for bikes, folded up
        if lod == 0:
            V = np.array([(-1.2, .36, -5.8), (1.2, .36, -5.8), (1.2, .36, 5.7), (-1.2, .36, 5.7)]); m.add(V, np.tile((0., 1, 0), (4, 1)), [(0, 2, 1), (0, 3, 2)], UNDER, .6); V = V + (0, 2.62, 0); m.add(V, np.tile((0., -1, 0), (4, 1)), [(0, 1, 2), (0, 2, 3)], INSIDE, .9)
            for z in np.arange(-4.9, 4.3, .82):
                for x in (-.98, -.52, .52, .98):
                    if x < 0 and (abs(z - .38) < 1.0): continue
                    rbox(m, (x - .21, .76, z - .22), (x + .21, .84, z + .22), .03, SEATB, 1, .8); rbox(m, (x - .21, .80, z - .27), (x + .21, 1.38, z - .20), .03, SEATB, 1, .8)
            for z in (-3.6, -1.9, 1.5, 3.4): [tube(m, [(x, .4, z), (x, 2.95, z)], .017, 6, TAXI) for x in (-.30, .30)]
            [tube(m, [(x, 2.25, -5.4), (x, 2.25, 4.4)], .016, 6, TAXI) for x in (-.55, .55)]; rbox(m, (.15, .36, 5.15), (1.15, 1.18, 5.55), .08, INSIDE, 2, .8); rbox(m, (.36, .80, 4.28), (.86, .92, 4.76), .05, SEAT, 2); rbox(m, (.36, .90, 4.20), (.86, 1.65, 4.32), .05, SEAT, 2)
            T = (0, 0, 0, 4); rbox(m, (.42, .92, 4.32), (.80, 1.46, 4.56), .09, CLOTH, 3, .9, T); rbox(m, (.535, 1.50, 4.33), (.69, 1.74, 4.52), .075, SKIN, 4, 1, T); rbox(m, (.527, 1.60, 4.31), (.698, 1.77, 4.50), .078, UNDER, 4, .7, T); a = np.linspace(0, 2 * np.pi, 21); tube(m, [(.61 + .23 * np.cos(t), 1.20 + .12 * np.sin(t), 4.98 - .19 * np.sin(t)) for t in a], .015, 6, INSIDE); [tube(m, [(.61 + s * .20, 1.38, 4.42), (.61 + s * .26, 1.18, 4.62), (.61 + s * .17, 1.25, 4.90)], .045, 7, CLOTH, tag=T) for s in (-1, 1)]
    return dict(P=P, cut=cut, more=more, skin=skin, wheels=(1.085, R, .29, 'steel'), box=((0, .24, -6.06), (1.34, 3.12, 6.06)), well=.80, head=(za, 1.085, R, 12.0, 2.55, 3.06, 1.2, 0))
GUMMY = PLASTIC
def seam(view, q, g, w=.0025): return (0, view, line(smooth(q) if len(q) > 2 else q, w), 0, GAP, .005, g)
def flap(z, y, r=.085): a = np.linspace(0, 2 * np.pi, 25); c = lambda t: np.sign(np.cos(t)) * abs(np.cos(t)) ** .5; s = lambda t: np.sign(np.sin(t)) * abs(np.sin(t)) ** .5; return (0, side, line([(z + r * c(t), y + r * s(t)) for t in a], .0022), 0, GAP, .005, lambda p: p[:, 0] > .45)      # the flap over the tank
def dots(y, X, z): return [(0, face, (lambda x0: lambda x, y_: np.abs(np.hypot(x - x0, y_ - y) - .011) - .0018)(x0), 0, GAP, .003, (lambda p: p[:, 2] > 1.5) if z > 0 else (lambda p: p[:, 2] < -1.5)) for x0 in X]      # the eyes that see how near it parks
FT = '/usr/share/fonts/opentype/inter/'; CAP = FT + 'InterDisplay-ExtraBold.otf'; SLANT = FT + 'Inter-ExtraBoldItalic.otf'; SER = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'
def strip(f, pts, v=255): return ('#', [f(*p) for p in pts], v)
SE = lambda p: p[:, 0] > .45
MARKS = dict(suv=[flap(-1.58, .86), seam(side, [(1.78, .60), (1.90, .66), (2.02, .80), (2.10, .90)], SE), seam(side, [(-1.80, .62), (-1.95, .68), (-2.05, .84), (-2.10, 1.00)], SE)] + dots(.44, (.30, .78), 1) + dots(.58, (.28, .76), -1),
    sedan=[flap(-1.62, .74), seam(side, [(1.82, .48), (1.95, .52), (2.08, .60), (2.14, .68)], SE), seam(side, [(-1.84, .50), (-2.00, .56), (-2.16, .72), (-2.22, .86)], SE)] + dots(.52, (.52, .80), 1) + dots(.50, (.30, .78), -1),
    van=[flap(1.02, .78, .09), seam(side, [(2.17, .74), (2.32, .78), (2.42, .84)], SE), seam(side, [(-2.45, .55), (-2.45, 2.30)], SE), seam(side, [(-.62, .74), (-2.44, .74)], SE), seam(above, [(.72, 1.2), (.72, -2.6)], lambda p: p[:, 1] > 2.3, .004), seam(above, [(.24, 1.0), (.24, -2.6)], lambda p: p[:, 1] > 2.3, .004)],
    truck=[seam(side, [(2.42, .74), (2.57, .78), (2.67, .84)], SE)], ambulance=[seam(side, [(2.42, .74), (2.57, .78), (2.67, .84)], SE)],
    big=[flap(-1.62, 1.02), seam(side, [(2.04, .66), (2.20, .70), (2.38, .78)], SE), seam(side, [(-2.02, .68), (-2.30, .70), (-2.62, .70)], SE)] + dots(.585, (.34, .84), 1), pickup=[flap(-1.10, 1.08), seam(side, [(2.35, .66), (2.50, .70), (2.68, .78)], SE), seam(side, [(-.80, 1.235), (-2.80, 1.240)], SE, .004)] + dots(.585, (.34, .84), 1), bus=[seam(side, [(5.6, 2.62), (-5.8, 2.62)], SE, .004), seam(side, [(5.6, .46), (-5.8, .46)], SE, .004)])
WORDS = dict(suv=lambda f, k: [('POLICE', *f(-.10, .625), .165 / k, SLANT, 3), strip(f, [(-2.2, .905), (2.0, .815), (2.0, .840), (-2.2, .945)])], sedan=lambda f, k: [('POLICE', *f(-.12, .505), .150 / k, SLANT, 3), strip(f, [(-2.3, .765), (2.0, .670), (2.0, .692), (-2.3, .800)])], big=lambda f, k: [('POLICE', *f(-.12, .72), .190 / k, SLANT, 3), strip(f, [(-2.5, 1.025), (2.3, .965), (2.3, .990), (-2.5, 1.065)])],
    van=lambda f, k: [('Harbor Flowers', *f(-1.48, 1.62), .175 / k, SER, 1), ('FRESH EVERY MORNING', *f(-1.48, 1.42), .060 / k, CAP, 2), strip(f, [(-2.40, 1.33), (-.62, 1.33), (-.62, 1.345), (-2.40, 1.345)])], pickup=lambda f, k: [('BAYLINE', *f(.20, .90), .100 / k, CAP, 3), ('ELECTRICAL CONTRACTORS', *f(.20, .80), .040 / k, CAP, 1)],
    truck=lambda f, k: [('NORTHSIDE', *f(-1.50, 2.12), .44 / k, SLANT, 4), ('MOVING  &  STORAGE', *f(-1.50, 1.72), .17 / k, CAP, 4), strip(f, [(-3.2, 1.50), (.2, 1.50), (.2, 1.54), (-3.2, 1.54)])], ambulance=lambda f, k: [('AMBULANCE', *f(-1.45, 2.27), .20 / k, CAP, 4), strip(f, [(-3.25, 1.06), (.34, 1.06), (.34, 1.24), (-3.25, 1.24)]), strip(f, [(.36, .98), (2.2, .98), (2.0, 1.06), (.36, 1.06)])],
    bus=lambda f, k: [('CITYWIDE', *f(-1.0, 2.68), .15 / k, CAP, 5), strip(f, [(-5.99, .78), (-3.2, .78), (-2.2, 1.18), (-5.99, 1.18)]), strip(f, [(-3.1, .80), (5.99, .80), (5.99, .92), (-2.8, .92)])])
WIDE = dict(van=5.6, truck=7., ambulance=7., big=5.6, pickup=6.2, bus=12.2)
def kind(n, f): return lambda: {**f(), 'marks': MARKS[n], 'words': WORDS[n], 'wide': WIDE.get(n, 5.2)}
KINDS = {n: kind(n, f) for n, f in dict(suv=suv, sedan=sedan, van=van, truck=truck, big=big, pickup=lambda: big(True), bus=bus, ambulance=lambda: truck(True)).items()}
