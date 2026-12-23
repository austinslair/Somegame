// Window glass you can go up to. Each light in a sash is its own sheet, a hair out of true with its neighbours, so the street breaks up from one to
// the next. It shows the town from outside, mostly lets you see through from inside, and has the dust and the putty line that glass really has.
import * as THREE from 'three';
import { mat, U, END } from './shading.js';
import { MIRROR } from './facade.js';
export const indoors = { value: 0 };
// list: { w, h, nx, ny, m }: a sheet w by h metres, cut into nx by ny lights, placed by m
export function glassGeo(list) {
  const P = [], N = [], T = [], Z = [], X = []; for (const { w, h, nx = 1, ny = 1, m = new THREE.Matrix4() } of list) { const o = P.length / 3, n = new THREE.Vector3(0, 0, 1).transformDirection(m); for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = new THREE.Vector3((a - .5) * w, (b - .5) * h, 0).applyMatrix4(m); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); T.push(a * nx, b * ny); Z.push(w / nx, h / ny); } X.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); for (const [k, a, q] of [['position', P, 3], ['normal', N, 3], ['uv', T, 2], ['size', Z, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, q)); g.setIndex(X); return g;
}
export const glassMat = () => mat(`attribute vec2 size;varying vec3 vP,vN;varying vec2 vU;flat varying vec2 vZ;void main(){vU=uv;vZ=size;vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p.xyz-cameraPosition),1.);}`,
`uniform float uRoom;varying vec3 vP,vN;varying vec2 vU;flat varying vec2 vZ;
${MIRROR}
void main(){vec3 n=normalize(vN),V=normalize(vP-cameraPosition);if(dot(n,V)>0.)n=-n;vec2 id=floor(vU),f=vU-id,q=(.5-abs(f-.5))*vZ;float rim=min(q.x,q.y),k=h21(id+floor(vP.xz*.5)+floor(vP.y*.3));
  // rolled glass is never quite flat
  vec2 w=f*vZ;vec3 tu=normalize(cross(vec3(0.,1.,0.),n)),e=tu*((k-.5)*.03+(vn(w*2.3+k*40.)-.5)*.035)+vec3(0.,(fract(k*7.)-.5)*.03+(vn(w*vec2(1.3,3.1)+k*70.)-.5)*.03,0.);vec3 rd=reflect(V,normalize(n+e));
  float c=abs(dot(V,n)),fr=.045+.955*pow(1.-c,5.),out1=1.-uRoom;
  vec3 town=mirror(rd,vP,n,k*9.),room=vec3(.3,.25,.19)*(uAmb*.45+vec3(1.,.72,.42)*(.05+.35*uLit))*(.6+.5*vn(rd.xy*3.+rd.z*2.));vec3 env=mix(town,room,uRoom);
  float s=max(fr*1.25,.17*out1);                                                               // by day the street stands in the glass
  // the light that slides across a pane as you pass it
  float d=(f.x*vZ.x+f.y*vZ.y*.8)+dot(cameraPosition.xz,tu.xz)*.22+k*.5,b=smoothstep(.0,.02,fract(d*.9)-.35)*smoothstep(.0,.02,.52-fract(d*.9))+.6*smoothstep(0.,.015,fract(d*.9)-.57)*smoothstep(0.,.015,.61-fract(d*.9));
  float dust=.02+.09*smoothstep(.055,.0,rim)+.07*smoothstep(.16,0.,q.x)*smoothstep(.16,0.,q.y)+.035*smoothstep(.45,.8,vn(w*7.+k*30.))*smoothstep(.5,0.,f.y);
  float rn=uRain>.05?uRain*smoothstep(.72,.8,vn(vec2(w.x*34.+k*9.,w.y*5.+uTime*1.6)))*.35:0.;
  float sh=sunLit(vP,vec3(0.,1.,0.));vec3 lit=uAmb*.6+uSunCol*.16*sh*(.4+.6*pow(max(dot(V,uSun),0.),4.))+vec3(1.,.7,.42)*uLit*.06;
  vec3 col=env*s+skyBase(vec3(0.,.5,0.)+n*.3)*b*(.035+.035*out1)+vec3(.72,.76,.74)*lit*(dust+rn)+vec3(.04,.09,.075)*lit*.35;
  col+=uSunCol*sh*pow(max(dot(rd,uSun),0.),900.)*9.;
  float alpha=clamp(s*.92+b*.05+dust+rn*.6+.025,0.,.96);col=fogged(col/alpha,vP);${END}}`, { uniforms: { uRoom: indoors }, side: THREE.DoubleSide, transparent: true, depthWrite: false });
