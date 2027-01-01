// The traffic: cars, cabs, vans and trucks that drive by the lights, wait for one another and for you, and can be touched, pushed, webbed and lifted. Driving is in traffic.cpp, how they look in autos.cpp; what they are made of is baked by tools/cars
#pragma once
#include <deque>
#include <functional>
#include "hull.h"
#include "map.h"
#include "things.h"
#include "world.h"
struct Auto {
  Body* b = nullptr; int model = 0, paint = 0, id = 0; bool cab = false, drives = false, parked = false, known = false; V3 home; Q4 homeQ;
  int road = -1, lane = 0, next = -1, nlane = 0, stop = -1; float s = 0, v = 0, off = 0, zeal = 1, wait = 0, stuck = 0, horn = 0, calm = 0, a = 0; bool bend = false; V3 P[3]; float L = 0, u = 0;      // stop: the crossing it has for itself. bend: it is on a crossing, from P0 by P1 to P2, L long, u of it done
  float roll = 0, steer = 0, steerTo = 0, brake = 0, alarm = 0, far = 1e9f; int blink = 0; V3 was, wasV; bool lift = false;
  float siren = 0, next_ = 0, halt = 0, haltAt = -1, mind = 0, fear = 0, way = 0, side = 0, sideTo = -1, drift = 0; int want = -1, yield = 0;      // siren: how long it still howls, next_: until it does again. haltAt, halt: where it pulls up, and for how long. want, mind: the lane it means to change to, and since when it says so. side: how far beside its lane it drives, until sideTo. fear: it gets away from something. yield: it lets somebody by
};
struct Traffic : Hull {
  static constexpr int LODS = 4, CARS = 100;
  static bool load();
  struct Road { int a, b, back = -1, dir; float len, from, to, off[2]; bool ok[2]; bool wide; }; struct Node { V3 p; int out[4] = {-1, -1, -1, -1}; bool light = false; int held = -1; };
  std::vector<Node> nodes; std::vector<Road> roads; std::deque<Auto> cars; std::vector<std::array<float, 4>> parked;
  void plan(City& c, const Map& ground); void people(Things& t); void update(float dt, V3 you, V3 to, double clock, Things& t, int friends); static constexpr float CYCLE = 44; static int lamp(V3 node, bool across, double clock);      // lamp: 0 green, 1 amber, 2 red
  struct Toot { V3 p; float vol, rate; const char* what; }; std::vector<Toot> toots; float busy = 1; int near_ = -1; float hum = 0; int wail = -1; V3 scare; float scareT = 0;      // scare: where a car is thrown about
  void swap(Auto& a, Auto& b);      // b drives on in the place of a
  void put(World& w, std::vector<uint8_t>& geo); void start(World& w); void show(World& w, V3 eye, V3 to, float dt);
private:
  std::vector<int> close, loud; std::vector<Auto*> here;      /* loud: who howls. here: the cars that are out */ float closeT = 0, tootT = 5; bool filled = false; V3 was; uint32_t seed = 9127; float rnd() { seed = seed * 1664525u + 1013904223u; return (seed >> 8) / 16777216.f; }
  V3 on(const Road& r, float s, float off, V3* d = nullptr) const; bool open(City& c, V3 a, V3 b, float w) const; bool route(Auto& c); void curve(const Auto& c, V3 P[3], float& L) const; V3 ahead(const Auto& c, float d, V3* dir) const; bool place(Auto& c, V3 you, V3 to, bool first); void away(Auto& c); bool clear(const Auto& c, float off, float back, float front) const; void mind(Auto& c, float dt, float gap, float lead, float top, bool line, int why); void drive(Auto& c, float dt, V3 you, double clock, Things& t); void pose(Auto& c, float dt); void let(Auto& c); City* city = nullptr; const Map* map = nullptr;
  Obj *body[MODELS][LODS] = {}, *glass[MODELS] = {}, *shade = nullptr, *beam = nullptr, *glow = nullptr; std::vector<float> I[MODELS][LODS], G[MODELS], S_, B_, W_;
};
