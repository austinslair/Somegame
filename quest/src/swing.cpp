// Swinging from a pole or a bar with your hands: catch it on the way and you go round under it with the speed you came with; let go and you fly on. Your view stays level, your arms carry you
#include "game.h"
#include <cmath>
constexpr float SR = 1.15f, SG = 18.5f / SR;      // how far below the bar your weight hangs
// the flagpole within reach of a hand: at speed your hand need not meet it exactly
bool Game::poleGrip(int h, Grip& k) {
  bool other = hs[1 - h].climb && hs[1 - h].k.k == Grip::bar; float R = !p.grounded && p.speed() > 3 && !hs[1 - h].climb ? .55f : other ? .40f : .16f; V3 a = seen(h), v = other ? V3{} : p.vel * (1 / 72.f); float best = R; const City::Pole* to = nullptr; float at = 0;
  for (auto& q : city.poles) if (V3 c = a - q.a; dot(c, c) < (q.L + 2) * (q.L + 2)) for (int i = 0; i < 4; i++) { V3 g = a + v * (i / 3.f); float t = clamp(dot(g - q.a, q.d), .10f, q.L - .12f), d = len(g - q.a - q.d * t); if (d < best) { best = d; to = &q; at = t; } }
  if (!to) return false; k = {}; k.k = Grip::bar; k.p = to->a + to->d * at; k.dir = to->d; k.rad = .025f; k.pole = true; V3 n = a - k.p; n -= to->d * dot(n, to->d); if (to->d.y < .5f) n.y = std::max(n.y, .15f); k.n = len(n) > .01f ? norm(n) : to->d.y > .5f ? norm(head() - k.p - V3{0, head().y - k.p.y, 0}) : V3{0, 1, 0}; return true;
}
void Game::barStart(int h) {
  HandS& H = hs[h]; if (hs[1 - h].climb) return; bar = {}; if (H.k.k != Grip::bar || std::fabs(H.k.dir.y) > .5f || p.grounded || p.stuck || flip || p.speed() < 2.5f) return; V3 v = p.vel, ax = H.k.dir, f = norm(cross(ax, {0, 1, 0})); if (dot(v, f) < 0) f = -f;
  bar.on = true; bar.P = H.k.p; bar.ax = ax; bar.f = f; bar.pull = H.k.p - (rigP + q * in.h[h].p); V3 s = head() - V3{0, .22f, 0} + bar.pull - bar.P; float a = dot(s, f), b = std::max(-s.y, .18f); bar.th = bar.th0 = clamp(std::atan2(a, b), -1.2f, 1.2f); bar.r = clamp(std::hypot(a, b), .38f, .64f);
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
  auto& B = bar; if (!B.on) return false; B.on = false; float V = B.w * SR * B.keep; if (std::fabs(V) < 1.5f && std::fabs(B.along) < 2) return false; V3 v = (B.f * std::cos(B.th) + V3{0, 1, 0} * std::sin(B.th)) * (V * 1.06f) + B.ax * B.along; if (std::fabs(V) > 3) v.y += 2.2f; if (float s = len(v); s > 46) v *= 46 / s; p.vel = v; p.climbing = false; B.flew = true; return true;
}
