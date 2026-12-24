// Combos: any moves you like, one after another. Every hop counts; anything else counts when it is not the same thing again. Stand still and it is over
#include "game.h"
#include <cmath>
#include <cstring>
void Game::did(const char* what) {
  bool hop = strstr(what, "HOP") || strstr(what, "LEAP") || strstr(what, "FLIP"); Combo& c = combo; if (c.quiet > 8 || !c.n) { c.n = c.kinds = 0; c.last.clear(); }
  bool same = !c.last.empty() && c.last.back() == what; c.quiet = 0; if (same && !hop) return; bool fresh = true; for (auto& s : c.last) fresh = fresh && s != what; c.last.push_back(what); if (c.last.size() > 6) c.last.erase(c.last.begin()); c.n++; c.kinds += fresh; c.pop = 1; c.top = std::max(c.top, c.n);
}
// a whole turn in the middle of a hop. x, y: where the right stick points; in the middle it goes the way you are going
void Game::somersault(float x, float y) {
  float T = p.trick(); if (T <= 0 || flip) return; V3 g{p.pk.b.x - p.pk.a.x, 0, p.pk.b.z - p.pk.a.z}, l = q * in.q * V3{0, 0, -1}; l.y = 0; l = norm(l); V3 r = cross(l, {0, 1, 0}); if (std::hypot(x, y) > .4f) g = r * x + l * -y; g = norm(g); turnover = {true, 0, T * .92f, cross({0, 1, 0}, g), wallQ}; float a = dot(g, l); spun = a > .6f ? 1 : a < -.6f ? 2 : 3; hap(0, .5f, 50); hap(1, .5f, 50); snd.play("cloth", .4f, 0, 1.2f);
}
void Game::comboStep(float dt) {
  Combo& c = combo; c.pop = std::max(0.f, c.pop - dt * 3.2f); bool still = p.grounded && p.speed() < 1; bool held = hs[0].climb || hs[1].climb || (p.stuck && !p.running()); c.quiet += dt * (still ? 1 : held ? .5f : p.grounded ? .6f : 0); if (c.quiet > 1.6f && c.n) { c.quiet = std::max(c.quiet, 9.f); }      // in the air it never runs out
  if (c.quiet > 8) { c.quiet += dt; if (c.quiet > 11) { c.n = 0; c.last.clear(); } } p.flow = c.quiet > 8 ? 0 : clamp((c.n - 2) / 10.f, 0, 1) * clamp(c.kinds / 3.f, .3f, 1);
  bool see = set.combos && c.n > 1 && (c.kinds > 1 || c.n > 2); c.show = clamp(c.show + (see && c.quiet < 11 ? dt : -dt) / .25f, 0, 1);
  // what you do without a word for it: long enough, and it is a move
  if (p.running()) { float t = runT; runT += dt; if (t < .35f && runT >= .35f) did("WALL RUN"); } else runT = 0;
  if (std::strcmp(p.state, "slide") == 0 && p.speed() > 3) { float t = slipT; slipT += dt; if (t < .35f && slipT >= .35f) did("SLIDE"); } else slipT = 0;
  if (p.swinging() && !p.grounded && !p.stuck) { float t = airT; airT += dt; if (t < .5f && airT >= .5f && p.speed() > 6) did("SWING"); } else airT = 0;
  bool hang = hs[0].climb || hs[1].climb; if (flung && !hang && !p.grounded && !p.stuck && p.speed() > 5) did(bar.flew ? "POLE SWING" : "FLING"); flung = hang; bar.flew = false;
  if (flip && !p.grounded && !p.stuck) { float a = len(spin) * dt, b = spun; spun += a; if (b < 5.6f && spun >= 5.6f) { did("FLIP"); spun = 0; } } else if (!turnover.on && !p.pk.on) spun = 0;
}
