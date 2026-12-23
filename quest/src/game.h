// One frame of Longline on a headset: hands and head in, movement, everything that streams round you, and where the eyes end up.
#pragma once
#include "day.h"
#include "player.h"
#include "sound.h"
struct XHand { bool ok = false; V3 p; Q4 q; float trig = 0, grip = 0, x = 0, y = 0; bool a = false, b = false, click = false, thumb = false; };
struct XIn { V3 p{0, 1.65f, 0}; Q4 q; XHand h[2]; float fps = 0, gpu = 0; };
struct Buzz { int side; float amp, sec; };
struct Grip { enum K { none, flat, ledge, bar } k = none; V3 p, n, dir; float top = 0, rad = 0; };
struct Cord { std::vector<V3> u, v, p; float load = 0; Cord(int n = 24) : u(n), v(n), p(n) {} void start(V3 d, float size); std::vector<V3>& step(V3 a, V3 b, float dt, float len, float load, const V3* vel, const V3* hand, float floor, bool soft); };
struct Hold { bool ok = false, thin = false, round = false; V3 lo, hi, c; int a = 0; float h[2] = {}, turns = 0, dir = 0; };
struct HandS { V3 p, raw, w, off, dir, ease, at; Q4 rot, rq; bool fresh = false, climb = false, own = false, used = false, cocked = false, touched = false, pressed = false, wasGrip = false, wasCast = false, wasA = false, wasB = false, wasClick = false, last = false; int haul = -1, mode = -1; float want = 0, kick = 0, bite = 0, over = 0, buzz = 0, mt = 0, cur[5] = {.2f, .2f, .2f, .2f, .2f}, fold[4] = {}, fit[5] = {}, fitT = 0, ready = 0, preD = 0; bool pre = false; V3 preN; float wide = 0; int preT = 0; Grip k; struct { bool on = false; V3 o, p; Q4 c, r; } pin; V3 tp, tn; V3 mk, mn; float mkK = 0; float side = 0, turnK = 0; V3 ax{1, 0, 0}; };
struct Game {
  World w; City city; Player p{city}; Day day; Sound snd; XIn in; std::vector<Buzz> buzz; float time = 0; bool started = false;
  bool load(); bool warm();              // warm: compile one shader; true when there are none left
  void step(float dt); M4 eyeView(V3 lp, Q4 lq) const { return M4::view(rigP + q * lp, q * lq); } V3 eyeAt(V3 lp) const { return rigP + q * lp; } V3 rigP; Q4 q; V3 head() const { return rigP + q * in.p; }
  void goTo(int place); int place = 0; bool showText = true; std::string msg;   // msg: said instead of the numbers, while loading
  int resW = 0, resH = 0;
  void look(V3 at, V3 to);               // tests only: stand the camera somewhere
private:
  HandS hs[2]; float turn = 0, snap = 0; bool flip = false, wound0 = false, hasHead = false; Q4 wallQ, free; V3 spin, pivot, slide, eyeW, lastHead; int stood = 0; float sx = 0, sy = 0, pace = 0; int foot = 0; float walk = 0;
  void controls(float dt, In& i); void after(float dt); void pose(int h, float dt); Hit castRay(int h); void take(int h); bool give(int i); void hap(int s, float a, float ms) { buzz.push_back({s, a, ms / 1000}); } V3 seen(int h) const { return hs[h].fresh ? hs[h].at : p.pos + hs[h].off; } Q4 gloveQ(int h) const; bool onWeb(int h) const; Grip gripAt(V3 g, V3 eye, float R);
  void events(); void webs(float dt); void stream(float dt); void lods(); void hearing(float dt); void text();
  std::vector<Obj*> main, tanks, halo, bike, near, tree, bit, dark, hall, mark, prop, close, folk, shade, world, home; std::vector<Obj*> glove, web, aim; Obj *shafts = nullptr, *burst = nullptr, *dust = nullptr; struct Pool { Obj *a = nullptr, *b = nullptr; const float* d; int n, cap; float R; std::vector<std::vector<int>> grid; }; std::vector<Pool> pools; struct Front { Obj *a = nullptr, *b = nullptr; const float* d; int n, cap; float D; }; std::vector<Front> fronts; struct Lod { Obj* o[5] = {}; const float* d; int n, max, kind, hn; }; std::vector<Lod> lod; struct Still { Obj* o[5] = {}; int n; }; Still still[3]; Obj* bay[2][3] = {}; Obj* keep[2] = {};
  float lodT = 0, parkT = 0; V3 parked{1e9, 0, 0}; float bayX = 1e9; float see[7] = {1, 1, 1, 1, 1, 1, 1}; int seeK = 0; float vis = 0, windA = 1, windK = .4f, windFar = 0, windT = 9; Cord cord[2]; float lineAge[2] = {}; std::vector<V3> lastPts[2]; V3 lastN[2]; struct Cut { std::vector<V3> p, o; float t = 9, seg = 0; bool wall = true; V3 n, end, ev; }; Cut cuts[4]; int cutI = 0; Hold hold[2]; bool held[2] = {}; std::vector<V3> tailP[2], tailO[2]; float vyWas = 0, T0[2] = {}, tautT = 0, inT = 0; bool inside = false; int frame = 0; GLuint txProg = 0, txTex = 0, txVao = 0, txBuf = 0; float fpsShow = 72; float vig = 0;
public: void drawText(int eye);
};
