#include "proto.h"
using std::string;
static const V3 GREY{.15f, .16f, .175f}, PALE{.27f, .27f, .265f}, DARK{.06f, .068f, .08f}, ORANGE{.62f, .17f, .02f}, BLUE{.035f, .11f, .24f}, TEAL{.025f, .15f, .14f}, SAND{.27f, .185f, .1f};
constexpr float AVE = 90, STR = 75, BW = 33, BD = 28.5f;   // avenues every 90 m, streets every 75; half a block, so avenues are 24 m wide and streets 18

// ------------------------------------------------------------------ the plan
void Proto::add(float x0, float x1, float y0, float y1, float z0, float z1, V3 col) { all.push_back({{(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2}, {x1 - x0, y1 - y0, z1 - z0}, col, 0, 0}); for (float v : {x0, y0, z0, x1, y1, z1}) solid.push_back(v); }
// one building: walls, perhaps a narrower top, a parapet round each roof, and something standing on it
void Proto::house(float x0, float x1, float z0, float z1, float h, V3 col) {
  float y = 0; int tiers = h > 95 ? 3 : h > 50 && rnd() < .6f ? 2 : 1; for (int t = 0; t < tiers; t++) {
    float top = t == tiers - 1 ? h : y + (h - y) * (.5f + .15f * rnd()); add(x0, x1, y, top, z0, z1, col); const float w = .4f, k = 1; V3 rim = col * .55f;
    add(x0, x1, top, top + k, z0, z0 + w, rim); add(x0, x1, top, top + k, z1 - w, z1, rim); add(x0, x0 + w, top, top + k, z0 + w, z1 - w, rim); add(x1 - w, x1, top, top + k, z0 + w, z1 - w, rim);
    y = top; float in = std::min(6.f, std::min(x1 - x0, z1 - z0) * .17f); if (t < tiers - 1) { x0 += in; x1 -= in; z0 += in; z1 -= in; } }
  float cx = mix(x0, x1, .35f + .3f * rnd()), cz = mix(z0, z1, .35f + .3f * rnd()), r = std::min(x1 - x0, z1 - z0) * .14f; add(cx - r, cx + r, y, y + 3.2f, cz - r, cz + r, DARK); if (h > 95) add(cx - .3f, cx + .3f, y + 3.2f, y + 22, cz - .3f, cz + .3f, ORANGE);   // a mast to web round
}
void Proto::block(float cx, float cz, int i, int j) {
  float d = std::hypot(cx, cz) / 560, x0 = cx - BW, x1 = cx + BW, z0 = cz - BD, z1 = cz + BD; auto H = [&] { return std::round(22 + (1 - std::min(1.f, d)) * 75 * (.45f + .55f * rnd()) + 28 * rnd()); }; static const V3 C[] = {GREY, PALE, SAND, GREY, BLUE, PALE, TEAL}; auto col = [&] { return C[(int)(rnd() * 6.99f)]; };
  if (i == 1 && j == 0) { // the tall one: you can see it from everywhere
    float in = 0; float y[] = {0, 40, 95, 150, 200, 240}; for (int t = 0; t < 5; t++) { add(x0 + in, x1 - in, y[t], y[t + 1], z0 + in, z1 - in, t & 1 ? PALE : GREY); in += 4.5f; } add(cx - .6f, cx + .6f, 240, 285, cz - .6f, cz + .6f, ORANGE); return; }
  switch ((int)(rnd() * 5)) {
    case 0: house(x0, x1, z0, z1, H(), col()); break;                                                                                   // the whole block
    case 1: { float m = cx + (rnd() - .5f) * 16; house(x0, m - 3, z0, z1, H(), col()); house(m + 3, x1, z0, z1, H(), col()); break; }       // two with an alley between
    case 2: { float m = cx + (rnd() - .5f) * 12, n = cz + (rnd() - .5f) * 10; house(x0, m - 2.5f, z0, n - 2.5f, H(), col()); house(m + 2.5f, x1, z0, n - 2.5f, H(), col()); house(x0, m - 2.5f, n + 2.5f, z1, H(), col()); house(m + 2.5f, x1, n + 2.5f, z1, H(), col()); break; }
    case 3: { // a gate: two legs and a slab over them, to swing through
      float h = std::max(55.f, H()), a = std::round(h * .55f); V3 c = col(); add(x0, x0 + 14, 0, a, z0, z1, c); add(x1 - 14, x1, 0, a, z0, z1, c); add(x0, x1, a, h, z0, z1, c); add(cx - 4, cx + 4, h, h + 4, cz - 4, cz + 4, DARK); break; }
    default: { float a = H() * .6f, b = H(); V3 c = col(); house(x0, x1, z0, cz - 6, b, c); house(x0, x0 + 20, cz - 6, z1, std::max(14.f, a), c); break; }   // an L with an open court
  }
}
// The yard in the middle: one of each thing worth testing
void Proto::yard() {
  auto post = [&](float x, float z, float w, float h, V3 c) { add(x - w / 2, x + w / 2, 0, h, z - w / 2, z + w / 2, c); };
  for (float z : {-50.f, 50.f}) { post(-30, z, 1.4f, 34, ORANGE); post(30, z, 1.4f, 34, ORANGE); add(-30.7f, 30.7f, 34, 35.2f, z - .6f, z + .6f, ORANGE); }          // gantries: a beam to swing from
  for (int k = 0; k < 6; k++) post(-70, -40 + k * 16.f, .4f, 8 + k * 4.f, TEAL);                                                                          // poles, each taller
  { float x = 45; for (float h : {.5f, 1.f, 1.5f, 2.f, 3.f, 4.f, 6.f, 9.f}) { add(x, x + 4, 0, h, -24, -20, BLUE); x += 5; } }                                  // steps up
  add(-62, -61, 0, 14, -30, 30, SAND); add(-55, -54, 0, 14, -30, 30, SAND);                                                                               // two walls to run along, and to jump between
  for (float x : {44.f, 54.f}) for (float z : {20.f, 23.f}) add(x - .06f, x + .06f, 0, 2.5f, z - .06f, z + .06f, ORANGE); for (float z : {20.f, 23.f}) add(43.94f, 54.06f, 2.5f, 2.6f, z - .05f, z + .05f, ORANGE); for (int k = 0; k < 9; k++) { float x = 45 + k; add(x - .03f, x + .03f, 2.52f, 2.58f, 20.05f, 22.95f, PALE); }   // bars to hang from
  add(60, 78, 5.6f, 6, 16, 34, GREY); for (float x : {60.f, 77.f}) for (float z : {16.f, 33.f}) add(x, x + 1, 0, 5.6f, z, z + 1, GREY);                              // a deck: tie webs under it, throw things on it
  add(1.55f, 2.45f, 0, .3f, 20.05f, 20.95f, DARK);   // what the figure in the yard stands on
  auto thing = [&](int k, float x, float z, float y = 0) { for (float v : {(float)k, x, z, y, rnd() * .6f}) loose.push_back(v); };
  for (int k = 0; k < 4; k++) thing(0, 10 + k * 1.6f, 6); thing(0, 11, 8.4f); thing(0, 13.5f, 8.4f); for (int k = 0; k < 3; k++) { thing(1, 18 + k * 1.4f, 6); thing(2, 18 + k * 1.4f, 9); thing(3, 10 + k * 1.2f, 11); thing(4, 14 + k * .8f, 11); thing(5, 18 + k * 1.2f, 12); }
}
void Proto::layout() {
  all.push_back({{0, -3, 0}, {LAND * 2, 6, LAND * 2}, {.12f, .125f, .135f}, 1, 0}); all.push_back({{0, -5, 0}, {12000, 2, 12000}, {.05f, .13f, .17f}, 2, 0});   // the ground and the sea
  yard(); for (int j = -7; j < 7; j++) for (int i = -6; i < 6; i++) { if ((i == 0 || i == -1) && (j == 0 || j == -1)) continue; seed = 7 + (i + 9) * 7919 + (j + 9) * 104729; for (int k = 0; k < 4; k++) rnd(); block((i + .5f) * AVE, (j + .5f) * STR, i, j); }
}

// ------------------------------------------------------------------ how it looks
const char* const HEAD = "#version 300 es\nprecision highp float;\nprecision highp int;\n#define SHADER_TYPE\n";
static const char* BOXV = R"(in vec3 position;in vec3 normal;in vec3 iPos;in vec3 iSize;in vec3 iCol;in vec2 iSty;uniform float uTime;uniform mat4 uLight;
out vec3 vS;out vec3 vP;out vec3 vL;flat out vec3 vN;flat out vec3 vC;flat out vec3 vZ;flat out float vK;
void main(){vP=iPos+position*iSize;vL=position*iSize;vN=normal;vC=iCol;vZ=iSize*.5;vK=iSty.x;vS=(uLight*vec4(vP+normal*.35,1.)).xyz*.5+.5;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vP-cameraPosition),1.);})";
// the colours that come out are the ones the hands and webs use too: same light, same tone, same shadow map
const char* const LOOK = R"(uniform vec3 uSun,uSunCol,uTop,uHor,uAmb,uBounce;uniform float uTime;out vec4 frag;
vec4 sRGBTransferOETF(vec4 v){return vec4(mix(pow(v.rgb,vec3(.41666))*1.055-.055,v.rgb*12.92,vec3(lessThanEqual(v.rgb,vec3(.0031308)))),v.a);}
vec4 outc(vec4 v){return sRGBTransferOETF(v);}
vec3 tone(vec3 c){return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);}
vec3 sky(vec3 d){float y=max(d.y,0.),s=max(dot(d,uSun),0.),k=1.-y;s*=s;s*=s;return mix(uTop,uHor,k*k*sqrt(k))+uSunCol*.08*s;}
)";
static const char* BOXF = R"(uniform highp sampler2DShadow uDepth;in vec3 vS;in vec3 vP;in vec3 vL;flat in vec3 vN;flat in vec3 vC;flat in vec3 vZ;flat in float vK;
// how much of this dot a line of width w covers, for lines every g metres: smooth at any distance, with nothing to shimmer
float grid(vec2 p,vec2 f,float g,float w){vec2 q=p/g,a=max(f/g,w/g),d=abs(fract(q-.5)-.5),l=smoothstep(a+f/g*.5,a-f/g*.5,d)*min(vec2(1.),w/g/a);l=mix(l,vec2(2.*w/g),smoothstep(.25,.6,f/g));return max(l.x,l.y);}
void main(){vec3 V=vP-cameraPosition;float D=length(V);vec3 n=vN,A=abs(n),c=vC;vec2 p=A.y>.5?vP.xz:A.x>.5?vP.zy:vP.xy,f=fwidth(p);
if(vK<1.5){float k=.5*grid(p,f,1.,.012)+.9*grid(p,f,5.,.04);
if(vK>.5&&A.y>.5){vec2 a=abs(fract(vP.xz/vec2(90.,75.))-.5)*vec2(90.,75.),e=smoothstep(-.05,.05,vec2(33.,28.5)-a);c=mix(c*.8,c*1.4,e.x*e.y*step(max(abs(vP.x)/540.,abs(vP.z)/525.),1.));}
else{vec3 m=vZ-abs(vL)+A*9.;float e=min(m.x,min(m.y,m.z)),r=max(f.x,f.y);k=max(k,smoothstep(.09+r,.06,e)*step(1.,min(vZ.x,vZ.z)));}
c=mix(c,c*.35+.42,min(k,1.)*.55);}
float sh=texture(uDepth,vS),open=mix(.8,1.,smoothstep(0.,30.,vP.y));
if(vK>1.5){vec3 v=V/D;float q=1.-max(-v.y,0.);q*=q;c=mix(c*(uAmb+uSunCol*.3),sky(vec3(v.x,-v.y,v.z)),.05+.8*q*q);}
else c*=mix(uBounce,uAmb,n.y*.5+.5)*open+uSunCol*max(dot(n,uSun),0.)*sh;
vec3 v=V/D;c=mix(sky(vec3(v.x,max(v.y,0.),v.z)),c,exp(-D*D*2.2e-7-D*.00012));frag=outc(vec4(tone(c),1.));})";
static const char* SKYV = "in vec3 position;out vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}";
static const char* SKYF = "in vec3 vD;void main(){vec3 d=normalize(vD);float s=dot(d,uSun);vec3 c=sky(d)+uSunCol*(4.*smoothstep(.99985,.9999,s)+.25*pow(max(s,0.),300.));frag=outc(vec4(tone(c),1.));}";
void Proto::put(World& w, std::vector<uint8_t>& geo) {
  struct V { float p[3], n[3]; }; V v[24]; uint16_t ix[36]; for (int f = 0; f < 6; f++) { int a = f / 2, b = (a + 1) % 3, c = (a + 2) % 3; float s = f & 1 ? -.5f : .5f; for (int k = 0; k < 4; k++) { V& q = v[f * 4 + k]; q = {}; q.p[a] = s; q.p[b] = (k == 1 || k == 2 ? .5f : -.5f) * (s > 0 ? 1 : -1); q.p[c] = k > 1 ? .5f : -.5f; q.n[a] = s * 2; } const int o[6] = {0, 1, 2, 0, 2, 3}; for (int k = 0; k < 6; k++) ix[f * 6 + k] = f * 4 + o[k]; }
  auto keep = [](std::vector<uint8_t>& to, const void* d, size_t n) { while (to.size() % 16) to.push_back(0); int o = to.size(); to.insert(to.end(), (const uint8_t*)d, (const uint8_t*)d + n); return o; }; int vo = keep(geo, v, sizeof v), io = keep(geo, ix, sizeof ix); Geo G{'H', io, 36, 24}; G.a = {{0, 3, 'f', 24, vo, sizeof v, 0}, {1, 3, 'f', 24, vo + 12, sizeof v, 0}}; w.geos.push_back(G);
  auto thing = [&](const char* tag, string vs, string fs, int side, int order, int inst) { Prog p{}; vs = HEAD + vs; fs = string(HEAD) + LOOK + fs; p.vo = keep(w.dat, vs.data(), vs.size()); p.vl = vs.size(); p.fo = keep(w.dat, fs.data(), fs.size()); p.fl = fs.size(); w.progs.push_back(p); Mat m{(int)w.progs.size() - 1, side, 0, order ? 0 : 1, 1, 0}; w.mats.push_back(m); Obj o{}; o.tag = tag; o.mat = w.mats.size() - 1; o.geo = w.geos.size() - 1; o.order = order; o.inst = inst; o.n = inst ? all.size() : 1; o.ic = -1; o.whole = o.on = true; o.lay = 1; w.objs.push_back(o); };
  thing("box", BOXV, BOXF, 0, 0, 1); thing("sky", SKYV, SKYF, 2, 5, 0);
}

// ------------------------------------------------------------------ light
// The whole city seen from the sun, drawn once: the boxes look here for sharp shadows. Everything else reads the coarse height map below
void Proto::cast(World& w) {
  const int N = 4096; V3 f = -sun, r = norm(cross(f, {0, 1, 0})), u = cross(r, f); float lo[3] = {1e9f, 1e9f, 1e9f}, hi[3] = {-1e9f, -1e9f, -1e9f}; for (float x : {-LAND, LAND}) for (float y : {-1.f, 290.f}) for (float z : {-LAND, LAND}) { V3 p{x, y, z}; float q[3] = {dot(p, r), dot(p, u), dot(p, f)}; for (int k = 0; k < 3; k++) { lo[k] = std::min(lo[k], q[k]); hi[k] = std::max(hi[k], q[k]); } }
  M4 m; const V3 ax[3] = {r, u, f}; for (int k = 0; k < 3; k++) { float s = 2 / (hi[k] - lo[k]); m.m[k] = ax[k].x * s; m.m[4 + k] = ax[k].y * s; m.m[8 + k] = ax[k].z * s; m.m[12 + k] = -(hi[k] + lo[k]) / (hi[k] - lo[k]); } Mat& M = w.mats[boxes->mat]; M.set("uLight", {0}); Uni* U = M.get("uLight"); U->comp = 16; U->v.assign(m.m, m.m + 16);
  auto sh = [](GLenum t, const char* s) { GLuint o = glCreateShader(t); glShaderSource(o, 1, &s, nullptr); glCompileShader(o); return o; }; GLuint pr = glCreateProgram(), a = sh(GL_VERTEX_SHADER, "#version 300 es\nlayout(location=0) in vec3 p;layout(location=9) in vec3 c;layout(location=10) in vec3 s;uniform mat4 M;void main(){gl_Position=M*vec4(c+p*s,1.);}"), b = sh(GL_FRAGMENT_SHADER, "#version 300 es\nvoid main(){}"); glAttachShader(pr, a); glAttachShader(pr, b); glLinkProgram(pr); glDeleteShader(a); glDeleteShader(b); GLint ok; glGetProgramiv(pr, GL_LINK_STATUS, &ok); if (!ok) LOG("shadow shader did not link");
  GLuint t, fb; glActiveTexture(GL_TEXTURE0); glGenTextures(1, &t); glBindTexture(GL_TEXTURE_2D, t); glTexStorage2D(GL_TEXTURE_2D, 1, GL_DEPTH_COMPONENT16, N, N); for (GLenum p : {GL_TEXTURE_MIN_FILTER, GL_TEXTURE_MAG_FILTER}) glTexParameteri(GL_TEXTURE_2D, p, GL_LINEAR); for (GLenum p : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(GL_TEXTURE_2D, p, GL_CLAMP_TO_EDGE); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_COMPARE_MODE, GL_COMPARE_REF_TO_TEXTURE); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_COMPARE_FUNC, GL_LEQUAL);
  GLint was; glGetIntegerv(GL_FRAMEBUFFER_BINDING, &was); glGenFramebuffers(1, &fb); glBindFramebuffer(GL_FRAMEBUFFER, fb); glFramebufferTexture2D(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, GL_TEXTURE_2D, t, 0); GLenum none = GL_NONE; glDrawBuffers(1, &none); glReadBuffer(GL_NONE); if (glCheckFramebufferStatus(GL_FRAMEBUFFER) != GL_FRAMEBUFFER_COMPLETE) LOG("no shadow map");
  glViewport(0, 0, N, N); glDisable(GL_SCISSOR_TEST); glDisable(GL_BLEND); glEnable(GL_DEPTH_TEST); glDepthFunc(GL_LEQUAL); glDepthMask(GL_TRUE); glClearDepthf(1); glClear(GL_DEPTH_BUFFER_BIT); glDisable(GL_CULL_FACE); glEnable(GL_POLYGON_OFFSET_FILL); glPolygonOffset(1.5f, 2); glUseProgram(pr); glUniformMatrix4fv(glGetUniformLocation(pr, "M"), 1, false, m.m); w.vao(*boxes); glBindVertexArray(boxes->vao); glDrawElementsInstanced(GL_TRIANGLES, 36, GL_UNSIGNED_SHORT, (void*)(intptr_t)w.geos[boxes->geo].io, boxes->count);
  glBindVertexArray(0); glDisable(GL_POLYGON_OFFSET_FILL); glUseProgram(0); glDeleteProgram(pr); glBindFramebuffer(GL_FRAMEBUFFER, was); glDeleteFramebuffers(1, &fb); w.named["uDepth"] = t; w.forget();
}
void Proto::shadows(World& w) { // the height map swept once along the sun: for every spot, the height below which it is in shadow
  const int N = (int)(EDGE * 2 / CELL); std::vector<float> S(N * N, 0); for (size_t i = 0; i < solid.size(); i += 6) { const float* b = &solid[i]; if (b[3] - b[0] < 1 || b[5] - b[2] < 1) continue; auto at = [&](float v) { return (int)clamp(std::round((v + EDGE) / CELL), 0, N); }; for (int z = at(b[2]); z < at(b[5]); z++) for (int x = at(b[0]); x < at(b[3]); x++) S[z * N + x] = std::max(S[z * N + x], b[4]); }
  // the sun stands exactly two across for one along, so each step lands on a spot of the map and the edges stay straight
  const float drop = CELL * std::sqrt(5.f) * sun.y / std::hypot(sun.x, sun.z); for (int x = N - 3; x >= 0; x--) for (int z = 0; z < N - 1; z++) { float& o = S[z * N + x]; o = std::max(o, S[(z + 1) * N + x + 2] - drop); }
  std::vector<uint16_t> h(S.size()); for (size_t i = 0; i < S.size(); i++) { int32_t b; memcpy(&b, &S[i], 4); h[i] = b > 0x38800000 ? (b >> 13) - 114688 : 0; }
  GLuint t; glActiveTexture(GL_TEXTURE0); glGenTextures(1, &t); glBindTexture(GL_TEXTURE_2D, t); glTexStorage2D(GL_TEXTURE_2D, 1, GL_R16F, N, N); for (GLenum p : {GL_TEXTURE_MIN_FILTER, GL_TEXTURE_MAG_FILTER}) glTexParameteri(GL_TEXTURE_2D, p, GL_LINEAR); for (GLenum p : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(GL_TEXTURE_2D, p, GL_CLAMP_TO_EDGE); glPixelStorei(GL_UNPACK_ALIGNMENT, 2); glTexSubImage2D(GL_TEXTURE_2D, 0, 0, 0, N, N, GL_RED, GL_HALF_FLOAT, h.data()); w.named["uShadow"] = w.named["uShadowB"] = t; w.forget();
}
void Proto::start(World& w, City& c) {
  c.land = {{{-LAND, 0, -LAND}, {LAND, 0, -LAND}, {LAND, 0, LAND}, {-LAND, 0, LAND}}}; c.set(solid.data(), solid.size() / 6); boxes = w.tagged("box")[0];
  Globals& g = w.g; g.uSun = sun = norm({.66f, .74f, .33f}); g.uSunCol = {3.35f, 2.6f, 1.85f}; g.uTop = {.055f, .2f, .54f}; g.uHor = {.47f, .62f, .75f}; g.uAmb = {.29f, .41f, .6f}; g.uBounce = {.25f, .23f, .2f}; g.uFog = .00022f; g.uMist = .0004f; g.uExp = 1; g.uSea = -4; g.uAir[0] = .8f; g.uAir[1] = .6f; g.uAir[2] = .3f; shadows(w); update(w, {}); cast(w);
}
// nearest first, so that what stands behind a wall is never painted
void Proto::update(World& w, V3 eye) {
  if (len(eye - sorted) < 4) return; sorted = eye; static std::vector<std::pair<float, int>> o; static std::vector<Box> b; o.clear(); b.clear(); for (size_t i = 0; i < all.size(); i++) { const Box& q = all[i]; V3 h = q.s * .5f; float d = len3(std::max(0.f, std::fabs(eye.x - q.p.x) - h.x), std::max(0.f, std::fabs(eye.y - q.p.y) - h.y), std::max(0.f, std::fabs(eye.z - q.p.z) - h.z)); o.push_back({q.kind > .5f ? 1e6f + q.kind : d, (int)i}); }
  std::sort(o.begin(), o.end()); for (auto& [d, i] : o) b.push_back(all[i]); w.raw(*boxes, (float*)b.data(), b.size() * sizeof(Box)); boxes->count = b.size();
}
