// The far end of a web takes hold of what it hits. On something thin it whips round and round and lies there in turns; on a wide face it spreads
// out, and whatever of it hangs past an edge folds down round the corner.
import { SOLID, out, into, basis } from './solid.js';
const PI2 = Math.PI * 2;
// the box a point on a surface belongs to, and how a line would go round it
export function gripOf(city, x, y, z, n) {
  const px = x - (n?.x || 0) * .06, py = y - (n?.y || 0) * .06, pz = z - (n?.z || 0) * .06, b = city.cb; let g = null, best = 1e9; const e = .03;
  city.query(px - e, py - e, pz - e, px + e, py + e, pz + e, o => { const s = [b[o + 3] - b[o], b[o + 4] - b[o + 1], b[o + 5] - b[o + 2]], v = s[0] * s[1] * s[2]; if (v < best) { best = v; g = { lo: [b[o], b[o + 1], b[o + 2]], hi: [b[o + 3], b[o + 4], b[o + 5]], s }; } });
  if (!g) return null; const a = g.s.indexOf(Math.max(...g.s)), [u, v] = [(a + 1) % 3, (a + 2) % 3], w = Math.max(g.s[u], g.s[v]);
  if (w < 3.2 && (w < .5 || w < 2.8 * Math.min(g.s[u], g.s[v]))) { g.c = [(g.lo[0] + g.hi[0]) / 2, (g.lo[1] + g.hi[1]) / 2, (g.lo[2] + g.hi[2]) / 2]; g.a = a; g.h = [g.s[u] / 2, g.s[v] / 2]; g.round = w < .4 && w < 1.6 * Math.min(g.s[u], g.s[v]); g.turns = w < .5 ? 3.3 : w < 1.2 ? 2.3 : 1.2; g.span = g.s[a]; }
  return g;
}
// the turns themselves, in a plane across the thing: offsets [u, v, along] from where the line first touched. `f` is how much has gone round so far
function ring(h, round, at, turns, f, dir) {
  const O = [], [A, B] = [h[0] + .007, h[1] + .007], pitch = Math.min(.05, .012 + Math.max(A, B) * .05);
  if (round) { const a0 = Math.atan2(at[1] / B, at[0] / A), N = Math.ceil(turns * 9 * f), k = 1 / Math.cos(Math.PI / 11); for (let i = 1; i <= N; i++) { const t = Math.min(turns * f, i / 9), a = a0 + dir * t * PI2; O.push([Math.cos(a) * A * k, Math.sin(a) * B * k, pitch * (Math.sin(t * 2.6) * .8 + t * .45)]); } return O; }
  const P = 4 * (A + B), pos = s => { s = ((s % P) + P) % P; if (s < 2 * B) return [A, -B + s]; s -= 2 * B; if (s < 2 * A) return [A - s, B]; s -= 2 * A; if (s < 2 * B) return [-A, B - s]; s -= 2 * B; return [-A + s, -B]; }, C = [0, 2 * B, 2 * B + 2 * A, 4 * B + 2 * A];
  const dx = A - Math.abs(at[0]), dy = B - Math.abs(at[1]), s0 = dx < dy ? (at[0] > 0 ? B + at[1] : 2 * B + 2 * A + B - at[1]) : (at[1] > 0 ? 2 * B + A - at[0] : 4 * B + 2 * A + A + at[0]), L = turns * P * f, S = []; for (let t = -1; t < turns + 2; t++) for (const c of C) { const d = dir * (c + dir * t * P - s0); if (d > .01 && d < L) S.push(d); } S.sort((a, b) => a - b); S.push(L);
  for (const d of S) O.push([...pos(s0 + dir * d), pitch * (Math.sin(d / P * 2.6) * .8 + d / P * .45)]); return O;
}
// more points for the end of a line that has hold of something long and thin
export function coil(g, l, f, from) {
  if (!g?.a && g?.a !== 0) return []; const a = g.a, u = (a + 1) % 3, v = (a + 2) % 3, p = [l.x, l.y, l.z], q = [from.x, from.y, from.z], at = [p[u] - g.c[u], p[v] - g.c[v]], d = [q[u] - p[u], q[v] - p[v]], dir = g.dir ||= at[0] * d[1] - at[1] * d[0] > 0 ? -1 : 1;
  return ring(g.h, g.round, at, g.turns, f, dir).map(o => { const r = [0, 0, 0]; r[u] = g.c[u] + o[0]; r[v] = g.c[v] + o[1]; r[a] = Math.max(g.lo[a] + .02, Math.min(g.hi[a] - .02, p[a] + o[2])); return { x: r[0], y: r[1], z: r[2] }; });
}
// the last of a line that has sunk into the thing it is tied to
export function clear(b, pts) { const R = basis(b), S = SOLID[b.kind], y = S?.rings ? Math.max(...S.rings.map(q => Math.abs(q[0]))) : S?.box?.[1] ?? b.r, r = S?.rings ? Math.max(...S.rings.map(q => q[1])) : S?.box?.[0] ?? b.r; while (pts.length > 2) { const e = pts[pts.length - 1], q = into(R, e.x - b.pos.x, e.y - b.pos.y, e.z - b.pos.z); if (Math.abs(q[1]) > y + .03 || Math.hypot(q[0], q[2]) > r + .03) break; pts.pop(); } return pts; }
// the same round something loose, turning with it
export function lash(b, at, f, from) {
  const S = SOLID[b.kind], y = S ? Math.max(-1, at[1]) : at[1]; let h, round = true; if (S?.box && !S.rings) { h = [S.box[2], S.box[0]]; round = false; } else if (S?.rings) { let r = Math.max(...S.rings.map(q => q[1])); for (let i = 1; i < S.rings.length; i++) { const [y0, r0] = S.rings[i - 1], [y1, r1] = S.rings[i]; if (y >= y0 && y <= y1) r = r0 + (r1 - r0) * (y - y0) / (y1 - y0 || 1); } h = [r, r]; } else { const r = Math.sqrt(Math.max(.2 * b.r * b.r, b.r * b.r - y * y)); h = [r, r]; }
  const R = basis(b); if (round && from) { const q = into(R, from.x - b.pos.x, from.y - b.pos.y, from.z - b.pos.z), l = Math.hypot(q[0], q[2]); if (l > .05) at = [q[0] / l * h[0], y, q[2] / l * h[0]]; }   // it bites on the side the line comes from, however the thing has rolled
  const P = ring(h, round, [at[2], at[0]], round ? 1.6 : 1.4, f, 1); P.unshift([at[2], at[0], 0]); return P.map(o => { const w = out(R, o[1], y + o[2], o[0]); return { x: b.pos.x + w[0], y: b.pos.y + w[1], z: b.pos.z + w[2] }; });
}
