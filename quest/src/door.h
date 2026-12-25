// The way out of your home and in again, for friends in other houses. No server of ours: first your own router is asked to let them in (UPnP); only if it does not know how, two public address books say what your address looks like from outside (STUN), and then both headsets knock at the same time
#pragma once
#include <atomic>
#include <cstdint>
#include <memory>
#include <mutex>
#include <string>
struct Door {
  struct At { uint32_t ip = 0; uint16_t port = 0; bool operator==(const At& o) const { return ip == o.ip && port == o.port; } };
  std::mutex m; bool done = false; At out, ask[2]; std::string path; At router; uint32_t me = 0; std::string kind; std::atomic<bool> stop{false};      // done: tried; out: let in here by the router; ask: else where to ask
  static std::shared_ptr<Door> open(uint16_t inside, uint16_t outside); static void close(std::shared_ptr<Door> d);
};
bool homely(uint32_t ip);      // an address inside a home
bool outer(uint32_t ip);       // one that others can reach over the internet
