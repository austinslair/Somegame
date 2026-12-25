#include "world.h"
#include "files.h"
#include <cstdio>
#include <cstdlib>
#include <sstream>
using std::string;
GLint Prog::loc(const string& n) { auto i = locs.find(n); if (i != locs.end()) return i->second; GLint l = glGetUniformLocation(id, n.c_str()); locs[n] = l; return l; }
Uni* Mat::get(const char* n) { for (auto& x : u) if (x.name == n) return &x; return nullptr; }
void Mat::set(const char* n, std::initializer_list<float> v) { Uni* q = get(n); if (!q) { u.push_back({n, (int)v.size(), 1, {}, -1, -1, -1}); q = &u.back(); } q->v.assign(v); dirty = true; }
static const char* SHARED = "layout(std140) uniform Shared{highp vec4 uPL[4];highp vec3 uPC[4];highp vec4 uAir;highp vec3 uSun;highp float uTime;highp vec3 uSunCol;highp float uLit;highp vec3 uTop;highp float uFog;highp vec3 uHor;highp float uCloud;highp vec3 uAmb;highp float uStars;highp vec3 uBounce;highp float uRain;highp vec3 uCam;highp float uSea;highp vec3 uGlow;highp float uMist;highp vec2 uClT;highp float uClK;highp float uShK;highp float uNight;highp float uExp;highp float uPLn;highp float uPad0;};\n";
static const char* GNAMES[] = {"uPL","uPC","uAir","uSun","uTime","uSunCol","uLit","uTop","uFog","uHor","uCloud","uAmb","uStars","uBounce","uRain","uCam","uSea","uGlow","uMist","uClT","uClK","uShK","uNight","uExp","uPLn"};
// The web game's shaders as they are, with three changes: what is shared comes from one block, the eye is chosen by number, and both eyes can be drawn at once.
static string adapt(string s, bool vs, bool mv, bool srgb) {
  auto cut = [&](const char* q) { size_t p = s.find(q); if (p != string::npos) s.erase(p, strlen(q)); };
  for (const char* q : {"uniform mat4 modelViewMatrix;", "uniform mat4 projectionMatrix;", "uniform mat4 viewMatrix;", "uniform vec3 cameraPosition;", "uniform mat3 normalMatrix;", "uniform bool isOrthographic;"}) cut(q);
  bool any = false; for (size_t p = 0; (p = s.find("uniform ", p)) != string::npos;) { // drop declarations of shared things
    size_t e = s.find(';', p); if (e == string::npos) break; string d = s.substr(p + 8, e - p - 8); size_t sp = d.find(' '); if (d.compare(0, 7, "sampler") == 0 || d.compare(0, 5, "highp") == 0 || sp == string::npos) { p = e; continue; }
    string rest = d.substr(sp + 1), keep; size_t a = 0; bool hit = false; while (a <= rest.size()) { size_t c = rest.find(',', a); if (c == string::npos) c = rest.size(); string v = rest.substr(a, c - a), nm; for (char ch : v) { if (ch == '[') break; if (ch != ' ' && ch != '\n' && ch != '\t') nm += ch; } bool g = false; for (auto n : GNAMES) if (nm == n) g = true; if (g) hit = true; else { if (!keep.empty()) keep += ','; keep += v; } a = c + 1; }
    if (!hit) { p = e; continue; } any = true; string r = keep.empty() ? "" : "uniform " + d.substr(0, sp) + " " + keep + ";"; s.replace(p, e + 1 - p, r); p += r.size(); }
  string head = "layout(std140) uniform Eyes{highp mat4 eProj[2];highp mat4 eView[2];highp vec4 eCam[2];};\n"; head += mv ? "#define EYE int(gl_ViewID_OVR)\n" : "uniform int uEye;\n#define EYE uEye\n"; head += "#define projectionMatrix eProj[EYE]\n#define viewMatrix eView[EYE]\n#define cameraPosition eCam[EYE].xyz\n#define modelViewMatrix (eView[EYE]*modelMatrix)\n"; if (any || s.find("uTime") != string::npos) head += SHARED;
  size_t at = s.find("#define SHADER_TYPE"); if (at == string::npos) at = s.find('\n') + 1; s.insert(at, head);
  if (mv) { size_t n = s.find('\n') + 1; s.insert(n, vs ? "#extension GL_OVR_multiview2 : require\nlayout(num_views=2) in;\n" : "#extension GL_OVR_multiview2 : require\n"); }
  if (!vs && !srgb) { size_t p = s.find("return sRGBTransferOETF("); if (p != string::npos) s.replace(p, 24, "return ("); }
  return s;
}
static const std::pair<const char*, int> LOCS[] = {{"position", 0}, {"normal", 1}, {"slot", 2}, {"uv", 3}, {"instanceMatrix", 4}, {"instanceColor", 8}, {"iPos", 9}, {"iSize", 10}, {"iCol", 11}, {"iSty", 12}, {"iA", 9}, {"iB", 10}, {"bone", 11}, {"bind", 9}, {"ao", 10}, {"fing", 9}, {"col", 9}, {"knd", 10}, {"iR", 9}, {"iK", 9}, {"rest", 9}, {"size", 9}, {"dim", 9}, {"aP", 9}, {"aV", 10}, {"aK", 11}, {"fpos", 5}, {"fnor", 6}, {"w4", 7}, {"i4", 8}, {"paint", 10}};
static bool hasWord(const string& s, const char* w) { size_t n = strlen(w); for (size_t p = 0; (p = s.find(w, p)) != string::npos; p += n) { auto id = [](char c) { return isalnum((unsigned char)c) || c == '_'; }; if ((!p || !id(s[p - 1])) && !id(s[p + n])) return true; } return false; }
bool World::compile(int i) {
  Prog& p = progs[i];
  string vs((char*)dat.data() + p.vo, p.vl), fs((char*)dat.data() + p.fo, p.fl);
  const bool mv = multiview && !p.single;      // single: it paints a texture, not the two eyes
  vs = adapt(vs, true, mv, srgbWrite); fs = adapt(fs, false, mv, srgbWrite);
  uint64_t h = 1469598103934665603ull; for (const string* s : {&vs, &fs}) for (char c : *s) h = (h ^ (uint8_t)c) * 1099511628211ull; if (auto r = (const char*)glGetString(GL_VERSION)) for (; *r; r++) h = (h ^ (uint8_t)*r) * 1099511628211ull;
  string dir = cacheDir(), path; char nm[40]; snprintf(nm, sizeof nm, "/%016llx.prog", (unsigned long long)h); p.id = glCreateProgram();
  if (!dir.empty()) { path = dir + nm; if (FILE* f = fopen(path.c_str(), "rb")) { fseek(f, 0, SEEK_END); long n = ftell(f); fseek(f, 0, SEEK_SET); std::vector<char> b(std::max(n, 4l)); size_t got = fread(b.data(), 1, n, f); fclose(f); if (got > 4) { GLenum fmt; memcpy(&fmt, b.data(), 4); glProgramBinary(p.id, fmt, b.data() + 4, (GLsizei)got - 4); GLint ok = 0; glGetProgramiv(p.id, GL_LINK_STATUS, &ok); if (ok) goto linked; } glDeleteProgram(p.id); p.id = glCreateProgram(); } }
  {
    auto one = [&](GLenum t, const string& s) { GLuint o = glCreateShader(t); const char* c = s.c_str(); glShaderSource(o, 1, &c, nullptr); glCompileShader(o); GLint ok = 0; glGetShaderiv(o, GL_COMPILE_STATUS, &ok); if (!ok) { char log[1500]; glGetShaderInfoLog(o, sizeof log, nullptr, log); LOG("shader %d %s: %s", i, t == GL_VERTEX_SHADER ? "vs" : "fs", log); if (getenv("DUMP")) { FILE* f = fopen("/tmp/bad.glsl", "w"); fputs(c, f); fclose(f); } } return o; };
    GLuint a = one(GL_VERTEX_SHADER, vs), b = one(GL_FRAGMENT_SHADER, fs); glAttachShader(p.id, a); glAttachShader(p.id, b); for (auto& [n, l] : LOCS) if (hasWord(vs, n)) glBindAttribLocation(p.id, l, n); glProgramParameteri(p.id, GL_PROGRAM_BINARY_RETRIEVABLE_HINT, GL_TRUE); glLinkProgram(p.id); glDeleteShader(a); glDeleteShader(b);
    GLint ok = 0; glGetProgramiv(p.id, GL_LINK_STATUS, &ok); if (!ok) { char log[1500]; glGetProgramInfoLog(p.id, sizeof log, nullptr, log); LOG("link %d: %s", i, log); p.id = 0; return false; }
    if (!path.empty()) { GLint n = 0; glGetProgramiv(p.id, GL_PROGRAM_BINARY_LENGTH, &n); if (n > 0) { std::vector<char> o(n + 4); GLenum fmt; GLsizei got; glGetProgramBinary(p.id, n, &got, &fmt, o.data() + 4); memcpy(o.data(), &fmt, 4); if (FILE* f = fopen(path.c_str(), "wb")) { fwrite(o.data(), 1, got + 4, f); fclose(f); } } }
  }
linked:
  GLuint x = glGetUniformBlockIndex(p.id, "Shared"); if (x != GL_INVALID_INDEX) glUniformBlockBinding(p.id, x, 0); x = glGetUniformBlockIndex(p.id, "Eyes"); if (x != GL_INVALID_INDEX) glUniformBlockBinding(p.id, x, 1); p.uModel = glGetUniformLocation(p.id, "modelMatrix"); p.uEye = glGetUniformLocation(p.id, "uEye"); p.lastMat = -1; p.lastModel[15] = -9; return true;
}
bool World::load() {
  auto txt = readFile("world.txt"); dat = readFile("dat.bin"); if (txt.empty() || dat.empty()) return false; txt.push_back(0);
  struct TexIn { string kind; int w, h, d, f, srgb, rep, mip, near, an, off, len; }; std::vector<TexIn> ti; char* s = (char*)txt.data(); auto word = [&]() { while (*s == ' ') s++; char* a = s; while (*s && *s != ' ' && *s != '\n') s++; return string(a, s); }; auto I = [&]() { return (int)strtol(s, &s, 10); }; auto F = [&]() { return strtof(s, &s); };
  while (*s) { char k = *s++; switch (k) {
    case 'T': { I(); TexIn t; t.kind = word(); for (int* q : {&t.w, &t.h, &t.d, &t.f, &t.srgb, &t.rep, &t.mip, &t.near, &t.an, &t.off, &t.len}) *q = I(); ti.push_back(t); break; }
    case 'P': { I(); Prog p{}; p.vo = I(); p.vl = I(); p.fo = I(); p.fl = I(); progs.push_back(p); break; }
    case 'M': { I(); Mat m; m.prog = I(); m.side = I(); m.transp = I(); m.depthW = I(); m.depthT = I(); m.blend = I(); mats.push_back(m); break; }
    case 'u': { Uni u; string t = word(); u.name = word(); if (t == "t") u.tex = I(); else { u.comp = I(); u.n = I(); u.v.resize(u.comp * u.n); for (auto& q : u.v) q = F(); } mats.back().u.push_back(u); break; }
    case 'G': { I(); Geo g; string t = word(); g.it = t[0]; g.io = I(); g.count = I(); g.verts = I(); g.a.resize(I()); for (auto& a : g.a) { a.loc = I(); a.size = I(); a.type = word()[0]; a.stride = I(); a.off = I(); a.len = I(); a.inst = I(); } geos.push_back(g); break; }
    case 'O': { Obj o; o.tag = word(); o.mat = I(); o.geo = I(); o.points = word() == "p"; o.order = I(); o.inst = I(); o.n = I(); o.im = I(); o.ic = I(); for (auto& q : o.model.m) q = F(); o.c.x = F(); o.c.y = F(); o.c.z = F(); o.r = F(); o.num.resize(I()); for (auto& q : o.num) q = F(); objs.push_back(o); break; }
    case 'D': { string n = word(); Data d; d.off = I(); d.n = I(); d.w = I(); d.t = word()[0]; data[n] = d; break; }
    case 'W': { string n = word(); shared[n] = I(); break; }
    case 'N': { string n = word(); auto& v = num[n]; while (*s == ' ') v.push_back(F()); break; }
    } while (*s && *s != '\n') s++; if (*s) s++; }
  { auto geo = readFile("geo.bin"); if (more) more(*this, geo); for (auto& g : geos) for (auto& a : g.a) if (a.loc == 0 && a.type == 'f' && !a.inst) { float m = 0; for (int i = 0; i < g.verts; i++) { const float* q = (const float*)(geo.data() + a.off + (size_t)i * a.stride); m = std::max(m, q[0] * q[0] + q[1] * q[1] + q[2] * q[2]); } g.rad = std::sqrt(m); }
    glGenBuffers(1, &buf); glBindVertexArray(0); glBindBuffer(GL_ARRAY_BUFFER, buf); glBufferData(GL_ARRAY_BUFFER, geo.size(), geo.data(), GL_STATIC_DRAW); }
  { auto pix = readFile("tex.bin"); glPixelStorei(GL_UNPACK_ALIGNMENT, 1); for (auto& t : ti) { Tex x; x.target = t.kind == "array" ? GL_TEXTURE_2D_ARRAY : t.kind == "3d" ? GL_TEXTURE_3D : GL_TEXTURE_2D; glGenTextures(1, &x.id); glBindTexture(x.target, x.id); GLenum in = t.f == 1 ? GL_R8 : t.f == 2 ? GL_RG8 : t.srgb ? GL_SRGB8_ALPHA8 : GL_RGBA8, ex = t.f == 1 ? GL_RED : t.f == 2 ? GL_RG : GL_RGBA; int lv = 1; if (t.mip) for (int q = std::max(t.w, t.h); q > 1; q >>= 1) lv++; const uint8_t* px = pix.data() + t.off;
      if (x.target == GL_TEXTURE_2D) { glTexStorage2D(x.target, lv, in, t.w, t.h); glTexSubImage2D(x.target, 0, 0, 0, t.w, t.h, ex, GL_UNSIGNED_BYTE, px); } else { glTexStorage3D(x.target, lv, in, t.w, t.h, t.d); glTexSubImage3D(x.target, 0, 0, 0, 0, t.w, t.h, t.d, ex, GL_UNSIGNED_BYTE, px); }
      if (t.mip) glGenerateMipmap(x.target); GLint wr = t.rep ? GL_REPEAT : GL_CLAMP_TO_EDGE; glTexParameteri(x.target, GL_TEXTURE_WRAP_S, wr); glTexParameteri(x.target, GL_TEXTURE_WRAP_T, wr); glTexParameteri(x.target, GL_TEXTURE_WRAP_R, wr); glTexParameteri(x.target, GL_TEXTURE_MAG_FILTER, t.near ? GL_NEAREST : GL_LINEAR); glTexParameteri(x.target, GL_TEXTURE_MIN_FILTER, t.near ? GL_NEAREST : t.mip ? GL_LINEAR_MIPMAP_LINEAR : GL_LINEAR); if (t.an > 1) glTexParameterf(x.target, GL_TEXTURE_MAX_ANISOTROPY_EXT, (float)std::min(t.an, 4)); tex.push_back(x); } }
  glGenBuffers(1, &ubo); glBindBuffer(GL_UNIFORM_BUFFER, ubo); glBufferData(GL_UNIFORM_BUFFER, sizeof g, nullptr, GL_DYNAMIC_DRAW); glGenBuffers(1, &eyeUbo); glBindBuffer(GL_UNIFORM_BUFFER, eyeUbo); glBufferData(GL_UNIFORM_BUFFER, sizeof eyes, nullptr, GL_DYNAMIC_DRAW);
  LOG("world: %zu shaders, %zu materials, %zu shapes, %zu things", progs.size(), mats.size(), geos.size(), objs.size()); return true;
}
void Sight::look(const Eyes& E, int one) {
  ne = one < 0 ? 2 : 1; for (int e = 0; e < ne; e++) { int q = one < 0 ? e : one; M4 M = E.proj[q] * E.view[q]; eye[e] = {E.cam[q][0], E.cam[q][1], E.cam[q][2]}; auto row = [&](int r, int c) { return M.m[c * 4 + r]; }; for (int k = 0; k < 5; k++) { int ax = k / 2; float s = k & 1 ? -1.f : 1.f, l = 0; for (int c = 0; c < 4; c++) pl[e][k][c] = k < 4 ? row(3, c) + s * row(ax, c) : row(3, c) + row(2, c); l = len3(pl[e][k][0], pl[e][k][1], pl[e][k][2]); for (int c = 0; c < 4; c++) pl[e][k][c] /= l; } }
}
// the shadow a box throws, seen from an eye, bulges nowhere: when all eight corners lie in it, so does everything between them
bool Sight::behind(V3 lo, V3 hi) const {
  for (auto& w : walls) { bool all = true; for (int e = 0; e < ne && all; e++) for (int k = 0; k < 8 && all; k++) { V3 c{k & 1 ? hi.x : lo.x, k & 2 ? hi.y : lo.y, k & 4 ? hi.z : lo.z}, d = c - eye[e]; float a = 0, b = 1; for (int i = 0; i < 3; i++) { if (std::fabs(d[i]) < 1e-6f) { if (eye[e][i] <= w.lo[i] || eye[e][i] >= w.hi[i]) a = 2; continue; } float p = (w.lo[i] - eye[e][i]) / d[i], q = (w.hi[i] - eye[e][i]) / d[i]; if (p > q) std::swap(p, q); a = std::max(a, p); b = std::min(b, q); } all = a <= b; } if (all) return true; } return false;
}
// only the ones in view go to the chip
void World::trim(Obj& o) {
  const int w = 16; int n = o.cpu.size() / w; float R = geos[o.geo].rad; static std::vector<float> b; b.clear(); for (int i = 0; i < n; i++) { const float* m = &o.cpu[i * w]; V3 c{m[12], m[13], m[14]}; float r = R * std::max(len3(m[0], m[1], m[2]), std::max(len3(m[4], m[5], m[6]), len3(m[8], m[9], m[10]))); if (sight.ball(c, r) && (r > 30 || !sight.behind(c - V3{r, r, r}, c + V3{r, r, r}))) b.insert(b.end(), m, m + w); }
  o.count = b.size() / w; if (o.count) { glBindBuffer(GL_ARRAY_BUFFER, o.dyn); glBufferData(GL_ARRAY_BUFFER, b.size() * 4, b.data(), GL_STREAM_DRAW); }
}
void World::vao(Obj& o) {
  Geo& G = geos[o.geo]; glGenVertexArrays(1, &o.vao); glBindVertexArray(o.vao); glBindBuffer(GL_ARRAY_BUFFER, buf); for (auto& a : G.a) { if (o.dyn && a.inst && (a.loc == 9 || a.loc == 10 || (o.lay == 2 && a.loc == 11))) continue; if (o.dyn && o.lay == 3 && a.loc < 2) continue; GLenum t = a.type == 'f' ? GL_FLOAT : a.type == 'h' ? GL_HALF_FLOAT : a.type == 's' ? GL_SHORT : GL_BYTE; glEnableVertexAttribArray(a.loc); glVertexAttribPointer(a.loc, a.size, t, a.type == 'n' || a.type == 's', a.stride, (void*)(intptr_t)a.off); if (a.inst) glVertexAttribDivisor(a.loc, 1); }
  if (o.inst == 2) { glBindBuffer(GL_ARRAY_BUFFER, o.dyn ? o.dyn : buf); intptr_t b = o.dyn ? 0 : o.im; for (int k = 0; k < 4; k++) { glEnableVertexAttribArray(4 + k); glVertexAttribPointer(4 + k, 4, GL_FLOAT, false, 64, (void*)(b + k * 16)); glVertexAttribDivisor(4 + k, 1); } if (o.ic >= 0) { glBindBuffer(GL_ARRAY_BUFFER, o.dynC ? o.dynC : buf); glEnableVertexAttribArray(8); glVertexAttribPointer(8, 3, GL_FLOAT, false, 12, (void*)(intptr_t)(o.dynC ? 0 : o.ic)); glVertexAttribDivisor(8, 1); } }
  else if (o.dyn && o.lay == 3) { glBindBuffer(GL_ARRAY_BUFFER, o.dyn); for (int k = 0; k < 2; k++) { glEnableVertexAttribArray(k); glVertexAttribPointer(k, 3, GL_FLOAT, false, 24, (void*)(intptr_t)(k * 12)); } }
  else if (o.dyn && o.lay == 2) { glBindBuffer(GL_ARRAY_BUFFER, o.dyn); for (int k = 0; k < 3; k++) { glEnableVertexAttribArray(9 + k); glVertexAttribPointer(9 + k, k < 2 ? 4 : 2, GL_FLOAT, false, 40, (void*)(intptr_t)(k * 16)); glVertexAttribDivisor(9 + k, 1); } }
  else if (o.dyn) { glBindBuffer(GL_ARRAY_BUFFER, o.dyn); for (int k = 0; k < 4; k++) { glEnableVertexAttribArray(9 + k); glVertexAttribPointer(9 + k, k < 3 ? 3 : 2, GL_FLOAT, false, 44, (void*)(intptr_t)(k * 12)); glVertexAttribDivisor(9 + k, 1); } }
  if (G.it != '-') glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, buf); glBindVertexArray(0); curVao = 0;
}
void World::instances(Obj& o, const float* m, int n) { if (!o.dyn) { glGenBuffers(1, &o.dyn); if (o.vao) { glDeleteVertexArrays(1, &o.vao); o.vao = 0; } } o.count = n; if (o.ic < 0 && n > 3 && geos[o.geo].rad < 1e8f) { o.cpu.assign(m, m + n * 16); return; } o.cpu.clear(); if (n) { glBindBuffer(GL_ARRAY_BUFFER, o.dyn); glBufferData(GL_ARRAY_BUFFER, n * 64, m, GL_DYNAMIC_DRAW); } }
void World::raw(Obj& o, const float* d, int n) { if (!o.dyn) { glGenBuffers(1, &o.dyn); if (o.vao) { glDeleteVertexArrays(1, &o.vao); o.vao = 0; } } glBindBuffer(GL_ARRAY_BUFFER, o.dyn); glBufferData(GL_ARRAY_BUFFER, n, d, GL_DYNAMIC_DRAW); }
void World::share() { glBindBuffer(GL_UNIFORM_BUFFER, ubo); glBufferData(GL_UNIFORM_BUFFER, sizeof g, &g, GL_DYNAMIC_DRAW); glBindBufferBase(GL_UNIFORM_BUFFER, 0, ubo); glBindBufferBase(GL_UNIFORM_BUFFER, 1, eyeUbo); }
void World::frame(const Eyes& e) { eyes = e; if (before) before(e); share(); glBindBuffer(GL_UNIFORM_BUFFER, eyeUbo); glBufferData(GL_UNIFORM_BUFFER, sizeof eyes, &eyes, GL_DYNAMIC_DRAW); }
void World::bindTex(int unit, GLenum t, GLuint id) { if (units[unit] == id && unitT[unit] == t) return; units[unit] = id; unitT[unit] = t; glActiveTexture(GL_TEXTURE0 + unit); glBindTexture(t, id); }
void World::setState(const Mat& m) {
  if (m.side != sSide) { sSide = m.side; if (m.side == 2) glDisable(GL_CULL_FACE); else { glEnable(GL_CULL_FACE); glCullFace(m.side ? GL_FRONT : GL_BACK); } }
  int b = m.transp ? 1 + m.blend : 0; if (b != sBlend) { sBlend = b; if (!b) glDisable(GL_BLEND); else { glEnable(GL_BLEND); glBlendEquation(GL_FUNC_ADD); if (b == 1) glBlendFuncSeparate(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA, GL_ONE, GL_ONE_MINUS_SRC_ALPHA); else if (b == 2) glBlendFuncSeparate(GL_SRC_ALPHA, GL_ONE, GL_ONE, GL_ONE); else glBlendFunc(GL_ONE, GL_ONE_MINUS_SRC_ALPHA); } }
  if (m.depthW != sDW) { sDW = m.depthW; glDepthMask(m.depthW ? GL_TRUE : GL_FALSE); } if (m.depthT != sDT) { sDT = m.depthT; if (m.depthT) { glEnable(GL_DEPTH_TEST); glDepthFunc(GL_LEQUAL); } else glDisable(GL_DEPTH_TEST); }
}
void World::use(Obj& o, int eye, int part, int low) {
  int mi = o.mat; Mat& m = mats[mi]; int pi = m.prog; if (auto& a = progs[pi].alt; !a.empty() && part >= 0) { const int st = progs[pi].steps; pi = a[((int)a.size() > st ? part * st : 0) + std::min(low, st - 1)]; } Prog& p = progs[pi]; if (!p.id) return; if (curProg != pi || (curMat != mi && (owned || !m.own.empty()))) { if (curProg != pi) { glUseProgram(p.id); if (p.uEye >= 0) glUniform1i(p.uEye, eye < 0 ? 0 : eye); } curProg = pi; owned = !m.own.empty();
    static const struct { const char* n; int u; GLenum t; } S[] = {{"uDet", 0, GL_TEXTURE_2D_ARRAY}, {"uNz", 1, GL_TEXTURE_2D}, {"uWx", 2, GL_TEXTURE_2D}, {"uDepth", 3, GL_TEXTURE_2D}, {"uShadow", 6, GL_TEXTURE_2D}, {"uShadowB", 7, GL_TEXTURE_2D}, {"uPage", 4, GL_TEXTURE_2D}, {"uRays", 5, GL_TEXTURE_2D_ARRAY}, {"uOpen", 8, GL_TEXTURE_3D}, {"uSkyT", 9, GL_TEXTURE_2D}, {"uWall", 10, GL_TEXTURE_2D_ARRAY}, {"uFace", 10, GL_TEXTURE_2D_ARRAY}, {"uThing", 10, GL_TEXTURE_2D_ARRAY}, {"uThingB", 11, GL_TEXTURE_2D_ARRAY}, {"uBump", 11, GL_TEXTURE_2D_ARRAY}, {"uNear", 12, GL_TEXTURE_2D}, {"uMirror", 13, GL_TEXTURE_2D_ARRAY}, {"uDeck", 14, GL_TEXTURE_2D_ARRAY}, {"uVeil", 15, GL_TEXTURE_2D_ARRAY}};
    for (auto& q : S) { GLint l = p.loc(q.n); if (l < 0) continue; if (p.lastMat < 0) glUniform1i(l, q.u); if (auto z = m.own.find(q.n); z != m.own.end()) { bindTex(q.u, q.t, z->second); continue; } auto i = named.find(q.n); if (i != named.end()) bindTex(q.u, q.t, i->second); else if (auto j = shared.find(q.n); j != shared.end()) bindTex(q.u, q.t, tex[j->second].id); } }
  curMat = mi; setState(m);
  if (m.dirty) { m.ver++; m.dirty = false; } bool set = p.lastMat != mi || p.lastVer != m.ver; int unit = 10; for (auto& u : m.u) { if (u.tex >= 0 || u.unit == -2) { GLint l = p.loc(u.name); if (l < 0) continue; if (set) glUniform1i(l, unit); if (u.tex >= 0) bindTex(unit, tex[u.tex].target, tex[u.tex].id); unit++; continue; } if (!set || u.v.empty()) continue; GLint l = p.loc(u.name); if (l < 0) continue; const float* v = u.v.data(); switch (u.comp) { case 1: glUniform1fv(l, u.n, v); break; case 2: glUniform2fv(l, u.n, v); break; case 3: glUniform3fv(l, u.n, v); break; case 4: glUniform4fv(l, u.n, v); break; case 9: glUniformMatrix3fv(l, u.n, false, v); break; case 16: glUniformMatrix4fv(l, u.n, false, v); break; } }
  p.lastMat = mi; p.lastVer = m.ver; if (p.uModel >= 0 && memcmp(p.lastModel, o.model.m, 64)) { memcpy(p.lastModel, o.model.m, 64); glUniformMatrix4fv(p.uModel, 1, false, o.model.m); }
  if (!o.vao) vao(o); if (curVao != o.vao) { curVao = o.vao; glBindVertexArray(o.vao); }
  Geo& G = geos[o.geo]; int n = o.inst ? (o.count >= 0 ? o.count : o.n) : 1, c = G.it == '-' ? G.verts : G.count, from = G.io; if (part >= 0 && !G.cut.empty()) { from += G.cut[part] * (G.it == 'I' ? 4 : 2); c = G.cut[part + 1] - G.cut[part]; } if (!n || !c) return; drawn++; tris += c / 3 * n; GLenum mode = o.points ? GL_POINTS : GL_TRIANGLES;
  if (G.it == '-') { if (o.inst) glDrawArraysInstanced(mode, 0, c, n); else glDrawArrays(mode, 0, c); } else { GLenum t = G.it == 'I' ? GL_UNSIGNED_INT : GL_UNSIGNED_SHORT; if (o.inst) glDrawElementsInstanced(mode, c, t, (void*)(intptr_t)from, n); else glDrawElements(mode, c, t, (void*)(intptr_t)from); }
}
int World::sort(const Obj& o) const {
  const string& t = o.tag; if (t == "sky" || t == "stars") return 0; if (t == "street" || t == "sea") return 1; if (t == "box") return 2; if (t == "hflat" || t == "kflat") return 5; if (const Prog& p = progs[mats[o.mat].prog]; !p.alt.empty()) return (int)p.alt.size() > p.steps ? 3 : 4;
  for (const char* q : {"skin", "wing", "glove", "mask"}) if (t == q) return 6; return 7;
}
void World::draw(int eye, V3 at) {
  sight.look(eyes, eye); if (hide) hide(); auto sees = [&](const Obj& o) { if (o.spots) { for (V3 c : *o.spots) if (sight.ball(c, o.r)) return true; return false; } if (o.lo.x < o.hi.x) return sight.box(o.lo, o.hi) && !sight.behind(o.lo, o.hi); V3 r{o.r, o.r, o.r}; return sight.ball(o.c, o.r) && !sight.behind(o.c - r, o.c + r); };
  list.clear(); bool below = true; for (int q = 0; q < sight.ne; q++) below &= sight.eye[q].y < 45; for (auto& o : objs) { if (!o.on || (skip && skip >> sort(o) & 1)) continue; if (!o.cpu.empty() && o.dyn) trim(o); if (o.inst && o.count == 0) continue; if (!o.whole && !sees(o)) continue; const Mat& m = mats[o.mat]; float d = std::max(0.f, len(o.c - at) - o.r); if (o.whole) d = o.tag == "box" ? 60 : o.tag == "street" ? 61 : o.tag == "sea" ? 62 : 0;      /* the street and the towers after whatever is close by, so what a wall or a pavement hides of them is never painted */ float key = o.order * 1e6f + (m.transp ? 5e8f - d : d); if (!o.ends.empty()) { for (size_t q = 0, k = 0; q < o.ends.size(); q++) { bool in = false; for (; k < (size_t)o.ends[q]; k++) in = in || sight.ball((*o.spots)[k], o.r); if (in) list.push_back({key, &o, (int)q, 0}); } } else if (const Prog& p = progs[m.prog]; p.alt.empty()) list.push_back({key, &o, -1, 0}); else {      // one kind of stuff after the other, as far as near before far allows
      int low = below && !o.spots && (o.whole ? o.roof : o.c.y + o.r) < 45; if (low && !o.whole) { bool close = true; for (int q = 0; q < sight.ne; q++) close &= len(o.c - sight.eye[q]) + o.r < 50; low += close; }      /* 0 anywhere, 1 well below the clouds, 2 and all of it so close that there is no haze before it */ const auto& cut = geos[o.geo].cut; if (cut.empty()) { list.push_back({key, &o, 0, low}); continue; } key = o.order * 1e6f + std::floor(d / 16) * 16 + std::fmod(d, 16.f) / 4; for (int q = 0; q + 1 < (int)cut.size(); q++) if (cut[q + 1] > cut[q]) list.push_back({key + q * 4, &o, q, low}); } }
  std::sort(list.begin(), list.end(), [](auto& a, auto& b) { return a.key < b.key; }); drawn = tris = 0; curProg = -1;
  for (auto& i : list) use(*i.o, eye, i.part, i.low);
  // the first time something is drawn the chip has to get it ready, and a picture comes late. So all of it once, onto one dot in a corner, while the loading screen still covers everything
  if (primed < objs.size()) { const int d = drawn, t = tris; glEnable(GL_SCISSOR_TEST); glScissor(0, 0, 1, 1); while (primed < objs.size() && tris - t < 150000) { Obj& o = objs[primed++]; use(o, eye); if (!progs[mats[o.mat].prog].alt.empty()) for (int q = 0; q < std::max(1, (int)geos[o.geo].cut.size() - 1); q++) for (int low = 0; low < progs[mats[o.mat].prog].steps; low++) use(o, eye, q, low); } glDisable(GL_SCISSOR_TEST); drawn = d; tris = t; }
  glBindVertexArray(0); curVao = 0;
}
