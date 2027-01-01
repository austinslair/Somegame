// The prototype city: plain boxes on a grid, laid out by rule and drawn with one short shader. Everything here is meant to be changed quickly.
#pragma once
#include "beside.h"
#include "hills.h"
#include <atomic>
#include <thread>
#include "ads.h"
#include "city.h"
#include "clouds.h"
#include "house.h"
#include "street.h"
#include "paving.h"
#include "town.h"
#include "world.h"
extern const char *const HEAD, *const LOOK;   // how each shader begins, and the light they all share
struct Proto {
  void settle(World& w, bool wait);
  struct Box { V3 p, s, col; float kind, pad; };      // pad: for a house, what its front is (Town::code)          // middle, size, colour. kind: 0 a building or a piece of gear, 1 the ground, 2 the sea
  bool noClouds = false, noRays = false;      // for the speed test
  std::vector<Box> all; std::vector<float> solid, loose;   // solid: low and high corner of each box you can touch. loose: kind, x, z, y, turn of each thing you can carry
  ~Proto() { Beside::wait(looking); Beside::wait(street_.looking); if (job.joinable()) job.join(); if (planner.joinable()) planner.join(); }
  Town town_; Street street_; Ads ads_; House::Stuff at(V3 p) const; std::vector<int> brow; std::vector<float> fronts; struct Look { int kind, tint, roof = -1; }; void garage(float x, float z, float a); std::vector<std::array<float, 4>> gates, stalls;      /* stalls: where a car stands in the garage, and which way */
  House halloran; Clouds clouds; V3 gal[3]; V3 sun; bool rays = true; int day = -1; int home = 0;
  void light(World& w, int d); float open(V3 p) const; void air(World& w, const Eyes& e);      // light: day, sunset or night; open: how much of the sky you see from a spot; air: the sunlight in the air, before each frame
  static inline bool gym = false; void row(float x, float z, float y, int n, bool big); void gear(); void plaza(); void layout();      // gym: the posts, bars and walls the tests of the hands were made for; the game has none of them
  void put(World& w, std::vector<uint8_t>& geo); void start(World& w, City& c); void update(World& w, V3 eye); void touch(World& w, const V3* c, const float* r, int n); void bow(World& w, std::vector<int> which, V3 eye);
  void weather(World& w, float rain, float flash);      // rain: 0 none, 1 as hard as it gets
  static constexpr float CELL = 2;   // how fine the height map is
public:
  struct Flag { V3 a, d, w; float L, len, ph; int look; }; std::vector<Flag> flags; std::vector<float> rods; Obj* cloth[3] = {}; City* town = nullptr; void pole(V3 a, V3 d, float L, float len, int look = 2); std::vector<V3> sites; std::vector<std::pair<int, int>> roles; void site(float cx, float cz); void crane(V3 p); void set(Street::Put p); void rail(); void bent(Street::Put p); bool under(const Street::Put& p) const; Wheel wheel; Metro metro; std::vector<V3> sights;      // the sundial, the stage, the obelisk, the lighthouse, the ship
  double metro0 = 0; float wet = 0, flash = 0; V3 fair[7];      // how hard it rains, a flash far away, and the light there would be without rain
  int rail0 = 0, rail1 = 0;      // which boxes are the line's
  float lean(Street::Put q, float half, float last = 1e9f); bool lawn(float x, float z) const; std::vector<std::array<float, 4>> greens, greens_off; void small(int k, float x, float face, int s, V3 c); void petties(int m, int k, int s, float x0, float x1, float face, int area); bool bare(V3 lo, V3 hi) const; bool empty(V3 lo, V3 hi) const; Map map; void ground(); void shores(); void faraway(size_t from); std::vector<Box> stand; V3 kerbOf(int i, int j) const; float onRoad(float x, float z) const; void kerbs(); struct Roof { float x0, x1, z0, z1, y, h; int kind; }; std::vector<Roof> roofs; mutable std::vector<std::vector<int>> grid; mutable size_t gridN = 0; void screen(V3 p, V3 n, float w, float h, int k, bool lit = true, float in = .36f); void escapes(); void pavement(); void dress(); void masts(); std::vector<std::array<float, 4>> backs; void tidy(); void square(); void uptown(float cx, float cz, int i, int j); bool quarter(float cx, float cz, int i, int j); void festoons(); void works(int m, int k, int s, float x0, float x1, float face, int area); void mural(V3 p, V3 n, float w, float h, bool old = false); void blank(V3 lo, V3 hi, V3 n, bool old, float dice); int rear = 0; bool shops = true; void boards(); static bool inSquare(int i, int j) { return i >= -3 && i <= -1 && j >= 3 && j <= 5; } void bridge(const Map::Span& b); void queens();      // roles: boxes that are solid only for some (City::who)
  void hoist(float x0, float x1, float z0, float z1, size_t from); void putFlags(World& w, std::vector<uint8_t>& geo); void putSea(World& w, std::vector<uint8_t>& geo); void startSea(World& w); struct Edge { V3 a, b, n; int land; }; std::vector<Edge> edges; std::vector<std::array<float, 6>> decks; void banks(); void mingle(); void balconies(); void parkland(); static constexpr float BEACH0 = 1421, BEACH1 = 1929, BEACHZ = 2730;      // edges: every shore, piece by piece, n points to the water
  uint32_t odd = 99; float some() { odd = odd * 1664525u + 1013904223u; return (odd >> 8) / 16777216.f; }      // its own dice, so the city stays as it was
  void add(float x0, float x1, float y0, float y1, float z0, float z1, V3 col, float code = 0); void wall(float x0, float x1, float y0, float y1, float z0, float z1, Look k, bool foot, bool crown); void rim(float x0, float x1, float z0, float z1, float y, int tint, int open = 15); void house(float x0, float x1, float z0, float z1, float h, Look col); static Look modern(float h, float a, float b); void top(float x0, float x1, float z0, float z1, float y, float h, Look k); void crown(float x0, float x1, float z0, float z1, float y); void terrace(float x0, float x1, float z0, float z1, float y); void build(float x0, float x1, float z0, float z1, float h, Look k); void lots(float x0, float x1, float z0, float z1, float up, bool one = false); void block(float cx, float cz, int i, int j); void yard(); void shadows(World& w); void cast(World& w); void bounce();  void noise(World& w);
  uint32_t seed = 7; float rnd() { seed = seed * 1664525u + 1013904223u; return (seed >> 8) / 16777216.f; }
  std::vector<float> tall, shade; std::vector<uint8_t> seen, fresh, all5; std::thread job; std::atomic<bool> ready{false}; bool busy = false; GLuint roofT = 0, depthT = 0, shadeT = 0, openT = 0, rayT[2] = {}, rayFb[6] = {}, rayP = 0, rayV = 0; struct Beam { float R[9]; V3 C; float tx, ty; } beam[2] = {}; void film(World& w); void thick(World& w, const Beam& b); void mirror(World& w); void drops(World& w); GLuint ringT = 0, ringP = 0, ringFb = 0; GLuint roundP = 0, roundT = 0, roundFb[2] = {}; int roundAt = 0; V3 roundL[5]; GLuint filmT = 0, airT = 0, airP = 0, airFb[5] = {}; std::vector<int> misty; int rayB = 0, rayPart = 0, rayParts = 2, rayDay = -1; V3 rayC, rayF; float rayGo = 0, rayWhen = 0; M4 sunM; static constexpr int GNX = (int)Map::W / 8, GNZ = (int)Map::H / 8, GY = 9;
  // near: the boxes round you, the nearest first; away: the rest of the city in heaps, without what is too small to see from here; slabs: the ground and the sea. hide: only what is in sight goes to the chip
  struct Heap { V3 lo, hi; int a, b; }; struct Patch { V3 lo, hi; std::vector<int> i; }; std::vector<Box> near, away, slabs; std::vector<Heap> heaps; std::vector<Patch> patches; std::vector<int> round; V3 heaped{1e9f, 0, 0}, waved{1e9f, 0, 0}; void gather(V3 eye); void hide(World& w); void whole(World& w);
  // the shadow map: three squares, one above the other. Two take turns to hold what is round you, sharp: the one is in use while the other is painted anew a strip at a time; the third holds all of the city, coarse
  static constexpr int SN = 4096, STRIPS = 32; static constexpr float SR = 700; struct Plan { V3 c; M4 m; std::vector<float> box[STRIPS]; std::vector<Street::Lot> lots; std::array<int, STRIPS + 1> from{}; } plan; void prepare(V3 c); void paint(World& w, int strip); void use(World& w); void follow(World& w, V3 eye); std::vector<float> throws; std::vector<int> lit; M4 farM; int slot = 0, strip = -1; bool planning = false; std::atomic<bool> planned{false}; std::thread planner; V3 shadeC{1e9f, 0, 0}, wasEye; float wasWhen = 0; GLuint stripT = 0, stripF = 0, atlasF = 0, castP = 0, castV = 0, castB = 0;
  M4 sunQ; World* world = nullptr; Obj *boxes = nullptr, *street[2][4] = {}, *sea = nullptr;      // street: seen from below the clouds, and from among them; Manhattan, the boroughs, all the rest that is not level, and what is, from its picture (src/paving.h)
  Paving paving; std::vector<int> paveP; static inline bool paveOff = false;
  bool beat = false, swift = false; float beatT = 0;      /* beat: this is the second of two quick pictures. swift: they come that quickly */ V3 sorted{1e9f, 0, 0}; struct Round { std::vector<Box> near, away; std::vector<Heap> heaps; std::vector<int> round; V3 eye, heaped; bool all = false; } next; Beside::Job looking; void look(Round& r);      // look: works out what stands round r.eye, beside the game
};
