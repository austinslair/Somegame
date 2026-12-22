// The look of a line: a glossy core with two finer strands wound round it, and a spray of filaments gripping the wall at the far end.
// The shape along the line comes from Cord (bodies.js) as a short list of points; everything finer is done on the graphics chip.
import * as THREE from 'three';
import { mat, END } from './shading.js';
export const MAXP = 32;
const SPRAY = 9;
let shared = null;
function geometry() {
  if (shared) return shared; const v = [], ix = [], tube = (id, rows, sides, bias) => { const o = v.length / 3; for (let i = 0; i <= rows; i++) for (let k = 0; k <= sides; k++) v.push((i / rows) ** bias, k / sides * Math.PI * 2, id); for (let i = 0; i < rows; i++) for (let k = 0; k < sides; k++) { const a = o + i * (sides + 1) + k, b = a + sides + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } };
  tube(0, 120, 6, 1.5); tube(1, 200, 4, 1.7); tube(2, 200, 4, 1.7); for (let i = 0; i < SPRAY; i++) tube(3 + i, 9, 4, 1);
  shared = new THREE.BufferGeometry(); shared.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); shared.setIndex(ix); return shared;
}
const VS = /* glsl */`
uniform vec4 uP[${MAXP}];uniform float uN,uW,uLoose,uSpray;uniform vec3 uRef,uA,uNrm,uDir;varying vec3 vN,vQ;varying vec3 vT;
void main(){float t=position.x,an=position.y,k=position.z;vec3 p,T;float L,r;
  if(k<2.5){
    float f=min(t*(uN-1.),uN-1.001);int i=int(f);float u=f-float(i);vec4 a=uP[i],b=uP[i+1],o=uP[max(i-1,0)],e=uP[min(i+2,int(uN)-1)];
    p=mix(a.xyz,b.xyz,u);L=mix(a.w,b.w,u);T=b.xyz-a.xyz;vec3 q=u<.5?a.xyz-o.xyz:e.xyz-b.xyz;if(dot(q,q)>1e-8&&dot(q,T)>0.)T=mix(normalize(T),normalize(q),abs(u-.5));T=normalize(T+1e-7);
  }else{
    float id=k-3.,h=h11(id*7.3+uA.x+uA.z),g=(id+h*.7)*6.2832/${SPRAY}.;vec3 x=normalize(abs(uNrm.y)>.8?vec3(1,0,0)-uNrm*uNrm.x:cross(vec3(0,1,0),uNrm)),y=cross(uNrm,x);
    vec3 s=uA+(x*cos(g)+y*sin(g))*uSpray*(.45+.75*h11(id+uA.y))+uNrm*.012,ap=uA+uDir*uSpray*(1.1+.5*h),m=mix(ap,uA+uNrm*uSpray*.16,.72);
    p=mix(mix(ap,m,t),mix(m,s,t),t);T=normalize(mix(m-ap,s-m,t)+1e-6);L=t*uSpray*2.;
  }
  float d=distance(p,cameraPosition),w=uW*(1.+min(d,140.)*.045);
  vec3 S=normalize(cross(T,uRef)+1e-6),B=cross(S,T);
  if(k<.5)r=w*.62;
  else if(k<2.5){float ph=5.5*log(1.+L*1.7)+k*3.1416+uTime*uLoose*.4,near=smoothstep(0.,.3,L);p+=(S*cos(ph)+B*sin(ph))*w*(.72+uLoose*(1.1+.9*sin(ph*.31+k*2.)))*near;r=w*.36;}
  else r=uSpray>.001?w*mix(.5,.26,t):0.;
  vec3 n=S*cos(an)+B*sin(an);p+=n*r;vN=n;vQ=p;vT=vec3(L,an,k);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p-cameraPosition),1.);}`;
const FS = /* glsl */`
varying vec3 vN,vQ;varying vec3 vT;
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vQ);
  float ph=vT.y*3.+vT.x*260.,f=1.-smoothstep(.8,2.2,fwidth(vT.x*260.)),tw=sin(ph)*f;           // spun fibres, seen only up close
  vec3 a=vec3(.80,.82,.80)*(1.-.16*(.5-.5*tw));a=mix(a,vec3(.93,.86,.68),vT.z<.5?.35:.08);
  float sh=sunLit(vQ,vec3(0.,1.,0.));vec3 col=shadeO(a,normalize(n+vec3(0.,tw*.25,0.)),vQ,sh,.95);
  float back=pow(max(dot(-v,uSun),0.),6.);col+=uSunCol*sh*back*.35;                                 // light shining through
  col+=uSunCol*sh*pow(max(dot(reflect(-v,n),uSun),0.),40.)*.7;col+=skyBase(reflect(-v,n))*pow(1.-max(dot(n,v),0.),3.)*.35;
  col+=a*(.03+.09*uNight);col=fogged(col,vQ);float alpha=1.;${END}}`;
export class Web {
  constructor(scene) {
    this.u = { uP: { value: Array.from({ length: MAXP }, () => new THREE.Vector4()) }, uN: { value: 2 }, uW: { value: .006 }, uLoose: { value: 0 }, uSpray: { value: 0 }, uRef: { value: new THREE.Vector3(1, 0, 0) }, uA: { value: new THREE.Vector3() }, uNrm: { value: new THREE.Vector3(0, 0, 1) }, uDir: { value: new THREE.Vector3(0, 0, 1) } };
    this.mesh = new THREE.Mesh(geometry(), mat(VS, FS, { uniforms: this.u, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh);
  }
  set visible(v) { this.mesh.visible = v; }
  // pts run from the hand to the anchor. `spray` is the reach of the gripping filaments, `n` the surface they lie on
  draw(pts, w, { loose = 0, spray = 0, n = null } = {}) {
    const u = this.u, P = u.uP.value, N = Math.min(MAXP, pts.length), a = pts[0], z = pts[N - 1], y = pts[N - 2]; let L = 0;
    for (let i = 0; i < N; i++) { const q = pts[i]; if (i) { const o = pts[i - 1]; L += Math.hypot(q.x - o.x, q.y - o.y, q.z - o.z); } P[i].set(q.x, q.y, q.z, L); }
    u.uN.value = N; u.uW.value = w; u.uLoose.value = loose; u.uSpray.value = spray; u.uA.value.copy(z); const d = u.uDir.value.set(y.x - z.x, y.y - z.y, y.z - z.z); if (d.lengthSq() < 1e-8) d.set(0, 0, 1); d.normalize(); if (n && (n.x || n.y || n.z)) u.uNrm.value.set(n.x, n.y, n.z); else u.uNrm.value.copy(d);
    const x = Math.abs(z.x - a.x), Y = Math.abs(z.y - a.y), Z = Math.abs(z.z - a.z); u.uRef.value.set(+(x <= Y && x <= Z), +(Y < x && Y <= Z), +(Z < x && Z < Y)); this.mesh.visible = true;
  }
}
