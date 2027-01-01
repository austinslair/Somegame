#include "paving.h"
#include <cmath>
#include <algorithm>
static float dot_(int k) { return Paving::T0 * (1 << k); }
void Paving::start(World& w, const std::vector<int>& p) {
  prog = p; GLint was; glGetIntegerv(GL_FRAMEBUFFER_BINDING, &was); glActiveTexture(GL_TEXTURE0); glGenTextures(2, pic); glGenFramebuffers(LEVELS, fb); on = true;
  for (int i = 0; i < 2; i++) { glBindTexture(GL_TEXTURE_2D_ARRAY, pic[i]); glTexStorage3D(GL_TEXTURE_2D_ARRAY, 1, GL_RGBA8, N, N, i ? FINE : LEVELS); for (GLenum e : {GL_TEXTURE_MIN_FILTER, GL_TEXTURE_MAG_FILTER}) glTexParameteri(GL_TEXTURE_2D_ARRAY, e, GL_LINEAR); for (GLenum e : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(GL_TEXTURE_2D_ARRAY, e, GL_REPEAT); }
  for (int k = 0; k < LEVELS; k++) { glBindFramebuffer(GL_FRAMEBUFFER, fb[k]); glFramebufferTextureLayer(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, pic[0], 0, k); if (k < FINE) glFramebufferTextureLayer(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT1, pic[1], 0, k); const GLenum at[2] = {GL_COLOR_ATTACHMENT0, GL_COLOR_ATTACHMENT1}; glDrawBuffers(k < FINE ? 2 : 1, at); on &= glCheckFramebufferStatus(GL_FRAMEBUFFER) == GL_FRAMEBUFFER_COMPLETE; }
  if (glGetError() || !on) { LOG("no picture of the streets: they are worked out for every dot"); on = false; } glBindFramebuffer(GL_FRAMEBUFFER, was); w.named["uPaveA"] = pic[0]; w.named["uPaveB"] = pic[1]; w.forget();
}
bool Paving::lay(World& w, const void* v, int n) {
  const Slab* s = (const Slab*)v; std::vector<Slab> o; for (int k = 0; k < 3; k++) { from[k] = o.size(); for (int i = 0; i < n; i++) { const int t = (int)(s[i].col.y + .5f); if (flat(s[i]) && (t < 2 ? 0 : t == 2 ? 1 : 2) == k) o.push_back(s[i]); } } from[3] = o.size();
  edge.clear(); for (const Slab& q : o) for (float v : {q.p.x - q.s.x * .5f - std::fabs(q.col.x) * .5f, q.p.x + q.s.x * .5f + std::fabs(q.col.x) * .5f, q.p.z - q.s.z * .5f, q.p.z + q.s.z * .5f}) edge.push_back(v);
  glGenVertexArrays(1, &vao); glGenBuffers(1, &buf); glBindVertexArray(vao); glBindBuffer(GL_ARRAY_BUFFER, buf); glBufferData(GL_ARRAY_BUFFER, o.size() * sizeof(Slab), o.data(), GL_STATIC_DRAW); for (int k = 0; k < 3; k++) { glEnableVertexAttribArray(9 + k); glVertexAttribDivisor(9 + k, 1); } glBindVertexArray(0); w.forget(); return !o.empty();
}
// dots x0..x1 by z0..z1, counted from the middle of the world. The square wraps round: a dot keeps its place in it for as long as it is there
void Paving::paint(World& w, int k, int x0, int z0, int x1, int z1) {
  if (x1 <= x0 || z1 <= z0) return; const float t = dot_(k); painted += long(x1 - x0) * (z1 - z0); glBindFramebuffer(GL_FRAMEBUFFER, fb[k]); glViewport(0, 0, N, N); glEnable(GL_SCISSOR_TEST); glBindVertexArray(vao); glBindBuffer(GL_ARRAY_BUFFER, buf); auto tile = [](int a) { return (int)std::floor(a / (float)N); };
  for (int g = 0; g < 3; g++) { bool any = false; for (int i = from[g]; i < from[g + 1] && !any; i++) { const float* b = &edge[i * 4]; any = b[0] < x1 * t && b[1] > x0 * t && b[2] < z1 * t && b[3] > z0 * t; } if (!any) continue; const GLuint p = w.progs[prog[g]].id; glUseProgram(p); for (auto [n, u] : {std::pair<const char*, int>{"uWall", 10}, {"uYard", 12}}) if (const GLint l = glGetUniformLocation(p, n); l >= 0) { glUniform1i(l, u); glActiveTexture(GL_TEXTURE0 + u); glBindTexture(GL_TEXTURE_2D_ARRAY, w.named[n]); } if (const GLint l = glGetUniformLocation(p, "uOwn"); l >= 0) { const Uni* U = nullptr; for (Obj* o : w.tagged("street")) if ((U = w.mats[o->mat].get("uOwn"))) break; if (U) glUniform4fv(l, U->n, U->v.data()); }
    for (int i = 0; i < 3; i++) glVertexAttribPointer(9 + i, 3, GL_FLOAT, false, sizeof(Slab), (void*)(intptr_t)(from[g] * sizeof(Slab) + i * 12)); const GLint at = glGetUniformLocation(p, "uSquare");
    for (int b = tile(z0); b <= tile(z1 - 1); b++) for (int a = tile(x0); a <= tile(x1 - 1); a++) { const int X0 = std::max(x0, a * N), X1 = std::min(x1, (a + 1) * N), Z0 = std::max(z0, b * N), Z1 = std::min(z1, (b + 1) * N); glScissor(X0 - a * N, Z0 - b * N, X1 - X0, Z1 - Z0); glUniform3f(at, a * N * t, b * N * t, t); glDrawArraysInstanced(GL_TRIANGLES, 0, 6, from[g + 1] - from[g]); } }
}
void Paving::update(World& w, V3 eye, float dt) {
  if (!on) return; const float h = clamp(std::fabs(eye.y), 1.2f, 400); GLint was = 0, vp[4]; bool begun = false; auto begin = [&] { if (begun) return; begun = true; glGetIntegerv(GL_FRAMEBUFFER_BINDING, &was); glGetIntegerv(GL_VIEWPORT, vp); for (GLenum e : {GL_DEPTH_TEST, GL_BLEND, GL_CULL_FACE}) glDisable(e); w.forget(); };
  int low = LEVELS; long left = all ? 1l << 40 : least > h * .002f ? 900000 : 300000;      /* dots a picture: more of them while the street still lacks some */
  for (int k = LEVELS - 1; k >= 0; k--) {
    Square& s = q[k]; const float t = dot_(k); if (t * 2 < h * .0009f) { s.good = false; s.done = 0; continue; }      // finer than you could see from so high up
    const bool whole = k == LEVELS - 1; auto snap = [&](float v) { return whole ? 0 : (int)std::floor(v / t / 32 + .5f) * 32 - N / 2; }; const int X = whole ? (int)std::floor(-1000 / t) - 24 : snap(eye.x), Z = whole ? (int)std::floor(-1264 / t) - 24 : snap(eye.z);
    if (!s.done || std::max(std::abs(X - s.x), std::abs(Z - s.z)) >= N) { s.x = X; s.z = Z; s.done = 0; s.good = false; }
    if (!s.good && left > 0) { begin(); const int n = (int)std::min<long>(N - s.done, std::max(16l, left / N)); paint(w, k, s.x, s.z + s.done, s.x + N, s.z + s.done + n); left -= (long)n * N; s.done += n; s.good = s.done == N; }
    if (s.good && (X != s.x || Z != s.z) && left > 0) { begin(); const int most = (int)std::max(16l, left / N); int dx = X - s.x, dz = Z - s.z; dx = std::clamp(dx, -most, most); dz = std::clamp(dz, -most, most);
      if (dx) { paint(w, k, dx > 0 ? s.x + N : s.x + dx, s.z, dx > 0 ? s.x + N + dx : s.x, s.z + N); s.x += dx; } if (dz) { paint(w, k, s.x, dz > 0 ? s.z + N : s.z + dz, s.x + N, dz > 0 ? s.z + N + dz : s.z); s.z += dz; } left -= (long)(std::abs(dx) + std::abs(dz)) * N; }
    const float mx = (s.x + N / 2) * t - eye.x, mz = (s.z + N / 2) * t - eye.z; if (low == k + 1 && s.good && (whole || std::max(std::fabs(mx), std::fabs(mz)) + .035f < 96 * t)) low = k;      // 96 dots are to spare on every side, and .035 of it is for the eye that is further off
  }
  const float to = low < LEVELS ? dot_(low) : 99; least = all || to > least ? to : std::max(to, least * std::exp2(-dt * 8)); w.g.uPave = least; all = false;
  if (begun) { glDisable(GL_SCISSOR_TEST); glBindVertexArray(0); glUseProgram(0); glBindFramebuffer(GL_FRAMEBUFFER, was); glViewport(vp[0], vp[1], vp[2], vp[3]); w.forget(); }
}
