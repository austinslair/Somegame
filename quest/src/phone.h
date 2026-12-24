// The phone, and the pocket for it on the outside of your right thigh. Built once when the game starts, out of the same parts as the web shooters. Only the thing itself so far: it does nothing yet.
#pragma once
#include "shooter.h"
struct Phone { static constexpr float W = .0355f, L = .0730f, T = .0040f, SW = .0326f, SL = .0701f, TOP = .055f, BAR = .042f, KEYS = .37f, STRIP = .045f; };      // half as wide, half as long, half as thick; half the glass that shows a picture; what the phone keeps for itself at the top and the bottom of it; how much of the screen the keyboard takes, and of that the line with what you have typed (java/Web.java knows these two too)
// Lying flat: the screen looks up (+y), its top is at -z
inline void phone(Kit& K) {
  using F = Kit::Frame; const V3 X{1, 0, 0}, Y{0, 1, 0}, Z{0, 0, 1}, O; const float W = Phone::W, L = Phone::L, T = Phone::T; F up{O, X, Z, Y}, dn{O, X, Z, Y * -1.f}; auto at = [](F f, V3 o) { f.o = o; return f; };
  { std::vector<Kit::Step> S; for (int k = 0; k <= 8; k++) { float a = k * PI / 8 - PI / 2; S.push_back({.0016f * (1 - std::cos(a)), std::sin(a) * T}); } K.block(up, W, L, .0115f, 9, S, Kit::GUN); }      // the metal band, round at its edge
  K.block(up, W - .0014f, L - .0014f, .0102f, 9, {{0, T - .0006f}, {0, T + .0001f}, {.0003f, T + .0003f}}, Kit::SCREEN); K.block(dn, W - .0014f, L - .0014f, .0102f, 9, {{0, T - .0006f}, {0, T + .0001f}, {.0003f, T + .0003f}}, Kit::DARK);
  { V3 c{W - .0195f, 0, -L + .0195f}; K.block(at(dn, c), .0150f, .0150f, .0058f, 7, Kit::edge(T, T + .0017f, .0007f, 3), Kit::GUN);      // the cameras
    for (V3 e : {V3{.0062f, 0, -.0062f}, V3{-.0062f, 0, .0062f}}) { F f = at(dn, c + e); K.turned(f, {{.0056f, T + .0014f}, {.0056f, T + .0028f}, {.0053f, T + .0031f}, {.0047f, T + .0031f}, {.0045f, T + .0028f}, {.0045f, T + .0022f}}, 30, Kit::STEEL, false); K.turned(f, {{.0046f, T + .0014f}, {.0046f, T + .0023f}, {.0030f, T + .0027f}, {.0012f, T + .0029f}}, 26, Kit::DARK); }
    K.turned(at(dn, c + V3{-.0064f, 0, -.0064f}), {{.0024f, T + .0014f}, {.0024f, T + .0019f}, {.0020f, T + .0021f}}, 20, Kit::STEEL); }
  auto key = [&](float s, float z, float half) { K.block(F{{s * W, 0, z}, Z, Y, X * s}, half, .0011f, .0010f, 4, Kit::edge(-.0006f, .0006f, .0003f, 2), Kit::STEEL); }; key(1, -.022f, .0085f); key(-1, -.034f, .0055f); key(-1, -.019f, .0055f);      // the keys on its sides
  { F f{{0, 0, L}, X, Y, Z}; K.block(f, .0042f, .0013f, .0013f, 5, {{0, -.0006f}, {0, .00015f}}, Kit::RUBBER); for (float s : {-1.f, 1.f}) for (int k = 0; k < 4; k++) K.turned(at(f, {s * (.0105f + k * .0030f), 0, L}), {{.0008f, -.0006f}, {.0008f, .00015f}}, 10, Kit::RUBBER); }      // the socket and the speaker holes
}
// Where the phone sits in the space of the right thigh (hip joint at 0, knee straight down): screen against the leg, top up
struct Pocket { V3 at; Q4 q; float x0 = 0, k = 0; float plane(float y) const { return x0 + k * y; } };
constexpr float POCKET_TOP = -.092f;      // the top of the phone, below the hip joint
// surf(y, z): how far out (to -x) the thigh is at a height and a distance forward
inline Pocket pocketOn(const std::function<float(float, float)>& surf) {
  const float y0 = POCKET_TOP, y1 = y0 - 2 * Phone::L; Pocket P; float a = 0, b = 0; for (float z : {-.012f, 0.f, .012f}) { a += surf(y0, z) / 3; b += surf(y1, z) / 3; } P.k = clamp((a - b) / (y0 - y1), -.12f, .30f); P.x0 = 0; float m = 0; for (int i = 0; i <= 10; i++) for (float z : {-.02f, 0.f, .02f}) { float y = mix(y0, y1, i / 10.f); m = std::max(m, surf(y, z) - P.k * y); } P.x0 = m + .0012f;
  float t = std::atan(P.k), my = (y0 + y1) / 2; V3 up{-std::sin(t), std::cos(t), 0}, in{std::cos(t), std::sin(t), 0}; P.at = V3{-P.plane(my), my, 0} - in * (Phone::T + .0006f); P.q = Q4::basis(cross(in, up * -1.f), in, up * -1.f); return P;
}
// A pouch of the suit's blue cloth sewn on to the thigh, with a dark hem along its mouth and a red tab to find it by
inline void pocket(Kit& K, const Pocket& P, const std::function<float(float, float)>& surf) {
  using L = Kit::Loop; const float top = POCKET_TOP - .040f, bot = POCKET_TOP - 2 * Phone::L - .006f, WZ = Phone::W + .0050f, TH = 2 * Phone::T + .0052f; const int N = 20, M = 14;
  // one line round the pouch at a height: over the phone on the outside, and in under the skin of the leg behind it. in: how much smaller, open: only as wide as the phone's slot
  auto ring = [&](float y, float in, bool slot) { L l; float x0 = P.plane(y), foot = clamp((y - bot) / .020f, 0, 1), w = (slot ? Phone::W + .0014f : WZ - .010f * (1 - std::sqrt(1 - (1 - foot) * (1 - foot)))) - in, th = slot ? 2 * Phone::T + .0022f : TH * (.55f + .45f * std::sqrt(1 - (1 - foot) * (1 - foot))); 
    for (int j = 0; j <= N; j++) { float u = -1 + 2.f * j / N, z = std::sin(u * PI / 2) * w, e = std::fabs(z / w), s = surf(y, z), out = x0 + (th - in * .5f) * std::pow(std::max(0.f, 1 - std::pow(e, slot ? 14.f : 7.f)), slot ? .12f : .30f); if (!slot) out = std::max(out, s - .003f); l.push_back({-out, y, z}); }
    for (int j = 1; j < M; j++) { float z = w * std::cos(j * PI / M), x = slot ? x0 - .0004f : std::min(x0 - .0006f, surf(y, z) - .004f); l.push_back({-x, y, z}); } return l; };
  auto shade = [&](V3 p) { float s = -p.x - surf(p.y, p.z), a = clamp(s / .010f, 0, 1); return .55f + .45f * a; };
  std::vector<L> body; body.push_back(ring(bot, .012f, false)); for (float d : {.0004f, .0015f, .0035f, .007f, .012f, .020f}) body.push_back(ring(bot + d, .010f * std::pow(1 - d / .020f, 3.f), false)); for (int k = 1; k <= 7; k++) body.push_back(ring(mix(bot + .020f, top - .0075f, k / 7.f), 0, false)); K.skin(body, Kit::CLOTH, true, false, false, shade);
  std::vector<L> hem; auto wide = [&](float y, float o) { L l = ring(y, -o, false); return l; }; hem.push_back(wide(top - .0080f, .0002f)); hem.push_back(wide(top - .0076f, .0011f)); hem.push_back(wide(top - .0012f, .0011f)); hem.push_back(wide(top, .0003f)); { L a = ring(top + .0001f, 0, true), b = ring(top - .0012f, 0, true), c = ring(top - .030f, 0, true); hem.push_back(a); hem.push_back(b); hem.push_back(c); } K.skin(hem, Kit::HEM, true, false, false, [&](V3 p) { return clamp(1 - (top - .009f - p.y) / .012f, .08f, 1); });
  { float y = top - .013f, x = P.plane(y) + TH; Kit::Frame f{{-x + .0006f, y, .024f}, {0, 0, 1}, {0, 1, 0}, {-1, 0, 0}}; K.block(f, .0040f, .0085f, .0010f, 3, Kit::edge(0, .0016f, .0006f, 2), Kit::RED); }
}
