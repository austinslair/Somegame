#include "lan.h"
#include <arpa/inet.h>
#include <cerrno>
#include <cstdio>
#include <fcntl.h>
#include <ifaddrs.h>
#include <net/if.h>
#include <netinet/in.h>
#include <sys/socket.h>
#include <unistd.h>
const char* const Lan::NAME[NAMES] = {"FALCON", "COMET", "ECHO", "NOVA", "RIVET", "DRIFT", "ONYX", "PIXEL", "ROGUE", "SPARK", "TALON", "VIPER", "WISP", "ZEPHYR", "BOLT", "GHOST"};
namespace {
constexpr uint32_t MAGIC = 0x4c4e4731; constexpr uint8_t VERSION = 1; enum { HELLO = 1, REPLY, BYE, POSE, THINGS };
// Everything goes over the air as whole numbers, so nothing that arrives can be infinite or no number at all; whatever is too short or out of range is thrown away
struct Out { uint8_t b[1400]; int n = 0; void u8(int v) { if (n < 1400) b[n++] = (uint8_t)clamp(v, 0, 255); } void u16(int v) { u8(v & 255); u8(v >> 8 & 255); } void u32(uint32_t v) { u16(v & 65535); u16(v >> 16); } void i16(float v) { u16((int)std::lround(clamp(v, -32767, 32767)) & 65535); } void s8(float v) { u8((int)std::lround(clamp(v, -1, 1) * 127) + 128); }
  void at(V3 p) { for (int i = 0; i < 3; i++) u32((uint32_t)(int32_t)std::lround(clamp(p[i], -20000, 20000) * 1000)); } void near(V3 p, float s) { for (int i = 0; i < 3; i++) i16(p[i] / s); } void dir(V3 p) { for (int i = 0; i < 3; i++) s8(p[i]); } void turn(Q4 q) { for (float v : {q.x, q.y, q.z, q.w}) i16(v * 32767); } };
struct In8 { const uint8_t* b; int n, i = 0; bool ok = true; int u8() { if (i >= n) { ok = false; return 0; } return b[i++]; } int u16() { int a = u8(); return a | u8() << 8; } uint32_t u32() { uint32_t a = u16(); return a | (uint32_t)u16() << 16; } float i16() { return (int16_t)u16(); } float s8() { return (u8() - 128) / 127.f; }
  V3 at() { V3 p; for (int k = 0; k < 3; k++) p[k] = clamp((int32_t)u32() / 1000.f, -20000, 20000); return p; } V3 near(float s) { V3 p; for (int k = 0; k < 3; k++) p[k] = i16() * s; return p; } V3 dir() { V3 p; for (int k = 0; k < 3; k++) p[k] = s8(); return p; } Q4 turn() { float x = i16(), y = i16(), z = i16(), w = i16(), l = x * x + y * y + z * z + w * w; return l < 1e6f ? Q4{} : Q4{x, y, z, w}.unit(); } };
bool homely(uint32_t ip) { uint8_t a = ip >> 24, b = ip >> 16; return a == 10 || a == 127 || (a == 192 && b == 168) || (a == 172 && b >= 16 && b < 32) || (a == 169 && b == 254); }      // an address inside a home, never one out on the internet
void put(int fd, uint32_t ip, uint16_t port, const uint8_t* b, int n) { sockaddr_in a{}; a.sin_family = AF_INET; a.sin_addr.s_addr = htonl(ip); a.sin_port = htons(port); (void)!sendto(fd, b, n, MSG_DONTWAIT | MSG_NOSIGNAL, (sockaddr*)&a, sizeof a); }
void head(Out& o, int kind, uint32_t id) { o.u32(MAGIC); o.u8(VERSION); o.u8(kind); o.u32(id); }
constexpr float FAR = .006f, FINE = .0005f;
}
void Lan::start() {
  if (on) return; if (!id) { if (FILE* f = fopen("/dev/urandom", "rb")) { (void)!fread(&id, 4, 1, f); fclose(f); } id |= 1; } fd = socket(AF_INET, SOCK_DGRAM | SOCK_CLOEXEC, 0); if (fd < 0) return; int y = 1, big = 1 << 18; setsockopt(fd, SOL_SOCKET, SO_BROADCAST, &y, sizeof y); setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &y, sizeof y); setsockopt(fd, SOL_SOCKET, SO_RCVBUF, &big, sizeof big); fcntl(fd, F_SETFL, fcntl(fd, F_GETFL, 0) | O_NONBLOCK);
  sockaddr_in a{}; a.sin_family = AF_INET; a.sin_addr.s_addr = INADDR_ANY; a.sin_port = htons(port); if (bind(fd, (sockaddr*)&a, sizeof a) < 0) { close(fd); fd = -1; return; } on = true; helloT = sweepT = homeT = otherT = -99; sweepAt = 255; sweeps = 0; other = full = false;
}
void Lan::stop() {
  if (!on) return; Out o; head(o, BYE, id); for (int k = 0; k < 3; k++) toAll(o.b, o.n); close(fd); fd = -1; on = false; for (int i = 0; i < MOST; i++) { if (pals[i].on) went.push_back(i); pals[i].on = false; pals[i].snaps.clear(); pals[i].moved.clear(); }
}
void Lan::toAll(const uint8_t* b, int n) { for (auto& p : pals) if (p.on && !p.wrong) put(fd, p.ip, p.port, b, n); }
// which address this headset has on the Wi-Fi
void Lan::home() {
  mine = cast = 0; ifaddrs* l = nullptr; if (getifaddrs(&l)) return; for (ifaddrs* i = l; i; i = i->ifa_next) { if (!i->ifa_addr || i->ifa_addr->sa_family != AF_INET || !(i->ifa_flags & IFF_UP) || (i->ifa_flags & IFF_LOOPBACK)) continue; uint32_t a = ntohl(((sockaddr_in*)i->ifa_addr)->sin_addr.s_addr), m = i->ifa_netmask ? ntohl(((sockaddr_in*)i->ifa_netmask)->sin_addr.s_addr) : 0xffffff00; if (!homely(a) || (mine && strncmp(i->ifa_name, "wlan", 4))) continue; mine = a; cast = a | ~m; } freeifaddrs(l);
}
void Lan::hello(uint32_t ip, uint16_t to, int kind) {
  Out o; head(o, kind, id); o.u32(world); o.u8(name); int n = 0; for (auto& p : pals) n += p.on && !p.wrong; o.u8(n); for (auto& p : pals) if (p.on && !p.wrong) { o.u32(p.ip); o.u16(p.port); } put(fd, ip, to, o.b, o.n);
}
void Lan::pump(float now) {
  came.clear(); if (!on) return; uint8_t b[2048]; for (int k = 0; k < 256; k++) { sockaddr_in a{}; socklen_t l = sizeof a; ssize_t n = recvfrom(fd, b, sizeof b, 0, (sockaddr*)&a, &l); if (n < 0) { if (errno == EAGAIN || errno == EWOULDBLOCK) break; continue; } if (n >= 10 && a.sin_family == AF_INET) read(b, (int)n, ntohl(a.sin_addr.s_addr), ntohs(a.sin_port), now); }
  int n = 0; for (int i = 0; i < MOST; i++) { Pal& p = pals[i]; if (p.on && now - p.heard > 5) { p.on = false; if (!p.wrong) went.push_back(i); p.snaps.clear(); p.moved.clear(); } n += p.on && !p.wrong; } if (now - otherT > 6) other = false; if (now - homeT > 10) { homeT = now; home(); }
  if (now - helloT > (n ? 2.f : 1.f)) { helloT = now; for (auto& p : pals) if (p.on && !p.wrong) hello(p.ip, p.port, REPLY); if (n < MOST) { if (mine && seeds.empty()) { hello(0xffffffff, PORT, HELLO); if (cast != 0xffffffff) hello(cast, PORT, HELLO); } for (auto& s : seeds) hello(s.first, s.second, HELLO); } }
  // many routers do not pass a call to everybody on: then knock at each address of this Wi-Fi in turn, a few at a time and seldom
  if (mine && seeds.empty() && n < MOST && now - sweepT > (sweeps < 4 ? 6 : 30)) { sweepT = now; sweepAt = 0; sweeps++; } for (int k = 0; k < 4 && sweepAt < 254; k++) { uint32_t ip = (mine & 0xffffff00) | ++sweepAt; if (ip != mine) hello(ip, PORT, HELLO); }
}
void Lan::send(const Snap& s) {
  if (!on || !count()) return; Out o; head(o, POSE, id); o.u32((uint32_t)(s.t * 1000)); o.at(s.root); o.near(s.v, .01f); for (int i = 0; i < Snap::J; i++) { o.near(s.p[i] - s.root, FINE); o.turn(s.q[i]); o.u8((int)(s.k[i] * 100 + .5f)); } for (float v : s.tw) o.i16(v * 5000);
  for (int h = 0; h < 2; h++) { o.near(s.hp[h] - s.root, FINE); o.turn(s.hq[h]); for (int k = 0; k < 5; k++) { o.s8(s.cur[h][k] / 2); o.s8(s.knuckle[h][k] / 2); } o.u8((int)(s.over[h] * 255)); }
  for (auto& w : s.web) { o.u8(w.on + 2 * w.stuck); if (w.on) { o.dir(w.n); for (V3 p : w.pt) o.near(p - s.root, FAR); } } o.u8(s.cabs); for (int i = 0; i < s.cabs; i++) for (V3 p : s.cab[i]) o.near(p - s.root, FAR); o.u8(s.rods); for (int i = 0; i < s.rods; i++) { o.u16(s.rod[i]); o.near(s.rodQ[i], FINE); } toAll(o.b, o.n);
}
void Lan::send(const std::vector<Moved>& m, float t) {
  if (!on || !count()) return; for (size_t a = 0; a < m.size(); a += 32) { Out o; head(o, THINGS, id); o.u32((uint32_t)(t * 1000)); int n = std::min<size_t>(32, m.size() - a); o.u8(n); for (int i = 0; i < n; i++) { const Moved& q = m[a + i]; o.u16(q.id); o.u16(q.cnt); o.u8(q.asleep + 2 * q.pinned + 4 * (q.hand + 1)); o.at(q.p); o.turn(q.q); o.near(q.v, .01f); o.dir(q.n); } toAll(o.b, o.n); }
}
void Lan::read(const uint8_t* b, int n, uint32_t ip, uint16_t from, float now) {
  In8 r{b, n}; if (r.u32() != MAGIC) return; int ver = r.u8(), kind = r.u8(); uint32_t who = r.u32(); if (who == id || !who || !homely(ip)) return; Pal* p = nullptr; for (auto& q : pals) if (q.on && q.id == who) p = &q;
  if (ver != VERSION) { other = true; otherT = now; return; }
  if (kind == HELLO || kind == REPLY) { uint32_t wd = r.u32(); int nm = r.u8(), m = std::min(r.u8(), MOST); if (!r.ok) return; if (wd != world) { other = true; otherT = now; if (kind == HELLO) hello(ip, from, REPLY); return; } bool fresh = !p; if (!p) { for (auto& q : pals) if (!q.on) { p = &q; break; } if (!p) { full = true; return; } *p = {}; p->on = true; p->id = who; came.push_back(p - pals); } p->ip = ip; p->port = from; p->heard = now; p->name = nm % NAMES; if (fresh || kind == HELLO) hello(ip, from, REPLY);
    for (int i = 0; i < m; i++) { uint32_t a = r.u32(); int q = r.u16(); if (!r.ok) break; if (!homely(a) || !q || (a == mine && q == port)) continue; bool known = false; for (auto& z : pals) known |= z.on && z.ip == a && z.port == q; if (!known && fresh) hello(a, q, HELLO); } return; }
  if (!p || p->ip != ip || p->port != from) return; p->heard = now; if (kind == BYE) { p->on = false; went.push_back(p - pals); p->snaps.clear(); p->moved.clear(); return; }
  float t = r.u32() / 1000.f, off = now - t; if (off < p->off || off > p->off + .4f) p->off = off; else p->off += .0002f + (off - p->off) * .02f;      // how far their clock is behind yours; the quickest packet tells it best, and after somebody's game stood still it is found again
  if (kind == POSE) { Snap s; s.t = t; s.root = r.at(); s.v = r.near(.01f); for (int i = 0; i < Snap::J; i++) { s.p[i] = s.root + r.near(FINE); s.q[i] = r.turn(); s.k[i] = clamp(r.u8() / 100.f, .3f, 2.5f); } for (float& v : s.tw) v = r.i16() / 5000;
    for (int h = 0; h < 2; h++) { s.hp[h] = s.root + r.near(FINE); s.hq[h] = r.turn(); for (int k = 0; k < 5; k++) { s.cur[h][k] = r.s8() * 2; s.knuckle[h][k] = r.s8() * 2; } s.over[h] = r.u8() / 255.f; }
    for (auto& w : s.web) { int f = r.u8(); w.on = f & 1; w.stuck = f & 2; if (w.on) { w.n = r.dir(); for (V3& q : w.pt) q = s.root + r.near(FAR); } } s.cabs = r.u8(); if (s.cabs > Snap::CABS) return; for (int i = 0; i < s.cabs; i++) for (V3& q : s.cab[i]) q = s.root + r.near(FAR); s.rods = r.u8(); if (s.rods > 2) return; for (int i = 0; i < s.rods; i++) { s.rod[i] = r.u16(); s.rodQ[i] = r.near(FINE); if (float l = len(s.rodQ[i]); l > 2) s.rodQ[i] *= 2 / l; } if (!r.ok) return;
    auto& Q = p->snaps; if (!Q.empty() && s.t < Q.back().t - 2) Q.clear(); if (!Q.empty() && s.t <= Q.back().t) return; Q.push_back(s); if (Q.size() > 24) Q.pop_front(); }
  if (kind == THINGS) { int m = r.u8(); if (m > 32) return; std::vector<Moved> v(m); for (auto& q : v) { q.id = r.u16(); q.cnt = r.u16(); int f = r.u8(); q.asleep = f & 1; q.pinned = f & 2; q.hand = std::min(f >> 2 & 3, 2) - 1; q.p = r.at(); q.q = r.turn(); q.v = r.near(.01f); q.n = r.dir(); } if (!r.ok) return; p->moved.push_back({t, std::move(v)}); if (p->moved.size() > 90) p->moved.pop_front(); }
}
