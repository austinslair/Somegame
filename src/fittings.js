// What gets bolted to a building: iron fire escapes, window air conditioners, and the pipes and cowls on a roof. Plus the skins they wear:
// painted iron that has started to rust, and spangled galvanised sheet.
import * as THREE from 'three';
import { merge, M, litMaterial } from './shading.js';
const box = (a, b, c) => new THREE.BoxGeometry(a, b, c), cyl = (a, b, h, n = 14, o = false) => new THREE.CylinderGeometry(a, b, h, n, 1, o), V = (...a) => new THREE.Vector3(...a);
const rod = (a, b, r, n = 6) => new THREE.TubeGeometry(new THREE.LineCurve3(V(...a), V(...b)), 1, r, n), bent = (pts, r, seg = 10, n = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), seg, r, n);
// ---- skins
export function ironMat() { // slot 0 painted iron, 1 open grating
  const m = litMaterial([0x39443f, 0x39443f, 0x5a3a28], [], { side: THREE.DoubleSide });
  m.fragmentShader = m.fragmentShader.replace('float gr=smoothstep(', `if(k==1){vec2 q=vec2(vL.x/.105,vL.z/.034),w=fwidth(q);float b=max(step(abs(fract(q.y)-.5),.21),step(abs(fract(q.x)-.5),.09));float far=smoothstep(.35,.9,w.y);if(far<.5&&b<.5)discard;a*=mix(1.,.55,far);}
      {float r1=vn(vL.xy*7.+vL.z*5.+vP.x*.13),r2=vn(vL.xz*31.+vL.y*17.);a=mix(a,vec3(.075,.036,.02)*(.7+.6*r2),.85*smoothstep(.6,.8,r1*.75+r2*.25));}
      float gr=smoothstep(`).replace('col=mix(col,vec3(2.4,1.7,1.),uFlash);', 'col+=a*vec3(1.,.72,.45)*uLit*.22+pow(1.-clamp(abs(dot(n,v)),0.,1.),3.)*(uAmb*.35+vec3(1.,.7,.4)*uLit*.03);col=mix(col,vec3(2.4,1.7,1.),uFlash);'); return m;
}
// slot 1 and 3 are bare sheet
export const galv = m => { m.fragmentShader = m.fragmentShader.replace('float gr=smoothstep(', `float sheet=(k==1||k==3||k==0)?1.:0.;if(sheet>.5){a*=k==0?.72:.5;vec2 q=vec2(vL.x+vL.z*.7,vL.y)*16.;float s1=h21(floor(q+vn(q*1.7)*1.4)),s2=vn(vec2(vL.x*9.+vL.z*9.,vL.y*1.1));a*=.86+.2*s1*(1.-smoothstep(.3,1.2,fwidth(q.x)))+.12*s2;a=mix(a,vec3(.12,.07,.04),.55*smoothstep(.7,.9,vn(vL.xz*5.+vL.y*3.))*smoothstep(.45,.0,vL.y));}
      float gr=smoothstep(`).replace('col=mix(col,vec3(2.4,1.7,1.),uFlash);', 'if(sheet>.5){vec3 rr=reflect(-v,n);col+=(.10+.5*pow(1.-clamp(dot(n,v),0.,1.),4.))*mix(uBounce*.5+.01,skyBase(vec3(rr.x,abs(rr.y),rr.z)),smoothstep(-.15,.3,rr.y));}col=mix(col,vec3(2.4,1.7,1.),uFlash);'); return m; };
// ---- one landing of a fire escape. way: 1 or -1 for the way its stair climbs to the next, 0 for the top one
export function escapeGeo(way = 1) {
  const p = [], B = (x, y, z, a, b, d, s = 0, ...r) => p.push({ g: box(a, b, d), m: M(x, y, z, ...r), s }), R = (a, b, r = .012, n = 6) => p.push({ g: rod(a, b, r, n), s: 0 }), D = 1.42, W = 2.5, H = 1.02;
  for (const z of [.06, D]) { B(0, 0, z, 2 * W, .11, .018); B(0, .05, z, 2 * W, .014, .06); B(0, -.05, z, 2 * W, .014, .06); } for (const x of [-W, W]) B(x, 0, (D + .06) / 2, .018, .11, D - .06); for (const x of [-1.25, 0, 1.25]) B(x, -.02, (D + .06) / 2, .03, .06, D - .1);
  { const g = new THREE.PlaneGeometry(2 * W - .04, D - .1, 1, 1).rotateX(-Math.PI / 2); p.push({ g, m: M(0, .045, (D + .06) / 2), s: 1 }); }
  // railing: two rails, square posts with a knob, and close bars between
  for (const [y, r] of [[H, .021], [H - .13, .01], [.13, .01]]) { R([-W, y, D], [W, y, D], r, 7); for (const s of [-W, W]) R([s, y, .08], [s, y, D], r, 7); }
  for (const x of [-W, -1.25, 0, 1.25, W]) { B(x, H / 2, D, .036, H, .036); p.push({ g: new THREE.SphereGeometry(.03, 8, 6), m: M(x, H + .035, D), s: 0 }); } for (let i = 1; i < 40; i++) if (i % 10) B(-W + i * .125, H / 2 - .0, D, .012, H - .14, .012); for (const s of [-W, W]) for (let i = 1; i < 10; i++) B(s, H / 2, .1 + i * .132, .012, H - .14, .012);
  // scrolled brackets back to the wall
  for (const x of [-2.1, 0, 2.1]) { p.push({ g: bent([[x, -.08, D - .08], [x, -.2, D - .5], [x, -.6, .32], [x, -1.02, .05]], .02, 9), s: 0 }, { g: bent([[x, -.3, .5], [x, -.2, .34], [x, -.3, .22], [x, -.42, .3], [x, -.4, .42]], .011, 9, 5), s: 0 }); B(x, -.55, .02, .06, 1.1, .02); for (const y of [-.15, -.95]) p.push({ g: cyl(.022, .022, .03, 6), m: M(x, y, .04, Math.PI / 2), s: 0 }); }
  if (way) { // the stair: channel strings, open treads, and a handrail with its own bars
    const h = 3.8, L = 3.05, a = Math.atan2(h, L), n = 13, z0 = .62, z1 = 1.22, X = t => way * (-1.52 + L * t); for (const z of [z0, z1]) { const len = Math.hypot(h, L); B(0, h / 2 + .03, z, len, .15, .014, 0, 0, 0, way * a); for (const o of [-.07, .07]) B(-way * Math.sin(a) * o, h / 2 + .03 + Math.cos(a) * o, z, len, .014, .045, 0, 0, 0, way * a); }
    for (let i = 1; i < n; i++) { const t = i / n; p.push({ g: new THREE.PlaneGeometry(.25, z1 - z0).rotateX(-Math.PI / 2), m: M(X(t), h * t + .02, (z0 + z1) / 2), s: 1 }); B(X(t) - way * .12, h * t + .01, (z0 + z1) / 2, .012, .035, z1 - z0); }
    R([X(.04), 1, z1], [X(1), h + .92, z1], .017, 7); for (let i = 0; i <= 8; i++) { const t = .06 + i * .115; B(X(t), h * t + .5, z1, .014, .92, .014); }
  } else { for (const x of [1.3, 1.72]) R([x, .05, .16], [x, 2.5, .16], .016); for (let i = 1; i < 9; i++) R([1.3, i * .29, .16], [1.72, i * .29, .16], .01, 5); }
  return merge(p);
}
export function escapeFar(way = 1) { const p = [], B = (x, y, z, a, b, d, ...r) => p.push({ g: box(a, b, d), m: M(x, y, z, ...r), s: 0 }); B(0, 0, .75, 5, .05, 1.36); B(0, 1.02, 1.42, 5, .05, .05); B(0, .5, 1.42, 5, .035, .03); for (const s of [-2.5, 2.5]) B(s, 1.02, .75, .05, .05, 1.36); for (const x of [-2.5, -1.25, 0, 1.25, 2.5]) B(x, .5, 1.42, .04, 1, .04); if (way) for (const z of [.62, 1.22]) B(0, 1.9, z, 4.87, .16, .03, 0, 0, way * Math.atan2(3.8, 3.05)); return merge(p); }
// ---- a window air conditioner, seen from the street: coil and fan behind a grille, louvred sides, a rusty pan and its bracket
export function acGeo() {
  const p = [], B = (x, y, z, a, b, d, s, ...r) => p.push({ g: box(a, b, d), m: M(x, y, z, ...r), s }), W = .62, H = .4, F = .5; B(0, H / 2, .19, W, H, .52, 0); B(0, H + .006, .2, W + .02, .014, .56, 0); B(0, .006, .22, W + .02, .03, .56, 3); B(0, H / 2 + .005, F - .049, W - .06, H - .07, .008, 2);
  for (const s of [-1, 1]) { B(s * (W / 2 - .014), H / 2, F - .03, .028, H, .05, 0); B(0, H / 2 + s * (H / 2 - .014), F - .03, W, .028, .05, 0); for (let k = 0; k < 7; k++) B(s * (W / 2 + .004), .09 + k * .037, .3, .012, .012, .26, 2, 0, 0, s * .5); }
  for (let k = 0; k < 22; k++) B(-.27 + k * .0257, H / 2, F - .03, .004, H - .06, .006, 1); for (const r of [.05, .1, .148]) p.push({ g: new THREE.TorusGeometry(r, .004, 5, 22), m: M(.08, H / 2 + .01, F - .018), s: 1 }); p.push({ g: cyl(.03, .03, .014, 12), m: M(.08, H / 2 + .01, F - .018, Math.PI / 2), s: 1 }); for (let k = 0; k < 4; k++) B(.08 + Math.cos(k * 1.571 + .4) * .075, H / 2 + .01 + Math.sin(k * 1.571 + .4) * .075, F - .04, .12, .055, .004, 4, .3, 0, k * 1.571 + .4);
  for (const s of [-1, 1]) { p.push({ g: rod([s * .22, -.32, -.06], [s * .22, -.01, .4], .011), s: 2 }); B(s * .22, -.17, -.07, .03, .34, .012, 2); } B(0, .19, -.055, .92, .42, .02, 4); return merge(p);
}
// ---- roof pipes: a cowl on straps, a spinning ventilator, and a gooseneck
export function ventGeo() {
  const p = [], L = (pts, n = 20) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n), B = (x, y, z, a, b, d, s, ...r) => p.push({ g: box(a, b, d), m: M(x, y, z, ...r), s });
  const cowl = (x, z, h, r) => { p.push({ g: L([[r * 2.1, 0], [r * 1.9, .015], [r * 1.12, .09], [r * 1.02, .13]]), m: M(x, 0, z), s: 2 }, { g: L([[r, 0], [r, h * .48], [r * 1.07, h * .485], [r * 1.07, h * .515], [r, h * .52], [r, h], [r * 1.05, h + .008], [r * .92, h + .008], [r * .92, h - .12]]), m: M(x, 0, z), s: 1 }, { g: L([[0, r * 1.05], [r * .5, r * .85], [r * 1.5, r * .3], [r * 1.95, .02], [r * 1.98, -.015], [r * 1.9, -.015], [r * 1.4, r * .2], [0, r * .7]]), m: M(x, h + r * .75, z), s: 1 }, { g: L([[r * 1.3, r * .1], [r * 1.32, r * .75], [r * 1.24, r * .75], [r * 1.22, r * .1]]), m: M(x, h - r * .3, z), s: 1 }); for (let k = 0; k < 3; k++) { const a = k * 2.094; B(x + Math.cos(a) * r * 1.12, h + r * .4, z + Math.sin(a) * r * 1.12, .006, r * 1.5, .024, 3, 0, -a, 0); } B(x + r, h / 2, z, .008, h, .016, 3); };
  cowl(0, 0, .74, .13);
  { const x = .46, z = .22, h = .4, r = .1; p.push({ g: L([[r * 2.1, 0], [r * 1.12, .07], [r, .1], [r, h], [r * 1.25, h + .01], [r * 1.25, h + .03], [r * .9, h + .03]]), m: M(x, 0, z), s: 1 }); for (let k = 0; k < 18; k++) { const a = k * .349, g = new THREE.BufferGeometry(), v = [], ix = []; for (let i = 0; i <= 6; i++) { const t = i / 6, y = h + .03 + .26 * t, R = .05 + .115 * Math.sin(Math.PI * (.12 + .8 * t)), b = a + .5 * Math.sin(Math.PI * t); v.push(Math.cos(b) * R, y, Math.sin(b) * R, Math.cos(b + .24) * R * .86, y, Math.sin(b + .24) * R * .86); if (i) { const q = i * 2; ix.push(q - 2, q, q - 1, q - 1, q, q + 1); } } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); p.push({ g, m: M(x, 0, z), s: 3 }); } p.push({ g: new THREE.SphereGeometry(.075, 14, 6, 0, 6.3, 0, 1.4), m: M(x, h + .24, z, 0, 0, 0, 1, .7, 1), s: 3 }); }
  p.push({ g: bent([[-.36, 0, .15], [-.36, .5, .15], [-.36, .82, .15], [-.3, .96, .15], [-.2, .98, .15], [-.11, .9, .15], [-.1, .74, .15]], .046, 22, 14), s: 2 }, { g: L([[.11, 0], [.075, .05], [.05, .08]], 14), m: M(-.36, 0, .15), s: 2 }, { g: new THREE.TorusGeometry(.048, .009, 6, 16), m: M(-.1, .745, .15, Math.PI / 2), s: 3 }, { g: new THREE.TorusGeometry(.05, .008, 6, 16), m: M(-.36, .42, .15, Math.PI / 2), s: 3 });
  return merge(p);
}
