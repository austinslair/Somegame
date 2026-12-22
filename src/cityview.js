// Draws the city. Each 540 m chunk is one instanced draw for buildings and one for street-level detail.
import * as THREE from 'three';
import { mat, merge, M, END, U, litMaterial } from './shading.js';
import { bike, DECOR } from './props.js';
import { carGeo } from './cars.js';
import { loft, skull } from './shapes.js';
import { CHUNK, BRIDGE, landPolygons, isLand, rng } from './city.js';

const buildingMat = () => mat(`
attribute vec3 iPos,iSize,iCol;attribute vec2 iSty;varying vec3 vP,vN,vL;flat varying vec3 vC,vZ;flat varying vec2 vS;
void main(){vZ=iSize;vL=(position+.5)*iSize;vP=iPos+position*iSize;vN=normal;vC=iCol;vS=iSty;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, `
varying vec3 vP,vN,vL;flat varying vec3 vC,vZ;flat varying vec2 vS;
float bar(float x,float w,float a){a=max(a,1e-4);return clamp((w*.5-abs(x-.5))/a+.5,0.,1.);}
void main(){
  vec3 n=normalize(vN),V=vP-cameraPosition;float dist=length(V);V/=dist;float st=vS.x,seed=vS.y;vec3 col;float alpha=1.;
  float sh=sunLit(vP,n);
  if(st>8.5){col=vC*(1.1+1.5*uLit);}
  else if(st>7.5){ // indoors: timber, plaster, tile and cloth, lit by warm lamps and a little of the sky outside
    vec3 a=mix(vec3(dot(vC,vec3(.3,.5,.2))),vC,.84);float big=max(vZ.x,max(vZ.y,vZ.z)),px=max(fwidth(vP.x)+fwidth(vP.z),fwidth(vP.y));float fine=1.-smoothstep(.004,.03,px);
    bool flr=n.y>.5&&vZ.y<.2&&vZ.x>3.&&vZ.z>3.;float brown=smoothstep(.45,.75,(a.r-a.b)/max(a.r,.01))*step(a.g,a.r)*step(a.b,a.g);float gloss=.04;
    if(flr){ if(brown>.4){float row=floor(vP.x/.19);vec2 q=vec2(vP.x/.19,vP.z/1.7+h11(row)*7.);float id=h21(vec2(row,floor(q.y)));float gr=vn(vec2(vP.x*60.,vP.z*2.6+id*40.));a*=.72+.42*id+.16*gr*fine;vec2 e=abs(fract(q)-.5);a*=1.-.5*max(step(.475,e.x),step(.497,e.y))*fine;gloss=.16;}
      else{vec2 q=vP.xz/.62;float ck=mod(floor(q.x)+floor(q.y),2.);a*=mix(.78,1.12,ck)*(.94+.12*vn(vP.xz*3.));vec2 e=abs(fract(q)-.5);a*=1.-.35*step(.484,max(e.x,e.y))*fine;gloss=.2;} }
    else if(brown>.4){vec3 L=vL;float g=vZ.x>vZ.y&&vZ.x>vZ.z?vn(vec2(L.x*2.2,(L.y+L.z)*46.)):vZ.z>vZ.y?vn(vec2(L.z*2.2,(L.y+L.x)*46.)):vn(vec2(L.y*2.2,(L.x+L.z)*46.));a*=.86+.28*mix(.5,g,fine);gloss=.08;}
    else if(big>4.)a*=.95+.07*vn(vP.xz*2.+vP.y*3.);
    float o=1.;if(!flr){float e=min(vL.y,vZ.y-vL.y);o=mix(.66,1.,smoothstep(0.,vZ.y>2.5?.5:.12*vZ.y,e));}
    float y=clamp((vP.y-floor(vP.y/200.)*200.)/6.,0.,1.);
    vec2 lp=fract(vP.xz/vec2(4.2,5.2))-.5;float pool=exp(-dot(lp,lp)*5.);
    float key=max(dot(n,normalize(vec3(.3,.86,.42))),0.),fill=max(dot(n,normalize(vec3(-.55,.25,-.6))),0.),up=max(-n.y,0.);
    float eve=.45+.55*uLit;vec3 lamp=vec3(1.,.74,.46)*(.16+key*(.34+.5*pool)+fill*.16+up*.24)*eve;vec3 sky=(uAmb*(.42+.3*fill+.18*key)+uSunCol*.05)*(1.-.45*y*0.);
    col=a*(lamp+sky)*o;
    vec3 rf=reflect(V,n);float fr=gloss+(1.-gloss)*pow(1.-max(dot(-V,n),0.),5.);col+=fr*gloss*3.*(vec3(1.,.78,.52)*(.12+.5*pool)*eve+uHor*.25)*(flr?1.:.4);}
  else {
    vec3 a=mix(vec3(dot(vC,vec3(.3,.5,.2))),vC,.56)*1.0;
    if(st>.5&&abs(n.y)<.5){
      bool xf=abs(n.x)>.5;float u=xf?vL.z:vL.x,W=xf?vZ.z:vZ.x;float fy=vP.y;
      vec2 cs=st<1.5?vec2(2.9,3.8):st<2.5?vec2(1.75,3.8):st<3.5?vec2(6.,3.8):vec2(2.5,3.8);
      vec2 ws=st<1.5?vec2(.5,.56):st<2.5?vec2(.93,.86):st<3.5?vec2(.985,.5):vec2(.42,.55);
      float nx=max(1.,floor(W/cs.x+.5));vec2 g=vec2(u/W*nx,fy/cs.y);vec2 id=floor(g),f=fract(g);
      vec2 aa=fwidth(vec2(u/W*nx,fy/cs.y));float far=smoothstep(.35,1.,max(aa.x,aa.y));
      float w=bar(f.x,ws.x,aa.x)*bar(f.y,ws.y,aa.y);w=mix(w,ws.x*ws.y,far);
      float side=xf?(n.x>0.?1.:2.):(n.z>0.?3.:4.);
      float r=h21(id+seed*7.3+side*31.);float fl=h21(vec2(id.y,seed+side));
      // street level: tall shop glass on every style
      float shop=step(fy,4.4)*step(4.,W)*(1.-far);
      if(shop>.5){float sx=fract(u/W*max(1.,floor(W/5.+.5)));w=bar(sx,.86,fwidth(u)/5.)*smoothstep(.55,.62,fy)*(1.-smoothstep(3.3,3.4,fy));}
      a*=.9+.2*h11(seed)-.07*vn(vec2(u*.35,fy*.12)+seed);
      if(st<1.5||st>3.5){float lin=smoothstep(.07,.0,abs(f.y-.12))*(1.-far);a*=1.+.22*lin;a*=.93+.07*step(.5,fract(fy*2.6))*(1.-smoothstep(20.,70.,dist));}
      // brickwork, stone courses, rain streaks and soot
      if(st<1.5||st>3.5){ float brick=st>3.5||h11(seed*1.7)>.5?1.:0.;vec2 B=vec2(u,fy)*(brick>.5?vec2(4.4,13.3):vec2(1.05,1.9));B.x+=.5*mod(floor(B.y),2.);vec2 bi=floor(B),bf=fract(B);float bw=max(fwidth(u)*(brick>.5?4.4:1.05),fwidth(fy)*(brick>.5?13.3:1.9)),near=1.-smoothstep(.18,.6,bw);
        float mort=1.-smoothstep(.0,.05+bw,min(min(bf.x,1.-bf.x)*(brick>.5?3.:1.8),min(bf.y,1.-bf.y)));vec3 bt=vec3(h21(bi+seed),h21(bi+seed+9.),0.);a*=mix(1.,.8+.38*bt.x,near*(brick>.5?1.:.45));a=mix(a,a*vec3(1.08,.97,.9),near*bt.y*.5);a=mix(a,mix(a,vec3(.34,.32,.3),.6),mort*near*(brick>.5?.75:.4)); }
      { float cx=abs(f.x-.5);float sill=smoothstep(ws.x*.5+.02,ws.x*.5-.04,cx)*smoothstep(.5-ws.y*.5,.0,f.y)*(1.-far);float run=vn(vec2(u*5.,fy*.35+seed));a*=1.-.3*sill*run*(st<1.5||st>3.5?1.:.25);a*=.84+.22*smoothstep(0.,14.,fy)-.1*vn(vec2(u*.9,fy*.06)+seed); }
      vec3 rd=reflect(V,n);float wob=(h21(id+seed)-.5)*.05;rd=normalize(rd+vec3(wob,wob*.7,-wob));
      vec3 refl=skyBase(vec3(rd.x,abs(rd.y),rd.z));refl*=mix(.32,1.,smoothstep(-.02,.22,rd.y+(vP.y-60.)*.0012));
      float fr=.12+.88*pow(1.-abs(dot(V,n)),4.);if(st>1.5&&st<2.5)fr=max(fr,.42);
      vec3 glass=vec3(.025,.035,.04)+(st>1.5&&st<3.5?vC*.16:vec3(0.));
      float on=step(1.-(.05+.3*uLit),r*.7+fl*.3);if(shop>.5)on=step(.25,h11(floor(u/W*max(1.,floor(W/5.+.5)))+seed));
      vec3 warm=mix(vec3(1.,.66,.33),vec3(.95,.92,.8),h11(r*91.));
      vec3 room=vec3(.07,.06,.05);
      #ifdef HQ
      if(dist<130.){ // look into a small box room behind the glass
        vec2 q=shop>.5?vec2(fract(u/W*max(1.,floor(W/5.+.5))),clamp(fy/3.8,0.,1.)):f;vec3 rdir=xf?vec3(V.z,V.y,abs(V.x)):vec3(V.x,V.y,abs(V.z));
        vec3 sz=vec3(shop>.5?5.:W/nx,3.8,4.);vec3 ro=vec3(q*sz.xy,0.);vec3 iv=1./(rdir+1e-5);vec3 t3=max(-ro*iv,(sz-ro)*iv);float t=min(min(t3.x,t3.y),t3.z);vec3 hp=ro+rdir*t;
        float k=t==t3.z?1.:t==t3.y?(rdir.y>0.?1.25:.45):.75;float furn=step(hp.y,1.1)*step(.4,h21(floor(hp.xz*1.1)+id));
        room=mix(vec3(.5,.45,.38),vec3(.42,.5,.5),h11(r*37.))*k*(1.-.55*furn)*(1.-.12*hp.z);
        float cur=step(q.y,1.)*step(1.-.35*h11(r*13.),q.y);if(shop<.5)room=mix(room,vec3(.7,.64,.52),cur);}
      #endif
      vec3 inside=room*(.18+.25*uAmb)+on*warm*(room+.25)*(.12+1.05*uLit);if(shop>.5)inside*=1.25;
      vec3 gl=mix(glass+inside,refl,fr)+pow(max(dot(rd,uSun),0.),90.)*uSunCol*1.2*sh;
      // glass sits back in its frame: a shadow along the top and one side, and a frame round the edge
      if(shop<.5&&far<.9){vec2 e=(f-.5)/ws+.5;float ed=min(min(e.x,1.-e.x)*ws.x*cs.x,min(e.y,1.-e.y)*ws.y*cs.y);float fr1=(1.-smoothstep(.05,.05+aa.x*cs.x+.004,ed))*(1.-far);gl*=1.-.62*(1.-smoothstep(0.,.13,(1.-e.y)))*(1.-far);gl*=1.-.3*(1.-smoothstep(0.,.1,e.x))*(1.-far);float mid=(1.-smoothstep(.012,.02+aa.y,abs(e.y-.5)))*(st<1.5||st>3.5?1.:0.)*(1.-far);gl=mix(gl,shade(st>1.5&&st<3.5?vec3(.1):vec3(.3,.29,.27),n,vP,sh),max(fr1,mid));}
      vec3 wall=shade(a,n,vP,sh);
      if(st>1.5&&st<2.5)wall=shade(vC*.55,n,vP,sh)+refl*.05;
      col=mix(wall,gl,w);
    } else { float t=vn(vP.xz*.35);a=n.y>.5&&st>.5?mix(vec3(.26,.25,.235),a,.22)*(.75+.5*t):a*(.92+.12*t);col=shade(a,n,vP,sh);
      if(uRain>.5&&n.y>.5)col=mix(col,skyBase(reflect(V,n)),.25*pow(1.-abs(V.y),2.)); }
  }
  col=fogged(col,vP);${END}}`);

const groundMat = () => mat(`varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, `
varying vec3 vP;
float ln(float x,float c,float w,float a){return clamp((w-abs(x-c))/a+.5,0.,1.);}
void main(){
  vec2 p=vP.xz;vec3 n=vec3(0.,1.,0.);float d=distance(vP,cameraPosition);
  float a1=cellId(p+vec2(16.,10.)),a2=cellId(p+vec2(-16.,10.)),a3=cellId(p+vec2(16.,-10.)),a4=cellId(p-vec2(16.,10.));
  vec2 m=vec2(mod(p.x+90.,180.)-90.,mod(p.y+45.,90.)-45.);vec2 am=abs(m);vec2 aa=max(fwidth(p),vec2(.02));float A=max(aa.x,aa.y);
  float roadX=clamp((15.-am.x)/A+.5,0.,1.),roadZ=clamp((9.-am.y)/A+.5,0.,1.);
  float big=vn(p*.06),fine=vn(p*1.7)*(1.-smoothstep(40.,160.,d));vec3 c;
  bool park=a1==2.&&a2==2.&&a3==2.&&a4==2.,plaza=a1==3.&&a2==3.&&a3==3.&&a4==3.;
  bool any1=a1==1.||a2==1.||a3==1.||a4==1.;float wet=0.;
  if(park){
    float path=abs(sin(p.x*.012+p.y*.009))*70.;float path2=abs(sin(p.x*.02-p.y*.013+1.))*50.;
    c=mix(vec3(.06,.085,.03),vec3(.13,.145,.055),big*.55+vn(p*.35)*.3+fine*.25);{vec2 g1=vec2(p.x*.8+p.y*.6,p.y*.8-p.x*.6);float bl=vn(vec2(g1.x*31.,g1.y*9.))*.5+vn(vec2(g1.x*11.,g1.y*37.)+3.)*.3+vn(p*4.7)*.2;c*=1.+(bl-.5)*1.1*(1.-smoothstep(5.,32.,d));float dry=smoothstep(.62,.8,vn(p*.16+20.));c=mix(c,vec3(.17,.15,.075),dry*.5);c=mix(c,vec3(.1,.085,.055),smoothstep(.72,.86,vn(p*.7+5.))*.45);}c=mix(vec3(.42,.36,.27),c,smoothstep(2.6,3.6,min(path,path2)));
    float lk=length((p-vec2(-60.,-1300.))/vec2(190.,150.))+.05*sin(atan(p.y+1300.,p.x+60.)*5.);
    c=mix(vec3(.33,.31,.27),c,smoothstep(1.,1.03,lk));wet=1.-smoothstep(.985,1.,lk);
  } else if(plaza){vec2 g=abs(fract(p/3.)-.5);c=vec3(.42,.39,.34)*(.9+.15*big);c*=1.-.25*step(.47,max(g.x,g.y))*(1.-smoothstep(20.,120.,d));float rr=length(p-vec2(270.,360.));c=mix(c,vec3(.12,.3,.29),ln(mod(rr,14.),7.,.35,A));}
  else {
    float road=any1?max(roadX,roadZ):0.;
    vec3 walk=vec3(.36,.34,.31)*(.88+.2*big+.08*fine);vec2 g=abs(fract(p/1.8)-.5);walk*=.86+.3*vn(p*.45+4.)*h21(floor(p/1.8));{float gum=step(.93,vn(p*3.7))*(1.-smoothstep(6.,24.,d));walk*=1.-.35*gum;}walk*=1.-.24*step(.475,max(g.x,g.y))*(1.-smoothstep(12.,60.,d));
    if(!any1)walk=mix(walk*.9,vec3(.13,.17,.08),smoothstep(.45,.6,big));
    float curb=any1?max(ln(am.x,15.25,.25,A)*step(9.,am.y),ln(am.y,9.25,.25,A)*step(15.,am.x)):0.;walk=mix(walk,vec3(.5,.48,.44),curb);
    vec3 tar=vec3(.088,.087,.086)*(.72+.42*big+.28*fine);{float cr=abs(vn(p*.55)-.5);tar*=1.-.4*(1.-smoothstep(0.,.014,cr))*(1.-smoothstep(25.,90.,d));float ag=vn(p*95.)*.6+vn(p*37.)*.4;tar*=1.+(ag-.5)*.55*(1.-smoothstep(3.,16.,d));float pt=step(.73,vn(floor(p/vec2(5.,3.)*1.)*1.7));tar*=1.-.2*pt;float whl=ln(abs(am.x-7.4),2.1,.35,.9)*step(9.,am.y);tar*=1.-.13*whl;}
    float paint=0.;float inX=step(15.,am.x),inZ=step(9.,am.y);
    paint+=ln(am.x,.25,.09,A)*inZ;                                      // avenue centre
    paint+=ln(am.x,7.4,.08,A)*inZ*step(.55,fract(p.y/7.));              // lane dashes
    paint+=ln(am.y,0.,.08,A)*inX*step(.5,fract(p.x/6.));
    float cw1=step(9.6,am.y)*step(am.y,12.8)*step(am.x,14.)*step(.5,fract(p.x/1.25)),cw2=step(15.6,am.x)*step(am.x,18.8)*step(am.y,8.2)*step(.5,fract(p.y/1.25));
    paint+=max(cw1,cw2)*(1.-smoothstep(120.,400.,d)*.5);
    vec3 pc=(am.x<.6&&am.y>9.?vec3(.5,.35,.1):vec3(.5))*(.62+.5*vn(p*3.1));
    tar=mix(tar,pc,clamp(paint,0.,1.)*.78);c=mix(walk,tar,road);wet=road*uRain*.55;
    // lamp pools after dark
    vec2 lp=vec2(mod(p.x-27.+21.,42.)-21.,am.y-7.);c*=1.+uLit*2.2*exp(-dot(lp,lp)*.022);
  }
  float sh=sunLit(vP,n);vec3 col=shade(c,n,vP,sh);
  if(wet>.01){vec3 V=normalize(vP-cameraPosition);vec3 r=reflect(V,normalize(vec3((vn(p*.8+uTime*.4)-.5)*.06,1.,(vn(p*.8+9.-uTime*.3)-.5)*.06)));col=mix(col,mix(vec3(.02,.05,.05),skyBase(r),.15+.8*pow(1.-max(-V.y,0.),3.)),wet);}
  col=fogged(col,vP);float alpha=1.;${END}}`);

const waterMat = () => mat(`varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vP.y=uSea;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, `
varying vec3 vP;void main(){vec3 V=vP-cameraPosition;float d=length(V);V/=d;vec2 p=vP.xz;float t=uTime;
  float k=1.-smoothstep(200.,2600.,d);
  vec2 g=vec2(vn(p*.05+t*.12)-.5,vn(p*.05+7.-t*.1)-.5)*.16+vec2(vn(p*.32+t*.5)-.5,vn(p*.32+4.-t*.45)-.5)*.17*k+vec2(vn(p*1.6+t)-.5,vn(p*1.6+2.-t)-.5)*.1*(1.-smoothstep(30.,200.,d));
  vec3 n=normalize(vec3(g.x,1.,g.y));vec3 r=reflect(V,n);r.y=abs(r.y);
  float f=.04+.96*pow(1.-max(dot(-V,n),0.),4.);vec3 deep=mix(vec3(.018,.06,.065),vec3(.03,.1,.1),vn(p*.01))*(uAmb+.25*uSunCol+.05);
  float sh=sunLit(vec3(vP.x,2.,vP.z),vec3(0.));
  vec3 col=mix(deep,skyBase(r)*.92,f)+pow(max(dot(r,uSun),0.),160.)*uSunCol*2.*sh;
  col=fogged(col,vP);float alpha=1.;${END}}`);

const skyMat = () => mat(`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*viewMatrix*vec4(position*5000.+cameraPosition,1.);gl_Position=p.xyww;}`, `
varying vec3 vD;float fbm(vec2 p){return vn(p)*.5+vn(p*2.1+3.)*.27+vn(p*4.3+7.)*.15+vn(p*9.+1.)*.08;}
void main(){vec3 d=normalize(vD);vec3 col=skyBase(vec3(d.x,max(d.y,0.),d.z));
  float s=max(dot(d,uSun),0.);vec3 disc=uSunCol*smoothstep(.99955,.9998,s)*5.;
  if(uNight>.5){float m=smoothstep(.99935,.99945,s);vec3 mr=normalize(cross(uSun,vec3(0.,1.,0.)));vec2 mp=vec2(dot(d,mr),dot(d,cross(mr,uSun)))*70.;disc=vec3(.95,.97,1.)*m*(.62+.4*vn(mp*1.4+3.))+vec3(.2,.26,.4)*pow(s,500.)*.7;}
  col+=disc*(1.-uRain);
  if(d.y>.01){vec2 q=d.xz/(d.y+.12);
    vec2 sg=d.xz/(1.+d.y)*300.;vec2 sc=floor(sg);float sh1=h21(sc);vec2 so=fract(sg)-.5-(vec2(h21(sc+7.),h21(sc+13.))-.5)*.6;float st=step(.985,sh1)*smoothstep(.16*h11(sh1*99.)+.05,.0,length(so))*(.55+.45*sin(uTime*(1.+3.*h11(sh1*7.))+sh1*90.));
    float mw=exp(-pow(dot(d,normalize(vec3(.6,.25,-.75)))*3.4,2.));col+=(st*(1.3+mw)*mix(vec3(.8,.9,1.),vec3(1.,.85,.7),h11(sh1*31.))+vec3(.05,.05,.075)*mw*(.4+.8*vn(d.xz*9.)))*uStars*smoothstep(.03,.28,d.y);
    float c=fbm(q*1.15+uTime*.006),c2=fbm(q*1.15+uTime*.006+uSun.xz*.12);float m=smoothstep(1.-uCloud*.9,1.25-uCloud*.6,c+.24)*smoothstep(.01,.16,d.y);
    float l=clamp(.55+(c-c2)*4.,0.,1.);float ns=pow(max(dot(d,uSun),0.),3.);vec3 cc=mix(uHor*.62+uAmb*.25,uHor*.8+uSunCol*.24,l)+uGlow*(.25+.75*l)*(.35+ns);col=mix(col,cc,m*.85);}
  float alpha=1.;${END}}`, { side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth });

const CARS = /* glsl */`
attribute float slot;attribute vec4 iA;attribute vec2 iB;varying vec3 vN,vP,vC;varying float vG;
float line(float cam,float per,float k,float n){float c=floor(cam/per+.5);return k+n*floor((c-k)/n+.5);}
bool ok(vec2 a,vec2 b){float x=cellId(a),y=cellId(b);return (x==1.&&y>.5&&y!=2.&&y!=5.&&y!=4.)||(y==1.&&x>.5&&x!=2.&&x!=5.&&x!=4.);}`;

// Trees: a tapering trunk with limbs, and clusters of leaf cards lit as if the crown were one soft volume
function foliage() {
  const parts = [{ g: loft([[0, 0, 0, .3, .3], [0, .3, 0, .19, .19], [.04, 1.6, .02, .15, .15], [0, 3, 0, .12, .12], [.05, 4.6, 0, .07, .07]], { seg: 8 }), s: 0 }]; for (let k = 0; k < 6; k++) { const a = k * 1.05 + .4, r = 1.1 + (k % 3) * .35; parts.push({ g: loft([[0, 2.5 + k * .32, 0, .06, .06], [Math.cos(a) * r * .5, 3.4 + k * .3, Math.sin(a) * r * .5, .04, .04], [Math.cos(a) * r, 4.3 + k * .3, Math.sin(a) * r, .015, .015]], { seg: 5 }), s: 0 }); }
  const g = merge(parts), P = [...g.attributes.position.array], N = [...g.attributes.normal.array], K = [...g.attributes.slot.array], U = new Array(P.length / 3 * 2).fill(0), r = rng(31), v = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let k = 0; k < 46; k++) { const y = 1 - k / 45 * 1.72, w = Math.sqrt(Math.max(0, 1 - y * y)), a = k * 2.4, d = .62 + r() * .4, c = [Math.cos(a) * w * 2.05 * d, 5.1 + y * 1.9 * d, Math.sin(a) * w * 2.05 * d], s = .95 + r() * .5; q.setFromEuler(e.set(r() * 6.3, r() * 6.3, r() * 6.3)); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { v.set(x * s, 0, z * s).applyQuaternion(q); P.push(c[0] + v.x, c[1] + v.y, c[2] + v.z); n.set(c[0] + v.x * .5, (c[1] - 4.6) + v.y * .5, c[2] + v.z * .5).normalize(); N.push(n.x, n.y, n.z); K.push(1); U.push(x * .5 + .5, z * .5 + .5); } }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('slot', new THREE.Float32BufferAttribute(K, 1)); o.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return o;
}
function treeMaterial() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = rng(5); for (let k = 0; k < 190; k++) { const a = r() * 6.3, d = Math.sqrt(r()) * 104, l = 15 + r() * 14, t = r(); x.save(); x.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); x.rotate(a + r() * 2.4 - 1.2); x.fillStyle = `rgb(${62 + t * 62},${82 + t * 62},${34 + t * 24})`; x.beginPath(); x.moveTo(-l, 0); x.quadraticCurveTo(-l * .2, -l * .5, l, 0); x.quadraticCurveTo(-l * .2, l * .5, -l, 0); x.fill(); x.strokeStyle = 'rgba(30,40,15,.45)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(-l, 0); x.lineTo(l, 0); x.stroke(); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return mat(`attribute float slot;varying vec3 vN,vP;varying vec2 vU;varying float vS,vH;void main(){vS=slot;vU=uv;vec3 q=position;vec4 o=instanceMatrix[3];float h=h21(o.xz*.13);vH=h;q.xz*=.85+.3*h;q.y*=.88+.3*h11(h*9.);if(slot>.5){float w=sin(uTime*1.3+o.x*.3+q.y)*.05+sin(uTime*3.1+q.x*2.+o.z)*.018;q.x+=w;q.z+=w*.6;}vec4 p=instanceMatrix*vec4(q,1.);vP=p.xyz;vN=mat3(instanceMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*p;}`,
    `uniform sampler2D map;varying vec3 vN,vP;varying vec2 vU;varying float vS,vH;void main(){vec3 n=normalize(vN),V=normalize(vP-cameraPosition);vec3 a;float thin=0.;if(vS>.5){vec4 t=texture2D(map,vU);if(t.a<.42)discard;a=pow(t.rgb,vec3(2.2))*mix(vec3(.9,1.,.75),vec3(1.35,1.05,.7),vH)*(.75+.5*h21(floor(vU*9.)));thin=pow(max(dot(V,uSun),0.),3.);}else{a=vec3(.13,.1,.075)*(.6+.7*vn(vec2(vP.x*18.+vP.z*18.,vP.y*3.)));}
      float sh=sunLit(vP,vec3(0.,1.,0.));float in1=vS>.5?mix(.5,1.,smoothstep(-.6,.7,n.y)):1.;vec3 col=shade(a,n,vP+vec3(0.,10.,0.),sh)*in1+a*uSunCol*thin*.55*sh+a*vec3(1.,.62,.3)*uLit*.3*exp(-vP.y*.18);col=fogged(col,vP);float alpha=1.;${END}}`, { uniforms: { map: { value: t } }, side: THREE.DoubleSide });
}

export class CityView {
  constructor(scene, city, quality) {
    this.city = city; this.group = new THREE.Group(); scene.add(this.group);
    this.matB = buildingMat(); this.chunks = [];
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const make = (arr, c, top) => {
      const g = new THREE.InstancedBufferGeometry(); g.index = cube.index; g.setAttribute('position', cube.attributes.position); g.setAttribute('normal', cube.attributes.normal);
      const b = new THREE.InstancedInterleavedBuffer(new Float32Array(arr), 11);
      g.setAttribute('iPos', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('iSize', new THREE.InterleavedBufferAttribute(b, 3, 3)); g.setAttribute('iCol', new THREE.InterleavedBufferAttribute(b, 3, 6)); g.setAttribute('iSty', new THREE.InterleavedBufferAttribute(b, 2, 9));
      g.instanceCount = arr.length / 11; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, top / 2, c.z), Math.hypot(CHUNK * .5 + 60, CHUNK * .5 + 60, top / 2 + 10));
      const m = new THREE.Mesh(g, this.matB); m.matrixAutoUpdate = false; this.group.add(m); return m;
    };
    const treeG = foliage(), treeM = treeMaterial();
    const tankG = merge([{ g: new THREE.CylinderGeometry(2, 2, 3.6, 12), m: M(0, 4.4, 0), s: 0 }, { g: new THREE.ConeGeometry(2.25, 1.3, 12), m: M(0, 6.85, 0), s: 1 }, ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => ({ g: new THREE.BoxGeometry(.2, 2.7, .2), m: M(a * 1.2, 1.3, b * 1.2), s: 2 }))]);
    const tankM = litMaterial([0x7a563a, 0x4b4f4e, 0x2f3333]);
    const inst = (arr, g, m, c, h) => {
      if (!arr.length) return null; const n = arr.length / 4, im = new THREE.InstancedMesh(g, m, n), q = new THREE.Matrix4();
      for (let i = 0; i < n; i++) { const s = arr[i * 4 + 3]; q.makeRotationY(i * 2.4).scale(new THREE.Vector3(s, s, s)); q.setPosition(arr[i * 4], arr[i * 4 + 1], arr[i * 4 + 2]); im.setMatrixAt(i, q); }
      im.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, h / 2, c.z), CHUNK * .8 + h / 2); this.group.add(im); return im;
    };
    const hm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uLit: U.uLit, uPx: { value: 600 } }, vertexShader: 'uniform float uLit,uPx;varying float a;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;float d=-p.z;gl_PointSize=min(uPx*4.6/max(d,1.),uPx*.5);a=smoothstep(.12,.75,uLit)*(1.-smoothstep(260.,420.,d));if(a<.01)gl_Position.z=-9.*gl_Position.w;}', fragmentShader: 'varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;float g=pow(max(0.,1.-r),2.6);gl_FragColor=vec4(vec3(1.,.66,.32)*g*a*.95,1.);}' }); this.haloM = hm;
    const halos = (arr, c) => { if (!arr.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, 6, c.z), CHUNK * .75); const m = new THREE.Points(g, hm); m.renderOrder = 8; this.group.add(m); return m; };
    this.makeBoxes = make; this.rooms = new Map(); this.decorG = {}; this.decorM = {}; for (const [k, [g, p]] of Object.entries(DECOR)) { this.decorG[k] = g(); this.decorM[k] = litMaterial(p, [0, 0, 0, 2.6], { side: THREE.DoubleSide }); this.decorM[k].uniforms.uIn.value = .85; }
    const bikeG = bike(true), bikeM = [0xb5402c, 0x2c6a86, 0x2b2f31, 0xd9a03c].map(c => litMaterial([c, 0x15181a, 0xaab2b4, 0x3a2a1f, 0xe9dcb8, 0xe8e0c8, 0x9a2418])); let bn = 0;
    const parked = (arr, c) => { if (!arr.length) return null; const n = arr.length / 4, im = new THREE.InstancedMesh(bikeG, bikeM[bn++ % 4], n), q = new THREE.Matrix4(); for (let i = 0; i < n; i++) { q.makeRotationY(arr[i * 4 + 3]); q.setPosition(arr[i * 4], arr[i * 4 + 1], arr[i * 4 + 2]); im.setMatrixAt(i, q); } im.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, 1, c.z), CHUNK * .75); this.group.add(im); return im; };
    for (const c of city.chunks.values()) this.chunks.push({
      x: c.x, z: c.z, main: c.main.length ? make(c.main, c, c.top + 8) : null, near: c.near.length ? make(c.near, c, c.top + 8) : null, trees: inst(c.trees, treeG, treeM, c, 14), tanks: inst(c.tanks, tankG, tankM, c, 60), bikes: parked(c.bikes, c), halo: halos(c.lamps, c),
    });

    // land, sea, sky
    const gm = groundMat();
    for (const poly of landPolygons) {
      const g = new THREE.ShapeGeometry(new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)))); g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, gm); m.frustumCulled = false; this.group.add(m);
      const v = [], ix = []; poly.concat([poly[0]]).forEach(([x, z], i) => { v.push(x, 0, z, x, -12, z); if (i) { const a = i * 2; ix.push(a - 2, a - 1, a, a, a - 1, a + 1); } });
      const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); s.setIndex(ix); s.computeVertexNormals(); s.setAttribute('slot', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3), 1));
      const k = new THREE.Mesh(s, litMaterial([0x77705f], [], { side: THREE.DoubleSide })); k.frustumCulled = false; this.group.add(k);
    }
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(24000, 24000).rotateX(-Math.PI / 2), waterMat()); sea.position.x = 1500; sea.frustumCulled = false; this.group.add(sea);
    const sky = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), skyMat()); sky.frustumCulled = false; sky.renderOrder = 5; this.group.add(sky);
    this.#bridge(); this.#traffic(); this.#walkers();
    this.quality(quality);
  }

  #bridge() {
    const B = BRIDGE, road = litMaterial([0x3a3d40, 0x55796f, 0xc9b27a], [], { side: THREE.DoubleSide }), v = [], s = [];
    const quad = (a, b, c, d, k) => { v.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) s.push(k); };
    for (const [a, b] of [[B.x0, B.x1], [B.x3, B.x2]]) {
      const w = B.half, z = B.z, y = B.y;
      quad([a, .02, z - w], [a, .02, z + w], [b, y, z + w], [b, y, z - w], 0); quad([a, -2, z - w], [b, y - 2.2, z - w], [b, y - 2.2, z + w], [a, -2, z + w], 1);
      for (const q of [-1, 1]) quad([a, -2, z + q * w], [a, 1.1, z + q * w], [b, y + 1.1, z + q * w], [b, y - 2.2, z + q * w], 1);
      for (const q of [-7, 0, 7]) quad([a, .06, z + q - .1], [a, .06, z + q + .1], [b, y + .05, z + q + .1], [b, y + .05, z + q - .1], 2);
    }
    for (const q of [-7, 0, 7]) quad([B.x1, B.y + .04, B.z + q - .1], [B.x1, B.y + .04, B.z + q + .1], [B.x2, B.y + .04, B.z + q + .1], [B.x2, B.y + .04, B.z + q - .1], 2);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('slot', new THREE.Float32BufferAttribute(s, 1)); g.computeVertexNormals(); this.group.add(new THREE.Mesh(g, road));
    const cm = litMaterial([0x6f8f83]);
    for (const q of [-15, 15]) { const p = []; for (let x = B.x1; x <= B.x2; x += 10) p.push(new THREE.Vector3(x, this.city.cableY(x), B.z + q)); const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 120, .55, 6); t.setAttribute('slot', new THREE.Float32BufferAttribute(new Float32Array(t.attributes.position.count), 1)); this.group.add(new THREE.Mesh(t, cm)); }
  }

  #inst(geo, n, fill) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', geo.attributes.position); g.setAttribute('normal', geo.attributes.normal); g.setAttribute('slot', geo.attributes.slot);
    const A = new Float32Array(n * 4), B = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const r = fill(i); A.set(r.slice(0, 4), i * 4); B.set(r.slice(4, 6), i * 2); }
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 2)); g.instanceCount = n; return g;
  }
  // Traffic and crowds are positioned entirely on the GPU and wrap around the player, so they cost the CPU nothing.
  #traffic() {
    // Every lane has evenly shared slots and one speed, so vehicles in a lane never run into each other.
    const lanes = []; for (let k = 0; k < 5; k++) for (const o of [-11, -4.6, 4.6, 11]) lanes.push([0, k, o, 16]); for (let k = 0; k < 13; k++) for (const o of [-3.6, 3.6]) lanes.push([1, k, o, 11]);
    const all = lanes.flatMap(([a, k, o, n]) => Array.from({ length: n }, (_, i) => [a, k, o, (i + Math.random() * .55) / n, Math.random(), 0])); for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    const kinds = { sedan: [0, .42], taxi: [.42, .6], suv: [.6, .84], van: [.84, 1] }, vs = CARS + `
      uniform float uKind;void main(){float R=620.;bool av=iA.x<.5;float per=av?180.:90.,n=av?5.:13.;vec2 cam=av?uCam.xz:uCam.zx;
        float id=line(cam.x,per,iA.y,n);float c=id*per+iA.z;float dir=iA.z>0.?-1.:1.;if(!av)dir=-dir;
        float h=h11(iB.x*91.7+id*3.13);float spd=8.5+4.*h11(id*7.7+iA.z*1.3+50.);float s=mod(iA.w*2.*R+dir*spd*uTime-cam.y+R,2.*R)-R+cam.y;
        vec2 p=av?vec2(c,s):vec2(s,c);bool g=av?ok(vec2(c-26.,s),vec2(c+26.,s)):ok(vec2(s,c-14.),vec2(s,c+14.));
        vec3 q=position,nn=normal;vec2 f=av?vec2(0.,dir):vec2(dir,0.);
        vP=vec3(p.x+f.y*q.x+f.x*q.z,q.y,p.y-f.x*q.x+f.y*q.z);vN=vec3(f.y*nn.x+f.x*nn.z,nn.y,-f.x*nn.x+f.y*nn.z);
        float t=h11(h*17.);vec3 paint=t<.2?vec3(.62,.63,.62):t<.38?vec3(.03,.035,.04):t<.54?vec3(.2,.21,.22):t<.68?vec3(.04,.1,.2):t<.8?vec3(.33,.04,.03):t<.9?vec3(.05,.14,.1):vec3(.42,.36,.27);
        if(uKind>.5&&uKind<1.5)paint=vec3(.82,.48,.03);if(uKind>2.5)paint=t<.6?vec3(.66,.65,.61):t<.8?vec3(.09,.2,.27):vec3(.3,.16,.08);
        vC=slot<.5?paint:slot<1.5?vec3(.02,.028,.032):slot<2.5?vec3(.018):slot<3.5?vec3(1.,.88,.68):slot<4.5?vec3(.85,.05,.02):slot<5.5?vec3(.5,.51,.52):vec3(1.,.8,.4);
        vG=slot<.5?.3:slot<1.5?-1.:slot<2.5?0.:slot<3.5?1.:slot<4.5?1.:slot<5.5?.4:1.;if(!g)vP.y-=1e4;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, fs = `
      varying vec3 vN,vP,vC;varying float vG;void main(){vec3 n=normalize(vN),V=normalize(vP-cameraPosition);if(!gl_FrontFacing)n=-n;vec3 r=reflect(V,n);float sh=sunLit(vP,vec3(0.,1.,0.));
        vec3 col=shade(vC,n,vP+vec3(0.,6.,0.),sh)*mix(.45,1.,smoothstep(.1,.75,vP.y));
        float fr=.05+.95*pow(1.-abs(dot(V,n)),4.);float sk=smoothstep(-.1,.25,r.y);vec3 env=mix(vec3(.05,.05,.05)+uBounce*.5,skyBase(vec3(r.x,abs(r.y),r.z)),sk);
        float gl=vG<-.5?.55:vG>.25&&vG<.35?.3:vG>.35&&vG<.5?.5:0.;col+=env*(gl*.35+fr*gl*1.6);col+=pow(max(dot(r,uSun),0.),70.)*uSunCol*gl*3.*sh;
        if(vG>.5)col=vC*(.4+2.4*uLit);col=fogged(col,vP);float alpha=1.;${END}}`;
    this.cars = new THREE.Group(); this.group.add(this.cars); this.carN = []; let k = 0;
    for (const [name, [a, b]] of Object.entries(kinds)) { const set = all.slice(Math.floor(a * all.length), Math.floor(b * all.length)), full = this.#inst(carGeo(name), set.length, i => set[i]), lite = this.#inst(carGeo(name, true), set.length, i => set[i]), m = new THREE.Mesh(full, mat(vs, fs, { uniforms: { uKind: { value: k++ } } })); m.userData = { full, lite }; m.frustumCulled = false; this.cars.add(m); this.carN.push(set.length); }
  }
  #walkers() {
    const b = (x, y, z, sx, sy, sz, s) => ({ g: new THREE.BoxGeometry(sx, sy, sz), m: M(x, y, z), s });
    const L = (r, s, seg = 9) => ({ g: loft(r, { seg }), s });   // 0 top, 1 trousers, 2 skin, 3 hair and shoes
    this.person = merge([...[-1, 1].flatMap(q => [L([[q * .085, .93, 0, .078, .088], [q * .09, .8, .004, .08, .088], [q * .092, .55, .006, .058, .062], [q * .094, .46, .004, .054, .057], [q * .094, .3, -.008, .052, .057], [q * .094, .07, 0, .044, .052]], 1, 8), L([[q * .094, .1, -.02, .038, .05, .3], [q * .096, .055, .03, .045, .11, .4], [q * .098, .0, .035, .047, .125, .5]], 3, 8), L([[q * .185, 1.42, -.01, .04, .05], [q * .215, 1.38, -.01, .056, .058], [q * .232, 1.24, -.008, .047, .05], [q * .243, 1.12, -.004, .04, .044], [q * .25, .98, .012, .035, .037], [q * .25, .89, .024, .029, .03]], 0, 8), L([[q * .25, .89, .024, .022, .028], [q * .252, .83, .034, .026, .036], [q * .25, .76, .044, .016, .026]], 2, 6)]),
      L([[0, .99, 0, .15, .1], [0, .9, 0, .158, .108], [0, .85, 0, .12, .09]], 1, 12), L([[0, 1.475, -.012, .06, .058], [0, 1.45, -.014, .13, .08], [0, 1.4, -.012, .178, .1], [0, 1.28, 0, .175, .115], [0, 1.12, .002, .155, .108], [0, 1.0, .002, .158, .11], [0, .93, .002, .168, .118]], 0, 14), L([[0, 1.56, -.002, .046, .05], [0, 1.44, -.012, .052, .055]], 2, 9), { g: skull(13, 10), m: M(0, 1.645, .008), s: 2 }, { g: new THREE.SphereGeometry(1, 13, 7, 0, 6.3, 0, 1.75), m: M(0, 1.655, -.012, -.18, 0, 0, .084, .118, .108), s: 3 }]);
    const n = 520, R = Math.random, g = this.#inst(this.person, n, i => { const ave = i < 170; return [ave ? 0 : 1, ave ? i % 3 : i % 5, (R() < .5 ? -1 : 1) * ((ave ? 15 : 9) + 1.2 + R() * 2.2), R(), 1 + R() * .7, R()]; });
    this.walkers = new THREE.Mesh(g, mat(CARS + `
      void main(){float R=150.;bool av=iA.x<.5;float per=av?180.:90.,n=av?3.:5.;vec2 cam=av?uCam.xz:uCam.zx;float id=line(cam.x,per,iA.y,n);float c=id*per+iA.z;float dir=iB.y>.5?1.:-1.;
        float h=h11(iA.w*71.7+id*5.1);float s=mod(h*2.*R+dir*iB.x*uTime-cam.y+R,2.*R)-R+cam.y;vec2 p=av?vec2(c,s):vec2(s,c);float id1=cellId(p);
        vec3 q=position;float ph=uTime*iB.x*5.5+h*40.;float leg=sign(q.x+1e-4);if(q.y<.95&&abs(q.x)<.2){float g=(.93-q.y)/.93,sw=sin(ph)*leg,kn=max(0.,-cos(ph)*leg)*step(q.y,.47)*(.47-q.y);q.z+=sw*.36*g-kn*.75;q.y+=abs(sw)*.03*g+kn*.32;}if(abs(q.x)>.19&&q.y<1.44){float g=1.42-q.y;q.z-=leg*sin(ph)*.3*g;q.z+=max(0.,1.12-q.y)*.24;}q.y+=abs(cos(ph))*.03;q*=.93+.14*h;
        vec2 f=av?vec2(0.,dir):vec2(dir,0.);vP=vec3(p.x+f.y*q.x+f.x*q.z,q.y,p.y-f.x*q.x+f.y*q.z);vec3 nn=normal;vN=vec3(f.y*nn.x+f.x*nn.z,nn.y,-f.x*nn.x+f.y*nn.z);
        float t=h11(h*31.),u=h11(h*57.);vC=slot<.5?(t<.16?vec3(.2,.07,.05):t<.32?vec3(.05,.09,.1):t<.48?vec3(.34,.31,.27):t<.64?vec3(.045,.05,.065):t<.8?vec3(.15,.15,.15):t<.9?vec3(.09,.12,.17):vec3(.26,.18,.1)):slot<1.5?(u<.5?vec3(.06,.08,.13):vec3(.16,.13,.1)):slot<2.5?mix(vec3(.55,.33,.2),vec3(.12,.06,.035),u):mix(vec3(.02),vec3(.2,.1,.04),t);
        vG=0.;if(id1!=1.&&id1!=3.)vP.y-=1e4;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, `
      varying vec3 vN,vP,vC;varying float vG;void main(){vec3 n=normalize(vN);float fold=vn(vP.xy*13.)+vn(vP.zy*17.);vec3 col=shade(vC*(.78+.24*fold),n,vP+vec3(0.,10.,0.),sunLit(vP,vec3(0.,1.,0.)));col=fogged(col,vP);float alpha=1.;${END}}`));
    this.walkers.frustumCulled = false; this.group.add(this.walkers);
    // shopkeepers: the few nearest rooms only
    this.keepM = litMaterial([0x2f6b5e, 0x2b2f3a, 0xa8714e, 0x2a1c14]); this.keepM.uniforms.uIn.value = 1;
    this.keep = new THREE.InstancedMesh(this.person, this.keepM, 24); this.keep.frustumCulled = false; this.group.add(this.keep); this.keepT = 0;
  }

  #dress(q) {
    const s = this.city.dress(q), out = [], m = this.makeBoxes(s.box, q, 8); m.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(q.x, 3, q.z), q.r + 4); out.push(m); const M4 = new THREE.Matrix4();
    for (const [k, a] of Object.entries(s.decor)) { const n = a.length / 4, im = new THREE.InstancedMesh(this.decorG[k], this.decorM[k], n); for (let i = 0; i < n; i++) { M4.makeRotationY(a[i * 4 + 3]); M4.setPosition(a[i * 4], a[i * 4 + 1], a[i * 4 + 2]); im.setMatrixAt(i, M4); } im.boundingSphere = m.geometry.boundingSphere; this.group.add(im); out.push(im); } this.rooms.set(q, out);
  }
  // lighten the scene in steps if a headset cannot hold its frame rate
  trim(n) { this.trimmed = n; this.nearD = [330, 230, 150][n]; this.farD = [3200, 2300, 1600][n]; this.cars.children.forEach((m, i) => { m.geometry.instanceCount = Math.floor(this.carN[i] * [.42, .25, .15][n]); }); this.walkers.geometry.instanceCount = [150, 90, 50][n]; }
  quality(q) { this.trimmed = 0;   // 0 headset/phone, 1 balanced, 2 high
    this.q = q; this.nearD = [330, 480, 760][q]; this.farD = [3200, 5200, 9000][q];
    const hq = q > 0; if (!!this.matB.defines.HQ !== hq) { if (hq) this.matB.defines.HQ = 1; else delete this.matB.defines.HQ; this.matB.needsUpdate = true; }
    this.cars.children.forEach((m, i) => { m.geometry = q ? m.userData.full : m.userData.lite; m.geometry.instanceCount = Math.floor(this.carN[i] * [.42, .75, 1][q]); }); this.walkers.geometry.instanceCount = [150, 320, 520][q];
  }
  update(p, dt) {
    U.uCam.value.copy(p);
    for (const c of this.chunks) {
      const d = Math.max(Math.abs(c.x - p.x), Math.abs(c.z - p.z)) - CHUNK / 2, near = d < this.nearD && p.y < 520;
      if (c.main) c.main.visible = d < this.farD; if (c.near) c.near.visible = near; if (c.halo) c.halo.visible = d < 380 && U.uLit.value > .12; if (c.bikes) c.bikes.visible = d < 60 && p.y < 90; if (c.tanks) c.tanks.visible = d < this.nearD * 2; if (c.trees) c.trees.visible = d < this.nearD * 1.7;
    }
    const low = p.y < 260; this.cars.visible = p.y < 420; this.walkers.visible = low && p.y < 160;
    // dress the nearest rooms, one per frame, and pack away the ones you leave
    if ((this.roomT = (this.roomT || 0) - dt) < 0) { this.roomT = .4; const R = this.q ? 62 : 44; this.want = p.y > 60 ? [] : this.city.rooms.filter(q => Math.abs(q.x - p.x) < 90 && Math.abs(q.z - p.z) < 90).map(q => [Math.hypot(q.x - p.x, q.z - p.z) - q.r, q]).filter(q => q[0] < R).sort((a, b) => a[0] - b[0]).slice(0, this.q ? 12 : 7).map(q => q[1]); for (const [q, o] of this.rooms) if (!this.want.includes(q) && Math.hypot(q.x - p.x, q.z - p.z) > R + q.r + 25) { for (const m of o) { this.group.remove(m); m.isInstancedMesh ? m.dispose() : m.geometry.dispose(); } this.rooms.delete(q); } }
    const next = this.want?.find(q => !this.rooms.has(q)); if (next) this.#dress(next);
    if ((this.keepT -= dt) < 0) {
      this.keepT = .7; const a = []; for (const q of this.city.people) { const d = (q[0] - p.x) ** 2 + (q[2] - p.z) ** 2; if (d < 19000) a.push([d, q]); }
      a.sort((x, y) => x[0] - y[0]); this.keep.count = Math.min(24, a.length); const m = new THREE.Matrix4();
      for (let i = 0; i < this.keep.count; i++) { const q = a[i][1]; m.makeRotationY(q[3]); m.setPosition(q[0], q[1] + .06, q[2]); this.keep.setMatrixAt(i, m); }
      this.keep.instanceMatrix.needsUpdate = true;
    }
  }
}
export { isLand };
