// Shared light, sky, fog and shadow code. Every material in the game uses this one model,
// so the city, the hero and the water always agree about the time of day.
import * as THREE from 'three';

export const U = {
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(.5, .4, .6).normalize() }, uSunCol: { value: new THREE.Color() },
  uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uBounce: { value: new THREE.Color() },
  uLit: { value: 0 }, uFog: { value: .0003 }, uCloud: { value: .4 }, uStars: { value: 0 }, uRain: { value: 0 }, uSea: { value: -4 },
  uShadow: { value: null }, uCells: { value: null }, uCam: { value: new THREE.Vector3() },
};

export const COMMON = /* glsl */`
uniform float uTime,uLit,uFog,uCloud,uStars,uRain,uSea; uniform vec3 uSun,uSunCol,uTop,uHor,uAmb,uBounce,uCam; uniform sampler2D uShadow,uCells;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 skyBase(vec3 d){float y=max(d.y,0.);float s=max(dot(d,uSun),0.);
  vec3 c=mix(uHor,uTop,1.-pow(1.-y,2.6));
  return c+uSunCol*(.10*pow(s,5.)+.22*pow(s,40.))*(1.-.7*uRain);}
float sunLit(vec3 p,vec3 n){vec2 uv=(p.xz+n.xz*3.5-vec2(-1300.,-4200.))/vec2(5600.,8400.);
  float s=texture2D(uShadow,uv).r;return smoothstep(-3.,1.,p.y+n.y*1.-s);}
vec3 fogged(vec3 c,vec3 p){vec3 v=p-cameraPosition;float d=length(v);v/=d;
  float h=exp(-max(p.y,0.)*.0022);float f=1.-exp(-pow(d*uFog,1.25)*(.45+.55*h));
  vec3 a=skyBase(normalize(vec3(v.x,max(v.y,.02)*.6+.02,v.z)));return mix(c,a,f);}
vec3 shade(vec3 alb,vec3 n,vec3 p,float sh){
  float ao=mix(.62,1.,smoothstep(0.,46.,p.y));
  vec3 amb=mix(uBounce,uAmb,n.y*.5+.5)*ao;
  float d=max(dot(n,uSun),0.);
  vec3 lamp=vec3(1.,.62,.3)*uLit*.34*exp(-max(p.y,0.)*.13);
  return alb*(amb+uSunCol*d*sh+lamp);}
vec3 tone(vec3 c){c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return clamp(c,0.,1.);}
vec4 cellAt(vec2 p){return texture2D(uCells,(floor(p/vec2(180.,90.))-vec2(-8.,-46.)+.5)/vec2(34.,93.));}
float cellId(vec2 p){return floor(cellAt(p).r*255.+.5);}
`;
// tone() works in linear light; three's helper then encodes for whatever target is bound (canvas or headset)
export const END = `gl_FragColor=linearToOutputTexel(vec4(tone(col),alpha));`;

export function mat(vs, fs, o = {}) {
  const { uniforms = {}, ...rest } = o;
  return new THREE.ShaderMaterial({ uniforms: { ...U, ...uniforms }, vertexShader: COMMON + vs, fragmentShader: COMMON + fs, ...rest });
}

// ---- time of day
const C = (r, g, b) => new THREE.Color(r, g, b);
export const TIMES = {
  dawn:  { sun: [.86, .23, -.42], sunCol: C(2.5, 1.45, .8), top: C(.16, .32, .52), hor: C(.95, .66, .47), amb: C(.42, .5, .62), bounce: C(.3, .24, .2), lit: .35, fog: .00034, cloud: .5, stars: 0, rain: 0 },
  day:   { sun: [.45, .72, .5], sunCol: C(2.5, 2.25, 1.9), top: C(.09, .27, .58), hor: C(.55, .72, .82), amb: C(.44, .56, .7), bounce: C(.24, .23, .21), lit: .04, fog: .00026, cloud: .42, stars: 0, rain: 0 },
  gold:  { sun: [-.8, .27, .46], sunCol: C(2.9, 1.55, .72), top: C(.13, .25, .44), hor: C(1.0, .6, .33), amb: C(.4, .44, .56), bounce: C(.32, .22, .16), lit: .45, fog: .00032, cloud: .52, stars: 0, rain: 0 },
  night: { sun: [-.35, .6, -.6], sunCol: C(.2, .28, .42), top: C(.008, .016, .04), hor: C(.075, .085, .12), amb: C(.07, .09, .14), bounce: C(.06, .05, .045), lit: 1, fog: .0003, cloud: .4, stars: 1, rain: 0 },
  storm: { sun: [.4, .55, .5], sunCol: C(.35, .42, .46), top: C(.09, .13, .15), hor: C(.25, .32, .33), amb: C(.3, .37, .4), bounce: C(.13, .14, .14), lit: .75, fog: .0008, cloud: .95, stars: 0, rain: 1 },
};
export class Daylight {
  constructor(city) {
    this.city = city; const r = city.raster();
    this.buf = new Uint16Array(r.w * r.h);
    this.tex = new THREE.DataTexture(this.buf, r.w, r.h, THREE.RedFormat, THREE.HalfFloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; U.uShadow.value = this.tex;
    const cd = new Uint8Array(city.cells.length * 4); city.cells.forEach((v, i) => { cd[i * 4] = v; cd[i * 4 + 3] = 255; });
    U.uCells.value = new THREE.DataTexture(cd, 34, 93); U.uCells.value.needsUpdate = true;
    this.set('gold');
  }
  set(name) {
    if (this.name === name) return; this.name = name;
    const t = TIMES[name]; U.uSun.value.set(...t.sun).normalize();
    U.uSunCol.value.copy(t.sunCol); U.uTop.value.copy(t.top); U.uHor.value.copy(t.hor); U.uAmb.value.copy(t.amb); U.uBounce.value.copy(t.bounce);
    U.uLit.value = t.lit; U.uFog.value = t.fog; U.uCloud.value = t.cloud; U.uStars.value = t.stars; U.uRain.value = t.rain;
    const s = this.city.shadow(U.uSun.value.x, U.uSun.value.y, U.uSun.value.z), b = this.buf, half = THREE.DataUtils.toHalfFloat;
    for (let i = 0; i < s.length; i++) b[i] = s[i] ? half(s[i]) : 0;
    this.tex.needsUpdate = true;
  }
}

// ---- small merged models: each part carries a palette slot, so a whole joint is one draw call
export function merge(parts) {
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
    p=modelMatrix*p;vP=p.xyz;vN=mat3(modelMatrix)*n;gl_Position=projectionMatrix*viewMatrix*p;}`,
  `uniform vec3 pal[8];uniform float glow[8];uniform float uGrime,uFlash,uIn,uFabric;varying vec3 vN,vP,vL;varying float vS;
    void main(){int k=int(vS+.5);vec3 a=pal[0];float g=glow[0];
      for(int i=1;i<8;i++)if(i==k){a=pal[i];g=glow[i];}
      float gr=smoothstep(.62-uGrime*.5,.9-uGrime*.45,vn(vL.xy*9.)*.6+vn(vL.yz*17.+3.)*.4)*uGrime;
      a=mix(a,vec3(.09,.07,.045),gr*.85);
      vec3 n=normalize(vN),v=normalize(cameraPosition-vP);if(!gl_FrontFacing)n=-n;
      // polyester: diagonal twill, soft creases, and the slightly slick sheen of synthetic cloth
      float cloth=uFabric*((k==0||k==1||k==3||k==6)?1.:0.);
      if(cloth>.5){vec3 q=vL*vec3(1.,.8,1.);float c1=vn(q.xy*13.+q.z*9.),c2=vn(q.zy*17.+4.);n=normalize(n+vec3(c1-.5,(c2-.5)*.5,c1-c2)*.34);
        float tw=(vL.x+vL.z+vL.y)*900.;float ta=fwidth(tw);a*=1.+.07*sin(tw)*(1.-smoothstep(.6,1.8,ta));
        }
      float sh=sunLit(vP,vec3(0.,1.,0.));
      vec3 col=shade(a,n,vP+vec3(0,18.,0),sh);col+=a*uIn*vec3(1.,.82,.6)*.55;
      float r=pow(1.-max(dot(n,v),0.),3.);col+=r*skyBase(reflect(-v,n))*.32*(1.-gr);
      col+=pow(max(dot(reflect(-v,n),uSun),0.),24.)*uSunCol*.22*sh*(1.-gr);
      if(cloth>.5){float nv=max(dot(n,v),0.);vec3 hv=normalize(v+uSun);float sp=pow(max(dot(n,hv),0.),18.);
        col+=(a*.55+.12)*sp*uSunCol*.42*sh*(1.-gr);col+=(a*.5+.06)*pow(1.-nv,2.2)*(uAmb+.12*uIn)*.95*(1.-gr);}
      col=mix(col,a*g,min(g,1.));col=mix(col,vec3(2.4,1.7,1.),uFlash);
      col=fogged(col,vP);float alpha=1.;${END}}`,
  { uniforms: { pal: { value: pal }, glow: { value: gl }, uGrime: { value: 0 }, uFlash: { value: 0 }, uIn: { value: 0 }, uFabric: { value: 0 } }, ...extra });
}
