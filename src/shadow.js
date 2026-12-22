// One sweep over the city's height map gives, for every spot, the height below which it is in shadow.
export function sweep({ H, w, h, c }, sx, sy, sz) {
  const S = new Float32Array(H), L = Math.hypot(sx, sz), tan = sy / Math.max(L, 1e-3);
  if (Math.abs(sz) > Math.abs(sx)) {
    const dz = Math.sign(sz), k = sx / Math.abs(sz), drop = c * Math.hypot(1, k) * tan;
    for (let n = 1; n < h; n++) { const z = dz > 0 ? h - 1 - n : n, p = (z + dz) * w, o = z * w; for (let x = 0; x < w; x++) { const f = x + k, i = Math.floor(f); if (i < 0 || i >= w - 1) continue; const v = S[p + i] + (S[p + i + 1] - S[p + i]) * (f - i) - drop; if (v > S[o + x]) S[o + x] = v; } }
  } else {
    const dx = Math.sign(sx) || 1, k = sz / (Math.abs(sx) || 1e-6), drop = c * Math.hypot(1, k) * tan;
    for (let n = 1; n < w; n++) { const x = dx > 0 ? w - 1 - n : n, p = x + dx; for (let z = 0; z < h; z++) { const f = z + k, i = Math.floor(f); if (i < 0 || i >= h - 1) continue; const a = S[i * w + p], v = a + (S[(i + 1) * w + p] - a) * (f - i) - drop, o = z * w + x; if (v > S[o]) S[o] = v; } }
  }
  return S;
}
export function toHalf(S) { const b = new Int32Array(S.buffer, S.byteOffset, S.length), out = new Uint16Array(S.length); for (let i = 0; i < b.length; i++) out[i] = b[i] > 0x38800000 ? (b[i] >> 13) - 114688 : 0; return out; }
