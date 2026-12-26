// One frame of Longline on a headset: hands and head in, movement, and where the eyes end up.
#pragma once
#include <array>
#include "proto.h"
#include "player.h"
#include "sound.h"
#include "loose.h"
#include "things.h"
#include "body.h"
#include "lan.h"
struct XHand { bool ok = false; V3 p; Q4 q; float trig = 0, grip = 0, x = 0, y = 0; bool a = false, b = false, click = false, thumb = false; };
struct XIn { V3 p{0, 1.65f, 0}; Q4 q; XHand h[2]; float fps = 0, gpu = 0, cpu = 0, hz = 72; int gpuN = 0; bool menu = false; };
struct Buzz { int side; float amp, sec; };
struct Grip { bool pole = false; int rod = -1; float s = 0; enum K { none, flat, ledge, bar } k = none; V3 p, n, dir; float top = 0, rad = 0, side = 0; bool hang = false, over = false, set = false; };
void duoIn(int h, bool wide, V3& at, Q4& r);   // the phone in both hands, seen from one of them
void seat(Grip& k, V3 fwd, V3 arm, float side, V3& pos, Q4& rot);   // how a hand lies on a grip; arm: the way your arm reaches it
struct Wrap { float y = 0, z = 0, k[5] = {}; Q4 th; }; const Wrap& wrapOf(float r);      // a hand closed round something r thick
struct Hold3 { V3 p, dir, n; };                                // where a glove closes on a line, and which way it runs
struct Cord { std::vector<V3> u, v, p; float load = 0; Cord(int n = 24) : u(n), v(n), p(n) {} void start(V3 d, float size); std::vector<V3>& step(V3 a, V3 b, float dt, float len, float load, const V3* vel, const V3* hand, float floor, bool soft); };
struct Hold { bool ok = false, thin = false, round = false; V3 lo, hi, c; int a = 0; float h[2] = {}, turns = 0, dir = 0; };
struct HandS { bool glass = false, iron = false; Perch zp; float zk = 0; V3 zm; float palmT = 0, pressT = 0, zw = 0, cell = 0, point = 0, gone = 9; bool brake = false, down = false, clean = false, slack = true; float tapT = -9, duoK = 0, duoT = 0; V3 th; float sx = 0, sy = 0; bool thOn = false, thHold = false; V3 thSent; Q4 thQ; float thK = 0; V3 grab0; Body* grabB = nullptr; V3 wc, drift, p, raw, w, off, dir, ease, at; Q4 worn, rot, rq; bool fresh = false, climb = false, own = false, used = false, cocked = false, touched = false, pressed = false, wasGrip = false, wasCast = false, wasA = false, wasB = false, wasClick = false, last = false; int haul = -1, mode = -1; float want = 0, kick = 0, pose = 0, bite = 0, over = 0, buzz = 0, mt = 0, cur[5] = {.2f, .2f, .2f, .2f, .2f}, fold[4] = {}, fit[5] = {}, fitT = 0, ready = 0, preD = 0; bool pre = false; V3 preN; float wide = 0; int preT = 0; Grip k; struct { bool on = false; V3 o, p, tp; Q4 c, r, tr; } pin; V3 tp, tn; V3 mk, mn; float mkK = 0; float side = 0, out = 0, turnK = 0; Body *hold = nullptr, *heldB = nullptr, *lastB = nullptr, *met = nullptr, *thru = nullptr; float rubT = 0, scuff = 0; int fix = 0, kn = 0; V3 from, hp, toss; bool hasHp = false, mute = false; float hs = 0, gT = 0, push = 0; Q4 hq, hq0, gr, wrapQ, wrist; float wrapK = 0, hrad = 0; V3 muzzle() const { Q4 k = slerp({}, wrist, .30f); return at + rot * (k * V3{0, -.0250f, -.013f} + V3{0, .001f, .062f}); } struct { V3 p; Q4 q; Body* b = nullptr; } lag; };
struct Item; struct Ink;
struct Game {
  World w; City city; Player p{city}; Proto proto; Sound snd; XIn in; std::vector<Buzz> buzz; float time = 0;
  bool load(); bool warm(), heavy = false; float loaded() const;              // warm: compile one shader; true when there are none left
  void step(float dt); M4 eyeView(V3 lp, Q4 lq) const { return M4::view(rigP + q * lp, q * lq); } V3 eyeAt(V3 lp) const { return rigP + q * lp; } V3 rigP; Q4 q; V3 head() const { return rigP + q * in.p; }
  void goTo(int place); int place = 0; bool showText = true; std::string msg;   // msg: said instead of the numbers, while loading
  int resW = 0, resH = 0;
  void open(); float coverT = 9;         // the game is loaded: open the blue wall you were looking at, then measure
  void calibrate(); int calib = 0; float guess = 0, own[3] = {};   // your own measures: eye height, shoulders below that, hand to hand
  void look(V3 at, V3 to);               // tests only: stand the camera somewhere
private:
  std::vector<Obj*> still0; HandS hs[2]; float turn = 0, snap = 0; int zipView = 0; bool off = false, pair = false; Obj *phone = nullptr, *pouch = nullptr; int phoneBy = -1; float phoneT = 1, phoneLit = 0; V3 phoneP; Q4 phoneQ; bool phoneNear[2] = {}; V3 phoneSpot() const; bool phoneAt(int h) const; void phoneHeld(int h, V3& at, Q4& r) const; void drawPhone(float dt); void pokePhone(float dt); V3 tipOf(int h) const; bool busy(int h) const { return phoneBy == h || phone2 == h || hs[h].point > .3f; }
  // what is open on the phone (0: nothing, 1: YouTube), and what passes between it and the page (the headset fills in page, tests can too)
 public:
  struct Tap { int kind; /* down, move, up, lost, back; 5 6: left and right thumb over a key, 7 8: pressing it, 12 13: letting go, 9: thumbs away; 10: how loud; 11: where the phone is, left to right and how near */ float x, y; }; std::vector<Tap> taps; int app = 0, page = 0, lie = 0; float appT = 0, pageT = 0, iconT = 0, tapH = 1; int tapOn = 0; bool tapBar = false, tapMove = false; V3 tapA, tapP; int holder() const { return phoneBy; } bool keys = false, playing = false;      // the keyboard is open; a video with sound is running
  struct Song { std::string name, by; float at = 0, len = 0; int state = 0; /* 0 nothing, 1 playing, 2 paused */ } song; float songK = 0, songT = 9, songX = 0; std::string songWas;      // what the phone plays, for the display
  float loud = .6f; bool wide = false; int second() const { return phone2; } bool typing() const { return phone2 >= 0 && !wide && app == 1 && keys; }
 private:
  int phone2 = -1, wideTo = 1, volStep = 0, volSent = -1; V3 duoP; Q4 duoQ, duoF; float volT = 0, panX = 9, panD = 9; bool volOn = false; void duo(float dt); void leavePhone(int h); void phoneSticks(float dt); bool onPhone(int h) const { return phoneBy >= 0 && (phoneBy == h || phone2 == h); }
  void shooters(); void dry(int h); void level(); void zipGo(float dt); bool flip = false, wound0 = false, hasHead = false; Q4 wallQ, free; V3 spin, pivot, slide, eyeW, lastHead, went; float strain = 0, strain0 = 0, curl = 0; int stood = 0; float sx = 0, sy = 0, pace = 0; int foot = 0; float walk = 0;
  void controls(float dt, In& i); void after(float dt); void pose(int h, float dt); Hit castRay(int h, Body** foe = nullptr, Cable** cab = nullptr, float* cu = nullptr); void take(int h); bool give(int i); void hap(int s, float a, float ms) { if (set.shake > .02f) buzz.push_back({s, a * set.shake, ms / 1000}); } V3 seen(int h) const { return hs[h].fresh ? hs[h].at : p.pos + hs[h].off; } Q4 gloveQ(int h) const; V3 armTo(int h, V3 at) const; bool onWeb(int h) const; Grip gripAt(V3 g, V3 eye, float R);
  void measure(float dt); void fitBody(); std::string msg2; float calT = 0, calWait = 0, calV = 0, calY[2] = {}, askT = 0; V3 calP[3], calS; int calN = 0;
  Figure still; V3 guideP, guideF; void guide(float dt); bool guideGo = false;
  Figure me; void dress(float dt); void kick(float dt); V3 legP[2][4]; float legT[2] = {}; bool legOk = false;
  // hands on things (play.cpp)
  Loose loose; void under(Body& b, std::vector<M4>& to);
  Obj *looseM[8] = {}, *threads = nullptr; std::vector<float> bits; int bitN = 0; float shownT = 0, bitT = 0, bitEnd = 0, hitT = 0, fuseT = 0; bool bitNew = false, together = false, spent = false; struct Two { bool on = false, fit = false; Q4 q, F, g[2], hr[2]; V3 o, x, hp[2]; float span = 0; } two; struct Wound { Body* b = nullptr; float t = 0, s = 0; int n = 0; } wound; std::vector<V3> strungP[12]; int strungId[12]; float strungT[12] = {}; Cord strungC[12];
  void weather(float dt); float rustle = 0, flapT = 0; void at(const char* k, float vol, V3 p, float rate); void spray(V3 p, V3 d, int n, float speed, float wide, float life = .4f, float width = .0016f, float drag = 5, V3 base = {}); void props(); void drop(const std::vector<V3>& P, V3 n, bool wall, V3 ev); bool lineBy(int h, Cable*& c, float& u); bool reaching(int h); bool handOn(int h, const Body& b, V3 a, Q4 g, V3& at, Q4& r, float& rad) const; Body* bodyBy(int h, float near, V3 at, const Body* skip); bool takeThing(int h); void dropFix(int h); bool keepFix(int h); Hold3 fixGrip(int h, bool& hang); void carry(int h, float dt); void both(float dt); void openHand(int h); void wind(float dt); End endOf(const Line& l) const; void cutLoose(int i); bool tie(End a, End b); void fuse(float dt); bool stickEnd(int h, int i); void tieAhead(int h); void hook(Body& b, int h); void hookLine(Cable& c, float u, int h); void hang(float dt); void showThings(); struct Weight { Cable* c = nullptr; Load* l = nullptr; float u = 0; } weight[2]; bool bumpOk = false; float bumpT = 0; V3 rig0; Q4 q0; void tethers(float dt, In& i); void hardware(float dt);
  // impact webs (impact.cpp)
  struct Glob { bool on = false; V3 p, v; Q4 q; float t = 0; Body* aim = nullptr; int id = 0; } globs[6]; struct Net { bool on = false; Body* body = nullptr; int id = 0; V3 n; float t = 0; std::vector<float> bits; std::vector<V3> loose[2]; } nets[16]; Obj* netObj = nullptr; bool netNew = false;
  static void putNets(World& w, std::vector<uint8_t>& geo); void weave(Net& N, Body* b, V3 p, V3 n); void net(Body* b, V3 p, V3 n); void impact(int h); void burst(Body& b, V3 at, V3 d); void impacts(float dt); void torn(Body& b);
  void knock(int h, V3 T, float* u); bool meet(int h, V3& goal, const Q4& rot, float s, float dt); void rub(int h, bool on, float dt); House::Stuff by(V3 c, float r); void palm(int h, V3 at, float v); bool sounds(V3 at, float vol, float pan = 0, float hard = 0, bool whole = false); V3 lastWall; float wallAgo = 9; void strung(float dt);
public: Things things; Lan lan; Snap palAt[Lan::MOST]; bool palOn[Lan::MOST] = {}; void join(int i);      // the others (pals.cpp)
private: struct Follow { V3 p, v; Q4 q; float t = 0; int hand = -1, who = 0; }; std::vector<Follow> follow; std::vector<Body*> byId; int shared = 0; Figure palBody[Lan::MOST]; Obj* palO[Lan::MOST][4] = {}; bool palShot[Lan::MOST][2] = {}; int palRod[Lan::MOST] = {}; bool misty1 = false; float mistT = 9; bool online = false, typing1 = false; int areaAt = -1, areaTo = -1; std::string typed, note; float noteT = 9, areaT = 0, beatT = 0, netT = -9; Obj* palWeb(int i, int k) { size_t n = 20 + i * 5 + k; return n < web.size() ? web[n] : nullptr; } void pals(float dt); void heed(int who, const Moved& m); void claim(Body& b); void yield(Body& b); void glovePose(Obj& o, int h, const float* curl, const float* root, float over);
bool metroClock = false; int rideOn = -1; V3 rideV, rideAt; private: float hitBy = 0, jointS = 0, shakeT = 0; void metro(float dt); void events(); void webs(float dt); void hearing(float dt);
  std::vector<Obj*> glove, web, aim;
  Cord cord[2]; float lineAge[2] = {}; std::vector<V3> lastPts[2]; V3 lastN[2]; struct Cut { std::vector<V3> p, o; float t = 9, seg = 0; bool wall = true; V3 n, end, ev; }; Cut cuts[4]; int cutI = 0; Hold hold[2], strungH[12][2]; bool held[2] = {}; std::vector<V3> tailP[2], tailO[2]; float vyWas = 0, T0[2] = {}, tautT = 0, inT = 0; bool inside = false; int frame = 0; GLuint txProg[2] = {}, txTex = 0, txVao = 0, txBuf = 0; float fpsShow = 72; float vig = 0;
  struct { bool on = false, flew = false; V3 P, ax, f, pull, D, was, want; int rod = -1; float s = 0, th = 0, th0 = 0, w = 0, r = .5f, keep = 1, along = 0, t = 0; } bar; bool poleGrip(int h, Grip& k); void barStart(int h); void barStep(float dt, In& i); bool barFly(); void flex(float dt, In& i); int rodWas = -1, gripRod[2] = {-1, -1}; float fellWas = 0;      // hands on a pole (swing.cpp)
  struct { bool on = false; float t = 0, T = 1; V3 ax; Q4 from; } turnover; struct Combo { std::vector<std::string> last; int n = 0, kinds = 0, top = 0; float quiet = 9, show = 0, pop = 0; } combo; float airT = 0, runT = 0, slipT = 0, spun = 0; bool flung = false; void did(const char* what); void comboStep(float dt); void somersault(float x, float y);      // moves strung together (combo.cpp)
  bool wasMenu = false, panels = false; float panelK = 0, calK = 0, frameK = 1, best = 0, speedShow = 0; void hudStep(float dt);      // the inside of the mask (hud.cpp)
  // the settings (settings.cpp)
public: struct Set { int turnWay = 0, turnBy = 1, tint = 0, day = 0; bool music = true, rays = true, rings = true, speed = false, fps = false, hops = true, combos = true, multi = false, mist = true; int hz = 0, name = -1, fov = 2; float shake = 1, light = 1, game = 1, wind = 1; } set;
private: int tab = 0, setId[2] = {-1, -1}, setTick[2] = {}; bool setOn[2] = {}, setNear[2] = {}, sure = false; float setH[2] = {1, 1}; V3 hudP, hudAt, setAt; float setS = 1; V3 setSeen[2] = {{0, 0, 1}, {0, 0, 1}}; Q4 hudQ, hudR; std::vector<Item> items() const; void openSettings(bool on); void press(const Item& i, float x); void pokeSettings(float dt); void drawSettings(Ink& k) const; void applySet(); void saveSet(); void loadSet();
public: void drawHud(int eye);
  // the speed test (trial.cpp): leaves out one thing after the other where you stand, and tells how long the graphics chip takes without it
  struct Trial { int at = -1, seen = 0, n = 0; float t = 0, ms = 0, fps = 0, cpu = 0; bool show = false, canPlain = false, plain = false, bare = false; std::vector<std::array<float, 3>> got; } trial; void tryOut(); void trialStep(float dt); void drawTrial(Ink& k) const;
};
