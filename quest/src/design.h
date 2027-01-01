// A part you design yourself: what it is, and the numbers you turned the dials to
#pragma once
#include "math.h"
#include <algorithm>
#include <cmath>
struct Tech { enum { VALVE, REGULATOR, GADGET, KINDS }; enum { NET, SHOCK, PULL, LINE, PAD, HOVER, FAN, LIFT, CORES }; enum { TOUCH, TIMER, NEAR, FUSES }; int kind = 0; float v[3] = {.5f, .5f, .5f}, hue = .58f; bool open = false;      // open: unfolded, at work
  int core() const { return (int)clamp(std::floor(v[0] * CORES), 0, CORES - 1.f); } int fuse() const { return (int)clamp(std::floor(v[1] * FUSES), 0, FUSES - 1.f); } bool choice() const { return core() < PAD; } int sets() const { return choice() ? fuse() : TOUCH; } };      // from PAD on a gadget knows by itself when to go off      // of a valve: how wide, how long, how hard it kicks; of a regulator: pressure, spring, reel; of a gadget: what is in it, what sets it off, how strong
