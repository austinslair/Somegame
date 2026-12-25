// Impact webs: a fat shot of web that knocks a loose thing back against the nearest wall, or down on the floor, and nets it there.
#include "game.h"
#include <cstring>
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
}
void Game::net(Body* b, V3 p, V3 n) {
  Net* o = nullptr; for (auto& q : nets) if (q.on && b && q.body == b) o = &q; if (!o) for (auto& q : nets) if (!q.on) { o = &q; break; } if (!o) for (auto& q : nets) if (!q.body && (!o || q.t < o->t)) o = &q; if (!o) for (auto& q : nets) if (!o || q.t < o->t) o = &q;
  if (o->on && o->body && o->body != b && o->body->alive && o->body->id == o->id) things.unpin(*o->body); weave(*o, b, p, n);
}
// two quick presses of grip with nothing in reach
void Game::impact(int h) {
  HandS& H = hs[h]; if (off) { dry(h); return; } Body* foe = nullptr; Cable* cab = nullptr; float cu = 0; Hit r = castRay(h, &foe, &cab, &cu); Glob* g = nullptr; for (auto& q : globs) if (!q.on || !g || (g->on && q.t > g->t)) g = &q; V3 a = H.fresh ? H.muzzle() : p.pos + H.off, d = H.dir; if (foe) d = norm(foe->pos - a); else if (r) d = norm(r.p - a);
  { V3 E = head(), T = a - E; float L = len(T); if (L > .05f && city.ray(E, T / L, L + .04f)) { hap(h, .3f, 25); return; } } *g = {}; g->on = true; g->aim = foe; g->id = foe ? foe->id : 0; g->p = a; g->v = d * (58 + std::max(0.f, dot(p.vel, d))); g->q = H.rot; H.kick = 1; float pan = h ? .28f : -.28f; hap(h, 1, 90); snd.play("shot", .75f, pan, .78f); snd.play("payout", .3f, pan, 1.5f, .02f); snd.play("sling", .2f, pan, 1.4f); spray(a, d, 14, 9, .45f, .25f, .0016f, 6, p.vel);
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
      Hit w = city.ray(g.p, d, D); if (w && w.t < m) { g.on = false; net(nullptr, w.p, w.n); spray(w.p + w.n * .04f, w.n, 14, 5, .95f, .4f); at("splat", 1, w.p, .85f); } else if (hit) { g.on = false; burst(*hit, g.p + d * m, d); } else { g.p += d * D; g.q = (Q4::axis(norm(cross(d, V3{.3f, .8f, .5f})), dt * 14) * g.q).unit(); spray(g.p, -d, 3, 5, .5f, .22f, .0013f, 5, g.v * .35f); if (g.t > 2.2f || g.p.y < -3) g.on = false; } }
  for (auto& N : nets) if (N.on) { bool gone = N.body ? !N.body->alive || N.body->id != N.id || !N.body->pin.on : time - N.t > 90; if (gone) { N.on = false; netNew = true; } }
  if (!netObj) return; if (netNew) { netNew = false; static std::vector<float> all; all.clear(); for (auto& N : nets) if (N.on) all.insert(all.end(), N.bits.begin(), N.bits.end()); netObj->count = all.size() / 10; netObj->on = !all.empty(); if (netObj->on) w.raw(*netObj, all.data(), all.size() * 4); }
}
void Game::torn(Body& b) { for (auto& N : nets) if (N.on && N.body == &b) { for (auto& s : N.loose) if (s.size() > 1) drop(s, N.n, true, {}); N.on = false; netNew = true; } spray(b.pos + b.pin.n * (b.r * .6f), b.pin.n, 22, 5, .9f, .45f); at("cloth", .7f, b.pos, 1.5f); at("splat", .5f, b.pos, 1.25f); for (int h = 0; h < 2; h++) if (hs[h].hold == &b) hap(h, 1, 110); }
