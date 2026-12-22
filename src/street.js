// Things that stand in the street, and the soft shadows under them.
import * as THREE from 'three';
import { mat, merge, M, END, litMaterial } from './shading.js';
import { loft } from './shapes.js';
import { roofMat } from './facade.js';
const cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n), box = (a, b, c) => new THREE.BoxGeometry(a, b, c);
// slot 1 is the lamp itself and burns only after dark
export function streetMat(c) { const m = litMaterial(c); m.fragmentShader = m.fragmentShader.replace('col=mix(col,vec3(2.4,1.7,1.),uFlash);', 'if(k==1)col=a*(.12+4.*uLit);col=mix(col,vec3(2.4,1.7,1.),uFlash);'); m.vertexShader = m.vertexShader; return m; }
// A cast-iron post: stepped base with a hatch, fluted shaft, collar, a long bracket arm and a flat cobra head. Arm reaches along +z.
export function postGeo() {
  const p = [{ g: cyl(.23, .27, .16, 10), m: M(0, .08, 0), s: 0 }, { g: cyl(.15, .21, .55, 10), m: M(0, .43, 0), s: 0 }, { g: cyl(.17, .17, .06, 10), m: M(0, .73, 0), s: 0 }, { g: cyl(.055, .105, 5.6, 10), m: M(0, 3.55, 0), s: 0 }, { g: cyl(.085, .085, .1, 10), m: M(0, 5.5, 0), s: 0 }, { g: new THREE.SphereGeometry(.07, 10, 7), m: M(0, 6.38, 0), s: 0 }, { g: box(.02, .34, .16), m: M(.185, .42, 0), s: 2 }];
  for (let k = 0; k < 6; k++) p.push({ g: box(.018, 4.2, .018), m: M(Math.cos(k * 1.047) * .085, 3, Math.sin(k * 1.047) * .085), s: 0 });
  const arm = new THREE.CatmullRomCurve3([[0, 5.35, 0], [0, 6, .12], [0, 6.27, .6], [0, 6.27, 1.5]].map(v => new THREE.Vector3(...v))); p.push({ g: new THREE.TubeGeometry(arm, 9, .036, 6), s: 0 }, { g: new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(0, 5.55, .03), new THREE.Vector3(0, 6.2, .62)), 1, .016, 5), s: 0 });
  p.push({ g: loft([[0, 6.27, 1.4, .05, .05], [0, 6.275, 1.55, .12, .07, .5], [0, 6.27, 1.85, .17, .075, .6], [0, 6.25, 2.15, .14, .05, .6], [0, 6.24, 2.22, .06, .025, .5]], { seg: 14, axis: 'z' }), s: 0 }, { g: loft([[0, 6.2, 1.62, .08, .02, .6], [0, 6.17, 1.7, .135, .035, .6], [0, 6.165, 1.98, .13, .035, .6], [0, 6.19, 2.08, .07, .02, .6]], { seg: 14, axis: 'z' }), s: 1 });
  return merge(p);
}
export function hydrantGeo() {
  const p = [{ g: cyl(.17, .18, .05, 14), m: M(0, .025, 0), s: 0 }, { g: loft([[0, .05, 0, .11, .11], [0, .1, 0, .115, .115], [0, .5, 0, .1, .1], [0, .53, 0, .135, .135], [0, .57, 0, .135, .135], [0, .59, 0, .11, .11], [0, .68, 0, .085, .085], [0, .73, 0, .03, .03]], { seg: 16 }), s: 0 }, { g: cyl(.028, .03, .05, 6), m: M(0, .75, 0), s: 2 }];
  for (const s of [-1, 1]) p.push({ g: cyl(.055, .055, .1, 10), m: M(s * .13, .42, 0, 0, 0, Math.PI / 2), s: 0 }, { g: cyl(.068, .068, .035, 8), m: M(s * .185, .42, 0, 0, 0, Math.PI / 2), s: 2 }); p.push({ g: cyl(.075, .075, .1, 12), m: M(0, .38, .13, Math.PI / 2), s: 0 }, { g: cyl(.09, .09, .04, 8), m: M(0, .38, .19, Math.PI / 2), s: 2 }); return merge(p);
}
export function mailGeo() {
  const p = [{ g: box(.52, .82, .5), m: M(0, .62, 0), s: 0 }, { g: (() => { const g = new THREE.CylinderGeometry(.25, .25, .52, 18, 1, false, 0, Math.PI); return g; })(), m: M(0, 1.03, 0, 0, 0, Math.PI / 2), s: 0 }, { g: box(.4, .03, .06), m: M(0, 1.1, .235), s: 2 }, { g: box(.34, .22, .012), m: M(0, .75, .256), s: 2 }]; for (const a of [-1, 1]) for (const b of [-1, 1]) p.push({ g: box(.05, .22, .05), m: M(a * .22, .11, b * .2), s: 0 }); return merge(p);
}
// flat patches laid on the road: a car's shadow (slot 0) and the light its lamps throw ahead (slot 1)
export function decalGeo(L, X, beam) {
  const v = [], s = [], q = (x, z0, z1, y, k) => { for (const [a, b] of [[-x, z0], [-x, z1], [x, z1], [-x, z0], [x, z1], [x, z0]]) { v.push(a, y, b); s.push(k); } }; q(X + .55, -L - .5, L + .5, .012, 0); if (beam) q(4.6, L, 17, .02, 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => +(i % 3 === 1)), 3)); g.setAttribute('slot', new THREE.Float32BufferAttribute(s, 1)); return g;
}
// dappled shade under the trees, thrown away from the sun
let treeM = null; export function treeShade(arr, c, group) {
  if (!arr.length) return null; treeM ||= mat('varying vec3 vP;varying vec2 vQ;varying float vS;void main(){vec4 o=instanceMatrix[3];float s=length(instanceMatrix[0].xyz);vec2 dir=normalize(uSun.xz+1e-4);float k=min(2.2,sqrt(max(0.,1.-uSun.y*uSun.y))/max(uSun.y,.2));vec2 q=position.xz*3.2;float al=dot(q,dir);q+=dir*al*(k*.45)-dir*k*4.6*step(.3,s);vQ=position.xz;vS=s;vP=vec3(o.x+q.x*s,o.y+.018,o.z+q.y*s);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
    'varying vec3 vP;varying vec2 vQ;varying float vS;void main(){float r=length(vQ);float leaf=vn(vP.xz*2.6)*.6+vn(vP.xz*6.1)*.4;float a=(1.-smoothstep(.55,1.,r+.35*(leaf-.5)))*mix(.35,1.,smoothstep(.3,.5,leaf+.35*(1.-r)));float day=clamp(uSunCol.r*.6,0.,1.)*sunLit(vP,vec3(0.,1.,0.));gl_FragColor=vec4(0.,0.,0.,a*(.12+.5*day));}', { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const n = arr.length / 4, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), treeM, n), q = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const s = arr[i * 4 + 3]; q.makeScale(s, s, s); q.setPosition(arr[i * 4], arr[i * 4 + 1], arr[i * 4 + 2]); m.setMatrixAt(i, q); } m.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, 0, c.z), 420); m.renderOrder = 1; group.add(m); return m;
}
// every pitched roof in one mesh: two shingled slopes, boarded gables, barge boards and a round attic vent
export function roofs(list) {
  const v = [], col = [], kind = [], C = new THREE.Color(), put = (c, k, ...p) => { C.set(c); for (const q of p) { v.push(...q); col.push(C.r, C.g, C.b); kind.push(k); } }, quad = (c, k, a, b, d, e) => put(c, k, a, b, d, a, d, e), white = 0xe2ddcf;
  for (const r of list) {
    const z = r.axis === 'z', [a, b, c, d] = z ? [r.x0, r.x1, r.z0, r.z1] : [r.z0, r.z1, r.x0, r.x1], P = (s, y, t) => z ? [s, y, t] : [t, y, s], m = (a + b) / 2, k = r.h / (m - a), o = r.over, th = .16, t0 = c - (r.low < 0 || !r.low ? o : 0), t1 = d + (r.low > 0 || !r.low ? o : 0), top = r.y + r.h, eave = r.y - o * k;
    for (const [e, s] of [[a, -1], [b, 1]]) { const E = e + s * o; quad(r.col, 0, P(E, eave + th, t0), P(E, eave + th, t1), P(m, top + th, t1), P(m, top + th, t0)); quad(white, 2, P(E, eave, t0), P(E, eave, t1), P(m, top, t1), P(m, top, t0)); quad(white, 2, P(E, eave - .02, t0), P(E, eave - .02, t1), P(E, eave + th, t1), P(E, eave + th, t0)); for (const [t, q] of [[t0, -.03], [t1, .03]]) quad(white, 2, P(E, eave - .1, t + q), P(E, eave + th + .02, t + q), P(m, top + th + .02, t + q), P(m, top - .12, t + q)); }
    for (const t of [c, d]) { put(r.wall, 1, P(a, r.y, t), P(b, r.y, t), P(m, top, t)); if (r.vent && (t === d) === (r.vent > 0)) { const y = r.y + r.h * .44, w = t + r.vent * .03; for (const [R, g, q] of [[.36, white, 0], [.25, 0x14181b, .02]]) for (let i = 0; i < 20; i++) { const u = i / 20 * 6.2832, n = (i + 1) / 20 * 6.2832; put(g, 2, P(m, y, w + q * r.vent), P(m + Math.cos(u) * R, y + Math.sin(u) * R, w + q * r.vent), P(m + Math.cos(n) * R, y + Math.sin(n) * R, w + q * r.vent)); } } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('col', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1)); g.computeVertexNormals(); return new THREE.Mesh(g, roofMat());
}
