#include "meet.h"
#include <algorithm>
#include <arpa/inet.h>
#include <cstring>
#include <netdb.h>
#include <thread>
using std::string;
// ---- what goes over the wire is text of numbers, strings, lists and tables, each telling its own length ("bencode"). Of an answer only a few entries matter, so it is walked once without keeping it
namespace {
struct Walk {
  const char* p; const char* e; bool ok = true; int deep = 0;
  bool text(const char*& s, int& n) { int v = 0, k = 0; while (p < e && *p >= '0' && *p <= '9' && k++ < 5) v = v * 10 + (*p++ - '0'); if (!k || p >= e || *p != ':' || v > e - p - 1) return ok = false; s = ++p; n = v; p += v; return true; }
  void skip() { if (p >= e || ++deep > 12) { ok = false; return; } const char* s; int n; if (*p == 'i') { while (p < e && *p != 'e') p++; if (p < e) p++; else ok = false; } else if (*p == 'l' || *p == 'd') { p++; while (ok && p < e && *p != 'e') skip(); if (p < e) p++; else ok = false; } else text(s, n); deep--; }
  template <class F> void table(F f) { if (p >= e || *p != 'd') { ok = false; return; } p++; while (ok && p < e && *p != 'e') { const char* k; int n; if (!text(k, n)) return; const char* was = p; f(string(k, n)); if (p == was) skip(); } if (p < e) p++; else ok = false; }
};
Door::At place(const char* s) { const uint8_t* b = (const uint8_t*)s; return {(uint32_t)b[0] << 24 | b[1] << 16 | b[2] << 8 | b[3], (uint16_t)(b[4] << 8 | b[5])}; }
string str(const string& s) { return std::to_string(s.size()) + ":" + s; }
string str(const Meet::Key& k) { return "20:" + string((const char*)k.data(), 20); }
}
bool Meet::nearer(const Key& a, const Key& b) const { for (int i = 0; i < 20; i++) { const int x = a[i] ^ word[i], y = b[i] ^ word[i]; if (x != y) return x < y; } return false; }
void Meet::begin(const string& w, uint32_t version, const uint8_t* r) {
  end(); on = true; first = true; round = -99; std::copy(r, r + 20, me.begin()); uint64_t h = 1469598103934665603ull; for (char c : "longline " + std::to_string(version) + " " + w) h = (h ^ (uint8_t)c) * 1099511628211ull; for (int i = 0; i < 20; i++) { h += 0x9e3779b97f4a7c15ull; uint64_t z = h; z = (z ^ z >> 30) * 0xbf58476d1ce4e5b9ull; z = (z ^ z >> 27) * 0x94d049bb133111ebull; word[i] = (uint8_t)((z ^ z >> 31) >> 24); }
  names = std::make_shared<Door>(); if (!boot.empty()) { names->done = true; return; }
  std::thread([d = names] { for (auto [host, port] : {std::pair<const char*, const char*>{"router.bittorrent.com", "6881"}, {"dht.transmissionbt.com", "6881"}, {"router.utorrent.com", "6881"}, {"dht.libtorrent.org", "25401"}}) { addrinfo q{}, *a = nullptr; q.ai_family = AF_INET; q.ai_socktype = SOCK_DGRAM; if (getaddrinfo(host, port, &q, &a) || !a) continue; auto* s = (sockaddr_in*)a->ai_addr; { std::lock_guard<std::mutex> g(d->m); d->path += string((const char*)&s->sin_addr, 4) + string((const char*)&s->sin_port, 2); } freeaddrinfo(a); if (d->stop) return; } std::lock_guard<std::mutex> g(d->m); d->done = true; }).detach();
}
void Meet::end() { if (names) names->stop = true; names.reset(); on = false; heard = false; left = 0; nodes.clear(); good.clear(); out.clear(); found.clear(); }
void Meet::add(const Key& id, Door::At at) { if (!at.port || id == me) return; for (auto& n : nodes) if (n.at == at) return; Node n; n.id = id; n.at = at; n.known = true; nodes.push_back(n); if (nodes.size() > 160) { std::sort(nodes.begin(), nodes.end(), [this](const Node& a, const Node& b) { return a.known != b.known ? b.known < a.known : nearer(a.id, b.id); }); nodes.resize(100); } }
// a look round: from those who answered last time, or else from the well-known doors
void Meet::restart(float now) {
  round = began = now; nodes.clear(); left = 0; for (auto& g : good) add(g.id, g.at); std::vector<Door::At> b = boot; { std::lock_guard<std::mutex> g(names->m); for (size_t i = 0; i + 6 <= names->path.size(); i += 6) b.push_back(place(names->path.data() + i)); } if (good.size() < 4) for (auto& a : b) { Node n; n.at = a; nodes.push_back(n); }
}
void Meet::think(float now, uint16_t port) {
  if (!on) return; bool ready; { std::lock_guard<std::mutex> g(names->m); ready = names->done || !names->path.empty(); } if (!ready) return; if (round < -90) began = now, restart(now), first = true; else if (now - round > (!heard ? 3.f : calm ? 45.f : first ? 5.f : 12.f)) { first = now - began < 60; const float b = began; restart(now); began = b; }      // often in the first minute, while the other one is typing
  // ask the nearest that have not been asked, a few at a time
  std::vector<Node*> v; for (auto& n : nodes) v.push_back(&n); std::sort(v.begin(), v.end(), [this](Node* a, Node* b) { return a->known != b->known ? a->known : nearer(a->id, b->id); }); int open = 0, close = 0; for (Node* n : v) open += n->asked && !n->back && now - n->when < 1.2f;
  auto ask = [&](Node& n, string body, const char* what) { serial++; out.push_back({n.at, "d1:ad2:id" + str(me) + body + "e1:q" + str(string(what)) + "2:roi1e1:t4:LG" + string{(char)(serial >> 8), (char)serial} + "1:y1:qe"}); };
  for (Node* n : v) { if (close >= 8) break; if (n->asked && !n->back && now - n->when > 1.2f) continue; close++; if (!n->asked && open < 6) { n->asked = true; n->when = now; open++; ask(*n, "9:info_hash" + str(word), "get_peers"); } }
  // whoever is nearest and has let you in keeps your address
  int k = 0; for (Node* n : v) { if (!n->back) continue; if (++k > 8) break; if (n->told || n->token.empty() || (open && now - round < 2)) continue; n->told = true; left++; ask(*n, string(port ? "" : "12:implied_porti1e") + "9:info_hash" + str(word) + "4:porti" + std::to_string(port ? port : 1) + "e5:token" + str(n->token), "announce_peer"); }
  if (k >= 4) { good.clear(); for (Node* n : v) if (n->back && n->known && good.size() < 16) good.push_back(*n); }
}
bool Meet::read(const uint8_t* b, int n, Door::At from) {
  if (n < 8 || b[0] != 'd' || b[n - 1] != 'e') return false; if (!on) return true; Walk w{(const char*)b, (const char*)b + n}; string t, y, token, list; Key id{}; bool has = false; std::vector<Door::At> who; const char* s; int l;
  w.table([&](const string& k) { if (k == "t" && w.text(s, l)) t.assign(s, l); else if (k == "y" && w.text(s, l)) y.assign(s, l); else if (k == "r") w.table([&](const string& q) {
        if (q == "id" && w.text(s, l)) { if (l == 20) std::copy(s, s + 20, id.begin()), has = true; } else if (q == "token" && w.text(s, l)) { if (l < 64) token.assign(s, l); } else if (q == "nodes" && w.text(s, l)) list.assign(s, l); else if (q == "values" && w.p < w.e && *w.p == 'l') { w.p++; while (w.ok && w.p < w.e && *w.p != 'e') if (w.text(s, l) && l == 6 && who.size() < 50) who.push_back(place(s)); if (w.p < w.e) w.p++; } }); });
  if (!w.ok || y != "r" || t.size() != 4 || t.compare(0, 2, "LG") || !has) return true; Node* m = nullptr; for (auto& q : nodes) if (q.at == from && q.asked) m = &q; if (!m) return true;      // only those who were asked
  heard = true; m->id = id; m->known = true; m->back = true; if (!token.empty()) m->token = token; const bool test = !boot.empty(); for (size_t i = 0; i + 26 <= list.size() && i < 26 * 16; i += 26) { Key q; std::copy(list.begin() + i, list.begin() + i + 20, q.begin()); const Door::At a = place(list.data() + i + 20); if (test || outer(a.ip)) add(q, a); }
  for (auto& a : who) { if (!a.port || (!test && !outer(a.ip)) || std::find(found.begin(), found.end(), a) != found.end()) continue; if (found.size() < 24) found.push_back(a); } return true;
}
