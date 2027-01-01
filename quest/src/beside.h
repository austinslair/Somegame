// Work that is done beside the game, so that no picture has to wait for it: what stands round you, sorted anew every few metres. One thread for all of it, which sleeps when there is nothing to do
#pragma once
#include <atomic>
#include <condition_variable>
#include <deque>
#include <functional>
#include <mutex>
#include <thread>
struct Beside {
  struct Job { std::atomic<int> at{0}; bool idle() const { return at == 0; } bool done() const { return at == 2; } void taken() { at = 0; } };      // 0 nothing, 1 being done, 2 there to be taken
  static void run(Job& j, std::function<void()> f) { Beside& b = it(); j.at = 1; { std::lock_guard<std::mutex> l(b.m); b.q.push_back({&j, std::move(f)}); } b.c.notify_one(); }
  static void wait(Job& j) { while (j.at == 1) std::this_thread::yield(); }
private:
  std::mutex m; std::condition_variable c; std::deque<std::pair<Job*, std::function<void()>>> q; bool quit = false; std::thread t;
  Beside() : t([this] { for (;;) { std::pair<Job*, std::function<void()>> w; { std::unique_lock<std::mutex> l(m); c.wait(l, [this] { return quit || !q.empty(); }); if (q.empty()) return; /* told to stop, and nothing is left that somebody waits for */ w = std::move(q.front()); q.pop_front(); } w.second(); w.first->at = 2; } }) {}
  ~Beside() { { std::lock_guard<std::mutex> l(m); quit = true; } c.notify_one(); t.join(); } static Beside& it() { static Beside b; return b; }
};
