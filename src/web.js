// The look of a line: three spun strands laid round a soft core like cord, beads and stray fibres on it up close, and a little web of spokes
// and rings gripping the wall at the far end. The shape along the line comes from Cord (bodies.js) as a short list of points; everything finer
// is done on the graphics chip, with most of the detail near your hands.
import * as THREE from 'three';
import { mat, END } from './shading.js';
export const MAXP = 80;
const SPOKES = 11, RINGS = 3, HAIRS = 70;
let shared = null;
function geometry() {
  if (shared) return shared; const v = [], ix = [], tube = (id, rows, sides) => { const o = v.length / 3; for (let i = 0; i <= rows; i++) for (let k = 0; k <= sides; k++) v.push(i / rows, k / sides * Math.PI * 2, id); for (let i = 0; i < rows; i++) for (let k = 0; k < sides; k++) { const a = o + i * (sides + 1) + k, b = a + sides + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } };
  tube(0, 90, 5); for (let s = 1; s < 4; s++) tube(s, 260, 5); for (let i = 0; i < SPOKES; i++) tube(10 + i, 14, 4); for (let i = 0; i < RINGS; i++) tube(30 + i, SPOKES * 4, 3); for (let i = 0; i < SPOKES; i++) tube(120 + i, 7, 3); for (let i = 0; i < RINGS; i++) tube(140 + i, SPOKES * 3, 3);
  for (let i = 0; i < HAIRS; i++) { const o = v.length / 3; for (let c = 0; c < 4; c++) v.push((i + .5) / HAIRS, c, 40 + i); ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  shared = new THREE.BufferGeometry(); shared.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); shared.setIndex(ix); return shared;
}
const VS = /* glsl */`
uniform vec4 uP[${MAXP}];uniform float uN,uW,uLoose,uSpray;uniform vec3 uRef,uA,uNrm,uDir,uA0,uN0,uD0;uniform float uSpray0;uniform vec3 uLo,uHi,uLo0,uHi0;vec3 gLo,gHi;vec3 gA,gN,gD;float gS;varying vec3 vN,vQ,vW;varying vec3 vT;varying float vO;
const float A0=.45;
// a point L metres along the line, and which way the line runs there
vec3 along(float L,out vec3 T){int n=int(uN),i=0;for(int j=1;j<${MAXP - 1};j++){if(j>=n-1||uP[j].w>L)break;i=j;}vec4 a=uP[i],b=uP[i+1],o=uP[max(i-1,0)],e=uP[min(i+2,n-1)];float s=max(b.w-a.w,1e-5),u=clamp((L-a.w)/s,0.,1.);
  T=b.xyz-a.xyz;vec3 q=u<.5?a.xyz-o.xyz:e.xyz-b.xyz;if(dot(q,q)>1e-10&&dot(q,T)>0.)T=mix(normalize(T),normalize(q),abs(u-.5));T=normalize(T+1e-7);return mix(a.xyz,b.xyz,u);}
// spoke number id of the web on the wall, from where it leaves the line (0) to its foot (1)
vec3 lie(vec3 p){vec3 w=abs(gN);if(gHi.x<gLo.x||max(w.x,max(w.y,w.z))<.9)return p;float dep=dot(gHi-gLo,w);vec3 o=max(p-gHi,0.)*(1.-w),u=max(gLo-p,0.)*(1.-w),e=max(o,u);float m=max(e.x,max(e.y,e.z));if(m<1e-5)return p;
  vec3 k=step(m-1e-6,e),s=k*(step(u,o)*2.-1.);float ax=dot(k,vec3(1.));if(ax>1.5){k=k.x>.5?vec3(1,0,0):vec3(0,1,0);s*=k;}float h=max(dot(p-gA,gN),.004);vec3 r=mix(p,mix(gLo,gHi,step(0.,s)),k);r-=gN*dot(r-gA,gN);
  if(m<dep)return r+s*h-gN*m;return r-gN*(dep+h)-s*min(m-dep,dot(gHi-gLo,k));}
vec3 spoke(float id,float t){float h=h11(id*7.3+floor(gA.x*3.)+floor(gA.z*3.)),g=(id+h*.45)*6.2832/${SPOKES}.;vec3 x=normalize(abs(gN.y)>.8?vec3(1,0,0)-gN*gN.x:cross(vec3(0,1,0),gN)),y=cross(gN,x);
  vec3 s=gA+(x*cos(g)+y*sin(g))*gS*(.75+.5*h11(id+floor(gA.y*3.)))+gN*.008,ap=gA+gD*gS*.75,m=mix(ap,gA+gN*gS*.16,.72);return mix(mix(ap,m,t),mix(m,s,t),t);}
void main(){float t=position.x,an=position.y,k=position.z;gA=uA;gN=uNrm;gD=uDir;gS=uSpray;gLo=uLo;gHi=uHi;if(k>119.){gLo=uLo0;gHi=uHi0;k-=110.;gA=uA0;gN=uN0;gD=uD0;gS=uSpray0;}vec3 p,T,ct=vec3(0.);float L=0.,r=0.,tot=uP[int(uN)-1].w,hair=0.;
  if(k<9.){L=A0*(pow(1.+tot/A0,t)-1.);p=along(L,T);}
  else if(k<29.){float id=k-10.;p=lie(spoke(id,t));T=normalize(lie(spoke(id,t+.02))-lie(spoke(id,t-.02))+1e-6);L=t*gS*2.;}
  else if(k<39.){float f=.52+.19*(k-30.),q=t*${SPOKES}.,i=floor(min(q,${SPOKES}.-.001)),u=q-i;vec3 a=spoke(i,f),b=spoke(mod(i+1.,${SPOKES}.),f),c=spoke(i,f-.1);p=mix(a,b,u)+(gA-mix(a,b,u))*.1*4.*u*(1.-u)*step(.001,gS);p=lie(p);T=normalize(lie(b)-lie(a)+1e-6);L=t*gS*4.;}
  else {float id=k-40.;L=A0*(pow(1.+min(tot,9.)/A0,fract(t+h11(id)*.02))-1.);p=along(L,T);hair=1.;}
  float d=distance(p,cameraPosition),w=uW*(1.+min(d,140.)*.04);
  vec3 S=normalize(cross(T,uRef)+1e-6),B=cross(S,T);
  if(k<.5)r=w*.5;
  else if(k<9.){float ph=48.*log(1.+L/A0)+k*2.0944,slow=5.*log(1.+L*1.7)+k*2.0944+uTime*uLoose*.4,lo=clamp(uLoose*1.6,0.,1.),near=smoothstep(0.,.05,L)*smoothstep(0.,.05,tot-L+.02);ct=S*cos(ph)+B*sin(ph);vec3 tight=ct*w*.5,wide=(S*cos(slow)+B*sin(slow))*w*(.6+uLoose*(1.4+1.2*sin(slow*.31+k*2.)));
    p+=mix(tight,wide,lo)*near;T=normalize(T+mix((B*cos(ph)-S*sin(ph))*48./(A0+L)*w*.5,vec3(0.),lo));S=normalize(cross(T,uRef)+1e-6);B=cross(S,T);r=w*(k>2.5?.46:.52);
    if(k>2.5){float c=fract(L*38.+h11(floor(L*38.))*.5);r*=1.+.55*smoothstep(.34,.0,abs(c-.5))*smoothstep(3.5,1.,d);}}
  else if(k<29.)r=gS>.001?w*mix(.62,.34,t):0.;else if(k<39.)r=gS>.001?w*.24:0.;
  vec3 n=S*cos(an)+B*sin(an);
  if(hair>.5){float id=k-40.,g=h11(id*3.1)*6.2832,l=uW*(1.2+2.6*h11(id*5.7))*(1.+uLoose),tip=step(1.5,an),sd=mod(an,2.)-.5;vec3 o=S*cos(g)+B*sin(g);n=o;float on=step(d,3.2)*step(.03,L);p+=(o*(uW*.75+l*tip*.8)+T*(l*tip*(h11(id)-.3)*1.6+sd*uW*.1*(1.-tip*.7))+vec3(0.,-l*.25*tip,0.))*on;if(on<.5)p=uP[0].xyz;}
  else p+=n*r;
  vO=k>.5&&k<9.?mix(dot(n,ct)*.5+.5,1.,clamp(uLoose*1.6,0.,1.)):k<.5?.0:1.;vN=n;vQ=p;vW=T;vT=vec3(L,an,k);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p-cameraPosition),1.);}`;
const FS = /* glsl */`
varying vec3 vN,vQ,vW;varying vec3 vT;varying float vO;
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vQ),T=normalize(vW);if(vT.z>39.&&dot(n,v)<0.)n=-n;
  // fibres running round each strand, only as fine as the eye can hold
  float x=vT.x*900.+vT.y*4.,f=1.-smoothstep(.7,2.4,fwidth(x)),tw=sin(x)*f,x2=vT.x*330.-vT.y*3.,f2=1.-smoothstep(.7,2.4,fwidth(x2)),t2=sin(x2)*f2,mott=vn(vec2(vT.x*26.,vT.y*.6+vT.z*7.));
  vec3 a=vec3(.7,.715,.71)*(1.-.13*(.5-.5*tw)-.1*(.5-.5*t2)-.1*mott);a=mix(a,vec3(.93,.87,.72),vT.z<.5?.4:.07);a*=mix(.3,1.,smoothstep(.12,.72,vO));
  n=normalize(n+T*(tw*.22+t2*.16));float sh=sunLit(vQ,vec3(0.,1.,0.));vec3 col=shadeO(a,n,vQ,sh,mix(.45,1.,vO));
  // silk shines along its length, and lets light through its edges
  vec3 h=normalize(uSun+v);float s1=pow(sqrt(max(0.,1.-pow(dot(T,h),2.))),90.),rim=1.-abs(dot(n,v));col+=uSunCol*sh*s1*(.35+.4*max(0.,tw))*.6;col+=uSunCol*sh*pow(max(dot(-v,uSun),0.),5.)*.45*(.35+rim);
  col+=skyBase(reflect(-v,n))*pow(clamp(rim,0.,1.),2.5)*.4;
  // tiny beads of glue on one strand
  if(vT.z>2.5&&vT.z<3.5){float c=fract(vT.x*38.+h11(floor(vT.x*38.))*.5),b=smoothstep(.2,.06,abs(c-.5))*(1.-smoothstep(.15,.6,fwidth(vT.x*38.)));col+=(uSunCol*sh*pow(max(dot(reflect(-v,n),uSun),0.),60.)*3.+skyBase(reflect(-v,n))*.28)*b;}
  col+=a*(.03+.1*uNight);col=fogged(col,vQ);float alpha=1.;${END}}`;
export class Web {
  constructor(scene) {
    this.u = { uP: { value: Array.from({ length: MAXP }, () => new THREE.Vector4()) }, uN: { value: 2 }, uW: { value: .006 }, uLoose: { value: 0 }, uSpray: { value: 0 }, uRef: { value: new THREE.Vector3(1, 0, 0) }, uA: { value: new THREE.Vector3() }, uNrm: { value: new THREE.Vector3(0, 0, 1) }, uDir: { value: new THREE.Vector3(0, 0, 1) }, uSpray0: { value: 0 }, uA0: { value: new THREE.Vector3() }, uLo: { value: new THREE.Vector3(1, 1, 1) }, uHi: { value: new THREE.Vector3() }, uLo0: { value: new THREE.Vector3(1, 1, 1) }, uHi0: { value: new THREE.Vector3() }, uN0: { value: new THREE.Vector3(0, 0, 1) }, uD0: { value: new THREE.Vector3(0, 0, 1) } };
    this.mesh = new THREE.Mesh(geometry(), mat(VS, FS, { uniforms: this.u, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh);
  }
  set visible(v) { this.mesh.visible = v; }
  // pts run from the hand to the anchor. `spray` is the reach of the gripping filaments, `n` the surface they lie on
  draw(pts, w, { loose = 0, spray = 0, n = null, spray0 = 0, n0 = null, box = null, box0 = null } = {}) {
    if (pts.length > MAXP) { const cut = pts.length - MAXP, m = pts.length >> 1; pts = pts.filter((_, i) => !(i > m - cut && i < m + cut && (i - m + cut) % 2)); }
    const u = this.u, P = u.uP.value, N = Math.min(MAXP, pts.length), a = pts[0], z = pts[N - 1], y = pts[N - 2]; let L = 0;
    for (let i = 0; i < N; i++) { const q = pts[i]; if (i) { const o = pts[i - 1]; L += Math.hypot(q.x - o.x, q.y - o.y, q.z - o.z); } P[i].set(q.x, q.y, q.z, L); }
    u.uN.value = N; u.uW.value = w; u.uLoose.value = loose; u.uSpray.value = spray; u.uA.value.copy(z); const d = u.uDir.value.set(y.x - z.x, y.y - z.y, y.z - z.z); if (d.lengthSq() < 1e-8) d.set(0, 0, 1); d.normalize(); if (n && (n.x || n.y || n.z)) u.uNrm.value.set(n.x, n.y, n.z); else u.uNrm.value.copy(d);
    for (const [b, x, y] of [[box, u.uLo, u.uHi], [box0, u.uLo0, u.uHi0]]) if (b) { x.value.set(...b.lo); y.value.set(...b.hi); } else { x.value.set(1, 1, 1); y.value.set(0, 0, 0); }
    u.uSpray0.value = spray0; if (spray0) { const o = pts[1]; u.uA0.value.copy(a); u.uD0.value.set(o.x - a.x, o.y - a.y, o.z - a.z).normalize(); if (n0 && (n0.x || n0.y || n0.z)) u.uN0.value.set(n0.x, n0.y, n0.z); else u.uN0.value.copy(u.uD0.value); }
    const x = Math.abs(z.x - a.x), Y = Math.abs(z.y - a.y), Z = Math.abs(z.z - a.z); u.uRef.value.set(+(x <= Y && x <= Z), +(Y < x && Y <= Z), +(Z < x && Z < Y)); this.mesh.visible = true;
  }
}

// Loose threads thrown off when a web leaves the hand and when it slaps on: short ribbons that stretch along their path, slow in the air and fall.
const BITS = 110;
export class Threads {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(), v = [], ix = []; for (let i = 0; i <= 4; i++) { v.push(i / 4, -1, 0, i / 4, 1, 0); if (i) { const o = i * 2; ix.push(o - 2, o, o - 1, o - 1, o, o + 1); } } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); this.a = ['aP', 'aV', 'aK'].map((k, i) => { const q = new THREE.InstancedBufferAttribute(new Float32Array(BITS * (i > 1 ? 2 : 4)).fill(i ? 0 : -99), i > 1 ? 2 : 4); g.setAttribute(k, q); return q; }); g.instanceCount = BITS; this.n = 0; this.t = 0; this.end = 0; this.u = { uNow: { value: 0 } };
    this.mesh = new THREE.Mesh(g, mat(`attribute vec4 aP,aV;attribute vec2 aK;uniform float uNow;varying vec3 vQ;varying float vE;
      vec3 at(float t){float k=aK.x;return aP.xyz+aV.xyz*(1.-exp(-k*t))/k+vec3(0.,-3.2*t*t,0.)+sin(vec3(17.,23.,19.)*t+aV.w*40.)*.05*t;}
      void main(){float t=uNow-aP.w,life=aV.w,x=t/life;vec3 p=vec3(0.,-999.,0.);vE=position.y;if(t>=0.&&x<1.){float s=max(0.,t-position.x*.045*(1.+t*4.));p=at(s);vec3 T=normalize(at(s+.01)-at(max(0.,s-.01))+1e-6),S=normalize(cross(T,p-cameraPosition));p+=S*position.y*aK.y*(1.+distance(p,cameraPosition)*.12)*(1.-x*x)*(1.-.7*position.x);}
      vQ=p;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p-cameraPosition),1.);}`, `varying vec3 vQ;varying float vE;void main(){vec3 n=normalize(cameraPosition-vQ);vec3 col=shade(vec3(.72,.73,.72),normalize(n+vec3(0.,.6,0.)),vQ,1.)*(1.-.35*vE*vE)+.02+.05*uNight;col=fogged(col,vQ);float alpha=1.;${END}}`, { uniforms: this.u, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh);
  }
  // n threads from p, about direction d. wide: 0 a jet, 1 every way across d. base: the speed they already have
  burst(p, d, n, speed, wide, { life = .4, width = .0016, base = null, drag = 5 } = {}) {
    const [P, V, K] = this.a, R = () => Math.random() * 2 - 1; for (let i = 0; i < n; i++) { const k = this.n++ % BITS; let x = R(), y = R(), z = R(); const dot = x * d.x + y * d.y + z * d.z; x -= d.x * dot; y -= d.y * dot; z -= d.z * dot; const m = speed * (.35 + .65 * Math.random()), f = 1 - wide * .75; P.setXYZW(k, p.x, p.y, p.z, this.t); V.setXYZW(k, (d.x * f + x * wide) * m + (base?.x || 0), (d.y * f + y * wide) * m + (base?.y || 0), (d.z * f + z * wide) * m + (base?.z || 0), life * (.5 + Math.random() * .7)); K.setXY(k, drag, width); } for (const a of this.a) a.needsUpdate = true; this.end = this.t + life * 1.2; this.mesh.visible = true;
  }
  update(dt) { this.t += dt; this.u.uNow.value = this.t; if (this.mesh.visible && this.t > this.end) this.mesh.visible = false; }
}
