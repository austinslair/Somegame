// The games on the phone. Each is played with one finger on the glass; what it shows is painted like the map, on the same page
#pragma once
#include <array>
#include <cstdint>
#include <vector>
struct Ink;
struct Arcade {
  enum { BLOCKS, SNAKE, MERGE, FLYER, BRICKS, FOUR, GAMES }; static constexpr float W = 560, H = 1204; static const char* const NAME[GAMES];
  // a finger: 0 down, 1 moved, 2 up, 3 lost; where, in dots from the upper left
  void touch(int g, int kind, float x, float y), step(int g, float dt), paint(int g, Ink& k) const, load(), save() const; void rest(int g) { if (S[g].on == PLAY && g != FOUR && g != MERGE) S[g].on = PAUSE; down = false; if (unsaved) save(), unsaved = false; }
  int best[GAMES] = {}; struct Say { const char* n; float vol, rate; }; std::vector<Say> say; float buzz = 0;      // what is to be heard and felt, for whoever steps it
  enum { READY, PLAY, PAUSE, OVER }; int state(int g) const { return S[g].on; } int points(int g) const { return S[g].score; }
private:
  struct { int on = READY, score = 0; float t = 0; } S[GAMES]; uint32_t dice = 20261; int roll(int n) { dice = dice * 1664525u + 1013904223u; return (int)((dice >> 10) % (uint32_t)n); } void start(int g), over(int g), add(int g, int n); void click(float v, float r) { say.push_back({"tap", v, r}); }
  bool down = false, moved = false, unsaved = false; float dx = 0, dy = 0, px = 0, py = 0, held = 0, went = 0;
  // blocks
  static constexpr int BW = 10, BH = 18; uint8_t wall[BH][BW] = {}; int kind = 0, turn = 0, bx = 0, by = 0, next = 0, lines = 0; float fall = 0, flash = 0; int gone[4] = {-1, -1, -1, -1}, goneN = 0; bool fits(int k, int t, int x, int y) const; void land(), fresh(), clear();
  // the snake
  static constexpr int SW = 14, SH = 24; std::vector<std::array<int, 2>> body; int way = 0, want = 0, fx = 0, fy = 0; float tick = 0; void food();
  // tiles that double
  int tile[4][4] = {}, from[4][4] = {}; float slide = 1; int slideWay = 0; bool push(int w), stuckAll() const; void drop(); struct Move { float x, y, X, Y; int v; }; std::vector<Move> moves; int born = -1;
  // the bird
  float y = 0, vy = 0, far = 0; struct Gate { float x, mid; bool past; }; std::vector<Gate> gates; float wing = 0;
  // bricks
  uint8_t brick[8][8] = {}; float pad = 280, ox = 280, oy = 900, ovx = 0, ovy = 0; int lives = 3, level = 0; bool stuck = true; void rack();
  // four in a row, against the phone
  int8_t cell[7][6] = {}; int turnOf = 1, col = 3, dropX = -1, dropY = 0; float dropT = 1, think = 0; int row4[4][2] = {}; int won = 0; static int look(const int8_t c[7][6], int me, int row[4][2]); int search(int8_t c[7][6], int me, int depth, int a, int b); bool put(int x, int who);
};
