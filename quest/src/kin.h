// The Halloran's neighbours: a stepped stone tower, an office tower of glass, a cast-iron loft and a row of brownstones. All four are built bay by bay from the same few tools (mesh.h) and drawn like the Halloran: the real thing close by, its photograph further off
#pragma once
#include <functional>
#include <string>
#include <vector>
#include "world.h"
struct Kin {
  enum Kind { DECO, TOWER, LOFT, ROW };
  struct Side { V3 o, r, n; float W; }; struct Tier { float y0, y1, in; };      // Tier: from where to where up, and how far it stands back from the foot of the building
  struct Hole { int f; float a0, a1, y0, y1, d; };      // glass: which side, where along it and up it, how far out
  struct Cell { int f, t; float a0, a1, y0, y1; bool far; std::vector<int> o; };      // a piece of a wall, and the things it is made of
  int kind = 0, bi = 0, bj = 0; V3 B, C; float HX = 0, HZ = 0, H = 0, TOP = 0, eye = 20; Side side[4]; std::vector<Tier> tiers;      // bi, bj: its block. B: the middle of that, C: of the building. H: how far up the photographs go
  std::vector<float> box; std::vector<uint8_t> who; std::vector<Hole> holes; std::vector<int> all, mats;      // mats: wall, glass, photograph, and the two that take it
  bool due = false; bool shown = false; int step = 0; GLuint fbo[2] = {}, rbo[2] = {};      // step: the side that is photographed next
  GLuint near = 0, mirror = 0, face = 0; std::vector<uint8_t> pic;
  void layout(int k); void put(World& w, std::vector<uint8_t>& geo, const int* progs, int quad); void start(World& w); void update(World& w, V3 e); void photo(World& w); void lit(World& w, const M4& m);
  void masses(const std::function<void(V3, V3, V3)>& f) const; V3 low() const; V3 high() const; int at(V3 p) const;      // masses: its great lumps, with a colour. at: what it is made of there, as House::Stuff
private:
  std::vector<Cell> cells; struct Bit { int o, f; float in, top; bool fine; };      // top: how high the roof behind it is; from up there it is seen from behind as well
  std::vector<Bit> bits; int flat = -1, FW = 2048, FH = 1024; float far = 34, grid[4] = {}; V3 seen{1e9f, 0, 0}, tone; std::vector<uint8_t> hang; std::vector<std::vector<float>> cutA, cutY;
  V3 on(int f, float a, float y, float d) const { const Side& s = side[f]; return s.o + s.r * a + s.n * d + V3{0, y, 0}; } void rows(int f, int t, std::vector<float>& a, std::vector<float>& y) const;
};
