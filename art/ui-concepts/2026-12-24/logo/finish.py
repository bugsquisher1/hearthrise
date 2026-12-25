"""PixelLab takes -> finished logos. Whole pixels only: hard edges, one small palette, no strays, the fire of one take in the hearth of another, sparks drawn by hand.
python3 finish.py  writes out/px-<name>.png (180), -64.png, -32.png, -16.png"""
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from icons import icon,i16,P,big32
R=lambda n:np.asarray(Image.open(f'pixellab/raw/{n}.png').convert('RGBA')).copy()
rgb=lambda h:np.array([int(h[i:i+2],16) for i in(1,3,5)])
SPARKS=[(82,74,4,'#ffb43a'),(93,52,4,'#ffcf5a'),(100,64,2,'#f07a22'),(88,34,2,'#f07a22'),(103,38,2,'#c8461e'),(96,24,2,'#c8461e')]
def solid(a):
    m=a[...,3]>127; l,n=nd.label(m,np.ones((3,3))); s=nd.sum(m,l,range(1,n+1)); return l==1+int(np.argmax(s))
def finish(body,fire=None,colors=44):
    a=R(body); m=solid(a)
    if fire:
        b=R(fire); Y,X=np.mgrid[:192,:192]
        # below the spring of the arch the hearth is a plain box, above it a round one
        up=(Y>=100)&(Y<150)&(np.hypot((X-95.5)/38.0,(Y-140)/38.0)<.97)&(X>=58)&(X<=133)
        box=(Y>=138)&(Y<177)&(X>=58)&(X<=133)
        k=(up|box); a[k]=b[k]
    a[...,3]=np.where(m,255,0)
    # one palette for the whole mark, then single stray pixels take their neighbours' colour
    im=Image.fromarray(a[...,:3]); q=np.asarray(im.quantize(colors,method=Image.Quantize.MEDIANCUT,kmeans=4,dither=0).convert('RGB')).astype(int)
    lum=q.sum(2); med=nd.median_filter(lum,3); lone=np.ones(lum.shape,bool)
    for dy in(-1,0,1):
        for dx in(-1,0,1):
            if dy or dx: lone&=np.abs(np.roll(lum,(dy,dx),(0,1))-lum)>70
    src=np.stack([nd.median_filter(q[...,i],3) for i in range(3)],-1); q[lone]=src[lone]
    # a whole dark edge, one drawn pixel of 2
    out=np.zeros((192,192,4),np.uint8); out[...,:3]=q; out[...,3]=a[...,3]; edge=nd.binary_dilation(m,np.ones((3,3)))&~m; out[edge]=(11,10,12,255)
    for x,y,s,c in SPARKS: out[y:y+s,x:x+s]=(*rgb(c),255)
    return Image.fromarray(out[6:186,6:186])
def small(im,n,colors=20):
    b=im.getchannel('A').getbbox(); a=np.asarray(im.crop((b[0],b[1],b[2],b[3])).convert('RGBA')).astype(float); al=a[...,3:]/255
    pm=Image.fromarray(np.uint8(np.dstack([a[...,:3]*al,al[...,0]*255]))).resize((n,n),Image.BOX); p=np.asarray(pm).astype(float); A=p[...,3]/255; c=np.where(A[...,None]>.02,p[...,:3]/np.maximum(A[...,None],.02),0)
    g=np.stack([nd.gaussian_filter(c[...,i],.9) for i in range(3)],-1); c=np.clip(c+.7*(c-g),0,255)
    q=np.asarray(Image.fromarray(np.uint8(c)).quantize(colors,dither=0).convert('RGB')); return Image.fromarray(np.dstack([q,np.uint8(np.where(A>.5,255,0))]))
LOOK={'arch':('r2-d4','r2-a2',{}),
 'grey':('r2-e1',None,{'s':'#a3a09c','S':'#eceae4','d':'#62615f','#988366':'#807e7b'}),
 'oak':('r2-c2',None,{'s':'#a58c6a','S':'#dcc79c','d':'#5f5040','#988366':'#7d674c','beam':('#8f5a33','#5c3420')})}
def tiny(n,pal):
    """16 and 32 px are drawn by hand (icons.py), in this look's stone; the oak look lays its beam over them"""
    old=dict(P); P.update({k:v for k,v in pal.items() if len(k)==1}); beam=pal.get('beam'); rows=list(i16[1])
    if beam: P['1'],P['2']=beam; rows[6]='kS'+'1'*12+'dk'; rows[7]='ks'+'2'*12+'dk'
    a=icon(rows,P).img(); b=np.asarray(big32(1).img()).copy(); m=(b[...,:3]==rgb('#988366')).all(2)
    if '#988366' in pal: b[m,:3]=rgb(pal['#988366'])
    if beam:
        b[12:16,7:25,:3]=rgb(beam[0]); b[14:16,7:25,:3]=rgb(beam[1]); b[12:16,10,:3]=b[12:16,21,:3]=rgb('#4a4a50')
    P.clear(); P.update(old); a.save(f'out/px-{n}-16.png'); Image.fromarray(b).save(f'out/px-{n}-32.png')
if __name__=='__main__':
    for n,(b,f,pal) in LOOK.items():
        finish(b,f).save(f'out/px-{n}.png'); tiny(n,pal)
        # 64 px: the same stone with the boldest flame, since curls and logs turn to mush there
        SAVE,SPARKS[:]=list(SPARKS),[]; i=small(finish(b,'r2-f2'),64,32); SPARKS[:]=SAVE
        for x,y,w,c in ((26,23,2,'#ffb43a'),(31,15,2,'#ffcf5a'),(35,20,1,'#f07a22'),(34,8,1,'#c8461e')): i.paste((*map(int,rgb(c)),255),(x,y,x+w,y+w))
        i.save(f'out/px-{n}-64.png')
    # the picked look (2026-12-25) goes to the site: 180 and, for the places that show 90, one drawn down from it with the bold flame
    from pathlib import Path
    B=Path(__file__).resolve().parents[4]/'assets/brand'
    finish('r2-d4','r2-a2').save(B/'hearthrise-crest.png',optimize=True)
    SAVE,SPARKS[:]=list(SPARKS),[]; f=finish('r2-d4','r2-f2'); SPARKS[:]=SAVE
    c=Image.new('RGBA',(180,180)); c.paste(f,(0,0)); a=np.asarray(c)
    pm=np.asarray(c.convert('RGBa').resize((90,90),Image.BOX)).astype(float); A=pm[...,3:]/255; q=np.where(A>.02,pm[...,:3]/np.maximum(A,.02),0)
    q=np.clip(q+.6*(q-np.stack([nd.gaussian_filter(q[...,i],.9) for i in range(3)],-1)),0,255)
    q=np.asarray(Image.fromarray(np.uint8(q)).quantize(36,dither=0).convert('RGB')); half=Image.fromarray(np.dstack([q,np.uint8(np.where(A[...,0]>.4,255,0))]))
    for x,y,w,h in SPARKS: half.paste((*map(int,rgb(h)),255),((x-6)//2,(y-6)//2,(x-6)//2+max(1,w//2),(y-6)//2+max(1,w//2)))
    half.save(B/'hearthrise-crest-90.png',optimize=True)
    Image.open('out/px-arch-64.png').save(B/'hearthrise-icon.png',optimize=True); Image.open('out/px-arch-16.png').save(B/'hearthrise-icon-16.png',optimize=True)
