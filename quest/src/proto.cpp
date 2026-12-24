#include "proto.h"
#include "files.h"
#include <cstring>
using std::string;
static const V3 GREY{.15f, .16f, .175f}, PALE{.27f, .27f, .265f}, DARK{.06f, .068f, .08f}, ORANGE{.62f, .17f, .02f}, BLUE{.035f, .11f, .24f}, TEAL{.025f, .15f, .14f}, SAND{.27f, .185f, .1f};
constexpr float AVE = 90, STR = 75, BW = 33, BD = 28.5f;   // avenues every 90 m, streets every 75; half a block, so avenues are 24 m wide and streets 18

// ------------------------------------------------------------------ the plan
void Proto::add(float x0, float x1, float y0, float y1, float z0, float z1, V3 col) { all.push_back({{(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2}, {x1 - x0, y1 - y0, z1 - z0}, col, 0, 0}); for (float v : {x0, y0, z0, x1, y1, z1}) solid.push_back(v); }
// one building: walls, perhaps a narrower top, a parapet round each roof, and something standing on it
void Proto::house(float x0, float x1, float z0, float z1, float h, V3 col) {
  float y = 0; int tiers = h > 95 ? 3 : h > 50 && rnd() < .6f ? 2 : 1; for (int t = 0; t < tiers; t++) {
    float top = t == tiers - 1 ? h : y + (h - y) * (.5f + .15f * rnd()); add(x0, x1, y, top, z0, z1, col); const float w = .4f, k = 1; V3 rim = col * .55f;
    add(x0, x1, top, top + k, z0, z0 + w, rim); add(x0, x1, top, top + k, z1 - w, z1, rim); add(x0, x0 + w, top, top + k, z0 + w, z1 - w, rim); add(x1 - w, x1, top, top + k, z0 + w, z1 - w, rim);
    y = top; float in = std::min(6.f, std::min(x1 - x0, z1 - z0) * .17f); if (t < tiers - 1) { x0 += in; x1 -= in; z0 += in; z1 -= in; } }
  float cx = mix(x0, x1, .35f + .3f * rnd()), cz = mix(z0, z1, .35f + .3f * rnd()), r = std::min(x1 - x0, z1 - z0) * .14f; add(cx - r, cx + r, y, y + 3.2f, cz - r, cz + r, DARK); if (h > 95) add(cx - .3f, cx + .3f, y + 3.2f, y + 22, cz - .3f, cz + .3f, ORANGE);   // a mast to web round
}
void Proto::block(float cx, float cz, int i, int j) {
  float d = std::hypot(cx, cz) / 560, x0 = cx - BW, x1 = cx + BW, z0 = cz - BD, z1 = cz + BD; auto H = [&] { return std::round(22 + (1 - std::min(1.f, d)) * 75 * (.45f + .55f * rnd()) + 28 * rnd()); }; static const V3 C[] = {GREY, PALE, SAND, GREY, BLUE, PALE, TEAL}; auto col = [&] { return C[(int)(rnd() * 6.99f)]; };
  if (i == 1 && j == 0) { // the tall one: you can see it from everywhere
    float in = 0; float y[] = {0, 40, 95, 150, 200, 240}; for (int t = 0; t < 5; t++) { add(x0 + in, x1 - in, y[t], y[t + 1], z0 + in, z1 - in, t & 1 ? PALE : GREY); in += 4.5f; } add(cx - .6f, cx + .6f, 240, 285, cz - .6f, cz + .6f, ORANGE); return; }
  switch ((int)(rnd() * 5)) {
    case 0: house(x0, x1, z0, z1, H(), col()); break;                                                                                   // the whole block
    case 1: { float m = cx + (rnd() - .5f) * 16; house(x0, m - 3, z0, z1, H(), col()); house(m + 3, x1, z0, z1, H(), col()); break; }       // two with an alley between
    case 2: { float m = cx + (rnd() - .5f) * 12, n = cz + (rnd() - .5f) * 10; house(x0, m - 2.5f, z0, n - 2.5f, H(), col()); house(m + 2.5f, x1, z0, n - 2.5f, H(), col()); house(x0, m - 2.5f, n + 2.5f, z1, H(), col()); house(m + 2.5f, x1, n + 2.5f, z1, H(), col()); break; }
    case 3: { // a gate: two legs and a slab over them, to swing through
      float h = std::max(55.f, H()), a = std::round(h * .55f); V3 c = col(); add(x0, x0 + 14, 0, a, z0, z1, c); add(x1 - 14, x1, 0, a, z0, z1, c); add(x0, x1, a, h, z0, z1, c); add(cx - 4, cx + 4, h, h + 4, cz - 4, cz + 4, DARK); break; }
    default: { float a = H() * .6f, b = H(); V3 c = col(); house(x0, x1, z0, cz - 6, b, c); house(x0, x0 + 20, cz - 6, z1, std::max(14.f, a), c); break; }   // an L with an open court
  }
}
// Things to hop along, one after the other, from z towards -z: poles, bars across, poles, a beam. big: the long one in the yard, which climbs to a deck
void Proto::row(float x, float z, float y, int n, bool big) {
  auto pole = [&](float dx, float h) { add(x + dx - .17f, x + dx + .17f, 0, h, z - .17f, z + .17f, z - std::floor(z / 5) * 5 > 2.5f ? ORANGE : TEAL); }; auto bar = [&](float h) { for (float s : {-1.3f, 1.3f}) add(x + s - .06f, x + s + .06f, 0, h, z - .06f, z + .06f, DARK); add(x - 1.36f, x + 1.36f, h, h + .1f, z - .05f, z + .05f, ORANGE); };
  for (int k = 0; k < n; k++) { pole(k & 1 ? .45f : -.45f, y + k * .16f); z -= 2.5f; } float h = y + n * .16f + .1f; for (int k = 0; k < (big ? 5 : 3); k++) { bar(h + k * .22f); z -= 2.6f; } h += (big ? 5 : 3) * .22f;
  if (big) { add(x - 2, x + 2, h - .3f, h, z - 3, z, GREY); for (float a : {-1.7f, 1.7f}) for (float b : {-2.7f, -.3f}) add(x + a - .12f, x + a + .12f, 0, h - .3f, z + b - .12f, z + b + .12f, DARK); z -= 5.4f; }
  for (int k = 0; k < n; k++) { pole(k % 3 == 1 ? .7f : k % 3 == 2 ? -.7f : 0, h + (big ? k * .3f : -k * .16f)); z -= big ? 2.9f : 2.6f; } if (big) { h += n * .3f; add(x - 3, x + 3, h - .3f, h, z - 5, z, BLUE); for (float a : {-2.7f, 2.7f}) for (float b : {-4.7f, -.3f}) add(x + a - .15f, x + a + .15f, 0, h - .3f, z + b - .15f, z + b + .15f, DARK); }
}
// The yard in the middle: one of each thing worth testing
void Proto::yard() {
  auto post = [&](float x, float z, float w, float h, V3 c) { add(x - w / 2, x + w / 2, 0, h, z - w / 2, z + w / 2, c); };
  for (float z : {-50.f, 50.f}) { post(-30, z, 1.4f, 34, ORANGE); post(30, z, 1.4f, 34, ORANGE); add(-30.7f, 30.7f, 34, 35.2f, z - .6f, z + .6f, ORANGE); }          // gantries: a beam to swing from
  for (int k = 0; k < 6; k++) post(-70, -40 + k * 16.f, .4f, 8 + k * 4.f, TEAL);                                                                          // poles, each taller
  { float x = 45; for (float h : {.5f, 1.f, 1.5f, 2.f, 3.f, 4.f, 6.f, 9.f}) { add(x, x + 4, 0, h, -24, -20, BLUE); x += 5; } }                                  // steps up
  add(-62, -61, 0, 14, -30, 30, SAND); add(-55, -54, 0, 14, -30, 30, SAND);                                                                               // two walls to run along, and to jump between
  for (float x : {44.f, 54.f}) for (float z : {20.f, 23.f}) add(x - .06f, x + .06f, 0, 2.5f, z - .06f, z + .06f, ORANGE); for (float z : {20.f, 23.f}) add(43.94f, 54.06f, 2.5f, 2.6f, z - .05f, z + .05f, ORANGE); for (int k = 0; k < 9; k++) { float x = 45 + k; add(x - .03f, x + .03f, 2.52f, 2.58f, 20.05f, 22.95f, PALE); }   // bars to hang from
  add(60, 78, 5.6f, 6, 16, 34, GREY); for (float x : {60.f, 77.f}) for (float z : {16.f, 33.f}) add(x, x + 1, 0, 5.6f, z, z + 1, GREY);                              // a deck: tie webs under it, throw things on it
  row(-14, 14, .6f, 7, true);      // a course to hop along, right ahead of where you stand
  add(1.55f, 2.45f, 0, .3f, 20.05f, 20.95f, DARK);   // what the figure in the yard stands on
  auto thing = [&](int k, float x, float z, float y = 0) { for (float v : {(float)k, x, z, y, rnd() * .6f}) loose.push_back(v); };
  for (int k = 0; k < 4; k++) thing(0, 10 + k * 1.6f, 6); thing(0, 11, 8.4f); thing(0, 13.5f, 8.4f); for (int k = 0; k < 3; k++) { thing(1, 18 + k * 1.4f, 6); thing(2, 18 + k * 1.4f, 9); thing(3, 10 + k * 1.2f, 11); thing(4, 14 + k * .8f, 11); thing(5, 18 + k * 1.2f, 12); }
}
void Proto::layout() {
  all.push_back({{0, -3, 0}, {LAND * 2, 6, LAND * 2}, {.12f, .125f, .135f}, 1, 0}); all.push_back({{0, -5, 0}, {12000, 2, 12000}, {.05f, .13f, .17f}, 2, 0});   // the ground and the sea
  yard(); for (int j = -7; j < 7; j++) for (int i = -6; i < 6; i++) { if ((i == 0 || i == -1) && (j == 0 || j == -1)) continue; seed = 7 + (i + 9) * 7919 + (j + 9) * 104729; for (int k = 0; k < 4; k++) rnd(); block((i + .5f) * AVE, (j + .5f) * STR, i, j); if ((i == 0 && j == 2) || ((i * 7 + j * 3) & 3) == 0) row((i + .5f) * AVE + BW + 2, (j + .5f) * STR + 26, .7f, 7, false); }
}

// ------------------------------------------------------------------ how it looks
const char* const HEAD = "#version 300 es\nprecision highp float;\nprecision highp int;\n#define SHADER_TYPE\n";
static const char* BOXV = R"(in vec3 position;in vec3 normal;in vec3 iPos;in vec3 iSize;in vec3 iCol;in vec2 iSty;uniform float uTime;uniform mat4 uLight;uniform mat3 uRV;uniform vec3 uRC;
out vec3 vS;out vec3 vP;out vec3 vL;out vec3 vA;out vec3 vG;flat out vec3 vN;flat out vec3 vC;flat out vec3 vZ;flat out float vW;flat out float vK;
void main(){vP=iPos+position*iSize;vL=position*iSize;vN=normal;vC=iCol;vZ=iSize*.5;vK=iSty.x;vS=(uLight*vec4(vP+normal*.35,1.)).xyz*.5+.5;vA=uRV*(vP-uRC);
vec3 g=vP+normal*5.;vG=vec3(g.x/1280.+.5,g.z/1280.+.5,(g.y-1.5)/16.);vW=abs(normal.y)>.5?4.:normal.x>.5?0.:normal.x<-.5?1.:normal.z>.5?2.:3.;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vP-cameraPosition),1.);})";
// the colours that come out are the ones the hands and webs use too: same light, same tone, same shadow map
const char* const LOOK = R"(uniform vec3 uSun,uSunCol,uTop,uHor,uAmb,uBounce,uGlow;uniform float uTime;out vec4 frag;
vec4 sRGBTransferOETF(vec4 v){return vec4(mix(pow(v.rgb,vec3(.41666))*1.055-.055,v.rgb*12.92,vec3(lessThanEqual(v.rgb,vec3(.0031308)))),v.a);}
vec4 outc(vec4 v){return sRGBTransferOETF(v);}
vec3 tone(vec3 c){return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);}
// thin air above, thick air along the horizon; uGlow is the horizon with the sun behind you
vec3 sky(vec3 d){float y=max(d.y,0.),s=max(dot(d,uSun),0.),k=1.-y,w=clamp(dot(d.xz,uSun.xz)/max(length(uSun.xz),.01)*.5+.5,0.,1.);k*=k;k*=k;s*=s;s*=s;return mix(uTop,mix(uGlow,uHor,w*w*(3.-2.*w)),k)+uSunCol*.07*s;}
)";
// Sunlight in the air. uRays holds what the sun lights between you and each of 24 depths (squared, out to 600 m), six across and four down; d: the way you look, a: the spot in front of your head, in tangents
static const char* RAYS = R"(uniform highp sampler2D uRays;uniform vec4 uRT;
float airlit(vec3 a){if(uRT.w<.5)return 0.;float z=max(-a.z,.01),s=sqrt(min(z,600.)/600.)*24.-1.,k=clamp(floor(s),0.,22.),f=clamp(s-k,0.,1.);vec2 u=clamp((a.xy/z/uRT.xy)*.5+.5,vec2(.5/80.),vec2(79.5/80.)),g=vec2(1./6.,.25);
vec2 p=texture(uRays,(u+vec2(mod(k,6.),floor(k/6.)))*g).rg;return s<0.?p.x*z/(600./576.):mix(p.x,p.y,f);}
vec3 shafts(vec3 d,vec3 a){float c=dot(d,uSun),g=1.62-1.20*c;return uSunCol*(uRT.z*airlit(a)*(.09+.25/(g*sqrt(g))));}
// a grain finer than a step of colour, so soft light has no rings in it
vec3 fine(vec3 c){return c+(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)*.0085*sqrt(c+.0004);}
)";
static const char* BOXF = R"(uniform highp sampler2DShadow uDepth;uniform highp sampler3D uOpen;in vec3 vS;in vec3 vP;in vec3 vL;in vec3 vA;in vec3 vG;flat in vec3 vN;flat in vec3 vC;flat in vec3 vZ;flat in float vW;flat in float vK;
// how much of this dot a line of width w covers, for lines every g metres: smooth at any distance, with nothing to shimmer
float grid(vec2 p,vec2 f,float g,float w){vec2 q=p/g,a=max(f/g,w/g),d=abs(fract(q-.5)-.5),l=smoothstep(a+f/g*.5,a-f/g*.5,d)*min(vec2(1.),w/g/a);l=mix(l,vec2(2.*w/g),smoothstep(.25,.6,f/g));return max(l.x,l.y);}
void main(){vec3 V=vP-cameraPosition;float D=length(V);vec3 n=vN,A=abs(n),c=vC,v=V/D;vec2 p=A.y>.5?vP.xz:A.x>.5?vP.zy:vP.xy,f=fwidth(p);
if(vK<1.5){float k=.5*grid(p,f,1.,.012)+.9*grid(p,f,5.,.04);
if(vK>.5&&A.y>.5){vec2 a=abs(fract(vP.xz/vec2(90.,75.))-.5)*vec2(90.,75.),e=smoothstep(-.05,.05,vec2(33.,28.5)-a);c=mix(c*.8,c*1.4,e.x*e.y*step(max(abs(vP.x)/540.,abs(vP.z)/525.),1.));}
else{vec3 m=vZ-abs(vL)+A*9.;float e=min(m.x,min(m.y,m.z)),r=max(f.x,f.y);k=max(k,smoothstep(.09+r,.06,e)*step(1.,min(vZ.x,vZ.z)));}
c=mix(c,c*.35+.42,min(k,1.)*.55);}
float nl=max(dot(n,uSun),0.),sh=0.;if(nl>0.||vK>1.5){const float a=1./4096.;sh=.25*(texture(uDepth,vS+vec3(a,a,0.))+texture(uDepth,vS+vec3(-a,a,0.))+texture(uDepth,vS+vec3(a,-a,0.))+texture(uDepth,vS+vec3(-a,-a,0.)));}
if(vK>1.5){float q=1.-max(-v.y,0.);q*=q;vec2 w=vP.xz*.35+uTime*.25;vec3 m=normalize(vec3(sin(w.x+.7*w.y)*.05+sin(w.y*2.3)*.03,1.,cos(w.y-.6*w.x)*.05)),h=normalize(uSun-v);float g=pow(max(dot(m,h),0.),220.);c=mix(c*(uAmb+uSunCol*.3),sky(vec3(v.x,-v.y,v.z)),.05+.8*q*q)+uSunCol*g*3.*sh;}
else{ // light from the sky you can see from here, the sun, and what the sun sends back off the street and the walls across from you
vec2 w=texture(uOpen,vec3(vG.xy,(vW*9.+.5+clamp(vG.z,0.,8.))/45.)).rg;float o=w.x,b=w.y,low=n.y>.5?1.:mix(.72,1.,smoothstep(0.,3.5,vP.y));vec3 r=reflect(v,n),s=mix(uBounce,uAmb,n.y*.5+.5);
float fr=1.-max(-dot(v,n),0.);fr*=fr;fr*=fr;vec3 gl=mix(uBounce*.8,sky(vec3(r.x,abs(r.y),r.z)),smoothstep(-.05,.12,r.y))*o*(.03+.42*fr);float sp=max(dot(r,uSun),0.);sp*=sp;sp*=sp;sp*=sp;sp*=sp;
c=c*(s*(.26+1.25*o)*low+uSunCol*vec3(1.,.93,.84)*(b*.85*low)+uSunCol*(nl*sh))+gl+uSunCol*(sp*sh*(.10+.9*fr));}
c=mix(sky(vec3(v.x,max(v.y,0.),v.z)),c,exp(-D*D*2.2e-7-D*.00012))+shafts(v,vA);frag=outc(vec4(fine(tone(c)),1.));})";
static const char* SKYV = "in vec3 position;uniform mat3 uRV;out vec3 vD;out vec3 vA;void main(){vD=position;vA=uRV*position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}";
// uSkyT: r lumps of cloud, g their crumbly edges, b high thin wisps, a soft blotches (the Milky Way, the seas of the moon)
static const char* const NIGHT = "uniform vec4 uSkyK;uniform mat3 uGal;uniform sampler2D uSkyT;\nvec2 over(vec3 d){return d.xz/(d.y+.10)*.115+uTime*vec2(.00055,.0002);}\nfloat puff(vec2 p){vec4 a=texture(uSkyT,p);return clamp((a.r-(1.-texture(uSkyT,p*4.3+.37).g)*.17-uSkyK.y)*5.5,0.,1.);}\n";
static const char* SKYF = R"(in vec3 vD;in vec3 vA;void main(){vec3 d=normalize(vD);float s=max(dot(d,uSun),0.),low=smoothstep(.0,.16,d.y);vec3 c=sky(d);bool night=uSkyK.x>1.5;
c+=uHor*uSunCol*(uSkyK.z*exp(-max(d.y,0.)*9.)*pow(s,5.));
if(night){if(d.y>0.){vec3 g=uGal*d;vec2 m=vec2(atan(g.y,g.x)*.4775,g.z*1.1);float w=.5+.5*g.x,a=texture(uSkyT,m).a,b=texture(uSkyT,m*vec2(3.,2.6)+.2).a,t=.11+.10*w,x=g.z+(a-.5)*.10,h=exp(-x*x/(t*t)),e=x-.012,l=smoothstep(.40,.72,b*.5+a*.5+.12*w)*exp(-e*e/.0050);
c+=mix(vec3(.55,.68,1.),vec3(.95,.92,.90),w*w)*h*(.022+.060*w*w)*(.62+.75*b)*(1.-.70*l)*low;}
vec3 q=d-uSun*dot(d,uSun);float r=length(q)/.0125;if(r<1.15&&dot(d,uSun)>0.){vec3 X=normalize(cross(vec3(0.,1.,0.),uSun)),Y=cross(uSun,X);vec2 u=vec2(dot(q,X),dot(q,Y))/.0125;float z=sqrt(max(0.,1.-dot(u,u))),f=max(fwidth(r),.001),m=texture(uSkyT,u*.17+.31).a,k=texture(uSkyT,u*.6+.1).a,lit=smoothstep(-.12,.30,dot(vec3(u,z),normalize(vec3(-.75,.25,.75))));
c=mix(c,vec3(1.,.96,.88)*(.02+1.55*lit*mix(.40,1.,smoothstep(.40,.56,m))*(.78+.44*k)),smoothstep(1.+f,1.-f,r));}
c+=uSunCol*(.35*pow(s,1400.)+.12*pow(s,130.));}
else c+=uSunCol*(9.*smoothstep(.99985,.99991,s)+.8*pow(s,2600.)+.24*pow(s,240.)+.035*pow(s,28.));
if(d.y>.01){vec2 p=over(d),l=normalize(uSun.xz)*(.012+.014*(1.-uSun.y));float th=texture(uSkyT,p*vec2(.42,.42)+.1).b*smoothstep(.02,.35,d.y),a=puff(p);
float fw=s*s;fw*=fw;fw*=fw;vec3 hi=uSunCol*(.17+.35*fw)+uAmb*.45;c=mix(c,hi,th*uSkyK.w);
if(a>.003){float n=texture(uSkyT,p+l).r,n2=texture(uSkyT,p+l*2.6).r,o=max(n-uSkyK.y,0.)*3.2+max(n2-uSkyK.y,0.)*2.2,li=exp(-o*2.4),ed=1.-a;
vec3 k=uSunCol*(li*(.23+.12*ed)+fw*ed*.8*li+.02)+mix(uAmb,uTop+uHor*.5,.45)*(.42+.42*ed);c=mix(c,mix(sky(d),k,smoothstep(.0,.26,d.y)*.75+.25),a*smoothstep(.01,.12,d.y)*.96);}}
c+=shafts(d,vA/max(-vA.z,.001)*600.);frag=outc(vec4(fine(tone(c)),1.));})";
// every star you can see from the ground, where it really is, as bright and as blue or red as it really is. Low down they are dimmer and they flicker; clouds and the glow round the moon hide them
static const char* STARV = R"(in vec3 position;in vec3 normal;uniform vec3 uSun;uniform float uTime;out vec3 vC;
void main(){vec3 d=position;float h=clamp(d.y,0.,1.),b=normal.x*(1.-exp(-h*7.))*(1.-textureLod(uSkyT,over(d)*.42+.1,0.).b*.4),z=normal.z*40.;vec2 p=over(d);float a=clamp((textureLod(uSkyT,p,0.).r-(1.-textureLod(uSkyT,p*4.3+.37,0.).g)*.17-uSkyK.y)*5.5,0.,1.);
b*=(1.-a)*(1.-.55*smoothstep(.80,1.,dot(d,uSun)))*(uSkyK.x>1.5?1.:.14*smoothstep(.35,-.6,dot(d,uSun)))*(1.+(.10+.34*(1.-h))*sin(uTime*(5.+z*.17)+z)*sin(uTime*(3.1+z*.09)+z*2.));
float t=normal.y;vec3 c=t<.3?mix(vec3(.62,.75,1.),vec3(.95,.97,1.),clamp((t+.3)/.6,0.,1.)):mix(vec3(.95,.97,1.),vec3(1.,.70,.42),clamp((t-.3)/1.3,0.,1.));vC=c*min(b,1.6);float s=2.6+2.6*sqrt(clamp(b-.25,0.,1.3));gl_PointSize=b<.012?0.:s;vec4 q=projectionMatrix*vec4(mat3(viewMatrix)*d,1.);gl_Position=b<.012?vec4(2.,2.,2.,1.):q.xyww;})";
static const char* STARF = "in vec3 vC;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p),a=exp(-r*3.2)-.04;if(a<=0.)discard;frag=outc(vec4(tone(vC*a*1.5),1.));}";
void Proto::put(World& w, std::vector<uint8_t>& geo) {
  struct V { float p[3], n[3]; }; V v[24]; uint16_t ix[36]; for (int f = 0; f < 6; f++) { int a = f / 2, b = (a + 1) % 3, c = (a + 2) % 3; float s = f & 1 ? -.5f : .5f; for (int k = 0; k < 4; k++) { V& q = v[f * 4 + k]; q = {}; q.p[a] = s; q.p[b] = (k == 1 || k == 2 ? .5f : -.5f) * (s > 0 ? 1 : -1); q.p[c] = k > 1 ? .5f : -.5f; q.n[a] = s * 2; } const int o[6] = {0, 1, 2, 0, 2, 3}; for (int k = 0; k < 6; k++) ix[f * 6 + k] = f * 4 + o[k]; }
  auto keep = [](std::vector<uint8_t>& to, const void* d, size_t n) { while (to.size() % 16) to.push_back(0); int o = to.size(); to.insert(to.end(), (const uint8_t*)d, (const uint8_t*)d + n); return o; }; int vo = keep(geo, v, sizeof v), io = keep(geo, ix, sizeof ix); Geo G{'H', io, 36, 24}; G.a = {{0, 3, 'f', 24, vo, sizeof v, 0}, {1, 3, 'f', 24, vo + 12, sizeof v, 0}}; w.geos.push_back(G);
  auto thing = [&](const char* tag, string vs, string fs, int side, int order, int inst) { Prog p{}; if (order == 6) vs = string("uniform float uTime;\n") + NIGHT + vs; vs = HEAD + vs; fs = string(HEAD) + LOOK + RAYS + (order ? NIGHT : "") + fs; p.vo = keep(w.dat, vs.data(), vs.size()); p.vl = vs.size(); p.fo = keep(w.dat, fs.data(), fs.size()); p.fl = fs.size(); w.progs.push_back(p); Mat m{(int)w.progs.size() - 1, side, 0, order ? 0 : 1, 1, 0}; w.mats.push_back(m); Obj o{}; o.tag = tag; o.mat = w.mats.size() - 1; o.geo = w.geos.size() - 1; o.order = order; o.inst = inst; o.n = inst ? all.size() : 1; o.ic = -1; o.whole = o.on = true; o.lay = 1; w.objs.push_back(o); };
  thing("box", BOXV, BOXF, 0, 0, 1); thing("sky", SKYV, SKYF, 2, 5, 0);
  { // the stars over New York on a summer night, the Milky Way right across
    auto b = readFile("stars.bin"); std::vector<V> st; const float lat = 40.7f * PI / 180, lst = 20.3f * PI / 12, cl = std::cos(lat), sl = std::sin(lat), ct = std::cos(lst), sn = std::sin(lst); auto here = [&](V3 e) { float x = e.x * ct + e.y * sn, y = -e.x * sn + e.y * ct; return V3{y, x * cl + e.z * sl, -(e.z * cl - x * sl)}; };      // east is +x, north is -z
    for (size_t i = 0; i + 10 <= b.size(); i += 10) { int16_t q[5]; memcpy(q, &b[i], 10); V3 d = norm(here(V3{(float)q[0], (float)q[1], (float)q[2]} / 32767.f)); if (d.y < .01f) continue; float m = q[3] / 100.f; V a{}; a.p[0] = d.x; a.p[1] = d.y; a.p[2] = d.z; a.n[0] = std::pow(10.f, -.235f * (m - .8f)); a.n[1] = q[4] / 100.f; a.n[2] = std::fmod(i * .0618034f, 1.f); st.push_back(a); }
    auto dir = [](float ra, float dc) { ra *= PI / 180; dc *= PI / 180; return V3{std::cos(dc) * std::cos(ra), std::cos(dc) * std::sin(ra), std::sin(dc)}; }; V3 gz = here(dir(192.86f, 27.13f)), gx = here(dir(266.40f, -28.94f)), gy = cross(gz, gx); gal[0] = gx; gal[1] = gy; gal[2] = gz;
    if (!st.empty()) { int so = keep(geo, st.data(), st.size() * sizeof(V)); Geo Q{'-', 0, 0, (int)st.size()}; Q.a = {{0, 3, 'f', 24, so, (int)(st.size() * sizeof(V)), 0}, {1, 3, 'f', 24, so + 12, (int)(st.size() * sizeof(V)), 0}}; w.geos.push_back(Q); thing("stars", STARV, STARF, 2, 6, 0); Obj& o = w.objs.back(); o.points = true; Mat& m = w.mats[o.mat]; m.transp = 1; m.blend = 1; m.depthW = 0; } }
}

// ------------------------------------------------------------------ light
// The whole city seen from the sun, drawn once: the boxes look here for sharp shadows. Everything else reads the coarse height map below
void Proto::cast(World& w) {
  const int N = 4096; V3 f = -sun, r = norm(cross(f, {0, 1, 0})), u = cross(r, f); float lo[3] = {1e9f, 1e9f, 1e9f}, hi[3] = {-1e9f, -1e9f, -1e9f}; for (float x : {-LAND, LAND}) for (float y : {-1.f, 290.f}) for (float z : {-LAND, LAND}) { V3 p{x, y, z}; float q[3] = {dot(p, r), dot(p, u), dot(p, f)}; for (int k = 0; k < 3; k++) { lo[k] = std::min(lo[k], q[k]); hi[k] = std::max(hi[k], q[k]); } }
  M4 m; const V3 ax[3] = {r, u, f}; for (int k = 0; k < 3; k++) { float s = 2 / (hi[k] - lo[k]); m.m[k] = ax[k].x * s; m.m[4 + k] = ax[k].y * s; m.m[8 + k] = ax[k].z * s; m.m[12 + k] = -(hi[k] + lo[k]) / (hi[k] - lo[k]); } sunM = m; Mat& M = w.mats[boxes->mat]; M.set("uLight", {0}); Uni* U = M.get("uLight"); U->n = 1; U->comp = 16; U->v.assign(m.m, m.m + 16);
  auto sh = [](GLenum t, const char* s) { GLuint o = glCreateShader(t); glShaderSource(o, 1, &s, nullptr); glCompileShader(o); return o; }; GLuint pr = glCreateProgram(), a = sh(GL_VERTEX_SHADER, "#version 300 es\nlayout(location=0) in vec3 p;layout(location=9) in vec3 c;layout(location=10) in vec3 s;uniform mat4 M;void main(){gl_Position=M*vec4(c+p*s,1.);}"), b = sh(GL_FRAGMENT_SHADER, "#version 300 es\nvoid main(){}"); glAttachShader(pr, a); glAttachShader(pr, b); glLinkProgram(pr); glDeleteShader(a); glDeleteShader(b); GLint ok; glGetProgramiv(pr, GL_LINK_STATUS, &ok); if (!ok) LOG("shadow shader did not link");
  GLuint &t = depthT, fb; glActiveTexture(GL_TEXTURE0); if (!t) { glGenTextures(1, &t); glBindTexture(GL_TEXTURE_2D, t); glTexStorage2D(GL_TEXTURE_2D, 1, GL_DEPTH_COMPONENT16, N, N); } else glBindTexture(GL_TEXTURE_2D, t); for (GLenum p : {GL_TEXTURE_MIN_FILTER, GL_TEXTURE_MAG_FILTER}) glTexParameteri(GL_TEXTURE_2D, p, GL_LINEAR); for (GLenum p : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(GL_TEXTURE_2D, p, GL_CLAMP_TO_EDGE); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_COMPARE_MODE, GL_COMPARE_REF_TO_TEXTURE); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_COMPARE_FUNC, GL_LEQUAL);
  GLint was; glGetIntegerv(GL_FRAMEBUFFER_BINDING, &was); glGenFramebuffers(1, &fb); glBindFramebuffer(GL_FRAMEBUFFER, fb); glFramebufferTexture2D(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, GL_TEXTURE_2D, t, 0); GLenum none = GL_NONE; glDrawBuffers(1, &none); glReadBuffer(GL_NONE); if (glCheckFramebufferStatus(GL_FRAMEBUFFER) != GL_FRAMEBUFFER_COMPLETE) LOG("no shadow map");
  glViewport(0, 0, N, N); glDisable(GL_SCISSOR_TEST); glDisable(GL_BLEND); glEnable(GL_DEPTH_TEST); glDepthFunc(GL_LEQUAL); glDepthMask(GL_TRUE); glClearDepthf(1); glClear(GL_DEPTH_BUFFER_BIT); glDisable(GL_CULL_FACE); glEnable(GL_POLYGON_OFFSET_FILL); glPolygonOffset(1.5f, 2); glUseProgram(pr); glUniformMatrix4fv(glGetUniformLocation(pr, "M"), 1, false, m.m); if (!boxes->vao) w.vao(*boxes); glBindVertexArray(boxes->vao); glDrawElementsInstanced(GL_TRIANGLES, 36, GL_UNSIGNED_SHORT, (void*)(intptr_t)w.geos[boxes->geo].io, boxes->count);
  glBindVertexArray(0); glDisable(GL_POLYGON_OFFSET_FILL); glUseProgram(0); glDeleteProgram(pr); glBindFramebuffer(GL_FRAMEBUFFER, was); glDeleteFramebuffers(1, &fb); w.named["uDepth"] = t; w.forget();
}
void Proto::shadows(World& w) { // the height map swept once along the sun: for every spot, the height below which it is in shadow
  const int N = (int)(EDGE * 2 / CELL); std::vector<float> S(N * N, 0); for (size_t i = 0; i < solid.size(); i += 6) { const float* b = &solid[i]; if (b[3] - b[0] < 1 || b[5] - b[2] < 1) continue; auto at = [&](float v) { return (int)clamp(std::round((v + EDGE) / CELL), 0, N); }; for (int z = at(b[2]); z < at(b[5]); z++) for (int x = at(b[0]); x < at(b[3]); x++) S[z * N + x] = std::max(S[z * N + x], b[4]); }
  tall = S;
  // the sun stands exactly two across for one along, so each step lands on a spot of the map and the edges stay straight
  const float drop = CELL * std::sqrt(5.f) * sun.y / std::hypot(sun.x, sun.z); for (int x = N - 3; x >= 0; x--) for (int z = 0; z < N - 1; z++) { float& o = S[z * N + x]; o = std::max(o, S[(z + 1) * N + x + 2] - drop); }
  shade = S;
  std::vector<uint16_t> h(S.size()); for (size_t i = 0; i < S.size(); i++) { int32_t b; memcpy(&b, &S[i], 4); h[i] = b > 0x38800000 ? (b >> 13) - 114688 : 0; }
  GLuint& t = shadeT; glActiveTexture(GL_TEXTURE0); if (!t) { glGenTextures(1, &t); glBindTexture(GL_TEXTURE_2D, t); glTexStorage2D(GL_TEXTURE_2D, 1, GL_R16F, N, N); } else glBindTexture(GL_TEXTURE_2D, t); for (GLenum p : {GL_TEXTURE_MIN_FILTER, GL_TEXTURE_MAG_FILTER}) glTexParameteri(GL_TEXTURE_2D, p, GL_LINEAR); for (GLenum p : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(GL_TEXTURE_2D, p, GL_CLAMP_TO_EDGE); glPixelStorei(GL_UNPACK_ALIGNMENT, 2); glTexSubImage2D(GL_TEXTURE_2D, 0, 0, 0, N, N, GL_RED, GL_HALF_FLOAT, h.data()); w.named["uShadow"] = w.named["uShadowB"] = t; w.forget();
}
void Proto::start(World& w, City& c) {
  c.land = {{{-LAND, 0, -LAND}, {LAND, 0, -LAND}, {LAND, 0, LAND}, {-LAND, 0, LAND}}}; c.set(solid.data(), solid.size() / 6); boxes = w.tagged("box")[0];
  dome = w.tagged("sky")[0]; Globals& g = w.g; g.uFog = .00022f; g.uMist = .0004f; g.uExp = 1; g.uSea = -4; g.uShK = 1; g.uAir[0] = .8f; g.uAir[1] = .6f; g.uAir[2] = .3f; noise(w); update(w, {}); light(w, 0); w.before = [this, &w](const Eyes& e) { air(w, e); };
}
// nearest first, so that what stands behind a wall is never painted
void Proto::update(World& w, V3 eye) {
  if (len(eye - sorted) < 4) return; sorted = eye; static std::vector<std::pair<float, int>> o; static std::vector<Box> b; o.clear(); b.clear(); for (size_t i = 0; i < all.size(); i++) { const Box& q = all[i]; V3 h = q.s * .5f; float d = len3(std::max(0.f, std::fabs(eye.x - q.p.x) - h.x), std::max(0.f, std::fabs(eye.y - q.p.y) - h.y), std::max(0.f, std::fabs(eye.z - q.p.z) - h.z)); o.push_back({q.kind > .5f ? 1e6f + q.kind : d, (int)i}); }
  std::sort(o.begin(), o.end()); for (auto& [d, i] : o) b.push_back(all[i]); w.raw(*boxes, (float*)b.data(), b.size() * sizeof(Box)); boxes->count = b.size();
}

// ------------------------------------------------------------------ time of day, and light that has been somewhere before it reaches you
// day, sunset or night: where the sun or moon stands, its colour and the sky's. The shadows are drawn again and the light let round the houses again
void Proto::light(World& w, int d) {
  if (d == day) return; day = d; struct T { float up; V3 sun, top, hor, away, amb, bounce; float cover, fire, wisp; }; static const T L[3] = {{.60f, {3.9f, 2.95f, 1.95f}, {.040f, .150f, .47f}, {.42f, .57f, .74f}, {.31f, .49f, .73f}, {.27f, .40f, .62f}, {.22f, .21f, .19f}, .555f, 0, .45f}, {.235f, {4.6f, 1.95f, .62f}, {.045f, .085f, .30f}, {1.02f, .40f, .14f}, {.33f, .19f, .33f}, {.34f, .29f, .46f}, {.24f, .15f, .12f}, .55f, .50f, .50f}, {.62f, {.34f, .47f, .78f}, {.0035f, .007f, .021f}, {.022f, .036f, .078f}, {.018f, .030f, .066f}, {.13f, .19f, .34f}, {.08f, .09f, .13f}, .635f, 0, .06f}}; const T& l = L[d < 0 || d > 2 ? 0 : d];
  float k = std::sqrt((1 - l.up * l.up) / 5); Globals& g = w.g; g.uSun = sun = {2 * k, l.up, k}; g.uSunCol = l.sun; g.uTop = l.top; g.uHor = l.hor; g.uAmb = l.amb; g.uBounce = l.bounce; g.uGlow = l.away; for (const char* t : {"sky", "stars"}) for (Obj* o : w.tagged(t)) { Mat& m = w.mats[o->mat]; m.set("uSkyK", {(float)d, l.cover, l.fire, l.wisp}); m.set("uGal", {gal[0].x, gal[1].x, gal[2].x, gal[0].y, gal[1].y, gal[2].y, gal[0].z, gal[1].z, gal[2].z}); if (t[1] == 't') o->on = d > 0; } settle(w, true); shadows(w); cast(w); busy = true; ready = false; job = std::thread([this] { bounce(); ready = true; }); if (seen.empty()) settle(w, true);
}
// For spots 8 m apart, up to 130 m high: how much sky there is towards each of the four sides, and how much sunlight comes back from the street and the walls there
void Proto::bounce() {
  const int N = (int)(EDGE * 2 / CELL), Q = GN * GN * GY; const float S = LAND * 2 / GN; std::vector<uint8_t> &A = fresh, B(Q * 4, 0); A.assign(Q * 4, 0); auto cell = [&](float x, float z) { int i = (int)((x + EDGE) / CELL), j = (int)((z + EDGE) / CELL); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; }; static const float T[8] = {4, 9, 15, 23, 34, 50, 74, 110}; V3 dir[16]; float wg[16][4], all[4] = {}; for (int a = 0; a < 16; a++) { float t = (a + .5f) * PI / 8; dir[a] = {std::cos(t), 0, std::sin(t)}; float c[4] = {dir[a].x, -dir[a].x, dir[a].z, -dir[a].z}; for (int q = 0; q < 4; q++) all[q] += wg[a][q] = std::max(0.f, c[q]); }
  std::vector<uint8_t> in(GN * GN); for (int k = 0; k < GY; k++) { float y = 1.5f + k * 16; for (int j = 0; j < GN; j++) for (int i = 0; i < GN; i++) { float x = (i + .5f) * S - LAND, z = (j + .5f) * S - LAND, sk[4] = {}, bk[4] = {}; int o = ((k * GN + j) * GN + i) * 4; in[j * GN + i] = tall[cell(x, z)] > y + .5f; if (in[j * GN + i]) continue;
      for (int a = 0; a < 16; a++) { float m = 0, back = 0, street = 0; int n = 0; bool wall = false; for (float t : T) { int c = cell(x + dir[a].x * t, z + dir[a].z * t); if (c < 0) break; float h = tall[c], u = (h - y) / t; if (!wall && h < 1) { street += shade[c] < .6f; n++; } if (u > m) { if (!wall) { wall = true; float s = std::max(t - 5, 0.f); int b = cell(x + dir[a].x * s, z + dir[a].z * s); float f = -(dir[a].x * sun.x + dir[a].z * sun.z), hi = std::min(h, y + t * .5f), lo = b < 0 ? 0 : shade[b]; back += std::max(0.f, f) * clamp((hi - lo) / std::max(hi, 4.f), 0, 1) * std::min(1.f, u); } m = u; } }
        float v = 1 - m / std::sqrt(1 + m * m), g = n ? street / n * sun.y * .55f * (n / 8.f + .4f) : 0; for (int q = 0; q < 4; q++) { sk[q] += v * wg[a][q]; bk[q] += (back + g) * wg[a][q]; } } for (int q = 0; q < 4; q++) { A[o + q] = (uint8_t)clamp(sk[q] / all[q] * 255, 0, 255); B[o + q] = (uint8_t)clamp(bk[q] / all[q] * 255, 0, 255); } }
    // inside the houses it is what it is just outside, so nothing dark leaks through the walls
    for (int it = 0; it < 3; it++) { auto was = in; for (int j = 0; j < GN; j++) for (int i = 0; i < GN; i++) if (was[j * GN + i]) { int s[8] = {}, n = 0; for (int dj = -1; dj < 2; dj++) for (int di = -1; di < 2; di++) { int a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= GN || b >= GN || was[b * GN + a]) continue; int o = ((k * GN + b) * GN + a) * 4; for (int q = 0; q < 4; q++) { s[q] += A[o + q]; s[q + 4] += B[o + q]; } n++; } if (!n) continue; int o = ((k * GN + j) * GN + i) * 4; for (int q = 0; q < 4; q++) { A[o + q] = s[q] / n; B[o + q] = s[q + 4] / n; } in[j * GN + i] = 0; } } }
  all5.assign(Q * 10, 0); for (int i = 0; i < Q; i++) { int a = 0, b = 0; for (int q = 0; q < 4; q++) { a += all5[(q * Q + i) * 2] = A[i * 4 + q]; b += all5[(q * Q + i) * 2 + 1] = B[i * 4 + q]; } all5[(4 * Q + i) * 2] = a / 4; all5[(4 * Q + i) * 2 + 1] = b / 4; }
}
// that is worked out beside the game, so nothing stops when you change the time of day; here it goes to the picture
void Proto::settle(World& w, bool wait) {
  if (!busy || (!wait && !ready)) return; job.join(); busy = false; seen.swap(fresh);
  glActiveTexture(GL_TEXTURE0); glPixelStorei(GL_UNPACK_ALIGNMENT, 2); if (!openT) { glGenTextures(1, &openT); glBindTexture(GL_TEXTURE_3D, openT); glTexStorage3D(GL_TEXTURE_3D, 1, GL_RG8, GN, GN, GY * 5); for (GLenum p : {GL_TEXTURE_MIN_FILTER, GL_TEXTURE_MAG_FILTER}) glTexParameteri(GL_TEXTURE_3D, p, GL_LINEAR); for (GLenum p : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T, GL_TEXTURE_WRAP_R}) glTexParameteri(GL_TEXTURE_3D, p, GL_CLAMP_TO_EDGE); } glBindTexture(GL_TEXTURE_3D, openT); glTexSubImage3D(GL_TEXTURE_3D, 0, 0, 0, 0, GN, GN, GY * 5, GL_RG, GL_UNSIGNED_BYTE, all5.data()); w.named["uOpen"] = openT; w.forget();
}
float Proto::open(V3 p) const { if (seen.empty()) return 1; auto c = [](float v) { return (int)clamp((v + LAND) / (LAND * 2) * GN, 0, GN - 1); }; int k = (int)clamp(std::round((p.y - 1.5f) / 16), 0, GY - 1), o = ((k * GN + c(p.z)) * GN + c(p.x)) * 4; return .45f + .65f * (seen[o] + seen[o + 1] + seen[o + 2] + seen[o + 3]) / 1020.f; }
void Proto::noise(World& w) { // clouds: soft lumps of every size, and the edges meet
  const int N = 256; std::vector<uint8_t> d(N * N); auto h = [](int x, int y, int s) { uint32_t n = x * 374761393u + y * 668265263u + s * 2147483647u; n = (n ^ (n >> 13)) * 1274126177u; return ((n ^ (n >> 16)) & 65535) / 65535.f; }; for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) { float v = 0, a = .5f, all = 0; for (int o = 0, f = 4; o < 5; o++, f *= 2, a *= .55f) { float X = x * f / (float)N, Y = y * f / (float)N; int i = (int)X, j = (int)Y; float u = X - i, t = Y - j; u = u * u * (3 - 2 * u); t = t * t * (3 - 2 * t); auto g = [&](int p, int q) { return h(p % f, q % f, o); }; v += a * ((g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - t) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * t); all += a; } d[y * N + x] = (uint8_t)(clamp(v / all, 0, 1) * 255); }
  { const int M = 512; std::vector<uint8_t> e(M * M * 4); auto val = [&](float X, float Y, int f, int o) { int i = (int)std::floor(X), j = (int)std::floor(Y); float u = X - i, t = Y - j; u = u * u * u * (u * (u * 6 - 15) + 10); t = t * t * t * (t * (t * 6 - 15) + 10); auto g = [&](int p, int q) { return h(((p % f) + f) % f, ((q % f) + f) % f, o); }; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - t) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * t; };
    auto cells = [&](float X, float Y, int f, int o) { int i = (int)std::floor(X), j = (int)std::floor(Y); float m = 9; for (int b = -1; b < 2; b++) for (int a = -1; a < 2; a++) { int p = (((i + a) % f) + f) % f, q = (((j + b) % f) + f) % f; float x = i + a + h(p, q, o) - X, y = j + b + h(p, q, o + 50) - Y; m = std::min(m, x * x + y * y); } return 1 - std::min(1.f, std::sqrt(m)); };
    auto fill = [&](int from, int to) { for (int y = from; y < to; y++) for (int x = 0; x < M; x++) { float X = x / (float)M, Y = y / (float)M; auto fbm = [&](float a, float b, int f, int n, int o) { float v = 0, k = .5f, all = 0; for (int q = 0; q < n; q++, f *= 2, k *= .5f) { v += k * val(a * f, b * f, f, o + q); all += k; } return v / all; };
      float base = fbm(X, Y, 3, 5, 11), lump = cells(X * 9, Y * 9, 9, 21) * .6f + cells(X * 19, Y * 19, 19, 22) * .4f, crumb = cells(X * 11, Y * 11, 11, 31) * .55f + cells(X * 23, Y * 23, 23, 32) * .3f + cells(X * 47, Y * 47, 47, 33) * .15f, wx = fbm(X, Y, 4, 3, 41), wy = fbm(X, Y, 4, 3, 45), a = X + (wx - .5f) * .35f, b = Y + (wy - .5f) * .22f, st = 0, k = .5f; for (int q = 0, f = 4; q < 4; q++, f *= 2, k *= .55f) { float n = val(a * f, b * f * 4, f * 4, 51 + q); st += k * (1 - std::fabs(n * 2 - 1)); } float patch = clamp((fbm(X, Y, 3, 3, 61) - .42f) * 4, 0, 1);
      uint8_t* p = &e[(y * M + x) * 4]; auto put = [](float v) { return (uint8_t)(clamp(v, 0, 1) * 255); }; p[0] = put(.5f + (base - .5f) * 1.25f + (lump - .5f) * .34f); p[1] = put(crumb); p[2] = put((st - .52f) * 1.7f * patch); p[3] = put(.5f + (fbm(X, Y, 4, 5, 71) - .5f) * 1.7f); } };
    { std::vector<std::thread> T; for (int k = 0; k < 4; k++) T.emplace_back(fill, k * M / 4, (k + 1) * M / 4); for (auto& q : T) q.join(); } GLuint t; glActiveTexture(GL_TEXTURE0); glGenTextures(1, &t); glBindTexture(GL_TEXTURE_2D, t); glPixelStorei(GL_UNPACK_ALIGNMENT, 4); glTexStorage2D(GL_TEXTURE_2D, 10, GL_RGBA8, M, M); glTexSubImage2D(GL_TEXTURE_2D, 0, 0, 0, M, M, GL_RGBA, GL_UNSIGNED_BYTE, e.data()); glGenerateMipmap(GL_TEXTURE_2D); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR); for (GLenum p : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(GL_TEXTURE_2D, p, GL_REPEAT); w.named["uSkyT"] = t; }
  GLuint t; glActiveTexture(GL_TEXTURE0); glGenTextures(1, &t); glBindTexture(GL_TEXTURE_2D, t); glPixelStorei(GL_UNPACK_ALIGNMENT, 1); glTexStorage2D(GL_TEXTURE_2D, 9, GL_R8, N, N); glTexSubImage2D(GL_TEXTURE_2D, 0, 0, 0, N, N, GL_RED, GL_UNSIGNED_BYTE, d.data()); glGenerateMipmap(GL_TEXTURE_2D); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR); for (GLenum p : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(GL_TEXTURE_2D, p, GL_REPEAT); w.named["uNz"] = t; w.forget();
}
// Shafts of light, once a frame for both eyes: a small picture with 24 depths side by side, each saying how much sunlit air there is between you and it. The full picture only looks it up, so it stays sharp and costs little
void Proto::air(World& w, const Eyes& e) {
  settle(w, false);  float tx = .2f, ty = .2f; const M4 &V = e.view[0]; for (int k = 0; k < 2; k++) { const M4& P = e.proj[k]; if (!P.m[0]) continue; tx = std::max(tx, (1 + std::fabs(P.m[8])) / std::fabs(P.m[0])); ty = std::max(ty, (1 + std::fabs(P.m[9])) / std::fabs(P.m[5])); } tx *= 1.03f; ty *= 1.03f; V3 C{e.cam[0][0], e.cam[0][1], e.cam[0][2]}; if (e.proj[1].m[0]) C = (C + V3{e.cam[1][0], e.cam[1][1], e.cam[1][2]}) * .5f;
  float R[9] = {V.m[0], V.m[1], V.m[2], V.m[4], V.m[5], V.m[6], V.m[8], V.m[9], V.m[10]}; for (Obj* o : {boxes, dome}) { Mat& m = w.mats[o->mat]; m.set("uRV", {R[0], R[1], R[2], R[3], R[4], R[5], R[6], R[7], R[8]}); m.set("uRC", {C.x, C.y, C.z}); m.set("uRT", {tx, ty, day == 1 ? .72f : day == 2 ? .6f : .42f, rays ? 1.f : 0.f}); }
  if (!rays) { if (!rayT) return; return; } GLint was, vp[4]; glGetIntegerv(GL_FRAMEBUFFER_BINDING, &was); glGetIntegerv(GL_VIEWPORT, vp);
  if (!rayP) { auto sh = [](GLenum t, const char* s) { GLuint o = glCreateShader(t); glShaderSource(o, 1, &s, nullptr); glCompileShader(o); GLint ok; glGetShaderiv(o, GL_COMPILE_STATUS, &ok); if (!ok) { char b[600]; glGetShaderInfoLog(o, 600, nullptr, b); LOG("rays: %s", b); } return o; }; rayP = glCreateProgram(); glAttachShader(rayP, sh(GL_VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}"));
    glAttachShader(rayP, sh(GL_FRAGMENT_SHADER, R"(#version 300 es
precision highp float;uniform highp sampler2DShadow uDepth;uniform sampler2D uNz;uniform vec2 S;uniform float W;uniform mat4 L;uniform mat3 R;uniform vec3 C;uniform vec2 T;out vec4 o;
void main(){vec2 i=floor(gl_FragCoord.xy/80.),u=fract(gl_FragCoord.xy/80.)*2.-1.;int n=2*int(i.y*6.+i.x+1.5);vec3 d=vec3(u*T,-1.)*R;float l=length(d),sum=0.,near=0.,tau=0.,z0=0.;vec4 a=L*vec4(C,1.),b=L*vec4(d,0.);
for(int k=0;k<n+2;){k+=k<16?2:1;float z1=float(k)/48.;z1*=z1*600.;float z=mix(z0,z1,.5),y=C.y+d.y*z,s=(z1-z0)*l*.0046*(.16+.84*exp(-max(y,0.)/60.))*step(-1.,y);z0=z1;vec3 q=(a.xyz+b.xyz*z)*.5+.5;float v=all(lessThan(abs(q-.5),vec3(.5)))?texture(uDepth,q):1.;tau+=s;if(v>0.){vec2 e=q.xy*S;float g=textureLod(uNz,e+W,0.).r*.6+textureLod(uNz,e*2.3-W,0.).r*.4;v*=.12+2.1*smoothstep(.44,.63,g);}sum+=v*s*exp(-tau);if(k==n)near=sum;}
o=vec4(near,sum,0.,1.);})")); glLinkProgram(rayP); glGenVertexArrays(1, &rayV); glActiveTexture(GL_TEXTURE0); glGenTextures(1, &rayT); glBindTexture(GL_TEXTURE_2D, rayT); glTexStorage2D(GL_TEXTURE_2D, 1, GL_RG16F, 480, 320); for (GLenum p : {GL_TEXTURE_MIN_FILTER, GL_TEXTURE_MAG_FILTER}) glTexParameteri(GL_TEXTURE_2D, p, GL_LINEAR); for (GLenum p : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(GL_TEXTURE_2D, p, GL_CLAMP_TO_EDGE); glGenFramebuffers(1, &rayFb); glBindFramebuffer(GL_FRAMEBUFFER, rayFb); glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, rayT, 0); if (glCheckFramebufferStatus(GL_FRAMEBUFFER) != GL_FRAMEBUFFER_COMPLETE) { LOG("no rays on this chip"); rays = false; } w.named["uRays"] = rayT; }
  glBindFramebuffer(GL_FRAMEBUFFER, rayFb); glViewport(0, 0, 480, 320); glDisable(GL_DEPTH_TEST); glDisable(GL_BLEND); glDisable(GL_CULL_FACE); glDisable(GL_SCISSOR_TEST); GLenum all = GL_COLOR_ATTACHMENT0; glInvalidateFramebuffer(GL_FRAMEBUFFER, 1, &all); glUseProgram(rayP); glActiveTexture(GL_TEXTURE0); glBindTexture(GL_TEXTURE_2D, depthT); glActiveTexture(GL_TEXTURE1); glBindTexture(GL_TEXTURE_2D, w.named["uNz"]); glActiveTexture(GL_TEXTURE0); auto at = [&](const char* n) { return glGetUniformLocation(rayP, n); }; glUniform1i(at("uDepth"), 0); glUniform1i(at("uNz"), 1); glUniform1f(at("W"), std::fmod(w.g.uTime * .0012f, 1.f)); { auto wide = [&](int k) { return 1 / len3(sunM.m[k], sunM.m[4 + k], sunM.m[8 + k]); }; glUniform2f(at("S"), wide(0) * 2 / 210, wide(1) * 2 / 210); } glUniformMatrix4fv(at("L"), 1, false, sunM.m); glUniformMatrix3fv(at("R"), 1, false, R); glUniform3f(at("C"), C.x, C.y, C.z); glUniform2f(at("T"), tx, ty); glBindVertexArray(rayV); glDrawArrays(GL_TRIANGLES, 0, 3); glBindVertexArray(0); glUseProgram(0); glBindFramebuffer(GL_FRAMEBUFFER, was); glViewport(vp[0], vp[1], vp[2], vp[3]); w.forget();
}
