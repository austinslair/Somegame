// The big wheel by the beach: twenty cabins that hang level while it turns. Like the trains, where it stands follows from the clock alone
#pragma once
#include <vector>
#include "city.h"
#include "math.h"
struct Wheel {
  static constexpr int N = 20; static constexpr float R = 22, Y = 25.6f, TURN = 180, STEP = 2 * PI / N;      // cabins; from the hub to where they hang; how high the hub is; seconds for once round
  V3 o; bool on = false; double now = -1; float a = 0, was = 0;      // o: the middle of the hub; a, was: how far round it is, now and a frame ago
  void go(double t) { const float b = (float)(std::fmod(t, (double)TURN) / TURN * 2 * PI); was = now < 0 ? b : a; a = b; now = t; }
  float da() const { return std::remainder(a - was, 2 * PI); }
  V3 spot(int i, float at) const { const float b = at + i * STEP; return o + V3{std::cos(b) * R, std::sin(b) * R, 0}; }      // where a cabin hangs
  V3 turned(V3 q) const { const float d = da(), c = std::cos(d), s = std::sin(d); q -= o; return o + V3{q.x * c - q.y * s, q.x * s + q.y * c, q.z}; }      // where a spot on the rim is now
  int cabin(V3 q, float at, float g) const { for (int i = 0; i < N; i++) { const V3 k = q - spot(i, at); if (std::fabs(k.x) < 1.2f + g && std::fabs(k.z) < 1.02f + g && k.y > -2.82f - g && k.y < -.25f + g) return i; } return -1; }
  bool rim(V3 q, float g) const { q -= o; const float r = std::hypot(q.x, q.y); return r > 2.4f && r < R + .30f + g && std::fabs(q.z) < 2.0f + g; }
  int box = -1; void room(std::vector<float>& solid, std::vector<float>& fronts); void solids(City& c, std::vector<float>& solid, V3 near);
};
