import sys,json
from PIL import Image,ImageDraw
# allclips.py root set/id out scale [clips]
root,a,out,S=sys.argv[1:5];S=float(S);only=sys.argv[5].split(',') if len(sys.argv)>5 else None
s,i=a.split('/');j=json.load(open(f'{root}/art/world/{s}/{i}.json'));im=Image.open(f'{root}/art/world/{s}/{i}.png').convert('RGBA')
n=len(j['anims']);cols=max(max(x['dirs'].values()) for x in j['anims']);fw=im.width//cols;fh=im.height//(n*8);F=['s','e','n','w','se','sw','ne','nw']
A=[x for x in j['anims'] if (not only or x['name'] in only)]
bb=im.getbbox();rows=[]
# common crop
import numpy as np
arr=np.array(im)[...,3];x0=fw;y0=fh;x1=y1=0
for r in range(n*8):
    for q in range(cols):
        t=arr[r*fh:(r+1)*fh,q*fw:(q+1)*fw];ys,xs=np.nonzero(t)
        if len(xs):x0=min(x0,xs.min());x1=max(x1,xs.max());y0=min(y0,ys.min());y1=max(y1,ys.max())
w=x1-x0+1;h=y1-y0+1;W=int(w*S);H=int(h*S)
tot=sum(max(x['dirs'].values()) for x in A)
o=Image.new('RGB',(tot*W+len(A)*6,8*H),(92,104,80));X=0;d=ImageDraw.Draw(o)
for x in A:
    k=[y['name'] for y in j['anims']].index(x['name'])
    for ri,f in enumerate(F):
        r=k*8+F.index(f)
        for q in range(x['dirs'].get(f,0)):
            t=im.crop((q*fw+x0,r*fh+y0,q*fw+x1+1,r*fh+y1+1)).resize((W,H),0);o.paste(t,(X+q*W,ri*H),t)
        d.text((X+2,ri*H+2),x['name']+' '+f,fill=(255,255,120))
    X+=max(x['dirs'].values())*W+6
o.save(out);print(o.size,w,h)
