#pragma once
#include "world.h"
#include <vector>
// The streets, painted once instead of in every picture. Their pattern (stones, lanes, cracks, holes, paint) is long work for the chip and never changes, so it is painted here from above: a square round you
// with a dot every 2 mm, one twice as wide with a dot every 4 mm, and so on up to the whole map. The picture on the headset only looks it up, and lights it. When you move, the strips that come into a square are painted over the ones that leave it
struct Paving {
  static constexpr int N = 2048, LEVELS = 11, FINE = 4; static constexpr float T0 = .00205f;      // dots along a side, squares, how many of them also know which way the stones lean; the smallest dot, so that the last square holds the map without an end
  struct Slab { V3 p, s, col; float kind, pad; };
  void start(World& w, const std::vector<int>& progs); bool lay(World& w, const void* slabs, int n); void update(World& w, V3 eye, float dt);
  void fresh() { for (auto& s : q) s = {}; }      // forgets all it has
  bool on = false, all = true;      // all: whatever is missing is painted at once, as behind the loading screen; else a little in every picture
  float least = 99;      // the finest dot there is right now
  long painted = 0;      // dots, for the tests
  static bool flat(const Slab& s) { return s.kind < 1.5f && s.pad >= -1 && std::fabs(s.p.y + s.s.y * .5f) < .005f; }      // what lies level with the street
 private:
  struct Square { int x = 0, z = 0, done = 0; bool good = false; } q[LEVELS]; GLuint pic[2] = {}, fb[LEVELS] = {}, vao = 0, buf = 0; std::vector<int> prog; std::vector<float> edge; int from[4] = {}; V3 last{1e9f, 0, 0};
  void paint(World& w, int k, int x0, int z0, int x1, int z1);
};
