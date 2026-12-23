// The city as pure data: layout, buildings, interiors, colliders and ray casts.
// No rendering here, so it also runs in Node for the tests.
// Metres. +x east, +z south, +y up. Manhattan is x -1100..1200, Queens starts near x 1760.

import { sweep } from './shadow.js';
export const AV = 180, ST = 90;            // avenue and street spacing
export const AVW = 15, STW = 9;            // half road widths
export const CHUNK = 540;
export const CI0 = -8, CJ0 = -46, CIN = 34, CJN = 93;   // block index window
export const BRIDGE = { z: -360, half: 14, y: 34, x0: 560, x1: 1010, x2: 1760, x3: 2210, t1: 1180, t2: 1590, top: 132 };
// each tower leg steps in as it rises: from, to, half its length along the road, half its width across
export const BRIDGE_LEG = [[-8, 34, 4, 3.4], [34, 63, 3.8, 3.2], [63, 97, 3.55, 2.95], [97, 132, 3.3, 2.75]];
// the underside of an approach arch: which ramp, which bay, how far along it from 0 to 1
export function archY(a, b, k, u) { const B = BRIDGE, D = q => B.y * q / 10, m = D(k + .5), v = Math.min(1, Math.abs(u * 2 - 1) * 45 / 41.4), sp = m * .3; return sp + (m - 4.1 - sp) * Math.sqrt(1 - v * v) + (D(k + u) - m) * .85; }
export const LOFT = { x0: 2002, z0: -168, x1: 2034, z1: -140, door: { x: 2018, z: -136 } };
export const WINDOW = { x: 2014.5, x0: 2013.2, x1: 2015.8, y1: 7.9 };   // the loft window that opens
// Nico's house: two storeys, facing south on a quiet Queens street
// the house next door is the same plan, this much further along the street
export const NEXT = 19.2;
export const HOUSE = { x0: 2402, x1: 2418, z0: -140, z1: -126, up: 4.2, door: { x: 2409.4, z: -119 } };
export const SPIRE = { x: 270, z: 360, half: 32, roof: 404, relay: 206 };
export const PARK = { x0: -360, x1: 360, z0: -2250, z1: -450 };

const WEST = [[-4000, -150], [-3700, -420], [-3000, -760], [-2200, -1020], [0, -1080], [1600, -1060], [2700, -900], [3500, -620], [3900, -260], [4000, -60]];
const EAST = [[-4000, 60], [-3600, 120], [-3000, 520], [-2500, 960], [-1500, 1030], [-360, 1010], [1200, 1030], [2000, 1180], [2500, 1190], [3000, 900], [3600, 480], [3900, 220], [4000, 20]];
const QWEST = [[-2600, 2100], [-1800, 1820], [-360, 1760], [600, 1800], [1400, 1900], [2600, 2250]];
const QEAST = 4300;

function edge(t, z) {
  if (z <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) if (z <= t[i][0]) {
    const a = t[i - 1], b = t[i];
    return a[1] + (b[1] - a[1]) * (z - a[0]) / (b[0] - a[0]);
  }
  return t[t.length - 1][1];
}
export function isLand(x, z) {
  if (z > -4000 && z < 4000 && x > edge(WEST, z) && x < edge(EAST, z)) return true;
  return z > -2600 && z < 2600 && x > edge(QWEST, z) && x < QEAST;
}
export const landPolygons = [
  [...WEST.map(([z, x]) => [x, z]), ...[...EAST].reverse().map(([z, x]) => [x, z])],
  [...QWEST.map(([z, x]) => [x, z]), [QEAST, 2600], [QEAST, -2600]],
];

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lin = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255].map(v => Math.pow(v, 2.2));
const pick = (r, a) => a[Math.floor(r() * a.length)];

// facade styles understood by the building shader
export const S = { FLAT: 0, PUNCHED: 1, GLASS: 2, RIBBON: 3, WALKUP: 4, CLAP: 5, PANE: 6, GRASS: 7, INSIDE: 8, GLOW: 9, DECO: 10, ARCADE: 11, CURTAIN: 12, GRID: 13, RESI: 14, CORNICE: 15, LOUVRE: 16, SCREEN: 17 };

const BRICK = [0x7a4a3c, 0x8a5a48, 0x674539, 0xa5835f, 0x8d7460, 0x5d4a43, 0x94705c];
const STONE = [0xb9ab93, 0xa79c8b, 0xc7bba6, 0x8f8a82, 0xd0c6b4];
const STEEL = [0x4d6570, 0x5a6f7c, 0x3e5560, 0x6d7d80, 0x50606e, 0x5d7a78];
const CONCRETE = [0xa8a49b, 0x938f88, 0xbdb7ab, 0x7f7d79], IRON = [0xd8d2c2, 0x5f7468, 0x8d5b4a, 0x3d4a55, 0xb9a98a, 0x6d7f8c, 0xc9c4ba], WHITE = [0xd9d6cd, 0xc8c3b8, 0xaeb2b1, 0xb7a58c], BRONZE = [0x4a3524, 0x3b3a36, 0x2f3a3f];
// blocks given over to one building of note
const MARK = { '2,2': 'needle', '0,1': 'twins', '3,5': 'stack', '0,7': 'station', '-1,4': 'frame', '0,-4': 'museum', '1,1': 'square', '1,2': 'square' };
const snap = h => Math.max(2, Math.round(h / 3.8)) * 3.8;
const AWNING = [0x2f6b5e, 0xc4502f, 0xe0a436, 0x2f4f77, 0x7b3650, 0xd8d0bd];

export class City {
  constructor() {
    this.chunks = new Map(); this.ox = 0; this.doors = [];
    this.col = [];               // x0 y0 z0 x1 y1 z1 per box
    this.points = [];            // things you can use
    this.buildings = [];         // {x,z,w,d,h,open}
    this.cells = new Uint8Array(CIN * CJN);
    this.heights = [];           // boxes that cast shadows
    this.trees = [];
    this.tanks = [];
    this.people = [];
    this.rooms = [];
    this.loose = [];       // crates, barrels and so on: see bodies.js
    this.lamps = [];       // where the street light glows sit
    this.furniture = [];   // detailed models drawn by props.js
    this.windows = []; this.panes = []; this.roofs = []; this.glows = []; this.parked = []; this.awnings = []; this.stops = []; this.stoops = []; this.needles = []; this.marks = [];   // opening windows, fixed glass, pitched roofs
    this.stats = { boxes: 0, enterable: 0 };
    this.#layout();
    this.#index();
  }

  // ---- emitters
  chunk(x, z) {
    const k = Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK);
    let c = this.chunks.get(k);
    if (!c) this.chunks.set(k, c = { main: [], near: [], trees: [], tanks: [], bikes: [], lamps: [], posts: [], hydrants: [], mail: [], signals: [], hvac: [], racks: [], sky: [], vent: [], dish: [], head: [], escA: [], escB: [], escC: [], ac: [], x: (Math.floor(x / CHUNK) + .5) * CHUNK, z: (Math.floor(z / CHUNK) + .5) * CHUNK, top: 0 });
    return c;
  }
  box(x0, y0, z0, x1, y1, z1, color, style = 0, o = {}) {
    const { solid = true, near = false, seed = 0 } = o; x0 += this.ox; x1 += this.ox;
    if (this.mode === 'solid') { if (solid) this.col.push(x0, y0, z0, x1, y1, z1); return; }
    if (this.mode === 'draw') { const l = lin(color); this.sink.box.push((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, l[0], l[1], l[2], style, seed); return; }
    const c = this.chunk((x0 + x1) / 2, (z0 + z1) / 2), l = lin(color);
    (near ? c.near : c.main).push((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, l[0], l[1], l[2], style, seed);
    c.top = Math.max(c.top, y1);
    this.stats.boxes++;
    if (solid) this.col.push(x0, y0, z0, x1, y1, z1);
    if (!near && y1 > 6 && x1 - x0 > 3 && z1 - z0 > 3) this.heights.push(x0, z0, x1, z1, y1);
  }
  solid(x0, y0, z0, x1, y1, z1) { x0 += this.ox; x1 += this.ox; if (this.mode !== 'draw') this.col.push(x0, y0, z0, x1, y1, z1); }
  prop(x, y, z, sx, sy, sz, color, style = 0, solid = false) {   // y is the base
    this.box(x - sx / 2, y, z - sz / 2, x + sx / 2, y + sy, z + sz / 2, color, style, { solid, near: true });
  }
  cell(i, j) {
    const a = i - CI0, b = j - CJ0;
    return a < 0 || b < 0 || a >= CIN || b >= CJN ? 0 : this.cells[b * CIN + a];
  }

  // is there a road here? the same rule the ground is painted by
  paved(x, z, m = 0) {
    const at = (a, b) => this.cell(Math.floor(a / AV), Math.floor(b / ST)) === 1; if (!(at(x + 16, z + 10) || at(x - 16, z + 10) || at(x + 16, z - 10) || at(x - 16, z - 10))) return false;
    return Math.abs(((x + 90) % 180 + 180) % 180 - 90) < 15 + m || Math.abs(((z + 45) % 90 + 90) % 90 - 45) < 9 + m;
  }
  // ---- city plan
  #layout() {
    for (let j = CJ0; j < CJ0 + CJN; j++) for (let i = CI0; i < CI0 + CIN; i++) {
      const x0 = i * AV, x1 = x0 + AV, z0 = j * ST, z1 = z0 + ST, cx = x0 + 90, cz = z0 + 45, m = 6;
      const n = [[x0 + m, z0 + m], [x1 - m, z0 + m], [x0 + m, z1 - m], [x1 - m, z1 - m]].filter(p => isLand(...p)).length;
      let t = 0;
      if (n === 4) t = 1; else if (n >= 1 && isLand(cx, cz)) t = 4;
      if (t && cx > PARK.x0 && cx < PARK.x1 && cz > PARK.z0 && cz < PARK.z1) t = 2;
      if (i === 1 && (j === 3 || j === 4)) t = 3;
      if ((j === -5 || j === -4) && ((cx > 540 && cx < 1080) || (cx > 1620 && cx < 2340))) t = t ? 5 : 0;
      this.cells[(j - CJ0) * CIN + i - CI0] = t;
      const r = rng((i + 500) * 7919 + (j + 500) * 104729);
      if (t === 1) this.#block(x0 + AVW, z0 + STW, x1 - AVW, z1 - STW, r, cx, cz, i, j);
      else if (t === 2) this.#park(x0, z0, x1, z1, r);
      else if (t === 4 || t === 5) this.#shore(x0, z0, x1, z1, r, t);
    }
    // trees scattered over the parks and the waterfront keep off the streets that run along their edges
    // and stand clear of each other: no two trunks out of one hole
    const stood = new Map(), clear = (x, z) => { const i = Math.floor(x / 4), j = Math.floor(z / 4); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of stood.get((i + a) * 9973 + j + b) || []) if (Math.hypot(q[0] - x, q[1] - z) < 3.6) return false; const k = i * 9973 + j; stood.set(k, [...stood.get(k) || [], [x, z]]); return true; };
    for (const c of this.chunks.values()) { const T = c.trees, K = []; for (let k = 0; k < T.length; k += 4) if ((T[k + 1] > 0 || !this.paved(T[k], T[k + 2], 1.2)) && clear(T[k], T[k + 2])) K.push(T[k], T[k + 1], T[k + 2], T[k + 3]); c.trees = K; }
    this.#bridge();
    this.#house(); this.#second();
    this.#loft();
    this.#spire();
    this.#piers();
    for (const q of this.roofs) { if (q.oval) continue; const z = q.axis === 'z', [a, b] = z ? [q.x0, q.x1] : [q.z0, q.z1], n = Math.max(4, Math.ceil(q.h / .45)); for (let k = 0; k < n; k++) { const e = (b - a) / 2 * k / n, lo = q.y + q.h * k / n, hi = q.y + q.h * (k + 1) / n; z ? this.solid(a + e, lo, q.z0, b - e, hi, q.z1) : this.solid(q.x0, lo, a + e, q.x1, hi, b - e); } }
  }

  density(x, z) {
    if (x > 1500) return .62 * Math.exp(-(((x - 1980) / 260) ** 2) - ((z - 330) / 480) ** 2);
    const side = Math.exp(-((x / 900) ** 2));
    return Math.max(Math.exp(-(((z - 350) / 700) ** 2)), .95 * Math.exp(-(((z - 3100) / 620) ** 2))) * side;
  }

  #block(X0, Z0, X1, Z1, r, cx, cz, i, j) {
    this.#street(X0, Z0, X1, Z1, r, cx);
    const x0 = X0 + 4, z0 = Z0 + 4, x1 = X1 - 4, z1 = Z1 - 4; this.lot = [x0, x1];
    if (i === 13 && j === -2) return this.#homeBlock(z0, r);
    if (i === 11 && j === -2) return this.#loftBlock(x0, z0, x1, z1, r);
    const d = this.density(cx, cz), queens = cx > 1500, mark = MARK[i + ',' + j]; if (mark && this.#mark(mark, x0, z0, x1, z1, r)) return;
    if (r() < .035 && d < .8) {                       // pocket square
      this.#square(x0, z0, x1, z1, r);
      return;
    }
    if (d > .45 && r() < .42) {                       // two big towers
      const mid = (x0 + x1) / 2;
      this.#tower(x0, z0, mid - 5, z1, this.#h(d, r, 1.25), r, 1);
      this.#tower(mid + 5, z0, x1, z1, this.#h(d, r, 1.25), r, -1);
      return;
    }
    const cols = queens && d < .1 ? 6 + Math.floor(r() * 3) : 3 + Math.floor(r() * 3);
    for (let row = 0; row < 2; row++) {
      let x = x0;
      for (let k = 0; k < cols; k++) {
        const left = x1 - x, w = k === cols - 1 ? left : left / (cols - k) * (.8 + r() * .4);
        const zm = (z0 + z1) / 2, dep = 28 + r() * 3;
        const a = row ? z1 - dep : z0, b = row ? z1 : z0 + dep;
        const h = queens && d < .1 ? 7.6 + Math.floor(r() * 4) * 3.8 : this.#h(d, r, 1);
        if (Math.abs(zm) < 1e9) this.#tower(x, a, x + w - (r() < .3 ? 1.5 : 0), b, h, r, row ? 1 : -1);
        x += w;
      }
    }
  }
  #h(d, r, k) {
    const base = 15 + r() * 19;
    let h = base + d * 235 * Math.pow(r(), 1.7) * k;
    if (d > .7 && r() < .07) h += 90 + r() * 60;
    return Math.round(h / 3.8) * 3.8;
  }

  // One lot. Low lots are often shared by a run of narrow fronts, each with a height and a colour of its own.
  #tower(x0, z0, x1, z1, h, r, side) {
    const w = x1 - x0, q = rng(Math.floor(x0 * 17 + z0 * 5 + h) + 77);
    if (h < 42 && w > 19 && q() < (x0 > 1500 ? .3 : .46)) {
      const n = Math.min(4, Math.max(2, Math.round(w / (8 + q() * 4)))), cut = [x0]; for (let k = 1; k < n; k++) cut.push(x0 + w * (k + (q() - .5) * .22) / n); cut.push(x1);
      for (let k = 0; k < n; k++) this.#raise(cut[k], z0, cut[k + 1], z1, snap(h + Math.round((q() - .5) * 4) * 3.8), r, side, 'row'); return;
    }
    this.#raise(x0, z0, x1, z1, h, r, side);
  }
  // a parapet round a flat top, and under it, if the front asks for one, a bracketed cornice
  #cap(a, b, c, e, t, color, ornate, ins = 0) {
    if (ornate) for (const [lo, hi, k, s] of [[-1.34, -1.2, .12, 0], [-1.0, -.24, .34, S.CORNICE], [-.24, .14, .62, 0]]) { const L = a <= this.lot[0] + .1 || ins > k + .2 ? k : -.02, R = c >= this.lot[1] - .1 || ins > k + .2 ? k : -.02; this.box(a - L, t + lo, b - k, c + R, t + hi, e + k, color, s, { near: true, solid: k > .5 }); }
    for (const [p, q, u, v] of [[a, b, c, b + .3], [a, e - .3, c, e], [a, b + .3, a + .3, e - .3], [c - .3, b + .3, c, e - .3]]) this.box(p, t, q, u, t + .62, v, color, 0, { near: true });
  }
  // beds, shrubs and a low rail on a terrace: [a,b]-[c,e] is the terrace, less the box that stands on it
  #garden(a, b, c, e, y, r) {
    if (c - a < 2.2 || e - b < 2.2) return; const lx = c - a > e - b, n = Math.max(1, Math.floor((lx ? c - a : e - b) / 5.5));
    for (let k = 0; k < n; k++) { if (r() < .25) continue; const t = (k + .5) / n, x = lx ? a + (c - a) * t : (a + c) / 2, z = lx ? (b + e) / 2 : b + (e - b) * t, hx = lx ? 1.7 : Math.min(.75, (c - a) / 2 - .5), hz = lx ? Math.min(.75, (e - b) / 2 - .5) : 1.7; if (hx < .3 || hz < .3) continue;
      this.box(x - hx, y, z - hz, x + hx, y + .5, z + hz, 0x5a4a3b, 0, { near: true }); this.box(x - hx + .08, y + .5, z - hz + .08, x + hx - .08, y + .56, z + hz - .08, 0x3f5a28, S.GRASS, { near: true, solid: false }); if (r() < .6) this.tree(x, z, .2 + r() * .1, y + .4); }
  }
  // balconies up one face: a slab and a rail on every floor
  #balconies(a, c, z, s, y0, y1, color, gap) {
    const W = c - a, n = Math.max(1, Math.round(W / 11)); for (let y = Math.ceil(y0 / 3.8) * 3.8; y < Math.min(y1 - 3, 96); y += 3.8) for (let k = 0; k < n; k++) { if ((Math.round(y / 3.8) + k) % gap) continue; const p = a + W * k / n + 1.1, q = a + W * (k + 1) / n - 1.1, Z = z + s * 1.45;
      this.box(p, y - .2, Math.min(z, Z), q, y, Math.max(z, Z), 0xb9b5ab, 0, { near: true }); this.box(p, y, Math.min(Z, Z - s * .06), q, y + 1, Math.max(Z, Z - s * .06), color, 0, { near: true }); }
  }
  #raise(x0, z0, x1, z1, h, r, side, row) {
    const w = x1 - x0, d = z1 - z0, m = Math.min(w, d), tall = h > 60, seed = Math.floor(r() * 997), P = [], far = x0 > 1500 && this.density((x0 + x1) / 2, (z0 + z1) / 2) < .1;
    const add = (a, b, c, e, y0, y1, style, color, cap = 0, sd = seed) => { if (y1 > y0 + .1) P.push({ a, b, c, e, y0, y1, style, color, cap, sd }); };
    const kind = row ? pick(r, ['walk', 'walk', 'walk', 'arcade', 'stone']) : tall ? (h < 84 ? pick(r, ['slab', 'grid', 'deco', 'resi', 'stone', 'resi', 'setback']) : pick(r, ['slab', 'slab', 'deco', 'deco', 'cross', 'shift', 'grid', 'resi', 'bundle', 'split']))
      : far ? pick(r, ['walk', 'walk', 'stone', 'court']) : pick(r, ['walk', 'walk', 'arcade', 'arcade', 'court', 'court', 'stone', 'pent', 'resi', 'grid']);
    const open = w > 13 && m > 13 && r() < (tall ? .16 : .1); let style = S.PUNCHED, color, top, ornate = false, pent = null;
    const glass = pick(r, [...STEEL, ...STEEL, ...BRONZE]), stone = pick(r, STONE), brick = pick(r, BRICK), base = snap(Math.max(11.4, Math.min(h * .2, 26)));
    if (kind === 'walk') { style = S.WALKUP; color = pick(r, [...BRICK, ...BRICK, ...STONE]); add(x0, z0, x1, z1, 0, h, style, color, 2); }
    else if (kind === 'stone') { color = r() < .5 ? stone : brick; if (h > 74) { add(x0, z0, x1, z1, 0, base, style, color, 2); add(x0 + 2.5, z0 + 2.5, x1 - 2.5, z1 - 2.5, base, h, style, color, 2); } else add(x0, z0, x1, z1, 0, h, style, color, 2); }
    else if (kind === 'arcade') { style = S.ARCADE; color = pick(r, IRON); h = Math.min(h, 34.2); add(x0, z0, x1, z1, 0, h, style, color, 2); }
    else if (kind === 'court') { // two wings round a light court open to the street
      color = r() < .7 ? brick : stone; if (w < 21 || h < 19) add(x0, z0, x1, z1, 0, h, style, color, 2); else { const g = w * (.12 + r() * .06), dp = d * (.3 + r() * .15), mx = (x0 + x1) / 2, zc = side > 0 ? z1 - dp : z0 + dp; add(x0, z0, x1, z1, 0, 7.6, style, color, 1); add(x0, side > 0 ? z0 : zc, x1, side > 0 ? zc : z1, 7.6, h, style, color, 2); for (const [p, q] of [[x0, mx - g], [mx + g, x1]]) add(p, side > 0 ? zc : z0, q, side > 0 ? z1 : zc, 7.6, h, style, color, 2); top = [x0, side > 0 ? z0 : zc, x1, side > 0 ? zc : z1]; pent = [mx - g, side > 0 ? zc : z0, mx + g, side > 0 ? z1 : zc, 7.6]; } }
    else if (kind === 'pent') { style = r() < .5 ? S.WALKUP : S.PUNCHED; color = pick(r, [...BRICK, ...STONE]); const t = snap(h * .8), i = Math.min(3.6, m * .16); add(x0, z0, x1, z1, 0, t, style, color, 2); add(x0 + i, z0 + i, x1 - i, z1 - i, t, t + (h > 26 ? 7.6 : 3.8), S.CURTAIN, pick(r, STEEL), 1, 20 + seed % 9); pent = [x0 + .4, side > 0 ? z1 - i : z0 + .4, x1 - .4, side > 0 ? z1 - .4 : z0 + i, t]; }
    else if (kind === 'resi') { style = S.RESI; color = seed / 10 % 4 >= 2 ? brick : pick(r, WHITE); const i = tall ? 1.8 : 0; if (tall) add(x0, z0, x1, z1, 0, 7.6, S.PUNCHED, stone, 1); add(x0 + i, z0 + i, x1 - i, z1 - i, tall ? 7.6 : 0, h, style, color, 1); const g = 1 + seed % 2, rail = pick(r, [0x39454a, 0x8fa3a6, 0xc9c6bd, 0x2a2f31]); this.#balconies(x0 + i, x1 - i, side > 0 ? z1 - i : z0 + i, side, 7.6, h, rail, g); if (tall && r() < .6) this.#balconies(x0 + i, x1 - i, side > 0 ? z0 + i : z1 - i, -side, 11.4, h, rail, g); }
    else if (kind === 'grid') { style = S.GRID; color = pick(r, CONCRETE); const i = tall ? 2 + r() * 2 : 0; if (tall) add(x0, z0, x1, z1, 0, 11.4, style, color, 1); add(x0 + i, z0 + i, x1 - i, z1 - i, tall ? 11.4 : 0, h, style, color, 1); }
    else if (kind === 'setback') { style = S.CURTAIN; color = glass; const n = 3, t = [0, .45, .76, 1].map(k => snap(h * k)); t[0] = 0; for (let k = 0; k < n; k++) { const i = k * m * .08; add(x0 + i, side > 0 ? z0 + i * .4 : z0 + i, x1 - i, side > 0 ? z1 - i : z1 - i * .4, t[k], t[k + 1], style, color, 1); } pent = [x0 + .5, side > 0 ? z1 - m * .08 : z0 + .5, x1 - .5, side > 0 ? z1 - .5 : z0 + m * .08, t[1]]; }
    else if (kind === 'deco') { // stepped stone: wide shoulders, a shaft with its corners cut away, and a crown in small steps
      style = S.DECO; color = pick(r, [...STONE, 0xa8886a, 0x8c6f5c]); ornate = true; const s = m * .055, y = [0, base, snap(h * .4), snap(h * .86), snap(h * .94), h], n = m * .12; add(x0, z0, x1, z1, 0, y[1], style, color, 1); add(x0 + s, z0 + s, x1 - s, z1 - s, y[1], y[2], style, color, 1);
      const a = x0 + 2.2 * s, b = z0 + 2.2 * s, c = x1 - 2.2 * s, e = z1 - 2.2 * s; add(a + n, b, c - n, e, y[2], y[3], style, color, 1); add(a, b + n, c, e - n, y[2], y[3] - 7.6, style, color, 1); add(a + n + s, b + n * .6, c - n - s, e - n * .6, y[3], y[4], style, color, 1); add(a + n + 2 * s, b + n * .6 + s, c - n - 2 * s, e - n * .6 - s, y[4], y[5], style, color, 1);
      if (h > 120 && r() < .75) { const H = 16 + h * .12 * (.6 + r()), X = (x0 + x1) / 2, Z = (z0 + z1) / 2, R = Math.min(c - a, e - b) * .12; this.needles.push([X, h, Z, H, R, seed % 3]); for (let k = 0; k < 4; k++) { const q = R * (1 - k * .24); this.solid(X - q, h + H * k * .13, Z - q, X + q, h + H * (k + 1) * .13, Z + q); } this.solid(X - .3, h + H * .5, Z - .3, X + .3, h + H, Z + .3); top = [0, 0, 1, 1]; } }
    else if (kind === 'cross') { // glass with notched corners, and gardens where the arms stop short
      style = S.CURTAIN; color = glass; const i = 1.5 + r() * 2, n = m * .2, a = x0 + i, b = z0 + i, c = x1 - i, e = z1 - i, t = snap(h * (.74 + r() * .14)); add(x0, z0, x1, z1, 0, base, style, color, 1); add(a + n, b, c - n, e, base, h - 5.7, style, color, 1); add(a, b + n, c, e - n, base, t, style, color, 1); add(a + n + .5, b + .5, c - n - .5, e - .5, h - 5.7, h, S.LOUVRE, 0x7c8588, 1); pent = [a + .5, b + n + .5, a + n - .5, e - n - .5, t]; top = [a + n, b, c - n, e]; }
    else if (kind === 'shift') { // blocks set one on another, each pushed off the last, with a dark neck between
      style = S.CURTAIN; const n = h > 150 ? 4 : 3, i = 3.2, o = 2.7; let y = 0; for (let k = 0; k < n; k++) { const t = snap(h * (k + 1) / n), dx = [0, 1, -1, 1][k] * o, dz = [0, -1, 1, 0][k] * o * .8; if (k) { add(x0 + i + o + 2, z0 + i + o + 2, x1 - i - o - 2, z1 - i - o - 2, y, y + 3.8, S.RIBBON, 0x4a5052); y += 3.8; } add(x0 + (k ? i : 0) + dx, z0 + (k ? i : 0) + dz, x1 - (k ? i : 0) + dx, z1 - (k ? i : 0) + dz, y, t, style, k % 2 ? glass : pick(r, STEEL), 1, (seed + k * 10) % 997); y = t; } const q = P[P.length - 1]; top = [q.a, q.b, q.c, q.e]; }
    else if (kind === 'bundle') { // tubes bound together, letting go one by one
      style = S.CURTAIN; color = pick(r, BRONZE); const i = 1.5, a = x0 + i, b = z0 + i, c = x1 - i, e = z1 - i, u = (c - a) / 3, v = (e - b) / 3, y = [base, snap(h * .45), snap(h * .7), snap(h * .88), h - 3.8]; add(x0, z0, x1, z1, 0, y[0], style, color, 1, 30 + seed % 9); const sd = 30 + seed % 9; add(a, b, c, e, y[0], y[1], style, color, 1, sd); add(a + u, b, c - u, e, y[1], y[3], style, color, 1, sd); add(a, b + v, a + u, e - v, y[1], y[2], style, color, 1, sd); add(c - u, b + v, c, e - v, y[1], y[3] - 7.6, style, color, 1, sd); add(a + u, b + v, c - u, e, y[3], y[4], style, color, 1, sd); add(a + u + .5, b + v + .5, c - u - .5, e - .5, y[4], h, S.LOUVRE, 0x4a4d4e, 1); top = [a + u, b + v, c - u, e]; }
    else if (kind === 'split') { // two slabs of unlike glass side by side
      style = S.CURTAIN; color = glass; const k = x0 + w * (.4 + r() * .2), t = snap(h * (.7 + r() * .15)), i = 1.6, g2 = pick(r, [...STEEL, 0xa8a49b]), L = r() < .5; add(x0, z0, x1, z1, 0, base, style, color, 1); add(x0 + i, z0 + i + (L ? 0 : 2), k, z1 - i - (L ? 0 : 2), base, L ? h : t, style, L ? color : g2, 1); add(k, z0 + i + (L ? 2 : 0), x1 - i, z1 - i - (L ? 2 : 0), base, L ? t : h, L ? S.GRID : style, L ? pick(r, CONCRETE) : color, 1, (seed + 10) % 997); top = L ? [x0 + i, z0 + i, k, z1 - i] : [k, z0 + i, x1 - i, z1 - i]; }
    else { // a clean slab on a podium, plant screened at the top
      style = r() < .72 ? S.CURTAIN : S.RIBBON; color = style === S.RIBBON ? pick(r, [...STONE, ...STEEL]) : glass; const i = 2 + r() * m * .1; add(x0, z0, x1, z1, 0, base, r() < .5 ? style : S.PUNCHED, r() < .5 ? color : stone, 1); add(x0 + i, z0 + i, x1 - i, z1 - i, base, h - 5.7, style, color, 1); add(x0 + i + .6, z0 + i + .6, x1 - i - .6, z1 - i - .6, h - 5.7, h, S.LOUVRE, 0x8b9294, 1); }
    const fc = P[0].color;
    if (open) this.#hollow(x0, z0, x1, z1, side, fc, r, h);
    let hi = P[0]; for (const p of P) { const y0 = open && p.y0 < 6 ? 6 : p.y0; if (p.y1 <= y0) continue; this.box(p.a, y0, p.b, p.c, p.y1, p.e, p.color, p.style, { seed: p.sd }); if (p.cap >= 0) { if (p.cap) this.#cap(p.a, p.b, p.c, p.e, p.y1, p.color, p.cap === 2, p.a - x0); if (p.y1 > hi.y1 || p.y1 === hi.y1 && (p.c - p.a) * (p.e - p.b) > (hi.c - hi.a) * (hi.e - hi.b)) hi = p; } }
    if (pent && pent[4] < 260) this.#garden(...pent, r);
    top ||= [hi.a, hi.b, hi.c, hi.e]; this.#roof(...top, hi.y1, r, tall, hi.style === S.LOUVRE ? 0x8b9294 : hi.color);
    this.buildings.push({ x: (top[0] + top[2]) / 2 || (x0 + x1) / 2, z: (top[1] + top[3]) / 2 || (z0 + z1) / 2, w, d, h: hi.y1, open, plain: P.length === 1 && style !== S.RESI, side }); if (top[2] === 1) { const q = this.buildings.at(-1); q.x = (hi.a + hi.c) / 2; q.z = (hi.b + hi.e) / 2; q.sharp = true; }
    const flats = P[0].style === S.WALKUP && seed % 10 < 3;   // facade.js asks the same of the same whole number, so a door never lands on a shop window
    if (!open) this.#front(x0, z0, x1, z1, side, r, tall, flats, fc); if (!open && !flats) this.box(x0 + (x0 <= this.lot[0] + .1 ? -.22 : .02), 4.3, z0 - .22, x1 + (x1 >= this.lot[1] - .1 ? .22 : -.02), 4.52, z1 + .22, 0x8f897c, 0, { near: true, solid: false });
    const va = Math.floor(seed / 10) % 4, one = P[0].y1 > 14 ? P[0] : null; if (one && (one.style === S.WALKUP || one.style === S.PUNCHED && !va)) { // air conditioners in a few windows
      const done = new Set(), r = rng(seed * 13 + 7), wk = one.style === S.WALKUP, cw = wk ? va > 2 ? 3.1 : 2.6 : 2.9, nx = Math.max(1, Math.floor(w / cw + .5)), top0 = Math.min(one.y1, 46), n = Math.floor(w * top0 / 190), sill = wk ? [.92, .92, .78, .85][va] : .78; for (let k = 0; k < n; k++) { const c = Math.floor(r() * nx), f = 2 + Math.floor(r() * (top0 / 3.8 - 2)), zf = side > 0 ? z1 : z0; if (f * 3.8 + 3 < one.y1 && Math.abs((c + .5) * w / nx - w / 2) > 3.2 && !done.has(c + ',' + f) && done.add(c + ',' + f)) { const X = x0 + (c + .5) * w / nx; this.chunk(X, zf).ac.push(X, f * 3.8 + sill, zf, side > 0 ? 0 : Math.PI); } } }
    if (P[0].style === S.WALKUP && w > 7 && h > 14 && h < 40 && r() < .5) this.#escape((x0 + x1) / 2, side > 0 ? z1 : z0, side, h);
  }

  // a neighbourhood square: four lawns behind stone kerbs, paths between, benches, trees, and something in the middle
  #square(x0, z0, x1, z1, r) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, N = { near: true }, st = 0xa79c8b, B = (a, b, c, e, y, h, col, s = 0, o = N) => this.box(a, y, b, c, y + h, e, col, s, o);
    for (const s of [-1, 1]) for (const f of [-1, 1]) { const a = Math.min(cx + s * 13, cx + s * ((x1 - x0) / 2 - 3)), c = Math.max(cx + s * 13, cx + s * ((x1 - x0) / 2 - 3)), b = Math.min(cz + f * 4, cz + f * ((z1 - z0) / 2 - 4)), e = Math.max(cz + f * 4, cz + f * ((z1 - z0) / 2 - 4));
      B(a, b, c, e, 0, .16, 0x4e6530, S.GRASS); for (const [p, q, u, v] of [[a - .3, b - .3, c + .3, b], [a - .3, e, c + .3, e + .3], [a - .3, b, a, e], [c, b, c + .3, e]]) B(p, q, u, v, 0, .34, st);
      for (let k = 0; k < 4; k++) this.tree(a + 5 + (c - a - 10) * (k + .5) / 4 + (r() - .5) * 4, b + 4 + r() * (e - b - 8), .85 + r() * .45, .1);
      for (let k = 0; k < 3; k++) { const X = a + (c - a) * (k + .5) / 3, Z = cz + f * 3.3; B(X - .95, Z - .22, X + .95, Z + .22, .4, .07, 0x6a4a30); B(X - .95, Z + f * .2 - .03, X + .95, Z + f * .2 + .03, .52, .4, 0x6a4a30); for (const q of [-.8, .8]) B(X + q - .04, Z - .2, X + q + .04, Z + .2, 0, .4, 0x2b3134); } }
    if (r() < .55) { for (const [h, R] of [[.2, 6.4], [.4, 5.9]]) B(cx - R, cz - R, cx + R, cz + R, 0, h, st); for (const [p, q, u, v] of [[-5.6, -5.6, 5.6, -5], [-5.6, 5, 5.6, 5.6], [-5.6, -5, -5, 5], [5, -5, 5.6, 5]]) B(cx + p, cz + q, cx + u, cz + v, .4, .45, 0xb9ab93); B(cx - 5, cz - 5, cx + 5, cz + 5, .4, .26, 0x2f5a60, S.CURTAIN, { near: true, seed: 3 }); B(cx - .8, cz - .8, cx + .8, cz + .8, .6, 1.5, st); B(cx - 1.9, cz - 1.9, cx + 1.9, cz + 1.9, 2.1, .3, 0xb9ab93); B(cx - .35, cz - .35, cx + .35, cz + .35, 2.4, 1.3, st); B(cx - .85, cz - .85, cx + .85, cz + .85, 3.7, .22, 0xb9ab93); }   // a fountain
    else { B(cx - 3.4, cz - 3.4, cx + 3.4, cz + 3.4, 0, .3, st); B(cx - 2.6, cz - 2.6, cx + 2.6, cz + 2.6, .3, .3, st); B(cx - 1.5, cz - 1.5, cx + 1.5, cz + 1.5, .6, 2.6, 0xb9ab93); B(cx - 1.8, cz - 1.8, cx + 1.8, cz + 1.8, 3.2, .3, st); B(cx - .75, cz - .75, cx + .75, cz + .75, 3.5, 7, 0xb9ab93); B(cx - .55, cz - .55, cx + .55, cz + .55, 10.5, 5, 0xb9ab93); B(cx - .3, cz - .3, cx + .3, cz + .3, 15.5, 1, 0xb08a42); }   // a column
    for (const s of [-1, 1]) for (const f of [-1, 1]) { const c = this.chunk(cx, cz); c.posts.push(cx + s * 10, 0, cz + f * 4.6, s * -Math.PI / 2); c.lamps.push(cx + s * 8.1, 6, cz + f * 4.6); }
  }
  // ---- buildings of note, one to a block. Curved and carved parts are modelled in landmarks.js to the same numbers.
  #mark(kind, x0, z0, x1, z1, r) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, B = (a, b, c, e, y0, y1, col, s, sd = 0, cap = 1) => { this.box(a, y0, b, c, y1, e, col, s, { seed: sd }); if (cap) this.#cap(a, b, c, e, y1, col, cap === 2, 5); }, done = (x, z, w, d, h) => this.buildings.push({ x, z, w, d, h, open: false, mark: kind });
    const sq = (hx, hz, y0, y1, col, s, sd, cap) => B(cx - hx, cz - hz, cx + hx, cz + hz, y0, y1, col, s, sd, cap);
    if (kind === 'needle') { // the Meridian: the tallest stone in the city
      const c = 0xc9bda4; sq(66, 30.5, 0, 19, c, S.DECO, 4); sq(44, 27, 19, 45.6, c, S.DECO, 4); sq(30, 24, 45.6, 98.8, c, S.DECO, 4); sq(20, 22, 98.8, 235.6, c, S.DECO, 4); sq(25, 15, 98.8, 220.4, c, S.DECO, 4); sq(17, 18, 235.6, 273.6, c, S.DECO, 4); sq(21, 11, 235.6, 258.4, c, S.DECO, 4); sq(13, 13, 273.6, 296.4, c, S.DECO, 4); sq(10, 10, 296.4, 311.6, c, S.DECO, 4); sq(7.5, 7.5, 311.6, 323, c, S.DECO, 4);
      this.needles.push([cx, 323, cz, 78, 5.4, 0]); for (let k = 0; k < 5; k++) { const q = 5.4 * (1 - k * .2); this.solid(cx - q, 323 + k * 8, cz - q, cx + q, 331 + k * 8, cz + q); } this.solid(cx - .4, 363, cz - .4, cx + .4, 401, cz + .4); done(cx - 36, cz, 132, 61, 45.6);
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) this.#garden(cx + s * (47 + k * 6), cz - 26, cx + s * (52 + k * 6), cz + 26, 19, r); return true;
    }
    if (kind === 'twins') { // two glass towers a street apart, tied by three bridges you can run across
      const g = 0x54707a; B(x0, z0, x1, z1, 0, 11.4, 0xb9ab93, S.PUNCHED, 30); for (const [s, h] of [[-1, 228], [1, 205.2]]) { const X = cx + s * 44; B(X - 17, cz - 22, X + 17, cz + 22, 11.4, h, g, S.CURTAIN, 11); B(X - 12, cz - 26, X + 12, cz + 26, 11.4, h - 19, g, S.CURTAIN, 11); B(X - 14, cz - 18, X + 14, cz + 18, h, h + 7.6, 0x7c8588, S.LOUVRE); this.#roof(X - 14, cz - 18, X + 14, cz + 18, h + 7.6, r, true, 0x7c8588); done(X, cz, 34, 52, h + 7.6); }
      for (const [y, z, w] of [[76, -8, 5], [121.6, 9, 5], [167.2, 0, 7]]) { this.box(cx - 27, y - 1.2, cz + z - w, cx + 27, y, cz + z + w, 0x9ba1a2, 0); this.box(cx - 27, y + 5.4, cz + z - w, cx + 27, y + 6.2, cz + z + w, 0x9ba1a2, 0); for (const s of [-1, 1]) { this.box(cx - 27, y, cz + z + s * w - .1, cx + 27, y + 1.1, cz + z + s * w + .1, 0x6f8b92, 0, { near: true }); this.prop(cx, y + 5.3, cz + z + s * (w - .8), 52, .08, .2, 0xffe2b0, S.GLOW); } for (let k = -4; k <= 4; k++) for (const s of [-1, 1]) this.box(cx + k * 6 - .16, y, cz + z + s * w - .16, cx + k * 6 + .16, y + 5.4, cz + z + s * w + .16, 0x9ba1a2, 0, { near: true }); }
      this.#garden(cx - 20, z0 + 6, cx + 20, z0 + 11, 11.4, r); this.#garden(cx - 20, z1 - 11, cx + 20, z1 - 6, 11.4, r); return true;
    }
    if (kind === 'stack') { // five glass boxes put down a little carelessly
      const T = [[0, 0, 34, 27, 26.6], [-7, 2, 27, 21, 49.4], [8, -3, 25, 19, 45.6], [-4, 4, 22, 17, 41.8], [6, -1, 19, 15, 38]]; let y = 0; B(x0, z0, cx - 40, z1, 0, 19, 0xa8a49b, S.GRID, 12); B(cx + 40, z0, x1, z1, 0, 26.6, 0xa8a49b, S.GRID, 12); this.#roof(x0, z0, cx - 40, z1, 19, r, false, 0xa8a49b);
      T.forEach(([dx, dz, hx, hz, h], k) => { if (k) { B(cx - 9, cz - 8, cx + 9, cz + 8, y, y + 5.7, 0x3a4144, S.RIBBON, 3, 0); y += 5.7; } B(cx + dx - hx, cz + dz - hz, cx + dx + hx, cz + dz + hz, y, y + h, [0x5a6f7c, 0x6d7d80, 0x4d6570, 0x5d7a78, 0x50606e][k], S.CURTAIN, [1, 12, 21, 13, 2][k]); y += h; }); const [dx, dz, hx, hz] = T[4]; this.#roof(cx + dx - hx, cz + dz - hz, cx + dx + hx, cz + dz + hz, y, r, true, 0x5a6f7c); done(cx + dx, cz + dz, 68, 54, y); return true;
    }
    if (kind === 'square') { // Crossway: plain blocks that carry the screens
      for (const [a, c, s] of [[x0, cx - 2, -1], [cx + 2, x1, 1]]) { const h = snap(56 + r() * 60), seed = Math.floor(r() * 997); B(a, z0, c, z1, 0, 22.8, 0x7f7d79, S.PUNCHED, seed); B(a + 5, z0 + 5, c - 5, z1 - 5, 22.8, h, pick(r, STEEL), S.CURTAIN, seed); this.#roof(a + 5, z0 + 5, c - 5, z1 - 5, h, r, true, 0x8b9294); done((a + c) / 2, cz, c - a, z1 - z0, h);
        const scr = (p, q, u, v, y, H) => { this.box(p, y, q, u, y + H, v, 0x15181a, S.SCREEN, { seed: Math.floor(r() * 900) }); }, X = s < 0 ? a : c, f = s; scr(Math.min(X, X + f * .5), z0 + 3, Math.max(X, X + f * .5), z0 + 27, 6, 14); scr(Math.min(X, X + f * .5), z1 - 26, Math.max(X, X + f * .5), z1 - 4, 5.6, 9); const Y = s < 0 ? a + 5 : c - 5; scr(Math.min(Y, Y + f * .6), cz - 12, Math.max(Y, Y + f * .6), cz + 12, 27, Math.min(26, h - 32));
        for (const [z, q] of [[z0, -1], [z1, 1]]) { scr(a + 8, Math.min(z, z + q * .5), a + 34, Math.max(z, z + q * .5), 6, 12); scr(a + 40, Math.min(z, z + q * .5), a + 54, Math.max(z, z + q * .5), 5.6, 15); } }
      return true;
    }
    if (kind === 'frame') { // still going up: bare floors, columns, a core, and a crane over the lot
      const c = 0xa39f96, F = 4.4, n = 19, hx = 21, hz = 20; for (let k = 1; k <= n; k++) { const e = k > n - 2 ? 9 : 0; this.box(cx - hx, k * F - .32, cz - hz, cx + hx - e, k * F, cz + hz, c, 0); }
      for (const X of [-19.5, -6.5, 6.5, 19.5]) for (const Z of [-18.5, -6, 6, 18.5]) this.box(cx + X - .4, 0, cz + Z - .4, cx + X + .4, (X > 12 ? n - 2 : n) * F + (X + Z > 20 ? 1.6 : 2.4), cz + Z + .4, c, 0);
      this.box(cx - 4, 0, cz - 4, cx + 4, n * F + 7, cz + 4, 0x8f8b83, 0); for (let k = 1; k < n - 4; k++) for (const s of [-1, 1]) if ((k * 7 + s) % 5 > 1) this.box(cx - hx + .1, k * F + .02, cz + s * (hz - .12) - .05, cx + hx - .1, k * F + F - .34, cz + s * (hz - .12) + .05, 0x54707a, S.CURTAIN, { seed: 1 });
      for (let k = 1; k <= n; k += 1) { const e = k > n - 2 ? 9 : 0; for (const [p, q, u, v] of [[cx - hx, cz - hz, cx + hx - e, cz - hz + .06], [cx - hx, cz + hz - .06, cx + hx - e, cz + hz], [cx - hx, cz - hz, cx - hx + .06, cz + hz], [cx + hx - e - .06, cz - hz, cx + hx - e, cz + hz]]) this.box(p, k * F + .95, q, u, k * F + 1.05, v, 0xd9822b, 0, { near: true, solid: false }); }
      for (const [a, b, c2, e] of [[x0, z0, x1, z0 + .1], [x0, z1 - .1, x1, z1], [x0, z0, x0 + .1, z1], [x1 - .1, z0, x1, z1]]) for (const [p, q] of a === c2 - .1 || c2 - a < 1 ? [[b, cz - 4], [cz + 4, e]] : [[a, cx - 5], [cx + 5, c2]]) c2 - a < 1 ? this.box(a, 0, p, c2, 2.4, q, 0x2f6b5e, 0, { near: true }) : this.box(p, 0, b, q, 2.4, e, 0x2f6b5e, 0, { near: true });
      const X = cx + 30, Z = cz + 10, H = n * F + 26; this.marks.push({ kind: 'crane', x: X, z: Z, h: H }); this.solid(X - 1, 0, Z - 1, X + 1, H + 3, Z + 1); this.solid(X - 52, H, Z - .7, X + 16, H + 1.7, Z + .7); this.solid(X + 11, H - 2.6, Z - 1.2, X + 16, H, Z + 1.2);
      for (const [a, b, s, q] of [[-50, -14, 3, 1], [-46, -14, 3, 1], [-48, 14, 2.5, 1], [44, -20, 3, 0]]) { this.prop(cx + a, 0, cz + b, s * 2, 2.6, 2.4, q ? 0x3c5d74 : 0xb5662c, 0, true); } for (let k = 0; k < 9; k++) this.loose.push([['crate', 'barrel', 'cone'][k % 3], cx - 36 + k * 1.7, cz - 18 + (k % 4) * 2, 0, k]); this.lot2 = 1; done(cx - 12, cz, 42, 40, n * F); return true;
    }
    if (kind === 'station') { // Union Yard: a hall with doors on both streets, open right through
      const st = 0xc4b79d, hx = 46, hz = 25, t = 2.4, Y = 23, I = S.INSIDE; this.marks.push({ kind: 'station', x: cx, z: cz });
      for (const s of [-1, 1]) { this.box(cx + s * (hx - t / 2) - t / 2, 0, cz - hz, cx + s * (hx - t / 2) + t / 2, Y, cz + hz, st, 0); { const q = cx + s * (hx - t - .05); this.box(q - .05, 0, cz - hz + t, q + .05, Y, cz + hz - t, 0xd8ccb2, I, { solid: false }); this.box(q - .09, 0, cz - hz + t, q + .09, 1.3, cz + hz - t, 0x6f6a5c, I, { near: true, solid: false }); } const Z = cz + s * (hz - t / 2), W = (a, b, y0, y1) => { this.box(cx + a, y0, Z - t / 2, cx + b, y1, Z + t / 2, st, 0); const q = Z - s * (t / 2 + .05); this.box(cx + a, y0, q - .05, cx + b, y1, q + .05, 0xd8ccb2, I, { solid: false }); }; let p = -hx + t; for (let k = -2; k <= 2; k++) { const a = k * 16 - 4.6, b = k * 16 + 4.6; W(p, a, 0, Y); W(a, b, 17.4, Y); if (Math.abs(k) === 2) W(a, b, 0, 1.4); this.solid(cx + a, Math.abs(k) === 2 ? 1.4 : 8.7, Z - .3, cx + b, 17.4, Z + .3); p = b; } W(p, hx - t, 0, Y);
        for (let k = -2; k <= 3; k++) for (const o of [-1.1, 1.1]) this.solid(cx + k * 16 - 8 + o - .8, 0, cz + s * (hz + 1.6) - .8, cx + k * 16 - 8 + o + .8, 17, cz + s * (hz + 1.6) + .8); this.solid(cx - hx, 17, cz + s * (hz + 1.5) - 1.5, cx + hx, Y, cz + s * (hz + 1.5) + 1.5); this.box(cx - hx - 1, Y, cz + s * (hz + .6) - 2.4, cx + hx + 1, Y + 1.2, cz + s * (hz + .6) + 2.4, st, S.CORNICE); }
      this.box(cx - hx + 1, 0, cz - hz + 1, cx + hx - 1, .06, cz + hz - 1, 0xb3a68f, I, { near: true }); for (const s of [-1, 1]) this.box(cx - hx, Y, Math.min(cz + s * 18.4, cz + s * (hz - 1)), cx + hx, Y + .8, Math.max(cz + s * 18.4, cz + s * (hz - 1)), st, 0);
      for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI, b = (k + 1) / 14 * Math.PI, z0 = Math.cos(b) * 19, z1 = Math.cos(a) * 19, y0 = Math.sin(a) * 11, y1 = Math.sin(b) * 11, lo = Math.min(y0, y1), hi = Math.max(y0, y1); this.solid(cx - hx + 1, Y + .8 + lo - .2, cz + z0 - .3, cx + hx - 1, Y + .8 + hi, cz + z1 + .3); } for (const s of [-1, 1]) this.solid(cx + s * (hx - 1.5) - .5, Y + .8, cz - 17, cx + s * (hx - 1.5) + .5, Y + 9, cz + 17);
      this.heights.push(cx - hx, cz - 17, cx + hx, cz + 17, Y + 7); for (let k = -3; k <= 3; k++) { for (const q of [-1, 1]) { this.prop(cx + k * 12, Y - 7, cz + q * 9, .04, 14, .04, 0x2b3134, I); this.prop(cx + k * 12, Y - 7.9, cz + q * 9, 1.5, .9, 1.5, 0xffe2b0, S.GLOW); this.prop(cx + k * 12, Y - 7, cz + q * 9, 1.8, .12, 1.8, 0x3a2f1c, I); } }
      this.prop(cx, 0, cz, 5, 1.15, 5, 0x6a4a30, I, true); this.prop(cx, 1.15, cz, 5.4, .1, 5.4, 0xc9b88f, I, true); this.prop(cx, 1.25, cz, .5, 2.4, .5, 0xb08a42, I, true); for (const s of [-1, 1]) { this.prop(cx + s * (hx - 2.7), 5.5, cz, .3, 5, 26, 0x15181a, S.SCREEN, true); for (let k = -1; k <= 1; k++) for (const q of [-1, 1]) { this.prop(cx + s * 22 + k * 9, .42, cz + q * 9, 5, .1, .7, 0x6a4a30, I, true); this.prop(cx + s * 22 + k * 9, .5, cz + q * 9, 5, .55, .08, 0x6a4a30, I, true); for (const o of [-2.2, 2.2]) this.prop(cx + s * 22 + k * 9 + o, 0, cz + q * 9, .1, .42, .6, 0x2b3134, I, false); } }
      for (const s of [-1, 1]) { this.#raise(s < 0 ? x0 : cx + hx + 3, z0, s < 0 ? cx - hx - 3 : x1, z1, 22.8, r, 1); } done(cx, cz, 92, 50, Y + 8); return true;
    }
    if (kind === 'museum') { // the City Museum: steps, a columned porch, long wings and a green dome
      const st = 0xcfc5b0, Z = cz - 8; this.marks.push({ kind: 'museum', x: cx, z: Z }); this.box(cx - 62, 0, Z - 20, cx + 62, 3, Z + 20, st, 0); for (const s of [-1, 1]) { this.box(Math.min(cx + s * 24, cx + s * 60), 3, Z - 18, Math.max(cx + s * 24, cx + s * 60), 17, Z + 18, st, 0); this.#cap(Math.min(cx + s * 24, cx + s * 60), Z - 18, Math.max(cx + s * 24, cx + s * 60), Z + 18, 17, st, true, 5); this.#roof(Math.min(cx + s * 34, cx + s * 58), Z - 16, Math.max(cx + s * 34, cx + s * 58), Z + 16, 17, r, false, st); }
      { const I = S.INSIDE, w = 0xcdbfa2, Y = 18.4, a = cx - 24, c = cx + 24, b = Z - 18, e = Z + 16, t = .9; for (const [p, q, u, v] of [[a, b, c, b + t], [a, b + t, a + t, e - t], [c - t, b + t, c, e - t]]) this.box(p, 3, q, u, 21, v, st, 0); for (const [p, q, y0] of [[a, cx - 2, 3], [cx + 2, c, 3], [cx - 2, cx + 2, 11.6]]) this.box(p, y0, e - t, q, 21, e, st, 0); this.box(a, Y, b, c, 21, e, st, 0, { solid: true });
        for (const [p, q, u, v, y0] of [[a + t, b + t, c - t, b + t + .1, 3], [a + t, b + t, a + t + .1, e - t, 3], [c - t - .1, b + t, c - t, e - t, 3], [a + t, e - t - .1, cx - 2, e - t, 3], [cx + 2, e - t - .1, c - t, e - t, 3], [cx - 2, e - t - .1, cx + 2, e - t, 11.6]]) { this.box(p, y0, q, u, Y, v, w, I, { solid: false }); if (y0 < 5) this.box(p - .03, 3, q - .03, u + .03, 4.4, v + .03, 0x3b4b48, I, { near: true, solid: false }); }
        this.box(a + t, 2.99, b + t, c - t, 3.05, e, 0xb9ad98, I, { near: true }); this.box(a + t, Y - .12, b + t, c - t, Y, e - t, 0xe4dac4, I, { solid: false }); for (let k = -3; k <= 3; k++) this.box(cx + k * 6.6 - .22, Y - .6, b + t, cx + k * 6.6 + .22, Y - .1, e - t, 0xc9b994, I, { solid: false }); for (let k = -1; k <= 1; k++) this.box(a + t, Y - .5, Z - 1 + k * 9 - .2, c - t, Y - .1, Z - 1 + k * 9 + .2, 0xc9b994, I, { solid: false });
        for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const X = cx + s * 15.5, q = Z - 13 + k * 8; this.box(X - .75, 3, q - .75, X + .75, Y, q + .75, 0xe0d5bd, I); this.box(X - 1, 3, q - 1, X + 1, 3.9, q + 1, 0xa79c88, I); this.box(X - 1, Y - 1.4, q - 1, X + 1, Y - .5, q + 1, 0xc9b994, I, { solid: false }); }
        // what stands in the hall is modelled in museum.js. Here is what it is to a body
        const Q = (a, b, c, d, h, y = 3) => this.solid(cx + a, y, Z + b, cx + c, y + h, Z + d); Q(-8.5, -4, 8.5, 2, .5); Q(-6.3, -1.9, -5.5, .2, 2.4, 3.5); Q(3.2, -1.9, 4.2, .2, 2.4, 3.5); for (const s of [-1, 1]) { for (const z of [-9, -1, 7]) Q(s * 19.6 - .75, z - 1.25, s * 19.6 + .75, z + 1.25, 2.25); Q(s * 11 - .7, 9.3, s * 11 + .7, 10.7, 1.2); Q(s * 11 - .3, 9.7, s * 11 + .3, 10.3, 2, 4.2); Q(s * 9 - 1.3, 5.1, s * 9 + 1.3, 5.9, .48); Q(s * 9 - 1.3, -9.4, s * 9 + 1.3, -8.6, .48); }
        Q(-1.7, -13.6, 1.7, -10.2, 1); Q(-1.15, -13.05, 1.15, -10.75, 2.6, 4); Q(-12.6, -14.6, -9.8, -11.8, 3.3); Q(9.8, -14.6, 12.6, -11.8, 1); this.rooms3 = 1; }
      this.#cap(cx - 24, Z - 18, cx + 24, Z + 16, 21, st, true, 5); for (let k = 0; k < 8; k++) this.box(cx - 22 - k * .0, 0, Z + 20, cx + 22, 3 - k * .375, Z + 20.5 + k * .5, 0xb9af9b, 0, { near: true });
      for (let k = 0; k < 8; k++) { const X = cx - 19.25 + k * 5.5; this.solid(X - .8, 3, Z + 19 - .8, X + .8, 17, Z + 19 + .8); } this.solid(cx - 22, 17, Z + 16, cx + 22, 19.6, Z + 20.2); for (let k = 0; k < 6; k++) this.solid(cx - 22 + k * 3.4, 19.6 + k * .95, Z + 14, cx + 22 - k * 3.4, 20.55 + k * .95, Z + 20.2); this.heights.push(cx - 22, Z + 16, cx + 22, Z + 20, 22);
      const R = 11.5; this.solid(cx - R, 21.6, Z - R - 1, cx + R, 29.5, Z + R - 1); for (let k = 0; k < 7; k++) { const q = R * Math.sqrt(1 - ((k + .5) / 7) ** 2) * .96; this.solid(cx - q, 29.5 + k * 1.75, Z - 1 - q, cx + q, 31.25 + k * 1.75, Z - 1 + q); } this.solid(cx - 1.3, 41, Z - 2.3, cx + 1.3, 46, Z + .3); this.heights.push(cx - 9, Z - 10, cx + 9, Z + 8, 38); done(cx - 46, Z, 124, 40, 17);
      for (const s of [-1, 1]) { this.box(Math.min(cx + s * 26, cx + s * 64), 0, Z + 24, Math.max(cx + s * 26, cx + s * 64), .05, z1 - .5, 0x4e6530, S.GRASS, { near: true, solid: false }); for (let k = 0; k < 3; k++) this.tree(cx + s * (33 + k * 12), Z + 30, .8); } return true;
    }
    return false;
  }

  #front(x0, z0, x1, z1, side, r, tall, flats, color) {
    const z = side > 0 ? z1 : z0, w = x1 - x0, N = { near: true, solid: false }; for (let k = tall ? 1 : Math.max(1, Math.round(w / 12)); k--;) if (r() < .6) r(); r = rng(Math.floor(x0 * 31 + z0 * 7) + 3);   // keep the city's own dice where they were
    if (flats) { // a stoop: steps, rails, a door with a lamp over it
      const n = Math.max(1, Math.round(w / 16)); for (let k = 0; k < n; k++) { const cx = x0 + w * (k + .5) / n, c = pick(r, [0x16281f, 0x1a1512, 0x161d29, 0x2b1a12, 0x231310]); for (let q = 0; q < 4; q++) this.box(cx - 1.1, q * .2, Math.min(z, z + side * (1.5 - q * .32)), cx + 1.1, q * .2 + .2, Math.max(z, z + side * (1.5 - q * .32)), 0x7d766a, 0, { near: true }); this.prop(cx, .8, z + side * .08, 1.9, 2.9, .22, 0xa39b8a); if (!this.mode) this.stoops.push([cx + this.ox, z, side, 1, c]); this.glows.push([cx, 2.9, z + side * 1.3, .3]); }
      return;
    }
    const n = tall ? 1 : Math.max(1, Math.round(w / 12)); for (let k = 0; k < n; k++) if (r() < .4) { const cx = x0 + w * (k + .5) / n, W = Math.min(7, w / n - 2), c = pick(r, AWNING); if (!this.mode) this.awnings.push([cx + this.ox, z, side, W, c]); }
  }
  #escape(cx, z, side, h) {
    const I = 0x23272a; for (let y = 5; y < h - 3; y += 3.8) {
      { const up = y + 3.8 < h - 3 ? Math.floor(y / 3.8) % 2 ? 1 : -1 : 0; this.chunk(cx, z)[up ? (up * side > 0 ? 'escA' : 'escB') : 'escC'].push(cx, y, z, side > 0 ? 0 : Math.PI); } this.solid(cx - 2.5, y - .05, Math.min(z, z + side * 1.45), cx + 2.5, y + .05, Math.max(z, z + side * 1.45)); this.solid(cx - 2.5, y, Math.min(z + side * 1.38, z + side * 1.46), cx + 2.5, y + .98, Math.max(z + side * 1.38, z + side * 1.46)); 
    }
  }
  #roof(x0, z0, x1, z1, y, r, tall, color) {
    const w = x1 - x0, d = z1 - z0, C = this.chunk((x0 + x1) / 2, (z0 + z1) / 2);
    if (w < 8 || d < 8) return;
    // a stair head, a tank or a mast, and between them the machinery every roof collects, each in a square of its own
    const used = [], sx = x0 + w * .2 + 2, sz = z0 + d * .3 + 2; this.box(sx - 2, y, sz - 2, sx + 2, y + 2.8, sz + 2, color, 0, { near: true }); this.box(sx - 2.2, y + 2.8, sz - 2.2, sx + 2.2, y + 3, sz + 2.2, 0x4a4b49, 0, { near: true }); C.head.push(sx, y, sz + 2, 0); used.push([sx, sz + .6, 3.4]); for (let k = 0; k < 12; k++) r();
    if (!tall && r() < .4) { const X = x0 + w * .72, Z = z0 + d * .65, k = .9 + r() * .35; C.tanks.push(X, y, Z, k); used.push([X, Z, 2.6 * k]); this.solid(X - 1.7 * k, y + 2.6 * k, Z - 1.7 * k, X + 1.7 * k, y + 6.6 * k, Z + 1.7 * k); for (const a of [-1.2, 1.2]) for (const b of [-1.2, 1.2]) this.solid(X + a * k - .15, y, Z + b * k - .15, X + a * k + .15, y + 2.6 * k, Z + b * k + .15); }
    if (y > 170 && r() < .6) {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, m = 18 + r() * 34; used.push([cx, cz, 5]);
      this.box(cx - 3, y, cz - 3, cx + 3, y + m * .3, cz + 3, 0x6e7a80, 0);
      this.box(cx - .5, y + m * .3, cz - .5, cx + .5, y + m, cz + .5, 0xb8bdbd, 0);
      this.prop(cx, y + m, cz, .9, .9, .9, 0xff4a2a, S.GLOW);
    }
    const u = rng(Math.floor(x0 * 7 + z0 * 13 + y) + 11), n = Math.min(9, 2 + Math.floor(w * d / 90)); for (let k = 0; k < n; k++) for (let q = 0; q < 8; q++) {
      const t = u(), [kind, R, H, hx, hz] = t < .3 ? ['hvac', 1.7, 1.45, 1.25, .8] : t < .48 ? ['sky', 1.5, .5, 1, .7] : t < .84 ? ['vent', .7, .95, .2, .2] : ['dish', .9, .3, .35, .35], X = x0 + 1.3 + R + u() * (w - 2.6 - 2 * R), Z = z0 + 1.3 + R + u() * (d - 2.6 - 2 * R); if (w < 2.6 + 2 * R || d < 2.6 + 2 * R || used.some(([a, b, c]) => Math.hypot(a - X, b - Z) < c + R)) continue; used.push([X, Z, R]); C[kind].push(X, y, Z, u() < .5 ? 0 : Math.PI); this.solid(X - hx, y, Z - hz, X + hx, y + H, Z + hz); break; }
    if (w > 14 && u() < .5) { const zz = z0 + d * .86; if (!used.some(([, b, c]) => Math.abs(b - zz) < c + .4)) { this.box(x0 + 1.5, y + .18, zz - .22, x1 - 1.5, y + .62, zz + .22, 0x8b9091, 0, { near: true }); for (let x = x0 + 2.5; x < x1 - 2; x += 3) this.prop(x, y, zz, .1, .18, .5, 0x4c5152); } }
  }

  // a real room: walls with openings, furniture, lights, and a lift to the roof
  #hollow(x0, z0, x1, z1, side, color, r, roofY) {
    { // keep the room a human size: anything beyond it stays solid building
      const W = 15 + r() * 6, D = 13 + r() * 6, mid = (x0 + x1) / 2, seed = Math.floor(r() * 900); if (x1 - x0 > W + 6) { const a = mid - W / 2, b = mid + W / 2; this.box(x0, 0, z0, a, 6, z1, color, S.PUNCHED, { seed }); this.box(b, 0, z0, x1, 6, z1, color, S.PUNCHED, { seed }); x0 = a; x1 = b; }
      if (z1 - z0 > D + 3) { if (side > 0) { this.box(x0, 0, z0, x1, 6, z1 - D, color, S.PUNCHED, { seed }); z0 = z1 - D; } else { this.box(x0, 0, z0 + D, x1, 6, z1, color, S.PUNCHED, { seed }); z1 = z0 + D; } }
    }
    this.stats.enterable++;
    const t = .5, h = 6, I = S.INSIDE, zf = side > 0 ? z1 : z0, zb = side > 0 ? z0 : z1;
    const wall = pick(r, [0xcfc3a8, 0x9fb3a6, 0xd8b98e, 0xa9b6bd, 0xc79a86]);
    const F = (a, b, y0, y1, c = color, s = 0) => this.box(a, y0, Math.min(zf, zf - side * t), b, y1, Math.max(zf, zf - side * t), c, s);
    { const a = side > 0 ? z0 + t : z0 + t, b = z1 - t; this.box(x0, 0, a, x0 + t, h, b, wall, I); this.box(x1 - t, 0, a, x1, h, b, wall, I); }
    this.box(x0, 0, Math.min(zb, zb + side * t), x1, h, Math.max(zb, zb + side * t), wall, I);
    const cx = (x0 + x1) / 2, dw = 2.2;
    F(x0, x1, 4.2, h); F(x0, cx - dw, 0, .7); F(cx + dw, x1, 0, .7);
    F(cx - dw - .5, cx - dw, 0, 4.2); F(cx + dw, cx + dw + .5, 0, 4.2); F(x0, x0 + 1, 0, 4.2); F(x1 - 1, x1, 0, 4.2);
    this.box(x0 + t, 0, z0 + t, x1 - t, .06, z1 - t, pick(r, [0x8b6a48, 0x59605f, 0xb3a68f]), I, { near: true });
    this.box(cx - dw - 1, 4.4, zf + side * .1 - .15, cx + dw + 1, 5.6, zf + side * .1 + .15, pick(r, AWNING), S.GLOW, { near: true, solid: false });
    const room = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0) / 2, a: [Math.floor(r() * 1e9), x0 + 1.2, z0 + 1.2, x1 - 1.2, z1 - 1.2, .06, side] }; this.rooms.push(room); this.mode = 'solid'; this.#furnish(...room.a); this.mode = null;
    if (roofY > 24) {
      const lx = x0 + 2.4, lz = zb + side * 1.2;
      this.prop(lx, 0, lz, 2.4, 3, .5, 0xb9a26a, I);
      this.prop(lx, 3.1, lz + side * .3, .8, .25, .1, 0xffc95e, S.GLOW);
      this.points.push({ kind: 'lift', label: 'Lift to roof', x: lx, y: 0, z: lz + side * 1.6, to: null, bx: (x0 + x1) / 2, bz: (z0 + z1) / 2 });
    }
    this.people.push([cx + (x1 - x0) * .2, 0, (z0 + z1) / 2, r() * 6.28, r()]);
  }

  deco(kind, x, y, z, yaw = 0) { if (this.mode === 'draw') (this.sink.decor[kind] ||= []).push(x, y, z, yaw); }
  // Rooms are laid out once for their colliders and dressed again, from the same seed, only when someone is near enough to see in.
  dress(room) { this.mode = 'draw'; this.sink = { box: [], decor: {} }; this.#furnish(...room.a); this.mode = null; return this.sink; }
  // Rooms. `side` is where the street is; zb is the back wall and `F(t)` walks from back (0) to front (1).
  #furnish(seed, x0, z0, x1, z1, y, side) {
    const r = rng(seed), w = x1 - x0, d = z1 - z0, I = S.INSIDE, G = S.GLOW, P = (...a) => this.prop(...a), D = (...a) => this.deco(...a), zb = side > 0 ? z0 : z1, cx = (x0 + x1) / 2, F = t => zb + side * d * t, back = side > 0 ? 0 : Math.PI;
    const kind = pick(r, ['cafe', 'grocer', 'lobby', 'gallery', 'arcade', 'bookshop', 'diner', 'florist', 'cafe', 'bookshop']);
    const wood = 0x7a4f2f, dark = 0x3a281c, cream = 0xe9dfc8, brass = 0xb9a26a, tint = pick(r, [0x2f6b5e, 0x7b3650, 0x37597a, 0xa04a2c, 0x5f7f4a]);
    // shared trim: panelling, picture rail, cornice, ceiling joists, pendant lamps
    for (const x of [x0 - .62, x1 + .62]) { P(x, y, (z0 + z1) / 2, .08, 1.05, d + 1, tint, I); P(x, y + 1.05, (z0 + z1) / 2, .14, .07, d + 1, cream, I); P(x, y + 5.75, (z0 + z1) / 2, .22, .2, d + 1, cream, I); for (let k = 0; k <= Math.floor(d / 1.4); k++) P(x, y + .1, z0 + k * 1.4, .12, .9, .09, cream, I); }
    P(cx, y, zb - side * .62, w + 1.2, 1.05, .08, tint, I); P(cx, y + 1.05, zb - side * .62, w + 1.2, .07, .14, cream, I); P(cx, y + 5.75, zb - side * .62, w + 1.2, .2, .22, cream, I);
    for (let k = 0; k < Math.floor(d / 3.2); k++) P(cx, y + 5.7, z0 + 1.6 + k * 3.2, w + 1.4, .28, .24, wood, I); for (let a = 0; a < Math.max(2, Math.floor(w / 4)); a++) for (let b = 0; b < Math.max(2, Math.floor(d / 6)); b++) D('pendant', x0 + w * (a + .5) / Math.max(2, Math.floor(w / 4)), y + 5.7, z0 + d * (b + .5) / Math.max(2, Math.floor(d / 6)), 0);
    D('plant', x0 + .3, y, F(.95), r() * 6); D('plant', x1 - .3, y, F(.95), r() * 6);
    const shelfOf = (x, z, W, n, goods) => { P(x, y, z, W, .08, .5, dark, I); for (let q = 0; q <= n; q++) P(x, y + .1 + q * .55, z, W, .05, .46, wood, I); for (const s of [-1, 1]) P(x + s * W / 2, y, z, .06, n * .55 + .2, .5, dark, I, true); this.solid(x - W / 2, y, z - .25, x + W / 2, y + n * .55, z + .25); for (let q = 0; q < n; q++) for (let u = -W / 2 + .1; u < W / 2 - .12;) { const g = goods(r); if (r() < .93) P(x + u + g[0] / 2, y + .15 + q * .55, z + side * .04, g[0], g[1], g[2], g[3], I); u += g[0] + g[4]; } };
    const counter = (x, z, W) => { P(x, y, z, W, 1, .8, tint, I, true); for (let k = 0; k < Math.floor(W / .9); k++) P(x - W / 2 + .45 + k * .9, y + .14, z + side * .41, .7, .7, .03, cream, I); P(x, y + 1, z, W + .12, .07, .95, cream, I); P(x - W * .32, y + 1.07, z, .42, .3, .36, 0x2b3134, I); P(x - W * .32, y + 1.34, z + side * -.05, .34, .22, .05, 0x7fc4c0, G); };
    if (kind === 'cafe' || kind === 'diner') {
      const W = Math.min(w * .6, 8), x = cx + w * .1; counter(x, F(.24), W); P(x + W * .1, y + 1.07, F(.24), .8, .5, .5, 0xb9bfc0, I); P(x + W * .1, y + 1.57, F(.24), .86, .06, .56, brass, I); for (const s of [-1, 1]) P(x + W * .1 + s * .2, y + 1.2, F(.24) + side * .27, .06, .2, .06, 0x2b3134, I); P(x + W * .36, y + 1.07, F(.24), .9, .36, .55, 0xbfd6d6, I); for (let k = 0; k < 5; k++) P(x + W * .36 - .32 + k * .16, y + 1.1, F(.24) + side * .29, .12, .1, .03, pick(r, [0xc98f4a, 0x8a4f2a, 0xe9c98a]), I);
      shelfOf(x, zb - side * .28, W, 3, r => [.1 + r() * .05, .16 + r() * .26, .14, pick(r, [0x2f6b5e, 0xb9a26a, 0xe9dfc8, 0x7b3650, 0x37597a]), .05]); P(x, y + 2.5, zb - side * .5, W * .8, 1.5, .08, 0x1d2a28, I); for (let k = 0; k < 6; k++) P(x - W * .3 + (k % 3) * W * .3, y + 3.5 - Math.floor(k / 3) * .55, zb - side * .44, W * .2, .07, .02, cream, I); for (let k = 0; k < Math.floor(W / 1.1); k++) D('stool', x - W / 2 + .6 + k * 1.1, y, F(.24) + side * .95, 0);
      if (kind === 'diner') for (let k = 0; k < Math.floor(d / 3); k++) { const z = z0 + 1.6 + k * 3; if (Math.abs(z - F(.24)) < 1.8) continue; const a = x0 + .9; P(a, y, z - 1.05, 1.5, .48, .6, tint, I, true); P(a, y + .48, z - 1.3, 1.5, .75, .16, tint, I); P(a, y, z + 1.05, 1.5, .48, .6, tint, I, true); P(a, y + .48, z + 1.3, 1.5, .75, .16, tint, I); P(a, y + .74, z, 1.4, .06, .8, cream, I, true); P(a + .3, y, z, .1, .74, .1, 0x9aa3a5, I); P(a - .5, y + .8, z, .1, .18, .1, 0xc4502f, I); P(a - .5, y + .8, z + .14, .08, .15, .08, 0xe0a436, I); }
      const n = Math.max(3, Math.floor(w * d / 38)); const set = []; for (let k = 0; k < n; k++) { let a, b, ok = false; for (let q = 0; q < 14 && !ok; q++) { a = x0 + (kind === 'diner' ? 3.6 : 1.7) + r() * (w - (kind === 'diner' ? 5.3 : 3.4)); b = F(.5 + r() * .34); ok = set.every(([u, v]) => Math.hypot(u - a, v - b) > 2.5); } if (!ok) continue; set.push([a, b]); D('table', a, y, b); this.solid(a - .35, y, b - .35, a + .35, y + .76, b + .35); const t = r() * 6.28; for (let q = 0; q < 2 + (r() < .4); q++) { const g = t + q * (r() < .5 ? 3.14 : 2.1); D('seat', a + Math.sin(g) * .85, y, b + Math.cos(g) * .85, g + Math.PI); } P(a + .1, y + .76, b, .08, .1, .08, cream, I); if (r() < .6) P(a - .15, y + .76, b + .1, .07, .16, .07, tint, I); }
    } else if (kind === 'grocer') {
      counter(x1 - 2.4, F(.78), 3.2); for (let k = 0; k < Math.floor((w - 4) / 2.9); k++) { const a = x0 + 1.6 + k * 2.9; for (const z of [.3, .55]) { P(a, y, F(z), .1, 1.8, d * .2, dark, I); this.solid(a - .4, y, F(z) - d * .1, a + .4, y + 1.7, F(z) + d * .1); for (let q = 0; q < 4; q++) { P(a, y + .1 + q * .45, F(z), .8, .04, d * .2, 0xcfc6b2, I); for (let m = 0; m < Math.floor(d * .2 / .26); m++) for (const s of [-1, 1]) if (r() < .9) P(a + s * .24, y + .14 + q * .45, F(z) - d * .1 + .15 + m * .26, .2, .2 + r() * .16, .19, pick(r, AWNING), I); } } }
      for (let k = 0; k < 3; k++) { const a = x0 + 1.2 + k * 1.3; P(a, y, F(.86), 1.15, .7, .9, wood, I, true); for (let q = 0; q < 20; q++) P(a - .42 + (q % 5) * .21, y + .7 + (q % 3) * .03, F(.86) - .32 + Math.floor(q / 5) * .21, .15, .14, .15, [0xc4502f, 0xe0a436, 0x7d9a3f][k], I); } P(cx, y, zb - side * .2, w * .7, 2.3, .8, 0xd8dedc, I, true); for (let k = 0; k < Math.floor(w * .7 / 1.1); k++) { const a = cx - w * .35 + .55 + k * 1.1; P(a, y + .3, zb + side * .22, .95, 1.8, .04, 0x9fc4c4, I); for (let q = 0; q < 12; q++) P(a - .36 + (q % 4) * .24, y + .4 + Math.floor(q / 4) * .58, zb + side * .25, .14, .34, .02, pick(r, AWNING), I); }
    } else if (kind === 'bookshop') {
      const book = r => [.05 + r() * .05, .3 + r() * .14, .26, pick(r, [0x8d3f2c, 0x2f6b5e, 0x37597a, 0xc9973b, 0x6b3a52, 0xe9dcb8, 0x33413f]), .006]; shelfOf(cx, zb - side * .28, w * .82, 5, book); for (let k = 0; k < Math.floor(w / 5); k++) shelfOf(x0 + w * (k + .5) / Math.floor(w / 5), F(.34), 2.6, 3, book); counter(x1 - 2.2, F(.8), 2.8); P(cx - w * .2, y + .01, F(.68), 3.4, .02, 2.6, 0x7b3650, I); P(cx - w * .2, y + .03, F(.68), 2.8, .02, 2, 0xc9a56a, I); for (const s of [-1, 1]) D('armchair', cx - w * .2 + s * 1.1, y + .03, F(.68), s * -1.2 + back); D('table', cx - w * .2, y + .03, F(.72)); for (let k = 0; k < 4; k++) P(cx - w * .2, y + .79 + k * .05, F(.72), .26, .045, .2, pick(r, AWNING), I); P(cx + .6, y, F(.55), 1.8, .8, 1, wood, I, true); for (let k = 0; k < 9; k++) P(cx - .1 + (k % 3) * .55, y + .8, F(.55) - .3 + Math.floor(k / 3) * .3, .24, .04 + r() * .14, .18, pick(r, AWNING), I);
    } else if (kind === 'florist') {
      counter(cx, F(.3), Math.min(5, w * .5)); for (let k = 0; k < Math.floor(w / 1.5); k++) for (const [t, h] of [[.12, 1], [.5, .45], [.78, .3]]) { if (t > .4 && Math.abs(k - w / 3) < 1) continue; const a = x0 + .9 + k * 1.5; P(a, y, F(t), 1.2, h, .7, t < .2 ? wood : 0x8f9797, I, true); for (let q = 0; q < 3; q++) { const b = a - .38 + q * .38, c = pick(r, [0xe05a4a, 0xf0c24a, 0xf4ece0, 0xc46a9a, 0x7a6ac0, 0xf08a3a]); P(b, y + h, F(t), .26, .34, .26, 0x9fb0a6, I); for (let m = 0; m < 6; m++) { const u = b + (r() - .5) * .34, v = F(t) + (r() - .5) * .34, H = y + h + .44 + r() * .3; P(u, y + h + .3, v, .02, H - y - h - .3, .02, 0x4f7d3f, I); P(u, H, v, .12, .1, .12, c, I); } } if (t > .7 && r() < .5) D('plant', a, y + h, F(t) + side * .5, r() * 6); }
    } else if (kind === 'lobby') {
      counter(cx, F(.24), 5); for (const s of [-1, 1]) for (const q of [.34, .7]) { P(cx + s * w * .28, y, F(q), .8, 5.7, .8, 0xd9cfba, I, true); P(cx + s * w * .28, y, F(q), 1.1, .3, 1.1, cream, I); P(cx + s * w * .28, y + 5.2, F(q), 1.1, .35, 1.1, cream, I); } P(cx, y + 1.9, zb - side * .5, 6.4, 2.8, .12, brass, I); P(cx, y + 2.05, zb - side * .44, 6, 2.5, .1, tint, I); for (let k = 0; k < 7; k++) P(cx - 2.4 + k * .8, y + 2.3, zb - side * .37, .1, 1.9 - Math.abs(k - 3) * .35, .06, brass, I);
      P(cx, y + .01, F(.62), Math.min(6, w * .4), .02, d * .5, tint, I); P(cx, y + .02, F(.62), Math.min(5.4, w * .36), .02, d * .46, 0xc9a56a, I); for (const s of [-1, 1]) { for (const q of [.55, .72]) D('armchair', cx + s * w * .4, y, F(q), -s * Math.PI / 2); D('table', cx + s * w * .4, y, F(.635)); }
    } else if (kind === 'gallery') {
      for (let k = 0; k < Math.floor(w / 3); k++) { const a = x0 + 1.5 + k * 3, h = 1.3 + r() * .8, W = 1.4 + r() * .8; P(a, y + 1.7, zb - side * .52, W + .16, h + .16, .06, brass, I); P(a, y + 1.78, zb - side * .47, W, h, .05, cream, I); for (let q = 0; q < 7; q++) P(a + (r() - .5) * W * .6, y + 1.9 + r() * (h - .5), zb - side * .43, .15 + r() * W * .35, .06 + r() * .4, .02, pick(r, AWNING), I); P(a, y + 3.9, zb - side * .3, .5, .06, .12, 0xffe2b0, G); }
      for (let k = 0; k < 4; k++) { const a = x0 + w * (k + .5) / 4, b = F(.42 + (k % 2) * .25); P(a, y, b, .8, 1, .8, 0xf0ebe0, I, true); for (let q = 0; q < 5; q++) P(a + (r() - .5) * .16, y + 1 + q * .15, b + (r() - .5) * .16, .34 - q * .05, .15, .34 - q * .05, pick(r, [brass, tint, 0xe9dfc8]), I); } P(cx, y + .4, F(.8), 2.4, .1, .6, wood, I, true); for (const s of [-1, 1]) P(cx + s, y, F(.8), .1, .4, .5, dark, I);
    } else {
      const N = Math.floor(w / 1.6); for (let k = 0; k < N; k++) for (const row of [0, .42]) { if (row && k % 3 === 2) continue; const a = x0 + .9 + k * 1.6, b = F(row) + side * .3, c = pick(r, AWNING); P(a, y, b, .85, .95, .85, c, I, true); P(a, y + .95, b - side * .18, .85, 1.05, .5, c, I); P(a, y + .92, b + side * .22, .8, .09, .5, 0x23292b, I); P(a, y + 1.14, b + side * .085, .66, .56, .03, pick(r, [0x7fe0d0, 0xffc95e, 0xff7a4a, 0x9a8af0]), G); P(a, y + 1.85, b + side * .1, .8, .2, .04, pick(r, [0xffc95e, 0xf2ead8, 0xff9a6a]), G); P(a - .18, y + 1.01, b + side * .25, .05, .12, .05, 0xc4502f, I); for (let q = 0; q < 3; q++) P(a + .06 + q * .11, y + 1.01, b + side * .25, .06, .03, .06, 0xf2ead8, I); if (r() < .7) D('stool', a, y, b + side * 1, 0); }
      P(cx, y + .01, F(.7), w * .8, .02, d * .3, 0x37304a, I); for (let k = 0; k < 24; k++) P(cx + (r() - .5) * w * .76, y + .03, F(.7) + (r() - .5) * d * .27, .2 + r() * .3, .01, .1, pick(r, [0x7fe0d0, 0xffc95e, 0xc4502f]), I);
    }
  }

  #street(x0, z0, x1, z1, r, cx) {
    for (let k = 0; k < 4; k++) {                    // lamps
      const x = x0 + 12 + k * 42;
      for (const [z, s] of [[z0 + .8, -1], [z1 - .8, 1]]) { const c = this.chunk(x, z); c.posts.push(x, 0, z, s > 0 ? 0 : Math.PI); c.lamps.push(x, 6, z + s * 1.9); }
      if (r() < .55) this.tree(x + 14, z0 + 1.6, .55 + r() * .2);
      if (r() < .55) this.tree(x + 14, z1 - 1.6, .55 + r() * .2);
    }
    for (const z of [z0 + 18, z0 + 54]) for (const [x, s] of [[x0 + .8, -1], [x1 - .8, 1]]) { const c = this.chunk(x, z); c.posts.push(x, 0, z, s * Math.PI / 2); c.lamps.push(x + s * 1.9, 6, z); }
    { const u = rng(Math.round(x0 * 17 + z0 * 311) + 21); for (const [z, s] of [[z0 - 1.3, 1], [z1 + 1.3, -1]]) { const hy = x0 + 20 + u() * 100; if (u() < .8) this.chunk(hy, z).hydrants.push(hy, 0, z + s * 2, s > 0 ? Math.PI : 0); for (let x = x0 + 9; x < x1 - 8; x += 6.1) { const k = u(), c = u(), j = (u() - .5) * .5; if (u() > .62 || Math.abs(x - hy) < 4.6 || (x0 === 2355 && x > 2395 && x < 2424) || (x0 === 1995 && z0 === -171)) continue; const kind = k < .5 ? 0 : k < .85 ? 1 : 2, L = [2.33, 2.36, 2.8][kind], H = [1, 1.13, 2.5][kind], T = [1.48, 1.76, 0][kind]; this.parked.push([x + j, z, s, kind, c]); this.solid(x + j - L, 0, z - .93, x + j + L, H, z + .93); if (T) this.solid(x + j - 1.3, H, z - .78, x + j + 1.3, T, z + .78); } } if (u() < .5) this.chunk(x0, z0).mail.push(x0 + 5, 0, z0 + 1.2, Math.PI); if (u() < .5) this.chunk(x1, z1).mail.push(x1 - 5, 0, z1 - 1.2, 0); }
    this.chunk(x0, z0).signals.push(x0 + .7, 0, z0 + .7, 0); this.chunk(x1, z1).signals.push(x1 - .7, 0, z1 - .7, Math.PI);
    const q = rng(Math.round(x0 * 13 + z0 * 7919) + 99); { const u = rng(Math.round(x0 * 31 + z0 * 101) + 5), n = Math.floor(u() * 5); for (let k = 0; k < n; k++) { const s = u() < .5, k2 = ['crate', 'crate', 'barrel', 'bin', 'bin', 'cone', 'tyre', 'ball'][Math.floor(u() * 8)], x = x0 + 8 + u() * (x1 - x0 - 16), z = s ? z0 + 2.6 : z1 - 2.6; if (x0 !== 2355 || z0 !== -171) this.loose.push([k2, x, z, 0, u() * 6]); if (k2 === 'crate' && u() < .5) this.loose.push(['crate', x + .1, z, .86, u() * .6]); } }
    if (q() < .42) { const s = q() < .5, z = s ? z0 + 1.5 : z1 - 1.5, x = x0 + 20 + q() * 90, n = 2 + Math.floor(q() * 3); for (let k = 0; k <= n; k++) { const X = x + k * .9, C = this.chunk(x, z); C.racks.push(X, 0, z + .3, 0); this.solid(X - .025, .78, z - .01, X + .025, .84, z + .61); for (const e of [-.01, .59]) this.solid(X - .025, 0, z + e, X + .025, .78, z + e + .05); if (k < n) { C.bikes.push(X + .16, 0, z + .3 + (q() - .5) * .16, (s ? 0 : Math.PI) + (q() - .5) * .1); this.solid(X + .1, .1, z - .3, X + .22, .92, z + .9); } } }
    r(); r();
    if (r() < .3) { // a bus shelter, open to the avenue
      const X = x1 - 1.1, Z = (z0 + z1) / 2, B = (a0, b0, c0, a1, b1, c1) => this.solid(X + c0, b0, Z - a1, X + c1, b1, Z - a0); this.stops.push([X + this.ox, Z, 1, 1, 0, Math.PI / 2]); this.glows.push([X, 2.3, Z, 1]);
      B(-2.24, 0, -.74, 2.24, 2.5, -.66); B(-2.3, 0, -.68, -2.1, 2.5, .72); B(2.16, 0, -.7, 2.24, 2.5, .3); B(-1.72, 0, -.62, 1, .5, -.14); B(-2.44, 2.5, -.98, 2.44, 2.7, .77); B(2.71, 0, .91, 2.79, 3, .99); }
  }
  item(k, x, y, z, ry = 0, o = {}) { this.furniture.push({ k, x: x + this.ox, y, z, ry, ...o }); }
  tree(x, z, s = 1, y = 0) { x += this.ox; this.chunk(x, z).trees.push(x, y, z, s); }

  #park(x0, z0, x1, z1, r) {
    const lake = (x, z) => ((x + 60) / 190) ** 2 + ((z + 1300) / 150) ** 2 < 1.15;
    for (let k = 0; k < 34; k++) { const x = x0 + r() * AV, z = z0 + r() * ST; if (!lake(x, z) && Math.abs(Math.sin(x * .012 + z * .009)) > .16) this.tree(x, z, .9 + r() * .9); }
    for (let k = 0; k < 3; k++) { const x = x0 + 21 + r() * (AV - 46), z = z0 + 15 + r() * (ST - 30); if (!lake(x, z)) { this.prop(x, 0, z, 2, .45, .6, 0x7a5a3a, 0, true); this.prop(x + 3, 0, z, .14, 4, .14, 0x33413f); this.prop(x + 3, 4, z, .5, .5, .5, 0xffd9a0, S.GLOW); } }
    if (r() < .1) { const x = x0 + 90, z = z0 + 45; if (!lake(x, z)) { for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) this.prop(x + a, 0, z + b, .6, 4, .6, 0xd8cfbc, 0, true); this.box(x - 6.5, 4, z - 6.5, x + 6.5, 4.6, z + 6.5, 0x5f8a7c, 0); this.box(x - 4, 4.6, z - 4, x + 4, 5.8, z + 4, 0x5f8a7c, 0); } }
  }
  #shore(x0, z0, x1, z1, r, t) {
    for (let k = 0; k < 9; k++) { const x = x0 + r() * AV, z = z0 + r() * ST; if (isLand(x - 6, z) && isLand(x + 6, z) && !(t === 5 && Math.abs(z - BRIDGE.z) < 22)) this.tree(x, z, .7 + r() * .4); }
    if (t === 4 && r() < .35) {
      const x = x0 + 60 + r() * 50, z = z0 + 30 + r() * 20;
      if (isLand(x - 24, z) && isLand(x + 24, z)) for (let k = 0; k < 5; k++) { const c = pick(r, [0xb0502f, 0x2f6b5e, 0x37597a, 0xc99a3b]), y = k > 2 ? 2.6 : 0, a = x + (k % 3) * 3 - 3; this.box(a - 1.25, y, z - 6, a + 1.25, y + 2.6, z + 6, c, 0); }
    }
  }
  #piers() {
    const r = rng(77);
    for (let z = 700; z < 3000; z += 170) {
      const x = edge(WEST, z), L = 90 + r() * 70;
      this.box(x - L, -3, z - 11, x + 8, .3, z + 11, 0x7c6a55, 0);
      if (r() < .6) { this.box(x - L + 8, .3, z - 9, x - 16, 9, z + 9, pick(r, [0x9a4a35, 0x4f7a78, 0xb5a27c]), S.RIBBON, { seed: 3 }); this.box(x - L + 5, 9, z - 9.6, x - 14, 10, z + 9.6, 0x4c5557, 0); }
      this.solid(x - L, .3, z - 11, x - L + .3, 1, z + 11);
    }
  }

  #bridge() {
    const B = BRIDGE, dk = 0x6b777b;
    // Only what a body or a line can touch, and what casts a shadow. Everything you see is modelled in bridge.js to the same numbers.
    const F = (x0, y0, z0, x1, y1, z1) => { this.solid(x0, y0, z0, x1, y1, z1); if (y1 > 6) this.heights.push(x0, z0, x1, z1, y1); };
    this.box(B.x1, B.y - 2.2, B.z - B.half, B.x2, B.y - .02, B.z + B.half, dk, 0); this.solid(B.x1, B.y - .5, B.z - B.half, B.x2, B.y, B.z + B.half);
    for (const s of [-1, 1]) { this.solid(B.x1, B.y, B.z + s * B.half - .05, B.x2, B.y + 1.09, B.z + s * B.half + .05); this.solid(B.x1, B.y + 1.09, B.z + s * B.half - .065, B.x2, B.y + 1.245, B.z + s * B.half + .065); this.solid(B.x1, B.y - 7.5, B.z + s * 14.1 - .35, B.x2, B.y - 6.8, B.z + s * 14.1 + .35); }
    for (const x of [B.t1, B.t2]) {
      for (const s of [-1, 1]) { for (const [a, b, hx, hz] of BRIDGE_LEG) F(x - hx, a, B.z + s * 17 - hz, x + hx, b, B.z + s * 17 + hz); this.solid(x - 3.2, B.top, B.z + s * 17 - 2.7, x + 3.2, B.top + 3.6, B.z + s * 17 + 2.7); }
      for (const [y, h] of [[12, 6], [60, 6], [94, 6], [124, 8]]) F(x - 2.1, y, B.z - 14, x + 2.1, y + h, B.z + 14);
      this.solid(x - 10, -9, B.z - 26, x + 10, 3, B.z + 26); for (const s of [-1, 1]) this.prop(x, B.top + 13.6, B.z + s * 17, .5, .5, .5, 0xff5a30, S.GLOW);
    }
    // the two anchor houses, where the cables go to ground
    for (const [x, d] of [[B.x1, 1], [B.x2, -1]]) { const a = Math.min(x + 3 * d, x - 31 * d), b = Math.max(x + 3 * d, x - 31 * d); for (const s of [-1, 1]) { const p = B.z + s * 14.3, q = B.z + s * 22.3; F(a, -9, Math.min(p, q), b, 38.4, Math.max(p, q)); this.solid(a, 0, Math.min(B.z + s * 9.6, p), b, 30, Math.max(B.z + s * 9.6, p)); } this.solid(a, 25, B.z - 14, b, B.y - 5, B.z + 14); }
    // the approaches: stepped colliders along the ramps, solid walls at the foot, then arches on stone piers
    for (const [a, b] of [[B.x0, B.x1], [B.x3, B.x2]]) {
      const n = 150, at = (p, q, y0, y1, w = 12.4) => this.solid(Math.min(p, q), y0, B.z - w, Math.max(p, q), y1, B.z + w);
      for (let k = 0; k < n; k++) { const y = B.y * (k + 1) / n; at(a + (b - a) * k / n, a + (b - a) * (k + 1) / n, Math.max(-1, y - 2.2), y, B.half); }
      for (const s of [-1, 1]) for (let k = 0; k < 15; k++) { const x = a + (b - a) * (k + .5) / 15, y = B.y * (k + .5) / 15; this.solid(x - 15, y, B.z + s * B.half - .3, x + 15, y + 2, B.z + s * B.half + .3); }
      for (let k = 0; k < 6; k++) { const p = a + (b - a) * k / 20, q = a + (b - a) * (k + 1) / 20; at(p, q, -1, Math.max(.2, B.y * k / 20 - 1.9)); }
      for (let k = 3; k < 10; k++) { const x = a + (b - a) * k / 10, y = B.y * k / 10 - 2; F(x - 1.8, 0, B.z - 12.8, x + 1.8, y, B.z + 12.8); if (k > 8) continue; for (let i = 0; i < 9; i++) { const u = (i + .5) / 9, X = x + (b - a) / 10 * u, y0 = archY(a, b, k, u); at(X - 2.5, X + 2.5, y0, Math.max(y0 + .2, B.y * (k + u) / 10 - 1.8)); } }
    }
    // lamps along the kerb, and a string of lights on each cable
    for (let x = B.x0 + 40; x < B.x3 - 30; x += 37.5) for (const s of [-1, 1]) { const y = this.deckY(x); if (Math.abs(x - B.t1) < 6 || Math.abs(x - B.t2) < 6) continue; const c = this.chunk(x, B.z); c.posts.push(x, y, B.z + s * 13.2, s > 0 ? Math.PI : 0); c.lamps.push(x, y + 6, B.z + s * 11.3); }
    for (let x = B.x1 + 6; x < B.x2; x += 12.5) for (const s of [-1, 1]) this.chunk(x, B.z).lamps.push(x, this.cableY(x) + .7, B.z + s * 15);
  }
  deckY(x) { const B = BRIDGE; return B.y * Math.max(0, Math.min(1, x < B.x1 ? (x - B.x0) / (B.x1 - B.x0) : (B.x3 - x) / (B.x3 - B.x2))); }
  cableY(x) {
    const B = BRIDGE, lo = B.y + 7;
    if (x < B.t1) return lo - 6 + (B.top - lo + 6) * Math.pow(Math.max(0, (x - B.x1) / (B.t1 - B.x1)), 1.6);
    if (x > B.t2) return lo - 6 + (B.top - lo + 6) * Math.pow(Math.max(0, (B.x2 - x) / (B.x2 - B.t2)), 1.6);
    const u = (x - (B.t1 + B.t2) / 2) / ((B.t2 - B.t1) / 2);
    return lo + (B.top - lo) * u * u;
  }

  // a sash that opens: remembers its own collider
  opening(x0, x1, y0, y1, z, t = .1) { this.windows.push({ x0, x1, y0, y1, z, o: this.col.length }); this.solid(x0, y0, z - t, x1, y1, z + t); }
  // a wall with holes. axis 'z' runs along x at depth p0..p1; axis 'x' runs along z.
  wall(axis, p0, p1, a0, a1, y0, y1, holes, color, style, o) {
    // indoors each piece round a window is told where it sits in the whole wall, so the shading runs on across them
    const w = o; const put = (a, b, lo, hi) => { const o = style === S.INSIDE ? { ...w, seed: Math.round((lo - y0) * 100) * 1000 + Math.round((y1 - y0) * 100) } : w; if (b - a > .01 && hi - lo > .01) axis === 'z' ? this.box(a, lo, p0, b, hi, p1, color, style, o) : this.box(p0, lo, a, p1, hi, b, color, style, o); };
    let c = a0; for (const [a, b, lo, hi] of holes) { put(c, a, y0, y1); put(a, b, y0, lo); put(a, b, hi, y1); c = b; } put(c, a1, y0, y1);
  }
  // the row: narrow two-storey frame houses, each with its gable to the street
  #homeBlock(z0, r) {
    const W = 8.6, tone = [0x6d7a58, 0x9a6a62, 0x3f638c, 0xa89a72, 0x7c5f79, 0x5f7f7a, 0xa5754d, 0x8b8f93, 0x74503f]; let k = 0;
    for (const x of [2360.6, 2371, 2381.4, 2391.6, 2441.4, 2451.8, 2462.2, 2472.6, 2483, 2492.6]) if (x + W < 2501.5) this.#cottage(x, W, -140.5, -128, 1, tone[(k++ * 4 + 1) % 9], r, 20.4);
    for (let q = 0; q < 13; q++) this.#cottage(2360.6 + q * 10.6, W, z0 + 7.5, z0 + 19.5, -1, tone[(q * 4 + 3) % 9], r, 7.5);
  }
  #cottage(x, w, a, b, side, col, r, yard) {   // yard: how far the lawn may run before the pavement
    const f = side > 0 ? b : a, C = S.CLAP, N = { near: true, solid: false }, trim = 0xcfc9ba, dark = 0x2a2d30, seed = Math.floor(r() * 900), H = 6.9, mir = r() < .5 ? 1 : -1, cx = x + w / 2, zf = d => f + side * d, bx = (x0, y0, d0, x1, y1, d1, c, st = 0, o = N) => this.box(x0, y0, Math.min(zf(d0), zf(d1)), x1, y1, Math.max(zf(d0), zf(d1)), c, st, o);
    this.box(x, 0, a, x + w, H, b, col, C, { seed }); this.roofs.push({ axis: 'z', x0: x, x1: x + w, z0: a, z1: b, y: H, h: w * .56, over: .5, wall: col, col: pick(r, [0x35373a, 0x3b332e, 0x2f3638]), vent: side });
    // the front room steps forward under its own low gable
    const D = 1.7, h = 3; bx(x, 0, 0, x + w, h, D, col, C, { near: true, seed }); this.roofs.push({ axis: 'z', x0: x, x1: x + w, z0: Math.min(f, zf(D)), z1: Math.max(f, zf(D)), y: h, h: 1.15, over: .38, wall: col, col: 0x34363a, low: side });
    for (const q of [x, x + w]) { bx(q - .07, 0, D - .05, q + .07, h, D + .04, trim); bx(q - .07, h, -.06, q + .07, H, .04, trim); } bx(x - .02, 0, D, x + w + .02, .32, D + .05, 0x6d6a64);
    // windows: casing, sill, sash and lit curtains
    const win = (c, y, W, hh, d, n) => { bx(c - W / 2 - .13, y - .13, d - .02, c + W / 2 + .13, y + hh + .17, d + .05, trim); bx(c - W / 2 - .2, y - .2, d, c + W / 2 + .2, y - .11, d + .14, trim); bx(c - W / 2, y, d + .03, c + W / 2, y + hh, d + .075, 0xc9a56e, S.PANE, { ...N, seed: Math.floor(r() * 900) }); for (let q = 1; q < n; q++) bx(c - W / 2 + W * q / n - .03, y, d + .05, c - W / 2 + W * q / n + .03, y + hh, d + .1, trim); };
    win(cx, 4.35, 2.3, 1.75, 0, 2); const dx = cx - mir * w * .26, wx = cx + mir * w * .19; win(wx, .95, 2.9, 1.75, D, 4); for (let q = 0; q < 3; q++) bx(wx - 1.75 + q * .04, 2.98 - q * .1, D, wx + 1.75 - q * .04, 3.06 - q * .1, D + .28 + q * .14, dark);
    for (const s of [-1, 1]) for (const [y, hh] of [[1.2, 1.4], [4.6, 1.4]]) { const z = f - side * (3.2 + r() * 2), X = s > 0 ? x + w : x; this.box(X - .05, y - .12, z - .62, X + .05, y + hh + .12, z + .62, trim, 0, N); this.box(X - .07, y, z - .5, X + .07, y + hh, z + .5, 0xc9a56e, S.PANE, { ...N, seed: Math.floor(r() * 900) }); }
    // door with an oval light, lamps either side, steps and rails
    const dc = pick(r, [0xd8d3c6, 0x7d2f2a, 0xe3ddd0, 0x24404a]); bx(dx - .68, .5, D - .02, dx + .68, 2.88, D + .06, trim); bx(dx - .5, .5, D + .02, dx + .5, 2.7, D + .1, dc); this.roofs.push({ oval: [dx, 1.74, zf(D + .1)], side, frame: dc === 0xd8d3c6 || dc === 0xe3ddd0 ? 0xb9b2a2 : 0xe2ddcf }); bx(dx + .36, 1.45, D + .1, dx + .43, 1.52, D + .17, 0xb9a26a);
    for (const s of [-1, 1]) { bx(dx + s * .98 - .07, 1.98, D, dx + s * .98 + .07, 2.36, D + .16, dark); bx(dx + s * .98 - .055, 2.03, D + .04, dx + s * .98 + .055, 2.28, D + .19, 0xffca86, S.GLOW); this.glows.push([dx + s * .98, 2.1, zf(D + .45), .55]); }
    for (let q = 0; q < 3; q++) bx(dx - .85, 0, D, dx + .85, .5 - q * .17, D + .75 + q * .3, 0x7a756b, 0, { near: true }); for (const s of [-1, 1]) { bx(dx + s * .82 - .03, .5, D + .1, dx + s * .82 + .03, 1.45, D + .16, trim); bx(dx + s * .82 - .03, 0, D + 1.28, dx + s * .82 + .03, 1.05, D + 1.34, trim); for (let q = 0; q < 5; q++) bx(dx + s * .82 - .035, 1.36 - q * .085, D + .12 + q * .24, dx + s * .82 + .035, 1.43 - q * .085, D + .38 + q * .24, trim); }
    // downpipe, bins, path, grass and a hedge under the window
    const px = mir > 0 ? x + w - .34 : x + .34, pc = 0x5c5a54; bx(px - .04, .32, D + .02, px + .04, h - .3, D + .1, pc); bx(px - .04, h + .75, .02, px + .04, H - .25, .1, pc); for (let q = 0; q < 2; q++) { const u = cx + mir * (w / 2 - .34 - q * .72), c = [0x1f3142, 0x24382c][q]; bx(u - .28, .06, D + .5, u + .28, .92, D + 1.1, c, 0, { near: true }); bx(u - .31, .92, D + .45, u + .31, 1, D + 1.13, c); }
    bx(dx - .75, 0, D + 1.3, dx + .75, .025, yard + (yard > 9 ? .6 : 0), 0x8a847a); bx(x - .4, 0, D, Math.min(2501, x + w + .4), .018, yard, 0x4e6530, S.GRASS); for (let q = 0; q < 3; q++) this.tree(wx - 1.1 + q * 1.1, zf(D + .7), .16 + r() * .05); if (r() < .6) this.tree(x + (mir > 0 ? 1.6 : w - 1.6), zf(yard > 9 ? 8 + r() * 6 : 5), yard > 9 ? .6 + r() * .3 : .42 + r() * .12); this.box(cx - mir * 2.2 - .45, H + 1, f - side * 8 - .4, cx - mir * 2.2 + .45, H + w * .56 + .7, f - side * 8 + .4, 0x6e4a3c, 0, { near: true });
    this.buildings.push({ x: cx, z: (a + b) / 2, w, d: b - a, h: H, open: false });
  }
  // two real storeys: hall and stairs in the middle, living room and laundry west, kitchen east, bedrooms and bath above
  // Next door: the same rooms in other colours, for whoever is playing with you. Everything it adds is moved along the street.
  #second() {
    const L = ['roofs', 'panes', 'points', 'glows', 'loose', 'windows', 'buildings', 'doors'], n = L.map(k => this[k].length); this.ox = NEXT; this.#house(1); this.ox = 0; const A = this[L[0]];
    L.forEach((k, i) => { for (const q of this[k].slice(n[i])) { if (k === 'panes') { if (q[0] === 'z') { q[2] += NEXT; q[3] += NEXT; } else q[1] += NEXT; } else if (k === 'glows') q[0] += NEXT; else if (k === 'loose') q[1] += NEXT; else for (const e of ['x', 'x0', 'x1']) if (q[e] !== undefined) q[e] += NEXT; if (k === 'roofs' && q.meet) q.meet = { ...q.meet, x: q.meet.x + NEXT }; } });
  }
  #house(two = 0) {
    const { x0, x1, z0, z1, up: U } = HOUSE, I = S.INSIDE, G = S.GLOW, sid = two ? 0xd3b56b : 0x7fa6c4, trim = 0xe2ddcf, xm = 2411.95, ze = -128.2, wood = 0x7a5a3a, dark = 0x3c2d20, cream = 0xe9dcb8, teal = 0x2f6b5e, rust = 0xb5532f, gold = 0xd9a03c, navy = 0x37597a, iron = 0x33413f, r = rng(77123), hues = [teal, rust, gold, navy, cream, 0x7b3650, 0x5f7f4a];
    const N = { near: true, solid: false }, P = (x, y, z, a, b, c, col, st = I, solid = false) => this.prop(x, y, z, a, b, c, col, st, solid), hl = 2408.15, hr = 2411.65, sx = 2410.3, sz = -128.5, se = -136;
    const pane = (ax, p, a, b, lo, hi) => { this.panes.push([ax, p, a, b, lo, hi]); ax === 'z' ? this.solid(a, lo, p - .06, b, hi, p + .06) : this.solid(p - .06, lo, a, p + .06, hi, b); const m = (a + b) / 2, h = hi - lo; for (const q of [a, m, b]) ax === 'z' ? P(q, lo, p, q === m ? .06 : .14, h, .23, trim) : P(p, lo, q, .33, h, q === m ? .06 : .14, trim); for (const y of [lo - .07, (lo + hi) / 2, hi - .07]) ax === 'z' ? P(m, y, p, b - a + .2, y > lo && y < hi - .2 ? .06 : .14, .22, trim) : P(p, y, m, .32, y > lo && y < hi - .2 ? .06 : .14, b - a + .2, trim); };
    // outer walls, one storey at a time, with painted liners inside
    const S1 = [[2403.4, 2407, .9, 2.9], [2408.5, 2410.2, 0, 2.7], [2413, 2416.6, .9, 2.9]], S2 = [[2404.4, 2405.8, 4.9, 6.5], [2408.75, 2410.05, 5.1, 6.9], [2413.9, 2415.7, 5.1, 6.7]], B1 = [[2412.6, 2416.2, 1.3, 2.9]], B2 = [[2403.6, 2405.6, 5.7, 6.9], [2413, 2416.6, 5.1, 6.9]], W1 = [[-133, -129, .9, 2.9]], W2 = [[-133.6, -130, 5.1, 6.9]];
    const lin1 = two ? 0xd3dbc9 : 0xdcd3bb, lin2 = two ? 0xe0cbb6 : 0xb7c9c6, w0 = this.windows.length;
    for (const [lo, hi, f, b, w, l] of [[0, U, S1, B1, W1, lin1], [U, 7.8, S2, B2, W2, lin2]]) {
      const C = S.CLAP, fw = f.filter(q => q[0] < xm), fe = f.filter(q => q[0] > xm), we = w.map(q => [q[0], Math.min(q[1], -129.4), q[2], q[3]]);
      this.wall('z', z1 - .25, z1, x0, xm, lo, hi, fw, sid, C); this.wall('z', ze - .25, ze, xm, x1, lo, hi, fe, sid, C); this.wall('x', hr + .06, xm, ze - .25, z1 - .25, lo, hi, [], sid, C); this.wall('z', z0, z0 + .25, x0, x1, lo, hi, b, sid, C); this.wall('x', x0, x0 + .25, z0 + .25, z1 - .25, lo, hi, w, sid, C); this.wall('x', x1 - .25, x1, z0 + .25, ze - .25, lo, hi, we, sid, C);
      this.wall('z', z1 - .3, z1 - .25, x0 + .25, hr, lo, hi, fw, l, I, N); this.wall('z', ze - .3, ze - .25, xm, x1 - .25, lo, hi, fe, l, I, N); this.wall('z', z0 + .25, z0 + .3, x0 + .25, x1 - .25, lo, hi, b, l, I, N); this.wall('x', x0 + .25, x0 + .3, z0 + .25, z1 - .25, lo, hi, w, l, I, N); this.wall('x', x1 - .3, x1 - .25, z0 + .25, ze - .25, lo, hi, we, l, I, N);
      for (const [a, c, y, t] of w) pane('x', x0 + .12, a, c, y, t); for (const [a, c, y, t] of we) pane('x', x1 - .12, a, c, y, t); for (const [a, c, y, t] of b) pane('z', z0 + .12, a, c, y, t);
    }
    pane('z', z1 - .12, 2403.4, 2407, .9, 2.9); pane('z', ze - .12, 2413, 2416.6, .9, 2.9); 
    this.opening(2404.4, 2405.8, 4.9, 6.5, z1 - .12, .05); this.opening(2408.75, 2410.05, 5.1, 6.9, z1 - .12, .05); this.opening(2413.9, 2415.7, 5.1, 6.7, ze - .12, .05); for (const w of this.windows.slice(w0)) { w.sash = true; for (const x of [w.x0 + .02, w.x1 - .02]) P(x, w.y0, w.z, .05, w.y1 - w.y0, .23, trim); P((w.x0 + w.x1) / 2, w.y1 - .03, w.z, w.x1 - w.x0, .05, .23, trim); P((w.x0 + w.x1) / 2, w.y0 - .02, w.z, w.x1 - w.x0, .03, .25, trim); }
    this.doors.push({ i: two, x0: 2408.5, x1: 2410.2, y0: 0, y1: 2.7, z: z1 - .12, open: false, o: this.col.length }); this.solid(2408.5, 0, z1 - .15, 2410.2, 2.7, z1 - .09); this.points.push({ kind: 'door', door: two, label: 'Open the door', x: 2409.35, y: .3, z: z1 + .1 });
    this.box(2408.5, 0, z1 - .25, 2410.2, .3, z1, 0x8a7f6c, 0, { near: true }); this.box(2408.55, .3, z1 - .22, 2410.15, .315, z1 - .02, 0xb9a26a, 0, N); this.box(2408.24, 0, z1 - .72, 2410.24, .17, z1 - .31, wood, I);   // the sill the door closes on, level with the porch, and a step down into the hall
    // corner boards, water table, casings, chimney
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [xm, z1], [x1, ze]]) this.box(x - .1, 0, z - .1, x + .1, 7.8, z + .1, trim, 0, N); this.box(x0 - .03, 0, z1 - .02, 2408.4, .34, z1 + .04, 0x77736b, 0, N); this.box(xm, 0, ze - .02, x1 + .03, .34, ze + .04, 0x77736b, 0, N);
    const cas = (a, b, lo, hi, z, w = .13) => { this.box(a - w, hi, z, b + w, hi + .18, z + .07, trim, 0, N); this.box(a - w - .06, lo - .12, z, b + w + .06, lo, z + .14, trim, 0, N); for (const q of [a - w, b]) this.box(q, lo, z, q + w, hi, z + .06, trim, 0, N); };
    cas(2403.4, 2407, .9, 2.9, z1); cas(2404.4, 2405.8, 4.9, 6.5, z1); cas(2408.75, 2410.05, 5.1, 6.9, z1); cas(2413, 2416.6, .9, 2.9, ze); cas(2413.9, 2415.7, 5.1, 6.7, ze); this.box(2408.32, .3, z1, 2408.5, 2.7, z1 + .07, trim, 0, N); this.box(2410.2, .3, z1, 2410.38, 2.7, z1 + .07, trim, 0, N); this.box(2408.32, 2.7, z1, 2410.38, 2.92, z1 + .08, trim, 0, N);
    this.box(x0 + .26, 7.6, z0 + .26, xm, 7.78, z1 - .26, 0xf1ebdc, I); this.box(xm, 7.6, z0 + .26, x1 - .26, 7.78, ze - .26, 0xf1ebdc, I); this.roofs.push({ axis: 'z', x0, x1: xm, z0, z1, y: 7.8, h: 5.6, over: .6, wall: sid, col: 0x373b40, vent: 1, cut: ze }, { axis: 'x', meet: { x: xm, k: 5.6 / ((xm - x0) / 2), over: .6 }, x0: xm, x1, z0, z1: ze, y: 7.8, h: 3.2, over: .5, wall: sid, col: 0x373b40 }); this.box(2415, 7.8, -137.6, 2416.2, 12.6, -136.4, 0x6e4a3c, 0);
    // the front window: a shallow bay with mullions, a little lead roof and a planted sill
    for (let k = 0; k < 4; k++) this.box(2403.1 - k * .05, 3.2 - k * .07, z1, 2407.3 + k * .05, 3.27 - k * .07, z1 + .24 + k * .16, 0x34383c, 0, N); this.box(2403.4, .52, z1 + .1, 2407, .8, z1 + .42, 0x5b4632, 0, N); for (let k = 0; k < 9; k++) this.tree(2403.6 + k * .4, z1 + .27, .07 + (k % 3) * .012, .62);
    // porch: its roof is the landing outside the bedroom window
    const pe = xm + .1; this.box(x0 - .1, 0, z1, pe, .3, z1 + 2.8, 0x857a6a, 0); this.box(x0 - .1, 3.45, z1, pe, 3.7, z1 + 3, trim, 0); this.roofs.push({ axis: 'z', x0: x0 - .1, x1: pe, z0: z1, z1: z1 + 3, y: 3.7, h: .62, over: .28, wall: sid, col: 0x373b40, low: 1 });
    for (const x of [x0 + .1, 2408, 2410.75, pe - .2]) { this.prop(x, .3, z1 + 2.7, .16, 3.2, .16, trim, 0, true); this.prop(x, .3, z1 + 2.7, .24, .5, .24, trim); this.prop(x, 3.3, z1 + 2.7, .26, .16, .26, trim); } for (const [a, b] of [[x0 + .1, 2408], [2410.75, pe - .2]]) { this.box(a, 1.15, z1 + 2.66, b, 1.22, z1 + 2.74, trim, 0, N); this.box(a, .42, z1 + 2.67, b, .48, z1 + 2.73, trim, 0, N); this.solid(a, .3, z1 + 2.66, b, 1.2, z1 + 2.74); for (let x = a + .16; x < b; x += .16) this.box(x, .45, z1 + 2.685, x + .035, 1.15, z1 + 2.715, trim, 0, N); }
    this.box(2408.2, 0, z1 + 2.8, 2410.6, .15, z1 + 3.2, 0x857a6a, 0, { near: true });
    for (const x of [2408.05, 2410.62]) { this.glows.push([x, 2.1, z1 + .6, .8]); }
    P(2404.6, .3, z1 + 1, 2.2, .45, .7, 0x4a5a4e, 0, true); P(2404.6, .75, z1 + .68, 2.2, .55, .1, 0x4a5a4e, 0); P(2409.35, .3, z1 + .7, 1.3, .03, .7, 0x4b3a2a, 0); this.box(x1 - .46, .4, ze + .02, x1 - .38, 7.45, ze + .1, 0x4f6472, 0, N); this.box(x0 + .38, 4.4, z1 + .02, x0 + .46, 7.3, z1 + .1, 0x4f6472, 0, N);
    for (let q = 0; q < 2; q++) { const c = [0x1f3142, 0x24382c][q]; P(2412.6 + q * .75, .05, ze + .6, .56, .88, .6, c, 0, true); P(2412.6 + q * .75, .93, ze + .6, .62, .08, .68, c, 0); }
    // floors, ceilings, inner walls. The furniture, trim and stairs you see are modelled in home.js; here is what they are to a body.
    const Q = (...l) => { for (const q of l) this.solid(...q); }, bd = two ? 0xa98658 : 0x8b6a48, slab = (a, b, c, d) => { this.box(a, 3.9, b, c, U, d, 0xf1ebdc, I); this.box(a, U, b, c, U + .012, d, 0x9a7b56, I, N); };
    this.box(x0 + .25, 0, z0 + .25, hr, .052, z1 - .25, bd, I, N); this.box(hr, 0, -134.2, x1 - .25, .052, ze - .25, bd, I, N); this.box(hr, 0, z0 + .25, x1 - .25, .052, -134.2, 0xc9bd9f, I, N); this.solid(x0 + .25, 0, z0 + .25, x1 - .25, .052, z1 - .25);
    slab(x0 + .25, z0 + .25, sx, z1 - .25); slab(hr, z0 + .25, x1 - .25, ze - .25); slab(sx, z0 + .25, hr, se); slab(sx, sz, hr, z1 - .25);
    this.wall('x', hl - .06, hl + .06, z0 + .25, z1 - .25, 0, 3.9, [[-138.7, -137.1, 0, 2.5], [-133.4, -127.6, 0, 3]], lin1, I); this.wall('x', hr - .06, hr + .06, se - .2, z1 - .25, 0, 3.9, [], lin1, I); this.box(x0 + .25, 0, -135.6, hl, 3.9, -135.5, lin1, I);
    this.wall('x', hl - .06, hl + .06, z0 + .25, z1 - .25, U, 7.6, [[-138.5, -137.4, U, 6.63], [-134.35, -133.25, U, 6.63]], lin2, I); this.wall('x', hr - .06, hr + .06, z0 + .25, z1 - .25, U, 7.6, [[-138.5, -137.4, U, 6.63]], lin2, I); this.box(x0 + .25, U, -135.6, hl, 7.6, -135.5, lin2, I);
    const NS = 20, tr = 7.5 / NS, rs = U / NS; for (let k = 0; k < NS; k++) Q([sx, 0, sz - (k + 1) * tr, hr - .06, rs * (k + 1), sz - k * tr], [sx, rs * (k + 1), sz - (k + 1) * tr, sx + .1, rs * (k + 1) + .95, sz - k * tr]);   // twenty easy steps and their banister
    Q([sx - .07, U, se + .1, sx, U + 1.02, sz + .06], [sx, U, sz, hr, U + 1.02, sz + .06]);
    this.loose.push(['ball', 2414.4, -106.5, 0, 0], ['crate', 2417.2, -124, 0, .2], ['ball', 2407.2, -129, .1, 0]);
    // living room: sofa, low table, armchair, side table, television, books, records, lamp, radiator
    Q([2403.5, 0, -127.85, 2406.7, .5, -126.75], [2403.5, .45, -127.1, 2406.7, .98, -126.75], [2404.43, 0, -130.46, 2405.77, .5, -129.74], [2402.78, 0, -132.25, 2403.52, .5, -131.55], [2402.78, .5, -132.25, 2403.05, 1, -131.7], [2402.4, 0, -131.12, 2402.84, .62, -130.68], [2404.05, 0, -135.46, 2406.15, .56, -135], [2404.35, .56, -135.26, 2405.85, 1.46, -135.14], [2402.3, 0, -135.45, 2402.92, 2.35, -133.8], [2407.48, 0, -135, 2408, .85, -133.9], [2402.75, 0, -127.1, 2402.95, 1.5, -126.9], [2407.42, 0, -127.12, 2407.75, .4, -126.78], [2402.3, 0, -131.85, 2402.52, .7, -130.15]);
    // laundry: machines, sink, hamper, airer
    this.item('washer', 2403.1, .05, -139.28, 0, { on: true }); this.item('washer', 2404.02, .05, -139.28, 0, { dry: true }); Q([2402.6, 0, -139.75, 2404.52, 1.15, -138.86], [2406.05, 0, -139.7, 2407.05, .95, -139], [2407.32, 0, -136.6, 2407.88, .7, -136.1], [2404.12, 0, -136.68, 2405.28, 1.03, -136.12]);
    // hall: console, shoe bench, umbrellas
    Q([hl, 0, -135.25, 2408.68, .84, -134.15], [hl, 0, -136.8, 2408.54, .28, -135.8], [2411.26, 0, -126.67, 2411.5, .55, -126.43], [2409.4, U, -139.7, 2410.4, U + .82, -139.28]);
    // kitchen: counters, range, fridge, island and stools, dining table and chairs, sideboard
    Q([2411.71, 0, -139.7, 2417.7, .98, -139.04], [2416.9, 0, -138.25, 2417.7, 2, -137.25], [2413.55, 0, -136.2, 2415.85, 1, -135.18], [2414.1, 0, -132.55, 2415.3, .82, -130.15], [2411.71, 0, -134.32, 2412.24, .95, -132.48], [2417.45, 0, -132.05, 2417.7, .7, -130.35], [2417.05, 0, -129.2, 2417.35, .4, -128.9]); for (let k = 0; k < 3; k++) { this.solid(2413.82 + k * .7, 0, -135.1, 2414.18 + k * .7, .69, -134.76); for (const s of [-1, 1]) this.solid(2414.7 + s * .74 - .2, 0, -131.35 + (k - 1) * .68 - .21, 2414.7 + s * .74 + .2, .52, -131.35 + (k - 1) * .68 + .21); }
    // Nico's room: bed, nightstand, suits, workbench, books
    this.item('desktop', 2407.68, U + .882, -128.55, -Math.PI / 2); this.item('chair', 2406.5, U + .012, -128.5, Math.PI / 2 + .25, { c: 0xb5532f }); Q([2402.55, U, -133.2, 2404.15, U + .62, -131], [2402.55, U, -133.22, 2404.15, U + 1.1, -133.1], [2404.37, U, -133.2, 2404.87, U + .58, -132.77], [2404.95, U, -135.5, 2407.75, U + 2.33, -134.84], [2407.2, U, -130.08, 2408.09, U + .88, -126.82], [2407.72, U, -132.02, 2408.09, U + 1.22, -130.48], [2406.25, U, -128.75, 2406.75, U + .5, -128.25], [2402.55, U, -129.6, 2402.95, U + 1.1, -129.2]);
    // bathroom: tub, toilet, basin, hamper
    Q([2402.6, U, -139.65, 2404.42, U + .64, -138.76], [2405.2, U, -139.7, 2405.7, U + .84, -138.95], [2406.4, U, -139.7, 2407.7, U + .87, -139.06], [2407.32, U, -136.2, 2407.78, U + .6, -135.8]);
    // Dalia's room: bed, nightstands, desk, wardrobe, chest, armchair, books
    this.item('laptop', 2413.2, U + .775, -128.92, Math.PI); Q([2415.45, U, -132.68, 2417.65, U + .62, -130.92], [2417.55, U, -132.68, 2417.7, U + 1.15, -130.92], [2417.2, U, -133.28, 2417.65, U + .6, -132.76], [2417.2, U, -130.84, 2417.65, U + .6, -130.32], [2412.5, U, -129.15, 2414, U + .77, -128.56], [2413.08, U, -129.66, 2413.52, U + .5, -129.24], [2417.05, U, -137.7, 2417.7, U + 2.22, -135.7], [2413.95, U, -139.7, 2415.65, U + .86, -139.2], [2411.98, U, -135, 2412.72, U + .5, -134.25], [2411.98, U + .5, -135, 2412.2, U + 1, -134.3], [2411.71, U, -132.38, 2412.08, U + 1.72, -130.42]);
    // garden: path, picket fence, mailbox, driveway with a car, Bash's cargo bike
    this.box(2408.5, 0, z1 + 3.2, 2410.3, .05, -103, 0xa79c8b, 0, N); this.box(2402.4, 0, z1 + 3.2, 2408.3, .03, -103.4, 0x4e6530, S.GRASS, N); this.box(2410.5, 0, z1 + 3.2, 2413.6, .03, -103.4, 0x4e6530, S.GRASS, N); this.box(2414, 0, ze + 1.4, 2417.6, .04, -103, 0x77756f, 0, N);
    for (const [a, b] of [[2402.4, 2408.3], [2410.5, 2413.6]]) { this.box(a, .35, -103.5, b, .43, -103.44, trim, 0, N); this.box(a, .75, -103.5, b, .83, -103.44, trim, 0, N); for (let x = a; x < b; x += .3) this.box(x, 0, -103.44, x + .14, 1, -103.38, trim, 0, N); this.solid(a, 0, -103.5, b, 1, -103.38); }
    P(2408, 0, -102.7, .1, 1.1, .1, wood, 0); P(2408, 1.1, -102.7, .3, .3, .5, rust, 0); this.tree(2404.4, -109, .85); this.tree(2412, -107, .5);
    this.solid(2414.85, 0, -114.3, 2416.75, 1.1, -109.7); this.solid(2415, 1.1, -114.1, 2416.6, 1.75, -111);
    if (!two) { this.item('cargo', 2406.9, .03, -118.6, .35, { out: true }); this.solid(2406.5, 0, -119.1, 2407.6, .7, -117.3); } this.item('bike', 2415.3, .02, -127.1, Math.PI / 2, { out: true, c: two ? 0xb5402c : 0x2c6a86, rz: 0 });
    this.points.push({ kind: 'wash', label: 'Wash your suit', x: 2403.8, y: 0, z: -137.9 }, { kind: 'suits', label: 'Change suit', x: 2406.4, y: U, z: -133.6 }, { kind: 'bed', label: 'Rest until later', x: 2404.9, y: U, z: -131.6 },
      ...this.windows.slice(w0).map((w, i) => ({ kind: 'window', win: w0 + i, label: 'Open the window', x: (w.x0 + w.x1) / 2, y: U, z: w.z })), ...(two ? [] : [{ kind: 'talk', who: 'dalia', label: 'Talk to Dalia', x: 2413.9, y: 0, z: -137 }, { kind: 'talk', who: 'bash', label: 'Talk to Bash', x: 2405.7, y: 0, z: -118.4 }]));
    this.stats.enterable++; this.buildings.push({ x: 2410, z: -133, w: 16, d: 14, h: 13.4, open: true });
  }

  // the shop: Marsh's Wash & Net, a laundry with a net loft over it
  #loftBlock(x0, z0, x1, z1, r) {
    this.#tower(x1 - 40, z0, x1, z1 - 30, 15.2, r, -1); this.#tower(x1 - 40, z1 - 28, x1, z1, 19, r, 1);
    this.#tower(2042, z0, x1 - 44, z0 + 28, 15.2, r, -1); this.#tower(2042, z1 - 28, x1 - 44, z1, 11.4, r, 1);
    for (let k = 0; k < 6; k++) this.tree(2008 + k * 5, z1 - 6, .7);
  }
  #loft() {
    const L = LOFT, I = S.INSIDE, B = (...a) => this.box(...a), P = (...a) => this.prop(...a);
    const teal = 0x2c6a66, brick = 0x9c5a41, x0 = L.x0, x1 = L.x1, z0 = L.z0, z1 = L.z1, t = .5, H = 5;
    // ground floor
    B(x0, 0, z0, x0 + t, 10, z1, brick, I); B(x1 - t, 0, z0, x1, 10, z1, brick, I); B(x0, 0, z0, x1, 10, z0 + t, brick, I);
    B(x0, 3.6, z1 - t, x1, 5, z1, teal, 0); B(x0, 5, z1 - t, WINDOW.x0, 6, z1, teal, 0); B(WINDOW.x1, 5, z1 - t, x1, 6, z1, teal, 0); B(x0, 0, z1 - t, 2015, .7, z1, teal, 0); B(2021, 0, z1 - t, x1, .7, z1, teal, 0);
    for (const x of [x0, 2014.4, 2021, x1 - .6]) B(x, 0, z1 - t, x + .6, 3.6, z1, teal, 0);
    B(x0, 6, z1 - t, WINDOW.x0, 7, z1, brick, 0); B(WINDOW.x1, 6, z1 - t, x1, 7, z1, brick, 0); B(WINDOW.x0, WINDOW.y1, z1 - t, WINDOW.x1, 9.2, z1, brick, 0); B(x0, 9.2, z1 - t, x1, 10, z1, brick, 0);
    for (const x of [x0, 2010, 2018, 2026, x1 - 1]) B(x, 7, z1 - t, x + 1, 9.2, z1, brick, 0);
    B(x0 - .4, 10, z0 - .4, x1 + .4, 10.6, z1 + .4, 0x54605f, 0);
    this.box(x0 + t, 0, z0 + t, x1 - t, .06, z1 - t, 0xb9c4b8, I, { near: true });
    // upper floor with a stairwell along the east wall
    B(x0 + t, H - .3, z0 + t, x1 - 4, H, z1 - t, 0x8b6a48, I); B(x1 - 4, H - .3, z0 + t, x1 - t, H, z0 + 9, 0x8b6a48, I);
    for (let k = 0; k < 14; k++) B(x1 - 4, 0, z1 - 4 - k * .95, x1 - t, H * (k + 1) / 14, z1 - 3.05 - k * .95, 0x6f4f33, I);
    // washers
    for (let k = 0; k < 8; k++) { const x = x0 + 2 + k * 1.12; this.item('washer', x, .06, z0 + 1.15, 0, { on: k === 1 || k === 4 || k === 5, big: true }); this.solid(x - .5, 0, z0 + .6, x + .5, 1.3, z0 + 1.68); } P(x0 + 5.9, 1.36, z0 + 1.1, 9.1, .08, 1.06, 0x9aa3a5, I);
    P(x0 + 9, 0, z0 + 8, 6, .5, 1, 0xd98b2b, I, true); P(x0 + 6, 0, z0 + 13, 5, .95, 1.6, 0xd9c7a4, I, true); P(x0 + 5, .95, z0 + 13, 1.4, .4, .9, 0x2f6b5e, I);
    // suit rail
    P(2024, 2.1, z0 + 1.3, 7, .08, .08, 0xb9a26a, I); [0xf2ead8, 0xe07b2a, 0x1e3b46, 0xb98a3a, 0x3f7a58, 0x6b4a86].forEach((c, k) => P(2021.4 + k * 1.05, .7, z0 + 1.3, .6, 1.4, .3, c, I));
    for (const [a, b] of [[x0 + 1, 2010], [2011, WINDOW.x0], [WINDOW.x1, 2018], [2019, 2026], [2027, x1 - 1]]) this.solid(a, 7, z1 - .3, b, 9.2, z1 - .2);
    this.opening(WINDOW.x0, WINDOW.x1, 5, WINDOW.y1, z1 - .25);
    this.points.push({ kind: 'window', win: this.windows.length - 1, label: 'Open the window', x: WINDOW.x, y: 5, z: z1 }, { kind: 'talk', who: 'teo', label: 'Talk to Teo', x: 2009.6, y: 0, z: z0 + 15 });
    this.#room(x0, z0, x1, z1);
    // loft: bunk, chart table, nets, radio
    P(x0 + 3, H, z0 + 3, 2.2, .6, 4, 0x6f4f33, I, true); P(x0 + 3, H + .6, z0 + 3, 2, .25, 3.8, 0x37597a, I);
    P(2016, H, z0 + 5, 4, .9, 2, 0x7a5a3a, I, true); P(2016, H + .9, z0 + 5, 3.2, .04, 1.5, 0xe9dcb8, I); P(2018.6, H + .9, z0 + 5, .8, .5, .5, 0x33413f, I); P(2018.6, H + 1.15, z0 + 5.27, .5, .2, .04, 0xffb03a, S.GLOW);
    for (const [y, n] of [[4.5, 3], [9.6, 3]]) for (let k = 0; k < n; k++) P(x0 + 5 + k * 9, y, (z0 + z1) / 2, .5, .15, 14, 0xffdca6, S.GLOW);
    // sign and roof tank
    B(2011, 10.6, z1 - 1, 2025, 13.4, z1 - .6, 0x173c3c, 0, { near: true }); P(2018, 11.2, z1 - .5, 11, .35, .1, 0xffb03a, S.GLOW); P(2018, 12, z1 - .5, 8, .8, .1, 0xf2ead8, S.GLOW);
    this.chunk(2012, -150).tanks.push(2007, 10.6, z0 + 6, 1.1);
    this.points.push({ kind: 'wash', label: 'Wash your suit', x: x0 + 7.9, y: 0, z: z0 + 3.4 }, { kind: 'suits', label: 'Change suit', x: 2024, y: 0, z: z0 + 2.9 });
    this.heights.push(x0, z0, x1, z1, 10); this.stats.enterable++;
    this.buildings.push({ x: 2018, z: -154, w: 32, d: 28, h: 10.6, open: true });
  }

  // Teo's flat over the shop. y = 5 is the floor.
  #room(x0, z0, x1, z1) {
    const I = S.INSIDE, G = S.GLOW, y = 5, P = (x, h, z, a, b, c, col, st = I, solid = false) => this.prop(x, y + h, z, a, b, c, col, st, solid);
    const wood = 0x7a5a3a, dark = 0x3c2d20, cream = 0xe9dcb8, teal = 0x2f6b5e, rust = 0xb5532f, gold = 0xd9a03c, navy = 0x37597a, iron = 0x33413f, r = rng(4242), hues = [teal, rust, gold, navy, cream, 0x7b3650, 0x5f7f4a];
    // balcony outside the window, with a rail that leaves the front open to climb over
    this.box(2010.6, 4.75, z1, 2018.4, 5, z1 + 2, 0x4c5557, 0);
    for (const x of [2010.7, 2018.3]) { this.box(x - .05, 5, z1, x + .05, 6, z1 + 2, iron, 0); }
    for (const [a, b] of [[2010.7, 2012.6], [2016.4, 2018.3]]) { this.box(a, 5.95, z1 + 1.9, b, 6.02, z1 + 2, iron, 0); for (let x = a; x < b; x += .32) this.box(x, 5, z1 + 1.93, x + .04, 5.95, z1 + 1.97, iron, 0, { near: true, solid: false }); }
    for (const x of [2011.3, 2017.6]) { P(x, 0, z1 + .6, .5, .4, .5, 0xa8583a, 0, true); for (let k = 0; k < 7; k++) P(x + (r() - .5) * .5, .4 + r() * .4, z1 + .6 + (r() - .5) * .5, .16, .3, .16, k % 3 ? 0x4e7a46 : 0x7d9a3f, 0); }
    // floorboards and painted walls
    for (let q = 0; q < 34; q++) { const a = x0 + .5 + q * .82, b = Math.min(a + .8, x1 - 4), w = [0x8b6a48, 0x7f5f3f, 0x97754f, 0x86643f][Math.floor(r() * 4)]; if (a < b) this.box(a, 5, z0 + .5, b, 5.012, z1 - .5, w, I, { near: true, solid: false }); }
    const paint = 0xb9c2ac; this.box(x0 + .5, 5, z0 + .5, x0 + .55, 9.98, z1 - .5, paint, I, { near: true, solid: false }); this.box(x1 - .55, 5, z0 + .5, x1 - .5, 9.98, z1 - .5, paint, I, { near: true, solid: false }); this.box(x0 + .5, 5, z0 + .5, x1 - .5, 9.98, z0 + .55, paint, I, { near: true, solid: false });
    this.box(x0 + .5, 9.94, z0 + .5, x1 - .5, 9.99, z1 - .5, 0xd8cdb4, I, { near: true, solid: false });
    // timber: skirting, ceiling beams, window frames
    for (let k = 0; k < 6; k++) this.box(x0 + .5, 9.6, z0 + 2 + k * 4.8, x1 - .5, 9.95, z0 + 2.35 + k * 4.8, 0x6f4f33, I, { near: true, solid: false });
    for (const [a, b] of [[x0 + 1, 2010], [2011, WINDOW.x0], [WINDOW.x1, 2018], [2019, 2026], [2027, x1 - 1]]) { for (const q of [a, (a + b) / 2, b]) P(q, 2, z1 - .25, .09, 2.2, .14, cream); for (const q of [2, 3.1, 4.12]) P((a + b) / 2, q, z1 - .25, b - a, .08, .14, cream); }
    for (const x of [WINDOW.x0 - .06, WINDOW.x1 + .06]) P(x, 0, z1 - .25, .14, WINDOW.y1 - 5, .6, cream); P(WINDOW.x, WINDOW.y1 - 5, z1 - .25, WINDOW.x1 - WINDOW.x0 + .3, .14, .6, cream);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) P(WINDOW.x + s * (1.55 + k * .14), .1, z1 - .72 - (k % 2) * .06, .15, 3.1, .07, k % 2 ? rust : 0xc4683f); P(WINDOW.x, 3.2, z1 - .74, 4.6, .06, .06, iron);
    // bed corner
    P(x0 + 3, 0, z0 + .85, 2.4, 1.5, .14, dark); P(x0 + 3, .82, z0 + 1.5, 1.5, .18, .6, cream); P(x0 + 3, .84, z0 + 3.9, 2.08, .12, 2, rust); P(x0 + 3, .9, z0 + 3, 2.1, .1, .3, cream);
    P(x0 + 4.9, 0, z0 + 1.2, .7, .65, .6, wood, I, true); P(x0 + 4.9, .65, z0 + 1.2, .1, .3, .1, iron); P(x0 + 4.9, .95, z0 + 1.2, .36, .28, .36, 0xffd9a0, G); P(x0 + 5.1, .65, z0 + 1.35, .2, .05, .28, navy); P(x0 + 3, 0, z0 + 6.4, 1.9, .55, .6, teal, I, true); P(x0 + 3, .55, z0 + 6.4, 1.95, .06, .65, iron);
    // wall of pinned harbour charts, photographs and a tide clock
    for (let k = 0; k < 9; k++) { const z = z0 + 2 + k * 1.05, h = 2 + (k % 3) * .75; P(x0 + .58, h, z, .04, .62, .86, dark); P(x0 + .61, h + .05, z, .04, .52, .76, [cream, 0x9fc0bb, 0xd8b98e, 0x8fa9b5][k % 4]); P(x0 + .64, h + .2, z + .05, .03, .1, .4, hues[k % 7]); }
    P(x0 + .6, 3.6, z0 + 13, .08, 1.1, 1.1, gold); P(x0 + .65, 3.7, z0 + 13, .06, .9, .9, cream); P(x0 + .7, 4.12, z0 + 13.12, .04, .05, .34, dark); P(x0 + .7, 4.12, z0 + 13, .04, .32, .05, rust);
    // workbench under the west windows: a stripped winch, tools, laptop, lamp
    P(2006.6, 0, z1 - 1.5, 6.4, .9, 1.1, wood, I, true); P(2006.6, .9, z1 - 1.5, 6.6, .07, 1.25, dark); P(2004.6, .97, z1 - 1.5, .7, .55, .55, 0x8f9797); P(2004.6, 1.08, z1 - 1.5, .95, .33, .33, gold); P(2005.6, .97, z1 - 1.4, .3, .1, .3, iron); P(2006, .97, z1 - 1.75, .42, .06, .1, rust);
    this.item('laptop', 2007.4, 5.97, z1 - 1.5, Math.PI); P(2008.6, .97, z1 - 1.3, .08, .7, .08, iron); P(2008.4, 1.62, z1 - 1.45, .42, .14, .24, rust); P(2008.4, 1.59, z1 - 1.45, .3, .04, .18, 0xffe2b0, G); P(2009.3, .97, z1 - 1.6, .14, .2, .14, teal);
    for (let k = 0; k < 6; k++) P(2004 + k * .9, .35, z1 - 1, .7, .34, .3, hues[k]); P(2006.5, 0, z1 - 3, .5, .6, .5, dark, I, true); P(2006.5, .6, z1 - 3, .6, .1, .6, rust);
    // rug, sofa, low table, record player
    P(2015, .01, z1 - 9, 7, .03, 5, rust); P(2015, .03, z1 - 9, 6.3, .02, 4.3, cream); P(2015, .04, z1 - 9, 5.3, .02, 3.3, teal); P(2015, .05, z1 - 9, 1.6, .02, 1.6, gold);
    this.item('sofa', 2015, 5.012, z1 - 12.45, 0, { w: 3.8, c: [0x37597a, 0x4a7093, 0x3c2d20, 0xd9a03c, 0xb5532f, 0xe9dcb8] }); this.solid(2013, 5, z1 - 13, 2017, 5.55, z1 - 11.9); this.solid(2013, 5.5, z1 - 13.1, 2017, 6.1, z1 - 12.65);
    P(2015, .3, z1 - 9.2, 1.9, .1, 1, wood, I, true); for (const a of [-.8, .8]) for (const b of [-.4, .4]) P(2015 + a, 0, z1 - 9.2 + b, .09, .3, .09, dark); P(2014.6, .4, z1 - 9.1, .4, .06, .3, navy); P(2014.6, .46, z1 - 9.1, .34, .05, .26, rust); P(2015.5, .4, z1 - 9.3, .12, .14, .12, cream);
    P(2011.6, 0, z1 - 12.4, 1, .75, .6, wood, I, true); P(2011.6, .75, z1 - 12.4, .7, .12, .5, dark); P(2011.6, .87, z1 - 12.4, .4, .02, .4, 0x15191a);
    // book wall that screens the kitchen
    this.box(2020, 5, z0 + .5, 2020.3, 9.6, z0 + 9, 0xcfc3a8, I); for (const k of [0, 1]) this.item('books', 2019.8, 5.012, z0 + 4.35 + k * 2.55, -Math.PI / 2, { w: 2.5, h: 3.2, n: 7, seed: 50 + k }); this.solid(2019.5, 5, z0 + 3, 2020, 8.8, z0 + 8.2);
    // galley kitchen, table for two
    P(2025.2, 0, z0 + 1.1, 7, .92, 1.1, teal, I, true); P(2025.2, .92, z0 + 1.1, 7.1, .07, 1.2, cream); P(2023.4, .99, z0 + 1.1, .9, .03, .6, 0x8f9797); P(2023.4, 1, z0 + .7, .06, .4, .06, 0x8f9797); P(2026, .99, z0 + 1.1, 1, .04, .8, dark); P(2026.2, 1.03, z0 + 1, .34, .3, .34, rust); P(2026.2, 1.33, z0 + 1, .1, .1, .1, dark); P(2025.75, 1.03, z0 + 1.25, .3, .02, .3, 0xff7a3a, G); P(2028.4, 0, z0 + 1.15, 0.01, .01, .01, cream);
    P(2029.4, 0, z0 + 1.2, 1.1, 2.1, 1.1, cream, I, true); P(2028.95, .9, z0 + 1.78, .06, .7, .06, iron); for (let k = 0; k < 3; k++) P(2029.4 + (k - 1) * .25, 1.3 + k * .15, z0 + 1.77, .18, .22, .02, hues[k]);
    for (const q of [1.75, 2.35]) { P(2024.6, q, z0 + .75, 4, .06, .45, wood); for (let k = 0; k < 9; k++) P(2022.9 + k * .42, q + .06, z0 + .75, .15, .16 + r() * .18, .15, hues[Math.floor(r() * 7)]); } P(2025.2, 0, z0 + 5.6, 1.8, .06, 1.8, dark); P(2025.2, .06, z0 + 5.6, .16, .72, .16, iron); P(2025.2, .78, z0 + 5.6, 1.6, .07, 1.6, wood, I, true); for (const s of [-1, 1]) { P(2025.2 + s * 1.35, 0, z0 + 5.6, .5, .5, .5, rust, I, true); P(2025.2 + s * 1.6, .5, z0 + 5.6, .08, .6, .5, rust); P(2025.2 + s * .4, .85, z0 + 5.6, .36, .03, .36, cream); } P(2025.2, .85, z0 + 5.6, .16, .26, .16, teal); P(2025.2, 3, z0 + 5.6, .6, .22, .6, teal); P(2025.2, 2.97, z0 + 5.6, .44, .04, .44, 0xffe2b0, G);
    // stair rail, coat hooks, floor plants, string lights
    for (let k = 0; k < 13; k++) P(2029.9, 0, z1 - 3.3 - k * .95, .06, 1, .06, iron); this.box(2029.85, 6, z1 - 15, 2029.95, 6.08, z1 - .8, wood, I); this.solid(2029.85, 5, z1 - 14.6, 2029.95, 6, z1 - .8);
    for (let k = 0; k < 4; k++) P(2021.5 + k * .7, 1.1, z1 - .62, .45, .9, .14, hues[k + 1]); for (const [x, z] of [[2019, z1 - 1.3], [2028.6, z1 - 1.3], [2012, z1 - 1.2]]) { this.item('plant', x, 5.012, z, x, { seed: Math.round(x), h: 1.45 }); this.solid(x - .2, 5, z - .2, x + .2, 5.4, z + .2); }
    for (let k = 0; k < 26; k++) P(x0 + 1.4 + k * 1.05, 4.1 - Math.abs(Math.sin(k * .52)) * .35, z1 - .9, .09, .12, .09, k % 4 ? 0xffd9a0 : 0xffa65a, G);
  }

  // the Almanac Spire: four fins round a stepped glass core, lobby, relay hall, roof deck
  #spire() {
    const { x, z, half: H, roof, relay } = SPIRE, I = S.INSIDE, fin = 0xd9d2c0, glass = 0x2f5a5c;
    const ring = (h, y0, y1, c, s) => this.box(x - h, y0, z - h, x + h, y1, z + h, c, s, { seed: 11 });
    // lobby walls with an opening on all four sides
    for (const s of [-1, 1]) for (const q of [-1, 1]) {
      const a = x + s * H, b = z + q * H;
      this.box(Math.min(a, a - s * 24), 0, Math.min(b, b - q * 1), Math.max(a, a - s * 24), 14, Math.max(b, b - q * 1), glass, S.GLASS);
      this.box(Math.min(a, a - s * 1), 0, Math.min(b, b - q * 24), Math.max(a, a - s * 1), 14, Math.max(b, b - q * 24), glass, S.GLASS);
      this.box(x + s * 36 - 4, 0, z + q * 36 - 4, x + s * 36 + 4, roof + 22, z + q * 36 + 4, fin, 0);     // fins
      for (const y of [80, 180, 300]) this.box(Math.min(x + s * 24, x + s * 34), y, Math.min(z + q * 24, z + q * 34), Math.max(x + s * 24, x + s * 34), y + 3, Math.max(z + q * 24, z + q * 34), fin, 0);
    }
    this.box(x - H, 14, z - H, x + H, 16, z + H, fin, 0);
    this.box(x - H, 0, z - H, x + H, .08, z + H, 0x3c4a4a, I, { near: true });
    this.box(x - 6, 0, z - 6, x + 6, 14, z + 6, 0xd9d2c0, I);
    for (const [a, b] of [[-18, -18], [18, -18], [-18, 18], [18, 18]]) { this.prop(x + a, 0, z + b, 2, 14, 2, 0xb9a26a, I, true); this.prop(x + a, 0, z + b + (b > 0 ? -8 : 8), 6, 1.1, 2, 0x2f5a5c, I, true); }
    this.prop(x, 13.6, z - 15, 40, .2, 2, 0xbff2e4, S.GLOW); this.prop(x, 13.6, z + 15, 40, .2, 2, 0xbff2e4, S.GLOW);
    this.prop(x, 5, z + 6.1, 8, 3, .15, 0x7fe0d0, S.GLOW);
    ring(30, 16, 110, glass, S.GLASS); ring(27, 110, relay - 4, glass, S.RIBBON); ring(29, relay - 4, relay, fin, 0);
    // relay hall, open between columns
    for (const s of [-1, 1]) for (const q of [-1, 1]) { this.box(x + s * 26 - 1.5, relay, z + q * 26 - 1.5, x + s * 26 + 1.5, relay + 12, z + q * 26 + 1.5, fin, 0); }
    this.box(x - 4, relay, z - 4, x + 4, relay + 12, z + 4, 0xd9d2c0, I);
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { this.prop(x + s * 13, relay, z - 16 + k * 8, 1.6, 3.4, 4, 0x24383c, I, true); this.prop(x + s * 13 - s * .85, relay + .6, z - 16 + k * 8, .06, 2, 3, 0x59cbb8, S.GLOW); }
    this.prop(x, relay + 11.7, z - 14, 44, .15, 1, 0xbff2e4, S.GLOW); this.prop(x, relay + 11.7, z + 14, 44, .15, 1, 0xbff2e4, S.GLOW);
    ring(29, relay + 12, relay + 15, fin, 0); ring(25, relay + 15, 320, glass, S.GLASS); ring(23, 320, roof - 6, glass, S.RIBBON);
    ring(34, roof - 6, roof, 0x46585a, 0);
    for (const s of [-1, 1]) { this.box(x + s * 33.6 - .3, roof, z - 34, x + s * 33.6 + .3, roof + 1, z + 34, fin, 0); this.box(x - 34, roof, z + s * 33.6 - .3, x + 34, roof + 1, z + s * 33.6 + .3, fin, 0); }
    for (const y of [16.3, relay + 15.3, roof - 7]) for (const s of [-1, 1]) { this.box(x - 31, y, z + s * 30.4 - .2, x + 31, y + .8, z + s * 30.4 + .2, 0x7fe0d0, S.GLOW, { solid: false }); this.box(x + s * 30.4 - .2, y, z - 31, x + s * 30.4 + .2, y + .8, z + 31, 0x7fe0d0, S.GLOW, { solid: false }); }
    this.points.push(
      { kind: 'lift', id: 'spireUp', label: 'Lift to relay hall', x, y: 0, z: z + 8.5, to: [x, relay, z + 9] },
      { kind: 'lift', id: 'spireRoof', label: 'Lift to roof', x, y: relay, z: z + 6, to: [x, roof, z + 22] },
      { kind: 'lift', id: 'spireDown', label: 'Lift to lobby', x, y: relay, z: z - 6, to: [x, 0, z + 14] });
    for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; this.tree(x + Math.cos(a) * 60, z + Math.sin(a) * 60, .8); }
    this.stats.enterable++;
    this.buildings.push({ x, z, w: 64, d: 64, h: roof, open: true });
  }

  // ---- spatial index
  #index() {
    // lamp posts and signal poles: thin enough to catch a line and swing round
    for (const c of this.chunks.values()) for (const k of ['posts', 'signals']) for (let q = 0; q < c[k].length; q += 4) { const [x, y, z] = [c[k][q], c[k][q + 1], c[k][q + 2]]; this.col.push(x - .08, y, z - .08, x + .08, y + (k === 'posts' ? 6.1 : 5), z + .08); }
    this.cb = new Float32Array(this.col); this.col = null;
    this.n = this.cb.length / 6;
    this.G = 45; this.gx = -1400; this.gz = -4200; this.gw = Math.ceil(5900 / this.G); this.gh = Math.ceil(8400 / this.G);
    const cnt = new Uint32Array(this.gw * this.gh + 1), b = this.cb, each = (i, f) => {
      const a = this.#c(b[i * 6], this.gx, this.gw), c = this.#c(b[i * 6 + 3], this.gx, this.gw), d = this.#c(b[i * 6 + 2], this.gz, this.gh), e = this.#c(b[i * 6 + 5], this.gz, this.gh);
      for (let z = d; z <= e; z++) for (let x = a; x <= c; x++) f(z * this.gw + x);
    };
    for (let i = 0; i < this.n; i++) each(i, k => cnt[k + 1]++);
    for (let k = 1; k < cnt.length; k++) cnt[k] += cnt[k - 1];
    const at = cnt.slice(), list = new Uint32Array(cnt[cnt.length - 1]);
    for (let i = 0; i < this.n; i++) each(i, k => { list[at[k]++] = i; });
    this.start = cnt; this.list = list;
    this.mark = new Uint32Array(this.n); this.tick = 0;
    for (const p of this.points) if (p.kind === 'lift' && !p.to) p.to = this.clearSpot(p.bx, p.bz);
  }
  #c(v, o, n) { return Math.max(0, Math.min(n - 1, Math.floor((v - o) / this.G))); }

  // calls f(offset into cb) for each box touching the query box
  query(x0, y0, z0, x1, y1, z1, f) {
    const b = this.cb, t = ++this.tick;
    const a = this.#c(x0, this.gx, this.gw), c = this.#c(x1, this.gx, this.gw), d = this.#c(z0, this.gz, this.gh), e = this.#c(z1, this.gz, this.gh);
    for (let gz = d; gz <= e; gz++) for (let gx = a; gx <= c; gx++) {
      const k = gz * this.gw + gx;
      for (let q = this.start[k]; q < this.start[k + 1]; q++) {
        const i = this.list[q]; if (this.mark[i] === t) continue; this.mark[i] = t;
        const o = i * 6;
        if (b[o] < x1 && b[o + 3] > x0 && b[o + 1] < y1 && b[o + 4] > y0 && b[o + 2] < z1 && b[o + 5] > z0) f(o);
      }
    }
  }

  // nearest hit of a unit ray, or null: {t,x,y,z,nx,ny,nz,top}
  ray(ox, oy, oz, dx, dy, dz, max = 200) {
    const b = this.cb, G = this.G, T = ++this.tick;
    let best = max, ax = -1, sg = 0, bo = -1;
    if (dy < -1e-6) { const t = -oy / dy; if (t > 0 && t < best && isLand(ox + dx * t, oz + dz * t)) { best = t; ax = 1; sg = 1; } }
    let gx = Math.floor((ox - this.gx) / G), gz = Math.floor((oz - this.gz) / G);
    const sx = dx >= 0 ? 1 : -1, sz = dz >= 0 ? 1 : -1, ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
    let tx = ((gx + (sx > 0 ? 1 : 0)) * G + this.gx - ox) * ix, tz = ((gz + (sz > 0 ? 1 : 0)) * G + this.gz - oz) * iz, t0 = 0;
    const ddx = Math.abs(G * ix), ddz = Math.abs(G * iz);
    while (t0 < best) {
      if (gx >= 0 && gz >= 0 && gx < this.gw && gz < this.gh) {
        const k = gz * this.gw + gx;
        for (let q = this.start[k]; q < this.start[k + 1]; q++) {
          const i = this.list[q]; if (this.mark[i] === T) continue; this.mark[i] = T;
          const o = i * 6;
          let a = (b[o] - ox) * ix, c = (b[o + 3] - ox) * ix, n = 0; if (a > c) { const s = a; a = c; c = s; }
          let e = (b[o + 1] - oy) * iy, f = (b[o + 4] - oy) * iy; if (e > f) { const s = e; e = f; f = s; }
          if (e > a) { a = e; n = 1; } if (f < c) c = f;
          e = (b[o + 2] - oz) * iz; f = (b[o + 5] - oz) * iz; if (e > f) { const s = e; e = f; f = s; }
          if (e > a) { a = e; n = 2; } if (f < c) c = f;
          if (a <= c && a > 1e-4 && a < best) { best = a; ax = n; sg = -Math.sign([dx, dy, dz][n]); bo = o; }
        }
      }
      if (tx < tz) { t0 = tx; tx += ddx; gx += sx; } else { t0 = tz; tz += ddz; gz += sz; }
    }
    if (ax < 0) return null;
    return { t: best, x: ox + dx * best, y: oy + dy * best, z: oz + dz * best, nx: ax === 0 ? sg : 0, ny: ax === 1 ? sg : 0, nz: ax === 2 ? sg : 0, top: bo < 0 ? 0 : b[bo + 4], o: bo };
  }
  // is there clear air between here and there? r: how big the thing is, so its own size and what it leans on don't count
  sees(o, p, r = 0) { const x = p.x - o.x, y = p.y - o.y, z = p.z - o.z, d = Math.sqrt(x * x + y * y + z * z); if (d < r + .3) return true; const h = this.ray(o.x, o.y, o.z, x / d, y / d, z / d, d - r * 1.3 - .15); return !h; }
  // the canvas over a shop front, if you are over or in one: { y: its height here, side, a }. e: how much room to give at the edges
  canvas(x, y, z, e = .1) { if (y > 5 || y < 1.4) return null; if (!this.awn) { this.awn = new Map(); for (const a of this.awnings) { const k = Math.floor(a[0] / 40) + ',' + Math.floor(a[1] / 40); (this.awn.get(k) || this.awn.set(k, []).get(k)).push(a); } } const i = Math.floor(x / 40), j = Math.floor(z / 40); for (let p = i - 1; p <= i + 1; p++) for (let q = j - 1; q <= j + 1; q++) for (const a of this.awn.get(p + ',' + q) || []) { const o = (z - a[1]) * a[2]; if (o > -.1 && o < 1.32 + e && Math.abs(x - a[0]) < a[3] / 2 + e) { const t = Math.max(0, Math.min(1, (o - .02) / 1.28)); return { y: 3.34 - .66 * t - .05 * Math.sin(t * Math.PI), side: a[2], a }; } } return null; }
  // in a doorway or at a sash you turn your shoulders and fit
  narrow(p) { for (const d of this.doors) if (Math.abs(p.z - d.z) < 1.5 && p.x > d.x0 - .7 && p.x < d.x1 + .7 && p.y < d.y1) return true; for (const w of this.windows) if (w.sash && Math.abs(p.z - w.z) < .8 && p.x > w.x0 - .3 && p.x < w.x1 + .3 && p.y > w.y0 - 1.4 && p.y < w.y1) return true; return false; }
  // the window's collider drops out of the way while it is open
  setWindow(i, open) { const b = this.cb, w = this.windows[i]; if (w.sash) return this.setSash(i, open ? 1 : 0); w.open = open; b[w.o + 1] = open ? -60 : w.y0; b[w.o + 4] = open ? -59 : w.y1; }
  // a sash part way up: a is 0 shut to 1 full
  setSash(i, a) { const w = this.windows[i]; w.open = a > .88; this.cb[w.o + 1] = w.y0 + (w.y1 - w.y0) * .53 * a; }
  get door() { return this.doors[0]; }
  setDoor(open, i = 0) { const d = this.doors[i], b = this.cb; d.open = open; b[d.o + 1] = open ? -60 : d.y0; b[d.o + 4] = open ? -59 : d.y1; }
  // are you at an open sash, where the only way through is on your knees?
  crawl(p) { for (const w of this.windows) if (w.sash && w.open && Math.abs(p.x - (w.x0 + w.x1) / 2) < 1 && Math.abs(p.z - w.z) < 1.15 && p.y > w.y0 - 1.3 && p.y < w.y0 + .6) return true; return false; }
  topAt(x, z) { let y = isLand(x, z) ? 0 : -4; this.query(x - .01, -20, z - .01, x + .01, 900, z + .01, o => { if (this.cb[o + 4] > y) y = this.cb[o + 4]; }); return y; }
  floorBelow(x, y, z) { const h = this.ray(x, y, z, 0, -1, 0, 900); return h ? h.y : -4; }

  // a place to stand on top of the building at x,z, clear of vents and stair heads
  clearSpot(x, z) {
    let best = [x, this.topAt(x, z), z];
    for (let k = 0; k < 40; k++) {
      const a = k * 2.4, r = Math.sqrt(k) * 1.1, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, y = this.topAt(px, pz); let n = 0;
      this.query(px - .6, y + .05, pz - .6, px + .6, y + 2.4, pz + .6, () => n++); if (!n) return [px, y, pz]; best = [px, y, pz];
    }
    return best;
  }
  // flat, open roof near a place, between two heights
  roofNear(x, z, lo = 20, hi = 400, min = 0) {
    let b = null, bd = 1e9;
    for (const q of this.buildings) { if (q.h < lo || q.h > hi) continue; const d = Math.hypot(q.x - x, q.z - z); if (d >= min && d < bd) { bd = d; b = q; } }
    return b && this.clearSpot(b.x, b.z);
  }

  // height raster + one-sweep shadow volume. Every fragment then needs a single texture read for a sun shadow.
  raster() {
    if (this.hm) return this.hm;
    const c = 5, x0 = -1300, z0 = -4200, w = 1120, h = 1680, H = new Float32Array(w * h), q = this.heights;
    for (let i = 0; i < q.length; i += 5) {
      const a = Math.max(0, Math.round((q[i] - x0) / c)), b = Math.min(w, Math.round((q[i + 2] - x0) / c)), d = Math.max(0, Math.round((q[i + 1] - z0) / c)), e = Math.min(h, Math.round((q[i + 3] - z0) / c)), y = q[i + 4];
      for (let z = d; z < e; z++) for (let x = a, o = z * w + a; x < b; x++, o++) if (H[o] < y) H[o] = y;
    }
    return this.hm = { H, w, h, c, x0, z0 };
  }
  shadow(sx, sy, sz) { return sweep(this.raster(), sx, sy, sz); }
}
