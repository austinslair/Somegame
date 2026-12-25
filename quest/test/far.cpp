// One headset's network part by itself, for the test with make-believe houses and routers (far.sh). usage: far <name> <seconds> <file with the friend's code> <file for its own>
#include "../src/lan.h"
#include <cstdio>
#include <cstdlib>
#include <unistd.h>
int main(int c, char** a) {
  Lan l; l.world = 1; l.name = atoi(a[1]); l.start(); if (!l.on) { puts("no socket"); return 1; } l.online(true); float t = 0, met = -1, most = 0; bool told = false; std::string got; int poses = 0;
  for (; t < atof(a[2]); t += .02f) {
    l.pump(t); if (!told && !l.code.empty()) { told = true; if (FILE* f = fopen(a[4], "w")) { fputs(l.code.c_str(), f); fclose(f); } printf("%s: code %s after %.1f s, way %d\n", a[1], l.code.c_str(), t, l.way); }
    if (got.empty() && told && (int)(t * 50) % 10 == 0) if (FILE* f = fopen(a[3], "r")) { char b[40] = {}; if (fgets(b, 40, f)) { std::string s = b; if (s.size() >= Lan::CODE && l.call(s.substr(0, Lan::CODE))) got = s; } fclose(f); }
    if (l.count() && met < 0) { met = t; printf("%s: met after %.1f s, at %s address\n", a[1], t, l.away(*(l.pals[0].on ? &l.pals[0] : &l.pals[1])) ? "a far" : "a home"); } most = std::max(most, (float)l.count()); Snap s; s.t = t; s.root = {t, 1, 2}; if ((int)(t * 50) % 2 == 0) l.send(s); for (auto& p : l.pals) { poses += p.snaps.size(); p.snaps.clear(); } usleep(20000);
  }
  printf("%s: way %d, %d others at the end, %d at most, %d moments received\n", a[1], l.way, l.count(), (int)most, poses); int n = l.count(); l.stop(); usleep(400000); return n ? 0 : 2;
}
