// Playing together: headsets on one Wi-Fi find each other; friends in other houses are called with a code (door.h finds the way out). They send straight to one another, with no server between them (lan.cpp). What the others look like and hold is in pals.cpp
#pragma once
#include "door.h"
#include "math.h"
#include "meet.h"
#include <cstdint>
#include <cstring>
#include <deque>
#include <string>
#include <vector>
// one moment of somebody: every joint as it stands, gloves, webs, and the poles they bend
struct Snap {
  static constexpr int J = 15, PTS = 10, CABS = 8, BLOBS = 8; float t = 0; V3 root, v; V3 p[J]; Q4 q[J]; float k[J] = {}, tw[2] = {}; V3 hp[2]; Q4 hq[2]; float cur[2][5] = {}, knuckle[2][5] = {}; Q4 thumb[2];      // thumb: which way it stands, round a bar, over a fist or on the phone
  struct Tel { int by = -1, app = 0, last = 1, lie = 0; bool two = false, wide = false, turned = false, follow = true, goal = false; float loud = 0, vol = 0, span = 620; V3 mid, spot; } tel;      // the phone. by: the glove it is in, -1 the pocket; two: both hold it, wide: on its side, turned: with its top to the left; app: what is open, last: what was; vol: how much of the volume bar shows; and what the map on it is looking at. Where it is, the gloves and the leg tell
  struct Web { bool on = false, stuck = false; V3 n, pt[PTS]; } web[2]; int cabs = 0; V3 cab[CABS][3], cabN[CABS][2]; struct Blob { int id = 0; bool shot = false; float r = 0; V3 p; } blob[BLOBS]; int blobs = 0; double line = -1; int rods = 0, rod[2] = {}; V3 rodQ[2];
};
struct Shot { enum { MISS, SPLAT }; int kind = 0, id = 0, h = 0; float t = 0; V3 p, d, v; };      // a web that flew past everything, or that burst on a wall: where, which way, and how fast whoever shot it was
struct Moved { int id = 0; uint16_t cnt = 0; bool asleep = false, pinned = false, left = false; int hand = -1; V3 p, v, n; Q4 q; };      // a loose thing; hand: held in that glove, and p and q are seen from it
struct Pal { bool on = false, wrong = false; uint32_t id = 0, ip = 0; uint16_t port = 0; Door::At pub; uint32_t key = 0; int name = 0; float heard = 0, off = 1e9f, lo[2] = {1e9f, 1e9f}, hi[2] = {-1e9f, -1e9f}, winT = 0, shake = 0, play = -1e9f; std::deque<Snap> snaps; std::deque<std::pair<float, std::vector<Moved>>> moved; std::deque<Shot> shots; std::deque<int> had; };
struct Lan {
  static constexpr uint8_t VERSION = 5;      // both headsets need the same
  static constexpr int MOST = 3, PORT = 47811, NAMES = 16; static const char* const NAME[NAMES];
  Pal pals[MOST]; uint32_t id = 0, world = 0; int name = 0, port = PORT; bool on = false; std::vector<std::pair<uint32_t, uint16_t>> seeds;      // seeds: tests only, where to look
  void start(); void stop(); void pump(float now); void send(const Snap& s); void send(const std::vector<Moved>& m, float t); void send(const std::deque<Shot>& s, float t); int count() const { int n = 0; for (auto& p : pals) n += p.on && !p.wrong; return n; }
  // friends in other houses. A code is an address, a key and a check: 15 letters, none that look alike
  static constexpr int CODE = 15; static const char* const LETTERS; enum Way { SHUT, ASKING, OPEN, HARD, NOWAY }; Way way = SHUT; std::string code; int calls = 0; bool failed = false; void online(bool yes); bool call(const std::string& code); bool typo(const std::string& code) const; bool away(const Pal& p) const { return !homely(p.ip); }
  // or a room: a short code you make up together, 3 to 8 letters and numbers, the same for everybody. meet.h finds who else has typed it
  static constexpr int SHORT = 3, LONG = 8; static const char* const KEYS; std::string room; Meet meet; void setRoom(const std::string& r); bool lost() const { return way != SHUT && way != ASKING && !meet.heard && now0 - roomT > 20; }
  bool wifi() const { return mine != 0; } bool full = false, other = false; std::vector<int> came, went; ~Lan() { stop(); }      // other: somebody is there with another version of the game
private:
  struct Call { Door::At to; uint32_t key; float until, next; bool typed; }; std::vector<Call> dial; std::shared_ptr<Door> door; Door::At pub, ask[2], told[2]; uint32_t key = 0, doorAt = 0, roomKey = 0; float roomT = 0; float now0 = 0, doorT = 0, askT = -99; uint8_t tx[12] = {}; void setPub(Door::At a); bool answer(const uint8_t* b, int n, Door::At from); void add(Door::At to, uint32_t key, float secs, bool typed); static bool parse(const std::string& c, Door::At& a, uint32_t& key);
  int fd = -1; uint32_t mine = 0, cast = 0; float helloT = -9, sweepT = -9, homeT = -99, otherT = -99; int sweepAt = 255, sweeps = 0; void hello(uint32_t ip, uint16_t port, int kind, uint32_t key = 0); void home(); void toAll(const uint8_t* b, int n); void read(const uint8_t* b, int n, uint32_t ip, uint16_t port, float now);
};
