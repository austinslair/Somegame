// A part you design yourself: what it is, and the numbers you turned the dials to
#pragma once
#include "math.h"
#include <algorithm>
#include <cmath>
struct Tech { enum { VALVE, REGULATOR, GADGET, KINDS }; enum { NET, SHOCK, PULL, LINE, CORES }; enum { TOUCH, TIMER, NEAR, FUSES }; int kind = 0; float v[3] = {.5f, .5f, .5f}, hue = .58f;
  int core() const { return (int)clamp(std::floor(v[0] * CORES), 0, CORES - 1.f); } int fuse() const { return (int)clamp(std::floor(v[1] * FUSES), 0, FUSES - 1.f); } };      // of a valve: how wide, how long, how hard it kicks; of a regulator: pressure, spring, reel; of a gadget: what is in it, what sets it off, how strong
