// The map: the whole city from above in one picture, painted once from the lie of the land and the houses. The display in the mask shows a round piece of it, the phone all of it
#pragma once
#include <string>
#include <vector>
#include "world.h"
struct Proto; struct Ink;
// r a house, g a road, b water, a grass: each of them how much of a dot it covers, so its edge can be drawn sharp however near you look
#define CHARTF "uniform sampler2D uM;vec4 chart(vec2 u){vec2 s=u*vec2(1872.,2032.);float w=clamp(max(length(dFdx(s)),length(dFdy(s))),.10,1.);return clamp((texture(uM,u)-.5)/w+.5,0.,1.);}\n"
struct Chart {
  static constexpr int TW = 1872, TH = 2032, W = 560, H = 1204; static constexpr float M = 2;      // dots of the picture and metres to each; the phone's screen
  GLuint map = 0, page = 0; static float u(float x), v(float z);
  struct Spot { V3 p; const char* n; }; std::vector<Spot> names, spots, stops; std::vector<std::vector<V3>> rails;      // the parts of town; places worth a mark; the stations and the line between them
  void bake(const Proto& P); bool ready(); GLuint sheet(); void paint(const Ink& k, int lie, GLuint to);      // sheet: a page to paint on, the size of a phone's screen
  struct See { V3 mid, pos, f; float span; int lie, who; bool follow, hasGoal; V3 goal; std::string goalN; float scale() const { return std::min(wide(lie), high(lie)) / span; } };      // what somebody has on his screen: who: -1 you, otherwise that friend; f: which way they look
  // what you see of it on the phone
  V3 mid; float span = 620, spanTo = 620; bool follow = true, down = false; float px = 0, py = 0; V3 goal; std::string goalN; bool hasGoal = false;      // the middle, how many metres across, goal: the spot you marked
  static void turn(int lie, float& x, float& y) { const float X = x, Y = y; if (lie > 0) x = Y, y = W - X; else if (lie < 0) x = H - Y, y = X; } static float wide(int lie) { return lie ? H : W; } static float high(int lie) { return lie ? W : H; }      // from the glass to the picture as you hold it
  float scale(int lie) const { return std::min(wide(lie), high(lie)) / span; } struct Knob { float x, y, r; int id; }; static std::vector<Knob> knobs(int lie);      // 0 nearer, 1 further, 2 back to you
private: GLuint pr = 0, fb = 0, vao = 0, buf = 0, font = 0;
};
