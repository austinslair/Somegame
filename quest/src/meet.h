// Finding a friend by a word you both know. There is no server of ours to ask, so the word is looked up where millions of home computers keep a common address book without anybody in the middle: the mainline DHT of BitTorrent. You leave your address there under the word, and read who else left one.
// Only addresses are kept there, for half an hour; the game itself goes straight from headset to headset. Whoever guesses the word can find you, so a longer word is a safer one
#pragma once
#include "door.h"
#include <array>
#include <vector>
struct Meet {
  typedef std::array<uint8_t, 20> Key;
  std::vector<Door::At> boot;      // where to begin; the tests put their own here
  void begin(const std::string& word, uint32_t version, const uint8_t* rnd20); void end(); bool busy() const { return on; }
  bool read(const uint8_t* b, int n, Door::At from);      // true: that was for me
  template <class F> void step(float now, uint16_t port, bool calm_, F send) { calm = calm_; think(now, port); for (auto& o : out) send(o.to, (const uint8_t*)o.b.data(), (int)o.b.size()); out.clear(); }      // port: where you can be reached from outside; 0: wherever this came from. calm: somebody is here already, so look round seldom
  std::vector<Door::At> found; bool heard = false; int left = 0;      // found: who else is there, new ones only; heard: the address book answers; left: how many keep your address
private:
  struct Node { Key id{}; Door::At at; bool known = false, asked = false, back = false, told = false; float when = 0; std::string token; }; struct Packet { Door::At to; std::string b; };
  bool on = false; Key me{}, word{}; std::vector<Node> nodes, good; std::vector<Packet> out; std::shared_ptr<Door> names; float round = -99, began = 0; bool first = true; uint16_t serial = 0; bool calm = false; void think(float now, uint16_t port); void restart(float now); void add(const Key& id, Door::At at); bool nearer(const Key& a, const Key& b) const;
};
