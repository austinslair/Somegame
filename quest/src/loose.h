// How the things you can pick up look: a pine crate, an oil drum, a trash can, a road cone, a ball, a tyre. What they weigh and how they knock about is in things.cpp
#pragma once
#include "math.h"
#include "world.h"
struct Loose {
  static constexpr int N = 6; static constexpr float NEAR = 5.5f;      // of the kinds in things.h; how far off the fine ones go over into the plain ones
  Obj *fine[N] = {}, *plain[N] = {}, *shade = nullptr; GLuint pic = 0, bump = 0;
  void put(World& w, std::vector<uint8_t>& geo); void start(World& w);
};
