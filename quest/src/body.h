// Your own body: chest under your head, arms to your real hands, legs that find their own footing, cloth from wrist to knee. The web game's src/hero.js, in C++.
#pragma once
#include "player.h"
#include "world.h"
struct Joint { V3 p; Q4 q; float k = 1; int up = -1; V3 wp; Q4 wq; };
struct Figure {
  enum { ROOT, BODY, HIPS, CHEST, ARM0, ARM1, FORE0, FORE1, LEG0, LEG1, SHIN0, SHIN1, FOOT0, FOOT1, HEAD, N }; Joint j[N]; Obj *skin = nullptr, *mask = nullptr; Obj* wing[3] = {}; const float* unbind = nullptr;
  struct HandAt { bool ok = false; V3 p; Q4 q; }; void fit(float eye, float drop, float reach); float stood = .95f, legK = 1, armK = 1, shY = 0; void start(World& w); void update(World& w, float dt, Player& p, City& c, V3 rootAt, V3 head, Q4 headQ, Q4 rig, float spin, float turn, const HandAt* h, float time, bool inside); void doll(World& w, V3 at, float turn); void mirror(World& w, V3 at, float turn, const HandAt* h); V3 cuffOf(int hand) const { return j[FORE0 + 1 - hand].wp; }   // the model faces +z, so its arm 0 is the right one
private:
  void bones(World& w, Obj& o); void solve(); void pose(float dt, Player& p, float time); void first(float dt, Player& p, V3 head, Q4 headQ, Q4 rig, float spin, float turn, const HandAt* h); void reach(int i, V3 target, Q4 hq, float dt); void legs(float dt, Player& p, City& c); void wings(World& w, float dt, Player& p);
  float cur[4] = {}, wide[2] = {}, turnOut[2] = {}, toe[2] = {.5f, .5f}, twist = 0, style = 0; int lead = 0, kind = 0; bool had[2] = {}; float phase = 0, by = 0, turned = 0, sl = 0, pr = 0, tuck = 0, wg = 0, wt = 0, flap = 0; bool guided = false, begun = false, haveNeck = false; V3 acc, pv, neck, eyeW, wind; float windK = 0; struct { V3 p; float t = 0, a = 0; } ik[2]; float gait = 0, S_c = 0; int S_m = 0; V3 off[2], ov[2], at[2], nn[2]{{0, 1, 0}, {0, 1, 0}}, lpv, lacc; bool fresh = true; struct { bool on = false; V3 p, a, b, f; float t = 1; } pin[2]; std::vector<float> wv;
};
