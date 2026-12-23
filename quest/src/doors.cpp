#include "doors.h"
static float c1(float v, float a, float b) { return std::max(a, std::min(b, v)); }
void Door::start(City& c, int n, const float* d) { city = &c; i = n; x = d[0] + .05f; w = d[1] - d[0] - .1f; b0 = d[2]; b1 = d[3]; y0 = b0 + .33f; y1 = b1 - .02f; z = d[4]; o = (int)d[5]; hy = y0 + .98f; hs = w - .17f; bs = w - .09f; by = hy + .2f; }
float Door::gap(float D, float r) const { float g = r + .025f; if (D * D <= w * w + g * g) return std::asin(std::min(1.f, g / std::max(D, 1e-3f))); return D < w + g ? std::acos(c1((D * D + w * w - g * g) / (2 * D * w), -1, 1)) : 0; }
void Door::lock() { if (!locked && !shut) return; locked = !locked; on("latch", .9f); }
void Door::unlatch() { if (!locked && shut) { shut = false; on("latch", .7f); } }
bool Door::grab(int id, V3 p, float r) {
  float c = std::cos(a), n = std::sin(a), dx = p.x - x, dz = p.z - z, s = dx * c - dz * n, t = dx * n + dz * c, sd = t >= 0 ? 1 : -1, L = len3(s - hs, p.y - hy, t - sd * .085f), T = len3(s - bs, p.y - by, t - sd * .06f);
  if (T < .13f && T < L && shut) { held = id; kk = BOLT; ks = bs; kt0 = sd * .06f; ky = by; roll = r; kt = 0; done = false; return true; } if (L < .18f) { kk = LEVER; ks = hs; kt0 = sd * .085f; ky = hy; } else if (!shut && std::fabs(a) > .12f && std::fabs(s - w) < .13f && std::fabs(t) < .13f && p.y > y0 && p.y < y1) { kk = EDGE; ks = w; kt0 = 0; ky = p.y; } else return false;
  if (locked) on("knock", .6f); unlatch(); held = id; float D, f; polar(p.x, p.z, D, f); off = wrap(a - f); want = a; return true;
}
bool Door::hold(int id, V3 p, float r) {
  if (held != id) return false; if (kk == BOLT) { if (!done && std::fabs(wrap(r - roll)) > .5f) { done = true; lock(); } return len3(p.x - x - ks, p.y - ky, p.z - z - kt0) < .35f; } V3 g = at(ks, kt0); if (len3(p.x - g.x, p.y - ky, p.z - g.z) > .6f) return false; float D, f; polar(p.x, p.z, D, f); float q = wrap(f + off); if (std::fabs(a) < .03f && std::fabs(q) > .04f) dir = sgn(q); want = dir * c1(q * dir, -.1f, max + .1f); return true;
}
void Door::release(int id) { if (held != id) return; if (kk == BOLT && !done && kt < .6f) lock(); held = -1; }
Hold3 Door::grip() const { V3 g = at(ks, kt0); g.y = ky; float c = std::cos(a), n = std::sin(a), s = sgn(kt0); if (kk == BOLT) { float q = bolt * 1.57f; return {g, {std::sin(q), std::cos(q), 0}, {0, 0, s}}; } if (kk == EDGE) return {g, {0, 1, 0}, {c, 0, -n}}; { float t = lever * .62f; g = at(ks + .08f * (1 - std::cos(t)), kt0); g.y = ky - .08f * std::sin(t); return {g, {std::cos(t) * c, std::sin(t), -std::cos(t) * n}, {n * s, 0, c * s}}; } }
// an open palm against the leaf pushes it
bool Door::touch(int id, V3 p, float dt, V3 hv, V3& to, V3& nn) {
  float& m = face[id]; if (p.y < y0 || p.y > y1) { m = 0; return false; } if (shut) { m = 0; float s = p.x - x; if (!locked && s > .35f && s < w && p.z > z - .05f && p.z < z + .2f && hv.z < -1.5f) { dir = 1; unlatch(); v = std::min(2.6f, -hv.z * .9f); } return false; }
  float D, f; polar(p.x, p.z, D, f); float e = wrap(a - f), G = gap(D, .045f); if (!G || D < .12f || std::fabs(e) > .9f) { m = 0; return false; } if (!m) m = e >= 0 ? 1 : -1; if (m * e >= G) return false; palm = .25f; push(f + m * G, dt, 7); float q = a - m * gap(D, .045f); to = {x + D * std::cos(q), p.y, z - D * std::sin(q)}; nn = {m * std::sin(a), 0, m * std::cos(a)}; return true;
}
void Door::push(float to, float dt, float top) { float A = dir * c1(to * dir, 0, max), d = A - a; a = A; float q = c1(d / std::max(dt, .004f), -top, top); if (std::fabs(q) > std::fabs(v) || q * v < 0) v = q; }
void Door::body(Player& p, float dt) {
  if (shut || p.stuck || p.pos.y > y1 || p.pos.y + p.bodyL < y0 - .3f) return; const float r = .2f; float D, f; polar(p.pos.x, p.pos.z, D, f); if (D < .05f) return; float e = wrap(a - f), G = gap(D, r); if (!G || std::fabs(e) >= G) return; float s = e >= 0 ? 1 : -1;
  auto slide = [&](float most) { float q = a - s * G, X = x + D * std::cos(q) - p.pos.x, Z = z - D * std::sin(q) - p.pos.z, L = std::hypot(X, Z); if (L < 1e-4f) return; float k = std::min(1.f, most / L); p.nudge({X * k, 0, Z * k}); polar(p.pos.x, p.pos.z, D, f); e = wrap(a - f); G = gap(D, r); };
  if (held >= 0) { slide(3.2f * dt); if (!G || s * e >= G - .004f) return; } push(f + s * G, dt, 4); e = wrap(a - f); if (s * e < G - .004f) slide(1);
}
void Door::update(float dt, Player& p) {
  float was = a; kt += dt; palm = std::max(0.f, palm - dt); bolt += ((locked ? 1 : 0) - bolt) * std::min(1.f, dt * 18); if (shut && !locked && held >= 0 && kk == LEVER) unlatch();
  if (!shut) {
    if (held >= 0) v += (c1((want - a) * 20, -7, 7) - v) * std::min(1.f, dt * 22); else { v *= std::exp(-dt * 1.5f); v -= sgn(v) * std::min(std::fabs(v), dt * .35f); if (std::fabs(a) < .3f && std::fabs(v) < .9f) { bool close = palm > 0; if (!close && p.pos.y <= y1 && p.pos.y + p.bodyL >= y0 - .3f) { float D, f; polar(p.pos.x, p.pos.z, D, f); close = D < w + .2f && std::fabs(wrap(a - f)) < gap(D, .24f); } if (!close) v -= dir * dt * 1.6f; } }
    a += v * dt; float q = dir; if (a * q > max) { if (v * q > 1.2f) on("knock", std::min(1.f, v * q / 5)); a = max * q; v *= -.22f; } body(p, dt);
    if (held < 0 && (a * q <= 0 || (a * q < .035f && v * q <= .05f))) { float hit = std::min(1.f, .35f + std::fabs(v) / 5); a = v = 0; shut = true; on("door", hit); } else if (a * q < 0) { a = 0; if (v * q < 0) v = 0; } if (std::fabs(a - was) > .001f && (crk -= std::fabs(a - was)) < 0) { crk = .5f; if (std::fabs(v) < 2.2f) on("creak", .5f); }
  }
  lever += ((held >= 0 && kk == LEVER ? 1 : 0) - lever) * std::min(1.f, dt * 16); if (opened == shut) { opened = !shut; float* b = const_cast<float*>(city->cb) + o; b[1] = opened ? -60 : b0; b[4] = opened ? -59 : b1; }
}
void Sash::start(City& c, int n, const float* q) { city = &c; i = n; x0 = q[0]; x1 = q[1]; y0 = q[2]; y1 = q[3]; z = q[4]; o = (int)q[6]; h = (y1 - y0) / 2 + .03f; lift = h - .07f; }
void Sash::lock() { if (!locked && a > .02f) return; locked = !locked; if (locked) { a = v = 0; goal = -1; } on("latch", .6f); }
bool Sash::grab(int id, V3 p, float r) { if (a < .02f && p.z < z + .02f && len3(p.x - cx(), p.y - cy(), p.z - z + .05f) < .14f) { held = id; rail = false; roll = r; kt = 0; done = false; return true; } if (!(p.x > x0 - .04f && p.x < x1 + .04f && std::fabs(p.y - bar()) < .15f && std::fabs(p.z - z) < .2f)) return false; rail = true; if (locked) on("knock", .5f); goal = -1; held = id; off = p.y - a * lift; side = p.z >= z ? 1 : -1; gx = c1(p.x, x0 + .1f, x1 - .1f); want = a; return true; }
bool Sash::hold(int id, V3 p, float r) { if (held != id) return false; if (!rail) { if (!done && std::fabs(wrap(r - roll)) > .5f) { done = true; lock(); } return len3(p.x - cx(), p.y - cy(), p.z - z) < .35f; } want = c1((p.y - off) / lift, -.05f, 1.05f); return len3(p.x - gx, p.y - off - a * lift, p.z - z) < .6f; }
void Sash::release(int id) { if (held != id) return; if (!rail && !done && kt < .6f) lock(); held = -1; }
Hold3 Sash::grip() const { if (!rail) { float t = bolt * 1.57f; return {{cx(), cy() + .012f, z - .035f}, {std::cos(t), 0, std::sin(t)}, {0, .5f, -.866f}}; } return {{gx, bar() + .01f, z - .028f + side * .045f}, {1, 0, 0}, {0, 0, side}}; }
void Sash::update(float dt, const Player& p) {
  float was = a; kt += dt; bolt += ((locked ? 1 : 0) - bolt) * std::min(1.f, dt * 18); if (locked) { a = v = 0; goal = -1; } else if (held >= 0 && rail) v += (c1((want - a) * 18, -5, 5) - v) * std::min(1.f, dt * 24); else if (goal >= 0) { float d = goal - a; v += (c1(d * 7, -2.4f, 2.4f) - v) * std::min(1.f, dt * 9); if (std::fabs(d) < .008f) { a = goal; goal = -1; v = 0; } } else { v *= std::exp(-dt * 7); if (std::fabs(v) < .03f) v = 0; if (a > .88f && a < 1) goal = 1; }
  a += v * dt; if (a < was && std::fabs(p.pos.z - z) < .55f && p.pos.x > x0 - .3f && p.pos.x < x1 + .3f && p.pos.y + p.bodyL > y0 + .05f && p.pos.y < y1 && was > .9f) { a = std::max(.9f, a); v = 0; } if (a > 1) { if (v > .6f) on("knock", std::min(1.f, v / 3)); a = 1; v = 0; } if (a < 0) { if (v < -.6f) on("knock", std::min(1.f, -v / 3)); a = 0; v = 0; }
  if (std::fabs(a - was) > .0005f && (rub -= std::fabs(a - was)) < 0) { rub = .16f; on("rub", std::min(1.f, .25f + std::fabs(v) * .3f)); } if (std::fabs(a - sent) > .004f || ((a == 0 || a == 1) && sent != a)) { sent = a; const_cast<float*>(city->cb)[o + 1] = y0 + (y1 - y0) * .53f * a; }
}
