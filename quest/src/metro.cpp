#include "metro.h"
#include <algorithm>
#include "street.h"
using std::vector;
const vector<float>& Metro::west() { static const vector<float> S{-438, -63, 387, 912, 1287}; return S; }
const vector<float>& Metro::east() { static const vector<float> S{-603.5f, 76.5f, 756.5f, 1232.5f}; return S; }
const vector<float>& Metro::south() { static const vector<float> S{1572.5f, 1912.5f, 2320.5f}; return S; }
float Metro::off(float x, float z) {
  const float cx = (XW + XE) / 2, cz = (ZN + ZS) / 2, qx = std::fabs(x - cx) - ((XE - XW) / 2 - R), qz = std::fabs(z - cz) - ((ZS - ZN) / 2 - R); const float d = std::fabs(std::hypot(std::max(qx, 0.f), std::max(qz, 0.f)) + std::min(std::max(qx, qz), 0.f) - R);
  return std::min(d, std::hypot(x - XE, z - clamp(z, SOUTH0, SOUTH1)));
}
V3 Metro::Track::spot(float s, float* a) const {
  if (ring) { s = std::fmod(s, len); if (s < 0) s += len; } for (auto& w : way) { if (s > w.L && &w != &way.back()) { s -= w.L; continue; } const float b = w.a + w.k * s; if (a) *a = b; if (!w.k) return w.p + V3{std::cos(w.a), 0, std::sin(w.a)} * s; return w.p + V3{std::sin(b) - std::sin(w.a), 0, std::cos(w.a) - std::cos(b)} / w.k; } return {};
}
constexpr float FAST = 17, SLOW = 8.5f, PUSH = 1.05f, WAIT = 15;      // metres a second on the straight and in a bend, how hard it pulls away and brakes, how long it stands
void Metro::Track::time() {
  const int n = (int)std::ceil(len); vector<float> lim(n + 1, FAST); { float s = 0; for (auto& w : way) { if (w.k) for (float q = s - 2; q < s + w.L + STOP + 2; q++) lim[(((int)q % n) + n) % n] = SLOW; s += w.L; } } auto still = [&](int k) { for (float s : stops) if ((int)std::lround(s) == k) return true; return false; }; for (int k = 0; k <= n; k++) if (still(k)) lim[k] = 0;
  lim[n] = lim[0]; v = lim; for (int pass = 0; pass < (ring ? 2 : 1); pass++) { for (int k = 1; k <= n; k++) v[k] = std::min(v[k], std::sqrt(v[k - 1] * v[k - 1] + 2 * PUSH)); if (ring) v[0] = std::min(v[0], v[n]); for (int k = n - 1; k >= 0; k--) v[k] = std::min(v[k], std::sqrt(v[k + 1] * v[k + 1] + 2 * PUSH)); if (ring) v[n] = std::min(v[n], v[0]); }
  at.assign(n + 1, 0); for (int k = 1; k <= n; k++) at[k] = at[k - 1] + (still(k - 1) ? WAIT : 0) + 2 * (len / n) / std::max(v[k - 1] + v[k], .1f); turn = at[n];
}
float Metro::Track::where(double t, float& open, float& speed) const {
  float w = std::fmod(t, (double)turn); if (w < 0) w += turn; int k = std::max(0, (int)(std::upper_bound(at.begin(), at.end(), w) - at.begin()) - 1); k = std::min(k, (int)at.size() - 2); float u = w - at[k]; const float one = len / (at.size() - 1), go = at[k + 1] - at[k], move = 2 * one / std::max(v[k] + v[k + 1], .1f), wait = go - move; open = 0;
  if (wait > 1) { if (u < wait) { open = std::min(clamp((u - .8f) / 1.1f, 0, 1), clamp((wait - 1.4f - u) / 1.1f, 0, 1)); open = open * open * (3 - 2 * open); speed = 0; return k * one; } u -= wait; } const float a = (v[k + 1] - v[k]) / move; speed = v[k] + a * u; return (k + 0.f) * one + v[k] * u + .5f * a * u * u;
}
void Metro::plan() {
  tracks.clear(); cars.clear(); constexpr float H = PI / 2; const float L = ZS - ZN - 2 * R, W = XE - XW - 2 * R; auto put = [&](V3 p, float a, float l, float k) { const V3 r{-std::sin(a), 0, std::cos(a)}; tracks.back().way.push_back({p + r * 2, a, l, k}); }; const float ro = R + 2, ri = R - 2;
  { Track t; tracks.push_back(t); put({XW, 0, ZN + R}, H, L, 0); put({XW, 0, ZS - R}, H, ro * H, -1 / ro); put({XW + R, 0, ZS}, 0, W, 0); put({XE - R, 0, ZS}, 0, ro * H, -1 / ro); put({XE, 0, ZS - R}, -H, L, 0); put({XE, 0, ZN + R}, -H, ro * H, -1 / ro); put({XE - R, 0, ZN}, -PI, W, 0); put({XW + R, 0, ZN}, -PI, ro * H, -1 / ro); }
  { Track t; tracks.push_back(t); put({XW, 0, ZS - R}, -H, L, 0); put({XW, 0, ZN + R}, -H, ri * H, 1 / ri); put({XW + R, 0, ZN}, 0, W, 0); put({XE - R, 0, ZN}, 0, ri * H, 1 / ri); put({XE, 0, ZN + R}, H, L, 0); put({XE, 0, ZS - R}, H, ri * H, 1 / ri); put({XE - R, 0, ZS}, PI, W, 0); put({XW + R, 0, ZS}, PI, ri * H, 1 / ri); }
  for (int q = 0; q < 2; q++) { Track& t = tracks[q]; for (auto& w : t.way) t.len += w.L; const float s4 = t.way[0].L + t.way[1].L + t.way[2].L + t.way[3].L; for (float z : west()) t.stops.push_back(q ? ZS - R - z - STOP : z - ZN - R); for (float z : east()) t.stops.push_back(s4 + (q ? z - ZN - R : ZS - R - z - STOP)); t.trains = 8; t.time(); }
  // the line to the south: down on one track and back on it, the doors on the same side; there and back is one long way
  for (int q = 0; q < 2; q++) { Track t; t.ring = false; tracks.push_back(t); const float a = q ? -H : H; const float z0 = south().front(), z1 = south().back(); put({XE, 0, q ? z1 + STOP : z0}, a, z1 - z0 + STOP, 0); Track& T = tracks.back(); T.len = z1 - z0; for (float z : south()) T.stops.push_back(q ? z1 - z : z - z0); T.trains = 1; T.time(); }
  for (int q = 0; q < (int)tracks.size(); q++) for (int k = 0; k < tracks[q].trains; k++) for (int c = 0; c < 3; c++) { Car w; w.track = q; w.train = k; cars.push_back(w); } was = cars;
}
void Metro::go(double t) {
  t += from; was = cars; const double last = now; now = t; const float dt = last < 0 ? 0 : (float)(t - last);
  for (size_t i = 0; i < cars.size(); i++) { Car& c = cars[i]; const Track& T = tracks[c.track]; float s, open, v; if (T.ring) s = T.where(t + (double)T.turn * c.train / T.trains + c.track * 31, open, v); else { const float all = T.turn, rest = T.stops.size() * 0.f + WAIT; const double both = 2 * (all + rest); double w = std::fmod(t + c.track * all, both); const bool back = w >= all + rest; if (back) w -= all + rest; if (w >= all) { s = T.len; v = 0; const float u = w - all; open = std::min(clamp((u - .8f) / 1.1f, 0, 1), clamp((rest - 1.4f - u) / 1.1f, 0, 1)); open = open * open * (3 - 2 * open); } else s = T.where(w, open, v); if (back) { s = T.len - s; v = -v; } }
    s += (i % 3) * CAR; V3 f = T.spot(s + 14), b = T.spot(s + 3), d = norm(f - b); c.a = std::atan2(d.z, d.x); { const float r = std::round(c.a / (PI / 2)) * (PI / 2); c.square = std::fabs(c.a - r) < 2e-4f; if (c.square) c.a = r; } c.p = (f + b) * .5f - c.X() * 8.5f; c.open = open; c.speed = v; const float dx = len(c.p - was[i].p); c.v = dt > 1e-4f && dx < 3 ? (c.p - was[i].p) / dt : V3{};
    c.lit = 0; const float h = T.ring ? std::fmod(s + T.len, T.len) : s; for (float q : T.stops) for (float w : {0.f, T.ring ? T.len : 0.f}) c.lit = std::max(c.lit, clamp((std::min(h + CAR, q + w + STOP) - std::max(h, q + w)) / CAR, 0, 1)); }
  if (last < 0) was = cars;
}
// ---- what is solid. A car that stands or runs straight is its own boxes; in a bend every one of them is cut into small ones
struct Cut { V3 lo, hi; int who; float code; int only; };
static const vector<Cut>& cuts() { static vector<Cut> C; if (C.empty()) for (auto& h : Street::hard(Street::TRAIN)) { const int n = std::max(1, (int)std::ceil((h.hi.x - h.lo.x) / 1.05f)), m = std::max(1, (int)std::ceil((h.hi.z - h.lo.z) / 1.05f)); for (int i = 0; i < n; i++) for (int j = 0; j < m; j++) C.push_back({{mix(h.lo.x, h.hi.x, (float)i / n), h.lo.y, mix(h.lo.z, h.hi.z, (float)j / m)}, {mix(h.lo.x, h.hi.x, (i + 1.f) / n), h.hi.y, mix(h.lo.z, h.hi.z, (j + 1.f) / m)}, h.who, h.code, h.only}); } return C; }
void Metro::room(vector<float>& solid, vector<float>& fronts) { const auto& H = Street::hard(Street::TRAIN); plain = H.size(); each = plain + cuts().size(); int o = solid.size() / 6; for (auto& c : cars) { c.box = o; o += each; } solid.resize((size_t)o * 6, 0); fronts.resize(cars[0].box, 0); for (size_t i = 0; i < cars.size(); i++) { for (auto& h : H) fronts.push_back(h.code); for (auto& h : cuts()) fronts.push_back(h.code); } was = cars; }
void Metro::solids(City& c, vector<float>& solid, V3 near) {
  c.live.clear(); if (cars.empty() || cars[0].box < 0) return; const size_t all = solid.size() / 6; if (c.who.size() < all) c.who.resize(all, 0), c.mark.resize(all, 0); const auto& H = Street::hard(Street::TRAIN); const auto& C = cuts();
  for (auto& k : cars) { const int i = (&k - &cars[0]) % 3; auto there = [&](int only) { return only == 0 || (only == 5 ? k.open <= .45f : only == (i == 2 ? 1 : 2) || only == (i == 0 ? 3 : 4)); }; k.hard = len(k.p + k.X() * 8.5f - near) < 170; if (!k.hard) continue; const V3 X = k.X(), Z = k.Z(); auto put = [&](int o, V3 a, V3 b) { V3 lo{1e9f, a.y + k.p.y, 1e9f}, hi{-1e9f, b.y + k.p.y, -1e9f}; for (int q = 0; q < 4; q++) { const V3 p = k.p + X * (q & 1 ? a.x : b.x) + Z * (q & 2 ? a.z : b.z); lo.x = std::min(lo.x, p.x); lo.z = std::min(lo.z, p.z); hi.x = std::max(hi.x, p.x); hi.z = std::max(hi.z, p.z); } float* s = &solid[(size_t)o * 6]; s[0] = lo.x; s[1] = lo.y; s[2] = lo.z; s[3] = hi.x; s[4] = hi.y; s[5] = hi.z; };
    int a = k.box, b; if (k.square) { b = a + plain; for (int q = 0; q < plain; q++) { put(a + q, H[q].lo, H[q].hi); c.who[a + q] = there(H[q].only) ? H[q].who : 0; } } else { a += plain; b = k.box + each; for (int q = a; q < b; q++) { auto& h = C[q - a]; put(q, h.lo, h.hi); c.who[q] = there(h.only) ? h.who : 0; } }
    V3 lo{1e9f, 7.9f, 1e9f}, hi{-1e9f, 11.7f, -1e9f}; for (float x : {-.1f, CAR + .1f}) for (float z : {-1.6f, 1.6f}) { const V3 p = k.p + X * x + Z * z; lo.x = std::min(lo.x, p.x); lo.z = std::min(lo.z, p.z); hi.x = std::max(hi.x, p.x); hi.z = std::max(hi.z, p.z); } c.live.push_back({lo, hi, a, b}); }
}
