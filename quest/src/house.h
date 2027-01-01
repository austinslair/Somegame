// One real building: the Halloran, twelve storeys of brick and limestone on the corner of the yard, as they built them in New York in 1911.
#pragma once
#include <atomic>
#include <thread>
#include "city.h"
#include "kin.h"
#include "world.h"
struct House {
  enum Stuff { NONE, GLASS, BRICK, STONE, IRON, WALK, PLATE };      // IRON: the bars of ladders and fire escapes. PLATE: solid metal, a wall of it or a machine
  static constexpr float CX = 45, CZ = -112.5f, HX = 27.3f, HZ = 20.7f, TOP = 46.f, KERB = .15f;      // where it stands, half its size, how high the roof is
  struct Steps { V3 a, u, s, n; float L, first; }; std::vector<Steps> climbs;      // the ladders: foot, way up, to the right, how long. First the four from the street
  std::vector<float> box, awn; std::vector<uint8_t> kind; bool shown = false; int step = 0, rest = 0; GLuint fbo[2] = {}, rbo[2] = {}; bool prepare(World& w); int left() const; bool wait = false, plain = false; std::vector<Kin> kin;      // plain: no photographs, for tests that look at nothing. box: low and high corner of each solid; kind: who it is solid for (City::HAND, WALL, WALK)
  ~House() { if (job.joinable()) job.join(); }
  bool owns(int i, int j) const { for (auto& k : kin) if (k.bi == i && k.bj == j) return true; return false; }
  void layout(); void put(World& w, std::vector<uint8_t>& geo); void start(World& w); void update(World& w, V3 eye);
  void light(World& w, V3 sun, int day, std::vector<float> town);      // town: the boxes round it, nine numbers each: corners and colour. They are what its windows mirror
  void depth(World& w, GLint where, const M4* strip = nullptr); void shadow(World& w, V3 sun, const std::function<void(GLint)>& others); void settle(World& w);
  Stuff at(V3 p) const; bool ladder(V3 p, V3* out = nullptr) const; bool over(V3 p, V3& n, float& top) const;      // over: p is near the top of a ladder; n points away from the wall, top is what you have to get over
  void retake() { due = true; step = 0; for (auto& k : kin) k.due = true, k.step = 0; }      // the light has changed: the walls want a new photograph
  void knock(World& w, V3 p, float hard);      // what it is made of at a spot; a pane there shivers
private:
  typedef Kin::Side Side; struct Open { float a0, a1, y0, y1; int type; float in; }; struct Win { int f; float a, y, k; bool ac; }; struct Esc { int f; float a, y, rise; }; struct Bit { int o, f, what, cell; };      // Bit: a piece of the building. what: 1 the crown of a wall, 2 its trimmings, 3 and 4 the coolers from near and from far
 
  Side side[4]; std::vector<Open> open[4]; std::vector<Win> wins; std::vector<Esc> esc; std::vector<Bit> bits; std::vector<float> metal; void rungs(V3 a, V3 u, V3 s, V3 n, float L, float first); std::vector<int> mats; std::vector<std::pair<int, int>> own; int first = 0; V3 seen{1e9f, 0, 0}; V3 on(int f, float a, float y, float d) const { const Side& s = side[f]; return s.o + s.r * a + s.n * d + V3{0, y, 0}; } M4 turn(int f, float a, float y, float d, float k = 1) const;
  Obj *win[2] = {}, *ac[2] = {}, *iron[2] = {}, *stair[2] = {}, *fan = nullptr; GLuint wall = 0, bump = 0, mirror = 0, near = 0, face = 0; Obj* flat = nullptr; int quad = -1; int snap[2] = {-1, -1}; bool due = false, far[4][9] = {}; void photo(World& w); std::thread job; std::atomic<bool> done{false}; bool busy = false; std::vector<uint8_t> pic; int hit = 0;
};
