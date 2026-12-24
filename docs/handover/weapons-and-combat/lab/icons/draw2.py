# Hand-drawn 32x32 icons for the Wand's four late abilities (prototype picture). Uses draw-icons.py's helpers.
import re,sys
src=open('/mnt/project-files/spell-audit/new-abilities/draw-icons.py').read()
sys.argv=['x','/home/user/hearthrise/assets/icons-bundle/pixel','/home/user/barpic/icons']
exec(src[:src.index("S = {}")]); S={}
def icon(f): S[f.__name__]=f; return f
@icon
def ember_dart(im):
    t=layer()
    for i in range(12):
        x,y=5+i,26-i
        dot(t,x,y,'c43a10'); 
        if i>2: dot(t,x+1,y,'f07a18')
        if i>4: dot(t,x,y-1,'f07a18')
    for x,y in ((5,20),(9,24),(12,26),(6,16),(14,23)): dot(t,x,y,'f07a18')
    put(im,t)
    l=layer()
    rows=[".........rrr",".......rroor","......rooyor","....rrooyyor","...rooyyywor","..rooyywwyor",".rooyywwyor.","rooyywwyyor.","royywwyyor..","rooyyyyor...",".rooooor....","..rrrrr....."]
    art(l,rows,13,6,FL); put(im,outline(l))
@icon
def hailfall(im):
    s=layer()
    for x,y in ((9,4),(18,3),(25,6)):
        line(s,x+3,y,x+1,y+4,'9fdcff')
    put(im,s); g=layer(); line(g,4,26,27,26,'cfeeff',2); line(g,6,25,12,25,'eafcff'); line(g,18,25,24,25,'eafcff'); put(im,g)
    big=["..lll..",".lwwLl.","lwwLLLb","lwLLLLb","lLLLLbb",".LLLbb.","..bbb.."]; sm=[".ll.","lwLb","lLLb",".bb."]
    pal={'l':'d8f4ff','L':'6cc2f2','b':'2c74c0','w':'ffffff'}
    for r,x,y in ((big,6,8),(big,17,13),(sm,22,8),(sm,13,19),(sm,5,18)):
        l=layer(); art(l,r,x,y,pal); put(im,outline(l))
@icon
def banked_coals(im):
    l=layer()
    c=["..kkk..",".kKKrk.","kKKroyk","kKroyok","kkrrrkk",".kkkkk."]
    pal={'k':'2a2226','K':'4a3c40','r':'c43a10','o':'f07a18','y':'ffd75a'}
    for x,y in ((4,20),(11,21),(18,20),(23,22),(7,15),(15,15),(12,10)): 
        q=layer(); art(q,c,x,y,pal); put(im,outline(q))
    f=layer()
    for x,y in ((9,9),(18,8),(23,14),(6,12)): art(f,SMALLF,x-1,y-4,FL)
    put(im,f); e=layer()
    for x,y in ((14,5),(21,5),(26,10),(5,6)): dot(e,x,y,'ffc83c')
    put(im,e)
@icon
def hush(im):
    l=layer(); arc(l,15.5,15.5,10,0,360,'7a4fd0',2); arc(l,15.5,15.5,10,200,300,'c9a6ff',1); put(im,outline(l))
    m=layer(); rows=["..pppppppp..",".pPPPPPPPPp.","pPPPPPPPPPPp",".pppppppppp."]; art(m,rows,10,14,{'p':'5a2f8c','P':'c9a6ff'}); put(im,outline(m))
    st=layer()
    for x in (12,15,18): line(st,x,12,x+1,18,'f4e9ff')
    put(im,outline(st))
for n in S:
    im=frame(); S[n](im); im.save(f'icons/{n}.png')
Z=6; sh=Image.new('RGBA',(4*34*Z,34*Z),(22,22,24,255))
for i,n in enumerate(S):
    j=Image.open(f'icons/{n}.png').resize((32*Z,32*Z),0); sh.paste(j,(i*34*Z+Z,Z),j)
sh.save('sheet2.png')
