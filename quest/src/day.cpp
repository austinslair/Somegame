#include "day.h"
//  hour  sun or moon light      zenith             horizon            sky light          bounce             glow              lamps haze    cloud stars
static const float KEYS[][23] = {
  {0,     .13, .18, .3,          .006, .011, .03,   .03, .036, .066,  .042, .056, .098,  .03, .028, .032,    0, 0, 0,          1,    .00026, .42, 1},
  {4.7,   .13, .18, .3,          .007, .012, .034,  .036, .04, .07,   .044, .058, .1,    .03, .028, .032,    .02, .01, .02,    1,    .00026, .42, .9},
  {5.6,   .02, .02, .03,         .03, .045, .13,    .19, .12, .19,    .09, .09, .17,     .05, .045, .055,    .42, .13, .1,     .85,  .0003,  .45, .35},
  {6.3,   .9, .34, .13,          .07, .12, .27,     .6, .33, .27,     .17, .17, .26,     .1, .08, .08,       .7, .24, .08,     .45,  .00032, .5,  .05},
  {7.4,   3., 1.6, .8,           .1, .23, .46,      .8, .56, .4,      .29, .34, .45,     .21, .17, .14,      .3, .12, .04,     .08,  .0003,  .5,  0},
  {9.5,   3.35, 2.6, 1.85,       .055, .2, .54,     .47, .62, .75,    .29, .41, .6,      .25, .23, .2,      0, 0, 0,          0,    .00022, .45, 0},
  {12.5,  3.15, 2.75, 2.2,       .04, .17, .56,     .4, .6, .79,      .27, .4, .62,      .26, .245, .22,      0, 0, 0,          0,    .0002,  .42, 0},
  {16,    3.45, 2.4, 1.45,       .05, .18, .5,      .54, .6, .62,     .28, .37, .53,     .26, .225, .19,       .06, .025, 0,     0,    .00022, .46, 0},
  {18,    3.5, 1.6, .6,          .075, .15, .33,    .85, .47, .24,    .22, .24, .34,     .17, .115, .085,    .5, .17, .03,     .2,   .00028, .52, 0},
  {18.8,  1.5, .52, .19,         .055, .08, .2,     .56, .27, .2,     .13, .13, .215,    .09, .06, .06,      .85, .22, .06,    .6,   .0003,  .55, .05},
  {19.3,  .05, .02, .03,         .03, .034, .105,   .24, .125, .19,   .088, .086, .16,    .055, .047, .056,   .5, .14, .11,     .92,  .0003,  .54, .2},
  {20.2,  .03, .035, .06,        .01, .014, .05,    .075, .052, .11,   .048, .055, .108,   .034, .028, .038,   .14, .03, .07,    1,    .00028, .46, .65},
  {21.6,  .13, .18, .3,          .006, .011, .03,   .03, .036, .066,  .042, .056, .098,  .03, .028, .032,    0, 0, 0,          1,    .00026, .42, 1},
  {24,    .13, .18, .3,          .006, .011, .03,   .03, .036, .066,  .042, .056, .098,  .03, .028, .032,    0, 0, 0,          1,    .00026, .42, 1}};
constexpr float RISE = 5.85f, SET = 19.45f; constexpr int SIZE = 1536, TILE = 64;
Day::~Day() { if (th.joinable()) th.join(); }
void Day::paint(World& w) {
  float h = std::fmod(hour, 24.f); int i = 0; while (i < 12 && KEYS[i + 1][0] <= h) i++; const float *a = KEYS[i], *b = KEYS[i + 1]; float f = clamp((h - a[0]) / (b[0] - a[0]), 0, 1), k = f * f * (3 - 2 * f), v[23]; for (int n = 0; n < 23; n++) v[n] = a[n] + (b[n] - a[n]) * k;
  auto C = [&](int n, V3 q) { return mix(V3{v[n], v[n + 1], v[n + 2]}, q * (.15f + .85f * (1 - v[22])), wet); }; Globals& g = w.g;
  g.uSunCol = C(1, {.35, .42, .46}); g.uTop = C(4, {.09, .13, .15}); g.uHor = C(7, {.25, .32, .33}); g.uAmb = C(10, {.3, .37, .4}); g.uBounce = C(13, {.13, .14, .14}); g.uGlow = V3{v[16], v[17], v[18]} * (1 - wet);
  g.uLit = v[19] + (.75f - v[19]) * wet * (v[19] < .75f); g.uFog = v[20] + .0005f * wet; g.uCloud = v[21] + (.95f - v[21]) * wet; g.uStars = v[22] * (1 - wet); g.uNight = v[22]; g.uRain = wet; g.uExp = 1 + .8f * std::min(1.f, v[19]) + .26f * (1 - std::min(1.f, v[19])) * (1 - std::min(1.f, std::max(0.f, std::min(h - RISE, SET - h)) / 3));
  static const float M[][2] = {{0, 12}, {4, 14}, {6.5, 17}, {8.5, 14}, {11, 11}, {15, 11}, {18, 14}, {20, 14}, {24, 12}}; int j = 0; while (j < 7 && M[j + 1][0] <= h) j++; g.uMist = (M[j][1] + (M[j + 1][1] - M[j][1]) * (h - M[j][0]) / (M[j + 1][0] - M[j][0]) + 16 * wet) * 1e-4f;
  bool up = h > RISE && h < SET; float t = up ? (h - RISE) / (SET - RISE) : std::fmod(h - SET + 24, 24.f) / (24 - SET + RISE), q = t * PI; dir = norm({std::cos(q), std::max(.075f, std::sin(q) * (up ? .92f : .8f)), up ? .42f : -.5f}); g.uSun = dir;
}
// one sweep over the city's height map: for every spot, the height below which it is in shadow
void Day::sweep(V3 s, std::vector<uint16_t>& out) {
  std::vector<float> S(H, H + W * D); float L = std::hypot(s.x, s.z), tn = s.y / std::max(L, 1e-3f);
  if (std::fabs(s.z) > std::fabs(s.x)) { int dz = s.z > 0 ? 1 : -1; float k = s.x / std::fabs(s.z), drop = cell * std::hypot(1.f, k) * tn; for (int n = 1; n < D; n++) { int z = dz > 0 ? D - 1 - n : n, p = (z + dz) * W, o = z * W; for (int x = 0; x < W; x++) { float f = x + k; int i = (int)std::floor(f); if (i < 0 || i >= W - 1) continue; float v = S[p + i] + (S[p + i + 1] - S[p + i]) * (f - i) - drop; if (v > S[o + x]) S[o + x] = v; } } }
  else { int dx = s.x >= 0 ? 1 : -1; float k = s.z / std::max(std::fabs(s.x), 1e-6f), drop = cell * std::hypot(1.f, k) * tn; for (int n = 1; n < W; n++) { int x = dx > 0 ? W - 1 - n : n, p = x + dx; for (int z = 0; z < D; z++) { float f = z + k; int i = (int)std::floor(f); if (i < 0 || i >= D - 1) continue; float a = S[i * W + p], v = a + (S[(i + 1) * W + p] - a) * (f - i) - drop; int o = z * W + x; if (v > S[o]) S[o] = v; } } }
  out.resize(S.size()); for (size_t i = 0; i < S.size(); i++) { int32_t b; memcpy(&b, &S[i], 4); out[i] = b > 0x38800000 ? (b >> 13) - 114688 : 0; }
}
static GLuint target(int n, GLuint& fb) { GLuint t; glGenTextures(1, &t); glBindTexture(GL_TEXTURE_2D, t); glTexStorage2D(GL_TEXTURE_2D, 1, GL_RGBA8, n, n); for (GLenum p : {GL_TEXTURE_MIN_FILTER, GL_TEXTURE_MAG_FILTER}) glTexParameteri(GL_TEXTURE_2D, p, GL_LINEAR); for (GLenum p : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(GL_TEXTURE_2D, p, GL_CLAMP_TO_EDGE); glGenFramebuffers(1, &fb); glBindFramebuffer(GL_FRAMEBUFFER, fb); glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, t, 0); glClearColor(0, 0, 0, 0); glClear(GL_COLOR_BUFFER_BIT); return t; }
void Day::start(World& w) {
  H = w.f("raster"); auto& r = w.num["raster"]; W = (int)r[0]; D = (int)r[1]; cell = r[2]; glActiveTexture(GL_TEXTURE0); for (auto& t : sh) { glGenTextures(1, &t); glBindTexture(GL_TEXTURE_2D, t); glTexStorage2D(GL_TEXTURE_2D, 1, GL_R16F, W, D); for (GLenum p : {GL_TEXTURE_MIN_FILTER, GL_TEXTURE_MAG_FILTER}) glTexParameteri(GL_TEXTURE_2D, p, GL_LINEAR); for (GLenum p : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(GL_TEXTURE_2D, p, GL_CLAMP_TO_EDGE); }
  w.named["uShadow"] = sh[0]; w.named["uShadowB"] = sh[1]; for (int i = 0; i < 2; i++) dome[i] = target(SIZE, fb[i]); raw = target(TILE + 8, rawFb); w.named["uClA"] = dome[0]; w.named["uClB"] = dome[1]; for (auto& o : w.objs) { if (o.tag == "cloudm") march = &o; if (o.tag == "cloudb") blur = &o; } paint(w); set(hour); paint(w); }
void Day::set(float h) { hour = h; first = true; fast = 2; tile = 0; }
void Day::feed(World& w) { int n = std::min(40, D - row); glActiveTexture(GL_TEXTURE0); w.forget(); glBindTexture(GL_TEXTURE_2D, sh[side ^ 1]); glPixelStorei(GL_UNPACK_ALIGNMENT, 2); if (first) n = D - row; glTexSubImage2D(GL_TEXTURE_2D, 0, 0, row, W, n, GL_RED, GL_HALF_FLOAT, half.data() + row * W); if ((row += n) >= D) { row = -1; side ^= 1; if (first) shK = side; } }
void Day::update(World& w, float dt, float time) {
  if (minutes > 0) hour = std::fmod(hour + dt * 24 / (minutes * 60), 24.f); wet += sgn(wetTo - wet) * std::min(std::fabs(wetTo - wet), dt * .25f); paint(w); w.g.uTime = time;
  shK += sgn(side - shK) * std::min(std::fabs(side - shK), dt / 1.6f); w.g.uShK = shK;
  if (first) { if (th.joinable()) th.join(); state = 0; sweep(dir, half); last = dir; row = 0; feed(w); first = false; }
  else if (row >= 0) feed(w); else if (state == 2) { th.join(); state = 0; row = 0; } else if (state == 0 && std::fabs(side - shK) < .01f && std::acos(clamp(dot(dir, last), -1, 1)) > .02f) { last = dir; state = 1; if (th.joinable()) th.join(); V3 s = dir; th = std::thread([this, s] { sweep(s, half); state = 2; }); }
}
// The sky a patch at a time, as the web game does it: clouds marched into a scratch square, smoothed onto a dome, the finished dome fading in over the last one
void Day::clouds(World& w, float time, float dt, int most) {
  if (!march || !blur) return; Globals& g = w.g; int n = (SIZE / TILE) * (SIZE / TILE); if (std::acos(clamp(dot(dir, csun), -1, 1)) > .25f && fast < 1) { fast = 2; tile = 0; } Mat &m = w.mats[march->mat], &b = w.mats[blur->mat];
  if (tile == 0) { csun = dir; m.set("uS", {dir.x, dir.y, dir.z}); m.set("uT", {time}); g.uClT[at ? 0 : 1] = time; }
  if (tile < n) { w.forget(); w.share(); b.get("t")->unit = -2; GLint vp[4]; glGetIntegerv(GL_VIEWPORT, vp);
    for (int k = fast ? most * 12 : most; k > 0 && tile < n; k--) { int x = tile % (SIZE / TILE) * TILE, y = tile / (SIZE / TILE) * TILE; tile++; glBindFramebuffer(GL_FRAMEBUFFER, rawFb); glViewport(4 - x, 4 - y, SIZE, SIZE); glDisable(GL_SCISSOR_TEST); w.use(*march, 0); glBindFramebuffer(GL_FRAMEBUFFER, fb[at ^ 1]); glViewport(0, 0, SIZE, SIZE); glEnable(GL_SCISSOR_TEST); glScissor(x, y, TILE, TILE); b.set("o", {(float)x, (float)y}); glActiveTexture(GL_TEXTURE10); glBindTexture(GL_TEXTURE_2D, raw); w.use(*blur, 0); glDisable(GL_SCISSOR_TEST); w.forget(); } glBindVertexArray(0); glViewport(vp[0], vp[1], vp[2], vp[3]); }
  if (tile >= n) { full += dt / (fast ? .4f : 2.5f); float k = std::min(1.f, full); g.uClK = at ? 1 - k : k; if (k >= 1) { at ^= 1; full = 0; tile = 0; if (fast) fast--; } }
}
