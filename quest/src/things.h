// Loose things and tied webs: crates, barrels, bins, cones, balls, tyres, and balls of web. The web game's src/solid.js, bodies.js and strand.js, in C++.
#pragma once
#include "city.h"
#include <deque>
#include <functional>
#include <list>
#include <vector>
enum Kind { CRATE, BARREL, BIN, CONE, BALL, TYRE, WEB, GUN, CART, FLASK, KNOB, LEVER, ROD, AUTO, KINDS };      // AUTO: a car of the traffic (traffic.cpp), its shape is baked. KNOB, LEVER, ROD: of the bench where web fluid is made; they go only where the bench lets them (fluid.cpp). GUN: a web shooter taken off its wrist (guns.cpp)
struct Cable; struct Body;
struct Load { float u = 0; V3 d, v; const void* who = nullptr; };                        // something pushing on a line, and how far the line is out of place there
struct Nock { Cable* c = nullptr; Load* l = nullptr; float t = 0, pull = 0; bool had = false, fly = false, back = false; V3 dir; int k = 0; };
struct Body { int kind = 0, id = 0; float r = .4f, m = 20, b = .2f, mass = 20; V3 pos, vel, w; Q4 q, pq; V3 X{1, 0, 0}, Y{0, 1, 0}, Z{0, 0, 1}, I; bool hasPq = false, sleep = true, alive = true, held = false, seen = false, touch = false, towed = false, pp = false; float rest = 0, nockT = 0, sv = 0, sq = 0, cry = 0; V3 sn; Nock nock; int gum = 0; float gumT = 0; struct { bool on = false; V3 p, n, p0; Q4 q, q0; float t = 0, tear = 0; } pin; float flap = 0; bool nigh = false; int net = 0, quiet = 0; uint16_t cnt = 0; uint32_t last = 0; bool mine = false, far = false, driven = false; int car = 0; bool palmed = false; V3 palm;      /* palm: where your hand is that holds it. It turns about that, whatever it meets */
  float told = 0, floor = -99; V3 shadeAt{0, -99, 0};      // near you, and so moving; further off everything waits. net: who else moves it (pals.cpp), far: it is in their hand, mine: you do, cnt: how often it has changed hands
    // gum: hit by an impact web and sticks to what it lands on (1 anything, soon; 2 a wall; 3 anything, now). pin: netted there
 
  V3 out(V3 v) const { return X * v.x + Y * v.y + Z * v.z; } V3 into(V3 v) const { return {dot(X, v), dot(Y, v), dot(Z, v)}; } void basis() { X = q * V3{1, 0, 0}; Y = q * V3{0, 1, 0}; Z = q * V3{0, 0, 1}; } };
struct End { Body* b = nullptr; bool hasOn = false; V3 on, p, n; Cable* cab = nullptr; int cid = 0; float u = 0; Load* l = nullptr; int rod = -1; float s = 0; };      // rod, s: on a flagpole, that far along. a spot on a wall, on a thing, or on another line (cab, u), which carries it
struct Cable { bool live = false; int id = 0; End a, b; float len = 0, sag = 0, t = 0; std::list<Load> loads; bool hit = false; float hu = 0; V3 hv; bool strung() const { return !a.b && !b.b; } };
struct Dist { float d; V3 n; };
Dist surface(const Body& b, V3 p); float reachOf(const Body& b, V3 d); V3 spotOn(Body& b, V3 from); V3 where(const Body& b, V3 l);
float span(const Cable& c); V3 restAt(const Cable& c, float u); V3 along(const Cable& c, float u); struct Near { V3 p; float u, d; }; Near nearest(const Cable& c, V3 p); float dip(const Cable& c, float u); float pullOf(const Cable& c); Load* put(Cable& c, float u, V3 d, V3 v, const void* who);
float topOf(const std::vector<Body*>& near, V3 p, float up, float down, Body** which);   // how high the top of a loose thing is at a spot, or -1e9
struct Contact { V3 r, n; float d; Body* a; float bounce = 0, j = 0, k = 0; V3 ra, T; City::Pole* q = nullptr; float ph = 0; };      // q: a flagpole, which gives way (ph: how much, there)
struct Who { V3 pos, vel; float speed; bool stuck; V3* move; V3* go; Body* on = nullptr; };                    // you, as far as things are concerned
struct Things {
  City* city = nullptr; std::deque<Body> all; std::vector<Body*> near; Cable cables[12]; int nid = 0; float t = 0;
  std::function<void(Body&, float)> onHit; std::function<void(const char*, Cable&, float, Body&)> onLine; std::function<void(Cable&)> onGone; std::function<void(V3, float)> onCanvas; std::function<void(Body&)> onPin, onTear; std::function<void(V3, float, Body&, int)> onPole; std::function<void(Body&)> onClaim; std::vector<Body*> brush; int mine = -1; float now = 0;      // onPole: a thing hits a pole (0), sticks to it (1), or flies into a flag (2). brush: things at a flag. mine: the pole you are on
  void pin(Body& b, V3 n, V3 at); void unpin(Body& b);
  void shun(Body& b, V3 at, float r); void shape(Body& b); void load(const std::vector<float>& d, City& c); Body* add(int kind, V3 p); Body* ballAt(V3 p, float reach); Body* target(V3 o, V3 d, float range, float cone); float tug(Body& b, V3 end, V3 vel, float len, float dt, float gain, const V3* on);
  V3 end(const End& e) const { return e.b ? e.hasOn ? where(*e.b, e.on) : e.b->pos : e.p; } Cable* tie(End a, End b); void cut(Cable& c); void poke(Body& b, V3 at, V3 j); void update(float dt, const Who& p);
private:
  void rods(Body& b, const std::vector<int>& at, std::vector<Contact>& C); void sail(Body& b, const std::vector<int>& at, float dt); void nudge(Body& b, const std::vector<int>& at, float dt); std::vector<int> close(const Body& b, float dt); void seize(End& e, V3 to);
  void touching(Body& b, std::vector<Contact>& C); void round(Body& b, std::vector<Contact>& C); void against(Body& b, Body& a, std::vector<Contact>& C); float settle(Body& b, std::vector<Contact>& C, float mu, float bounce); void clear(Body& b); void pivot(Body& b); void carried(Body& b, float dt); void lines(float dt, const Who& p); void slip(Body& b); bool touchLine(Body& b, Cable& c, float dt, bool has);
};
