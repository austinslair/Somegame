// Small, plain maths. y is up, metres, column-major matrices as OpenGL wants them.
#pragma once
#include <cmath>
#include <algorithm>
#include <cstring>
#include <cstdint>
struct V3 {
  float x = 0, y = 0, z = 0;
  V3() = default; V3(float a, float b, float c) : x(a), y(b), z(c) {}
  V3 operator+(V3 o) const { return {x + o.x, y + o.y, z + o.z}; } V3 operator-(V3 o) const { return {x - o.x, y - o.y, z - o.z}; } V3 operator*(float k) const { return {x * k, y * k, z * k}; } V3 operator/(float k) const { return {x / k, y / k, z / k}; } V3 operator-() const { return {-x, -y, -z}; }
  V3& operator+=(V3 o) { x += o.x; y += o.y; z += o.z; return *this; } V3& operator-=(V3 o) { x -= o.x; y -= o.y; z -= o.z; return *this; } V3& operator*=(float k) { x *= k; y *= k; z *= k; return *this; }
  float& operator[](int i) { return (&x)[i]; } float operator[](int i) const { return (&x)[i]; }
};
inline float dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline V3 cross(V3 a, V3 b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
inline float len(V3 a) { return std::sqrt(dot(a, a)); }
inline float len3(float x, float y, float z) { return std::sqrt(x * x + y * y + z * z); }
inline V3 norm(V3 a) { float l = len(a); return l > 1e-9f ? a / l : V3{0, 0, 0}; }
inline V3 mix(V3 a, V3 b, float k) { return a + (b - a) * k; }
inline float mix(float a, float b, float k) { return a + (b - a) * k; }
inline float clamp(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
inline float sgn(float x) { return x > 0 ? 1.f : x < 0 ? -1.f : 0.f; }
inline float wrap(float a) { return std::atan2(std::sin(a), std::cos(a)); }
inline float smooth(float a, float b, float x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
constexpr float PI = 3.14159265358979f;
struct Q4 {
  float x = 0, y = 0, z = 0, w = 1;
  Q4() = default; Q4(float a, float b, float c, float d) : x(a), y(b), z(c), w(d) {}
  static Q4 axis(V3 a, float t) { float s = std::sin(t / 2); return {a.x * s, a.y * s, a.z * s, std::cos(t / 2)}; }
  static Q4 between(V3 a, V3 b) { float r = dot(a, b) + 1; if (r < 1e-6f) return std::fabs(a.x) > std::fabs(a.z) ? Q4{-a.y, a.x, 0, 0}.unit() : Q4{0, -a.z, a.y, 0}.unit(); V3 c = cross(a, b); return Q4{c.x, c.y, c.z, r}.unit(); }
  static Q4 basis(V3 X, V3 Y, V3 Z) { float t = X.x + Y.y + Z.z; if (t > 0) { float s = .5f / std::sqrt(t + 1); return {(Y.z - Z.y) * s, (Z.x - X.z) * s, (X.y - Y.x) * s, .25f / s}; } if (X.x > Y.y && X.x > Z.z) { float s = 2 * std::sqrt(1 + X.x - Y.y - Z.z); return {.25f * s, (Y.x + X.y) / s, (Z.x + X.z) / s, (Y.z - Z.y) / s}; } if (Y.y > Z.z) { float s = 2 * std::sqrt(1 + Y.y - X.x - Z.z); return {(Y.x + X.y) / s, .25f * s, (Z.y + Y.z) / s, (Z.x - X.z) / s}; } float s = 2 * std::sqrt(1 + Z.z - X.x - Y.y); return {(Z.x + X.z) / s, (Z.y + Y.z) / s, .25f * s, (X.y - Y.x) / s}; }
  Q4 operator*(Q4 b) const { return {x * b.w + w * b.x + y * b.z - z * b.y, y * b.w + w * b.y + z * b.x - x * b.z, z * b.w + w * b.z + x * b.y - y * b.x, w * b.w - x * b.x - y * b.y - z * b.z}; }
  V3 operator*(V3 v) const { V3 u{x, y, z}, t = cross(u, v) * 2.f; return v + t * w + cross(u, t); }
  Q4 inv() const { return {-x, -y, -z, w}; } Q4 unit() const { float l = std::sqrt(x * x + y * y + z * z + w * w); return {x / l, y / l, z / l, w / l}; }
};
inline Q4 slerp(Q4 a, Q4 b, float t) { float d = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w; if (d < 0) { b = {-b.x, -b.y, -b.z, -b.w}; d = -d; } float p = 1 - t, q = t; if (d < .9995f) { float o = std::acos(d), s = std::sin(o); p = std::sin((1 - t) * o) / s; q = std::sin(t * o) / s; } return Q4{a.x * p + b.x * q, a.y * p + b.y * q, a.z * p + b.z * q, a.w * p + b.w * q}.unit(); }
inline float angle(Q4 a, Q4 b) { return 2 * std::acos(clamp(std::fabs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w), 0, 1)); }
struct M4 {
  float m[16] = {1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1};
  M4 operator*(const M4& b) const { M4 r; for (int c = 0; c < 4; c++) for (int i = 0; i < 4; i++) { float s = 0; for (int k = 0; k < 4; k++) s += m[k * 4 + i] * b.m[c * 4 + k]; r.m[c * 4 + i] = s; } return r; }
  static M4 trs(V3 p, Q4 q, V3 s = {1, 1, 1}) { M4 r; V3 X = q * V3{s.x, 0, 0}, Y = q * V3{0, s.y, 0}, Z = q * V3{0, 0, s.z}; float a[16] = {X.x, X.y, X.z, 0, Y.x, Y.y, Y.z, 0, Z.x, Z.y, Z.z, 0, p.x, p.y, p.z, 1}; std::memcpy(r.m, a, sizeof a); return r; }
  static M4 view(V3 p, Q4 q) { Q4 i = q.inv(); return trs(i * -p, i); }
  static M4 proj(float l, float r, float d, float u, float n, float f) { M4 o; std::memset(o.m, 0, sizeof o.m); o.m[0] = 2 / (r - l); o.m[5] = 2 / (u - d); o.m[8] = (r + l) / (r - l); o.m[9] = (u + d) / (u - d); o.m[10] = -(f + n) / (f - n); o.m[11] = -1; o.m[14] = -2 * f * n / (f - n); return o; }   // l r d u: tangents
};
