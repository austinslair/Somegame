// The time of day: the colour of the light, where the sun and moon are, the shadows they throw, and the clouds.
#pragma once
#include "world.h"
#include <atomic>
#include <thread>
struct Day {
  float hour = 18.1f, minutes = 24, wet = 0, wetTo = 0; V3 dir; void start(World& w); void set(float h); void update(World& w, float dt, float time); void clouds(World& w, float time, float dt, int tiles); ~Day();
private:
  void paint(World& w); void sweep(V3 s, std::vector<uint16_t>& out); void feed(World& w);
  const float* H = nullptr; int W = 0, D = 0; float cell = 5; GLuint sh[2] = {}; int side = 0; float shK = 0; V3 last{9, 9, 9}; std::vector<uint16_t> half; std::thread th; std::atomic<int> state{0}; int row = -1;
  GLuint dome[2] = {}, fb[2] = {}, raw = 0, rawFb = 0; int at = 0, tile = 0, fast = 2; float full = 0; V3 csun; Obj *march = nullptr, *blur = nullptr; bool first = true;
};
