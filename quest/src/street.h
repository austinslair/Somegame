// What stands in the streets of Manhattan and Queens: lamps, traffic lights, hydrants, trees; the bridge over the river; the houses on the other side of it; and the papers the wind takes along
#pragma once
#include <memory>
#include "beside.h"
#include "wheel.h"
#include <array>
#include <functional>
#include "city.h"
#include "map.h"
#include "metro.h"
#include "math.h"
#include "world.h"
// what a lamp overhead gives to a spot at night: p where, n which way it looks
#define SHOPIN "mediump vec3 shopin(highp vec2 o,mediump vec3 d,mediump float st,mediump vec3 li,highp float D){highp float z=max(d.z,.05),tz=3.4/z,tx=(d.x>0.?6.4-o.x:o.x)/max(abs(d.x),1e-3),ty=(d.y>0.?2.8-min(o.y,2.75):o.y)/max(abs(d.y),1e-3),t=min(tz,min(tx,ty));highp vec3 q=vec3(o,0.)+d*t;highp vec2 fw=fwidth(o)*160.;mediump float l0=.5*log2(max(fw.x*fw.y,1e-4)),lod=max(l0+log2(1.+t/D),0.);mediump vec3 c;mediump float dim=1./(1.+.035*t*t);highp vec2 u=vec2(q.x/6.4,q.y/2.8);if(t==tx)u.x=q.z/6.4*.66+(d.x>0.?.03:.63);else if(t==ty)u.y=.30;u=clamp(u,vec2(.004),vec2(.996,.985));c=textureLod(uShop,vec3(u.x,.503+.494*u.y,st),t==ty?max(lod,3.):lod).rgb;if(t==ty){if(q.y<1.4){highp vec2 b=abs(fract(q.xz*vec2(2.5,2.5))-.5);c=vec3(.17,.115,.075)*(.85+.3*step(.0,(fract(q.x*1.25)-.5)*(fract(q.z*1.25)-.5)))*(1.-.4*smoothstep(.47,.5,max(b.x,b.y))*step(lod,2.5))+c*.22;}else{highp vec2 b=abs(fract(vec2(q.x/1.6,q.z/1.7))-.5);c=vec3(.40,.36,.29)+vec3(1.9,1.6,1.15)*(1.-smoothstep(.10,.16,length(b*vec2(1.6,1.7))));}}else if(t==tx)c*=.75;c*=.45+.75*dim;highp vec2 f=o+d.xy*(.50/z);if(f.x>.02&&f.x<6.38&&f.y>0.){mediump vec4 a=textureLod(uShop,vec3(f.x/6.4,.004+.492*clamp(f.y/2.8,0.,1.),st),max(l0,0.));c=c*(1.-a.a)+a.rgb*(1.+li*.55);}return c;}\n"      // a shop behind its window: the room, and what stands on show in front of it (tools/shops/shops.py)
#define ROOMIN "uniform mediump sampler2DArray uRoom;\n" R"(
// a room behind its window (tools/rooms: thirteen of them, furnished and lit there). o: where on the glass, metres from the lower left of the room, d: the way you look (z: into the room), W: how wide it is, kind: which, on: how bright its lamps are, day: the light outside, px: metres a dot of the screen covers, D: how far off you are
mediump vec3 roomin(highp vec2 o,highp vec3 d,highp float W,mediump float kind,bool turned,mediump float on,mediump vec3 day,highp float px,highp float D){
const highp float H=3.;highp float Z=kind>11.5?3.4:kind>7.5?6.4:4.2;if(turned){o.x=W-o.x;d.x=-d.x;}o=clamp(o,vec2(.002),vec2(W,H)-.002);d.z=max(d.z,.02);
highp float s=min(Z/d.z,min((d.x>0.?W-o.x:o.x)/max(abs(d.x),1e-4),(d.y>0.?H-o.y:o.y)/max(abs(d.y),1e-4))),lo=0.;mediump float lit=step(.02,on),l=kind+13.*(1.-lit);mediump vec4 t=vec4(0.);
// the picture was taken Z metres before the window; its last channel says how far in each dot lies, so what stands in the room is met where it is
#define SEEN(s_) {highp vec3 q=vec3(o,0.)+d*(s_);highp float k=Z/(Z+q.z);highp vec2 u=(q.xy/vec2(W,H)-.5)*k;t=textureLod(uRoom,vec3(u.x+.5,.5-u.y,l),max(log2(px*(1.+q.z/max(D,.4))*1024.*k/W)-.25,0.));}
SEEN(s);highp float z=t.a*Z;if(px<.02)for(int i=0;i<4;i++){highp float e=.04+(Z+s*d.z)*(Z+s*d.z)*.0045/Z;if(z>s*d.z-e)break;highp float n=clamp(z/d.z,mix(lo,s,.12),mix(lo,s,.9));mediump vec4 was=t;SEEN(n);if(t.a*Z>n*d.z+e){lo=n;t=was;z=mix(n,s,.5)*d.z;}else{s=n;z=t.a*Z;}}      // e: a dot of the picture lies up to that much deeper than the next one, the further in the more. Without it a bare ceiling counts as something that stands in the way

return t.rgb*(lit>.5?vec3(on*1.55)+day*.25:day*1.05);}
)"
#define LAMPS "uniform mediump sampler2D uLamps;mediump vec2 glow(highp vec3 p,mediump vec3 n){highp vec4 w=texture(uLamps,vec2((p.x+1000.)/3744.,(p.z+1264.)/4064.));highp float h=p.y-w.y*63.75,up=8.6-h;highp vec2 l=(w.zw-.50196)*51.8;highp float d2=dot(l,l),b=d2+up*up+1.5;mediump float to=max(dot(n,vec3(l.x,up,l.y))*inversesqrt(b),0.),near_=min(sqrt(74.+d2)*.1163*(75.5+d2)/b,1.7);highp vec2 q=abs(p.xz-vec2(-135.,337.5))-vec2(50.,58.);mediump float sq=clamp(1.-max(q.x,q.y)*.038,0.,1.)*clamp(1.15-p.y*.013,0.,1.);return vec2(sq*sq*mix(.12,.46,uNight)*(.75+.25*n.y),w.x*w.x*mix(.9,3.1,uNight)*(to*near_*smoothstep(11.5,4.5,h)+(.17+.05*n.y)*smoothstep(15.,2.,h))*step(-2.,h));}      // w: how bright it is on the ground, how high the ground is, and which way the lamps stand from there (l). to: how much a side is turned to them, near_: how much closer than the ground it is. Above the lamps only what the street sends back\n" "mediump vec3 lamplit(highp vec3 p,mediump vec2 g){mediump float hue=.5+.5*sin(p.x*.055+p.z*.083+p.y*.05);return mix(vec3(.95,.42,.50),vec3(.36,.58,1.),hue)*g.x+vec3(1.,.74,.47)*g.y;}mediump vec3 lamps(highp vec3 p,mediump vec3 n){if(uNight<.02&&uSun.y>.4)return vec3(0.);return lamplit(p,glow(p,n));}\n"
struct Street {
  enum { LAMP, SIGNAL, HYDRANT, MAILBOX, BASKET, TREE, TALLTREE, SPAN, TOWER, JOINT, RAIL, ROW, FRAME, SEMI, POLE, WIRES, FENCE, ROW2, FRAME2, SEMI2, TUDOR, TUDOR2, HEDGE, BIN, BOARDS, RIG, TABLE, BALL, EL, STOP, STAIR, CHURCH, COURT, DINER, BAY, ROOFDOOR, DOCK, STEPS, WHEEL, TANK, STACK, LIGHTS, GATE, ESCAPE, ESCLOW, ESCTOP, QUAY, BULK, ROCKS, PILE, DOCKSIDE, HANDRAIL, TREE2, TALLTREE2, BENCH, TROUGH, PENT, CHILLER, SHELTER, KIOSK, CART, BIKES, BOXES, GRATE, BACKDOOR, COPPER, SCREEN, SPIRE, SKYLIGHT, SOLAR, DUCTS, DISHES, PERGOLA, COOLTOWER, COOP, CHIMNEYS, FRUIT, CAFE, PLANTER, PILLAR, METER, BAGS, WORKS, TRAIN, PLAT, PEND, ROOM, BEND, RSPAN, RGATE, STOPEND, DOORS, SECTOR, CABIN, LOUNGE, DRIVE, NEEDLE, SHOPS, FLATA, FLATB, CORNER, WARE, SAW, AUTOS, FIRE, HUT, HOME, HOMEIN, HOMEBITS, HOMEPANE, CROOK, SPINNER, NEWSRACK, WIFI, STANDPIPE, STEELSEAT, SANDWICH, ICEBOX, VENDING, ARMILLARY, BANDSHELL, OBELISK, LIGHTHOUSE, TALLSHIP, OUTCROP, TULIPS, PARKWALL, PLAYGROUND, BOWBRIDGE, GAZEBO, CASTLE, ROWBOAT, FERN, KEEP, IVY, TALLRIG, GARAGE, SUBBAY, SUBHALL, SUBNAME, SUBMAP, SUBTUN, SUBEND, KINDS };
  static constexpr float RINGH = 8.9f, RINGR = 1.25f;      // the ring of the mast you whirl round: how high, how wide
  static constexpr float SHORE = 1244, SIDE = 376, UP0 = 552, UP1 = 702, DOWN0 = 1182, DOWN1 = 1332, DECK = 18, HALF = 80, TRUSS = 10.2f;      // of the first bridge, along x: the bank, where the road climbs and comes down again, how high it runs; half of what one tower carries, and how far to the side its walls of steel stand
  static constexpr float ESCX = 2.45f, ESCZ = 1.10f, ESC0 = .54f;      // a fire escape: half as wide as this, how far out, how high its first landing is above the two storeys it belongs to
  void parkland(World& w); Obj* fly = nullptr; void shoot(World& w); Obj* crowd[4] = {}; bool shot = false;      // far.inc: the trees a good way off
  float dry = -99;      // how high the roof over your head is; far below you when there is none
  static float top(float x) { return 11 + 31 * std::pow(std::max(0.f, 1 - x / HALF), 1.7f); }      // how high the steel stands above the road, x metres from a tower
  static float road(float x, float z = 0) { const auto* s = Map::span(x, z); return s ? s->road(x) : 0; }
  struct Put { V3 p; int k; float a; V3 c{1, 1, 1}; float s = 0, big = 1, wide = 1; };      // a: which way it looks (its front is +z, an arm +x), c: its paint, s: how steep it lies, big: how big
  struct Hard { V3 lo, hi; int who; float code; int only = 0; };      // what you can touch of it. code: as in Proto::fronts. only, for trains: 1 the driver's room before, 2 seats in its place, 3 and 4 the same behind, 5 the sliding doors
#ifndef __ANDROID__
  static void bake(const char* file);      // the light in the player's home (home.inc)
#endif
  std::vector<V3> spill;      // where shops light the pavement
  Beside::Job looking;
  float leafy = 0;      // how much of a tree there is near you
  std::vector<Put> puts; static const std::vector<Hard>& hard(int k); void glow(World& w);
  void put(World& w, std::vector<uint8_t>& geo); void start(World& w); void update(World& w, V3 eye); void wheels(World& w, const Wheel& m, V3 eye); void trains(World& w, const Metro& m, V3 eye); struct Lot { int strip, g, l, put; }; void casters(World& w, V3 u, V3 c, float R, float u0, float u1, int strips, bool far, std::vector<Lot>& out) const; void cast(World& w, const Lot* a, const Lot* b, GLuint buf) const;      // casters: which of them throw a shadow in which strip of the map; cast: draws them there
  // papers: up to N of them round you
  struct Sheet { V3 p, v, w; Q4 q; int look = 0; float ph = 0, floor = 0, curl = 0; bool on = false, down = false; }; static constexpr int N = 9; Sheet sheets[N]; void blow(World& w, City& c, V3 eye, V3 going, float dt, float& rustle);
  // what else the wind moves: steam, streaks of dust, a whirl of leaves, washing on lines, and the pigeons, who only mind you
  struct Line { V3 a, b; float seed; }; std::vector<Line> lines; struct Bird { V3 p, v; float yaw = 0, open = 0, ph = 0, wait = 0, nod = 0, t = 0, floor = 0, turn_ = 0, to = 0, pace = 0, go = 0, walk = 0; int flock = -1; bool up = false; }; static constexpr int BIRDS = 21, FLOCK = 7; Bird birds[BIRDS]; struct Roost { V3 p; float r, till = 0; }; std::vector<Roost> roosts; int home[BIRDS / FLOCK] = {-1, -1, -1}; float flutter = 0, look = 0;      // flutter: how near you birds take off
  void windy(World& w, City& c, V3 eye, V3 going, float dt);
  // grass near you (lawn: whether a spot is one), and the nets of the courts (basket: a ball meets them)
  std::function<bool(float, float)> lawn; struct Sod { int x, z; float y; }; std::vector<Sod> sod; struct Net { V3 p; float t = 9, k = 0; V3 d; }; std::vector<Net> nets; std::vector<Put> stalls; void turf(World& w, City& c, V3 eye, float dt); float basket(V3 p, V3& v, float dt);
private: Obj *steam = nullptr, *streak[3] = {}, *whirl = nullptr, *drops[2] = {}, *splash = nullptr, *wash = nullptr, *dove = nullptr, *glass = nullptr, *blade[2] = {}, *hoop = nullptr; float sell = 3; std::vector<float> hit; float wantHit = 0; int nextHit = 0; V3 fell, whirlP, blown, steamed{1e9f, 0, 0}; float whirlT = 9, whirlK = 0, run = 0; std::vector<std::vector<int>> cells; std::vector<int> far_; Obj *obj[KINDS][3] = {}, *leaf[5][3] = {}, *paper = nullptr, *halo = nullptr, *torn = nullptr, *foot = nullptr; V3 at{1e9f, 0, 0}, gone; std::vector<const Put*> vents; struct Seen; std::shared_ptr<Seen> seen_; void look_(Seen& r) const; void show(World& w, Seen& r); uint32_t dice = 5; int turn = 0; float rnd() { dice = dice * 1664525u + 1013904223u; return (dice >> 8) / 16777216.f; }
};
