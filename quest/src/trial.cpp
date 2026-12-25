// The speed test: what the picture is made of is left out one thing after the other, and the graphics chip's own clock tells what each of them costs, on this headset and at this spot.
// Between any two of them everything is there again, and each is held against the two times around it: so it does not matter if the chip gets slower or faster meanwhile
#include "game.h"
#include "ink.h"
static const struct { const char* n; unsigned skip; int what; } T[] = {{"Sky", 1, 0}, {"Street", 2, 0}, {"Plain blocks", 4, 0}, {"Walls close by", 8, 0}, {"Windows close by", 16, 0}, {"Walls far off", 32, 0}, {"You", 64, 0}, {"All other things", 128, 0}, {"Mask display", 0, 5}, {"Working out clouds", 0, 1}, {"Working out god rays", 0, 2}, {"Smooth edges", 0, 3}, {"All of the above", 255, 4}};
static const int P = sizeof T / sizeof *T, N = P * 2 + 1; static const float WAIT = .45f, LONG = 1.25f;
void Game::tryOut() { const bool can = trial.canPlain; trial = {}; trial.canPlain = can; trial.at = 0; trial.seen = in.gpuN; }
void Game::trialStep(float dt) {
  if (trial.at < 0) { if (panels) trial.show = false; return; }
  Trial& a = trial; if (panels) { a.at = -1; a.got.clear(); } else {
    a.t += dt; if (a.t < WAIT) { a.seen = in.gpuN; a.fps = in.cpu = 0; a.n = 0; a.ms = a.cpu = 0; } else { a.fps++; a.cpu += in.cpu; if (in.gpuN != a.seen) { a.seen = in.gpuN; a.ms += in.gpu; a.n++; } }
    if (a.t >= LONG) { a.got.push_back({a.n ? a.ms / a.n : 0, a.fps / (a.t - WAIT), a.fps ? a.cpu / a.fps : 0}); a.t = 0; if (++a.at == N) { a.at = -1; a.show = true; } } }
  const bool part = a.at > 0 && a.at & 1; w.skip = part ? T[a.at / 2].skip : 0; const int q = part ? T[a.at / 2].what : 0; proto.noClouds = q == 1 || q == 4; proto.noRays = q == 2 || q == 4; a.plain = (q == 3 || q == 4) && a.canPlain; a.bare = q > 3;
}
void Game::drawTrial(Ink& k) const {
  char s[96]; const Col B{.35f, .75f, 1, 1}, W{.92f, .97f, 1, 1}, D{.01f, .03f, .06f, .88f};
  if (trial.at >= 0) { k.box(-19, -20.5f, 19, -13.5f, D); snprintf(s, 96, "Speed test  %d of %d", trial.at + 1, N); k.text(s, 0, -16.3f, 2.2f, B, .5f); k.text("Stand still and keep looking at the same spot", 0, -19.2f, 1.6f, W, .5f); return; }
  if (!trial.show || (int)trial.got.size() < N) return;
  auto& g = trial.got; float all[3] = {}, lo = 1e9f, hi = 0; for (int i = 0; i < N; i += 2) { for (int j = 0; j < 3; j++) all[j] += g[i][j] / (P + 1); lo = std::min(lo, g[i][0]); hi = std::max(hi, g[i][0]); }
  const float H = 2.0f; float y = 12.4f; k.box(-20, y - H * (P + 3.2f) - .8f, 20, y + 2.4f, D); snprintf(s, 96, "%.1f ms    %.0f FPS    processor %.1f ms", all[0], all[1], all[2]); k.text(s, 0, y, 1.9f, B, .5f); y -= H * 1.2f; k.text("What each part costs, and the FPS without it", 0, y, 1.4f, W, .5f); y -= H * 1.1f;
  for (int i = 0; i < P; i++) { if (T[i].what == 3 && !trial.canPlain) continue; const int j = i * 2 + 1; k.text(T[i].n, -18.5f, y, 1.6f, W); if (g[j][0] > 0) snprintf(s, 96, "%.1f ms", (g[j - 1][0] + g[j + 1][0]) / 2 - g[j][0]); else snprintf(s, 96, "-"); k.text(s, 9.5f, y, 1.6f, B, 1); snprintf(s, 96, "%.0f FPS", g[j][1]); k.text(s, 18.5f, y, 1.6f, W, 1); y -= H; }
  snprintf(s, 96, "left over %.1f ms    with everything %.1f to %.1f", g[N - 2][0], lo, hi); k.text(s, 0, y, 1.5f, W, .5f); y -= H * .9f; k.text("Menu button to close", 0, y, 1.3f, W, .5f);
}
