// What hangs on the front of a building at street level: canvas awnings on their frames, and brownstone doors with iron stoop rails.
// Only the nearest are drawn, each kind as one batch. Local axes: x along the wall, +z out towards the street.
import * as THREE from 'three';
import { merge, M, litMaterial, mat, END } from './shading.js';
import { soft } from './props.js';
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), rod = (a, b, r, n = 6) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); return new THREE.TubeGeometry(new THREE.LineCurve3(A, B), 1, r, n); };
// ---- a one-metre-wide awning, stretched to fit. slot 0 canvas, 1 scalloped edge, 2 frame
export function awningGeo() {
  const v = [], n = [], k = [], tri = (a, b, c, N, s) => { for (const p of [a, b, c]) { v.push(...p); n.push(...N); k.push(s); } }, P = i => { const t = i / 5; return [3.34 - .66 * t - .05 * Math.sin(t * Math.PI), .02 + 1.28 * t]; };
  for (let i = 0; i < 5; i++) { const [y0, z0] = P(i), [y1, z1] = P(i + 1), l = Math.hypot(y1 - y0, z1 - z0), N = [0, (z1 - z0) / l, (y0 - y1) / l]; for (let j = 0; j < 7; j++) { const a = j / 7 - .5, b = (j + 1) / 7 - .5; tri([a, y0, z0], [a, y1, z1], [b, y0, z0], N, 0); tri([b, y0, z0], [a, y1, z1], [b, y1, z1], N, 0); } for (const s of [-.5, .5]) tri([s, y0, z0], [s, y1, z1], [s, 2.66, .02 + (z0 + z1) / 2 * 0], [Math.sign(s), 0, 0], 0); }
  const [ye, ze] = P(5); for (let j = 0; j < 14; j++) { const a = j / 14 - .5, b = (j + 1) / 14 - .5; tri([a, ye, ze], [a, ye - .27, ze + .01], [b, ye, ze], [0, 0, 1], 1); tri([b, ye, ze], [a, ye - .27, ze + .01], [b, ye - .27, ze + .01], [0, 0, 1], 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('slot', new THREE.Float32BufferAttribute(k, 1));
  const f = merge([-.47, 0, .47].flatMap(x => [{ g: box(.008, .03, 1.3), m: M(x, 2.67, .66), s: 2 }]).concat([{ g: box(1, .035, .035), m: M(0, 2.67, 1.28), s: 2 }]));
  const o = new THREE.BufferGeometry(); for (const [a, q] of [['position', 3], ['normal', 3], ['slot', 1]]) { const A = g.attributes[a].array, B = f.attributes[a].array, C = new Float32Array(A.length + B.length); C.set(A); C.set(B, A.length); o.setAttribute(a, new THREE.BufferAttribute(C, q)); } return o;
}
export const awningMat = () => mat(`attribute float slot;varying vec3 vP,vN,vC;varying vec2 vU;flat varying float vS,vW;void main(){vS=slot;vW=length(instanceMatrix[0].xyz);vU=vec2(position.x*vW,position.y);vec4 p=instanceMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(instanceMatrix)*vec3(normal.x/(vW*vW),normal.yz);vC=instanceColor;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vP-cameraPosition),1.);}`,
  `varying vec3 vP,vN,vC;varying vec2 vU;flat varying float vS,vW;void main(){vec3 n=normalize(vN),V=normalize(vP-cameraPosition);float in1=0.;if(dot(n,V)>0.){n=-n;in1=1.;}vec3 a=vC;float px=max(fwidth(vU.x),1e-4);
    float sn=floor(vW/.34+.5),w=vW/sn,x=vU.x+vW*.5,st=abs(fract(x/(2.*w))-.5)*2.*w;float str=step(.5,fract(vW*7.31));float e=clamp((st-w*.5)/px+.5,0.,1.);a=mix(a,vec3(.62,.59,.5),e*str);
    if(vS>.5&&vS<1.5){float f=(fract(x/w)-.5)*w,cut=2.41+w*.5-sqrt(max(0.,w*w*.25-f*f));cut=min(cut,2.55);if(vU.y<cut)discard;a*=1.-.35*(1.-smoothstep(.0,.018,vU.y-cut));}
    if(vS>1.5)a=vec3(.05,.052,.055);else{a*=.9+.14*vn(vec2(vU.x*3.,vU.y*9.));a*=1.-.3*smoothstep(.6,.9,vn(vP.xz*1.7+vP.y));n=normalize(n+vec3(vn(vec2(vU.x*2.2,vU.y*3.))-.5,0.,vn(vec2(vU.x*2.2+9.,vU.y*3.))-.5)*.25);}
    float sh=sunLit(vP,n);vec3 col=shadeO(a,n,vP,sh,in1>.5?.6:1.);if(vS<1.5)col+=in1*a*(uSunCol*.18*sunLit(vP,vec3(0.,1.,0.))+vec3(1.,.66,.36)*uLit*.35);col=fogged(col,vP);float alpha=1.;${END}}`, { side: THREE.DoubleSide });
// ---- a panelled door in its frame, with a lantern, a letterbox, and iron rails down four steps
export function stoopGeo() {
  const p = [], B = (x, y, z, a, b, d, s) => p.push({ g: box(a, b, d), m: M(x, y, z), s }), S = (x, y, z, a, b, d, s, e = .012) => p.push({ g: soft(a, b, d, e), m: M(x, y, z), s }), Z = .2, C = (x, y, z, r, R, h, s, n = 14, rx = 0, rz = 0) => p.push({ g: new THREE.CylinderGeometry(r, R, h, n), m: M(x, y, z, rx, 0, rz), s });
  // the surround: two panelled pilasters on plinths carry a frieze and a hood on scrolled brackets. The doors stand well back between them.
  for (const s of [-1, 1]) { const x = s * .79; B(x, 2.0, Z + .06, .24, 2.36, .16, 5); for (const e of [-1, 1]) B(x + e * .095, 2.06, Z + .146, .03, 1.94, .02, 5); for (const y of [1.09, 3.03]) B(x, y, Z + .146, .22, .03, .02, 5); S(x, .92, Z + .08, .3, .24, .22, 5); S(x, 1.07, Z + .07, .27, .05, .19, 5); S(x, 3.13, Z + .07, .27, .05, .19, 5); S(x, 3.2, Z + .08, .3, .08, .22, 5); B(s * .655, 2.0, Z + .02, .05, 2.36, .1, 5);
    S(x, 3.42, Z + .14, .13, .3, .24, 5, .02); C(x, 3.52, Z + .24, .06, .06, .14, 5, 16, 0, Math.PI / 2); C(x, 3.33, Z + .17, .042, .042, .14, 5, 14, 0, Math.PI / 2); }
  B(0, 3.4, Z + .05, 1.84, .32, .14, 5); B(0, 3.24, Z + .07, 1.86, .035, .17, 5); for (let k = -4; k <= 4; k++) if (Math.abs(k) < 4.5) B(k * .14, 3.53, Z + .15, .07, .06, .06, 5); S(0, 3.61, Z + .15, 1.98, .07, .4, 5); S(0, 3.675, Z + .17, 2.08, .06, .46, 5, .02); B(0, 3.72, Z + .12, 1.9, .03, .34, 5); S(0, .815, Z + .12, 1.5, .05, .3, 5);
  // a lantern pane over the doors
  B(0, 3.03, Z, 1.28, .3, .03, 4); for (const x of [-.32, 0, .32]) B(x, 3.03, Z + .02, .022, .3, .03, 0); B(0, 2.87, Z + .03, 1.28, .07, .08, 0); B(0, 3.19, Z + .02, 1.28, .03, .05, 0);
  // two leaves: stiles and rails, a tall light above, a raised panel below
  for (const s of [-1, 1]) { const x = s * .315, w = .61; for (const e of [-1, 1]) B(x + e * (w / 2 - .05), 1.84, Z + .02, .1, 1.98, .045, 0); for (const [y, h] of [[.96, .22], [1.6, .16], [2.78, .1]]) B(x, y, Z + .02, w - .2, h, .045, 0); B(x, 1.29, Z + .008, w - .2, .46, .02, 0); S(x, 1.29, Z + .024, w - .29, .36, .03, 0, .014); for (const e of [-1, 1]) { B(x + e * .2, 1.295, Z + .036, .014, .45, .016, 0); B(x, 1.295 + e * .222, Z + .036, .41, .014, .016, 0); }
    B(x, 2.205, Z + .012, w - .2, 1.05, .012, 4); for (const e of [-1, 1]) { B(x + e * .199, 2.205, Z + .034, .014, 1.05, .018, 0); B(x, 2.205 + e * .518, Z + .034, .41, .014, .018, 0); } B(x, 2.42, Z + .03, .41, .022, .022, 0);
    B(x, .94, Z + .045, w - .08, .13, .006, 3); C(s * .06, 1.72, Z + .085, .009, .009, .3, 3, 10); for (const y of [1.6, 1.84]) C(s * .06, y, Z + .065, .009, .009, .045, 3, 8, Math.PI / 2); B(s * .06, 1.72, Z + .045, .05, .36, .006, 3); }
  B(0, 1.84, Z + .045, .03, 1.98, .018, 0); B(-.315, 1.6, Z + .046, .25, .055, .008, 3); B(-.315, 1.6, Z + .052, .2, .026, .006, 2);
  // small lanterns hung from the pilasters on curled arms
  for (const s of [-1, 1]) { const x = s * 1.06, q = Z + .1; S(x, 2.5, Z - .01, .07, .2, .03, 2, .01); p.push({ g: rod([x, 2.55, Z], [x, 2.6, q], .008), s: 2 }); C(x, 2.42, q, .042, .034, .15, 1, 6); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; p.push({ g: rod([x + Math.sin(a) * .035, 2.345, q + Math.cos(a) * .035], [x + Math.sin(a) * .044, 2.495, q + Math.cos(a) * .044], .0045, 4), s: 2 }); } p.push({ g: new THREE.ConeGeometry(.066, .06, 6), m: M(x, 2.525, q), s: 2 }, { g: new THREE.SphereGeometry(.01, 8, 6), m: M(x, 2.56, q), s: 2 }); C(x, 2.338, q, .042, .03, .016, 2, 6); }
  for (const s of [-1, 1]) { const x = s * 1.02, a = [x, 1.78, .5], b = [x, 1.18, 1.42]; p.push({ g: rod(a, b, .02, 8), s: 2 }, { g: rod([x, 1.78, .06], a, .02, 8), s: 2 }, { g: rod([x, .98, .5], [x, .38, 1.42], .013), s: 2 }, { g: rod([x, .92, .06], [x, .92, .5], .013), s: 2 });
    for (const [y, z, h] of [[.8, .5, 1.02], [.2, 1.42, 1.02]]) { B(x, y + h / 2, z, .045, h, .045, 2); p.push({ g: new THREE.SphereGeometry(.036, 10, 8), m: M(x, y + h + .03, z), s: 2 }); B(x, y + .02, z, .1, .04, .1, 2); }
    for (let i = 1; i < 8; i++) { const t = i / 8, z = .5 + .92 * t, y = 1.78 - .6 * t; p.push({ g: new THREE.CylinderGeometry(.0075, .0075, .8, 5), m: M(x, y - .4, z), s: 2 }); } for (let i = 1; i < 4; i++) p.push({ g: new THREE.CylinderGeometry(.0075, .0075, .86, 5), m: M(x, 1.35, .06 + i * .11), s: 2 }); }
  return merge(p);
}
export function stoopMat() {
  const m = litMaterial([0x444444, 0xf2b878, 0x1a1d1e, 0x8f7040, 0x10161a, 0x786c5d]); m.vertexShader = m.vertexShader.replace('varying float vS;', 'varying float vS;varying vec3 vI;').replace('vS=slot;', 'vS=slot;vI=instanceColor;');
  m.fragmentShader = m.fragmentShader.replace('varying float vS;', 'varying float vS;varying vec3 vI;').replace('float gr=smoothstep(', 'if(k==0)a=vI;float gr=smoothstep(').replace('col=mix(col,vec3(2.4,1.7,1.),uFlash);', 'if(k==1)col=a*(.12+.75*uLit);if(k==4||k==3){vec3 rr=reflect(-v,n);col+=(k==3?.45:.06+.8*pow(1.-clamp(dot(n,v),0.,1.),4.))*mix(uBounce*.5,skyBase(vec3(rr.x,abs(rr.y),rr.z)),smoothstep(-.1,.2,rr.y))*(k==3?a*2.:vec3(1.));if(k==4)col+=vec3(1.,.58,.26)*uLit*.05*(.6+.4*vn(vL.xy*vec2(26.,2.)));}'); return m;
}
