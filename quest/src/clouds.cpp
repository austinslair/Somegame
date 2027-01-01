#include "clouds.h"
#include <thread>
using std::string;
static float hash(int x, int y, int z, int s) { uint32_t n = x * 374761393u + y * 668265263u + z * 2147483647u + s * 1274126177u; n = (n ^ (n >> 13)) * 1274126177u; n ^= n >> 16; n *= 2654435761u; return ((n ^ (n >> 15)) & 65535) / 65535.f; }
template <class F> static void share4(int n, F f) { std::vector<std::thread> T; for (int k = 0; k < 4; k++) T.emplace_back([=] { for (int i = n * k / 4; i < n * (k + 1) / 4; i++) f(i); }); for (auto& t : T) t.join(); }
// ---- their shapes: heaps of balls on a flat floor, big ones below and smaller ones budding from them, as warm air rises. d: how far each spot is from the nearest cloud
void Clouds::shapes() {
  d.assign(N * H * N, 24); uint32_t seed = 4711; auto rnd = [&] { seed = seed * 1664525u + 1013904223u; return (seed >> 8) / 16777216.f; }; const float S = SIZE / N; struct Ball { V3 c; float r, floor; }; std::vector<Ball> B; std::vector<V3> at;
  for (int k = 0, tries = 0; k < 30 && tries < 900; tries++) {
    V3 c{rnd() * SIZE, 0, rnd() * SIZE}; float R = 20 + 40 * rnd() * rnd() + 8 * rnd(); bool free = true; for (V3 o : at) { float x = std::remainder(o.x - c.x, SIZE), z = std::remainder(o.z - c.z, SIZE); free &= std::hypot(x, z) > (R + o.y) * 1.25f; } if (!free) continue; k++; at.push_back({c.x, R, c.z});
    float base = 10 + 34 * rnd(), turn = rnd() * PI, lx = R * (1.0f + .5f * rnd()), lz = R * .7f, tall = std::min(R * (.55f + .5f * rnd()), 108 - base); size_t from = B.size(); auto put = [&](V3 p, float r) { B.push_back({p, r, base}); };
    for (int i = 0; i < 11; i++) { float a = rnd() * 2 * PI, q = std::sqrt(rnd()) * .85f, x = std::cos(a) * q * lx, z = std::sin(a) * q * lz, r = R * (.30f + .26f * rnd()) * (1.1f - .45f * q); put(c + V3{x * std::cos(turn) - z * std::sin(turn), base + r * .45f + tall * (1 - q * q) * .42f * rnd(), x * std::sin(turn) + z * std::cos(turn)}, r); }
    size_t big = B.size(); for (int i = 0; i < 60; i++) { const Ball m = B[from + (size_t)(rnd() * (i < 34 ? big - from : B.size() - from) * .999f)]; V3 n = norm({rnd() * 2 - 1, rnd() * 1.5f - .35f, rnd() * 2 - 1}); float r = m.r * (.30f + .28f * rnd()); if (r < 2.6f) continue; V3 p = m.c + n * (m.r * .88f); if (p.y + r > 116) continue; put(p, r); } }
  for (const Ball& b : B) { const float M = 24, reach = b.r + M; auto lo = [&](float v) { return (int)std::floor((v - reach) / S); }; auto hi = [&](float v) { return (int)std::ceil((v + reach) / S); };
    for (int z = lo(b.c.z); z <= hi(b.c.z); z++) for (int y = std::max(0, lo(b.c.y)); y <= std::min(H - 1, hi(b.c.y)); y++) for (int x = lo(b.c.x); x <= hi(b.c.x); x++) { V3 p{(x + .5f) * S, (y + .5f) * S, (z + .5f) * S}; float v = std::max(len(p - b.c) - b.r, (b.floor - p.y) * .8f); if (v > M) continue; float& o = d[(((z + N) % N) * H + y) * N + (x + N) % N]; float h = clamp(.5f + .5f * (o - v) / 3, 0, 1); o = std::min(24.f, mix(o, v, h) - 3 * h * (1 - h)); } }
}
float Clouds::gap(V3 p, float t) const { if (d.empty() || !low) return 99; const float S = SIZE / N; int y = (int)std::floor((p.y - LOW) / S); if (y < 0 || y >= H) return 24; auto w = [&](float v) { return ((int)std::floor(v / S) % N + N) % N; }; return d[(w(p.z - t * .9f) * H + y) * N + w(p.x - t * 2)]; }
// ---- the light in them: how much sun gets this deep, and how much sky
void Clouds::light(World& w, V3 sun, int day) {
  if (d.empty()) return; if (px.empty()) px.assign(N * H * N * 4, 255); const float S = SIZE / N; auto at = [this](int x, int y, int z) { return y < 0 || y >= H ? 24.f : d[((z & (N - 1)) * H + y) * N + (x & (N - 1))]; }; auto thick = [](float v) { return clamp(.35f - v / 7, 0, 1); };
  share4(N, [&, this](int z) { for (int y = 0; y < H; y++) for (int x = 0; x < N; x++) { int i = (z * H + y) * N + x; uint8_t* o = &px[i * 4]; o[0] = (uint8_t)(clamp((d[i] + 8) / 32, 0, 1) * 255); if (d[i] > 14) { o[1] = o[2] = 255; continue; }
    float s = 0, u = 0, was = 0; for (float t : {5.f, 11.f, 19.f, 30.f, 46.f, 70.f}) { V3 q = sun * (t / S); s += thick(at((int)std::lround(x + q.x), (int)std::lround(y + q.y), (int)std::lround(z + q.z))) * (t - was); was = t; } was = 0; for (float t : {6.f, 14.f, 28.f, 50.f}) { u += thick(at(x, (int)std::lround(y + t / S), z)) * (t - was) * .6f; if (t < 20) for (int k = 0; k < 4; k++) u += .1f * (t - was) * thick(at(x + (k == 0 ? 3 : k == 1 ? -3 : 0), (int)std::lround(y + t / S * .7f), z + (k == 2 ? 3 : k == 3 ? -3 : 0))); was = t; }
    o[1] = (uint8_t)(clamp(.80f * std::exp(-s * .115f) + .20f * std::exp(-s * .022f), 0, 1) * 255); o[2] = (uint8_t)(clamp(std::exp(-u * .055f), 0, 1) * 255); } });
  glActiveTexture(GL_TEXTURE0); glPixelStorei(GL_UNPACK_ALIGNMENT, 4); glBindTexture(GL_TEXTURE_3D, vol); glTexSubImage3D(GL_TEXTURE_3D, 0, 0, 0, 0, N, H, N, GL_RGBA, GL_UNSIGNED_BYTE, px.data()); cover = day == 2 ? 3.2f : day == 1 ? .4f : 0; w.forget(); if (ok) skies(w, true);
}
// ---- drawing them
static const char* const FIELD = R"(#version 300 es
precision highp float;precision highp int;precision highp sampler3D;uniform sampler3D uVol,uDet;uniform vec3 uSun;uniform vec4 uW;in vec2 u;
// q: where in the field (metres), l: how coarse. x thickness, y sun, z sky, w how far to go before anything can come
vec4 look(vec3 q,float l){vec4 b=textureLod(uVol,vec3(q.x,q.y*8.,q.z)/1024.,0.);float d=b.x*32.-8.+uW.w+max(0.,max(-q.y,q.y-128.));if(d>7.2)return vec4(0.,1.,1.,d-6.2);
float n=textureLod(uDet,q*(27./1024.)+vec3(0.,uW.z,0.),l).r,m=textureLod(uDet,q.zxy*(93./1024.)-vec3(uW.z*2.,0.,0.),l+1.6).r;float f=n*.66+m*.34,e=d+(f-.43)*17.;return vec4(clamp(-e*.32,0.,1.)*smoothstep(0.,7.,q.y),b.y*clamp(1.34-f*1.05,.25,1.1),b.z,0.);}
float L=0.,T=1.;
void fill(vec4 s,float x){float k=1.-exp(-x*s.x);L+=T*k*(s.y*.80+s.z*.20)*(1.-.30*(1.-s.x)*s.y);T*=1.-k;}
)";
// between the towers: one ray for every spot, and what it has met so far is written down at eight depths
static string nearF() {
  string s = string(FIELD) + "uniform mat3 uR;uniform vec3 uC;uniform vec2 uT;"; for (int k = 0; k < 8; k++) s += "layout(location=" + std::to_string(k) + ") out vec4 o" + std::to_string(k) + ";";
  s += R"(
vec3 P,D;float t,far1;
vec4 go(float t1,int n){vec4 o;o.xy=vec2(L,T);t1=min(t1,far1);for(int i=0;i<n;i++){if(t>=t1||T<.02)break;float g=max(max(1.4,t*.020),(t1-t)/float(n-i)*.8);vec3 q=P+D*(t+g*.4);vec4 s=look(q,clamp(log2(t*.012),0.,5.));if(s.w>0.){t+=max(s.w,1.4);continue;}g=min(g,t1-t+.01);s.x*=smoothstep(780.,560.,t);fill(s,g*.095);t+=g;}t=max(t,min(t1,far1));o.zw=vec2(L,T<.02?0.:T);return o;}
void main(){vec3 a=vec3((u*2.-1.)*uT,-1.);float l=length(a);D=a*uR/l;P=uC-vec3(uW.x,58.,uW.y);t=.4;far1=800.*l;float y=abs(D.y)<1e-4?1e-4:D.y,a0=(0.-P.y)/y,a1=(122.-P.y)/y;t=max(t,min(a0,a1));far1=min(far1,max(a0,a1));if(far1<t)far1=t=0.;
#define Z(k) (800.*l*pow(float(k)/8.,2.5))
o0=go(Z(1),4);o1=go(Z(2),10);o2=go(Z(3),12);o3=go(Z(4),14);o4=go(Z(5),14);o5=go(Z(6),14);o6=go(Z(7),12);o7=go(Z(8),12);})";
  return s;
}
// the sky: every way you can look up, laid out on one square
static const char* const SKYF1 = R"(layout(location=0) out vec4 o;
void main(){vec2 p=u*2.-1.,q=vec2(p.x+p.y,p.x-p.y)*.5;vec3 D=normalize(vec3(q.x,max(1.-abs(q.x)-abs(q.y),.0005),q.y));if(D.y<.018){o=vec4(0.,1.,0.,1.);return;}
float t=900./8./D.y,t1=min((900./8.+122.)/D.y,t+900.);vec3 P=vec3(-uW.x*.6,-900./8.,-uW.y*.6);float g=max(1.6,(t1-t)/90.);for(int i=0;i<110;i++){if(t>=t1||T<.015)break;vec3 r=P+D*(t+g*.4);vec4 s=look(r+vec3(0.,(textureLod(uDet,vec3(r.xz*(3./8192.),.3).xzy,0.).r-.42)*14.,0.),0.);if(s.w>0.){t+=max(s.w,g);continue;}s.x=max(0.,s.x-textureLod(uDet,r*(251./1024.),0.).r*.50*(1.-s.x));fill(s,g*.13);t+=g;}
float h=smoothstep(.020,.12,D.y);o=vec4(L*h,mix(1.,T<.02?0.:T,h),0.,1.);})";
const char* const CLOUDS = R"(uniform highp sampler2DArray uVeil,uDeck;uniform vec4 uDk;
// what is between you and a spot: x light sent back, y how much still comes through. a: the spot in front of your head
mediump vec2 veil(vec3 a){float z=max(-a.z,.01),s=min(8.*pow(min(z/800.,1.),.4),7.999),k=floor(s);mediump float e=s-k;mediump vec4 q=texture(uVeil,vec3(clamp(a.xy/z/uRT.xy*.5+.5,vec2(.002),vec2(.998)),k));return mix(q.xy,q.zw,e);}
mediump vec2 deck(vec3 d){d/=abs(d.x)+abs(d.z)+max(d.y,.0005);vec2 p=vec2(d.x+d.z,d.x-d.z)*.5+.5;return mix(textureLod(uDeck,vec3(p,uDk.x),0.).xy,textureLod(uDeck,vec3(p,uDk.y),0.).xy,uDk.z);}
)";
// all the air between you and a spot D away at height y. The clouds begin at 58 m: while you and the spot are well below there is nothing of them between you, and close by nothing of the haze
const char* const THROUGH = R"(
mediump vec3 through(mediump vec3 c,mediump vec3 v,float D,float y,vec3 a){
#ifndef CLOSE
float d=D-25.,h=max(y,cameraPosition.y);if(d>0.){mediump float k=exp(-d*((d*3.6e-7+.00030)*uHaze.x/(1.+uHaze.y*max(y+cameraPosition.y,0.))+uRain*.0013));      // thicker low down than over the roofs
c=mix(sky(vec3(v.x,max(v.y,0.),v.z)),c,k);}
#endif
#ifndef LOW
if(h>46.)c=misted(c,v,mix(vec2(0.,1.),veil(a),smoothstep(46.,58.,h)));
#endif
return c+shafts(v,a);}
)";
const char* const HAZE = R"(
vec3 hazed(vec3 c,vec3 P){float h=max(P.y,cameraPosition.y);if(h<46.)return c;vec2 q=mix(vec2(0.,1.),veil(uRV*(P-uRC)),smoothstep(46.,58.,h));return c*q.y+uSunCol*q.x*.38+uAmb*(.40*(1.-q.y)+.22*q.x);}
)";
void Clouds::start(World& w) {
  GLint most = 0; glGetIntegerv(GL_MAX_DRAW_BUFFERS, &most); shapes(); const int M = 64; std::vector<uint8_t> n(M * M * M);
  share4(M, [&n](int z) { const int M = 64; auto cells = [](float X, float Y, float Z, int f, int s) { int i = (int)X, j = (int)Y, k = (int)Z; float m = 9; for (int c = -1; c < 2; c++) for (int b = -1; b < 2; b++) for (int a = -1; a < 2; a++) { int p = (i + a + f) % f, q = (j + b + f) % f, r = (k + c + f) % f; float x = i + a + hash(p, q, r, s) - X, y = j + b + hash(p, q, r, s + 1) - Y, z = k + c + hash(p, q, r, s + 2) - Z; m = std::min(m, x * x + y * y + z * z); } return std::sqrt(m); };
    for (int y = 0; y < M; y++) for (int x = 0; x < M; x++) { float X = (x + .5f) / M, Y = (y + .5f) / M, Z = (z + .5f) / M, v = cells(X * 4, Y * 4, Z * 4, 4, 5) * .58f + cells(X * 9, Y * 9, Z * 9, 9, 15) * .28f + cells(X * 18, Y * 18, Z * 18, 18, 25) * .14f; n[(z * M + y) * M + x] = (uint8_t)(clamp((v - .12f) * 1.25f, 0, 1) * 255); } });
  auto tex = [](GLenum t, GLenum wrap, bool mip) { GLuint o; glGenTextures(1, &o); glActiveTexture(GL_TEXTURE0); glBindTexture(t, o); glTexParameteri(t, GL_TEXTURE_MAG_FILTER, GL_LINEAR); glTexParameteri(t, GL_TEXTURE_MIN_FILTER, mip ? GL_LINEAR_MIPMAP_NEAREST : GL_LINEAR); for (GLenum p : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T, GL_TEXTURE_WRAP_R}) glTexParameteri(t, p, wrap); return o; };
  det = tex(GL_TEXTURE_3D, GL_REPEAT, true); glPixelStorei(GL_UNPACK_ALIGNMENT, 1); glTexStorage3D(GL_TEXTURE_3D, 7, GL_R8, M, M, M); glTexSubImage3D(GL_TEXTURE_3D, 0, 0, 0, 0, M, M, M, GL_RED, GL_UNSIGNED_BYTE, n.data()); glGenerateMipmap(GL_TEXTURE_3D);
  vol = tex(GL_TEXTURE_3D, GL_REPEAT, false); glTexParameteri(GL_TEXTURE_3D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE); glTexStorage3D(GL_TEXTURE_3D, 1, GL_RGBA8, N, H, N);
  auto sh = [](GLenum t, const string& s) { GLuint o = glCreateShader(t); const char* c = s.c_str(); glShaderSource(o, 1, &c, nullptr); glCompileShader(o); GLint k; glGetShaderiv(o, GL_COMPILE_STATUS, &k); if (!k) { char l[900]; glGetShaderInfoLog(o, 900, nullptr, l); LOG("clouds: %s", l); } return o; }; GLint fine = 1;
  for (int k = 0; k < 2; k++) { GLuint p = prog[k] = glCreateProgram(), a = sh(GL_VERTEX_SHADER, "#version 300 es\nout vec2 u;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);u=p*.5+.5;gl_Position=vec4(p,0.,1.);}"), b = sh(GL_FRAGMENT_SHADER, k ? string(FIELD) + SKYF1 : nearF()); glAttachShader(p, a); glAttachShader(p, b); glLinkProgram(p); glDeleteShader(a); glDeleteShader(b); GLint q; glGetProgramiv(p, GL_LINK_STATUS, &q); fine &= q; }
  GLint was; glGetIntegerv(GL_FRAMEBUFFER_BINDING, &was); glGenVertexArrays(1, &none); auto done = [&] { if (glCheckFramebufferStatus(GL_FRAMEBUFFER) != GL_FRAMEBUFFER_COMPLETE) { LOG("clouds: no picture"); fine = 0; } glClearColor(0, 1, 0, 1); glClear(GL_COLOR_BUFFER_BIT); }; glDisable(GL_SCISSOR_TEST);
  for (int k = 0; k < 2; k++) { veil[k] = tex(GL_TEXTURE_2D_ARRAY, GL_CLAMP_TO_EDGE, false); glTexStorage3D(GL_TEXTURE_2D_ARRAY, 1, GL_RGBA8, RES, RES, 8); glGenFramebuffers(1, &veilFb[k]); glBindFramebuffer(GL_FRAMEBUFFER, veilFb[k]); GLenum at[8]; for (int i = 0; i < 8; i++) at[i] = i < most ? GL_COLOR_ATTACHMENT0 + i : GL_NONE; for (int i = 0; i < std::min(8, (int)most); i++) glFramebufferTextureLayer(GL_FRAMEBUFFER, at[i], veil[k], 0, i); glDrawBuffers(std::min(8, (int)most), at); done(); }
  sky = tex(GL_TEXTURE_2D_ARRAY, GL_CLAMP_TO_EDGE, false); glTexStorage3D(GL_TEXTURE_2D_ARRAY, 1, GL_RG8, SKY, SKY, 3); glGenFramebuffers(3, skyFb); for (int k = 0; k < 3; k++) { glBindFramebuffer(GL_FRAMEBUFFER, skyFb[k]); glFramebufferTextureLayer(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, sky, 0, k); done(); }
  glBindFramebuffer(GL_FRAMEBUFFER, was); w.named["uVeil"] = veil[0]; w.named["uDeck"] = sky; ok = fine && most >= 8; if (!ok) LOG("clouds: not on this chip"); w.forget();
}
void Clouds::bind(World& w, GLuint p) {
  glUseProgram(p); auto at = [&](const char* n) { return glGetUniformLocation(p, n); }; glUniform1i(at("uVol"), 0); glUniform1i(at("uDet"), 1); glActiveTexture(GL_TEXTURE1); glBindTexture(GL_TEXTURE_3D, det); glActiveTexture(GL_TEXTURE0); glBindTexture(GL_TEXTURE_3D, vol); float t = w.g.uTime; glUniform4f(at("uW"), std::fmod(t * 2, 5 * SIZE), std::fmod(t * .9f, 5 * SIZE), std::fmod(t * .006f, 1.f), cover + (OVER - cover) * rain); glUniform3f(at("uSun"), w.g.uSun.x, w.g.uSun.y, w.g.uSun.z); glDisable(GL_DEPTH_TEST); glDisable(GL_BLEND); glDisable(GL_CULL_FACE); glBindVertexArray(none);
}
void Clouds::air(World& w, const float* R, V3 C, float tx, float ty, int part, int parts) {      // one strip of it after the other
  if (!ok) return; glBindFramebuffer(GL_FRAMEBUFFER, veilFb[back]); glViewport(0, 0, RES, RES); glEnable(GL_SCISSOR_TEST); glScissor(0, RES * part / parts, RES, RES * (part + 1) / parts - RES * part / parts); bool last = part == parts - 1;
  if (!low) { const float e[4] = {0, 1, 0, 1}; for (int i = 0; i < 8; i++) glClearBufferfv(GL_COLOR, i, e); } else { GLuint p = prog[0]; bind(w, p); glUniformMatrix3fv(glGetUniformLocation(p, "uR"), 1, false, R); glUniform3f(glGetUniformLocation(p, "uC"), C.x, C.y, C.z); glUniform2f(glGetUniformLocation(p, "uT"), tx, ty); glDrawArrays(GL_TRIANGLES, 0, 3); }
  glDisable(GL_SCISSOR_TEST); if (last) { w.named["uVeil"] = veil[back]; back = 1 - back; } glBindVertexArray(0);
}
void Clouds::skies(World& w, bool all) {      // a small piece of the next sky in every frame, while the last two are mixed: it drifts and changes, and nobody sees it being made
  if (!ok) return; GLint was, vp[4]; glGetIntegerv(GL_FRAMEBUFFER_BINDING, &was); glGetIntegerv(GL_VIEWPORT, vp); glViewport(0, 0, SKY, SKY); bind(w, prog[1]);
  if (all) { for (int k : {a, b}) { glBindFramebuffer(GL_FRAMEBUFFER, skyFb[k]); glDisable(GL_SCISSOR_TEST); glDrawArrays(GL_TRIANGLES, 0, 3); } tile = 0; }
  else { glBindFramebuffer(GL_FRAMEBUFFER, skyFb[c]); glEnable(GL_SCISSOR_TEST); glScissor(tile % 8 * (SKY / 8), tile / 8 * (SKY / 32), SKY / 8, SKY / 32); glDrawArrays(GL_TRIANGLES, 0, 3); glDisable(GL_SCISSOR_TEST); if (++tile == TILES) { tile = 0; int o = a; a = b; b = c; c = o; } }
  fade[0] = a; fade[1] = b; fade[2] = (float)tile / TILES; glBindVertexArray(0); glUseProgram(0); glBindFramebuffer(GL_FRAMEBUFFER, was); glViewport(vp[0], vp[1], vp[2], vp[3]); w.forget();
}
