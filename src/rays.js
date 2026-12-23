// Light you can see. By day the sun comes down between the towers in long shafts: soft ribbons lying along its rays, bright only where the shadow
// map says the light gets through and there is shade beside it to show it up. Round the sun or the moon itself a burst of rays, which goes out as
// a building slides across it. Also here: the face of the moon, and the shape of small waves, both worked out once at the start.
import * as THREE from 'three';
import { mat, U, END } from './shading.js';
const rnd = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const tex = (d, N, wrap) => { const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = wrap; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
// a moon a few days short of full: grey seas, bright highlands, craters with sunlit rims, two of them with rays
function moon() {
  const N = 384, H = new Float32Array(N * N), A = new Float32Array(N * N).fill(.74), r = rnd(1969), g = new Float32Array(64 * 64).map(() => r()), ns = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), G = (p, q) => g[(q & 63) * 64 + (p & 63)]; return (G(i, j) * (1 - u) + G(i + 1, j) * u) * (1 - v) + (G(i, j + 1) * (1 - u) + G(i + 1, j + 1) * u) * v; }, fb = (x, y) => ns(x, y) * .5 + ns(x * 2.1, y * 2.1) * .27 + ns(x * 4.3, y * 4.3) * .15 + ns(x * 9, y * 9) * .08;
  const seas = [[-.38, .42, .3], [.12, .42, .2], [.36, .26, .2], [.5, .02, .17], [.62, .36, .1], [-.5, .02, .3], [-.32, -.3, .2], [-.1, .06, .13], [.3, -.02, .12]];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x + .5) / N * 2 - 1, v = (y + .5) / N * 2 - 1, i = y * N + x; let s = 0; const w = (fb(u * 5 + 9, v * 5 + 3) - .5) * .32; for (const [a, b, q] of seas) s = Math.max(s, Math.min(1, Math.max(0, (q - Math.hypot(u - a, v - b) + w) / .09))); H[i] = fb(u * 11 + 5, v * 11 + 20) * .9 * (1 - s * .7); A[i] = .78 - .38 * s + (fb(u * 14, v * 14) - .5) * .22; }
  const pit = (cx, cy, q, d, ray) => { const e = ray ? 9 * q : 1.7 * q, X0 = Math.max(0, (cx - e + 1) / 2 * N | 0), X1 = Math.min(N - 1, (cx + e + 1) / 2 * N | 0), Y0 = Math.max(0, (cy - e + 1) / 2 * N | 0), Y1 = Math.min(N - 1, (cy + e + 1) / 2 * N | 0); for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const u = (x + .5) / N * 2 - 1 - cx, v = (y + .5) / N * 2 - 1 - cy, t = Math.hypot(u, v) / q, i = y * N + x; if (t < 1.7) H[i] += d * (t < 1 ? t * t * 1.5 - 1 : .5 * Math.exp(-(t - 1) * 5)); if (t < 1.1) A[i] += .05; if (ray && t > 1) { const a = Math.atan2(v, u), k = ns(a * 7 + 30, 3) * .7 + ns(a * 17 + 30, 9) * .3; A[i] += Math.max(0, k - .5) * 1.1 * Math.exp(-t * .33); } } };
  for (let k = 0; k < 620; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * .97, q = .008 + .05 * r() ** 5; pit(Math.cos(a) * d, Math.sin(a) * d * (1 - .1 * r()), q, q * 26, false); } pit(-.08, -.67, .05, 1.5, true); pit(-.33, .15, .032, .9, true); pit(-.6, .1, .02, .6, true);
  const o = new Uint8Array(N * N * 4), L = [-.52, .3, .8]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x + .5) / N * 2 - 1, v = (y + .5) / N * 2 - 1, R = u * u + v * v, i = y * N + x, z = Math.sqrt(Math.max(0, 1 - R)), h = (a, b) => H[Math.min(N - 1, Math.max(0, y + b)) * N + Math.min(N - 1, Math.max(0, x + a))]; let nx = u - (h(1, 0) - h(-1, 0)) * .42, ny = v - (h(0, 1) - h(0, -1)) * .42, nz = z + .12; const l = Math.hypot(nx, ny, nz), li = Math.max(0, (nx * L[0] + ny * L[1] + nz * L[2]) / l), s = Math.min(1, li * 1.7) ** .8, c = Math.min(1, Math.max(0, A[i] * s)); o[i * 4] = 255 * c; o[i * 4 + 1] = 252 * c; o[i * 4 + 2] = 243 * c; o[i * 4 + 3] = 255 * Math.min(1, Math.max(0, (1 - Math.sqrt(R)) * N * .5 - 1)); }
  return tex(o, N, THREE.ClampToEdgeWrapping);
}
// small waves on a square that repeats: many trains of ripples, each a whole number of times across. Red and green are how the water leans
function swell() {
  const N = 256, r = rnd(4242), S = new Float32Array(N).map((_, i) => Math.cos(i / N * 6.2831853)), X = new Float32Array(N * N), Y = new Float32Array(N * N); let v = 0;
  for (let k = 0; k < 74; k++) { const f = 2 * 26 ** (k / 74), a = .5 + (r() + r() + r() - 1.5) * 1.35, fx = Math.round(Math.cos(a) * f), fy = Math.round(Math.sin(a) * f), m = Math.hypot(fx, fy); if (!m) continue; const w = m ** -.28, p = r() * N | 0; v += w * w; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = S[fx * x + fy * y + p & N - 1] * w, i = y * N + x; X[i] += c * fx / m; Y[i] += c * fy / m; } }
  const o = new Uint8Array(N * N * 4), q = 44 / Math.sqrt(v / 2); for (let i = 0; i < N * N; i++) { const c = (a) => Math.min(255, Math.max(0, 127.5 + a * q)); o[i * 4] = c(X[i]); o[i * 4 + 1] = c(Y[i]); o[i * 4 + 2] = 0; o[i * 4 + 3] = 255; } return tex(o, N, THREE.RepeatWrapping);
}
export function skyTiles() { U.uMoon.value = moon(); U.uSwell.value = swell(); }
const SHAFTS = 120;
export class Rays {
  constructor(scene, city) {
    this.city = city; const r = rnd(88), g = new THREE.InstancedBufferGeometry(), v = [], ix = [], R = 16; for (let i = 0; i <= R; i++) for (const s of [-1, 0, 1]) v.push(s, i / R, 0); for (let i = 0; i < R; i++) for (let k = 0; k < 2; k++) { const o = i * 3 + k; ix.push(o, o + 3, o + 1, o + 1, o + 3, o + 4); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.setAttribute('iR', new THREE.InstancedBufferAttribute(new Float32Array(SHAFTS * 4).map(() => r()), 4)); g.instanceCount = SHAFTS;
    this.shafts = new THREE.Mesh(g, mat(`attribute vec4 iR;varying float vA,vU;varying vec3 vP;
      void main(){const vec2 B=vec2(140.);vec2 o=iR.xy*B,c=cameraPosition.xz,b=c+mod(o-c+B*.5,B)-B*.5;vec3 S=uSun,p=vec3(b.x,cameraPosition.y+(iR.z-.3)*34.,b.y);float t=(position.y-.36)*170.;vec3 q=p+S*t,V=q-cameraPosition;float d=length(V);
      vec3 mid=normalize(p-cameraPosition+vec3(.01)),X=normalize(cross(S,mid)),W=normalize(cross(S,vec3(0.,1.,0.)));float w=1.+4.2*iR.w*iR.w;
      float in1=max(sunLit(q,vec3(0.)),max(sunLit(q+S*14.,vec3(0.))*.62,sunLit(q+S*32.,vec3(0.))*.3)),sh=.5*(sunLit(q+W*(w+5.),vec3(0.))+sunLit(q-W*(w+5.),vec3(0.)));vec2 e=abs(b-c)/(B*.5);
      vA=in1*mix(.22,1.,1.-sh)*smoothstep(0.,.22,position.y)*smoothstep(1.,.6,position.y)*smoothstep(1.,.65,max(e.x,e.y))*smoothstep(5.,24.,d)*(.55+.45*sin(uTime*.11+iR.x*40.))*(1.-uRain)*step(-1.,q.y);
      vA*=.35+.65*length(cross(S,mid));vU=position.x;q+=X*position.x*w*(1.-t*.003);vP=q;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(q-cameraPosition),1.);}`,
      `varying float vA,vU;varying vec3 vP;void main(){vec3 V=normalize(vP-cameraPosition);float s=max(dot(V,uSun),0.),f=1.-abs(vU);f=f*f*(3.-2.*f);float alpha=vA*f*(.34+.7*s*s)*mix(1.,.5,uNight);vec3 col=uSunCol*mix(.6,1.6,uNight)+uGlow*.4+uHor*.12;${END}}`, { transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.shafts.frustumCulled = false; this.shafts.renderOrder = 7; scene.add(this.shafts);
    this.u = { uVis: { value: 0 } }; const q = new THREE.PlaneGeometry(2, 2); this.burst = new THREE.Mesh(q, mat(`uniform float uVis;varying vec2 vQ;varying float vK;void main(){vQ=position.xy;vec3 X=normalize(cross(uSun,vec3(0.,1.,0.))),Y=cross(X,uSun);float z=mix(.62,.2,uNight);vK=uVis*(1.-uRain)*(1.-.85*overcast(cameraPosition));vec3 p=(uSun+(X*vQ.x+Y*vQ.y)*z)*900.;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*p,1.);if(vK<.01)gl_Position=vec4(2.);}`,
      `varying vec2 vQ;varying float vK;void main(){float r=length(vQ);if(r>1.)discard;vec2 a=vQ/max(r,.001);float n=vn(a*7.5+uTime*.03+20.)*.55+vn(a*19.-uTime*.05+60.)*.45,ray=pow(smoothstep(.36,.74,n),1.4),e=1.-r,q=smoothstep(.0,.16,r);float alpha=clamp(vK*(ray*.62*e*e*mix(.6,1.,q)+.5*pow(e,9.)),0.,1.)*mix(1.,.5,uNight);vec3 col=uSunCol*mix(1.25,3.2,uNight)+uGlow*.5;${END}}`, { uniforms: this.u, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
    this.burst.frustumCulled = false; this.burst.renderOrder = 12; scene.add(this.burst); this.see = new Float32Array(7).fill(1); this.k = 0;
  }
  // one look towards the sun each frame, each a little to one side of the last: how much of it is showing
  update(dt, cam, inside, lite) {
    this.shafts.geometry.instanceCount = lite ? 76 : SHAFTS;
    const s = U.uSun.value, k = this.k = (this.k + 1) % 7, a = k * 1.0472, m = k === 6 ? 0 : .012, h = Math.hypot(s.x, s.z) || 1, x = s.x - s.z / h * Math.cos(a) * m, z = s.z + s.x / h * Math.cos(a) * m, y = s.y + Math.sin(a) * m, l = Math.hypot(x, y, z); this.see[k] = this.city.ray(cam.x, cam.y, cam.z, x / l, y / l, z / l, 1500) ? 0 : 1; let n = 0; for (const q of this.see) n += q / 7;
    const v = this.u.uVis; v.value += (n * (inside ? .5 : 1) - v.value) * Math.min(1, dt * 9); this.burst.visible = v.value > .01; this.shafts.visible = !inside && cam.y < 260 && U.uRain.value < .9;
  }
}
