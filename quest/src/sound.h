// Takes and loops made by the web game's own recipes (tools/sounds.mjs), mixed here and handed to the headset.
#pragma once
#include "math.h"
#include <atomic>
#include <map>
#include <mutex>
#include <string>
#include <vector>
struct Sound {
  void (*spy)(const char*, float) = nullptr;      // the tests listen here
  void load(); void play(const std::string& k, float vol, float pan = 0, float rate = 1, float wait = 0); void loop(const std::string& k, float vol, float low, float rate, float pan = 0, bool wide = false); void mix(float* out, int frames, int sr);
std::atomic<float> master{1}, duck{1};      // how much of the game is heard while the phone plays something
private: float quiet = 1; struct Take { const int16_t* d; int n; bool near = false; bool fine = false; }; std::vector<uint8_t> raw; std::vector<int16_t> rain, thunder, birds, crickets, brook; void weather(); void park(); void street(); std::vector<std::vector<int16_t>> made; std::map<std::string, std::vector<Take>> bank; int rate0 = 24000; struct Voice { const int16_t* d; int n; double at; float l, r, rate, wait; bool near; }; std::vector<float> dry; std::vector<Voice> voices; struct Loop { Take t{}; double at = 0; float vol = 0, want = 0, low = 9000, rate = 1, z = 0, y = 0, pan = 0, toPan = 0; bool wide = false; };      /* wide: all round you, so each ear hears another piece of it */ std::map<std::string, Loop> loops; std::mutex m; float lim = 1; std::vector<float> echo; size_t ei = 0; std::map<std::string, int> last;
};
