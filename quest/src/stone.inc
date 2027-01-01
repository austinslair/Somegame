// what the castle and the subway under the park are made of: the pictures of tools/park/stone.py. Lay: the picture + 16 * the paint over it
constexpr int S_WALL = 0, S_CUT = 1, S_FLAG = 2, S_SLATE = 3, S_OAK = 4, S_IVY = 5, S_TILE = 6, S_FLOOR = 7, S_STUD = 8, S_STEEL = 9, S_BED = 10, S_CAST = 11, S_PLASTER = 12, S_SIGN = 13;
constexpr int DYE_GREEN = 16, DYE_CREAM = 32, DYE_IRON = 48, DYE_DARK = 64, DYE_LIT = 80, DYE_LAMP = 96, DYE_BARE = 112, DYE_RED = 128, DYE_BROWN = 144, DYE_SAGE = 160, DYE_GLOBE = 176;
// flat, with its picture in metres wherever it looks, upright on what stands. k: pictures a metre
void leaf4(Shape_& s, V3 a, V3 b, V3 c, V3 d, V3 out, int lay, float k, float ao = 1, float u0 = 0) {
  V3 n = norm(cross(b - a, c - a)); if (!(dot(n, n) > .5f)) n = norm(cross(c - a, d - a)); if (dot(n, out) < 0) n = -n; const V3 P[4] = {a, b, c, d}, N[4] = {n, n, n, n}; float uv[4][2]; const bool up = std::fabs(n.y) > .75f; const V3 r = up ? X1 : norm(cross(Y1, n)), v = up ? Z1 * -1.f : cross(n, r); for (int i = 0; i < 4; i++) uv[i][0] = dot(P[i], r) * k + u0, uv[i][1] = dot(P[i], v) * k; s.lay = lay; s.ao = ao; s.quad(P, N, uv);
}
void bar6(Shape_& s, V3 a, V3 b, int lay, float k, int skip = 0, float ao = 1, float u0 = 0) { for (int x = 0; x < 3; x++) for (int e = 0; e < 2; e++) { if (skip >> (x * 2 + e) & 1) continue; const int j = (x + 1) % 3, m = (x + 2) % 3; V3 P[4], n; n[x] = e ? 1 : -1; for (int q = 0; q < 4; q++) P[q][x] = e ? b[x] : a[x], P[q][j] = q == 1 || q == 2 ? b[j] : a[j], P[q][m] = q > 1 ? b[m] : a[m]; leaf4(s, P[0], P[1], P[2], P[3], n, lay, k, ao, u0); } }
// a dressed stone: its edges knocked off
void ashlar(Shape_& s, V3 a, V3 b, float c, int lay, float k, float u0, int skip = 0) {
  for (int x = 0; x < 3; x++) for (int e = 0; e < 2; e++) { if (skip >> (x * 2 + e) & 1) continue; const int j = (x + 1) % 3, m = (x + 2) % 3; V3 P[4], n; n[x] = e ? 1 : -1; for (int q = 0; q < 4; q++) P[q][x] = e ? b[x] : a[x], P[q][j] = q == 1 || q == 2 ? b[j] - c : a[j] + c, P[q][m] = q > 1 ? b[m] - c : a[m] + c; leaf4(s, P[0], P[1], P[2], P[3], n, lay, k, 1, u0);
    if (e) continue; for (int f = 0; f < 4; f++) { const float sj = f & 1 ? 1 : -1, sm = f & 2 ? 1 : -1; if (skip >> (j * 2 + (f & 1)) & 1 || skip >> (m * 2 + (f >> 1)) & 1) continue; V3 A, B; A[j] = f & 1 ? b[j] : a[j]; A[m] = f & 2 ? b[m] - c : a[m] + c; B[j] = f & 1 ? b[j] - c : a[j] + c; B[m] = f & 2 ? b[m] : a[m]; V3 A1 = A, B1 = B; A[x] = B[x] = a[x] + c; A1[x] = B1[x] = b[x] - c; V3 o; o[j] = sj; o[m] = sm; leaf4(s, A, A1, B1, B, o, lay, k, 1, u0); } }
  for (int e = 0; e < 8; e++) { if (skip >> (e & 1) & 1 || skip >> (2 + (e >> 1 & 1)) & 1 || skip >> (4 + (e >> 2)) & 1) continue; const V3 q{e & 1 ? b.x : a.x, e & 2 ? b.y : a.y, e & 4 ? b.z : a.z}, n{e & 1 ? 1.f : -1.f, e & 2 ? 1.f : -1.f, e & 4 ? 1.f : -1.f}; const V3 x = q - V3{0, n.y, n.z} * c, y = q - V3{n.x, 0, n.z} * c, z = q - V3{n.x, n.y, 0} * c; leaf4(s, x, y, z, z, n, lay, k, 1, u0); }
}
// turned round the upright through c, the picture in metres round it as well
struct Turn { float r, y; }; void drum(Shape_& s, V3 c, const vector<Turn>& P, int n, int lay, float k, float ao = 1, float from = 0, float to = 2 * PI) {
  float R = 0, v = 0; for (auto& p : P) R = std::max(R, p.r); const float wide = std::max(1.f, std::round(R * std::fabs(to - from) * k * 4) / 4); s.lay = lay; s.ao = ao; auto side = [&](size_t i) { return norm(V3{P[i + 1].y - P[i].y, P[i].r - P[i + 1].r, 0}); }; v = P[0].y * k;
  for (size_t i = 0; i + 1 < P.size(); i++) { const V3 q = side(i), a = i && dot(side(i - 1), q) > .72f ? norm(q + side(i - 1)) : q, b = i + 2 < P.size() && dot(side(i + 1), q) > .72f ? norm(q + side(i + 1)) : q; const float v1 = v + std::hypot(P[i + 1].r - P[i].r, P[i + 1].y - P[i].y) * k; for (int j = 0; j < n; j++) { V3 p[4], N[4]; float uv[4][2]; for (int e = 0; e < 4; e++) { const float t = (j + (e == 1 || e == 2)) / (float)n, w = mix(from, to, t); const V3 d{std::cos(w), 0, std::sin(w)}; const Turn& E = P[i + (e > 1)]; p[e] = c + d * E.r + Y1 * E.y; const V3 h = e > 1 ? b : a; N[e] = d * h.x + Y1 * h.y; uv[e][0] = t * wide; uv[e][1] = e > 1 ? v1 : v; } if (P[i].r < 1e-4f) { const V3 p3[3] = {p[0], p[2], p[3]}, n3[3] = {N[0], N[2], N[3]}; const float u3[3][2] = {{uv[0][0], uv[0][1]}, {uv[2][0], uv[2][1]}, {uv[3][0], uv[3][1]}}; s.quad(p3, n3, u3, 3); } else s.quad(p, N, uv, P[i + 1].r < 1e-4f ? 3 : 4); } v = v1; }
}
void rod(Shape_& s, const vector<V3>& P, float r, int n, int lay) { s.lay = lay; s.ao = 1; s.tube(P, r, n); }
// ---- light. The castle stands in that of the day; UNDER: the station has its tubes, and the day only where the stairs come up
const char* const STONEF = R"(uniform highp sampler2DShadow uDepth;uniform highp sampler3D uOpen;uniform mediump sampler2DArray uPark1,uPark2,uWall;in highp vec3 vS;in highp vec3 vP;in highp vec3 vA;in highp vec3 vG;in vec3 vN;in vec4 vT;in highp vec4 vU;flat in vec4 vI;)" LAMPS R"(
const mediump vec3 DYE[12]=vec3[12](vec3(1.),vec3(.030,.085,.052),vec3(.60,.55,.42),vec3(.022,.023,.025),vec3(.012,.014,.017),vec3(.012,.014,.017),vec3(1.),vec3(.52,.53,.54),vec3(.33,.035,.022),vec3(.17,.085,.036),vec3(.17,.30,.23),vec3(.05,.30,.13));
void main(){highp vec3 V=vP-cameraPosition;highp float D=length(V);mediump vec3 v=V/D,N=normalize(vN),T=normalize(vT.xyz),S=uSun,SC=uSunCol;highp float ly=floor(vU.z+.5),pt=floor(ly/16.);highp vec3 at=vec3(vU.xy,ly-pt*16.);int m=int(pt+.5),L=int(at.z+.5);
#ifdef UNDER
if(L==13&&vI.x>.5&&at.y>.8)at.y-=.2002;      // the other station has the other name
#endif
mediump vec4 t=texture(uPark1,at),b=texture(uPark2,at);
#ifdef IVY_
if(b.a<.5||vU.w<b.z*.62)discard;
#endif
mediump vec2 q=b.xy*2.-1.;mediump vec3 n=normalize(T*q.x+cross(N,T)*(q.y*sign(vT.w))+N*sqrt(max(1.-dot(q,q),.05)));if(m>0&&m<12){mediump vec3 d=DYE[m];t.rgb=L==9?mix(t.rgb,t.rgb*d,b.a):t.rgb*d*1.5;}
mediump vec3 c=t.rgb;mediump float ro=t.a,ao=b.z*vU.w,me=m==7?.8:0.,glass=0.;
#ifdef IVY_
ao=b.z;
#endif
#ifndef UNDER
if(L<3){highp vec2 w=vec2(dot(vP.xz,vec2(abs(N.z)+abs(N.y),abs(N.x))),vP.y);mediump float big=texture(uWall,vec3(w/7.3,7.)).b,mid=texture(uWall,vec3(w/2.9+.3,7.)).a,run=texture(uWall,vec3(w.x/1.1,w.y/11.,7.)).a,low=smoothstep(1.7,.2,vP.y-12.4);      // no two spots of a wall are alike: patches, water that ran down it, damp and moss at its foot
c*=(.66+.44*big+.26*mid)*mix(1.,.62,smoothstep(.50,.72,run)*(1.-abs(N.y))*.8);c=mix(c,c*vec3(.55,.62,.40)+vec3(.004,.010,.001),low*smoothstep(.30,.65,mid+low*.25)*(1.-abs(N.y))*.8);}
#endif
if(m==4||m==5){      // small panes in lead, none of them quite flat
highp vec2 g=vec2(vU.x+vU.y*.62,vU.x-vU.y*.62)*6.2,i=floor(g),f=abs(fract(g)-.5);highp float w=max(fwidth(g.x),fwidth(g.y));mediump float lead=L==10?0.:smoothstep(.435-w,.465,max(f.x,f.y))*smoothstep(1.2,.3,w);if(L==10)i=vec2(0.);      /* on the ship: plain panes */
mediump vec2 h=fract(sin(vec2(dot(i,vec2(12.99,78.23)),dot(i,vec2(39.35,11.13))))*437.5)-.5;n=normalize(N+T*(h.x*.07)+vec3(0.,h.y*.07,0.));c=mix(vec3(.010,.012,.014)+.010*abs(h.x),vec3(.035,.035,.036),lead);ro=mix(.06,.6,lead);glass=1.-lead;ao=vU.w;}
#ifdef UNDER
if(L==6||L==7||L==12){highp vec2 w=abs(N.y)>.5?vP.xz:vec2(dot(vP.xz,abs(N.zx)),vP.y);mediump float big=texture(uWall,vec3(w/9.1,7.)).b,mid=texture(uWall,vec3(w/2.3+.4,7.)).a,run=texture(uWall,vec3(w.x/1.3,w.y/9.,7.)).a;c*=.74+.30*big+.20*mid;if(L==6)c*=mix(vec3(1.),vec3(.70,.62,.48),smoothstep(.52,.75,run)*.45);if(L==7){mediump float wear=smoothstep(.45,.7,big*.6+mid*.4);c*=mix(.86,1.10,wear);ro=mix(ro,ro*.72,wear);}}      // no two metres of it are alike
if(m==7){mediump float br=texture(uWall,vec3(vU.x*.25,vU.y*9.,7.)).a;c=vec3(.33,.34,.35)*(.72+.44*br);ro=.24+.18*br;n=normalize(N+T*((br-.5)*.06));}      // brushed steel
#endif
if(m==6){frag=outc(vec4(fine(tone(vec3(3.1,2.95,2.55))),1.));return;}
mediump vec3 r=reflect(v,n);mediump float fr=1.-max(-dot(v,n),0.);fr*=fr;fr*=fr;mediump vec3 F=mix(vec3(.04),c,me);F+=(max(vec3(1.-ro),F)-F)*fr;
#ifdef UNDER
// two rows of tubes over each platform, brighter under each of them; bare bulbs far apart in the tunnel
highp float zc=vP.z>-419.?-263.:-575.,z_=vP.z-zc,x_=vP.x+263.;mediump float hall=step(3.5,abs(x_))*smoothstep(47.,40.,abs(z_)),in_=max(smoothstep(31.,27.,abs(z_)),hall),tub=.80+.20*cos((z_-2.375)*1.3228);
mediump vec3 E=vec3(.150,.146,.130)*(.95+.05*in_)*(.75+.25*n.y),G=vec3(0.);const mediump vec3 LC=vec3(1.,.94,.80);highp float ly_=-2.62;if(hall>0.&&abs(z_)>35.)ly_=max(-2.62,-6.2+(abs(z_)-34.)*.6257+2.5);
for(int k=0;k<2;k++){highp vec2 d=vec2((k==0?5.9:-5.9)-x_,ly_-vP.y);highp float l=length(d)+.05;mediump float a=max((dot(n.xy,d)/l+.10*(1.-abs(N.z))+.42*abs(N.z))/1.10,0.),far_=abs(d.x)>8.?.75:1.;E+=LC*(in_*tub*far_*1.05*a/(.35+.62*l));
if(r.y>.02&&ly_>vP.y+.02){highp float s=(ly_-vP.y)/r.y,X=vP.x+263.+r.x*s-(k==0?5.9:-5.9),Z=z_+r.z*s,w=.05+ro*ro*s*.9,zz=abs(fract((Z-2.375)/4.75+.5)-.5)*4.75;G+=LC*(smoothstep(w+.08,max(.08-w,0.),abs(X))*(.12/(.12+w))*smoothstep(.82+w,.74-min(w,.7),zz)*in_*2.6);}}
{highp float bz=(fract((vP.z+546.5)/18.2143)-.5)*18.2143,bx=sign(x_)*3.35-x_;highp vec3 d=vec3(bx,-3.2-vP.y,-bz);highp float l2=dot(d,d)+.12;E+=vec3(1.,.66,.34)*((1.-in_)*step(abs(vP.z+419.),128.)*7.5*max(dot(n,d)*inversesqrt(l2)+.12,0.)/l2);}
if(vP.y>-5.){      // the hole in the ground: the sky over it, and the sun if it finds the way
highp float s_=z_>0.?1.:-1.;highp vec2 o=vec2(x_*s_,z_*s_);mediump float open_=smoothstep(-5.,.6,vP.y)*smoothstep(38.,42.,o.y);E+=hemi(n)*(open_*open_*1.1);if(vP.y>.6)E+=hemi(n)*.35;mediump float nl=max(dot(n,S),0.);if(nl>.01){highp vec2 h=vP.xz+S.xz*(max(1.-vP.y,0.)/max(S.y,.1));h=vec2((h.x+263.)*s_,(h.y-zc)*s_);if(vP.y>.98||(h.x>5.85&&h.x<8.15&&h.y>39.8&&h.y<46.4))E+=SC*(nl*texture(uDepth,vS));}if(vP.y>.5)E+=lamps(vP,n);}
if(m==11){mediump float g=.5+.5*abs(dot(n,v));frag=outc(vec4(fine(tone(mix(vec3(.10,.34,.17)*(E+.2),vec3(.35,1.5,.62),uNight)*g)),1.));return;}
c=c*(1.-me)*E*ao+F*(G*(me>0.?1.:.8)+E*(me*.55+.25)*ao);mediump vec3 room=mix(vec3(.10,.098,.09),vec3(.40,.385,.34),smoothstep(-.35,.45,r.y))*(.35+.65*in_);if(me>0.)c+=F*room*ao*.9;frag=outc(vec4(fine(tone(through(c,v,D,vP.y,vA))),1.));}
#else
mediump vec2 ob=texture(uOpen,vG).rg;mediump float o=ob.x,sh=0.,nl=max(dot(n,S),0.)*step(0.,dot(N,S)+.05);
#ifdef IVY_
nl=max(dot(n,S)*.75+.25,0.);
#endif
if(nl>.004){const highp float a=1./4096.;sh=.5*(texture(uDepth,vS+vec3(a,a*.333,0.))+texture(uDepth,vS+vec3(-a,-a*.333,0.)));}
c*=1.-.35*uRain*o;if(glass>0.){mediump vec3 R=mix(uBounce*.6,sky(vec3(r.x,abs(r.y),r.z)),smoothstep(-.10,.25,r.y));mediump float h=fract(sin(floor(vP.x*.9)+floor(vP.y*.6)*7.+floor(vP.z*.9)*3.)*43.7);c=c*(hemi(n)*ao)+R*((.05+.75*fr)*ao*o);if(m==5)c+=vec3(1.,.50,.17)*(uNight*glass*(.34+.30*h)*smoothstep(-.6,.9,-dot(v,N)));}
else c=c*(hemi(n)*((.24+1.30*o)*ao)+SC*vec3(1.,.93,.84)*(ob.y*(.16-.06*N.y)*ao)+SC*(nl*sh*(.55+.45*b.z))+lamps(vP,n)*ao)+F*(sky(vec3(r.x,abs(r.y),r.z))*(ao*o*(1.-ro)*.5));
#ifdef IVY_
c+=t.rgb*vec3(.9,1.05,.3)*SC*(sh*.16*b.z);
#endif
if(m==2&&L==9)c=mix(c*.5,vec3(2.3,1.35,.55),uNight);
frag=outc(vec4(fine(tone(through(c,v,D,vP.y,vA))),1.));}
#endif
)";
