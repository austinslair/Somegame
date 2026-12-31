// Clouds with an inside. One field of them, 1024 m across and repeated for ever, is used twice: low, at its own size, drifting between the towers where you can swing through it; and eight times as big as the clouds up in the sky
#pragma once
#include "world.h"
struct Clouds {
  static constexpr int N = 256, H = 32, RES = 336, SKY = 1024, TILES = 256; static constexpr float OVER = -2.5f, SIZE = 1024, LOW = 58, TALL = 128, FAR = 800;      // how fine the field is, and how the pictures of it are; where it begins above the street
  void start(World& w); void light(World& w, V3 sun, int day); void air(World& w, const float* R, V3 C, float tx, float ty, int part, int parts); void skies(World& w, bool all); float gap(V3 p, float time) const;      // gap: metres to the nearest cloud, less than nothing inside
  float rain = 0;      // 1: a lid of cloud from one side to the other
  bool low = true; float fade[3] = {0, 0, 0};      // which two pictures of the sky to mix, and how
private:
  std::vector<float> d; std::vector<uint8_t> px; GLuint vol = 0, det = 0, veil[2] = {}, veilFb[2] = {}, sky = 0, skyFb[3] = {}, prog[2] = {}, none = 0; int back = 0, tile = 0, a = 0, b = 1, c = 2; bool ok = false; float cover = 0; void shapes(); void bind(World& w, GLuint p);
};
extern const char *const CLOUDS, *const HAZE, *const THROUGH;      // for every shader that has clouds in front of what it draws; HAZE brings hazed(colour, place) for the small things
