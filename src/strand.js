// A web strung between two fixed points, as something with weight on it. What pushes on it (you, a crate, a ball) is a load: a place `u` along
// the line and how far `d` the line is out of place there. Between loads it runs straight, between its ends it sags a little. Runs in Node.
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z) || 1e-6, O = [0, 0, 0];
export const strung = c => !c.a.b && !c.b.b;
export const span = c => len3(c.b.x - c.a.x, c.b.y - c.a.y, c.b.z - c.a.z);
// where point u is with nothing on it
export function rest(c, u) { const A = c.a, B = c.b; return { x: A.x + (B.x - A.x) * u, y: A.y + (B.y - A.y) * u - (c.sag || 0) * 4 * u * (1 - u), z: A.z + (B.z - A.z) * u }; }
// where it is now
export function along(c, u, skip = null) {
  const q = rest(c, u), Q = c.loads; if (!Q?.length) return q; let a = 0, b = 1, da = O, db = O; for (const l of Q) { if (l === skip) continue; if (l.u <= u && l.u >= a) { a = l.u; da = l.d; } if (l.u > u && l.u <= b) { b = l.u; db = l.d; } }
  const w = Math.max(1e-4, b - a), t = Math.min(1, (u - a) / w), m = Math.max(len3(...da), len3(...db)); q.x += da[0] + (db[0] - da[0]) * t; q.y += da[1] + (db[1] - da[1]) * t + (c.sag || 0) * w * w * 4 * t * (1 - t) * (1 - 1 / (1 + 2.5 * m)); q.z += da[2] + (db[2] - da[2]) * t; return q;   // pulled tight, the sag goes out of it
}
// the point on it closest to p
export function nearest(c, p) {
  const Q = c.loads || [], U = [0, ...Q.map(l => l.u).sort((a, b) => a - b), 1], n = Q.length ? 3 : 8; let best = null, m = 1e9, o = along(c, 0), ou = 0;
  for (let i = 1; i < U.length; i++) for (let k = 1; k <= n; k++) { const u = U[i - 1] + (U[i] - U[i - 1]) * k / n, e = along(c, u), x = e.x - o.x, y = e.y - o.y, z = e.z - o.z, t = Math.max(0, Math.min(1, ((p.x - o.x) * x + (p.y - o.y) * y + (p.z - o.z) * z) / (x * x + y * y + z * z || 1))), q = { x: o.x + x * t, y: o.y + y * t, z: o.z + z * t }, d = len3(p.x - q.x, p.y - q.y, p.z - q.z); if (d < m) { m = d; best = { ...q, u: ou + (u - ou) * t, d }; } o = e; ou = u; }
  return best;
}
// how far it dips where you stand, and how quick it is to come back
export const dip = (c, u) => Math.max(.02, Math.min(1.5, .16 + span(c) * .022) * 4 * u * (1 - u));
export const reachOf = c => Math.min(8.5, 1.6 + span(c) * .34);
// how hard it throws: a ball leaves far faster than a crate
export const quick = m => 7.6 * (12 / (12 + m)) ** .4;
export const put = (c, l) => { (c.loads ||= []).push(l); return l; };
export const free = (l, v = null) => { l.who = null; if (v) l.v = v; };
// loads nothing is holding any more: the line rings and comes to rest
export function ring(c, dt) {
  if (!c.loads?.length) return; c.loads = c.loads.filter(l => { if (l.who) return true; const n = Math.max(1, Math.ceil(dt / .006)), h = dt / n; for (let k = 0; k < n; k++) for (let i = 0; i < 3; i++) { l.v[i] += (-420 * l.d[i] - 4.6 * l.v[i]) * h; l.d[i] += l.v[i] * h; } return len3(...l.d) > .004 || len3(...l.v) > .08; });
}
// ---- things on a line. A thing that touches one sticks to it. Carry it back and the line comes with it; let go and the line throws it.
export function things(B, dt, p) {
  for (const c of B.cables) if (strung(c)) ring(c, dt);
  for (const b of B.near) {
    const has = b.held || b.towed; b.nockT = Math.max(0, (b.nockT || 0) - dt); if (b.nock && !B.cables.includes(b.nock.c)) b.nock = null;
    if (!b.nock) { if (!b.alive || b.nockT > 0 || b.sleep && !has) continue; for (const c of B.cables) if (strung(c) && touch(B, b, c, dt, has)) break; if (!b.nock) continue; }
    const N = b.nock, { c, l } = N, q = rest(c, l.u), e = [b.pos.x - q.x, b.pos.y - q.y, b.pos.z - q.z], D = len3(...e), lim = reachOf(c); b.sleep = false; b.rest = 0; N.t += dt;
    if (!b.alive) { free(l, [0, 0, 0]); b.nock = null; continue; }
    if (has) {
      N.fly = false; N.had = true; N.pull = Math.min(1, D / lim); const k = Math.floor(N.pull * 5); if (k > (N.k || 0)) B.onLine('draw', c, N.pull, b); N.k = k;
      if (D > lim + 1.4) { slip(B, b); continue; }
      const h = Math.hypot(e[0], e[2]); if (N.pull > .3 && h > .2 && !p.stick) { const x = e[0] / h, z = e[2] / h, w = p.vel.x * x + p.vel.z * z, cap = 9 * Math.max(0, 1 - N.pull); if (w > cap) { p.vel.x -= x * (w - cap); p.vel.z -= z * (w - cap); } if (D > lim) { const o = Math.min(.25, D - lim); p.pos.x -= x * o; p.pos.z -= z * o; } }   // it pulls back at you
    } else {
      const w = quick(b.mass || 5), v = b.vel; if (N.had) { N.had = false; if (D > b.r + .3) { N.fly = true; N.dir = e.map(x => -x / D); N.k = 0; v.x *= .15; v.y *= .15; v.z *= .15; B.onLine('loose', c, D / lim, b); } }
      if (N.fly) { // along the pull, straight as an arrow; the line has the weight of it until it runs straight again
        const g = b.kind === 'web' ? 9.8 : 14; v.x -= w * w * e[0] * dt; v.y += (g - w * w * e[1]) * dt; v.z -= w * w * e[2] * dt; const s = e[0] * N.dir[0] + e[1] * N.dir[1] + e[2] * N.dir[2], f = v.x * N.dir[0] + v.y * N.dir[1] + v.z * N.dir[2];
        if (N.t > 6 || f > 0 && s + f * dt > -.02) { const sp = Math.max(0, f); v.x = N.dir[0] * f; v.y = N.dir[1] * f; v.z = N.dir[2] * f; if (N.back) { v.x *= .6; v.y *= .6; v.z *= .6; } l.d = N.dir.map(x => x * .02); free(l, N.dir.map(x => x * Math.min(14, 2 + sp * .5))); c.hit = { u: l.u, v: N.dir.map(x => x * Math.min(20, sp)) }; b.nock = null; b.nockT = .7; B.onLine('off', c, sp, b); continue; }
      } else { const k = w * .9, z = 2 * .3 * k; v.x -= (k * k * e[0] + z * v.x) * dt; v.y -= (k * k * e[1] + z * v.y) * dt; v.z -= (k * k * e[2] + z * v.z) * dt; if (D > 2.6) { slip(B, b); continue; } }   // just stuck to it, hanging there
    }
    // the line slides round to the far side of the thing as it is drawn back, so that it pushes from behind
    const A = c.a, T = [c.b.x - A.x, c.b.y - A.y, c.b.z - A.z], L = len3(...T), n = e.map(x => x / D), s = [(T[1] * n[2] - T[2] * n[1]) / L, (T[2] * n[0] - T[0] * n[2]) / L, (T[0] * n[1] - T[1] * n[0]) / L], th = Math.PI * Math.max(0, Math.min(1, (D - b.r) / (b.r * 1.6 + .1))), r = Math.min(D < b.r ? D : b.r, b.r) * .97, C = -Math.cos(th) * r, S = Math.sin(th) * r; for (let i = 0; i < 3; i++) l.d[i] = e[i] + n[i] * C + s[i] * S;
  }
}
function slip(B, b) { const { c, l } = b.nock; free(l, [0, 0, 0]); b.nock = null; b.nockT = .8; B.onLine('slip', c, 1, b); }
function touch(B, b, c, dt, has) {
  const P = b.pos, v = b.vel, r = b.r, A = c.a, C = c.b, s = len3(v.x, v.y, v.z), m = r + 1.5 + s * dt; if (P.x < Math.min(A.x, C.x) - m || P.x > Math.max(A.x, C.x) + m || P.z < Math.min(A.z, C.z) - m || P.z > Math.max(A.z, C.z) + m || P.y > Math.max(A.y, C.y) + m || P.y < Math.min(A.y, C.y) - m - 2) return false;
  const n = has ? 1 : Math.max(1, Math.min(8, Math.ceil(s * dt / r))); let h = null; for (let k = n - 1; k >= 0 && !h; k--) { const f = k / n * dt, q = nearest(c, { x: P.x - v.x * f, y: P.y - v.y * f, z: P.z - v.z * f }); if (q.d < r + (has ? .13 : .02) && q.u > .03 && q.u < .97 && Math.min(q.u, 1 - q.u) * span(c) > r + .1) h = q; } if (!h) return false;
  if (c.loads?.some(l => l.who && Math.abs(l.u - h.u) * span(c) < .5)) return false; b.nock = { c, t: 0, l: put(c, { u: h.u, d: [0, 0, 0], v: [0, 0, 0], who: b }), had: has, fly: false }; const N = b.nock;
  if (!has && s > 3) { const T = [C.x - A.x, C.y - A.y, C.z - A.z], L = len3(...T), a = (v.x * T[0] + v.y * T[1] + v.z * T[2]) / L / L, d = [v.x - T[0] * a, v.y - T[1] * a, v.z - T[2] * a], q = len3(...d); if (q > 2) { N.fly = N.back = true; N.dir = d.map(x => -x / q); v.x = d[0]; v.y = d[1]; v.z = d[2]; } }   // thrown at it: it gives, and throws it back
  B.onLine('touch', c, s, b); return true;
}
