# v2 chrome, every colour from art/world/palette.json (hr-world-56-v2)
import json
from PIL import Image
R=json.load(open('/home/user/hearthrise/art/world/palette.json'))['ramps']
def c(h): h=h.lstrip('#'); return (int(h[0:2],16),int(h[2:4],16),int(h[4:6],16),255)
SH=[c(x) for x in R['shadow']]; IR=[c(x) for x in R['iron']]; BR=[c(x) for x in R['bronze']]
EA=[c(x) for x in R['earth']]; BO=[c(x) for x in R['bone']]; GO=c(R['gold'][0]); TO=[c(x) for x in R['torch']]
ST=[c(x) for x in R['stone']]
T=(0,0,0,0); K=SH[0]
OUT='/home/user/hearthrise/docs/design/ui-overhaul/img/'
def ring(p,n,m,d,a,b):
    for i in range(d,n-d):
        p[i,d]=a; p[d,i]=a; p[i,m-1-d]=b
    for i in range(d,m-d):
        p[n-1-d,i]=b
    for i in range(d,n-d): p[i,m-1-d]=b
def frame(n,rows,fill=None,m=None):
    m=m or n; im=Image.new('RGBA',(n,m),T); p=im.load()
    for d,(a,b) in enumerate(rows):
        for i in range(d,n-d): p[i,d]=a; p[i,m-1-d]=b
        for i in range(d,m-d): p[d,i]=a; p[n-1-d,i]=b
        p[n-1-d,d]=b; p[d,m-1-d]=b
    if fill:
        t=len(rows)
        for x in range(t,n-t):
            for y in range(t,m-t): p[x,y]=fill
    return im,p
# Window frame: 6 art px band, 32 square, slice 10 (band + fitting)
im,p=frame(32,[(K,K),(IR[2],IR[0]),(IR[0],IR[0]),(IR[0],IR[0]),(BR[2],BR[1]),(K,K)])
# bronze corner fittings 9x9: an L plate with a rivet
for (fx,fy) in [(0,0),(1,0),(0,1),(1,1)]:
    def put(x,y,col):
        X = x if fx==0 else 31-x; Y = y if fy==0 else 31-y; p[X,Y]=col
    for i in range(0,9):
        for j in range(0,4):
            put(i,j,BR[1]); put(j,i,BR[1])
    for i in range(0,9): put(i,0,K); put(0,i,K)
    for i in range(1,9): put(i,1,BR[2]); put(1,i,BR[2])
    put(9,1,K);put(9,2,K);put(9,3,K);put(1,9,K);put(2,9,K);put(3,9,K)
    for i in range(4,9): put(i,4,K); put(4,i,K)
    put(4,4,K)
    put(2,2,BR[3]); put(3,2,BR[2]); put(2,3,BR[2]); put(3,3,BR[0])
im.save(OUT+'v2-frame.png')
# HUD plate frame: 3 art px iron, 12 square, slice 3
im,p=frame(12,[(K,K),(IR[1],IR[0]),(K,K)]); im.save(OUT+'v2-plate.png')
# socket 12 square slice 3: sunk
im,p=frame(12,[(K,SH[3]),(K,SH[2]),(SH[0],SH[1])],SH[1]); im.save(OUT+'v2-socket.png')
# iron secondary button 12x12 slice 3 + pressed
im,p=frame(12,[(K,K),(IR[2],IR[0]),(IR[1],IR[0])],IR[0])
for x in range(1,11): p[x,10]=K
im.save(OUT+'v2-iron.png')
im,p=frame(12,[(K,K),(K,IR[1]),(SH[1],IR[0])],SH[2]); im.save(OUT+'v2-iron-down.png')
# bronze shield medallion 16x18
S=["....oooooooo....",
   "..oolhhhhhhhoo..",
   ".olhhmmmmmmmmdo.",
   ".ohmffffffffmdo.",
   ".ohmffffffffmdo.",
   ".ohmffffffffmdo.",
   ".ohmffffffffmdo.",
   ".ohmffffffffmdo.",
   ".ohmffffffffmdo.",
   ".ohmffffffffmdo.",
   ".ohmffffffffmdo.",
   "..ohmffffffmdo..",
   "..ohmmffffmmdo..",
   "...ohmmffmmdo...",
   "....ohmmmmdo....",
   ".....ohmmdo.....",
   "......oddo......",
   ".......oo......."]
col={'o':K,'l':BR[3],'h':BR[2],'m':BR[1],'d':BR[0],'f':SH[0],'.':T}
im=Image.new('RGBA',(16,18),T); p=im.load()
for y,row in enumerate(S):
    for x,ch in enumerate(row): p[x,y]=col[ch]
im.save(OUT+'v2-shield.png')
# ember pip 4x4
im=Image.new('RGBA',(4,4),T); p=im.load()
for (x,y,cc) in [(1,0,K),(2,0,K),(0,1,K),(3,1,K),(0,2,K),(3,2,K),(1,3,K),(2,3,K),(1,1,TO[1]),(2,1,TO[0]),(1,2,TO[0]),(2,2,BR[2])]: p[x,y]=cc
im.save(OUT+'v2-pip.png')
# vellum / parchment tile 32x32 with subtle grain (deterministic)
import random; random.seed(7)
im=Image.new('RGBA',(32,32),BO[0]); p=im.load()
for i in range(90):
    x=random.randrange(32); y=random.randrange(32); p[x,y]=random.choice([BO[1],EA[6],BO[1]])
im.save(OUT+'v2-vellum.png')
# leather tile 32x32
im=Image.new('RGBA',(32,32),EA[1]); p=im.load()
for i in range(120):
    x=random.randrange(32); y=random.randrange(32); p[x,y]=random.choice([EA[0],EA[2],EA[0]])
im.save(OUT+'v2-leather.png')
# stitched leather border 12 slice 4: dark edge, stitch dashes
im,p=frame(12,[(K,K),(EA[2],EA[0]),(EA[1],EA[1]),(EA[1],EA[1])],EA[1])
for i in range(2,10,2): p[i,2]=BO[0]; p[2,i]=BO[0]; p[i,9]=EA[5]; p[9,i]=EA[5]
im.save(OUT+'v2-leather-frame.png')
# vellum page frame: charred edge 12 slice 4
im,p=frame(12,[(EA[0],EA[0]),(EA[3],EA[3]),(EA[5],EA[5]),(BO[0],BO[0])],BO[0])
im.save(OUT+'v2-vellum-frame.png')
# stone tab (direction C) 12 slice 3
im,p=frame(12,[(K,K),(ST[3],ST[0]),(ST[1],ST[0])],ST[1]); im.save(OUT+'v2-stone.png')
im,p=frame(12,[(K,K),(K,ST[2]),(SH[2],ST[1])],SH[2]); im.save(OUT+'v2-stone-down.png')
# heavy forged viewport frame (dir C) 48 slice 14: thick iron with bronze rivets every edge middle
im,p=frame(48,[(K,K),(IR[3],IR[0]),(IR[2],IR[0]),(IR[1],IR[0]),(IR[1],IR[0]),(IR[1],IR[0]),(IR[1],IR[0]),(IR[1],IR[0]),(IR[0],IR[0]),(IR[0],IR[0]),(BR[2],BR[1]),(K,K)])
for (x,y) in [(5,5),(42,5),(5,42),(42,42),(24,5),(5,24),(42,24),(24,42)]:
    for (dx,dy,cc) in [(0,0,BR[3]),(1,0,BR[2]),(0,1,BR[2]),(1,1,BR[0]),(-1,0,K),(2,0,K),(0,-1,K),(0,2,K),(1,-1,K),(1,2,K),(-1,1,K),(2,1,K)]:
        p[x+dx,y+dy]=cc
im.save(OUT+'v2-forge.png')
print('ok')
# HUD bracket: 5 art px iron band, bronze rivets in each corner, faint iron grain fill. 20 square, slice 6
im,p=frame(20,[(K,K),(IR[3],IR[0]),(IR[2],IR[0]),(IR[1],IR[0]),(K,K)])
random.seed(3)
for x in range(5,15):
    for y in range(5,15): p[x,y]=SH[1]
for (x,y) in [(5,5),(14,5),(5,14),(14,14)]: pass
for (cx,cy) in [(2,2),(17,2),(2,17),(17,17)]:
    for (dx,dy,cc) in [(-1,-1,BR[3]),(0,-1,BR[2]),(-1,0,BR[2]),(0,0,BR[1]),(1,0,K),(0,1,K),(1,1,K),(1,-1,BR[0]),(-1,1,BR[0])]:
        p[cx+dx,cy+dy]=cc
im.save(OUT+'v2-bracket.png')
# v3 window frame: 12 art px band, 40 square, slice 12. Forged iron plate with a bronze inner lip,
# bronze corner brackets with two rivets, one iron rivet in the middle of each edge segment (edges repeat 'round').
N=40
im,p=frame(N,[(K,K),(IR[2],IR[0]),(IR[1],SH[0]),(IR[0],SH[1]),(IR[0],SH[1]),(IR[0],SH[1]),(IR[0],SH[1]),(SH[2],SH[1]),(K,K),(BR[2],BR[1]),(BR[1],BR[0]),(K,K)])
def rivet(x,y,hi,mid,lo):
    p[x,y]=hi; p[x+1,y]=mid; p[x,y+1]=mid; p[x+1,y+1]=lo
    for (a,b) in [(x+2,y),(x+2,y+1),(x,y+2),(x+1,y+2),(x+2,y+2)]: p[a,b]=K
for t in range(4):
    # edge rivets at the centre of each edge band
    pass
#for (x,y) in [(19,4),(19,N-7),(4,19),(N-7,19)]: rivet(x,y,IR[3],IR[2],IR[0])
for (fx,fy) in [(0,0),(1,0),(0,1),(1,1)]:
    def put(x,y,col):
        X = x if fx==0 else N-1-x; Y = y if fy==0 else N-1-y; p[X,Y]=col
    for i in range(0,13):
        for j in range(0,7):
            if i<13 and j<7: put(i,j,BR[1]); put(j,i,BR[1])
    for i in range(0,13): put(i,0,K); put(0,i,K); put(i,1,BR[3] if fx==0 and fy==0 else BR[2]); put(1,i,BR[3] if fx==0 and fy==0 else BR[2])
    for i in range(7,13): put(i,7,K); put(7,i,K)
    for i in range(1,8): put(13,i,K); put(i,13,K)
    put(13,0,K); put(0,13,K); put(7,7,K)
    for (a,b) in [(3,3),(9,3),(3,9)]:
        put(a,b,BR[3]); put(a+1,b,BR[2]); put(a,b+1,BR[2]); put(a+1,b+1,BR[0]); put(a+2,b+1,K); put(a+1,b+2,K); put(a+2,b+2,K)
im.save(OUT+'v3-frame.png')
# bar track: 3 art px iron caps, recessed body. 16x9, slice 3
im=Image.new('RGBA',(16,9),T); p=im.load()
for x in range(16):
    for y in range(9): p[x,y]=SH[1]
for x in range(16): p[x,0]=K; p[x,8]=K; p[x,1]=K; p[x,7]=SH[3]
for y in range(9):
    for x in (0,15): p[x,y]=K
    for x in (1,2): p[x,y]=IR[2] if y<4 else IR[1]
    for x in (13,14): p[x,y]=IR[1] if y<4 else IR[0]
for y in (0,8):
    for x in range(1,3): p[x,y]=K
    for x in range(13,15): p[x,y]=K
im.save(OUT+'v3-bar.png')
