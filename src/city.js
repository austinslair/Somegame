// The city as pure data: layout, buildings, interiors, colliders and ray casts.
// No rendering here, so it also runs in Node for the tests.
// Metres. +x east, +z south, +y up. Manhattan is x -1100..1200, Queens starts near x 1760.

export const AV = 180, ST = 90;            // avenue and street spacing
export const AVW = 15, STW = 9;            // half road widths
export const CHUNK = 540;
export const CI0 = -8, CJ0 = -46, CIN = 34, CJN = 93;   // block index window
export const BRIDGE = { z: -360, half: 14, y: 34, x0: 560, x1: 1010, x2: 1760, x3: 2210, t1: 1180, t2: 1590, top: 132 };
export const LOFT = { x0: 2002, z0: -168, x1: 2034, z1: -140, door: { x: 2018, z: -136 } };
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
export const S = { FLAT: 0, PUNCHED: 1, GLASS: 2, RIBBON: 3, WALKUP: 4, INSIDE: 8, GLOW: 9 };

const BRICK = [0x8d4b36, 0xa0614a, 0x74473a, 0xb98a63, 0x9a7b62, 0x6b5148];
const STONE = [0xb9ab93, 0xa79c8b, 0xc7bba6, 0x8f8a82, 0xd0c6b4];
const STEEL = [0x4d6570, 0x5a6f7c, 0x3e5560, 0x6d7d80, 0x50606e, 0x5d7a78];
const AWNING = [0x2f6b5e, 0xc4502f, 0xe0a436, 0x2f4f77, 0x7b3650, 0xd8d0bd];

export class City {
  constructor() {
    this.chunks = new Map();
    this.col = [];               // x0 y0 z0 x1 y1 z1 per box
    this.points = [];            // things you can use
    this.buildings = [];         // {x,z,w,d,h,open}
    this.cells = new Uint8Array(CIN * CJN);
    this.heights = [];           // boxes that cast shadows
    this.trees = [];
    this.tanks = [];
    this.people = [];
    this.stats = { boxes: 0, enterable: 0, breezeways: 0 };
    this.#layout();
    this.#index();
  }

  // ---- emitters
  chunk(x, z) {
    const k = Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK);
    let c = this.chunks.get(k);
    if (!c) this.chunks.set(k, c = { main: [], near: [], trees: [], tanks: [], x: (Math.floor(x / CHUNK) + .5) * CHUNK, z: (Math.floor(z / CHUNK) + .5) * CHUNK, top: 0 });
    return c;
  }
  box(x0, y0, z0, x1, y1, z1, color, style = 0, o = {}) {
    const { solid = true, near = false, seed = 0 } = o;
    const c = this.chunk((x0 + x1) / 2, (z0 + z1) / 2), l = lin(color);
    (near ? c.near : c.main).push((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, l[0], l[1], l[2], style, seed);
    c.top = Math.max(c.top, y1);
    this.stats.boxes++;
    if (solid) this.col.push(x0, y0, z0, x1, y1, z1);
    if (!near && y1 > 6 && x1 - x0 > 3 && z1 - z0 > 3) this.heights.push(x0, z0, x1, z1, y1);
  }
  solid(x0, y0, z0, x1, y1, z1) { this.col.push(x0, y0, z0, x1, y1, z1); }
  prop(x, y, z, sx, sy, sz, color, style = 0, solid = false) {   // y is the base
    this.box(x - sx / 2, y, z - sz / 2, x + sx / 2, y + sy, z + sz / 2, color, style, { solid, near: true });
  }
  cell(i, j) {
    const a = i - CI0, b = j - CJ0;
    return a < 0 || b < 0 || a >= CIN || b >= CJN ? 0 : this.cells[b * CIN + a];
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
    this.#bridge();
    this.#loft();
    this.#spire();
    this.#piers();
  }

  density(x, z) {
    if (x > 1500) return .62 * Math.exp(-(((x - 1980) / 260) ** 2) - ((z - 330) / 480) ** 2);
    const side = Math.exp(-((x / 900) ** 2));
    return Math.max(Math.exp(-(((z - 350) / 700) ** 2)), .95 * Math.exp(-(((z - 3100) / 620) ** 2))) * side;
  }

  #block(X0, Z0, X1, Z1, r, cx, cz, i, j) {
    this.#street(X0, Z0, X1, Z1, r, cx);
    const x0 = X0 + 4, z0 = Z0 + 4, x1 = X1 - 4, z1 = Z1 - 4;
    if (i === 11 && j === -2) return this.#loftBlock(x0, z0, x1, z1, r);
    const d = this.density(cx, cz), queens = cx > 1500;
    if (r() < .035 && d < .8) {                       // pocket square
      for (let k = 0; k < 14; k++) this.tree(x0 + r() * (x1 - x0), z0 + r() * (z1 - z0), 1 + r() * .5);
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

  #tower(x0, z0, x1, z1, h, r, side) {
    const w = x1 - x0, d = z1 - z0, seed = Math.floor(r() * 997);
    const tall = h > 60;
    const style = tall ? pick(r, [S.GLASS, S.GLASS, S.PUNCHED, S.RIBBON, S.PUNCHED]) : pick(r, [S.WALKUP, S.PUNCHED, S.WALKUP]);
    const color = style === S.GLASS ? pick(r, STEEL) : style === S.RIBBON ? pick(r, [...STONE, ...STEEL]) : tall ? pick(r, STONE) : pick(r, [...BRICK, ...BRICK, ...STONE]);
    const open = w > 13 && r() < (tall ? .16 : .1);
    let y = 0;
    if (open) { this.#hollow(x0, z0, x1, z1, side, color, r, h); y = 6; }
    // tiers
    const tiers = [];
    if (h > 74 && r() < .85) {
      const a = Math.max(12, h * (.18 + r() * .2)), i1 = 2 + r() * Math.min(w, d) * .11;
      tiers.push([a, 0]);
      if (h > 130 && r() < .7) { tiers.push([h * (.62 + r() * .2), i1]); tiers.push([h, i1 + 2 + r() * Math.min(w, d) * .1]); }
      else tiers.push([h, i1]);
    } else tiers.push([h, 0]);
    const gapY = h > 100 && r() < .2 ? Math.round(h * (.4 + r() * .2) / 3.8) * 3.8 : -1;
    let top = 0, inset = 0;
    for (const [t, ins] of tiers) {
      if (t <= y) continue;
      const a = x0 + ins, b = z0 + ins, c = x1 - ins, e = z1 - ins;
      if (gapY > y + 6 && gapY + 7 < t - 6) {
        this.box(a, y, b, c, gapY, e, color, style, { seed });
        this.#breezeway(a, b, c, e, gapY, 7, color, r);
        this.box(a, gapY + 7, b, c, t, e, color, style, { seed });
      } else this.box(a, y, b, c, t, e, color, style, { seed });
      if (style !== S.GLASS) this.box(a - .45, t - .1, b - .45, c + .45, t + .55, e + .45, color, 0, { near: true, solid: false });
      y = t; top = t; inset = ins;
    }
    this.#roof(x0 + inset, z0 + inset, x1 - inset, z1 - inset, top, r, tall, color);
    this.buildings.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w, d, h: top, open });
    if (!open) this.#front(x0, z0, x1, z1, side, r, tall);
    if (style === S.WALKUP && h > 14 && h < 40 && r() < .45) this.#escape((x0 + x1) / 2, side > 0 ? z1 : z0, side, h);
  }

  #front(x0, z0, x1, z1, side, r, tall) {
    const z = side > 0 ? z1 : z0, w = x1 - x0, n = tall ? 1 : Math.max(1, Math.round(w / 12));
    for (let k = 0; k < n; k++) {
      const cx = x0 + w * (k + .5) / n;
      if (r() < .6) this.prop(cx, 3.1, z + side * .7, Math.min(8, w / n - 2), .25, 1.5, pick(r, AWNING));
      this.prop(cx - w / n * .28, 0, z + side * .06, 1.4, 2.5, .2, 0x2b2622);
    }
  }
  #escape(cx, z, side, h) {
    for (let y = 5; y < h - 3; y += 3.8) {
      this.prop(cx, y, z + side * .75, 5, .1, 1.4, 0x2c2f31);
      this.prop(cx, y + .9, z + side * 1.42, 5, .07, .07, 0x2c2f31);
      this.prop(cx - 2.45, y, z + side * 1.42, .07, .95, .07, 0x2c2f31);
      this.prop(cx + 2.45, y, z + side * 1.42, .07, .95, .07, 0x2c2f31);
    }
  }
  #roof(x0, z0, x1, z1, y, r, tall, color) {
    const w = x1 - x0, d = z1 - z0;
    if (w < 8 || d < 8) return;
    // stair head, vents, and either a water tank or a mast
    this.box(x0 + w * .2, y, z0 + d * .3, x0 + w * .2 + 4, y + 3, z0 + d * .3 + 4, color, 0, { near: true });
    for (let k = 0; k < 3; k++) this.prop(x0 + 3 + r() * (w - 6), y, z0 + 3 + r() * (d - 6), 1.5 + r() * 2, 1.1, 1.5 + r(), 0x8a8f90, 0, true);
    if (!tall && r() < .4) this.chunk(x0, z0).tanks.push(x0 + w * .72, y, z0 + d * .65, .9 + r() * .35);
    if (y > 170 && r() < .6) {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, m = 18 + r() * 34;
      this.box(cx - 3, y, cz - 3, cx + 3, y + m * .3, cz + 3, 0x6e7a80, 0);
      this.box(cx - .5, y + m * .3, cz - .5, cx + .5, y + m, cz + .5, 0xb8bdbd, 0);
      this.prop(cx, y + m, cz, .9, .9, .9, 0xff4a2a, S.GLOW);
    }
  }

  // open floor high in a tower: columns, desks, no glass, so you can swing through
  #breezeway(x0, z0, x1, z1, y, h, color, r) {
    this.stats.breezeways++;
    for (const [a, b] of [[x0, z0], [x1 - 1.6, z0], [x0, z1 - 1.6], [x1 - 1.6, z1 - 1.6]]) this.box(a, y, b, a + 1.6, y + h, b + 1.6, color, 0);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    this.box(cx - 3, y, cz - 3, cx + 3, y + h, cz + 3, 0x9a8f7c, S.INSIDE);
    for (let k = 0; k < 6; k++) {
      const px = x0 + 4 + r() * (x1 - x0 - 8), pz = z0 + 4 + r() * (z1 - z0 - 8);
      if (Math.abs(px - cx) < 5 && Math.abs(pz - cz) < 5) continue;
      this.prop(px, y, pz, 1.8, .75, .9, 0xb98e5c, S.INSIDE, true);
      this.prop(px, y + .75, pz, .7, .45, .08, 0x9fd3cf, S.GLOW);
    }
    this.prop(cx, y + h - .15, z0 + 3, x1 - x0 - 6, .1, .4, 0xffe2b0, S.GLOW);
    this.prop(cx, y + h - .15, z1 - 3, x1 - x0 - 6, .1, .4, 0xffe2b0, S.GLOW);
  }

  // a real room: walls with openings, furniture, lights, and a lift to the roof
  #hollow(x0, z0, x1, z1, side, color, r, roofY) {
    this.stats.enterable++;
    const t = .5, h = 6, I = S.INSIDE, zf = side > 0 ? z1 : z0, zb = side > 0 ? z0 : z1;
    const wall = pick(r, [0xcfc3a8, 0x9fb3a6, 0xd8b98e, 0xa9b6bd, 0xc79a86]);
    const F = (a, b, y0, y1, c = color, s = 0) => this.box(a, y0, Math.min(zf, zf - side * t), b, y1, Math.max(zf, zf - side * t), c, s);
    this.box(x0, 0, z0, x0 + t, h, z1, wall, I); this.box(x1 - t, 0, z0, x1, h, z1, wall, I);
    this.box(x0, 0, Math.min(zb, zb + side * t), x1, h, Math.max(zb, zb + side * t), wall, I);
    const cx = (x0 + x1) / 2, dw = 2.2;
    F(x0, x1, 4.2, h); F(x0, cx - dw, 0, .7); F(cx + dw, x1, 0, .7);
    F(cx - dw - .5, cx - dw, 0, 4.2); F(cx + dw, cx + dw + .5, 0, 4.2); F(x0, x0 + 1, 0, 4.2); F(x1 - 1, x1, 0, 4.2);
    this.box(x0 + t, 0, z0 + t, x1 - t, .06, z1 - t, pick(r, [0x8b6a48, 0x59605f, 0xb3a68f]), I, { near: true, solid: false });
    this.box(cx - dw - 1, 4.4, zf + side * .1 - .15, cx + dw + 1, 5.6, zf + side * .1 + .15, pick(r, AWNING), S.GLOW, { near: true, solid: false });
    this.#furnish(pick(r, ['cafe', 'grocer', 'lobby', 'gallery', 'arcade']), x0 + 1.2, z0 + 1.2, x1 - 1.2, z1 - 1.2, 0, r, side);
    if (roofY > 24) {
      const lx = x0 + 2.4, lz = zb + side * 1.2;
      this.prop(lx, 0, lz, 2.4, 3, .5, 0xb9a26a, I);
      this.prop(lx, 3.1, lz + side * .3, .8, .25, .1, 0xffc95e, S.GLOW);
      this.points.push({ kind: 'lift', label: 'Lift to roof', x: lx, y: 0, z: lz + side * 1.6, to: null, bx: (x0 + x1) / 2, bz: (z0 + z1) / 2 });
    }
    this.people.push([cx + (x1 - x0) * .2, 0, (z0 + z1) / 2, r() * 6.28, r()]);
  }

  #furnish(kind, x0, z0, x1, z1, y, r, side) {
    const w = x1 - x0, d = z1 - z0, I = S.INSIDE, P = (...a) => this.prop(...a), zb = side > 0 ? z0 : z1, cx = (x0 + x1) / 2;
    for (let k = 0; k < 3; k++) P(x0 + w * (k + .5) / 3, y + 5.6, (z0 + z1) / 2, 1.8, .12, d * .7, 0xffe0ac, S.GLOW);
    if (kind === 'cafe') {
      P(cx + w * .2, y, zb + side * 4, w * .5, 1.1, 1, 0x7a4a2c, I, true); P(cx + w * .2, y + 1.1, zb + side * 4, w * .52, .08, 1.2, 0xe5dccb, I);
      P(cx + w * .2, y + 1.5, zb + side * .3, w * .5, 2.2, .5, 0x4c3323, I);
      for (let k = 0; k < 6; k++) { const a = x0 + 2 + r() * (w - 4), b = zb + side * (8 + r() * (d - 11)); P(a, y, b, .2, .75, .2, 0x2b2b2b, I); P(a, y + .75, b, 1.2, .07, 1.2, 0xd9c7a4, I, true); P(a + .95, y, b, .5, .5, .5, 0x2f6b5e, I); P(a - .95, y, b, .5, .5, .5, 0x2f6b5e, I); }
    } else if (kind === 'grocer') {
      for (let k = 0; k < Math.floor(w / 4); k++) { const a = x0 + 2.5 + k * 4; P(a, y, (z0 + z1) / 2 - side * 2, .9, 1.9, d * .5, 0x5b6a6b, I, true); for (let q = 0; q < 3; q++) for (let m = 0; m < 5; m++) P(a, y + .45 + q * .5, (z0 + z1) / 2 - side * 2 + (m - 2) * d * .095, 1.05, .32, d * .08, pick(r, AWNING), I); }
    } else if (kind === 'lobby') {
      P(cx, y, zb + side * 5, 5, 1.15, 1.1, 0x3f4a4d, I, true); P(cx, y + 1.15, zb + side * 5, 5.2, .08, 1.3, 0xe8dfd0, I);
      for (const s of [-1, 1]) for (const q of [.3, .7]) P(cx + s * w * .28, y, z0 + d * q, 1.1, 6, 1.1, 0xd9cfba, I, true);
      P(cx, y + 2, zb + side * .3, 6, 2.4, .15, 0x2f6b5e, I);
      for (const s of [-1, 1]) { P(cx + s * w * .38, y, zb + side * d * .65, 1, .5, 3, 0xc4502f, I, true); P(cx + s * w * .42, y, zb + side * d * .85, .8, 1.5, .8, 0x4e7a46, I); }
    } else if (kind === 'gallery') {
      for (let k = 0; k < 5; k++) { P(x0 + w * (k + .5) / 5, y + 1.3, zb + side * .2, w * .13, 2.2, .1, pick(r, AWNING), I); P(x0 + w * (k + .5) / 5, y + 1.7, zb + side * .27, w * .08, 1.2, .1, pick(r, AWNING), I); }
      for (let k = 0; k < 3; k++) { const a = x0 + w * (k + .5) / 3; P(a, y, (z0 + z1) / 2, 1.1, 1, 1.1, 0xe8e2d6, I, true); P(a, y + 1, (z0 + z1) / 2, .5, .5 + r(), .5, pick(r, AWNING), I); }
    } else {
      for (let k = 0; k < Math.floor(w / 2.2); k++) { const a = x0 + 1.2 + k * 2.2; P(a, y, zb + side * 1, 1, 1.9, 1, pick(r, AWNING), I, true); P(a, y + 1.1, zb + side * 1.53, .7, .5, .06, pick(r, [0x7fe0d0, 0xffc95e, 0xff7a4a]), S.GLOW); }
      P(cx, y, (z0 + z1) / 2 + side * 2, 2.6, .85, 1.5, 0x2f4f77, I, true); P(cx, y + .85, (z0 + z1) / 2 + side * 2, 2.3, .05, 1.2, 0x2f6b5e, I);
    }
  }

  #street(x0, z0, x1, z1, r, cx) {
    for (let k = 0; k < 4; k++) {                    // lamps
      const x = x0 + 12 + k * 42;
      for (const [z, s] of [[z0 + .8, -1], [z1 - .8, 1]]) {
        this.prop(x, 0, z, .16, 6.4, .16, 0x33413f);
        this.prop(x, 6.3, z + s * 1, .16, .12, 2.2, 0x33413f);
        this.prop(x, 6.15, z + s * 1.9, .5, .14, .7, 0xffd9a0, S.GLOW);
      }
      if (r() < .55) this.tree(x + 14, z0 + 1.6, .55 + r() * .2);
      if (r() < .55) this.tree(x + 14, z1 - 1.6, .55 + r() * .2);
    }
    if (r() < .5) this.prop(x0 + 3, 0, z0 + 6, .5, .8, .5, 0xd98b2b);
    if (r() < .5) this.prop(x1 - 2, 0, z1 - 14, 1.1, 1.3, .7, 0x2f4f77, 0, true);
    if (r() < .3) { this.prop(x1 - 2.2, 0, (z0 + z1) / 2, .2, 2.5, 5, 0x8fb0b0); this.prop(x1 - 2.6, 2.5, (z0 + z1) / 2, 1.8, .14, 5.4, 0x33413f); }
  }
  tree(x, z, s = 1) { this.chunk(x, z).trees.push(x, 0, z, s); }

  #park(x0, z0, x1, z1, r) {
    const lake = (x, z) => ((x + 60) / 190) ** 2 + ((z + 1300) / 150) ** 2 < 1.15;
    for (let k = 0; k < 34; k++) { const x = x0 + r() * AV, z = z0 + r() * ST; if (!lake(x, z) && Math.abs(Math.sin(x * .012 + z * .009)) > .16) this.tree(x, z, .9 + r() * .9); }
    for (let k = 0; k < 3; k++) { const x = x0 + r() * AV, z = z0 + r() * ST; if (!lake(x, z)) { this.prop(x, 0, z, 2, .45, .6, 0x7a5a3a, 0, true); this.prop(x + 3, 0, z, .14, 4, .14, 0x33413f); this.prop(x + 3, 4, z, .5, .5, .5, 0xffd9a0, S.GLOW); } }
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
    const B = BRIDGE, g = 0x55796f, dk = 0x3c4a4a;
    this.box(B.x1, B.y - 2.2, B.z - B.half, B.x2, B.y, B.z + B.half, dk, 0);
    for (const s of [-1, 1]) {
      this.box(B.x1, B.y, B.z + s * B.half - .3, B.x2, B.y + 1.1, B.z + s * B.half + .3, g, 0);
      for (let x = B.x1; x < B.x2; x += 15) this.box(x, B.y - 6.5, B.z + s * 12 - .4, x + .8, B.y - 2.2, B.z + s * 12 + .4, g, 0, { solid: false });
      this.box(B.x1, B.y - 7.2, B.z + s * 12 - .5, B.x2, B.y - 6.4, B.z + s * 12 + .5, g, 0);
    }
    for (const x of [B.t1, B.t2]) {
      for (const s of [-1, 1]) this.box(x - 4, -8, B.z + s * 17 - 3.4, x + 4, B.top, B.z + s * 17 + 3.4, g, 0);
      for (const y of [12, 60, 94, 124]) this.box(x - 2.6, y, B.z - 14, x + 2.6, y + 6, B.z + 14, g, 0);
      this.box(x - 10, -9, B.z - 26, x + 10, 3, B.z + 26, 0x8b8372, 0);
      for (const s of [-1, 1]) this.prop(x, B.top, B.z + s * 17, 1.6, 1.6, 1.6, 0xff5a30, S.GLOW);
    }
    // piers under the approaches, stepped colliders along the ramps
    for (const [a, b, up] of [[B.x0, B.x1, 1], [B.x3, B.x2, -1]]) {
      const n = 150;
      for (let k = 0; k < n; k++) {
        const p = a + (b - a) * k / n, q = a + (b - a) * (k + 1) / n, y = B.y * (k + 1) / n;
        this.solid(Math.min(p, q), Math.max(-1, y - 2.2), B.z - B.half, Math.max(p, q), y, B.z + B.half);
      }
      for (const s of [-1, 1]) for (let k = 0; k < 15; k++) { const x = a + (b - a) * (k + .5) / 15, y = B.y * (k + .5) / 15; this.solid(x - 15, y, B.z + s * B.half - .3, x + 15, y + 2, B.z + s * B.half + .3); }
      for (let k = 3; k < 10; k++) { const x = a + (b - a) * k / 10, y = B.y * k / 10 - 2; for (const s of [-1, 1]) this.box(x - 1.6, 0, B.z + s * 9 - 1.6, x + 1.6, y, B.z + s * 9 + 1.6, 0x8b8372, 0); }
    }
    for (let x = B.x1 + 10; x < B.x2; x += 12.5) for (const s of [-1, 1]) {
      const y = this.cableY(x);
      if (y > B.y + 2) this.box(x - .12, B.y, B.z + s * 15 - .12, x + .12, y, B.z + s * 15 + .12, 0x9fb0a6, 0, { solid: false });
    }
    for (let x = B.x1 + 20; x < B.x2; x += 37.5) for (const s of [-1, 1]) { this.prop(x, B.y, B.z + s * 12.6, .2, 7, .2, 0x33413f); this.prop(x, B.y + 7, B.z + s * 11.6, .5, .15, 2, 0xffd9a0, S.GLOW); }
  }
  cableY(x) {
    const B = BRIDGE, lo = B.y + 7;
    if (x < B.t1) return lo - 6 + (B.top - lo + 6) * Math.pow(Math.max(0, (x - B.x1) / (B.t1 - B.x1)), 1.6);
    if (x > B.t2) return lo - 6 + (B.top - lo + 6) * Math.pow(Math.max(0, (B.x2 - x) / (B.x2 - B.t2)), 1.6);
    const u = (x - (B.t1 + B.t2) / 2) / ((B.t2 - B.t1) / 2);
    return lo + (B.top - lo) * u * u;
  }

  // home: Marsh's Wash & Net, a laundry with a net loft over it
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
    B(x0, 3.6, z1 - t, x1, 6, z1, teal, 0); B(x0, 0, z1 - t, 2015, .7, z1, teal, 0); B(2021, 0, z1 - t, x1, .7, z1, teal, 0);
    for (const x of [x0, 2014.4, 2021, x1 - .6]) B(x, 0, z1 - t, x + .6, 3.6, z1, teal, 0);
    B(x0, 6, z1 - t, x1, 7, z1, brick, 0); B(x0, 9.2, z1 - t, x1, 10, z1, brick, 0);
    for (const x of [x0, 2010, 2018, 2026, x1 - 1]) B(x, 7, z1 - t, x + 1, 9.2, z1, brick, 0);
    B(x0 - .4, 10, z0 - .4, x1 + .4, 10.6, z1 + .4, 0x54605f, 0);
    this.box(x0 + t, 0, z0 + t, x1 - t, .06, z1 - t, 0xb9c4b8, I, { near: true, solid: false });
    // upper floor with a stairwell along the east wall
    B(x0 + t, H - .3, z0 + t, x1 - 4, H, z1 - t, 0x8b6a48, I); B(x1 - 4, H - .3, z0 + t, x1 - t, H, z0 + 9, 0x8b6a48, I);
    for (let k = 0; k < 14; k++) B(x1 - 4, 0, z1 - 4 - k * .95, x1 - t, H * (k + 1) / 14, z1 - 3.05 - k * .95, 0x6f4f33, I);
    // washers
    for (let k = 0; k < 8; k++) { const x = x0 + 2.2 + k * 1.9; P(x, 0, z0 + 1.4, 1.6, 1.7, 1.5, 0xe6e4da, I, true); P(x, .45, z0 + 2.17, .95, .95, .08, 0x33484c, I); P(x + .4, 1.45, z0 + 2.17, .2, .12, .06, k === 3 ? 0xffb03a : 0x7fe0d0, S.GLOW); }
    P(x0 + 9, 0, z0 + 8, 6, .5, 1, 0xd98b2b, I, true); P(x0 + 6, 0, z0 + 13, 5, .95, 1.6, 0xd9c7a4, I, true); P(x0 + 5, .95, z0 + 13, 1.4, .4, .9, 0x2f6b5e, I);
    // suit rail
    P(2024, 2.1, z0 + 1.3, 7, .08, .08, 0xb9a26a, I); [0xf2ead8, 0xe07b2a, 0x1e3b46, 0xb98a3a, 0x3f7a58, 0x6b4a86].forEach((c, k) => P(2021.4 + k * 1.05, .7, z0 + 1.3, .6, 1.4, .3, c, I));
    // loft: bunk, chart table, nets, radio
    P(x0 + 3, H, z0 + 3, 2.2, .6, 4, 0x6f4f33, I, true); P(x0 + 3, H + .6, z0 + 3, 2, .25, 3.8, 0x37597a, I);
    P(2016, H, z0 + 5, 4, .9, 2, 0x7a5a3a, I, true); P(2016, H + .9, z0 + 5, 3.2, .04, 1.5, 0xe9dcb8, I); P(2018.6, H + .9, z0 + 5, .8, .5, .5, 0x33413f, I); P(2018.6, H + 1.15, z0 + 5.27, .5, .2, .04, 0xffb03a, S.GLOW);
    for (let k = 0; k < 7; k++) P(x0 + 1.2, H + 1 + (k % 3) * .7, z1 - 4 - k * 1.3, .4, .5, .9, [0xd98b2b, 0xc4502f, 0xe9dcb8][k % 3], I);
    for (const [y, n] of [[4.5, 3], [9.6, 3]]) for (let k = 0; k < n; k++) P(x0 + 5 + k * 9, y, (z0 + z1) / 2, .5, .15, 14, 0xffdca6, S.GLOW);
    // sign and roof tank
    B(2011, 10.6, z1 - 1, 2025, 13.4, z1 - .6, 0x173c3c, 0, { near: true }); P(2018, 11.2, z1 - .5, 11, .35, .1, 0xffb03a, S.GLOW); P(2018, 12, z1 - .5, 8, .8, .1, 0xf2ead8, S.GLOW);
    this.chunk(2012, -150).tanks.push(2007, 10.6, z0 + 6, 1.1);
    this.points.push({ kind: 'wash', label: 'Wash your suit', x: x0 + 7.9, y: 0, z: z0 + 3.4 }, { kind: 'suits', label: 'Change suit', x: 2024, y: 0, z: z0 + 2.9 });
    this.heights.push(x0, z0, x1, z1, 10); this.stats.enterable++;
    this.buildings.push({ x: 2018, z: -154, w: 32, d: 28, h: 10.6, open: true });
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
    this.box(x - H, 0, z - H, x + H, .08, z + H, 0x3c4a4a, I, { near: true, solid: false });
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
    return { t: best, x: ox + dx * best, y: oy + dy * best, z: oz + dz * best, nx: ax === 0 ? sg : 0, ny: ax === 1 ? sg : 0, nz: ax === 2 ? sg : 0, top: bo < 0 ? 0 : b[bo + 4] };
  }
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
  shadow(sx, sy, sz) {
    const { H, w, h, c } = this.raster(), S = new Float32Array(H), L = Math.hypot(sx, sz), tan = sy / Math.max(L, 1e-3);
    if (Math.abs(sz) > Math.abs(sx)) {
      const dz = Math.sign(sz), k = sx / Math.abs(sz), drop = c * Math.hypot(1, k) * tan;
      for (let n = 1; n < h; n++) { const z = dz > 0 ? h - 1 - n : n, p = (z + dz) * w, o = z * w; for (let x = 0; x < w; x++) { const f = x + k, i = Math.floor(f); if (i < 0 || i >= w - 1) continue; const v = S[p + i] + (S[p + i + 1] - S[p + i]) * (f - i) - drop; if (v > S[o + x]) S[o + x] = v; } }
    } else {
      const dx = Math.sign(sx), k = sz / Math.abs(sx), drop = c * Math.hypot(1, k) * tan;
      for (let n = 1; n < w; n++) { const x = dx > 0 ? w - 1 - n : n, p = x + dx; for (let z = 0; z < h; z++) { const f = z + k, i = Math.floor(f); if (i < 0 || i >= h - 1) continue; const a = S[i * w + p], v = a + (S[(i + 1) * w + p] - a) * (f - i) - drop, o = z * w + x; if (v > S[o]) S[o] = v; } }
    }
    return S;
  }
}
