// Swinging from a pole or a bar with your hands: catch it on the way and you go round under it with the speed you came with; let go and you fly on. Your view stays level, your arms carry you
#include "game.h"
#include <cmath>
constexpr float SR = 1.15f, SG = 18.5f / SR;      // how far below the bar your weight hangs
// the flagpole within reach of a hand: at speed your hand need not meet it exactly
bool Game::poleGrip(int h, Grip& k) {
  bool other = hs[1 - h].climb && hs[1 - h].k.k == Grip::bar; float R = !p.grounded && p.speed() > 3 && !hs[1 - h].climb ? .55f : other ? .40f : .16f; V3 a = seen(h), v = other ? V3{} : p.vel * (1 / 72.f); float best = R; const City::Pole* to = nullptr; float at = 0;
  for (auto& q : city.poles) if (V3 c = a - q.a; dot(c, c) < (q.L + 2) * (q.L + 2)) for (int i = 0; i < 4; i++) { V3 g = a + v * (i / 3.f); float t = clamp(dot(g - q.a, q.d), .30f, q.L - .13f), d = len(g - q.at(t)); if (d < best) { best = d; to = &q; at = t; } }
  if (!to) return false; k = {}; k.k = Grip::bar; k.rod = to - &city.poles[0]; k.s = at; k.p = to->at(at); k.dir = to->way(at); k.rad = .025f; k.pole = true; V3 n = a - k.p; n -= k.dir * dot(n, k.dir); if (to->d.y < .5f) n.y = std::max(n.y, .15f); k.n = len(n) > .01f ? norm(n) : to->d.y > .5f ? norm(head() - k.p - V3{0, head().y - k.p.y, 0}) : V3{0, 1, 0}; return true;
}
void Game::barStart(int h) {
  HandS& H = hs[h]; if (hs[1 - h].climb) return; bar = {}; if (H.k.k != Grip::bar || std::fabs(H.k.dir.y) > .5f || p.grounded || p.stuck || flip || p.speed() < 2.5f || proto.halloran.ladder(H.k.p)) return; V3 v = p.vel, ax = H.k.dir, f = norm(cross(ax, {0, 1, 0})); if (dot(v, f) < 0) f = -f;
  bar.on = true; bar.rod = H.k.rod; bar.s = H.k.s; bar.P = H.k.p; bar.ax = ax; bar.f = f; bar.pull = H.k.p - (rigP + q * in.h[h].p); V3 s = head() - V3{0, .22f, 0} + bar.pull - bar.P; float a = dot(s, f), b = std::max(-s.y, .18f); bar.th = bar.th0 = clamp(std::atan2(a, b), -1.2f, 1.2f); bar.r = clamp(std::hypot(a, b), .38f, .64f);
  float to = std::max(0.f, dot(v, f)) + .6f * std::max(0.f, -v.y); bar.w = std::min(to / SR, 6.2f); bar.keep = std::max(1.f, std::max(0.f, dot(v, f)) / (std::max(bar.w, .1f) * SR)); bar.along = dot(v, ax); hap(h, std::min(1.f, .4f + to * .04f), 90); snd.play("taut", std::min(.4f, .08f + to * .014f), h ? .25f : -.25f, .7f);
}
void Game::barStep(float dt, In& i) {
  auto& B = bar; if (!B.on) return; if (!i.climbing || flip || p.stuck || (p.grounded && B.t > .1f)) { B.on = false; return; } B.t += dt; auto at = [&](float th) { return (B.f * std::sin(th) - V3{0, 1, 0} * std::cos(th)) * B.r; };
  if (B.t > dt * 1.5f) { V3 miss = (p.pos - B.was) - B.want; if (len(miss) > .02f) { B.D += miss; B.w *= .4f; V3 s = at(B.th) + miss; B.th = clamp(std::atan2(dot(s, B.f), std::max(-s.y, .02f)), -1.7f, 1.7f); } }      // you ran into something on the way
  B.w += dot(i.climb, B.f) * dt * 5; int n = std::max(1, (int)std::ceil(dt * 240)); float h = dt / n, t0 = B.th; for (int k = 0; k < n; k++) { B.w -= SG * std::sin(B.th) * h; B.th += B.w * h; } B.w *= std::exp(-dt * .5f); if (std::fabs(B.th) > 1.75f) { B.th = B.th < 0 ? -1.75f : 1.75f; B.w *= -.15f; B.keep = 1; B.along = 0; } if (B.w * B.w < 1 && B.keep > 1) B.keep = 1 + (B.keep - 1) * std::exp(-dt * 6); B.along *= std::exp(-dt * .5f);
  if (t0 * B.th < 0 && std::fabs(B.w) > 1.5f) { float a = std::min(1.f, std::fabs(B.w) / 6); for (int q = 0; q < 2; q++) if (hs[q].climb) hap(q, .2f + .4f * a, 60); snd.play("swish", .10f + .16f * a, 0, .85f + .2f * a); }
  float e = std::min(1.f, B.t / .11f); e = e * e * (3 - 2 * e); V3 D = B.pull * e + at(B.th) - at(B.th0), step = D - B.D; float L = len(step), most = std::max(14 * dt, .02f) * (1 + B.keep); if (L > most) step *= most / L; B.D += step; i.climb += step / dt; B.was = p.pos; B.want = i.climb * dt; p.climbing = true;
}
// your last hand lets go: off you go, the way you were swinging
bool Game::barFly() {
  auto& B = bar; if (!B.on) return false; B.on = false; float V = B.w * SR * B.keep; if (std::fabs(V) < 1.5f && std::fabs(B.along) < 2) return false; V3 v = (B.f * std::cos(B.th) + V3{0, 1, 0} * std::sin(B.th)) * (V * 1.06f) + B.ax * B.along; if (std::fabs(V) > 3) v.y += 2.2f; if (float s = len(v); s > 46) v *= 46 / s; if (B.rod >= 0) { auto& Q = city.poles[B.rod]; v.y += clamp(Q.v.y * Q.phi(B.s / Q.L), 0, 4); } p.vel = v; p.climbing = false; B.flew = true;      // a pole on its way up gives you some of its spring
  return true;
}
// Poles are springs. Your weight and your swing on a hand, your feet, and webs that pull all bend them; whatever holds on goes along, and when it lets go they whip back and tremble till they are still
void Game::flex(float dt, In& i) {
  auto& bent = city.bent; auto wake = [&](int k) -> City::Pole& { return city.wake(k); }; int n = 0; things.mine = p.rod; for (auto& H : hs) if (H.climb && H.k.rod >= 0) things.mine = H.k.rod; for (auto& H : hs) n += H.climb;
  for (auto& H : hs) if (H.climb && H.k.rod >= 0) wake(H.k.rod); if (p.rod >= 0) { auto& q = wake(p.rod); if (rodWas != p.rod) { float f = q.phi(p.rodS / q.L); q.v.y -= std::min(5.f, std::max(0.f, p.fell) * .7f * f / (.03f + f * f)); } } if (p.rod >= 0 && rodWas != p.rod) snd.play("polesoft", clamp(.18f + p.fell * .05f, .18f, .8f), 0, .88f); rodWas = p.rod; for (int h = 0; h < 2; h++) { int r = hs[h].climb ? hs[h].k.rod : -1; if (r >= 0 && r != gripRod[h]) snd.play("polesoft", clamp(.22f + p.speed() * .035f, .22f, .75f), h ? .25f : -.25f, 1); gripRod[h] = r; }
  for (auto& l : p.lines) { if (!l.on || !l.bond || l.body || l.cab) continue; if (l.rod == -2) { l.rod = -1; for (auto& q : city.poles) { V3 c = l.a - q.a; if (dot(c, c) > (q.L + 1) * (q.L + 1)) continue; float s = clamp(dot(c, q.d), .1f, q.L); if (len(l.a - q.at(s)) < .09f) { l.rod = &q - &city.poles[0]; l.rodS = s; } } } if (l.rod >= 0) wake(l.rod); }
  V3 ride; int rides = 0; for (size_t b = 0; b < bent.size();) { auto& q = city.poles[bent[b]]; V3 F; float m = .03f; bool load = false; auto add = [&](V3 f, float s, float mass) { float x = q.phi(s / q.L); F += f * x; m += mass * x * x; load = true; };
    for (auto& H : hs) if (H.climb && H.k.rod == bent[b]) { V3 f{0, -18.5f, 0}; if (bar.on) f = (bar.f * std::sin(bar.th) - V3{0, 1, 0} * std::cos(bar.th)) * std::min(52.f, 18.5f * std::max(0.f, std::cos(bar.th)) + bar.w * bar.w * SR); float k = p.grounded || p.stuck ? .12f : 1; add(f * (k / n), H.k.s, k / n); }
    if (p.rod == bent[b]) add({0, -18.5f, 0}, p.rodS, 1); for (int h = 0; h < 2; h++) { Line& l = p.lines[h]; if (l.on && l.bond && l.rod == bent[b]) { V3 to = (l.pts.empty() ? p.pos + V3{0, 1.2f, 0} : l.pts.front().p) - l.a; add(norm(to) * std::min(40.f, l.tension * .8f), l.rodS, 0); } }
    if (q.m > 0) { F += q.F; m += q.m; load = true; } q.F = {}; q.m = 0;      // things on webs
    F -= q.d * dot(F, q.d); float z = 4 / q.L, most = 1.05f / z; int N = std::max(1, (int)std::ceil(dt * 300)); float h = dt / N; for (int k = 0; k < N; k++) { float u = len(q.q) * z / .9f, K = 20.5f * z * z * (1 + 1.2f * u * u); q.v += (F - q.q * K - q.v * (.20f * std::sqrt(K * m))) * (h / m); q.q += q.v * h; if (float L = len(q.q); L > most) { V3 o = q.q / L; q.q = o * most; q.v -= o * std::max(0.f, dot(q.v, o)); } }
    for (auto& H : hs) if (H.climb && H.k.rod == bent[b]) { V3 d = q.at(H.k.s) - H.k.p; H.k.p += d; H.k.dir = q.way(H.k.s); if (H.pin.on) { H.pin.p += d; H.pin.tp += d; } ride += d; rides++; }
    for (auto& l : p.lines) if (l.on && l.bond && l.rod == bent[b]) { V3 d = q.at(l.rodS) + l.n * .025f - l.a; if (len(d) < .4f) { l.a += d; if (l.pts.empty()) l.p += d; } }
    if (!load && len(q.q) < .002f && len(q.v) < .02f) { q.q = q.v = {}; q.live = false; bent[b] = bent.back(); bent.pop_back(); } else b++; }
  if (rides && i.climbing) { ride = ride / (float)rides; i.climb += ride / std::max(dt, .004f); bar.P += ride; }
}
