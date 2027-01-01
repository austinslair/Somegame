// The fronts of the city: fifteen kinds of New York house, each from three pictures (street, storeys, crown) painted by tools/city/facades.py. Every house is a plain box with those on it; close to you every ledge, frame and pillar of them stands out for real
#pragma once
#include <array>
#include "city.h"
#include "math.h"
#include "world.h"
struct Town {
  enum { BRICK, STONE, WHITE, GLASS, BRONZE, CONCRETE, IRON, PLAIN, PIERS, BALCONIES, RIBBONS, DECO, ARCHES, FRAME, TENEMENT, PREWAR, KINDS }; static constexpr float TW = 6.4f, TH = 7.2f, NEAR = 34, BLANK = 131072, BALX0 = .02f, BALX1 = 3.04f, BALD = 1.32f, BALH = 1.07f;      // PLAIN: a parapet, a bulkhead. TW, TH: how big one picture is
  // BLANK, in the code of a house: it has no front along +x; twice that: along -x
  // code: what a box is, in one number: which kind, whether it stands on the street and ends in a crown, which of the colours, and dice for its windows
  static float code(int kind, int tint, int dice, bool foot, bool crown) { return 1 + (kind & 7) + (kind > 7 ? 524288 : 0) + (foot ? 8 : 0) + (crown ? 16 : 0) + tint * 32 + dice * 512; } static bool shops(float c, int side) { const int q = (int)c - 1; return (q & 8) && ((q >> 15) & 3) != side - 1; }      // side: 2 looks along +z, 3 along -z. A house with a back has none there: 32768 in its code if that looks along +z, 65536 if along -z
  static int kind(float c) { const int q = (int)c - 1; return (q & 7) | (q >> 16 & 8); } static V3 colour(int kind, int tint); static float deep(int kind); static int tints(int kind); static float brow(int kind);
  Obj* part[KINDS][3] = {}; static constexpr int FLATS = 7; Obj* flat[FLATS] = {}; /* walls close by, further on, far away; what lies on top of them, close by and far; all of the plain ones, close by and far */ GLuint pic[3] = {}; V3 seen{1e9f, 0, 0}; int shown = 0;
  void put(World& w, std::vector<uint8_t>& geo, int cube); void start(World& w); template <class B> void update(World& w, V3 eye, const std::vector<B>& all) { roofs(w, eye); if (len(eye - seen) < 1.2f) return; seen = eye; begin(); for (auto& b : all) if (b.pad > .5f && kind(b.pad) != PLAIN) add(b.p, b.s, b.pad, eye); end(w); }
  static float dent(V3 p, V3 n, V3 mid, V3 size, float code, int* what = nullptr);      // how far behind the plain face of the box the front lies there. what: 1 glass, 2 metal, 3 stone, 4 brick
  struct Top { V3 p; int k; float a; }; std::vector<Top> tops; static constexpr int TOPS = 8; Obj* top[TOPS * 2] = {}; std::vector<std::array<V3, 2>> casts;      // what stands on the roofs: 0 a water tank, 1 an air conditioner, 2 a vent; of a crane: 3 three metres of its tower, 4 of its arm, 5 its head, 6 its hook; 7 the steel that sticks out of a new pillar. casts: middle and size of what throws the shadows of the cranes. a: which way it looks
private: void roofs(World& w, V3 eye); V3 roofed{1e9f, 0, 0}; std::vector<float> list[KINDS][3]; void begin(); void add(V3 p, V3 s, float code, V3 eye); void end(World& w);
};
extern const char* const STREET;
