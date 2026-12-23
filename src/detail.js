// Real surfaces, made once at start: stones set in tar, poured concrete, turf, dressed stone and bark, each a tile
// with a height map behind it. RG is the slope, B the tone, A how open the spot is to the sky. The last layer is wear:
// R and G how far the nearest crack is, B stains, A fine grit. A texture read costs a headset less than noise does.
const N = 512, M = N - 1;
const rnd = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// noise that repeats: gx by gy cells across the tile
function noise(r, gx, gy = gx) {
  const g = new Float32Array(gx * gy).map(() => r()), o = new Float32Array(N * N);
  for (let y = 0; y < N; y++) { const v = y * gy / N, j = v | 0, b = v - j, fy = b * b * (3 - 2 * b), j1 = (j + 1) % gy;
    for (let x = 0; x < N; x++) { const u = x * gx / N, i = u | 0, a = u - i, fx = a * a * (3 - 2 * a), i1 = (i + 1) % gx; const p = g[j * gx + i], q = g[j * gx + i1], s = g[j1 * gx + i], t = g[j1 * gx + i1]; o[y * N + x] = (p + (q - p) * fx) * (1 - fy) + (s + (t - s) * fx) * fy; } } return o;
}
const fbm = (r, g, n = 4, k = .5) => { const o = new Float32Array(N * N); let a = 1, s = 0; for (let i = 0; i < n && g <= N; i++, g *= 2, a *= k) { const q = noise(r, g); s += a; for (let j = 0; j < o.length; j++) o[j] += q[j] * a; } for (let j = 0; j < o.length; j++) o[j] /= s; return o; };
// stones: nearest and second nearest of one jittered point per cell, and which stone it is
function stones(r, g) {
  const n = g * g, X = new Float32Array(n), Y = new Float32Array(n), S = new Float32Array(n).map(() => r()); for (let i = 0; i < n; i++) { X[i] = r(); Y[i] = r(); }
  const e = new Float32Array(N * N), id = new Float32Array(N * N);
  for (let y = 0; y < N; y++) { const v = y * g / N, j = v | 0; for (let x = 0; x < N; x++) { const u = x * g / N, i = u | 0; let a = 9, b = 9, w = 0;
    for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const k = ((j + q + g) % g) * g + (i + p + g) % g, dx = i + p + X[k] - u, dy = j + q + Y[k] - v, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; w = S[k]; } else if (d < b) b = d; }
    e[y * N + x] = Math.sqrt(b) - Math.sqrt(a); id[y * N + x] = w; } } return { e, id };
}
const layer = (out, l, h, tone, k) => { const o = l * N * N * 4; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, a = h[y * N + (x + 1 & M)], b = h[y * N + (x - 1 & M)], c = h[(y + 1 & M) * N + x], d = h[(y - 1 & M) * N + x]; const j = o + i * 4;
  out[j] = clamp(.5 - (a - b) * k) * 255; out[j + 1] = clamp(.5 - (c - d) * k) * 255; out[j + 2] = clamp(tone[i]) * 255; out[j + 3] = clamp(.72 + ((h[i] * 4 - a - b - c - d) * k * .5) + (h[i] - .5) * .5) * 255; } };
const even = (t, to = .5) => { let s = 0; for (const v of t) s += v; s = to - s / t.length; for (let i = 0; i < t.length; i++) t[i] += s; return t; };
export const LAYERS = 6;
export function makeDetail() {
  const out = new Uint8Array(N * N * 4 * LAYERS), L = N * N, F = () => new Float32Array(L);
  { // tarmac, 1.6 m: two sizes of stone, some proud and worn pale, some sunk in the binder
    const r = rnd(11), A = stones(r, 104), B = stones(r, 190), f = fbm(r, 6, 4), h = F(), t = F();
    for (let i = 0; i < L; i++) { const pa = A.id[i] > .42 ? 1 : 0, a = step(.03, .42, A.e[i]) * pa * (.55 + .45 * A.id[i]), b = step(.02, .4, B.e[i]) * .42 * (.5 + .5 * B.id[i]); h[i] = Math.max(a, b) * (.75 + .5 * f[i]); const s = a > b ? A.id[i] * 7.3 % 1 : B.id[i] * 5.1 % 1; t[i] = .3 + step(.08, .6, h[i]) * (.12 + .34 * s * s) + (f[i] - .5) * .22; } layer(out, 0, h, even(t), .62); }
  { // concrete, 2 m: sand, pinholes, the faint drag of a broom
    const r = rnd(23), f = fbm(r, 5, 5, .62), g = noise(r, 256), g2 = noise(r, 128), w = noise(r, 6, 170), S = stones(r, 60), h = F(), t = F();
    for (let i = 0; i < L; i++) { const pit = S.id[i] > .86 ? step(.55, .95, S.e[i]) : 0; h[i] = .5 + (g[i] - .5) * .22 + (g2[i] - .5) * .18 + (w[i] - .5) * .2 + (f[i] - .5) * .35 - pit * .55; t[i] = .5 + (f[i] - .5) * .55 + (g[i] - .5) * .2 + (g2[i] - .5) * .12 - pit * .22; } layer(out, 1, h, even(t), .75); }
  { // turf, 1.3 m: thousands of blades laid over one another, dark between them
    const r = rnd(37), h = F(), t = F().fill(.12), f = fbm(r, 5, 3);
    for (let k = 0; k < 15000; k++) { let x = r() * N, y = r() * N; const z = .25 + .75 * k / 15000, l = 9 + r() * 17, tn = .26 + r() * .5 + (r() > .94 ? .22 : 0); let a = r() * 6.283; const bend = (r() - .5) * .12; for (let s = 0; s < l; s++) { a += bend; x += Math.cos(a); y += Math.sin(a); const w = s < l * .7 ? 1 : 0, hh = z * (.55 + .45 * Math.sin(3.1 * s / l)); for (let q = 0; q <= w; q++) { const i = ((y | 0) & M) * N + ((x + q | 0) & M); if (hh > h[i] - .12) { h[i] = hh; t[i] = tn * (.55 + .6 * s / l) * (q ? .8 : 1.06); } } } }
    for (let i = 0; i < L; i++) t[i] = t[i] * (.7 + .6 * f[i]); layer(out, 2, h, even(t), .5); }
  { // dressed stone, brick faces and render, 1.5 m: grain with chips and soft pitting
    const r = rnd(53), f = fbm(r, 9, 5, .66), g = noise(r, 256), S = stones(r, 84), h = F(), t = F();
    for (let i = 0; i < L; i++) { const c = S.id[i] > .74 ? step(.3, .8, S.e[i]) : 0; h[i] = f[i] * .9 + (g[i] - .5) * .2 - c * .3; t[i] = .5 + (f[i] - .5) * .7 + (g[i] - .5) * .24 - c * .14; } layer(out, 3, h, even(t), .8); }
  { // bark, 1 m: long plates with deep furrows
    const r = rnd(71), a = noise(r, 20, 4), b = noise(r, 46, 7), wx = fbm(r, 5, 4), wy = noise(r, 13, 3), c = noise(r, 9, 4), g = noise(r, 170, 60), h = F(), t = F();
    for (let i = 0; i < L; i++) { const x = i & M, y = i >> 9, u = x + (wx[i] - .5) * 90, v = y + (wy[i] - .5) * 260, k = ((v | 0) & M) * N + ((u | 0) & M), rg = Math.abs(a[k] - .5) * 2.4, r2 = Math.abs(b[k] - .5) * 2; h[i] = step(.02, .42, rg) * .7 + step(0, .4, r2) * .28 + (g[i] - .5) * .16; t[i] = .16 + h[i] * .42 + (c[i] - .5) * .2 + (g[i] - .5) * .14; } layer(out, 4, h, even(t), .9); }
  { // wear, 14 m: long jagged cracks, a crazed net, stains
    const r = rnd(97), D = F().fill(1), E = F().fill(1), W = noise(r, 64), W2 = noise(r, 64), S = stones(r, 52), f = fbm(r, 4, 5, .55), g = noise(r, 256);
    const seg = (x0, y0, x1, y1, w) => { const n = 7, a = Math.floor(Math.min(x0, x1)) - n, b = Math.ceil(Math.max(x0, x1)) + n, c = Math.floor(Math.min(y0, y1)) - n, d = Math.ceil(Math.max(y0, y1)) + n, ux = x1 - x0, uy = y1 - y0, q = ux * ux + uy * uy || 1; for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) { const k = clamp(((x - x0) * ux + (y - y0) * uy) / q), e = (Math.hypot(x - x0 - ux * k, y - y0 - uy * k) + w) / 7, i = (y & M) * N + (x & M); if (e < D[i]) D[i] = e; } };
    const run = (x, y, a, n, w) => { const a0 = a; for (let k = 0; k < n; k++) { a = a0 + (a - a0) * .6 + (r() - .5) * 1.5; const l = 2.5 + r() * 5, x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l; seg(x, y, x1, y1, w + (k / n) ** 3 * 1.2); x = x1; y = y1; if (n > 14 && r() < .07) run(x, y, a0 + (r() < .5 ? 1 : -1) * (.6 + r() * .7), 4 + r() * 9 | 0, w + .35); } };
    for (let k = 0; k < 7; k++) run(r() * N, r() * N, (r() < .6 ? 0 : 1.57) + (r() - .5) * .3 + (r() < .5 ? 3.14 : 0), 26 + r() * 50 | 0, r() * .35);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, k = ((y + (W2[i] - .5) * 5 | 0) & M) * N + ((x + (W[i] - .5) * 5 | 0) & M); E[i] = S.e[k] * 1.15; }
    for (let i = 0; i < L; i++) { const j = 5 * L * 4 + i * 4; out[j] = clamp(D[i]) * 255; out[j + 1] = clamp(E[i]) * 255; out[j + 2] = clamp(.5 + (f[i] - .5) * 1.5) * 255; out[j + 3] = g[i] * 255; } }
  return { data: out, size: N, layers: LAYERS };
}
