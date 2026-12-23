// Building fronts and ground. One box per building tier: the depth in the walls (windows set back in their openings, sills, piers,
// shopfronts and the rooms behind the glass) is worked out per pixel by following the line of sight into the surface.
import * as THREE from 'three';
import { mat, END } from './shading.js';
import { letters } from './signs.js';

export const MIRROR = `// what glass sees: sky above, and the dark, lit blocks opposite below
// Two rows of blocks stand opposite, the near one across the street and a taller one behind; the reflected ray is followed to whichever it
// meets, so the picture in the glass slides past as you do.
mediump vec3 mirror(vec3 rd,vec3 p,vec3 n,float seed){mediump vec3 s=skyBase(vec3(rd.x,abs(rd.y)+.02,rd.z));float rn=dot(rd,n);if(rn<.02||rd.y>.97)return s;bool xf=abs(n.x)>.5;
  float dn=(p.x>1500.?.25:max(exp(-pow((p.z-350.)/700.,2.)),.95*exp(-pow((p.z-3100.)/620.,2.)))*exp(-p.x*p.x/810000.)),sn=max(-dot(n,uSun),0.);
  #ifdef LITE
  for(int i=0;i<1;i++){
  #else
  for(int i=0;i<2;i++){
  #endif
  float f=float(i),D=mix(33.,125.,f),t=D/rn;vec3 h=p+rd*t;float u=xf?h.z:h.x,w=mix(23.,37.,f),q=u/w+.37*f,id=floor(q)+f*57.+floor((xf?p.x+n.x*20.:p.z+n.z*20.)/90.)*13.7+(n.x+n.z)*31.;float r=h11(id*1.37),H=(15.+18.*h11(id*2.1)+dn*(60.+150.*f)*r*r*1.5+f*18.*dn)*(1.-.12*step(.7,abs(fract(q)-.5)*2.)*step(.5,h11(id*5.)));
    if(h.y<H){float k=h11(id*3.7);mediump vec3 a=k<.34?vec3(.2,.1,.07):k<.62?vec3(.34,.3,.24):k<.8?vec3(.16,.13,.11):vec3(.1,.13,.15);vec2 g=vec2(u/(2.6+k),h.y/3.8),da=fwidth(g);float fd=1.-smoothstep(.35,1.,max(da.x,da.y));float win=step(.27,fract(g.x))*step(fract(g.x),.75)*step(.25,fract(g.y))*step(fract(g.y),.8);
      win=mix(.27,win,fd);float lit=step(.62,h21(floor(g)+id))*fd+.3*(1.-fd);mediump vec3 b=a*(uAmb*.42+uSunCol*sn*.6*smoothstep(4.,30.,h.y+dn*8.)+vec3(1.,.63,.34)*uLit*.22*exp(-max(h.y,0.)*.08));b=mix(b,skyBase(vec3(-rd.x,.35,-rd.z))*.16+vec3(1.,.62,.32)*uLit*.26*lit,win*.85);if(h.y<4.)b=mix(b,uAmb*.08+vec3(1.,.66,.36)*uLit*.3,.7);
      if(h.y<0.)b=vec3(.045)*(uAmb*.6+uSunCol*uSun.y*.5);b*=mix(1.,.6,uNight);float hz=1.-exp(-t*.0016);return mix(b,mix(s,uHor*.8,.5)*mix(1.,.45,uNight),hz);}}
  return s;}
`;
export const buildingMat = () => mat(`
attribute vec3 iPos,iSize,iCol;attribute vec2 iSty;varying vec3 vP,vN,vL;flat varying vec3 vC,vZ;flat varying vec2 vS;
void main(){vZ=iSize;vL=(position+.5)*iSize;vP=iPos+position*iSize;vN=normal;vC=iCol;vS=iSty;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vP-cameraPosition),1.);}`, `
varying vec3 vP,vN,vL;flat varying vec3 vC,vZ;flat varying vec2 vS;
uniform sampler2D uText;uniform float uSee;   // how far away you can still look into rooms
float bar(float x,float w,float a){a=max(a,1e-4);return clamp((w*.5-abs(x-.5))/a+.5,0.,1.);}
float edge(float d,float a){return clamp(d/max(a,1e-4)+.5,0.,1.);}
${MIRROR}void main(){
  vec3 n=normalize(vN),V=vP-cameraPosition;float dist=length(V);V/=dist;float st=vS.x,seed=vS.y;vec3 col;float alpha=1.;
  float sh=sunLit(vP,n);
  bool nu=st>9.5;if(st>8.5&&!nu){col=vC*(.9+1.9*uLit);}
  else if(st>7.5&&!nu){ // indoors: timber, plaster, tile and cloth, lit by warm lamps and a little of the sky outside
    vec3 a=mix(vec3(dot(vC,vec3(.3,.5,.2))),vC,.84);float big=max(vZ.x,max(vZ.y,vZ.z)),px=max(fwidth(vP.x)+fwidth(vP.z),fwidth(vP.y));float fine=1.-smoothstep(.004,.03,px);
    bool flr=n.y>.5&&(vZ.y<.2&&vZ.x>3.&&vZ.z>3.||vZ.y<.014&&min(vZ.x,vZ.z)>1.2);float brown=smoothstep(.45,.75,(a.r-a.b)/max(a.r,.01))*step(a.g,a.r)*step(a.b,a.g);float gloss=.04;
    if(flr){ if(brown>.4){float row=floor(vP.x/.19);vec2 q=vec2(vP.x/.19,vP.z/1.7+h11(row)*7.);float id=h21(vec2(row,floor(q.y)));float gr=vn(vec2(vP.x*60.,vP.z*2.6+id*40.));a*=.72+.42*id+.16*gr*fine;vec2 e=abs(fract(q)-.5);a*=1.-.5*max(step(.475,e.x),step(.497,e.y))*fine;gloss=.16;}
      else{vec2 q=vP.xz/.62;float ck=mod(floor(q.x)+floor(q.y),2.);a*=mix(.78,1.12,ck)*(.94+.12*vn(vP.xz*3.));vec2 e=abs(fract(q)-.5);a*=1.-.35*step(.484,max(e.x,e.y))*fine;gloss=.2;} }
    else if(brown>.4){vec3 L=vL;float g=vZ.x>vZ.y&&vZ.x>vZ.z?vn(vec2(L.x*2.2,(L.y+L.z)*46.)):vZ.z>vZ.y?vn(vec2(L.z*2.2,(L.y+L.x)*46.)):vn(vec2(L.y*2.2,(L.x+L.z)*46.));a*=.86+.28*mix(.5,g,fine);gloss=.08;}
    float o=1.;vec3 wn=vec3(0.);bool wall=abs(n.y)<.5&&brown<.4&&(seed>.5||vZ.y>2.4&&max(vZ.x,vZ.z)>1.2);
    if(wall){float lo=floor(seed*.001)*.01,H=seed>.5?mod(seed,1000.)*.01:vZ.y,y=vL.y+lo,u=abs(n.x)>.5?vP.z:vP.x,kind=h11(dot(floor(vC*61.),vec3(3.1,7.7,1.9)));vec3 tu=abs(n.x)>.5?vec3(0.,0.,1.):vec3(1.,0.,0.);bool room=H>2.4&&H<4.7;
      vec4 pl=det(vec2(u,vP.y)/1.7,1.);float up=1.;
      if(room){ // tongue and groove to the waist under a moulded rail, a deep skirting, and above it paper or paint
        float rail=.96,g=fract(u/.098)-.5,px1=fwidth(u)/.098;if(y<rail){up=0.;vec3 wood=mix(a,vec3(.72,.7,.64),.8);float gr=1.-smoothstep(.02,.055+px1,.5-abs(g));a=wood*(.95+.08*vn(vec2(u*30.,vP.y*1.5)))*(1.-.5*gr*fine);wn+=tu*sign(g)*-.55*(1.-smoothstep(.03,.1,.5-abs(g)))*fine;
          if(y<.2){a=wood*.98;float e=y-.17;wn=vec3(0.,.9*smoothstep(-.03,.0,e)-.7*smoothstep(.012,.0,abs(e+.035)),0.);a*=1.-.45*smoothstep(.006,.0,abs(e+.036))*fine;}
          float r1=y-(rail-.085);if(r1>0.){a=wood*1.02;float t=r1/.085;wn=vec3(0.,cos(t*6.2832*1.5)*.8*fine,0.);a*=1.-.3*smoothstep(.1,.0,t)-.25*smoothstep(.05,.0,abs(t-.45))*fine;}
        }else a*=1.-.22*smoothstep(.05,.0,y-rail);
      }
      if(up>.5&&room&&kind>.42){ // wallpaper: a stripe or a leaf trellis, printed a little off true and lifting at the seams
        float pw=fwidth(u)+fwidth(vP.y),fd=1.-smoothstep(.012,.07,pw);vec3 ink=mix(a*.72,a*vec3(.62,.78,.8),step(.7,kind)),pale=mix(a,vec3(dot(a,vec3(.33)))*1.25,.35);
        if(kind<.66){float s=fract(u/.21),st=smoothstep(.0,.03,s-.5)*smoothstep(.0,.03,1.-s),th=smoothstep(.02,.008,abs(s-.25))+smoothstep(.012,.004,abs(s-.21))+smoothstep(.012,.004,abs(s-.29));a=mix(a,mix(pale,ink,.45*st+.5*clamp(th,0.,1.)),fd);}
        else{vec2 q=vec2(u/.3,vP.y/.36);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q)-.5;float an=atan(f.y,f.x),r=length(f*vec2(1.,1.15)),lf=smoothstep(.05,.0,r-.2-.1*cos(an*4.)*(.6+.4*sin(an*2.+1.6))),vein=smoothstep(.02,.0,abs(f.x+.03*sin(f.y*18.)))*step(abs(f.y),.24),dot1=smoothstep(.03,.01,length(abs(f)-.5)-.035),stem=smoothstep(.022,.006,abs(length(f-vec2(.5,0.))-.42))*.7;a=mix(a,mix(mix(a,ink,max(stem,lf*.85)),pale,max(vein*lf*.8,dot1)),fd);}
        float sm=abs(fract(u/.53)-.5)*.53;a*=1.-.16*smoothstep(.004,.0,sm)*fine;a*=.95+.09*vn(vec2(u*240.,vP.y*9.))*fine;wn+=vec3(0.,(pl.g-.5)*.12,0.)+tu*(pl.r-.5)*.12;
      }else if(up>.5){ // plaster, rolled and lived with: trowel sweeps, hairline cracks, a scuff here and there
        a*=.88+.16*pl.b+.1*vn(vec2(u,vP.y)*1.3)+.05*vn(vec2(u,vP.y)*7.);wn+=(tu*(pl.r-.5)+vec3(0.,pl.g-.5,0.))*.55*(1.-smoothstep(.004,.02,px));vec4 cr=det(vec2(u,vP.y)/3.1,5.);a*=1.-.22*(1.-cr.a)*fine;a=mix(a,a*vec3(.8,.76,.7),.35*smoothstep(.62,.85,vn(vec2(u*.6,vP.y*.8)+9.)));
        if(!room&&H>6.){float by=fract(vP.y/.92),bx=fract(u/1.84+.5*mod(floor(vP.y/.92),2.)),jj=min(min(by,1.-by)*.92,min(bx,1.-bx)*1.84),jw=.008+px*.6;a*=(.92+.14*h21(vec2(floor(vP.y/.92),floor(u/1.84+.5*mod(floor(vP.y/.92),2.)))))*(1.-.42*(1.-smoothstep(jw*.4,jw*1.6,jj))*(1.-smoothstep(.05,.4,px)));}
      }
      n=normalize(n+wn);
    }else if(big>4.||seed>.5){vec4 pl=det(vP.xz/2.1,1.);a*=.9+.1*pl.b+.05*vn(vP.xz*2.+vP.y*3.);}
    else if(max(vZ.x,vZ.z)>.3&&n.y>.5)a*=.93+.1*vn(vP.xz*9.);
    if(!flr){float lo=floor(seed*.001)*.01,H=seed>.5?mod(seed,1000.)*.01:vZ.y,y=vL.y+lo,e=min(y,H-y);o=mix(.6,1.,smoothstep(0.,H>2.5?.6:.12*vZ.y,e));}
    vec2 lp=fract(vP.xz/vec2(4.2,5.2))-.5;float pool=exp(-dot(lp,lp)*5.);
    float key=max(dot(n,normalize(vec3(.3,.86,.42))),0.),fill=max(dot(n,normalize(vec3(-.55,.25,-.6))),0.),up=max(-n.y,0.);
    float eve=.4+.4*uLit;vec3 lamp=vec3(1.,.7,.42)*(.13+key*(.3+.6*pool)+fill*.14+up*.22)*eve;vec3 sky=uAmb*(.5+.4*fill+.25*key)+uSunCol*.04;
    col=a*(lamp+sky)*o;
    vec3 rf=reflect(V,n);float fr=gloss+(1.-gloss)*pow(1.-clamp(dot(-V,n),0.,1.),5.);col+=fr*gloss*3.*(vec3(1.,.78,.52)*(.12+.5*pool)*eve+uHor*.25)*(flr?1.:.4);}
  else {
    vec3 a=mix(vec3(dot(vC,vec3(.3,.5,.2))),vC,.62);
    if(st>6.5&&!nu){ // lawn: blades in two directions, worn and dry patches
      vec2 p=vP.xz;float d=1.-smoothstep(4.,30.,dist);vec2 g2=vec2(p.x*.42-p.y*.91,p.y*.42+p.x*.91);vec4 t=det(p/1.3,2.),t2=det(g2/1.9,2.);t=mix(t,t2,smoothstep(.35,.65,vn(p*.7+3.)));a=vC*(.55+.5*vn(p*.45+seed)+.3*vn(p*1.9));a=mix(a,vec3(.12,.1,.045),.5*smoothstep(.58,.8,vn(p*.8+11.)));a*=(.3+1.4*t.b)*mix(1.,.45+.75*t.a,d);a=mix(a,a*vec3(1.35,1.18,.7),smoothstep(.62,.85,t.b)*.6);col=shade(a,normalize(n+vec3(t.r-.5,0.,t.g-.5)*1.1*d),vP,sh);
    }
    else if(st>5.5&&!nu&&abs(n.y)<.5){ // a house window seen from outside: glass, and curtains with a lamp somewhere behind them
      bool xf=vZ.x<vZ.z;vec2 z=xf?vZ.zy:vZ.xy,e=(xf?vL.zy:vL.xy)/z;float on=step(h11(seed*1.9),.18+.6*uLit),x=e.x-.5;float fold=.5+.5*sin((x*z.x*42.+sin(e.y*3.)*.5)*(.9+.2*h11(seed)));float gap=smoothstep(.02,.05,abs(x)-.1*h11(seed*3.)*(1.-e.y*.6));vec3 cl=mix(vec3(.6,.55,.45),vec3(.5,.42,.36),h11(seed*5.))*(.72+.4*fold);
      float lp=exp(-dot(vec2(x+.2*(h11(seed*7.)-.5),e.y-.42)*vec2(1.6,1.3),vec2(x,e.y-.42)*vec2(1.6,1.3))*3.);vec3 lamp=vec3(1.,.6,.27)*on*uLit;vec3 back=vec3(.05,.045,.04)*(uAmb*2.)+lamp*(.25+.5*lp);
      col=mix(back,cl*(uAmb*.5+uSunCol*.12*sh)+cl*lamp*(.35+1.5*lp),gap);float sash=1.-edge(abs(e.y-.5)*z.y-.035,fwidth(vP.y));col=mix(col,shade(vec3(.55,.52,.46),n,vP,sh),sash);vec3 rd=reflect(V,n);float fr=.05+.95*pow(1.-min(1.,abs(dot(V,n))),4.5);col=mix(col,mirror(rd,vP,n,seed),fr);col*=mix(.6,1.,smoothstep(0.,.12,(1.-e.y)*z.y));
    }
    else if(st>4.5&&!nu&&abs(n.y)<.5){ // painted clapboard: each board overlaps the one below and throws a thin shadow on it
      bool xf=abs(n.x)>.5;float u=xf?vP.z:vP.x,q=vP.y/.17,f=fract(q),A=fwidth(q),k=1.-smoothstep(.35,1.1,A);float id=h11(floor(q)*3.7+seed);
      a=vC*(.93+.1*id*k)*(.92+.14*vn(vec2(u*.8,vP.y*.5)+seed));a*=1.-.1*vn(vec2(u*26.,floor(q)*7.))*k;a*=1.-.62*k*smoothstep(.8,.95,f);float jt=abs(fract(u/3.6+id*7.)-.5);a*=1.-.4*k*step(.4985,jt);a*=mix(.72,1.,smoothstep(0.,1.1,vP.y));
      col=shade(a,normalize(n+vec3(0.,-.34*k*(1.-f)+.0,0.)),vP,sh);
    }
    else if(st>.5&&st<14.5&&abs(n.y)<.5){
      // What kind of front it is. Each has its own bay, opening, depth and make; va is one of four versions, read off the tens of the seed so that city.js can ask the same.
      bool xf=abs(n.x)>.5;float u=xf?vL.z:vL.x,W=xf?vZ.z:vZ.x,fy=vP.y;vec3 tu=xf?vec3(0.,0.,1.):vec3(1.,0.,0.);float va=floor(mod((seed+.5)/10.,4.));
      bool pun=st<1.5,walk=st>3.5&&!nu,ribbon=st>2.5&&st<3.5,deco=nu&&st<10.5,arc=st>10.5&&st<11.5,cur=st>1.5&&st<2.5||st>11.5&&st<12.5,grid=st>12.5&&st<13.5,resi=st>13.5;
      bool brick=walk||(pun&&h11(seed*1.7)>.55)||resi&&va>1.5,metal=ribbon||cur,plain=arc||grid||deco||resi&&!brick;
      vec2 cs=vec2(2.9,3.8),hw=vec2(.78,1.12);float dp=.3,mul=-1.,mw=.03,arch=0.,fin=0.,blade=0.;
      if(pun){if(va>.5&&va<1.5){cs.x=4.6;hw=vec2(1.7,1.15);mul=0.;mw=.17;}else if(va>1.5&&va<2.5){cs.x=2.35;hw=vec2(.56,1.3);}else if(va>2.5){cs.x=5.4;hw=vec2(2.2,1.2);mul=1.2;mw=.05;dp=.36;}}
      else if(walk){cs.x=2.6;hw=vec2(.56,.98);dp=.2;if(va>.5&&va<1.5)arch=.2;else if(va>1.5&&va<2.5){arch=.56;hw.y=1.12;}else if(va>2.5){cs.x=3.1;hw=vec2(.72,1.05);}}
      else if(ribbon){cs.x=6.;hw=vec2(2.94,1.);dp=.14;mul=1.;}
      else if(cur){cs.x=va<.5?1.75:va<1.5?1.5:va<2.5?3.:1.9;hw=vec2(1.,1.84);dp=.05;fin=va>.5&&va<1.5?.34:va>2.5?.16:0.;blade=va>1.5&&va<2.5?.5:0.;}
      else if(deco){cs.x=va<1.5?2.4:3.;hw=vec2(va<1.5?.66:.95,1.9);dp=.42;}
      else if(arc){cs.x=3.7;hw=vec2(1.48,1.5);dp=.5;arch=va<1.5?.42:va<2.5?1.48:0.;mul=.5;mw=.05;}
      else if(grid){cs.x=va<1.5?3.4:4.6;hw=vec2(cs.x*.5-.24,1.58);dp=.75;mul=va<1.5?0.:.8;}
      else {cs.x=3.3;hw=vec2(1.32,1.28);dp=.14;mul=.44;}
      float nx=max(1.,floor(W/cs.x+.5));vec2 bs=vec2(W/nx,cs.y);if(pun&&va<.5&&h11(seed*5.3)>.6)hw.x*=.82;if(metal)hw.x=bs.x*.5-(cur?.035:.05);else hw.x=min(hw.x,bs.x*.5-.16);if(resi){float k=h21(vec2(floor(u/bs.x),seed));if(k>.7)hw.x*=.55;}
      float ground=step(fy,4.4)*step(vP.y-vL.y,.5)*step(5.,W)*(walk?step(3.,mod(seed+.5,10.)):1.);
      vec2 aa=vec2(fwidth(u),fwidth(fy));float far=smoothstep(.35,1.,max(aa.x/bs.x,aa.y/bs.y));vec2 id,m;vec3 paint=a;
      if(ground>.5){float nb=max(1.,floor(W/4.7+.5));bs=vec2(W/nb,4.4);id=vec2(floor(u/bs.x),-1.);m=vec2((fract(u/bs.x)-.5)*bs.x,fy);far=smoothstep(.2,.7,aa.x);float t=h11(seed*1.3+floor(id.x/2.)*7.);paint=t<.2?vec3(.02,.045,.035):t<.4?vec3(.03,.03,.032):t<.55?vec3(.09,.02,.016):t<.7?vec3(.018,.03,.06):t<.85?vec3(.2,.17,.12):vec3(.1,.06,.032);}
      else{vec2 g=vec2(u,fy)/bs;id=floor(g);m=(fract(g)-.5)*bs;}
      mediump vec3 Ea,Es;lightOn(n,vP,Ea,Es);
      #define FLAT(alb,s) ((alb)*(Ea+Es*(s)))
      float side=xf?(n.x>0.?1.:2.):(n.z>0.?3.:4.);float r=h21(id+seed*7.3+side*31.),fl=h21(vec2(id.y,seed+side));
      vec2 vt=vec2(dot(V,tu),V.y)/max(-dot(V,n),.06),su=vec2(dot(uSun,tu),uSun.y)/max(dot(uSun,n),.06);
      // the opening, and where the line of sight ends up inside it
      vec2 c0=vec2(0.),H=hw;bool door=false;if(ground>.5){door=h11(id.x*5.1+seed)<.34;c0=vec2(0.,1.86);H=vec2(bs.x*.5-.24,1.34);dp=.22;if(door){c0.y=1.64;H=vec2(bs.x*.5-.24,1.56);}}
      // a house with a stoop: solid wall behind its front door (city.js #front puts one every 16 m)
      bool blank=false;if(walk&&ground<.5&&!xf&&fy<4.4&&W>5.&&mod(seed+.5,10.)<3.){float ns=max(1.,floor(W/16.+.5)),uc=(id.x+.5)*bs.x/W*ns;blank=abs(fract(uc)-.5)*W/ns<1.4+hw.x;if(blank)c0.y=-40.;}
      vec2 q=m-c0;float open=edge(H.x-abs(q.x),aa.x)*edge(H.y-abs(q.y),aa.y),ar=9.;if(arch>0.&&ground<.5){float R=(H.x*H.x+arch*arch)/(2.*arch);ar=R-length(vec2(q.x,q.y-(H.y-R)));if(q.y>H.y-arch-.1)open*=edge(ar,max(aa.x,aa.y));}if(far>.99)open=ground>.5?.55:hw.x*hw.y*4./(bs.x*bs.y);if(blank)open=0.;
      float soot=0.,ex=0.;vec3 wn=n;vec3 wall=a*(.86+.24*h11(seed));vec4 dt=det(vec2(u,fy)/1.5+seed*7.,arc?1.:3.);vec2 jm=abs(q+vt*dp);bool shows=open<.998||far<.6&&(jm.x>H.x||jm.y>H.y)||deco&&uLit>.02&&vP.y>45.;if(shows){soot=vn(vec2(u*.35,fy*.1)+seed)*.6+vn(vec2(u*1.3,fy*.3)+seed*3.)*.4;
      ex=min(u,W-u);if(!metal&&plain){ // cast iron, limestone or concrete: large smooth pieces, grain and rain streaks
        wall*=.5+dt.b;float jx=abs(fract(fy/(grid?3.8:1.27)+.5)-.5)*(grid?3.8:1.27),jl=(1.-clamp((jx-.006)/aa.y+.5,0.,1.))*min(1.,.014/aa.y);if(!arc)wall*=1.-.4*jl;wn=normalize(n+(tu*(dt.r-.5)+vec3(0.,dt.g-.5,0.))*(arc?.35:.8));wall*=1.-(arc?.14:.3)*smoothstep(.35,.85,soot);float str=vn(vec2(u*5.,fy*.16+seed));wall*=1.-.22*str*smoothstep(-H.y-2.,-H.y,q.y)*step(q.y,-H.y)*step(ground,.5);
        if(ground<.5&&arc){float pl=bs.x*.5-abs(m.x);wn=normalize(wn+tu*sign(m.x)*-1.1*smoothstep(.0,.17,pl)*(1.-smoothstep(.17,.2,pl))*(1.-far));wall*=1.-.35*edge(.02-abs(pl-.2),aa.x)*(1.-far);float cp=abs(m.y-1.1);wall*=1.+.25*edge(.05-cp,aa.y)*edge(.22-pl,aa.x)-.3*edge(.02-abs(m.y-1.0),aa.y)*edge(.22-pl,aa.x);float bn=abs(abs(m.y)-1.78);wall*=1.-.35*edge(.018-bn,aa.y)*(1.-far);}
        if(ground<.5&&deco){float pl=bs.x*.5-abs(m.x);wall*=1.+.12*edge(.1-pl,aa.x)-.4*edge(.012-abs(pl-.1),aa.x)*(1.-far);}
      }else if(!metal){wall*=.45+1.1*dt.b;
        if(max(aa.x*(brick?4.4:.95),aa.y*(brick?13.3:1.9))<.6){   // too far to make out a brick: leave the working out
        vec2 B=brick?vec2(4.4,13.3):vec2(.95,1.9);vec2 b=vec2(u,fy)*B;b.x+=.5*mod(floor(b.y),2.);vec2 bi=floor(b),bf=fract(b);float bw=max(aa.x*B.x,aa.y*B.y),nr=1.-smoothstep(.18,.55,bw);
        vec2 ed=min(bf,1.-bf)/B;vec2 px2=max(aa,vec2(.0025));float jw=brick?.0058:.0035;vec2 jc=clamp((jw-ed)/px2+.5,0.,1.)*min(vec2(1.),2.*jw/px2);float mo=1.-max(jc.x,jc.y);vec2 rb=vec2(h21(bi+seed),h21(bi+seed+9.));
        wall*=mix(1.,.72+.5*rb.x,nr*(brick?1.:.35));if(brick)wall=mix(wall,wall*mix(vec3(.62,.6,.66),vec3(1.2,1.,.82),rb.y),nr*.55);wall=mix(mix(wall,vec3(.26,.24,.21),brick?.75:.0)*(brick?.9:.8),wall,mix(brick?.85:1.,mo,nr));
        wn=normalize(n+(tu*(bf.x-.5)+vec3(0.,1.,0.)*(bf.y-.5))*(1.-mo)*nr*(brick?1.1:.25)+(tu*(rb.x-.5)+vec3(0.,rb.y-.5,0.))*.1*nr+(tu*(dt.r-.5)+vec3(0.,dt.g-.5,0.))*.9);}else if(brick)wall=mix(wall*.9,vec3(.234,.216,.189),.1);
        wall*=1.-.38*smoothstep(.35,.85,soot);float str=vn(vec2(u*6.,fy*.22+seed));wall*=1.-.3*str*edge(H.x+.1-abs(q.x),.08)*smoothstep(-H.y-1.5,-H.y,q.y)*step(q.y,-H.y)*step(ground,.5);
      }else wall*=.55;
      if(ground<.5&&!metal&&!plain){ // stone sill and lintel, and on some, tall piers with set-back panels between the floors
        float pier=pun&&va<2.5&&h11(seed*3.1)>.5?1.:0.;float e=bs.x*.5-abs(m.x);if(pier>.5){float pe=edge(.36-e,aa.x);wall=mix(wall*.66,wall*1.1,pe);wn=normalize(wn+tu*sign(m.x)*-.5*edge(.05-abs(e-.33),aa.x)*(1.-far));}
        vec3 stone=mix(vec3(.4,.37,.32),wall,brick?.12:.6)*(.85+.3*soot);float sl=edge(H.x+.1-abs(q.x),aa.x)*edge(.07-abs(q.y+H.y+.07),aa.y),li=edge(H.x+.14-abs(q.x),aa.x)*edge(.13-abs(q.y-H.y-.13),aa.y);
        wall*=1.-.45*edge(H.x+.1-abs(q.x),aa.x)*(1.-smoothstep(0.,.13,-(q.y+H.y+.14)))*step(q.y,-H.y-.14)*(1.-far);if(arch>0.)li=0.;wall=mix(wall,stone,max(sl,li)*(1.-far));wn=normalize(mix(wn,normalize(n+vec3(0.,.8,0.)),sl*.7*(1.-far)));
        float band=edge(.16-abs(mod(fy,cs.y*4.)-.1),aa.y)*step(.5,h11(seed*9.1));wall=mix(wall,stone*1.05,band);
        if(arch>0.){ // an arch of cut stones: a ring the width of a brick, a keystone, and small blocks where it lands
          float R=(H.x*H.x+arch*arch)/(2.*arch),oy=q.y-(H.y-R),an=atan(q.x,oy),en=asin(min(1.,H.x/R));float in1=step(abs(an),en+.09/R)*step(0.,oy),rg=edge(.115-abs(ar+.115),max(aa.x,aa.y))*in1;float n1=floor(R*en*2./.2)*.5+.5,vs=fract(an/en*n1*.5+.5*mod(n1,1.)+.5);float jt2=edge(abs(vs-.5)*2.-.94,.04)*(1.-smoothstep(.004,.02,aa.x));float key=step(abs(q.x),.085+.03*(oy-R))*step(-.02,-ar)*step(-ar,.3);vec3 vo=stone*(.8+.18*h11(floor(an/en*n1*.5+.5)+seed))*(1.-.45*jt2);wall=mix(wall,vo,rg*(1.-far));wall=mix(wall,stone*.98,key*(1.-far));}
        // corner stones, laid long and short, and a banded stone base under the brick
        if(!resi&&W>7.&&mod(seed,2.)>.5){float al=step(.5,fract(fy/.76)),qn=edge(mix(.34,.56,al)-ex,aa.x);wall=mix(wall,stone*(.92+.16*al),qn*step(4.4,fy));}
        if(pun&&W>9.&&mod(seed,3.)<1.5&&fy<8.2&&fy>4.4){float gv=abs(fract(fy/.63)-.5)*.63;wall=stone*(1.02-.55*edge(gv-.298,aa.y)*(1.-smoothstep(.05,.2,aa.y)));}
        float ft=vZ.y-vL.y;if(W>7.&&mod(seed,5.)<2.5&&ft<1.9){vec2 fp=vec2(abs(fract(u/1.3)-.5)*1.3,ft-1.15);float lz=max(fp.x*1.1+abs(fp.y),0.)-.42;wall=mix(wall,stone,edge(.04-abs(lz),aa.x)*(1.-far));wall=mix(wall,stone*1.05,edge(.07-abs(ft-1.75),aa.y));}
      }
      }
      mediump vec3 gl=vec3(0.);
      if(open>.004){
        vec2 g=q+(far>.6?vec2(0.):vt*dp);bool out1=abs(g.x)>H.x,out2=abs(g.y)>H.y;vec2 s1=g+su*dp;float cut=far>.6?1.:edge(H.x-abs(s1.x),.03)*edge(H.y-abs(s1.y),.03);
        if((out1||out2)&&far<.6){ // the side of the opening
          vec2 t=(H*sign(vt)-q)/(vt+1e-5);bool sx=t.x<t.y;float de=clamp(min(t.x,t.y)/dp,0.,1.);vec3 jn=sx?-tu*sign(vt.x):vec3(0.,-sign(vt.y),0.);vec2 at=q+vt*min(t.x,t.y);vec2 s2=at+su*de*dp;float c2=step(abs(s2.x),H.x+.01)*step(abs(s2.y),H.y+.01);
          gl=shade((ground>.5?paint*1.5:metal?vec3(.09):plain?wall:mix(wall,vec3(.36,.33,.29),.45))*(1.-.4*de),jn,vP,sh*c2);
        }else{
          float dark=ground>.5?0.:1.;vec2 e=H-abs(g);float ed=min(e.x,e.y);if(arch>0.&&ground<.5&&g.y>H.y-arch-.1){float R=(H.x*H.x+arch*arch)/(2.*arch);ed=min(ed,R-length(vec2(g.x,g.y-(H.y-R))));}vec3 fc=ground>.5?paint:metal?(cur&&va>2.5?vec3(.06,.042,.026):cur&&va>.5&&va<1.5?vec3(.3,.31,.32):vec3(.05,.055,.06)):plain?(deco?vec3(.05,.045,.035):vec3(.03,.034,.035)):h11(seed*4.7)>.5?vec3(.42,.4,.36):vec3(.045,.05,.05);float hnd=0.,fr1=1.-edge(ed-(metal?.025:.06),aa.x);
          if(ground>.5){float mu=abs(abs(g.x)-H.x*.36);if(!door)fr1=max(fr1,1.-edge(mu-.025,aa.x));fr1=max(fr1,1.-edge(abs(g.y-(door?.72:.78))-.045,aa.y));if(door){float dx=abs(g.x);fr1=max(fr1,1.-edge(abs(dx-.62)-.06,aa.x));if(dx<.6&&g.y<.7){fr1=max(fr1,1.-edge(.6-dx-.07,aa.x));fr1=max(fr1,step(g.y,-1.22));fr1=max(fr1,1.-edge(dx-.04,aa.x));hnd=edge(.016-abs(dx-.1),aa.x)*edge(.34-abs(g.y+.42),aa.y);}}}
          else{if(mul>=0.)fr1=max(fr1,1.-edge(abs(abs(g.x)-mul)-mw,aa.x));if(!metal){if(arc)fr1=max(fr1,1.-edge(abs(g.y-.62)-.04,aa.y));else if(!grid&&!resi&&!deco)fr1=max(fr1,1.-edge(abs(g.y)-.035,aa.y));if(walk&&h11(seed*6.1)>.6)fr1=max(fr1,(1.-edge(abs(g.x)-.02,aa.x)));if(deco)fr1=max(fr1,1.-edge(abs(g.x)-.03,aa.x));}}
          fr1*=1.-far;
          vec3 refl=vec3(0.);float fr=0.;if(fr1<.998||hnd>0.||deco){vec3 rd=reflect(V,n);vec2 wb=vec2(h21(id+seed)-.5,h21(id+seed+4.)-.5)*.035+(vn(vec2(u*.9,fy*.7)+seed)-.5)*.006;rd=normalize(rd+tu*wb.x+vec3(0.,wb.y,0.));refl=mirror(rd,vP,n,seed);
          fr=.05+.95*pow(1.-min(1.,abs(dot(V,n))),4.5);if(metal)fr=max(fr,cur?.38:.26);
          float lit=ground>.5?step(.22,h11(id.x*3.+seed)):step(1.-(.02+.36*uLit*uLit),r*.72+fl*.28);float hue=h11(r*91.);vec3 warm=hue<.62?vec3(1.,.56,.24):hue<.86?vec3(1.,.74,.46):vec3(.62,.78,1.);float pw=(.35+.75*h11(r*57.))*(ground>.5?1.5:1.);
          vec3 room=ground>.5?vec3(.34,.29,.22)*(.3+.75*smoothstep(-1.5,1.2,g.y))*(1.-.3*smoothstep(.75,.95,abs(g.x)/max(H.x,.1)))*mix(1.,.82,step(-.55,-abs(g.y+.35))*step(.5,h11(id.x*9.1+seed*2.))):vec3(.10,.085,.07);
          if(dist<uSee){ // look into the room behind the glass
            vec3 rdir=vec3(dot(V,tu),V.y,max(-dot(V,n),.02));vec3 sz=ground>.5?vec3(bs.x,3.9,5.5):vec3(bs.x,3.4,4.2);vec3 ro=vec3(g.x+c0.x+bs.x*.5,ground>.5?fy:g.y+1.75,0.);ro=clamp(ro,vec3(.01),sz-.01);vec3 iv=1./(rdir+1e-5);vec3 t3=max(-ro*iv,(sz-ro)*iv);float t=min(min(t3.x,t3.y),t3.z);vec3 hp=ro+rdir*t;
            float k=t==t3.z?1.:t==t3.y?(rdir.y>0.?1.1:.4):.7;vec3 wc=mix(vec3(.44,.38,.3),vec3(.32,.38,.38),h11(r*37.));float fu=0.;
            if(ground>.5){float sf=step(.6,hp.y)*step(hp.y,2.6);float shp=h11(id.x*9.1+seed*2.);fu=sf*step(.18,fract(hp.y/.5))*(t==t3.y?0.:1.)*step(shp,.45);if(shp>.45){float tb=step(hp.y,.78)*step(.45,h21(floor(hp.xz*1.3)+id));wc=mix(wc,vec3(.2,.12,.06),tb);float ar=float(t==t3.z)*step(abs(hp.y-1.9),.45)*step(.22,abs(fract(hp.x/1.2)-.5)*-1.+.5);wc=mix(wc,vec3(h11(floor(hp.x/1.2)+seed),h11(floor(hp.x/1.2)+3.),h11(floor(hp.x/1.2)+8.))*.35,ar);k*=.75+.7*exp(-dot(fract(hp.xz/2.)-.5,fract(hp.xz/2.)-.5)*9.);}vec2 gd=floor(vec2((t==t3.z?hp.x:hp.z)/.16,hp.y/.5));vec3 gc=vec3(h21(gd),h21(gd+3.),h21(gd+7.));fu*=step(fract(hp.y/.5),.5+.45*gc.g*gc.r+.1*gc.b);wc=mix(wc,mix(vec3(dot(gc,vec3(.33))),gc*gc,.75)*.42,fu);if(hp.y>3.7)k*=1.+1.8*step(.8,fract(hp.z/1.4));}
            else{fu=step(hp.y,.5+.6*h21(floor(hp.xz*.9)+id));wc=mix(wc,vec3(.16,.11,.08),fu*step(t3.y,999.));float pic=step(abs(hp.x-sz.x*.5),.4)*step(abs(hp.y-1.9),.3)*float(t==t3.z);wc=mix(wc,vec3(h11(r*5.),h11(r*7.),h11(r*9.))*.4,pic);}
            room=wc*k*(1.-.1*hp.z);}
          float bl=ground>.5?0.:step(1.-.75*h11(r*13.)*h11(r*17.),g.y/H.y*.5+.5),dr=ground>.5||metal?0.:step(.55,h11(r*23.))*edge(abs(g.x)-H.x*.62,.03);vec3 cl=mix(vec3(.5,.45,.36),vec3(.42,.34,.3),h11(r*29.))*(.8+.2*sin(g.x*70.)*dr);
          vec3 inside=room*(uAmb*.4+uSunCol*.05*sh)+lit*warm*(room*2.1+.05)*(.05+uLit)*pw;inside=mix(inside,cl*(uAmb*.55+uSunCol*.16*sh*cut)+lit*warm*cl*(.04+.75*uLit)*pw,max(bl,dr)*(1.-far*.5));
          if(metal)inside*=mix(vec3(1.),vC*2.2+.25,.6);
          if(ground>.5)refl*=1.-.8*lit*uLit;gl=inside*(1.-fr)+refl*fr+pow(max(dot(rd,uSun),0.),220.)*uSunCol*5.*sh;gl*=1.-.3*(1.-cut)*dark*(1.-uLit);}
          if(deco&&ground<.5&&far<.99){ // between the windows of each strip, a dark metal panel with a folded pattern
            float sy=abs(g.y)-1.18;float sp=edge(sy,aa.y);if(sp>.002){float zz=abs(fract(g.x/(H.x)*1.5+.5)-.5)*2.*.3,rl=fract((bs.y*.5-abs(g.y)+zz)*3.4);vec3 bz=mix(vec3(.075,.066,.05),vec3(.05,.07,.066),step(.5,h11(seed*8.3)))*(.75+.6*step(.5,rl)*(1.-smoothstep(.02,.09,aa.y)));vec3 bn=normalize(n+vec3(0.,(rl-.5)*.7,0.)*(1.-smoothstep(.02,.09,aa.y)));gl=mix(gl,shade(bz,bn,vP,sh*cut)+refl*.05,sp);fr1*=1.-sp;}}
          if(cur&&ground<.5){float sp=edge(-g.y-1.05,aa.y)*(1.-far);gl=mix(gl,FLAT(vC*.5+.02,sh)*.7+refl*(fr*.75+.05),sp);fr1=max(fr1,(1.-edge(abs(g.y+1.05)-.03,aa.y))*(1.-far));}
          gl=mix(gl,FLAT(fc,sh*cut),fr1);gl=mix(gl,FLAT(vec3(.45,.36,.2),sh*cut)+refl*.25,hnd*(1.-far));gl*=mix(1.,.62,(1.-smoothstep(0.,.3,H.y-g.y))*(1.-far)*dark);
        }
      }
      if(ground>.5)gl*=mix(1.,.72,smoothstep(2.4,3.2,fy)*(1.-uLit));
      if(open>.998)col=vec3(0.);
      else if(ground>.5){ // shopfront: stall riser, piers, sign board and a stone band over the lot
        float t=h11(floor(id.x/2.)*7.+seed*1.3);vec3 pn=paint*(.9+.3*soot);float sign=edge(.36-abs(fy-3.66),aa.y);vec2 pq=vec2(abs(m.x)-(bs.x*.5-.12),0.);wall=mix(pn,vec3(.36,.33,.28)*(.8+.4*soot),edge(.13-abs(abs(m.x)-bs.x*.5),aa.x));
        vec3 sb=mix(pn*1.25,mix(vec3(.4,.05,.03),vec3(.04,.12,.11),step(.5,t)),step(.45,h11(t*41.)));float nb=max(1.,floor(W/4.7+.5)),s0=floor(id.x/2.)*2.,sc=(s0+min(2.,nb-s0)*.5)*bs.x,sg=n.z>.5||n.x<-.5?1.:-1.,li=0.;vec2 tq=vec2((u-sc)*sg/3.7+.5,.5-(fy-3.66)/.4625),tg=vec2(.5,.0625);
        float ix=floor(h11(seed*3.3+s0*1.7+side*5.)*27.99);if(tq.x>.01&&tq.x<.99&&tq.y>.03&&tq.y<.97)li=textureGrad(uText,(vec2(mod(ix,2.),floor(ix*.5))+tq)*tg,vec2(dFdx(u)*.135,-dFdx(fy)*.135),vec2(dFdy(u)*.135,-dFdy(fy)*.135)).r;
        {float bd=max(abs(u-sc)-min(2.,nb-s0)*.5*bs.x+.3,abs(fy-3.66)-.27);li=max(li,.7*(1.-smoothstep(.008,.008+aa.y,abs(bd))));float rp=max(abs(m.x)-(bs.x*.5-.42),abs(fy-.27)-.11);wall*=1.-.45*(1.-smoothstep(.006,.012+aa.y,abs(rp)))*step(fy,.5);}
        float pale=step(.13,dot(sb,vec3(.33)));vec3 ink=mix(vec3(.62,.56,.44),vec3(.025,.045,.06),pale);wall=mix(wall,mix(sb,ink,li),sign);wn=normalize(wn+vec3(0.,.6*edge(.05-abs(fy-4.05),aa.y)-.6*edge(.05-abs(fy-3.28),aa.y),0.));if(fy>4.05)wall=mix(a,vec3(.36,.33,.28),.7)*(.85+.3*soot);wall*=1.-.4*(1.-smoothstep(0.,.35,fy));
        col=shade(wall,wn,vP,sh)+sign*(sb*.5*(1.-li*pale)+li*(1.-pale)*vec3(1.,.72,.42)*.5)*uLit*step(.35,t);
      } else col=shade(wall,wn,vP,sh);
      
      float flr=edge(.09-abs(m.y+bs.y*.5),aa.y)*(1.-far);if(metal&&ground<.5&&blade<.1)col=mix(col,FLAT(cur&&va>.5&&va<1.5?vec3(.28,.29,.3):vec3(.12,.13,.14),sh),flr);
      col=mix(col,gl,open);
      if(ground<.5&&fin>0.&&aa.x<bs.x*.6){ // fins stand proud of the glass and hide what is beyond them when you look along the wall
        float dd=vt.x>0.?m.x+bs.x*.5:bs.x*.5-m.x,hid=edge(abs(vt.x)*fin-dd,aa.x),fc2=edge(.045-min(bs.x*.5-abs(m.x),9.),aa.x);vec3 fa=va>2.5?vec3(.11,.075,.045):vec3(.46,.47,.48);if(hid>.002)col=mix(col,shade(fa,-tu*sign(vt.x),vP,sh),hid);col=mix(col,FLAT(fa,sh),fc2);
        float ds=su.x>0.?bs.x*.5-m.x:m.x+bs.x*.5;col*=1.-.35*edge(abs(su.x)*fin-ds,aa.x)*(1.-hid)*(1.-fc2)*sh*step(0.,dot(uSun,n));}
      if(ground<.5&&blade>0.&&aa.y<1.6){float yy=m.y+bs.y*.5,dd=vt.y>0.?yy:bs.y-yy,hid=edge(abs(vt.y)*blade-dd,aa.y),fc2=edge(.07-min(yy,bs.y-yy),aa.y);vec3 fa=vec3(.42,.42,.41);if(hid>.002)col=mix(col,shade(fa,vec3(0.,-sign(vt.y),0.),vP,sh),hid);col=mix(col,FLAT(fa,sh),fc2);col*=1.-.4*edge(su.y*blade-(bs.y-yy),aa.y)*(1.-hid)*(1.-fc2)*sh*step(.0,dot(uSun,n));}
      // floodlit tops: stone crowns catch a warm light from below after dark
      if(deco&&uLit>.02&&vP.y>45.){float tp=vZ.y-vL.y,gw=exp(-vL.y*.09)*step(vZ.y,60.)+.0*tp;col+=wall*vec3(1.,.68,.36)*gw*uLit*1.5*(1.-open*.7);}
    } else { // roofs: gravel, felt seams and old puddles; and plain painted or stone things
      float t=vn(vP.xz*.35);bool top=n.y>.5&&(st>.5&&st<14.5||st>15.5&&st<16.5||vP.y>5.5&&vZ.x>7.&&vZ.z>7.);if(top){
        // a flat roof: felt laid in strips on some, gravel or silver paint on others, with patches, puddle stains and dirt along the parapet
        float px=max(fwidth(vP.x),fwidth(vP.z)),kd=h11(floor(seed*97.)+floor(vZ.x*3.)),fine=1.-smoothstep(.006,.035,px),md=1.-smoothstep(.03,.16,px);vec2 q=vP.xz;
        vec3 rf=kd<.45?vec3(.092,.09,.092):kd<.75?vec3(.105,.099,.09):vec3(.2,.203,.2);rf=mix(rf,rf*(a/max(dot(a,vec3(.33)),.02)),.18);
        float row=floor(q.x/1.05);vec2 sm=vec2(fract(q.x/1.05),fract(q.y/8.5+h11(row)*3.));rf*=.86+.26*h11(row*1.7+seed);
        if(kd<.45||kd>.75){float e=min(sm.x,1.-sm.x)*1.05,e2=min(sm.y,1.-sm.y)*8.5;rf*=1.-.42*md*max(1.-smoothstep(.015,.045,e),1.-smoothstep(.02,.05,e2));rf*=1.+.16*md*smoothstep(.05,.07,sm.x)*(1.-smoothstep(.07,.16,sm.x));}
        float gr=h21(floor(q*(kd>.45&&kd<.75?30.:70.)));rf*=1.+(gr-.5)*(kd>.45&&kd<.75?.75:.35)*fine;rf*=.72+.36*vn(q*.5+seed)+.2*vn(q*2.3);
        vec2 pc=floor(q/5.5);vec2 pd=abs(fract(q/5.5)-.3-.4*vec2(h21(pc),h21(pc+9.)))*5.5;float pt=step(.72,h21(pc+seed*31.))*step(pd.x,.5+.6*h21(pc+3.))*step(pd.y,.4+.7*h21(pc+5.));rf=mix(rf,rf*(h21(pc+7.)<.5?.5:1.5),pt*.75);
        float w=vn(q*.19+seed*7.)+.12*vn(q*1.4),ring=smoothstep(.62,.7,w);rf=mix(rf,rf*.52+vec3(.012,.011,.008),ring*.8);rf*=1.+.35*smoothstep(.57,.62,w)*(1.-smoothstep(.62,.66,w))*.6;
        vec2 ed=min(vL.xz,vZ.xz-vL.xz);rf*=mix(.62,1.,smoothstep(.2,1.6,min(ed.x,ed.y)+.5*vn(q*1.3)));a=rf;}
      else{vec2 fu=abs(n.y)>.5?vP.xz:vec2(vP.x+vP.z,vP.y);a*=.86+.2*vn(fu*vec2(1.4,.7))+.08*vn(fu*9.);float ds=min(vZ.y>1.?vL.y:1.,1.);a*=mix(.75,1.,smoothstep(0.,.3,ds));
        // poured slabs show their sand and pinholes; the rest only a little grain
        float sb=n.y>.5&&vZ.y<.6&&min(vZ.x,vZ.z)>.9?1.:.3;vec4 k=det((abs(n.y)>.5?vP.xz:abs(n.x)>.5?vP.zy:vP.xy)/2.+seed,1.);a*=mix(1.,.42+1.16*k.b,sb);if(sb>.5){vec2 j=abs(fract(vP.xz/2.4)-.5)*2.4;float jw=max(fwidth(vP.x),fwidth(vP.z));vec4 w=det(vP.xz/14.+seed*3.,5.);a*=1.-.45*(1.-clamp((1.2-max(j.x,j.y)-.008)/max(jw,.01),0.,1.))*(1.-smoothstep(.1,.5,jw));a*=(.8+.4*w.b)*(1.-.55*(1.-smoothstep(.05,.14+jw*2.,w.r)));n=normalize(n+vec3(k.r-.5,0.,k.g-.5)*.8);}}
      vec3 glw=vec3(0.);
      if(st>14.5&&abs(n.y)<.5){bool xf=abs(n.x)>.5;float u=xf?vP.z:vP.x,y=vL.y/vZ.y,ax=fwidth(u);vec3 tu=xf?vec3(0.,0.,1.):vec3(1.,0.,0.);vec3 V2=V/max(-dot(V,n),.12);
        if(st<15.5){ // a cornice: a run of brackets, dentils between them, a moulded lip above and its shadow
          float k=1.-smoothstep(.12,.5,ax),br=(fract(u/1.45+dot(V2,tu)*.05)-.5)*1.45,dn=(fract(u/.29)-.5)*.29,b=edge(.13-abs(br),ax)*step(y,.8),d=edge(.085-abs(dn),ax)*step(.52,y)*step(y,.78)*(1.-b);vec3 q=vec3(0.);float ao=mix(.42,1.,max(b,max(d*.85,step(.8,y))));q+=tu*(b*smoothstep(.06,.13,abs(br))*sign(br)*.9);q.y+=y>.8?(.9-y)*7.:b*(.35-y)*1.2;a*=mix(.7,ao,k);n=normalize(n+q*k);a*=1.-.25*step(.76,y)*step(y,.82);}
        else if(st<16.5){float f=fract(vP.y/.3),k=1.-smoothstep(.1,.4,fwidth(vP.y));a*=mix(.62,.35+.85*f,k);n=normalize(n+vec3(0.,(.6-f)*.9*k,0.));float ps=abs(fract(u/2.4)-.5)*2.4;a*=mix(1.,.55,edge(.03-(1.2-ps),ax));}
        else{ // a screen: slow colour, a moving shape, and a name out of the sign painter's sheet
          vec2 z=xf?vZ.zy:vZ.xy,g=vec2((xf?vL.z:vL.x)*(n.x<-.5||n.z>.5?1.:-1.),vL.y);if(g.x<0.)g.x+=z.x;vec2 w=g/z;float T=uTime*.08+seed,k=floor(T),f=smoothstep(.0,.06,fract(T))*smoothstep(1.,.94,fract(T)),h=h11(k*3.1+seed);vec3 c1=.5+.5*cos(6.283*(h+vec3(0.,.33,.62))),c2=.5+.5*cos(6.283*(h+.38+vec3(.05,.3,.7)));float sw=sin(w.x*3.+w.y*2.+uTime*.35+h*9.)*.5+.5;vec3 s=mix(c1*c1*.55,c2*c2*.8,smoothstep(.25,.8,sw));float rr=length((w-vec2(.5+.3*sin(uTime*.3+h*5.),.62))*z)/z.x;s=mix(s,vec3(1.,.95,.86)*.9,smoothstep(.17,.155,rr)*step(.45,h));s+=c2*.35*step(.5,fract(rr*7.-uTime*.2))*step(h,.45);
          float ix=floor(h11(k*7.7+seed*3.)*27.99),hh=z.x*.92*.125,yy=(g.y-z.y*.2)/hh;vec2 tq=vec2((w.x-.04)/.92,1.-yy);if(tq.x>.01&&tq.x<.99&&yy>.03&&yy<.97){float li=texture2D(uText,(vec2(mod(ix,2.),floor(ix*.5))+tq)*vec2(.5,.0625)).r;s=mix(s*mix(1.,.35,smoothstep(0.,.1,yy)*smoothstep(1.,.9,yy)),vec3(1.3),li);}
          vec2 pg=g/.09;float pk=1.-smoothstep(.2,.6,fwidth(pg.y));vec2 pf=fract(pg)-.5;s*=mix(1.,1.55*(1.-smoothstep(.2,.5,length(pf))),pk);float ed=min(min(g.x,z.x-g.x),min(g.y,z.y-g.y));glw=ed<.18?vec3(0.):s*f*mix(.85,1.5,uLit);a=vec3(.018);}
      }
      col=shade(a,n,vP,sh)+glw;if(top)col+=a*(vec3(1.,.68,.42)*uLit*.2+uAmb*.25*uNight);if(uRain>.5&&n.y>.5)col=mix(col,skyBase(reflect(V,n)),.25*pow(1.-min(1.,abs(V.y)),2.)); }
  }
  col=fogged(col,vP);${END}}`, { uniforms: { uSee: { value: 46 }, uText: { value: letters() } } });

export const groundMat = () => mat(`varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vP-cameraPosition),1.);}`, `
varying vec3 vP;
float ln(float x,float c,float w,float a){return clamp((w-abs(x-c))/a+.5,0.,1.);}
float box(vec2 p,vec2 c,vec2 h,float a){vec2 d=h-abs(p-c);return clamp(min(d.x,d.y)/a+.5,0.,1.);}
void main(){
  vec2 p=vP.xz;vec3 n=vec3(0.,1.,0.);vec3 V=vP-cameraPosition;float d=length(V);V/=d;
  float a1=cellId(p+vec2(16.,10.)),a2=cellId(p+vec2(-16.,10.)),a3=cellId(p+vec2(16.,-10.)),a4=cellId(p-vec2(16.,10.));
  vec2 m=vec2(mod(p.x+90.,180.)-90.,mod(p.y+45.,90.)-45.);vec2 am=abs(m);vec2 aa=max(fwidth(p),vec2(.004));float A=max(aa.x,aa.y);
  float roadX=clamp((15.-am.x)/A+.5,0.,1.),roadZ=clamp((9.-am.y)/A+.5,0.,1.);
  float big=vn(p*.06),near=1.-smoothstep(5.,26.,d),mid=1.-smoothstep(30.,130.,d);vec3 c;vec2 bump=vec2(0.);float rough=.9,open=1.;
  bool park=a1==2.&&a2==2.&&a3==2.&&a4==2.,plaza=a1==3.&&a2==3.&&a3==3.&&a4==3.;
  bool any1=a1==1.||a2==1.||a3==1.||a4==1.;float wet=0.;
  if(park){
    float path=abs(sin(p.x*.012+p.y*.009))*70.;float path2=abs(sin(p.x*.02-p.y*.013+1.))*50.;
    c=mix(vec3(.034,.05,.016),vec3(.075,.085,.03),big*.55+vn(p*.35)*.3+vn(p*1.7)*.2*mid);{vec4 t=mix(det(p/1.3,2.),det(vec2(p.y,-p.x)/1.9,2.),smoothstep(.35,.65,vn(p*.3+3.)));c*=(.3+1.4*t.b)*mix(1.,.45+.75*t.a,near);c=mix(c,c*vec3(1.3,1.15,.75),smoothstep(.62,.85,t.b)*.6);bump=(t.rg-.5)*.9*mid;float dry=smoothstep(.62,.8,vn(p*.16+20.));c=mix(c,vec3(.11,.095,.045),dry*.5);c=mix(c,vec3(.06,.05,.032),smoothstep(.72,.86,vn(p*.7+5.))*.45);}c=mix(vec3(.24,.21,.16)*(.8+.4*vn(p*2.3)),c,smoothstep(2.6,3.6,min(path,path2)));
    float lk=length((p-vec2(-60.,-1300.))/vec2(190.,150.))+.05*sin(atan(p.y+1300.,p.x+60.)*5.);
    c=mix(vec3(.2,.19,.165),c,smoothstep(1.,1.03,lk));wet=1.-smoothstep(.985,1.,lk);
  } else if(plaza){vec2 g=abs(fract(p/3.)-.5);c=vec3(.27,.25,.22)*(.8+.3*big)*(.9+.2*h21(floor(p/3.)));c*=1.-.45*step(.49,max(g.x,g.y))*(1.-smoothstep(20.,120.,d));float rr=length(p-vec2(270.,360.));c=mix(c,vec3(.07,.17,.165),ln(mod(rr,14.),7.,.35,A));rough=.6;}
  else {
    float road=any1?max(roadX,roadZ):0.,rw=max(15.-am.x,9.-am.y)/A;bool onTar=any1&&rw>-2.,onWalk=!any1||rw<2.;vec3 walk=vec3(0.),tar=vec3(0.);
    // pavement: poured slabs, no two alike, with joints, gum, stains and a worn granite kerb
    if(onWalk){vec2 sl=p/1.52,si=floor(sl),sf=min(fract(sl),1.-fract(sl))*1.52;float h=h21(si);walk=vec3(.25,.24,.225)*(.78+.34*h)*(.8+.4*big);{vec4 t=det((h>.5?p:p.yx)/2.+h*5.,1.);walk*=.42+1.16*t.b;walk*=mix(1.,.6+.55*t.a,near);bump=(h>.5?t.rg-.5:t.gr-.5)*.8;}walk*=1.-.55*(1.-clamp((min(sf.x,sf.y)-.006)/max(A,.006),0.,1.))*(1.-smoothstep(14.,60.,d));walk*=1.-(any1?.22:.1)*smoothstep(.5,.95,vn(p*.7+9.));{vec2 gq=p*1.9,gi=floor(gq);float gr=length(fract(gq)-vec2(h21(gi),h21(gi+5.))*.8-.1);walk*=1.-.4*step(.8,h21(gi+2.))*(1.-smoothstep(.03,.05,gr))*near;}}
    if(!any1){ // the riverside: paving, with lawns set out in it behind low stone kerbs
      const vec2 BD=vec2(27.,19.);vec2 bi=floor(p/BD),bq=abs(p-(bi+.5)*BD)-vec2(8.6,5.2)+1.4;float bd=length(max(bq,0.))+min(max(bq.x,bq.y),0.)-1.4;
      if(h21(bi+4.)>.42){float gr=clamp(-(bd+.24)/A+.5,0.,1.),kb=clamp((.12-abs(bd+.12))/A+.5,0.,1.);vec4 t=mix(det(p/1.3,2.),det(vec2(p.y,-p.x)/1.9,2.),smoothstep(.35,.65,vn(p*.3+3.)));vec3 lawn=mix(vec3(.036,.054,.016),vec3(.066,.082,.028),vn(p*.35)*.6+.4*vn(p*1.7))*(.35+1.3*t.b)*mix(1.,.5+.7*t.a,near);
        walk*=1.-.4*smoothstep(.45,.0,bd)*step(0.,bd);walk=mix(walk,lawn,gr);bump=mix(bump,(t.rg-.5)*.9*mid,gr);float kj=1.-smoothstep(.006,.006+A,abs(fract((bq.x>bq.y?p.y:p.x)/1.2)-.5)*1.2);walk=mix(walk,vec3(.31,.3,.28)*(.8+.35*det(p/1.7,3.).b)*(1.-.5*kj*near),kb);}}
    float kx=step(9.,am.y),kz=step(15.,am.x);float kd=min(kx>.5?abs(am.x-15.):99.,kz>.5?abs(am.y-9.):99.);float ks=am.x>15.&&kx>.5||am.y>9.&&kz>.5?1.:-1.;
    if(any1&&road<.5){float kb=1.-clamp((kd-.24)/A+.5,0.,1.);float kj=step(.49,abs(fract((am.x>15.&&am.y<9.6?p.x:p.y)/2.4)-.5));walk=mix(walk,vec3(.3,.29,.275)*(.8+.35*vn(p*5.))*(1.-.5*kj*near),kb);}
    // the wall line: buildings stand 4 m in, and the pavement darkens towards them
    float wd=min(19.-am.x,13.-am.y);wd=max(am.x>19.?0.:19.-am.x,am.y>13.?0.:13.-am.y);if(any1&&road<.5)open=mix(.62,1.,smoothstep(0.,2.6,wd));
    // asphalt: stone chips in tar, tyre-polished lanes, repairs, seams, oil and iron covers
    if(onTar){vec4 tx=det(p/1.6,0.);{vec4 t2=det(vec2(p.y,-p.x)/1.6+.37,0.);float k=smoothstep(.4,.6,vn(p*.55+20.));tx=mix(tx,t2,k);}vec4 wr=det(p/14.,5.);
    tar=vec3(.046,.0455,.0465)*(1.+.35*uLit)*(.7+.42*big+.3*vn(p*.8));tar*=(.3+1.4*tx.b)*mix(1.,.55+.62*tx.a,near)*(.82+.36*wr.b);if(road>.5)bump=(tx.rg-.5)*mix(.35,.9,near);
    bool av=am.x<15.&&am.y>9.;float lx=av?m.x:m.y,lz=av?p.y:p.x;float lane=av?min(min(abs(abs(lx)-3.8),abs(abs(lx)-5.4)),min(abs(abs(lx)-10.2),abs(abs(lx)-11.8))):min(abs(abs(lx)-2.8),abs(abs(lx)-4.4));tar*=1.-.2*(1.-smoothstep(.1,.55,lane));rough=mix(.62,.46,1.-smoothstep(.1,.55,lane));
    float oil=(1.-smoothstep(.0,.7,av?abs(abs(lx)-4.6):abs(abs(lx)-3.6)))*smoothstep(.45,.8,vn(vec2(lz*.5,lx*1.4)));tar*=1.-.35*oil;
    {vec2 pi=floor(vec2(lz/9.,lx/3.7)+.5),pc=vec2(lz/9.,lx/3.7)-pi;float hp=h21(pi+floor(p.x/180.+.5)*7.+floor(p.y/90.+.5)*13.);vec2 ph=vec2(.12+.3*h11(hp*7.),.2+.25*h11(hp*13.));float in1=step(.8,hp)*step(abs(pc.x),ph.x)*step(abs(pc.y),ph.y);vec2 pe=abs(abs(pc)-ph)*vec2(9.,3.7);float seam=step(.8,hp)*(1.-smoothstep(.02,.05+A,min(pe.x+step(ph.y,abs(pc.y))*9.,pe.y+step(ph.x,abs(pc.x))*9.)));tar=mix(tar,vec3(.034,.034,.036)*(.8+.5*vn(p*11.)),in1*.8);tar=mix(tar,vec3(.014),seam*.85*mid);rough=mix(rough,.4,seam);}
    {float zone=smoothstep(.42,.6,vn(p*.05+40.)),cr=1.-smoothstep(.05,.15+A*1.5,wr.r);float net=smoothstep(.72,.86,vn(p*.16+70.))*(1.-smoothstep(.03,.13+A*4.,wr.g))*smoothstep(.25,.6,wr.b+wr.a*.2);float ck=max(cr*zone*(.6+.4*wr.a),net*.55);tar*=1.-.66*ck*(1.-smoothstep(45.,130.,d));bump*=1.-ck;}
    {vec2 mq=vec2((av?p.y:p.x)/38.,floor(lx/7.4));float mi=floor(mq.x);vec2 mc=vec2((mi+.2+.6*h21(vec2(mi,mq.y)))*38.,(mq.y+.5)*7.4*.82);vec2 dv=vec2(av?p.y:p.x,lx)-mc;float mr=length(dv);if(mr<.52&&mid>.02){float iron=1.-clamp((mr-.4)/A+.5,0.,1.);float pat=.65+.5*step(.5,fract(dv.x*9.))*step(.5,fract(dv.y*9.));tar=mix(tar*.6,vec3(.05,.045,.042)*mix(1.,pat,near),iron);rough=mix(rough,.35,iron);}}
    float gut=any1?1.-smoothstep(0.,.42,kd):0.;tar=mix(tar,vec3(.03,.028,.025)*(.7+.6*vn(p*6.)),gut*.7);if(road>.5)open=1.-.45*(1.-smoothstep(0.,.16,kd));
    float paint=0.;float inX=step(15.,am.x),inZ=step(9.,am.y);float far1=step(am.y,14.2);
    float stopX=inZ*step(14.2,am.y),stopZ=inX*step(20.2,am.x);
    paint+=ln(am.x,.24,.06,A)*stopX;paint+=ln(am.x,7.4,.06,A)*stopX*step(.62,fract(p.y/9.));paint+=ln(am.x,12.75,.05,A)*stopX*.8;
    float yel=paint>0.&&am.x<.6?1.:0.;float ye2=ln(am.y,.2,.055,A)*stopZ;paint+=ye2;yel=max(yel,step(.01,ye2));
    paint+=ln(am.y,5.95,.05,A)*stopZ*.7;                                                                      // the edge of the parking lane
    paint+=ln(am.y,14.3,.18,A)*step(am.x,14.4)*step(.4,am.x);paint+=ln(am.x,20.3,.18,A)*step(am.y,5.8)*step(.35,am.y);     // stop lines
    float cw1=step(9.9,am.y)*step(am.y,13.1)*step(am.x,14.2)*ln(fract(p.x/1.2),.5,.25,A/1.2),cw2=step(15.9,am.x)*step(am.x,19.1)*step(am.y,8.4)*ln(fract(p.y/1.2),.5,.25,A/1.2);
    paint+=max(cw1,cw2);
    float worn=smoothstep(.2,.62,vn(p*2.4)*.55+vn(p*13.)*.3*near+.12+.3*(1.-near)*.5+.25*(1.-smoothstep(.0,.5,abs(lane-.3))*.0))*(1.-.45*(1.-smoothstep(.1,.5,lane)));
    vec3 pc=mix(vec3(.38,.375,.36),vec3(.34,.2,.03),yel)*(.8+.25*vn(p*5.));tar=mix(tar,pc,clamp(paint,0.,1.)*clamp(worn,0.,1.)*.86);}
    c=mix(walk,tar,road);if(road<.5)rough=.82;wet=road*uRain*.6;
  }
  float sh=sunLit(vP,n);n=normalize(n+vec3(bump.x,0.,bump.y));vec3 col=shadeO(c,n,vP,sh,open*mix(.72,1.,step(1.5,a1)));n=normalize(n+vec3(0.,2.,0.));
  // lamps and low sun glance off worn tar and slabs
  if(d<120.){float gl=0.;vec3 R=reflect(V,n);float pw=mix(120.,7.,rough);if(uLit>.02){vec3 s=lampS(vP),a=lampA(vP);for(int i=0;i<4;i++){vec3 L=i==0?s+vec3(0.,0.,7.9):i==1?s-vec3(0.,0.,7.9):i==2?a+vec3(13.9,0.,0.):a-vec3(13.9,0.,0.);vec3 l=L-vP;float r=dot(l,l);l*=inversesqrt(r);vec3 hv=normalize(l-V);gl+=pow(max(hv.y,0.),pw*3.)*(.05+.95*pow(1.-clamp(dot(hv,l),0.,1.),5.))*l.y/(8.+r*.35);}if(any1)col+=vec3(1.,.66,.36)*gl*uLit*(1.-rough)*42.;}
    col+=uSunCol*pow(max(dot(R,uSun),0.),pw)*(1.-rough)*.1*sh;col+=skyBase(vec3(R.x,abs(R.y)+.05,R.z))*pow(1.-clamp(-V.y,0.,1.),5.)*(1.-rough)*.35;}
  if(wet>.01){vec3 r=reflect(V,normalize(vec3((vn(p*.8+uTime*.4)-.5)*.06,1.,(vn(p*.8+9.-uTime*.3)-.5)*.06)));col=mix(col,mix(vec3(.02,.05,.05),skyBase(r),.15+.8*pow(1.-clamp(-V.y,0.,1.),3.)),wet);}
  col=fogged(col,vP);float alpha=1.;${END}}`);

// Pitched roofs: shingles, painted boards in the gable, white barge boards
export const roofMat = () => mat('attribute vec3 col;attribute float kind;varying vec3 vP,vN,vC;varying float vK;void main(){vP=position;vN=normal;vC=col;vK=kind;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vP-cameraPosition),1.);}', `
varying vec3 vP,vN,vC;varying float vK;void main(){vec3 n=normalize(vN),V=normalize(vP-cameraPosition);if(dot(n,V)>0.)n=-n;vec3 a=vC;float u=abs(n.x)>abs(n.z)?vP.z:vP.x;
  if(vK<.5){float rw=vP.y/.115,f=fract(rw),A=fwidth(rw),k=1.-smoothstep(.35,1.1,A);vec2 id=vec2(floor(u/.3+.5*mod(floor(rw),2.)),floor(rw));float g=fract(u/.3+.5*mod(floor(rw),2.));a*=mix(1.,.66+.6*h21(id),k);a*=1.-.5*k*(1.-smoothstep(0.,.18,f));a*=1.-.4*k*step(g,.06);a*=.8+.4*vn(vec2(u*.5,vP.y*.8));n=normalize(n+vec3(0.,(f-.5)*.25*k,0.));}
  else if(vK<1.5){float q=vP.y/.17,f=fract(q),k=1.-smoothstep(.35,1.1,fwidth(q));a*=.92+.14*vn(vec2(u*.8,vP.y*.5));a*=1.-.62*k*smoothstep(.8,.95,f);n=normalize(n+vec3(0.,-.34*k*(1.-f),0.));}
  else a*=.92+.12*vn(vP.xz*3.+vP.y*3.);
  float sh=sunLit(vP,n);vec3 col=vK>2.5?vC*(.62+1.7*uLit):shadeO(a,n,vP,sh,.92);col=fogged(col,vP);float alpha=1.;${END}}`, { side: THREE.DoubleSide });
