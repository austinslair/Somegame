// The water: rivers and harbour. A net of rings round you that really rises and falls close by, and over it a picture of small waves in three sizes.
// What it knows of the city is one small map: how far the shore is, and how high the houses stand, so they lie in the water upside down
#include "proto.h"
using std::string; extern const char *const RAYS, *const CLOUDS, *const THROUGH;
static const char* const SEAV = R"(in vec3 position;uniform mat4 uLight[3];uniform mat3 uRV;uniform vec3 uRC;uniform vec3 uCam;uniform vec4 uAir;uniform float uTime;uniform float uSea;uniform highp sampler2D uShore;
out highp vec3 vP;out highp vec3 vA;out highp vec3 vS;out highp vec2 vD;
void main(){vec3 P=vec3(uCam.x+position.x,uSea,uCam.z+position.z);float r=length(position.xz),k=.55+1.15*uAir.z,y=0.;vec2 s=vec2(0.);
float d=textureLod(uShore,vec2((P.x+1000.)/3744.,(P.z+1264.)/4064.),0.).r*32.-4.;k*=.45+.55*smoothstep(0.,14.,d);      // calmer under the quays
#define W(X,Z,L,A,V) {float q=6.2832/L,f=(P.x*X+P.z*Z)*q-uTime*V*q,m=A*k*(1.-smoothstep(3.*L,7.*L,r));y+=m*sin(f);s+=vec2(X,Z)*(m*q*cos(f));}
W(.80,.60,27.,.115,5.1)W(.96,-.28,15.,.075,4.0)W(.35,.94,9.3,.050,3.2)W(.99,.14,6.1,.032,2.6)
P.y+=y;vP=P;vD=s;vS=(uLight[1]*vec4(P+vec3(0.,.3,0.),1.)).xyz*.5+.5;vA=uRV*(P-uRC);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);})";
static const char* const SEAF = R"(uniform highp sampler2DShadow uDepth;uniform highp sampler2D uShore;uniform mediump sampler2D uWave;uniform vec4 uAir;in highp vec3 vP;in highp vec3 vA;in highp vec3 vS;in highp vec2 vD;)" LAMPS R"(
highp vec2 on(highp vec2 p){return vec2((p.x+1000.)/3744.,(p.y+1264.)/4064.);}
void main(){highp vec3 V=vP-cameraPosition;highp float D=length(V);mediump vec3 v=V/D,S=uSun,SC=uSunCol;highp vec2 p=vP.xz;mediump float gust=uAir.z,night=1.-smoothstep(.30,1.2,SC.r),dusk=S.y<.4?1.:0.;
highp vec4 m=texture(uShore,on(p));highp float d=m.r*32.-4.;
// ripples in three sizes, each running its own way
mediump vec4 a=texture(uWave,p/41.+uTime*vec2(-.031,-.019)),b=texture(uWave,vec2(p.x*.83+p.y*.56,p.y*.83-p.x*.56)/14.3+uTime*vec2(-.052,.021)),e=texture(uWave,vec2(p.x*.42-p.y*.91,p.y*.42+p.x*.91)/4.1+uTime*vec2(.060,-.105));
mediump float open=.40+.60*smoothstep(0.,12.,d),st=(.30+.62*gust)*open,far=smoothstep(30.,700.,D);mediump vec2 A=a.xy*2.-1.,B=b.xy*2.-1.,E=e.xy*2.-1.,s=vD+(A*.34+vec2(B.x*.83-B.y*.56,B.y*.83+B.x*.56)*.36+vec2(E.x*.42+E.y*.91,E.y*.42-E.x*.91)*.26)*st;
mediump vec3 n=normalize(vec3(-s.x,1.,-s.y));highp float rough=.020+.030*st+.16*far*(.6+.6*gust);      // what is too small to see from here still spreads the light
mediump float c0=max(-dot(v,n),0.);c0=sqrt(c0*c0+rough*rough);mediump float F=1.-c0;F=.02+.98*F*F*F*F*F*(1.-.30*far);
mediump vec3 r=reflect(v,n);r.y=abs(r.y)+.015+.10*far;r=normalize(r);
mediump vec3 R=sky(r);mediump float ck=.65*smoothstep(15.,150.,D);if(ck>.02){mediump vec3 rc=reflect(v,normalize(vec3(-s.x*.30,1.,-s.y*.30)));rc.y=abs(rc.y)+.03;mediump vec2 cl=deck(normalize(rc));R=R*mix(1.,cl.y,ck)+cl.x*ck;}
// the city in the water: a ray back over the roofs in five steps
highp vec2 h=r.xz;highp float up=r.y,wall=0.,hy=0.,ht=0.;highp vec2 hp=p;
#define GO(T,L) if(wall<.98){highp vec2 q=p+h*(T);highp float g=textureLod(uShore,on(q),L).g*254.,o=up*(T),w=smoothstep(-.6-o*.10,.9+o*.10,g-o)*smoothstep(1.,3.5,g);if(w>wall){wall=w;hy=o;ht=T;hp=q;}}
GO(4.,0.)GO(16.,0.)GO(50.,0.)if(D<900.){GO(130.,1.)GO(330.,2.)}
mediump vec3 bl=mix(vec3(.13,.115,.10),vec3(.25,.235,.225),smoothstep(3.,9.,hy))*(uAmb*.85+uBounce*.4+SC*.13);
if(night+dusk>0.&&hy>4.5){mediump float on_=textureLod(uWave,vec2(dot(hp,vec2(h.y,-h.x)/max(length(h),.01))*.006,hy*.004),3.).z;bl+=mix(vec3(1.,.62,.28),vec3(.95,.84,.66),smoothstep(.3,.8,on_))*((.05+.95*smoothstep(.45,.80,on_))*mix(.22,.34,night));}
R=mix(R,mix(bl,sky(vec3(v.x,.02,v.z)),1.-exp(-ht*.0011)),wall*.92);
// what you see of the water itself: green where it is thin, sand under it at the beach
mediump float sh=1.;sh=texture(uDepth,vS);if(vS.y<.6667||abs(vS.x-.5)>.5||vS.y>1.)sh=1.;
mediump vec3 lit=uAmb*.9+SC*(.24+.30*sh),deep=mix(vec3(.013,.030,.034),vec3(.022,.052,.049),clamp(b.z*.8+a.z*.5-.1,0.,1.));mediump float beach=step(.5,m.b);
deep=mix(vec3(.050,.082,.062),deep,smoothstep(0.,9.,d));if(beach>.5)deep=mix(vec3(.21,.18,.12),mix(vec3(.045,.115,.10),deep,1.-exp(-max(d,0.)*.10)),1.-exp(-max(d,0.)*.42));
mediump vec3 c=mix(deep*lit,R,F);
c+=vec3(.020,.075,.060)*SC*(sh*max(a.z*.5+b.z*.5-.42,0.)*pow(max(dot(vec3(v.x,0.,v.z),vec3(S.x,0.,S.z)),0.),3.));      // light through the crests
// the sun, broken into sparks
mediump vec3 H=normalize(S-v);highp vec2 t=H.xz/max(H.y,.05)+s;highp float w2=.0011+.0034*st+.020*far*far+.0025*far,g=exp(-dot(t,t)/(2.*w2))/w2;mediump float spark=mix(.15+1.7*smoothstep(.50,.85,e.z),1.,far);
c+=SC*min(g*.0105*F*8.*spark,mix(3.2,7.,far))*sh;
#define AT(q) texture(uLamps,on(q)).r
if(night+dusk>0.){highp float T=min(12./max(up,.05),150.);mediump float l=AT(p+h*T),l2=AT(p+h*(T*.6));l=l*l+.5*l2*l2;c+=vec3(1.,.62,.30)*(l*F*mix(.5,3.2,night));}
// foam: it laps at the walls, runs up the sand, and breaks off the crests when it blows
mediump float lap=sin(uTime*.9+p.x*.21+p.y*.17+a.z*5.),fo=e.w*.55+b.w*.6,edge=beach>.5?1.6+1.3*lap:.35+.30*lap*(.4+gust),f=smoothstep(edge+1.1,edge-.2,d+(fo-.55)*2.2)*step(-3.9,d)*smoothstep(.30,.62,fo)*(beach>.5?1.:.60);
if(beach>.5){highp float q=d-6.5-2.5*sin(uTime*.33+p.x*.031)+(b.z-.5)*3.;f=max(f,smoothstep(1.5,0.,abs(q))*smoothstep(.42,.74,fo)*.9);}
f=max(f,smoothstep(.70,.98,a.z*.72+b.z*.40+gust*.24-.08)*smoothstep(.35,.75,fo)*smoothstep(.45,.95,gust)*open*(1.-.6*far)*.75);
c=mix(c,vec3(.80,.84,.84)*(uAmb*.95+uBounce*.3+SC*(.62*sh+.08)*max(S.y,.25))+lamps(vP,vec3(0.,1.,0.))*.5,f*.9);
frag=outc(vec4(fine(tone(through(c,v,D,vP.y,vA))),1.));})";
void Proto::putSea(World& w, std::vector<uint8_t>& geo) {
  auto keep = [](std::vector<uint8_t>& to, const void* d, size_t n) { while (to.size() % 16) to.push_back(0); int o = to.size(); to.insert(to.end(), (const uint8_t*)d, (const uint8_t*)d + n); return o; }; string vs = string(HEAD) + SEAV, fs = string(HEAD) + LOOK + RAYS + CLOUDS + THROUGH + SEAF; Prog p{}; p.vo = keep(w.dat, vs.data(), vs.size()); p.vl = vs.size(); p.fo = keep(w.dat, fs.data(), fs.size()); p.fl = fs.size(); w.progs.push_back(p); w.mats.push_back(Mat{(int)w.progs.size() - 1, 0, 0, 1, 1, 0});
  std::vector<V3> v{{0, 0, 0}}; std::vector<uint16_t> ix; const int K = 72; float r = .7f; int rings = 0; for (; r < 9000; r *= 1.092f, rings++) for (int k = 0; k < K; k++) { const float a = (k + (rings & 1) * .5f) * 2 * PI / K; v.push_back({std::cos(a) * r, 0, std::sin(a) * r}); }
  for (int k = 0; k < K; k++) for (int q : {0, 1 + (k + 1) % K, 1 + k}) ix.push_back(q); for (int j = 0; j + 1 < rings; j++) for (int k = 0; k < K; k++) { const int a = 1 + j * K, b = a + K, k1 = (k + 1) % K; if (j & 1) for (int q : {a + k, a + k1, b + k1, a + k, b + k1, b + k}) ix.push_back(q); else for (int q : {a + k, a + k1, b + k, a + k1, b + k1, b + k}) ix.push_back(q); }
  const int n = v.size() * sizeof(V3), vo = keep(geo, v.data(), n), io = keep(geo, ix.data(), ix.size() * 2); Geo G{'H', io, (int)ix.size(), (int)v.size()}; G.a = {{0, 3, 'f', sizeof(V3), vo, n, 0}}; w.geos.push_back(G); Obj o{}; o.tag = "sea"; o.mat = w.mats.size() - 1; o.geo = w.geos.size() - 1; o.order = 0; o.inst = 0; o.n = 1; o.ic = -1; o.whole = o.on = true; o.lay = 1; w.objs.push_back(o); LOG("the sea: %zu triangles", ix.size() / 3);
}
void Proto::startSea(World& w) {
  // small waves: many of them on top of each other, most running the same way; the picture goes on at its edges. xy: how steep, z: how high, w: foam
  { const int N = 256; std::vector<float> h(N * N), sx(N * N), sy(N * N); uint32_t dice = 77; auto rnd_ = [&] { dice = dice * 1664525u + 1013904223u; return (dice >> 8) / 16777216.f; }; float tab[N]; for (int i = 0; i < N; i++) tab[i] = std::sin(i * 2 * PI / N);
    for (int k = 0; k < 46; k++) { const float L = 2 + 22 * std::pow(rnd_(), 1.5f), a = (rnd_() + rnd_() + rnd_() - 1.5f) * 1.35f; const int fx = (int)std::lround(L * std::cos(a)), fy = (int)std::lround(L * std::sin(a)); if (!fx && !fy) continue; const float l = std::sqrt((float)(fx * fx + fy * fy)), A = std::pow(l, -1.25f); const int ph = (int)(rnd_() * N); for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) { const int q = (fx * x + fy * y + ph) & (N - 1); const float s = tab[q], c = tab[(q + N / 4) & (N - 1)]; float& H = h[y * N + x]; H += A * s; sx[y * N + x] += A * fx * c; sy[y * N + x] += A * fy * c; } }
    float e = 0, g = 0; for (int i = 0; i < N * N; i++) e += h[i] * h[i], g += sx[i] * sx[i] + sy[i] * sy[i]; e = std::sqrt(e / (N * N)); g = std::sqrt(g / (N * N)); auto cell = [&](float X, float Y, int f) { const int i = (int)X, j = (int)Y; float m1 = 9, m2 = 9; for (int b = -1; b < 2; b++) for (int a = -1; a < 2; a++) { const int p = (i + a + f) % f, q = (j + b + f) % f; uint32_t n = p * 374761393u + q * 668265263u + f * 977u; n = (n ^ (n >> 13)) * 1274126177u; const float x = i + a + ((n >> 4) & 1023) / 1023.f - X, y = j + b + ((n >> 16) & 1023) / 1023.f - Y, d = std::sqrt(x * x + y * y); if (d < m1) m2 = m1, m1 = d; else m2 = std::min(m2, d); } return m2 - m1; };
    std::vector<uint8_t> px(N * N * 4); for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) { const int i = y * N + x; auto put = [&](int k, float v) { px[i * 4 + k] = (uint8_t)(clamp(v, 0, 1) * 255 + .5f); }; const float X = (float)x / N, Y = (float)y / N, z = h[i] / e; put(0, .5f + .5f * sx[i] / g * .40f); put(1, .5f + .5f * sy[i] / g * .40f); put(2, .5f + z * .19f); const float wx = z * .06f, web = 1 - std::min(1.f, 2.6f * cell(X * 9 + 1 + wx, Y * 9 + 1 + wx, 9)), fine_ = 1 - std::min(1.f, 2.4f * cell(X * 23 + 1, Y * 23 + 1, 23)); put(3, web * .62f + fine_ * .38f + z * .06f); }
    GLuint t; glActiveTexture(GL_TEXTURE0); glGenTextures(1, &t); glBindTexture(GL_TEXTURE_2D, t); glPixelStorei(GL_UNPACK_ALIGNMENT, 4); glTexStorage2D(GL_TEXTURE_2D, 9, GL_RGBA8, N, N); glTexSubImage2D(GL_TEXTURE_2D, 0, 0, 0, N, N, GL_RGBA, GL_UNSIGNED_BYTE, px.data()); glGenerateMipmap(GL_TEXTURE_2D); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR); for (GLenum q : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(GL_TEXTURE_2D, q, GL_REPEAT); w.named["uWave"] = t; }
  // the map: r how far the shore is (4 m inland to 28 m out), g how high the land and what stands on it are above the water, b whether that shore is a beach
  { const int N = 1024; const float cx = Map::W / N, cz = Map::H / N; std::vector<float> dist(N * N, 28); std::vector<uint8_t> px(N * N * 4), high(N * N), sand(N * N); for (int j = 0; j < N; j++) for (int i = 0; i < N; i++) if (map.at(Map::X0 + (i + .5f) * cx, Map::Z0 + (j + .5f) * cz) >= 0) high[j * N + i] = 4;
    auto side = [&](V3 a, V3 b, bool beach) { const float m = 30; const int i0 = std::max(0, (int)((std::min(a.x, b.x) - m - Map::X0) / cx)), i1 = std::min(N - 1, (int)((std::max(a.x, b.x) + m - Map::X0) / cx)), j0 = std::max(0, (int)((std::min(a.z, b.z) - m - Map::Z0) / cz)), j1 = std::min(N - 1, (int)((std::max(a.z, b.z) + m - Map::Z0) / cz)); const V3 e = b - a; const float l = dot(e, e); for (int j = j0; j <= j1; j++) for (int i = i0; i <= i1; i++) { const V3 p{Map::X0 + (i + .5f) * cx, 0, Map::Z0 + (j + .5f) * cz}; const float t = l > 0 ? clamp(dot(p - a, e) / l, 0, 1) : 0, d = len(p - a - e * t); float& o = dist[j * N + i]; if (d < o) o = d, sand[j * N + i] = beach; } };
    for (auto& e : edges) side(e.a, e.b, false); { const V3 a{BEACH0, 0, BEACHZ + 19.2f}, b{BEACH1, 0, BEACHZ + 19.2f}; side(a, b, true); }
    for (size_t i = 0; i + 5 < solid.size(); i += 6) { const float* b = &solid[i]; if (b[1] > 4 || b[4] < 2 || b[3] - b[0] < 1.5f || b[5] - b[2] < 1.5f) continue; const int i0 = std::max(0, (int)std::ceil((b[0] - Map::X0) / cx - .5f)), i1 = std::min(N - 1, (int)std::floor((b[3] - Map::X0) / cx - .5f)), j0 = std::max(0, (int)std::ceil((b[2] - Map::Z0) / cz - .5f)), j1 = std::min(N - 1, (int)std::floor((b[5] - Map::Z0) / cz - .5f)); const uint8_t t = (uint8_t)std::min(254.f, b[4] + 4); for (int j = j0; j <= j1; j++) for (int q = i0; q <= i1; q++) high[j * N + q] = std::max(high[j * N + q], t); }
    for (int j = 0; j < N; j++) for (int i = 0; i < N; i++) { const int k = j * N + i; const V3 p{Map::X0 + (i + .5f) * cx, 0, Map::Z0 + (j + .5f) * cz}; const bool dry = high[k] >= 4 || (p.x > BEACH0 && p.x < BEACH1 && p.z > BEACHZ - 2 && p.z < BEACHZ + 19.2f); px[k * 4] = (uint8_t)(clamp(((dry ? -dist[k] : dist[k]) + 4) / 32, 0, 1) * 255 + .5f); px[k * 4 + 1] = high[k]; px[k * 4 + 2] = sand[k] ? 255 : 0; px[k * 4 + 3] = 255; }
    GLuint t; glActiveTexture(GL_TEXTURE0); glGenTextures(1, &t); glBindTexture(GL_TEXTURE_2D, t); glPixelStorei(GL_UNPACK_ALIGNMENT, 4); glTexStorage2D(GL_TEXTURE_2D, 4, GL_RGBA8, N, N); glTexSubImage2D(GL_TEXTURE_2D, 0, 0, 0, N, N, GL_RGBA, GL_UNSIGNED_BYTE, px.data()); glGenerateMipmap(GL_TEXTURE_2D); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_NEAREST); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR); for (GLenum q : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(GL_TEXTURE_2D, q, GL_CLAMP_TO_EDGE); w.named["uShore"] = t; }
  w.forget();
}
