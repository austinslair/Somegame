#include "door.h"
#include <algorithm>
#include <arpa/inet.h>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <netdb.h>
#include <netinet/in.h>
#include <strings.h>
#include <sys/socket.h>
#include <sys/time.h>
#include <thread>
#include <unistd.h>
using std::string;
bool homely(uint32_t ip) { uint8_t a = ip >> 24, b = ip >> 16; return a == 10 || a == 127 || (a == 192 && b == 168) || (a == 172 && b >= 16 && b < 32) || (a == 169 && b == 254); }
bool outer(uint32_t ip) { uint8_t a = ip >> 24, b = ip >> 16; return a > 0 && a < 224 && !homely(ip) && !(a == 100 && b >= 64 && b < 128); }      // 100.64: many homes behind one address
static sockaddr_in addr(uint32_t ip, uint16_t port) { sockaddr_in a{}; a.sin_family = AF_INET; a.sin_addr.s_addr = htonl(ip); a.sin_port = htons(port); return a; }
static string dots(uint32_t ip) { char t[20]; snprintf(t, 20, "%u.%u.%u.%u", ip >> 24, ip >> 16 & 255, ip >> 8 & 255, ip & 255); return t; }
static void patience(int fd, int s) { timeval t{s, 0}; setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &t, sizeof t); setsockopt(fd, SOL_SOCKET, SO_SNDTIMEO, &t, sizeof t); }
// "http://1.2.3.4:80/path" -> where and what
static bool split(const string& u, Door::At& at, string& path) {
  if (strncasecmp(u.c_str(), "http://", 7)) return false;
  size_t s = u.find('/', 7); string host = u.substr(7, s == string::npos ? s : s - 7); path = s == string::npos ? "/" : u.substr(s);
  size_t c = host.find(':'); int port = c == string::npos ? 80 : atoi(host.c_str() + c + 1); in_addr a; if (port < 1 || port > 65535 || inet_pton(AF_INET, host.substr(0, c).c_str(), &a) != 1) return false;
  at = {ntohl(a.s_addr), (uint16_t)port}; return true;
}
static string http(Door::At at, const string& req, uint32_t* me = nullptr) {
  int fd = socket(AF_INET, SOCK_STREAM | SOCK_CLOEXEC, 0); if (fd < 0) return "";
  patience(fd, 3); sockaddr_in a = addr(at.ip, at.port); string r;
  if (!connect(fd, (sockaddr*)&a, sizeof a) && send(fd, req.data(), req.size(), MSG_NOSIGNAL) == (ssize_t)req.size()) {
    if (me) { sockaddr_in b{}; socklen_t l = sizeof b; if (!getsockname(fd, (sockaddr*)&b, &l)) *me = ntohl(b.sin_addr.s_addr); }
    char t[4096]; ssize_t n; while (r.size() < 300000 && (n = recv(fd, t, sizeof t, 0)) > 0) r.append(t, n);
  }
  ::close(fd); size_t h = r.find("\r\n\r\n"); if (h == string::npos) return ""; string top = r.substr(0, h), body = r.substr(h + 4); for (char& c : top) if (c >= 'A' && c <= 'Z') c += 32;
  if (top.find("transfer-encoding: chunked") != string::npos) { string o; size_t i = 0; while (i < body.size()) { size_t n = strtoul(body.c_str() + i, nullptr, 16), e = body.find("\r\n", i); if (!n || e == string::npos || n > body.size()) break; o += body.substr(e + 2, n); i = e + 2 + n + 2; } body = o; }
  return top.substr(0, top.find("\r\n")).find(" 200") == string::npos ? "" : body.empty() ? " " : body;
}
static string between(const string& s, const string& a, const string& b, size_t from = 0) { size_t i = s.find(a, from); if (i == string::npos) return ""; i += a.size(); size_t j = s.find(b, i); return j == string::npos ? "" : s.substr(i, j - i); }
static string soap(Door::At at, const string& path, const string& kind, const string& what, const string& args) {
  string b = "<?xml version=\"1.0\"?><s:Envelope xmlns:s=\"http://schemas.xmlsoap.org/soap/envelope/\" s:encodingStyle=\"http://schemas.xmlsoap.org/soap/encoding/\"><s:Body><u:" + what + " xmlns:u=\"" + kind + "\">" + args + "</u:" + what + "></s:Body></s:Envelope>";
  return http(at, "POST " + path + " HTTP/1.1\r\nHost: " + dots(at.ip) + ":" + std::to_string(at.port) + "\r\nContent-Type: text/xml; charset=\"utf-8\"\r\nSOAPAction: \"" + kind + "#" + what + "\"\r\nConnection: close\r\nContent-Length: " + std::to_string(b.size()) + "\r\n\r\n" + b);
}
static bool router(Door& d, uint16_t in, uint16_t out) {
  int fd = socket(AF_INET, SOCK_DGRAM | SOCK_CLOEXEC, 0); if (fd < 0) return false;
  patience(fd, 1); sockaddr_in to = addr(0xeffffffa, 1900);
  for (int k = 0; k < 2; k++) for (const char* st : {"urn:schemas-upnp-org:device:InternetGatewayDevice:1", "urn:schemas-upnp-org:device:InternetGatewayDevice:2"}) { string q = string("M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: \"ssdp:discover\"\r\nMX: 1\r\nST: ") + st + "\r\n\r\n"; (void)!sendto(fd, q.data(), q.size(), MSG_NOSIGNAL, (sockaddr*)&to, sizeof to); }
  Door::At at; string path; bool found = false; int quiet = 0;
  for (int k = 0; k < 12 && !found && quiet < 3 && !d.stop; k++) {
    char t[2048]; sockaddr_in a{}; socklen_t l = sizeof a; ssize_t n = recvfrom(fd, t, sizeof t - 1, 0, (sockaddr*)&a, &l); if (n <= 0) { quiet++; continue; }
    t[n] = 0; char* s = strcasestr(t, "\nlocation:"); if (!s) continue;
    s += 10; while (*s == ' ') s++; string u(s, strcspn(s, "\r\n")); uint32_t who = ntohl(a.sin_addr.s_addr); found = split(u, at, path) && at.ip == who && homely(who);      // only ever the one that answered, and only at home
  }
  ::close(fd); if (!found || d.stop) return false;
  uint32_t me = 0; string x = http(at, "GET " + path + " HTTP/1.1\r\nHost: " + dots(at.ip) + ":" + std::to_string(at.port) + "\r\nConnection: close\r\n\r\n", &me);
  for (const char* k : {"WANIPConnection:", "WANPPPConnection:"}) {
    size_t i = x.find(string("<serviceType>urn:schemas-upnp-org:service:") + k); if (i == string::npos) continue;
    string kind = between(x, "<serviceType>", "</serviceType>", i), c = between(x, "<controlURL>", "</controlURL>", i); if (c.empty() || kind.size() > 90 || kind.find_first_of("\r\n\"<>") != string::npos || c.find_first_of("\r\n ") != string::npos) continue;
    Door::At ca = at; string cp = c[0] == '/' ? c : "/" + c; if (!strncasecmp(c.c_str(), "http", 4) && (!split(c, ca, cp) || ca.ip != at.ip)) continue;
    in_addr e; if (inet_pton(AF_INET, between(soap(ca, cp, kind, "GetExternalIPAddress", ""), "<NewExternalIPAddress>", "</NewExternalIPAddress>").c_str(), &e) != 1 || !outer(ntohl(e.s_addr))) continue;
    for (int t = 0; t < 3; t++) for (const char* lease : {"14400", "0"}) {
      uint16_t o = out + t * 7; if (d.stop) return false;
      string r = soap(ca, cp, kind, "AddPortMapping", "<NewRemoteHost></NewRemoteHost><NewExternalPort>" + std::to_string(o) + "</NewExternalPort><NewProtocol>UDP</NewProtocol><NewInternalPort>" + std::to_string(in) + "</NewInternalPort><NewInternalClient>" + dots(me) + "</NewInternalClient><NewEnabled>1</NewEnabled><NewPortMappingDescription>Longline</NewPortMappingDescription><NewLeaseDuration>" + lease + "</NewLeaseDuration>");
      if (r.find("AddPortMappingResponse") == string::npos) continue;
      std::lock_guard<std::mutex> g(d.m); d.out = {ntohl(e.s_addr), o}; d.router = ca; d.path = cp; d.kind = kind; d.me = me; return true;
    }
  }
  return false;
}
static Door::At look(const char* host, const char* port) { addrinfo h{}, *r = nullptr; h.ai_family = AF_INET; h.ai_socktype = SOCK_DGRAM; if (getaddrinfo(host, port, &h, &r) || !r) return {}; sockaddr_in* a = (sockaddr_in*)r->ai_addr; Door::At o{ntohl(a->sin_addr.s_addr), ntohs(a->sin_port)}; freeaddrinfo(r); return o; }
static void shut(Door& d) { std::lock_guard<std::mutex> g(d.m); if (d.out.port && !d.path.empty()) soap(d.router, d.path, d.kind, "DeletePortMapping", "<NewRemoteHost></NewRemoteHost><NewExternalPort>" + std::to_string(d.out.port) + "</NewExternalPort><NewProtocol>UDP</NewProtocol>"); d.path.clear(); }
std::shared_ptr<Door> Door::open(uint16_t in, uint16_t out) {
  auto d = std::make_shared<Door>();
  std::thread([d, in, out] { if (!::router(*d, in, out) && !d->stop) { At a = look("stun.l.google.com", "19302"), b = look("stun.cloudflare.com", "3478"); std::lock_guard<std::mutex> g(d->m); d->ask[0] = a; d->ask[1] = b; } { std::lock_guard<std::mutex> g(d->m); d->done = true; } if (d->stop) shut(*d); }).detach();
  return d;
}
void Door::close(std::shared_ptr<Door> d) { if (!d) return; d->stop = true; std::thread([d] { shut(*d); }).detach(); }      // and the way in is shut again behind you
