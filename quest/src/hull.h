// What of a car can be touched: how far any spot is from its skin, baked by tools/cars. Nothing here draws
#pragma once
#include <cstdint>
#include <vector>
#include "city.h"
struct Dist;
struct Hull {
  static constexpr int MODELS = 4; static constexpr float MID = .55f;      // MID: how high over the road the middle of a car is, by which it is moved
  struct Model { float za, wx, R, L, W, H, belt; V3 lens, tail; int n[3]; V3 lo; float h; std::vector<int16_t> d; }; static Model M[MODELS];
  static Dist surface(int model, V3 l); static float reach(int model, V3 d); static int feet(int model, V3* P);      // l: seen from its middle
};
