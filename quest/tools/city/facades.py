#!/usr/bin/env python3
"""Paints the fronts of the city's houses (src/town.cpp): fifteen kinds, each a street front, two storeys that repeat, and a crown.

usage: facades.py <model/city.bin> <src/facades.inc> [folder for previews] [first kind to paint: what stands in the two files before it is kept]
Kind 7 is a bare wall and has no pictures: in the files the kinds after it follow at once.
needs numpy, scipy, pillow and astc-encoder-py. Every picture is two bays wide and two storeys high, 6.4 by 7.2 m, and its left edge runs on into its right one.
Out come three pictures for each (colour + how much of it is glass; bumps, how open it is, how much of it is bare wall that takes the building's own colour and brick; whether the sun gets there: on the walls that look
east and south, by day and at sunset) and, for whoever stands close by, the same pieces as numbers, so that every ledge really stands out: facades.inc.
"""
import sys, struct
import numpy as np
from PIL import Image
from scipy import ndimage as nd
import astc_encoder as ac
from concurrent.futures import ThreadPoolExecutor
out, inc = sys.argv[1:3]; show = sys.argv[3] if len(sys.argv) > 3 else None; FROM = int(sys.argv[4]) if len(sys.argv) > 4 else 0; N = 1024; W, H, F = 6.4, 7.2, 3.6; Q = N * 2; rng = np.random.default_rng(1898)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055); lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def fbm(f, o=5, fy=None):
    r = np.zeros((N, N), np.float32); A = 1.; fy = fy or f
    for i in range(o):
        if max(f, fy) > N // 2: break
        g = np.pad(rng.random((fy, f), np.float32), 3, 'wrap'); y, x = np.mgrid[0:N, 0:N].astype(np.float32); r += A * nd.map_coordinates(g, [y / N * fy + 3, x / N * f + 3], order=1 if max(f, fy) > 200 else 3); A *= .5; f *= 2; fy *= 2
    return (r - r.min()) / (r.max() - r.min())
C = lambda *v: np.array(v, np.float32); PALEST, BRONZE, DARK, CREAM, GREEN, GRAN, ZINC, IRON = C(.44, .40, .33), C(.075, .050, .030), C(.026, .028, .030), C(.42, .39, .32), C(.022, .060, .042), C(.085, .080, .080), C(.30, .31, .32), C(.05, .052, .055)
class Tile:      # x to the right, y up, d: how far out from the glass. Whatever is put down later lies on top
    def __init__(s): s.c = np.zeros((Q, Q, 3), np.float32); s.c[:] = C(.030, .034, .038); s.g = np.ones((Q, Q), np.float32); s.w = np.zeros((Q, Q), np.float32); s.h = np.zeros((Q, Q), np.float32); s.geo = []
    def px(s, x0, x1, y0, y1): return slice(max(0, round((1 - y1 / H) * Q)), min(Q, round((1 - y0 / H) * Q))), slice(max(0, round(x0 / W * Q)), min(Q, round(x1 / W * Q)))
    def put(s, x0, x1, y0, y1, d, col=None, geo=True):      # col None: bare wall
        for o in (0, -W, W):
            a, b = max(0, x0 + o), min(W, x1 + o)
            if b - a < .004: continue
            q = s.px(a, b, y0, y1); s.h[q] = d; s.g[q] = 0
            if col is None: s.c[q] = .75; s.w[q] = 1
            else: s.c[q] = col; s.w[q] = 0
            if geo and d > .025: s.geo.append((a, b, max(0, y0), min(H, y1), d))
    def pane(s, x0, x1, y0, y1, col=C(.030, .034, .038), g=1., d=0): q = s.px(x0, x1, y0, y1); s.c[q] = col; s.g[q] = g; s.h[q] = d; s.w[q] = 0
    def sash(s, x0, x1, y0, y1, col, f=.055, d=.035, up=1, across=0):      # a frame with a rail across the middle (up) and bars (across)
        s.pane(x0, x1, y0, y1)
        for a, b, c, e in [(x0, x1, y0, y0 + f), (x0, x1, y1 - f, y1), (x0, x0 + f, y0, y1), (x1 - f, x1, y0, y1)]: s.put(a, b, c, e, d, col)
        for k in range(up): m = y0 + (y1 - y0) * (k + 1) / (up + 1); s.put(x0 + f, x1 - f, m - f * .5, m + f * .5, d, col, geo=False)
        for k in range(across): m = x0 + (x1 - x0) * (k + 1) / (across + 1); s.put(m - f * .45, m + f * .45, y0 + f, y1 - f, d, col, geo=False)
    def cornice(s, y0, y1, d, col, n=16, under=.22):      # steps that lean out, small blocks beneath
        hgt = y1 - y0; s.put(0, W, y0, y0 + hgt * .22, d * .22, col)
        for k in range(n): x = (k + .5) * W / n; s.put(x - W / n * .22, x + W / n * .22, y0 + hgt * .22, y0 + hgt * .52, d * .62, col)
        s.put(0, W, y0 + hgt * .52, y0 + hgt * .72, d * .78, col); s.put(0, W, y0 + hgt * .72, y0 + hgt * .90, d, col); s.put(0, W, y0 + hgt * .90, y1, d * .86, col)
    def brackets(s, y0, y1, d, col, n=9):      # a deep cornice on tall scrolled brackets, a frieze with sunk panels between them
        h = y1 - y0; s.put(0, W, y0, y0 + h * .07, d * .26, col); s.put(0, W, y0 + h * .07, y0 + h * .66, d * .12, col * .92)
        for k in range(n):
            x = (k + .5) * W / n; w = W / n * .17; g = W / n - w * 2
            s.put(x + w * 1.7, x + w * 1.7 + g - w * 1.4, y0 + h * .18, y0 + h * .54, d * .12 + .03, col * .80); s.put(x + w * 1.7 + .05, x + w * 1.7 + g - w * 1.4 - .05, y0 + h * .23, y0 + h * .49, d * .12 + .012, col * .62, geo=False)
            for a, b, q in ((.05, .20, .30), (.17, .36, .40), (.34, .52, .58), (.50, .68, .78)): s.put(x - w, x + w, y0 + h * a, y0 + h * b, d * q, col)
            s.put(x - w * .35, x + w * .35, y0 + h * .10, y0 + h * .62, d * .44, col * .8, geo=False)
        s.put(0, W, y0 + h * .66, y0 + h * .78, d * .84, col); s.put(0, W, y0 + h * .78, y0 + h * .93, d, col); s.put(0, W, y0 + h * .93, y1, d * .90, col)
    def head(s, x0, x1, y, rise, d, hood=0, col=None, out=.10, key=True):      # the wall beside a window's round head, which begins at y; over it a hood of stone that follows it
        r = (x1 - x0) / 2; m = (x0 + x1) / 2; R = (r * r + rise * rise) / (2 * rise); f = lambda a: y + rise - R + np.sqrt(max(0, R * R - a * a)); n = 48
        for k in range(n): a = x0 + (x1 - x0) * k / n; b = a + (x1 - x0) / n; s.put(a, b, f((a + b) / 2 - m), y + rise + .01, d, None, geo=False)
        for k in range(5): a = r * k / 5; b = r * (k + 1) / 5; lo = f((a + b) / 2); [s.geo.append((p, q, lo, y + rise + .01, d)) for p, q in ((m + a, m + b), (m - b, m - a))]
        if not hood: return
        e = .13; n = 60; R2 = R + hood
        for k in range(n):
            a = -r - e + (2 * r + 2 * e) * k / n; b = a + (2 * r + 2 * e) / n; c = (a + b) / 2; lo = f(np.clip(c, -r, r)) if abs(c) < r else y; hi = y + rise - R + np.sqrt(max(0, R2 * R2 - c * c)); s.put(m + a, m + b, lo, hi, d + out, col, geo=False); s.put(m + a, m + b, hi - hood * .32, hi, d + out * 1.45, col * 1.05, geo=False)
        for k in range(7):
            a = -r - e + (2 * r + 2 * e) * k / 7; b = a + (2 * r + 2 * e) / 7; c = (a + b) / 2; lo = f(np.clip(c, -r, r)) if abs(c) < r else y; hi = y + rise - R + np.sqrt(max(0, R2 * R2 - c * c)); s.geo.append((m + a, m + b, lo, hi, d + out))
        for q in (-1, 1): s.put(m + q * (r + e * .5) - .075, m + q * (r + e * .5) + .075, y - .24, y + .03, d + out * .9, col)      # the ears it rests on
        if key: s.put(m - .10, m + .10, y + rise - .06, y + rise + hood + .07, d + out * 1.8, col * 1.05); s.put(m - .05, m + .05, y + rise, y + rise + hood, d + out * 2.1, col, geo=False)
SIGN = {k: (.42, 5.98, 2.76, 3.32) for k in (0, 2, 6)}      # where a shop's name goes: from, to, low, high
def shop(t, D, pier, col, frame, sign=True):      # one shop a tile: a door in the middle, a window on either side
    t.pane(0, W, 0, 3.5, C(.050, .046, .040)); t.put(-.32, .32, 0, 3.5, D, pier); t.put(-.36, .36, 0, .45, D + .03, pier); a, b = .32, W - .32
    t.put(a, b, 2.72, 3.36, D * .8, col); t.put(a, b, 3.36, 3.5, D + .10, frame); t.put(a, b, 2.62, 2.72, D * .9, frame)
    for x0, x1 in ((a, 2.55), (3.85, b)): t.put(x0, x1, 0, .55, D * .5, col); t.put(x0 + .12, x1 - .12, .12, .43, D * .5 + .012, col * .8, geo=False); t.put(x0, x1, .55, .62, D * .62, frame); [t.put(x - .03, x + .03, .62, 2.62, .05, frame) for x in (x0 + .03, (x0 + x1) / 2, x1 - .03)]
    t.put(2.55, 2.63, 0, 2.62, D * .5, frame); t.put(3.77, 3.85, 0, 2.62, D * .5, frame); t.put(2.63, 3.77, 2.16, 2.24, .05, frame); t.sash(2.68, 3.72, .02, 2.14, frame, .10, .045, 0); t.put(2.78, 3.62, .12, .34, .045, frame, geo=False); t.put(3.50, 3.54, .95, 1.35, .09, C(.45, .33, .14))
def typ0(t, s0=0, s1=2):      # brick flats
    D = .12
    for x0, x1 in ((-.95, .95), (2.25, 4.15)): t.put(x0, x1, s0 * F, s1 * F, D)
    for b in (0, 1):
        x0, x1 = b * 3.2 + .95, b * 3.2 + 2.25
        for s in range(s0, s1): y = s * F; t.put(x0, x1, y, y + .85, D); t.put(x0, x1, y + 2.85, y + F, D); t.sash(x0, x1, y + .85, y + 2.85, CREAM * .8); t.put(x0 - .10, x1 + .10, y + .74, y + .86, D + .06, PALEST); t.put(x0 - .12, x1 + .12, y + 2.83, y + 3.06, D + .015, PALEST)
def ac_(t, x, y): t.put(x - .33, x + .33, y, y + .42, .34, C(.30, .295, .275)); [t.put(x - .29, x + .29, y + .05 + k * .055, y + .075 + k * .055, .335, C(.10, .10, .095), geo=False) for k in range(6)]
def style(i, part):
    t = Tile(); base, crown = part == 1, part == 2
    if i == 0:
        typ0(t, 1 if base else 0); (not base) and ac_(t, 1.6, .90)
        if base: shop(t, .16, PALEST * .8, GREEN, GREEN * .7); t.put(0, W, 3.5, 3.78, .24, PALEST); SIGN[i] = (.42, 5.98, 2.76, 3.32)
        if crown: t.put(0, W, 6.50, H, .12); t.brackets(6.42, H, .62, C(.17, .125, .085), 10)
    if i == 1:
        D = .22
        def body(s0, s1):
            for b in (0, 1):
                x = b * 3.2
                for s in range(s0, s1):
                    y = s * F; t.put(x + .3, x + 2.9, y, y + .95, .07, BRONZE * 1.2); [t.put(x + .42 + k * .62, x + .92 + k * .62, y + .14, y + .80, .085, BRONZE * .8, geo=False) for k in range(4)]; t.put(x + .3, x + 2.9, y + .90, y + .98, .12, BRONZE); t.put(x + .3, x + 2.9, y + 3.28, y + F, .10)
                    for q in (0, 1): t.sash(x + .36 + q * 1.35, x + 1.49 + q * 1.35, y + .98, y + 3.28, BRONZE, .05)
                    t.put(x + 1.49, x + 1.71, y, y + F, .15)
        body(1 if base else 0, 2)
        for x in (0, 3.2): t.put(x - .32, x + .32, 0, H, D); t.put(x - .12, x + .12, 0 if not base else 3.9, H, D + .06)
        if base:
            t.pane(.32, W - .32, 0, 3.5, C(.05, .046, .04)); t.put(-.42, .42, 0, 3.6, D + .10); t.put(2.78, 3.62, 0, 3.6, D + .10); t.put(-.46, .46, 0, .7, D + .13, GRAN); t.put(2.74, 3.66, 0, .7, D + .13, GRAN); t.put(0, W, 3.42, 3.86, D + .20); t.put(0, W, 3.80, 3.95, D + .28)
            for x in (.42, 3.62): t.sash(x, x + 2.36, .02, 3.40, BRONZE * 1.5, .09, .07, 0, 3); t.put(x, x + 2.36, 2.45, 2.62, .09, BRONZE * 1.5)
        if crown: t.put(0, W, 6.15, H, D); [t.put((k + .5) * .4 - .09, (k + .5) * .4 + .09, 6.30, 6.95, D + .06) for k in range(16)]; t.put(0, W, 6.05, 6.22, D + .16); t.put(0, W, 6.95, H, D + .20)
    if i == 2:
        D = .09
        for s in range(1 if base else 0, 2):
            y = s * F; t.put(0, W, y, y + 1.05, D); t.put(0, W, y + 2.75, y + F, D)
            for b in (0, 1):
                x = b * 3.2; t.put(x - .42, x + .42, y, y + F, D); t.sash(x + .42, x + 2.78, y + 1.05, y + 2.75, ZINC * 1.1, .05, .03, 0, 2); t.put(x + .36, x + 2.84, y + .97, y + 1.06, D + .05, PALEST); t.put(x + 1.2, x + 2.0, y + .36, y + .80, D + .012, C(.13, .13, .125)); [t.put(x + 1.24, x + 1.96, y + .40 + k * .062, y + .432 + k * .062, D + .02, C(.34, .335, .32), geo=False) for k in range(6)]
        t.put(-.42, 0, 0, H, D)
        if base: shop(t, .14, GRAN, C(.16, .025, .022), ZINC); t.put(0, W, 3.5, 3.72, .30, ZINC * .9); SIGN[i] = (.42, 5.98, 2.76, 3.32)
        if crown: t.put(0, W, 6.45, H, D); t.put(0, W, 7.02, H, D + .07, PALEST)
    if i == 3:
        al = C(.25, .27, .29); sp = C(.030, .075, .105)
        for s in range(2):
            y = s * F; t.pane(0, W, y, y + F, C(.024, .036, .046)); t.pane(0, W, y, y + .95, sp, .72); t.put(0, W, y + .93, y + .99, .045, al); t.put(0, W, y + 3.54, y + F, .045, al); t.put(0, W, y, y + .03, .045, al, geo=False)
        for k in range(4): t.put(k * 1.6 - .035, k * 1.6 + .035, 0, H, .09, al)
        if base:
            t.pane(0, W, 0, 3.6, C(.040, .044, .046)); t.put(-.28, .28, 0, 3.75, .16, C(.22, .23, .24)); t.put(2.92, 3.48, 0, 3.75, .16, C(.22, .23, .24)); t.put(0, W, 3.35, 3.80, .55, al * .8); t.put(0, W, 3.40, 3.72, .57, al * 1.1); t.put(0, W, 0, .16, .06, GRAN)
            for x in (.28, 3.48): [t.put(x + k * .66 - .025, x + k * .66 + .025, .16, 3.35, .05, al * .7) for k in (1, 2, 3)]; t.put(x, x + 2.64, 2.40, 2.48, .05, al * .7)
        if crown: t.put(0, W, 5.6, H, .06, al * .55); [t.put(0, W, 5.66 + k * .115, 5.73 + k * .115, .085, al, geo=False) for k in range(12)]; [t.put(k * 1.6 - .035, k * 1.6 + .035, 5.6, H, .12, al) for k in range(4)]; t.put(0, W, 7.02, H, .16, al)
    if i == 4:
        br = C(.060, .042, .028); t.pane(0, W, 0, H, C(.022, .019, .016))
        for s in range(2): y = s * F; t.put(0, W, y, y + 1.0, .05, br * .8); t.put(0, W, y + .96, y + 1.04, .07, br * 1.3, geo=False); t.put(0, W, y + 3.50, y + F, .05, br * .9)
        for k in range(6): x = k * W / 6; t.put(x - .035, x + .035, 0, H, .10, br); t.put(x - .075, x + .075, 0, H, .20, br * 1.2)
        if base: t.pane(0, W, 0, 5.4, C(.044, .038, .030)); [t.put(x - .45, x + .45, 0, 5.5, .22, br * 1.1) for x in (0, 3.2)]; t.put(0, W, 5.2, 5.7, .26, br); t.put(0, W, 0, .12, .06, GRAN); [t.put(x - .03, x + .03, .12, 5.2, .06, br) for x in (1.13, 1.6, 2.07, 4.33, 4.8, 5.27)]; t.put(.45, W - .45, 2.5, 2.6, .06, br)
        if crown: t.put(0, W, 4.6, H, .06, br * .7); [t.put(0, W, 4.7 + k * .16, 4.78 + k * .16, .09, br * 1.1, geo=False) for k in range(14)]; [t.put(k * W / 6 - .075, k * W / 6 + .075, 4.6, H, .20, br * 1.2) for k in range(6)]; t.put(0, W, 6.98, H, .24, br * 1.2)
    if i == 5:
        D = .34
        for s in range(1 if base else 0, 2):
            y = s * F; t.sash(.4, 2.8, y + .75, y + 3.15, DARK, .06, .04, 0, 1); t.sash(3.6, 6.0, y + .75, y + 3.15, DARK, .06, .04, 0, 1)
            for a, b in ((0, .75), (3.15, F)): t.put(0, W, y + a, y + b, D * .86)
            t.put(0, W, y + .66, y + .80, D * .95)
        for x in (0, 3.2): t.put(x - .4, x + .4, 0, H, D); t.put(x - .015, x + .015, 0, H, D - .02, C(.12, .115, .105), geo=False)
        if base:
            t.pane(0, W, 0, 3.6, C(.044, .040, .036)); t.put(-.5, .5, 0, 3.6, D + .08); t.put(2.7, 3.7, 0, 3.6, D + .08); t.put(0, W, 3.1, 3.85, D + .10)
            for x in (.5, 3.7): t.sash(x, x + 2.2, .02, 3.1, DARK, .08, .05, 0, 2); t.put(x, x + 2.2, 2.3, 2.4, .05, DARK)
        if crown: t.put(0, W, 6.5, H, D); t.put(0, W, 6.42, 6.5, D - .06, C(.10, .095, .088)); t.put(0, W, 6.98, H, D + .06)
    if i == 6:
        D = .16
        for s in range(1 if base else 0, 2):
            y = s * F
            for b in (0, 1):
                x = b * 3.2; t.sash(x + .30, x + 2.90, y + .55, y + 3.05, DARK * 1.4, .06, .035, 1, 2); t.put(x + .30, x + 2.90, y, y + .55, .10); t.put(x + .45, x + 2.75, y + .10, y + .45, .115, None, geo=False); t.put(x + .30, x + 2.90, y + 3.05, y + F, .10)
                t.head(x + .30, x + 2.90, y + 2.62, .44, .10)
        for x in (0, 3.2): lo = 3.5 if base and x else 0; t.put(x - .30, x + .30, lo, H, D * .7); t.put(x - .15, x + .15, lo, H, D + .05); t.put(x - .08, x + .08, lo, H, D + .08); [(t.put(x - .24, x + .24, s * F + .55, s * F + .78, D + .10), t.put(x - .24, x + .24, s * F + 2.62, s * F + 2.82, D + .10)) for s in range(1 if base and x else 0, 2)]
        for s in range(1 if base else 0, 2): t.put(0, W, s * F + 3.18, s * F + 3.34, D + .12); t.put(0, W, s * F + 3.34, s * F + 3.44, D + .22)
        if base: shop(t, .20, C(.20, .19, .165), C(.045, .06, .085), C(.10, .11, .125)); t.put(0, W, 3.5, 3.80, .42, C(.20, .19, .165)); SIGN[i] = (.42, 5.98, 2.76, 3.32)
        if crown: t.put(0, W, 6.45, H, D, None); t.brackets(6.20, H, .78, C(.26, .245, .21), 8)
    red, lime, gold = C(.62, .30, .22) , C(.50, .47, .40), C(.245, .185, .098)
    if i == 8:      # a brick tower between piers of white stone that run from the street to the sky
        D = .30
        for s in range(1 if base else 0, 2):
            y = s * F; t.put(0, W, y, y + .80, .10); t.put(0, W, y + 2.95, y + F, .10)
            for b in (0, 1):
                x = b * 3.2; t.put(x + 1.42, x + 1.78, y, y + F, .16)
                for q in (.50, 1.78): t.sash(x + q, x + q + .92, y + .80, y + 2.95, CREAM * .7, .05, .03); t.put(x + q - .02, x + q + .94, y + .70, y + .82, .15, lime)
                t.put(x + 1.20, x + 2.0, y + .18, y + .56, .125, lime, geo=False)
        for x in (0, 3.2): t.put(x - .50, x + .50, 0, H, .17); t.put(x - .30, x + .30, 0 if not base or not x else 3.9, H, D, lime); t.put(x - .14, x + .14, 0 if not base or not x else 3.9, H, D + .07, lime * 1.05)
        if base: shop(t, .30, lime * .9, C(.030, .036, .042), GRAN); t.put(0, W, 3.5, 3.95, D + .14, lime); SIGN[i] = (.42, 5.98, 2.76, 3.32)
        if crown: t.put(0, W, 6.2, H, D, lime); [t.put(x - .55, x + .55, 5.7, H, D + .14, lime) for x in (0, 3.2)]; [t.put((k + .5) * .8 - .22, (k + .5) * .8 + .22, 6.32, 6.80, D + .05, lime * .8) for k in range(8)]; t.put(0, W, 6.92, H, D + .24, lime)
    if i == 9:      # new flats: slabs of white concrete, balconies with glass before them, windows from floor to ceiling
        wh = C(.56, .56, .54); al = C(.085, .09, .095)
        for s in range(2):
            y = s * F
            if base and not s: continue
            t.pane(0, W, y, y + F, C(.030, .036, .040)); [t.put(x - .03, x + .03, y + .20, y + 3.3, .05, al) for x in (.95, 1.9, 2.85, 4.4, 5.5)]; t.put(0, W, y + .20, y + .30, .05, al); t.put(3.05, 3.65, y, y + F, .16, None); t.put(6.1, W, y, y + F, .16, None); t.put(0, .12, y, y + F, .16, None)
            t.put(0, W, y, y + .24, .62, wh); t.put(0, W, y + 3.42, y + F, .20, wh); t.put(.02, 3.0, y + .24, y + 1.28, .56, C(.17, .25, .27)); t.put(.02, 3.0, y + 1.28, y + 1.34, .60, al * 1.6); [t.put(x - .02, x + .02, y + .24, y + 1.30, .59, al * 1.6, geo=False) for x in (.06, 1.03, 2.0, 2.96)]; t.put(3.72, 6.0, y + .24, y + .92, .12, al * 1.4)
        if base: t.pane(0, W, 0, 3.6, C(.046, .044, .040)); [t.put(x - .24, x + .24, 0, 3.6, .30, wh * .9) for x in (0, 3.2)]; t.put(0, W, 3.18, 3.62, .62, wh); t.put(0, W, 0, .14, .08, GRAN); [t.put(x - .03, x + .03, .14, 3.18, .05, al) for x in (1.0, 1.8, 2.5, 4.0, 4.8, 5.6)]; t.put(0, W, 2.45, 2.53, .05, al)
        if crown: t.put(0, W, 6.72, H, .66, wh); t.put(0, W, 7.06, H, .70, wh * .9)
    if i == 10:      # offices of the sixties: a band of windows, a band of tiles
        al = C(.34, .345, .34)
        for s in range(1 if base else 0, 2):
            y = s * F; t.pane(0, W, y + 1.15, y + 3.05, C(.024, .032, .036)); t.put(0, W, y, y + 1.15, .16); t.put(0, W, y + 3.05, y + F, .16); t.put(0, W, y + 1.09, y + 1.19, .21, al); t.put(0, W, y + 3.01, y + 3.09, .19, al)
            for k in range(8): x = k * .8; t.put(x - .025, x + .025, y + 1.19, y + 3.01, .07, al * .8); t.put(x - .008, x + .008, y, y + 1.09, .150, C(.10, .10, .095), geo=False); t.put(x - .008, x + .008, y + 3.09, y + F, .150, C(.10, .10, .095), geo=False)
            for x in (.8, 4.0): t.put(x + .06, x + .74, y + 1.19, y + 1.60, .06, al * .6); [t.put(x + .10, x + .70, y + 1.24 + k * .06, y + 1.27 + k * .06, .065, al * .25, geo=False) for k in range(6)]
        for x in (0, 3.2): t.put(x - .16, x + .16, 0, H, .20)
        if base: shop(t, .22, C(.10, .10, .10), C(.36, .35, .33), al * .7); t.put(0, W, 3.42, 3.72, .72, al * .8); t.put(0, W, 3.46, 3.66, .74, al * 1.2); SIGN[i] = (.42, 5.98, 2.76, 3.32)
        if crown: t.put(0, W, 5.75, H, .20); [t.put(0, W, 5.95 + k * .22, 6.02 + k * .22, .23, al * .7, geo=False) for k in range(5)]; t.put(0, W, 7.04, H, .28, al)
    if i == 11:      # of the thirties: ribs, zigzags under the windows, gold at the top
        D = .26
        for s in range(1 if base else 0, 2):
            y = s * F
            for k in range(4):
                x = k * 1.6; t.sash(x + .30, x + 1.30, y + 1.15, y + 3.30, BRONZE * 1.4, .05, .03); t.put(x + .30, x + 1.30, y, y + 1.15, .07, BRONZE * 1.6); t.put(x + .30, x + 1.30, y + 3.30, y + F, .07, BRONZE * 1.6)
                for q in range(3):      # a zigzag, small steps going up to the middle
                    for m in range(5): a = x + .32 + m * .098; z = y + .18 + q * .28 + m * .045; t.put(a, a + .10, z, z + .085, .10, gold, geo=False); t.put(2 * x + 1.6 - a - .10, 2 * x + 1.6 - a, z, z + .085, .10, gold, geo=False)
        for k in range(4): x = k * 1.6; big = k % 2 == 0; lo = 0 if not base or not k else 3.9; t.put(x - .30, x + .30, lo, H, .14); t.put(x - .20, x + .20, lo, H, D if big else .20); (big and t.put(x - .09, x + .09, lo, H, D + .08))
        if base:
            t.pane(.32, W - .32, 0, 3.5, C(.05, .046, .04)); t.put(-.42, .42, 0, 3.9, D + .10, GRAN * .6); t.put(2.78, 3.62, 0, 3.9, D + .10, GRAN * .6); t.put(0, W, 3.42, 3.90, D + .12, GRAN * .6); t.put(0, W, 3.60, 3.70, D + .15, gold); t.put(0, W, 3.88, 3.96, D + .20, gold)
            for x in (.42, 3.62): t.sash(x, x + 2.36, .02, 3.40, gold * .8, .07, .07, 0, 3); t.put(x, x + 2.36, 2.40, 2.52, .09, gold * .8); [t.put(x + .18 + k * .5, x + .32 + k * .5, 2.60, 3.30, .08, gold * .8, geo=False) for k in range(5)]
        if crown:
            t.put(0, W, 5.2, H, .20)
            for k in range(4):
                x = k * 1.6; [t.put(x - .62 + m * .12, x + .62 - m * .12, 5.3 + m * .30, H, .22 + m * .035, None if m % 2 else lime) for m in range(5)]; t.put(x - .07, x + .07, 5.3, H, .42, gold)
            t.put(0, W, 7.05, H, .40, gold * .8)
    if i == 12:      # big round arches over two storeys, rough stone below
        D = .34
        def arch(x0, x1, y0, top, d, col=None):      # what is left of the wall beside a round head: steps small enough to look round
            r = (x1 - x0) / 2; n = 84
            for k in range(n): a = k * r / n; h_ = r - np.sqrt(max(0, r * r - (r - a - r / n * .5) ** 2)); [t.put(p, q, top - h_, top, d, col, geo=False) for p, q in ((x0 + a, x0 + a + r / n), (x1 - a - r / n, x1 - a))]
            for k in range(14): a = k * r / 14; h_ = r - np.sqrt(max(0, r * r - (r - a - r / 14) ** 2)); [t.geo.append((p, q, top - h_, top, d)) for p, q in ((x0 + a, x0 + a + r / 14), (x1 - a - r / 14, x1 - a))]
        for b in (0, 1):
            x = b * 3.2
            if not base:
                t.sash(x + .55, x + 2.65, .55, 6.45, DARK * 1.3, .07, .04, 0, 2); t.put(x + .55, x + 2.65, 3.10, 4.05, .10, BRONZE * 1.3); t.put(x + .70, x + 2.50, 3.25, 3.90, .12, BRONZE, geo=False); t.put(x + .55, x + 2.65, 5.36, 5.44, .06, DARK * 1.3)
                t.put(x, x + 3.2, 6.45, H, D * .8); arch(x + .55, x + 2.65, 5.4, 6.45, D * .8); t.put(x, x + 3.2, 0, .55, D * .8); t.put(x + .45, x + 2.75, .44, .58, D + .05, lime * .9)
            else:
                t.sash(x + .55, x + 1.52, 4.3, 6.4, DARK * 1.3, .06, .04); t.sash(x + 1.68, x + 2.65, 4.3, 6.4, DARK * 1.3, .06, .04); t.put(x + 1.52, x + 1.68, 4.3, 6.4, .2); t.put(x, x + 3.2, 6.4, H, D * .8); t.put(x, x + 3.2, 3.6, 4.3, D * .8); t.put(x + .45, x + 2.75, 4.18, 4.32, D + .05, lime * .9)
        for x in (0, 3.2):
            t.put(x - .55, x + .55, 0, H, D * .8); t.put(x - .34, x + .34, 0, H, D); (not base) and t.put(x - .44, x + .44, 5.2, 5.42, D + .07, lime * .9)
        if base:
            t.pane(.55, W - .55, 0, 3.5, C(.05, .046, .04)); t.put(-.62, .62, 0, 3.6, D + .06); t.put(2.58, 3.82, 0, 3.6, D + .06); [t.put(a, b, k * .52 - .012, k * .52 + .016, D - .02, C(.16, .15, .135), geo=False) for k in range(1, 7) for a, b in ((-.62, .62), (2.58, 3.82))]; t.put(0, W, 3.42, 3.9, D + .10); t.put(0, W, 3.78, 3.92, D + .24, lime)
            for x in (.62, 3.82): t.sash(x, x + 1.96, .02, 3.42, DARK * 1.3, .08, .07, 0, 2); t.put(x, x + 1.96, 2.40, 2.52, .08, DARK * 1.3)
        if crown: t.put(0, W, 6.62, 6.74, D + .08, lime); t.cornice(6.74, H, .70, lime * .85, 14)
    if i == 13:      # of today: a frame of dark steel or brick, one great window in every field
        fr = C(.040, .038, .036)
        for s in range(1 if base else 0, 2):
            y = s * F
            for b in (0, 1): x = b * 3.2; t.sash(x + .34, x + 2.86, y + .42, y + 3.30, fr, .07, .035, 0, 0); t.put(x + 1.98, x + 2.05, y + .42, y + 3.30, .05, fr); t.put(x + .34, x + 1.98, y + .98, y + 1.05, .05, fr); t.put(x + 2.05, x + 2.86, y + .49, y + .90, .06, C(.20, .13, .075))
            t.put(0, W, y, y + .42, .30); t.put(0, W, y + 3.30, y + F, .30); t.put(0, W, y + 3.50, y + 3.56, .33, fr)
        for x in (0, 3.2): t.put(x - .34, x + .34, 0, H, .34); t.put(x - .02, x + .02, 0, H, .36, fr)
        if base: t.pane(0, W, 0, 3.6, C(.050, .046, .040)); [t.put(x - .40, x + .40, 0, 3.6, .38) for x in (0, 3.2)]; t.put(0, W, 3.10, 3.75, .40); t.put(0, W, 3.02, 3.12, .44, C(.30, .17, .07)); [t.put(x - .03, x + .03, 0, 3.02, .06, fr) for x in (1.2, 2.0, 4.4, 5.2)]; t.put(0, W, .0, .12, .08, fr); t.put(.4, 6.0, 2.42, 2.50, .06, fr)
        if crown: t.put(0, W, 6.6, H, .34); t.put(0, W, 7.04, H, .40, fr)
    if i == 14:      # a tenement: three narrow windows a bay with hoods over their round heads, a shop of painted wood below, a cornice on brackets
        D = .14; stone = C(.50, .465, .39)
        for s in range(1 if base else 0, 2):
            y = s * F; t.put(0, W, y, y + .80, D); t.put(0, W, y + 2.98, y + F, D)
            for k in range(4): x = k * W / 3; t.put(x - .55, x + .55, y, y + F, D)
            for k in range(3):
                m = (k + .5) * W / 3; x0, x1 = m - .52, m + .52; t.sash(x0, x1, y + .80, y + 2.98, CREAM * .85, .065, .035); t.head(x0, x1, y + 2.74, .24, D, .21, stone); t.put(x0 - .12, x1 + .12, y + .66, y + .80, D + .11, stone); [t.put(q - .07, q + .07, y + .54, y + .67, D + .07, stone * .9) for q in (x0 + .02, x1 - .02)]
        if base:
            wood = C(.030, .075, .058); shop(t, .22, wood, wood * .9, wood * 1.5); [t.put(x - .22, x + .22, .55, 2.45, .25, wood * 1.25) for x in (0,)]; [t.put(x - .30, x + .30, 2.95, 3.30, .27, wood * 1.4) for x in (0,)]
            t.put(0, W, 3.40, 3.52, .34, stone); t.put(0, W, 3.52, 3.66, .46, stone); t.put(0, W, 3.66, 3.72, .40, stone); [t.put((k + .5) * .32 - .07, (k + .5) * .32 + .07, 3.42, 3.52, .40, stone * .9) for k in range(20)]; SIGN[i] = (.42, 5.98, 2.76, 3.32)
        if crown: t.put(0, W, 6.86, H, D); t.brackets(6.28, H, .74, stone, 9)
    if i == 15:      # a tower of flats from before the war: rows of small sash windows in brick, two storeys of stone at its foot, a stone crown
        D = .13; stone = C(.47, .43, .345); pale = stone * 1.08
        for s in range(0, 2):
            y = s * F
            for k in range(4):
                x0 = k * 1.6 + .36; x1 = x0 + .88; wide = None if not base else stone; t.put(k * 1.6 - .36, k * 1.6 + .36, y, y + F, D, wide); t.put(k * 1.6, k * 1.6 + 1.6, y, y + .88, D, wide); t.put(k * 1.6, k * 1.6 + 1.6, y + 2.80, y + F, D, wide)
                if not base or s: t.sash(x0, x1, y + .88, y + 2.80, CREAM * .55 if k % 2 else CREAM * .5, .055, .03); [t.put(x0 + .44 - .012, x0 + .44 + .012, a, b, .036, CREAM * .5, geo=False) for a, b in ((y + 1.88, y + 2.76),)]; t.put(x0 - .07, x1 + .07, y + .78, y + .89, D + .07, pale)
                if not base: t.put(x0 - .04, x1 + .04, y + 2.80, y + 3.02, D + .012, None, geo=False); t.put(x0 + .40, x0 + .48, y + 2.80, y + 3.08, D + .03, pale); (s == 1 and k == 2) and ac_(t, x0 + .44, y + .93); [t.put(a - .025, a + .025, y + 3.26, y + 3.34, D - .02, None, geo=False) for a in np.arange(k * 1.6 + .1, k * 1.6 + 1.6, .2)]
        if base:
            [t.put(x - .36, x + .36, y - .012, y + .012, D - .03, stone * .45, geo=False) for y in np.arange(4.05, H - .4, .55) for x in (0, 1.6, 3.2, 4.8)]; t.pane(.55, W - .55, 0, 3.3, C(.05, .046, .04)); t.put(-.62, .62, 0, 3.4, D + .10, stone); t.put(2.70, 3.70, 0, 3.4, D + .10, stone); t.put(-.66, .66, 0, .6, D + .14, GRAN * 1.6); t.put(2.66, 3.74, 0, .6, D + .14, GRAN * 1.6); t.put(0, W, 3.3, 3.62, D + .13, stone); t.put(0, W, 3.62, 3.76, D + .24, pale); t.put(0, W, 6.86, 7.02, D + .12, stone); t.put(0, W, 7.02, H, D + .22, pale)
            for x in (.62, 3.70): t.sash(x, x + 2.08, .02, 3.30, BRONZE * 1.6, .09, .07, 0, 2); t.put(x, x + 2.08, 2.35, 2.48, .09, BRONZE * 1.6)
        if crown:
            t.put(0, W, 6.62, H, D); t.put(0, W, 3.36, 3.54, D + .10, pale); t.put(0, W, 6.48, 6.62, D + .10, pale); t.put(0, W, 6.62, 6.98, D + .05, stone); [t.put((k + .5) * .4 - .10, (k + .5) * .4 + .10, 6.72, 7.0, D + .16, stone) for k in range(16)]; t.put(0, W, 6.98, H, D + .30, pale); [t.put(x - .14, x + .14, 3.54, 6.48, D + .07, stone) for x in (0, 3.2)]
    return t
NAMES = ['brick', 'stone', 'white', 'glass', 'bronze', 'concrete', 'iron', 'plain', 'piers', 'balconies', 'ribbons', 'deco', 'arches', 'frame', 'tenement', 'prewar']; DEEP = [.12, .22, .09, .09, .20, .34, .16, 0., .30, .20, .20, .26, .34, .34, .14, .13]; KIND = [i for i in range(16) if i != 7]; pics, table = [], []
half = lambda a: (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
def sun(h, up, side, wrap):      # which spots the sun reaches: walk towards it and see whether anything stands further out than the ray is by then
    k = np.sqrt((1 - up * up) / 5); s = np.array([2 * k, up, k]); n, r = (np.array([1, 0, 0]), np.array([0, 0, -1])) if side == 0 else (np.array([0, 0, 1]), np.array([1, 0, 0])); a, b, c = s @ r, s[1], s @ n; top = h.max(); lit = np.zeros_like(h)
    for j in range(3):
        aa = a + (j - 1) * .02; dark = np.zeros(h.shape, bool)
        for q in range(1, 49):
            t = top * q / 48; dx = int(round(aa / c * t / W * N)); dy = int(round(b / c * t / H * N)); g = np.roll(h, (dy, -dx), (0, 1)); 
            if not wrap: g[:min(dy, N)] = 0
            dark |= g > h + t + .004
        lit += ~dark
    return nd.gaussian_filter(lit / 3, .7, mode='wrap')
def paint(i, part):
    t = style(i, part); h = half(t.h); c = np.stack([half(t.c[..., k]) for k in range(3)], -1); g = half(t.g); w = half(t.w); table.append((i, part, t.geo)); wrap = part == 0; m = 'wrap'
    ao = np.clip(1 - 2.2 * np.clip(nd.gaussian_filter(h, 10, mode=m) - h, 0, 1) - 1.0 * np.clip(nd.gaussian_filter(h, 34, mode=m) - h, 0, 1), .22, 1)
    n1, n2, n3 = fbm(5, 6), fbm(40, 4), fbm(150, 3, fy=3); below = np.clip(h - np.roll(h, 6, 0), -1, 0) * -1; run = below.copy(); acc = np.zeros(N, np.float32)      # rain runs down from every ledge and leaves its dirt
    for y in list(range(N)) * 2: acc = np.maximum(acc * .988, below[y]); run[y] = acc
    dirt = np.clip(run * 5, 0, 1) * st(.35, .8, n3) * .5 + .22 * st(.45, .9, n1); 
    if part == 1: yy = (1 - np.arange(N) / N)[:, None]; dirt = np.clip(dirt + .35 * st(.10, 0, yy) * (.4 + n2), 0, 1)
    solid = 1 - g; c = c * (1 + solid[..., None] * (.16 * (n2[..., None] - .5) - .42 * dirt[..., None])); edge = np.clip(h - nd.gaussian_filter(h, 2.0, mode=m), 0, .06) * 4 * solid; c = c * (1 + edge[..., None])
    if part == 1 or i in (3, 4, 9, 10, 13): c = c * (1 + g[..., None] * .5 * (n1[..., None] - .5))
    b = nd.gaussian_filter(n2, 1, mode=m); bx = (np.roll(b, 1, 1) - np.roll(b, -1, 1)) * 1.0 * solid; by = (np.roll(b, -1, 0) - np.roll(b, 1, 0)) * 1.0 * solid
    L = [sun(h, up, side, wrap) for up in (.50, .235) for side in (0, 1)]; return np.dstack([srgb(np.clip(c, 0, 1)), g]), np.dstack([bx * .5 + .5, by * .5 + .5, ao, w]), np.dstack(L)
jobs = [(i, p) for i in KIND if i >= FROM for p in range(3)]
with ThreadPoolExecutor(4) as pool: pics = list(pool.map(lambda j: paint(*j), jobs))
table.sort(key=lambda t: (t[0], t[1]))
if show:
    for n_, i in enumerate(sorted({j[0] for j in jobs})): Image.fromarray((np.vstack([np.hstack([pics[n_ * 3 + p][0][..., :3] * (.35 + .65 * pics[n_ * 3 + p][2][..., 1:2]) * pics[n_ * 3 + p][1][..., 2:3], np.repeat(pics[n_ * 3 + p][2][..., 1:2], 3, 2)]) for p in (2, 0, 1)]) * 255).clip(0, 255).astype(np.uint8)).resize((800, 1200)).save(f'{show}/{NAMES[i]}.png')
def mips(a, kind):
    a = a[::-1].astype(np.float32); r = [a]; x = a.copy(); x[..., :3] = lin(x[..., :3]) if kind == 0 else x[..., :3]
    while x.shape[0] > 4: x = half(x) if x.ndim == 2 else np.stack([half(x[..., k]) for k in range(4)], -1); y = x.copy(); y[..., :3] = srgb(y[..., :3]) if kind == 0 else y[..., :3]; r.append(y)
    return r
def squeeze(a, B): a = np.clip(a, 0, 1); n = a.shape[0]; ctx = ac.ASTCContext(ac.ASTCConfig(ac.ASTCProfile.LDR, B, B, 1, 60), 1); return ctx.compress(ac.ASTCImage(ac.ASTCType.U8, n, n, 1, (a * 255 + .5).astype(np.uint8).copy(order='C').tobytes()), ac.ASTCSwizzle.from_str('RGBA'))
old = open(out, 'rb').read() if FROM else b''; was = open(inc).read() if FROM else ''; keep = struct.unpack('<i', old[4:8])[0] if FROM else 0; at_ = 8; keep_ = 3 * len([i for i in KIND if i < FROM]); assert keep >= keep_ or not FROM
with open(out, 'wb') as f, ThreadPoolExecutor(4) as pool:
    f.write(b'TOWN' + struct.pack('<i', len(jobs) + keep_))
    for k, B in ((0, 6), (1, 8), (2, 8)):
        M = [mips(p[k], k) for p in pics]; M = [m[1:] for m in M] if k == 2 else M; f.write(struct.pack('<iii', M[0][0].shape[0], len(M[0]), B))
        if FROM: assert struct.unpack('<iii', old[at_:at_ + 12]) == (M[0][0].shape[0], len(M[0]), B); at_ += 12
        for l in range(len(M[0])):
            if FROM: z = ((M[0][l].shape[0] + B - 1) // B) ** 2 * 16; f.write(old[at_:at_ + z * keep_]); at_ += z * keep
            [f.write(z) for z in pool.map(lambda m: squeeze(m[l], B), M)]
    print(f.tell() / 1e6, 'MB')
with open(inc, 'w') as f:
    f.write('// Written by tools/city/facades.py: the pieces each front is made of, {from, to, low, high, how far out}, in metres\n'); n = 0; at = []
    def row(k):      # three rows a kind; the plain walls, kind 7, have none but still take their place in the list
        global n
        if len(at) == 21: at.extend([n] * 3)
        at.append(n); n += k
    f.write('static const float PIECE[][5] = {\n')
    if FROM:
        import re; L = was.split('static const float PIECE[][5] = {\n')[1].split('\n};')[0].split('\n')[:keep_]; [f.write(l + '\n') for l in L]; c = [l.count('{') for l in L]
        for k in c: row(k)
    for i, p, G in table:
        row(len(G)); f.write(' '.join('{' + ', '.join(f'{v:.3f}f' for v in g) + '},' for g in G) + '\n')
    f.write('};\nstatic const int PIECES[] = {' + ', '.join(map(str, at + [n])) + '};\nstatic const float DEEP[] = {' + ', '.join(f'{d}f' for d in DEEP) + '};\nstatic const float SIGNS[][4] = {' + ', '.join('{' + ', '.join(f'{v}f' for v in SIGN.get(i, (0., 0., 0., 0.))) + '}' for i in range(16)) + '};\n'); print(n, 'pieces', [b - a for a, b in zip(at, at[1:] + [n])])
