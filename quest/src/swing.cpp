// Swinging from a pole or a bar with your hands: catch it on the way and you go round under it with the speed you came with; let go and you fly on. Your view stays level, your arms carry you
#include "game.h"
#include <cmath>
constexpr float SR = 1.15f, SG = 18.5f / SR;      // how far below the bar your weight hangs
// the flagpole within reach of a hand: at speed your hand need not meet it exactly
bool Game::poleGrip(int h, Grip& k) {
  bool other = hs[1 - h].climb && hs[1 - h].k.k == Grip::bar; float R = !p.grounded && p.speed() > 3 && !hs[1 - h].climb ? .55f : other ? .40f : .16f; V3 a = seen(h), v = other ? V3{} : p.vel * (1 / 72.f); float best = R; const City::Pole* to = nullptr; float at = 0;
  for (auto& q : city.poles) if (V3 c = a - q.a; dot(c, c) < (q.L + 2) * (q.L + 2)) for (int i = 0; i < 4; i++) { V3 g = a + v * (i / 3.f); float t = clamp(dot(g - q.a, q.d), .30f, q.L - .13f), d = len(g - q.at(t)); if (d < best) { best = d; to = &q; at = t; } }
  if (!to && !p.grounded && !p.stuck && p.speed() > 3 && !hs[1 - h].climb) for (int i = 0; i < 4; i++) if (Grip b = gripAt(a + v * (i / 3.f), head(), .24f, true); b.k == Grip::bar && std::fabs(b.dir.y) < .5f && barFree(b.p, b.dir) && !proto.halloran.ladder(b.p)) { k = b; return true; }      // any other bar with air all round it: the same, if a little closer
  if (!to) return false; k = {}; k.k = Grip::bar; k.rod = to - &city.poles[0]; k.s = at; k.p = to->at(at); k.dir = to->way(at); k.rad = .025f; k.pole = true; V3 n = a - k.p; n -= k.dir * dot(n, k.dir); if (to->d.y < .5f) n.y = std::max(n.y, .15f); k.n = len(n) > .01f ? norm(n) : to->d.y > .5f ? norm(head() - k.p - V3{0, head().y - k.p.y, 0}) : V3{0, 1, 0}; return true;
}
// air on both sides of a bar and under it: room to swing
bool Game::barFree(V3 P, V3 ax) { V3 f = norm(cross(ax, {0, 1, 0})); for (float s : {-1.f, 1.f}) for (float y : {-.05f, -.55f, -1.1f}) { V3 c = P + f * (s * .42f) + V3{0, y, 0}; if (!city.clear(c.x - .08f, c.y - .08f, c.z - .08f, c.x + .08f, c.y + .08f, c.z + .08f)) return false; } return true; }
bool Game::barHold(int h) { const HandS& H = hs[h]; return H.climb && H.k.k == Grip::bar && std::fabs(H.k.dir.y) < .5f && !p.grounded && !p.stuck && !flip && !proto.halloran.ladder(H.k.p); }
V3 Game::barV() const { return (bar.f * std::cos(bar.th) + V3{0, 1, 0} * std::sin(bar.th)) * (bar.w * SR * bar.keep) + bar.ax * bar.along; }
void Game::barStart(int h) { if (!hs[1 - h].climb) { bar = {}; if (barHold(h) && p.speed() >= 2.5f) barOn(h, p.vel, true); } }
// your weight hangs from hand h now and moves with v. caught: you come flying, and what you fall with goes into the swing too
void Game::barOn(int h, V3 v, bool caught) {
  HandS& H = hs[h]; V3 ax = H.k.dir, f = norm(cross(ax, {0, 1, 0})); if (dot(v, f) < 0) f = -f; bar = {};
  bar.on = true; bar.rod = H.k.rod; bar.s = H.k.s; bar.P = H.k.p; bar.ax = ax; bar.f = f; bar.pull = caught ? H.k.p - (rigP + q * in.h[h].p) : V3{}; V3 s = head() - V3{0, .22f, 0} + bar.pull - bar.P; float a = dot(s, f), b = std::max(-s.y, .18f); bar.th = bar.th0 = caught ? clamp(std::atan2(a, b), -1.2f, 1.2f) : clamp(std::atan2(a, std::max(-s.y, .02f)), -1.8f, 1.8f); bar.r = clamp(std::hypot(a, b), .38f, .64f); bar.at0 = (f * std::sin(bar.th) - V3{0, 1, 0} * std::cos(bar.th)) * bar.r;
  float go = dot(v, f), to = caught ? go + .6f * std::max(0.f, -v.y) : go * std::cos(bar.th) + v.y * std::sin(bar.th); if (float all = std::hypot(go, v.y); !caught && std::fabs(to) < all * .9f && all > 1) to = mix(to, sgn(go) * all, .8f);      /* on to the next bar: the speed you have goes the new way round */ bar.w = clamp(to / SR, -7.f, 7.f); bar.keep = std::max(1.f, (caught ? go : std::fabs(to)) / (std::max(std::fabs(bar.w), .1f) * SR)); bar.along = dot(v, ax); for (int k = 0; k < 2; k++) if (hs[k].climb) barOff[k] = hs[k].k.p - (rigP + q * in.h[k].p);
  if (caught) { hap(h, std::min(1.f, .4f + to * .04f), 90); snd.play("taut", std::min(.4f, .08f + to * .014f), h ? .25f : -.25f, .7f); }
}
// one hand let go and the other still holds: you swing on from that one, on the same bar or on the next
void Game::barMove(int h) { if (!bar.on) return; V3 v = barV(); if (barHold(h)) { barOn(h, v, false); hap(h, .5f, 50); } else bar.on = false; }
void Game::barStep(float dt, In& i) {
  auto& B = bar; V3 stick{i.mx, 0, i.mz};
  if (!B.on) {      // hanging still: throw your body to and fro, or push the stick, and you begin to swing
    int h = barHold(0) ? 0 : barHold(1) ? 1 : -1; if (h < 0 || !i.climbing) { B.push = 0; return; } const Grip& k = hs[h].k; V3 f = norm(cross(k.dir, {0, 1, 0})); B.push += (dot(i.climb, f) - B.push) * (1 - std::exp(-dt * 14)); float s = dot(stick, f), go = std::fabs(s) > .4f ? s * .9f : std::fabs(B.push) > .5f ? B.push : 0; if (!go || k.p.y - head().y < -.05f || !barFree(k.p, k.dir)) return; barOn(h, f * go, false); }
  if (!i.climbing || flip || p.stuck || (p.grounded && B.t > .1f)) { B.on = false; return; } B.t += dt; auto at = [&](float th) { return (B.f * std::sin(th) - V3{0, 1, 0} * std::cos(th)) * B.r; };
  if (B.t > dt * 1.5f) { V3 miss = (p.pos - B.was) - B.want; if (len(miss) > .02f) { B.D += miss; B.w *= .4f; B.keep = 1; V3 s = at(B.th) + miss; B.th = clamp(std::atan2(dot(s, B.f), std::max(-s.y, .02f)), -1.7f, 1.7f); } }      // you ran into something on the way
  // what you put in: your arms, the stick the way you are going (it never holds you out on one side), and pulling yourself up as you pass the bottom
  const float E = .5f * B.w * B.w + SG * (1 - std::cos(B.th)), full = SG * 1.05f, room = clamp((full - E) / (full * .3f), 0, 1); { float s = dot(stick, B.f), a = dot(i.climb, B.f) * 5; if (s * B.w > 0 || std::fabs(B.w) < .5f) a += s * 3.4f * room; else a += s * 2; if (float up = i.climb.y; up > .3f && std::fabs(B.th) < .8f) a += B.w * std::min(up, 2.5f) * 1.1f * room; B.w += a * dt; }
  int n = std::max(1, (int)std::ceil(dt * 240)); float h = dt / n, t0 = B.th; for (int k = 0; k < n; k++) { float o = std::fabs(B.th) - 1.3f; B.w -= (SG * std::sin(B.th) + (o > 0 ? sgn(B.th) * o * 260 : 0)) * h; B.th += B.w * h; } B.th = clamp(B.th, -1.9f, 1.9f);      // at the top it turns you round softly and gives back all you came with
  B.w *= std::exp(-dt * (std::hypot(i.mx, i.mz) > .3f ? .35f : .8f)); B.keep = 1 + (B.keep - 1) * std::exp(-dt * .8f); B.along *= std::exp(-dt * .5f);
  { float load = SG * SR * std::cos(B.th) + B.w * B.w * SR, r = clamp(.50f + .14f * clamp((load - 8) / 30, 0, 1), .38f, .64f); B.r += (r - B.r) * (1 - std::exp(-dt * 8)); }      // your arms are pulled straight at the bottom and give a little at the top
  if (t0 * B.th < 0 && std::fabs(B.w) > 1.5f) { float a = std::min(1.f, std::fabs(B.w) / 6); for (int q = 0; q < 2; q++) if (hs[q].climb) hap(q, .2f + .4f * a, 60); snd.play("swish", .10f + .16f * a, 0, .85f + .2f * a); }
  float e = std::min(1.f, B.t / .11f); e = e * e * (3 - 2 * e); V3 D = B.pull * e + at(B.th) - B.at0, step = D - B.D; float L = len(step), most = std::max(14 * dt, .02f) * (1 + B.keep); if (L > most) step *= most / L; B.D += step; i.climb += step / dt; B.was = p.pos; B.want = i.climb * dt; p.climbing = true;
}
// your last hand lets go: off you go, the way you were swinging, and a little towards where you look
bool Game::barFly() {
  auto& B = bar; if (!B.on) return false; B.on = false; float V = B.w * SR * B.keep; if (std::fabs(V) < 1.5f && std::fabs(B.along) < 2) return false; V3 v = (B.f * std::cos(B.th) + V3{0, 1, 0} * std::sin(B.th)) * (V * 1.06f) + B.ax * B.along; if (std::fabs(V) > 3) v.y += 2.2f; if (float s = len(v); s > 46) v *= 46 / s;
  if (V3 l = q * in.q * V3{0, 0, -1}, g{v.x, 0, v.z}; std::hypot(l.x, l.z) > .4f && len(g) > 2) { float a = std::atan2(g.z * l.x - g.x * l.z, g.x * l.x + g.z * l.z); if (std::fabs(a) < 1.2f) { V3 w = Q4::axis({0, 1, 0}, clamp(a, -.35f, .35f)) * g; v.x = w.x; v.z = w.z; } }
  if (B.rod >= 0) { auto& Q = city.poles[B.rod]; v.y += clamp(Q.v.y * Q.phi(B.s / Q.L), 0, 4); } p.vel = v; p.climbing = false; B.flew = true;      // a pole on its way up gives you some of its spring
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
