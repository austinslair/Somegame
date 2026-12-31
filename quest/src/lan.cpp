#include "lan.h"
#include <arpa/inet.h>
#include <cerrno>
#include <cstdio>
#include <fcntl.h>
#include <ifaddrs.h>
#include <net/if.h>
#include <netinet/in.h>
#include <algorithm>
#include <sys/socket.h>
#include <unistd.h>
const char* const Lan::NAME[NAMES] = {"FALCON", "COMET", "ECHO", "NOVA", "RIVET", "DRIFT", "ONYX", "PIXEL", "ROGUE", "SPARK", "TALON", "VIPER", "WISP", "ZEPHYR", "BOLT", "GHOST"};
namespace {
constexpr uint32_t MAGIC = 0x4c4e4731; enum { HELLO = 1, REPLY, BYE, POSE, THINGS, SHOTS };
// Everything goes over the air as whole numbers, so nothing that arrives can be infinite or no number at all; whatever is too short or out of range is thrown away
struct Out { uint8_t b[1400]; int n = 0; void u8(int v) { if (n < 1400) b[n++] = (uint8_t)clamp(v, 0, 255); } void u16(int v) { u8(v & 255); u8(v >> 8 & 255); } void u32(uint32_t v) { u16(v & 65535); u16(v >> 16); } void i16(float v) { u16((int)std::lround(clamp(v, -32767, 32767)) & 65535); } void s8(float v) { u8((int)std::lround(clamp(v, -1, 1) * 127) + 128); }
  void at(V3 p) { for (int i = 0; i < 3; i++) u32((uint32_t)(int32_t)std::lround(clamp(p[i], -20000, 20000) * 1000)); } void near(V3 p, float s) { for (int i = 0; i < 3; i++) i16(p[i] / s); } void dir(V3 p) { for (int i = 0; i < 3; i++) s8(p[i]); } void turn(Q4 q) { for (float v : {q.x, q.y, q.z, q.w}) i16(v * 32767); } };
struct In8 { const uint8_t* b; int n, i = 0; bool ok = true; int u8() { if (i >= n) { ok = false; return 0; } return b[i++]; } int u16() { int a = u8(); return a | u8() << 8; } uint32_t u32() { uint32_t a = u16(); return a | (uint32_t)u16() << 16; } float i16() { return (int16_t)u16(); } float s8() { return (u8() - 128) / 127.f; }
  V3 at() { V3 p; for (int k = 0; k < 3; k++) p[k] = clamp((int32_t)u32() / 1000.f, -20000, 20000); return p; } V3 near(float s) { V3 p; for (int k = 0; k < 3; k++) p[k] = i16() * s; return p; } V3 dir() { V3 p; for (int k = 0; k < 3; k++) p[k] = s8(); return p; } Q4 turn() { float x = i16(), y = i16(), z = i16(), w = i16(), l = x * x + y * y + z * z + w * w; return l < 1e6f ? Q4{} : Q4{x, y, z, w}.unit(); } };
void put(int fd, uint32_t ip, uint16_t port, const uint8_t* b, int n) { sockaddr_in a{}; a.sin_family = AF_INET; a.sin_addr.s_addr = htonl(ip); a.sin_port = htons(port); (void)!sendto(fd, b, n, MSG_DONTWAIT | MSG_NOSIGNAL, (sockaddr*)&a, sizeof a); }
void head(Out& o, int kind, uint32_t id) { o.u32(MAGIC); o.u8(Lan::VERSION); o.u8(kind); o.u32(id); }
constexpr float FAR = .006f, FINE = .0005f; constexpr float BEND = 10000;
}
void Lan::start() {
  if (on) return; if (!id) { if (FILE* f = fopen("/dev/urandom", "rb")) { (void)!fread(&id, 4, 1, f); fclose(f); } id |= 1; } fd = socket(AF_INET, SOCK_DGRAM | SOCK_CLOEXEC, 0); if (fd < 0) return; int y = 1, big = 1 << 18; setsockopt(fd, SOL_SOCKET, SO_BROADCAST, &y, sizeof y); setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &y, sizeof y); setsockopt(fd, SOL_SOCKET, SO_RCVBUF, &big, sizeof big); int soon = 0xb8; setsockopt(fd, IPPROTO_IP, IP_TOS, &soon, sizeof soon); fcntl(fd, F_SETFL, fcntl(fd, F_GETFL, 0) | O_NONBLOCK);
  sockaddr_in a{}; a.sin_family = AF_INET; a.sin_addr.s_addr = INADDR_ANY; a.sin_port = htons(port); if (bind(fd, (sockaddr*)&a, sizeof a) < 0) { close(fd); fd = -1; return; } on = true; helloT = sweepT = homeT = otherT = -99; sweepAt = 255; sweeps = 0; other = full = false;
}
void Lan::stop() {
  if (!on) return; online(false); Out o; head(o, BYE, id); for (int k = 0; k < 3; k++) toAll(o.b, o.n); close(fd); fd = -1; on = false; for (int i = 0; i < MOST; i++) { if (pals[i].on) went.push_back(i); pals[i].on = false; pals[i].snaps.clear(); pals[i].moved.clear(); }
}
void Lan::toAll(const uint8_t* b, int n) { for (auto& p : pals) if (p.on && !p.wrong) put(fd, p.ip, p.port, b, n); }
// which address this headset has on the Wi-Fi
void Lan::home() {
  mine = cast = 0; ifaddrs* l = nullptr; if (getifaddrs(&l)) return; for (ifaddrs* i = l; i; i = i->ifa_next) { if (!i->ifa_addr || i->ifa_addr->sa_family != AF_INET || !(i->ifa_flags & IFF_UP) || (i->ifa_flags & IFF_LOOPBACK)) continue; uint32_t a = ntohl(((sockaddr_in*)i->ifa_addr)->sin_addr.s_addr), m = i->ifa_netmask ? ntohl(((sockaddr_in*)i->ifa_netmask)->sin_addr.s_addr) : 0xffffff00; if (!homely(a) || (mine && strncmp(i->ifa_name, "wlan", 4))) continue; mine = a; cast = a | ~m; } freeifaddrs(l);
}
void Lan::hello(uint32_t ip, uint16_t to, int kind, uint32_t k) {
  Out o; head(o, kind, id); o.u32(world); o.u8(name); o.u32(k); o.u32(pub.ip); o.u16(pub.port); o.u32(key); int at = o.n, n = 0; o.u8(0); bool near = homely(ip);
  for (auto& p : pals) if (p.on && !p.wrong && p.ip != ip) { Door::At a{p.ip, p.port}; if (!near && !away(p)) a = p.pub; if (!a.port) continue; o.u32(a.ip); o.u16(a.port); o.u32(p.key); n++; } o.b[at] = n; put(fd, ip, to, o.b, o.n);      // and who else is here, so that everybody finds everybody
}
// ---- friends in other houses
const char* const Lan::LETTERS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
static uint32_t sum(Door::At a, uint32_t key) { uint32_t h = 2166136261u; for (uint32_t v : {a.ip, (uint32_t)a.port, key}) for (int i = 0; i < 4; i++) h = (h ^ (v >> (i * 8) & 255)) * 16777619u; return (h ^ h >> 15) & 127; }
void Lan::setPub(Door::At a) { if (a == pub && !code.empty()) return; pub = a; unsigned __int128 v = a.ip; v = v << 16 | a.port; v = v << 20 | key; v = v << 7 | sum(a, key); code.assign(CODE, 0); for (int i = CODE - 1; i >= 0; i--) { code[i] = LETTERS[(int)(v & 31)]; v >>= 5; } }
bool Lan::parse(const std::string& c, Door::At& a, uint32_t& k) { if (c.size() != CODE) return false; unsigned __int128 v = 0; for (char x : c) { const char* p = strchr(LETTERS, x); if (!x || !p) return false; v = v << 5 | (unsigned)(p - LETTERS); } uint32_t s = v & 127; k = (uint32_t)(v >> 7) & 0xfffff; a.port = (uint16_t)(v >> 27); a.ip = (uint32_t)(v >> 43); return s == sum(a, k) && a.port && outer(a.ip); }
bool Lan::typo(const std::string& c) const { Door::At a; uint32_t k; return !parse(c, a, k); }
void Lan::online(bool yes) {
  if (yes == (way != SHUT) || (yes && !on)) return; if (!yes) { Door::close(door); door.reset(); way = SHUT; code.clear(); pub = {}; key = 0; dial.clear(); calls = 0; for (auto& a : ask) a = {}; for (int i = 0; i < MOST; i++) if (Pal& p = pals[i]; p.on && away(p)) { Out o; head(o, BYE, id); for (int k = 0; k < 3; k++) put(fd, p.ip, p.port, o.b, o.n); p.on = false; if (!p.wrong) went.push_back(i); p.snaps.clear(); p.moved.clear(); } return; }
  uint32_t r[4] = {id * 2654435761u, id, id ^ 0x5bd1e995, id + 7}; if (FILE* f = fopen("/dev/urandom", "rb")) { (void)!fread(r, 4, 4, f); fclose(f); } key = std::max(1u, r[0] & 0xfffff); memcpy(tx, r + 1, 12); for (auto& t : told) t = {}; failed = false; way = ASKING; doorT = now0; askT = -99; doorAt = mine; door = Door::open(port, 20000 + r[0] / 7 % 40000);
}
void Lan::add(Door::At to, uint32_t k, float secs, bool typed) { if (to == pub) return; for (auto& p : pals) if (p.on && (p.key == k || (p.ip == to.ip && p.port == to.port))) return; for (auto& c : dial) if (c.key == k && c.to.ip == to.ip) { c.to = to; c.until = std::max(c.until, now0 + secs); c.typed |= typed; return; } if (dial.size() < 12) dial.push_back({to, k, now0 + secs, 0, typed}); }
bool Lan::call(const std::string& c) { Door::At a; uint32_t k; if (way == SHUT || !parse(c, a, k) || k == key) return false; failed = false; add(a, k, 180, true); return true; }
bool Lan::answer(const uint8_t* b, int n, Door::At from) {
  for (int s = 0; s < 2; s++) { if (!ask[s].port || !(ask[s] == from)) continue; if (n < 20 || b[0] != 1 || b[1] != 1 || memcmp(b + 8, tx, 12)) return true; int all = std::min(n, 20 + (b[2] << 8 | b[3]));
    for (int i = 20; i + 4 <= all;) { int t = b[i] << 8 | b[i + 1], l = b[i + 2] << 8 | b[i + 3]; const uint8_t* v = b + i + 4; if (i + 4 + l > all) break; if ((t == 0x20 || t == 1) && l >= 8 && v[1] == 1) { Door::At a; a.port = v[2] << 8 | v[3]; a.ip = (uint32_t)v[4] << 24 | v[5] << 16 | v[6] << 8 | v[7]; if (t == 0x20) { a.port ^= 0x2112; a.ip ^= 0x2112A442; } if (outer(a.ip) && a.port) { told[s] = a; if (s == 0 || !told[0].port) setPub(a); bool two = told[0].port && told[1].port; way = two && !(told[0] == told[1]) ? HARD : OPEN; } break; } i += 4 + ((l + 3) & ~3); } return true; }
  return false;
}
void Lan::pump(float now) {
  came.clear(); now0 = now; if (!on) return; uint8_t b[2048]; for (int k = 0; k < 256; k++) { sockaddr_in a{}; socklen_t l = sizeof a; ssize_t n = recvfrom(fd, b, sizeof b, 0, (sockaddr*)&a, &l); if (n < 0) { if (errno == EAGAIN || errno == EWOULDBLOCK) break; continue; } if (n >= 10 && a.sin_family == AF_INET && !answer(b, (int)n, {ntohl(a.sin_addr.s_addr), ntohs(a.sin_port)})) read(b, (int)n, ntohl(a.sin_addr.s_addr), ntohs(a.sin_port), now); }
  int n = 0; for (int i = 0; i < MOST; i++) { Pal& p = pals[i]; if (p.on && now - p.heard > 5) { p.on = false; if (!p.wrong) went.push_back(i); p.snaps.clear(); p.moved.clear(); if (away(p) && way != SHUT && p.key) add({p.ip, p.port}, p.key, 300, false); } n += p.on && !p.wrong; } if (now - otherT > 6) other = false; if (now - homeT > 10) { homeT = now; home(); }
  if (door && mine && (mine != doorAt || (way == NOWAY && now - doorT > 30))) { doorAt = mine; Door::close(door); pub = {}; code.clear(); for (auto& a : ask) a = {}; for (auto& t : told) t = {}; way = ASKING; doorT = now; askT = -99; door = Door::open(port, 20000 + (key + mine) % 40000); }
  if (now - helloT > (n ? 2.f : 1.f)) { helloT = now; for (auto& p : pals) if (p.on && !p.wrong) hello(p.ip, p.port, REPLY, p.key); if (n < MOST) { if (mine && seeds.empty()) { hello(0xffffffff, PORT, HELLO); if (cast != 0xffffffff) hello(cast, PORT, HELLO); } for (auto& s : seeds) hello(s.first, s.second, HELLO); } }
  // many routers do not pass a call to everybody on: then knock at each address of this Wi-Fi in turn, a few at a time and seldom
  if (mine && seeds.empty() && n < MOST && now - sweepT > (sweeps < 4 ? 6 : 30)) { sweepT = now; sweepAt = 0; sweeps++; } for (int k = 0; k < 4 && sweepAt < 254; k++) { uint32_t ip = (mine & 0xffffff00) | ++sweepAt; if (ip != mine) hello(ip, PORT, HELLO); }
  if (way == SHUT) return; if (door) { std::lock_guard<std::mutex> g(door->m); if (door->done && way == ASKING && !pub.port) { if (door->out.port) { setPub(door->out); way = OPEN; } else if (!ask[0].port && !ask[1].port) { ask[0] = door->ask[0]; ask[1] = door->ask[1]; doorT = now; if (!ask[0].port && !ask[1].port) way = NOWAY; } } }
  if (now - askT > (way == ASKING ? .7f : 20)) { askT = now; uint8_t q[20] = {0, 1, 0, 0, 0x21, 0x12, 0xA4, 0x42}; memcpy(q + 8, tx, 12); for (auto& a : ask) if (a.port) put(fd, a.ip, a.port, q, 20); } if (way == ASKING && ask[0].port + ask[1].port && now - doorT > 8) way = NOWAY;      // asked again now and then, so that the router keeps the way open
  calls = 0; for (size_t i = 0; i < dial.size();) { Call& c = dial[i]; bool in = false; for (auto& p : pals) in |= p.on && p.key == c.key; if (in || now > c.until) { if (!in && c.typed) failed = true; dial.erase(dial.begin() + i); continue; } calls += c.typed; if (now > c.next && n < MOST) { c.next = now + .4f; hello(c.to.ip, c.to.port, HELLO, c.key); } i++; }
}
void Lan::send(const Snap& s) {
  if (!on || !count()) return; Out o; head(o, POSE, id); o.u32((uint32_t)(s.t * 1000)); o.at(s.root); o.near(s.v, .01f); for (int i = 0; i < Snap::J; i++) { o.near(s.p[i] - s.root, FINE); o.turn(s.q[i]); o.u8((int)(s.k[i] * 100 + .5f)); } for (float v : s.tw) o.i16(v * 5000);
  for (int h = 0; h < 2; h++) { o.near(s.hp[h] - s.root, FINE); o.turn(s.hq[h]); for (int k = 0; k < 5; k++) { o.i16(s.cur[h][k] * BEND); o.i16(s.knuckle[h][k] * BEND); } o.turn(s.thumb[h]); }
  { const auto& q = s.tel; o.u8((q.by + 1) | q.two << 2 | q.wide << 3 | q.turned << 4); if (q.by >= 0) { o.u8(q.app | q.last << 4); o.u8((q.lie + 1) | q.follow << 2 | q.goal << 3); o.u8((int)(q.loud * 255)); o.u8((int)(q.vol * 255)); if (q.app == 2) { o.i16(q.mid.x * 10); o.i16(q.mid.z * 10); o.u16((int)(q.span * 10)); if (q.goal) { o.i16(q.spot.x * 10); o.i16(q.spot.z * 10); } } } }
  for (auto& w : s.web) { o.u8(w.on + 2 * w.stuck); if (w.on) { o.dir(w.n); for (V3 p : w.pt) o.near(p - s.root, FAR); } } o.u8(s.cabs); for (int i = 0; i < s.cabs; i++) { for (V3 p : s.cab[i]) o.near(p - s.root, FAR); for (V3 n : s.cabN[i]) o.dir(n); } o.u8(s.blobs); for (int i = 0; i < s.blobs; i++) { auto& q = s.blob[i]; o.u8(q.id & 255); o.u8((int)(q.r * 200) & 127 | q.shot << 7); o.near(q.p - s.root, FAR); } o.u32((uint32_t)std::llround(std::max(0., s.line) * 1000)); o.u8(s.rods); for (int i = 0; i < s.rods; i++) { o.u16(s.rod[i]); o.near(s.rodQ[i], FINE); } toAll(o.b, o.n);
}
void Lan::send(const std::vector<Moved>& m, float t) {
  if (!on || !count()) return; for (size_t a = 0; a < m.size(); a += 32) { Out o; head(o, THINGS, id); o.u32((uint32_t)(t * 1000)); int n = std::min<size_t>(32, m.size() - a); o.u8(n); for (int i = 0; i < n; i++) { const Moved& q = m[a + i]; o.u16(q.id); o.u16(q.cnt); o.u8(q.asleep + 2 * q.pinned + 4 * (q.hand + 1) + 16 * q.left); o.at(q.p); o.turn(q.q); o.near(q.v, .01f); o.dir(q.n); } toAll(o.b, o.n); }
}
// a shot is told several times over, because a packet may get lost and it happens only once
void Lan::send(const std::deque<Shot>& s, float t) {
  if (!on || !count() || s.empty()) return; Out o; head(o, SHOTS, id); o.u32((uint32_t)(t * 1000)); const int n = std::min<size_t>(12, s.size()); o.u8(n); for (int i = 0; i < n; i++) { const Shot& q = s[s.size() - n + i]; o.u16(q.id); o.u8(q.kind * 2 + q.h); o.u32((uint32_t)(q.t * 1000)); o.at(q.p); o.near(q.d, 1 / 32767.f); o.near(q.v, .01f); } toAll(o.b, o.n);
}
void Lan::read(const uint8_t* b, int n, uint32_t ip, uint16_t from, float now) {
  In8 r{b, n}; if (r.u32() != MAGIC) return; int ver = r.u8(), kind = r.u8(); uint32_t who = r.u32(); if (who == id || !who) return; Pal* p = nullptr; for (auto& q : pals) if (q.on && q.id == who) p = &q; bool near = homely(ip), called = false; for (auto& c : dial) called |= c.to.ip == ip; if (!near && way == SHUT) return;
  if (ver != VERSION) { if (near || called) other = true, otherT = now; return; }
  if (kind == HELLO || kind == REPLY) { uint32_t wd = r.u32(); int nm = r.u8(); uint32_t k = r.u32(); Door::At theirs; theirs.ip = r.u32(); theirs.port = r.u16(); uint32_t tk = r.u32(); int m = std::min(r.u8(), MOST); if (!r.ok) return; if (!near && k != key && !called) return; if (p && !away(*p) && !near) return;      // from outside only who has your code, or whom you called; and at home the short way stays
    if (wd != world) { other = true; otherT = now; if (kind == HELLO) hello(ip, from, REPLY, tk); return; } bool fresh = !p; if (!p) { for (auto& q : pals) if (!q.on) { p = &q; break; } if (!p) { full = true; return; } *p = {}; p->on = true; p->id = who; came.push_back(p - pals); } p->ip = ip; p->port = from; p->heard = now; p->name = nm % NAMES; p->pub = theirs; p->key = tk; if (fresh || kind == HELLO) hello(ip, from, REPLY, tk);
    for (int i = 0; i < m; i++) { uint32_t a = r.u32(); int q = r.u16(); uint32_t qk = r.u32(); if (!r.ok) break; if (outer(a) && q && way != SHUT && qk && qk != key) { add({a, (uint16_t)q}, qk, 8, false); continue; } if (!near || !homely(a) || !q || (a == mine && q == port)) continue; bool known = false; for (auto& z : pals) known |= z.on && z.ip == a && z.port == q; if (!known && fresh) hello(a, q, HELLO); } return; }
  if (!p || p->ip != ip || p->port != from) return; p->heard = now; if (kind == BYE) { p->on = false; went.push_back(p - pals); p->snaps.clear(); p->moved.clear(); return; }
  float t = r.u32() / 1000.f, off = now - t; if (now - p->winT > .5f) { p->winT = now; p->lo[1] = p->lo[0]; p->hi[1] = p->hi[0]; p->lo[0] = 1e9f; p->hi[0] = -1e9f; } p->lo[0] = std::min(p->lo[0], off); p->hi[0] = std::max(p->hi[0], off); p->off = std::min(p->lo[0], p->lo[1]); p->shake = std::max(p->hi[0], p->hi[1]) - p->off;      // how far their clock is behind yours; the quickest packet tells it best, and after somebody's game stood still it is found again
  if (kind == POSE) { Snap s; s.t = t; s.root = r.at(); s.v = r.near(.01f); for (int i = 0; i < Snap::J; i++) { s.p[i] = s.root + r.near(FINE); s.q[i] = r.turn(); s.k[i] = clamp(r.u8() / 100.f, .3f, 2.5f); } for (float& v : s.tw) v = r.i16() / 5000;
    for (int h = 0; h < 2; h++) { s.hp[h] = s.root + r.near(FINE); s.hq[h] = r.turn(); for (int k = 0; k < 5; k++) { s.cur[h][k] = clamp(r.i16() / BEND, -2, 2); s.knuckle[h][k] = clamp(r.i16() / BEND, -2, 2); } s.thumb[h] = r.turn(); }
    { auto& q = s.tel; int f = r.u8(); q.by = std::min(f & 3, 2) - 1; q.two = f >> 2 & 1; q.wide = f >> 3 & 1; q.turned = f >> 4 & 1; if (q.by >= 0) { f = r.u8(); q.app = std::min(f & 15, 8); q.last = clamp(f >> 4, 1, 8); f = r.u8(); q.lie = std::min(f & 3, 2) - 1; q.follow = f >> 2 & 1; q.goal = f >> 3 & 1; q.loud = r.u8() / 255.f; q.vol = r.u8() / 255.f; if (q.app == 2) { q.mid.x = r.i16() / 10; q.mid.z = r.i16() / 10; q.span = clamp(r.u16() / 10.f, 100, 5000); if (q.goal) { q.spot.x = r.i16() / 10; q.spot.z = r.i16() / 10; } } } }
    for (auto& w : s.web) { int f = r.u8(); w.on = f & 1; w.stuck = f & 2; if (w.on) { w.n = r.dir(); for (V3& q : w.pt) q = s.root + r.near(FAR); } } s.cabs = r.u8(); if (s.cabs > Snap::CABS) return; for (int i = 0; i < s.cabs; i++) { for (V3& q : s.cab[i]) q = s.root + r.near(FAR); for (V3& q : s.cabN[i]) q = r.dir(); } s.blobs = r.u8(); if (s.blobs > Snap::BLOBS) return; for (int i = 0; i < s.blobs; i++) { auto& q = s.blob[i]; q.id = r.u8(); const int k = r.u8(); q.r = (k & 127) / 200.f; q.shot = k >> 7; q.p = s.root + r.near(FAR); } s.line = r.u32() / 1000.; s.rods = r.u8(); if (s.rods > 2) return; for (int i = 0; i < s.rods; i++) { s.rod[i] = r.u16(); s.rodQ[i] = r.near(FINE); if (float l = len(s.rodQ[i]); l > 2) s.rodQ[i] *= 2 / l; } if (!r.ok) return;
    auto& Q = p->snaps; if (!Q.empty() && s.t < Q.back().t - 2) Q.clear(); if (!Q.empty() && s.t <= Q.back().t) return; Q.push_back(s); if (Q.size() > 24) Q.pop_front(); }
  if (kind == THINGS) { int m = r.u8(); if (m > 32) return; std::vector<Moved> v(m); for (auto& q : v) { q.id = r.u16(); q.cnt = r.u16(); int f = r.u8(); q.asleep = f & 1; q.pinned = f & 2; q.hand = std::min(f >> 2 & 3, 2) - 1; q.left = f >> 4 & 1; q.p = r.at(); q.q = r.turn(); q.v = r.near(.01f); q.n = r.dir(); } if (!r.ok) return; p->moved.insert(std::upper_bound(p->moved.begin(), p->moved.end(), t, [](float a, const auto& x) { return a < x.first; }), std::make_pair(t, std::move(v))); if (p->moved.size() > 90) p->moved.pop_front(); }
  if (kind == SHOTS) { const int m = r.u8(); if (m > 12) return; for (int i = 0; i < m; i++) { Shot q; q.id = r.u16(); const int k = r.u8(); q.h = k & 1; q.kind = k >> 1; q.t = r.u32() / 1000.f; q.p = r.at(); q.d = r.near(1 / 32767.f); q.v = r.near(.01f); const float l = len(q.d); if (!r.ok || k > 3 || l < .5f || q.t > t + .1f || q.t < t - 2) return; q.d = q.d / l; if (std::find(p->had.begin(), p->had.end(), q.id) != p->had.end()) continue; p->had.push_back(q.id); if (p->had.size() > 64) p->had.pop_front(); p->shots.push_back(q); if (p->shots.size() > 24) p->shots.pop_front(); } }
}
