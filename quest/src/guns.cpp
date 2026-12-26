// The web shooters come off: take hold of the one on your other wrist, pull, and its bracelet springs open. In your hand it is a thing like any other; held to its wrist again it snaps shut
#include "game.h"
#include "shooter.h"
static const V3 Y1{0, 1, 0}, MID{0, 0, .0475f}, RING{0, 0, .048f};      // MID: the middle of it, in the space of its glove; RING: where the bracelet is, seen from there
// where it sits on the wrist. now: with this frame's hands, before they are posed
void Game::gunSeat(int o, V3& at, Q4& r, bool now) const { const HandS& O = hs[o]; const Q4 g = now ? (q * O.rq).unit() : O.worn; const V3 T = now ? rigP + q * in.h[o].p + O.ease : O.at, c{0, .001f, .062f}; r = (g * O.wrist).unit(); at = T + g * c + r * (MID - c); }
bool Game::noGun(int h) const { return off || guns[h].off || (set.fluid && ammo[h] <= 0); }
void Game::unclip(int h) {      // by hand h, from the other
  const int o = 1 - h; Gun& G = guns[o]; HandS& H = hs[h]; V3 at; Q4 r; gunSeat(o, at, r, false); if (!G.b) G.b = things.add(GUN, at); Body& b = *G.b; if (std::find(things.near.begin(), things.near.end(), &b) == things.near.end()) things.near.push_back(&b);
  b.alive = b.held = b.seen = b.nigh = true; b.sleep = b.towed = b.hasPq = false; b.gum = 0; b.pin.on = false; b.nock = {}; b.vel = p.vel; b.w = {}; b.pos = at; b.q = r; b.rest = 0; b.basis(); G.off = true; G.tug = G.away = false; G.lost = 0; H.hold = &b; H.heldB = nullptr; H.used = true; hs[o].want = hs[o].zw = 0;
  if (p.aimed.on && p.aimed.hand == o) { p.aimed.on = false; p.letGo(o); } hap(h, .9f, 60); hap(o, 1, 45); snd.play("unclick", .8f, o ? .3f : -.3f, .8f); snd.play("shut", .45f, o ? .3f : -.3f, 1.25f);
}
void Game::clip(int o, bool near) {
  Gun& G = guns[o]; if (!G.off || !G.b) return; Body& b = *G.b; for (int h = 0; h < 2; h++) { if (hs[h].hold == &b) { hs[h].hold = hs[h].heldB = nullptr; hs[h].used = true; hap(h, .5f, 40); } if (p.lines[h].on && p.lines[h].body == &b) p.letGo(h); } two.on = false; if (b.pin.on) things.unpin(b);
  V3 at; Q4 r; gunSeat(o, at, r, false); G.lp = near ? r.inv() * (b.pos - at) : V3{}; G.lq = near ? (r.inv() * b.q).unit() : Q4{}; G.snap = 1; b.held = b.alive = false; G.off = false; G.tug = false; hap(o, 1, 90); snd.play("arm", .6f, o ? .3f : -.3f); snd.play("click", .5f, o ? .3f : -.3f, .85f);
}
// a hand round the other wrist: it holds the shooter there as long as you squeeze, and has it once it is pulled away
void Game::tugGun(int h, bool Gr, bool grip) {
  const int o = 1 - h; Gun& G = guns[o]; HandS &H = hs[h], &O = hs[o]; auto idle = [&](int k) { const HandS& K = hs[k]; return in.h[k].ok && !busy(k) && !onPhone(k) && !K.climb && !K.hold && !K.fix && !K.own && K.haul < 0 && !p.lines[k].on; }; const bool can = !calib && !panels && !G.off && !wound.b && H.fresh && O.fresh && idle(h) && idle(o) && in.h[h].trig < .5f; const V3 apart = q.inv() * (H.off - O.off);
  if (!G.tug) { if (!can || !Gr || H.used || guns[h].tug) return; V3 at; Q4 r; gunSeat(o, at, r, false); if (len(seen(h) + H.worn * V3{0, -.03f, -.015f} - at - r * RING) > .095f) return; G.tug = true; G.from = apart; G.pull = 0; G.tick = 0; H.used = true; hap(h, .5f, 35); hap(o, .4f, 35); snd.play("tap", .3f, o ? .3f : -.3f); return; }
  H.used = true; if (!can || !grip) { G.tug = false; hap(h, .2f, 20); return; } G.pull = clamp(len(apart - G.from) / .055f, 0, 1); const int t = (int)(G.pull * 4); if (t != G.tick) { G.tick = t; hap(h, .15f + .1f * t, 18); hap(o, .1f + .1f * t, 18); } if (G.pull >= 1) unclip(h);
}
void Game::gunStep(float dt) {      // after the hands are posed: where each of them is drawn, and whether it has found its wrist again
  for (int o = 0; o < 2; o++) { Gun& G = guns[o]; Obj* g = gunO[o]; if (!g || !glove[o]) continue; V3 at; Q4 r; gunSeat(o, at, r, false); const bool hand = in.h[o].ok;
    if (G.off) { Body& b = *G.b; b.basis(); const float d = len(b.pos + b.q * RING - at - r * RING); if (d > .13f) G.away = true; const bool mine = hs[1 - o].hold == &b; if (mine && hand && G.away && d < .07f) clip(o, true); else if (!b.held) { const bool lost = len(b.pos - p.pos) > 60 || (b.pos.y < -1.2f && !b.towed); G.lost = lost ? G.lost + dt : 0; if (G.lost > 1.5f) clip(o, false); } else G.lost = 0; }
    G.snap = std::max(0.f, G.snap - dt * 7); const bool own = G.off || G.tug || G.snap > 0; glove[o]->geo = gunGeo[own ? 2 + o : o]; g->on = G.off || (own && hand); if (!own) { G.open = 0; continue; }
    float want = 0; if (G.off) { Body& b = *G.b; const float d = len(b.pos + b.q * RING - at - r * RING); want = b.held && hand ? clamp((.20f - d) / .07f, 0, 1) : 0; at = b.pos; r = b.q; } else if (G.tug) { const V3 d = hs[1 - o].at - at; at += norm(d) * (.010f * G.pull); want = .15f + .5f * G.pull; } else { const float e = G.snap * G.snap * (3 - 2 * G.snap); at += r * (G.lp * e); r = (r * slerp({}, G.lq, e)).unit(); want = G.snap > .45f ? 1 : 0; }
    G.open += (want - G.open) * std::min(1.f, dt * (want > G.open ? 26 : 34)); if (G.open < .01f) G.open = 0; w.mats[g->mat].set("uSplit", {G.open * .85f}); g->model = M4::trs(at - r * MID, r); g->whole = false; g->c = at; g->r = .14f; }
}
