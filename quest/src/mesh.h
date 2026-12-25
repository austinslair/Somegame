// What the buildings are made with: a shape that grows piece by piece, the stuff each piece is of, and the shaders they share (house.cpp)
#pragma once
#include <cmath>
#include <string>
#include <vector>
#include "city.h"
#include "world.h"
using std::string; using std::vector;
enum { BR, ST, PA, WD, RF, WK, SG };      // the surfaces, as walls.py packs them
extern const char *const HEAD, *const LOOK, *const RAYS, *const CLOUDS, *const THROUGH, *const NEARF, *const WALLV, *const WALLF, *const PANEV, *const PANEF, *const FACEV, *const FACEF;
// The shadow map of one building, everything between lo and hi, three centimetres to a spot or so. others: draws the plain boxes, mine: whatever has a shape
bool stick(GLuint from, GLuint to, GLuint face, int layer, int W, int H);
M4 sunlit(V3 sun, V3 lo, V3 hi, GLuint& map, const std::function<void(GLint)>& others, const std::function<void(GLint)>& mine);
void setMat(Mat& m, const char* name, const M4& v);
namespace {
struct V { V3 p, n; float u, v, c[4], k[4]; };
struct M { V3 c{1, 1, 1}; int l = ST; float flag = 0, ao = 1; };
const M CLAY{{1, 1, 1}, BR, 2}, LIME{{1, 1, 1}, ST, 0}, BLOCK{{1, 1, 1}, ST, 1}, SASH{{.62f, .59f, .51f}, PA, 3}, BLACK{{.036f, .039f, .041f}, PA, 0}, GREEN{{.040f, .085f, .060f}, PA, 3}, BRONZE{{.20f, .125f, .06f}, PA, 3}, ZINC{{.42f, .44f, .45f}, PA, 0}, CREAM{{.56f, .54f, .49f}, PA, 3}, TAR{{1, 1, 1}, RF, 0};
struct Mesh {
  vector<V> v; vector<uint32_t> ix; vector<float>* B = nullptr; vector<uint8_t>* K = nullptr; V3 O, X{1, 0, 0}, Z{0, 0, 1};      // O, X, Z: where the piece being made stands, which way is right and which way is out
  bool round = false;      // it stands where it is made, so each piece can say which way it looks: round things have no seam where one side of the light meets the next
  V3 to(V3 p) const { return O + X * p.x + Z * p.z + V3{0, p.y, 0}; } V3 way(V3 n) const { return X * n.x + Z * n.z + V3{0, n.y, 0}; }
  void face(const V3* P, const V3* N, int k, const M& m, const float* ao = nullptr, const V3* uv = nullptr, const float* edge = nullptr) {      // three or four corners, any way round
    V3 q[4], nn{}; for (int i = 0; i < k; i++) { q[i] = to(P[i]); nn += way(N[i]); } nn = norm(nn); V3 g = cross(q[1] - q[0], q[2] - q[0]); if (dot(g, g) < 1e-12f) return; V3 T = std::fabs(nn.y) > .9f ? V3{1, 0, 0} : norm(cross({0, 1, 0}, nn)), Q = cross(nn, T); int o = v.size(); V3 w{std::fabs(nn.x), std::fabs(nn.y), std::fabs(nn.z)}; float sd = w.y > std::max(w.x, w.z) ? 4 : w.x > w.z ? (nn.x > 0 ? 0 : 1) : nn.z > 0 ? 2 : 3;
    for (int i = 0; i < k; i++) { V a{q[i], way(N[i]), dot(q[i], T), dot(q[i], Q), {m.c.x, m.c.y, m.c.z, (float)m.l}, {ao ? ao[i] : m.ao, edge ? edge[i] : 9, m.flag, round ? 100 + sd : q[i].y}}; if (uv) { a.u = uv[i].x; a.v = uv[i].y; } v.push_back(a); }
    bool f = dot(g, nn) > 0; for (int i = 2; i < k; i++) { ix.push_back(o); ix.push_back(o + (f ? i - 1 : i)); ix.push_back(o + (f ? i : i - 1)); }
  }
  void flat(V3 a, V3 b, V3 c, V3 d, V3 n, const M& m, float a0 = 1, float a1 = 1) { V3 P[4] = {a, b, c, d}, N[4] = {n, n, n, n}; float A[4] = {a0, a0, a1, a1}; face(P, N, 4, m, A); }      // a0: how open a and b are, a1: c and d
  void box(V3 lo, V3 hi, const M& m, float b = 0, int skip = 0) {      // b: how much its edges are worn off; skip: sides nobody sees, two bits an axis
    V3 L[2] = {lo, hi}; auto at = [&](int a, float x, int b1, float y, int c, float z) { V3 q; q[a] = x; q[b1] = y; q[c] = z; return q; };
    for (int a = 0; a < 3; a++) for (int s = 0; s < 2; s++) { if (skip >> (a * 2 + s) & 1) continue; int j = (a + 1) % 3, k = (a + 2) % 3; V3 n; n[a] = s ? 1 : -1; float x = L[s][a]; flat(at(a, x, j, lo[j] + b, k, lo[k] + b), at(a, x, j, hi[j] - b, k, lo[k] + b), at(a, x, j, hi[j] - b, k, hi[k] - b), at(a, x, j, lo[j] + b, k, hi[k] - b), n, m);
    }
    if (b > 0) for (int a = 0; a < 3; a++) for (int s = 0; s < 4; s++) { int j = (a + 1) % 3, k = (a + 2) % 3; int sj = s & 1, sk = s >> 1; float J = L[sj][j], Kk = L[sk][k], dj = sj ? -b : b, dk = sk ? -b : b; V3 n; n[j] = sj ? .7071f : -.7071f; n[k] = sk ? .7071f : -.7071f; if ((skip >> (j * 2 + sj) & 1) || (skip >> (k * 2 + sk) & 1)) continue; flat(at(a, lo[a] + b, j, J, k, Kk + dk), at(a, hi[a] - b, j, J, k, Kk + dk), at(a, hi[a] - b, j, J + dj, k, Kk), at(a, lo[a] + b, j, J + dj, k, Kk), n, m); }
    if (b > 0 && !skip) for (int s = 0; s < 8; s++) { V3 c{L[s & 1].x, L[s >> 1 & 1].y, L[s >> 2].z}, d{s & 1 ? -b : b, s & 2 ? -b : b, s & 4 ? -b : b}, n = norm(d) * -1.f, P[3] = {c + V3{0, d.y, d.z}, c + V3{d.x, 0, d.z}, c + V3{d.x, d.y, 0}}, N[3] = {n, n, n}; face(P, N, 3, m); }
  }
  typedef vector<std::pair<float, float>> Line;
  static void normals(const Line& P, vector<V3>& n) { int m = P.size() - 1; n.resize(m * 2); auto f = [&](int i) { return norm(V3{P[i].second - P[i + 1].second, P[i + 1].first - P[i].first, 0}); }; for (int i = 0; i < m; i++) { V3 q = f(i); n[i * 2] = i && dot(f(i - 1), q) > .72f ? norm(q + f(i - 1)) : q; n[i * 2 + 1] = i + 1 < m && dot(f(i + 1), q) > .72f ? norm(q + f(i + 1)) : q; } }
  void frame(float x0, float x1, float y0, float y1, const Line& P, const M& m, float ao0 = 1, float ao1 = 1) {      // a moulding round a hole, mitred. P: how far in from the edge, how far out from the wall
    vector<V3> n; normals(P, n); int c = P.size() - 1; for (int i = 0; i < c; i++) for (int s = 0; s < 4; s++) { auto cor = [&](int k, float o, float d) { return V3{k == 0 || k == 3 ? x0 + o : x1 - o, k < 2 ? y0 + o : y1 - o, d}; }; static const V3 inw[4] = {{0, 1, 0}, {-1, 0, 0}, {0, -1, 0}, {1, 0, 0}}; V3 I = inw[s], a = I * n[i * 2].x + V3{0, 0, n[i * 2].y}, b = I * n[i * 2 + 1].x + V3{0, 0, n[i * 2 + 1].y}; int t = (s + 1) % 4; auto [o0, d0] = P[i]; auto [o1, d1] = P[i + 1];
      V3 Q[4] = {cor(s, o0, d0), cor(t, o0, d0), cor(t, o1, d1), cor(s, o1, d1)}, N[4] = {a, a, b, b}; float k0 = mix(ao0, ao1, (float)i / c), k1 = mix(ao0, ao1, (i + 1.f) / c), A[4] = {k0, k0, k1, k1}; face(Q, N, 4, m, A); }
  }
  void band(const Line& P, float x0, float x1, const M& m, bool mitre, bool caps, const vector<float>* ao = nullptr) {      // the same along a wall. P: how far out, how high, from the bottom up
    vector<V3> n; Line q; for (auto [d, y] : P) q.push_back({y, d}); int c = P.size() - 1; auto nn = [&](int i) { return norm(V3{0, P[i].first - P[i + 1].first, P[i + 1].second - P[i].second}); };
    for (int i = 0; i < c; i++) { V3 f = nn(i), a = i && dot(nn(i - 1), f) > .72f ? norm(f + nn(i - 1)) : f, b = i + 1 < c && dot(nn(i + 1), f) > .72f ? norm(f + nn(i + 1)) : f; auto [d0, h0] = P[i]; auto [d1, h1] = P[i + 1]; float e0 = mitre ? d0 : 0, e1 = mitre ? d1 : 0; V3 Q[4] = {{x0 - e0, h0, d0}, {x1 + e0, h0, d0}, {x1 + e1, h1, d1}, {x0 - e1, h1, d1}}, N[4] = {a, a, b, b}; float A[4]; for (int k = 0; k < 4; k++) A[k] = ao ? (*ao)[i + (k > 1)] : m.ao; face(Q, N, 4, m, A); }
    if (caps) for (float x : {x0, x1}) for (int i = 1; i + 1 < (int)P.size(); i++) { V3 Q[3] = {{x, P[0].second, P[0].first}, {x, P[i].second, P[i].first}, {x, P[i + 1].second, P[i + 1].first}}, s{x == x0 ? -1.f : 1.f, 0, 0}, N[3] = {s, s, s}; face(Q, N, 3, m); }
  }
  void tube(V3 a, V3 b, float r, int k, const M& m, float r2 = -1, bool lid = false) { if (r2 < 0) r2 = r; V3 d = norm(b - a), s = norm(cross(d, std::fabs(d.y) > .9f ? V3{1, 0, 0} : V3{0, 1, 0})), t = cross(d, s); float L = len(b - a), sl = (r - r2) / std::max(L, 1e-4f); for (int i = 0; i < k; i++) { float p = i * 2 * PI / k + PI / k, q = p + 2 * PI / k; V3 A = s * std::cos(p) + t * std::sin(p), C = s * std::cos(q) + t * std::sin(q); bool rnd = k > 5; V3 f = norm(A + C), P[4] = {a + A * r, a + C * r, b + C * r2, b + A * r2}, N[4] = {norm((rnd ? A : f) + d * sl), norm((rnd ? C : f) + d * sl), norm((rnd ? C : f) + d * sl), norm((rnd ? A : f) + d * sl)}, uv[4] = {{p * r, 0, 0}, {q * r, 0, 0}, {q * r, L, 0}, {p * r, L, 0}}; face(P, N, 4, m, nullptr, uv); if (lid) for (int e = 0; e < 2; e++) { V3 c = e ? b : a, T[3] = {c, c + A * (e ? r2 : r), c + C * (e ? r2 : r)}, w = e ? d : d * -1.f, W[3] = {w, w, w}; face(T, W, 3, m); } } }
  void lathe(V3 c, const Line& P, int N, const M& m, const float* ao = nullptr, float wide = 1) {      // P: how far from the middle, how high, from the bottom up if it is seen from outside. wide: how many metres of the picture go once round
    vector<V3> n; int k = P.size() - 1; auto f = [&](int i) { return norm(V3{P[i + 1].second - P[i].second, P[i].first - P[i + 1].first, 0}); }; for (int i = 0; i < k; i++) { V3 q = f(i); n.push_back(i && dot(f(i - 1), q) > .6f ? norm(q + f(i - 1)) : q); n.push_back(i + 1 < k && dot(f(i + 1), q) > .6f ? norm(q + f(i + 1)) : q); }
    float up = 0; for (int i = 0; i < k; i++) { float l = std::hypot(P[i + 1].first - P[i].first, P[i + 1].second - P[i].second); for (int j = 0; j < N; j++) { float a = j * 2 * PI / N, b = (j + 1) * 2 * PI / N; V3 A{std::cos(a), 0, std::sin(a)}, C{std::cos(b), 0, std::sin(b)}; auto at = [&](V3 d, int e) { return c + d * P[e].first + V3{0, P[e].second, 0}; }; auto nn = [&](V3 d, V3 q) { return d * q.x + V3{0, q.y, 0}; }; V3 Q[4] = {at(A, i), at(C, i), at(C, i + 1), at(A, i + 1)}, W[4] = {nn(A, n[i * 2]), nn(C, n[i * 2]), nn(C, n[i * 2 + 1]), nn(A, n[i * 2 + 1])}, uv[4] = {{wide * j / N, up, 0}, {wide * (j + 1) / N, up, 0}, {wide * (j + 1) / N, up + l, 0}, {wide * j / N, up + l, 0}}; float o[4] = {ao ? ao[i] : m.ao, ao ? ao[i] : m.ao, ao ? ao[i + 1] : m.ao, ao ? ao[i + 1] : m.ao};
        if (P[i].first < 1e-4f) { V3 q[3] = {Q[0], Q[2], Q[3]}, w[3] = {W[0], W[2], W[3]}, v[3] = {uv[0], uv[2], uv[3]}; float z[3] = {o[0], o[2], o[3]}; face(q, w, 3, m, z, v); } else if (P[i + 1].first < 1e-4f) { face(Q, W, 3, m, o, uv); } else face(Q, W, 4, m, o, uv); } up += l; }
  }
  void pane(float x0, float x1, float y0, float y1, float z, float mid, float bot, float hw, float h, int type, float seed, float rw, float rh, float sill) {      // x and y inside the room are counted from the middle and the foot of its window
    V3 P[4] = {{x0, y0, z}, {x1, y0, z}, {x1, y1, z}, {x0, y1, z}}, N[4] = {{0, 0, 1}, {0, 0, 1}, {0, 0, 1}, {0, 0, 1}}, uv[4]; for (int i = 0; i < 4; i++) uv[i] = {P[i].x - mid, P[i].y - bot, 0}; int o = v.size(); face(P, N, 4, LIME, nullptr, uv); for (int i = o; i < (int)v.size(); i++) { V& a = v[i]; a.c[0] = hw; a.c[1] = h; a.c[2] = rw; a.c[3] = rh; a.k[0] = seed; a.k[1] = type; a.k[2] = sill; a.k[3] = std::fmod(seed * 7.31f + x0 * .77f + y0 * .39f, 1.f); }
  }
};
float dice(int a, int b = 0, int c = 0) { uint32_t n = a * 374761393u + b * 668265263u + c * 2147483647u + 77; n = (n ^ (n >> 13)) * 1274126177u; n ^= n >> 16; return (n & 0xffffff) / 16777216.f; }
inline int keep(vector<uint8_t>& to, const void* d, size_t n) { while (to.size() % 16) to.push_back(0); int o = to.size(); to.insert(to.end(), (const uint8_t*)d, (const uint8_t*)d + n); return o; }
// Sends a shape along with all the others. pane: it is glass. whole: it is drawn many times over. Gives the number of the new thing
// panes of rooms on one side, everything else of glass on the other
inline void part(const Mesh& m, Mesh& a, Mesh& b) { for (Mesh* q : {&a, &b}) { std::vector<int> to(m.v.size(), -1); for (size_t i = 0; i < m.ix.size(); i += 3) if ((m.v[m.ix[i]].k[1] > 1.5f) == (q == &b)) for (int e = 0; e < 3; e++) { uint32_t v = m.ix[i + e]; if (to[v] < 0) to[v] = q->v.size(), q->v.push_back(m.v[v]); q->ix.push_back(to[v]); } } }
inline int pack(World& w, vector<uint8_t>& geo, const Mesh& m, const char* tag, int mat, bool k, bool whole) {
  if (m.v.empty()) return -1;
  // sorted by what it is made of: 0 brick and stone, 1 metal and paint, 2 the ground and roofs, 3 whatever is none of these (WALLF)
  vector<uint32_t> ix; vector<int> cut; if (!k) { auto kind = [&](const V& a) { const int L = (int)std::lround(a.c[3]); const float F = a.k[2]; if (L < 2 && F < 2.5f) return 0; if ((L == 2 || L == 3 || L == 6) && (F < .5f || F > 2.5f)) return 1; return (L == 4 || L == 5) && F < .5f ? 2 : 3; }; for (int q = 0; q < 4; q++) { cut.push_back(ix.size()); for (size_t i = 0; i < m.ix.size(); i += 3) if (kind(m.v[m.ix[i]]) == q) ix.insert(ix.end(), &m.ix[i], &m.ix[i] + 3); } cut.push_back(ix.size()); } else ix = m.ix;
  V3 lo{1e9f, 1e9f, 1e9f}, hi = lo * -1.f; int n = m.v.size(); vector<V3> at(n); struct T { int16_t n[4]; float uv[2]; uint16_t c[4], k[4]; }; vector<T> tight; for (int q = 0; q < n; q++) { const V& a = m.v[q]; at[q] = a.p; for (int i = 0; i < 3; i++) { lo[i] = std::min(lo[i], a.p[i]); hi[i] = std::max(hi[i], a.p[i]); } if (!k) { T t{}; for (int i = 0; i < 3; i++) t.n[i] = (int16_t)std::lround(clamp(a.n[i], -1, 1) * 32767); t.uv[0] = a.u; t.uv[1] = a.v; for (int i = 0; i < 4; i++) { t.c[i] = toHalf(a.c[i]); t.k[i] = toHalf(i == 1 ? std::min(a.k[1], 9.f) : i < 3 ? a.k[i] : a.k[3] >= 100 ? a.k[3] - 99 : 0); } tight.push_back(t); } }
    int po = keep(geo, at.data(), n * 12), vo = k ? keep(geo, m.v.data(), n * sizeof(V)) : keep(geo, tight.data(), n * sizeof(T)), io = keep(geo, ix.data(), ix.size() * 4), S = sizeof(V), Z = sizeof(T); Geo g{'I', io, (int)ix.size(), n}; g.cut = cut; if (k) g.a = {{0, 3, 'f', 12, po, 12 * n, 0}, {1, 3, 'f', S, vo + 12, 0, 0}, {3, 2, 'f', S, vo + 24, 0, 0}, {9, 4, 'f', S, vo + 32, 0, 0}, {10, 4, 'f', S, vo + 48, 0, 0}}; else g.a = {{0, 3, 'f', 12, po, 12 * n, 0}, {1, 3, 's', Z, vo, 0, 0}, {3, 2, 'f', Z, vo + 8, 0, 0}, {9, 4, 'h', Z, vo + 16, 0, 0}, {10, 4, 'h', Z, vo + 24, 0, 0}}; w.geos.push_back(g);
    Obj o{}; o.tag = tag; o.mat = mat; o.geo = w.geos.size() - 1; o.order = 0; o.inst = 2; o.ic = -1; o.n = o.im = 0; o.on = true; o.whole = whole; o.c = (lo + hi) * .5f; o.r = len(hi - lo) * .5f; w.objs.push_back(o); return (int)w.objs.size() - 1; }
}
