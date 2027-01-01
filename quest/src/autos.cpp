// How the cars look: paint under clear lacquer, glass you can just see through, lamps that burn, wheels that turn. Their shapes come from model/cars.bin (tools/cars/cars.py)
#include "traffic.h"
#include "files.h"
#include "street.h"
#include <cstring>
using std::string; using std::vector;
extern const char *const HEAD, *const LOOK, *const RAYS, *const CLOUDS, *const THROUGH;
static float smoothstep(float a, float b, float x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
namespace {
struct V_ { V3 p, n; float t[4], m[4]; };      // t: what it turns about and how (1 wheel that steers, 2 wheel, 3 steers only, 4 whoever drives, 5 the sign of a cab); m: what it is made of, how open it is, where on a plate
struct Mesh_ { vector<V_> v; vector<uint16_t> ix; }; Mesh_ mesh[Traffic::MODELS][Traffic::LODS];
enum { PAINT, GLASS_, PLASTIC, GLOSS, CHROME, GAP, LENS, DRL, BOWL, TAIL, STOP_, AMBER_, BACKUP, PLATE, TYRE_, RIM, DISC, INSIDE, SEAT, SKIN, CLOTH, MESH, TAXI, UNDER, BOX_, BAR, SIGN, SEATB };
size_t keep_(vector<uint8_t>& to, const void* d, size_t n) { while (to.size() & 3) to.push_back(0); const size_t o = to.size(); to.insert(to.end(), (const uint8_t*)d, (const uint8_t*)d + n); return o; }
// instanceMatrix: the car; in its fourth row its paint (from 16 on: with what is written on it; + 32 a cab, + 64 somebody drives), how far its wheels have turned, how far they steer, which lamps burn (1 lights, 2 brakes, 4 left, 8 right, 16 the ones that flash on the roof)
const char* const AV = R"(in vec3 position;in vec3 normal;in vec4 iA;in vec4 iB;in mat4 instanceMatrix;uniform mat4 uLight[3];uniform mat3 uRV;uniform vec3 uRC;
out highp vec3 vS;out highp vec3 vP;out highp vec3 vA;out highp vec3 vG;out vec3 vN;out highp vec3 vL;out highp vec3 vM;out mediump vec3 vK;flat out mediump vec4 vI;
void main(){mat3 R=mat3(instanceMatrix);vec3 p=position,n=normal;float w=iA.w,id=instanceMatrix[0].w,who=floor(id/64.+.01),cab=floor(mod(id,64.)/32.+.01);
if(w>.5&&w<3.5){vec3 d=p-iA.xyz;if(w<2.5){float a=instanceMatrix[1].w,c=cos(a),s=sin(a);d.yz=vec2(c*d.y-s*d.z,s*d.y+c*d.z);n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z);}if(w<1.5||w>2.5){float a=instanceMatrix[2].w,c=cos(a),s=sin(a);d.xz=vec2(c*d.x+s*d.z,c*d.z-s*d.x);n.xz=vec2(c*n.x+s*n.z,c*n.z-s*n.x);}p=iA.xyz+d;}
vK=n;if((w>3.5&&w<4.5&&who<.5)||(w>4.5&&w<5.5&&cab<.5)||(w>5.5&&mod(id,32.)<15.5))p=vec3(0.,.6,0.);
vP=R*(p-vec3(0.,MID,0.))+instanceMatrix[3].xyz;vN=R*n;vL=position;vM=vec3(iB.y,iB.zw);vI=vec4(iB.x,mod(id,32.),instanceMatrix[3].w,cab);vS=(uLight[distance(instanceMatrix[3].xz,uLight[2][0].xy)>uLight[2][0].z?1:0]*vec4(vP+vN*.08,1.)).xyz*.5+.5;vA=uRV*(vP-uRC);vec3 g=instanceMatrix[3].xyz;g.y+=1.;vG=vec3((g.x+1000.)/3744.,(g.z+1264.)/4064.,(clamp((g.y-1.5)/16.,0.,8.)+36.5)/45.);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vP-cameraPosition),1.);})";
const char* const AF = R"(uniform highp sampler2DShadow uDepth;uniform highp sampler3D uOpen;uniform mediump sampler2DArray uCar;in highp vec3 vS;in highp vec3 vP;in highp vec3 vA;in highp vec3 vG;in vec3 vN;in highp vec3 vL;in highp vec3 vM;in mediump vec3 vK;flat in mediump vec4 vI;)" LAMPS R"(
const mediump vec3 COAT[16]=vec3[16](vec3(.72,.34,.012),vec3(.012,.013,.015),vec3(.62,.63,.62),vec3(.060,.064,.070),vec3(.30,.315,.33),vec3(.020,.035,.075),vec3(.23,.014,.012),vec3(.145,.152,.16),vec3(.66,.665,.66),vec3(.018,.040,.032),vec3(.028,.030,.034),vec3(.36,.335,.29),vec3(.045,.085,.17),vec3(.085,.030,.022),vec3(.44,.45,.455),vec3(.60,.605,.60));
const mediump vec3 INK[8]=vec3[8](vec3(.012,.05,.24),vec3(.012,.05,.24),vec3(.03,.13,.06),vec3(.55,.10,.02),vec3(.012,.05,.24),vec3(.03,.06,.17),vec3(.02,.10,.30),vec3(.50,.03,.02));      // what is written on the kinds
// what a shiny side gives back: the street the car stands in. The house fronts are where they really are, left and right of it and round the corner, each with its own colour, height and windows, sun on the one side and not on the other; over them the sky, below the road
highp float some(highp vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
mediump vec3 soft_(mediump vec3 r){mediump vec3 s=sky(vec3(r.x,max(r.y,.12),r.z)),w=vec3(.26,.20,.15)*(hemi(vec3(r.x,0.,r.z))*.75+uSunCol*(.30*max(dot(-r.xz,uSun.xz),0.)+.06)),g=vec3(.060)*(hemi(vec3(0.,1.,0.))*.8+uSunCol*max(uSun.y,0.)*.5);return mix(mix(g,w,smoothstep(-.30,.12,r.y)),s,smoothstep(.22,.85,r.y));}
mediump vec3 round_(highp vec3 r,mediump float ro){
if(ro>.25)return soft_(r);
bool bo=vP.x>1290.;highp vec2 C=bo?vec2(120.,68.):vec2(90.,75.),H=bo?vec2(9.,9.5):vec2(12.5,10.),q=vP.xz-(bo?vec2(1350.,0.):vec2(0.)),d=r.xz,n;d+=vec2(equal(d,vec2(0.)))*1e-4;highp vec2 n_=floor(q/C+.5);q-=n_*C;bool s_=abs(q.x)>H.x;if(s_){q=q.yx;d=d.yx;H=H.yx;C=C.yx;}
highp float t=(sign(d.x)*H.x-q.x)/d.x;t=t<0.?1.:t;highp float w=q.y+d.y*t,k=floor(w/C.y+.5),m=w-k*C.y,id=k*7.+sign(d.x);if(abs(m)<H.y){t+=(sign(d.y)*H.y-m)/d.y;w=q.x+d.x*t;n=vec2(0.,-sign(d.y));id+=3.3*sign(d.y)+floor(w/C.x)*5.;}else n=vec2(-sign(d.x),0.);if(s_)n=n.yx;
highp float y=vP.y+r.y*t,b=floor(w/12.5),h1=some(vec2(b,id)+n_*3.),h2=fract(h1*17.31),top=bo?6.+7.*h1*h1:15.+46.*h1*h1;
mediump vec3 up=sky(vec3(r.x,max(r.y,.0),r.z)),sc=uSunCol,N3=vec3(n.x,0.,n.y),hz=sky(vec3(r.x,.04,r.z));
#ifndef FAR
if(r.y>.02){mediump vec2 dk=deck(r);up=misted(up,r,mix(vec2(0.,1.),dk,smoothstep(.02,.2,r.y)));}
#endif
mediump float nl=max(dot(N3,uSun),0.),lit=smoothstep(-2.,2.,y-(bo?8.:24.)+2.*H.x*uSun.y/max(nl,.06));mediump vec3 al=h2<.30?vec3(.27,.105,.062):h2<.55?vec3(.43,.36,.26):h2<.72?vec3(.34,.24,.16):h2<.86?vec3(.24,.25,.26):vec3(.10,.115,.13);
#ifndef FAR
{highp vec2 g=vec2(w/2.9,(y-4.3)/3.5),f=fwidth(g);highp vec2 c_=floor(g),u=fract(g);mediump float aa=1.-smoothstep(.25,.9,max(f.x,f.y)),pn=smoothstep(.20,.20+f.x+.02,u.x)*smoothstep(.80,.80-f.x-.02,u.x)*smoothstep(.20,.20+f.y+.02,u.y)*smoothstep(.84,.84-f.y-.02,u.y);pn=mix(.36,pn,aa);mediump float on=step(.55,some(c_+id))*uNight;
if(y<4.3){pn=smoothstep(.5,.8,y)*smoothstep(3.9,3.5,y)*smoothstep(.0,.04,abs(fract(w/4.2)-.5));on=step(.25,h1)*(.25+1.6*uNight);al*=.7;}
mediump vec3 wl=al*(hemi(N3)*.85+sc*nl*lit),pa=mix(al*.12,hz*.42,.55)*(.55+.6*some(c_+3.))+vec3(1.,.74,.46)*on*.55;al=mix(wl,pa,pn);}
#else
al=mix(al,vec3(.06),.34)*(hemi(N3)*.85+sc*nl*lit)+vec3(1.,.74,.46)*uNight*.10;
#endif
al=mix(hz,al,exp(-t*.0042));highp float e=fwidth(y)+.15;mediump vec3 c=mix(al,up,smoothstep(top-e,top+e,y));
highp float tg=max(vL.y,.04)/max(-r.y,.0001);if(r.y<0.){mediump vec3 g=vec3(.062,.060,.058)*(hemi(vec3(0.,1.,0.))*.8+sc*max(uSun.y,0.)*.45)*smoothstep(-.1,1.5,tg);g=mix(g,hz,.5*(1.-exp(-tg*.012)));highp float e2=fwidth(tg/t)+.02;c=mix(g,c,smoothstep(1.-e2,1.+e2,tg/t));}return c;}
mediump float glyph(highp vec2 u,int k){const int F[16]=int[16](31599,29847,29671,31689,31183,31215,18727,31727,31695,23533,29263,31015,15563,31143,24429,23213);if(u.x<0.||u.x>=1.||u.y<0.||u.y>=1.)return 0.;ivec2 c=ivec2(u*vec2(3.,5.));return float((F[k&15]>>(c.y*3+(2-c.x)))&1);}
// the word on the roof, as strokes
mediump float seg(highp vec2 p,highp vec2 a,highp vec2 b){p-=a;b-=a;return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.));}
mediump float taxi(highp vec2 p){highp float i=floor(p.x),d=9.;p.x-=i;if(i==0.)d=min(seg(p,vec2(.12,.9),vec2(.88,.9)),seg(p,vec2(.5,.9),vec2(.5,.1)));else if(i==1.)d=min(min(seg(p,vec2(.1,.1),vec2(.5,.9)),seg(p,vec2(.5,.9),vec2(.9,.1))),seg(p,vec2(.25,.38),vec2(.75,.38)));else if(i==2.)d=min(seg(p,vec2(.14,.1),vec2(.86,.9)),seg(p,vec2(.14,.9),vec2(.86,.1)));else if(i==3.)d=seg(p,vec2(.3,.1),vec2(.3,.9));return d;}
void main(){highp vec3 V=vP-cameraPosition;highp float D=length(V);mediump vec3 v=V/D,N=normalize(vN),n=N,S=uSun,SC=uSunCol;int m=int(vI.x+.5),lamp=int(vI.z+.5);if(!gl_FrontFacing)n=-n;mediump float ao=vM.x,o=texture(uOpen,vG).r,ro=.5,f0=.04,me=0.,coat=0.;mediump float lac=1.;mediump vec3 c=vec3(.02),e=vec3(0.);bool on=(lamp&1)>0,stop_=(lamp&2)>0;
switch(m){
case 0:c=COAT[min(int(vI.y+.5),15)];ro=.42;coat=1.;
#ifndef FAR
if(vI.y>1.5&&vI.y<14.5&&abs(vI.y-8.)>.5){highp vec3 q=floor(vL*900.);mediump float f=fract(sin(dot(mod(q,61.),vec3(12.99,78.23,37.7)))*437.5);c*=1.+(f-.5)*.16*smoothstep(1.6,.5,D);}      // flakes of metal, for who looks closely
#endif
break;
case 1:c=vec3(.010,.012,.013);ro=.02;coat=1.;break;
case 2:c=vec3(.022,.022,.023);ro=.75;break;case 3:c=vec3(.006,.006,.007);ro=.2;coat=1.;break;case 4:c=vec3(.62,.63,.64);ro=.12;me=1.;break;case 5:c=vec3(.003);ro=1.;f0=0.;break;
case 6:{mediump float l=.5+.5*sin(vL.x*150.+vL.y*30.);c=vec3(.13,.135,.14)*(.55+.45*l);ro=.1;coat=1.;if(on)e=vec3(1.,.93,.80)*(1.4+2.6*max(-dot(v,N),0.));}break;
case 7:c=vec3(.5);ro=.3;e=vec3(1.,.98,.95)*(on?4.5:1.7);break;case 8:c=vec3(.5);me=1.;ro=.1;break;
case 9:{mediump float l=.75+.25*sin(vL.y*420.);c=vec3(.20,.006,.005)*l;ro=.1;coat=1.;if(on)e=vec3(.75,.022,.012)*l;if(stop_)e+=vec3(.9,.03,.016);}break;
case 10:c=vec3(.30,.010,.008);ro=.1;coat=1.;if(on)e=vec3(1.7,.05,.03);if(stop_)e=vec3(5.,.22,.10);break;
case 11:{bool side_=vL.x>0.?(lamp&4)>0:(lamp&8)>0;c=vec3(.50,.16,.015);ro=.15;coat=1.;if(side_&&fract(uTime*1.45)<.52)e=vec3(4.,1.35,.10);else if(on)e=vec3(.35,.11,.008);}break;
case 12:c=vec3(.45);ro=.15;coat=1.;break;
case 13:{highp vec2 u=vec2(vM.y,vM.z);c=mix(vec3(.72,.60,.24),vec3(.74,.73,.70),step(.5,fract(vI.y*.37)));c=mix(c,vec3(.02,.035,.10),step(.84,u.y));highp vec2 q=vec2((u.x-.08)*8.35,(u.y-.20)/.50);int k=int(q.x);highp float w=fract(q.x);int s_=int(fract(sin(vI.y*12.9+float(k)*78.2+vI.w*3.)*437.5)*15.99);if(q.x>0.&&q.x<7.)c=mix(c,vec3(.02,.03,.08),glyph(vec2((w-.12)/.72,q.y),s_));ro=.4;}break;
case 14:c=vec3(.0125,.0125,.013)*(.8+.4*fract(vL.x*40.));ro=.85;break;case 15:c=vec3(.42,.425,.43);ro=.30;me=.85;break;case 16:c=vec3(.20,.195,.19);ro=.45;me=.7;break;
case 17:c=vec3(.016,.016,.017);ro=.7;break;case 18:c=vec3(.030,.027,.025);ro=.6;break;case 19:c=mix(vec3(.26,.135,.085),vec3(.085,.042,.026),step(.5,fract(vI.y*.43)));ro=.55;break;case 20:c=COAT[int(mod(vI.y*5.+3.,16.))]*.5;ro=.9;break;
case 21:c=vec3(.004);ro=.8;f0=.01;break;
case 22:{c=vec3(.62,.55,.36);ro=.35;highp vec2 q=vec2((vL.x*(vL.z>-.45?1.:-1.)+.235)/.47*4.,0.);q.y=(vL.y-TOPY)/.10;mediump float t=abs(N.z)>.4?1.-smoothstep(.07,.11,taxi(vec2(q.x,q.y))):0.;e=on?vec3(1.,.80,.42)*1.5*(1.-t):vec3(0.);c=mix(c,vec3(.01),t);}break;
case 23:c=vec3(.010,.010,.011);ro=.9;f0=.02;break;
case 25:{c=vec3(.10);ro=.15;coat=1.;if((lamp&16)>0){mediump float q=fract(uTime*2.1+(vL.x>0.?.5:0.)),f=step(q,.46)*step(.3,fract(q*6.5));bool am=vM.y>6.5;e=(am?(vL.x>0.?vec3(1.,.05,.03):vec3(1.,.95,.88)):abs(vL.x)<.1?vec3(.9,.9,1.):vL.x>0.?vec3(1.,.04,.03):vec3(.05,.14,1.))*(f*6.);c=e*.05+.05;}else c=mix(vec3(.30,.02,.02),vec3(.02,.03,.22),step(vL.x,0.))*.6;}break;
case 26:{c=vec3(.006);ro=.2;coat=1.;highp vec2 q=vec2(.5+vL.x/1.72,(vL.y-2.60)/.22)*vec2(38.,7.),u=floor(q)+.5,d=fract(q)-.5;int r=int(vI.w>.5?3.:mod(vI.y*7.,4.));highp vec2 g=vec2((u.x-9.)/4.,(u.y-1.)/5.);int k=int(floor(g.x));mediump float l=k>=0&&k<3?glyph(vec2(fract(g.x)*1.3333,g.y),k==0?1+r:k==1?r+3:r*2+1):u.x>24.&&u.x<34.&&u.y>2.&&u.y<5.?step(.5,some(u+float(r))):0.;e=vec3(1.,.46,.06)*(l*(1.-smoothstep(.30,.46,length(d)))*3.4);}break;
case 27:c=vec3(.028,.055,.12);ro=.7;break;
case 24:{c=vec3(.58,.585,.58);ro=.4;
#ifndef FAR
highp float j=abs(fract(vL.z/1.22)-.5)*1.22;mediump float riv=(1.-smoothstep(.004,.006,length(vec2(j-.02,(fract(vL.y/.10)-.5)*.10))));c*=1.-.25*riv-.35*(1.-smoothstep(.001,.003,j));
#endif
}break;}
#ifndef SEEN
if(m==0||m==24){      // its picture: lines between the panels, what is black, how open each spot lies, and what is written there
mediump vec3 k=abs(vK);highp vec3 q=vL/vM.z,gx=dFdx(q),gy=dFdy(q);highp vec2 uv,a,b;highp float s=sign(vL.x);if(k.x>k.y*.72&&k.x>k.z*.72){uv=vec2(q.z+.5,q.y);a=gx.zy;b=gy.zy;}else if(k.y>k.z){uv=vec2(q.z+.5,.5+abs(q.x));a=vec2(gx.z,gx.x*s);b=vec2(gy.z,gy.x*s);}else{uv=vec2(q.y+(q.z<0.?.5:0.),.75+abs(q.x));a=vec2(gx.y,gx.x*s);b=vec2(gy.y,gy.x*s);}
mediump vec3 t=textureGrad(uCar,vec3(uv,vM.y),a,b).rgb;if(m==0||k.x>.5)ao=m==0?t.g:ao*t.g;
if(vI.y>15.5){highp float zc=vM.y<1.5?-.11:vM.y<2.5?-1.48:vM.y<3.5?-1.50:vM.y<4.5?-.12:vM.y<5.5?.20:vM.y<6.5?-1.:-1.45,z=vL.x>0.?2.*zc-vL.z:vL.z;mediump float w=textureLod(uCar,vec3(z/vM.z+.5,q.y,vM.y),max(0.,.5*log2(max(dot(gx,gx),dot(gy,gy))*1048576.)-.6)).a*step(max(k.y,k.z),k.x);c=mix(c,INK[int(vM.y+.5)],w);}      // it reads from left to right on both sides
c=mix(c*(.05+.95*t.r),vec3(.016),t.b);lac=t.r*(1.-.55*t.b);}
#endif
if(vM.y>5.5&&vM.y<6.5&&on){if(m==17||m==18||m==27||m==23||m==22)e+=(c+.05)*vec3(1.,.95,.84)*(2.2*uNight);else if(m==1)e=vec3(.34,.31,.25)*(uNight*(.6+.4*step(.35,fract(vL.z*.8))));}      // a bus is lit inside
const highp float a_=1./4096.;mediump float nl=max(dot(n,S),0.),sh=0.;if(nl>.004)sh=.5*(texture(uDepth,vS+vec3(a_,a_*.333,0.))+texture(uDepth,vS+vec3(-a_,-a_*.333,0.)));
mediump vec3 r=reflect(v,n),H=normalize(S-v),amb=hemi(n)*(.26+1.25*o);mediump float nv=clamp(-dot(v,n),0.,1.),nh=max(dot(n,H),0.),fr=1.-nv;fr=fr*fr;fr=fr*fr*(1.-nv);highp float A=ro*ro,A2=A*A,d=nh*nh*(A2-1.)+1.;mediump float sp=min(A2/(3.14*d*d)*.25/mix(.25+.75*max(nl,nv),1.,A),14.);mediump vec3 F0=mix(vec3(f0),c,me),F=F0+(max(vec3(1.-ro),F0)-F0)*fr;
#ifdef SEEN
// glass you look through: what it gives back, over what is behind it
mediump float Fc=.075+.925*fr;mediump vec3 L_=round_(r,.02)*((.35+.65*o)*Fc)+vec3(.006,.008,.008);highp float s2=max(dot(r,S),0.);s2=pow(s2,900.);L_+=SC*(s2*sh*7.);/* the panes behind the front doors are dark, as they are on most cars */ frag=vec4(outc(vec4(tone(through(L_,v,D,vP.y,vA)),1.)).rgb,1.-(1.-Fc)*(vM.y<.5||abs(vM.y-4.)<.5?mix(.13,.42,smoothstep(-.34,-.28,vL.z)):abs(vM.y-6.)<.5?.58:.34));
#else
mediump vec3 L_=c*(1.-me)*(amb*ao+SC*(nl*sh*min(1.,ao*1.4))+lamps(vP,n)*ao);
if(coat>.5){mediump float Fc=.055+.945*fr;if(m==0&&vI.y>1.5&&vI.y<14.5&&abs(vI.y-8.)>.5){mediump float fl=.45+.55*nv;L_=L_*.55+(soft_(r)*1.15+SC*sp*nl*sh*.8)*c*fl*ao*(.35+.65*o)*1.25;}L_=L_*(1.-Fc)+SC*c*(sp*nl*sh*1.6)+round_(r,.03)*(lac*Fc*(.35+.65*o)*min(1.,ao*1.5));highp float s2=max(dot(r,S),0.);s2*=s2;s2*=s2;s2*=s2;s2*=s2;s2*=s2;s2*=s2;s2*=s2;s2*=s2;L_+=SC*(s2*s2*sh*(Fc+.02)*60.);}
else L_+=round_(r,A)*F*((.35+.65*o)*ao)+SC*F*(sp*nl*sh*3.14);
L_+=e;frag=outc(vec4(fine(tone(through(L_,v,D,vP.y,vA))),1.));
#endif
})";
// the dark a car throws: round its wheels, and where it keeps the sun off. instanceMatrix: to its side (half its width in w), forward (half its length), height of body and roof, where
const char* const DV = R"(in vec3 position;in mat4 instanceMatrix;uniform vec3 uSun,uSunCol;uniform mat4 uLight[3];out highp vec2 vQ;flat out highp vec4 vZ;flat out highp vec2 vD;flat out highp vec2 vW;flat out mediump float vO;uniform highp sampler2DShadow uDepth;
void main(){vec3 X=instanceMatrix[0].xyz,Z=instanceMatrix[1].xyz,o=instanceMatrix[3].xyz;vZ=vec4(instanceMatrix[0].w,instanceMatrix[1].w,instanceMatrix[2].xy);vW=vec2(vZ.x-.12,instanceMatrix[2].w);vec2 s=uSun.xz/max(uSun.y,.18);vD=vec2(dot(vec3(s.x,0.,s.y),X),dot(vec3(s.x,0.,s.y),Z));vec2 lo=min(vec2(0.),-vD*vZ.w),hi=max(vec2(0.),-vD*vZ.w),e=vZ.xy+.55;vQ=mix(lo-e,hi+e,position.xz+.5);vec3 p=o+X*vQ.x+Z*vQ.y;p+=(cameraPosition-p)*.005;vec3 q=(uLight[distance(o.xz,uLight[2][0].xy)>uLight[2][0].z?1:0]*vec4(o+vec3(0.,instanceMatrix[2].y+.4,0.),1.)).xyz*.5+.5;vO=textureLod(uDepth,q,0.)*instanceMatrix[2].z*smoothstep(.02,.25,max(uSunCol.r,uSunCol.b));gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p-cameraPosition),1.);})";
const char* const DF = R"(in highp vec2 vQ;flat in highp vec4 vZ;flat in highp vec2 vD;flat in highp vec2 vW;flat in mediump float vO;float off(vec2 p,vec2 h){vec2 q=abs(p)-h+.25;return length(max(q,0.))+min(max(q.x,q.y),0.)-.25;}
void main(){float d=off(vQ,vZ.xy),a=.78*(1.-smoothstep(-.30,.42,d)),s=0.;for(int i=0;i<4;i++){float h=mix(.25,vZ.z,float(i)/3.);s=max(s,1.-smoothstep(-.05,.05+.06*h,off(vQ+vD*h,vZ.xy-.04)));}s=max(s,1.-smoothstep(-.06,.10,off(vQ+vD*vZ.w+vec2(0.,.25),vZ.xy*vec2(.80,.50))));s=max(s,1.-smoothstep(-.06,.10,off(vQ+vD*mix(vZ.z,vZ.w,.5)+vec2(0.,.25),vZ.xy*vec2(.88,.60))));vec2 w=(abs(vQ)-vW)/vec2(.19,.26);a=max(a,.93*exp(-dot(w,w)));frag=vec4(0.,0.,0.,max(a,s*vO*.80));})";
// what its lamps lay on the road: two pools that run together
const char* const BV = R"(in vec3 position;in mat4 instanceMatrix;out highp vec2 vQ;flat out mediump float vO;void main(){vec3 X=instanceMatrix[0].xyz,Z=instanceMatrix[1].xyz;vQ=vec2(position.x*13.,(position.z+.5)*24.+.2);vO=instanceMatrix[0].w;vec3 p=instanceMatrix[3].xyz+X*vQ.x+Z*vQ.y;p+=(cameraPosition-p)*.006;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p-cameraPosition),1.);})";
const char* const BF = R"(in highp vec2 vQ;flat in mediump float vO;void main(){mediump float k=0.;for(float s=-1.;s<2.;s+=2.){highp vec2 q=vQ-vec2(s*.66,0.);highp float w=.34+q.y*.20,x=q.x/w;k+=exp(-x*x*1.4)*smoothstep(.3,3.2,q.y)*exp(-q.y*.145);}k*=smoothstep(24.,15.,vQ.y)*smoothstep(6.4,3.5,abs(vQ.x));frag=vec4(vec3(1.,.90,.72)*(k*vO),1.);frag=outc(frag);})";
// the shine round a lamp. instanceMatrix: where it looks, how big | its colour
const char* const WV = R"(in vec3 position;in mat4 instanceMatrix;out mediump vec2 vQ;flat out mediump vec3 vC;void main(){vec3 o=instanceMatrix[3].xyz,t=cameraPosition-o;float d=length(t);t/=d;vec3 x=normalize(cross(vec3(0.,1.,0.),t)),y=cross(t,x);float f=max(dot(t,instanceMatrix[0].xyz),0.),r=max(instanceMatrix[0].w*(.55+.45*f),d*.0042);vQ=position.xz*2.;vC=instanceMatrix[1].xyz*(smoothstep(.02,.45,f)*(.35+.65*f*f));vec3 p=o+(x*vQ.x+y*vQ.y)*r+t*min(.12,d*.2);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p-cameraPosition),1.);if(f<.02)gl_Position=vec4(2.,2.,2.,1.);})";
const char* const WF = R"(in mediump vec2 vQ;flat in mediump vec3 vC;void main(){mediump float d=dot(vQ,vQ),k=max(1.-d,0.);k=k*k*(.25+.75*k*k*k);frag=outc(vec4(vC*k,1.));})";
}
static GLuint skinOf(const char* name) {      // the pictures of all the bodies
  auto b = readFile(name); int h[3] = {}; if (b.size() < 12) { LOG("no %s", name); return 0; } memcpy(h, b.data(), 12); GLuint t; glGenTextures(1, &t); glActiveTexture(GL_TEXTURE0); glBindTexture(GL_TEXTURE_2D_ARRAY, t); glTexStorage3D(GL_TEXTURE_2D_ARRAY, h[2], 0x93B4, h[0], h[0], h[1]); size_t at = 12; for (int l = 0; l < h[2]; l++) { const int n = h[0] >> l, q = (n + 5) / 6; const size_t sz = (size_t)q * q * 16 * h[1]; if (at + sz > b.size()) break; glCompressedTexSubImage3D(GL_TEXTURE_2D_ARRAY, l, 0, 0, 0, n, n, h[1], 0x93B4, sz, &b[at]); at += sz; }
  glTexParameteri(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR); glTexParameteri(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_MAG_FILTER, GL_LINEAR); glTexParameterf(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_MAX_ANISOTROPY_EXT, 4); for (GLenum p : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(GL_TEXTURE_2D_ARRAY, p, GL_CLAMP_TO_EDGE); return t;
}
bool Traffic::load() {
  auto f = readFile("cars.bin"); if (f.size() < 8) { LOG("no cars.bin"); return false; } const uint8_t* p = f.data(); auto I = [&] { int v; memcpy(&v, p, 4); p += 4; return v; }; auto F = [&] { float v; memcpy(&v, p, 4); p += 4; return v; }; const int n = I();
  for (int k = 0; k < n && k < MODELS; k++) { Model& m = M[k]; m.za = F(); m.wx = F(); m.R = F(); m.L = F(); m.W = F(); m.H = F(); m.belt = F(); const float unit = F(); m.wide = F(); const int L = I();
    for (int l = 0; l < L; l++) { const int v = I(), x = I(); vector<int16_t> P(v * 3), T(v * 3), U(v * 2); vector<int8_t> N(v * 3); vector<uint8_t> mt(v), ao(v), g(v); auto get = [&](auto& a) { memcpy(a.data(), p, a.size() * sizeof a[0]); p += a.size() * sizeof a[0]; }; get(P); get(N); get(mt); get(ao); get(T); get(g); get(U); Mesh_& q = mesh[k][l]; q.ix.resize(x); get(q.ix); q.v.resize(v); V3 a[2]; int c[2] = {};
      for (int i = 0; i < v; i++) { V_& w = q.v[i]; w.p = V3{(float)P[i * 3], (float)P[i * 3 + 1], (float)P[i * 3 + 2]} / unit; w.n = norm(V3{(float)N[i * 3], (float)N[i * 3 + 1], (float)N[i * 3 + 2]}); for (int e = 0; e < 3; e++) w.t[e] = T[i * 3 + e] / unit; w.t[3] = g[i]; w.m[0] = mt[i]; w.m[1] = ao[i] / 255.f; w.m[2] = mt[i] == PLATE ? U[i * 2] / 8000.f : k; w.m[3] = mt[i] == PLATE ? U[i * 2 + 1] / 8000.f : m.wide; for (int e = 0; e < 2; e++) if (mt[i] == (e ? TAIL : LENS) && w.p.x > 0 && w.p.y > .5f && w.p.y < 1.7f) a[e] += w.p, c[e]++; } if (l == 1) { m.lens = a[0] / (float)std::max(1, c[0]); m.tail = a[1] / (float)std::max(1, c[1]); } }
    for (int& v : m.n) v = I(); m.lo.x = F(); m.lo.y = F(); m.lo.z = F(); m.h = F(); m.d.resize(m.n[0] * m.n[1] * m.n[2]); memcpy(m.d.data(), p, m.d.size() * 2); p += m.d.size() * 2; }
  return true;
}

void Traffic::put(World& w, vector<uint8_t>& geo) {
  if (!load()) return; auto prog = [&](string vs, string fs) { vs = string(HEAD) + vs; fs = string(HEAD) + fs; Prog p{}; p.vo = keep_(w.dat, vs.data(), vs.size()); p.vl = vs.size(); p.fo = keep_(w.dat, fs.data(), fs.size()); p.fl = fs.size(); w.progs.push_back(p); return (int)w.progs.size() - 1; }; const string D = "#define MID " + std::to_string(MID) + "\n";
  auto mat = [&](int p, int side, int tr, int dw, int dt, int bl) { w.mats.push_back(Mat{p, side, tr, dw, dt, bl}); return (int)w.mats.size() - 1; }; auto top = [&](int k) { float lo = 9, hi = -9; for (auto& v : mesh[k][1].v) if ((int)(v.m[0] + .5f) == TAXI) lo = std::min(lo, v.p.y), hi = std::max(hi, v.p.y); char b[40]; snprintf(b, 40, "#define TOPY %.4f\n", lo > 8 ? 0.f : mix(lo, hi, .22f)); return string(b); };
  const string light = string(LOOK) + RAYS + CLOUDS + THROUGH; auto obj = [&](const char* tag, int m, float a, float b, int order) { Obj o{}; o.tag = tag; o.mat = m; o.geo = w.geos.size() - 1; o.order = order; o.inst = 2; o.ic = -1; o.on = o.whole = true; o.num = {a, b}; w.objs.push_back(o); };
  int mats[2][2]; for (int f = 0; f < 2; f++) for (int c = 0; c < 2; c++) mats[f][c] = mat(prog(D + AV, (f ? "#define FAR\n" : "") + top(c) + light + AF), 0, 0, 1, 1, 0); const int see = mat(prog(D + AV, "#define SEEN\n" + top(0) + light + AF), 0, 1, 0, 1, 2);
  for (int k = 0; k < MODELS; k++) for (int l = 0; l < LODS; l++) { Mesh_& q = mesh[k][l]; vector<uint16_t> a, g; for (size_t i = 0; i + 2 < q.ix.size(); i += 3) { auto& to = !l && (int)(q.v[q.ix[i]].m[0] + .5f) == GLASS_ ? g : a; to.insert(to.end(), &q.ix[i], &q.ix[i] + 3); } const int Z = sizeof(V_), n = q.v.size() * Z, vo = keep_(geo, q.v.data(), n); for (int e = 0; e < (l ? 1 : 2); e++) { auto& ix = e ? g : a; const int io = keep_(geo, ix.data(), ix.size() * 2); Geo G{'H', io, (int)ix.size(), (int)q.v.size()}; G.rad = M[k].L * .6f; G.a = {{0, 3, 'f', Z, vo, n, 0}, {1, 3, 'f', Z, vo + 12, n, 0}, {9, 4, 'f', Z, vo + 24, n, 0}, {10, 4, 'f', Z, vo + 40, n, 0}}; w.geos.push_back(G); obj(e ? "autoglass" : "auto", e ? see : mats[l > 1][k == 1], k, l, e ? 2 : 0); } LOG("car %d.%d: %zu triangles, %zu corners", k, l, q.ix.size() / 3, q.v.size()); }
  const V3 at[4] = {{-.5f, 0, -.5f}, {.5f, 0, -.5f}, {.5f, 0, .5f}, {-.5f, 0, .5f}}; const uint16_t ix[6] = {0, 2, 1, 0, 3, 2}; const int vo = keep_(geo, at, sizeof at), io = keep_(geo, ix, sizeof ix); Geo G{'H', io, 6, 4}; G.a = {{0, 3, 'f', 12, vo, sizeof at, 0}}; w.geos.push_back(G);
  obj("autodark", mat(prog(DV, string(LOOK) + DF), 2, 1, 0, 1, 0), 0, 0, 1); obj("autobeam", mat(prog(BV, string(LOOK) + BF), 2, 1, 0, 1, 1), 0, 0, 1); obj("autoglow", mat(prog(WV, string(LOOK) + WF), 2, 1, 0, 1, 1), 0, 0, 3); for (auto& a : mesh) for (auto& b : a) b = {};
}
void Traffic::start(World& w) { w.named["uCar"] = skinOf("carskin.bin"); w.forget(); for (auto& o : w.objs) { if (o.tag.compare(0, 4, "auto")) continue; o.count = 0; const int k = (int)o.num[0], l = (int)o.num[1]; if (o.tag == "auto") body[k][l] = &o; if (o.tag == "autoglass") glass[k] = &o; if (o.tag == "autodark") shade = &o; if (o.tag == "autobeam") beam = &o; if (o.tag == "autoglow") glow = &o; } }
void Traffic::show(World& w, V3 eye, V3 to, float dt) {
  if (!shade) return; for (auto& a : I) for (auto& b : a) b.clear(); for (auto& a : G) a.clear(); S_.clear(); B_.clear(); W_.clear(); const bool lights = w.g.uNight > .02f || w.g.uSun.y < .4f; int full = 0;
  static vector<std::pair<float, Auto*>> row; row.clear(); for (auto& c : cars) { Body& b = *c.b; if (!b.alive || b.pos.y < -50) { c.known = false; continue; } const float d = len(b.pos - eye); c.far = d; 
    // how it moves is read off the thing itself, so a friend's cars turn their wheels too
    b.basis(); if (!c.known || len(b.pos - c.was) > 4) c.known = true, c.was = b.pos, c.wasV = b.vel; const V3 go = b.pos - c.was; c.was = b.pos; const float f = dot(go, b.Z); c.roll = std::remainder(c.roll + f / M[c.model].R, 2 * PI); const float v = dt > 0 ? f / dt : 0, a = dt > 0 ? (v - c.wasV.x) / dt : 0; c.wasV.x = v; c.brake += ((a < -.9f || (std::fabs(v) < .25f && c.drives) ? 1.f : 0.f) - c.brake) * (1 - std::exp(-dt * (a < -.9f ? 14 : 5))); c.steer += (c.steerTo - c.steer) * (1 - std::exp(-dt * 7)); if (d < 420) row.push_back({d, &c}); }
  std::sort(row.begin(), row.end());
  for (auto [d, q] : row) { Auto& c = *q; Body& b = *c.b; const Model& m = M[c.model]; const V3 x = b.pos - eye; const float r = m.L * .6f; if (dot(x, to) < -r - 1) continue; const bool burn = lights && (c.drives || c.b->net || c.alarm > 0), al = c.alarm > 0 && std::fmod(w.g.uTime, 1.f) < .5f; const float e = d - m.L * .5f + 2.3f; const int l = e < 8.5f && full < 2 ? 0 : e < 24 ? 1 : e < 80 ? 2 : 3;      /* as far as its nearest end */ full += !l; const int lamps = (burn || al) + 2 * (c.brake > .5f) + (c.alarm > 0 ? 12 : c.blink) + 16 * (c.siren > 0);
    const float T[16] = {b.X.x, b.X.y, b.X.z, (float)(c.paint + 32 * c.cab + 64 * !c.parked), b.Y.x, b.Y.y, b.Y.z, c.roll, b.Z.x, b.Z.y, b.Z.z, c.steer, b.pos.x, b.pos.y, b.pos.z, (float)lamps}; I[c.model][l].insert(I[c.model][l].end(), T, T + 16); if (!l) G[c.model].insert(G[c.model].end(), T, T + 16);
    const float ground = Hills::at(b.pos.x, b.pos.z), low = b.pos.y - MID; const float fl = c.parked ? std::round(low / 3.3f) * 3.3f : ground, up = low - fl; const bool flat = b.Y.y > .9f && up > -.3f && up < 2.5f; if (flat && d < 160) { const V3 X = norm(V3{b.X.x, 0, b.X.z}), Z = norm(V3{b.Z.x, 0, b.Z.z}); const float k = clamp(1 - up / 2.5f, 0, 1), Q[16] = {X.x, 0, X.z, m.W / 2 - .05f, Z.x, 0, Z.z, m.L / 2 - .06f, heavy(c.model) ? m.H * .96f : m.belt, m.H, k, m.za, b.pos.x, fl + .015f, b.pos.z, 1}; S_.insert(S_.end(), Q, Q + 16); }
    if (c.siren > 0) for (int s = -1; s < 2; s += 2) { const float q = std::fmod(w.g.uTime * 2.1f + (s > 0 ? .5f : 0), 1.f); if (q > .46f) continue; const V3 col = c.model == 7 ? s > 0 ? V3{1, .05f, .03f} : V3{.9f, .85f, .8f} : s > 0 ? V3{1, .05f, .03f} : V3{.06f, .16f, 1}, p = b.pos + b.out({s * (c.model == 7 ? 1.f : .35f), m.H + (c.model == 7 ? -.18f : .08f) - MID, c.model == 7 ? .4f : -.4f}); for (int e = -1; e < 2; e += 2) { const V3 n = b.Z * (float)e; const float R = mix(.5f, .9f, w.g.uNight), Q[16] = {n.x, n.y, n.z, R, col.x, col.y, col.z, 0, 0, 0, 0, 0, p.x, p.y, p.z, 1}; W_.insert(W_.end(), Q, Q + 16); } }
    if (!burn && !al && c.brake < .5f) continue; if (burn && flat && up < .4f && d < 130) { const V3 X = norm(V3{b.X.x, 0, b.X.z}), Z = norm(V3{b.Z.x, 0, b.Z.z}), o = b.pos + Z * m.lens.z; const float Q[16] = {X.x, 0, X.z, mix(.07f, .22f, w.g.uNight) * smoothstep(130, 90, d), Z.x, 0, Z.z, 0, 0, 1, 0, 0, o.x, fl + .02f, o.z, 1}; B_.insert(B_.end(), Q, Q + 16); }
    for (int s = -1; s < 2; s += 2) for (int e = 0; e < 2; e++) { V3 p = e ? m.tail : m.lens, n = e ? -b.Z : b.Z; p.x *= s; p.y -= MID; if (e && !burn && c.brake < .5f) continue; if (!e && !burn && !al) continue; const float st = lights ? 1 : .35f; const V3 col = e ? (c.brake > .5f ? V3{1.f, .05f, .03f} * 1.1f : V3{.45f, .015f, .01f}) * st : V3{1, .90f, .74f} * (al && !burn ? .5f : 1.1f); const float R = e ? .24f : .36f; p = b.pos + b.out(p); const float Q[16] = {n.x, n.y, n.z, R, col.x, col.y, col.z, 0, 0, 0, 0, 0, p.x, p.y, p.z, 1}; W_.insert(W_.end(), Q, Q + 16); } }
  for (int k = 0; k < MODELS; k++) { for (int l = 0; l < LODS; l++) { body[k][l]->first = I[k][l].empty() ? 1e9f : len(V3{I[k][l][12], I[k][l][13], I[k][l][14]} - eye); w.instances(*body[k][l], I[k][l].data(), I[k][l].size() / 16); } w.instances(*glass[k], G[k].data(), G[k].size() / 16); }
  w.instances(*shade, S_.data(), S_.size() / 16); w.instances(*beam, B_.data(), B_.size() / 16); w.instances(*glow, W_.data(), W_.size() / 16);
}
