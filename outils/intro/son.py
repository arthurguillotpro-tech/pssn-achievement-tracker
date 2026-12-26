# Bande-son du film : chaque palier de l'anneau ajoute une voix, l'accord s'ouvre quand la coche frappe.
import numpy as np, wave
from scipy.signal import butter, sosfilt, fftconvolve
F=48000; D=5.0; n=int(F*(D+.6)); t=np.arange(n)/F; g=np.random.default_rng(4); sec=np.zeros((2,n)); esp=np.zeros((2,n))
IMP=2.25
def filtre(x,type,f,o=2): return sosfilt(butter(o,f,type,fs=F,output="sos"),x)
def env(t0,a,d): u=t-t0; return np.where(u<0,0,np.where(u<a,.5-.5*np.cos(np.pi*np.clip(u/a,0,1)),np.exp(-(u-a)/d)))
def pan(x,p): return np.stack([x*np.cos((p+1)*np.pi/4),x*np.sin((p+1)*np.pi/4)])
def voix(f,t0,a,d,amp,p,clair): # nappe chaude : harmoniques douces, trois voix à peine désaccordées
    s=0
    for k,dt in enumerate((-.0022,.0004,.0026)):
        for h in range(1,7): s=s+np.sin(2*np.pi*f*h*(1+dt)*t+k*1.7+h)*np.exp(-(h-1)/clair)/h**.6
    return pan(s*env(t0,a,d)*amp/3,p)
def touche(f,t0,amp,p): # note feutrée, sans brillant de cloche
    u=np.clip(t-t0,0,None); s=(np.sin(2*np.pi*f*u)*np.exp(-u/.42)+.28*np.sin(2*np.pi*2*f*u)*np.exp(-u/.16)+.07*np.sin(2*np.pi*3*f*u)*np.exp(-u/.07))*(t>=t0)*np.clip(u/.006,0,1); return pan(s*amp,p)
def choc(t0,f0,f1,d,amp): u=np.clip(t-t0,0,None); return pan(np.sin(2*np.pi*(f1*u+(f0-f1)*.045*(1-np.exp(-u/.045))))*np.exp(-u/d)*(t>=t0)*np.clip(u/.002,0,1)*amp,0)
def souffle(t0,t1,f0,f1,amp,p0,p1): # l'air déplacé par une pièce
    b=g.standard_normal(n); r=np.zeros(n); pas=960
    for i in range(int(max(0,t0)*F),min(n,int((t1+.25)*F)),pas):
        k=np.clip((i/F-t0)/(t1-t0),0,1); f=f0*(f1/f0)**k; a=max(0,i-4*pas); r[i:i+pas]=filtre(b[a:i+pas],"bandpass",[f*.6,min(f*1.5,20000)],1)[i-a:i-a+pas]
    e=np.where(t<t1,np.clip((t-t0)/(t1-t0),0,1)**2.4,np.exp(-(t-t1)/.05)); r=filtre(r,"lowpass",9000,1)*e*amp; k=np.clip((t-t0)/(t1-t0),0,1); p=p0+(p1-p0)*k; return np.stack([r*np.cos((p+1)*np.pi/4),r*np.sin((p+1)*np.pi/4)])
re,la,mi_,fd,la4,re5=73.42,110,164.81,185,220,293.66
# la montée
m=np.clip(t/IMP,0,1)**1.7*(t<IMP)*np.exp(-np.clip(t-IMP+.05,0,None)/.02); mont=(np.sin(2*np.pi*re*t)+.5*np.sin(2*np.pi*re*2*t+.4))*m*.09; sec+=pan(mont,0); sec+=pan(filtre(g.standard_normal(n),"bandpass",[180,900],1)*m*.05,0)
for f,t0,p,q in ((146.83,.23,-.35,293.66),(la4,.67,.35,440),(277.18,1.12,-.2,554.37),(329.63,1.6,.25,659.26)):
    x=voix(f,t0,.35,1.6,.045,p,1.3)*np.where(t<IMP,1,np.exp(-(t-IMP)/.12)); sec+=x*.6; esp+=x*.7; y=touche(q,t0,.055,p); sec+=y*.55; esp+=y
# les pièces qui se posent
for t0,a in ((1.28,.16),(1.62,.09)): x=choc(t0,150,82,.07,a); sec+=x; esp+=x*.35
sec+=souffle(.75,1.25,500,1700,.10,-.7,-.1)
# la coche frappe
x=souffle(1.55,IMP,350,3600,.26,.8,0); sec+=x; esp+=x*.25
x=choc(IMP,190,46,.34,.62)+choc(IMP,420,120,.05,.2); sec+=x; esp+=x*.3
x=pan(filtre(g.standard_normal(n),"lowpass",2600)*np.exp(-np.clip(t-IMP,0,None)/.035)*(t>=IMP)*.16,0); sec+=x; esp+=x*.6
for f,a,p,c in ((re,.13,0,1.6),(la,.10,-.3,1.6),(146.83,.10,.3,1.8),(fd,.085,-.55,1.9),(la4,.075,.55,1.9),(277.18,.055,-.7,1.6),(329.63,.05,.7,1.6),(440,.03,0,1.4)):
    x=voix(f,IMP,.05,1.25,a,p,c); sec+=x*.75; esp+=x*.6
# le nom qui sort de derrière la médaille, puis une dernière note posée
sec+=souffle(3.0,3.4,700,2400,.055,-.3,.5)
x=touche(587.33,3.25,.07,.25)+touche(880,3.42,.045,-.2); sec+=x*.6; esp+=x
# la pièce : réverbération courte et sombre
L=int(2.2*F); ri=np.stack([filtre(filtre(np.random.default_rng(k).standard_normal(L),"lowpass",4200,1),"highpass",160,1)*np.exp(-np.arange(L)/F/.55)*np.clip(np.arange(L)/F/.012,0,1) for k in (1,2)]); ri/=np.sqrt((ri**2).sum(1,keepdims=True))
mix=sec+np.stack([fftconvolve(esp[c],ri[c])[:n] for c in (0,1)])*.75
mix=np.stack([filtre(x,"highpass",28) for x in mix]); mix=mix[:,:int(D*F)]; tt=t[:int(D*F)]
mix*=np.clip((D-tt)/.7,0,1)**1.5; mix=np.tanh(mix/np.abs(mix).max()*1.25); mix*=.72/np.abs(mix).max()
wave_=wave.open("son.wav","wb"); wave_.setnchannels(2); wave_.setsampwidth(2); wave_.setframerate(F); wave_.writeframes((mix.T*32767).astype("<i2").tobytes()); wave_.close()
for a in np.arange(0,5,.25): x=mix[:,int(a*F):int((a+.25)*F)]; print(f"{a:4.2f}  {20*np.log10(np.sqrt((x**2).mean())+1e-9):6.1f} dB")
