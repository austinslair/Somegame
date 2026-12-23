// The same hands, the same city, the same second-by-second: does the native player end up where the web one does? See feel.mjs
#include "../src/player.h"
#include "../src/files.h"
#include <cstdio>
static std::string dir; std::vector<uint8_t> readFile(const char* n) { std::vector<uint8_t> v; if (FILE* f = fopen((dir + "/" + n).c_str(), "rb")) { fseek(f, 0, SEEK_END); v.resize(ftell(f)); fseek(f, 0, SEEK_SET); if (fread(v.data(), 1, v.size(), f) != v.size()) v.clear(); fclose(f); } return v; } std::string cacheDir() { return ""; }
#define W(n) void n
int main(int c, char** a) {
  dir = a[1]; World w; w.dat = readFile("dat.bin"); auto t = readFile("world.txt"); t.push_back(0); for (char* s = strtok((char*)t.data(), "\n"); s; s = strtok(nullptr, "\n")) if (*s == 'D') { char n[40], k; Data d; sscanf(s, "D %39s %d %d %d %c", n, &d.off, &d.n, &d.w, &k); d.t = k; w.data[n] = d; }
  City city; city.load(w); Player p(city); FILE* f = fopen(a[2], "r"); char op; float dt = 1 / 72.f; In i; while (fscanf(f, " %c", &op) == 1) {
    if (op == 'P') { V3 q, v; int g; if (fscanf(f, "%f%f%f%f%f%f%d", &q.x, &q.y, &q.z, &v.x, &v.y, &v.z, &g) != 7) break; p.place(q); p.vel = v; p.grounded = g; p.tilt({0, 1, 0}, 1.78f); p.air = 1; i = In(); printf("# case\n"); }
    if (op == 'C') { int k; Hit h; V3 o; if (fscanf(f, "%d%f%f%f%f%f%f%f%f%f%f", &k, &h.p.x, &h.p.y, &h.p.z, &h.n.x, &h.n.y, &h.n.z, &h.top, &o.x, &o.y, &o.z) != 11) break; h.ok = true; p.cast(k, h, o); }
    if (op == 'L') { int k; if (fscanf(f, "%d", &k) != 1) break; p.letGo(k); }
    if (op == 'F') { int n, j, g, d; if (fscanf(f, "%d%f%f%d%d%d%f%f%f%f", &n, &i.mx, &i.mz, &j, &g, &d, &i.wind, &i.look3.x, &i.look3.y, &i.look3.z) != 10) break; for (auto& h : i.hands) { h.ok = true; if (fscanf(f, "%f%f%f%f%f%f", &h.o.x, &h.o.y, &h.o.z, &h.v.x, &h.v.y, &h.v.z) != 6) break; } i.dive = d; for (int q = 0; q < n; q++) { i.jump = j && !q; i.glide = g; p.update(dt, i); p.step *= .9f; } printf("%.2f %.2f %.2f %.2f %s\n", p.pos.x, p.pos.y, p.pos.z, p.speed(), p.state); } }
}
