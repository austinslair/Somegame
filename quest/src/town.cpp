#include "street.h"
#include "town.h"
#include "clouds.h"
#include "files.h"
#include "proto.h"
#include "shooter.h"
#include "mesh.h"
#include "facades.inc"
namespace {
// eight colours of each kind. The first four are everywhere, the others belong to one part of town or another (proto.cpp)
const V3 TINT[Town::KINDS][8] = {
  {{.215f, .098f, .070f}, {.30f, .215f, .135f}, {.150f, .070f, .055f}, {.34f, .27f, .19f}, {.43f, .33f, .19f}, {.175f, .085f, .062f}, {.36f, .335f, .30f}, {.095f, .066f, .058f}},      // brick: red, tan, dark red, sand; yellow, brownstone, painted white, soot
  {{.40f, .36f, .285f}, {.33f, .315f, .28f}, {.44f, .385f, .29f}, {.27f, .255f, .235f}, {.205f, .125f, .092f}, {.47f, .45f, .40f}, {.23f, .23f, .235f}, {.45f, .35f, .235f}},      // stone; brownstone, white, slate grey, gold
  {{.46f, .455f, .43f}, {.40f, .375f, .32f}, {.36f, .37f, .37f}, {.43f, .40f, .36f}, {.42f, .33f, .23f}, {.36f, .42f, .40f}, {.45f, .34f, .29f}, {.40f, .405f, .30f}},      // glazed brick; buff, mint, rose, lemon
  {{.30f, .32f, .34f}, {.20f, .23f, .26f}, {.30f, .32f, .34f}, {.24f, .27f, .28f}, {.16f, .24f, .28f}, {.38f, .39f, .39f}, {.12f, .13f, .145f}, {.22f, .29f, .26f}},
  {{.075f, .052f, .034f}, {.05f, .045f, .042f}, {.075f, .052f, .034f}, {.06f, .05f, .04f}, {.11f, .060f, .036f}, {.04f, .042f, .046f}, {.09f, .07f, .045f}, {.05f, .05f, .045f}},
  {{.30f, .285f, .255f}, {.36f, .345f, .315f}, {.25f, .24f, .22f}, {.33f, .30f, .26f}, {.40f, .36f, .28f}, {.22f, .225f, .23f}, {.38f, .30f, .24f}, {.30f, .32f, .29f}},
  {{.38f, .36f, .31f}, {.155f, .20f, .20f}, {.42f, .40f, .37f}, {.20f, .115f, .085f}, {.46f, .45f, .42f}, {.10f, .125f, .15f}, {.34f, .30f, .20f}, {.13f, .17f, .125f}},
  {},
  {{.235f, .090f, .062f}, {.33f, .225f, .135f}, {.165f, .072f, .055f}, {.40f, .30f, .18f}, {.27f, .125f, .085f}, {.115f, .070f, .058f}, {.42f, .36f, .27f}, {.29f, .16f, .10f}},      // brick between piers
  {{.41f, .41f, .395f}, {.115f, .12f, .125f}, {.42f, .27f, .17f}, {.36f, .40f, .42f}, {.52f, .47f, .39f}, {.22f, .105f, .075f}, {.30f, .31f, .31f}, {.47f, .48f, .49f}},      // flats
  {{.39f, .38f, .35f}, {.20f, .33f, .36f}, {.42f, .33f, .21f}, {.25f, .33f, .28f}, {.42f, .38f, .29f}, {.15f, .20f, .28f}, {.37f, .165f, .105f}, {.40f, .42f, .43f}},      // tiles: white, teal, ochre, green, cream, blue, rust, grey
  {{.45f, .41f, .33f}, {.33f, .30f, .26f}, {.115f, .105f, .10f}, {.47f, .38f, .25f}, {.30f, .20f, .14f}, {.38f, .39f, .37f}, {.50f, .48f, .43f}, {.21f, .24f, .23f}},
  {{.44f, .38f, .28f}, {.26f, .135f, .095f}, {.48f, .455f, .40f}, {.36f, .30f, .22f}, {.40f, .24f, .165f}, {.30f, .29f, .275f}, {.47f, .40f, .27f}, {.34f, .22f, .16f}},
  {{.090f, .088f, .085f}, {.30f, .125f, .085f}, {.45f, .44f, .42f}, {.125f, .085f, .068f}, {.36f, .29f, .21f}, {.17f, .18f, .19f}, {.21f, .10f, .07f}, {.38f, .37f, .35f}}};      // of today: black, red, white, dark brown, clay, slate      // iron fronts: cream, green, white, red; bright white, navy, straw, bottle green
const float BROW[Town::KINDS] = {.62f, .42f, .16f, .16f, .24f, .40f, .78f, 0, .54f, .70f, .28f, .40f, .70f, .40f};
string tables() { const int K = Town::KINDS; char b[200]; string n = std::to_string(K), m = std::to_string(K * 8), s = "const mediump vec3 TINT[" + m + "]=vec3[" + m + "]("; for (int k = 0; k < K; k++) for (int t = 0; t < 8; t++) { V3 c = k != Town::PLAIN ? TINT[k][t] : V3{.16f, .15f, .14f} * ((.7f + .2f * (t & 3)) * (t > 3 ? 1.75f : 1)); snprintf(b, 200, "%svec3(%.3f,%.3f,%.3f)", k + t ? "," : "", c.x, c.y, c.z); s += b; }
  s += ");\nconst highp float DEEP[" + n + "]=float[" + n + "]("; for (int k = 0; k < K; k++) { snprintf(b, 200, "%s%.3f", k ? "," : "", DEEP[k]); s += b; } s += ");\nconst highp vec4 SIGNS[" + n + "]=vec4[" + n + "]("; for (int k = 0; k < K; k++) { snprintf(b, 200, "%svec4(%.4f,%.4f,%.4f,%.4f)", k ? "," : "", SIGNS[k][0] / Town::TW, SIGNS[k][1] / Town::TW, SIGNS[k][2] / Town::TH, SIGNS[k][3] / Town::TH); s += b; } return s + ");\n"; }
const char* const OUTS = R"(out highp vec3 vS;out highp vec3 vP;out highp vec2 vU;flat out mediump vec3 vN;flat out mediump vec4 vK;flat out highp vec3 vH;flat out mediump vec3 vT;flat out mediump vec3 vF;
void rest(vec3 n,float w,float X){vF=n;vS=(uLight[X>660.?1:0]*vec4(vP+n*.45,1.)).xyz*.5+.5;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vP-cameraPosition),1.);}
)";      // vK: kind, colour, flags (1 on the street, 2 a crown), which side. vH: how many pictures wide, how many high, dice
const char* const FLATV = R"(void main(){int c=int(iSty.y+.5)-1,k=(c&7)|((c>>16)&8);float q=DEEP[k]*2.;vec3 z=iSize-vec3(q,0.,q),n=normal;vP=iPos+position*z;float w=abs(n.y)>.5?4.:n.x>.5?0.:n.x<-.5?1.:n.z>.5?2.:3.;vec3 r=vec3(n.z,0.,-n.x);vec2 N=max(vec2(1.),floor(vec2(dot(abs(r),iSize)/6.4,iSize.y/7.2)+.5));
vU=vec2(dot(position,r)+.5,position.y+.5)*N;vN=n;int fl=(c>>3)&3;if(((c>>15)&3)==int(w)-1)fl&=2;vK=vec4(float(k),float((c>>5)&15),float(fl),w);vH=vec3(N,float((c>>9)&63));vT=TINT[k*8+((c>>5)&7)];if(k==7){vU=vec2(dot(position*iSize,r),(position.y+.5)*iSize.y);vH.z=iSize.y;}rest(n,w,iPos.x);})";
// a piece that stands out, folded flat while it is far off. Where two fronts meet they are mitred, so the corner is whole
const char* const PARTV = R"(void main(){int c=int(instanceMatrix[3].w+.5)-1,k=(c&7)|((c>>16)&8);vec3 n=instanceMatrix[2].xyz,r=normalize(instanceMatrix[0].xyz),p=position;int e=int(instanceMatrix[0].w+.5);vec3 at=instanceMatrix[3].xyz+instanceMatrix[0].xyz*3.2+vec3(0.,instanceMatrix[1].y*3.6,0.);float g=smoothstep(34.,25.,distance(at,cameraPosition));p.z*=g;
vP=instanceMatrix[3].xyz+instanceMatrix[0].xyz*p.x+vec3(0.,instanceMatrix[1].y*p.y,0.)+n*p.z;if((e&1)>0&&p.x<.002)vP-=r*p.z;if((e&2)>0&&p.x>6.398)vP+=r*p.z;
vec3 m=r*normal.x+vec3(0.,normal.y,0.)+n*normal.z;float w=n.x>.5?0.:n.x<-.5?1.:n.z>.5?2.:3.;vU=vec2((p.x-normal.x*.025)/6.4+instanceMatrix[1].w,(p.y-normal.y*.02)/7.2+instanceMatrix[2].w);vN=normalize(m);vK=vec4(float(k),float((c>>5)&15),float((c>>3)&3),w);vH=vec3(999.,normal.z>.5?-1.-iA.x:-11.-iA.x,float((c>>9)&63));vT=TINT[k*8+((c>>5)&7)];rest(n,w,instanceMatrix[3].x);})";
const char* const FRONTF = R"(uniform highp sampler2DShadow uDepth;uniform highp sampler3D uOpen;uniform mediump sampler2DArray uWall,uFa,uFb,uFc,uShop;in highp vec3 vS;in highp vec3 vP;uniform mat3 uRV;uniform vec3 uRC;in highp vec2 vU;flat in mediump vec3 vN;flat in mediump vec4 vK;flat in highp vec3 vH;flat in mediump vec3 vT;flat in mediump vec3 vF;
)" LAMPS R"(
highp vec3 dice(highp vec2 p){highp vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yxz+33.33);return fract((a.xxy+a.yzz)*a.zyx);}
// which shop is behind which window: never the same one twice next door to each other
mediump float trade(highp float x,highp float s){return floor(mod(floor(x)*3.+dice(vec2(s,s*1.7+3.)).x*7.99,8.));}
// a shop behind its window: the room with its far wall, sides, floor and ceiling, and in front of it what stands on show, each as deep as it is (tools/shops/shops.py)
)" SHOPIN R"(
#ifndef FAR
// a room behind its window: walls, floor, ceiling and back wall where they would be, so that it turns as you go by. o: where on the glass, in metres from the lower left of the room, d: the way you look, W: how wide it is, h: its dice, of: an office, on: how bright its lamps are, day: what comes in from outside
mediump vec3 roomin(highp vec2 o,mediump vec3 d,mediump float W,highp vec3 h,bool of,mediump float on,mediump vec3 day,highp float px){
highp float Z=of?6.4:4.1,z=max(d.z,.06),tz=Z/z,tx=(d.x>0.?W-o.x:o.x)/max(abs(d.x),1e-3),ty=(d.y>0.?3.2-min(o.y,3.15):o.y)/max(abs(d.y),1e-3),t=min(tz,min(tx,ty));highp vec3 q=vec3(o,0.)+d*t;mediump float fz=max(px*(1.+q.z*.4),.004),glow_=0.;
mediump vec3 wall=h.y>.80?vec3(.40,.29,.23):mix(vec3(.62,.55,.43),h.y>.45?vec3(.42,.50,.52):vec3(.58,.60,.50),h.x),c=wall;if(of)c=mix(vec3(.56,.56,.54),wall,.25);
#define BOX_(x,y,a,b) ((1.-smoothstep(a-fz,a+fz,abs(x)))*(1.-smoothstep(b-fz,b+fz,abs(y))))
if(t==ty){if(q.y<1.6){c=of?vec3(.13,.145,.17):vec3(.25,.145,.075)*(.82+.3*fract(sin(floor(q.x*7.)*12.99+h.z*40.)*437.5));if(!of)c=mix(c,mix(vec3(.30,.07,.05),vec3(.10,.16,.24),step(.5,h.x)),BOX_(q.x-W*.5,q.z-Z*.5,W*.30,1.05));}
else{c=vec3(.66,.65,.62);if(of){highp vec2 g=abs(fract(q.xz/vec2(1.6,2.13))-.5)*vec2(1.6,2.13);glow_=(1.-smoothstep(.30-fz,.30+fz,g.x))*(1.-smoothstep(.62-fz,.62+fz,g.y));}else glow_=1.-smoothstep(.16,.20+fz,length(q.xz-vec2(W*.5,Z*.45)));}}
else if(t==tz){highp float x=q.x-W*fract(h.z*7.3),a=q.x-W*fract(h.z*7.3+.47);if(of){c=mix(c,vec3(.24,.26,.29),BOX_(a,q.y-.55,1.3,.55));c=mix(c,vec3(.72),BOX_(x,q.y-1.65,.9,.45));}
else{c=mix(c,mix(vec3(.20,.11,.06),vec3(.60,.57,.50),step(.5,h.x)),BOX_(x,q.y-1.02,.43,1.02));mediump vec3 art=mix(vec3(.12,.25,.34),vec3(.62,.30,.12),fract(h.z*31.));c=mix(c,vec3(.07),BOX_(a,q.y-1.68,.50,.36));c=mix(c,mix(art,art.zyx,step(.0,sin(q.x*9.+q.y*5.))),BOX_(a,q.y-1.68,.45,.31));}}
else{c*=.84;if(h.x>.5){highp vec2 k_=vec2(q.z-Z*.55,q.y-1.05);mediump float sh=BOX_(k_.x,k_.y,1.0,1.05);highp float n=fract(sin(floor(q.z*17.)*7.1+floor(q.y/.36)*31.7+h.z*9.)*437.5);mediump vec3 bk=mix(mix(vec3(.34,.08,.05),vec3(.07,.16,.24),n),vec3(.46,.38,.22),step(.7,n));bk=mix(vec3(.16,.09,.05),bk,step(fract(q.y/.36),.55+.3*n));c=mix(c,mix(bk,vec3(.20,.16,.13),smoothstep(.02,.07,fz)),sh);}}      // books
highp float ex=min(q.x,W-q.x),ey=min(q.y,3.2-q.y),ez=Z-q.z;mediump float e_=t==ty?min(ex,ez):t==tz?min(ex,ey):min(ey,ez);c*=.55+.45*smoothstep(0.,.55,e_);      // darker into the corners
// what stands in the room: desks with their screens, a sofa, a table lamp
{highp float f=of?2.1:1.9;if(t*d.z>f){highp vec2 g=o+d.xy*(f/z);if(g.x>.05&&g.x<W-.05&&g.y>0.&&g.y<3.){if(of){highp float x=fract(g.x/1.6+h.x)*1.6-.8,id=fract(sin(floor(g.x/1.6+h.x)*12.99+h.z*78.2)*437.5);mediump float dk=BOX_(x,g.y-.37,.70,.37),mo=BOX_(x+.1,g.y-1.0,.27,.17);c=mix(c,vec3(.20,.17,.14),dk);c=mix(c,vec3(.03),mo);if(id>.45)c+=vec3(.20,.42,.75)*(mo*(.25+.9*on)*(.5+.5*step(.4,fract(g.y*19.))));if(dk+mo>.5)glow_=0.;}
else{highp float x=g.x-W*(.28+.44*h.z);mediump float so=max(BOX_(x,g.y-.22,1.0,.22),BOX_(x,g.y-.60,.92,.22));c=mix(c,mix(vec3(.30,.10,.07),mix(vec3(.10,.17,.25),vec3(.36,.33,.27),step(.35,h.x)),step(.3,h.x)),so);highp float y=g.x-W*(h.z>.5?.12:.88);mediump float la=BOX_(y,g.y-1.12,.17-.05*(g.y-1.12)*4.,.14);if(la>.4){glow_=.75;c=vec3(.8,.62,.40);}c=mix(c,vec3(.05),BOX_(y,g.y-.5,.012,.5));if(so>.5)glow_=0.;}}}}
mediump vec3 warm=of?mix(vec3(1.,.90,.74),vec3(.86,.95,1.),step(.45,h.x)):mix(vec3(1.,.68,.40),vec3(1.,.82,.60),h.x);highp vec3 L=q-vec3(W*.5,2.4,Z*.45);mediump float fall=of?.70+.25*smoothstep(0.,3.,q.y):.20+1.25/(1.+.55*dot(L,L));
return c*(warm*(on*fall)+day*(.42*exp(-q.z*.50)+.03))+warm*(glow_*on*2.2);}
#endif
mediump vec3 around(mediump vec3 r,highp float D){float a=r.x/(abs(r.x)+abs(r.z)+1e-3);a=(r.z>0.?1.-a:a-1.)*13.04;float i=floor(a),j=fract(a),h=.08+.32*fract(i*i*.3713+i*.137+.41),h2=.08+.32*fract((i+1.)*(i+1.)*.3713+(i+1.)*.137+.41);h=mix(h,h2,smoothstep(.95,1.,j));mediump vec3 s=sky(vec3(r.x,max(r.y,0.),r.z));if(r.y>.02&&D<300.){mediump vec2 dk=deck(r);s=misted(s,r,mix(vec2(0.,1.),dk,smoothstep(.02,.2,r.y)*smoothstep(300.,200.,D)));}      // no clouds in panes too far away to show them
s=mix(vec3(dot(s,vec3(.25,.6,.15))),s,.74);mediump vec3 b=mix(uBounce*.6+uAmb*.14,s*.40+uBounce*.16,.62);return mix(b,s,smoothstep(h-.006,h+.006,r.y));}
void main(){highp vec3 V=vP-cameraPosition;highp float D=length(V);mediump vec3 v=V/D,n=vN,S=uSun,SC=uSunCol;int k=int(vK.x+.5);
// what this program paints: SIDES the walls and their windows, else what lies flat, and houses of nothing but brick. PARTS: what stands out of a wall close to you
#ifdef SIDES
const bool up=false,plain=false;
#else
const bool plain=true;bool up=abs(n.y)>.5;
#endif
#ifdef PARTS
const bool flat_=false;
#else
const bool flat_=true;
#endif
mediump vec3 c,tint=vT;mediump float cloth=0.,g=0.,ao=1.,self=1.,ro=.85;highp vec3 h=vec3(.5);
highp vec2 wp=abs(vN.y)>.5?vP.xz:abs(vN.x)>.5?vP.zy:vP.xy;const mediump vec3 AV[3]=vec3[3](vec3(.21,.112,.084),vec3(.503,.449,.36),vec3(.52));int L=k==0||k==2||k==8||k==13?0:k==1||k==5||k==7||(k>8&&k<13)?1:2;mediump float panes=k==4?6.:k==1||k==3||k==8||k==10||k==11?4.:2.;bool work=k==3||k==4||k==10||k==11;
#ifdef FAR
const bool wear=false;
#else
const bool wear=true;
#endif
if(up){mediump vec4 q=texture(uWall,vec3(vP.xz/2.1,n.y>0.?4.:5.));mediump float z=texture(uWall,vec3(vP.xz/23.,7.)).b;c=q.rgb*(n.y>0.?(.85+.9*z):.7);if(n.y>0.){if(k==7){if(vH.z>.9&&vH.z<1.1)c=vec3(.40,.385,.355)*(.62+.40*z+.30*q.g);}      // the stone on top of a parapet
else{int R=int(vH.z+.5)&7;highp vec2 f2=fwidth(vP.xz);highp float f=max(max(f2.x,f2.y),.002);mediump float y=dot(q.rgb,vec3(.33)),blot=texture(uWall,vec3(vP.zx/9.3,7.)).a,w=.70+.45*z+.22*blot;
if(R==1){highp float j=abs(fract(vP.x/1.05)-.5)*1.05;c=vec3(.33,.335,.33)*w*(1.-.35*smoothstep(.55,.75,blot))*(1.-.30*(1.-smoothstep(.010,.010+f,j))*min(1.,.02/f));}      // a white skin in strips
else if(R==2){highp float j=abs(fract(vP.z/.95)-.5)*.95;c=vec3(.052,.050,.049)*w*(1.+.9*smoothstep(.5,.7,z))*(1.-.4*(1.-smoothstep(.012,.012+f,j))*min(1.,.024/f));}      // tar and felt
else if(R==3){highp vec2 e=vP.xz/.62,g=abs(fract(e)-.5)*.62,i=floor(e);mediump float jn=max(1.-smoothstep(.007,.007+f,.31-g.x),1.-smoothstep(.007,.007+f,.31-g.y))*min(1.,.014/f);c=mix(vec3(.255,.105,.068),vec3(.225,.115,.080),fract(sin(dot(i,vec2(12.9,78.2)))*437.5))*w*(1.-.5*jn);}      // a terrace of clay tiles
else if(R==4)c=vec3(.30,.265,.205)*w*(.55+2.6*y);      // yellow gravel
else if(R==5)c=vec3(.205,.245,.285)*w*(.75+1.2*y);      // painted blue grey
else if(R==6){mediump vec3 t=mix(vec3(.060,.090,.026),vec3(.135,.110,.040),smoothstep(.35,.65,blot));highp vec2 g=abs(fract(vP.xz/vec2(7.,9.))-.5)*vec2(7.,9.);c=t*(.7+.8*z)*(.55+2.4*y);c=mix(c,vec3(.30,.29,.27)*w,1.-smoothstep(.5,.5+f,min(g.x,g.y)));}      // stonecrop between paths of slabs
}}}
else if(plain){highp vec2 f2=fwidth(wp);highp float f=max(max(f2.x,f2.y),.001);mediump float z=texture(uWall,vec3(wp/9.,7.)).b,fine_=texture(uWall,vec3(wp/1.1,7.)).a,near_=1.-smoothstep(.02,.07,f);
if(vK.y>3.5){mediump vec3 q=vec3(max(dot(texture(uWall,vec3(wp/2.4,2.)).rgb,vec3(.33)),.40));c=tint*q/AV[2]*(.80+.35*z);highp vec2 j=abs(fract(wp/vec2(2.4,1.2)+.5)-.5)*vec2(2.4,1.2),b=abs(fract(wp/vec2(1.2,.6)+vec2(0.,.0))-.5)*vec2(1.2,.6);c*=1.-.38*(1.-smoothstep(.006,.006+f,min(j.x,j.y)))*near_;c*=1.-.5*(1.-smoothstep(.013,.013+f,length(b)))*near_;}      // concrete as it came out of its boards, with the holes of the ties
else{mediump vec3 w=texture(uWall,vec3(wp/1.37,0.)).rgb/AV[0];w=mix(vec3(dot(w,vec3(.33))),w,.6);c=tint*w*vec3(1.16,1.0,.88)*(1.05*(.80+.35*z)*(.86+.28*fine_));}      // brick
highp float up_=vU.y,top=vH.z-vU.y;mediump float run=texture(uWall,vec3(wp.x/2.3,vP.y/19.,7.)).a;c*=1.-.45*smoothstep(.42,.72,run)*exp(-max(top,0.)*.75);c*=mix(1.,.62+.5*fine_,exp(-max(up_,0.)*2.6));ro=.95;}
else{highp float t=floor(vU.y),lay=flat_?(t<.5&&mod(vK.z,2.)>.5?1.:t>vH.y-1.5&&vK.z>1.5?2.:0.):(vH.y<-10.5?-11.-vH.y:-1.-vH.y);highp vec3 at=vec3(vU,float((k>7?k-1:k)*3)+lay);mediump vec4 a=texture(uFa,at),b=texture(uFb,at);c=a.rgb;g=a.a;ao=b.z;bool faces=vK.w<.5||(vK.w>1.5&&vK.w<2.5);if(faces){mediump vec4 s=texture(uFc,at);self=uSun.y<.4?(vK.w<.5?s.b:s.a):(vK.w<.5?s.r:s.g);}else self=0.;if(vH.y<-10.5){self=vK.w<.5||(vK.w>1.5&&vK.w<2.5)?1.:0.;ao=.80;g=0.;mediump vec4 q=texture(uWall,vec3(wp/2.7,7.));mediump float run=texture(uWall,vec3(wp.x/1.3,wp.y/11.,7.)).a;c*=(.62+.50*q.b+.35*q.a)*(1.-.40*smoothstep(.45,.75,run));if(k==3||k==4){highp float y=abs(fract(vP.y/2.4)-.5)*2.4;c=c*(1.-.6*(1.-smoothstep(.008,.008+fwidth(vP.y),y)))+vec3(.012);}}
if(b.a>.02){mediump float z=texture(uWall,vec3(wp/31.+vH.z*.13,7.)).b;mediump vec3 w=vec3(1.);if(wear&&D<130.)w=mix(texture(uWall,vec3(wp/(L==0?1.37:1.7),float(L))).rgb/AV[L],w,smoothstep(90.,130.,D));if(k==6)w=mix(w,vec3(.93),.82*smoothstep(.10,.32,w.r-w.b));if(L==0)w=mix(w,vec3(dot(w,vec3(.33))),k==2?.85:.35);else if(k==9||k==10){w=mix(vec3(dot(w,vec3(.33))),vec3(1.),.55);if(CLOSEBY&&k==10&&D<60.){highp vec2 j=abs(fract(vU*vec2(32.,36.)+.5)-.5)*.2,f2=fwidth(vU)*vec2(6.4,7.2);highp float f=max(max(f2.x,f2.y),.001);w*=1.-.30*(1.-smoothstep(.004,.004+f,min(j.x,j.y)))*min(1.,.012/f);}}      /* small square tiles */c=mix(c,c*1.333*tint*w*(.78+.44*z),b.a);if(L<2)ro=.9;}

#ifndef FAR
mediump vec2 e=(b.xy*2.-1.)*.8;if(vH.y>-10.5)n=normalize(vN+vec3(vN.z,0.,-vN.x)*e.x+vec3(0.,e.y,0.));
highp vec4 sg=SIGNS[k];highp vec2 f=fract(vU);if(lay>.5&&lay<1.5&&sg.y>0.&&vH.y>-10.5&&f.x>sg.x&&f.x<sg.y&&f.y>sg.z&&f.y<sg.w){highp float st=trade(vU.x,vH.z*1.9+vK.w*5.3);if(st>3.5&&st<4.5)st=0.;highp vec2 q=vec2((f.x-sg.x)/(sg.y-sg.x),(st+1.-(f.y-sg.z)/(sg.w-sg.z))/8.);highp float px=length(vec2(dFdx(vU.x),dFdy(vU.x)))/(sg.y-sg.x)*1024.;c=textureLod(uWall,vec3(q,6.),log2(max(px,1.))).rgb;}
#endif
if(g>.02){bool shop=lay>.5&&lay<1.5&&vU.y<.5;highp float nx=shop?(SIGNS[k].y>0.?1.:2.):panes;highp vec2 cu=vec2(vU.x*nx,vU.y*2.);highp vec3 hp=dice(floor(cu)+vec2(vH.z*17.+vK.w*31.,vH.z*3.));h=shop?hp:dice(floor(vec2(vU.x*(work?1.:2.),cu.y))+vec2(vH.z*13.+vK.w*29.,vH.z*5.+2.));mediump float far=smoothstep(.25,.7,fwidth(cu.x)+fwidth(cu.y));mediump vec3 room=c*(.35+.9*h.y);if(!shop&&k!=3){mediump float fy=fract(cu.y);highp float fx=fract(cu.x);mediump float slat=fract(fy*52.),bl=step(.84-.52*hp.x*hp.x,fy)*step(.30,hp.y);mediump vec3 bc=mix(vec3(.40,.38,.33),vec3(.24,.225,.20),hp.z)*mix(.62+.50*slat*(1.6-.6*slat),.90,far);
if(!work&&hp.y<.62&&hp.y>.12){mediump float cw=.13+.17*hp.x,s_=min(fx,1.-fx),cu_=1.-smoothstep(cw-.02,cw+.02,s_+.03*(1.-fy)),fold=.70+.30*sin(fx*(6.4/panes)*46.+sin(fy*3.+hp.z*6.)*.8);bl=max(bl*step(.45,hp.z),cu_);bc=mix(bc,mix(mix(vec3(.46,.42,.35),vec3(.33,.12,.09),step(.72,hp.x)),vec3(.16,.23,.27),step(.72,hp.z))*mix(fold,.85,far),cu_);}
cloth=mix(bl,.28,far);room=mix(room,bc,cloth);}c=mix(c,room,g);}}
mediump float nl=max(dot(n,S),0.),sh=0.;if(nl*self>.004){const highp float a=1./4096.;sh=.5*(texture(uDepth,vS+vec3(a,a*.333,0.))+texture(uDepth,vS+vec3(-a,-a*.333,0.)));
#ifndef FAR
if(CLOSEBY&&sh>.001&&sh<.999)sh=.5*sh+.25*(texture(uDepth,vS+vec3(-a,a*.333,0.))+texture(uDepth,vS+vec3(a,-a*.333,0.)));
#endif
}nl*=self;
mediump vec2 w=texture(uOpen,vec3((vP.x+vF.x*5.+1000.)/3744.,(vP.z+vF.z*5.+1264.)/4064.,(vK.w*9.+.5+clamp((vP.y+vF.y*5.-1.5)/16.,0.,8.))/45.)).rg;mediump float o=w.x,b2=w.y,low=n.y>.5?1.:mix(.72,1.,smoothstep(0.,3.5,vP.y));mediump vec3 r=reflect(v,n),s=hemi(n);mediump float fr=1.-max(-dot(v,n),0.);fr*=fr;fr*=fr;
mediump vec3 li=(s*((.20+1.32*o)*low)+SC*vec3(1.,.93,.84)*(b2*.85*low))*ao+SC*(nl*sh)+lamps(vP,n)*ao;mediump vec3 lit=c*li+mix(uBounce*.8,uAmb,.5)*(o*.05*fr*(1.-g));
if(g>.02){
#ifdef FAR
mediump vec3 rr=reflect(v,normalize(vN+vec3(vN.z,0.,-vN.x)*((h.x-.5)*.009)+vec3(0.,(h.z-.5)*.009,0.)));
#else
mediump vec3 q=vN+vec3(vN.z,0.,-vN.x)*((h.x-.5)*.009+.0011*sin(vP.y*2.1+h.y*9.))+vec3(0.,(h.z-.5)*.009+.0011*sin((vP.x+vP.z)*1.7),0.);mediump vec3 rr=reflect(v,normalize(q));
#endif
mediump float F=(k==3?.34:k==4?.20:.15)+.66*fr;mediump vec3 e=around(rr,D)*(.35+.65*o);mediump vec3 gl=c*li*.75*(1.-F)+e*F;bool shop=vH.y>-10.5&&vU.y<.5&&(vH.y>0.?mod(vK.z,2.)>.5:-1.-vH.y>.5&&-1.-vH.y<1.5);if(shop){highp float st=trade(vU.x,vH.z*1.9+vK.w*5.3);if(st>3.5&&st<4.5)st=0.;if(SIGNS[k].y<=0.)st=4.;
if(CLOSEBY)gl=shopin(vec2(fract(vU.x)*6.4,vU.y*7.2),vec3(dot(v,vec3(vN.z,0.,-vN.x)),v.y,-dot(v,vN)),st,li,D);
else{mediump vec2 u=vec2(fract(vU.x),min(vU.y*2.571,1.));mediump float l=clamp(log2(fwidth(vU.x)*1024.),2.,6.);gl=textureLod(uShop,vec3(u.x,.503+.485*u.y,st),l).rgb*.95;mediump vec4 a=textureLod(uShop,vec3(u.x,.004+.492*u.y,st),l);gl=gl*(1.-a.a)+a.rgb*(1.+li*.55);}      // far off nobody sees how deep it is
gl=gl*(uSunCol.r<1.2?(h.z<.22?.10:.80):uSun.y<.4?.90:.80)*(1.-F)+e*F;}mediump float sp=max(dot(rr,S),0.);sp*=sp;sp*=sp;sp*=sp;sp*=sp;sp*=sp;sp*=sp;gl+=SC*(sp*sp*sh*self*2.5);
mediump float dark=1.-smoothstep(.30,1.2,uSunCol.r),dusk=uSun.y<.4?1.:0.,hz=h.z,on;if(work){highp vec3 fl=dice(vec2(floor(vU.y*2.)*1.7+vH.z*11.,vH.z*2.3+vK.w*.0+4.));hz=fl.x>.62?.50+.5*h.z+.06:fl.x>.40?h.z*.80:h.z*.56;h.x=mix(h.x,fl.y,.8);h.y=mix(h.y,.5,.6);}on=max(dark*step(.52,hz),dusk*step(.80,hz));      /* offices: a floor is at work, or it has gone home */
if(!shop){mediump float up2=fract(vU.y*2.),pow_=on*(.55+.95*h.y)*mix(.55,1.15,dark)*(work?.72:1.);mediump vec3 warm=work?mix(vec3(1.,.90,.74),vec3(.86,.95,1.),step(.45,h.x)):mix(vec3(1.,.68,.40),vec3(1.,.82,.60),h.x),mean=warm*(pow_*(.20+.26*up2));
#ifndef FAR
highp float px=length(vec2(dFdx(vU.x),dFdy(vU.x)))*6.4;mediump float away=smoothstep(.055,.16,px);if(away<.99&&vH.y>-10.5){mediump float W=work?6.4:3.2;highp vec2 at=vec2(fract(vU.x*6.4/W)*W,up2*3.6);mediump vec3 rm=roomin(at,vec3(dot(v,vec3(vN.z,0.,-vN.x)),v.y,-dot(v,vN)),W,h,work,pow_,li,px);
rm=mix(rm,c*(li*.8+warm*(pow_*(.75+.5*up2))),cloth)+vec3(.006)*li;gl=mix(rm*(1.-F)*(k==3?vec3(.72,.86,.90):k==4?vec3(.86,.72,.52):vec3(.90,.94,.93))+e*F+SC*(sp*sp*sh*self*2.5),gl+mean*(1.-fr),away);}else
#endif
gl+=mean*(1.-fr);}lit=mix(lit,gl,g);}
frag=outc(vec4(fine(tone(through(lit,v,D,vP.y,uRV*(vP-uRC)))),1.));})";
}
// asphalt, lanes, crossings, kerbs, flagstones. p: where on the ground. The square in the middle is all flagstones
extern const char* const STREET; const char* const STREET = R"(
// K.y: what the ground is (Map::TOWN ..), K.z: of the road to a bridge its middle, of grass whether paths run across it
// GROUND: which program this is. 0 the streets of Manhattan, 1 those of the boroughs, 2 everything else. Each knows only its own, which is much less work for the chip
mediump float damp(highp vec2 p,highp vec3 K){if(GROUND==0)return 1.;if(K.y>5.5)return 0.;if(K.y<1.5||K.y>2.5)return 1.;highp float kz=floor(p.y/68.+.5),az=abs(p.y-kz*68.),kx=floor((p.x-1350.)/120.+.5),r=max(4.5-abs(p.x-1350.-kx*120.),p.x>1350.?(abs(kz)<.5||abs(kz-21.)<.5?7.:4.5)-az:-99.);return smoothstep(-4.2,-3.8,r);}      // not on the lawns
uniform mediump sampler2DArray uWall;uniform vec4 uOwn[5];
mediump float ln(highp float d,highp float w,highp float f){return (1.-smoothstep(w-f*.7,w+f*.7,abs(d)))*min(1.,2.*w/max(f,1e-4));}
uniform mediump sampler2DArray uYard;
mediump float turf=0.,gloss=0.,high=0.;      // turf: 1 where grass or sand lies: it does not shine. gloss: how smooth the road is there (sealed cracks, wheel tracks, iron, water), high: how far a stone stands up
mediump vec3 tarmac(highp vec2 p,highp float f){highp vec3 q=vec3(p/2.3,4.);mediump vec3 t=texture(uWall,q).rgb;mediump float m=dot(textureLod(uWall,q,max(6.,log2(f*445.))).rgb,vec3(.333));return t*mix(1.,.096/max(m,.03),.8);}      // the picture without its clouds
mediump float grit(highp vec2 p,highp vec2 pr,highp float f){mediump float s1=1.-smoothstep(.0035,.010,f),s2=1.-smoothstep(.009,.026,f);      // the stones themselves, a centimetre and three across, some pale and some dark
highp vec2 a1=pr/.012,a2=p/.031;highp float h1=fract(sin(dot(mod(floor(a1),911.),vec2(12.9898,78.233)))*43758.5),h2=fract(sin(dot(mod(floor(a2),853.),vec2(39.346,11.135)))*43758.5);highp vec2 u1=fract(a1)-.5,u2=fract(a2)-.5+(h2-.5)*.4;mediump float r1=smoothstep(.55,.25,length(u1)),r2=smoothstep(.42,.22,length(u2));return 1.+s1*r1*(h1>.80?.55:h1<.25?-.34:.05)+s2*r2*(h2>.90?.38:h2<.10?-.26:0.);}
mediump vec3 queens(highp vec2 p,highp float D,highp vec3 K){highp vec2 f2=fwidth(p);highp float f=max(max(f2.x,f2.y),.002);mediump float blot=texture(uWall,vec3(p/47.,7.)).b,blo2=texture(uWall,vec3(p/9.3,7.)).a;mediump vec3 tar=tarmac(p,f),slab=texture(uWall,vec3(p/3.05,5.)).rgb;highp vec3 lq=vec3(p/1.45,22.);highp float ll=max(6.,log2(f*706.));mediump vec3 lawn=texture(uYard,lq).rgb;{mediump vec3 mean=vec3(.040,.0885,.013);lawn=mix(lawn*mean/max(textureLod(uYard,lq,ll).rgb,vec3(.004)),mean,smoothstep(7.,32.,D));}lawn=mix(vec3(dot(lawn,vec3(.3,.6,.1))),lawn,.78)*vec3(.80,.80,.78)*(.80+.36*texture(uWall,vec3(p/13.,7.)).b+.16*texture(uWall,vec3(p/57.,7.)).b);
highp float kz=floor(p.y/68.+.5),az=abs(p.y-kz*68.),kx=floor((p.x-1350.)/120.+.5),ax=abs(p.x-1350.-kx*120.),wide=abs(kz)<.5||abs(kz-21.)<.5?7.:4.5;bool over=GROUND==2&&K.y<3.5;const bool boro=GROUND==1;highp float rx=4.5-ax,rz=p.x>1350.?wide-az:-99.,road=boro?max(rx,rz):-99.;
tar=mix(tar,vec3(dot(tar,vec3(.33)))*vec3(1.02,1.,.98),.85)*(.84+.18*blot+.12*(blo2-.5));if(road>0.||over)tar*=grit(p,vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8),f);mediump float w=0.,y=0.,wear=.55+.45*smoothstep(.25,.6,blo2);
if(over){mediump vec3 c=tar*1.1;highp float z=abs(p.y-K.z);y=ln(z-.16,.06,f);w=max(ln(z-8.35,.06,f),ln(z-4.2,.055,f)*step(fract(p.x/9.),.34));mediump float track=max(max(ln(z-1.4,.35,.5),ln(z-2.9,.35,.5)),max(ln(z-5.4,.35,.5),ln(z-7.,.35,.5)));c*=1.-.13*track;highp float j=abs(fract(p.x/20.)-.5)*20.;c=mix(c,vec3(.09,.092,.095)*(.7+.6*step(.5,fract(p.y*6.))),1.-smoothstep(.16-f*.5,.16+f*.5,j));c=mix(c,vec3(.50,.49,.46),w*wear*.85);c=mix(c,vec3(.50,.32,.035),y*wear*.85);return mix(c,slab,step(9.1,z));}
if(road>0.){mediump vec3 c=tar;bool cross_=rx>-1.&&rz>-1.;highp float e=rx>rz?ax:az,o=rx>rz?az-wide:ax-4.5;if(!cross_){if(rx<rz&&wide>5.)y=ln(e-.16,.06,f);else y=ln(e,.055,f)*step(fract((p.x+p.y)/9.),.36);if(o<6.){y=0.;w=step(1.,o)*step(o,4.)*ln(abs(fract((rx>rz?p.x:p.y)/1.2+.5)-.5)*1.2,.30,f);w=max(w,ln(o-5.1,.17,f)*step(.2,e));}}
c*=1.-.45*smoothstep(.5,.0,road);c*=1.-.35*smoothstep(.012,.0,abs(blo2-.5)*.1+abs(blot-.52)*.25);c=mix(c,vec3(.50,.49,.46),w*wear*.85);return mix(c,vec3(.50,.32,.035),y*wear*.85);}
highp int bm=int(floor((p.x-1350.)/120.)),bk=int(floor(p.y/68.))+14;bool yard=false;if(boro&&road<=-4.&&bm>=0&&bm<8&&bk>=0&&bk<54){highp int n=bk*16+bm*2+(fract(p.y/68.)<.5?0:1);yard=(YARDS[n/32]>>uint(n%32)&1u)>0u;}
if(yard){highp vec2 j=abs(fract(p/vec2(3.4,4.25)+.5)-.5)*vec2(3.4,4.25);mediump vec3 c=mix(tar*1.25,slab*vec3(.62,.61,.58),smoothstep(.45,.55,blot))*(.8+.35*(blo2-.2));c*=1.-.45*max(ln(j.x,.012,f),ln(j.y,.012,f));c*=1.-.45*smoothstep(.60,.72,blo2*.5+blot*.55);highp float dr=length(vec2(fract((p.x-1350.)/30.)-.5,0.)*30.+vec2(0.,abs(p.y-floor(p.y/68.)*68.-34.)-3.));c=mix(c,vec3(.03),(1.-smoothstep(.30,.30+f,dr))*.85);return c;}      // behind shops and sheds: concrete and patches of tar, a drain now and then
bool walk=road>-4.||(GROUND==2&&K.y<5.5);if(walk){highp vec2 j=abs(fract(p/1.525+.5)-.5)*1.525;mediump float jn=max(ln(j.x,.008,f),ln(j.y,.008,f)),kb=road>-4.?smoothstep(.17+f,.17-f,-road):0.;highp vec2 fl=floor(p/1.525);mediump vec3 c=slab*vec3(.76,.75,.72)*(.80+.22*fract(sin(dot(fl,vec2(12.9,78.2)))*437.5)+.3*(blot-.5)+.18*(blo2-.5))*(1.-.5*jn);c=mix(c,vec3(.23,.225,.215)*(.8+.4*blo2),kb);return c*(1.-.35*ln(-road-.17,.012,f));}
if(K.y>5.5&&K.y<6.5){mediump float w=.5+.5*sin(p.x*3.1+sin(p.y*.9)*1.7+blot*9.),g=texture(uWall,vec3(p/1.3,7.)).a,h=texture(uWall,vec3(p/.31,7.)).a,st=smoothstep(.44,.30,texture(uWall,vec3(p/3.7+.4,7.)).a);turf=1.;return vec3(.40,.325,.225)*(.66+.30*blot+.30*(blo2-.5)+.04*w+.34*(g-.5)+.22*(h-.5)-.16*st);}
if(K.y>7.5){highp vec2 q=vec2(p.x/.24,p.y/4.8);highp float i=floor(q.x);q.y+=fract(sin(i*12.99)*43.7);highp vec2 j=abs(fract(q)-.5);highp float e=(.5-j.x)*.24,g=(.5-j.y)*4.8,h=fract(sin(i*78.2+floor(q.y)*31.7)*437.5);mediump vec3 c=texture(uYard,vec3(p.y*.42+h*7.,p.x*.42+h*3.,10.)).rgb;c=mix(vec3(dot(c,vec3(.33))),c,.35)*vec3(.98,.93,.86)*(.46+.34*h+.30*(blot-.5)+.2*(blo2-.5));highp float n=length(vec2(abs(e-.05),abs(fract(p.y/1.2)-.5)*1.2));return c*(1.-.80*ln(e,.006,f))*(1.-.7*ln(g,.006,f))*(1.-.6*(1.-smoothstep(.007,.007+f,n)));}      // a pier: boards from side to side
turf=1.;mediump vec3 g=mix(lawn,vec3(.075,.060,.042)*(.7+.6*blo2),smoothstep(.60,.72,blo2*.6+blot*.5));if(K.y>6.5&&K.z>.5){highp vec2 q=vec2(p.x+9.*sin(p.y*.045),p.y+7.*sin(p.x*.05))/vec2(64.,83.);q=abs(fract(q)-.5)*vec2(64.,83.);highp float e=min(q.x,q.y)-1.7+.25*(blo2-.5);g=mix(g,slab*vec3(.80,.72,.60)*(.62+.35*blot),smoothstep(.12+f,-.12-f,e));}return g;}
mediump vec3 ground(highp vec2 p,highp float D,highp vec3 K){if(GROUND>0)return queens(p,D,K)*.62;highp vec2 S=vec2(90.,75.),q=p/S,id=floor(q),l=(fract(q)-.5)*S,a=abs(l),f2=fwidth(p);highp float f=max(max(f2.x,f2.y),.002);mediump float blot=texture(uWall,vec3(p/47.,7.)).b,blo2=texture(uWall,vec3(p/9.3,7.)).a;
bool town=K.y<.5,yard=abs(p.x)<78.&&abs(p.y)<66.;highp vec2 k=vec2(37.4,32.2);for(int i=0;i<5;i++)if(distance(id,uOwn[i].xy)<.5)k=uOwn[i].zw;highp vec2 e=a-k;highp float kerb=max(e.x,e.y);if(yard)kerb=-9.;if(!town)kerb=-9.;
mediump vec3 c;if(kerb<0.){mediump vec3 t=texture(uWall,vec3(p/3.05,5.)).rgb;highp vec2 j=abs(fract(p/1.525+.5)-.5)*1.525;mediump float jn=max(ln(j.x,.008,f),ln(j.y,.008,f));highp vec2 fl=floor(p/1.525);mediump float tone_=fract(sin(dot(fl,vec2(12.9,78.2)))*437.5);c=t*(town?1.:.66)*(.78+.24*tone_+.30*(blot-.5)+.18*(blo2-.5))*(1.-.55*jn);mediump float kb=smoothstep(-.17-f,-.17+f,kerb)*(yard||!town?0.:1.);c=mix(c,vec3(.23,.225,.215)*(.8+.4*blo2),kb);c*=1.-.35*ln(kerb+.17,.012,f)*kb;}
else{highp vec2 m=S*.5-a,sg=sign(l);bool av=e.x>0.&&e.y<=0.,st=e.y>0.&&e.x<=0.;highp float x=av?m.x:m.y,z=av?m.y-(S.y*.5-k.y):m.x-(S.x*.5-k.x),s_=av?p.y:p.x,across=av?l.x:l.y;
// stones in tar: the photograph twice, the second turned and finer, for whoever stands near
highp vec3 q0=vec3(p/2.3,4.);highp vec2 pr=vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8);mediump float near_=1.-smoothstep(.004,.022,f),m0=max(dot(textureLod(uWall,q0,max(6.,log2(f*445.))).rgb,vec3(.333)),.03),g0=dot(texture(uWall,q0).rgb,vec3(.333))/m0,g1=dot(texture(uWall,vec3(pr/.83,4.)).rgb,vec3(.333))/m0,stone=mix(g0,g0*.55+g1*.45,near_),blo3=texture(uWall,vec3(pr/3.9+.37,7.)).b;stone*=grit(p,pr,f);high=(stone-1.)*near_;
c=vec3(.066,.066,.067)*(.30+.70*stone*stone)*(.92+.16*blot+.12*(blo2-.5)+.10*(blo3-.5));mediump float wear=.50+.50*smoothstep(.25,.6,blo2),w=0.,y=0.,track=0.;
if(av||st){highp float lane=av?floor(x/3.8):floor(x/3.4);c*=.93+.14*fract(sin(dot(vec3(lane,av?id.x+sg.x*.3:id.y+sg.y*.3,av?1.:2.),vec3(12.9,78.2,37.7)))*437.5);      // each lane was laid on its own day
highp float seam=ln(x-(av?3.86:.10)+.025*sin(s_*.7)+.012*sin(s_*2.9),.011,f);c*=1.-.45*seam;highp float tr=av?abs(fract(x/3.8)-.5)*3.8:abs(x-1.75);track=ln(tr-.78,.24,.34);mediump float oil=ln(tr,.30,.5)*(.55+.45*smoothstep(18.,4.,z));c*=1.-.13*track-.26*oil*(.5+blo3);gloss+=.16*track+.12*oil;}
// where the street was dug up and filled again: a clean edge, sealed with tar
{highp vec2 cs=vec2(9.7,5.3),g=floor(vec2(s_,across)/cs);highp vec4 o=fract(sin(vec4(dot(g,vec2(127.1,311.7)),dot(g,vec2(269.5,183.3)),dot(g,vec2(419.2,371.9)),dot(g,vec2(97.3,157.1))))*43758.5);if(o.x>.60){highp vec2 h_=vec2(.7+2.6*o.y,.45+1.15*o.z),u=abs((fract(vec2(s_,across)/cs)-.5-vec2(o.z-.5,o.w-.5)*.22)*cs)-h_;highp float d=max(u.x,u.y);mediump float in_=smoothstep(f*.7,-f*.7,d),rim=ln(d,.028,f);c=mix(c,(o.w>.45?vec3(.038,.038,.039):vec3(.088,.086,.082))*(.45+.55*stone*stone)*(.88+.24*blo3),in_);c=mix(c,vec3(.020),rim*.85);gloss=mix(gloss,o.w>.45?.14:.04,in_)+.45*rim;wear*=1.-in_*step(.45,o.w);}}
// cracks, most of them filled with tar that shines
{highp float g=floor(s_/8.7),u=fract(s_/8.7)*8.7,d1=fract(sin(g*12.99+id.x*7.1+id.y*3.7)*437.5),wob=.30*sin(across*1.1+d1*40.)+.13*sin(across*3.1+d1*17.)+.03*sin(across*8.3)+.50*(blo3-.5),e1=u-4.3-wob;
highp float g2=floor(across/3.1),d2=fract(sin(g2*78.2+id.x*5.3+id.y*11.9)*437.5),wo2=.22*sin(s_*.63+d2*30.)+.10*sin(s_*2.3+d2*9.)+.02*sin(s_*7.1)+.45*(blo3-.5),e2=fract(across/3.1)*3.1-1.5-wo2;mediump float a1=step(.45,d1),a2=smoothstep(.02,.2,sin(s_*.11+d2*20.)),snake=max(ln(e1,.020,f)*a1,ln(e2,.018,f)*a2);
c=mix(c,vec3(.014,.014,.015),snake*.85);gloss+=.55*snake;mediump float hair=max(ln(e1+.20*(blo2-.5),.0045,f)*(1.-a1),ln(e2+.18*(blo2-.5),.004,f)*(1.-a2));c*=1.-.6*hair;}
if(av){y=z>5.6?ln(x-.16,.06,f):0.;if(z>5.6)w=ln(x-3.8,.055,f)*step(fract(p.y/9.),.34);w=max(w,step(1.,z)*step(z,4.)*ln(abs(fract(p.x/1.2+.5)-.5)*1.2,.30,f));w=max(w,ln(z-5.1,.17,f)*step(.3,x));}
else if(st){if(z>5.6)y=ln(x,.06,f)*step(fract(p.x/9.),.40);w=step(1.,z)*step(z,4.)*ln(abs(fract(p.y/1.2+.5)-.5)*1.2,.30,f);w=max(w,ln(z-5.1,.17,f)*step(.2,x));}
// covers of iron in a collar of new tar: rings and studs
{highp vec2 g=floor(p/7.3),o=fract(sin(vec2(dot(g,vec2(127.1,311.7)),dot(g,vec2(269.5,183.3))))*43758.5),u=(fract(p/7.3)-.2-.6*o)*7.3;highp float r=length(u);if(o.x>.80&&o.y>.3){c=mix(c,vec3(.040)*(.5+.5*stone),(1.-smoothstep(.56,.56+f,max(abs(u.x),abs(u.y))))*.8);highp vec2 k_=abs(fract(u/.075)-.5);mediump float stud=(1.-smoothstep(.20,.34,max(k_.x,k_.y)))*(1.-smoothstep(.006,.02,f)),ring=max(ln(r-.345,.018,f),ln(r-.20,.012,f)),in_=1.-smoothstep(.375,.375+f,r);c=mix(c,vec3(.060,.055,.050)*(.62+.75*max(stud*step(r,.32),ring)),in_);c*=1.-.65*ln(r-.385,.013,f);gloss=mix(gloss,.42+.25*stud,in_);w*=1.-in_;y*=1.-in_;}}
// the gutter: dust and what the rain leaves, and on some nights a puddle
c*=1.-.42*smoothstep(.60,.0,kerb);c=mix(c,vec3(.105,.090,.068)*(.6+.6*stone),.40*smoothstep(1.3,.1,kerb)*smoothstep(.40,.62,blo2));{mediump float pool=smoothstep(.56,.62,blo2*.55+blo3*.20+blot*.30-.10*smoothstep(.2,2.2,kerb))*(uSunCol.r<1.2?1.:0.);c*=1.-.45*pool;gloss=max(gloss,pool);high*=1.-pool;}
// paint, worn off the stones that stand highest
mediump float chip=smoothstep(.30,.75,wear+.55*(1.15-stone)*near_+.18*(blo3-.5));w*=chip;y*=chip;c=mix(c,vec3(.43,.425,.405)*(.72+.28*stone),w*.88);c=mix(c,vec3(.38,.235,.030)*(.72+.28*stone),y*.90);gloss*=1.-.7*max(w,y);}
return c;}
)";
V3 Town::colour(int k, int t) { if (k == PLAIN) return V3{.16f, .15f, .14f} * (.7f + .2f * (t & 3)); V3 c = TINT[k][t & 7]; const float g = k == GLASS || k == BRONZE || k == BALCONIES || k == FRAME ? .7f : k >= RIBBONS ? .5f : k == IRON || k == CONCRETE || k == STONE ? .4f : .25f; return c * (1 - g) + V3{.07f, .085f, .10f} * g; }
int Town::tints(int k) { return 4; } float Town::brow(int k) { return BROW[k]; }
void Town::put(World& w, vector<uint8_t>& geo, int cube) {
  auto prog = [&](const string& v, const char* f, const char* how = "") { string vs = string(HEAD) + v, fs = string(HEAD) + how + tables() + LOOK + RAYS + CLOUDS + THROUGH + f; Prog p{}; p.vo = ::keep(w.dat, vs.data(), vs.size()); p.vl = vs.size(); p.fo = ::keep(w.dat, fs.data(), fs.size()); p.fl = fs.size(); w.progs.push_back(p); w.mats.push_back(Mat{(int)w.progs.size() - 1, 0, 0, 1, 1, 0}); return (int)w.mats.size() - 1; };
  const string U = "uniform mat4 uLight[3];uniform mat3 uRV;uniform vec3 uRC;\n"; const string FV = "in vec3 position;in vec3 normal;in vec3 iPos;in vec3 iSize;in vec3 iCol;in vec2 iSty;" + U + tables() + OUTS + FLATV; const int b = prog("in vec3 position;in vec3 normal;in vec4 iA;in mat4 instanceMatrix;" + U + tables() + OUTS + PARTV, FRONTF, "#define SIDES\n#define PARTS\n#define CLOSEBY true\n");
  // walls and roofs apart, and each for close by, further on and far away: a program that has less to choose from is much quicker
  const Geo box = w.geos[cube]; auto half = [&](bool lying) { uint16_t ix[24]; int n = 0; for (int f = 0; f < 6; f++) if ((f / 2 == 1) == lying) for (int k : {0, 1, 2, 0, 2, 3}) ix[n++] = f * 4 + k; Geo G = box; G.io = ::keep(geo, ix, n * 2); G.count = n; w.geos.push_back(G); return (int)w.geos.size() - 1; }; const int walls = half(false), lids = half(true);
  static const char* const HOW[5] = {"#define SIDES\n#define CLOSEBY true\n", "#define SIDES\n#define CLOSEBY false\n", "#define SIDES\n#define FAR\n#define CLOSEBY false\n", "#define CLOSEBY true\n", "#define FAR\n#define CLOSEBY false\n"}; int how[5]; for (int k = 0; k < 5; k++) how[k] = prog(FV, FRONTF, HOW[k]);
  for (int k = 0; k < FLATS; k++) { Obj o{}; o.tag = "town"; o.mat = how[k < 5 ? k : k - 2]; o.geo = k < 3 ? walls : k < 5 ? lids : cube; o.order = 0; o.inst = 1; o.ic = -1; o.whole = o.on = true; o.lay = 1; o.num = {(float)k}; w.objs.push_back(o); }
  struct P { V3 p, n; float a[4]; }; size_t most = 0; for (int k = 0; k < KINDS; k++) for (int q = 0; q < 3; q++) { if (k == PLAIN) continue;
    vector<P> v; vector<uint16_t> ix; auto face = [&](V3 a, V3 b, V3 c, V3 d, V3 n) { const int o = v.size(); for (V3 p : {a, b, c, d}) v.push_back({p, n, {(float)q, 0, 0, 0}}); const bool t = dot(cross(b - a, c - a), n) < 0; for (int i : {0, 1, 2, 0, 2, 3}) ix.push_back(o + (t ? (i == 1 ? 2 : i == 2 ? 1 : i) : i)); if (t) { const int m = ix.size(); ix[m - 6] = o; ix[m - 5] = o + 2; ix[m - 4] = o + 1; ix[m - 3] = o; ix[m - 2] = o + 3; ix[m - 1] = o + 2; } };
    vector<const float*> S; for (int i = PIECES[k * 3 + q]; i < PIECES[k * 3 + q + 1]; i++) S.push_back(PIECE[i]); std::stable_sort(S.begin(), S.end(), [](const float* a, const float* b) { return a[4] > b[4]; });      // what stands out furthest first: it hides the rest
    for (const float* s : S) { const float a = s[0], b = s[1], c = s[2], e = s[3], d = s[4]; face({a, c, d}, {b, c, d}, {b, e, d}, {a, e, d}, {0, 0, 1}); if (d < .045f) continue; if (a > .01f) face({a, c, 0}, {a, c, d}, {a, e, d}, {a, e, 0}, {-1, 0, 0}); if (b < TW - .01f) face({b, c, 0}, {b, c, d}, {b, e, d}, {b, e, 0}, {1, 0, 0}); if (e < TH - .01f || q == 2) face({a, e, 0}, {b, e, 0}, {b, e, d}, {a, e, d}, {0, 1, 0}); if (c > .01f) face({a, c, 0}, {b, c, 0}, {b, c, d}, {a, c, d}, {0, -1, 0}); }
    most = std::max(most, ix.size() / 3); const int Z = sizeof(P), n = v.size() * Z, vo = ::keep(geo, v.data(), n), io = ::keep(geo, ix.data(), ix.size() * 2); Geo G{'H', io, (int)ix.size(), (int)v.size()}; G.rad = 11; G.a = {{0, 3, 'f', Z, vo, n, 0}, {1, 3, 'f', Z, vo + 12, n, 0}, {9, 4, 'f', Z, vo + 24, n, 0}}; w.geos.push_back(G);
    Obj o{}; o.tag = "townpart"; o.mat = b; o.geo = w.geos.size() - 1; o.order = 0; o.inst = 2; o.ic = -1; o.whole = o.on = true; o.num = {(float)(k * 3 + q)}; w.objs.push_back(o); }
  LOG("the city's fronts: at most %zu triangles each", most);
}
void Town::start(World& w) {
  for (auto& o : w.objs) { if (o.tag == "town") flat[(int)o.num[0]] = &o; if (o.tag == "townpart") { const int k = (int)o.num[0]; part[k / 3][k % 3] = &o; o.count = 0; } if (o.tag == "rooftop") { top[(int)o.num[0]] = &o; o.count = 0; } }
  auto b = readFile("city.bin"); if (b.size() < 20 || memcmp(b.data(), "TOWN", 4)) { LOG("city.bin is missing"); return; } int L; memcpy(&L, &b[4], 4); size_t at = 8;
  if (auto s = readFile("shops.bin"); s.size() > 20 && !memcmp(s.data(), "SHOP", 4)) { int hd[3]; memcpy(hd, &s[4], 12); size_t p = 16; GLuint t; glGenTextures(1, &t); glActiveTexture(GL_TEXTURE0); glBindTexture(GL_TEXTURE_2D_ARRAY, t); glTexStorage3D(GL_TEXTURE_2D_ARRAY, hd[2], 0x93D4, hd[0], hd[0], hd[1]); for (int m = 0; m < hd[2]; m++) { const int n = hd[0] >> m, q = (n + 5) / 6; const size_t z = (size_t)q * q * 16 * hd[1]; if (p + z > s.size()) break; glCompressedTexSubImage3D(GL_TEXTURE_2D_ARRAY, m, 0, 0, 0, n, n, hd[1], 0x93D4, z, &s[p]); p += z; }
    glTexParameteri(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR); glTexParameteri(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_MAG_FILTER, GL_LINEAR); for (GLenum e : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(GL_TEXTURE_2D_ARRAY, e, GL_CLAMP_TO_EDGE); w.named["uShop"] = t; } else LOG("shops.bin is missing");
  for (int k = 0; k < 3; k++) { int hd[3]; memcpy(hd, &b[at], 12); at += 12; const int bl = hd[2]; GLuint t; glGenTextures(1, &t); glActiveTexture(GL_TEXTURE0); glBindTexture(GL_TEXTURE_2D_ARRAY, t); const GLenum F = bl == 6 ? (k ? 0x93B4 : 0x93D4) : (k ? 0x93B7 : 0x93D7); glTexStorage3D(GL_TEXTURE_2D_ARRAY, hd[1], F, hd[0], hd[0], L);
    for (int m = 0; m < hd[1]; m++) { const int n = hd[0] >> m, q = (n + bl - 1) / bl; const size_t sz = (size_t)q * q * 16 * L; if (at + sz > b.size()) break; glCompressedTexSubImage3D(GL_TEXTURE_2D_ARRAY, m, 0, 0, 0, n, n, L, F, sz, &b[at]); at += sz; }
    glTexParameteri(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR); glTexParameteri(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_MAG_FILTER, GL_LINEAR); glTexParameterf(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_MAX_ANISOTROPY_EXT, k ? 2 : 4); for (GLenum p : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(GL_TEXTURE_2D_ARRAY, p, GL_REPEAT); pic[k] = t; w.named[k == 0 ? "uFa" : k == 1 ? "uFb" : "uFc"] = t; } w.forget();
}
void Town::roofs(World& w, V3 eye) {
  if (!top[0] || len(eye - roofed) < 5) return; roofed = eye; static const float FINE[TOPS] = {45, 30, 20, 40, 40, 60, 60, 25}, FAR[TOPS] = {520, 260, 130, 1500, 1500, 1500, 1500, 110}; static std::vector<float> L[TOPS * 2]; for (auto& l : L) l.clear();
  for (const Top& t : tops) { const float d = len(t.p - eye); if (d > FAR[t.k]) continue; const float c = std::cos(t.a), s = std::sin(t.a), M[16] = {c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, t.p.x, t.p.y, t.p.z, 1}; auto& l = L[t.k * 2 + (d > FINE[t.k])]; l.insert(l.end(), M, M + 16); } for (int k = 0; k < TOPS * 2; k++) if (top[k]) w.instances(*top[k], L[k].data(), L[k].size() / 16);
}
void Town::begin() { for (auto& a : list) for (auto& l : a) l.clear(); shown = 0; }
void Town::add(V3 p, V3 s, float code, V3 eye) {
  const V3 h = s * .5f; if (std::fabs(eye.x - p.x) > h.x + NEAR || std::fabs(eye.z - p.z) > h.z + NEAR || std::fabs(eye.y - p.y) > h.y + NEAR) return; const int k = kind(code), c = (int)code - 1, NV = std::max(1, (int)std::floor(s.y / TH + .5f)); const float D = DEEP[k];
  static const V3 N[4] = {{1, 0, 0}, {-1, 0, 0}, {0, 0, 1}, {0, 0, -1}}; for (int f = 0; f < 4; f++) { const V3 n = N[f], r{n.z, 0, -n.x}; const float hn = f < 2 ? h.x : h.z, full = (f < 2 ? s.z : s.x), W = full - 2 * D; if (dot(eye - p, n) < hn - 1.2f || (f < 2 && c >> (17 + f) & 1)) continue; const bool cut0 = c >> (f == 2 ? 18 : 17) & 1 && f > 1, cut1 = c >> (f == 2 ? 17 : 18) & 1 && f > 1; const int NU = std::max(1, (int)std::floor(full / TW + .5f)); const float sx = W / NU / TW, sy = s.y / NV / TH;
    for (int j = 0; j < NV; j++) for (int i = 0; i < NU; i++) { V3 o = p + n * (hn - D) - r * (W / 2) + r * (W * i / NU) + V3{0, s.y * j / NV - h.y, 0}, m = o + r * (W / NU / 2) + V3{0, s.y / NV / 2, 0}; if (len(m - eye) > NEAR) continue; const int q = j == 0 && shops(code, f) ? 1 : j == NV - 1 && (c & 16) ? 2 : 0; auto& L = list[k][q]; const float M[16] = {r.x * sx, 0, r.z * sx, (i == 0 && !cut0 ? 1.f : 0) + (i == NU - 1 && !cut1 ? 2.f : 0), 0, sy, 0, (float)i, n.x, 0, n.z, (float)j, o.x, o.y, o.z, code}; L.insert(L.end(), M, M + 16); shown++; } }
}
void Town::end(World& w) { for (int k = 0; k < KINDS; k++) for (int q = 0; q < 3; q++) if (part[k][q]) w.instances(*part[k][q], list[k][q].data(), list[k][q].size() / 16); }
