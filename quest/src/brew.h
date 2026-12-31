// The web fluid in the beaker, the stream out of a bottle and the steam, as shaders. What is seen of the liquid is worked out along your line of sight through it, so it is as clear or as milky as it is
#pragma once
// uMode 0: the liquid. uA: how high it stands, how far its middle is drawn down by turning, how it leans (x, z). uB: how far it has turned, how well it is mixed, how far it is web, bubbles. uC: the share of the blue one, how torn the border between the two is, ripples, time. uD: where the ripples come from (x, z), foam, how far the middle has turned ahead of the edge
// 1: the stream. uA: how it leaves the bottle, how long it falls. uB.x: how thick it is. uC: its colour. 2: steam. uA.x: where it rises from. uB.x: how much
static const char* BREWV = R"(in vec3 position;in vec4 normal;in vec2 uv;in vec2 paint;in vec4 slot;in vec3 fpos;uniform mat4 modelMatrix;uniform vec3 uSun;uniform vec4 uA,uB,uC,uD;uniform float uMode;
#OUT
void main(){vec3 q=position;
if(uMode<.5){float r2=dot(q.xz,q.xz),l=length(q.xz-uD.xy),h=max(uA.x+uA.y*(r2-.000808)+dot(uA.zw,q.xz)+uC.z*sin(l*420.-uC.w*27.)*exp(-l*38.),.0015);q.y*=h;vec3 n=fpos.y>.7?normalize(vec3(-2.*uA.y*q.x-uA.z,1.,-2.*uA.y*q.z-uA.w)):fpos;done((modelMatrix*vec4(q,1.)).xyz,mat3(modelMatrix)*n);vF=vec4(q,h);vK=fpos.y;return;}
if(uMode<1.5){float t=q.y*uA.w;vec3 T=normalize(uA.xyz-vec3(0.,9.8*t+.02,0.)),X=normalize(cross(T,vec3(.31,.1,.94))),Y=cross(T,X);float r=uB.x*inversesqrt(sqrt(1.+t*60.))*(1.+.10*sin(q.y*19.-uC.w*37.)+.07*sin(q.y*43.-uC.w*61.));vec3 n=X*q.x+Y*q.z;done(modelMatrix[3].xyz+uA.xyz*t-vec3(0.,4.9*t*t,0.)+n*r,n);vF=vec4(q,t);vK=0.;return;}
float i=q.z,a=fract(uC.w*.24+i*.1111+sin(i*7.)*.04),s=(.010+.040*a);vec3 c=(modelMatrix*vec4(sin(i*2.4+a*2.6)*.018*(.6+a),uA.x+.004+a*.21,cos(i*3.7+a*2.1)*.018*(.6+a),1.)).xyz,X=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),Y=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);done(c+(X*q.x+Y*q.y)*s,vec3(0.,1.,0.));vF=vec4(q.xy,a,i);vK=0.;})";
static const char* BREWF = R"(uniform mat4 modelMatrix;uniform vec4 uA,uB,uC,uD;uniform float uMode;
const vec3 BLUE=vec3(.012,.11,.60),AMBER=vec3(.86,.33,.012),MID=vec3(.27,.075,.40),WEB=vec3(.90,.92,.95);
float hash(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*37.);}
// what is at a spot of it: the two as they were poured, then torn into each other, then one, and out of that the web, first in threads
vec3 ink(vec3 p,float h,out float thick){float r=length(p.xz),a=uB.x+uD.w*(1.-r*24.),c=cos(a),s=sin(a);vec2 q=vec2(c*p.x+s*p.z,c*p.z-s*p.x);float n=sin(q.x*170.+1.4*sin(p.y*95.+q.y*120.))*sin(q.y*150.+p.y*80.+sin(q.x*90.)),m=n*.7+.3*sin(q.x*390.+p.y*260.)*sin(q.y*350.);
float k=smoothstep(-.07-uC.y*.2,.07+uC.y*.2,p.y/h-uC.x+m*uC.y);k=mix(k,1.-uC.x,uB.y);float g=clamp(uB.z+m*.9*uB.z*(1.-uB.z),0.,1.),w=smoothstep(.38,.92,g);thick=mix(26.,300.,w);vec3 o=mix(mix(BLUE,AMBER,k),MID,smoothstep(.04,.42,g));return mix(o,WEB*(1.+.10*m),w);}
float bubble(vec2 u,float z,float how){vec2 c=floor(u/z),f=u/z-c-.5;float h=hash(c+z*9e3);f-=(vec2(hash(c+7.1),hash(c+3.7))-.5)*.4;float r=.13+.20*h,d=length(f),e=smoothstep(.45,.16,max(length(dFdx(u)),length(dFdy(u)))/z);return mix(how*.12,step(1.-how,hash(c+1.9))*(smoothstep(r,r-.09,d)*.25+smoothstep(.10,.02,abs(d-r))*.6+smoothstep(.10,.03,length(f-vec2(-.3,.35)*r))),e);}
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP),S=uSun;if(dot(n,v)<0.)n=-n;
if(uMode>1.5){float d=1.-dot(vF.xy,vF.xy);if(d<=0.)discard;float w=.75+.25*sin(vF.x*3.+vF.w*2.+vF.z*5.)*sin(vF.y*3.4-vF.w);frag=outc(vec4(tone(soft(vec3(0.,1.,0.))*.95+uSunCol*vS*.5),uB.x*d*d*w*sin(3.14*min(1.,vF.z*1.04))*(1.-vF.z*.5)*1.25));return;}
vec3 r=reflect(-v,n),H=normalize(v+S);float fr=.02+.98*pow(1.-max(dot(n,v),0.),5.),sp=pow(max(dot(n,H),0.),180.)*vS;vec3 L=soft(vec3(0.,1.,0.))+uSunCol*vS*.62,shine=around(r,.05);
if(uMode>.5){frag=outc(vec4(tone(uC.rgb*L*(.75+.35*n.y)+shine*fr+uSunCol*sp*3.),.86));return;}
float h=max(vF.w,.001);vec3 o=vF.xyz,d=transpose(mat3(modelMatrix))*refract(-v,n,.78);bool top=vK>.7;
// how far it is from here to where the look comes out again
float A=dot(d.xz,d.xz)+1e-6,B=dot(o.xz,d.xz),C=dot(o.xz,o.xz)-.001616,t=(-B+sqrt(max(B*B-A*C,0.)))/A;if(d.y<0.)t=min(t,o.y/-d.y);else if(!top)t=min(t,max(h-o.y,0.)/max(d.y,1e-4));t=max(t,.0004);
vec3 c=vec3(0.);float T=1.,s=t/6.;for(int i=0;i<6;i++){vec3 p=o+d*(s*(float(i)+.5));float z;vec3 q=ink(p,h,z);float a=1.-exp(-z*s);c+=T*a*q*(.72+.40*p.y/h);T*=1.-a;}c*=L;float a=1.-T;
if(top){float l=length(o.xz),e=smoothstep(.0345-.012*uD.z,.0402,l),f=clamp(bubble(o.xz,.0085,min(1.,uB.w*.9*e+uD.z*.85))+bubble(o.xz+.3,.0052,min(1.,uB.w*.5+uD.z*.7)),0.,1.);f*=min(1.,uB.w+uD.z*1.5);c=mix(c,L*mix(vec3(.8),WEB,uB.z),f*.62);a=max(a,f*.7);}
else{float g=atan(o.z,o.x)*.0402,w=uC.w*.055,f=bubble(vec2(g,o.y-w),.0045,uB.w*.55)+bubble(vec2(g+.01,o.y-w*1.6),.0068,uB.w*.35);c+=L*f*.22*uB.w;a=max(a,min(1.,f*.4*uB.w));float m=smoothstep(.0016,.0003,h-o.y);c+=L*m*.12;}
c+=shine*(fr+.05*uB.z)+uSunCol*sp*2.;a=max(a,clamp(fr+sp,0.,1.));frag=outc(vec4(tone(c/max(a,.02)),a));})";
