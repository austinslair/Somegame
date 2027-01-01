// The skin of a car as hands, feet and walls meet it
#include "hull.h"
#include "things.h"
Hull::Model Hull::M[MODELS];
Dist Hull::surface(int k, V3 l) {
  const Model& m = M[k]; if (m.d.empty()) return {9, {0, 1, 0}}; const float s = l.x < 0 ? -1 : 1; V3 q{std::fabs(l.x), l.y + MID, l.z}, g = (q - m.lo) / m.h, c; for (int e = 0; e < 3; e++) c[e] = clamp(g[e], 0, m.n[e] - 1.001f); const int i = (int)c.x, j = (int)c.y, z = (int)c.z; const float u = c.x - i, v = c.y - j, w = c.z - z; auto at = [&](int a, int b, int e) { return m.d[((size_t)a * m.n[1] + b) * m.n[2] + e] / 8000.f; };
  const float d000 = at(i, j, z), d001 = at(i, j, z + 1), d010 = at(i, j + 1, z), d011 = at(i, j + 1, z + 1), d100 = at(i + 1, j, z), d101 = at(i + 1, j, z + 1), d110 = at(i + 1, j + 1, z), d111 = at(i + 1, j + 1, z + 1); auto L = [](float a, float b, float t) { return a + (b - a) * t; };
  const float y0 = L(L(d000, d001, w), L(d010, d011, w), v), y1 = L(L(d100, d101, w), L(d110, d111, w), v), d = L(y0, y1, u); V3 n{(y1 - y0), L(L(d010, d011, w) - L(d000, d001, w), L(d110, d111, w) - L(d100, d101, w), u), L(L(d001 - d000, d011 - d010, v), L(d101 - d100, d111 - d110, v), u)}; n.x *= s; n = len(n) > 1e-6f ? norm(n) : V3{0, 1, 0}; V3 out = (g - c) * m.h; out.x *= s; const float o = len(out); if (o > .002f) return {d + o, norm(n * std::max(.05f, d) + out)}; return {d, n};
}
// its eight corners and the four of its roof, for how it lies and knocks about
static void corners(int k, V3* P) { const auto& m = Hull::M[k]; const float W = m.W / 2 - .03f, L = m.L / 2 - .10f, z0 = k == 3 || k == 7 ? -.25f : 0; const bool tall = Hull::heavy(k), box = k == 3 || k == 7; static const float ON[8] = {-.05f, -.05f, 1.5f, .3f, .2f, .5f, 5.7f, .3f}, OFF[8] = {.38f, .24f, .5f, .5f, .45f, .13f, .5f, .5f};      /* where a roof begins, and where it ends for the length of the car */ for (int i = 0; i < 4; i++) { const float x = i & 1 ? W : -W, z = i & 2 ? L : -L; P[i] = {x, -Hull::MID, clamp(z, -m.za - m.R * .7f, m.za + m.R * .7f)}; P[4 + i] = {x, m.belt - Hull::MID - .12f, z + z0}; P[8 + i] = {x * (tall ? .96f : .70f), m.H - Hull::MID, z > 0 ? ON[k] : tall ? z + (box ? z0 : 0) : -m.L * OFF[k]}; } }
int Hull::feet(int k, V3* P) { corners(k, P); return 12; }
float Hull::reach(int k, V3 d) { V3 P[12]; corners(k, P); float m = -1e9f; for (auto& p : P) m = std::max(m, dot(p, d)); return m; }
