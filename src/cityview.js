// Draws the city. Each 540 m chunk is one instanced draw for buildings and one for street-level detail.
import * as THREE from 'three';
import { lighten, mat, merge, mergeRaw, weld, coarse, M, END, U, litMaterial } from './shading.js';
import { bike, rackGeo, DECOR } from './props.js';
import { carGeo, CAR_V, CAR_F } from './cars.js';
import { letters } from './signs.js';
import { escapeGeo, escapeFar, acGeo, ventGeo, ironMat, galv } from './fittings.js';
import { shelterGeo, shelterGlass, shelterMat, shelterPane } from './busstop.js';
import { awningGeo, awningMat, stoopGeo, stoopMat, flagGeo, flagMat } from './fronts.js';
import { postGeo, hydrantGeo, mailGeo, streetMat, decalGeo, treeShade, signalGeo, signals, hvacGeo, skyGeo, dishGeo, headGeo, tankGeo, tankFar, CYCLE } from './street.js';
import { buildBridge } from './bridge.js';
import { sculpt, thin, figure, figureMat, PAINT } from './people.js';
import { buildingMat, groundMat } from './facade.js';
import { buildLandmarks } from './landmarks.js';
import { loft } from './shapes.js';
import { CHUNK, NEXT, BRIDGE, landPolygons, isLand, rng } from './city.js';

const waterMat = () => mat(`varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vP.y=uSea;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vP-cameraPosition),1.);}`, `
varying vec3 vP;void main(){vec3 V=vP-cameraPosition;float d=length(V);V/=d;vec2 p=vP.xz;float t=uTime;
  float k=1.-smoothstep(200.,2600.,d);
  // three sizes of the same wave pattern, turned against each other so that no repeat shows; far off they blur into a sheen
  vec2 a=texture2D(uSwell,p*.0091+t*vec2(.007,.004)).rg-.5,b=texture2D(uSwell,vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8)*.043+t*vec2(-.016,.021)).rg-.5,c0=texture2D(uSwell,vec2(p.x*.5+p.y*.866,-p.x*.866+p.y*.5)*.19+t*vec2(.05,.031)).rg-.5;
  float ch=.7+.7*uAir.z;vec2 g=a*.17+vec2(b.x*.8+b.y*.6,-b.x*.6+b.y*.8)*.26*ch+vec2(c0.x*.5-c0.y*.866,c0.x*.866+c0.y*.5)*.24*ch*(1.-smoothstep(40.,260.,d));
  vec3 n=normalize(vec3(g.x,1.,g.y));vec3 r=reflect(V,n);r.y=abs(r.y)+.05*(1.-k*.6);r=normalize(r);
  float f=.04+.96*pow(1.-clamp(dot(-V,n),0.,1.),4.);vec3 deep=mix(vec3(.018,.06,.065),vec3(.03,.1,.1),vn(p*.01))*(uAmb+.25*uSunCol+.05);
  float sh=sunLit(vec3(vP.x,2.,vP.z),vec3(0.));
  vec3 col=mix(deep,clouds(skyBase(r),normalize(vec3(r.x,max(r.y,.03),r.z)))*.92,f)+(pow(max(dot(r,uSun),0.),220.)*2.2+pow(max(dot(r,uSun),0.),34.)*.1)*uSunCol*sh*mix(1.,2.,uNight);
  col=fogged(col,vP);float alpha=1.;${END}}`);

const skyMat = () => mat(`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*viewMatrix*vec4(position*5000.+cameraPosition,1.);gl_Position=p.xyww;}`, `
varying vec3 vD;
void main(){vec3 d=normalize(vD);vec3 col=skyBase(vec3(d.x,max(d.y,0.),d.z));
  float s=max(dot(d,uSun),0.),face=0.;vec3 disc=uSunCol*smoothstep(.99955,.9998,s)*5.;
  if(uNight>.5){float on=smoothstep(.5,.9,uNight);disc=vec3(.2,.26,.4)*(pow(s,900.)*.5+pow(s,90.)*.12)*on;if(s>.9985){vec3 mr=normalize(cross(uSun,vec3(0.,1.,0.)));vec2 mp=vec2(dot(d,mr),dot(d,cross(mr,uSun)))/.036;vec4 mt=texture2D(uMoon,mp*.5+.5);if(max(abs(mp.x),abs(mp.y))<1.){face=mt.a*on;col*=1.-face;disc=mix(disc,pow(mt.rgb,vec3(1.7))*vec3(.8,.83,.9)*.62+.006,mt.a*on);}}}
  col+=disc*(1.-uRain);
  if(d.y>.01){vec2 q=d.xz/(d.y+.12);
    vec2 sg=d.xz/(1.+d.y)*300.;vec2 sc=floor(sg);float sh1=h21(sc);vec2 so=fract(sg)-.5-(vec2(h21(sc+7.),h21(sc+13.))-.5)*.6;float st=step(.985,sh1)*smoothstep(.16*h11(sh1*99.)+.05,.0,length(so))*(.55+.45*sin(uTime*(1.+3.*h11(sh1*7.))+sh1*90.));
    float mw=exp(-pow(dot(d,normalize(vec3(.6,.25,-.75)))*3.4,2.));col+=(st*(1.3+mw)*mix(vec3(.8,.9,1.),vec3(1.,.85,.7),h11(sh1*31.))+vec3(.05,.05,.075)*mw*(.4+.8*vn(d.xz*9.)))*uStars*(1.-face)*smoothstep(.03,.28,d.y);
}
  col=clouds(col,d);
  col=mistSky(col,d);float alpha=1.;${END}}`, { side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth });

const CARS = /* glsl */`
attribute float slot;attribute vec4 iA;attribute vec2 iB;varying vec3 vN,vP,vC;varying float vG;
float line(float cam,float per,float k,float n){float c=floor(cam/per+.5);return k+n*floor((c-k)/n+.5);}
bool ok(vec2 a,vec2 b){float x=cellId(a),y=cellId(b);return (x==1.&&y>.5&&y!=2.&&y!=5.&&y!=4.)||(y==1.&&x>.5&&x!=2.&&x!=5.&&x!=4.);}`;

// Trees: a tapering trunk with limbs, and clusters of leaf cards lit as if the crown were one soft volume
function foliage() {
  const parts = [{ g: loft([[0, 0, 0, .3, .3], [0, .3, 0, .19, .19], [.04, 1.6, .02, .15, .15], [0, 3, 0, .12, .12], [.05, 4.6, 0, .07, .07]], { seg: 8 }), s: 0 }]; for (let k = 0; k < 6; k++) { const a = k * 1.05 + .4, r = 1.1 + (k % 3) * .35; parts.push({ g: loft([[0, 2.5 + k * .32, 0, .06, .06], [Math.cos(a) * r * .5, 3.4 + k * .3, Math.sin(a) * r * .5, .04, .04], [Math.cos(a) * r, 4.3 + k * .3, Math.sin(a) * r, .015, .015]], { seg: 5 }), s: 0 }); }
  const g = mergeRaw(parts), P = [...g.attributes.position.array], N = [...g.attributes.normal.array], K = [...g.attributes.slot.array], U = new Array(P.length / 3 * 2).fill(0), r = rng(31), v = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let k = 0; k < 46; k++) { const y = 1 - k / 45 * 1.72, w = Math.sqrt(Math.max(0, 1 - y * y)), a = k * 2.4, d = .62 + r() * .4, c = [Math.cos(a) * w * 2.05 * d, 5.1 + y * 1.9 * d, Math.sin(a) * w * 2.05 * d], s = .95 + r() * .5; q.setFromEuler(e.set(r() * 6.3, r() * 6.3, r() * 6.3)); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { v.set(x * s, 0, z * s).applyQuaternion(q); P.push(c[0] + v.x, c[1] + v.y, c[2] + v.z); n.set(c[0] + v.x * .5, (c[1] - 4.6) + v.y * .5, c[2] + v.z * .5).normalize(); N.push(n.x, n.y, n.z); K.push(1); U.push(x * .5 + .5, z * .5 + .5); } }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('slot', new THREE.Float32BufferAttribute(K, 1)); o.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return weld(o);
}
function treeMaterial() {
  // sprays of leaves on real twigs, each leaf lobed, veined and a little curled
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), r = rng(5), C = S / 2;
  const leaf = (px, py, a, l) => { const t = r(), g = r(), w = l * (.3 + r() * .14), R = 48 + t * 62 + (g > .97 ? 16 : 0), G = 72 + t * 66, B = 24 + t * 26; x.save(); x.translate(px, py); x.rotate(a); for (const s of [-1, 1]) { const k = s > 0 ? 1.1 : .82; x.fillStyle = `rgb(${R * k | 0},${G * k | 0},${B * k | 0})`; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(l * .12, s * w * .9, l * .3, s * w * 1.15, l * .5, s * w * .9); x.bezierCurveTo(l * .72, s * w * .62, l * .84, s * w * .22, l, 0); x.closePath(); x.fill(); }
    x.strokeStyle = 'rgba(168,184,110,.5)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(-l * .16, 0); x.lineTo(l * .92, 0); x.stroke(); x.strokeStyle = 'rgba(28,42,14,.35)'; x.lineWidth = 1; for (let k = 1; k < 5; k++) for (const s of [-1, 1]) { x.beginPath(); x.moveTo(l * k * .17, 0); x.lineTo(l * (k * .17 + .13), s * w * .7 * (1 - Math.abs(k - 2.2) * .2)); x.stroke(); } x.restore(); };
  for (let pass = 0; pass < 3; pass++) for (let k = 0; k < 15; k++) { const a0 = k / 15 * 6.283 + pass * .21 + r() * .3; let a = a0, px = C + Math.cos(a) * 20, py = C + Math.sin(a) * 20; const n = 9 + r() * 4 | 0; for (let s = 0; s < n; s++) { const l = 31 + r() * 6, qx = px + Math.cos(a) * l, qy = py + Math.sin(a) * l; x.strokeStyle = '#4a3a26'; x.lineWidth = 5 - s * .35; x.beginPath(); x.moveTo(px, py); x.lineTo(qx, qy); x.stroke(); px = qx; py = qy; if (Math.hypot(px - C, py - C) > C - 62) break; for (const o of [-1, 1]) leaf(px, py, a + o * (.75 + r() * .5), 38 + r() * 18); if (r() < .6) leaf(px, py, a + (r() - .5) * 2.6, 30 + r() * 18); a += (r() - .5) * .5; } leaf(px, py, a, 50); }
  for (let k = 0; k < 26; k++) { const a = r() * 6.3, d = r() * 60; leaf(C + Math.cos(a) * d, C + Math.sin(a) * d, r() * 6.3, 44 + r() * 14); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return mat(`attribute float slot;varying vec3 vN,vP,vW;varying vec2 vU;varying float vS,vH;void main(){vS=slot;vU=uv;vec3 q=position;vec4 o=instanceMatrix[3];float h=h21(o.xz*.13);vH=h;q.xz*=.85+.3*h;q.y*=.88+.3*h11(h*9.);if(slot>.5){}vec4 p=instanceMatrix*vec4(q,1.);{float g=gust(o.xz),hh=max(p.y-1.2,0.)*.2,s=sin(uTime*1.4+o.x*.3+o.z*.2);p.xz+=uAir.xy*g*hh*hh*(.22+.12*s);if(slot>.5){vec3 b=p.xyz*2.1;float fl=(.03+.13*g);p.x+=sin(uTime*(2.+3.*g)+b.y+b.z)*fl;p.z+=sin(uTime*(2.4+3.*g)+b.x+b.y*1.3)*fl;p.y+=sin(uTime*(3.1+4.*g)+b.x*1.7+b.z)*fl*.6;}}vP=p.xyz;vW=vP-cameraPosition;vN=mat3(instanceMatrix)*normal;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p.xyz-cameraPosition),1.);}`,
    `uniform sampler2D map;varying vec3 vN,vP,vW;varying vec2 vU;varying float vS,vH;void main(){vec3 n=normalize(vN),V=normalize(vP-cameraPosition);vec3 a;float thin=0.;if(vS>.5){vec4 t=texture2D(map,vU);vec2 dx=fwidth(vU)*1024.;float lo=max(0.,log2(max(dx.x,dx.y)));if(t.a*(1.+lo*.28)<.45)discard;a=pow(t.rgb/max(t.a,.3),vec3(2.2))*mix(vec3(.72,.74,.56),vec3(1.05,.78,.5),vH)*1.15;a=mix(vec3(dot(a,vec3(.3,.6,.1))),a,.8);vec3 gn=normalize(cross(dFdx(vW),dFdy(vW)));if(abs(dot(gn,V))<.24)discard;n=normalize(n+(t.g-.35)*.5*vec3(sin(vU.x*40.),.4,cos(vU.y*40.))*(1.-smoothstep(1.,3.,lo)));thin=pow(max(dot(V,uSun),0.),3.);}else{vec2 bu=vec2(atan(n.z,n.x)*.32,vP.y*.7);vec4 k=det(bu+vH,4.);a=vec3(.15,.118,.088)*(.25+1.5*k.b)*(.35+.8*k.a);vec3 s=normalize(vec3(-n.z,0.,n.x));n=normalize(n+s*(k.r-.5)*1.6+vec3(0.,(k.g-.5)*1.2,0.));}
      float sh=sunLit(vP,vec3(0.,1.,0.));float in1=vS>.5?mix(.5,1.,smoothstep(-.6,.7,n.y)):1.;vec3 col=shadeO(a,n,vP,sh,.95)*in1+a*uSunCol*thin*.55*sh+a*vec3(1.,.62,.3)*uLit*.3*exp(-vP.y*.18);col=fogged(col,vP);float alpha=1.;${END}}`, { uniforms: { map: { value: t } }, side: THREE.DoubleSide });
}

export const decal = (vs, u) => mat(vs, `varying vec3 vN,vP,vC,vQ,vD;varying vec2 vF;varying float vG;
  float rbox(vec2 p,vec2 h,float r){vec2 q=abs(p)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
  void main(){vec3 c=vec3(0.);float al=0.;
  if(vQ.z<.5){float d=rbox(vQ.xy,vD.xy-vec2(.35,.65),0.),a0=.82*(1.-smoothstep(-.35,.5,d));
    // the sun's own shadow: the body and the cabin slid along the light, a little softer the higher up the edge that throws it
    float a1=0.,sy=uSun.y;if(sy>.02){vec2 l=vec2(dot(uSun.xz,vec2(vF.y,-vF.x)),dot(uSun.xz,vF))/sy;l*=min(1.,1.6/max(length(l),.001));bool van=vD.z>2.;float bh=van?1.1:.92,m=0.;
      for(int i=0;i<5;i++){float t=float(i)*.25,h=mix(.3,bh,t),h2=mix(bh,vD.z,t),w=.03+h*.05,w2=.03+h2*.05;m=max(m,1.-smoothstep(-w,w,rbox(vQ.xy+l*h,vD.xy-.06-.05*t,.3)));m=max(m,1.-smoothstep(-w2,w2,rbox(vQ.xy+l*h2+vec2(0.,van?.35:.3),vec2(vD.x-.1-(van?.1:.24)*t,van?vD.y-.4-.15*t:1.65-.6*t),.25)));}
      float S=dot(uSunCol,vec3(.3,.6,.1))*sy*sunLit(vP,vec3(0.,1.,0.)),A=dot(uAmb,vec3(.3,.6,.1))*.75;a1=m*S/(S+A+.001);}
    al=1.-(1.-a0)*(1.-a1);}
  else{float z=vQ.y;float w=.5+z*.17;float b=exp(-pow((abs(vQ.x)-.55)/w,2.)*1.6)*smoothstep(2.3,4.2,z)*(1.-smoothstep(5.,17.,z));c=vec3(1.,.86,.64)*b*.085*uLit;}
  if(vP.y<-10.)discard;gl_FragColor=vec4(c*uExp,al);}`, { uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });

const AT = [0, 0];   // which way the last crowd member measured lies from you
// Things that never move, filed by neighbourhood: finding what is round you no longer means asking the whole city
const CELL = 64; function near(list, iz, p, D) {
  if (!list.grid || list.grid.n !== list.length) { const g = list.grid = { n: list.length, m: new Map() }; for (const o of list) { const k = Math.floor(o[0] / CELL) * 4096 + Math.floor(o[iz] / CELL); let l = g.m.get(k); if (!l) g.m.set(k, l = []); l.push(o); } }
  const out = [], x1 = Math.floor((p.x + D) / CELL), z1 = Math.floor((p.z + D) / CELL); for (let x = Math.floor((p.x - D) / CELL); x <= x1; x++) for (let z = Math.floor((p.z - D) / CELL); z <= z1; z++) { const l = list.grid.m.get(x * 4096 + z); if (l) for (const o of l) out.push(o); } return out;
}
export class CityView {
  constructor(scene, city, quality) {
    this.city = city; this.group = new THREE.Group(); scene.add(this.group);
    this.matB = buildingMat(); this.chunks = [];
    const cube = new THREE.BoxGeometry(1, 1, 1); { const a = [...cube.index.array]; cube.setIndex([...a.slice(0, 18), ...a.slice(24), ...a.slice(18, 24)]); }   // undersides last, so that far blocks can leave them out
    const make = (arr, c, top) => {
      const g = new THREE.InstancedBufferGeometry(); g.index = cube.index; g.setAttribute('position', cube.attributes.position); g.setAttribute('normal', cube.attributes.normal);
      const b = new THREE.InstancedInterleavedBuffer(new Float32Array(arr), 11);
      g.setAttribute('iPos', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('iSize', new THREE.InterleavedBufferAttribute(b, 3, 3)); g.setAttribute('iCol', new THREE.InterleavedBufferAttribute(b, 3, 6)); g.setAttribute('iSty', new THREE.InterleavedBufferAttribute(b, 2, 9));
      g.instanceCount = arr.length / 11; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, top / 2, c.z), Math.hypot(CHUNK * .5 + 60, CHUNK * .5 + 60, top / 2 + 10));
      const m = new THREE.Mesh(g, this.matB); m.matrixAutoUpdate = false; this.group.add(m); return m;
    };
    const treeG = foliage(), treeM = treeMaterial();
    const tankG = tankGeo(), tankM = litMaterial([0x5a4433, 0x3a3f40, 0x2a2e30, 0x4b382a]);
    const inst = (arr, g, m, c, h) => {
      if (!arr.length) return null; const n = arr.length / 4, im = new THREE.InstancedMesh(g, m, n), q = new THREE.Matrix4();
      for (let i = 0; i < n; i++) { const s = arr[i * 4 + 3]; q.makeRotationY(i * 2.4).scale(new THREE.Vector3(s, s, s)); q.setPosition(arr[i * 4], arr[i * 4 + 1], arr[i * 4 + 2]); im.setMatrixAt(i, q); }
      im.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, h / 2, c.z), CHUNK * .8 + h / 2); this.group.add(im); return im;
    };
    const hm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uLit: U.uLit, uPx: { value: 600 } }, vertexShader: 'uniform float uLit,uPx;varying float a;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;float d=-p.z;gl_PointSize=min(uPx*3.4/max(d,1.),uPx*.32);a=smoothstep(.12,.75,uLit)*(1.-smoothstep(260.,420.,d));if(a<.01)gl_Position.z=-9.*gl_Position.w;}', fragmentShader: 'varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;float g=pow(max(0.,1.-r),3.4)*.55+pow(max(0.,1.-r*2.6),2.)*.6;gl_FragColor=vec4(vec3(1.,.66,.34)*g*a,1.);}' }); this.haloM = hm;
    const halos = (arr, c) => { if (!arr.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, 6, c.z), CHUNK * .75); const m = new THREE.Points(g, hm); m.renderOrder = 8; this.group.add(m); return m; };
    this.makeBoxes = make; this.rooms = new Map(); this.decorG = {}; this.decorM = {}; for (const [k, [g, p]] of Object.entries(DECOR)) { this.decorG[k] = g(); this.decorM[k] = litMaterial(p, [0, 0, 0, 2.6], { side: THREE.DoubleSide }); this.decorM[k].uniforms.uIn.value = .85; }
    // bikes at their hoops, every one its own colour
    const bikeG = bike(true), bikeM = [[0xa8301f, 0x1b1d1f], [0x1f5f78, 0xc9c2b0], [0x23282a, 0x23282a], [0x2f5a3a, 0xc9c2b0], [0xc9862a, 0x1b1d1f]].map(([c, d]) => litMaterial([c, 0x0e1011, 0x6d7476, 0x4a2f1e, d, 0xd8d0b8, 0x9a2418], [], { side: THREE.DoubleSide })), rackG = rackGeo(), rackM = litMaterial([0x6f7678, 0x565c5e, 0x3f4547]);
    const parked = (arr, c) => { if (!arr.length) return null; const o = new THREE.Group(), n = arr.length / 4, q = new THREE.Matrix4(), put = (g, m, L) => { if (!L.length) return; const im = new THREE.InstancedMesh(g, m, L.length / 4); for (let i = 0; i < L.length / 4; i++) { q.makeRotationY(L[i * 4 + 3]); q.setPosition(L[i * 4], L[i * 4 + 1], L[i * 4 + 2]); im.setMatrixAt(i, q); } im.boundingSphere = new THREE.Sphere(new THREE.Vector3(L[0], 1, L[2]), 6); o.add(im); }; for (let i = 0; i < n; i++) put(bikeG, bikeM[Math.abs(Math.round(arr[i * 4] * 3.7 + arr[i * 4 + 2])) % 5], arr.slice(i * 4, i * 4 + 4)); put(rackG, rackM, c.racks); o.userData = { x: arr[0], z: arr[2] }; this.group.add(o); return o; };
    const postG = postGeo(), postM = streetMat([0x23292a, 0xffd2a0, 0x3a4041]), hydG = hydrantGeo(), hydM = streetMat([0x1c1f1f, 0x000000, 0x8a8f8f]), mailG = mailGeo(), mailM = streetMat([0x1b2f52, 0x000000, 0xb9bdbd]);
// posts, hydrants and mailboxes: a small pool of each, handed to whichever are nearest
    const roofM = galv(litMaterial([0x8f9490, 0xa4aaa9, 0x33393b, 0xb4b9b8], [], { side: THREE.DoubleSide })), iron = ironMat(), acM = galv(litMaterial([0xb9b3a0, 0xc9c8c0, 0x3b4144, 0x7d4a30, 0x20262a])), doorM = streetMat([0x3c4a48, 0xffd2a0, 0x5a5d58, 0x20282b, 0xffd2a0]); doorM.fragmentShader = doorM.fragmentShader.replace('if(k==1)', 'if(k==4)'); doorM.uniforms.pal.value[1].set(0x6d7270); const pool = (key, g, m, n, cell, R) => { const im = new THREE.InstancedMesh(g, m, n), all = []; let fm = null; if (cell) { fm = new THREE.InstancedMesh(cell.isBufferGeometry ? cell : coarse(g, cell), m, n); fm.frustumCulled = false; fm.count = 0; this.group.add(fm); } for (const c of city.chunks.values()) for (let i = 0; i < c[key].length; i += 4) all.push(c[key].slice(i, i + 4)); im.frustumCulled = false; im.count = 0; this.group.add(im); return { im, fm, R, all, n }; }; this.pools = [pool('posts', postG, postM, 90, [.09, .16, .09], 32), pool('hydrants', hydG, hydM, 16), pool('mail', mailG, mailM, 12), pool('signals', signalGeo(), this.sigM = signals(), 34, .14, 40), pool('hvac', hvacGeo(), roofM, 60, .3, 22), pool('sky', skyGeo(), litMaterial([0x9a9d98, 0xb4b8b6, 0x33393b, 0x46606c]), 40), pool('vent', ventGeo(), roofM, 70, .12, 16), pool('dish', dishGeo(), roofM, 30, .2, 22), pool('head', headGeo(), doorM, 30, .22, 24), pool('tanks', tankG, tankM, 8, tankFar(), 45), pool('escA', escapeGeo(1), iron, 60, escapeFar(1), 20), pool('escB', escapeGeo(-1), iron, 60, escapeFar(-1), 20), pool('escC', escapeGeo(0), iron, 40, escapeFar(0), 20), pool('ac', acGeo(), acM, 60, .14, 15)];
    for (const c of city.chunks.values()) this.chunks.push({
      x: c.x, z: c.z, main: c.main.length ? make(c.main, c, c.top + 8) : null, tanks: inst(c.tanks, tankFar(), tankM, c, 60), bikes: parked(c.bikes, c), halo: halos(c.lamps, c),
    });

    // small stuff is sorted into finer squares, so a headset only draws what is close enough to see
    this.fine = []; const FS = 180, split = (key, n, sort) => { for (const c of city.chunks.values()) { const A = c[key]; for (let i = 0; i < A.length; i += n) { const k = Math.floor(A[i] / FS) + ',' + Math.floor(A[i + 2] / FS); (sort.get(k) || sort.set(k, []).get(k)).push(...A.slice(i, i + n)); } } }, N = new Map(), T = new Map(); split('near', 11, N); split('trees', 4, T);
    for (const [S, near] of [[N, true], [T, false]]) for (const [k, arr] of S) { const [i, j] = k.split(',').map(Number), o = { x: (i + .5) * FS, z: (j + .5) * FS, near }; if (near) { let top = 0; const big = [], bit = []; for (let q = 0; q < arr.length; q += 11) { top = Math.max(top, arr[q + 1]); const b = arr.slice(q, q + 11); (Math.max(b[3], b[4], b[5]) > 5 || b[9] === 7 ? big : bit).push(...b); } o.m = [make(big, o, top + 8)]; if (bit.length) { o.bit = make(bit, o, top + 8); o.bit.geometry.boundingSphere.radius = Math.hypot(150, 150, top / 2 + 10); } o.m[0].geometry.boundingSphere.radius = Math.hypot(150, 150, top / 2 + 10); } else { o.m = [inst(arr, treeG, treeM, o, 14)]; o.m[0].boundingSphere.radius = 150; o.dark = treeShade(arr, o, this.group); } this.fine.push(o); }

    // land, sea, sky
    const gm = groundMat();
    for (const poly of landPolygons) {
      const g = new THREE.ShapeGeometry(new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)))); g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, gm); m.renderOrder = 3; m.frustumCulled = false; this.group.add(m);
      const v = [], ix = []; poly.concat([poly[0]]).forEach(([x, z], i) => { v.push(x, 0, z, x, -12, z); if (i) { const a = i * 2; ix.push(a - 2, a - 1, a, a, a - 1, a + 1); } });
      const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); s.setIndex(ix); s.computeVertexNormals(); s.setAttribute('slot', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3), 1));
      const k = new THREE.Mesh(s, litMaterial([0x77705f], [], { side: THREE.DoubleSide })); k.frustumCulled = false; this.group.add(k);
    }
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(24000, 24000).rotateX(-Math.PI / 2), waterMat()); sea.renderOrder = 4; sea.position.x = 1500; sea.frustumCulled = false; this.group.add(sea);
    const sky = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), skyMat()); sky.frustumCulled = false; sky.renderOrder = 5; this.group.add(sky);
    this.fronts = [[city.awnings, awningGeo(), awningMat(), 60, 130], [city.stoops, stoopGeo(), stoopMat(), 26, 75], [this.#flags(), flagGeo(), flagMat(), 26, 150], [city.stops, shelterGeo(), shelterMat(), 8, 150, new THREE.InstancedMesh(shelterGlass(), shelterPane(), 8)]].map(([all, g, m, n, D, also]) => { const im = new THREE.InstancedMesh(g, m, n); im.setColorAt(0, new THREE.Color()); im.frustumCulled = false; im.count = 0; this.group.add(im); if (also) { also.instanceMatrix = im.instanceMatrix; also.frustumCulled = false; also.renderOrder = 7; also.count = 0; this.group.add(also); } return { all, im, n, D, also }; });
    this.#traffic(); this.#walkers();
    buildLandmarks(this.group, city);
    this.quality(quality);
  }

  // Several sizes of one crowd: the detailed model for whoever is near you, a light one for the rest. `where` says how far off each one is.
  #lod(m, set, far, where, hi, tiny) {
    const { full, lite } = m.userData; lite.setAttribute('iA', full.attributes.iA); lite.setAttribute('iB', full.attributes.iB); const f = new THREE.Mesh(far, m.material); f.frustumCulled = false; f.userData.isFar = true; m.add(f); const l = { m, f, set, where, max: set.length }; if (hi) { l.h = new THREE.Mesh(hi, m.material); l.h.frustumCulled = false; l.h.userData.isFar = true; l.h.userData.n = hi.instanceCount; m.add(l.h); } if (tiny) { l.t = new THREE.Mesh(tiny, m.material); l.t.frustumCulled = false; l.t.userData.isFar = true; m.add(l.t); l.car = l.always = true; } m.userData.lod = l; this.lods.push(l);
  }
  #sortLods(p, look) {
    const t = U.uTime.value, R = [55, 110, 190][this.q ?? 2]; for (const l of this.lods) {
      const N = l.m.userData.full, F = l.f.geometry, T = l.t?.geometry, W = l.u?.geometry, H = (!this.q || l.always) && l.h?.geometry, G = [N, F, H, T, W], n = [0, 0, 0, 0, 0], lite = T && !this.q && !l.car, r1 = l.car ? [12, 34, 55][this.q] : lite ? 11 : R, r2 = l.car ? [40, 120, 220][this.q] : lite ? 30 : this.q === 1 ? 190 : 320, rh = l.car ? [0, 13, 18][this.q] : lite ? 5 : 17, nh = H ? Math.min(l.h.userData.n, l.car ? [1, 3, 5][this.q] : lite ? 2 : 9) : 0;
      for (let i = 0; i < l.max; i++) {
        const o = l.set[i], e = l.where(o, p, t), hid = lite && look && e > 2.5 && AT[0] * look.x + AT[1] * look.z < e * .1;   // behind you: kept, but only as a light shape, in case you turn
        if (l.car && !this.q && e > (this.trimmed ? 170 : 270)) continue;   // a car that far down the avenue is a few dots
        const k = hid || lite && e > 105 ? 4 : H && e < rh && n[2] < nh ? 2 : e < r1 ? 0 : T && e > r2 ? 3 : 1, g = G[k], j = n[k]++; g.attributes.iA.setXYZW(j, o[0], o[1], o[2], o[3]); g.attributes.iB.setXY(j, o[4], o[5]); }
      N.instanceCount = l.m.userData.lite.instanceCount = n[0]; F.instanceCount = n[1]; if (l.h) { l.h.visible = n[2] > 0; l.h.geometry.instanceCount = n[2]; } if (T) { l.t.visible = n[3] > 0; T.instanceCount = n[3]; if (W) { l.u.visible = n[4] > 0; W.instanceCount = n[4]; } }
      G.forEach((g, k) => { if (g && n[k]) for (const a of ['iA', 'iB']) { const A = g.attributes[a]; A.clearUpdateRanges(); A.addUpdateRange(0, n[k] * A.itemSize); A.needsUpdate = true; } }); }
  }
  #inst(geo, n, fill) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', geo.attributes.position); g.setAttribute('normal', geo.attributes.normal); g.setAttribute('slot', geo.attributes.slot); if (geo.attributes.bone) g.setAttribute('bone', geo.attributes.bone); g.index = geo.index;
    const A = new Float32Array(n * 4), B = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const r = fill(i); A.set(r.slice(0, 4), i * 4); B.set(r.slice(4, 6), i * 2); }
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 2)); g.instanceCount = n; return g;
  }
  // Traffic and crowds are positioned entirely on the GPU and wrap around the player, so they cost the CPU nothing.
  #park(p) { // hand the nearest parked cars, posts and so on to their pools: a list of small jobs, done one a frame so no frame is a long one
    const J = [];
    const M4 = this.pm ||= new THREE.Matrix4(); this.pools.forEach((q, k) => J.push(() => { const D = k > 9 && k < 13 ? (this.q ? 260 : 150) : k > 3 ? (this.q ? 230 : 125) : k === 3 ? (this.q ? 260 : 140) : k ? 55 : this.q ? 260 : 120, l = []; if (p.y < 260 || k > 3) for (const o of near(q.all, 2, p, D)) { const d = Math.max(Math.abs(o[0] - p.x), Math.abs(o[2] - p.z)); if (d < D) l.push([k > 3 ? d + Math.abs(o[1] - p.y) * .5 : d, o]); } l.sort((a, b) => a[0] - b[0]); const n = Math.min(l.length, q.n), R = q.R * (this.q ? 2.6 : 1); let a = 0, b = 0; q.near = l.slice(0, 6).map(e => e[1]); for (let i = 0; i < n; i++) { const o = l[i][1]; if (k === 9) M4.makeScale(o[3], o[3], o[3]); else M4.makeRotationY(o[3]); M4.setPosition(o[0], o[1], o[2]); if (q.fm && l[i][0] > R) q.fm.setMatrixAt(b++, M4); else q.im.setMatrixAt(a++, M4); } q.im.count = a; q.im.instanceMatrix.needsUpdate = true; if (q.fm) { q.fm.count = b; q.fm.instanceMatrix.needsUpdate = true; } }));
    const C = this.pc ||= new THREE.Color(); for (const f of this.fronts) J.push(() => { const D = f.D * (this.q ? 2 : this.trimmed > 1 ? .7 : 1), l = []; if (p.y < 200) for (const o of near(f.all, 1, p, D)) { const d = Math.max(Math.abs(o[0] - p.x), Math.abs(o[1] - p.z)); if (d < D) l.push([d, o]); } l.sort((a, b) => a[0] - b[0]); const n = Math.min(l.length, f.n); for (let i = 0; i < n; i++) { const [x, z, side, w, c, yaw] = l[i][1]; M4.makeRotationY(yaw ?? (side > 0 ? 0 : Math.PI)).scale(new THREE.Vector3(w, 1, 1)).setPosition(x, 0, z); f.im.setMatrixAt(i, M4); f.im.setColorAt(i, C.set(c)); } f.im.count = n; if (f.also) f.also.count = n; f.im.instanceMatrix.needsUpdate = f.im.instanceColor.needsUpdate = true; });
    J.push(() => { const R = this.q ? 170 : 105, L = [[], [], []]; for (const c of near(this.city.parked, 1, p, R)) { const d = Math.max(Math.abs(c[0] - p.x), Math.abs(c[1] - p.z)); if (d < R) L[c[3]].push([d, c]); }
    this.still.forEach((s, k) => { const l = L[k].sort((a, b) => a[0] - b[0]).slice(0, Math.floor(s.n * (this.q ? 1 : .6))), T = [s.h, s.m, s.g, s.f], R = [[0, 11, 34], [13, 34, 90], [18, 55, 130]][this.q], c = [0, 0, 0, 0], D = s.dm.geometry; l.forEach(([d, q], i) => { D.attributes.iA.setXYZW(i, q[0], q[1], q[2], q[4]); const t = d < R[0] && c[0] < (this.q ? 3 : 1) ? 0 : d < R[1] ? 1 : d < R[2] ? 2 : 3; T[t].geometry.attributes.iA.setXYZW(c[t]++, q[0], q[1], q[2], q[4]); });
      T.forEach((m, t) => { m.geometry.instanceCount = c[t]; m.visible = c[t] > 0 && p.y < 260; m.geometry.attributes.iA.needsUpdate = true; }); D.instanceCount = l.length; D.attributes.iA.needsUpdate = true; s.dm.visible = l.length > 0 && p.y < 260; }); });
    return J;
  }
  #traffic() {
    // Each car goes exactly one stop line further every light cycle, avenues first, then streets, so nobody ever meets in the middle.
    const lanes = []; for (let k = 0; k < 5; k++) for (const o of [-11, -4.6, 4.6, 11]) lanes.push([0, k, o, 16.9]); for (let k = 0; k < 13; k++) for (const o of [-3.6, 3.6]) lanes.push([1, k, o, 22.9]);
    const all = []; for (const [a, k, o, st] of lanes) for (let b = 0; b < 14; b++) for (let q = 0; q < 3; q++) if (Math.random() < [.52, .34, .2][q]) all.push([a, k, o, b * 90 - st - q * 7.9 - Math.random() * .7, Math.random(), q]); for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    const kinds = { sedan: [0, .42], taxi: [.42, .6], suv: [.6, .84], van: [.84, 1] }, vs = CARS.replace('varying vec3 vN,vP,vC;varying float vG;', '') + `
      uniform float uKind;${CAR_V}void main(){float R=630.;bool av=iA.x<.5;float per=av?180.:90.,n=av?5.:13.;vec2 cam=av?uCam.xz:uCam.zx;
        float id=line(cam.x,per,iA.y,n);float c=id*per+iA.z;float dir=iA.z>0.?-1.:1.;if(!av)dir=-dir;
        float h=h11(iB.x*91.7+id*3.13);float cy=floor(uTime/26.),tt=uTime-cy*26.-(av?0.:13.);float go=clamp((tt-.42*iB.y)/10.4,0.,1.);go=go*go*(3.-2.*go);bool still=go<=0.||go>=.97;float s=mod(dir*(iA.w+90.*(cy+go))-cam.y+R,2.*R)-R+cam.y;
        vec2 p=av?vec2(c,s):vec2(s,c);bool g=av?ok(vec2(c-26.,s),vec2(c+26.,s)):ok(vec2(s,c-14.),vec2(s,c+14.));
        vec3 q=position,nn=normal;carRoll(q,nn,slot,uKind,iA.w+90.*(mod(cy,32.)+go));vec2 f=av?vec2(0.,dir):vec2(dir,0.);
        vP=vec3(p.x+f.y*q.x+f.x*q.z,q.y,p.y-f.x*q.x+f.y*q.z);vN=vec3(f.y*nn.x+f.x*nn.z,nn.y,-f.x*nn.x+f.y*nn.z);
        float t=h11(h*17.);vec3 paint=t<.2?vec3(.42,.43,.42):t<.38?vec3(.03,.035,.04):t<.54?vec3(.2,.21,.22):t<.68?vec3(.04,.1,.2):t<.8?vec3(.33,.04,.03):t<.9?vec3(.05,.14,.1):vec3(.42,.36,.27);
        if(uKind>.5&&uKind<1.5)paint=vec3(.62,.33,.015);if(uKind>2.5)paint=t<.6?vec3(.42,.42,.4):t<.8?vec3(.09,.2,.27):vec3(.3,.16,.08);
        carSlot(slot,paint,position,f,1.,still?1.7:.8,h);if(!g)vP.y-=1e4;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vP-cameraPosition),1.);}`, fs = CAR_F(END), uText = { value: letters() };
    // where the shader will put a car, near enough to choose its level of detail
    const line = (c, per, k, n) => { c = Math.floor(c / per + .5); return k + n * Math.floor((c - k) / n + .5); }, mod = (a, b) => a - b * Math.floor(a / b);
    const where = (o, p, t) => { const av = o[0] < .5, per = av ? 180 : 90, cx = av ? p.x : p.z, cy = av ? p.z : p.x, c = line(cx, per, o[1], av ? 5 : 13) * per + o[2], dir = (o[2] > 0 ? -1 : 1) * (av ? 1 : -1), n = Math.floor(t / 26); let go = Math.max(0, Math.min(1, (t - n * 26 - (av ? 0 : 13) - .42 * o[5]) / 10.4)); go = go * go * (3 - 2 * go); return Math.max(Math.abs(c - cx), Math.abs(mod(dir * (o[3] + 90 * (n + go)) - cy + 630, 1260) - 630)); };
    this.lods = []; this.cars = new THREE.Group(); this.group.add(this.cars); this.carN = []; let k = 0;
    for (const [name, [a, b]] of Object.entries(kinds)) { const set = all.slice(Math.floor(a * all.length), Math.floor(b * all.length)), full = this.#inst(carGeo(name, true), set.length, i => set[i]), lite = full, m = new THREE.Mesh(full, mat(vs, fs, { uniforms: { uKind: { value: k++ }, uText } })); m.userData = { full, lite }; this.#lod(m, set, this.#inst(carGeo(name, 1.5), set.length, i => set[i]), where, this.#inst(carGeo(name), 5, i => set[i]), this.#inst(carGeo(name, 2), set.length, i => set[i])); m.frustumCulled = false; this.cars.add(m); this.carN.push(set.length);
      const dg = decalGeo(name === 'van' ? 2.8 : 2.35, name === 'van' ? 1.05 : .97, 1), dk = this.#inst(dg, set.length, i => set[i]), dm = new THREE.Mesh(dk, decal(vs.replace('void main(){float R', 'varying vec3 vQ,vD;void main(){vD=normal;vQ=vec3(position.xz,slot);float R'), { uKind: m.material.uniforms.uKind })); dm.userData = { full: dk, lite: dk }; dm.frustumCulled = false; dm.renderOrder = 2; this.cars.add(dm); this.carN.push(set.length); }
    this.bridge = buildBridge(this.group, this.city, carGeo, (...a) => this.#inst(...a), fs, uText, decal, decalGeo, (...a) => this.#lod(...a));
    // parked cars: the city holds thousands, only the nearest are drawn
    const pv = `attribute float slot;attribute vec4 iA;attribute vec2 iB;${CAR_V}void main(){vec3 q=position,nn=normal;float d=iA.z;vP=vec3(iA.x+d*q.z,q.y,iA.y-d*q.x);vN=vec3(d*nn.z,nn.y,-d*nn.x);
        float t=iA.w;vec3 paint=t<.2?vec3(.5,.51,.5):t<.4?vec3(.022,.025,.028):t<.56?vec3(.13,.135,.14):t<.7?vec3(.03,.07,.14):t<.82?vec3(.2,.025,.02):t<.92?vec3(.035,.08,.06):vec3(.3,.25,.18);
        carSlot(slot,paint,position,vec2(d,0.),0.,0.,h11(t*77.));gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vP-cameraPosition),1.);}`;
    this.still = ['sedan', 'suv', 'van'].map(name => { const n = [40, 30, 14][['sedan', 'suv', 'van'].indexOf(name)], z = () => [0, 0, 1, 0, 0, 0], full = this.#inst(carGeo(name, true), n, z), lite = full, dg = this.#inst(decalGeo(name === 'van' ? 2.8 : 2.35, name === 'van' ? 1.05 : .97, 0), n, z); const m = new THREE.Mesh(full, mat(pv, fs, { uniforms: { uText } })), dm = new THREE.Mesh(dg, decal(pv.replace('void main(){vec3 q', 'varying vec3 vQ,vD;void main(){vD=normal;vQ=vec3(position.xz,slot);vec3 q'), {})); dm.renderOrder = 2; const f = new THREE.Mesh(this.#inst(carGeo(name, 2), n, z), m.material); const h = new THREE.Mesh(this.#inst(carGeo(name), 3, z), m.material), g = new THREE.Mesh(this.#inst(carGeo(name, 1.5), n, z), m.material); for (const o of [m, dm, f, h, g]) { o.frustumCulled = false; this.group.add(o); } m.userData = { full, lite }; return { m, dm, f, h, g, n }; });
  }
  // a flag on a slanted pole over some of the front doors
  #flags() { const o = []; this.city.buildings.forEach((b, i) => { if (!b.plain || !b.side || b.h < 16 || b.w < 11 || i * 7 % 9 > 1) return; const z = b.z + b.side * b.d / 2; for (const k of b.w > 30 ? [-.18, .18] : [0]) o.push([b.x + k * b.w, z, b.side, 1, [0x1f4f63, 0x9a3a28, 0xb9862c, 0x24574a, 0x3b3f63][i % 5]]); }); return o; }
  #walkers() {
    const n = 520, R = Math.random, fill = [], full = this.#inst(sculpt('mid'), n, i => fill[i] ||= [i < 210 ? 0 : 1, i < 210 ? i % 3 : i % 5, (R() < .5 ? -1 : 1) * (i < 210 ? 15 : 9), R(), 1.05 + R() * .55, i % 4]), lite = this.#inst(sculpt('mid'), n, i => fill[i]), crowdFar = this.#inst(sculpt('far'), n, i => fill[i]);
    this.walkers = new THREE.Mesh(full, mat(CARS.replace('varying', 'attribute vec4 bone;varying vec3 vB,vHr;varying vec4 vT;varying') + `
      float W(float i){return (abs(bone.x-i)<.6?1.-bone.z:0.)+(abs(bone.y-i)<.6?bone.z:0.);}   // how much this point follows bones i-.5 and i+.5
      void turn(inout vec3 p,inout vec3 n,float y,float a,float w){a*=w;float c=cos(a),s=sin(a),d=p.y-y;float z=p.z;p.z=z*c-d*s;p.y=y+d*c+z*s;float nz=n.z;n.z=nz*c-n.y*s;n.y=n.y*c+nz*s;}
      void main(){bool av=iA.x<.5;float per=av?180.:90.,num=av?3.:5.;vec2 cam=av?uCam.xz:uCam.zx;float id=line(cam.x,per,iA.y,num);float road=id*per,out1=sign(iA.z);
        // everyone keeps to the pavement of their own block, up one side and back
        float Q=av?90.:180.,nq=av?4.:2.,cell=line(cam.y-Q*.5,Q,mod(iB.y,nq),nq),h=fract(iA.w*7.17+id*.618+cell*.382),len=av?62.:140.,u=mod(h*2.*len+iB.x*uTime,2.*len);float dir=u<len?1.:-1.;float s=cell*Q+(Q-len)*.5+(u<len?u:2.*len-u);
        float c=road+iA.z+out1*(dir>0.?2.15:2.75)+out1*(h11(h*77.)-.5)*.3;vec2 p=av?vec2(c,s):vec2(s,c);float id1=cellId(p);
        vec3 q=position,nn=normal;float fem=step(h11(h*97.),.48);bool cu=h11(h*37.)<.16,lg=!cu&&h11(h*41.)<mix(.06,.72,fem),be=h11(h*59.)<.13&&!cu,cp=h11(h*53.)<.18&&!lg&&!be&&!cu,bg=h11(h*67.)<.3,ct=h11(h*73.)<.34;
        if((slot>2.5&&slot<3.5&&(lg||cu))||(slot>4.5&&slot<5.5&&!lg)||(slot>5.5&&slot<6.5&&!cp)||(slot>6.5&&slot<7.5&&!bg)||(slot>7.5&&slot<8.5&&!ct)||(slot>11.5&&slot<12.5&&!cu)||(slot>12.5&&!be))q=vec3(0.,1.2,0.);
        if((cp||be)&&(slot>2.5&&slot<3.5||slot>4.5&&slot<5.5)&&q.y>1.665){q.y=1.665+(q.y-1.665)*.8;q.x*=.92;q.z=-.02+(q.z+.02)*.92;}
        float L=q.x>0.?1.:-1.,ax=abs(q.x),wF=W(4.5),wA=min(1.,W(2.5)+wF),wB=W(10.5),wS=min(1.,W(8.5)+wB),wT=min(1.,W(6.5)+wS),bulk=h11(h*19.)-.5,belly=(1.-fem)*max(0.,h11(h*23.)-.6)*2.;
        // builds: broad or narrow, softer or sharper, before anything moves
        float tor=(1.-wA)*(1.-wT)*smoothstep(1.5,1.42,q.y);q.x+=L*(-.02*fem+.014*bulk)*smoothstep(1.2,1.4,q.y)*smoothstep(.05,.15,ax)*(1.-W(12.));q.x*=1.+tor*(.1*bulk-.1*fem*exp(-pow((q.y-1.1)/.09,2.))+.05*fem*exp(-pow((q.y-.93)/.08,2.)));q.z+=tor*step(0.,q.z)*(fem*.026*exp(-pow((q.y-1.3)/.055,2.)-pow((ax-.07)/.05,2.))+belly*.055*exp(-pow((q.y-1.08)/.1,2.)-pow(q.x/.12,2.)));if(fem>.5&&W(12.)>.5)q=mix(vec3(0.,1.6,0.),q,vec3(.95,.97,.96));
        if(ct&&slot<1.5&&slot>.5){float w=smoothstep(.56,.64,q.y);q.x=mix(q.x,L*.085+(q.x-L*.085)*.7,w);q.z*=1.-.3*w;}
        float ph=uTime*iB.x*4.6+h*40.+(L>0.?0.:3.1416),sw=sin(ph),k=max(0.,cos(ph)),carry=bg&&L>0.?.35:1.;
        if(wA>0.){float a=-L*.35*wA,c=cos(a),s=sin(a);vec2 d=q.xy-vec2(L*.188,1.415);q.xy=vec2(L*.188,1.415)+vec2(d.x*c-d.y*s,d.x*s+d.y*c);nn.xy=vec2(nn.x*c-nn.y*s,nn.x*s+nn.y*c);turn(q,nn,1.125,.3+.3*max(0.,-sw)+.12*fem,wF);turn(q,nn,1.415,-sw*.44*carry,wA);}
        if(wT>0.){turn(q,nn,.065,-.3*sw+.2*k,wB);turn(q,nn,.485,-(.06+1.*k*k*(sw<.2?1.:.45)),wS);turn(q,nn,.915,sw*.44-.04,wT);}
        else if(slot>7.5&&slot<8.5){float dn=smoothstep(.96,.6,position.y),sg=sin(uTime*iB.x*4.6+h*40.)*clamp(position.x*9.,-1.,1.);turn(q,nn,.915,sg*.36,dn);q.z+=dn*.012*sin(uTime*7.+h*9.);}
        { float tw=sin(uTime*iB.x*4.6+h*40.)*.09*(smoothstep(1.,1.4,position.y)-.55*smoothstep(1.46,1.54,position.y)),c=cos(tw),s=sin(tw);q.xz=vec2(q.x*c+q.z*s,q.z*c-q.x*s); }   // shoulders swing against the hips
        vB=position;vT=vec4(h,fem,bone.w,slot);
        q.y+=.022*cos(ph*2.)-.012;q.x+=.012*sin(uTime*iB.x*4.6+h*40.);q*=(.95+.11*h11(h*13.))*mix(1.,.935,fem);
        vec2 f=av?vec2(0.,dir):vec2(dir,0.);vP=vec3(p.x+f.y*q.x+f.x*q.z,max(q.y,0.)+.004,p.y-f.x*q.x+f.y*q.z);vN=vec3(f.y*nn.x+f.x*nn.z,nn.y,-f.x*nn.x+f.y*nn.z);
        float t=h11(h*31.),v=h11(h*57.),w=h11(h*83.);vec3 top=t<.14?vec3(.16,.045,.035):t<.28?vec3(.04,.075,.085):t<.42?vec3(.32,.3,.26):t<.56?vec3(.03,.034,.045):t<.7?vec3(.12,.12,.125):t<.8?vec3(.07,.1,.17):t<.9?vec3(.2,.14,.08):vec3(.09,.12,.07);if(ct)top=t<.4?vec3(.035,.036,.042):t<.7?vec3(.22,.16,.1):vec3(.09,.1,.11);
        vec3 hair=w<.4?vec3(.018,.014,.012):w<.65?vec3(.06,.032,.018):w<.82?vec3(.16,.09,.04):w<.92?vec3(.3,.29,.28):vec3(.2,.06,.025),skin=mix(vec3(.5,.3,.2),vec3(.09,.045,.028),v*v);
        vHr=hair;vC=slot<.5?top:slot<1.5?(w<.45?vec3(.035,.05,.09):w<.75?vec3(.035,.035,.04):vec3(.17,.14,.1)):slot<2.5?skin:slot<3.5?hair:slot<4.5?(t<.5?vec3(.02):v<.5?vec3(.42,.41,.39):vec3(.09,.045,.025)):slot<5.5?hair:slot<6.5?(v<.5?vec3(.03,.05,.1):vec3(.14,.03,.025)):slot<7.5?(t<.5?vec3(.05,.055,.06):vec3(.16,.1,.045)):slot<8.5?top:slot<9.5?(v<.5?vec3(.4,.39,.36):vec3(.02)):slot<11.5?(ct?top:top*1.35+.015):slot<12.5?hair:(t<.4?vec3(.17,.05,.03):t<.7?vec3(.05,.07,.09):vec3(.2,.19,.16));
        vG=slot>1.5&&slot<2.5?1.:slot<1.5||slot>7.5?0.:.5;if((id1!=1.&&id1!=3.))vP.y-=1e4;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vP-cameraPosition),1.);}`, `
      ${PAINT}varying vec3 vN,vP,vC,vB,vHr;varying vec4 vT;varying float vG;void main(){vec3 n=normalize(vN),V=normalize(vP-cameraPosition),v=-V;if(!gl_FrontFacing)n=-n;int k=int(vT.w+.5);bool hr=k==3||k==5||k==12,sk=k==2;vec3 a=vC;float gl=.12,d=distance(vP,cameraPosition);
        if(sk&&vB.y>1.44&&d<30.)a=face(vB,a,vHr,vT.x*7.,vT.y,n,gl);else if(sk)gl=.3;else if(hr)a=locks(vB,a,v,n,k==12?1.:0.);else if(k==4||k==9)gl=.4;else if(d<34.)a=weave(vB,a,k==1?620.:k>5?300.:430.,n);
        a*=mix(vec3(.42,.37,.35),vec3(1.),smoothstep(.1,.85,vT.z));float sh=sunLit(vP,vec3(0.,1.,0.));vec3 col=shadeO(a,n,vP,sh,mix(.3,.98,vT.z));
        if(sk){float w=dot(n,uSun);col+=a*vec3(.6,.2,.13)*uSunCol*sh*.1*smoothstep(-.35,.1,w)*smoothstep(.5,.05,w);}vec3 hv=normalize(v+uSun);col+=gl*(hr?a*1.6+.02:vec3(.16))*pow(max(dot(n,hv),0.),sk?28.:hr?18.:60.)*uSunCol*sh;col+=a*pow(1.-clamp(dot(n,v),0.,1.),3.)*.35*(uAmb+uSunCol*.2*sh);col=fogged(col,vP);float alpha=1.;${END}}`, { side: THREE.DoubleSide })); this.walkers.userData = { full, lite };
    this.walkers.frustumCulled = false; this.group.add(this.walkers);
    { const line = (c, per, k, n) => { c = Math.floor(c / per + .5); return k + n * Math.floor((c - k) / n + .5); }; this.#lod(this.walkers, fill, crowdFar, (o, p, t) => { const av = o[0] < .5, per = av ? 180 : 90, cx = av ? p.x : p.z, cy = av ? p.z : p.x, Q = av ? 90 : 180, a = line(cy - Q / 2, Q, o[5] % (av ? 4 : 2), av ? 4 : 2) * Q; const id = line(cx, per, o[1], av ? 3 : 5), fr = x => x - Math.floor(x), h = fr(o[3] * 7.17 + id * .618 + a / Q * .382), len = av ? 62 : 140, u = fr(h + o[4] * t / (2 * len)) * 2 * len, y = a + (Q - len) / 2 + (u < len ? u : 2 * len - u); const d1 = id * per + o[2] - cx, d2 = y - cy; AT[0] = av ? d1 : d2; AT[1] = av ? d2 : d1; return Math.hypot(d1, d2); }, this.#inst(sculpt('near'), 5, i => fill[i])); const l = this.walkers.userData.lod; l.always = true; l.t = new THREE.Mesh(this.#inst(thin(sculpt('far'), .085), n, i => fill[i]), this.walkers.material); l.u = new THREE.Mesh(this.#inst(thin(sculpt('far'), .125), n, i => fill[i]), this.walkers.material); for (const q of [l.t, l.u]) { q.frustumCulled = false; q.userData.isFar = true; this.walkers.add(q); } }
    // shopkeepers: the few nearest rooms only
this.keepM = figureMat([0x2f6b5e, 0x2b2f3a, 0xa8714e, 0x2a1c14, 0x1c1a19, 0xe9dcb8], { seed: .62 }); this.keepM.uniforms.uIn.value = 1;
    this.keep = new THREE.InstancedMesh(figure({}, 'mid'), this.keepM, 24); this.keep.frustumCulled = false; this.keep1 = new THREE.InstancedMesh(figure(), this.keepM, 2); this.keep1.frustumCulled = false; this.group.add(this.keep, this.keep1); this.keepT = 0;
  }

  #dress(q) {
    const s = this.city.dress(q), out = [], m = this.makeBoxes(s.box, q, 8); m.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(q.x, 3, q.z), q.r + 4); out.push(m); const M4 = new THREE.Matrix4();
    for (const [k, a] of Object.entries(s.decor)) { const n = a.length / 4, im = new THREE.InstancedMesh(this.decorG[k], this.decorM[k], n); for (let i = 0; i < n; i++) { M4.makeRotationY(a[i * 4 + 3]); M4.setPosition(a[i * 4], a[i * 4 + 1], a[i * 4 + 2]); im.setMatrixAt(i, M4); } im.boundingSphere = m.geometry.boundingSphere; this.group.add(im); out.push(im); } this.rooms.set(q, out);
  }
  // lighten the scene in steps if a headset cannot hold its frame rate
  trim(n) { this.trimmed = n; this.nearD = [150, 110, 60][n]; this.matB.uniforms.uSee.value = [16, 10, 6][n]; this.farD = [2600, 2100, 1500][n]; this.cars.children.forEach((m, i) => { const c = Math.floor(this.carN[i] * [.5, .25, .15][n]); if (m.userData.lod) m.userData.lod.max = c; else m.geometry.instanceCount = c; }); this.walkers.userData.lod.max = [150, 90, 50][n]; this.lodT = 0; }
  quality(q) { lighten(!q); this.trimmed = 0; this.bridge.quality(q); this.walkers.geometry = q ? this.walkers.userData.full : this.walkers.userData.lite;   // 0 headset/phone, 1 balanced, 2 high
    this.q = q; this.nearD = [150, 480, 760][q]; this.farD = [2600, 5200, 9000][q];
    this.matB.uniforms.uSee.value = q ? 130 : 16;
    this.parkT = 0; this.parked = null; this.jobs = null; this.cars.children.forEach((m, i) => { m.geometry = q ? m.userData.full : m.userData.lite; const c = Math.floor(this.carN[i] * [.5, .8, 1][q]); if (m.userData.lod) m.userData.lod.max = c; else m.geometry.instanceCount = c; }); this.walkers.userData.lod.max = [130, 320, 520][q]; this.lodT = 0;
  }
  // Draw what is in front first: the wall you see then hides everything behind it before the GPU has painted it. One block a frame, only when you have moved.
  #order(p) {
    if ((this.ordT = (this.ordT || 0) - 1) > 0) return; this.ordT = 3; let best = null, bs = .12;
    for (const l of [this.chunks, this.fine]) for (const c of l) { const m = l === this.chunks ? c.main : c.near && c.m[0]; if (!m || !m.visible) continue; const d = Math.max(60, Math.hypot(c.x - p.x, c.z - p.z) - 250); if (d > 700) continue; const o = c.ord, mv = o ? Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z) / d : 9; if (mv > bs) { bs = mv; best = c; c.mesh = m; } }
    if (!best) return; const b = best.mesh.geometry.attributes.iPos.data, A = b.array, n = A.length / 11, D = new Float32Array(n), I = new Uint32Array(n); for (let i = 0; i < n; i++) { const o = i * 11, g = (k, v) => Math.max(0, Math.abs(A[o + k] - v) - A[o + 3 + k] / 2); D[i] = g(0, p.x) ** 2 + g(1, p.y) ** 2 + g(2, p.z) ** 2; I[i] = i; }
    I.sort((x, y) => D[x] - D[y]); const T = A.slice(); for (let i = 0; i < n; i++) { const f = I[i] * 11, t = i * 11; for (let k = 0; k < 11; k++) A[t + k] = T[f + k]; } b.needsUpdate = true; best.ord = { x: p.x, y: p.y, z: p.z };
  }
  update(p, dt, look) {
    this.#order(p);
    U.uCam.value.copy(p); const lx = p.x > 2419.6 ? p.x - NEXT : p.x, home = !this.q && lx > 2402.3 && lx < 2417.7 && p.z > -139.7 && p.z < -126.3 && p.y > -1 && p.y < 8, far = home ? 420 : this.farD, nearD = home ? 45 : this.nearD;   // from inside the house, only what its windows can show
    for (const c of this.chunks) {
      const d = Math.max(Math.abs(c.x - p.x), Math.abs(c.z - p.z)) - CHUNK / 2;
      if (c.main) { c.main.visible = d < far; c.main.geometry.setDrawRange(0, d > 350 ? 30 : 36); } if (c.halo) c.halo.visible = d < 380 && U.uLit.value > .12; if (c.bikes) c.bikes.visible = p.y < 60 && Math.hypot(c.bikes.userData.x - p.x, c.bikes.userData.z - p.z) < (this.q ? 90 : 48); if (c.tanks) c.tanks.visible = d < nearD; 
    }
    for (const c of this.fine) { const d = Math.max(Math.abs(c.x - p.x), Math.abs(c.z - p.z)) - 90; c.m[0].visible = c.near ? d < nearD && p.y < 520 : d < nearD * 1.5; if (c.bit) c.bit.visible = d < Math.min(nearD, [36, 160, 400][this.q]) && p.y < 200; if (c.dark) c.dark.visible = d < 110 && p.y < 260; }
    for (const h of this.city.halls || []) h.visible = !home && Math.hypot(h.position.x - p.x, h.position.z - p.z) < 70 && p.y < 40;
    for (const m of this.city.markMeshes || []) m.visible = !home && Math.hypot(m.position.x - p.x, m.position.z - p.z) < [900, 2000, 4000][this.q];
    const low = p.y < 260; this.cars.visible = p.y < 420; this.walkers.visible = low && p.y < 160;
    // dress the nearest rooms, one per frame, and pack away the ones you leave
    if ((this.roomT = (this.roomT || 0) - dt) < 0) { this.roomT = .4; const R = this.q ? 62 : 44; this.want = p.y > 60 ? [] : this.city.rooms.filter(q => Math.abs(q.x - p.x) < 90 && Math.abs(q.z - p.z) < 90).map(q => [Math.hypot(q.x - p.x, q.z - p.z) - q.r, q]).filter(q => q[0] < R).sort((a, b) => a[0] - b[0]).slice(0, this.q ? 12 : 7).map(q => q[1]); for (const [q, o] of this.rooms) if (!this.want.includes(q) && Math.hypot(q.x - p.x, q.z - p.z) > R + q.r + 25) { for (const m of o) { this.group.remove(m); m.isInstancedMesh ? m.dispose() : m.geometry.dispose(); } this.rooms.delete(q); } }
    if ((this.lodT = (this.lodT || 0) - dt) < 0) { this.lodT = this.q ? .3 : .1; this.#sortLods(p, look); }
    this.bridge.update(p); this.sigM.userData.tick(U.uTime.value);
    { const w = this.parked, mv = w ? Math.hypot(w.x - p.x, w.y - p.y, w.z - p.z) : 1e9; this.parkT = (this.parkT || 0) - dt; if (this.parkT < 0 && !this.jobs?.length && (mv > 1 || this.parkT < -4)) { this.parkT = .1; this.jobs = this.#park({ x: p.x, y: p.y, z: p.z }); this.parked = { x: p.x, y: p.y, z: p.z }; if (mv > 45) while (this.jobs.length) this.jobs.shift()(); } this.jobs?.shift()?.(); }
    // porch lamps and the like: the four nearest really light what is round them. The first slot belongs to the phone's torch.
    if ((this.glowT = (this.glowT || 0) - dt) < 0) { this.glowT = .3; this.lit = [...this.city.glows, ...(this.pools[8].near || []).map(o => [o[0] + .92, o[1] + 1.75, o[2] + .6, .7])].map(g => [(g[0] - p.x) ** 2 + (g[1] - p.y) ** 2 + (g[2] - p.z) ** 2, g]).filter(q => q[0] < 2500).sort((a, b) => a[0] - b[0]).slice(0, 4).map(q => q[1]); }
    U.uPLn.value = this.torch || this.lit[0] && U.uLit.value > .02 ? 4 : 0; for (let i = 0; i < 4; i++) { const g = this.torch ? i === 0 ? this.torch : this.lit[i - 1] : this.lit[i], v = U.uPL.value[i]; if (g) v.set(g[0], g[1], g[2], g === this.torch ? g[3] : g[3] * U.uLit.value); else v.set(0, -999, 0, 0); U.uPC.value[i].setRGB(...(g === this.torch && g ? [1, .97, .9] : [1, .62, .3])); }
    const next = this.want?.find(q => !this.rooms.has(q)); if (next) this.#dress(next);
    if ((this.keepT -= dt) < 0) {
      this.keepT = .7; const a = []; for (const q of this.city.people) { const d = (q[0] - p.x) ** 2 + (q[2] - p.z) ** 2; if (d < (this.q ? 19000 : 3000)) a.push([d, q]); }
      a.sort((x, y) => x[0] - y[0]); const N = Math.min(this.q ? 24 : 10, a.length), near = Math.min(2, a.filter(q => q[0] < (this.q ? 200 : 16)).length); this.keep.count = N - near; this.keep1.count = near; const m = new THREE.Matrix4();
      for (let i = 0; i < N; i++) { const q = a[i][1]; m.makeRotationY(q[3]); m.setPosition(q[0], q[1] + .06, q[2]); i < near ? this.keep1.setMatrixAt(i, m) : this.keep.setMatrixAt(i - near, m); }
      this.keep.instanceMatrix.needsUpdate = this.keep1.instanceMatrix.needsUpdate = true;
    }
  }
}
export { isLand };

// the shadow under a car that is placed like any other mesh
export const carShade = L => { const m = new THREE.Mesh(decalGeo(L, .97, 0), decal(`attribute float slot;varying vec3 vN,vP,vC,vQ,vD;varying vec2 vF;varying float vG;void main(){vD=normal;vG=1.;vN=vC=vec3(0.);vQ=vec3(position.xz,slot);vF=normalize(modelMatrix[2].xz);vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vP-cameraPosition),1.);}`, {})); m.renderOrder = 2; return m; };
