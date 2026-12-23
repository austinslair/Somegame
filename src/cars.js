// Everyday vehicles. The bodies are cut in tools/car.mjs and unpacked here; this file dresses them. Front faces +z.
// Slots: 0 paint, 1 glass, 2 black underside, 3 headlight, 4 tail light, 5 bright metal, 6 roof sign, 7 lamp housing, 8 number plate, 9 chrome, 10 indicator,
// 11 paint in shadow, 12 mirror, 13 grained cladding, 14 gloss black, 16 tyre, 17 alloy, 18 dark alloy, 19 brake disc, 20 shut line. Wheels carry 32 more, so the shader can turn them.
import * as THREE from 'three';
import { merge, M, mat, END } from './shading.js';
import { letters } from './signs.js';
import { CARMETA, CARDATA, PLATE } from './carmesh.js';
export { PLATE };
const lerp = (a, b, t) => a + (b - a) * t;
const raw = await (async () => { const b = Uint8Array.from(atob(CARDATA), c => c.charCodeAt(0)); return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); })(), kept = new Map();
function part([at, n, m]) { const k = at; if (kept.has(k)) return kept.get(k); let o = at; const take = (T, c) => { const a = new T(raw.buffer.slice(o, o + c * T.BYTES_PER_ELEMENT)); o += c * T.BYTES_PER_ELEMENT; o += (4 - o % 4) % 4; return a; }, D = take(Int16Array, n * 3), Q = take(Int8Array, n * 3), s = take(Uint8Array, n), J = take(Int32Array, m), p = new Float32Array(n * 3), q = new Float32Array(n * 3), ix = new Uint32Array(m); for (let k = 0; k < 3; k++) { let l = 0; for (let i = 0; i < n; i++) { l = (l + D[k * n + i]) << 16 >> 16; p[i * 3 + k] = l / 10000; q[i * 3 + k] = Q[k * n + i] / 127; } } let l = 0; for (let i = 0; i < m; i++) ix[i] = l += J[i]; const g = { p, q, s, ix, n }; kept.set(k, g); return g; }
// the body and four wheels in one mesh. lite: false up close, true across the street, 1.5 down the block, 2 far off
const made = new Map();
export const carGeo = (kind, lite = false) => { const k = kind + lite; if (!made.has(k)) made.set(k, assemble(kind, lite)); return made.get(k); };
function assemble(kind, lite) {
  const taxi = kind === 'taxi', c = CARMETA[taxi ? 'sedan' : kind]; const Q = lite === 1.5 ? 2 : lite ? 1 : 0; if (lite === 2) return farGeo(FAR[taxi ? 'sedan' : kind], c, taxi); const [b, w] = c.lod[Q].map(part), list = [[b]]; if (taxi) list.push([part(CARMETA.taxi[Q])]); for (const z of [c.wf, c.wr]) for (const s of [1, -1]) list.push([w, s, z]);
  let n = 0, m = 0; for (const [g] of list) { n += g.n; m += g.ix.length; } const P = new Float32Array(n * 3), N = new Float32Array(n * 3), S = new Float32Array(n), I = new Uint32Array(m); let v = 0, e = 0;
  for (const [g, s, z] of list) { if (s === undefined) { P.set(g.p, v * 3); N.set(g.q, v * 3); S.set(g.s, v); } else for (let i = 0; i < g.n; i++) { P[(v + i) * 3] = s * (g.p[i * 3] + c.x); P[(v + i) * 3 + 1] = g.p[i * 3 + 1] + c.r; P[(v + i) * 3 + 2] = s * g.p[i * 3 + 2] + z; N[(v + i) * 3] = s * g.q[i * 3]; N[(v + i) * 3 + 1] = g.q[i * 3 + 1]; N[(v + i) * 3 + 2] = s * g.q[i * 3 + 2]; S[v + i] = g.s[i] + 32; } for (const q of g.ix) I[e++] = q + v; v += g.n; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('slot', new THREE.BufferAttribute(S, 1)); g.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(I) : I, 1)); return g;
}
const FAR = {
  sedan: { W: .912, deck: [[-2.38, .84], [-2.28, .97], [-1.4, .97], [1.0, .93], [1.9, .8], [2.25, .7], [2.38, .58]], base: .92, roof: [[-1.95, .97], [-1.2, 1.34], [-.3, 1.44], [.35, 1.37], [1.12, .95]], top: .66, glass: [-1.0, .3], light: .66, tail: .85 },
  suv: { W: .912, deck: [[-2.3, 1.0], [-2.24, 1.08], [.95, 1.07], [1.85, 1.0], [2.2, .88], [2.31, .72]], base: 1.08, roof: [[-2.2, 1.1], [-2.02, 1.61], [-1.2, 1.68], [.2, 1.68], [.42, 1.58], [1.05, 1.1]], top: .7, glass: [-1.95, .3], light: .84, tail: .93, skirt: .42 },
  van: { W: .97, deck: [[-2.78, 2.3], [-2.7, 2.4], [.8, 2.42], [1.25, 2.24], [2.05, 1.3], [2.5, 1.08], [2.74, .85]], light: .95, tail: 1.1, skirt: .46 },
};
// The same car seen from down the street: right outline, right colours, a hundredth of the detail
function farGeo(f, c, taxi) {
  const out = [], G = {}, quad = (k, ...q) => { const g = G[k] ||= []; g.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]); }, W = f.W, sk = f.skirt || .27;
  const strip = (P, w, b0, bw, top, glass) => { for (let i = 0; i < P.length - 1; i++) { const [z0, y0] = P[i], [z1, y1] = P[i + 1]; quad(top((z0 + z1) / 2), [-w, y0, z0], [-w, y1, z1], [w, y1, z1], [w, y0, z0]); for (const s of [-1, 1]) { const q = [[s * bw, b0, z0], [s * w, y0, z0], [s * w, y1, z1], [s * bw, b0, z1]]; s > 0 ? quad(glass, ...q) : quad(glass, q[0], q[3], q[2], q[1]); } } };
  strip(f.deck, W * .97, sk, W * .985, () => 0, 0); if (f.skirt) strip([[-c.L, sk], [c.L - .03, sk]], W * .99, .24, W * .97, () => 13, 13); const F = f.deck.at(-1), B = f.deck[0], w = W * .96;
  quad(0, [-w, .24, F[0]], [w, .24, F[0]], [w, F[1], F[0]], [-w, F[1], F[0]]); quad(0, [w, .24, B[0]], [-w, .24, B[0]], [-w, B[1], B[0]], [w, B[1], B[0]]);
  if (f.roof) strip(f.roof, f.top, f.base, W * .93, z => z > f.glass[1] || z < f.glass[0] ? 1 : 0, 1);
  for (const [s, q] of Object.entries(G)) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals(); out.push({ g, s: +s }); }
  const X = (x, y, z, a, b, d, s, ...r) => out.push({ g: new THREE.BoxGeometry(a, b, d), m: M(x, y, z, ...r), s }); if (!f.roof) { X(0, 1.8, 1.68, 1.7, .95, .05, 1, -.71); for (const s of [-1, 1]) X(s * .955, 1.68, 1.1, .05, .62, .95, 1); } if (taxi) X(0, 1.53, -.12, .56, .14, .14, 6);
  X(0, (f.light + .3) / 2 + .02, c.L - .02, W * 1.05, .3, .06, 14); for (const s of [-1, 1]) { for (const z of [c.wf, c.wr]) { out.push({ g: new THREE.CylinderGeometry(c.r, c.r, .24, 10), m: M(s * (W - .1), c.r, z, 0, 0, Math.PI / 2), s: 16 }, { g: new THREE.CylinderGeometry(c.r * .64, c.r * .64, .245, 8), m: M(s * (W - .1), c.r, z, 0, 0, Math.PI / 2), s: 18 }); } X(s * W * .72, f.light, c.L - .09, .34, .09, .16, 3); X(s * W * .78, f.tail, -c.L + .06, .3, f.roof ? .11 : .5, .12, 4); }
  void lerp; return merge(out);
}

// ---- how a car is lit. Everything that draws one shares this: call carSlot() in the vertex shader with the paint and whether its lamps are on.
const wheelTable = ['sedan', 'taxi', 'suv', 'van'].map(k => { const c = CARMETA[k === 'taxi' ? 'sedan' : k]; return `vec3(${c.wf.toFixed(3)},${c.wr.toFixed(3)},${c.r.toFixed(3)})`; }).join();
export const CAR_V = `varying vec3 vN,vP,vC,vO;varying vec2 vF;flat varying float vK,vI;
  // wheels go round: run is how far the car has rolled
  const vec3 WHL[4]=vec3[4](${wheelTable});
  void carRoll(inout vec3 q,inout vec3 n,float s,float kind,float run){if(s<31.5)return;vec3 w=WHL[int(kind+.5)];float z=q.z>0.?w.x:w.y,a=run/w.z,c=cos(a),t=sin(a);vec2 p=vec2(q.y-w.z,q.z-z);q.y=w.z+p.x*c-p.y*t;q.z=z+p.x*t+p.y*c;n.yz=vec2(n.y*c-n.z*t,n.y*t+n.z*c);}
  void carSlot(float s,vec3 paint,vec3 q,vec2 f,float on,float stop,float id){if(s>31.5)s-=32.;vO=q;vF=f;vK=s;vI=id;
    vC=s<.5?paint:s<1.5?vec3(.02,.026,.03):s<2.5?vec3(.014,.0145,.015):s<3.5?mix(vec3(.62,.63,.62),vec3(1.,.9,.74),on):s<4.5?mix(vec3(.2,.006,.006),vec3(.9,.04,.015)*stop,on):s<5.5?vec3(.33,.34,.35):s<6.5?vec3(1.,.8,.4):s<7.5?vec3(.012,.013,.016):s<8.2?vec3(.8):s<8.7?vec3(.55):s<9.5?vec3(.62,.63,.64):s<10.5?vec3(.6,.2,.02):s<11.5?paint*.3+.002:s<12.5?vec3(.02):s<13.5?vec3(.021,.022,.0235):s<14.5?vec3(.0075,.008,.009):s<16.5?vec3(.0135,.0135,.014):s<17.5?vec3(.2,.205,.21):s<18.5?vec3(.035,.037,.04):s<19.5?vec3(.2,.2,.205):vec3(.003);
    vK+=on>.5?100.:0.;}`;
export const CAR_F = END => `varying vec3 vN,vP,vC,vO;varying vec2 vF;flat varying float vK,vI;uniform sampler2D uText;
  // through the glass: two rows of seats, a dash and a wheel, and daylight out of the far side
  float slab(vec3 o,vec3 iv,vec3 c,vec3 h){vec3 a=(c-h-o)*iv,b=(c+h-o)*iv,l=min(a,b),u=max(a,b);float n=max(max(l.x,l.y),l.z),f=min(min(u.x,u.y),u.z);return n<f&&f>0.?max(n,0.):1e3;}
  vec3 cabin(vec3 o,vec3 d,vec3 wd){bool van=o.z>1.05;float z1=van?.9:-.3,y=van?1.35:o.y>1.13||vO.y>1.45?.98:.86;vec3 lum=(uAmb*.4+uSunCol*.05)*.09+vec3(1.,.62,.32)*uLit*.012,iv=1./(d+1e-5);float far=smoothstep(-.12,.1,d.y);vec3 c=mix(lum*.35,uHor*.02+skyBase(vec3(wd.x,abs(wd.y)+.03,wd.z))*.022,far);float best=9.;
    for(int i=0;i<(van?1:2);i++)for(int k=0;k<2;k++){vec3 p=vec3(k==0?.36:-.36,y,z1-float(i)*.84);float t=slab(o,iv,p,vec3(.23,.3,.07)),u=slab(o,iv,p+vec3(0.,.4,0.),vec3(.12,.075,.045));t=min(t,u);if(t<best){best=t;vec3 q=o+d*t-p;c=lum*(.75+.7*smoothstep(-.3,.45,q.y))*vec3(1.08,1.,.9);}}
    float t=slab(o,iv,vec3(0.,y-.02,z1+1.02),vec3(.74,.11,.2));if(t<best){best=t;c=lum*(.35+.35*step(.08,(o+d*t).y-y));}float tw=(z1+.66-o.z)*iv.z;if(tw>0.&&tw<best){float r=length((o+d*tw).xy-vec2(.36,y+.09));if(abs(r-.165)<.013||r<.045)c=lum*.3;}return c;}
  void main(){float on=step(50.,vK),s=vK-on*100.;vec3 n=normalize(vN),V=normalize(vP-cameraPosition);if(!gl_FrontFacing)n=-n;vec3 r=reflect(V,n);float sh=sunLit(vP,vec3(0.,1.,0.)),nv=min(1.,abs(dot(V,n)));vec3 a=vC;
    if(s>7.5&&s<8.2){float bk=step(vO.z,0.);vec2 uv=vec2((vO.x*(bk>.5?-1.:1.)+.16)/.32,1.-(vO.y-mix(${PLATE[0].toFixed(3)},${PLATE[1].toFixed(3)},bk)+.08)/.16);float k=floor(vI*15.99);uv=(vec2(mod(k,8.),14.+floor(k/8.))+clamp(uv,.02,.98))*vec2(.125,.0625);a=texture2D(uText,uv).rgb*.55;}
    float near=1.-smoothstep(4.,16.,distance(vP,cameraPosition));if(s>12.5&&s<13.5){float g=vn(vO.zy*430.+vO.x*300.)+.5*vn(vO.xy*260.+vO.z*190.);n=normalize(n+(vec3(g,vn(vO.yz*410.+9.),g)-vec3(.75,.5,.75))*.16*near);}   // moulded grain
    if(s<.5){a=mix(vec3(dot(a,vec3(.3,.59,.11))),a,.88)*.8;}
    // the same share of skylight as the pavement and the walls beside it: little between towers, more on open ground, least low on the flanks
    float cv=vP.y<14.&&abs(cellAt(vP.xz).r*255.-1.)<.5?1.:0.;float open=mix(.86,mix(.46,.66,max(n.y,0.)),cv)*mix(mix(.3,.72,smoothstep(.05,1.,vO.y)),1.,max(n.y,0.));
    vec3 col=shadeO(a,n,vP,sh,open)*mix(vec3(1.),vec3(.8,.93,1.16),(1.-sh)*(1.-uLit)*cv);
    // what the bodywork sees: road below, a line of buildings with gaps between, and the sky with its clouds
    // Cars stand along the street, so what they mirror sideways is the buildings, high up; only fore and aft does the sky come down low.
    r=reflect(V,n);float az=atan(r.x,r.z)*3.,ac=dot(normalize(r.xz+1e-4),vec2(vF.y,-vF.x));float roofs=mix(.06,.12+.6*ac*ac,cv)+.16*vn(vec2(az*2.+vP.x*.02,vP.z*.02))+.05*step(.5,fract(az*1.7));vec3 town=(uAmb*mix(.2,.12,cv)+uSunCol*.045)*(.55+.6*vn(vec2(az*9.,r.y*14.)))+vec3(1.,.66,.36)*uLit*.07;vec3 road=(uAmb*.5+uSunCol*max(uSun.y,0.)*sh)*.05+vec3(1.,.63,.32)*uLit*.012;
    vec3 up=vec3(r.x,abs(r.y)+.02,r.z);vec3 skyr=s<1.5||s>13.5&&s<14.5?clouds(skyBase(up),normalize(up)):skyBase(up);vec3 env=mix(mix(road,town,smoothstep(-.12,-.01,r.y)),skyr*mix(.9,.75,cv),smoothstep(roofs-.03,roofs+.04,r.y));float fr=.04+.96*pow(1.-nv,5.),spec=pow(max(dot(r,uSun),0.),220.),haze=pow(max(dot(r,uSun),0.),18.);
    if(uLit>.02&&cv>.5&&(s<1.5||s>13.5&&s<14.5)){vec3 L=lampS(vP),A=lampA(vP);float g=0.;for(int i=0;i<4;i++){vec3 l=(i<2?L+vec3(0.,0.,i==0?7.9:-7.9):A+vec3(i==2?13.9:-13.9,0.,0.))-vP;float q=dot(l,l);g+=pow(max(dot(r,l*inversesqrt(q)),0.),260.)*60./(20.+q);}env+=vec3(1.,.68,.36)*g*uLit*9.;}   // street lamps, mirrored as small lights
    if(s<.5){float fl=h21(floor(vO.xy*900.)+floor(vO.z*900.))-.5;col*=1.+fl*.05*near;col+=a*haze*uSunCol*.25*sh+env*(.052+fr*.65)*mix(.45,1.,smoothstep(.1,.8,vO.y))+spec*uSunCol*2.2*sh;}     // flake under a clear coat
    else if(s<1.5){vec3 d=vec3(dot(V.xz,vec2(vF.y,-vF.x)),V.y,dot(V.xz,vF));col=cabin(vO,d,V)*(1.-fr*.8)*vec3(.6,.7,.66)+env*(.062+fr*.72)+spec*uSunCol*2.5*sh;}
    else if(s<2.5)col*=.8;
    else if(s<3.5){float rib=.75+.25*sin(vO.x*420.);col=mix(vec3(.05)+env*(.55+fr)*rib,vC*(2.6*max(uLit,.12)+.25),on);col+=spec*uSunCol*4.*sh;}
    else if(s<4.5){float rib=.86+.2*step(.3,fract(vO.y*40.));col=mix(col*rib+env*(.05+fr*.8),vC*rib*(.35+1.9*uLit),on)+spec*uSunCol*3.*sh;}
    else if(s<5.5)col+=env*(.3+fr*.5)+haze*uSunCol*.2*sh;
    else if(s<6.5){float ink=0.;if(abs(n.z)>.7){vec2 g=vec2((vO.x*sign(vO.z+.12)+.2)/.4*23.,(vO.y-1.525+.045)/.09*7.);int cx=int(floor(g.x)),L=cx/6,b=cx-L*6,y=int(floor(g.y));if(cx>=0&&L<4&&b<5&&y>=0&&y<7){int m=L==0?(y==6?31:4):L==1?(y==6?14:y==3?31:17):L==2?(y==3?4:y==2||y==4?10:17):(y==0||y==6?14:4);ink=float((m>>(4-b))&1);}}col=vC*(.45+1.9*uLit)*(1.-.93*ink);}      // TAXI
    else if(s<7.5)col+=env*(.05+fr*.8)+spec*uSunCol*3.*sh;
    else if(s<8.7)col+=env*fr*.3;
    else if(s<9.5)col=col*.12+env*(.72+fr*.28)+spec*uSunCol*4.*sh;
    else if(s<10.5)col+=env*fr*.6+vC*.1;
    else if(s<11.5)col+=env*fr*.2;
    else if(s<12.5){vec3 rm=normalize(r+vec3(sin(vO.x*9.),(vO.y-.9)*.5,0.)*.06);col=mix(uHor*.35+uAmb*.2,skyBase(vec3(rm.x,abs(rm.y),rm.z)),smoothstep(-.03,.05,rm.y))*mix(.55,.9,smoothstep(-.4,.4,rm.y));col=mix(col,uAmb*.25+vec3(1.,.66,.36)*uLit*.12,step(rm.y,-.02));}
    else if(s<13.5)col+=env*(.02+pow(1.-nv,4.)*.16)+haze*uSunCol*.02*sh;
    else if(s<14.5)col+=env*(.06+fr*.85)+spec*uSunCol*3.*sh;
    else if(s<16.5)col=col*(.85+.3*vn(vO.yz*60.))+env*.012;
    else if(s<17.5)col=col*.75+env*(.22+fr*.5)+haze*uSunCol*.22*sh;
    else if(s<18.5)col+=env*(.1+fr*.5)+haze*uSunCol*.09*sh;
    else if(s<19.5)col+=env*.22*(.7+.3*sin(length(vO.yz)*900.)*near);
    else col=a;
    col=fogged(col,vP);float alpha=1.;${END}}`;
// one car on its own, placed like any other mesh
export const carMat = c => mat(`attribute float slot;uniform vec3 uPaint;${CAR_V}void main(){mat3 m=mat3(modelMatrix);vP=(modelMatrix*vec4(position,1.)).xyz;vN=m*normal;carSlot(slot,uPaint,position,normalize(m[2].xz),0.,0.,h11(uPaint.r*91.));gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vP-cameraPosition),1.);}`, CAR_F(END), { uniforms: { uPaint: { value: new THREE.Color(c) }, uText: { value: letters() } } });
