// Shared light, sky, fog and shadow code. Every material in the game uses this one model,
// so the city, the hero and the water always agree about the time of day.
import * as THREE from 'three';
import { toHalf } from './shadow.js';

export const U = {
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(.5, .4, .6).normalize() }, uSunCol: { value: new THREE.Color() },
  uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uBounce: { value: new THREE.Color() },
  uShadowB: { value: null }, uShK: { value: 0 }, uGlow: { value: new THREE.Color() }, uNight: { value: 0 }, uLit: { value: 0 }, uFog: { value: .0003 }, uCloud: { value: .4 }, uStars: { value: 0 }, uRain: { value: 0 }, uSea: { value: -4 }, uMist: { value: .0008 }, uClA: { value: null }, uClB: { value: null }, uWx: { value: null }, uClK: { value: 0 }, uClT: { value: new THREE.Vector2() },
  uPL: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -999, 0, 0)) }, uPC: { value: [0, 1, 2, 3].map(() => new THREE.Color(1, .62, .3)) }, uExp: { value: 1 },
  uDet: { value: null }, uNz: { value: null }, uPLn: { value: 4 }, uShadow: { value: null }, uCells: { value: null }, uMoon: { value: null }, uSwell: { value: null }, uCam: { value: new THREE.Vector3() }, uAir: { value: new THREE.Vector4(1, 0, .3, 0) },
};

// The surface tiles (detail.js): a flat grey stands in until the worker has them ready
const tiles = d => { const t = new THREE.DataArrayTexture(d.data, d.size, d.size, d.layers); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
{ let s = 77; const N = 256, t = new THREE.DataTexture(new Uint8Array(N * N).map(() => (s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6D2B79F5 | 0, (s ^ s >>> 14) >>> 24)), N, N, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; U.uNz.value = t; }
U.uDet.value = tiles({ data: new Uint8Array(24).map((_, i) => i >= 20 ? [255, 255, 128, 128][i & 3] : (i & 3) === 3 ? 184 : 128), size: 1, layers: 6 });
if (typeof Worker !== 'undefined') try { const w = new Worker(new URL('./detail-worker.js', import.meta.url), { type: 'module' }); w.onmessage = e => { const o = U.uDet.value; U.uDet.value = tiles(e.data); o.dispose(); w.terminate(); }; w.onerror = () => w.terminate(); } catch { /* the plain tiles stay */ }

export const COMMON = /* glsl */`
uniform sampler2DArray uDet;uniform sampler2D uNz;uniform float uPLn;uniform vec4 uPL[4];uniform vec3 uPC[4];uniform float uExp;uniform float uTime,uLit,uFog,uCloud,uStars,uRain,uSea,uMist; uniform vec3 uSun,uSunCol,uTop,uHor,uAmb,uBounce,uCam; uniform sampler2D uMoon,uSwell,uShadow,uShadowB,uCells,uWx,uClA,uClB;uniform float uClK;uniform vec2 uClT;uniform float uShK,uNight;uniform vec3 uGlow;
uniform vec4 uAir;   // which way it blows, how hard, and how far it has blown
vec4 det(vec2 u,float l){return texture(uDet,vec3(u,l));}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// smooth noise: one look at a tile of random dots, where it used to be worked out four times over
float vn(vec2 p){vec2 i=floor(p),f=p-i;return texture2D(uNz,(i+f*f*(3.-2.*f)+.5)*.00390625).r;}
// gusts: patches of harder wind that travel down the streets
float gust(vec2 p){return uAir.z*(.35+1.1*smoothstep(.35,.75,vn(p*.045-uAir.xy*uAir.w*.045))+.25*vn(p*.21-uAir.xy*uAir.w*.21));}
mediump vec3 skyBase(vec3 d){float y=clamp(d.y,0.,1.);float s=max(dot(d,uSun),0.);
  mediump vec3 c=mix(uHor,uTop,1.-pow(1.-y,2.6));
  float az=max(dot(normalize(d.xz+1e-5),normalize(uSun.xz+1e-5)),0.);c+=uGlow*exp(-y*5.5)*(.18+.82*az*az*az);        // the band of colour round a low sun
  c+=vec3(.16,.1,.055)*uNight*exp(-y*7.)*.55;                                                                       // city light on the haze
  return c+uSunCol*(.10*pow(s,5.)+.22*pow(s,40.))*(1.-.7*uRain);}
// How much cloud the weather map puts over a spot. The clouds themselves and the shadows they drag across the city both read it, so they agree.
#define WXS 15000.
float cover(float w){float t=mix(.75,.1,uCloud);return smoothstep(t,t+.3,w);}
float overcast(vec3 p){vec2 q=p.xz+uSun.xz/max(uSun.y,.2)*1700.;return cover(texture2D(uWx,(q-vec2(uTime*9.,uTime*4.))/WXS).r);}
// where to look in a dome painted some seconds ago, so that it goes on drifting between one painting and the next
vec2 domeAt(vec3 d,float age){d=normalize(d-vec3(9.,0.,4.)*min(age,60.)*max(d.y,.03)/2100.);return d.xz/(1.+d.y)/1.03*.5+.5;}
// the painted sky dome, laid over whatever is behind it: x sunlight that got through, y skylight, z how far, w how solid
vec3 clouds(vec3 c,vec3 d){if(d.y<.004)return c;vec4 k=vec4(0.);
  #ifdef LITE
  if(uClK<1.)k+=texture2D(uClA,domeAt(d,uTime-uClT.x))*(1.-uClK);if(uClK>0.)k+=texture2D(uClB,domeAt(d,uTime-uClT.y))*uClK;
  #else
  const vec2 o=vec2(.00042,.00021);if(uClK<1.){vec2 u=domeAt(d,uTime-uClT.x);k+=(texture2D(uClA,u+o)+texture2D(uClA,u-o)+texture2D(uClA,u+o.yx*vec2(1.,-1.))+texture2D(uClA,u-o.yx*vec2(1.,-1.)))*.25*(1.-uClK);}if(uClK>0.){vec2 u=domeAt(d,uTime-uClT.y);k+=(texture2D(uClB,u+o)+texture2D(uClB,u-o)+texture2D(uClB,u+o.yx*vec2(1.,-1.))+texture2D(uClB,u-o.yx*vec2(1.,-1.)))*.25*uClK;}
  #endif
  float hz=smoothstep(.0,.1,d.y),s=dot(d,uSun),fw=.62+1.9*pow(max(s,0.),10.)+.55*pow(max(s,0.),3.)+.25*max(-s,0.);
  vec2 w=d.xz/(d.y+.1);vec4 ci=texture2D(uWx,(w*vec2(.055,.16)+uTime*vec2(.00012,.00003)));float th=smoothstep(.46,.9,ci.b*(.75+.5*texture2D(uWx,w*vec2(.021,.034)+.3).g))*.38*smoothstep(.06,.3,d.y)*(1.-uRain);
  c=mix(c,uHor*.45+uAmb*.35+uSunCol*(.13+.35*pow(max(s,0.),6.))+uGlow*.5,th*(1.-uNight*.75));     // the high, thin ones
  vec3 lit=uSunCol*k.x*fw*(.6-.2*uRain)+(uAmb*.8+uTop*.3+uHor*.16)*k.y+uGlow*(k.x*.9+k.y*.25)*(.35+pow(max(s,0.),3.))+vec3(1.,.55,.28)*uLit*.028*k.w;
  vec3 far=skyBase(vec3(d.x,max(d.y,.02),d.z));lit=mix(lit,far*k.w,(1.-exp(-k.z*2.4))*.8);return mix(c,c*(1.-k.w)+lit,hz);}
float sunLit(vec3 p,vec3 n){vec2 uv=(p.xz+n.xz*3.5-vec2(-1300.,-4200.))/vec2(5600.,8400.);
  float s=mix(texture2D(uShadow,uv).r,texture2D(uShadowB,uv).r,uShK);return smoothstep(-3.,1.,p.y+n.y*1.-s)*(1.-.62*overcast(p)*(1.-uRain*.6));}
// Two kinds of air. A thin haze everywhere, the colour of the sky behind it; and mist that lies low, thickest at the pavement and gone by the
// upper floors, added up exactly along the line of sight. Streets fade into it, towers stand out of it, and it takes the light of the sun or the lamps.
const float MH=42.;
mediump vec3 mistCol(vec3 v,float y){float s=max(dot(v,uSun),0.),s2=s*s;return uHor*.78+uAmb*.3+uGlow*(.08+.42*s2)+uSunCol*(.03+.3*s2*s2*s2)*(1.-uNight*.6)+vec3(1.,.54,.25)*uLit*.13*exp(-max(y,0.)*.018);}
mediump vec3 fogged(mediump vec3 c,vec3 p){vec3 v=p-cameraPosition;float d=length(v);v/=d;
  float h=exp(-max(p.y,0.)*.0022);float f=1.-exp(-pow(d*uFog,1.25)*(.45+.55*h));
  mediump vec3 a=skyBase(normalize(vec3(v.x,max(v.y,.02)*.6+.02,v.z)));c=mix(c,a,f);
  float y0=max(cameraPosition.y,0.)/MH,y1=max(p.y,0.)/MH,k=y1-y0,e0=exp(-y0),m=abs(k)<.02?e0:(e0-exp(-y1))/k;
  return mix(c,mistCol(v,p.y),1.-exp(-m*uMist*max(d-40.,0.)*smoothstep(0.,420.,d+140.)));}
// the same mist, seen against the sky
vec3 mistSky(vec3 c,vec3 d){float m=exp(-max(cameraPosition.y,0.)/MH)*MH*uMist/max(d.y,.012)+uMist*18./max(d.y+.03,.03);return mix(c,mistCol(d,0.),(1.-exp(-m))*smoothstep(.5,.0,d.y));}
vec4 cellAt(vec2 p){return texture2D(uCells,(floor(p/vec2(180.,90.))-vec2(-8.,-46.)+.5)/vec2(34.,93.));}
// Street lamps stand on a fixed grid, so any surface can work out its nearest ones: two across the street, two across the avenue.
vec3 lampS(vec3 p){float X=floor(p.x/180.)*180.;return vec3(X+27.+clamp(floor((p.x-X-27.)/42.+.5),0.,3.)*42.,6.,floor(p.z/90.+.5)*90.);}
vec3 lampA(vec3 p){float Z=floor(p.z/90.)*90.;return vec3(floor(p.x/180.+.5)*180.,6.,Z+(p.z-Z<45.?27.:63.));}
float lampOn(vec3 p,vec3 n,vec3 L){vec3 d=L-p;float r=dot(d,d);d*=inversesqrt(r);return max(dot(n,d)*.9+.1,0.)*smoothstep(.03,.5,d.y)*34./(22.+r);}
mediump vec3 lamplight(vec3 p,vec3 n){mediump vec3 c=vec3(0.);if(uLit>.02){
    float cq=p.y<14.?cellAt(p.xz).r*255.:0.;if(cq<1.5&&cq>.5){vec3 s=lampS(p),a=lampA(p);float l=lampOn(p,n,s+vec3(0.,0.,7.9))+lampOn(p,n,s-vec3(0.,0.,7.9))+lampOn(p,n,a+vec3(13.9,0.,0.))+lampOn(p,n,a-vec3(13.9,0.,0.));c+=vec3(1.,.63,.32)*l*4.4*uLit;}
    c+=vec3(1.,.6,.33)*.15*uLit*exp(-max(p.y,0.)*.04);}                                   // what the whole lit city throws back
  if(uPLn>.5)for(int i=0;i<4;i++){vec3 d=uPL[i].xyz-p;float r=dot(d,d);if(r<200.)c+=uPC[i]*uPL[i].w*max(dot(n,d*inversesqrt(r))*.8+.2,0.)*(1.-r/200.)/(.35+r)*1.6;}
  return c;}
// what falls on a surface facing n: E everything but the sun, S the sun where nothing is in its way
void lightO(vec3 n,vec3 p,float open,out mediump vec3 E,out mediump vec3 S){
  mediump float up=n.y*.5+.5;mediump vec3 amb=mix(uBounce,uAmb,up)*open;vec2 sd=normalize(uSun.xz+1e-4);
  amb+=(uHor*.16+uGlow*.3)*(.35+.65*max(dot(n.xz,sd),0.))*(1.-abs(n.y)*.7)*open;             // the bright side of the sky
  amb+=uSunCol*vec3(1.,.9,.76)*(.012+.075*max(uSun.y,0.))*(1.-n.y)*exp(-max(p.y,0.)*.022);   // sunlight thrown back up off the street, warmest low down
  E=amb+lamplight(p,n);S=uSunCol*max(dot(n,uSun),0.);}
void lightOn(vec3 n,vec3 p,out mediump vec3 E,out mediump vec3 S){lightO(n,p,mix(.5,1.,smoothstep(0.,42.,p.y)),E,S);}
mediump vec3 shadeO(mediump vec3 alb,vec3 n,vec3 p,mediump float sh,float open){mediump vec3 E,S;lightO(n,p,open,E,S);return alb*(E+S*sh);}
mediump vec3 shade(mediump vec3 alb,vec3 n,vec3 p,mediump float sh){
  return shadeO(alb,n,p,sh,mix(.5,1.,smoothstep(0.,42.,p.y)));}
mediump vec3 tone(mediump vec3 c){c=min(c*uExp,60.);c=max(c-.0035,0.);mediump float l=dot(c,vec3(.25,.62,.13));c=max(mix(vec3(l),c,.95),0.);c*=mix(vec3(.95,.995,1.07),vec3(1.025,1.,.965),smoothstep(.0,.45,l));c=mix(c,c*l/(l+.1)*1.12,.32);c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return clamp(c,0.,1.);}
float cellId(vec2 p){return floor(cellAt(p).r*255.+.5);}
`;
// tone() works in linear light; three's helper then encodes for whatever target is bound (canvas or headset)
export const END = `gl_FragColor=linearToOutputTexel(vec4(tone(col),alpha));`;

// A headset or a phone gets the light version of every material: the same look, with what you could not see from there left out
let light = false; const made = new Set(); export function lighten(on) { if (on === light) return; light = on; for (const m of made) { if (on) m.defines.LITE = 1; else delete m.defines.LITE; m.needsUpdate = true; } }
export function mat(vs, fs, o = {}) {
  const { uniforms = {}, ...rest } = o;
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, ...uniforms }, vertexShader: COMMON + vs, fragmentShader: COMMON + fs, ...rest }); if (light) m.defines.LITE = 1; made.add(m); m.addEventListener('dispose', () => made.delete(m)); return m;
}

// ---- time of day. Colours are keyed by hour and blended; the sun and moon follow real arcs.
//  hour  sun or moon light      zenith             horizon            sky light          bounce             glow              lamps haze    cloud stars
const KEYS = [
  [0,     .13, .18, .3,          .006, .011, .03,   .03, .036, .066,  .042, .056, .098,  .03, .028, .032,    0, 0, 0,          1,    .00026, .42, 1],
  [4.7,   .13, .18, .3,          .007, .012, .034,  .036, .04, .07,   .044, .058, .1,    .03, .028, .032,    .02, .01, .02,    1,    .00026, .42, .9],
  [5.6,   .02, .02, .03,         .03, .045, .13,    .19, .12, .19,    .09, .09, .17,     .05, .045, .055,    .42, .13, .1,     .85,  .0003,  .45, .35],
  [6.3,   .9, .34, .13,          .07, .12, .27,     .6, .33, .27,     .17, .17, .26,     .1, .08, .08,       .7, .24, .08,     .45,  .00032, .5,  .05],
  [7.4,   3., 1.6, .8,           .1, .23, .46,      .8, .56, .4,      .29, .34, .45,     .21, .17, .14,      .3, .12, .04,     .08,  .0003,  .5,  0],
  [9.5,   3.35, 2.6, 1.85,       .055, .2, .54,     .47, .62, .75,    .29, .41, .6,      .25, .23, .2,      0, 0, 0,          0,    .00022, .45, 0],
  [12.5,  3.15, 2.75, 2.2,       .04, .17, .56,     .4, .6, .79,      .27, .4, .62,      .26, .245, .22,      0, 0, 0,          0,    .0002,  .42, 0],
  [16,    3.45, 2.4, 1.45,       .05, .18, .5,      .54, .6, .62,     .28, .37, .53,     .26, .225, .19,       .06, .025, 0,     0,    .00022, .46, 0],
  [18,    3.5, 1.6, .6,          .075, .15, .33,    .85, .47, .24,    .22, .24, .34,     .17, .115, .085,    .5, .17, .03,     .2,   .00028, .52, 0],
  [18.8,  1.5, .52, .19,         .055, .08, .2,     .56, .27, .2,     .13, .13, .215,    .09, .06, .06,      .85, .22, .06,    .6,   .0003,  .55, .05],
  [19.3,  .05, .02, .03,         .03, .034, .105,   .24, .125, .19,   .088, .086, .16,    .055, .047, .056,   .5, .14, .11,     .92,  .0003,  .54, .2],
  [20.2,  .03, .035, .06,        .01, .014, .05,    .075, .052, .11,   .048, .055, .108,   .034, .028, .038,   .14, .03, .07,    1,    .00028, .46, .65],
  [21.6,  .13, .18, .3,          .006, .011, .03,   .03, .036, .066,  .042, .056, .098,  .03, .028, .032,    0, 0, 0,          1,    .00026, .42, 1],
  [24,    .13, .18, .3,          .006, .011, .03,   .03, .036, .066,  .042, .056, .098,  .03, .028, .032,    0, 0, 0,          1,    .00026, .42, 1]];
const NAMED = { dawn: 6.75, day: 12.3, gold: 18.1, night: 22.2, storm: 15 }, RISE = 5.85, SET = 19.45;
export class Daylight {
  constructor(city) {
    this.city = city; const r = city.raster(), tex = () => { const t = new THREE.DataTexture(new Uint16Array(r.w * r.h), r.w, r.h, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; return t; };
    this.tex = [tex(), tex()]; U.uShadow.value = this.tex[0]; U.uShadowB.value = this.tex[1]; this.side = 0; this.last = new THREE.Vector3(9, 9, 9); this.minutes = 24; this.wet = this.wetTo = 0;
    const cd = new Uint8Array(city.cells.length * 4); city.cells.forEach((v, i) => { cd[i * 4] = v; cd[i * 4 + 3] = 255; }); U.uCells.value = new THREE.DataTexture(cd, 34, 93); U.uCells.value.needsUpdate = true;
    try { this.worker = new Worker(new URL('./shadow-worker.js', import.meta.url), { type: 'module' }); this.worker.postMessage({ raster: { H: r.H, w: r.w, h: r.h, c: r.c } }); this.worker.onmessage = e => { this.busy = false; if (!this.void) this.#show(e.data); this.void = false; }; this.worker.onerror = () => { this.worker = null; this.busy = false; }; } catch { this.worker = null; }
    this.set('gold');
  }
  get name() { return this.wetTo > .5 ? 'storm' : Object.keys(NAMED).slice(0, 4).reduce((a, b) => Math.abs(NAMED[b] - this.hour) < Math.abs(NAMED[a] - this.hour) ? b : a); }
  get clock() { const m = Math.floor(this.hour * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60 / 5) * 5).padStart(2, '0')}`; }
  set(name) { this.hour = NAMED[name]; this.wetTo = name === 'storm' ? 1 : 0; this.wet = this.wetTo; this.#paint(); this.void = this.busy; const t = toHalf(this.city.shadow(...this.dir.toArray())); for (const q of this.tex) { q.image.data.set(t); q.clearUpdateRanges(); q.needsUpdate = true; } this.strip = null; this.last.copy(this.dir); }
  // the new shadows go up to the GPU a strip at a time, then fade in: all at once was a visible hitch
  #show(half) { this.strip = { half, y: 0 }; }
  #feed() { const s = this.strip, t = this.tex[this.side ^ 1], { width: w, height: h } = t.image, n = Math.min(40, h - s.y), a = s.y * w, b = (s.y + n) * w; t.image.data.set(s.half.subarray(a, b), a); t.clearUpdateRanges(); for (let y = s.y; y < s.y + n; y++) t.addUpdateRange(y * w * 4, w * 4);   /* three counts texels in fours, a row at a time */ t.needsUpdate = true; if ((s.y += n) >= h) { this.strip = null; this.side ^= 1; } }
  #paint() {
    const h = this.hour % 24; let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++; const a = KEYS[i], b = KEYS[i + 1], f = Math.max(0, Math.min(1, (h - a[0]) / (b[0] - a[0]))), k = f * f * (3 - 2 * f), v = a.map((x, n) => x + (b[n] - x) * k), w = this.wet, tmp = this.tmp ||= new THREE.Color(), C = (u, n, wet) => u.value.setRGB(v[n], v[n + 1], v[n + 2]).lerp(tmp.setRGB(...wet).multiplyScalar(.15 + .85 * (1 - v[22])), w);
    C(U.uSunCol, 1, [.35, .42, .46]); C(U.uTop, 4, [.09, .13, .15]); C(U.uHor, 7, [.25, .32, .33]); C(U.uAmb, 10, [.3, .37, .4]); C(U.uBounce, 13, [.13, .14, .14]); U.uGlow.value.setRGB(v[16], v[17], v[18]).multiplyScalar(1 - w);
    U.uLit.value = v[19] + (.75 - v[19]) * w * (v[19] < .75 ? 1 : 0); U.uFog.value = v[20] + .0005 * w; U.uCloud.value = v[21] + (.95 - v[21]) * w; U.uStars.value = v[22] * (1 - w); U.uNight.value = v[22]; U.uRain.value = w; U.uExp.value = 1.0 + .8 * Math.min(1, v[19]) + .26 * (1 - Math.min(1, v[19])) * (1 - Math.min(1, Math.max(0, Math.min(h - RISE, SET - h)) / 3));   // eyes open up a little when the sun is low
    { const M = [[0, 12], [4, 14], [6.5, 17], [8.5, 14], [11, 11], [15, 11], [18, 14], [20, 14], [24, 12]]; let j = 0; while (M[j + 1][0] <= h) j++; const f = (h - M[j][0]) / (M[j + 1][0] - M[j][0]); U.uMist.value = (M[j][1] + (M[j + 1][1] - M[j][1]) * f + 16 * w) * 1e-4; }   // thickest at dawn, thinnest at noon
    const up = h > RISE && h < SET, t = up ? (h - RISE) / (SET - RISE) : ((h - SET + 24) % 24) / (24 - SET + RISE), q = t * Math.PI, d = U.uSun.value; d.set(Math.cos(q), Math.max(.075, Math.sin(q) * (up ? .92 : .8)), up ? .42 : -.5).normalize(); this.dir = d;
  }
  update(dt) {
    if (this.minutes > 0) this.hour = (this.hour + dt * 24 / (this.minutes * 60)) % 24; this.wet += Math.sign(this.wetTo - this.wet) * Math.min(Math.abs(this.wetTo - this.wet), dt * .25); this.#paint();
    const k = U.uShK; k.value += Math.sign(this.side - k.value) * Math.min(Math.abs(this.side - k.value), dt / 1.6);
    if (this.strip) this.#feed(); else if (!this.busy && Math.abs(this.side - k.value) < .01 && this.dir.angleTo(this.last) > (this.worker ? .02 : .12)) { this.last.copy(this.dir); if (this.worker) { this.busy = true; this.worker.postMessage({ sun: this.dir.toArray() }); } else this.#show(toHalf(this.city.shadow(...this.dir.toArray()))); }
  }
}

// ---- small merged models: each part carries a palette slot, so a whole joint is one draw call
// corners that are the same in every way are stored once, so the GPU works each one out once instead of once per triangle
export function weld(g) {
  if (g.index) return g; const A = Object.values(g.attributes), n = A[0].count, W = A.map(a => a.itemSize), Q = A.map(a => (a === g.attributes.position ? 1e4 : 200)), size = 2 ** Math.ceil(Math.log2(n * 2 + 2)), T = new Int32Array(size).fill(-1), first = new Uint32Array(n), I = new Uint32Array(n), q = A.map((a, k) => { const o = new Int32Array(n * W[k]); for (let i = 0; i < o.length; i++) o[i] = Math.round(a.array[i] * Q[k]); return o; }); let m = 0;
  for (let i = 0; i < n; i++) {
    let h = 17; for (let k = 0; k < q.length; k++) for (let j = 0; j < W[k]; j++) h = Math.imul(h ^ q[k][i * W[k] + j], 0x01000193) ^ (h >>> 13); let s = (h >>> 0) & (size - 1);
    for (;; s = (s + 1) & (size - 1)) { const v = T[s]; if (v < 0) { T[s] = m; first[m] = i; I[i] = m++; break; } const f = first[v]; let same = true; for (let k = 0; same && k < q.length; k++) for (let j = 0; j < W[k]; j++) if (q[k][i * W[k] + j] !== q[k][f * W[k] + j]) { same = false; break; } if (same) { I[i] = v; break; } }
  }
  const o = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(g.attributes)) { const w = a.itemSize, B = new a.array.constructor(m * w); for (let i = 0; i < m; i++) for (let j = 0; j < w; j++) B[i * w + j] = a.array[first[i] * w + j]; o.setAttribute(name, new THREE.BufferAttribute(B, w, a.normalized)); }
  o.setIndex(new THREE.BufferAttribute(m < 65535 ? new Uint16Array(I) : I, 1)); o.userData = g.userData; o.boundingSphere = g.boundingSphere; return o;
}
// the same shape seen from far off: everything inside one little cell becomes one corner, hard edges stay hard
export function coarse(g, cell) {
  const s = g.index ? g.toNonIndexed() : g, P = s.attributes.position.array, S = s.attributes.slot.array, n = S.length, C = new Map(), id = new Int32Array(n), c = Array.isArray(cell) ? cell : [cell, cell, cell], O = [[], [], []];
  for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], k = Math.round(x / c[0]) + ',' + Math.round(y / c[1]) + ',' + Math.round(z / c[2]); let q = C.get(k); if (!q) C.set(k, q = { x: 0, y: 0, z: 0, n: 0, i: C.size }); q.x += x; q.y += y; q.z += z; q.n++; id[i] = q.i; }
  const V = [...C.values()], seen = new Set(), N = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3(), T = []; for (const q of V) { q.x /= q.n; q.y /= q.n; q.z /= q.n; }
  for (let i = 0; i < n; i += 3) { const [u, v, w] = [id[i], id[i + 1], id[i + 2]]; if (u === v || v === w || u === w) continue; const key = [u, v, w].sort((p, q) => p - q).join(); if (seen.has(key)) continue; seen.add(key); const A = V[u], B = V[v], D = V[w]; a.set(B.x - A.x, B.y - A.y, B.z - A.z); b.set(D.x - A.x, D.y - A.y, D.z - A.z); t.crossVectors(a, b); const L = t.length(); if (L < 1e-9) continue;
    const m = [Math.abs(t.x), Math.abs(t.y), Math.abs(t.z)], ax = m.indexOf(Math.max(...m)), f = ax * 2 + +([t.x, t.y, t.z][ax] > 0); T.push([u, v, w, S[i], f]); for (const e of [u, v, w]) { const k = e * 6 + f; let q = N.get(k); if (!q) N.set(k, q = [0, 0, 0]); q[0] += t.x; q[1] += t.y; q[2] += t.z; } }
  for (const [u, v, w, k, f] of T) for (const e of [u, v, w]) { const q = N.get(e * 6 + f), l = Math.hypot(...q) || 1; O[0].push(V[e].x, V[e].y, V[e].z); O[1].push(q[0] / l, q[1] / l, q[2] / l); O[2].push(k); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(O[0], 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(O[1], 3)); o.setAttribute('slot', new THREE.Float32BufferAttribute(O[2], 1)); return weld(o);
}
export const merge = parts => weld(mergeRaw(parts));
export function mergeRaw(parts) {
  const P = [], N = [], K = [];
  for (const { g, m, s = 0 } of parts) {
    const q = g.index ? g.toNonIndexed() : g.clone(); if (m) q.applyMatrix4(m);
    P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array);
    for (let i = 0; i < q.attributes.position.count; i++) K.push(s);
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('slot', new THREE.Float32BufferAttribute(K, 1));
  return o;
}
export const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

export function litMaterial(colors, glow = [], extra = {}) {
  const pal = [], gl = []; for (let i = 0; i < 8; i++) { pal.push(new THREE.Color(colors[i] ?? 0x888888)); gl.push(glow[i] || 0); }
  return mat(`attribute float slot; varying vec3 vN,vP,vL; varying float vS;
    void main(){vS=slot;vL=position;vec4 p=vec4(position,1.);vec3 n=normal;
    #ifdef USE_INSTANCING
      p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
    #endif
    p=modelMatrix*p;vP=p.xyz;vN=mat3(modelMatrix)*n;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p.xyz-cameraPosition),1.);}`,
  `uniform vec3 pal[8];uniform float glow[8];uniform float uGrime,uFlash,uIn,uFabric;varying vec3 vN,vP,vL;varying float vS;
    void main(){int k=int(vS+.5);vec3 a=pal[0];float g=glow[0];
      for(int i=1;i<8;i++)if(i==k){a=pal[i];g=glow[i];}
      float gr=smoothstep(.62-uGrime*.5,.9-uGrime*.45,vn(vL.xy*9.)*.6+vn(vL.yz*17.+3.)*.4)*uGrime;
      a=mix(a,vec3(.09,.07,.045),gr*.85);
      vec3 n=normalize(vN),v=normalize(cameraPosition-vP);if(!gl_FrontFacing)n=-n;
      // polyester: diagonal twill, soft creases, and the slightly slick sheen of synthetic cloth
      float cloth=uFabric*((k==0||k==1||k==3||k==6)?1.:0.);
      if(cloth>.5){vec3 q=vL*vec3(1.,.8,1.);float c1=vn(q.xy*13.+q.z*9.),c2=vn(q.zy*17.+4.);n=normalize(n+vec3(c1-.5,(c2-.5)*.5,c1-c2)*.42);
        float tw=(vL.x+vL.z+vL.y)*900.;float ta=fwidth(tw);a*=1.+.035*sin(tw)*(1.-smoothstep(.25,.9,ta));
        }
      float sh=sunLit(vP,vec3(0.,1.,0.));
      vec3 col=shadeO(a,n,vP,sh,.95);col+=a*uIn*vec3(1.,.82,.6)*.55;
      float r=pow(1.-clamp(dot(n,v),0.,1.),5.);col+=r*skyBase(reflect(-v,n))*.16*(1.-gr);
      col+=pow(max(dot(reflect(-v,n),uSun),0.),24.)*uSunCol*.1*sh*(1.-gr);if(uFabric>.5&&cloth<.5){vec3 rr=reflect(-v,n);float hard=k==4?1.:k==5?.55:.12;col+=hard*(.05+.95*pow(1.-clamp(dot(n,v),0.,1.),5.))*mix(vec3(.06)+uBounce*.4,skyBase(vec3(rr.x,abs(rr.y),rr.z)),smoothstep(-.1,.3,rr.y))*1.5;col+=hard*pow(max(dot(rr,uSun),0.),90.)*uSunCol*2.*sh;}
      if(cloth>.5){float nv=max(dot(n,v),0.);vec3 hv=normalize(v+uSun);float sp=pow(max(dot(n,hv),0.),18.);
        col+=(a*.55+.1)*sp*uSunCol*.24*sh*(1.-gr);col+=(a*.5+.03)*pow(1.-nv,3.5)*(uAmb+.12*uIn)*.4*(1.-gr);}
      col=mix(col,a*g,min(g,1.));col=mix(col,vec3(2.4,1.7,1.),uFlash);
      col=fogged(col,vP);float alpha=1.;${END}}`,
  { uniforms: { pal: { value: pal }, glow: { value: gl }, uGrime: { value: 0 }, uFlash: { value: 0 }, uIn: { value: 0 }, uFabric: { value: 0 } }, ...extra });
}
