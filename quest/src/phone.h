// The phone. Built once when the game starts, out of the same parts as the web shooters. Its holster is on the belt (tech.h)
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
// Where the phone sits, seen from the hips: screen to the body, top up
struct Pocket { V3 at; Q4 q; };
