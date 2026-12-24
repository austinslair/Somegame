// Movement, line for line what the web game does in a headset: running, walls, two webs, winding round things, gliding and flips.
#pragma once
#include "city.h"
#include "things.h"
#include <vector>
struct Hand { bool ok = false; V3 o, v; };                    // measured from your feet, in the world's directions, and how fast it is moving
struct Bend { V3 p, n; int f = 0, o = -1; float s = 1; V3 lo, hi; };
struct Line { bool on = false, bond = false, wall = false, armed = false, kept = false, going = false, hasF = false; std::vector<Bend> pts; V3 a, p, n, f; float top = 0, len = 0, max = 0, min = 6, t = 0, ft = 0, fly = 0, tail = 0, cl = 0, tension = 0, pull = 0, low = 0, stretch = 0, hauled = 0; int by = -1, fw = -1; Body* body = nullptr; Cable* cab = nullptr; float cu = 0; bool hasAt = false; V3 at; float hid = 0; };   // body: the loose thing it is stuck to
struct Press { V3 n, v; float deep; bool rub = false; float age = 1; };      // rub: you are upright, so the hand slides along
struct In { float back = 0, mx = 0, mz = 0, sx = 0, sy = 0, wind = 0, arm = 4.5f; bool jump = false, glide = false, dive = false, flip = false, slide = false, palm = false, runOff = true, climbing = false; V3 climb, look3{0, 0, -1}, up3{0, 1, 0}; Hand hands[2]; float haul[2] = {}, yank[2] = {}; std::vector<Press> press; };
struct Ev { const char* k; float v; int i; };
struct Perch { bool on = false; V3 p, lip, n; Cable* c = nullptr; float u = 0; };      // somewhere to land: where your feet go, where the web sticks, which way is out
struct Player {
  struct { bool on = false, went = false; Perch to; int hand = 0; float t = 0, best = 1e9f, lift = 0, still = 0, boost = 1, jump = 0, top = 0; } zip; Perch perch(V3 o, V3 d, const Perch& was); void zipTo(const Perch& q, int hand); void zipEnd(); bool zipping(float dt, In& i);
  City& city; V3 pos, vel, safe; Line lines[2]; const char* state = "air"; bool grounded = false, onG = false, climbing = false, sliding = false, stuck = false; V3 stick; bool keep = false; V3 keepN; V3 bodyU{0, 1, 0}; float bodyL = 1.78f, rad = .4f, air = 0, wallT = 0, step = 0, fell = 0, stair = 0, safeT = 0, bank = 0, span = 0, sea = -4; V3 wv, wf{0, 1, 0}; float wrT = 0; bool wrOff = false; int turnN = 0; std::vector<Ev> ev; float yaw = 0;
  explicit Player(City& c) : city(c) {} void emit(const char* k, float v = 0, int i = 0) { ev.push_back({k, v, i}); }
  float speed() const { return len(vel); } bool swinging() const { return lines[0].on || lines[1].on; } bool tilted() const { return bodyU.y < .985f; } float reachOf(float c) const { return std::fabs(c) * (bodyL / 2 - .17f) + .17f; } bool running() const { return stuck && wr.on; }
  void place(V3 p); void drop(); void tilt(V3 u, float L); void update(float dt, In& i); void cast(int i, const Hit& h, V3 hand); bool letGo(int i); void nudge(V3 d); void vault(V3 n, float top); Hit aim(V3 o, V3 d, float assist, float max); void upright() { if (keep) { keep = false; turnN++; } }
  void grasp(int q, int by, float t); void ungrasp(int q, const Hand* h); void pass(int q); V3 up() const { return stuck ? stick : V3{0, 1, 0}; }
  struct { bool on = false; float t = 0, s = 0, side = 0; bool autoRun = false; } wr; struct { bool on = false; V3 p, h[2], d; float c = 0, wait = 0; } sl; struct { bool on = false; float t = 0, T = 0, s = 0, c = 0; V3 d; } fl;
  // webs strung between things: walked on, drawn back like a bowstring, hung from and ridden
  Cable* cables = nullptr; std::vector<Body*>* solids = nullptr; Body* on = nullptr;   // on: the loose thing you stand on
  void stand(bool was); struct Grab { bool on = false; Cable* c = nullptr; float u = 0, pull = 0; V3 o, e; Load* l = nullptr; bool brake = false, drawn = false; } holds[2]; struct { bool on = false, hung = false; Cable* c = nullptr; Load* l = nullptr; float k = 0, r = 0; int n = 0; V3 b, off; bool first = true; } draw; struct Hang { Cable* c = nullptr; float v = 0; Load* l = nullptr; } hang; Cable* wire = nullptr; void hold(int id, Cable& c, float u, V3 o); void unhold(int id); void gone(Cable& c);
private:
  struct { Cable* c = nullptr; Load* l = nullptr; float s = 0, n = 1; } ride; struct { Cable* c = nullptr; Load* l = nullptr; float u = 0; V3 o; } shot; struct Pend { bool on = false; Cable* c = nullptr; Load* l = nullptr; float u = 0; V3 o; float k = 0; } pend; void thrum(); void launch(Cable& c, Load* l, float u, V3 o, float k, const In& i); bool drawBack(float dt, In& i); void offWire(); void unhang(); void sway(float dt); void line(); bool onLine(float dt, In& i); void letAll() { unhold(0); unhold(1); }
  struct { bool on = false; V3 n; float top = 0, t = 0; } over; struct { bool on = false; float t = 0; } webbed; struct { bool on = false; float v = 0, d = 0; } sag; V3 trod{1e9f, 0, 0}, handsO[2], handsV[2]; bool handOk[2] = {}; float arm = 4.5f; bool hop = false; float slidT = 0;
  V3 mid() const { return {pos.x, pos.y + (tilted() ? reachOf(bodyU.y) : bodyL / 2), pos.z}; } void limbs(); void whole(V3 a, const V3* at); void collide(bool was); void bend(Line& l, V3 p); void spring(Line& l, int q, float h); void move(float dt); void loop(float dt); void canvas(float h, float y0); void slide(float dt, In& i, bool W); void press(float dt, const Press& q); void reel(Line& l, float k, float dt, V3 d3, float d);
  void stickTo(const Hit& h, bool keepLines); void leave(V3 v, bool keepUp = false); void onWall(float dt, In& i); bool runOn(In& i, float dt, bool autoRun); void steer(float dt, In& i, V3 n); Hit wallNear(In& i, float reach); void vr(float dt, In& i, bool W); void glide(float dt, In& i, bool W); void drawSling(float dt, In& i); void sling(V3 d, float c, bool any = false); void fling(float dt); Hit nearMiss(V3 o, V3 d, float assist, float max);
};
