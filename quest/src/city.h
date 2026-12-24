// What is solid. Boxes, sorted into squares so that a body, a hand or a line only asks about what is near.
#pragma once
#include "math.h"
#include "world.h"
struct Hit { bool ok = false; float t = 0; V3 p, n; float top = 0; int o = -1; explicit operator bool() const { return ok; } };
struct City {
  const float* cb = nullptr; int n = 0; std::vector<int> start, list; std::vector<uint32_t> mark; uint32_t tick = 0; float gx = 0, gz = 0, G = 24; int gw = 0, gh = 0; std::vector<std::vector<V3>> land; const float* awn = nullptr; int nAwn = 0;
  // flagpoles: your hands, your webs, the zip and your feet know them (o: where its box is in cb). Nothing else does, so none of them ever stops you on the way
  struct Pole { V3 a, d; float L; int o; V3 q, v; bool live = false; static float phi(float x) { return x * x * (3 - x) * .5f; } V3 at(float s) const { float x = s / L; return a + d * (s - .6f * dot(q, q) / L * x * x) + q * phi(x); } V3 way(float s) const { float x = s / L; return norm(d + q * ((3 * x - 1.5f * x * x) / L)); } };      // q: how far its tip is bent, v: how fast that changes
  std::vector<Pole> poles; Hit pole(V3 o, V3 d, float wide, float max); float poleTop(V3 p, float up, float dn, V3* off = nullptr, int* which = nullptr, float* where = nullptr) const;
  void set(const float* boxes, int count); bool isLand(float x, float z) const; Hit ray(V3 o, V3 d, float max = 200);
  template <class F> void query(float x0, float y0, float z0, float x1, float y1, float z1, F f) { uint32_t t = ++tick; int a = cx(x0), c = cx(x1), d = cz(z0), e = cz(z1); for (int j = d; j <= e; j++) for (int i = a; i <= c; i++) { int k = j * gw + i; for (int q = start[k]; q < start[k + 1]; q++) { int b = list[q]; if (mark[b] == t) continue; mark[b] = t; const float* p = cb + b * 6; if (p[0] < x1 && p[3] > x0 && p[1] < y1 && p[4] > y0 && p[2] < z1 && p[5] > z0) f(b * 6); } } }
  bool clear(float x0, float y0, float z0, float x1, float y1, float z1) { bool r = true; query(x0, y0, z0, x1, y1, z1, [&](int) { r = false; }); return r; }
  float floorBelow(float x, float y, float z) { Hit h = ray({x, y, z}, {0, -1, 0}, 600); return h ? h.p.y : isLand(x, z) ? 0 : -4; }
  bool canvas(V3 p, float e, float& y, float& side);
private: int cx(float x) const { return (int)clamp(std::floor((x - gx) / G), 0, gw - 1); } int cz(float z) const { return (int)clamp(std::floor((z - gz) / G), 0, gh - 1); }
};
