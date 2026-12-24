"""Takes the old shield off the Great Hearth: the chimney's own stones, copied from the courses above and below it, laid over the carved
shield, in the town's sprite and in the sign-in's day picture. Run once from the repo root, then
node tools/world-art/build.mjs --set hearth and node tools/world-art/signin-backdrop.mjs."""
import random
from PIL import Image
JOINT=(79,78,82,255)
S=Image.open('art/world/hearth/great_hearth.png').convert('RGBA')
# whole stones of the chimney, in the sprite's px: x, y, w, h (each with the joint to its right and under it)
DONORS=[(132,235,23,11),(132,246,17,10),(195,246,20,10),(148,130,17,11),(153,120,12,11),(188,141,17,11),(189,110,11,11),(147,141,11,11),(146,152,11,11),(156,152,18,11),(139,204,10,11),(195,235,8,11)]
ROWS=[(149,206),(146,203),(150,208),(144,205),(149,209),(145,206),(150,204)]
Y0=163; H=(11,10,11,10,11,10)
def lay():
    r=random.Random(4); out={}; y=Y0; last=[]
    for (x0,x1),h in zip(ROWS,H):
        for j in range(h):
            for x in range(x0,x1): out[(x,y+j)]=JOINT
        x=x0; row=[]
        while x<x1:
            fit=[d for d in DONORS if d not in last[-4:] and d not in row and (x1-x-d[2]>=8 or x1-x-d[2] in (0,1,2))] or [d for d in DONORS if d[2]<=x1-x+3] or [DONORS[-1]]
            d=r.choice(fit); row.append(d); last.append(d); w=min(d[2],x1-x)
            for j in range(min(h,d[3])):
                for i in range(w): out[(x+i,y+j)]=S.getpixel((d[0]+(i if i<w-1 else d[2]-1),d[1]+(j if j<h-1 else d[3]-1)))
            x+=d[2]
        y+=h
    for j in range(6):   # the shield's top point, under the banner
        for i in range(13): out[(170+i,157+j)]=S.getpixel((157+i,157+j))
    return {k:(c if c[3] and sum(c[:3])>130 else JOINT) for k,c in out.items()}
def fix(path,dx=0,dy=0):
    im=Image.open(path); mode=im.mode; P=im.convert('RGBA')
    for (x,y),c in lay().items(): P.putpixel((x+dx,y+dy),c)
    if mode=='P': P=P.convert('RGB').quantize(256,dither=0)
    P.save(path)
fix('art/world/hearth/great_hearth.png'); fix('assets/ui/iron/door/square.png',624,277)
