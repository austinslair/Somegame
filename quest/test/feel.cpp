// The same hands, the same city, the same second-by-second: does the native player end up where the web one does? See feel.mjs
#include "../src/player.h"
#include <cstdio>
#define W(n) void n
int main(int c, char** a) {
  std::vector<float> box; City city; { FILE* f = fopen(a[1], "r"); int n, l; if (!f || fscanf(f, "%d%d", &n, &l) != 2) return 1; box.resize(n); for (auto& v : box) if (fscanf(f, "%f", &v) != 1) return 1; while (l--) { int k; if (fscanf(f, "%d", &k) != 1) return 1; std::vector<V3> P(k); for (auto& q : P) if (fscanf(f, "%f%f", &q.x, &q.z) != 2) return 1; city.land.push_back(P); } fclose(f); } city.set(box.data(), box.size() / 6);
  Player p(city); FILE* f = fopen(a[2], "r"); char op; float dt = 1 / 72.f; In i; while (fscanf(f, " %c", &op) == 1) {
    if (op == 'P') { V3 q, v; int g; if (fscanf(f, "%f%f%f%f%f%f%d", &q.x, &q.y, &q.z, &v.x, &v.y, &v.z, &g) != 7) break; p.place(q); p.vel = v; p.grounded = g; p.tilt({0, 1, 0}, 1.78f); p.air = 1; i = In(); printf("# case\n"); }
    if (op == 'C') { int k; Hit h; V3 o; if (fscanf(f, "%d%f%f%f%f%f%f%f%f%f%f", &k, &h.p.x, &h.p.y, &h.p.z, &h.n.x, &h.n.y, &h.n.z, &h.top, &o.x, &o.y, &o.z) != 11) break; h.ok = true; p.cast(k, h, o); }
    if (op == 'L') { int k; if (fscanf(f, "%d", &k) != 1) break; p.letGo(k); }
    if (op == 'F') { int n, j, g, d; if (fscanf(f, "%d%f%f%d%d%d%f%f%f%f", &n, &i.mx, &i.mz, &j, &g, &d, &i.wind, &i.look3.x, &i.look3.y, &i.look3.z) != 10) break; for (auto& h : i.hands) { h.ok = true; if (fscanf(f, "%f%f%f%f%f%f", &h.o.x, &h.o.y, &h.o.z, &h.v.x, &h.v.y, &h.v.z) != 6) break; } i.dive = d; for (int q = 0; q < n; q++) { i.jump = j && !q; i.glide = g; p.update(dt, i); p.step *= .9f; } printf("%.2f %.2f %.2f %.2f %s\n", p.pos.x, p.pos.y, p.pos.z, p.speed(), p.state); } }
}
