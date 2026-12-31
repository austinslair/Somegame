// What makes a swing feel like one. Nothing here moves you: it reads what the webs and the air do to you and passes it on to your eyes, ears and hands
#include "game.h"
static const V3 X1{1, 0, 0}, Y1{0, 1, 0};
// how hard your webs pull you, and which way
V3 Game::hauled() const { V3 f; if (!p.grounded && !p.stuck && !p.climbing && !p.zip.on) for (int h = 0; h < 2; h++) { const Line& l = p.lines[h]; if (!l.on || !l.bond || l.body || l.tension <= 0) continue; const int w = l.by >= 0 ? l.by : h; f += norm(l.a - p.pos - hs[w].off) * l.tension; } return f; }
// Your weight on the web: your arm and shoulder give when it takes you, so you sink away from it by a few centimetres, come back a little too far and settle; at the bottom of the arc you hang lower than at its end
void Game::sag(float dt) {
  V3 to = hauled() * -.00065f; if (const float l = len(to); l > .055f) to *= .055f / l; const int n = 1 + (int)(dt / .006f); const float h = dt / n; for (int k = 0; k < n; k++) { feel.v += ((to - feel.give) * 240.f - feel.v * 15.f) * h; feel.give += feel.v * h; } if (const float l = len(feel.give); l > .07f) { feel.give *= .07f / l; feel.v *= .5f; } if (p.grounded || p.stuck || flip) { feel.give *= std::exp(-dt * 14); feel.v *= std::exp(-dt * 14); }
}
// The city going by, close to your ears: air squeezed between you and a wall hisses on that side, and what you shoot past makes one short rush
void Game::rushing(float dt) {
  auto& F = feel; const float v = p.speed(), k = clamp((v - 9) / 26, 0, 1); const V3 E = head(), R = q * in.q * X1; float near[3] = {}, side = 0, most = 0; F.wait[0] -= dt; F.wait[1] -= dt;
  if (k > 0 && !p.grounded && !p.stuck && !inside) { const V3 d = p.vel / v; V3 x = cross(d, Y1); x = len(x) > .2f ? norm(x) : norm(R - d * dot(R, d)); const V3 way[3] = {-x, x, V3{0, -1, 0}};
    for (int s = 0; s < 3; s++) { const Hit c = city.ray(E, way[s], 10); const float t = c ? c.t : 10, was = F.gap[s]; F.gap[s] = t; near[s] = (1 - t / 10) * (1 - t / 10); most = std::max(most, near[s]); const float ear = dot(way[s], R); side += near[s] * ear; if (s < 2 && F.wait[s] < 0 && ((was > 7.5f && t < 5) || (was < 5 && t > 7.5f))) { F.wait[s] = .22f; const float c1 = 1 - std::min(was, t) / 5.5f; snd.play("swish", k * (.10f + .26f * c1), clamp(ear, -.8f, .8f), .50f + .35f * k); hap(ear > 0, .10f + .22f * k * c1, 35); } } }
  else F.gap[0] = F.gap[1] = F.gap[2] = 10;
  F.rush += (most * k - F.rush) * (1 - std::exp(-dt * 14)); F.side += (clamp(side * 1.6f, -.85f, .85f) - F.side) * (1 - std::exp(-dt * 12)); snd.loop("rush", set.wind * F.rush * .55f, 1400 + 6000 * F.rush, .75f + .5f * k, F.side);
}
void Game::feeling(float dt) {
  auto& F = feel; rushing(dt); const float v = p.speed(); const bool air = !p.grounded && !p.stuck && !p.climbing;
  // the web under load: it groans, higher the harder it is pulled and the shorter it is
  for (int h = 0; h < 2; h++) { const Line& l = p.lines[h]; const float T = l.on && l.bond && !l.body && !p.grounded ? l.tension : 0; F.load[h] += (T - F.load[h]) * (1 - std::exp(-dt * 10)); if (F.t0[h] < 6 && T > 16 && F.caught[h] < 0) { F.caught[h] = .5f; const float j = clamp((T - 10) / 60, .15f, 1); hap(h, .35f + .65f * j, 110); hap(1 - h, .25f * j, 70); } F.caught[h] -= dt; F.t0[h] += (T - F.t0[h]) * std::min(1.f, dt * 14); }
  const int h = F.load[1] > F.load[0]; const float T = F.load[h], L = std::max(8.f, p.lines[h].len); if (T > 1) F.pitch += (clamp(.55f + .75f * std::sqrt(T / 60) * std::sqrt(30 / L), .5f, 1.7f) - F.pitch) * (1 - std::exp(-dt * 8)); snd.loop("strain", std::pow(clamp((T - 14) / 80, 0, 1), 1.2f) * .42f, 1800 + 60 * T, F.pitch, h ? .30f : -.30f);
  // the air tears at your hands, uneven, and hard only when you are fast
  if (air && v > 15 && (F.gust -= dt) < 0) { F.gust = .055f + .06f * rand() / (float)RAND_MAX; const float k = clamp((v - 15) / 35, 0, 1); for (int s = 0; s < 2; s++) if (F.load[s] < 8) hap(s, k * (.05f + .16f * rand() / (float)RAND_MAX), 45); }
}
