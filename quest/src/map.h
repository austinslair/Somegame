// The lie of the land: where Manhattan, Queens, Brooklyn and the islands begin and end, which blocks are built on, and what the ground is made of anywhere. No drawing here
#pragma once
#include <array>
#include <vector>
#include <algorithm>
#include <cmath>
#include "math.h"
struct Map {
  static constexpr float X0 = -1000, Z0 = -1264, W = 3744, H = 4064;      // all that has light and shadow. The same numbers stand in AIR (street.h)
  enum { TOWN, PAVE, BORO, DECK, BANK = 5, SAND, LAWN, PLANKS };      // what the ground is: streets of Manhattan and their pavements, a quay, streets of the boroughs, the road to a bridge, a quay there, a beach, grass
  enum { MANHATTAN, BROOKLYN, RANDALLS, ROOSEVELT, CONEY, ISLAND };
  // a bridge: along which z, where the road climbs from and to, where it comes down again, how high it runs, how many towers (0: only piers), its paint
  struct Span { float z, up0, up1, down0, down1, h; int towers; V3 paint; float road(float x) const { return h * clamp(x < (up1 + down0) / 2 ? (x - up0) / (up1 - up0) : (down1 - x) / (down1 - down0), 0, 1); } };
  static const std::vector<Span>& spans(); static const Span* span(float x, float z);      // span: the one that runs over that spot
  struct Run { float x0, x1; int type; }; struct Band { float za, zb, wa, wb, ea, eb, lip; int edge; std::vector<Run> runs; };      // a strip of land from west to east; wa, wb, ea, eb: its shores at za and at zb. lip: how wide the quay is, edge: what it is made of
  struct Land { std::vector<std::array<float, 3>> shore; std::vector<Band> bands; float x0, x1; }; std::vector<Land> lands;
  void build(); int at(float x, float z) const;      // at: what the ground is there, -1 the water
  static bool shore(int land, float z, float& w, float& e); static bool first(int i, int j) { return i >= -9 && i < 6 && j >= -10 && j < 10; }      // first: the blocks the city began with
  static bool city(int i, int j), boro(int m, int k); static bool park(int i, int j) { return i >= -5 && i <= -3 && j >= -12 && j <= -3; }      // blocks of 90 by 75 m, and of 120 by 68
  static bool wide(int k) { return k == 0 || k == 21; }      // the streets with shops, where the bridges come down
  enum { HARLEM, UPPERWEST, UPPEREAST, HELLS, MIDTOWN, CHELSEA, EASTVILLAGE, SOHO, CHINATOWN, FINANCIAL, ASTORIA, JACKSON, LONGISLAND, MASPETH, GREENPOINT, RIDGEWOOD, WILLIAMSBURG, BUSHWICK, DOWNTOWN, BAYRIDGE, SHEEPSHEAD, CONEY_, PARK_, RANDALLS_, ROOSEVELT_, NOWHERE }; static int area(float x, float z); static const char* name(int area);      // the parts of town
  static float path(float x, float z);      // how far it is to a path across the grass (as in STREET)
};
