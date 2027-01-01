# The gloves with fewer triangles: what lies nearly flat is joined, by no more than a tenth of a millimetre, and where the cloth changes, the web lines run or a finger bends it stays as it is. Only the list of triangles gets shorter; the corners are the same.
# usage: thin.py <model/gannet.bin>     needs numpy and meshoptimizer. Once is enough: a second run finds little more to join
import sys, struct, ctypes
import numpy as np, meshoptimizer as mo
b = open(sys.argv[1], 'rb').read(); H = list(struct.unpack_from('<6i', b)); at = 24 + H[5] * 64 + H[0] * 40 + H[1] * 2 + H[2] * 2; L = []
for h in range(2):
    V = np.frombuffer(b, np.uint8, H[3] * 52, at).reshape(-1, 52); P = np.ascontiguousarray(V[:, :12]).view('<f4').reshape(-1, 3).copy(); N = V[:, 12:15].copy().view('i1').astype('f4') / 127; U = V[:, 16:24].copy().view('<f4').reshape(-1, 2); F = V[:, 48:52].copy().view('<f2').reshape(-1, 2).astype('f4'); I = np.frombuffer(b, '<u2', H[4], at + H[3] * 52).astype(np.uint32); at += H[3] * 52 + H[4] * 2
    k = float(mo.simplify_scale(P)); span = np.maximum(np.abs(U).max(0), 1e-6); A = np.ascontiguousarray(np.c_[N, U / span * k * 4, F[:, 1:2]], dtype='f4'); W = np.array([.0012, .0012, .0012, .02, .02, .004], 'f4') / k; out = np.zeros_like(I)
    c = lambda a: a.ctypes.data_as(ctypes.c_void_p); mo.simplifier.lib.meshopt_simplifyWithAttributes.argtypes = None; n = mo.simplifier.lib.meshopt_simplifyWithAttributes(c(out), c(I), ctypes.c_size_t(len(I)), c(P), ctypes.c_size_t(len(P)), ctypes.c_size_t(12), c(A), ctypes.c_size_t(24), c(W), ctypes.c_size_t(6), None, ctypes.c_size_t(3000), ctypes.c_float(.00012 / k), ctypes.c_uint(0), None); L.append((V.tobytes(), out[:n])); print('glove', h, len(I) // 3, '->', n // 3)
n = max(len(i) for _, i in L); H[4] = n; o = struct.pack('<6i', *H) + b[24:24 + H[5] * 64 + H[0] * 40 + H[1] * 2 + H[2] * 2]
for v, i in L: o += v + np.r_[i, np.repeat(i[-1:], n - len(i))].astype('<u2').tobytes()      # both the same length: the rest is triangles of no size
open(sys.argv[1], 'wb').write(o)
