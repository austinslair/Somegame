#include "suit.h"
#include "files.h"
#include "proto.h"
using std::string;
static const char* OUT = R"(uniform sampler2D uShadow;out vec3 vP;out vec3 vN;out vec4 vU;out float vK;out float vS;
void done(vec3 p,vec3 n){vP=p;vN=n;vU=vec4(uv,paint);vec2 q=p.xz+uSun.xz*.4;vS=smoothstep(-.6,.6,p.y-textureLod(uShadow,q/1600.+.5,0.).x);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p-cameraPosition),1.);})";
static const char* BODYV = R"(in vec3 position;in vec3 normal;in vec2 uv;in vec2 paint;in float slot;in vec4 i4;in vec4 w4;uniform mat4 uB[23];uniform vec3 uSun;
#OUT
void main(){ivec4 i=ivec4(i4+.5);mat4 Q=uB[i.x]*w4.x+uB[i.y]*w4.y+uB[i.z]*w4.z+uB[i.w]*w4.w;done((Q*vec4(position,1.)).xyz/dot(w4,vec4(1.)),mat3(Q)*normal);vK=slot;})";
// fingers bend at three joints; the root of each one is soft skin that goes half way with it
static const char* HANDV = R"(in vec3 position;in vec3 normal;in vec2 uv;in vec2 paint;in vec4 slot;in vec3 fpos;in vec3 fnor;in vec2 fing;uniform mat4 modelMatrix;uniform vec3 uSun;uniform vec4 uWrist;uniform float uCurl[5];uniform vec3 fB[5];uniform vec3 fL[5];uniform mat3 fM[5];
#OUT
void bend(inout vec3 p,inout vec3 n,float at,float z,float a){a*=smoothstep(at-.0065,at+.0065,-z);float c=cos(a),s=sin(a);p.z+=at;p.yz=vec2(c*p.y+s*p.z,-s*p.y+c*p.z);p.z-=at;n.yz=vec2(c*n.y+s*n.z,-s*n.y+c*n.z);}
void main(){vec3 q=position,n=normal;if(slot.w>.5){float a=(1.-smoothstep(.28,.72,max(uCurl[1],uCurl[2])))*.17,c=cos(a),s=sin(a);q-=vec3(0.,-.0195,.056);q.yz=vec2(c*q.y+s*q.z,c*q.z-s*q.y);q+=vec3(0.,-.0195,.056);n.yz=vec2(c*n.y+s*n.z,c*n.z-s*n.y);}{float w=smoothstep(.026,.09,q.z);vec4 r=normalize(mix(vec4(0.,0.,0.,1.),uWrist,w));vec3 c=vec3(0.,.001,.062);q-=c;q+=2.*cross(r.xyz,cross(r.xyz,q)+r.w*q);q+=c;n+=2.*cross(r.xyz,cross(r.xyz,n)+r.w*n);}
if(fing.y>.004){int f=int(fing.x+.5);bool th=f==4;float k=uCurl[f],z=fpos.z;vec3 L=fL[f],p=fpos,m=fnor;bend(p,m,L.x+L.y,z,k*(th?.34:1.10));bend(p,m,L.x,z,k*(th?.75:1.65));bend(p,m,0.,z,k*(th?.45:1.58));q=mix(q,fM[f]*p+fB[f],fing.y);n=mix(n,fM[f]*m,fing.y);}
done((modelMatrix*vec4(q,1.)).xyz,mat3(modelMatrix)*n);vK=slot.x;vU.xy+=slot.yz*(smoothstep(.3,1.4,uCurl[4])/60.);})";
// red with thin black web lines, dark satin blue without. vU: which line you are between (round, along), how far inside the red, how open to the sky
static const char* SUITF = R"(in vec3 vP;in vec3 vN;in vec4 vU;in float vK;in float vS;
// a line at every whole x, as wide as w pixels of its own: the same thickness wherever the web is drawn wide or narrow
float ln(float x,float px){float f=fwidth(x),w=min(px*f,.24),a=max(w,f*.75),d=abs(fract(x+.5)-.5);return mix(smoothstep(a+f*.6,a-f*.6,d)*min(1.,w/a),2.*w,smoothstep(.35,.8,f));}
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP);float ao=vU.w,d=max(dot(n,uSun),0.)*vS,fr=1.-max(dot(n,v),0.),e=fwidth(vU.z)*.7+1e-5,g=fract(vU.x),px=.00085/max(length(fwidth(vP))*.8,1e-6);
float red=smoothstep(-2.*e,0.,vU.z),web=max(ln(vU.x,px),ln(vU.y-(vU.y>90.?.22:.42)*g*(1.-g),px)),up=vU.y>90.?smoothstep(100.16,100.42,vU.y):1.,edge=smoothstep(.7,-.7,abs(vU.z)/(fwidth(vU.z)+1e-6)-px*1.15);
vec3 c=mix(vec3(.010,.044,.092),mix(vec3(.40,.011,.017),vec3(.010),web*up*.9),red);c=mix(c,vec3(.010),edge);float gl=mix(.26,.075,red);
if(vK>3.5){c=vec3(.050,.054,.062);gl=.75;}else if(vK>2.5){c=vec3(1.,.022,.012);gl=.55;}else if(vK>1.5){c=vec3(.011);gl=.22;}else if(vK>.5){c=vec3(.25,.265,.28);gl=.5;}
fr*=fr;vec3 h=normalize(v+uSun),r=reflect(-v,n);float s=max(dot(n,h),0.);s*=s;s*=s;s*=s;
c*=(mix(uBounce,uAmb,n.y*.5+.5)*1.15)*ao+uSunCol*d*mix(ao,1.,.5);
c+=uSunCol*mix(vec3(.16,.42,.55),vec3(1.),max(red,step(.5,vK)))*((s*.22+s*s*.25)*gl*d)+mix(uBounce*.6,uHor,smoothstep(-.3,.4,r.y))*(gl*(.12+fr*fr)*ao);frag=outc(vec4(tone(c),1.));})";
// The web shooters: a slim band round each wrist with a nozzle, four little canisters of web, and a red lever over the palm that two fingers press. They are part of the glove's own shape, so they bend with it and cost no drawing of their own.
struct HV { float p[3]; int8_t n[4]; float uv[2]; uint16_t paint[2]; int8_t slot[4]; float fp[3]; int8_t fn[4]; uint16_t fing[2]; }; static_assert(sizeof(HV) == 52);
struct Kit {
  std::vector<HV> v; std::vector<uint16_t> t; int base; float s;
  void put(const std::vector<V3>& P, const std::vector<int>& T, int mat, bool lever, float ao) {
    std::vector<V3> N(P.size()); for (size_t i = 0; i < T.size(); i += 3) { V3 n = cross(P[T[i + 1]] - P[T[i]], P[T[i + 2]] - P[T[i]]); for (int k = 0; k < 3; k++) N[T[i + k]] += n; } int o = base + v.size();
    for (size_t i = 0; i < P.size(); i++) { HV h{}; V3 n = norm(N[i]); h.p[0] = P[i].x * s; h.p[1] = P[i].y; h.p[2] = P[i].z; h.n[0] = (int8_t)(n.x * s * 127); h.n[1] = (int8_t)(n.y * 127); h.n[2] = (int8_t)(n.z * 127); h.uv[0] = P[i].x * 90; h.uv[1] = P[i].z * 90; h.paint[0] = 0xBC00; h.paint[1] = ao > .9f ? 0x3C00 : ao > .6f ? 0x3A00 : 0x3400; h.slot[0] = mat; h.slot[3] = lever; memcpy(h.fp, h.p, 12); memcpy(h.fn, h.n, 4); v.push_back(h); }
    for (size_t i = 0; i < T.size(); i += 3) { t.push_back(o + T[i]); t.push_back(o + T[i + (s > 0 ? 1 : 2)]); t.push_back(o + T[i + (s > 0 ? 2 : 1)]); }
  }
  struct Ring { V3 c; float x, y; }; void loft(const std::vector<Ring>& R, int n, float e, int mat, bool lever = false, bool cap = true, float ao = 1) {     // rings laid along +z, skin between them
    std::vector<V3> P; std::vector<int> T; auto at = [&](const Ring& r, int j) { float a = (j + .5f) / n * 2 * PI, c = std::cos(a), d = std::sin(a); return r.c + V3{sgn(c) * std::pow(std::fabs(c), 2 / e) * r.x, sgn(d) * std::pow(std::fabs(d), 2 / e) * r.y, 0}; };
    for (auto& r : R) for (int j = 0; j < n; j++) P.push_back(at(r, j)); for (int i = 0; i + 1 < (int)R.size(); i++) for (int j = 0; j < n; j++) { int k = (j + 1) % n, a = i * n + j, b = i * n + k; for (int q : {a, b, a + n, b, b + n, a + n}) T.push_back(q); } put(P, T, mat, lever, ao); if (!cap) return;
    for (int z = 0; z < 2; z++) { const Ring& r = z ? R.back() : R[0]; P = {r.c}; T.clear(); for (int j = 0; j < n; j++) { P.push_back(at(r, j)); int a = 1 + j, b = 1 + (j + 1) % n; T.push_back(0); T.push_back(z ? a : b); T.push_back(z ? b : a); } put(P, T, mat, lever, ao); }
  }
};
static void shooter(Kit& K, const HV* g, int n) {
  auto under = [&](float x, float z) { float y = -.012f; for (int i = 0; i < n; i++) if (std::hypot(g[i].p[0] * K.s - x, g[i].p[2] - z) < .0045f && g[i].p[1] > -.03f) y = std::min(y, g[i].p[1]); return y; };      // how low the skin of the palm is there
  auto oval = [](float z) { float r = mix(.0205f, .0232f, (z - .066f) / .069f); return V3{r * 1.17f, r * .90f, 0}; }; std::vector<Kit::Ring> R; for (auto [z, o] : {std::pair{.0790f, -.0006f}, {.0792f, .0011f}, {.0802f, .0019f}, {.0836f, .0021f}, {.0842f, .0014f}, {.0928f, .0014f}, {.0934f, .0021f}, {.0968f, .0019f}, {.0978f, .0011f}, {.0980f, -.0006f}}) { V3 e = oval(z); R.push_back({{0, .001f, z}, e.x + o, e.y + o}); } K.loft(R, 40, 2, 4, false, false);
  R.clear(); for (auto [z, k] : {std::pair{.0560f, .80f}, {.0568f, .93f}, {.0590f, 1.f}, {.0990f, 1.f}, {.1012f, .93f}, {.1020f, .80f}}) R.push_back({{0, -.0205f, z}, .0072f * k, .0056f * k}); K.loft(R, 20, 4, 4);                                  // the housing
  R.clear(); for (auto [z, k] : {std::pair{.0660f, .86f}, {.0668f, 1.f}, {.0912f, 1.f}, {.0920f, .86f}}) R.push_back({{0, -.0258f, z}, .0040f * k, .0011f * k}); K.loft(R, 16, 4, 1);                                                                  // a plate on it
  R.clear(); for (auto [z, r] : {std::pair{.0500f, .0021f}, {.0504f, .0026f}, {.0530f, .0026f}, {.0534f, .0032f}, {.0570f, .0032f}}) R.push_back({{0, -.0236f, z}, r, r}); K.loft(R, 14, 2, 1); R = {{{0, -.0236f, .04992f}, .0014f, .0014f}, {{0, -.0236f, .0505f}, .0014f, .0014f}}; K.loft(R, 10, 2, 2);      // the nozzle and its hole
  for (float x : {-1.f, 1.f}) for (int k = 0; k < 2; k++) { float a = .60f + k * .36f; V3 e = oval(.0885f), c{x * std::sin(a) * (e.x + .0022f), .001f - std::cos(a) * (e.y + .0022f), 0}; R.clear(); for (auto [z, r] : {std::pair{.0765f, .0017f}, {.0772f, .0025f}, {.0800f, .0027f}, {.0970f, .0027f}, {.0998f, .0025f}, {.1005f, .0017f}}) R.push_back({{c.x, c.y, z}, r, r}); K.loft(R, 12, 2, 1); }      // canisters
  // the lever, pressed: lying a hair off the palm. The shader springs it out
  auto lever = [&](float wide, float down, int mat) { R.clear(); for (auto [z, x, y] : {std::tuple{-.0205f, .0030f, .0009f}, {-.0196f, .0052f, .0014f}, {-.0168f, .0074f, .0018f}, {-.0120f, .0086f, .0020f}, {-.0065f, .0084f, .0020f}, {-.0020f, .0068f, .0018f}, {.0025f, .0046f, .0015f}, {.0080f, .0034f, .0013f}, {.0180f, .0030f, .0012f}, {.0280f, .0030f, .0012f}, {.0380f, .0030f, .0012f}, {.0480f, .0030f, .0012f}, {.0575f, .0030f, .0012f}}) R.push_back({{.0020f * (1 - clamp(z / .05f, 0, 1)), 0, z - (z < -.02f ? wide : 0)}, x + wide, y});
    for (auto& r : R) r.c.y = std::min(-.0185f, under(r.c.x, r.c.z) - r.y - .0006f); for (int it = 0; it < 6; it++) { auto Q = R; for (size_t i = 1; i + 1 < R.size(); i++) R[i].c.y = std::min(Q[i].c.y, (Q[i - 1].c.y + Q[i + 1].c.y) * .5f); } R.back().c.y = -.0200f; for (auto& r : R) { r.c.y += down; r.y *= down > 0 ? .7f : 1; } K.loft(R, 18, 2.6f, mat, true); };
  lever(0, 0, 3); lever(.0013f, .0009f, 2);      // on a black plate a little wider than itself, so it stands out from the red palm
}
void Suit::put(World& w, std::vector<uint8_t>& geo) {
  auto b = readFile("gannet.bin"); if (b.size() < 24) { LOG("no gannet.bin"); return; } int H[6]; memcpy(H, b.data(), 24); size_t at = 24;
  auto keep = [](std::vector<uint8_t>& to, const void* d, size_t n) { while (to.size() % 16) to.push_back(0); int o = to.size(); to.insert(to.end(), (const uint8_t*)d, (const uint8_t*)d + n); return o; };
  auto take = [&](std::vector<uint8_t>& to, size_t n) { int o = keep(to, b.data() + at, n); at += n; return o; };
  w.data["unbind"] = {take(w.dat, H[5] * 64), H[5] * 16, 1, 'f'};
  auto shape = [&](int vo, int n, int io, int count, int stride, std::initializer_list<Attr> a) { Geo G{'H', io, count, n}; for (Attr x : a) { x.stride = stride; x.off += vo; x.len = n * stride; x.inst = 0; G.a.push_back(x); } w.geos.push_back(G); return (int)w.geos.size() - 1; };
  int vo = take(geo, H[0] * 40), lo = take(geo, H[1] * 2), up = take(geo, H[2] * 2); std::initializer_list<Attr> A = {{0, 3, 'f', 0, 0}, {1, 4, 'n', 0, 12}, {3, 2, 'f', 0, 16}, {10, 2, 'h', 0, 24}, {2, 1, 'b', 0, 28}, {8, 4, 'b', 0, 32}, {7, 4, 'n', 0, 36}}; int body = shape(vo, H[0], lo, H[1], 40, A), mask = shape(vo, H[0], up, H[2], 40, A), hand[2];
  for (int h = 0; h < 2; h++) { const uint8_t* V = b.data() + at; Kit K{{}, {}, H[3], h ? 1.f : -1.f}; { std::vector<HV> g(H[3]); memcpy(g.data(), V, H[3] * 52); shooter(K, g.data(), H[3]); } int v = take(geo, H[3] * 52); geo.insert(geo.end(), (uint8_t*)K.v.data(), (uint8_t*)(K.v.data() + K.v.size())); int i = take(geo, H[4] * 2); geo.insert(geo.end(), (uint8_t*)K.t.data(), (uint8_t*)(K.t.data() + K.t.size())); hand[h] = shape(v, H[3] + K.v.size(), i, H[4] + K.t.size(), 52, {{0, 3, 'f', 0, 0}, {1, 4, 'n', 0, 12}, {3, 2, 'f', 0, 16}, {10, 2, 'h', 0, 24}, {2, 1, 'b', 0, 28}, {5, 3, 'f', 0, 32}, {6, 4, 'n', 0, 44}, {9, 2, 'h', 0, 48}}); }
  auto shader = [&](string vs) { vs.replace(vs.find("#OUT"), 4, OUT); vs = HEAD + vs; string fs = string(HEAD) + LOOK + SUITF; Prog p{}; p.vo = keep(w.dat, vs.data(), vs.size()); p.vl = vs.size(); p.fo = keep(w.dat, fs.data(), fs.size()); p.fl = fs.size(); w.progs.push_back(p); return (int)w.progs.size() - 1; };
  int pb = shader(BODYV), ph = shader(HANDV), sm = -1, gm[2] = {-1, -1}; for (auto& o : w.objs) if (o.tag == "skin") { o.geo = body; sm = o.mat; } else if (o.tag == "glove") { int h = (int)o.num[0]; o.geo = hand[h]; gm[h] = o.mat; } else if (o.tag == "wing") { if (Uni* q = w.mats[o.mat].get("pal")) { const float c[12] = {.014f, .060f, .120f, .014f, .060f, .120f, .01f, .01f, .01f, .5f, .012f, .016f}; for (int k = 0; k < 12 && k < (int)q->v.size(); k++) q->v[k] = c[k]; } } if (sm < 0 || gm[0] < 0 || gm[1] < 0) return;
  { Mat& m = w.mats[sm]; m.prog = pb; m.side = 0; Uni* B = m.get("uB"); B->n = H[5]; B->v.assign(H[5] * 16, 0); } for (int h : gm) { w.mats[h].prog = ph; w.mats[h].side = 0; }
  auto copy = [&](const char* tag, int mat, int g, float num, bool own) { if (own) { Mat m = w.mats[mat]; w.mats.push_back(m); mat = w.mats.size() - 1; } Obj o{}; o.tag = tag; o.mat = mat; o.geo = g; o.n = 1; o.ic = -1; o.whole = true; o.num = {num}; w.objs.push_back(o); return mat; };
  copy("mask", sm, mask, 0, false); int dm = copy("doll", sm, body, 0, true); copy("doll", dm, mask, 1, false); copy("doll", gm[0], hand[0], 2, true); copy("doll", gm[1], hand[1], 3, true);
}
