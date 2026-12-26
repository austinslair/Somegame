#include "town.h"
#include "city.h"
void City::set(const float* boxes, int count) {
  cb = boxes; n = count; float x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (int i = 0; i < n; i++) { const float* b = cb + i * 6; x0 = std::min(x0, b[0]); z0 = std::min(z0, b[2]); x1 = std::max(x1, b[3]); z1 = std::max(z1, b[5]); }
  gx = x0 - 1; gz = z0 - 1; gw = (int)((x1 - gx) / G) + 2; gh = (int)((z1 - gz) / G) + 2; start.assign(gw * gh + 1, 0); mark.assign(n, 0); who.assign(n, 7); auto each = [&](auto f) { for (int i = 0; i < n; i++) { const float* b = cb + i * 6; int a = cx(b[0]), c = cx(b[3]), d = cz(b[2]), e = cz(b[5]); for (int j = d; j <= e; j++) for (int k = a; k <= c; k++) f(j * gw + k, i); } };
  each([&](int k, int) { start[k + 1]++; }); for (size_t i = 1; i < start.size(); i++) start[i] += start[i - 1]; list.resize(start.back()); std::vector<int> at(start.begin(), start.end() - 1); each([&](int k, int i) { list[at[k]++] = i; });
  LOG("city: %d solid boxes, %d by %d squares", n, gw, gh);
}
bool City::isLand(float x, float z) const { for (auto& P : land) { if (x < P[0].x - 1200 || x > P[0].x + 2700) continue; bool in = false; for (size_t i = 0, j = P.size() - 1; i < P.size(); j = i++) if ((P[i].z > z) != (P[j].z > z) && x < (P[j].x - P[i].x) * (z - P[i].z) / (P[j].z - P[i].z) + P[i].x) in = !in; if (in) return true; } return false; }
Hit City::ray(V3 O, V3 d, float max) {
  uint32_t T = ++tick; float best = max; int ax = -1, bo = -1; float sg = 0; if (d.y < -1e-6f) { float t = -O.y / d.y; if (t > 0 && t < best && isLand(O.x + d.x * t, O.z + d.z * t)) { best = t; ax = 1; sg = 1; } }
  int gX = (int)std::floor((O.x - gx) / G), gZ = (int)std::floor((O.z - gz) / G), sx = d.x >= 0 ? 1 : -1, sz = d.z >= 0 ? 1 : -1; float ix = 1 / (d.x ? d.x : 1e-9f), iy = 1 / (d.y ? d.y : 1e-9f), iz = 1 / (d.z ? d.z : 1e-9f), tx = ((gX + (sx > 0)) * G + gx - O.x) * ix, tz = ((gZ + (sz > 0)) * G + gz - O.z) * iz, t0 = 0, ddx = std::fabs(G * ix), ddz = std::fabs(G * iz);
  auto meet = [&](int i) { const float* b = cb + i * 6; float a = (b[0] - O.x) * ix, c = (b[3] - O.x) * ix; int n = 0; if (a > c) std::swap(a, c); float e = (b[1] - O.y) * iy, f = (b[4] - O.y) * iy; if (e > f) std::swap(e, f); if (e > a) { a = e; n = 1; } if (f < c) c = f; e = (b[2] - O.z) * iz; f = (b[5] - O.z) * iz; if (e > f) std::swap(e, f); if (e > a) { a = e; n = 2; } if (f < c) c = f; if (a <= c && a > 1e-4f && a < best) { best = a; ax = n; sg = -sgn(d[n]); bo = i * 6; } };
  for (auto& L : live) { float a = 0, c = best; for (int k = 0; k < 3 && a <= c; k++) { const float q = k == 0 ? ix : k == 1 ? iy : iz; float x = (L.lo[k] - O[k]) * q, y = (L.hi[k] - O[k]) * q; if (x > y) std::swap(x, y); a = std::max(a, x); c = std::min(c, y); } if (a <= c) for (int i = L.a; i < L.b; i++) if (who[i] & ask) meet(i); }
  while (t0 < best) {
    if (gX >= 0 && gZ >= 0 && gX < gw && gZ < gh) { int k = gZ * gw + gX; for (int q = start[k]; q < start[k + 1]; q++) { int i = list[q]; if (mark[i] == T || !(who[i] & ask)) continue; mark[i] = T; meet(i); } }
    if (tx < tz) { t0 = tx; tx += ddx; gX += sx; } else { t0 = tz; tz += ddz; gZ += sz; } }
  Hit h; if (ax < 0) return h; h.ok = true; h.t = best; h.p = O + d * best; h.n[ax] = sg; h.top = bo < 0 ? 0 : cb[bo + 4]; h.o = bo; if (ask == HAND && bo >= 0 && front && bo / 6 < nFront && front[bo / 6] > .5f && ax != 1) {      // hands and webs reach the panes behind the face of a wall
    const float* b = cb + bo; const V3 lo{b[0], b[1], b[2]}, hi{b[3], b[4], b[5]}, m = (lo + hi) * .5f, s = hi - lo; const float c = std::max(.12f, std::fabs(d[ax])); float in = 0; for (int k = 0; k < 6; k++) { const V3 q = O + d * (best + in / c); if (Town::dent(q, h.n, m, s, front[bo / 6]) < in + .012f) break; in += .06f; } if (in > 0) { in = std::min(in, Town::dent(O + d * (best + in / c), h.n, m, s, front[bo / 6])); h.t = std::min(max, best + in / c); h.p = O + d * h.t; } }
  return h;
}
bool City::canvas(V3 p, float e, float& y, float& side) { if (p.y > 5 || p.y < 1.4f) return false; for (int i = 0; i < nAwn; i++) { const float* a = awn + i * 4; if (std::fabs(p.x - a[0]) > 20 || std::fabs(p.z - a[1]) > 3) continue; float o = (p.z - a[1]) * a[2]; if (o > -.1f && o < 1.32f + e && std::fabs(p.x - a[0]) < a[3] / 2 + e) { float t = clamp((o - .02f) / 1.28f, 0, 1); y = 3.34f - .66f * t - .05f * std::sin(t * PI); side = a[2]; return true; } } return false; }
// the pole nearest to where you point, no further off than wide (an angle), with nothing in the way
Hit City::pole(V3 O, V3 d, float wide, float max) {
  Hit r; float best = wide; for (auto& q : poles) { V3 c = q.a - O; float n = dot(c, d); if (n < -5 || dot(c, c) > (max + 5) * (max + 5)) continue; V3 u = q.d - d * dot(q.d, d), z = c - d * n; float t = clamp(-dot(z, u) / std::max(dot(u, u), 1e-6f), .35f, q.L - .15f); V3 x = q.at(t) - O; float D = len(x); if (D < 1.2f || D > max) continue; float w = std::acos(clamp(dot(x, d) / D, -1, 1)) - .06f / D; if (w >= best) continue; if (Hit b = ray(O, x / D, D); b && b.t < D - .1f) continue;
    V3 m = x * -1.f; m -= q.d * dot(m, q.d); m = len(m) > .01f ? norm(m) : V3{0, -1, 0}; best = w; r = {}; r.ok = true; r.p = O + x + m * .025f; r.t = len(r.p - O); r.n = m; r.top = cb[q.o + 4]; r.o = q.o; } return r;
}
float City::poleTop(V3 p, float up, float dn, V3* off, int* which, float* where) const {
  float best = -1e9f; for (auto& q : poles) { V3 c = p - q.a; if (std::fabs(c.x) > 9 || std::fabs(c.z) > 9) continue; bool flat = q.d.y < .5f; float s = flat ? clamp(dot(c, q.d), 0, q.L) : q.L; if (flat && std::fabs(dot(c, q.d) - s) > .15f) continue; V3 m = q.at(s); float t = m.y + .025f - p.y, sx = m.x - p.x, sz = m.z - p.z; if (flat) { float al = sx * q.d.x + sz * q.d.z; sx -= q.d.x * al; sz -= q.d.z * al; }
    if (t > up || t < -dn || sx * sx + sz * sz > .325f * .325f || p.y + t <= best) continue; best = p.y + t; if (off) *off = {sx, 0, sz}; if (which) *which = &q - &poles[0]; if (where) *where = s; } return best;
}
