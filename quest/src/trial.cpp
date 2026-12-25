// The speed test: what the picture is made of is left out one thing after the other, and the graphics chip's own clock tells what each of them costs, on this headset and at this spot
#include "game.h"
#include "ink.h"
static const struct { const char* n; unsigned skip; int what; } T[] = {{"Everything", 0, 0}, {"Sky", 1, 0}, {"Street", 2, 0}, {"Plain blocks", 4, 0}, {"Walls close by", 8, 0}, {"Windows close by", 16, 0}, {"Walls far off", 32, 0}, {"You", 64, 0}, {"All other things", 128, 0}, {"Working out clouds", 0, 1}, {"Working out god rays", 0, 2}, {"Smooth edges", 0, 3}, {"All of the above", 255, 4}, {"Everything", 0, 0}};
static const int N = sizeof T / sizeof *T; static const float WAIT = .6f, LONG = 1.7f;
void Game::tryOut() { const bool can = trial.canPlain; trial = {}; trial.canPlain = can; trial.at = 0; trial.seen = in.gpuN; }
void Game::trialStep(float dt) {
  if (trial.at < 0) { if (panels) trial.show = false; return; }
  Trial& a = trial; if (panels) { a.at = -1; a.got.clear(); } else {
    a.t += dt; if (a.t < WAIT) { a.seen = in.gpuN; a.fps = in.cpu = 0; a.n = 0; a.ms = a.cpu = 0; } else { a.fps++; a.cpu += in.cpu; if (in.gpuN != a.seen) { a.seen = in.gpuN; a.ms += in.gpu; a.n++; } }
    if (a.t >= LONG) { a.got.push_back({a.n ? a.ms / a.n : 0, a.fps / (a.t - WAIT), a.fps ? a.cpu / a.fps : 0}); a.t = 0; if (++a.at == N) { a.at = -1; a.show = true; } } }
  const int k = a.at < 0 ? 0 : a.at; w.skip = T[k].skip; const int q = T[k].what; proto.noClouds = q == 1 || q == 4; proto.noRays = q == 2 || q == 4; a.plain = (q == 3 || q == 4) && a.canPlain;
}
void Game::drawTrial(Ink& k) const {
  char s[96]; const Col B{.35f, .75f, 1, 1}, P{.92f, .97f, 1, 1}, D{.01f, .03f, .06f, .88f};
  if (trial.at >= 0) { k.box(-19, -20.5f, 19, -13.5f, D); snprintf(s, 96, "Speed test  %d of %d", trial.at + 1, N); k.text(s, 0, -16.3f, 2.2f, B, .5f); k.text("Stand still and keep looking at the same spot", 0, -19.2f, 1.6f, P, .5f); return; }
  if (!trial.show || (int)trial.got.size() < N) return;
  auto& g = trial.got; const float all = (g[0][0] + g[N - 1][0]) / 2; const float H = 2.0f; float y = 15.2f; k.box(-20, y - H * (N + 3) - .4f, 20, y + 2.2f, D); snprintf(s, 96, "%.1f ms    %.0f FPS    processor %.1f ms", all, (g[0][1] + g[N - 1][1]) / 2, (g[0][2] + g[N - 1][2]) / 2); k.text(s, 0, y, 1.9f, B, .5f); y -= H * 1.2f; k.text("What each part costs", 0, y, 1.5f, P, .5f); y -= H * 1.1f;
  for (int i = 1; i < N - 1; i++) { if (T[i].what == 3 && !trial.canPlain) continue; k.text(T[i].n, -18.5f, y, 1.6f, P); if (g[i][0] > 0) snprintf(s, 96, "%.1f ms", all - g[i][0]); else snprintf(s, 96, "-"); k.text(s, 9.5f, y, 1.6f, B, 1); snprintf(s, 96, "%.0f FPS", g[i][1]); k.text(s, 18.5f, y, 1.6f, P, 1); y -= H; }
  snprintf(s, 96, "left over %.1f ms   first %.1f, last %.1f", g[N - 2][0], g[0][0], g[N - 1][0]); k.text(s, 0, y, 1.5f, P, .5f); y -= H; k.text("Menu button to close", 0, y, 1.3f, P, .5f);
}
