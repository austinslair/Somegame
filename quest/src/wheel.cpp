// What is solid of the big wheel: its cabins, and the spokes and cross bars that go round. The rim itself is the same all the way round and stands still among the other boxes
#include "wheel.h"
#include "street.h"
static constexpr int CUTS = 15, SPOKE = CUTS * 2 + 5;      // boxes: a spoke on either side in short pieces; two bars across, the shaft a cabin hangs on, two pieces that tie the spokes
void Wheel::room(std::vector<float>& solid, std::vector<float>& fronts) {
  if (!on) return; const auto& H = Street::hard(Street::CABIN); box = solid.size() / 6; solid.resize((size_t)(box + N * (H.size() + SPOKE)) * 6, 0); fronts.resize(box, 0); for (int i = 0; i < N; i++) { for (auto& h : H) fronts.push_back(h.code); for (int k = 0; k < SPOKE; k++) fronts.push_back(-2); }
}
void Wheel::solids(City& c, std::vector<float>& solid, V3 near) {
  if (!on || box < 0) return; const auto& H = Street::hard(Street::CABIN); const int each = H.size() + SPOKE; const size_t all = solid.size() / 6; if (c.who.size() < all) c.who.resize(all, 0), c.mark.resize(all, 0); if (len(o - near) > 170) return;
  for (int i = 0; i < N; i++) { const V3 p = spot(i, a); int b = box + i * each; const int b0 = b; V3 lo{1e9f, 1e9f, 1e9f}, hi{-1e9f, -1e9f, -1e9f}; auto put = [&](V3 l, V3 h, int who) { float* s = &solid[(size_t)b * 6]; for (int e = 0; e < 3; e++) s[e] = l[e], s[e + 3] = h[e], lo[e] = std::min(lo[e], l[e]), hi[e] = std::max(hi[e], h[e]); c.who[b++] = who; };
    for (auto& h : H) put(p + h.lo, p + h.hi, h.who); c.live.push_back({lo, hi, b0, b}); lo = {1e9f, 1e9f, 1e9f}; hi = {-1e9f, -1e9f, -1e9f}; const int b1 = b; const float g = a + i * STEP; auto at = [&](float r, float t, float z) { return o + V3{std::cos(t) * r, std::sin(t) * r, z}; };
    auto bar = [&](V3 p, V3 q, float w, int who) { put(V3{std::min(p.x, q.x), std::min(p.y, q.y), std::min(p.z, q.z)} - V3{w, w, w}, V3{std::max(p.x, q.x), std::max(p.y, q.y), std::max(p.z, q.z)} + V3{w, w, w}, who); };
    for (float z : {-1.f, 1.f}) for (int k = 0; k < CUTS; k++) { const float u = (float)k / CUTS, v = (k + 1.f) / CUTS; bar(at(mix(2.1f, R - 1.7f, u), g, z * mix(1.9f, 1.5f, u)), at(mix(2.1f, R - 1.7f, v), g, z * mix(1.9f, 1.5f, v)), .05f, City::HAND); }
    bar(at(R, g + STEP / 2, -1.5f), at(R, g + STEP / 2, 1.5f), .07f, 7); bar(at(R - 1.7f, g + STEP / 2, -1.5f), at(R - 1.7f, g + STEP / 2, 1.5f), .05f, 7); bar(at(R, g, -1.5f), at(R, g, 1.5f), .05f, City::HAND); for (float z : {-1.f, 1.f}) bar(at(11, g, z * 1.70f), at(11, g + STEP, z * 1.70f), .02f, City::HAND);
    c.live.push_back({lo, hi, b1, b}); }
}
