// You among the cars: what you grab or web stops driving, what stands beside you hums, what passes you roars, and who has to wait honks
#include "game.h"
static const V3 X1{1, 0, 0}, FWD{0, 0, -1};
void Game::streets(float dt) {
  Traffic& T = traffic; const V3 E = head(), look = q * in.q * FWD, r = q * in.q * X1; w.g.uHaze[2] = (float)(proto.metro.now / Traffic::CYCLE - std::floor(proto.metro.now / Traffic::CYCLE)); T.busy = set.day == 2 ? .72f : 1;
  for (auto& l : p.lines) if (l.on && l.bond && l.body && l.body->kind == AUTO) l.body->driven = false; for (auto& c : things.cables) if (c.live) for (Body* b : {c.a.b, c.b.b}) if (b && b->kind == AUTO) b->driven = false;      // webbed: it cannot go on
  T.update(dt, p.pos, look, proto.metro.now, things, lan.on ? lan.count() : 0); T.show(w, E, look, dt); const bool under = E.y < -2; const float shut = inside ? .16f : under ? .06f : rideOn >= 0 ? .3f : 1;
  for (auto& t : T.toots) { const V3 d = t.p - E; const float D = std::max(len(d), .5f), v = t.vol * shut / (1 + D / 15); if (v > .012f) snd.play(t.what, std::min(.75f, v), clamp(dot(d, r) / D, -1, 1) * .55f, t.rate); }
  const float high = clamp(1 - (E.y - 4) / 260, .12f, 1); snd.loop("traffic", set.game * shut * high * std::min(.34f, .05f + T.hum * .055f), inside || under ? 380 : 2600, 1, 0, true);
  float ev = 0, er = 1, ep = 0, tv = 0, tr = 1, tp = 0; if (T.near_ >= 0) { const Auto& c = T.cars[T.near_]; const V3 d = c.b->pos - E; const float D = std::max(len(d), 1.f), sp = len(c.b->vel), to = dot(c.b->vel - p.vel, d) / D, dop = clamp(340 / (340 + to), .85f, 1.18f); ev = .30f / (1 + D * D / 30); er = (.72f + .075f * sp - .32f * std::floor(sp / 5.2f) * (sp > 5.2f ? 1 : 0) + .05f * c.a) * dop * (Traffic::heavy(c.model) ? .72f : 1); ep = clamp(dot(d, r) / D, -1, 1) * .6f; tv = std::min(1.f, sp / 11) * .55f / (1 + D * D / 55); tr = (.80f + .025f * sp) * dop; tp = ep; }
  { float v = 0, rt = 1, pn = 0; if (T.wail >= 0) { const Body& b = *T.cars[T.wail].b; const V3 d = b.pos - E; const float D = std::max(len(d), 1.f); v = .55f / (1 + D / 22) * clamp(1 - D / 320, 0, 1); rt = 340 / (340 + clamp(dot(b.vel - p.vel, d) / D, -60, 60)); pn = clamp(dot(d, r) / D, -1, 1) * .6f; } snd.loop("siren", v * shut * set.game, 1400 + 3000 * shut, rt, pn); }      // it climbs as it comes and drops as it goes
  snd.loop("engine", ev * shut * set.game, 1500 + 1500 * shut, clamp(er, .55f, 1.9f), ep); snd.loop("tyres", tv * shut * set.game * (1 + .6f * wetNow), 5200, tr, tp);
}
