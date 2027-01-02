#!/usr/bin/env python3
"""Lists visible faces of a scene that lie in the same place and look the same way: these flicker.

usage: find_overlaps.py scene.obj [--gap 0.004] [--cell 0.05] [--min-area 0.02] [--same-part]

The OBJ needs one object or group (o / g) for each part. --gap: how far apart two faces may lie and still
count, in the units of the file. --cell: how fine it looks. Faces inside another closed part are left out.
Needs numpy. Exit code 1 if anything was found."""
import argparse, collections, sys
import numpy as np

def load(path):
    v, tri, part, names, cur = [], [], [], ["(none)"], 0
    for line in open(path, errors="replace"):
        w = line.split()
        if not w: continue
        if w[0] == "v": v.append([float(x) for x in w[1:4]])
        elif w[0] in "og" and len(w[0]) == 1: names.append(" ".join(w[1:]) or f"part {len(names)}"); cur = len(names) - 1
        elif w[0] == "f":
            i = [int(x.split("/")[0]) for x in w[1:]]; i = [k - 1 if k > 0 else len(v) + k for k in i]
            for k in range(1, len(i) - 1): tri.append((i[0], i[k], i[k + 1])); part.append(cur)
    if not tri: sys.exit("no faces in " + path)
    return np.array(v, float)[np.array(tri)], np.array(part), names

def hidden(T, N, p, n):
    """Is p, a hair above its face, inside something? Follow a slanted line out: if it leaves through a back side first, yes."""
    d = n + np.array([.0131, .0173, .0117]); d /= np.linalg.norm(d); k = N @ d; ok = np.abs(k) > 1e-7
    with np.errstate(all="ignore"): t = np.einsum("ij,ij->i", T[:, 0] - p, N) / k
    ok &= t > 0; idx = np.nonzero(ok)[0]; q = p + d * t[idx, None]; A = T[idx]; inside = np.ones(len(idx), bool)
    for a in range(3): inside &= np.einsum("ij,ij->i", np.cross(A[:, (a + 1) % 3] - A[:, a], q - A[:, a]), N[idx]) > -1e-9
    idx = idx[inside]
    return bool(len(idx)) and k[idx[np.argmin(t[idx])]] > 0

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); ap.add_argument("obj"); ap.add_argument("--gap", type=float, default=.004); ap.add_argument("--cell", type=float, default=.05); ap.add_argument("--min-area", type=float, default=.02); ap.add_argument("--same-part", action="store_true", help="also faces within one part"); o = ap.parse_args()
    T, part, names = load(o.obj); N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); area = np.linalg.norm(N, axis=1); keep = area > 1e-12; T, part, N = T[keep], part[keep], N[keep] / area[keep, None]
    grid, found, where = collections.defaultdict(list), collections.Counter(), {}
    for i in np.argsort(part, kind="stable"):
        key = tuple(np.round(N[i] * 50).astype(int)); m = np.array(key, float); m /= np.linalg.norm(m); m = m if m @ N[i] > .99995 else N[i]
        u = np.cross(m, [1, 0, 0] if abs(m[1]) > .8 else [0, 1, 0]); u /= np.linalg.norm(u); w = np.cross(m, u); P = np.stack([T[i] @ u, T[i] @ w], 1); h = float(T[i, 0] @ m)
        lo, hi = np.ceil(P.min(0) / o.cell - .5).astype(int), np.ceil(P.max(0) / o.cell - .5).astype(int)
        if (hi <= lo).any(): continue
        X, Y = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1]), indexing="ij"); x, y = (X + .5) * o.cell - P[0, 0], (Y + .5) * o.cell - P[0, 1]; a, b = P[1] - P[0], P[2] - P[0]; D = a[0] * b[1] - a[1] * b[0]
        if abs(D) < 1e-14: continue
        s, t = (x * b[1] - y * b[0]) / D, (a[0] * y - a[1] * x) / D; inside = (s > 1e-4) & (t > 1e-4) & (s + t < 1 - 1e-4); level = int(np.floor(h / (o.gap * 2)))
        for cx, cy, S, V in zip(X[inside], Y[inside], s[inside], t[inside]):
            seen = set()
            for e in (-1, 0, 1):
                for j, hj in grid[key, cx, cy, level + e]:
                    if abs(hj - h) > o.gap or j in seen or (part[j] == part[i] and not o.same_part): continue
                    seen.add(j); pair = (part[j], part[i], key); p = T[i, 0] + S * (T[i, 1] - T[i, 0]) + V * (T[i, 2] - T[i, 0])
                    if (cx + cy) % 3 == 0 and not hidden(T, N, p + N[i] * (o.gap * 1.5), N[i]): found[pair] += 3; where[pair] = (p, h - hj)
            grid[key, cx, cy, level].append((i, h))
    rows = [(n * o.cell ** 2, k) for k, n in found.items() if n * o.cell ** 2 >= o.min_area]; rows.sort(key=lambda r: -r[0])
    for a, k in rows: p, g = where[k]; print(f"{a:8.2f} area  {names[k[0]]}  |  {names[k[1]]}   near ({p[0]:.2f}, {p[1]:.2f}, {p[2]:.2f}), {abs(g) * 1000:.1f} thousandths apart")
    print(f"{len(rows)} overlapping pairs among {len(T)} triangles, {len(set(part))} parts"); sys.exit(bool(rows))

if __name__ == "__main__": main()
