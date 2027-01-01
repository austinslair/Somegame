// Impact webs: a fat shot of web that knocks a loose thing back against the nearest wall, or down on the floor, and nets it there.
#include "game.h"
#include <algorithm>
#include <cstring>
void drawWeb(World& w, Obj* o, std::vector<V3> pts, float width, float loose, float spray, const V3* n, const Hold* box, float spray0 = 0, const V3* n0 = nullptr, const Hold* box0 = nullptr);
static const V3 X1{1, 0, 0}, Y1{0, 1, 0};
// Every net is drawn at once: short round pieces of thread, each with the moment it grows. aP: from, width there. aV: to, width there. aK: when
static const char* NETV = R"(in vec3 position;in vec3 normal;in vec4 aP;in vec4 aV;in vec2 aK;uniform float uTime;uniform mat4 uLight[3];out vec3 vS;out vec3 vP;out vec3 vN;out float vU;
void main(){float g=clamp((uTime-aK.x)*22.,0.,1.),t=position.z;vec3 a=aP.xyz,e=mix(a,aV.xyz,g),d=normalize(aV.xyz-a),x=normalize(cross(d,abs(d.y)<.8?vec3(0.,1.,0.):vec3(1.,0.,0.))),y=cross(d,x);
vec3 c=mix(a,e,t);float w=g<=0.?0.:max(mix(aP.w,aV.w,t),distance(c,cameraPosition)*.00075);vN=x*position.x+y*position.y;vP=c+vN*w+d*(t*2.-1.)*w*.5;vU=aK.y+length(c-a);vS=(uLight[distance(aP.xz,uLight[2][0].xy)>uLight[2][0].z?1:0]*vec4(vP+vN*.05,1.)).xyz*.5+.5;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vP-cameraPosition),1.);})";
static const char* NETF = R"(uniform highp sampler2DShadow uDepth;in vec3 vS;in vec3 vP;in vec3 vN;in float vU;
void main(){vec3 n=normalize(vN),v=normalize(vP-cameraPosition);float sh=texture(uDepth,vS),f=1.-abs(dot(n,v));vec3 c=vec3(.74,.76,.79)*(.93+.07*sin(vU*900.+n.x*3.));c*=hemi(n)*1.15+uSunCol*(max(dot(n,uSun),0.)*.75+.12)*sh+f*f*.05;c=hazed(c,vP);frag=outc(vec4(tone(c),1.));})";
void Game::putNets(World& w, std::vector<uint8_t>& geo) {
  auto keep = [](std::vector<uint8_t>& to, const void* d, size_t n) { while (to.size() % 16) to.push_back(0); int o = to.size(); to.insert(to.end(), (const uint8_t*)d, (const uint8_t*)d + n); return o; };
  const int R = 6; float v[R * 2][6]; uint16_t ix[R * 6]; for (int i = 0; i < R * 2; i++) { float a = i / 2 * 2 * PI / R; float q[6] = {std::cos(a), std::sin(a), (float)(i & 1), std::cos(a), std::sin(a), 0}; memcpy(v[i], q, 24); } for (int i = 0; i < R; i++) { uint16_t a = i * 2, b = (i + 1) % R * 2, q[6] = {a, b, (uint16_t)(b + 1), a, (uint16_t)(b + 1), (uint16_t)(a + 1)}; memcpy(ix + i * 6, q, 12); }
  int vo = keep(geo, v, sizeof v), io = keep(geo, ix, sizeof ix); Geo G{'H', io, R * 6, R * 2}; G.a = {{0, 3, 'f', 24, vo, sizeof v, 0}, {1, 3, 'f', 24, vo + 12, sizeof v, 0}}; w.geos.push_back(G);
  std::string vs = std::string(HEAD) + NETV, fs = std::string(HEAD) + LOOK + "uniform mat3 uRV;uniform vec3 uRC;uniform vec4 uRT;\n" + CLOUDS + HAZE + NETF; Prog p{}; p.vo = keep(w.dat, vs.data(), vs.size()); p.vl = vs.size(); p.fo = keep(w.dat, fs.data(), fs.size()); p.fl = fs.size(); w.progs.push_back(p); w.mats.push_back(Mat{(int)w.progs.size() - 1, 2, 0, 1, 1, 0});
  Obj o{}; o.tag = "net"; o.mat = w.mats.size() - 1; o.geo = w.geos.size() - 1; o.inst = 1; o.ic = -1; o.whole = true; o.lay = 2; w.objs.push_back(o);
}
// What a spot is on that moves: a car, 1000 + a cabin, 2000 for the rim, or -1
int Game::carrier(V3 q) {
  const Metro& m = proto.metro; for (size_t i = 0; i < m.cars.size(); i++) { const auto& c = m.cars[i]; if (std::fabs(c.p.x - q.x) > 24 || std::fabs(c.p.z - q.z) > 24) continue; const V3 k = c.in(q); if (k.x > -.05f && k.x < Metro::CAR + .05f && std::fabs(k.z) < 1.515f && k.y > 8.1f && k.y < 11.75f) return i; }
  const Wheel& g = proto.wheel; if (!g.on || len(q - g.o) > 30) return -1; if (int c = g.cabin(q, g.a, .10f); c >= 0) return 1000 + c; return g.rim(q, .10f) ? 2000 : -1;
}
Game::Frame Game::frameOf(int who) {
  if (who >= 2000) return {proto.wheel.o, Q4::axis({0, 0, 1}, proto.wheel.a)}; if (who >= 1000) return {proto.wheel.spot(who - 1000, proto.wheel.a), {}}; const auto& c = proto.metro.cars[who]; return {c.p, Q4::axis(Y1, -c.a)};
}
// on which leaf of the sliding doors a spot of a car is: -1 or 1, or 0 for neither; leaves: how wide one is
static int leaf(V3 k) { if (k.z < 1.30f || k.y > 10.86f || k.y < 8.88f) return 0; for (float x : {3.0f, 8.5f, 14.0f}) if (std::fabs(k.x - x) < .66f) return k.x < x ? -1 : 1; return 0; }
static float some() { return rand() / (float)RAND_MAX; }
// Threads from the middle of the thing, tight over its edges and down to the wall all round it, with more threads across them. No body: a splash of web on a bare wall
void Game::weave(Net& N, Body* b, V3 p, V3 n) {
  if (b) n = b->pin.n; N.body = b; N.id = b ? b->id : 0; N.n = n; N.bits.clear(); N.t = time; N.on = true; for (auto& s : N.loose) s.clear(); V3 u = std::fabs(n.y) > .9f ? X1 : norm(cross(Y1, n)), v = cross(n, u); float top = 0; Body B; if (b) { B = *b; B.pos = b->pin.p; B.q = b->pin.q; B.basis(); top = reachOf(B, n) + reachOf(B, -n); p = B.pos - n * reachOf(B, -n); }
  auto high = [&](V3 g) { if (!b) return 0.f; float h = top + .03f; for (int k = 0; k < 24 && h > 0; k++) { float d = surface(B, g + n * h).d; if (d < .003f) return h; h -= std::max(d, .004f); } return std::max(h, 0.f); };
  auto bit = [&](V3 a, V3 c, float w0, float w1, float when) { if (len(c - a) < 1e-4f) return; float q[10] = {a.x, a.y, a.z, w0, c.x, c.y, c.z, w1, when, some() * 9}; N.bits.insert(N.bits.end(), q, q + 10); };
  const int S = 17; std::vector<V3> P[S]; float L[S] = {}, turn0 = some() * 6.28f; const float lift = .008f, pace = 9;
  auto on = [&](int s, float d) { auto& Q = P[s]; for (size_t k = 1; k < Q.size(); k++) { float l = len(Q[k] - Q[k - 1]); if (d <= l || k + 1 == Q.size()) return mix(Q[k - 1], Q[k], std::min(1.f, d / std::max(l, 1e-5f))); d -= l; } return Q.back(); };
  V3 mid = p + n * (high(p) + lift + .004f);
  for (int s = 0; s < S; s++) { float a = turn0 + (s + (some() - .5f) * .5f) * 2 * PI / S; V3 d = u * std::cos(a) + v * std::sin(a); float in1 = b ? reachOf(B, d) : 0, R = in1 + (b ? .13f + .2f * some() : .2f + .26f * some()); if (Hit h = city.ray(p + n * .05f, d, R + .02f)) R = std::max(.03f, h.t - .01f);     // another wall in the way: it ends there
    auto held1 = [&](float r) { Hit h = city.ray(p + d * r + n * .12f, -n, .3f); return h && std::fabs(h.t - .12f) < .05f; }; for (int k = 0; k < 8 && !held1(R); k++) R *= .85f; if (!held1(R)) continue;
    // over the thing like a rope pulled tight: only the corners it really leans on
    std::vector<std::pair<float, float>> H; const int M = 22; for (int k = 0; k <= M; k++) { float r = R * k / M, h = k == M ? .004f : high(p + d * r) + lift; if (!k) h = len(mid - p); while (H.size() > 1) { auto &q1 = H[H.size() - 1], &q0 = H[H.size() - 2]; if ((q1.second - q0.second) * (r - q0.first) <= (h - q0.second) * (q1.first - q0.first)) H.pop_back(); else break; } H.push_back({r, h}); }
    for (auto& q : H) P[s].push_back(p + d * q.first + n * q.second); auto& Q = P[s]; float at0 = 0; for (size_t k = 1; k < Q.size(); k++) L[s] += len(Q[k] - Q[k - 1]); for (size_t k = 1; k < Q.size(); k++) { float l = len(Q[k] - Q[k - 1]); auto wide = [&](float x) { return .0062f + .0085f * std::exp(-x * 9); }; bit(Q[k - 1], Q[k], wide(at0), wide(at0 + l), time + at0 / pace); at0 += l; }
    for (int k = 0; k < 3; k++) { float a1 = a + (k - 1) * .75f + (some() - .5f) * .4f; V3 e = Q.back() + (u * std::cos(a1) + v * std::sin(a1)) * (.035f + .06f * some()); if (Hit h = city.ray(e + n * .1f, -n, .16f)) bit(Q.back(), h.p + n * .003f, .0066f, .0024f, time + at0 / pace); } }     // little toes that hold it to the wall
  float ring[5] = {.09f, .22f, .42f, .63f, .85f}; for (int k = 0; k < 5; k++) for (int s = 0; s < S; s++) { int t = (s + 1) % S; if (P[s].size() < 2 || P[t].size() < 2 || (k && some() < .1f)) continue; float f = ring[k], j = k ? .09f : .02f; V3 a = on(s, L[s] * (f + (some() - .5f) * j)), c = on(t, L[t] * (f + (some() - .5f) * j)), was = a; const int M = 4; for (int q = 1; q <= M; q++) { float x = q / (float)M; V3 z = mix(a, c, x); if (q < M) { float h = dot(z - p, n), sag = .10f * len(c - a) * 4 * x * (1 - x); V3 g = z - n * h, in1 = p - g; float l = len(in1); if (l > sag * 2) g += in1 * (sag / l); z = g + n * std::max(h * .97f, high(g) + lift * .7f); } bit(was, z, k ? .0042f : .0080f, k ? .0042f : .0080f, time + (L[s] * f + .02f * q) / pace); was = z; } }
  for (int k = 0; k < 16; k++) { float a = some() * 6.28f, r = .02f + .05f * some(); V3 d = u * std::cos(a) + v * std::sin(a); V3 g = p + d * r, g2 = p - d * r; bit(g + n * (high(g) + lift + .004f), g2 + n * (high(g2) + lift + .007f), .010f, .006f, time); }      // where the shot hit it is thick
  for (int k = 0; k < 2; k++) { auto& Q = P[(k * 8 + 2) % S]; if (Q.size() > 1) N.loose[k] = Q; } netNew = true;
  if ((N.ride = carrier(p)) >= 0) { const Frame F = frameOf(N.ride); const float open = N.ride < 1000 ? proto.metro.cars[N.ride].open * .66f : 0; N.open = -1; N.n = F.q.inv() * N.n; if (b) N.pp = F.in(b->pin.p), N.pq = (F.q.inv() * b->pin.q).unit(); for (auto& s : N.loose) for (auto& q : s) q = F.in(q);
    for (size_t k = 0; k + 9 < N.bits.size(); k += 10) for (int e : {0, 4}) { float* o = &N.bits[k + e]; V3 q = F.in({o[0], o[1], o[2]}); if (open) { if (leaf(q - X1 * open) == 1) q.x -= open; else if (leaf(q + X1 * open) == -1) q.x += open; } o[0] = q.x; o[1] = q.y; o[2] = q.z; } }
}
void Game::net(Body* b, V3 p, V3 n) {
  Net* o = nullptr; for (auto& q : nets) if (q.on && b && q.body == b) o = &q; if (!o) for (auto& q : nets) if (!q.on) { o = &q; break; } if (!o) for (auto& q : nets) if (!q.body && (!o || q.t < o->t)) o = &q; if (!o) for (auto& q : nets) if (!o || q.t < o->t) o = &q;
  if (o->on && o->body && o->body != b && o->body->alive && o->body->id == o->id) things.unpin(*o->body); weave(*o, b, p, n);
}
// two quick presses of grip with nothing in reach
void Game::impact(int h) {
  HandS& H = hs[h]; if (noGun(h)) { if (!guns[h].off) dry(h); return; } Body* foe = nullptr; Cable* cab = nullptr; float cu = 0; Hit r = castRay(h, &foe, &cab, &cu); Glob* g = nullptr; for (auto& q : globs) if (!q.on || !g || (g->on && q.t > g->t)) g = &q; V3 a = H.fresh ? H.muzzle() : p.pos + H.off, d = H.dir; if (foe) d = norm(foe->pos - a); else if (r) d = norm(r.p - a);
  { V3 E = head(), T = a - E; float L = len(T); if (L > .05f && city.ray(E, T / L, L + .04f)) { hap(h, .3f, 25); return; } } *g = {}; g->on = true; g->aim = foe; g->id = foe ? foe->id : 0; g->p = a; g->k = p.tune[h].kick; g->v = d * (58 * g->k + std::max(0.f, dot(p.vel, d))) + (rideOn >= 0 ? rideV : V3{}); g->q = H.rot; H.kick = 1; float pan = h ? .28f : -.28f; hap(h, 1, 90); snd.play("shot", .75f, pan, .78f); snd.play("payout", .3f, pan, 1.5f, .02f); snd.play("sling", .2f, pan, 1.4f); spray(a, d, 14, 9, .45f, .25f, .0016f, 6, p.vel); spend(h, 2);
}
void Game::burst(Body& b, V3 at, V3 d) {
  if (b.net) claim(b);
  at = b.pos + norm(at - b.pos) * b.r; spray(at, -d, 16, 6, .85f, .4f); this->at("splat", .9f, at, .8f); if (b.pin.on) { b.pin.tear = 0; net(&b, {}, {}); return; }
  // back against a wall if there is one behind it, else down on the floor
  bool air = !b.touch && !b.sleep; V3 f{d.x, 0, d.z}; float flat = len(f); b.gumT = 0; b.sleep = false; b.rest = 0; b.w += V3{some() - .5f, some() - .5f, some() - .5f} * 5; b.gum = 1;
  if (d.y < -.8f || flat < .2f) { b.vel = air ? d * 16 : V3{}; b.gum = 3; return; } if (air) { b.vel = d * 17; b.gum = 3; return; }
  f = f / flat; Hit w = city.ray(b.pos + V3{0, .1f, 0}, f, 22); if (w && std::fabs(w.n.y) < .5f) { float D = std::max(0.f, w.t - reachOf(b, f)), s = clamp(21 - b.mass * .22f, 13, 20) * (D > 10 ? 1.25f : 1), T = std::max(.10f, D / s), up = clamp(.3f + D * .1f, .3f, 1.0f); if (Hit c = city.ray(b.pos + V3{0, up + .3f, 0}, f, w.t + 1); !c || std::fabs(c.t - w.t) > .3f) up = .05f; b.vel = f * std::max(4.f, D / T) + V3{0, std::min(9.f, up / T + 7 * T), 0}; b.gum = 2; } else b.vel = f * clamp(9 - b.mass * .15f, 4.5f, 8.5f) + V3{0, 2.6f, 0};
}
void Game::impacts(float dt) {
  for (auto& g : globs) if (g.on) { g.t += dt; if (g.aim && (!g.aim->alive || g.aim->id != g.id || g.aim->held)) g.aim = nullptr; float s = len(g.v); if (g.aim) g.v = norm(g.aim->pos - g.p) * s; else if (g.t > .35f) g.v.y -= 14 * dt; V3 d = g.v / std::max(s, .01f); float D = s * dt; Body* hit = nullptr; float m = D;
      for (Body* bp : things.near) { Body& b = *bp; if (!b.alive || b.held || (b.kind == WEB && bp != g.aim)) continue; V3 x = b.pos - g.p; float t = clamp(dot(x, d), 0, D); if (len(x - d * t) > b.r * 1.8f + .1f) continue; for (float k = 0; k <= m; k += .05f) if (surface(b, g.p + d * k).d < .05f) { m = k; hit = bp; break; } if (bp == g.aim && !hit && len(x) < D) { m = len(x); hit = bp; } }
      Hit w = city.ray(g.p, d, D); if (w && w.t < m) { g.on = false; net(nullptr, w.p, w.n); tell(Shot::SPLAT, 0, w.p, w.n, {}); spray(w.p + w.n * .04f, w.n, 14, 5, .95f, .4f); at("splat", 1, w.p, .85f); } else if (hit) { g.on = false; burst(*hit, g.p + d * m, d); if (hit->gum != 2) hit->vel *= g.k; } else { g.p += d * D; g.q = (Q4::axis(norm(cross(d, V3{.3f, .8f, .5f})), dt * 14) * g.q).unit(); spray(g.p, -d, 3, 5, .5f, .22f, .0013f, 5, g.v * .35f); if (g.t > 2.2f || g.p.y < -3) g.on = false; } }
  for (auto& N : nets) if (N.on) { bool gone = N.body ? !N.body->alive || N.body->id != N.id || !N.body->pin.on : time - N.t > 90; if (gone) { N.on = false; netNew = true; continue; }
    if (N.ride < 0) continue; const Frame F = frameOf(N.ride); const float open = N.ride < 1000 ? proto.metro.cars[N.ride].open : 0; if (len(F.o - N.was) > 1e-5f || std::fabs(F.q.w - N.turn.w) + std::fabs(F.q.y - N.turn.y) + std::fabs(F.q.z - N.turn.z) > 1e-6f || open != N.open) netNew = true, N.was = F.o, N.turn = F.q, N.open = open;
    if (Body* b = N.body) { auto& P = b->pin; P.p = F.out(N.pp); P.q = (F.q * N.pq).unit(); P.n = F.q * N.n; if (P.t >= .07f && !b->held) b->pos = P.p, b->q = P.q, b->basis(); } }
  if (!netObj) return; if (netNew) { netNew = false; auto& all = netAll; all.clear(); for (auto& N : nets) if (N.on) { const size_t o = all.size(); all.insert(all.end(), N.bits.begin(), N.bits.end()); if (N.ride < 0) continue; const Frame F = frameOf(N.ride); const V3 X = F.q * V3{1, 0, 0}, Y = F.q * V3{0, 1, 0}, Z = F.q * V3{0, 0, 1};      // where it lies on what carries it; what is on a door slides with it, and what went across is torn
      for (size_t k = o; k + 9 < all.size(); k += 10) { float* a = &all[k]; V3 q[2] = {{a[0], a[1], a[2]}, {a[4], a[5], a[6]}}; if (N.ride < 1000 && N.open > 0) { const int u = leaf(q[0]), v = leaf(q[1]); if (u != v && N.open > .02f) a[3] = a[7] = 0; q[0].x += u * N.open * .66f; q[1].x += v * N.open * .66f; } for (int e = 0; e < 2; e++) { const V3 g = F.o + X * q[e].x + Y * q[e].y + Z * q[e].z; a[e * 4] = g.x; a[e * 4 + 1] = g.y; a[e * 4 + 2] = g.z; } } } netObj->count = all.size() / 10; netObj->on = !all.empty(); if (netObj->on) w.raw(*netObj, all.data(), all.size() * 4); }
}
void Game::torn(Body& b) { for (auto& N : nets) if (N.on && N.body == &b) { if (N.ride >= 0) { const Frame F = frameOf(N.ride); for (auto& s : N.loose) for (auto& q : s) q = F.out(q); N.n = F.q * N.n; N.ride = -1; } for (auto& s : N.loose) if (s.size() > 1) drop(s, N.n, true, {}); N.on = false; netNew = true; } spray(b.pos + b.pin.n * (b.r * .6f), b.pin.n, 22, 5, .9f, .45f); at("cloth", .7f, b.pos, 1.5f); at("splat", .5f, b.pos, 1.25f); for (int h = 0; h < 2; h++) if (hs[h].hold == &b) hap(h, 1, 110); }
// Nothing in reach: the web flies all the same. It leaves the wrist as a jet, is cut off, slows down in the air, curls and drifts down with the wind
constexpr float JET = 230, OUT = .14f, LAST = 2.4f; constexpr int BEADS = 40;
void Game::miss(int h) {
  spend(h, 1);
  HandS& H = hs[h]; Miss* m = &fired[0]; for (int k = 0; k < 4; k++) if (Miss& q = fired[k]; !q.on) { m = &q; break; } else if (q.t > m->t) m = &q; *m = {}; m->on = true; m->h = h; m->ph = some() * 6.28f; m->d = norm(H.dir); m->v = p.vel + (rideOn >= 0 ? rideV : wheelOn >= 0 ? wheelV : V3{}); m->p.assign(BEADS, H.muzzle()); missT[h] = time; tell(Shot::MISS, h, H.muzzle(), m->d, m->v);
  const float pan = h ? .28f : -.28f; H.kick = 1; hap(h, .8f, 45); snd.play("shot", .55f, pan); snd.play("payout", .3f, pan * .7f, 1.5f, .02f); spray(H.muzzle(), m->d, 5, 9, .3f, .2f, .0013f, 6, p.vel);
}
void Game::misses(float dt) {
  const int F = sizeof fired / sizeof *fired; for (int i = 0; i < F; i++) { Miss& m = fired[i]; const size_t at = web.size() - F + i; Obj* R = web.size() > 24 ? web[at] : nullptr; if (!R) return; if (!m.on || (m.t += dt) > LAST) { m.on = false; R->on = false; continue; }
    const bool far = m.who >= 0; if (far && !palOn[m.who]) { m.on = false; R->on = false; continue; } const V3 a = far ? palAt[m.who].hp[m.h] + palAt[m.who].hq[m.h] * V3{0, -.02f, .055f} : hs[m.h].muzzle(), u = norm(cross(m.d, std::fabs(m.d.y) > .9f ? X1 : Y1)), v = cross(m.d, u); const V3 tip = m.p[0]; const float s = m.hit ? 0 : JET * std::exp(-std::max(0.f, m.t - OUT) * 14), k = std::min(1.f, std::max(0.f, m.t - .1f) / .7f); const float* A = w.g.uAir; const V3 base = m.v * std::exp(-m.t * 1.2f) + V3{A[0], 0, A[1]} * (A[2] * 2.2f * k) - Y1 * (2.4f * (1 - std::exp(-m.t * 2.2f)));
    std::vector<V3> P; for (int j = 0; j < BEADS; j++) { const float born = OUT * j / (BEADS - 1), age = m.t - born; if (age <= 0) { m.p[j] = a; continue; } const float d = std::min(dt, age); const float f = .34f * j + m.ph; m.p[j] += (m.d * s + base + (u * (std::sin(f + m.t * 2.1f) + .5f * std::sin(f * 2.7f - m.t * 3)) + v * (std::cos(f * .83f - m.t * 1.7f) + .5f * std::sin(f * 2.1f + m.t * 2.6f))) * (1.5f * k)) * d; const float fl = city.isLand(m.p[j].x, m.p[j].z) ? Hills::at(m.p[j].x, m.p[j].z) + .03f : -2.9f; m.p[j].y = std::max(m.p[j].y, fl); P.push_back(m.p[j]); }
    if (!m.hit && len(m.p[0] - tip) > 1e-3f) { const V3 d = m.p[0] - tip; const float L = len(d); if (Hit h = city.ray(tip, d / L, L)) m.hit = true, m.p[0] = h.p; }
    if (m.t < OUT) P.push_back(a); std::reverse(P.begin(), P.end()); if (P.size() < 2) { R->on = false; continue; } drawWeb(w, R, P, (far ? afar(P) : .0052f) * std::min(1.f, (LAST - m.t) / .9f), .08f + .5f * k, 0, nullptr, nullptr); }
}
// what is fixed to something that moves goes along: the ends of lines tied to it, strands that hang from it
void Game::carried(const std::function<bool(V3&)>& goes) {
  for (auto& c : things.cables) if (c.live) { bool on = false; for (End* e : {&c.a, &c.b}) if (!e->b && !e->cab && !e->l && e->rod < 0) on |= goes(e->p); if (on && len(things.end(c.a) - things.end(c.b)) > c.len * 1.25f + 4) things.cut(c); }
  for (auto& c : cuts) if (c.t < 1.6f && !c.p.empty()) { const V3 was = c.end; if (goes(c.end)) for (size_t k = 0; k < c.p.size(); k++) { const V3 d = c.end - was; c.p[k] += d; c.o[k] += d; } }
}
