#include "suit.h"
#include "files.h"
#include "proto.h"
#include "shooter.h"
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
void main(){vec3 q=position,n=slot.x>.5?fpos:normal;if(slot.w>.5){float a=(1.-smoothstep(.28,.72,max(uCurl[1],uCurl[2])))*.125,c=cos(a),s=sin(a);q-=vec3(0.,-.0222,.0595);q.yz=vec2(c*q.y+s*q.z,c*q.z-s*q.y);q+=vec3(0.,-.0222,.0595);n.yz=vec2(c*n.y+s*n.z,c*n.z-s*n.y);}{float w=smoothstep(.026,.09,q.z);vec4 r=normalize(mix(vec4(0.,0.,0.,1.),uWrist,w));vec3 c=vec3(0.,.001,.062);q-=c;q+=2.*cross(r.xyz,cross(r.xyz,q)+r.w*q);q+=c;n+=2.*cross(r.xyz,cross(r.xyz,n)+r.w*n);}
if(fing.y>.004){int f=int(fing.x+.5);bool th=f==4;float k=uCurl[f],z=fpos.z;vec3 L=fL[f],p=fpos,m=fnor;bend(p,m,L.x+L.y,z,k*(th?.34:1.10));bend(p,m,L.x,z,k*(th?.75:1.65));bend(p,m,0.,z,k*(th?.45:1.58));q=mix(q,fM[f]*p+fB[f],fing.y);n=mix(n,fM[f]*m,fing.y);}
done((modelMatrix*vec4(q,1.)).xyz,mat3(modelMatrix)*n);vK=slot.x;vU.xy+=slot.yz*(smoothstep(.3,1.4,uCurl[4])/60.);})";
// red with thin black web lines, dark satin blue without. vU: which line you are between (round, along), how far inside the red, how open to the sky
static const char* SUITF = R"(in vec3 vP;in vec3 vN;in vec4 vU;in float vK;in float vS;
// a line at every whole x, as wide as w pixels of its own: the same thickness wherever the web is drawn wide or narrow
float ln(float x,float px){float f=fwidth(x),w=min(px*f,.24),a=max(w,f*.75),d=abs(fract(x+.5)-.5);return mix(smoothstep(a+f*.6,a-f*.6,d)*min(1.,w/a),2.*w,smoothstep(.35,.8,f));}
// light without sun: more from above than from below, and more from the bright side of the sky, so a shape still shows in the shade
vec3 soft(vec3 n){float k=n.y*.5+.5,s=dot(n,normalize(vec3(uSun.x,.25,uSun.z)))*.5+.5;return mix(uBounce*.62,uAmb*1.10,k)*1.15+(uHor*.42)*s*s*s;}
// what the web shooters are made of: red enamel, dark metal, steel, rubber, glass with web in it, brass. A smooth thing shows the sky, the street and the sun in it; small round shapes get a softer shine, so nothing sparkles from afar
vec3 around(vec3 r,float ro){float h=r.y;vec3 e=mix(uBounce*1.25,sky(r),smoothstep(-.12-ro*.5,.10+ro*.5,h));h=(h-.03)/(.10+ro*.4);e=mix(e,vec3(dot(e,vec3(.3,.55,.15))),.62);return e*(1.-.62*exp(-h*h));}
vec3 made(vec3 n,vec3 v){int m=int(vK+.5);vec3 b=vec3(.56,.58,.61),dx=dFdx(n),dy=dFdy(n);float ro=.24,me=1.;if(m==3){b=vec3(.80,.012,.008);ro=.24;me=0.;}else if(m==4){b=vec3(.115,.122,.140);ro=.34;}else if(m==6){b=vec3(.014);ro=.55;me=0.;}else if(m==7){float z=(vU.y-.0898)/.0120,f=fwidth(z)+1e-4,q=abs(fract(z*5.)-.5);b=mix(vec3(.70,.72,.74),vec3(.10,.12,.14),smoothstep(-f,f,z-.80));b*=1.-.55*smoothstep(.5-.05-f*5.,.5-.05+f*2.,q)*step(z,.80);ro=.08;me=0.;}else if(m==8){b=vec3(.72,.47,.17);ro=.24;}
float a=ro*ro;a=sqrt(min(1.,a*a+min(.30,.5*(dot(dx,dx)+dot(dy,dy)))));ro=sqrt(a);float nv=max(dot(n,v),.02),nl=max(dot(n,uSun),0.)*vS,ao=vU.w;vec3 h=normalize(v+uSun),r=reflect(-v,n),f0=mix(vec3(.045),b,me);float nh=max(dot(n,h),0.),d=nh*nh*(a*a-1.)+1.,fr=pow(1.-nv,5.);
vec3 F=f0+(max(vec3(mix(.45,1.-ro,me)),f0)-f0)*fr,c=b*(1.-me)*(soft(n)*ao+uSunCol*nl);return c+around(r,ro)*F*ao*mix(1.,.75+.25*vS,me)+uSunCol*F*min(6.,a*a/(3.1416*d*d)*.25/max(nv*.6+.4*nl,.15))*nl;}
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP);if(vK>2.5){frag=outc(vec4(tone(made(n,v)),1.));return;}float ao=vU.w,d=max(dot(n,uSun),0.)*vS,fr=1.-max(dot(n,v),0.),e=fwidth(vU.z)*.7+1e-5,g=fract(vU.x),px=.00085/max(length(fwidth(vP))*.8,1e-6);
float red=smoothstep(-2.*e,0.,vU.z),web=max(ln(vU.x,px),ln(vU.y-(vU.y>90.?.22:.42)*g*(1.-g),px)),up=vU.y>90.?smoothstep(100.16,100.42,vU.y):1.,edge=smoothstep(.7,-.7,abs(vU.z)/(fwidth(vU.z)+1e-6)-px*1.15);
vec3 c=mix(vec3(.010,.044,.092),mix(vec3(.40,.011,.017),vec3(.010),web*up*.9),red);c=mix(c,vec3(.010),edge);float gl=mix(.26,.075,red);
if(vK>1.5){c=vec3(.011);gl=.22;}else if(vK>.5){c=vec3(.25,.265,.28);gl=.5;}
fr*=fr;vec3 h=normalize(v+uSun),r=reflect(-v,n);float s=max(dot(n,h),0.);s*=s;s*=s;s*=s;
c*=soft(n)*ao+uSunCol*d*mix(ao,1.,.5);
c+=uSunCol*mix(vec3(.16,.42,.55),vec3(1.),max(red,step(.5,vK)))*((s*.22+s*s*.25)*gl*d)+mix(uBounce*.6,uHor,smoothstep(-.3,.4,r.y))*(gl*(.12+fr*fr)*ao);frag=outc(vec4(tone(c),1.));})";
void Suit::put(World& w, std::vector<uint8_t>& geo) {
  auto b = readFile("gannet.bin"); if (b.size() < 24) { LOG("no gannet.bin"); return; } int H[6]; memcpy(H, b.data(), 24); size_t at = 24;
  auto keep = [](std::vector<uint8_t>& to, const void* d, size_t n) { while (to.size() % 16) to.push_back(0); int o = to.size(); to.insert(to.end(), (const uint8_t*)d, (const uint8_t*)d + n); return o; };
  auto take = [&](std::vector<uint8_t>& to, size_t n) { int o = keep(to, b.data() + at, n); at += n; return o; };
  w.data["unbind"] = {take(w.dat, H[5] * 64), H[5] * 16, 1, 'f'};
  auto shape = [&](int vo, int n, int io, int count, int stride, std::initializer_list<Attr> a) { Geo G{'H', io, count, n}; for (Attr x : a) { x.stride = stride; x.off += vo; x.len = n * stride; x.inst = 0; G.a.push_back(x); } w.geos.push_back(G); return (int)w.geos.size() - 1; };
  // the arm inside a glove is drawn in a little: however far the hand is turned it never comes through
  for (int i = 0; i < H[0]; i++) { float p[3]; uint8_t* V = b.data() + at + i * 40; memcpy(p, V, 12); float sx = p[0] < 0 ? -1 : 1, c = std::cos(.837758f), d = std::sin(.837758f); V3 x{p[0] * sx, p[1], p[2]}, A{d, -c, 0}, E = V3{.188f, 1.415f, -.012f} + A * .29f; float t = dot(x - E, A); V3 on = E + A * t, o = x - on; float r = len(o), most = mix(.0300f, .0200f, clamp((t - .172f) / .029f, 0, 1)); if (t < .172f || t > .30f || r > .05f) continue; x = on + o * (std::min(1.f, most / std::max(r, 1e-4f)) * (1 - .15f * clamp((t - .202f) / .006f, 0, 1))); p[0] = x.x * sx; p[1] = x.y; p[2] = x.z; memcpy(V, p, 12); }
  int vo = take(geo, H[0] * 40), lo = take(geo, H[1] * 2), up = take(geo, H[2] * 2); std::initializer_list<Attr> A = {{0, 3, 'f', 0, 0}, {1, 4, 'n', 0, 12}, {3, 2, 'f', 0, 16}, {10, 2, 'h', 0, 24}, {2, 1, 'b', 0, 28}, {8, 4, 'b', 0, 32}, {7, 4, 'n', 0, 36}}; int far[2], body = shape(vo, H[0], lo, H[1], 40, A), mask = shape(vo, H[0], up, H[2], 40, A), hand[2];
  for (int h = 0; h < 2; h++) { const uint8_t* V = b.data() + at; Kit K, K2; K.base = H[3]; K.s = K2.s = h ? 1.f : -1.f; K2.fine = .5f; { std::vector<HV> g(H[3]); memcpy(g.data(), V, H[3] * 52); shooter(K, g.data(), H[3]); K2.base = H[3] + K.v.size(); shooter(K2, g.data(), H[3]); memcpy(b.data() + at, g.data(), H[3] * 52); } int v = take(geo, H[3] * 52); geo.insert(geo.end(), (uint8_t*)K.v.data(), (uint8_t*)(K.v.data() + K.v.size())); geo.insert(geo.end(), (uint8_t*)K2.v.data(), (uint8_t*)(K2.v.data() + K2.v.size())); int i2 = keep(geo, b.data() + at, H[4] * 2); geo.insert(geo.end(), (uint8_t*)K2.t.data(), (uint8_t*)(K2.t.data() + K2.t.size())); int i = take(geo, H[4] * 2); geo.insert(geo.end(), (uint8_t*)K.t.data(), (uint8_t*)(K.t.data() + K.t.size())); if (!h) LOG("web shooter: %d corners, %d triangles; from afar %d", (int)K.v.size(), (int)K.t.size() / 3, (int)K2.t.size() / 3); std::initializer_list<Attr> B = {{0, 3, 'f', 0, 0}, {1, 4, 'n', 0, 12}, {3, 2, 'f', 0, 16}, {10, 2, 'h', 0, 24}, {2, 1, 'b', 0, 28}, {5, 3, 'f', 0, 32}, {6, 4, 'n', 0, 44}, {9, 2, 'h', 0, 48}}; int all = H[3] + K.v.size() + K2.v.size(); hand[h] = shape(v, all, i, H[4] + K.t.size(), 52, B); far[h] = shape(v, all, i2, H[4] + K2.t.size(), 52, B); }
  auto shader = [&](string vs) { vs.replace(vs.find("#OUT"), 4, OUT); vs = HEAD + vs; string fs = string(HEAD) + LOOK + SUITF; Prog p{}; p.vo = keep(w.dat, vs.data(), vs.size()); p.vl = vs.size(); p.fo = keep(w.dat, fs.data(), fs.size()); p.fl = fs.size(); w.progs.push_back(p); return (int)w.progs.size() - 1; };
  int pb = shader(BODYV), ph = shader(HANDV), sm = -1, gm[2] = {-1, -1}; for (auto& o : w.objs) if (o.tag == "skin") { o.geo = body; sm = o.mat; } else if (o.tag == "glove") { int h = (int)o.num[0]; o.geo = hand[h]; gm[h] = o.mat; } else if (o.tag == "wing") { if (Uni* q = w.mats[o.mat].get("pal")) { const float c[12] = {.014f, .060f, .120f, .014f, .060f, .120f, .01f, .01f, .01f, .5f, .012f, .016f}; for (int k = 0; k < 12 && k < (int)q->v.size(); k++) q->v[k] = c[k]; } } if (sm < 0 || gm[0] < 0 || gm[1] < 0) return;
  { Mat& m = w.mats[sm]; m.prog = pb; m.side = 0; Uni* B = m.get("uB"); B->n = H[5]; B->v.assign(H[5] * 16, 0); } for (int h : gm) { w.mats[h].prog = ph; w.mats[h].side = 0; }
  auto copy = [&](const char* tag, int mat, int g, float num, bool own) { if (own) { Mat m = w.mats[mat]; w.mats.push_back(m); mat = w.mats.size() - 1; } Obj o{}; o.tag = tag; o.mat = mat; o.geo = g; o.n = 1; o.ic = -1; o.whole = true; o.num = {num}; w.objs.push_back(o); return mat; };
  copy("mask", sm, mask, 0, false); int dm = copy("doll", sm, body, 0, true); copy("doll", dm, mask, 1, false); copy("doll", gm[0], far[0], 2, true); copy("doll", gm[1], far[1], 3, true);      // the hero in the yard wears a simpler copy
}
