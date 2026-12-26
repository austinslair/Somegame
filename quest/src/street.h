// What stands in the streets of Manhattan and Queens: lamps, traffic lights, hydrants, trees; the bridge over the river; the houses on the other side of it; and the papers the wind takes along
#pragma once
#include "wheel.h"
#include <array>
#include <functional>
#include "city.h"
#include "map.h"
#include "metro.h"
#include "math.h"
#include "world.h"
// what a lamp overhead gives to a spot at night: p where, n which way it looks
#define LAMPS "uniform mediump sampler2D uLamps;mediump vec3 lamps(highp vec3 p,mediump vec3 n){if(uSunCol.r>1.2&&uSun.y>.4)return vec3(0.);highp vec2 w=texture(uLamps,vec2((p.x+1000.)/3744.,(p.z+1264.)/4064.)).rg;highp float h=p.y-w.y*31.875;highp vec2 q=abs(p.xz-vec2(-135.,337.5))-vec2(50.,58.);mediump float sq=clamp(1.-max(q.x,q.y)*.038,0.,1.)*clamp(1.15-p.y*.013,0.,1.),hue=.5+.5*sin(p.x*.055+p.z*.083+p.y*.05);return mix(vec3(.95,.42,.50),vec3(.36,.58,1.),hue)*(sq*sq*(uSunCol.r<1.2?.46:.12)*(.75+.25*n.y))+vec3(1.,.66,.34)*(w.x*w.x*(uSunCol.r<1.2?5.6:1.1)*(.62+.38*n.y)*smoothstep(12.5,3.,h)*step(-2.,h));}\n"
struct Street {
  enum { LAMP, SIGNAL, HYDRANT, MAILBOX, BASKET, TREE, TALLTREE, SPAN, TOWER, JOINT, RAIL, ROW, FRAME, SEMI, POLE, WIRES, FENCE, ROW2, FRAME2, SEMI2, TUDOR, TUDOR2, HEDGE, BIN, BOARDS, RIG, TABLE, BALL, EL, STOP, STAIR, CHURCH, COURT, DINER, BAY, ROOFDOOR, DOCK, STEPS, WHEEL, TANK, STACK, LIGHTS, GATE, ESCAPE, ESCLOW, ESCTOP, QUAY, BULK, ROCKS, PILE, DOCKSIDE, HANDRAIL, TREE2, TALLTREE2, BENCH, TROUGH, PENT, CHILLER, SHELTER, KIOSK, CART, BIKES, BOXES, GRATE, BACKDOOR, TRAIN, PLAT, PEND, ROOM, BEND, RSPAN, RGATE, STOPEND, DOORS, SECTOR, CABIN, LOUNGE, DRIVE, NEEDLE, KINDS };
  static constexpr float SHORE = 1244, SIDE = 376, UP0 = 552, UP1 = 702, DOWN0 = 1182, DOWN1 = 1332, DECK = 18, HALF = 80, TRUSS = 10.2f;      // of the first bridge, along x: the bank, where the road climbs and comes down again, how high it runs; half of what one tower carries, and how far to the side its walls of steel stand
  static constexpr float ESCX = 2.45f, ESCZ = 1.10f, ESC0 = .54f;      // a fire escape: half as wide as this, how far out, how high its first landing is above the two storeys it belongs to
  static float top(float x) { return 11 + 31 * std::pow(std::max(0.f, 1 - x / HALF), 1.7f); }      // how high the steel stands above the road, x metres from a tower
  static float road(float x, float z = 0) { const auto* s = Map::span(x, z); return s ? s->road(x) : 0; }
  struct Put { V3 p; int k; float a; V3 c{1, 1, 1}; float s = 0, big = 1, wide = 1; };      // a: which way it looks (its front is +z, an arm +x), c: its paint, s: how steep it lies, big: how big
  struct Hard { V3 lo, hi; int who; float code; int only = 0; };      // what you can touch of it. code: as in Proto::fronts. only, for trains: 1 the driver's room before, 2 seats in its place, 3 and 4 the same behind, 5 the sliding doors
  std::vector<V3> spill;      // where shops light the pavement
  float leafy = 0;      // how much of a tree there is near you
  std::vector<Put> puts; static const std::vector<Hard>& hard(int k); void glow(World& w);
  void put(World& w, std::vector<uint8_t>& geo); void start(World& w); void update(World& w, V3 eye); void wheels(World& w, const Wheel& m, V3 eye); void trains(World& w, const Metro& m, V3 eye); struct Lot { int strip, g, l, put; }; void casters(World& w, V3 u, V3 c, float R, float u0, float u1, int strips, bool far, std::vector<Lot>& out) const; void cast(World& w, const Lot* a, const Lot* b, GLuint buf) const;      // casters: which of them throw a shadow in which strip of the map; cast: draws them there
  // papers: up to N of them round you
  struct Sheet { V3 p, v, w; Q4 q; int look = 0; float ph = 0, floor = 0, curl = 0; bool on = false, down = false; }; static constexpr int N = 9; Sheet sheets[N]; void blow(World& w, City& c, V3 eye, V3 going, float dt, float& rustle);
  // what else the wind moves: steam, streaks of dust, a whirl of leaves, washing on lines, and the pigeons, who only mind you
  struct Line { V3 a, b; float seed; }; std::vector<Line> lines; struct Bird { V3 p, v; float yaw = 0, open = 0, ph = 0, wait = 0, nod = 0, t = 0, floor = 0, turn_ = 0, to = 0, pace = 0, go = 0, walk = 0; int flock = -1; bool up = false; }; static constexpr int BIRDS = 21, FLOCK = 7; Bird birds[BIRDS]; struct Roost { V3 p; float r, till = 0; }; std::vector<Roost> roosts; int home[BIRDS / FLOCK] = {-1, -1, -1}; float flutter = 0, look = 0;      // flutter: how near you birds take off
  void windy(World& w, City& c, V3 eye, V3 going, float dt);
  // grass near you (lawn: whether a spot is one), and the nets of the courts (basket: a ball meets them)
  std::function<bool(float, float)> lawn; struct Sod { int x, z; float y; }; std::vector<Sod> sod; struct Net { V3 p; float t = 9, k = 0; V3 d; }; std::vector<Net> nets; std::vector<Put> stalls; void turf(World& w, City& c, V3 eye, float dt); float basket(V3 p, V3& v, float dt);
private: Obj *steam = nullptr, *streak[2] = {}, *whirl = nullptr, *wash = nullptr, *dove = nullptr, *glass = nullptr, *blade[2] = {}, *hoop = nullptr; float sell = 3; V3 whirlP, blown, steamed{1e9f, 0, 0}; float whirlT = 9, whirlK = 0; std::vector<std::vector<int>> cells; std::vector<int> far_; Obj *obj[KINDS][3] = {}, *leaf[5][3] = {}, *paper = nullptr, *halo = nullptr, *torn = nullptr; V3 at{1e9f, 0, 0}, gone; uint32_t dice = 5; int turn = 0; float rnd() { dice = dice * 1664525u + 1013904223u; return (dice >> 8) / 16777216.f; }
};
