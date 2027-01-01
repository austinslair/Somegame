// How deep the fronts of the houses are, for whoever touches them. On its own, so that it needs nothing that draws
#include "town.h"
#include "facades.inc"
float Town::deep(int k) { return DEEP[k]; }
float Town::dent(V3 p, V3 n, V3 mid, V3 s, float code, int* what) {
  const int k = kind(code), c = (int)code - 1; if (what) *what = 0; if (std::fabs(n.y) > .5f || k == PLAIN) { if (what) *what = 3; return 0; } const V3 r{n.z, 0, -n.x}; const bool x = std::fabs(n.x) > .5f; const float full = x ? s.z : s.x, D = DEEP[k], W = full - 2 * D, NU = std::max(1.f, std::floor(full / TW + .5f)), NV = std::max(1.f, std::floor(s.y / TH + .5f));
  const float u = clamp((dot(p - mid, r) / W + .5f) * NU, 0, NU - .001f), v = clamp((p.y - mid.y + s.y / 2) / s.y * NV, 0, NV - .001f), a = (u - std::floor(u)) * TW, b = (v - std::floor(v)) * TH; const int j = (int)v, q = j == 0 && shops(code, x ? 0 : n.z > 0 ? 2 : 3) ? 1 : j == (int)NV - 1 && (c & 16) ? 2 : 0; float d = 0; for (int i = PIECES[k * 3 + q]; i < PIECES[k * 3 + q + 1]; i++) { const float* e = PIECE[i]; if (a > e[0] && a < e[1] && b > e[2] && b < e[3]) d = std::max(d, e[4]); }
  if (what) *what = d < .02f ? 1 : k == GLASS || k == BRONZE || k == IRON || k == FRAME || d < .06f ? 2 : k == BRICK || k == WHITE || k == PIERS || k == TENEMENT || k == PREWAR ? 4 : 3; return std::max(0.f, D - d);
}
