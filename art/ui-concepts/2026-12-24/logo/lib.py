# Four logo directions, drawn by code (2026-12-24). Not in the game. No image service and no credits.
# Name lettering: Cinzel (1), Almendra (2), Caudex (3), Uncial Antiqua (4), all SIL Open Font License 1.1 (licenses/), from the @fontsource npm
# packages, converted from .woff to .ttf into the folder F. Run: python3 d1.py ... d4.py, then icons.py. mock.js draws number 1 on the real pages.
import numpy as np, math, random
from PIL import Image, ImageDraw, ImageFont
import os; F=os.environ.get('LOGO_FONTS','/tmp/w/f/')
def hx(c): c=c.lstrip('#'); return tuple(int(c[i:i+2],16) for i in (0,2,4))
STONE=['#17141a','#33271f','#544334','#75624c','#988366','#b9a47e','#dcc99a','#f6e9c0']
WARM=['#2a120c','#4a2415','#7a3d1e','#a8602c','#d98a3e','#f2a03a','#ffd36a','#fff0bc']
GOLD=['#4a2e18','#6f5030','#7a4f26','#8f7445','#a8743a','#c9a763','#dcc07e','#ecd9a4','#fff1cc']
FIRE=['#8e1f1f','#c8461e','#f07a22','#ffb43a','#ffe27a','#fff6d0']
INK='#0b0a0c'
BAY=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16
class Art:
    def __init__(s,w,h): s.w,s.h=w,h; s.a=np.zeros((h,w,4),np.uint8)
    def put(s,m,c):
        s.a[m]=(*hx(c),255)
    def px(s,x,y,c,w=1,h=1): s.a[max(0,y):max(0,y+h),max(0,x):max(0,x+w)]=(*hx(c),255)
    def ramp(s,m,v,R):
        i=np.clip(np.round(v),0,len(R)-1).astype(int); L=np.array([(*hx(c),255) for c in R],np.uint8); s.a[m]=L[i][m]
    def outline(s,c=INK,diag=False,below=0):
        m=s.a[...,3]>0; g=grow(m,diag)
        for k in range(below): g|=np.roll(g,1,0)
        s.put(g&~m,c)
    def over(s,o,x,y):
        for (sy,sx) in [(y,x)]:
            h=min(o.h,s.h-sy);w=min(o.w,s.w-sx); y0=max(0,-sy);x0=max(0,-sx)
            src=o.a[y0:h,x0:w]; d=s.a[sy+y0:sy+h,sx+x0:sx+w]; m=src[...,3]>0; d[m]=src[m]
    def img(s,k=1): return Image.fromarray(s.a).resize((s.w*k,s.h*k),0)
def grow(m,diag=False):
    p=np.pad(m,1); g=p.copy()
    for dy,dx in [(1,0),(-1,0),(0,1),(0,-1)]+([(1,1),(1,-1),(-1,1),(-1,-1)] if diag else []): g|=np.roll(p,(dy,dx),(0,1))
    return g[1:-1,1:-1]
def poly(w,h,pts,S=8):
    im=Image.new('L',(w*S,h*S)); ImageDraw.Draw(im).polygon([(x*S,y*S) for x,y in pts],fill=255)
    return np.asarray(im.resize((w,h),Image.BOX))>127
def bez(start,segs,n=14):
    P=[start]
    for c,e in segs:
        s=P[-1]
        for i in range(1,n+1):
            t=i/n; P.append(((1-t)**2*s[0]+2*t*(1-t)*c[0]+t*t*e[0],(1-t)**2*s[1]+2*t*(1-t)*c[1]+t*t*e[1]))
    return P
OUT=((-.50,0),[((-1.12,.16),(-.84,.64)),((-.70,.42),(-.50,.36)),((-.62,.72),(.06,1.0)),((-.02,.76),(.30,.44)),((.46,.54),(.50,.78)),((1.14,.26),(.52,0))])
MID=((-.40,0),[((-.86,.14),(-.60,.44)),((-.50,.28),(-.34,.24)),((-.40,.54),(.02,.78)),((.02,.50),(.26,.28)),((.40,.36),(.42,.52)),((.84,.16),(.40,0))])
COR=((-.26,0),[((-.56,.12),(-.28,.30)),((-.22,.34),(-.06,.54)),((.06,.32),(.24,.24)),((.56,.08),(.26,0))])
HOT=((-.14,0),[((-.30,.08),(-.10,.30)),((.02,.20),(.14,.14)),((.28,.04),(.14,0))])
def flame(A,cx,by,w,h,layers=(OUT,MID,COR,HOT),cols=(1,2,3,5),flip=False,rim=True):
    for k,(L,c) in enumerate(zip(layers,cols)):
        P=[(cx+(-x if flip else x)*w/2,by-y*h) for x,y in bez(*L)]
        m=poly(A.w,A.h,P)
        if k==0 and rim: A.put(m,FIRE[0]); inner=m&np.roll(m,1,1)&np.roll(m,-1,1); A.put(inner,FIRE[c])
        else: A.put(m,FIRE[c])
def text(t,font,size,want=.26,track=None,thr=118):
    """letter masks spaced by eye (the average gap between two letters), like the game's own name on the sign-in"""
    f=ImageFont.truetype(F+font+'-normal.ttf',size); CH=int(size*1.5);CW=int(size*1.8); G=[]
    for ch in t:
        im=Image.new('L',(CW,CH)); ImageDraw.Draw(im).text((12,CH-int(size*.35)),ch,font=f,fill=255,anchor='ls'); G.append(np.asarray(im)>thr)
    L=[[ (np.argmax(r) if r.any() else None, CW-1-np.argmax(r[::-1]) if r.any() else None) for r in g] for g in G]
    X=[0]
    for i in range(1,len(G)):
        best=0;err=1e9
        for o in range(4,CW):
            s=0;n=0;mn=99
            for (al,ar),(bl,br) in zip(L[i-1],L[i]):
                if ar is None and bl is None: continue
                n+=1; g=(size if bl is None else bl)+o-(0 if ar is None else ar); s+=min(g,size*.4); mn=min(mn,g)
            if mn<3: continue
            e=abs(s/n-size*want)
            if e<err: err=e;best=o
        X.append(X[-1]+best)
    W=X[-1]+CW; M=np.zeros((CH,W),bool)
    for g,x in zip(G,X): M[:,x:x+CW]|=g
    ys=np.where(M.any(1))[0];xs=np.where(M.any(0))[0]; M=M[ys[0]:ys[-1]+1,xs[0]:xs[-1]+1]
    return np.pad(M,4)
def blocks(A,m,lab,base,warm=None,seed=3,ramp=STONE,wr=WARM,joint=1.2):
    """cut stone: every block has its own tone, a lit top-left edge and a dark joint; warm = firelight 0..1"""
    r=np.random.default_rng(seed); ids=np.unique(lab[m]); tone={i:r.uniform(-.55,.55) for i in ids}
    v=np.full(m.shape,float(base))
    for i in ids: v[lab==i]+=tone[i]
    L=np.where(m,lab,-1); up=np.roll(L,1,0)!=L; lf=np.roll(L,1,1)!=L; dn=np.roll(L,-1,0)!=L; rt=np.roll(L,-1,1)!=L
    n=r.random(m.shape); n=(n<.022); v-=(n|np.roll(n,1,1))*.75
    v[up]+=1.15; v[lf&~up]+=.7; v[dn]=np.minimum(v[dn],base-joint-1.0); v[rt&~dn]=np.minimum(v[rt&~dn],base-joint-.4)
    A.ramp(m,v,ramp)
    if warm is not None:
        w=m&(warm+ (BAY[np.ix_(np.arange(A.h)%4,np.arange(A.w)%4)]-.5)*.12>.5); mid=m&~w&(warm>.3); A.ramp(mid,v-.3,['#17100f','#33211c','#4f3428','#6e4c38','#92694a','#b58a62','#d9b483','#f0d6a4']); A.ramp(w,v+(warm-.5)*2.4-.8,wr)
def gold(A,m,ramp=GOLD,heat=None,hi='#fff1cc',lo='#4a2e18'):
    ys=np.where(m.any(1))[0];t=ys[0];b=ys[-1]; Y,X=np.mgrid[:A.h,:A.w]; u=(Y-t)/(b-t+1)
    v=(len(ramp)-1.6)*(1-u)+.6+(BAY[Y%4,X%4]-.5)*.9
    A.ramp(m,v,ramp)
    if heat is not None:
        k=np.floor(heat*4+BAY[Y%4,X%4]*.9-.8); hm=m&(k>=0); A.ramp(hm,np.clip(k,0,3),['#8a4a22','#c0682a','#e8963e','#ffc870'])
    up=m&~np.roll(m,1,0); lf=m&~np.roll(m,1,1); dn=m&~np.roll(m,-1,0); rt=m&~np.roll(m,-1,1)
    A.put(rt,'#6b5030'); A.put(dn&(u<.7),'#5e4a2c'); A.put(dn&(u>=.7),'#d98a3e' if heat is not None else lo); A.put(up|(lf&(u<.7)),hi)
