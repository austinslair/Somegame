// The big park is no flat lawn but a country of its own: hills, a lake with an island, a stream that falls through a wood, a castle on a rock. All of it is one height for every spot, and what grows and lies there
#pragma once
#include "math.h"
#include <array>
#include <cstdint>
#include <vector>
namespace Hills {
constexpr float PX0 = -438, PX1 = -192, PZ0 = -890.7f, PZ1 = -159.3f, CX = -315, CZ = -525, STEP = 3, WATER = 2.0f;      // the piece of land, its middle, how fine its net is, how high the lake stands
constexpr int NX = 82, NZ = 244;
// the subway under it: two stations on one line from north to south, each with a flight of stairs at either end, up to a level spot in the grass (GATE high). DROP: how much lower its rails are than those of the elevated
constexpr float LINE = CX + 52, STATION[2] = {CZ - 50, CZ + 262}, PLAT = -6.2f, DROP = PLAT - 8.87f, GATE = 1.0f, HOLE0 = 39.8f, HOLE1 = 45.76f, TUBE = 18.2143f;
inline bool gate(int k, float& x, float& z) { const float s = k & 1 ? -1 : 1; x = LINE + 7 * s; z = STATION[k >> 1] + (HOLE0 + HOLE1) / 2 * s; return k < 4; }      // the middle of the k-th hole
bool pit(float x, float z);      // there the ground is open
float land(float x, float z);      // as at(), with the holes shut
struct Spot { V3 p; float a; };
void grow();      // works it all out, once
inline bool in(float x, float z) { return x > PX0 && x < PX1 && z > PZ0 && z < PZ1; }
float at(float x, float z);      // how high the ground is; 0 outside, and far below in a hole
V3 slope(float x, float z);      // which way is up there
float path(float x, float z);      // how far it is to the edge of the nearest path, below nothing on it
float lake(float x, float z);      // how far to the water, below nothing in it
float wood(float x, float z);      // how close the trees stand: 0 a meadow, 1 a thicket
struct Point { V3 p; float t; }; const std::vector<std::vector<V3>>& roads(); const std::vector<V3>& brook();      // the middle of every paved path; the stream from its spring to the pool, each spot with the height of its water
const std::vector<uint8_t>& picture(int& w, int& h);      // for the shader: r paved path, g trail, b the floor of a wood, a shore
extern const V3 CASTLE, BRIDGE, GAZEBO, STAGE, NEEDLE, ISLE, POOL;      // where things stand (y: how high the ground was made there)
}
