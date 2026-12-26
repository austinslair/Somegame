// Lines, boxes and letters for what is written in the air: the display in the mask and the settings
#pragma once
#include "game.h"
#include "font.h"
#include <cmath>
struct P2 { float x, y; }; struct Col { float r, g, b, a; }; inline Col BLUE{.24f, .72f, 1, 1}; const Col PALE{.86f, .96f, 1, 1}, DARK{.01f, .05f, .10f, 1}, GOOD{.35f, 1, .72f, 1}, WARN{1, .62f, .25f, 1};
inline Col al(Col c, float a) { c.a *= a; return c; } inline float ease(float t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
struct Ink {
  std::vector<float> v; float far = 1.15f, lift = 0; bool flat = false;      // flat: in centimetres on a board, not in degrees round your view
  enum { FLAT, LINE, TEXT, HEX, WALL };
  void dot(P2 p, float kind, float a, float b, Col c) { float x = p.x * PI / 180, y = (p.y + lift) * PI / 180; float q[10] = {flat ? p.x * .01f : std::tan(x) * far, flat ? p.y * .01f : std::tan(y) * far, flat ? 0 : -far, kind, a, b, c.r, c.g, c.b, c.a}; v.insert(v.end(), q, q + 10); }
  void quad(P2 a, P2 b, P2 c, P2 d, Col ca, Col cb, Col cc, Col cd) { dot(a, FLAT, 0, 0, ca); dot(b, FLAT, 0, 0, cb); dot(c, FLAT, 0, 0, cc); dot(a, FLAT, 0, 0, ca); dot(c, FLAT, 0, 0, cc); dot(d, FLAT, 0, 0, cd); }
  void box(float x0, float y0, float x1, float y1, Col c) { quad({x0, y0}, {x1, y0}, {x1, y1}, {x0, y1}, c, c, c, c); }
  // a line through points, its corners mitred, with soft edges; part: how much of it is drawn yet
  void line(const std::vector<P2>& p, float w, Col c, bool shut = false, float part = 1) {
    int n = p.size(), m = shut ? n : n - 1; if (n < 2 || c.a <= 0) return; auto side = [&](int i) { P2 a = p[shut ? (i + n - 1) % n : std::max(i - 1, 0)], b = p[i], d = p[shut ? (i + 1) % n : std::min(i + 1, n - 1)]; auto nor = [](P2 a, P2 b) { float x = b.x - a.x, y = b.y - a.y, l = std::hypot(x, y); return l > 1e-5f ? P2{-y / l, x / l} : P2{0, 0}; }; P2 u = nor(a, b), t = nor(b, d); if (u.x == 0 && u.y == 0) u = t; if (t.x == 0 && t.y == 0) t = u; P2 s{u.x + t.x, u.y + t.y}; float l = std::max(s.x * s.x + s.y * s.y, .8f); return P2{s.x * 2 / l * w / 2, s.y * 2 / l * w / 2}; };
    float all = 0, got = 0; for (int i = 0; i < m; i++) all += std::hypot(p[(i + 1) % n].x - p[i].x, p[(i + 1) % n].y - p[i].y); for (int i = 0; i < m && got < all * part; i++) { int j = (i + 1) % n; float l = std::hypot(p[j].x - p[i].x, p[j].y - p[i].y), k = l > 0 ? std::min(1.f, (all * part - got) / l) : 1; got += l; P2 s = side(i), t = side(j), e{p[i].x + (p[j].x - p[i].x) * k, p[i].y + (p[j].y - p[i].y) * k}; P2 A{p[i].x - s.x, p[i].y - s.y}, B{p[i].x + s.x, p[i].y + s.y}, C{e.x + t.x, e.y + t.y}, D{e.x - t.x, e.y - t.y}; dot(A, LINE, -1, 0, c); dot(D, LINE, -1, 0, c); dot(C, LINE, 1, 0, c); dot(A, LINE, -1, 0, c); dot(C, LINE, 1, 0, c); dot(B, LINE, 1, 0, c); } }
  // a line as bright along its way as you say, thin at its ends: for the edge of the display
  template <class F> void thread(const std::vector<P2>& p, float w, Col c, F bright) { int n = p.size(); for (int i = 0; i + 1 < n; i++) { auto at = [&](int j) { P2 a = p[std::max(j - 1, 0)], b = p[std::min(j + 1, n - 1)]; float x = b.x - a.x, y = b.y - a.y, l = std::max(std::hypot(x, y), 1e-5f), k = bright(j / (n - 1.f)), h = w * (.35f + .65f * std::min(1.f, k)) / 2; struct { P2 s, t; Col c; } o{{p[j].x + y / l * h, p[j].y - x / l * h}, {p[j].x - y / l * h, p[j].y + x / l * h}, al(c, k)}; return o; }; auto A = at(i), B = at(i + 1); if (A.c.a <= 0 && B.c.a <= 0) continue; dot(A.s, LINE, -1, 0, A.c); dot(B.s, LINE, -1, 0, B.c); dot(B.t, LINE, 1, 0, B.c); dot(A.s, LINE, -1, 0, A.c); dot(B.t, LINE, 1, 0, B.c); dot(A.t, LINE, 1, 0, A.c); } }
  static float wide(const char* s, float h) { float x = 0; for (; *s; s++) x += FONTW[*s < 32 || *s > 126 ? 0 : *s - 32]; return x * h / 36; }
  void text(const char* s, float x, float y, float h, Col c, float at = 0) {      // y: the foot of the letters. at: 0 begins at x, .5 is centred on it, 1 ends there
    if (c.a <= 0) return; x -= wide(s, h) * at; float k = h / 36; for (; *s; s++) { int i = *s < 32 || *s > 126 ? 0 : *s - 32; float X = x - 3 * k, Y = y + 27 * k; x += FONTW[i] * k; if (!i) continue; float u0 = (i % 16 * 32 + .5f) / 512, u1 = (i % 16 * 32 + 31.5f) / 512, v0 = (i / 16 * 36 + .5f) / 216, v1 = (i / 16 * 36 + 35.5f) / 216, x0 = X + .5f * k, x1 = X + 31.5f * k, y0 = Y - .5f * k, y1 = Y - 35.5f * k; P2 a{x0, y1}, b{x1, y1}, d{x1, y0}, e{x0, y0}; dot(a, TEXT, u0, v1, c); dot(b, TEXT, u1, v1, c); dot(d, TEXT, u1, v0, c); dot(a, TEXT, u0, v1, c); dot(d, TEXT, u1, v0, c); dot(e, TEXT, u0, v0, c); } }
};
