// Draws the city. Each 540 m chunk is one instanced draw for buildings and one for street-level detail.
import * as THREE from 'three';
import { mat, merge, M, END, U, litMaterial } from './shading.js';
import { bike, DECOR } from './props.js';
import { carGeo } from './cars.js';
import { postGeo, hydrantGeo, mailGeo, streetMat, decalGeo, treeShade } from './street.js';
import { buildingMat, groundMat } from './facade.js';
import { loft, skull } from './shapes.js';
import { CHUNK, BRIDGE, landPolygons, isLand, rng } from './city.js';

const waterMat = () => mat(`varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vP.y=uSea;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, `
varying vec3 vP;void main(){vec3 V=vP-cameraPosition;float d=length(V);V/=d;vec2 p=vP.xz;float t=uTime;
  float k=1.-smoothstep(200.,2600.,d);
  vec2 g=vec2(vn(p*.05+t*.12)-.5,vn(p*.05+7.-t*.1)-.5)*.16+vec2(vn(p*.32+t*.5)-.5,vn(p*.32+4.-t*.45)-.5)*.17*k+vec2(vn(p*1.6+t)-.5,vn(p*1.6+2.-t)-.5)*.1*(1.-smoothstep(30.,200.,d));
  vec3 n=normalize(vec3(g.x,1.,g.y));vec3 r=reflect(V,n);r.y=abs(r.y);
  float f=.04+.96*pow(1.-max(dot(-V,n),0.),4.);vec3 deep=mix(vec3(.018,.06,.065),vec3(.03,.1,.1),vn(p*.01))*(uAmb+.25*uSunCol+.05);
  float sh=sunLit(vec3(vP.x,2.,vP.z),vec3(0.));
  vec3 col=mix(deep,skyBase(r)*.92,f)+pow(max(dot(r,uSun),0.),160.)*uSunCol*2.*sh;
  col=fogged(col,vP);float alpha=1.;${END}}`);

const skyMat = () => mat(`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*viewMatrix*vec4(position*5000.+cameraPosition,1.);gl_Position=p.xyww;}`, `
varying vec3 vD;float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;a*=.5;}return s;}
void main(){vec3 d=normalize(vD);vec3 col=skyBase(vec3(d.x,max(d.y,0.),d.z));
  float s=max(dot(d,uSun),0.);vec3 disc=uSunCol*smoothstep(.99955,.9998,s)*5.;
  if(uNight>.5){float m=smoothstep(.99935,.99945,s);vec3 mr=normalize(cross(uSun,vec3(0.,1.,0.)));vec2 mp=vec2(dot(d,mr),dot(d,cross(mr,uSun)))*70.;disc=vec3(.95,.97,1.)*m*(.62+.4*vn(mp*1.4+3.))+vec3(.2,.26,.4)*pow(s,500.)*.7;}
  col+=disc*(1.-uRain);
  if(d.y>.01){vec2 q=d.xz/(d.y+.12);
    vec2 sg=d.xz/(1.+d.y)*300.;vec2 sc=floor(sg);float sh1=h21(sc);vec2 so=fract(sg)-.5-(vec2(h21(sc+7.),h21(sc+13.))-.5)*.6;float st=step(.985,sh1)*smoothstep(.16*h11(sh1*99.)+.05,.0,length(so))*(.55+.45*sin(uTime*(1.+3.*h11(sh1*7.))+sh1*90.));
    float mw=exp(-pow(dot(d,normalize(vec3(.6,.25,-.75)))*3.4,2.));col+=(st*(1.3+mw)*mix(vec3(.8,.9,1.),vec3(1.,.85,.7),h11(sh1*31.))+vec3(.05,.05,.075)*mw*(.4+.8*vn(d.xz*9.)))*uStars*smoothstep(.03,.28,d.y);
    vec2 w=q*.62+uTime*.0035;w+=.35*vec2(vn(w*1.7),vn(w*1.7+5.));float c=fbm(w),c2=fbm(w+uSun.xz*.09);float th=mix(.62,.3,uCloud);float m=smoothstep(th,th+.24,c)*smoothstep(.015,.2,d.y),thick=smoothstep(th+.05,th+.45,c);
    float l=clamp(.5+(c-c2)*5.,0.,1.),ns=pow(max(dot(d,uSun),0.),4.);vec3 cc=mix(uHor*.42+uAmb*.35,uHor*.55+uSunCol*.24,l)*(1.-.42*thick)+uGlow*(.2+.7*l)*(.3+ns)+uSunCol*ns*.35*(1.-thick);col=mix(col,cc,m*.92);}
  float alpha=1.;${END}}`, { side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth });

const CARS = /* glsl */`
attribute float slot;attribute vec4 iA;attribute vec2 iB;varying vec3 vN,vP,vC;varying float vG;
float line(float cam,float per,float k,float n){float c=floor(cam/per+.5);return k+n*floor((c-k)/n+.5);}
bool ok(vec2 a,vec2 b){float x=cellId(a),y=cellId(b);return (x==1.&&y>.5&&y!=2.&&y!=5.&&y!=4.)||(y==1.&&x>.5&&x!=2.&&x!=5.&&x!=4.);}`;

// Trees: a tapering trunk with limbs, and clusters of leaf cards lit as if the crown were one soft volume
function foliage() {
  const parts = [{ g: loft([[0, 0, 0, .3, .3], [0, .3, 0, .19, .19], [.04, 1.6, .02, .15, .15], [0, 3, 0, .12, .12], [.05, 4.6, 0, .07, .07]], { seg: 8 }), s: 0 }]; for (let k = 0; k < 6; k++) { const a = k * 1.05 + .4, r = 1.1 + (k % 3) * .35; parts.push({ g: loft([[0, 2.5 + k * .32, 0, .06, .06], [Math.cos(a) * r * .5, 3.4 + k * .3, Math.sin(a) * r * .5, .04, .04], [Math.cos(a) * r, 4.3 + k * .3, Math.sin(a) * r, .015, .015]], { seg: 5 }), s: 0 }); }
  const g = merge(parts), P = [...g.attributes.position.array], N = [...g.attributes.normal.array], K = [...g.attributes.slot.array], U = new Array(P.length / 3 * 2).fill(0), r = rng(31), v = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let k = 0; k < 46; k++) { const y = 1 - k / 45 * 1.72, w = Math.sqrt(Math.max(0, 1 - y * y)), a = k * 2.4, d = .62 + r() * .4, c = [Math.cos(a) * w * 2.05 * d, 5.1 + y * 1.9 * d, Math.sin(a) * w * 2.05 * d], s = .95 + r() * .5; q.setFromEuler(e.set(r() * 6.3, r() * 6.3, r() * 6.3)); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { v.set(x * s, 0, z * s).applyQuaternion(q); P.push(c[0] + v.x, c[1] + v.y, c[2] + v.z); n.set(c[0] + v.x * .5, (c[1] - 4.6) + v.y * .5, c[2] + v.z * .5).normalize(); N.push(n.x, n.y, n.z); K.push(1); U.push(x * .5 + .5, z * .5 + .5); } }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('slot', new THREE.Float32BufferAttribute(K, 1)); o.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return o;
}
function treeMaterial() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = rng(5); for (let k = 0; k < 190; k++) { const a = r() * 6.3, d = Math.sqrt(r()) * 104, l = 15 + r() * 14, t = r(); x.save(); x.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); x.rotate(a + r() * 2.4 - 1.2); x.fillStyle = `rgb(${62 + t * 62},${82 + t * 62},${34 + t * 24})`; x.beginPath(); x.moveTo(-l, 0); x.quadraticCurveTo(-l * .2, -l * .5, l, 0); x.quadraticCurveTo(-l * .2, l * .5, -l, 0); x.fill(); x.strokeStyle = 'rgba(30,40,15,.45)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(-l, 0); x.lineTo(l, 0); x.stroke(); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return mat(`attribute float slot;varying vec3 vN,vP;varying vec2 vU;varying float vS,vH;void main(){vS=slot;vU=uv;vec3 q=position;vec4 o=instanceMatrix[3];float h=h21(o.xz*.13);vH=h;q.xz*=.85+.3*h;q.y*=.88+.3*h11(h*9.);if(slot>.5){float w=sin(uTime*1.3+o.x*.3+q.y)*.05+sin(uTime*3.1+q.x*2.+o.z)*.018;q.x+=w;q.z+=w*.6;}vec4 p=instanceMatrix*vec4(q,1.);vP=p.xyz;vN=mat3(instanceMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*p;}`,
    `uniform sampler2D map;varying vec3 vN,vP;varying vec2 vU;varying float vS,vH;void main(){vec3 n=normalize(vN),V=normalize(vP-cameraPosition);vec3 a;float thin=0.;if(vS>.5){vec4 t=texture2D(map,vU);if(t.a<.42)discard;a=pow(t.rgb,vec3(2.2))*mix(vec3(.72,.74,.56),vec3(1.05,.78,.5),vH)*(.7+.6*h21(floor(vU*9.)));thin=pow(max(dot(V,uSun),0.),3.);}else{a=vec3(.13,.1,.075)*(.6+.7*vn(vec2(vP.x*18.+vP.z*18.,vP.y*3.)));}
      float sh=sunLit(vP,vec3(0.,1.,0.));float in1=vS>.5?mix(.5,1.,smoothstep(-.6,.7,n.y)):1.;vec3 col=shadeO(a,n,vP,sh,.95)*in1+a*uSunCol*thin*.55*sh+a*vec3(1.,.62,.3)*uLit*.3*exp(-vP.y*.18);col=fogged(col,vP);float alpha=1.;${END}}`, { uniforms: { map: { value: t } }, side: THREE.DoubleSide });
}

const decal = (vs, u) => mat(vs, `varying vec3 vN,vP,vC,vQ;varying float vG;void main(){vec3 c=vec3(0.);float al=0.;
  if(vQ.z<.5){vec2 q=abs(vQ.xy)-vec2(vN.x*0.+.62,1.7);float d=length(max(q,0.))+min(max(q.x,q.y),0.);al=.8*(1.-smoothstep(-.35,.62,d));}
  else{float z=vQ.y;float w=.5+z*.17;float b=exp(-pow((abs(vQ.x)-.55)/w,2.)*1.6)*smoothstep(2.3,4.2,z)*(1.-smoothstep(5.,17.,z));c=vec3(1.,.86,.64)*b*.085*uLit;}
  if(vP.y<-10.)discard;gl_FragColor=vec4(c*uExp,al);}`, { uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });

export class CityView {
  constructor(scene, city, quality) {
    this.city = city; this.group = new THREE.Group(); scene.add(this.group);
    this.matB = buildingMat(); this.chunks = [];
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const make = (arr, c, top) => {
      const g = new THREE.InstancedBufferGeometry(); g.index = cube.index; g.setAttribute('position', cube.attributes.position); g.setAttribute('normal', cube.attributes.normal);
      const b = new THREE.InstancedInterleavedBuffer(new Float32Array(arr), 11);
      g.setAttribute('iPos', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('iSize', new THREE.InterleavedBufferAttribute(b, 3, 3)); g.setAttribute('iCol', new THREE.InterleavedBufferAttribute(b, 3, 6)); g.setAttribute('iSty', new THREE.InterleavedBufferAttribute(b, 2, 9));
      g.instanceCount = arr.length / 11; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, top / 2, c.z), Math.hypot(CHUNK * .5 + 60, CHUNK * .5 + 60, top / 2 + 10));
      const m = new THREE.Mesh(g, this.matB); m.matrixAutoUpdate = false; this.group.add(m); return m;
    };
    const treeG = foliage(), treeM = treeMaterial();
    const tankG = merge([{ g: new THREE.CylinderGeometry(2, 2, 3.6, 12), m: M(0, 4.4, 0), s: 0 }, { g: new THREE.ConeGeometry(2.25, 1.3, 12), m: M(0, 6.85, 0), s: 1 }, ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => ({ g: new THREE.BoxGeometry(.2, 2.7, .2), m: M(a * 1.2, 1.3, b * 1.2), s: 2 }))]);
    const tankM = litMaterial([0x4a3a2e, 0x3a3d3d, 0x24282a]);
    const inst = (arr, g, m, c, h) => {
      if (!arr.length) return null; const n = arr.length / 4, im = new THREE.InstancedMesh(g, m, n), q = new THREE.Matrix4();
      for (let i = 0; i < n; i++) { const s = arr[i * 4 + 3]; q.makeRotationY(i * 2.4).scale(new THREE.Vector3(s, s, s)); q.setPosition(arr[i * 4], arr[i * 4 + 1], arr[i * 4 + 2]); im.setMatrixAt(i, q); }
      im.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, h / 2, c.z), CHUNK * .8 + h / 2); this.group.add(im); return im;
    };
    const hm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uLit: U.uLit, uPx: { value: 600 } }, vertexShader: 'uniform float uLit,uPx;varying float a;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;float d=-p.z;gl_PointSize=min(uPx*3.4/max(d,1.),uPx*.32);a=smoothstep(.12,.75,uLit)*(1.-smoothstep(260.,420.,d));if(a<.01)gl_Position.z=-9.*gl_Position.w;}', fragmentShader: 'varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;float g=pow(max(0.,1.-r),3.4)*.55+pow(max(0.,1.-r*2.6),2.)*.6;gl_FragColor=vec4(vec3(1.,.66,.34)*g*a,1.);}' }); this.haloM = hm;
    const halos = (arr, c) => { if (!arr.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, 6, c.z), CHUNK * .75); const m = new THREE.Points(g, hm); m.renderOrder = 8; this.group.add(m); return m; };
    this.makeBoxes = make; this.rooms = new Map(); this.decorG = {}; this.decorM = {}; for (const [k, [g, p]] of Object.entries(DECOR)) { this.decorG[k] = g(); this.decorM[k] = litMaterial(p, [0, 0, 0, 2.6], { side: THREE.DoubleSide }); this.decorM[k].uniforms.uIn.value = .85; }
    const bikeG = bike(true), bikeM = [0xb5402c, 0x2c6a86, 0x2b2f31, 0xd9a03c].map(c => litMaterial([c, 0x15181a, 0xaab2b4, 0x3a2a1f, 0xe9dcb8, 0xe8e0c8, 0x9a2418])); let bn = 0;
    const parked = (arr, c) => { if (!arr.length) return null; const n = arr.length / 4, im = new THREE.InstancedMesh(bikeG, bikeM[bn++ % 4], n), q = new THREE.Matrix4(); for (let i = 0; i < n; i++) { q.makeRotationY(arr[i * 4 + 3]); q.setPosition(arr[i * 4], arr[i * 4 + 1], arr[i * 4 + 2]); im.setMatrixAt(i, q); } im.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, 1, c.z), CHUNK * .75); this.group.add(im); return im; };
    const postG = postGeo(), postM = streetMat([0x23292a, 0xffd2a0, 0x3a4041]), hydG = hydrantGeo(), hydM = streetMat([0x1c1f1f, 0x000000, 0x8a8f8f]), mailG = mailGeo(), mailM = streetMat([0x1b2f52, 0x000000, 0xb9bdbd]);
// posts, hydrants and mailboxes: a small pool of each, handed to whichever are nearest
    const pool = (key, g, m, n) => { const im = new THREE.InstancedMesh(g, m, n), all = []; for (const c of city.chunks.values()) for (let i = 0; i < c[key].length; i += 4) all.push(c[key].slice(i, i + 4)); im.frustumCulled = false; im.count = 0; this.group.add(im); return { im, all, n }; }; this.pools = [pool('posts', postG, postM, 90), pool('hydrants', hydG, hydM, 16), pool('mail', mailG, mailM, 12)];
    for (const c of city.chunks.values()) this.chunks.push({
      x: c.x, z: c.z, main: c.main.length ? make(c.main, c, c.top + 8) : null, tanks: inst(c.tanks, tankG, tankM, c, 60), bikes: parked(c.bikes, c), halo: halos(c.lamps, c),
    });

    // small stuff is sorted into finer squares, so a headset only draws what is close enough to see
    this.fine = []; const FS = 180, split = (key, n, sort) => { for (const c of city.chunks.values()) { const A = c[key]; for (let i = 0; i < A.length; i += n) { const k = Math.floor(A[i] / FS) + ',' + Math.floor(A[i + 2] / FS); (sort.get(k) || sort.set(k, []).get(k)).push(...A.slice(i, i + n)); } } }, N = new Map(), T = new Map(); split('near', 11, N); split('trees', 4, T);
    for (const [S, near] of [[N, true], [T, false]]) for (const [k, arr] of S) { const [i, j] = k.split(',').map(Number), o = { x: (i + .5) * FS, z: (j + .5) * FS, near }; if (near) { let top = 0; for (let q = 0; q < arr.length; q += 11) top = Math.max(top, arr[q + 1]); o.m = [make(arr, o, top + 8)]; o.m[0].geometry.boundingSphere.radius = Math.hypot(150, 150, top / 2 + 10); } else { o.m = [inst(arr, treeG, treeM, o, 14)]; o.m[0].boundingSphere.radius = 150; o.dark = treeShade(arr, o, this.group); } this.fine.push(o); }

    // land, sea, sky
    const gm = groundMat();
    for (const poly of landPolygons) {
      const g = new THREE.ShapeGeometry(new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)))); g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, gm); m.frustumCulled = false; this.group.add(m);
      const v = [], ix = []; poly.concat([poly[0]]).forEach(([x, z], i) => { v.push(x, 0, z, x, -12, z); if (i) { const a = i * 2; ix.push(a - 2, a - 1, a, a, a - 1, a + 1); } });
      const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); s.setIndex(ix); s.computeVertexNormals(); s.setAttribute('slot', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3), 1));
      const k = new THREE.Mesh(s, litMaterial([0x77705f], [], { side: THREE.DoubleSide })); k.frustumCulled = false; this.group.add(k);
    }
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(24000, 24000).rotateX(-Math.PI / 2), waterMat()); sea.position.x = 1500; sea.frustumCulled = false; this.group.add(sea);
    const sky = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), skyMat()); sky.frustumCulled = false; sky.renderOrder = 5; this.group.add(sky);
    this.#bridge(); this.#traffic(); this.#walkers();
    this.quality(quality);
  }

  #bridge() {
    const B = BRIDGE, road = litMaterial([0x3a3d40, 0x55796f, 0xc9b27a], [], { side: THREE.DoubleSide }), v = [], s = [];
    const quad = (a, b, c, d, k) => { v.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) s.push(k); };
    for (const [a, b] of [[B.x0, B.x1], [B.x3, B.x2]]) {
      const w = B.half, z = B.z, y = B.y;
      quad([a, .02, z - w], [a, .02, z + w], [b, y, z + w], [b, y, z - w], 0); quad([a, -2, z - w], [b, y - 2.2, z - w], [b, y - 2.2, z + w], [a, -2, z + w], 1);
      for (const q of [-1, 1]) quad([a, -2, z + q * w], [a, 1.1, z + q * w], [b, y + 1.1, z + q * w], [b, y - 2.2, z + q * w], 1);
      for (const q of [-7, 0, 7]) quad([a, .06, z + q - .1], [a, .06, z + q + .1], [b, y + .05, z + q + .1], [b, y + .05, z + q - .1], 2);
    }
    for (const q of [-7, 0, 7]) quad([B.x1, B.y + .04, B.z + q - .1], [B.x1, B.y + .04, B.z + q + .1], [B.x2, B.y + .04, B.z + q + .1], [B.x2, B.y + .04, B.z + q - .1], 2);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('slot', new THREE.Float32BufferAttribute(s, 1)); g.computeVertexNormals(); this.group.add(new THREE.Mesh(g, road));
    const cm = litMaterial([0x6f8f83]);
    for (const q of [-15, 15]) { const p = []; for (let x = B.x1; x <= B.x2; x += 10) p.push(new THREE.Vector3(x, this.city.cableY(x), B.z + q)); const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 120, .55, 6); t.setAttribute('slot', new THREE.Float32BufferAttribute(new Float32Array(t.attributes.position.count), 1)); this.group.add(new THREE.Mesh(t, cm)); }
  }

  #inst(geo, n, fill) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', geo.attributes.position); g.setAttribute('normal', geo.attributes.normal); g.setAttribute('slot', geo.attributes.slot);
    const A = new Float32Array(n * 4), B = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const r = fill(i); A.set(r.slice(0, 4), i * 4); B.set(r.slice(4, 6), i * 2); }
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 2)); g.instanceCount = n; return g;
  }
  // Traffic and crowds are positioned entirely on the GPU and wrap around the player, so they cost the CPU nothing.
  #park(p) { // hand the nearest parked cars, posts and so on to their pools
    const M4 = this.pm ||= new THREE.Matrix4(); this.pools.forEach((q, k) => { const D = k ? 55 : this.q ? 260 : 120, l = []; if (p.y < 260) for (const o of q.all) { const d = Math.max(Math.abs(o[0] - p.x), Math.abs(o[2] - p.z)); if (d < D) l.push([d, o]); } l.sort((a, b) => a[0] - b[0]); q.im.count = Math.min(l.length, q.n); for (let i = 0; i < q.im.count; i++) { const o = l[i][1]; M4.makeRotationY(o[3]); M4.setPosition(o[0], o[1], o[2]); q.im.setMatrixAt(i, M4); } q.im.instanceMatrix.needsUpdate = true; });
    const R = this.q ? 170 : 105, L = [[], [], []]; for (const c of this.city.parked) { const d = Math.max(Math.abs(c[0] - p.x), Math.abs(c[1] - p.z)); if (d < R) L[c[3]].push([d, c]); }
    this.still.forEach((s, k) => { const l = L[k].sort((a, b) => a[0] - b[0]).slice(0, Math.floor(s.n * (this.q ? 1 : .6))), A = s.m.userData.full.attributes.iA; l.forEach(([, c], i) => A.setXYZW(i, c[0], c[1], c[2], c[4])); A.needsUpdate = true; for (const g of [s.m.userData.full, s.m.userData.lite, s.dm.geometry]) g.instanceCount = l.length; s.m.geometry = this.q ? s.m.userData.full : s.m.userData.lite; s.m.visible = s.dm.visible = l.length > 0 && p.y < 260; });
  }
  #traffic() {
    // Every lane has evenly shared slots and one speed, so vehicles in a lane never run into each other.
    const lanes = []; for (let k = 0; k < 5; k++) for (const o of [-11, -4.6, 4.6, 11]) lanes.push([0, k, o, 16]); for (let k = 0; k < 13; k++) for (const o of [-3.6, 3.6]) lanes.push([1, k, o, 11]);
    const all = lanes.flatMap(([a, k, o, n]) => Array.from({ length: n }, (_, i) => [a, k, o, (i + Math.random() * .55) / n, Math.random(), 0])); for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    const kinds = { sedan: [0, .42], taxi: [.42, .6], suv: [.6, .84], van: [.84, 1] }, vs = CARS + `
      uniform float uKind;void main(){float R=620.;bool av=iA.x<.5;float per=av?180.:90.,n=av?5.:13.;vec2 cam=av?uCam.xz:uCam.zx;
        float id=line(cam.x,per,iA.y,n);float c=id*per+iA.z;float dir=iA.z>0.?-1.:1.;if(!av)dir=-dir;
        float h=h11(iB.x*91.7+id*3.13);float spd=8.5+4.*h11(id*7.7+iA.z*1.3+50.);float s=mod(iA.w*2.*R+dir*spd*uTime-cam.y+R,2.*R)-R+cam.y;
        vec2 p=av?vec2(c,s):vec2(s,c);bool g=av?ok(vec2(c-26.,s),vec2(c+26.,s)):ok(vec2(s,c-14.),vec2(s,c+14.));
        vec3 q=position,nn=normal;vec2 f=av?vec2(0.,dir):vec2(dir,0.);
        vP=vec3(p.x+f.y*q.x+f.x*q.z,q.y,p.y-f.x*q.x+f.y*q.z);vN=vec3(f.y*nn.x+f.x*nn.z,nn.y,-f.x*nn.x+f.y*nn.z);
        float t=h11(h*17.);vec3 paint=t<.2?vec3(.42,.43,.42):t<.38?vec3(.03,.035,.04):t<.54?vec3(.2,.21,.22):t<.68?vec3(.04,.1,.2):t<.8?vec3(.33,.04,.03):t<.9?vec3(.05,.14,.1):vec3(.42,.36,.27);
        if(uKind>.5&&uKind<1.5)paint=vec3(.62,.33,.015);if(uKind>2.5)paint=t<.6?vec3(.42,.42,.4):t<.8?vec3(.09,.2,.27):vec3(.3,.16,.08);
        vC=slot<.5?paint:slot<1.5?vec3(.02,.028,.032):slot<2.5?vec3(.018):slot<3.5?vec3(1.,.88,.68):slot<4.5?vec3(.85,.05,.02):slot<5.5?vec3(.5,.51,.52):vec3(1.,.8,.4);
        vG=slot<.5?.3:slot<1.5?-1.:slot<2.5?0.:slot<3.5?1.:slot<4.5?1.:slot<5.5?.4:1.;if(!g)vP.y-=1e4;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, fs = `
      varying vec3 vN,vP,vC;varying float vG;void main(){vec3 n=normalize(vN),V=normalize(vP-cameraPosition);if(!gl_FrontFacing)n=-n;vec3 r=reflect(V,n);float sh=sunLit(vP,vec3(0.,1.,0.));
        vec3 col=shadeO(vC,n,vP,sh,.95)*mix(.45,1.,smoothstep(.1,.75,vP.y));
        float fr=.05+.95*pow(1.-abs(dot(V,n)),4.);float sk=smoothstep(-.1,.25,r.y);vec3 env=mix(vec3(.05,.05,.05)+uBounce*.5,skyBase(vec3(r.x,abs(r.y),r.z)),sk);
        float gl=vG<-.5?.4:vG>.25&&vG<.35?.3:vG>.35&&vG<.5?.5:0.;col+=env*(gl*(vG<-.5?.14:.35)+fr*gl*1.6);col+=pow(max(dot(r,uSun),0.),70.)*uSunCol*gl*3.*sh;
        if(vG>.5)col=vC*(.3+1.9*uLit);col=fogged(col,vP);float alpha=1.;${END}}`;
    this.cars = new THREE.Group(); this.group.add(this.cars); this.carN = []; let k = 0;
    for (const [name, [a, b]] of Object.entries(kinds)) { const set = all.slice(Math.floor(a * all.length), Math.floor(b * all.length)), full = this.#inst(carGeo(name), set.length, i => set[i]), lite = this.#inst(carGeo(name, true), set.length, i => set[i]), m = new THREE.Mesh(full, mat(vs, fs, { uniforms: { uKind: { value: k++ } } })); m.userData = { full, lite }; m.frustumCulled = false; this.cars.add(m); this.carN.push(set.length);
      const dg = decalGeo(name === 'van' ? 2.8 : 2.35, name === 'van' ? 1.05 : .97, 1), dk = this.#inst(dg, set.length, i => set[i]), dm = new THREE.Mesh(dk, decal(vs.replace('uniform float uKind;void main(){', 'uniform float uKind;varying vec3 vQ;void main(){vQ=vec3(position.xz,slot);'), { uKind: m.material.uniforms.uKind })); dm.userData = { full: dk, lite: dk }; dm.frustumCulled = false; dm.renderOrder = 2; this.cars.add(dm); this.carN.push(set.length); }
    // parked cars: the city holds thousands, only the nearest are drawn
    const pv = `attribute float slot;attribute vec4 iA;attribute vec2 iB;varying vec3 vN,vP,vC;varying float vG;void main(){vec3 q=position,nn=normal;float d=iA.z;vP=vec3(iA.x+d*q.z,q.y,iA.y-d*q.x);vN=vec3(d*nn.z,nn.y,-d*nn.x);
        float t=iA.w;vec3 paint=t<.2?vec3(.5,.51,.5):t<.4?vec3(.022,.025,.028):t<.56?vec3(.13,.135,.14):t<.7?vec3(.03,.07,.14):t<.82?vec3(.2,.025,.02):t<.92?vec3(.035,.08,.06):vec3(.3,.25,.18);
        vC=slot<.5?paint:slot<1.5?vec3(.018,.024,.028):slot<2.5?vec3(.016):slot<3.5?vec3(.5,.5,.48):slot<4.5?vec3(.25,.015,.01):vec3(.45,.46,.47);vG=slot<.5?.3:slot<1.5?-1.:slot<2.5?0.:.4;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
    this.still = ['sedan', 'suv', 'van'].map(name => { const n = [40, 30, 14][['sedan', 'suv', 'van'].indexOf(name)], z = () => [0, 0, 1, 0, 0, 0], full = this.#inst(carGeo(name), n, z), lite = this.#inst(carGeo(name, true), n, z), dg = this.#inst(decalGeo(name === 'van' ? 2.8 : 2.35, name === 'van' ? 1.05 : .97, 0), n, z); for (const g of [lite, dg]) g.setAttribute('iA', full.attributes.iA); const m = new THREE.Mesh(full, mat(pv, fs)), dm = new THREE.Mesh(dg, decal(pv.replace('void main(){', 'varying vec3 vQ;void main(){vQ=vec3(position.xz,slot);'), {})); dm.renderOrder = 2; for (const o of [m, dm]) { o.frustumCulled = false; this.group.add(o); } m.userData = { full, lite }; return { m, dm, n }; });
  }
  #walkers() {
    const b = (x, y, z, sx, sy, sz, s) => ({ g: new THREE.BoxGeometry(sx, sy, sz), m: M(x, y, z), s });
    const L = (r, s, seg = 9) => ({ g: loft(r, { seg }), s });   // 0 top, 1 trousers, 2 skin, 3 hair and shoes
    this.person = merge([...[-1, 1].flatMap(q => [L([[q * .085, .93, 0, .078, .088], [q * .09, .8, .004, .08, .088], [q * .092, .55, .006, .058, .062], [q * .094, .46, .004, .054, .057], [q * .094, .3, -.008, .052, .057], [q * .094, .07, 0, .044, .052]], 1, 8), L([[q * .094, .1, -.02, .038, .05, .3], [q * .096, .055, .03, .045, .11, .4], [q * .098, .0, .035, .047, .125, .5]], 3, 8), L([[q * .185, 1.42, -.01, .04, .05], [q * .215, 1.38, -.01, .056, .058], [q * .232, 1.24, -.008, .047, .05], [q * .243, 1.12, -.004, .04, .044], [q * .25, .98, .012, .035, .037], [q * .25, .89, .024, .029, .03]], 0, 8), L([[q * .25, .89, .024, .022, .028], [q * .252, .83, .034, .026, .036], [q * .25, .76, .044, .016, .026]], 2, 6)]),
      L([[0, .99, 0, .15, .1], [0, .9, 0, .158, .108], [0, .85, 0, .12, .09]], 1, 12), L([[0, 1.475, -.012, .06, .058], [0, 1.45, -.014, .13, .08], [0, 1.4, -.012, .178, .1], [0, 1.28, 0, .175, .115], [0, 1.12, .002, .155, .108], [0, 1.0, .002, .158, .11], [0, .93, .002, .168, .118]], 0, 14), L([[0, 1.56, -.002, .046, .05], [0, 1.44, -.012, .052, .055]], 2, 9), { g: skull(13, 10), m: M(0, 1.645, .008), s: 2 }, { g: new THREE.SphereGeometry(1, 13, 7, 0, 6.3, 0, 1.75), m: M(0, 1.655, -.012, -.18, 0, 0, .084, .118, .108), s: 3 }]);
    const n = 520, R = Math.random, g = this.#inst(this.person, n, i => { const ave = i < 170; return [ave ? 0 : 1, ave ? i % 3 : i % 5, (R() < .5 ? -1 : 1) * ((ave ? 15 : 9) + 1.2 + R() * 2.2), R(), 1 + R() * .7, R()]; });
    this.walkers = new THREE.Mesh(g, mat(CARS + `
      void main(){float R=150.;bool av=iA.x<.5;float per=av?180.:90.,n=av?3.:5.;vec2 cam=av?uCam.xz:uCam.zx;float id=line(cam.x,per,iA.y,n);float c=id*per+iA.z;float dir=iB.y>.5?1.:-1.;
        float h=h11(iA.w*71.7+id*5.1);float s=mod(h*2.*R+dir*iB.x*uTime-cam.y+R,2.*R)-R+cam.y;vec2 p=av?vec2(c,s):vec2(s,c);float id1=cellId(p);
        vec3 q=position;float ph=uTime*iB.x*5.5+h*40.;float leg=sign(q.x+1e-4);if(q.y<.95&&abs(q.x)<.2){float g=(.93-q.y)/.93,sw=sin(ph)*leg,kn=max(0.,-cos(ph)*leg)*step(q.y,.47)*(.47-q.y);q.z+=sw*.36*g-kn*.75;q.y+=abs(sw)*.03*g+kn*.32;}if(abs(q.x)>.19&&q.y<1.44){float g=1.42-q.y;q.z-=leg*sin(ph)*.3*g;q.z+=max(0.,1.12-q.y)*.24;}q.y+=abs(cos(ph))*.03;q*=.93+.14*h;
        vec2 f=av?vec2(0.,dir):vec2(dir,0.);vP=vec3(p.x+f.y*q.x+f.x*q.z,q.y,p.y-f.x*q.x+f.y*q.z);vec3 nn=normal;vN=vec3(f.y*nn.x+f.x*nn.z,nn.y,-f.x*nn.x+f.y*nn.z);
        float t=h11(h*31.),u=h11(h*57.);vC=slot<.5?(t<.16?vec3(.2,.07,.05):t<.32?vec3(.05,.09,.1):t<.48?vec3(.34,.31,.27):t<.64?vec3(.045,.05,.065):t<.8?vec3(.15,.15,.15):t<.9?vec3(.09,.12,.17):vec3(.26,.18,.1)):slot<1.5?(u<.5?vec3(.06,.08,.13):vec3(.16,.13,.1)):slot<2.5?mix(vec3(.55,.33,.2),vec3(.12,.06,.035),u):mix(vec3(.02),vec3(.2,.1,.04),t);
        vG=0.;if(id1!=1.&&id1!=3.)vP.y-=1e4;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, `
      varying vec3 vN,vP,vC;varying float vG;void main(){vec3 n=normalize(vN);float fold=vn(vP.xy*13.)+vn(vP.zy*17.);vec3 col=shadeO(vC*(.78+.24*fold),n,vP,sunLit(vP,vec3(0.,1.,0.)),.95);col=fogged(col,vP);float alpha=1.;${END}}`));
    this.walkers.frustumCulled = false; this.group.add(this.walkers);
    // shopkeepers: the few nearest rooms only
    this.keepM = litMaterial([0x2f6b5e, 0x2b2f3a, 0xa8714e, 0x2a1c14]); this.keepM.uniforms.uIn.value = 1;
    this.keep = new THREE.InstancedMesh(this.person, this.keepM, 24); this.keep.frustumCulled = false; this.group.add(this.keep); this.keepT = 0;
  }

  #dress(q) {
    const s = this.city.dress(q), out = [], m = this.makeBoxes(s.box, q, 8); m.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(q.x, 3, q.z), q.r + 4); out.push(m); const M4 = new THREE.Matrix4();
    for (const [k, a] of Object.entries(s.decor)) { const n = a.length / 4, im = new THREE.InstancedMesh(this.decorG[k], this.decorM[k], n); for (let i = 0; i < n; i++) { M4.makeRotationY(a[i * 4 + 3]); M4.setPosition(a[i * 4], a[i * 4 + 1], a[i * 4 + 2]); im.setMatrixAt(i, M4); } im.boundingSphere = m.geometry.boundingSphere; this.group.add(im); out.push(im); } this.rooms.set(q, out);
  }
  // lighten the scene in steps if a headset cannot hold its frame rate
  trim(n) { this.trimmed = n; this.nearD = [190, 120, 60][n]; this.matB.uniforms.uSee.value = [46, 24, 0][n]; this.farD = [3200, 2300, 1600][n]; this.cars.children.forEach((m, i) => { m.geometry.instanceCount = Math.floor(this.carN[i] * [.42, .25, .15][n]); }); this.walkers.geometry.instanceCount = [150, 90, 50][n]; }
  quality(q) { this.trimmed = 0;   // 0 headset/phone, 1 balanced, 2 high
    this.q = q; this.nearD = [190, 480, 760][q]; this.farD = [3200, 5200, 9000][q];
    this.matB.uniforms.uSee.value = q ? 130 : 46;
    this.parkT = 0; this.cars.children.forEach((m, i) => { m.geometry = q ? m.userData.full : m.userData.lite; m.geometry.instanceCount = Math.floor(this.carN[i] * [.42, .75, 1][q]); }); this.walkers.geometry.instanceCount = [150, 320, 520][q];
  }
  update(p, dt) {
    U.uCam.value.copy(p);
    for (const c of this.chunks) {
      const d = Math.max(Math.abs(c.x - p.x), Math.abs(c.z - p.z)) - CHUNK / 2;
      if (c.main) c.main.visible = d < this.farD; if (c.halo) c.halo.visible = d < 380 && U.uLit.value > .12; if (c.bikes) c.bikes.visible = d < 60 && p.y < 90; if (c.tanks) c.tanks.visible = d < this.nearD; 
    }
    for (const c of this.fine) { const d = Math.max(Math.abs(c.x - p.x), Math.abs(c.z - p.z)) - 90; c.m[0].visible = c.near ? d < this.nearD && p.y < 520 : d < this.nearD * 1.5; if (c.dark) c.dark.visible = d < 110 && p.y < 260; }
    const low = p.y < 260; this.cars.visible = p.y < 420; this.walkers.visible = low && p.y < 160;
    // dress the nearest rooms, one per frame, and pack away the ones you leave
    if ((this.roomT = (this.roomT || 0) - dt) < 0) { this.roomT = .4; const R = this.q ? 62 : 44; this.want = p.y > 60 ? [] : this.city.rooms.filter(q => Math.abs(q.x - p.x) < 90 && Math.abs(q.z - p.z) < 90).map(q => [Math.hypot(q.x - p.x, q.z - p.z) - q.r, q]).filter(q => q[0] < R).sort((a, b) => a[0] - b[0]).slice(0, this.q ? 12 : 7).map(q => q[1]); for (const [q, o] of this.rooms) if (!this.want.includes(q) && Math.hypot(q.x - p.x, q.z - p.z) > R + q.r + 25) { for (const m of o) { this.group.remove(m); m.isInstancedMesh ? m.dispose() : m.geometry.dispose(); } this.rooms.delete(q); } }
    if ((this.parkT = (this.parkT || 0) - dt) < 0) { this.parkT = .35; this.#park(p); }
    // porch lamps and the like: the four nearest really light what is round them. The first slot belongs to the phone's torch.
    if ((this.glowT = (this.glowT || 0) - dt) < 0) { this.glowT = .3; this.lit = this.city.glows.map(g => [(g[0] - p.x) ** 2 + (g[1] - p.y) ** 2 + (g[2] - p.z) ** 2, g]).filter(q => q[0] < 2500).sort((a, b) => a[0] - b[0]).slice(0, 4).map(q => q[1]); }
    for (let i = 0; i < 4; i++) { const g = this.torch ? i === 0 ? this.torch : this.lit[i - 1] : this.lit[i], v = U.uPL.value[i]; if (g) v.set(g[0], g[1], g[2], g === this.torch ? g[3] : g[3] * U.uLit.value); else v.set(0, -999, 0, 0); U.uPC.value[i].setRGB(...(g === this.torch && g ? [1, .97, .9] : [1, .62, .3])); }
    const next = this.want?.find(q => !this.rooms.has(q)); if (next) this.#dress(next);
    if ((this.keepT -= dt) < 0) {
      this.keepT = .7; const a = []; for (const q of this.city.people) { const d = (q[0] - p.x) ** 2 + (q[2] - p.z) ** 2; if (d < 19000) a.push([d, q]); }
      a.sort((x, y) => x[0] - y[0]); this.keep.count = Math.min(24, a.length); const m = new THREE.Matrix4();
      for (let i = 0; i < this.keep.count; i++) { const q = a[i][1]; m.makeRotationY(q[3]); m.setPosition(q[0], q[1] + .06, q[2]); this.keep.setMatrixAt(i, m); }
      this.keep.instanceMatrix.needsUpdate = true;
    }
  }
}
export { isLand };
