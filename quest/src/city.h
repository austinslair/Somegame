// What is solid. Boxes, sorted into squares so that a body, a hand or a line only asks about what is near.
#pragma once
#include "math.h"
#include "hills.h"
#include "world.h"
struct Hit { bool ok = false; float t = 0; V3 p, n; float top = 0; int o = -1; explicit operator bool() const { return ok; } };
struct City {
  static inline float breeze = .3f;      // how hard it blows, for the flags (as uAir.z)
  const float* cb = nullptr; int n = 0; std::vector<int> start, list; std::vector<uint32_t> mark; uint32_t tick = 0; float gx = 0, gz = 0, G = 24; int gw = 0, gh = 0; std::vector<std::vector<V3>> land; const float* awn = nullptr; int nAwn = 0; const float* front = nullptr; int nFront = 0;      // front: what the front of each house is (Town::code), or 0
  // flagpoles: your hands, your webs, the zip and your feet know them (o: where its box is in cb). Nothing else does, so none of them ever stops you on the way
  struct Pole { V3 a, d; float L; int o; V3 q, v; bool live = false; V3 F; float m = 0; V3 w; float ph = 0, droop = 0, len = 0; V3 fly(float t) const { float f = ph, g = clamp(breeze * 1.15f + .22f * std::sin(t * .43f + f) * std::sin(t * .91f + f * 2), 0, 1), k = droop * (1.30f - .65f * g) + .08f * std::sin(t * 1.3f + f * 3); return w * std::cos(k) - V3{0, std::sin(k), 0}; } static float phi(float x) { return x * x * (3 - x) * .5f; } V3 at(float s) const { float x = s / L; return a + d * (s - .6f * dot(q, q) / L * x * x) + q * phi(x); } V3 way(float s) const { float x = s / L; return norm(d + q * ((3 * x - 1.5f * x * x) / L)); } };      // q: how far its tip is bent, v: how fast that changes. F, m: what hangs on it, as parts of your own weight. w, ph, droop, len: its flag; fly: which way that flies (as in FLAGV)
  struct Ring { V3 c; float r; }; std::vector<Ring> rings;      // the rings of the masts you whirl round
  std::vector<Pole> poles; std::vector<int> bent; Pole& wake(int k) { auto& q = poles[k]; if (!q.live) { q.live = true; bent.push_back(k); } return q; } Hit pole(V3 o, V3 d, float wide, float max); float poleTop(V3 p, float up, float dn, V3* off = nullptr, int* which = nullptr, float* where = nullptr) const;
  // who a box is solid for. Hands, webs and loose things find every hollow in a wall; a body that runs along it finds its plain face
  enum { HAND = 1, WALL = 2, WALK = 4 }; std::vector<uint8_t> who; int ask = HAND; struct As { City& c; int was; As(City& c, int k) : c(c), was(c.ask) { c.ask = k; } ~As() { c.ask = was; } };
  struct Live { V3 lo, hi; int a, b; }; std::vector<Live> live;      // what moves (the trains): within which space, which boxes. The squares know nothing of them
  void set(const float* boxes, int count); bool isLand(float x, float z) const; Hit ray(V3 o, V3 d, float max = 200);
  template <class F> void query(float x0, float y0, float z0, float x1, float y1, float z1, F f) { uint32_t t = ++tick; int a = cx(x0), c = cx(x1), d = cz(z0), e = cz(z1); for (int j = d; j <= e; j++) for (int i = a; i <= c; i++) { int k = j * gw + i; for (int q = start[k]; q < start[k + 1]; q++) { int b = list[q]; if (mark[b] == t || !(who[b] & ask)) continue; mark[b] = t; const float* p = cb + b * 6; if (p[0] < x1 && p[3] > x0 && p[1] < y1 && p[4] > y0 && p[2] < z1 && p[5] > z0) f(b * 6); } } for (auto& L : live) if (L.lo.x < x1 && L.hi.x > x0 && L.lo.y < y1 && L.hi.y > y0 && L.lo.z < z1 && L.hi.z > z0) for (int b = L.a; b < L.b; b++) { if (!(who[b] & ask)) continue; const float* p = cb + b * 6; if (p[0] < x1 && p[3] > x0 && p[1] < y1 && p[4] > y0 && p[2] < z1 && p[5] > z0) f(b * 6); } }
  bool clear(float x0, float y0, float z0, float x1, float y1, float z1) { bool r = true; query(x0, y0, z0, x1, y1, z1, [&](int) { r = false; }); return r; }
  float floorBelow(float x, float y, float z) { Hit h = ray({x, y, z}, {0, -1, 0}, 600); return h ? h.p.y : isLand(x, z) ? Hills::at(x, z) : -4; }
  bool canvas(V3 p, float e, float& y, float& side);
private: int cx(float x) const { return (int)clamp(std::floor((x - gx) / G), 0, gw - 1); } int cz(float z) const { return (int)clamp(std::floor((z - gz) / G), 0, gh - 1); }
};
