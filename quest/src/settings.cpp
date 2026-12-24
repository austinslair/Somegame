// The settings: a board in your mask's display that you press with your finger: it fills the frame and goes where you look, and keeps still while a finger is near it. The menu button opens and shuts it. In centimetres from its middle
#include "ink.h"
#include "settings.h"
#include "files.h"
#include <ctime>
#ifndef BUILD
#define BUILD test
#endif
#define STR1(x) #x
#define STR(x) STR1(x)
static const V3 X1{1, 0, 0}, Y1{0, 1, 0}, Z1{0, 0, 1};
enum { TAB0 = 0, SHUTIT = 10, TURN, TURNBY, SHOOT, RINGS, SHAKE, FRAME, COLOUR, LIGHT, SPEED, FRAMES, SHAFTS, HOPS, COMBOS, RATE, VGAME, VWIND, VPHONE, MUSIC, DAY, MEASURE, BEST, RESET, GO0 = 40, NONE = 99 };
static const char* const TABS[] = {"PLAY", "DISPLAY", "SOUND", "WORLD", "YOU", "INFO"}; static const float HW = 29.5f, HH = 21, DEEP = .46f;      // as wide as the frame is at this distance
static const Col TINTS[] = {{.24f, .72f, 1, 1}, {1, .27f, .25f, 1}, {.3f, .95f, .5f, 1}, {.72f, .48f, 1, 1}, {1, .74f, .25f, 1}, {.88f, .94f, 1, 1}};
Col tintOf(const Game::Set& s) { Col c = TINTS[std::max(0, std::min(5, s.tint))]; c.a = .35f + .65f * s.light; return c; }
// Everything on the open page, once, for the eye and for the finger alike
std::vector<Item> Game::items() const {
  std::vector<Item> o; char t[96]; for (int i = 0; i < 6; i++) o.push_back({Item::TAB, TAB0 + i, -26, 12.3f - (i + 1) * 4.75f + .4f, -14.6f, 12.3f - i * 4.75f, TABS[i], "", 0, tab == i}); o.push_back({Item::SHUT, SHUTIT, 21.6f, 13.6f, 26, 17.4f, "", ""});
  float y = 12.3f; auto row = [&](Item::K k, int id, const char* n, std::string v = "", float f = 0, bool on = false, float h = 5.7f) { o.push_back({k, id, -12.6f, y - h + .5f, 26, y, n, v, f, on}); y -= h; }; auto pc = [&](float f) { snprintf(t, 96, "%d%%", (int)std::lround(f * 100)); return std::string(t); };
  if (tab == 0) { const float H = 4.1f; row(Item::PICK, TURN, "Turning", set.turnWay ? "Smooth" : "Snap", 0, false, H); static const char* A[2][4] = {{"15 deg", "30 deg", "45 deg", "90 deg"}, {"Slow", "Medium", "Fast", "Very fast"}}; row(Item::PICK, TURNBY, set.turnWay ? "Turn speed" : "Turn by", A[set.turnWay][set.turnBy], 0, false, H); row(Item::SWITCH, SHOOT, "Web shooters", "", 0, !off, H); row(Item::SWITCH, HOPS, "Parkour jumps", "", 0, set.hops, H); row(Item::SWITCH, COMBOS, "Show combos", "", 0, set.combos, H); row(Item::SWITCH, RINGS, "Aim marks", "", 0, set.rings, H); row(Item::SLIDE, SHAKE, "Vibration", pc(set.shake), set.shake, false, H); }
  if (tab == 1) { const float H = 4.1f; static const char* R[] = {"120 Hz", "90 Hz", "72 Hz"}; row(Item::PICK, RATE, "Screen speed", R[set.hz], 0, false, H); row(Item::SWITCH, FRAME, "HUD", "", 0, showText, H); row(Item::SWATCH, COLOUR, "Colour", "", 0, false, H); row(Item::SLIDE, LIGHT, "Brightness", pc(set.light), set.light, false, H); row(Item::SWITCH, SPEED, "Show speed", "", 0, set.speed, H); row(Item::SWITCH, FRAMES, "Show FPS", "", 0, set.fps, H); row(Item::SWITCH, SHAFTS, "God rays", "", 0, set.rays, H); }
  if (tab == 2) { row(Item::SLIDE, VGAME, "Game", pc(set.game), set.game); row(Item::SLIDE, VWIND, "Wind", pc(set.wind), set.wind); row(Item::SLIDE, VPHONE, "Phone", pc(loud), loud); row(Item::SWITCH, MUSIC, "Show music", "", 0, set.music); }
  if (tab == 3) { static const char* D[] = {"Day", "Sunset", "Night"}; row(Item::PICK, DAY, "Time of day", D[set.day]); static const char* P[] = {"The yard", "Rooftop", "Tall tower", "Avenue", "The shore"}; y -= 3.4f; for (int i = 0; i < 5; i++) { float x = i & 1 ? 7 : -12.6f, y1 = y - i / 2 * 5.9f; o.push_back({Item::PUSH, GO0 + i, x, y1 - 5.2f, x + 19, y1, P[i], "", 0, false}); } }
  if (tab == 4) { if (own[0] > .5f) { int i = (int)std::lround((own[0] + .115f) / .0254f); snprintf(t, 96, "%d ft %d in", i / 12, i % 12); } else snprintf(t, 96, "not measured"); row(Item::TELL, NONE, "Your height", t, 0, false, 4.85f); row(Item::PUSH, MEASURE, "Measure me again", "", 0, false, 4.85f); snprintf(t, 96, "%.0f mph", best * 2.237f); row(Item::TELL, NONE, "Top speed", t, 0, false, 4.85f); snprintf(t, 96, "%d moves", combo.top); row(Item::TELL, NONE, "Longest combo", t, 0, false, 4.85f); row(Item::PUSH, BEST, "Clear both", "", 0, false, 4.85f); row(Item::PUSH, RESET, sure ? "Press again to reset" : "Reset all settings", "", 0, sure, 4.85f); }
  if (tab == 5) { auto say = [&](const char* n) { row(Item::TELL, NONE, n, t, 0, false, 3.5f); }; snprintf(t, 96, "%.0f mph", speedShow * 2.237f); say("Speed"); snprintf(t, 96, "%.0f ft", std::max(0.f, p.pos.y) * 3.281f); say("Height up"); V3 f = q * in.q * V3{0, 0, -1}; int d = ((int)std::lround(std::atan2(f.x, -f.z) * 180 / PI) + 360) % 360; const char* N[] = {"N", "NE", "E", "SE", "S", "SW", "W", "NW"}; snprintf(t, 96, "%s  %03d", N[(d + 22) / 45 % 8], d); say("Facing");
    time_t now = ::time(nullptr); tm c{}; localtime_r(&now, &c); snprintf(t, 96, "%d:%02d %s", (c.tm_hour + 11) % 12 + 1, c.tm_min, c.tm_hour < 12 ? "AM" : "PM"); say("Time"); snprintf(t, 96, "%.0f of %.0f FPS", fpsShow, in.hz); say("Picture"); snprintf(t, 96, "%.1f ms", in.gpu); say("Graphics chip"); snprintf(t, 96, "%d x %d", resW, resH); say("Resolution"); say(((void)snprintf(t, 96, STR(BUILD)), "Build")); }
  return o;
}
static float slideAt(const Item& i, float x) { return clamp((x - 2.5f) / (i.x1 - 7.2f - 2.5f), 0, 1); }
void Game::openSettings(bool on) {
  panels = on; for (bool& b : setOn) b = false; sure = false; hap(0, .3f, 18); snd.play("tap", .12f, 0, on ? 1.25f : 1.0f); if (!on) { saveSet(); return; }
}
void Game::press(const Item& i, float x) {
  switch (i.id) {
    case SHUTIT: openSettings(false); return; case TURN: set.turnWay ^= 1; break; case TURNBY: set.turnBy = (set.turnBy + (x < 12 ? 3 : 1)) % 4; break; case SHOOT: shooters(); break; case RINGS: set.rings = !set.rings; break; case SHAKE: set.shake = slideAt(i, x); break;
    case FRAME: showText = !showText; break; case COLOUR: set.tint = std::max(0, std::min(5, (int)std::floor((x - 1.8f) / 4))); break; case LIGHT: set.light = slideAt(i, x); break; case SPEED: if ((set.speed = !set.speed)) showText = true; break; case FRAMES: if ((set.fps = !set.fps)) showText = true; break;
    case SHAFTS: set.rays = !set.rays; break; case HOPS: set.hops = !set.hops; break; case COMBOS: if ((set.combos = !set.combos)) showText = true; break; case RATE: set.hz = (set.hz + (x < 12 ? 2 : 1)) % 3; break; case VGAME: set.game = slideAt(i, x); break; case VWIND: set.wind = slideAt(i, x); break; case VPHONE: loud = slideAt(i, x); if (app) taps.push_back({10, loud, 0}); break; case MUSIC: if ((set.music = !set.music)) showText = true; break; case DAY: set.day = (set.day + (x < 12 ? 2 : 1)) % 3; break;
    case MEASURE: openSettings(false); calibrate(); return; case BEST: best = 0; combo.top = 0; break; case RESET: if (sure) { bool s = off; set = {}; loud = .6f; if (app) taps.push_back({10, loud, 0}); showText = true; if (s) shooters(); sure = false; applySet(); return; } sure = true; return;
    default: if (i.id < 6) tab = i.id; else if (i.id >= GO0 && i.id < GO0 + 5) goTo(i.id - GO0); }
  sure = false; applySet();
}
// A finger through the board presses what is there; it stays on the glass and slides what can be slid
void Game::pokeSettings(float dt) {
  // the display is fixed to your head; with a finger at the settings it stays where it was, unless you turn well away
  if (panelK <= 0) { hudP = in.p; hudQ = in.q; setS = 1; } else { V3 f = in.q * V3{0, 0, -1}; bool still = panels && (setNear[0] || setNear[1]) && dot(f, hudQ * V3{0, 0, -1}) > .94f && len(in.p - hudP) < .12f; float k = still ? 0 : 1 - std::exp(-dt * 22); hudP = mix(hudP, in.p, k); hudQ = slerp(hudQ, in.q, k).unit(); }
  hudAt = head() + q * (hudP - in.p); hudR = (q * hudQ).unit(); V3 ahead = hudR * V3{0, 0, -1}; if (panelK > 0) { Hit c = city.ray(hudAt, ahead, DEEP + .1f); float s = c ? clamp((c.t - .06f) / DEEP, .55f, 1) : 1; setS += (s - setS) * std::min(1.f, dt * 12); } setAt = hudAt + ahead * (DEEP * setS); const Q4& setR = hudR; Q4 inv = setR.inv(); std::vector<Item> all; bool up1 = false;
  for (int h = 0; h < 2; h++) { HandS& H = hs[h]; setNear[h] = false; bool can = panels && panelK >= 1 && in.h[h].ok && !H.climb && !H.hold && !H.fix && !H.own && H.haul < 0 && !p.lines[h].on && !onPhone(h); if (!can) { up1 |= setOn[h]; setOn[h] = false; setH[h] = 1; setSeen[h] = {0, 0, 1}; continue; }
    V3 t = inv * (H.at + tipOf(h) - setAt); float x = t.x * 100 / setS, y = t.y * 100 / setS, up = t.z - .0004f; bool over = std::fabs(x) < HW && std::fabs(y) < HH; setNear[h] = std::fabs(x) < HW + 5 && std::fabs(y) < HH + 6 && up > -.10f && up < .17f; setSeen[h] = {x, y, over ? up : 1}; if (all.empty()) all = items(); auto hit = [&]() -> const Item* { for (auto& i : all) if (i.id != NONE && x > i.x0 && x < i.x1 && y > i.y0 && y < i.y1) return &i; return nullptr; };
    if (!setOn[h]) { if (over && up <= 0 && setH[h] > 0 && setH[h] < .12f) { setOn[h] = true; setId[h] = -1; if (const Item* i = hit()) { Item it = *i; setId[h] = it.id; setTick[h] = (int)(slideAt(it, x) * 20); hap(h, .5f, 16); snd.play("tap", .16f, h ? .25f : -.25f, 1.4f); press(it, x); all = items(); if (!panels) return; } } }
    else if (up > .006f || !over || up < -.10f) { up1 = true; setOn[h] = false; } else for (auto& i : all) if (i.k == Item::SLIDE && i.id == setId[h]) { float v = slideAt(i, x); int n = (int)(v * 20); if (n != setTick[h]) { setTick[h] = n; hap(h, .2f, 10); } if (std::fabs(v - i.f) > .004f) { press(Item(i), x); all = items(); } break; }
    setH[h] = over ? up : 1; if (over && up < 0 && up > -.10f && setOn[h]) { H.at += setR * Z1 * -up; glove[h]->model = M4::trs(H.at, H.worn); } }
  if (up1) saveSet();
}
void Game::drawSettings(Ink& k) const {
  float a = ease(panelK); Col B = BLUE; B.a = 1; auto corner = [](float x0, float y0, float x1, float y1, float c) { return std::vector<P2>{{x0 + c, y0}, {x1 - c, y0}, {x1, y0 + c}, {x1, y1 - c}, {x1 - c, y1}, {x0 + c, y1}, {x0, y1 - c}, {x0, y0 + c}}; }; auto fill = [&](const std::vector<P2>& o, Col c, float kind = 0) { for (size_t i = 1; i + 1 < o.size(); i++) for (P2 p : {o[0], o[i], o[i + 1]}) k.dot(p, kind, p.x, p.y, c); };
  auto body = std::vector<P2>(); for (P2 p : visor()) body.push_back({std::tan(p.x * PI / 180) * 46, std::tan(p.y * PI / 180) * 46});      // the frame's own shape
  for (int kind : {0, (int)Ink::HEX}) for (size_t i = 0; i < body.size(); i++) for (P2 p : {P2{0, 0}, body[i], body[(i + 1) % body.size()]}) k.dot(p, kind, p.x, p.y, al(kind ? B : DARK, (kind ? .10f : .66f) * a)); k.text("SETTINGS", -25.4f, 14.2f, 3.4f, al(PALE, a)); k.line({{-26, 13.1f}, {26, 13.1f}}, .12f, al(B, .6f * a)); k.line({{-13.6f, 12.3f}, {-13.6f, -16.6f}}, .10f, al(B, .4f * a));
  auto near = [&](const Item& i) { float v = 0; for (V3 s : setSeen) if (s.x > i.x0 && s.x < i.x1 && s.y > i.y0 && s.y < i.y1) v = std::max(v, clamp(1 - s.z / .07f, 0, 1)); return v; };
  if (tab == 3) k.text("GO TO", -12, 4.0f, 2.2f, al(B, a));
  for (auto& i : items()) { float n = i.id == NONE ? 0 : near(i), m = (i.y0 + i.y1) / 2, X = i.x0 + 1.1f; auto box = corner(i.x0, i.y0, i.x1, i.y1, .7f); bool push = i.k == Item::PUSH, tab1 = i.k == Item::TAB; if (i.k != Item::TELL) { fill(box, al(tab1 && i.on ? B : push ? B : PALE, (tab1 && i.on ? .42f : push ? .20f : .05f) * a + .16f * n * a)); k.line(box, .11f, al(i.on && push ? WARN : B, (tab1 && !i.on ? .3f : .55f) * a + .45f * n * a), true); } else k.line({{i.x0, i.y0}, {i.x1, i.y0}}, .08f, al(B, .35f * a));
    if (i.k == Item::SHUT) { float cx = (i.x0 + i.x1) / 2; k.line({{cx - .9f, m - .9f}, {cx + .9f, m + .9f}}, .3f, al(PALE, a)); k.line({{cx - .9f, m + .9f}, {cx + .9f, m - .9f}}, .3f, al(PALE, a)); continue; }
    float th = tab1 ? 2.3f : i.k == Item::TELL ? 2.3f : 2.6f, ty = m - th * .30f; if (push) k.text(i.name.c_str(), (i.x0 + i.x1) / 2, ty, th, al(i.on ? WARN : PALE, a), .5f); else k.text(i.name.c_str(), X, ty, th, al(tab1 && !i.on ? B : PALE, a));
    if (i.k == Item::TELL) k.text(i.val.c_str(), i.x1 - .8f, ty, 2.5f, al(B, a), 1);
    if (i.k == Item::SWITCH) { float x1 = i.x1 - 1.2f, x0 = x1 - 5.4f; auto s = corner(x0, m - 1.35f, x1, m + 1.35f, .9f); fill(s, al(i.on ? B : DARK, (i.on ? .85f : .8f) * a)); k.line(s, .13f, al(i.on ? PALE : B, .8f * a), true); float c = i.on ? x1 - 1.45f : x0 + 1.45f; fill(corner(c - 1, m - 1, c + 1, m + 1, .6f), al(PALE, (i.on ? 1 : .6f) * a)); k.text(i.on ? "ON" : "OFF", x0 - .8f, ty, 2.3f, al(i.on ? B : PALE, (i.on ? 1 : .6f) * a), 1); }
    if (i.k == Item::PICK) { float x0 = 3, x1 = i.x1 - 1.4f; k.line({{x0 + 1, m + 1}, {x0, m}, {x0 + 1, m - 1}}, .28f, al(B, a)); k.line({{x1 - 1, m + 1}, {x1, m}, {x1 - 1, m - 1}}, .28f, al(B, a)); k.text(i.val.c_str(), (x0 + x1) / 2, ty, 2.6f, al(B, a), .5f); }
    if (i.k == Item::SLIDE) { float x0 = 2.5f, x1 = i.x1 - 7.2f, x = x0 + (x1 - x0) * i.f; fill(corner(x0, m - .4f, x1, m + .4f, .3f), al(B, .25f * a)); if (i.f > .03f) fill(corner(x0, m - .4f, x, m + .4f, .3f), al(B, a)); fill(corner(x - .75f, m - 1.4f, x + .75f, m + 1.4f, .5f), al(PALE, a)); k.text(i.val.c_str(), i.x1 - .8f, ty, 2.3f, al(PALE, a), 1); }
    if (i.k == Item::SWATCH) for (int c = 0; c < 6; c++) { float x = 3.8f + c * 4, r = 1.45f; auto s = corner(x - r, m - r, x + r, m + r, .7f); fill(s, al(TINTS[c], a)); if (c == set.tint) k.line(corner(x - r - .5f, m - r - .5f, x + r + .5f, m + r + .5f, .9f), .2f, al(PALE, a), true); } }
  // where your finger will land
  for (V3 s : setSeen) if (s.z < .09f) { float r = .45f + std::max(0.f, s.z) * 22, v = clamp(1 - s.z / .09f, 0, 1); std::vector<P2> o; for (int i = 0; i < 20; i++) o.push_back({s.x + std::cos(i * PI / 10) * r, s.y + std::sin(i * PI / 10) * r}); k.line(o, .16f, al(PALE, v * a), true); }
}
void Game::applySet() {
  snd.master = std::pow(set.game, 1.7f); proto.rays = set.rays; p.assist = set.hops; proto.light(w, set.day);
}
void Game::saveSet() {
  if (cacheDir().empty()) return; if (FILE* f = fopen((cacheDir() + "/settings.txt").c_str(), "w")) { fprintf(f, "1 %d %d %d %d %d %d %d %d %.3f %.3f %.3f %.3f %d %d %d %d %d\n", set.turnWay, set.turnBy, set.tint, set.day, set.rings, set.speed, set.fps, showText, set.shake, set.light, set.game, set.wind, set.music, set.rays, set.hops, set.combos, set.hz); fclose(f); } if (FILE* f = fopen((cacheDir() + "/loud.txt").c_str(), "w")) { fprintf(f, "%.3f\n", loud); fclose(f); }
}
void Game::loadSet() {
  if (FILE* f = cacheDir().empty() ? nullptr : fopen((cacheDir() + "/settings.txt").c_str(), "r")) { int v, i[8]; float x[4]; if (fscanf(f, "%d %d %d %d %d %d %d %d %d %f %f %f %f", &v, i, i + 1, i + 2, i + 3, i + 4, i + 5, i + 6, i + 7, x, x + 1, x + 2, x + 3) == 13 && v == 1) { set.turnWay = i[0] == 1; set.turnBy = std::max(0, std::min(3, i[1])); set.tint = std::max(0, std::min(5, i[2])); set.day = std::max(0, std::min(2, i[3])); set.rings = i[4]; set.speed = i[5]; set.fps = i[6]; showText = i[7]; float* o[] = {&set.shake, &set.light, &set.game, &set.wind}; for (int k = 0; k < 4; k++) *o[k] = x[k] >= 0 && x[k] <= 1 ? x[k] : 1; if (int m; fscanf(f, "%d", &m) == 1) set.music = m; if (int m; fscanf(f, "%d", &m) == 1) set.rays = m; if (int a, b, c; fscanf(f, "%d %d %d", &a, &b, &c) == 3) { set.hops = a; set.combos = b; set.hz = std::max(0, std::min(2, c)); } } fclose(f); } applySet();
}
