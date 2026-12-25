// The prototype city: plain boxes on a grid, laid out by rule and drawn with one short shader. Everything here is meant to be changed quickly.
#pragma once
#include <atomic>
#include <thread>
#include "ads.h"
#include "city.h"
#include "clouds.h"
#include "house.h"
#include "street.h"
#include "town.h"
#include "world.h"
extern const char *const HEAD, *const LOOK;   // how each shader begins, and the light they all share
struct Proto {
  void settle(World& w, bool wait);
  struct Box { V3 p, s, col; float kind, pad; };      // pad: for a house, what its front is (Town::code)          // middle, size, colour. kind: 0 a building or a piece of gear, 1 the ground, 2 the sea
  bool noClouds = false, noRays = false;      // for the speed test
  std::vector<Box> all; std::vector<float> solid, loose;   // solid: low and high corner of each box you can touch. loose: kind, x, z, y, turn of each thing you can carry
  ~Proto() { if (job.joinable()) job.join(); }
  Town town_; Street street_; Ads ads_; House::Stuff at(V3 p) const; std::vector<int> brow; std::vector<float> fronts; struct Look { int kind, tint; }; House halloran; Clouds clouds; V3 gal[3]; V3 sun; bool rays = true; int day = -1; int home = 0;
  void light(World& w, int d); float open(V3 p) const; void air(World& w, const Eyes& e);      // light: day, sunset or night; open: how much of the sky you see from a spot; air: the sunlight in the air, before each frame
  void row(float x, float z, float y, int n, bool big); void layout(); void put(World& w, std::vector<uint8_t>& geo); void start(World& w, City& c); void update(World& w, V3 eye); void touch(World& w, const V3* c, const float* r, int n); void bow(World& w, std::vector<int> which, V3 eye);
  static constexpr float EDGE = 1000, CELL = 2;   // half the shadow map (tools/bake.py knows EDGE too), and how fine the shadows are
private:
  struct Flag { V3 a, d, w; float L, len, ph; int look; }; std::vector<Flag> flags; std::vector<float> rods; Obj* cloth[3] = {}; City* town = nullptr; void pole(V3 a, V3 d, float L, float len, int look = 2); std::vector<V3> sites; std::vector<std::pair<int, int>> roles; void site(float cx, float cz); void crane(V3 p); void set(Street::Put p); bool bare(V3 lo, V3 hi) const; V3 kerbOf(int i, int j) const; float onRoad(float x, float z) const; void kerbs(); struct Roof { float x0, x1, z0, z1, y, h; int kind; }; std::vector<Roof> roofs; mutable std::vector<std::vector<int>> grid; mutable size_t gridN = 0; void screen(V3 p, V3 n, float w, float h, int k, bool lit = true); void square(); void uptown(float cx, float cz, int i, int j); void boards(); static bool inSquare(int i, int j) { return i >= -3 && i <= -1 && j >= 3 && j <= 5; } void bridge(); void queens();      // roles: boxes that are solid only for some (City::who)
  void hoist(float x0, float x1, float z0, float z1, size_t from); void putFlags(World& w, std::vector<uint8_t>& geo);
  uint32_t odd = 99; float some() { odd = odd * 1664525u + 1013904223u; return (odd >> 8) / 16777216.f; }      // its own dice, so the city stays as it was
  void add(float x0, float x1, float y0, float y1, float z0, float z1, V3 col, float code = 0); void wall(float x0, float x1, float y0, float y1, float z0, float z1, Look k, bool foot, bool crown); void rim(float x0, float x1, float z0, float z1, float y, int tint); void house(float x0, float x1, float z0, float z1, float h, Look col); void block(float cx, float cz, int i, int j); void yard(); void shadows(World& w); void cast(World& w); void bounce();  void noise(World& w);
  uint32_t seed = 7; float rnd() { seed = seed * 1664525u + 1013904223u; return (seed >> 8) / 16777216.f; }
  std::vector<float> tall, shade; std::vector<uint8_t> seen, fresh, all5; std::thread job; std::atomic<bool> ready{false}; bool busy = false; GLuint depthT = 0, shadeT = 0, openT = 0, rayT[2] = {}, rayFb[6] = {}, rayP = 0, rayV = 0; struct Beam { float R[9]; V3 C; float tx, ty; } beam[2] = {}; std::vector<int> misty; int rayB = 0, rayPart = 0, rayParts = 2, rayDay = -1; V3 rayC, rayF; float rayGo = 0, rayWhen = 0; M4 sunM; static constexpr int GN = 220, GY = 9;
  std::vector<Box> near; void hide(World& w); void whole(World& w);      // near: all boxes, the nearest first. hide: only those in sight go to the chip; whole: all of them do, for the shadows
  M4 sunQ; Obj *boxes = nullptr, *street[2] = {}, *sea = nullptr;      // street: seen from below the clouds, and from among them
  V3 sorted{1e9f, 0, 0};
};
