"""Makes the paper textures and torn-edge masks in public/art. Run once: python3 scripts/textures.py"""
import numpy as np
from PIL import Image
from numpy.fft import fft2, ifft2, fftfreq
rs=np.random.RandomState(7); OUT='public/art/'
def noise(h,w,beta,sx=1,sy=1,seed=0):
    r=np.random.RandomState(seed); fy=fftfreq(h)[:,None]*h*sy; fx=fftfreq(w)[None,:]*w*sx
    f=np.sqrt(fx*fx+fy*fy); f[0,0]=1; a=f**(-beta/2); a[0,0]=0
    n=np.real(ifft2(fft2(r.randn(h,w))*a)); return (n-n.mean())/n.std()
def save(a,n,q=70,**k): Image.fromarray(np.clip(a,0,255).astype('uint8')).save(OUT+n,quality=q,method=6,**k)
# rippled cotton paper (seamless)
n=noise(640,640,2.3,.45,1.25,1)+.55*noise(640,640,1.5,.5,1.5,2); g=np.roll(n,1,0)-np.roll(n,-1,0)+.4*(np.roll(n,1,1)-np.roll(n,-1,1)); g/=g.std()
base=np.array([245,240,235]); save(base+(g*7.5+noise(640,640,.3,seed=3)*1.5)[...,None],'fiber.webp',80)
# worn black paper, from the crumpled paper scan
import subprocess, io
from scipy.ndimage import gaussian_filter as G
pn=subprocess.run(['ffmpeg','-v','error','-i',OUT+'paper.avif','-f','image2pipe','-c:v','png','-'],capture_output=True).stdout
p=np.asarray(Image.open(io.BytesIO(pn)).convert('L').resize((1200,1200))).astype(float)
def tile(a,m=150): # blend the edges into each other so the texture repeats without a seam
    for ax in (0,1):
        n=a.shape[ax]; a=np.moveaxis(a,ax,0); w=.5-.5*np.cos(np.pi*(np.arange(m)+.5)/m); w=w.reshape((-1,)+(1,)*(a.ndim-1)); a=np.concatenate([a[n-m:]*(1-w)+a[:m]*w,a[m:n-m]]); a=np.moveaxis(a,0,ax)
    return a
c=G(p,.7)-G(p,120); c=tile(c); c/=c.std(); save(np.clip(249+c*4,205,255)[...,None]*np.array([1.0,.984,.955]),'crumple.webp',66)
d=G(p,1)-G(p,38); d/=d.std(); e=np.abs(np.roll(G(p,1.6),-2,0)-np.roll(G(p,1.6),2,0))+np.abs(np.roll(G(p,1.6),-2,1)-np.roll(G(p,1.6),2,1)); e/=e.std()
h=w=1200; worn=np.clip(noise(h,w,2.6,seed=9)*.5+.55,0,1.3); gr=noise(h,w,.35,seed=8)
v=13+np.clip(d,-1.5,3)*5+np.clip(e-.9,0,4)*8*worn+gr*(1.6+2.2*worn)
sc=np.clip(noise(h,w,1.9,.25,2.2,14)-2.3,0,2)*42; v+=sc
v=tile(v); save(v[...,None]*np.array([1.03,1,.94]),'slate.webp',56)
# torn edges: alpha masks. `t` is how far the paper reaches at each point along the edge.
def edge(L,D,seed,amp=1.0,soft=1.0):
    r=np.random.RandomState(seed); x=np.zeros(L)
    for p,a in ((3,1.0),(7,.7),(17,.5),(41,.34),(97,.22),(230,.13),(520,.07)):
        k=np.interp(np.arange(L),np.linspace(0,L,p+1),r.randn(p+1)); x+=a*k*(soft if p>10 else 1)
    x=(x-x.min())/(x.max()-x.min()); return 2+(D-6)*(1-(1-x*amp))
def strip(L,D,seed,soft=1.0):
    t=edge(L,D,seed,1.0,soft); y=np.arange(D)[:,None]; a=np.clip(y-t[None,:]+.5,0,1)*255
    im=np.zeros((D,L,4),'uint8'); im[...,3]=a; return im
for i,s in enumerate((21,34)): 
    im=strip(2000,64,s); Image.fromarray(im).save(OUT+f'edge-t{i+1}.webp',lossless=True); Image.fromarray(im[::-1,::-1]).save(OUT+f'edge-b{i+1}.webp',lossless=True)
im=strip(1800,34,55).transpose(1,0,2); Image.fromarray(im).save(OUT+'edge-l.webp',lossless=True); Image.fromarray(im[::-1,::-1]).save(OUT+'edge-r.webp',lossless=True)
# bigger tear for the black bands
im=strip(2400,110,77,.55); Image.fromarray(im).save(OUT+'rip-t.webp',lossless=True); im=strip(2400,110,91,.55); Image.fromarray(im[::-1]).save(OUT+'rip-b.webp',lossless=True)
