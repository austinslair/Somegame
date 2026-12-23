// Clouds you could fly round, painted on the sky a patch at a time. A few thousand pixels a frame are marched properly through a layer of cloud a
// mile up, counting how much sun gets to each point; the finished dome is then only a picture to look up, and the next one fades in over it as the
// wind moves on. What is stored is light, not colour, so sunset still changes them from one moment to the next.
import * as THREE from 'three';
import { U, mat, COMMON } from './shading.js';
import { volume, weather } from './cloud-noise.js';
const SMALL = /Quest|Android|iPhone|iPad|Mobile/i.test(globalThis.navigator?.userAgent || ''), SIZE = SMALL ? 1536 : 2048, TILE = SMALL ? 64 : 128;
export class Clouds {
  constructor() {
    const o = { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }; this.rt = [0, 1].map(() => new THREE.WebGLRenderTarget(SIZE, SIZE, o));
    U.uClA.value = this.rt[0].texture; U.uClB.value = this.rt[1].texture; this.at = 0; this.tile = -1; this.full = 0; this.sun = new THREE.Vector3(); this.cam = new THREE.Camera(); this.scene = new THREE.Scene(); this.wind = 0;
    try { const w = new Worker(new URL('./cloud-worker.js', import.meta.url), { type: 'module' }); w.onmessage = e => { this.#ready(e.data.w, e.data.v); w.terminate(); }; w.onerror = () => { w.terminate(); this.#ready(weather(), volume()); }; } catch { this.#ready(weather(), volume()); }
  }
  #ready(w, v) {
    const t = new THREE.DataTexture(w, 256, 256); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; U.uWx.value = t;
    const n = new THREE.Data3DTexture(v, 64, 64, 64); n.format = THREE.RGFormat; n.wrapS = n.wrapT = n.wrapR = THREE.RepeatWrapping; n.minFilter = n.magFilter = THREE.LinearFilter; n.unpackAlignment = 1; n.needsUpdate = true;
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...U, uV: { value: n }, uT: { value: 0 }, uS: { value: new THREE.Vector3(0, 1, 0) } }, vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: COMMON + `
precision highp sampler3D;uniform sampler3D uV;uniform float uT;uniform vec3 uS;varying vec2 q;const float R=320000.,LO=1350.,HI=3700.;
float dens(vec3 p,float h,float lod){vec2 wx=texture2D(uWx,(p.xz-vec2(uT*9.,uT*4.))/WXS).rg;float c=cover(wx.r);if(c<.01)return 0.;
  float tall=mix(.3,1.,wx.g*c);float pr=smoothstep(0.,.06,h)*(1.-smoothstep(tall*.45,tall,h));vec3 s=p+vec3(-uT*9.,uT*2.,-uT*4.);
  float b=texture(uV,s/4300.).r;b=b*pr;float d=clamp((b-(1.-c*.82))/(c*.82),0.,1.);if(d<=0.)return 0.;
  if(lod<.5){float e=texture(uV,s/900.).g*.7+texture(uV,s/310.).g*.3;e=mix(1.-e,e,clamp(h*22.,0.,1.));d=clamp((d-(1.-e)*.62)/(1.-(1.-e)*.62),0.,1.);}return smoothstep(0.,.5,d)*mix(.45,1.,h);}
// where in its step each pixel starts: a pattern of sixteen that the smoothing pass adds up again, so no grain is left
float bay(ivec2 g){int x=g.x&3,y=g.y&3,a=(x^y)&1,b=y&1,c=((x^y)>>1)&1,e=(y>>1)&1;return (float(a*8+b*4+c*2+e)+.5)/16.;}
void main(){vec2 p=q*1.03;float r2=dot(p,p);if(r2>1.05){gl_FragColor=vec4(0.);return;}vec3 d=vec3(2.*p.x,1.-r2,2.*p.y)/(1.+r2);d.y=max(d.y,.004);d=normalize(d);
  float b=R*d.y,t0=-b+sqrt(b*b+2.*R*LO+LO*LO),t1=-b+sqrt(b*b+2.*R*HI+HI*HI),L=min(t1-t0,16000.);const int N=128;float fine=min(L/58.,100.+L*.004),big=fine*1.7,t=t0+fine*bay(ivec2(gl_FragCoord.xy)),e1=t0+L,T=1.,S=0.,A=0.,Z=0.,W=0.;bool in1=false;int miss=0;
  for(int i=0;i<N;i++){if(t>e1||T<.012)break;vec3 x=d*t;float y=length(x+vec3(0.,R,0.))-R,h=(y-LO)/(HI-LO);
    if(!in1){if(dens(x,h,1.)>0.){in1=true;miss=0;t-=big;}else t+=big;continue;}      // stride through clear air, step back and go carefully once there is cloud
    float k=dens(x,h,0.);
    if(k>.001){miss=0;float tau=0.,ls=45.;vec3 l=x;for(int j=0;j<6;j++){l+=uS*ls;float lh=(length(l+vec3(0.,R,0.))-R-LO)/(HI-LO);if(lh>1.)break;tau+=dens(l,lh,j<2?0.:1.)*ls;ls*=1.7;}
      float sg=k*.026,e=exp(-sg*fine),sun=(exp(-tau*.024)+.26*exp(-tau*.005))*(1.-.45*exp(-k*10.));float a=T*(1.-e);S+=a*sun;A+=a*(.25+.75*h*h*1.6+.12);Z+=a*t;W+=a;T*=e;}
    else if(++miss>5){in1=false;}
    t+=fine;}
  gl_FragColor=vec4(S,A,W>0.?clamp(Z/W/46000.,0.,1.):0.,T<.012?1.:1.-T);}` });
    const E = TILE + 8; this.raw = new THREE.WebGLRenderTarget(E, E, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false });
    this.sm = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: this.raw.texture }, o: { value: new THREE.Vector2() } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `uniform sampler2D t;uniform vec2 o;void main(){vec2 p=gl_FragCoord.xy-o+4.;vec4 s=vec4(0.);float w=0.;for(int i=0;i<4;i++){vec4 c=texture2D(t,(p+vec2(i&1,i>>1)*2.-.5)/${E}.);s+=vec4(c.rg,c.b*c.a,c.a);w+=c.a;}gl_FragColor=vec4(s.rg*.25,w>0.?s.b/w:0.,s.a*.25);}` });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); this.quad.frustumCulled = false; this.scene.add(this.quad); this.tile = 0; this.fast = 2;
  }
  // everything again, soon: the hour or the weather has jumped
  update(r, dt) {
    if (!this.m) return; if (r.xr.isPresenting && !this.fast && (this.beat = !this.beat)) return; const sun = U.uSun.value, n = (SIZE / TILE) ** 2; if (sun.angleTo(this.sun) > .25 && this.fast < 1) { this.fast = 2; this.tile = 0; }
    if (this.tile === 0) { this.sun.copy(sun); this.m.uniforms.uS.value.copy(sun); this.m.uniforms.uT.value = U.uTime.value; U.uClT.value[this.at ? 'x' : 'y'] = U.uTime.value; this.wx = U.uCloud.value; }
    const cx = r.xr.enabled, ac = r.autoClear, rt = r.getRenderTarget(), t = this.rt[this.at ^ 1]; r.xr.enabled = false; r.autoClear = false;
    for (let k = this.fast ? (SMALL ? 12 : 10) : 1; k > 0 && this.tile < n; k--) { const x = this.tile % (SIZE / TILE) * TILE, y = Math.floor(this.tile / (SIZE / TILE)) * TILE; const w = this.raw; w.viewport.set(4 - x, 4 - y, SIZE, SIZE); w.scissor.set(0, 0, TILE + 8, TILE + 8); w.scissorTest = true; this.quad.material = this.m; r.setRenderTarget(w); r.render(this.scene, this.cam); t.viewport.set(0, 0, SIZE, SIZE); t.scissor.set(x, y, TILE, TILE); t.scissorTest = true; this.quad.material = this.sm; this.sm.uniforms.o.value.set(x, y); r.setRenderTarget(t); r.render(this.scene, this.cam); this.tile++; }
    r.setRenderTarget(rt); r.xr.enabled = cx; r.autoClear = ac;
    // the finished dome fades in while nothing is being painted, then the one it replaced is painted over
    if (this.tile >= n) { this.full += dt / (this.fast ? .4 : 2.5); const k = Math.min(1, this.full); U.uClK.value = this.at ? 1 - k : k; if (k >= 1) { this.at ^= 1; this.full = 0; this.tile = 0; if (this.fast) this.fast--; } }
  }
}
