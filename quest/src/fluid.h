// What web fluid needs, in shapes: the cartridge, its cradle on the web shooter, and the bench at home with its mixer, beaker, filler and bottles
#pragma once
#include "shooter.h"
namespace Lab {
constexpr float R = .0095f, HALF = .035f;                                    // a cartridge: along z, its brass nozzle at +z
constexpr int VIALS = 14, HIP = 4, RACK = 6, PORT = 6, WEBS = 120;           // WEBS: how many a full one holds
constexpr float MIX = .058f, CUPR = .042f, CUPB = .063f, CUPZ = -.012f, CUPT = .178f, FULL = .088f, FILLX = .22f, FILLT = .104f, BOTTLE = .085f;      // over the bench's top: the hotplate, the beaker's foot and rim, the filler
constexpr float COOL = .46f, HOT = .82f, RODL = .11f, ARM = .125f, UP = -.20f, DOWN = 1.30f, GRIPX = .047f, WET = .0402f;      // between which it is warm enough and not too hot; half the rod; the lever: how long, how far it goes, the middle of its grip; the liquid's edge
const V3 GAUGE{-.040f, 0, 0}, KNOBAT{.040f, 0, 0}, STAND{-.150f, .012f + RODL, .020f}, PIVOT{FILLX + .043f, .066f, -.004f};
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
struct Hang { V3 at, ax, n; };      // a cartridge on your belt: where, which way it stands, which way is out
inline void bottle(Kit& K) {
  const float r = .034f, b = -BOTTLE; F q = up({0, b, 0}); K.turned(q, {{.027f, .0008f}, {.0315f, .0014f}, {.0335f, .0040f}, {r, .0080f}, {r, .1080f}, {.0330f, .1140f}, {.0300f, .1200f}, {.0240f, .1265f}, {.0170f, .1310f}, {.0135f, .1345f}, {.0130f, .1380f}, {.0130f, .1580f}}, 36, FILL);
  K.turned(q, {{r + .00035f, .0300f}, {r + .0005f, .0304f}, {r + .0005f, .0836f}, {r + .00035f, .0840f}}, 36, WHITE, false); K.turned(q, {{r + .0006f, .0700f}, {r + .0008f, .0703f}, {r + .0008f, .0777f}, {r + .0006f, .0780f}}, 36, STRIPE, false);      // the label, and the stripe on it that tells them apart
  K.turned(q, {{.0138f, .1430f}, {.0150f, .1436f}, {.0150f, .1470f}, {.0138f, .1476f}}, 30, Kit::DARK); K.turned(q, {{.0132f, .1570f}, {.0154f, .1585f}, {.0158f, .1640f}, {.0148f, .1690f}, {.0128f, .1700f}, {.0108f, .1692f}, {.0104f, .1650f}, {.0104f, .1450f}, {0.0002f, .1448f}}, 30, Kit::STEEL, false);      // a steel lip to pour over, open
}
// the sloping front of the hotplate: x to the right, up the slope, and how far off it
inline F face(V3 p) { const V3 n = norm(V3{0, .054f, .036f}), s = cross(n, X); return {V3{0, .040f, .083f} + X * p.x + s * p.y + n * (p.z + .0002f), X, s, n}; }
constexpr float SWEEP = 4.54f; inline float turnOf(float k) { return (k - .5f) * SWEEP; }                   // what the knob and the needle do between nothing and all: clockwise from the top
inline void arc(Kit& K, F q, float k0, float k1, int mat) { std::vector<Kit::Loop> L; for (int j = 0; j <= 14; j++) { const float a = turnOf(mix(k0, k1, j / 14.f)); const V3 r = q.X * std::sin(a) + q.Y * std::cos(a); Kit::Loop l; for (auto [d, h] : {std::pair{.0128f, .0011f}, {.0150f, .0011f}, {.0150f, .0014f}, {.0128f, .0014f}}) l.push_back(q.o + r * d + q.Z * h); L.push_back(l); } K.skin(L, mat); }
inline void band(Kit& K) { arc(K, face(GAUGE), COOL, HOT, STRIPE); }
inline void needle(Kit& K) { const F q{{}, X, Y, Z}; K.block(F{{0, .0050f, 0}, X, Y, Z}, .0006f, .0098f, .0004f, 2, {{0, .0018f}, {.0002f, .0025f}}, Kit::RED); K.turned(q, {{.0026f, .0012f}, {.0026f, .0030f}, {.0018f, .0036f}}, 16, Kit::DARK); }
inline void knob(Kit& K) {      // milled round its edge, a white line on it
  std::vector<Kit::Loop> L; const int n = 72; for (auto [r, h, g] : {std::array{.0190f, 0.f, .0f}, {.0190f, .0015f, .0008f}, {.0184f, .0165f, .0008f}, {.0176f, .0184f, 0.f}, {.0160f, .0192f, 0.f}}) { Kit::Loop l; for (int j = 0; j < n; j++) { const float a = j * 2 * PI / n, R0 = r - (j % 4 > 1 ? g : 0); l.push_back({std::cos(a) * R0, std::sin(a) * R0, h}); } L.push_back(l); } K.skin(L, Kit::GUN); K.block(F{{0, .0105f, 0}, X, Y, Z}, .0009f, .0055f, .0003f, 2, {{0, .0185f}, {0, .0197f}}, WHITE); }
inline void coil(Kit& K) { for (float r : {.0530f, .0465f, .0400f, .0335f, .0270f, .0205f, .0140f}) K.turned(up({}), {{r, 0}, {r + .0003f, .0003f}, {r + .0032f, .0003f}, {r + .0035f, 0}}, 48, LAMP, false); }
inline void rod(Kit& K) {      // polished steel, a small paddle at its foot, a rubber sleeve to hold
  K.turned(up({0, -RODL, 0}), {{.0018f, .010f}, {.0026f, .012f}, {.0026f, .110f}}, 18, Kit::STEEL); K.block(up({0, -RODL, 0}), .0068f, .0011f, .0010f, 4, {{.0022f, 0}, {.0006f, .0012f}, {0, .003f}, {0, .017f}, {.0025f, .021f}, {.0044f, .024f}}, Kit::STEEL);
  K.turned(up({0, -RODL, 0}), {{.0050f, .108f}, {.0066f, .110f}, {.0068f, .114f}, {.0068f, .214f}, {.0060f, .2185f}, {.0040f, .220f}}, 24, Kit::RUBBER); for (float h : {.118f, .208f}) K.turned(up({0, -RODL, 0}), {{.0068f, h}, {.0071f, h + .0005f}, {.0071f, h + .0025f}, {.0068f, h + .003f}}, 24, Kit::RED, false); }
inline void lever(Kit& K) {      // about where it turns: the arm up, the grip to the right
  K.turned(F{{-.0045f, 0, 0}, Y, Z, X}, {{.0095f, 0}, {.0100f, .0006f}, {.0100f, .0084f}, {.0095f, .0090f}}, 26, Kit::STEEL); K.block(up({0, 0, 0}), .0032f, .0060f, .0020f, 4, {{0, 0}, {0, ARM - .004f}}, Kit::STEEL); K.turned(F{{-.0040f, ARM, 0}, Y, Z, X}, {{.0060f, 0}, {.0066f, .0008f}, {.0066f, .0090f}, {.0050f, .0098f}, {.0050f, .0110f}}, 22, Kit::STEEL);
  K.turned(F{{.0065f, ARM, 0}, Y, Z, X}, {{.0062f, 0}, {.0082f, .0014f}, {.0086f, .0050f}, {.0080f, .0400f}, {.0086f, .0760f}, {.0080f, .0800f}, {.0055f, .0818f}}, 28, Kit::RED); }
inline void bench(Kit& K) {
  // the hotplate: a white enamelled box on rubber feet with a sloping front, black glass on top, a round gauge and a knob
  { const V3 C[6] = {{0, .004f, -.090f}, {0, MIX, -.090f}, {0, MIX, .056f}, {0, .022f, .110f}, {0, .004f, .110f}}; Kit::Loop P; for (int k = 0; k < 5; k++) { const V3 c = C[k], a = c + norm(C[(k + 4) % 5] - c) * .007f, b = c + norm(C[(k + 1) % 5] - c) * .007f; for (int j = 0; j <= 4; j++) { const float u = j / 4.f, w = 1 - u; P.push_back(a * (w * w) + c * (2 * w * u) + b * (u * u)); } } const V3 m{0, .032f, .005f}; std::vector<Kit::Loop> L; for (auto [x, s] : {std::pair{-.0800f, .93f}, {-.0790f, .97f}, {-.0760f, 1.f}, {.0760f, 1.f}, {.0790f, .97f}, {.0800f, .93f}}) { Kit::Loop l; for (V3 p : P) l.push_back(m + (p - m) * s + X * x); L.push_back(l); } K.skin(L, WHITE); }
  for (float x : {-1.f, 1.f}) for (float z : {-1.f, 1.f}) K.turned(up({x * .060f, 0, .008f + z * .078f}), {{.0085f, 0}, {.0085f, .0060f}}, 16, Kit::RUBBER);
  K.turned(up({0, MIX - .001f, CUPZ}), {{.0585f, 0}, {.0585f, .0034f}, {.0575f, .0044f}, {.0560f, .0046f}}, 48, Kit::STEEL); K.turned(up({0, MIX - .001f, CUPZ}), {{.0558f, .0040f}, {.0558f, .0049f}, {.0550f, .0052f}}, 48, Kit::DARK);
  { const F q = face(GAUGE); K.turned(q, {{.0238f, -.001f}, {.0238f, .0030f}, {.0228f, .0040f}, {.0214f, .0040f}, {.0210f, .0014f}}, 40, Kit::STEEL, false); K.turned(q, {{.0212f, -.001f}, {.0212f, .0012f}}, 40, WHITE); for (int k = 0; k <= 10; k++) { const float a = turnOf(k * .1f); const V3 r = q.X * std::sin(a) + q.Y * std::cos(a), s = cross(q.Z, r); K.block(F{q.o + r * .0170f, s, r, q.Z}, k % 5 ? .00025f : .0005f, k % 5 ? .0012f : .0020f, .0001f, 1, {{0, .001f}, {0, .0015f}}, Kit::DARK); } arc(K, q, .86f, 1, Kit::RED); }
  { const F q = face(KNOBAT); K.turned(q, {{.0218f, -.001f}, {.0218f, .0008f}, {.0212f, .0012f}}, 36, Kit::DARK); for (int k = 0; k <= 10; k++) { const float a = turnOf(k * .1f); const V3 r = q.X * std::sin(a) + q.Y * std::cos(a); K.block(F{q.o + r * .0248f, cross(q.Z, r), r, q.Z}, .0005f, k % 5 ? .0010f : .0018f, .0002f, 1, {{0, -.0004f}, {0, .0004f}}, Kit::RUBBER); } }
  // marks on the beaker: a short line for every tenth, long ones for how high the first goes, and both together
  for (int i = 1; i <= 10; i++) { const float h = FULL * i * .1f, w = i % 5 ? .16f : .34f; std::vector<Kit::Loop> L; for (int j = 0; j <= 8; j++) { const float a = -.34f + w * 2 * j / 8; const V3 d{std::sin(a), 0, std::cos(a)}, c{0, CUPB + .004f + h, CUPZ}; Kit::Loop l; for (auto [r, y] : {std::pair{CUPR + .0001f, -.0005f}, {CUPR + .0004f, -.0005f}, {CUPR + .0004f, .0005f}, {CUPR + .0001f, .0005f}}) l.push_back(c + d * r + Y * y); L.push_back(l); } K.skin(L, WHITE); }
  // a heavy foot with a tube, for the rod to stand in
  K.turned(up({STAND.x, 0, STAND.z}), {{.0260f, 0}, {.0260f, .0060f}, {.0245f, .0080f}, {.0100f, .0100f}, {.0088f, .0120f}, {.0085f, .0480f}, {.0080f, .0490f}, {.0074f, .0480f}, {.0074f, .0120f}, {.0002f, .0118f}}, 32, Kit::STEEL, false);
  // where the lever turns: a cheek on the filler's side
  K.turned(F{{FILLX + .029f, PIVOT.y, PIVOT.z}, Y, Z, X}, {{.0155f, 0}, {.0155f, .0030f}, {.0145f, .0040f}, {.0070f, .0042f}, {.0070f, .0120f}}, 28, Kit::GUN);
  // the filler: a dark box with a brass mouth, and a hose from the beaker
  K.block(up({FILLX, .003f, 0}), .030f, .036f, .007f, 6, Kit::edge(0, .087f, .004f, 4, .002f), Kit::GUN); K.block(up({FILLX, 0, 0}), .027f, .033f, .005f, 4, {{0, 0}, {0, .004f}}, Kit::RUBBER); K.turned(up({FILLX, .089f, 0}), {{.0180f, 0}, {.0180f, .0030f}, {.0150f, .0042f}, {.0140f, .0050f}, {.0140f, FILLT - .0905f}, {.0130f, FILLT - .089f}, {.0106f, FILLT - .089f}, {.0102f, FILLT - .0905f}, {.0102f, .0040f}, {.0004f, .0038f}}, 32, Kit::BRASS, false);
  K.block(F{{FILLX, .050f, .0358f}, X, Y, Z}, .0205f, .0230f, .003f, 4, Kit::edge(0, .0010f, .0004f), Kit::STEEL); for (float x : {-1.f, 1.f}) for (float y : {-1.f, 1.f}) K.turned(F{{FILLX + x * .0165f, .050f + y * .0190f, .0364f}, X, Y, Z}, {{.0016f, 0}, {.0016f, .0009f}, {.0011f, .0014f}}, 10, Kit::BRASS);
  { const V3 P[4] = {{FILLX - .030f, .060f, -.012f}, {FILLX - .085f, .060f, -.012f}, {.092f, .262f, CUPZ}, {.0290f, CUPT + .018f, CUPZ}}; Kit::Loop L; for (int j = 0; j <= 22; j++) { const float u = j / 22.f, w = 1 - u; L.push_back(P[0] * (w * w * w) + P[1] * (3 * w * w * u) + P[2] * (3 * w * u * u) + P[3] * (u * u * u)); } for (int j = 1; j <= 5; j++) L.push_back(mix(P[3], V3{.0285f, CUPB + .010f, CUPZ}, j / 5.f)); K.tube(L, .0032f, 14, Kit::RUBBER); K.turned(F{P[0] + X * .002f, Y, Z, X * -1.f}, {{.0062f, 0}, {.0062f, .0050f}, {.0048f, .0062f}}, 18, Kit::BRASS); }
  // the rack: a block of dark plastic with a collar round every hole
  K.block(up({.40f, 0, 0}), .058f, .044f, .006f, 6, Kit::edge(0, .024f, .003f, 4, .0015f), Kit::DARK); for (int k = 0; k < RACK; k++) { const V3 s = seat(k); K.turned(up({s.x, .0236f, s.z}), {{.0136f, 0}, {.0136f, .0022f}, {.0128f, .0030f}, {.0106f, .0030f}, {.0102f, .0022f}, {.0102f, .0004f}}, 24, Kit::RUBBER, false); }
  // two rings the bottles stand in
  for (int k = 0; k < 2; k++) { const V3 s = seat(PORT + 1 + k); K.turned(up({s.x, 0, s.z}), {{.0430f, 0}, {.0430f, .0030f}, {.0420f, .0042f}, {.0372f, .0042f}, {.0360f, .0030f}, {.0360f, .0006f}, {.0002f, .0006f}}, 36, Kit::RUBBER, false); }
}
inline void beaker(Kit& K) {      // with a lip to pour over, on the left
  const V3 o{0, CUPB, CUPZ}; const float h = CUPT - CUPB; const int n = 44; std::vector<Kit::Loop> L; for (auto [r, y, s] : {std::array{.0002f, .0002f, 0.f}, {.038f, 0, 0}, {.0408f, .0012f, 0}, {CUPR, .0045f, 0}, {CUPR, h - .022f, 0}, {CUPR, h - .012f, .25f}, {CUPR, h - .006f, .6f}, {.0432f, h - .002f, .9f}, {.0446f, h, 1}, {.0440f, h + .0008f, 1}, {.0424f, h, 1}, {.0410f, h - .004f, .8f}, {.0406f, h - .012f, .25f}, {.0406f, h - .022f, 0}, {.0406f, .006f, 0}, {.0002f, .005f, 0}}) { Kit::Loop l; for (int j = 0; j < n; j++) { const float a = j * 2 * PI / n, d = std::remainder(a - PI, 2 * PI) / .26f, q = s * std::exp(-d * d); l.push_back(o + V3{std::cos(a) * (r + q * .0080f), y - q * .0012f, std::sin(a) * (r + q * .0080f)}); } L.push_back(l); } K.skin(L, CLEAR, false); }
inline void brew(Kit& K) { std::vector<std::pair<float, float>> S{{WET, 0}}; for (int k = 1; k <= 8; k++) S.push_back({WET, k / 8.f}); K.fine = 1.5f; K.turned(up({}), S, 40, LIQUID, false); S.clear(); for (int k = 0; k <= 9; k++) S.push_back({std::max(.0002f, WET * (1 - k / 9.f)), 1}); K.turned(up({}), S, 40, LIQUID, false); }      // one metre high; its shader gives it its height and its waves
inline void stream(Kit& K) { std::vector<std::pair<float, float>> S; for (int k = 0; k <= 30; k++) S.push_back({1, k / 30.f}); K.turned(up({}), S, 14, LIQUID, false); }
inline void steam(Kit& K) { for (int i = 0; i < 9; i++) { const int b = K.base + K.v.size(); for (V3 c : {V3{-1, -1, 0}, V3{1, -1, 0}, V3{1, 1, 0}, V3{-1, 1, 0}}) K.corner({c.x, c.y, (float)i}, Z, LIQUID, false, 1); for (int q : {0, 1, 2, 0, 2, 3}) K.t.push_back(b + q); } }
inline void button(Kit& K) { K.turned(up({}), {{.0098f, 0}, {.0098f, .0036f}, {.0090f, .0046f}, {.0060f, .0052f}, {.0002f, .0054f}}, 28, LAMP, false); }
}
