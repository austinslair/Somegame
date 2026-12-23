// The exported world: what tools/bake.py wrote down, put on the graphics chip, and drawn again every frame.
#pragma once
#include "gl.h"
#include "math.h"
#include <map>
#include <string>
#include <string_view>
#include <unordered_map>
#include <vector>
struct Uni { std::string name; int comp = 1, n = 1; std::vector<float> v; int tex = -1; int loc = -1; int unit = -1; };
struct Prog { int vo, vl, fo, fl; int cut = 0; GLuint id = 0; GLint uModel = -1, uEye = -1; int lastMat = -1; float lastModel[16]; std::unordered_map<std::string, GLint> locs; GLint loc(const std::string& n); };
struct Mat { int prog, side, transp, depthW, depthT, blend; std::vector<Uni> u; bool dirty = true; Uni* get(const char* n); void set(const char* n, std::initializer_list<float> v); };
struct Attr { int loc, size; char type; int stride, off, len, inst; };
struct Geo { char it; int io, count, verts; float rad = 1e9f; std::vector<Attr> a; };
struct Obj {
  std::string tag; int mat, geo; bool points; int order, inst, n, im, ic; M4 model; V3 c; float r; std::vector<float> num;
  GLuint vao = 0, dyn = 0, dynC = 0; int count = -1, draw = -1; bool on = false; bool whole = false; int lay = 0, sub = 0, matFar = -1; bool far = false, flat = false; std::vector<float> cpu; int kept = -1;   // sub: 1 the four sides of the boxes, 2 their tops and undersides. cpu: instances that are tried against the view one by one
  // dyn: a buffer of instances we fill ourselves. whole: do not test it against the view
};
struct Data { int off, n, w; char t; };
// Everything the shaders share, in the order the graphics chip wants it (std140)
struct Globals {
  float uPL[4][4]; float uPC[4][4]; float uAir[4];
  V3 uSun; float uTime; V3 uSunCol; float uLit; V3 uTop; float uFog; V3 uHor; float uCloud; V3 uAmb; float uStars; V3 uBounce; float uRain; V3 uCam; float uSea; V3 uGlow; float uMist;
  float uClT[2]; float uClK, uShK; float uNight, uExp, uPLn, pad;
};
struct Eyes { M4 proj[2], view[2]; float cam[2][4]; };
struct World {
  std::vector<Prog> progs; std::vector<Mat> mats; std::vector<Geo> geos; std::vector<Obj> objs; std::map<std::string, Data> data; std::map<std::string, std::vector<float>> num; std::vector<uint8_t> dat; std::map<std::string, int> shared;
  struct Tex { GLenum target = GL_TEXTURE_2D; GLuint id = 0; }; std::vector<Tex> tex; std::map<std::string, GLuint> named;   // named: textures the game makes itself (shadows, clouds)
  GLuint buf = 0, ubo = 0, eyeUbo = 0; Globals g{}; Eyes eyes{}; bool multiview = false, srgbWrite = true; int drawn = 0, tris = 0; bool first = true, pre = false; int bare = -1;   // first: lay the depth of the buildings down before painting them
  bool load(); bool compile(int i); int compiled = 0; bool ready() const { return compiled >= (int)progs.size(); }
  const float* f(const char* k, int* n = nullptr) const { auto i = data.find(k); if (i == data.end()) { if (n) *n = 0; return nullptr; } if (n) *n = i->second.n; return (const float*)(dat.data() + i->second.off); }
  std::vector<Obj*> tagged(std::string_view t) { std::vector<Obj*> r; for (auto& o : objs) if (o.tag == t) r.push_back(&o); return r; }
  void instances(Obj& o, const float* m, int n);                     // n matrices of 16
  void raw(Obj& o, const float* d, int bytes);                       // lay 2: [P x4, V x4, K x2] each
  void setData(Obj& o, const float* iAiB, int n);                    // n lots of [iA x4, iB x2]
  void frame(const Eyes& e);                                         // send what is shared
  void share();                                                      // the light and the time on their own, for whatever is painted before the picture
  void draw(int eye, V3 at);                                         // eye: 0 or 1, or -1 for both at once
  void use(Obj& o, int eye); void vao(Obj& o); void build(Obj& o);
private:
  std::vector<std::pair<float, Obj*>> list; bool state = false; int curProg = -1; GLuint curVao = 0; int sSide = -1, sBlend = -1, sDW = -1, sDT = -1; void setState(const Mat& m); void bindTex(int unit, GLenum t, GLuint id); GLuint units[16] = {}; GLenum unitT[16] = {};
public:
  void split(std::vector<uint8_t>& geo); void trim(Obj& o, const float (*pl)[5][4], int ne);
  void forget() { curProg = -1; curVao = 0; sSide = sBlend = sDW = sDT = -1; for (auto& u : units) u = 0; }   // somebody else has been using OpenGL
};
