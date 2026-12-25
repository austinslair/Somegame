// One real building: the Halloran, twelve storeys of brick and limestone on the corner of the yard, as they built them in New York in 1911.
#pragma once
#include <atomic>
#include <thread>
#include "city.h"
#include "world.h"
struct House {
  enum Stuff { NONE, GLASS, BRICK, STONE, IRON, WALK };
  static constexpr float CX = 45, CZ = -112.5f, HX = 27.3f, HZ = 20.7f, TOP = 46.f, KERB = .15f;      // where it stands, half its size, how high the roof is
  std::vector<float> box, awn; std::vector<uint8_t> kind; bool wait = false;      // box: low and high corner of each solid; kind: who it is solid for (City::HAND, WALL, WALK)
  ~House() { if (job.joinable()) job.join(); }
  void layout(); void put(World& w, std::vector<uint8_t>& geo); void start(World& w); void update(World& w, V3 eye);
  void light(World& w, V3 sun, int day, std::vector<float> town);      // town: the boxes round it, nine numbers each: corners and colour. They are what its windows mirror
  void depth(World& w, GLint where); void shadow(World& w, V3 sun, const std::function<void(GLint)>& others); void settle(World& w);
  Stuff at(V3 p) const; void knock(World& w, V3 p, float hard);      // what it is made of at a spot; a pane there shivers
private:
  struct Side { V3 o, r, n; float W; }; struct Open { float a0, a1, y0, y1; int type; float in; }; struct Win { int f; float a, y, k; bool ac; }; struct Esc { int f; float a, y, rise; };
  Side side[4]; std::vector<Open> open[4]; std::vector<Win> wins; std::vector<Esc> esc; std::vector<int> mats; std::vector<std::pair<int, int>> own; int first = 0; V3 seen{1e9f, 0, 0}; V3 on(int f, float a, float y, float d) const { const Side& s = side[f]; return s.o + s.r * a + s.n * d + V3{0, y, 0}; } M4 turn(int f, float a, float y, float d, float k = 1) const;
  Obj *win[2] = {}, *ac[2] = {}, *iron[2] = {}, *stair[2] = {}, *trim[4] = {}, *all[3] = {}; GLuint wall = 0, bump = 0, mirror = 0, near = 0; std::thread job; std::atomic<bool> done{false}; bool busy = false; std::vector<uint8_t> pic; int hit = 0;
};
