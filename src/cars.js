// Four everyday vehicles, built from side profiles. Slots: 0 paint, 1 glass, 2 rubber and trim, 3 headlight, 4 tail light, 5 metal, 6 roof sign
import * as THREE from 'three';
import { merge, M } from './shading.js';
// a side profile [z, y] pulled across the car's width; `lean` tucks the top inward above y0
function pull(pts, width, x, lean = 0, y0 = 0, h = 1, arches = null, bevel = 0, seg = 5) {
  const s = new THREE.Shape(); pts.forEach(([z, y], i) => i ? s.lineTo(z, y) : s.moveTo(z, y)); if (arches) for (const [z, r, y] of arches) { s.lineTo(z + r, y); s.absarc(z, y + .06, r, 0, Math.PI, false); s.lineTo(z - r, y); } s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, steps: 1, curveSegments: seg, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * .7, bevelOffset: -bevel * .7, bevelSegments: 1 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2); g.translate(x, 0, 0);
  if (lean) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - lean * Math.max(0, (p.getY(i) - y0) / h))); g.computeVertexNormals(); }
  return g;
}
const SPEC = {
  sedan: { L: 2.3, w: 1.82, wz: 1.42, r: .34, body: [[-2.3, .34], [-2.33, .66], [-2.2, .98], [-1.5, 1.02], [1, .99], [1.95, .86], [2.27, .7], [2.3, .34]], belt: .99, cab: [[-1.85, .99], [-1.12, 1.43], [.15, 1.46], [.98, .98]], roof: [[-1.18, 1.4], [.2, 1.43], [.1, 1.5], [-1.08, 1.48]], posts: [-.42], lights: .72 },
  suv: { L: 2.32, w: 1.92, wz: 1.45, r: .38, body: [[-2.32, .42], [-2.36, .8], [-2.3, 1.14], [1.05, 1.12], [2.02, 1.03], [2.28, .86], [2.3, .42]], belt: 1.12, cab: [[-2.24, 1.13], [-2, 1.68], [.22, 1.72], [.98, 1.11]], roof: [[-2.08, 1.65], [.27, 1.69], [.15, 1.77], [-1.98, 1.75]], posts: [-.4, -1.45], lights: .86 },
  van: { L: 2.75, w: 2, wz: 1.75, r: .38, body: [[-2.75, .42], [-2.78, 1], [-2.72, 2.42], [-2.6, 2.5], [.95, 2.5], [1.25, 2.4], [2, 1.36], [2.6, 1.12], [2.76, .92], [2.78, .42]], belt: 1.35, lights: .92 },
};
// `lite` drops the small parts and bevels for phones and headsets
export function carGeo(kind, lite = false) {
  const taxi = kind === 'taxi', c = SPEC[taxi ? 'sedan' : kind], p = [], w = c.w, X = w / 2, B = (x, y, z, a, b, d, s, rx = 0) => p.push({ g: new THREE.BoxGeometry(a, b, d), m: M(x, y, z, rx), s });
  const by = c.body[0][1]; p.push({ g: pull(c.body, w, 0, 0, 0, 1, [[c.wz, c.r + .09, by], [-c.wz, c.r + .09, by]], lite ? 0 : .07, lite ? 3 : 5), s: 0 });
  B(0, by + .2, 0, w - .42, .5, c.L * 2 - .3, 2); B(0, by + .02, c.L - .02, w - .1, .15, .12, 2); B(0, by + .02, -c.L + .0, w - .1, .15, .12, 2); for (const s of [-1, 1]) B(s * (X - .01), by + .03, 0, .05, .1, c.wz * 2 - c.r * 2 - .3, 2);
  if (c.cab) {
    const h = c.cab[1][1] - c.belt, lean = .17, [a, b, d, e] = c.cab; p.push({ g: pull(c.cab, w - .2, 0, lean, c.belt, h), s: 1 }, { g: pull(c.roof, w - .16, 0, lean, c.belt, h), s: 0 });
    // pillars, one strip per side
    const strip = (q, r, t) => { for (const s of [-1, 1]) p.push({ g: pull([q, r, [r[0] + t, r[1]], [q[0] + t, q[1]]], .05, s * (X - .1), lean, c.belt, h), s: 0 }); }; strip([e[0] - .1, e[1]], [d[0] - .08, d[1] - .02], .11); strip([a[0], a[1]], [b[0], b[1] - .02], .13); for (const z of c.posts) strip([z - .04, c.belt], [z - .06, d[1] - .03], .09);
  } else { // van: windscreen, cab windows, rear doors
    p.push({ g: new THREE.BoxGeometry(w - .28, 1.2, .03), m: M(0, 1.88, 1.655, -.625), s: 1 }); for (const s of [-1, 1]) { p.push({ g: pull([[.55, 1.42], [.55, 2.15], [1.22, 2.15], [1.74, 1.42]], .02, s * (X + .005)), s: 1 }); B(s * (X + .002), 1.45, -.9, .012, 1.9, .02, 2); B(s * (X + .005), 1.42, -.6, .015, .05, 2.1, 2); B(s * .45, 1.85, -c.L - .035, .7, .6, .02, 1); } B(0, 1.45, -c.L - .035, .025, 1.8, .02, 2);
  }
  for (const s of [-1, 1]) {
    if (!lite) for (const z of kind === 'van' ? [.42] : [.62, c.posts[0], -1.15]) B(s * (X + .001), (by + c.belt) / 2 + .08, z, .012, c.belt - by - .2, .018, 2); if (!lite) for (const z of kind === 'van' ? [.62] : [-.2, -.98]) B(s * (X + .012), c.belt - .12, z, .03, .035, .17, 5);
    B(s * (X + .1), c.belt + .08, kind === 'van' ? 1.55 : .74, .2, .14, .1, 0); if (!lite) B(s * (X + .1), c.belt + .08, (kind === 'van' ? 1.55 : .74) - .055, .16, .1, .012, 1);
    B(s * (X - .27), c.lights, c.L - .02, .4, .13, .1, 3); B(s * (X - .2), c.lights + .1, -c.L - .015, .28, .16, .08, 4);
    for (const z of [c.wz, -c.wz]) { p.push({ g: new THREE.CylinderGeometry(c.r, c.r, .23, lite ? 14 : 28), m: M(s * (X - .11), c.r, z, 0, 0, Math.PI / 2), s: 2 }, { g: new THREE.CylinderGeometry(c.r * .62, c.r * .66, .02, lite ? 12 : 24), m: M(s * (X + .015), c.r, z, 0, 0, -s * Math.PI / 2), s: 5 }); if (!lite) for (let k = 0; k < 3; k++) p.push({ g: new THREE.BoxGeometry(.012, c.r * 1.2, .035), m: M(s * (X + .028), c.r, z, k * Math.PI / 3), s: 2 }); }
  }
  B(0, c.lights - .02, c.L + .005, w - .98, .15, .05, 2); if (!lite) for (let k = 0; k < 2; k++) B(0, c.lights - .05 + k * .06, c.L + .035, w - 1.02, .016, .02, 5); B(0, by + .16, c.L + .04, .42, .11, .02, 5); B(0, c.lights - .1, -c.L - .05, .42, .12, .02, 5);
  if (taxi) { B(0, 1.6, -.4, .75, .2, .24, 6); if (!lite) for (const s of [-1, 1]) for (let k = 0; k < 11; k++) B(s * (X + .004), .8 + (k % 2) * .06, -1.05 + k * .15, .01, .06, .15, 2); }
  return merge(p);
}
