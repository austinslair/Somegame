#!/usr/bin/env python3
"""Packs what tools/rooms/rooms.cpp rendered for the headset: model/rooms.bin. First the thirteen rooms with their lamps on, then the same by day.

usage: pack.py <folder with room0n.f32 ..> <model/rooms.bin>      (needs numpy and astc-encoder-py)
The file: 'ROOM', then size, layers, mip levels, then every level with all its layers, as ASTC 6x6; the last channel is how deep into its room a dot lies.
"""
import sys, struct
import numpy as np
import astc_encoder as ac
from concurrent.futures import ThreadPoolExecutor
src, out = sys.argv[1:3]; K = 13; srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
def squeeze(a): n = a.shape[0]; ctx = ac.ASTCContext(ac.ASTCConfig(ac.ASTCProfile.LDR_SRGB, 6, 6, 1, 70), 1); return ctx.compress(ac.ASTCImage(ac.ASTCType.U8, n, n, 1, (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8).copy(order='C').tobytes()), ac.ASTCSwizzle.from_str('RGBA'))
def levels(l):
    a = np.fromfile(f'{src}/room{l % K}{"nd"[l // K]}.f32', np.float32); n = int((a.size / 4) ** .5); a = a.reshape(n, n, 4).copy(); c = a[..., :3]
    m = max(float(np.median(c.max(-1))), .01); c = c * ((.30 if l < K else .34) / m) * (m / .5) ** .22; c = np.where(c < .6, c, .6 + .4 * (1 - np.exp(-(c - .6) / .4))); a[..., :3] = c; r = []      # as bright as its fellows, more or less; lamps do not burn out
    while a.shape[0] >= 8: r.append(squeeze(np.dstack([srgb(a[..., :3]), a[..., 3]]))); a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
    return n, r
with ThreadPoolExecutor(4) as ex: L = list(ex.map(levels, range(K * 2)))
with open(out, 'wb') as f: f.write(b'ROOM' + struct.pack('<3i', L[0][0], K * 2, len(L[0][1]))); [f.write(L[l][1][m]) for m in range(len(L[0][1])) for l in range(K * 2)]
print(out, L[0][0], len(L[0][1]))
