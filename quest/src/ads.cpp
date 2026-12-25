#include "ads.h"
#include "files.h"
#include "street.h"
#include <cstring>
#include <string>
using std::string; extern const char *const HEAD, *const LOOK, *const RAYS, *const CLOUDS, *const THROUGH;
namespace {
struct Kind { int from, n; }; const Kind K[] = {{0, 10}, {10, 6}, {16, 7}, {23, 1}, {0, 1}};      // which pictures of ads.bin are whose
// instanceMatrix: to the right, how wide, and the first picture | up, how high, and how many there are | outwards, how deep, and the kind (8 more if it is paper, not lamps) | the middle, and the dice
const char* const V_ = R"(in vec3 position;in vec3 normal;in mat4 instanceMatrix;uniform mat4 uLight[3];uniform mat3 uRV;uniform vec3 uRC;
out highp vec3 vS;out highp vec3 vP;out highp vec3 vA;out highp vec3 vG;out highp vec2 vM;flat out vec3 vN;flat out highp vec4 vI;flat out highp vec4 vZ;
void main(){mat3 R=mat3(instanceMatrix);vec3 s=vec3(length(R[0]),length(R[1]),length(R[2]));vP=(R*position)+instanceMatrix[3].xyz;vN=normalize(R*(normal/(s*s)));vM=(position.xy+.5)*s.xy;vZ=vec4(s.xy,normal.z,instanceMatrix[3].w);vI=vec4(instanceMatrix[0].w,instanceMatrix[1].w,mod(instanceMatrix[2].w,8.),step(7.5,instanceMatrix[2].w));
vS=(uLight[distance(instanceMatrix[3].xz,uLight[2][0].xy)>uLight[2][0].z?1:0]*vec4(vP+vN*.3,1.)).xyz*.5+.5;vA=uRV*(vP-uRC);vec3 g=vP+vN*5.;vG=vec3((g.x+1000.)/3744.,(g.z+1264.)/4064.,(clamp((g.y-1.5)/16.,0.,8.)+36.5)/45.);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vP-cameraPosition),1.);})";
const char* const F_ = R"(uniform highp sampler2DShadow uDepth;uniform highp sampler3D uOpen;uniform mediump sampler2DArray uAds;in highp vec3 vS;in highp vec3 vP;in highp vec3 vA;in highp vec3 vG;in highp vec2 vM;flat in vec3 vN;flat in highp vec4 vI;flat in highp vec4 vZ;
void main(){highp vec3 V=vP-cameraPosition;highp float D=length(V);mediump vec3 v=V/D,n=vN,S=uSun,SC=uSunCol;mediump float dark=1.-smoothstep(.30,1.2,SC.r),dusk=S.y<.4?1.:0.,o=texture(uOpen,vG).r,nl=max(dot(n,S),0.),sh=0.;highp vec2 f2=fwidth(vM);highp float f=max(max(f2.x,f2.y),1e-4);
if(nl>0.){const highp float a=1./4096.;sh=.5*(texture(uDepth,vS+vec3(a,a*.333,0.))+texture(uDepth,vS+vec3(-a,-a*.333,0.)));}mediump vec3 day=hemi(n)*(.26+1.25*o)+SC*(nl*sh),c=vec3(.028,.030,.034)*day;int k=int(vI.z+.5);
mediump float fr=1.-max(-dot(v,n),0.);fr*=fr;fr*=fr;mediump vec3 r=reflect(v,n);c+=sky(vec3(r.x,abs(r.y),r.z))*(o*(.02+.22*fr));
if(k==4){highp float e=min(min(vM.x,vZ.x-vM.x),.4);if(n.y>.5||vZ.z>.5){mediump float b=smoothstep(.02,.02+f,e),l=n.y>.5?1.:.30+.30*smoothstep(0.,.29,vM.y);l*=.86+.14*smoothstep(.02,.02+f,abs(fract(vM.x/1.75)-.5)*1.75);c+=vec3(.85,.022,.018)*(b*l*mix(1.2,.62,dark));}}
else if(vZ.z>.5){const highp float R=.13;highp vec2 q=vM-R,z=vZ.xy-2.*R;highp vec2 e2=min(q,z-q);highp float e=min(e2.x,e2.y);mediump float in_=smoothstep(-f*.5,f*.5,e);
if(k==3){highp float x=q.x/(z.y*8.)+uTime*.055+vZ.w*8.,row=floor(x);highp vec2 u=vec2(fract(x),(7.-mod(row,8.)+clamp(q.y/z.y,.03,.97))/8.);mediump vec3 t=textureGrad(uAds,vec3(u,vI.x),vec2(dFdx(q.x)/(z.y*8.),dFdx(q.y)/(z.y*8.)),vec2(dFdy(q.x)/(z.y*8.),dFdy(q.y)/(z.y*8.))).rgb;
highp vec2 d=q/.045;mediump float m=1.-smoothstep(.22,.6,f/.045);t*=mix(1.,2.3*smoothstep(.5,.28,length(fract(d)-.5)),m);c=mix(c,c*.4+t*mix(2.2,1.2,dark),in_);}
else{highp float t=uTime/9.+fract(vZ.w*37.),i=floor(t),g=t-i;highp vec2 u=q/z;bool lit=vI.w<.5&&k<2;if(lit){mediump float w=smoothstep(0.,.09,g)*1.04;int h=int(mod(i,3.));if((h==0?u.x:h==1?1.-u.y:abs(u.x-.5)*2.)>w)i-=1.,g=1.;u=(u-.5)*(1.-.035*g)+.5;}else i=0.;
mediump vec3 p=texture(uAds,vec3(u,vI.x+mod(i*(k==1?1.:3.)+floor(vZ.w*vI.y),vI.y))).rgb;
if(lit){highp vec2 d=q/.020;mediump float m=1.-smoothstep(.22,.6,f/.020);p*=mix(1.,2.4*smoothstep(.5,.26,length(fract(d)-.5)),m);highp vec2 j=abs(fract(q/.96+.5)-.5)*.96;p*=1.-.10*(1.-smoothstep(.004,.004+f,min(j.x,j.y)))*min(1.,.02/f);c=mix(c,c*.35+p*mix(mix(1.45,1.25,dusk),.78,dark),in_);}
else{mediump float x=abs(fract(q.x/z.x*4.)-.5)*2.,y=q.y/z.y,l=max(dark,dusk)*(.42+.75*exp(-x*x*(2.6-1.8*y))*(1.-.55*y));p=mix(vec3(dot(p,vec3(.3,.6,.1))),p,.84)*.54;c=mix(c,p*(day+vec3(1.,.90,.74)*l),in_);}}}
frag=outc(vec4(fine(tone(through(c,v,D,vP.y,vA))),1.));})";
}
void Ads::put(World& w, std::vector<uint8_t>& geo) {
  auto keep = [](std::vector<uint8_t>& to, const void* d, size_t n) { while (to.size() % 16) to.push_back(0); int o = to.size(); to.insert(to.end(), (const uint8_t*)d, (const uint8_t*)d + n); return o; };
  struct V { float p[3], n[3]; }; V v[24]; uint16_t ix[36]; for (int f = 0; f < 6; f++) { int a = f / 2, b = (a + 1) % 3, c = (a + 2) % 3; float s = f & 1 ? -.5f : .5f; for (int k = 0; k < 4; k++) { V& q = v[f * 4 + k]; q = {}; q.p[a] = s; q.p[b] = (k == 1 || k == 2 ? .5f : -.5f) * (s > 0 ? 1 : -1); q.p[c] = k > 1 ? .5f : -.5f; q.n[a] = s * 2; } const int o[6] = {0, 1, 2, 0, 2, 3}; for (int k = 0; k < 6; k++) ix[f * 6 + k] = f * 4 + o[k]; }
  const int vo = keep(geo, v, sizeof v), io = keep(geo, ix, sizeof ix); Geo G{'H', io, 36, 24}; G.a = {{0, 3, 'f', 24, vo, sizeof v, 0}, {1, 3, 'f', 24, vo + 12, sizeof v, 0}}; w.geos.push_back(G);
  const string vs = string(HEAD) + V_, fs = string(HEAD) + LOOK + RAYS + CLOUDS + THROUGH + F_; Prog p{}; p.vo = keep(w.dat, vs.data(), vs.size()); p.vl = vs.size(); p.fo = keep(w.dat, fs.data(), fs.size()); p.fl = fs.size(); w.progs.push_back(p); w.mats.push_back(Mat{(int)w.progs.size() - 1, 0, 0, 1, 1, 0});
  Obj o{}; o.tag = "ads"; o.mat = w.mats.size() - 1; o.geo = w.geos.size() - 1; o.order = 0; o.inst = 2; o.ic = -1; o.on = o.whole = true; w.objs.push_back(o);
}
void Ads::start(World& w) {
  auto v = w.tagged("ads"); if (v.empty()) return; obj = v[0]; std::vector<float> M; for (const One& a : all) { const V3 r = norm(cross({0, 1, 0}, a.n)); const float m[16] = {r.x * a.w, 0, r.z * a.w, (float)K[a.k].from, 0, a.h, 0, (float)K[a.k].n, a.n.x * a.d, 0, a.n.z * a.d, (float)(a.k + (a.lit ? 0 : 8)), a.p.x, a.p.y, a.p.z, a.ph}; M.insert(M.end(), m, m + 16); } w.instances(*obj, M.data(), M.size() / 16);
  auto b = readFile("ads.bin"); int hd[4] = {}; if (b.size() < 24 || memcmp(b.data(), "ADS1", 4)) { LOG("ads.bin is missing"); return; } memcpy(hd, &b[4], 16); size_t at = 20;      // how wide, how many, how many sizes of each, dots a block
  GLuint t; glGenTextures(1, &t); glActiveTexture(GL_TEXTURE0); glBindTexture(GL_TEXTURE_2D_ARRAY, t); const GLenum F = 0x93D4; glTexStorage3D(GL_TEXTURE_2D_ARRAY, hd[2], F, hd[0], hd[0], hd[1]);
  for (int m = 0; m < hd[2]; m++) { const int n = hd[0] >> m, q = (n + hd[3] - 1) / hd[3]; const size_t sz = (size_t)q * q * 16 * hd[1]; if (at + sz > b.size()) break; glCompressedTexSubImage3D(GL_TEXTURE_2D_ARRAY, m, 0, 0, 0, n, n, hd[1], F, sz, &b[at]); at += sz; }
  glTexParameteri(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR); glTexParameteri(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_MAG_FILTER, GL_LINEAR); glTexParameterf(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_MAX_ANISOTROPY_EXT, 4); for (GLenum p : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(GL_TEXTURE_2D_ARRAY, p, GL_CLAMP_TO_EDGE);
  w.named["uAds"] = t; w.forget(); LOG("%zu screens and billboards", all.size());
}
