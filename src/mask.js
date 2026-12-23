// The mask you see: thin polyester with stitched seams and smoked eye panels, worn or loose. cloth.js moves it.
// Its own design, after the seabird: a pale face, a golden cap, and the dark line a gannet has through its eye.
import * as THREE from 'three';
import { litMaterial } from './shading.js';
import { Cloth, surface, REST, N, ROWS, COLS, at } from './cloth.js';
const GU = 72, GV = 50, W = GU + 1, NV = W * (GV + 1), S = new Float32Array(NV * 3), IX = [], BI = new Uint16Array(NV * 16), BW = new Float32Array(NV * 16), OFF = new Float32Array(NV * 3);
const warp = s => s - .075 * Math.sin(s * Math.PI * 2);   // finer over the face than behind
for (let j = 0; j <= GV; j++) for (let i = 0; i <= GU; i++) { const k = j * W + i, v = .004 + .996 * j / GV, u = warp(i / GU); S.set(surface(v, u), k * 3); if (i < GU && j < GV) IX.push(k, k + W, k + 1, k + 1, k + W, k + W + 1);
  const a = v * (ROWS - 1), b = u * COLS, r = Math.min(ROWS - 2, a | 0), c = Math.floor(b), w = t => [((-.5 * t + 1) * t - .5) * t, (1.5 * t - 2.5) * t * t + 1, ((-1.5 * t + 2) * t + .5) * t, (.5 * t - .5) * t * t], A = w(a - r), B = w(b - c); for (let m = 0; m < 4; m++) for (let n = 0; n < 4; n++) { const R = r + m - 1; BI[k * 16 + m * 4 + n] = R < 0 ? at(-R, c + n - 1 + COLS / 2) : at(R, c + n - 1); BW[k * 16 + m * 4 + n] = A[m] * B[n]; } }
// flatten: points from the net, then the fine shape of nose and brow put back along the cloth's own directions
const T = new Float32Array(9);
function frame(P, k, i, j) { const l = (j * W + (i ? i - 1 : GU - 1)) * 3, r = (j * W + (i < GU ? i + 1 : 1)) * 3, u = (Math.max(0, j - 1) * W + i) * 3, d = (Math.min(GV, j + 1) * W + i) * 3; let ax = P[r] - P[l], ay = P[r + 1] - P[l + 1], az = P[r + 2] - P[l + 2], bx = P[d] - P[u], by = P[d + 1] - P[u + 1], bz = P[d + 2] - P[u + 2]; let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax, q = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= q; ny /= q; nz /= q; q = Math.sqrt(bx * bx + by * by + bz * bz) || 1; bx /= q; by /= q; bz /= q; T[0] = nx; T[1] = ny; T[2] = nz; T[3] = bx; T[4] = by; T[5] = bz; T[6] = ny * bz - nz * by; T[7] = nz * bx - nx * bz; T[8] = nx * by - ny * bx; }
const base = new Float32Array(NV * 3);
function weave(p, m, out, nor) {
  for (let k = 0; k < NV; k++) { let x = 0, y = 0, z = 0; for (let q = k * 16, e = q + 16; q < e; q++) { const i = BI[q] * 3, w = BW[q]; x += p[i] * w; y += p[i + 1] * w; z += p[i + 2] * w; } base[k * 3] = x - m.x; base[k * 3 + 1] = y - m.y; base[k * 3 + 2] = z - m.z; }
  if (!out) return; for (let j = 0, k = 0; j <= GV; j++) for (let i = 0; i <= GU; i++, k++) { frame(base, k, i, j); const q = k * 3; for (let a = 0; a < 3; a++) out[q + a] = base[q + a] + T[a] * OFF[q] + T[3 + a] * OFF[q + 1] + T[6 + a] * OFF[q + 2]; }
  normals(out, nor);
}
function normals(P, nor) { for (let j = 0, k = 0; j <= GV; j++) for (let i = 0; i <= GU; i++, k++) { frame(P, k, i, j); nor[k * 3] = T[0]; nor[k * 3 + 1] = T[1]; nor[k * 3 + 2] = T[2]; } }
weave(REST, { x: 0, y: 0, z: 0 }); for (let j = 0, k = 0; j <= GV; j++) for (let i = 0; i <= GU; i++, k++) { frame(base, k, i, j); const d = [0, 1, 2].map(a => S[k * 3 + a] - base[k * 3 + a]); for (let r = 0; r < 3; r++) OFF[k * 3 + r] = d[0] * T[r * 3] + d[1] * T[r * 3 + 1] + d[2] * T[r * 3 + 2]; }
function blank() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(S.slice(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(NV * 3), 3)); g.setAttribute('rest', new THREE.BufferAttribute(S, 3)); g.setIndex(IX); return g; }
let worn = null, hung = null;
export function wornMask() { if (!worn) { worn = blank(); normals(S, worn.attributes.normal.array); } return worn; }
// tucked into a belt, for people whose cloth is not worth working out every frame
export const BELT = { x: -.176, y: .055, z: .045 }, TUCK = [0, at(1, 0), at(1, 6), at(1, 12)];
export const thigh = [.06, -.06, -.17, -.28].map(y => ({ x: -.088, y, z: 0, r: .1 }));
export function hungMask() { if (hung) return hung; const c = new Cloth(); c.shape(v => { v[0] += BELT.x - .1; v[1] += BELT.y - .3; v[2] += BELT.z; }); c.hold(TUCK); for (let i = 0; i < 150; i++) c.step(1 / 60, { hand: BELT, balls: thigh, ground: false }); hung = blank(); weave(c.p, { x: 0, y: 0, z: 0 }, hung.attributes.position.array, hung.attributes.normal.array); return hung; }
export const CUT = { hood: 0, brim: 1, dome: 2 };
export function maskMaterial(suit) {
  const m = litMaterial([], [], { side: THREE.DoubleSide }), u = m.uniforms, s = suit.uniforms; u.pal = s.pal; u.uGrime = s.uGrime; u.uFlash = s.uFlash; u.uIn = s.uIn; u.uFabric.value = 1; u.uCut = { value: 0 };
  m.vertexShader = m.vertexShader.replace('attribute float slot;', 'attribute vec3 rest;').replace('vS=slot;vL=position;', 'vS=3.;vL=rest;');
  m.fragmentShader = m.fragmentShader.replace('void main(){int k=int(vS+.5);vec3 a=pal[0];float g=glow[0];', `uniform float uCut;
    float edge(float d){float w=max(fwidth(d),1e-5);return smoothstep(-w,w,d);}
    float seam(float d){return 1.-smoothstep(.0007,.0007+max(fwidth(d),.0006),abs(d));}
    float stitch(float d,float s){float f=fwidth(s*330.);return (1.-smoothstep(.0005,.0005+max(fwidth(d),.0004),abs(abs(d)-.0032)))*smoothstep(-.2,.3,sin(s*330.*2.))*(1.-smoothstep(1.,2.6,f*2.));}
    void main(){int k=3;vec3 a=pal[3];float g=0.,press=0.,thread=0.,lens=0.,rim=0.;vec3 L=vL;float ax=abs(L.x),front=step(.0,L.z);
      // the pale lower face runs from under the eyes round to the nape
      float yb=mix(.152,.118,smoothstep(.0,.09,ax))-.03*smoothstep(.02,-.09,L.z);float low=uCut>.5&&uCut<1.5?L.y-.09:yb-L.y;if(uCut>.5&&uCut<1.5)low=-low;a=mix(a,pal[0],edge(low));press=max(press,seam(low));thread=max(thread,stitch(low,L.x+L.z));
      // eye panel: a rounded almond, wider at the outside, set in the dark line
      vec2 e=vec2(ax-.0365,L.y-.1745);float tl=uCut>1.5?0.:.2;e=mat2(cos(tl),-sin(tl),sin(tl),cos(tl))*e;vec2 R=uCut>1.5?vec2(.0195,.0185):vec2(.0235,.0125+.003*smoothstep(-.02,.02,e.x));float ed=(pow(pow(abs(e.x)/R.x,2.5)+pow(abs(e.y)/R.y,2.5),.4)-1.)*R.y;
      float ln=front*(1.-edge(ed)),bd=ed-(.0055+.0*ax);
      // the line itself: from the bridge of the nose out past the eye to a point over the ear
      float tail=smoothstep(.104,.045,ax+max(0.,.03-L.z)*.9),by=L.y-.1745-(ax-.0365)*.2,line=abs(by)-.0115*tail;float band=min(bd,max(max(line,.02-ax),ax+max(0.,.03-L.z)*.9-.1));band=uCut>1.5?bd-.002:band;
      float bk=edge(-band)*step(-.04,L.z);a=mix(a,uCut>1.5?pal[2]*1.4:pal[2]*1.25,bk);press=max(press,seam(band)*step(-.04,L.z));
      if(uCut<.5){float beak=max(abs(L.x)-.0032*smoothstep(.155,.09,L.y),max(L.y-.158,.062-L.y));a=mix(a,pal[2]*1.25,edge(-beak)*front);}
      if(uCut>.5&&uCut<1.5){float st=abs(L.y-.232)-.009;a=mix(a,pal[6],edge(-st));press=max(press,seam(st));}
      // seams: over the crown, and down the sides behind the ears
      float mo=max(step(L.z,.075)*step(.12,L.y),step(L.z,0.));press=max(press,seam(L.x)*mo);thread=max(thread,stitch(L.x,L.y+L.z)*mo);float sd=L.z+.022+.25*(L.y-.17),so=edge(-low)*step(.03,ax);press=max(press,seam(sd)*so);thread=max(thread,stitch(sd,L.y)*so);
      float hem=L.y-.0065;press=max(press,seam(hem));thread=max(thread,stitch(hem-.0035,L.x*.7+L.z));
      a*=1.-.5*press;a=mix(a,a*1.35+.06,thread*.75);
      if(ln>.5){vec2 h=mat2(1.,0.,.577,1.155)*L.xy*620.,f=abs(fract(h)-.5);float hs=smoothstep(.18,.32,max(f.x,f.y))*(1.-smoothstep(.4,1.2,fwidth(h.x)));a=pal[4]*(.35+.4*hs);k=4;}
      rim=smoothstep(.0035,0.,abs(ed-.0008))*front;`).replace("for(int i=1;i<8;i++)if(i==k){a=pal[i];g=glow[i];}", '')
    .replace('if(!gl_FrontFacing)n=-n;', 'if(!gl_FrontFacing){n=-n;a=a*.42+pal[2]*.12;if(k==4)k=2;}if(rim>0.&&gl_FrontFacing){vec3 ry=normalize(dFdx(vP)*dFdy(ed)-dFdy(vP)*dFdx(ed)+1e-9);n=normalize(n+cross(n,ry)*sign(ed-.0008)*rim*.35);}')
    .replace('hard=k==4?1.', 'hard=k==4?.5')
    // thin cloth pulled over a face: fine folds fanning from the nose, the jaw and the neck, and no plastic shine
    .replace('float sh=sunLit(vP', `if(k!=4){vec3 q=L-vec3(0.,.14,.1);float an=atan(q.y,ax+.004),rr=length(q.xy);float f1=vn(vec2(an*5.,rr*14.+3.)),f2=vn(vec2(an*5.+.35,rr*14.+3.)),w=smoothstep(.02,.05,rr)*smoothstep(.15,.07,rr)*smoothstep(.0,.05,L.z),nk=smoothstep(.075,.03,L.y);float g1=vn(vec2(atan(L.x,L.z)*7.,L.y*22.)),g2=vn(vec2(atan(L.x,L.z)*7.+.35,L.y*22.));
        vec3 sd3=normalize(cross(n,vec3(0.,1.,0.))+1e-5);n=normalize(n+(vec3(0.,1.,0.)-n*n.y)*(f1-f2)*.55*w+sd3*(g1-g2)*.8*nk);a*=1.-.12*w*smoothstep(.45,.2,f1)-.15*nk*smoothstep(.45,.2,g1);}
      float sh=sunLit(vP`).replace('*uSunCol*.24*sh', '*uSunCol*.1*sh');
  return m;
}
const v3 = () => new THREE.Vector3(), t1 = v3();
export class SoftMask {
  constructor(scene, mat) { this.cloth = new Cloth(); this.mesh = new THREE.Mesh(blank(), mat); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh); this.last = null; this.hand = v3(); this.vel = v3(); }
  // start from where it was being worn. m: the head joint in the world
  wear(m) { this.cloth.shape(v => { t1.set(v[0], v[1], v[2]).applyMatrix4(m); v[0] = t1.x; v[1] = t1.y; v[2] = t1.z; }); this.last = null; this.draw(); }
  // `ride`: what it travels with, a position. Cloth in your hand moves in your air, not the street's.
  step(dt, { ride = null, hand = null, ...o }) {
    const c = this.cloth; if (ride) { if (this.last) { const x = ride.x - this.last.x, y = ride.y - this.last.y, z = ride.z - this.last.z; c.move(x, y, z); if (Math.hypot(x, y, z) < 3 && dt > 0) this.vel.set(x / dt, y / dt, z / dt); else this.vel.set(0, 0, 0); } (this.last ||= v3()).copy(ride); } else { this.last = null; this.vel.set(0, 0, 0); }
    // hanging quite still from a belt: leave it be until the belt moves
    if (hand && ride && c.still > .4 && this.vel.distanceTo(this.calm ||= v3()) < .4) { const q = c.pins[0], i = q.i * 3; if (Math.hypot(c.p[i] - hand.x - q.x, c.p[i + 1] - hand.y - q.y, c.p[i + 2] - hand.z - q.z) < .008) { this.mesh.position.set(c.mid.x, c.mid.y, c.mid.z); return; } } if (this.calm) this.calm.copy(this.vel);
    if (dt > 0 && c.step(dt, { ...o, hand })) this.draw();
    else if (ride) this.mesh.position.set(c.mid.x, c.mid.y, c.mid.z);
  }
  // let go: it keeps the speed of whatever carried it, and of the throw
  release(x = 0, y = 0, z = 0) { const c = this.cloth, V = this.vel; c.free(); c.push(V.x + x, V.y + y, V.z + z, .35); this.last = null; }
  draw() { const c = this.cloth, g = this.mesh.geometry, p = g.attributes.position, n = g.attributes.normal; weave(c.p, c.mid, p.array, n.array); p.needsUpdate = n.needsUpdate = true; this.mesh.position.set(c.mid.x, c.mid.y, c.mid.z); }
}
void N;
