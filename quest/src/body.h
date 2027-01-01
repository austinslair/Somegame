// Your own body: chest under your head, arms to your real hands, legs that find their own footing, cloth from wrist to knee. The web game's src/hero.js, in C++.
#pragma once
#include "player.h"
#include "world.h"
#include <functional>
struct Snap;
struct Joint { V3 p; Q4 q; float k = 1; int up = -1; V3 wp; Q4 wq; };
struct Figure {
  enum { ROOT, BODY, HIPS, CHEST, ARM0, ARM1, FORE0, FORE1, LEG0, LEG1, SHIN0, SHIN1, FOOT0, FOOT1, HEAD, N }; Joint j[N]; Obj *skin = nullptr, *mask = nullptr; Obj* wing[3] = {}; const float* unbind = nullptr;
  bool hung = false, webbed = false; V3 line{0, -1, 0};      // you hang from a pole by your hands: which way your body points; webbed: from a web
  struct { bool on = false; V3 a, u, s, n; float L = 0, first = 0, step = .3f; } rungs;      // the ladder you are on: its foot, up it, to the right, towards you
  struct HandAt { bool ok = false; V3 p; Q4 q; }; void fit(float eye, float drop, float reach); float stood = .95f, legK = 1, armK = 1, shY = 0; void start(World& w); void update(World& w, float dt, Player& p, City& c, V3 rootAt, V3 head, Q4 headQ, Q4 rig, float spin, float turn, const HandAt* h, float time, bool inside); void moved(const std::function<V3(V3)>& f); void doll(World& w, V3 at, float turn); void mirror(World& w, V3 at, float turn, const HandAt* h); void tell(Snap& s, Q4 look) const; void wear(World& w, Obj* const* o, const Snap& s); V3 cuffOf(int hand) const { return j[FORE0 + 1 - hand].wp; }   // the model faces +z, so its arm 0 is the right one
private:
  void bones(World& w, Obj& o); void solve(); void pose(float dt, Player& p, float time); void first(float dt, Player& p, V3 head, Q4 headQ, Q4 rig, float spin, float turn, const HandAt* h); void reach(int i, V3 target, Q4 hq, float dt); void legs(float dt, Player& p, City& c); void wings(World& w, float dt, Player& p);
  float cur[4] = {}, phase = 0, by = 0, turned = 0, sl = 0, pr = 0, tuck = 0, wg = 0, wt = 0, flap = 0; bool guided = false, begun = false, haveNeck = false; V3 acc, pv, neck, eyeW, wind, lay{0, -1, 0}; float windK = 0; struct { V3 p; float t = 0, a = 0; } ik[2]; float gait = 0, S_c = 0, flo[2] = {}, beamT = 1; bool onBeam = false; int S_m = 0; V3 off[2], ov[2], at[2], nn[2]{{0, 1, 0}, {0, 1, 0}}, lpv, lacc; bool fresh = true; struct { bool on = false; V3 p, a, b, f; float t = 1; } pin[2]; std::vector<float> wv; std::vector<V3> seenAt; struct { V3 k, f, vk, vf; } dang[2]; V3 dhip[2]; float hungK = 0, webK = 0, loose = 0, lead = 1, lead0 = 1, brace = 0, fell = 0; V3 legW[2][2]; bool legW0 = false; V3 lineS{0, -1, 0}; void dangle(float dt, V3 v, V3 F, V3 X);
};
