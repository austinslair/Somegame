// The screens of the square and the billboards of the city: flat boxes with a picture on the front, all drawn at once. The pictures are painted by tools/ads/ads.py; every brand on them is made up
#pragma once
#include "math.h"
#include "world.h"
struct Ads {
  enum { SCREEN, TALL, BOARD, TICKER, TREAD, MURAL, GHOST };      // a screen (16 to 9), an upright one (1 to 2), a printed billboard under lamps (3.4 to 1), running letters, a step that glows, paint straight on a wall (2 to 1): new and bright, or a hundred years old
  struct One { V3 p, n; float w, h, d; int k; float ph; bool lit; };      // middle, which way it looks, size. ph: where in its round it begins; lit: a screen, or else print
  std::vector<One> all; void put(World& w, std::vector<uint8_t>& geo); void start(World& w);
private: Obj* obj = nullptr;
};
