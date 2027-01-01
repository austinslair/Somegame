// The exported world: what tools/bake.py wrote down, put on the graphics chip, and drawn again every frame.
#pragma once
#include "gl.h"
#include "math.h"
#include <functional>
#include <map>
#include <string>
#include <string_view>
#include <unordered_map>
#include <vector>
typedef float F4 __attribute__((vector_size(16)));      // four at a time
struct Uni { std::string name; int key = -1;      /* its name as a number, so that nobody has to compare letters while a picture is drawn */ int comp = 1, n = 1; std::vector<float> v; int tex = -1; int loc = -1; int unit = -1; };
// alt: the same shader with only what is needed for one kind of stuff: [kind * steps + how much can be left out: 1 it and your eyes are well below the clouds, 2 and it is close by]. A shape is sorted by kind, Geo::cut says where each begins
struct Prog { int vo, vl, fo, fl; GLuint id = 0; GLint uModel = -1, uEye = -1; int lastMat = -1, lastVer = -1; bool single = false; std::vector<int> alt; int steps = 2; float lastModel[16]; std::unordered_map<std::string, GLint> locs; GLint loc(const std::string& n); std::vector<GLint> byKey; GLint at(Uni& u); struct Pic { int slot; GLint l; }; std::vector<Pic> pics; bool asked = false; };      // byKey: where each name lies, by its number. pics: which of the shared pictures it looks at
int keyOf(const std::string& n);
struct Mat { int prog, side, transp, depthW, depthT, blend; std::vector<Uni> u; int8_t pictures = -1;      /* has it pictures of its own */ bool dirty = true; int ver = 0; std::map<std::string, GLuint> own; Uni* get(const char* n); void set(const char* n, std::initializer_list<float> v); };
struct Attr { int loc, size; char type; int stride, off, len, inst; };
struct Geo { char it; int io, count, verts; float rad = 1e9f; std::vector<Attr> a; std::vector<int> cut; };
struct Obj {
  std::string tag; int mat, geo; float first = 0;      /* whole ones: how far off the first of them is */ bool points; int order, inst, n, im, ic; M4 model; V3 c; float r; std::vector<float> num; int8_t kind = -1; uint8_t odd = 0;      /* kind: see World::sort. odd: 1 hidden while you are deep down, 2 the sea, 4 towers and plain boxes, 8 the street */
  GLuint vao = 0, dyn = 0, dynC = 0; int count = -1; bool on = false; bool whole = false; float roof = 1e9f; const std::vector<V3>* spots = nullptr; std::vector<int> ends; V3 lo{1, 1, 1}, hi{0, 0, 0}; int lay = 0; int from = -1; bool rung = false;      /* rung: it was last drawn out of the ring. from: where in World::ring its instances of this picture begin */ std::vector<float> cpu;   // cpu: instances that are tried against the view one by one
  // spots: middles of balls of radius r that hold all of it, for what has no one middle. ends: where the balls of each part (Geo.cut) stop, for what is drawn part by part. lo, hi: the box it fits in, when known: closer than the ball
  // dyn: a buffer of instances we fill ourselves. whole: do not test it against the view
};
struct Data { int off, n, w; char t; };
// Everything the shaders share, in the order the graphics chip wants it (std140)
struct Globals {
  float uPL[4][4]; float uPC[4][4]; float uAir[4];
  V3 uSun; float uTime; V3 uSunCol; float uLit; V3 uTop; float uFog; V3 uHor; float uCloud; V3 uAmb; float uStars; V3 uBounce; float uRain; V3 uCam; float uSea; V3 uGlow; float uMist;
  float uClT[2]; float uClK, uShK; float uNight, uExp, uPLn, uIndoors;      // uIndoors: 1 in a room, 0 in the open
  float uHaze[4];      // how thick the air is, how fast it thins out above the streets, how far round the traffic lights are
  float uDk[4], uRV[12]; V3 uRC; float uPave = 99;      /* the finest dot the picture of the streets has */ float uRT[4];      // where the picture of the air was taken from, and which of the skies are mixed
};
struct Eyes { M4 proj[2], view[2]; float cam[2][4]; };
// What the eyes can see: the edges of both views, and a few big walls near by that hide whatever stands behind them
struct Sight {
  int ne = 0; float pl[2][5][4]; V3 eye[2]; struct Wall { V3 lo, hi; int n[2] = {}; F4 cut[2][3][7]; }; std::vector<Wall> walls; void wall(V3 lo, V3 hi);      /* cut: the faces of the shadow it throws, seen from each eye */ void look(const Eyes& e, int one);
  bool ball(V3 c, float r) const { for (int e = 0; e < ne; e++) { bool in = true; for (auto& p : pl[e]) if (p[0] * c.x + p[1] * c.y + p[2] * c.z + p[3] < -r) { in = false; break; } if (in) return true; } return false; }
  bool box(V3 lo, V3 hi) const { for (int e = 0; e < ne; e++) { bool in = true; for (auto& p : pl[e]) if (p[0] * (p[0] > 0 ? hi.x : lo.x) + p[1] * (p[1] > 0 ? hi.y : lo.y) + p[2] * (p[2] > 0 ? hi.z : lo.z) + p[3] < 0) { in = false; break; } if (in) return true; } return false; }
  bool behind(V3 lo, V3 hi) const;      // all of it, for both eyes, behind one and the same wall
};
struct World {
  Sight sight;
  std::vector<Prog> progs; std::vector<Mat> mats; std::vector<Geo> geos; std::vector<Obj> objs; std::map<std::string, Data> data; std::map<std::string, std::vector<float>> num; std::vector<uint8_t> dat; std::map<std::string, int> shared;
  struct Tex { GLenum target = GL_TEXTURE_2D; GLuint id = 0; }; std::vector<Tex> tex; std::map<std::string, GLuint> named;   // named: textures the game makes itself (shadows)
  GLuint buf = 0, ubo = 0, eyeUbo = 0; Globals g{}; Eyes eyes{}; bool multiview = false, srgbWrite = true; int drawn = 0, tris = 0; size_t primed = 0; unsigned skip = 0; bool deep = false, dry = false;      /* deep: no stair shows you the sky. dry: by a stair into the subway, far from any water */ int sort(const Obj& o) const; void know(Obj& o); GLuint pic[48] = {};      /* skip: kinds of things left out, for the speed test. sort: 0 sky, 1 street, 2 plain blocks, 3 walls, 4 windows, 5 walls far off, 6 you, 7 the rest */ std::function<void(World&, std::vector<uint8_t>& geo)> more;   // more: adds shapes, shaders and things of its own before all of it goes to the chip
  bool load(); bool compile(int i); int compiled = 0; bool ready() const { return compiled >= (int)progs.size(); }
  const float* f(const char* k, int* n = nullptr) const { auto i = data.find(k); if (i == data.end()) { if (n) *n = 0; return nullptr; } if (n) *n = i->second.n; return (const float*)(dat.data() + i->second.off); }
  std::vector<Obj*> tagged(std::string_view t) { std::vector<Obj*> r; for (auto& o : objs) if (o.tag == t) r.push_back(&o); return r; }
  void instances(Obj& o, const float* m, int n);                     // n matrices of 16
  void raw(Obj& o, const float* d, int bytes);                       // lay 1: boxes [iPos x3, iSize x3, iCol x3, iSty x2], lay 2: threads [P x4, V x4, K x2], lay 3: cloth [position x3, normal x3]
  std::function<void()> hide;      // once it is known where the eyes look, before anything is drawn
  std::function<void(const Eyes&)> before; void frame(const Eyes& e);                                         // send what is shared
  void share();                                                      // the light and the time on their own, for whatever is painted before the picture
  void draw(int eye, V3 at);                                         // eye: 0 or 1, or -1 for both at once
  void use(Obj& o, int eye, int part = -1, int low = 0); void vao(Obj& o); void build(Obj& o);
  struct Item { float key; Obj* o; int part, low; }; std::vector<Item> list;      // what the last picture was made of
private:
  bool state = false, owned = false; int curProg = -1, curMat = -1; GLuint curVao = 0; int sSide = -1, sBlend = -1, sDW = -1, sDT = -1; void setState(const Mat& m); void bindTex(int unit, GLenum t, GLuint id); GLuint units[16] = {}; GLenum unitT[16] = {};
public:
  void trim(Obj& o); std::vector<float> ring; GLuint ringB[3] = {}; size_t ringN[3] = {}; int ringK = 0;      // ring: what is in view of everything there are many of, all in one go. Three buffers by turns, so that the chip is never still reading the one that is filled
  void forget() { curProg = -1; curVao = 0; sSide = sBlend = sDW = sDT = -1; for (auto& u : units) u = 0; }   // somebody else has been using OpenGL
};
