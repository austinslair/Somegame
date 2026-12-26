// The trains: two tracks round the city, one each way, and a short line to the south. Where every train is follows from the clock alone
#pragma once
#include <vector>
#include "city.h"
#include "math.h"
struct Metro {
  static constexpr float XW = -450, XE = 1710, ZN = -749, ZS = 1498, R = 40, SOUTH0 = 1521.5f, SOUTH1 = 2456.5f, STOP = 51, CAR = 17;      // the ring: its four streets, how round its corners are; the line to the south, from where to where along XE
  static const std::vector<float>&west(), &east(), &south();      // where the stations begin, from north to south
  static float off(float x, float z);      // how far a spot is from the middle of the line
  struct Piece { V3 p; float a, L, k; };      // from where, which way, how long, how much it bends
  struct Track { std::vector<Piece> way; float len = 0, turn = 0; std::vector<float> stops, at, v; bool ring = true; int trains = 0; V3 spot(float s, float* a = nullptr) const; float when(float s) const; float where(double t, float& open, float& speed) const; void time(); };      // at, v: when the end of a train passes every metre, and how fast; turn: how long once round takes
  struct Car { V3 p, v; float a = 0, open = 0, lit = 0, speed = 0; int track = 0, train = 0, box = -1; bool hard = false, square = false; V3 X() const { return {std::cos(a), 0, std::sin(a)}; } V3 Z() const { return {-std::sin(a), 0, std::cos(a)}; } V3 in(V3 q) const { q -= p; return {dot(q, X()), q.y, dot(q, Z())}; } V3 out(V3 q) const { return p + X() * q.x + Z() * q.z + V3{0, q.y, 0}; } };      // p: its hind end on the rails, a: which way it goes. in, out: from the world into the car and back
  std::vector<Track> tracks; std::vector<Car> cars, was; double from = 0, now = -1;
  void plan(); void go(double t);
  // what is solid of them: room for it at the end of the list of the city, written anew as they move
  std::vector<float> codes; int each = 0, plain = 0, pool = -1; void room(std::vector<float>& solid, std::vector<float>& fronts); void solids(City& c, std::vector<float>& solid, V3 near);
};
