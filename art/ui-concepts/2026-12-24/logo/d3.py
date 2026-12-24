from lib import *
R3=['#2a0c0d','#4e1014','#681619','#7f1d1f','#982727','#ad3530']
MOT=['.....#######.....','...##.......##...','..#...........#..','.#......f......#.','.#.....ff......#.','#......fff..f...#','#...f..fFff.ff..#','#...ff.fFFf.ff..#','#...fffFFFfff...#','#...ffFFFFFff...#','#....fFFFFFf....#','#.....fFFFf.....#','#################','.#.............#.']
def clothA(W,H,tail,seed=5,pad=8):
    A=Art(W+pad*2,H+8); Y,X=np.mgrid[:A.h,:A.w]; x=X-pad; y=Y-6; rd=random.Random(seed); fr=np.array([rd.randint(0,3) for _ in range(A.w)])
    bot=tail(x)-fr; m=(x>=0)&(x<W)&(y>=0)&(y<bot)
    fold=np.sin(x/13.0+y*.02+np.sin(x/37.0)*1.3)*.5+.5; wear=np.sin(x*.27+y*.13)*np.sin(y*.21-x*.07)
    v=fold*2.7+1.5-(y<4)*1.3-y/H*.7+(wear>.85)*.7-(wear<-.88)*.7+(BAY[Y%4,X%4]-.5)*.7
    A.ramp(m,v,R3); A.put(m&(y>bot-7)&(BAY[Y%4,X%4]>(bot-y)/8+.2),'#2a0c0d')
    return A,m,x,y,bot
def thread(A,m,lit=True):
    Y,X=np.mgrid[:A.h,:A.w]; q=(X*2+Y*3)%6; sh=grow(m,True)&~m; A.put(np.roll(m,1,0)&~m|np.roll(np.roll(m,1,0),1,1)&~m,'#350a0d')
    A.put(m,'#d3a552'); A.put(m&(q<2),'#a8743a'); A.put(m&(q==4),'#ecd08c'); A.put(m&~np.roll(m,1,0),'#fbe3a4'); A.put(m&~np.roll(m,-1,0),'#8f6428')
def motif(A,x0,y0,k=1):
    for j,row in enumerate(MOT):
        for i,c in enumerate(row):
            if c=='.':continue
            for a in range(k):
                for b in range(k):
                    X=x0+i*k+a;Y=y0+j*k+b; A.px(X,Y,{'#':['#ecd08c','#c79a4a','#dcb868'][(X+Y)%3],'f':'#ee8a34','F':'#ffe27a'}[c])
def rod(A,x0,x1,y=2):
    A.px(x0,y,'#0b0a0c',x1-x0,5); A.px(x0,y+1,'#969aa1',x1-x0,1); A.px(x0,y+2,'#5c6068',x1-x0,1); A.px(x0,y+3,'#33363c',x1-x0,1)
    for x in (x0-4,x1-2): A.px(x,y-2,'#0b0a0c',6,9); A.px(x+1,y-1,'#dcb868',4,7); A.px(x+3,y,'#8f6428',2,6); A.px(x+1,y-1,'#fff1cc',2,1)
def lock3():
    t=text('Hearthrise','caudex-latin-700',84,want=.15); W=t.shape[1]+56; H=t.shape[0]+58
    tail=lambda x: H-32+np.clip(34-np.abs(x-W/2)*.7,0,30)+np.where((x<16)|(x>W-17),-0,0)
    A,m,x,y,bot=clothA(W,H,tail); Y,X=np.mgrid[:A.h,:A.w]
    e=np.minimum(np.minimum(x,W-1-x),bot-y-2); A.put(m&(e>4)&(e<6)&((X+Y)%6<4),'#c79a4a'); 
    B=np.zeros((A.h,A.w),bool); ty=10; B[ty:ty+t.shape[0],8+28:8+28+t.shape[1]]=t
    thread(A,B); A.outline(diag=True); motif(A,A.w//2-9,A.h-36); rod(A,6,A.w-6); return A
def mark3():
    W,H=54,78; tail=lambda x: H-14+np.abs(x-W/2)*.5
    A,m,x,y,bot=clothA(W,H,tail); Y,X=np.mgrid[:A.h,:A.w]; e=np.minimum(np.minimum(x,W-1-x),bot-y-2); A.put(m&(e>3)&(e<5)&((X+Y)%6<4),'#c79a4a')
    A.outline(diag=True); motif(A,A.w//2-17,21,2); rod(A,5,A.w-5); return A
if __name__=='__main__':
    e=mark3(); e.img().save('out/3-mark.png'); l=lock3(); l.img().save('out/3-logo.png'); print(l.w,l.h)
