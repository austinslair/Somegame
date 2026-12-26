# the sounds of a train, from noise and ringing steel. python3 train.py DIR
import numpy as np, sys, wave
from scipy.signal import butter, sosfilt, lfilter
R=24000; D=sys.argv[1]; g=np.random.default_rng(7)
def band(x,a,b,r=R): return sosfilt(butter(2,[a,b],'band',fs=r,output='sos'),x)
def low(x,a,r=R): return sosfilt(butter(2,a,'low',fs=r,output='sos'),x)
def ring(x,f,d,r=R): a=np.exp(-1/(d*r)); w=2*np.pi*f/r; return lfilter([1-a],[1,-2*a*np.cos(w),a*a],x)
def save(n,x,r=R,peak=.8):
    x=x/np.abs(x).max()*peak; w=wave.open(f'{D}/{n}.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(r); w.writeframes((x*32767).astype('<i2').tobytes()); w.close()
def loop(x,n,f):      # joins its end to its beginning
    k=np.sqrt(np.linspace(0,1,f)); y=x[f:f+n].copy(); y[-f:]=y[-f:]*k[::-1]+x[:f]*k; return y
n=int(R*3.2); f=int(R*.4); m=n+f+R
no=g.standard_normal(m); slow=1+.35*low(g.standard_normal(m),3)/low(g.standard_normal(m),3).std()*.5
x=band(no,38,130)*3.2*slow+band(g.standard_normal(m),150,700)*1.0*slow+band(g.standard_normal(m),900,3200)*.22
for q,d,a in((212,.05,.6),(347,.05,.5),(538,.03,.4),(866,.02,.3)): y=ring(no,q,d); x+=y/y.std()*x.std()*.22*a
save('loop-rails',loop(x[R//2:],n,f),peak=.7)
t=np.arange(m)/R; w=2*np.pi*np.cumsum(168*(1+.004*low(g.standard_normal(m),5)/.02*.3))/R; x=sum(a*np.sin(w*k+k) for k,a in((1,1),(2,.55),(3,.30),(5,.16),(9,.07)))*(1+.15*slow)+band(g.standard_normal(m),300,1800)*.6; save('loop-motor',loop(low(x,3500)[R//2:],n,f),peak=.6)
x=np.zeros(m); s=g.standard_normal(m)
for q,a in((1480,1),(1523,.6),(2210,.5),(2960,.35),(3705,.2)): y=ring(s*(1+.8*low(g.standard_normal(m),14)/.03*.2),q,.05); x+=a*y/y.std()
x+=band(g.standard_normal(m),1800,5200)*2.2; save('loop-squeal',loop(x[R//2:],n,f),peak=.6)
r=48000
def hit(L,parts,dull,seed):
    g=np.random.default_rng(seed); k=int(r*L); e=np.zeros(k); q=int(r*.004); e[:q]=g.standard_normal(q)*np.hanning(q); y=np.zeros(k)
    for f,d,a in parts: z=ring(e,f*(1+.02*g.standard_normal()),d,r); y+=a*z/np.abs(z).max()
    y+=low(e,dull,r)/np.abs(low(e,dull,r)).max()*.8; return y
for i in range(3):
    L=int(r*.42); y=hit(.42,((78,.05,1.2),(131,.04,.9),(296,.03,.5),(655,.02,.35),(1420,.012,.2)),900,i+1); z=np.zeros(L); o=int(r*.055); z[o:]=hit(.42,((84,.045,.9),(148,.035,.7),(330,.025,.4),(910,.014,.2)),900,i+11)[:L-o]*.7; save(f'joint-{i+1}',(y[:L]+z)*np.minimum(1,(L-np.arange(L))/2000),r)
for i in range(2):      # air let go, the leaves roll along, both meet with rubber between them
    L=int(r*1.5); t=np.arange(L)/r; h=band(g.standard_normal(L),1500,9000,r)*np.exp(-t/.16)*np.minimum(1,t/.008)*1.2; ro=band(g.standard_normal(L),110,900,r)*np.interp(t,[0,.12,.3,1.0,1.12,1.5],[0,.1,.55,.5,0,0])*1.1; y=h+ro; o=int(r*1.06); b=hit(.4,((92,.05,1.),(180,.035,.6),(420,.02,.3)),600,i+31); k=min(len(b),L-o); y[o:o+k]+=b[:k]*1.6; y+=band(g.standard_normal(L),2000,7000,r)*np.where(t>1.12,np.exp(-(t-1.12)/.07),0)*.35; save(f'doors-{i+1}',y*np.minimum(1,(L-np.arange(L))/3000),r)
