// The two pictures every cloud is cut from. `volume` is a small cube of billowing noise that repeats in every direction: red is the body of the clouds,
// green the fine cauliflower edge. `weather` is a map that says where clouds are, how tall, and where the high thin streaks run.
const hash = (x, y, z, s) => { let h = (x * 374761393 + y * 668265263 + z * 1274126177 + s * 1442695041) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }, md = (a, n) => ((a % n) + n) % n, sm = t => t * t * t * (t * (t * 6 - 15) + 10), mx = (a, b, t) => a + (b - a) * t;
function cells(n, s) { // repeating worley: the distance to the nearest of one point in every cell
  const P = new Float32Array(n * n * n * 3); for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { P[i++] = hash(x, y, z, s); P[i++] = hash(x, y, z, s + 1); P[i++] = hash(x, y, z, s + 2); }
  return (u, v, w) => { u *= n; v *= n; w *= n; const X = Math.floor(u), Y = Math.floor(v), Z = Math.floor(w); let d = 9; for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const o = (md(Z + k, n) * n * n + md(Y + j, n) * n + md(X + i, n)) * 3, a = X + i + P[o] - u, b = Y + j + P[o + 1] - v, c = Z + k + P[o + 2] - w, e = a * a + b * b + c * c; if (e < d) d = e; } return 1 - Math.min(1, Math.sqrt(d)); };
}
function value(n, s) { return (u, v, w) => { u *= n; v *= n; w *= n; const X = Math.floor(u), Y = Math.floor(v), Z = Math.floor(w), a = sm(u - X), b = sm(v - Y), c = sm(w - Z), h = (i, j, k) => hash(md(X + i, n), md(Y + j, n), md(Z + k, n), s); return mx(mx(mx(h(0, 0, 0), h(1, 0, 0), a), mx(h(0, 1, 0), h(1, 1, 0), a), b), mx(mx(h(0, 0, 1), h(1, 0, 1), a), mx(h(0, 1, 1), h(1, 1, 1), a), b), c); }; }
export function volume(N = 64) {
  const out = new Uint8Array(N * N * N * 2), a = cells(4, 1), b = cells(8, 5), c = cells(16, 9), v = [value(4, 21), value(8, 22), value(16, 23)], f = [cells(8, 31), cells(16, 35)];
  for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x + .5) / N, w = (y + .5) / N, t = (z + .5) / N, B = b(u, w, t), C = c(u, w, t), W = a(u, w, t) * .6 + B * .27 + C * .13, V = v[0](u, w, t) * .55 + v[1](u, w, t) * .3 + v[2](u, w, t) * .15; out[i++] = Math.max(0, Math.min(255, (V * .45 + W * .75 - .12) * 255)); out[i++] = Math.max(0, Math.min(255, (B * .3 + f[0](w, t, u) * .3 + f[1](t, u, w) * .4) * 285 - 20)); }
  return out;
}
export function weather(N = 256) {
  const out = new Uint8Array(N * N * 4), v = [5, 10, 20, 40, 80].map((n, i) => value(n, 50 + i)), w = cells(7, 70), t = [3, 6].map((n, i) => value(n, 80 + i)), c = [3, 6, 12, 24, 48].map((n, i) => value(n, 90 + i)); let lo = 9, hi = 0; const A = new Float32Array(N * N);
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const p = x / N, q = y / N; let s = 0, k = .5; for (const f of v) { s += f(p, q, .5) * k; k *= .5; } A[i] = s * .62 + w(p, q, .5) * .5; lo = Math.min(lo, A[i]); hi = Math.max(hi, A[i]); }
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const p = x / N, q = y / N; out[i * 4] = (A[i] - lo) / (hi - lo) * 255; out[i * 4 + 1] = (t[0](p, q, .3) * .65 + t[1](p, q, .3) * .35) * 255; const a = p + .09 * t[1](p, q, .7), b = q + .07 * t[0](p, q, .8); let s = 0, k = .5; for (const f of c) { s += f(a, b * 1, .5) * k; k *= .52; } out[i * 4 + 2] = Math.min(255, s * 255); out[i * 4 + 3] = 255; }
  return out;
}
