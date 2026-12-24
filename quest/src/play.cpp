// Doing things with your hands: crates, web balls, webs tied from one thing to another. The web game's src/vr.js and the hands-on half of main.js.
#include "game.h"
static const V3 X1{1, 0, 0}, Y1{0, 1, 0}, Z1{0, 0, 1}, FWD{0, 0, -1}; constexpr float PALM = .0215f;
static float ss(float e) { return e * e * (3 - 2 * e); }
void Game::at(const char* k, float vol, V3 p, float rate) { V3 d = p - head(), r = q * in.q * X1; float D = std::max(len(d), .01f); snd.play(k, vol * std::min(1.f, 3 / (D + .5f)), dot(d, r) / D * .5f, rate); }
void Game::spray(V3 p, V3 d, int n, float speed, float wide, float life, float width, float drag, V3 base) {
  if (!threads) return; auto R = [] { return rand() / (float)RAND_MAX * 2 - 1; }; int N = threads->n; if ((int)bits.size() != N * 10) { bits.assign(N * 10, 0); for (int i = 0; i < N; i++) bits[i * 10 + 3] = -99; } for (int i = 0; i < n; i++) { float* o = &bits[bitN++ % N * 10]; V3 x{R(), R(), R()}; x -= d * dot(x, d); float m = speed * (.675f + .325f * R()), f = 1 - wide * .75f; V3 v = (d * f + x * wide) * m + base; float r[10] = {p.x, p.y, p.z, bitT, v.x, v.y, v.z, life * (.85f + .35f * R()), drag, width}; memcpy(o, r, 40); } bitNew = true; bitEnd = std::max(bitEnd, bitT + life * 1.2f);
}
void Game::props() {
  for (auto& o : w.objs) { if (o.tag == "loose") { int k = (int)o.num[0]; if (k < 8) looseM[k] = &o; o.whole = true; o.count = 0; } if (o.tag == "threads") { threads = &o; o.whole = true; o.lay = 2; } }
  things.load(proto.loose, city); p.cables = things.cables; p.solids = &things.near; things.onHit = [this](Body& b, float v) { if (time - hitT < .09f) return; hitT = time; if (b.kind == WEB) { at("splat", std::min(.6f, v * .06f) * .55f, b.pos, 1.3f); if (v > 5) spray(b.pos, Y1, 6, 3, .9f, .35f); } else at(b.kind == BIN || b.kind == BARREL ? "drum" : b.kind == CRATE ? "crate" : "rubber", std::min(1.2f, v * .12f) * .45f, b.pos, 1); };
  things.onCanvas = [this](V3 q, float v) { at("cloth", std::min(.5f, v * .03f), q, 1); }; things.onGone = [this](Cable& c) { for (auto& g : weight) if (g.c == &c) g = {}; p.gone(c); for (int h = 0; h < 2; h++) if (hs[h].fix == 3 && !p.holds[h].on) { hs[h].fix = 0; hs[h].used = true; } int i = &c - things.cables; if (strungP[i].size() > 2) drop(strungP[i], {}, false, {}); strungId[i] = -1; };
  things.onLine = [this](const char* k, Cable& c, float v, Body& b) { float z = 26 / (8 + span(c)); auto is = [&](const char* q) { return !strcmp(k, q); }; if (is("touch")) at("splat", .2f, b.pos, 1); else if (is("draw")) at("taut", .15f + v * .4f, b.pos, .7f + v * .7f); else if (is("loose")) { at("taut", .5f, b.pos, 1.1f + z * .3f); at("swish", .2f, b.pos, 1); } else if (is("off")) { at("taut", std::min(.6f, v * .02f), b.pos, .55f + z * .4f); if (v > 6) spray(b.pos, norm(b.vel), 8, 6, .6f, .35f); } else snd.play("release", .2f); for (int h = 0; h < 2; h++) if (hs[h].hold == &b || (is("loose") && hs[h].lastB == &b)) hap(h, is("draw") ? .25f + v * .7f : .8f, is("loose") ? 120 : 45); };
}
// a line lets go and falls. ev: it flies off on its own first
void Game::drop(const std::vector<V3>& P, V3 n, bool wall, V3 ev) { Cut& c = cuts[cutI = (cutI + 1) % 4]; c.p.clear(); for (int k = 0; k < 24; k++) { float t = k / 23.f * (P.size() - 1); int a = std::min((int)t, (int)P.size() - 2); c.p.push_back(mix(P[a], P[a + 1], t - a)); } c.o = c.p; c.t = 0; c.end = P.back(); c.n = n; c.wall = wall; c.ev = ev; float L = 0; for (size_t k = 1; k < P.size(); k++) L += len(P[k] - P[k - 1]); c.seg = L / 23; }
bool Game::lineBy(int h, Cable*& c, float& u) { V3 S = seen(h); float m = p.grounded ? .18f : .24f; int n = std::min(4, 1 + (int)std::ceil(p.speed() / 72 / .2f)); bool ok = false; for (auto& q : things.cables) if (q.live && q.strung()) for (int k = 0; k < n; k++) { Near N = nearest(q, S - p.vel * (k / 72.f / std::max(1, n - 1))); if (N.d < m && N.u > .01f && N.u < .99f) { m = N.d; c = &q; u = N.u; ok = true; } } return ok; }
bool Game::reaching(int h) { Cable* c; float u; return lineBy(h, c, u) || onWeb(h) || gripAt(seen(h), head(), .115f).k; }
Body* Game::bodyBy(int h, float near, V3 at, const Body* skip) { Body *o = nullptr; float m = near; for (Body* b : things.near) { if (!b->alive || b == skip || b == p.on || (b->held && hs[1 - h].hold != b) || len(b->pos - at) > b->r * 1.8f + .24f) continue; float d = surface(*b, at).d; if (d < m) { m = d; o = b; } } return o; }
bool Game::takeThing(int h) {
  HandS& H = hs[h]; if (Body* b = bodyBy(h, .15f, seen(h), nullptr)) { H.hold = b; b->held = true; b->sleep = false; two.on = false; return true; } Cable* c; float u; if (lineBy(h, c, u)) { if (p.lines[h].on) p.letGo(h); p.hold(h, *c, u, H.off); H.fix = 3; hap(h, .8f, 60); return true; } return false;
}
void Game::dropFix(int h) { HandS& H = hs[h]; p.unhold(h); H.fix = 0; H.used = true; hap(h, .3f, 30); }
bool Game::keepFix(int h) { HandS& H = hs[h]; auto& g = p.holds[h]; if (!g.on) return false; g.o = H.off; return g.pull <= 1.35f; }
Hold3 Game::fixGrip(int h, bool& hang) {
  hang = false; auto& g = p.holds[h]; if (!g.on) return {seen(h), X1, Y1}; V3 a = along(*g.c, std::max(0.f, g.u - .004f)), b = along(*g.c, std::min(1.f, g.u + .004f)), m = along(*g.c, g.u), d = norm(b - a), x = p.pos + g.o - m; V3 n{x.x * .3f, std::max(.2f, x.y), x.z * .3f}; float l = std::hypot(d.x, d.z);
  if ((p.hang.c || p.pos.y + 1.5f <= m.y) && l > .2f) { V3 R = q * in.q * X1 * (h ? .7f : -.7f), F = q * in.q * FWD; n = {-d.z / l, 0, d.x / l}; if (n.x * (R.x - F.x) + n.z * (R.z - F.z) < 0) n = -n; hang = true; } return {m, d, n};
}
// ---- carrying: it settles against your palm and turns with your wrist; let go mid-swing to throw it
void Game::carry(int h, float dt) {
  HandS &H = hs[h], &O = hs[1 - h]; Body& b = *H.hold; V3 a = rigP + q * in.h[h].p; if (O.hold == &b) { if (h) both(dt); return; } Q4 g = gloveQ(h), gi = g.inv();
  if (H.heldB != &b) { H.heldB = &b; H.hs = 0; H.hq = gi * b.q; H.from = b.pos - a; H.hasHp = false; if (b.kind != WEB) { Dist s = surface(b, seen(h)); H.hp = gi * (H.from + s.n * (s.d - .034f)); H.hasHp = true; H.from = gi * H.from; } } H.hs = std::min(1.f, H.hs + dt * 6); float e = ss(H.hs); V3 to;
  if (H.hasHp) { to = g * mix(H.from, H.hp, e); b.q = (g * H.hq).unit(); } else { to = mix(H.from, g * V3{0, -1, 0} * (b.r + .036f) + g * FWD * .045f, e); b.q = slerp(b.q, g * H.hq, std::max(e, .25f)); }
  if (H.hasHp && b.m > 3) { auto& L = H.lag; float k = std::min(1.f, dt * std::min(60.f, 260 / (b.m + 5))); V3 at = a + to - p.pos; if (L.b != &b) L = {at, b.q, &b}; L.p = mix(L.p, at, k); if (len(L.p - at) > .22f) L.p = at + norm(L.p - at) * .22f; L.q = slerp(L.q, b.q, std::min(1.f, k * .8f)); to = L.p + p.pos - a; b.q = L.q; } else H.lag.b = nullptr;
  b.pos = a + to; H.toss = mix(H.toss, H.w, std::min(1.f, dt * 22)); b.vel = H.toss * std::min(1.9f, 1 + 8 / (b.m + 4)) + p.vel;
}
void Game::both(float dt) {
  Body& b = *hs[0].hold; V3 A = rigP + q * in.h[0].p, B = rigP + q * in.h[1].p, x = B - A; float sp = std::max(len(x), 1e-4f); x = x / sp; V3 mid = (A + B) * .5f;
  if (!two.on || !two.fit) { two.on = two.fit = true; two.span = sp; two.x = x; V3 up = std::fabs(x.y) < .9f ? Y1 : Z1; up = norm(up - x * dot(up, x)); two.F = Q4::basis(x, up, cross(x, up)); two.q = (two.F.inv() * b.q).unit(); two.o = two.F.inv() * (b.pos - mid); b.basis();
    for (int h = 0; h < 2; h++) { two.g[h] = (two.F.inv() * gloveQ(h)).unit(); V3 a = seen(h); Dist s = surface(b, a); Grip k; k.k = Grip::flat; k.p = a - s.n * s.d; k.n = s.n; V3 at; Q4 r; seat(k, gloveQ(h) * FWD, armTo(h, a), h ? 1 : -1, at, r); two.hp[h] = b.q.inv() * (at - b.pos); two.hr[h] = (b.q.inv() * r).unit(); hs[h].fitT = 0; } }
  // It follows the line between your hands and rolls by as much as your two wrists do on average, starting from where it was: there is no way to hold it in which it would flip over
  Q4 F = (Q4::between(two.x, x) * two.F).unit(); two.x = x; float a = 0, W = 0; for (int h = 0; h < 2; h++) { Q4 e = (gloveQ(h) * (F * two.g[h]).inv()).unit(); float v = e.x * x.x + e.y * x.y + e.z * x.z, w = v * v + e.w * e.w; if (e.w < 0) { v = -v; e.w = -e.w; } a += 2 * std::atan2(v, e.w) * w; W += w; } if (W > .05f) F = (Q4::axis(x, clamp(a / W, -.35f, .35f)) * F).unit(); two.F = F;
  if (sp > two.span + .35f) { hs[1].hold = hs[1].heldB = nullptr; hs[1].used = true; two.on = false; hs[0].heldB = nullptr; hap(1, .6f, 40); return; } if (b.kind == WEB && len(two.o) > b.r * .5f) two.o *= std::exp(-dt * 5); b.pos = F * two.o + mid; b.q = (F * two.q).unit(); V3 v = (hs[0].w + hs[1].w) * .5f; hs[1].toss = mix(hs[1].toss, v, std::min(1.f, dt * 22)); hs[0].toss = hs[1].toss; b.vel = hs[1].toss * std::min(1.9f, 1.15f + 8 / (b.m + 4)) + p.vel;
}
void Game::openHand(int h) { HandS &H = hs[h], &O = hs[1 - h]; if (!H.hold) return; if (O.hold == H.hold) { O.heldB = nullptr; two.on = false; } else { H.hold->held = false; H.lastB = H.hold; H.push = .3f; } H.hold = H.heldB = nullptr; hap(h, .4f, 30); }
static void sizeBall(Body& b, float r) { b.r = r; b.m = b.mass = clamp(.8f * (r / .095f) * (r / .095f), .35f, 16); float i = 1 / (.45f * b.m * r * r); b.I = {i, i, i}; }
// Hands together, both triggers and both grips held: web spins out of your wrists and winds itself into a ball between your palms
void Game::wind(float dt) {
  HandS *A = &hs[0], *B = &hs[1]; if (!in.h[0].ok || !in.h[1].ok) { together = false; return; } float D = len(in.h[0].p - in.h[1].p); auto idle = [&](int h) { HandS& H = hs[h]; return !H.climb && !H.fix && !H.own && H.haul < 0 && !p.lines[h].on; }; bool fr = idle(0) && idle(1), all = true; together = fr && D < .26f; for (int h = 0; h < 2; h++) { bool t = in.h[h].trig > .5f; if (together && t) hs[h].mute = true; else if (!t) hs[h].mute = false; all = all && t && in.h[h].grip > .5f; }
  float fits = clamp(D / 2 - PALM, .035f, .44f); if (!wound.b) { if (!together || !all || A->hold || B->hold || spent) { if (!all) spent = false; return; } V3 m = rigP + q * ((in.h[0].p + in.h[1].p) * .5f); std::vector<Body*> mine; for (Body* b : things.near) if (b->kind == WEB && b->alive && !b->held) mine.push_back(b); if (mine.size() > 5) { Body* o = mine[0]; for (auto b : mine) if (b->id < o->id) o = b; o->alive = false; } Body* b = things.add(WEB, m); sizeBall(*b, .035f); b->held = true; for (auto& H : hs) { H.hold = b; H.used = false; H.mute = true; } two.on = false; wound = {b, 0, 0, 0}; spent = true; return; }
  Body& b = *wound.b; if (!b.alive || A->hold != &b || B->hold != &b || !all) { if (b.alive && wound.t < .3f) { for (auto& H : hs) if (H.hold == &b) { H.hold = H.heldB = nullptr; H.used = true; } b.held = b.alive = false; snd.play("release", .2f); } else if (b.alive) { hap(0, .9f, 90); hap(1, .9f, 90); snd.play("splat", .28f); } wound.b = nullptr; return; }
  float was = b.r; wound.t += dt; sizeBall(b, b.r + clamp(fits - b.r, -.35f * dt, .2f * dt)); float grow = std::max(0.f, b.r - was) / std::max(dt, .004f); b.q = (Q4::axis(norm(V3{std::sin(wound.t * 5), std::cos(wound.t * 4), .6f}), dt * (2 + grow * 60)) * b.q).unit(); two.fit = false; two.span = D;
  if ((wound.s -= dt) < 0) { wound.s = .09f; bool busy = grow > .02f; for (int h = 0; h < 2; h++) { hap(h, busy ? .5f : .12f, 60); if (!busy) continue; V3 a = hs[h].muzzle(); spray(a, norm(b.pos - a), 4, 6, .35f, .18f, .001f, 7, p.vel); } if (busy && ++wound.n % 3 == 1) snd.play("payout", .22f, 0, 1.9f - std::min(.9f, b.r * 2)); }
}
// ---- tying
End Game::endOf(const Line& l) const { End e; if (l.body) { e.b = l.body; e.on = l.at; e.hasOn = l.hasAt; } else { e.p = l.p; e.n = l.n; } return e; }
void Game::cutLoose(int i) { Line& l = p.lines[i]; l.on = l.kept = l.going = false; l.by = -1; l.body = nullptr; for (int h = 0; h < 2; h++) if (hs[h].haul == i) hs[h].haul = -1; }
bool Game::tie(End a, End b) {
  V3 A = things.end(a), B = things.end(b); if (len(A - B) > 160) return false; { float o = a.b ? a.b->r : 0; V3 q = A + a.n * .12f, T = B - q; float L = std::max(len(T), 1e-4f); T = T / L; q += T * o; Hit h = city.ray(q, T, std::max(.01f, L - o - (b.b ? b.b->r * 1.2f : .15f) - .1f)); if (h) { if (h.t < 1.2f) { snd.play("release", .2f); return false; } b = {}; b.p = B = h.p; b.n = h.n; } } if (a.b && a.b == b.b) return false;
  Cable* c = things.tie(a, b); if (!c->strung()) c->len = std::max(.6f, c->len - std::min(.8f, c->len * .1f)); spray(A, Y1, 8, 4, .9f, .4f); spray(B, Y1, 8, 4, .9f, .4f); at("splat", .5f, B, 1); snd.play("taut", .35f); return true;
}
void Game::fuse(float dt) {
  Line &a = p.lines[0], &b = p.lines[1]; bool air = !(p.grounded || p.stuck || a.body || b.body); { V3 x = in.h[1].p - in.h[0].p; float D = len(x); if (!in.h[0].ok || !in.h[1].ok || in.h[0].grip < .5f || in.h[1].grip < .5f || !a.on || !b.on) bumpOk = false; else if (D > .26f) bumpOk = true; bumpT -= dt; if (bumpOk && D < .3f && dot(hs[0].raw - hs[1].raw, q * x) > .6f * D) bumpT = .25f; }     // in the air it takes a real bump of your fists, so two webs held close together while you swing are left alone
  if (!in.h[0].ok || !in.h[1].ok || !a.on || !b.on || !a.bond || !b.bond || in.h[0].grip < .5f || in.h[1].grip < .5f || (p.sl.on && p.sl.c > .12f) || p.fl.on || a.cab || b.cab || (air && bumpT <= 0) || len(in.h[0].p - in.h[1].p) > .17f) { fuseT = 0; return; } if ((fuseT += dt) < (air ? .03f : .12f)) return; End E0 = endOf(a), E1 = endOf(b); if (E0.b && E0.b == E1.b) return;
  V3 m = rigP + q * ((in.h[0].p + in.h[1].p) * .5f); if (!tie(E0, E1)) { fuseT = -1; return; } cutLoose(0); cutLoose(1); for (int h = 0; h < 2; h++) { HandS& H = hs[h]; H.own = false; H.haul = -1; H.used = H.mute = true; H.want = 0; hap(h, 1, 130); } spray(m, Y1, 18, 4, .9f, .45f); fuseT = -1; bumpOk = false; if (!air) return;
  // tied in mid-air you do not drop: close by you hold the new line itself, else you hang from it by a web in your right hand
  Cable* c = nullptr; for (auto& k : things.cables) if (k.live && (!c || k.id > c->id)) c = &k; if (!c || !c->strung()) return; Near N = nearest(*c, m); if (N.u < .02f || N.u > .98f) return; if (N.d < 1.1f) { for (int h = 0; h < 2; h++) { p.hold(h, *c, clamp(nearest(*c, seen(h)).u, .02f, .98f), hs[h].off); hs[h].fix = 3; } return; }
  if (Hit z = city.ray(m, (N.p - m) / N.d, N.d); z && z.t < N.d - .3f) return; hookLine(*c, N.u, 1); HandS& H = hs[1]; H.own = true; H.used = H.mute = false; H.bite = 1; H.cocked = false;
}
// let go of a web with your hand on something and that is where the end stays
bool Game::stickEnd(int h, int i) {
  Line& l = p.lines[i]; if (!l.on || !l.bond || l.cab || (p.sl.on && p.sl.c > .1f) || p.fl.on || !(p.grounded || p.stuck || l.body)) return false; HandS& H = hs[h]; V3 x = p.pos + H.off; End E = endOf(l), T; Body* t = bodyBy(h, .2f, x, E.b); if (t && t->kind != WEB) T.b = t; else if (H.touched) { T.p = H.tp - H.tn * .03f; T.n = H.tn; } else return false; if (len(things.end(T) - things.end(E)) < 1) return false; cutLoose(i); H.own = false; H.haul = -1; H.used = true; H.want = 0; H.mute = in.h[h].trig > .5f; tie(E, T); hap(h, 1, 110); return true;
}
void Game::tieAhead(int h) { Line& l = p.lines[h]; if (l.cab) return; Body* b = nullptr; Hit r = castRay(h, &b); End E = endOf(l), T; if (b && b != E.b) T.b = b; else if (r) { T.p = r.p; T.n = r.n; } else return; cutLoose(h); hs[h].want = 0; hs[h].own = false; hs[h].mute = true; tie(E, T); hap(h, 1, 90); }
void Game::hook(Body& b, int h) { Hit H; H.ok = true; H.p = b.pos; p.cast(h, H, hs[h].off); Line& l = p.lines[h]; l.wall = false; l.body = &b; l.at = spotOn(b, p.pos + hs[h].off); l.hasAt = true; l.p = l.a = where(b, l.at); b.sleep = false; }
void Game::hookLine(Cable& c, float u, int h) { Hit H; H.ok = true; H.p = along(c, u); p.cast(h, H, hs[h].off); Line& l = p.lines[h]; l.wall = false; l.n = {}; l.cab = &c; l.cu = u; }
// webs that hang from a strung line: it bends under your weight, and springs back when you let go
void Game::hang(float dt) {
  for (int k = 0; k < 2; k++) { Line& l = p.lines[k]; Weight& g = weight[k]; Cable* c = l.on && l.bond ? l.cab : nullptr; if (g.c && (!g.c->live || g.c != c || g.u != l.cu)) { if (g.c->live && g.l) { g.l->who = nullptr; g.l->v = {}; } g = {}; } if (!c) continue;
    if (!g.c) { V3 at = along(*c, l.cu); g = {c, put(*c, l.cu, at - restAt(*c, l.cu), {}, &g), l.cu}; snd.play("taut", .3f); } V3 d = p.pos + hs[l.by >= 0 ? l.by : k].off - l.p, want = norm(d) * std::min(pullOf(*c) * .5f, l.tension * .02f * (1 + span(*c) * .02f)); g.l->d = mix(g.l->d, want, 1 - std::exp(-dt * 9)); l.p = along(*c, l.cu); if (l.pts.empty()) l.a = l.p; }
}
// webs with a thing on the end: what your hand does goes down the line to it, and the thumb winds it in
void Game::tethers(float dt, In& i) {
  for (int k = 0; k < 2; k++) { Line& l = p.lines[k]; Body* b = l.body; if (!l.on || !b) continue; if (!b->alive) { l.on = false; l.body = nullptr; continue; } l.p = l.a = l.hasAt ? where(*b, l.at) : b->pos; l.n = {}; int hw = l.by >= 0 ? l.by : k; Hand& h = i.hands[hw]; if (!h.ok) continue; V3 H = p.pos + h.o, x = l.p - H, to = b->pos - H; float d = std::max(len(x), 1e-3f), D = std::max(len(to), 1e-3f); Hit s = city.ray(H, to / D, std::max(.01f, D - b->r - .2f)); l.hid = s ? l.hid + dt : 0; if (l.hid > .5f) { l.hid = 0; p.letGo(k); l.body = nullptr; continue; } if (!l.bond) continue;
    if (dot(h.v, x) < -4) l.len = std::max(1.1f, l.len - 9 * dt); if (i.haul[k]) l.len = std::max(.9f, l.len - i.haul[k] * 1.6f);
    if (i.wind < 0) l.len = std::min(90.f, std::max(l.len, d - .3f) - 9 * i.wind * dt); else if (i.wind > 0) { V3& v = b->vel; V3 u = x / d; float nr = .42f + b->r, m = std::min(1.f, 45 / b->mass), sp = std::min(15.f, 3 + (d - nr) * 3.2f) * i.wind * (.3f + .7f * m); l.len = std::max(nr, std::min(l.len, d + .15f) - sp * dt); b->sleep = false; float r = -dot(v, u); if (d > nr && r < sp) v -= u * std::min(sp - r, 95 * m * dt); float R = -dot(v, u), kk = std::exp(-dt * (d < nr + 1.5f ? 6 : 1.2f)), tt = d < nr + .4f ? std::min(R, 1.2f) : R; v = u * -tt + (v + u * R) * kk; }
    l.tension = things.tug(*b, H, h.v + V3{p.vel.x * .2f, 0, p.vel.z * .2f}, l.len, dt, 1, l.hasAt ? &l.at : nullptr) * .12f; l.tension = std::min(l.tension, 120.f); }
  Who me{p.pos, p.vel, p.speed(), p.stuck, &p.pos, &p.vel, p.on}; things.update(dt, me);
}
void Game::showThings() {
  float dt = std::max(.004f, std::min(.03f, w.g.uTime - shownT)); shownT = w.g.uTime; static std::vector<M4> T[8]; for (auto& t : T) t.clear(); for (Body* bp : things.near) { Body& b = *bp; if (!b.alive) continue; int k = b.kind == WEB && b.r > .15f ? 7 : b.kind; float s = b.kind == WEB ? b.r / .115f : 1; M4 m = M4::trs(b.pos, b.q, {s, s, s});
    if (b.kind == WEB) { float h = std::min(dt, .03f), v = len(b.vel); b.sv += (-900 * b.sq - 14 * b.sv) * h; b.sq = clamp(b.sq + b.sv * h, -.34f, .2f); V3 n = b.sn; float g = b.sq; if (!b.held && v > 6 && std::fabs(g) < .02f) { n = b.vel / v; g = std::min(.14f, (v - 6) * .006f); } if (std::fabs(g) > .002f && dot(n, n) > .5f) { float a = 1 + g, c = 1 / std::sqrt(a), e = a - c; for (int j = 0; j < 3; j++) { V3 u{m.m[j * 4], m.m[j * 4 + 1], m.m[j * 4 + 2]}; u = u * c + n * (e * dot(u, n)); m.m[j * 4] = u.x; m.m[j * 4 + 1] = u.y; m.m[j * 4 + 2] = u.z; } } }
    T[k].push_back(m); } for (int k = 0; k < 8; k++) if (looseM[k]) { w.instances(*looseM[k], (float*)T[k].data(), T[k].size()); looseM[k]->on = !T[k].empty(); }
}
void Game::hardware(float dt) {
  bitT += dt; if (threads) { threads->on = bitT < bitEnd; w.mats[threads->mat].set("uNow", {bitT}); if (bitNew) { bitNew = false; w.raw(*threads, bits.data(), bits.size() * 4); } }
}
// a hand close to loose things opens a little, ready for them
void Game::knock(int h, V3 T, float* u) {
  HandS& H = hs[h]; if (!H.hold && !H.fix) for (Body* bp : things.near) { Body& b = *bp; if (b.held || !b.alive || len(b.pos - T) > b.r * 1.8f + .25f) continue; float d = surface(b, T).d; if (d > .055f && d < .215f) for (int f = 0; f < 4; f++) u[f] = std::max(u[f], .3f); }
}
