// The front doors and the sash windows: heavy things on real hardware. The web game's src/hinges.js, in C++.
#pragma once
#include "city.h"
#include "player.h"
#include <functional>
struct Hold3 { V3 p, dir, n; };                                                             // where a glove closes on it, and which way the bar runs
struct Door {
  City* city = nullptr; int i = 0, o = 0; float x = 0, z = 0, w = 1, y0 = 0, y1 = 2, b0 = 0, b1 = 0, max = 1.62f, a = 0, v = 0, want = 0, lever = 0, hy = 0, hs = 0, bs = 0, by = 0, bolt = 0, dir = 1, kt = 0, palm = 0, crk = 0, off = 0, roll = 0; bool shut = true, locked = false, opened = false, done = false; int held = -1; enum { LEVER, EDGE, BOLT } kk = LEVER; float ks = 0, kt0 = 0, ky = 0; std::function<void(const char*, float)> on; float face[2] = {};
  void start(City& c, int i, const float* d); void lock(); void unlatch(); bool grab(int id, V3 p, float roll); bool hold(int id, V3 p, float roll); void release(int id); Hold3 grip() const; bool touch(int id, V3 p, float dt, V3 v, V3& at, V3& n); void update(float dt, Player& p);
private: V3 at(float s, float t) const { float c = std::cos(a), n = std::sin(a); return {x + s * c + t * n, 0, z - s * n + t * c}; } void polar(float X, float Z, float& D, float& f) const { D = std::hypot(X - x, Z - z); f = std::atan2(-(Z - z), X - x); } float gap(float D, float r) const; void push(float to, float dt, float top); void body(Player& p, float dt);
};
struct Sash {
  City* city = nullptr; int i = 0, o = 0; float x0 = 0, x1 = 0, y0 = 0, y1 = 0, z = 0, h = 0, lift = 0, a = 0, v = 0, goal = -1, want = 0, off = 0, side = 1, gx = 0, bolt = 0, kt = 0, sent = 0, rub = 0, roll = 0; bool locked = false, rail = true, done = false; int held = -1; std::function<void(const char*, float)> on;
  void start(City& c, int i, const float* q); void lock(); bool grab(int id, V3 p, float roll); bool hold(int id, V3 p, float roll); void release(int id); Hold3 grip() const; void update(float dt, const Player& p); float cx() const { return (x0 + x1) / 2; } float cy() const { return y0 + h + .015f; } float bar() const { return y0 + a * lift + .04f; }
};
