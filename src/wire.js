// What one player's game tells the others, and the checks it has to pass on arrival. Plain maths, so the tests can throw rubbish at it.
export const STATES = ['idle', 'run', 'wall', 'cling', 'swing', 'zip', 'slide', 'dive', 'glide', 'air', 'jump', 'fall', 'ride'];
const LIMIT = 6e3;
// ---- reading what others send
export const num = (v, m = LIMIT) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= m, vec = (a, n, m) => Array.isArray(a) && a.length === n && a.every(v => num(v, m)), quat = a => vec(a, 4, 1.01) && Math.hypot(...a) > .5;
export function readPose(g, suits = 6) { // null unless every part of it makes sense
  if (!g || typeof g !== 'object' || !num(g.t, 1e12) || !vec(g.p, 3) || !quat(g.q) || !vec(g.v, 3, 400)) return null;
  const o = { t: g.t, p: g.p, q: g.q, v: g.v, y: num(g.y, 1e4) ? g.y : 0, s: STATES.includes(g.s) ? g.s : 'idle', on: !!g.on, k: num(g.k, 1e9) ? g.k : 0, u: Number.isInteger(g.u) && g.u >= 0 && g.u < suits ? g.u : 0, m: !!g.m, l: [null, null] };
  if (Array.isArray(g.l)) for (let i = 0; i < 2; i++) { const q = g.l[i]; if (vec(q, 3) || vec(q, 4)) o.l[i] = q; }   // a fourth number: the other fist is round it too
  if (g.r && typeof g.r === 'object' && vec(g.r.b, 3, 4) && quat(g.r.h)) o.r = { b: g.r.b, h: g.r.h, w: [0, 1].map(i => Array.isArray(g.r.w) && vec(g.r.w[i], 7, 8) && quat(g.r.w[i].slice(3)) ? g.r.w[i] : null) };
  return o;
}
// ---- things everybody agrees on: whoever touched it last wins, and the count says who was last
export const newer = (n, peer, N, PEER) => n > N || n === N && peer > PEER;
// web balls somebody is looking after: [name, count, held, x, y, z, vx, vy, vz, radius]
export const readBalls = a => (Array.isArray(a) ? a.slice(0, 5) : []).filter(e => Array.isArray(e) && e.length === 10 && typeof e[0] === 'string' && e[0].length < 48 && Number.isInteger(e[1]) && e[1] > 0 && e[1] < 1e9 && vec(e.slice(3, 6), 3) && vec(e.slice(6, 9), 3, 90) && num(e[9], .46) && e[9] >= .03).map(e => ({ id: e[0], n: e[1], held: !!e[2], p: e.slice(3, 6), v: e.slice(6, 9), r: e[9] }));
