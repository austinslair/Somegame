#include "city.h"
void City::load(World& w) {
  int c; cb = w.f("cb", &c); n = c / 6; float x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (int i = 0; i < n; i++) { const float* b = cb + i * 6; x0 = std::min(x0, b[0]); z0 = std::min(z0, b[2]); x1 = std::max(x1, b[3]); z1 = std::max(z1, b[5]); }
  gx = x0 - 1; gz = z0 - 1; gw = (int)((x1 - gx) / G) + 2; gh = (int)((z1 - gz) / G) + 2; start.assign(gw * gh + 1, 0); mark.assign(n, 0); auto each = [&](auto f) { for (int i = 0; i < n; i++) { const float* b = cb + i * 6; int a = cx(b[0]), c = cx(b[3]), d = cz(b[2]), e = cz(b[5]); for (int j = d; j <= e; j++) for (int k = a; k <= c; k++) f(j * gw + k, i); } };
  each([&](int k, int) { start[k + 1]++; }); for (size_t i = 1; i < start.size(); i++) start[i] += start[i - 1]; list.resize(start.back()); std::vector<int> at(start.begin(), start.end() - 1); each([&](int k, int i) { list[at[k]++] = i; });
  for (int i = 0;; i++) { int m; const float* p = w.f(("land" + std::to_string(i)).c_str(), &m); if (!p) break; std::vector<V3> v; for (int k = 0; k < m; k += 2) v.push_back({p[k], 0, p[k + 1]}); land.push_back(v); } int m; awn = w.f("awnings", &m); nAwn = m / 4;
  LOG("city: %d solid boxes, %d by %d squares", n, gw, gh);
}
bool City::isLand(float x, float z) const { for (auto& P : land) { bool in = false; for (size_t i = 0, j = P.size() - 1; i < P.size(); j = i++) if ((P[i].z > z) != (P[j].z > z) && x < (P[j].x - P[i].x) * (z - P[i].z) / (P[j].z - P[i].z) + P[i].x) in = !in; if (in) return true; } return false; }
Hit City::ray(V3 O, V3 d, float max) {
  uint32_t T = ++tick; float best = max; int ax = -1, bo = -1; float sg = 0; if (d.y < -1e-6f) { float t = -O.y / d.y; if (t > 0 && t < best && isLand(O.x + d.x * t, O.z + d.z * t)) { best = t; ax = 1; sg = 1; } }
  int gX = (int)std::floor((O.x - gx) / G), gZ = (int)std::floor((O.z - gz) / G), sx = d.x >= 0 ? 1 : -1, sz = d.z >= 0 ? 1 : -1; float ix = 1 / (d.x ? d.x : 1e-9f), iy = 1 / (d.y ? d.y : 1e-9f), iz = 1 / (d.z ? d.z : 1e-9f), tx = ((gX + (sx > 0)) * G + gx - O.x) * ix, tz = ((gZ + (sz > 0)) * G + gz - O.z) * iz, t0 = 0, ddx = std::fabs(G * ix), ddz = std::fabs(G * iz);
  while (t0 < best) {
    if (gX >= 0 && gZ >= 0 && gX < gw && gZ < gh) { int k = gZ * gw + gX; for (int q = start[k]; q < start[k + 1]; q++) { int i = list[q]; if (mark[i] == T) continue; mark[i] = T; const float* b = cb + i * 6; float a = (b[0] - O.x) * ix, c = (b[3] - O.x) * ix; int n = 0; if (a > c) std::swap(a, c); float e = (b[1] - O.y) * iy, f = (b[4] - O.y) * iy; if (e > f) std::swap(e, f); if (e > a) { a = e; n = 1; } if (f < c) c = f; e = (b[2] - O.z) * iz; f = (b[5] - O.z) * iz; if (e > f) std::swap(e, f); if (e > a) { a = e; n = 2; } if (f < c) c = f; if (a <= c && a > 1e-4f && a < best) { best = a; ax = n; sg = -sgn(d[n]); bo = i * 6; } } }
    if (tx < tz) { t0 = tx; tx += ddx; gX += sx; } else { t0 = tz; tz += ddz; gZ += sz; } }
  Hit h; if (ax < 0) return h; h.ok = true; h.t = best; h.p = O + d * best; h.n[ax] = sg; h.top = bo < 0 ? 0 : cb[bo + 4]; h.o = bo; return h;
}
bool City::canvas(V3 p, float e, float& y, float& side) { if (p.y > 5 || p.y < 1.4f) return false; for (int i = 0; i < nAwn; i++) { const float* a = awn + i * 4; if (std::fabs(p.x - a[0]) > 20 || std::fabs(p.z - a[1]) > 3) continue; float o = (p.z - a[1]) * a[2]; if (o > -.1f && o < 1.32f + e && std::fabs(p.x - a[0]) < a[3] / 2 + e) { float t = clamp((o - .02f) / 1.28f, 0, 1); y = 3.34f - .66f * t - .05f * std::sin(t * PI); side = a[2]; return true; } } return false; }
