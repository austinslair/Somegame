// What web fluid needs, in shapes: the cartridge, its cradle on the web shooter, the holder on the left thigh, and the bench at home with its mixer, beaker, filler and bottles
#pragma once
#include "shooter.h"
namespace Lab {
constexpr float R = .0095f, HALF = .035f;                                    // a cartridge: along z, its brass nozzle at +z
constexpr int VIALS = 14, HIP = 4, RACK = 6, PORT = 6, WEBS = 120;           // WEBS: how many a full one holds
constexpr float MIX = .045f, CUPR = .042f, CUPB = .050f, CUPZ = -.012f, CUPT = .165f, FULL = .088f, FILLX = .22f, FILLT = .104f, BOTTLE = .085f;      // over the bench's top: the mixer, the beaker's foot and rim, the filler
const V3 DOCK{0, .0385f, .0565f};                                            // where one sits on the shooter, seen from its middle
inline V3 seat(int k) { return k < RACK ? V3{.40f + (k % 3 - 1) * .036f, .043f, (k / 3 - .5f) * .042f} : k == PORT ? V3{FILLX, FILLT - .012f + HALF, 0} : V3{k == PORT + 1 ? -.38f : -.26f, BOTTLE, -.01f}; }      // six in the rack, one in the filler, the two bottles
using F = Kit::Frame; const V3 X{1, 0, 0}, Y{0, 1, 0}, Z{0, 0, 1}; enum { FILL = 11, WHITE, LAMP, LIQUID, CLEAR, STRIPE };
inline F up(V3 o) { return {o, X, Z * -1.f, Y}; }                            // a frame whose height goes up

inline void vial(Kit& K) {
  F q{{0, 0, -HALF}, X, Y, Z}; K.turned(q, {{.0066f, 0}, {.0088f, .0004f}, {R, .0014f}, {R, .0042f}, {.0089f, .0046f}, {.0089f, .0056f}, {R, .0060f}, {R, .0106f}, {.0091f, .0112f}}, 30, Kit::STEEL);
  K.turned(q, {{.0086f, .0108f}, {.0086f, .0560f}}, 30, FILL, false); for (float h : {.0224f, .0335f, .0446f}) K.turned(q, {{.0086f, h - .0003f}, {.00868f, h}, {.0086f, h + .0003f}}, 30, Kit::DARK, false);      // marks at every quarter
  K.turned(q, {{.0091f, .0552f}, {R, .0558f}, {R, .0604f}, {.0088f, .0612f}, {.0060f, .0618f}}, 30, Kit::STEEL); K.turned(q, {{.0044f, .0610f}, {.0044f, .0632f}, {.0034f, .0638f}, {.0034f, .0664f}, {.0040f, .0668f}, {.0040f, .0686f}, {.0030f, .0698f}, {.0018f, .0700f}}, 24, Kit::BRASS);
}
// on the back of the wrist: a plate on the bracelet and two spring clips. In the shooter's own space, seen from its middle
inline void cradle(Kit& K) {
  F q{{0, DOCK.y - R - .0052f, DOCK.z - .004f}, Z, X, Y}; K.block(q, .0215f, .0078f, .0026f, 5, Kit::edge(0, .0040f, .0010f), Kit::GUN);
  for (float s : {-1.f, 1.f}) { const float z = DOCK.z - .004f + s * .0155f; std::vector<Kit::Loop> L; for (int k = 0; k <= 16; k++) { const float a = mix(-2.15f, 2.15f, k / 16.f), e = std::fabs(k / 8.f - 1) > .99f ? .0004f : 0; const V3 d{std::sin(a), -std::cos(a), 0}, c{0, DOCK.y, z}; Kit::Loop l; for (auto [r, w] : {std::pair{R + .0003f + e, -.0024f}, {R + .0013f - e, -.0024f}, {R + .0013f - e, .0024f}, {R + .0003f + e, .0024f}}) l.push_back(c + d * r + Z * w); L.push_back(l); } K.skin(L, Kit::STEEL); }
}
// how far out (away from the body) and which way the left thigh faces, for each of the four
struct Hang { V3 at, ax, n; };
inline Hang hang(int k, const std::function<float(float, float)>& surf) { const float z = (k - 1.5f) * .0265f, y = -.170f; auto p = [&](float y, float z) { return V3{surf(y, z), y, z}; }; const V3 ax = norm(p(y + .03f, z) - p(y - .03f, z)), t = norm(p(y, z + .012f) - p(y, z - .012f)), n = norm(cross(ax, t)); const V3 o = n.x < 0 ? n * -1.f : n; return {p(y, z) + o * (R + .0042f), ax, o}; }
inline void holder(Kit& K, const std::function<float(float, float)>& surf) {
  auto even = [&](float y, float z) { float s = 0; for (int i = -3; i <= 3; i++) for (int j = -1; j <= 1; j++) s += surf(y + i * .008f, z + j * .006f) / 21; return s; };      // the thigh without its small bumps, so the cloth has straight edges
  std::vector<Kit::Loop> L; for (int j = 0; j <= 9; j++) { const float y = mix(-.212f, -.134f, j / 9.f), e = j == 0 || j == 9 ? .0016f : 0; Kit::Loop l; for (int k = 0; k <= 18; k++) { const float u = -1 + k / 9.f, z = u * .055f, s = std::max(even(y, z), std::fabs(u) < .9f ? surf(y, z) - .0014f : 0); l.push_back({s + .0030f * std::pow(std::max(0.f, 1 - u * u * u * u * u * u), .5f) - e - .0004f, y, z}); } for (int k = 18; k >= 0; k -= 2) { const float z = (-1 + k / 9.f) * .055f; l.push_back({even(y, z) - .008f, y, z}); } L.push_back(l); } K.skin(L, Kit::HEM);
  for (int k = 0; k < HIP; k++) { const Hang h = hang(k, surf); const V3 t = norm(cross(h.ax, h.n)); F q{h.at - h.ax * (HALF + .0022f), t, norm(cross(h.ax, t)), h.ax}; K.turned(q, {{.0070f, 0}, {.0098f, .0006f}, {.0111f, .0020f}, {.0111f, .0180f}, {.0108f, .0188f}, {.0100f, .0190f}, {.0098f, .0184f}, {.0098f, .0040f}}, 24, Kit::RUBBER); K.turned(q, {{.0112f, .0090f}, {.0115f, .0094f}, {.0115f, .0126f}, {.0112f, .0130f}}, 24, Kit::STEEL, false); }
}
inline void bottle(Kit& K) {
  const float r = .034f, b = -BOTTLE; F q = up({0, b, 0}); K.turned(q, {{.027f, .0008f}, {.0315f, .0014f}, {.0335f, .0040f}, {r, .0080f}, {r, .1080f}, {.0330f, .1140f}, {.0300f, .1200f}, {.0240f, .1265f}, {.0170f, .1310f}, {.0135f, .1345f}, {.0130f, .1380f}, {.0130f, .1580f}}, 36, FILL);
  K.turned(q, {{r + .00035f, .0300f}, {r + .0005f, .0304f}, {r + .0005f, .0836f}, {r + .00035f, .0840f}}, 36, WHITE, false); K.turned(q, {{r + .0006f, .0700f}, {r + .0008f, .0703f}, {r + .0008f, .0777f}, {r + .0006f, .0780f}}, 36, STRIPE, false);      // the label, and the stripe on it that tells them apart
  K.turned(q, {{.0138f, .1430f}, {.0150f, .1436f}, {.0150f, .1470f}, {.0138f, .1476f}}, 30, Kit::DARK); K.turned(q, {{.0132f, .1570f}, {.0154f, .1585f}, {.0158f, .1640f}, {.0148f, .1690f}, {.0128f, .1700f}, {.0108f, .1692f}, {.0104f, .1650f}, {.0104f, .1450f}, {0.0002f, .1448f}}, 30, Kit::STEEL, false);      // a steel lip to pour over, open
}
inline void bench(Kit& K) {
  // the mixer: a white enamelled box on rubber feet, a steel plate, a knob at its side
  K.block(up({0, .004f, .005f}), .078f, .095f, .012f, 8, Kit::edge(0, MIX - .004f, .005f, 5, .003f), WHITE); for (float x : {-1.f, 1.f}) for (float z : {-1.f, 1.f}) K.turned(up({x * .060f, 0, .005f + z * .076f}), {{.0085f, 0}, {.0085f, .0050f}}, 16, Kit::RUBBER);
  K.turned(up({0, MIX - .001f, CUPZ}), {{.056f, 0}, {.056f, .0036f}, {.0548f, .0048f}, {.0500f, .0050f}}, 48, Kit::STEEL); K.block(up({0, MIX - .0006f, .078f}), .060f, .0145f, .004f, 5, Kit::edge(0, .0016f, .0006f), Kit::DARK);
  { F q{{.040f, .024f, .0995f}, X, Y, Z}; K.turned(q, {{.0120f, 0}, {.0120f, .0060f}, {.0112f, .0120f}, {.0100f, .0130f}}, 28, Kit::GUN); K.block(F{{.040f, .030f, .1118f}, X, Y, Z}, .0008f, .0040f, .0004f, 2, {{0, 0}, {0, .0016f}}, WHITE); for (int k = 0; k < 7; k++) { const float a = (k - 3) * .62f; K.block(F{{.040f + std::sin(a) * .0170f, .024f + std::cos(a) * .0170f, .0999f}, X, Y, Z}, .0009f, .0009f, .0003f, 2, {{0, 0}, {0, .0005f}}, Kit::RUBBER); } }
  // marks on the beaker: how high the first goes, and both together
  for (float h : {FULL * .5f, FULL}) for (int k = 0; k < 2; k++) { std::vector<Kit::Loop> L; for (int j = 0; j <= 8; j++) { const float a = -.32f + .64f * j / 8 + (k ? 2.4f : 0); const V3 d{std::sin(a), 0, std::cos(a)}, c{0, CUPB + .004f + h, CUPZ}; Kit::Loop l; for (auto [r, y] : {std::pair{CUPR + .0001f, -.0007f}, {CUPR + .0005f, -.0007f}, {CUPR + .0005f, .0007f}, {CUPR + .0001f, .0007f}}) l.push_back(c + d * r + Y * y); L.push_back(l); } K.skin(L, WHITE); }
  // the filler: a dark box with a brass mouth, and a hose from the beaker
  K.block(up({FILLX, .003f, 0}), .030f, .036f, .007f, 6, Kit::edge(0, .087f, .004f, 4, .002f), Kit::GUN); K.block(up({FILLX, 0, 0}), .027f, .033f, .005f, 4, {{0, 0}, {0, .004f}}, Kit::RUBBER); K.turned(up({FILLX, .089f, 0}), {{.0180f, 0}, {.0180f, .0030f}, {.0150f, .0042f}, {.0140f, .0050f}, {.0140f, FILLT - .0905f}, {.0130f, FILLT - .089f}, {.0106f, FILLT - .089f}, {.0102f, FILLT - .0905f}, {.0102f, .0040f}, {.0004f, .0038f}}, 32, Kit::BRASS, false);
  K.block(F{{FILLX, .050f, .0358f}, X, Y, Z}, .0205f, .0230f, .003f, 4, Kit::edge(0, .0010f, .0004f), Kit::STEEL); for (float x : {-1.f, 1.f}) for (float y : {-1.f, 1.f}) K.turned(F{{FILLX + x * .0165f, .050f + y * .0190f, .0364f}, X, Y, Z}, {{.0016f, 0}, {.0016f, .0009f}, {.0011f, .0014f}}, 10, Kit::BRASS);
  { const V3 P[4] = {{FILLX - .030f, .060f, -.012f}, {FILLX - .085f, .060f, -.012f}, {.092f, .262f, CUPZ}, {.0290f, CUPT + .018f, CUPZ}}; Kit::Loop L; for (int j = 0; j <= 22; j++) { const float u = j / 22.f, w = 1 - u; L.push_back(P[0] * (w * w * w) + P[1] * (3 * w * w * u) + P[2] * (3 * w * u * u) + P[3] * (u * u * u)); } for (int j = 1; j <= 5; j++) L.push_back(mix(P[3], V3{.0285f, CUPB + .010f, CUPZ}, j / 5.f)); K.tube(L, .0032f, 14, Kit::RUBBER); K.turned(F{P[0] + X * .002f, Y, Z, X * -1.f}, {{.0062f, 0}, {.0062f, .0050f}, {.0048f, .0062f}}, 18, Kit::BRASS); }
  // the rack: a block of dark plastic with a collar round every hole
  K.block(up({.40f, 0, 0}), .058f, .044f, .006f, 6, Kit::edge(0, .024f, .003f, 4, .0015f), Kit::DARK); for (int k = 0; k < RACK; k++) { const V3 s = seat(k); K.turned(up({s.x, .0236f, s.z}), {{.0136f, 0}, {.0136f, .0022f}, {.0128f, .0030f}, {.0106f, .0030f}, {.0102f, .0022f}, {.0102f, .0004f}}, 24, Kit::RUBBER, false); }
  // two rings the bottles stand in
  for (int k = 0; k < 2; k++) { const V3 s = seat(PORT + 1 + k); K.turned(up({s.x, 0, s.z}), {{.0430f, 0}, {.0430f, .0030f}, {.0420f, .0042f}, {.0372f, .0042f}, {.0360f, .0030f}, {.0360f, .0006f}, {.0002f, .0006f}}, 36, Kit::RUBBER, false); }
}
inline void beaker(Kit& K) { F q = up({0, CUPB, CUPZ}); const float h = CUPT - CUPB; K.turned(q, {{.038f, 0}, {.0408f, .0012f}, {CUPR, .0045f}, {CUPR, h - .006f}, {.0432f, h - .002f}, {.0446f, h}, {.0440f, h + .0008f}, {.0424f, h}, {.0410f, h - .004f}, {.0406f, h - .012f}, {.0406f, .006f}}, 44, CLEAR, false); }
inline void brew(Kit& K) { std::vector<std::pair<float, float>> S{{.0370f, 0}, {.0402f, .02f}, {.0402f, .985f}, {.0402f, 1}}; for (float r : {.034f, .027f, .019f, .010f, .0002f}) S.push_back({r, 1}); K.turned(up({}), S, 40, LIQUID, false); }      // one metre high, to be drawn as high as it stands
inline void button(Kit& K) { K.turned(up({}), {{.0098f, 0}, {.0098f, .0036f}, {.0090f, .0046f}, {.0060f, .0052f}, {.0002f, .0054f}}, 28, LAMP, false); }
}
