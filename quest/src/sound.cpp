#include "sound.h"
#include "files.h"
#include <cstdlib>
void Sound::load() { raw = readFile("sounds.bin"); auto idx = readFile("sounds.txt"); idx.push_back(0); char* s = (char*)idx.data(); while (*s) { char k[40]; int o, n, lp, used = 0; if (sscanf(s, "%39s %d %d %d%n", k, &o, &n, &lp, &used) < 4) break; Take t{(const int16_t*)(raw.data() + o), n}; if (lp) loops[k].t = t; else bank[k].push_back(t); s += used; while (*s == '\n') s++; } echo.assign(48000, 0); }
void Sound::play(const std::string& k, float v, float pan, float rate, float wait) { auto i = bank.find(k); if (i == bank.end() || v < .002f) return; auto& B = i->second; int c = rand() % B.size(); if (B.size() > 1 && c == last[k]) c = (c + 1) % B.size(); last[k] = c; float R = rand() / (float)RAND_MAX; v *= .88f + R * .24f; std::lock_guard<std::mutex> g(m); if (voices.size() > 26) return; voices.push_back({B[c].d, B[c].n, 0, v * std::min(1.f, 1 - pan), v * std::min(1.f, 1 + pan), rate * (.95f + R * .1f), wait}); }
void Sound::loop(const std::string& k, float v, float low, float rate) { std::lock_guard<std::mutex> g(m); auto i = loops.find(k); if (i == loops.end()) return; i->second.want = v; i->second.low = low; i->second.rate = rate; }
void Sound::mix(float* out, int n, int sr) {
  std::lock_guard<std::mutex> g(m); std::fill(out, out + n * 2, 0.f); float step = (float)rate0 / sr;
  for (auto& v : voices) for (int i = 0; i < n; i++) { if (v.wait > 0) { v.wait -= 1.f / sr; continue; } int a = (int)v.at; if (a >= v.n - 1) break; float f = (float)(v.at - a), x = (v.d[a] * (1 - f) + v.d[a + 1] * f) / 32768.f; out[i * 2] += x * v.l; out[i * 2 + 1] += x * v.r; v.at += v.rate * step; }
  voices.erase(std::remove_if(voices.begin(), voices.end(), [](auto& v) { return v.at >= v.n - 1; }), voices.end());
  for (int i = 0; i < n; i++) { float d = (out[i * 2] + out[i * 2 + 1]) * .5f, a = echo[(ei + 48000 - 5900) % 48000] * .16f, b = echo[(ei + 48000 - 9100) % 48000] * .13f; echo[ei] = d + (a + b) * 1.1f; ei = (ei + 1) % 48000; out[i * 2] += a; out[i * 2 + 1] += b; }
  for (auto& [k, l] : loops) if (l.t.n) { float c = 1 - std::exp(-2 * PI * std::min(l.low, sr * .45f) / sr); for (int i = 0; i < n; i++) { l.vol += (l.want - l.vol) * 6.f / sr; if (l.at >= l.t.n - 1) l.at -= l.t.n - 1; int a = (int)l.at; float f = (float)(l.at - a), x = (l.t.d[a] * (1 - f) + l.t.d[a + 1] * f) / 32768.f; l.z += (x - l.z) * c; l.at += l.rate * step; out[i * 2] += l.z * l.vol; out[i * 2 + 1] += l.z * l.vol; } }
  for (int i = 0; i < n * 2; i++) { float a = std::fabs(out[i]); lim += ((a > .8f ? .8f / a : 1) - lim) * (a * lim > .8f ? .02f : .0001f); out[i] = std::tanh(out[i] * lim * 1.1f); }
}
