// What hangs on the front of a building at street level: canvas awnings on their frames, and brownstone doors with iron stoop rails.
// Only the nearest are drawn, each kind as one batch. Local axes: x along the wall, +z out towards the street.
import * as THREE from 'three';
import { merge, M, litMaterial, mat, END } from './shading.js';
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
  const p = [], B = (x, y, z, a, b, d, s) => p.push({ g: box(a, b, d), m: M(x, y, z), s }), Z = .18;
  B(0, 1.98, Z, 1.2, 2.3, .06, 0); for (const s of [-1, 1]) { B(s * .68, 2.18, Z + .03, .16, 2.76, .16, 5); B(s * .68, .92, Z + .05, .2, .24, .2, 5); B(s * .68, 3.5, Z + .05, .2, .12, .2, 5); } B(0, 3.16, Z + .03, 1.24, .09, .14, 5); B(0, 3.62, Z + .07, 1.62, .13, .3, 5); B(0, 3.71, Z + .1, 1.74, .05, .38, 5); B(0, .83, Z + .1, 1.24, .05, .26, 5);
  B(0, 3.38, Z - .01, 1.2, .36, .03, 1); for (const x of [-.3, 0, .3]) B(x, 3.38, Z + .02, .025, .36, .04, 5);
  // four panels: a raised field inside a moulding
  for (const s of [-1, 1]) for (const [y, h] of [[1.36, .62], [2.36, .98]]) { const x = s * .29, w = .42; for (const e of [-1, 1]) { B(x + e * w / 2, y, Z + .036, .03, h, .025, 0); B(x, y + e * h / 2, Z + .036, w + .03, .03, .025, 0); } if (y < 2) B(x, y, Z + .035, w - .12, h - .12, .02, 0); else B(x, y, Z + .031, w - .03, h - .03, .006, 4); }
  B(0, .9, Z + .034, 1.12, .16, .01, 3); B(0, 1.8, Z + .038, .3, .07, .02, 3); p.push({ g: new THREE.SphereGeometry(.036, 14, 10), m: M(.5, 1.82, Z + .1), s: 3 }, { g: new THREE.CylinderGeometry(.03, .045, .05, 14), m: M(.5, 1.82, Z + .05, Math.PI / 2), s: 3 }, { g: new THREE.TorusGeometry(.05, .01, 6, 16), m: M(0, 2.02, Z + .06), s: 3 });
  // lantern beside the frame
  for (const s of [-1, 1]) { const x = s * .98; B(x, 2.62, Z - .02, .07, .22, .05, 2); p.push({ g: rod([x, 2.68, Z], [x, 2.74, Z + .14], .011), s: 2 }, { g: new THREE.CylinderGeometry(.05, .068, .2, 6), m: M(x, 2.6, Z + .14), s: 1 }, { g: new THREE.ConeGeometry(.09, .08, 6), m: M(x, 2.74, Z + .14), s: 2 }, { g: new THREE.CylinderGeometry(.075, .055, .025, 6), m: M(x, 2.49, Z + .14), s: 2 }); }
  for (const s of [-1, 1]) { const x = s * 1.02, a = [x, 1.78, .5], b = [x, 1.18, 1.42]; p.push({ g: rod(a, b, .02, 8), s: 2 }, { g: rod([x, 1.78, .06], a, .02, 8), s: 2 }, { g: rod([x, .98, .5], [x, .38, 1.42], .013), s: 2 }, { g: rod([x, .92, .06], [x, .92, .5], .013), s: 2 });
    for (const [y, z, h] of [[.8, .5, 1.02], [.2, 1.42, 1.02]]) { B(x, y + h / 2, z, .045, h, .045, 2); p.push({ g: new THREE.SphereGeometry(.036, 10, 8), m: M(x, y + h + .03, z), s: 2 }); B(x, y + .02, z, .1, .04, .1, 2); }
    for (let i = 1; i < 8; i++) { const t = i / 8, z = .5 + .92 * t, y = 1.78 - .6 * t; p.push({ g: new THREE.CylinderGeometry(.0075, .0075, .8, 5), m: M(x, y - .4, z), s: 2 }); } for (let i = 1; i < 4; i++) p.push({ g: new THREE.CylinderGeometry(.0075, .0075, .86, 5), m: M(x, 1.35, .06 + i * .11), s: 2 }); }
  return merge(p);
}
export function stoopMat() {
  const m = litMaterial([0x444444, 0xffd2a0, 0x1a1d1e, 0xb08a42, 0x1a2126, 0xb3aa98]); m.vertexShader = m.vertexShader.replace('varying float vS;', 'varying float vS;varying vec3 vI;').replace('vS=slot;', 'vS=slot;vI=instanceColor;');
  m.fragmentShader = m.fragmentShader.replace('varying float vS;', 'varying float vS;varying vec3 vI;').replace('float gr=smoothstep(', 'if(k==0)a=vI;float gr=smoothstep(').replace('col=mix(col,vec3(2.4,1.7,1.),uFlash);', 'if(k==1)col=a*(.1+2.2*uLit);if(k==4||k==3){vec3 rr=reflect(-v,n);col+=(k==3?.45:.06+.8*pow(1.-clamp(dot(n,v),0.,1.),4.))*mix(uBounce*.5,skyBase(vec3(rr.x,abs(rr.y),rr.z)),smoothstep(-.1,.2,rr.y))*(k==3?a*2.:vec3(1.));if(k==4)col+=vec3(1.,.6,.28)*uLit*.22;}'); return m;
}
