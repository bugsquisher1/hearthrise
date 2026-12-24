from lib import *
def icon(rows,pal):
    A=Art(len(rows[0]),len(rows))
    for y,r in enumerate(rows):
        assert len(r)==len(rows[0]),(y,len(r))
        for x,c in enumerate(r):
            if c!='.': A.px(x,y,pal[c])
    return A
P={'k':'#0b0a0c','s':'#b9a47e','S':'#f6e9c0','d':'#75624c','w':'#d98a3e','W':'#ffd36a','b':'#2a120c','r':'#c8461e','o':'#f07a22','y':'#ffb43a','Y':'#ffe27a','c':'#fff6d0','g':'#c79a4a','G':'#ecd08c','m':'#7f1d1f','M':'#ad3530','n':'#4e1014','x':'#1c1517','q':'#7a2c16'}
i16={1:['kkkkkk....kkkkkk','kSSSSk....kSSSSk','kSssdk....kSssdk','kSssdk....kSssdk','kSssdk....kSssdk','kSssdkkkkkkSssdk','kSsSSSSSSSSSSsdk','kSssssssssssssdk','kSswkkkrkkkwssdk','kSswkkrokrkwssdk','kSwWkroyrokWwsdk','kSwWkoyYoykWwsdk','kSwWroYcYorWwsdk','kSwWoyccYyoWwsdk','kSSWoYccYYoWSSdk','kkkkkkkkkkkkkkkk'],
 2:['................','.......GG.......','...G...GG...G...','...GG..GG..GG...','....GG....GG....','.G...........G..','.GGG..rrrr..GGG.','...G.rooooor.G..','....royyyyor....','GG..oyYYYYyo..GG','GG.ryYccccYyr.GG','...oyYccccYyo...','WWWWWWWWWWWWWWWW','sssswwwwwwwwssss','ddddddddddddddd.','................'],
 3:['.kkkkkkkkkkkkkk.','GssssssssssssssG','gkkkkkkkkkkkkkkg','.kMmmmMMMmmmnmk.','.kMmGGGGGGGmnmk.','.kMGmmmommmGnmk.','.kGmmmoommmmGmk.','.kGmoyoyoommGmk.','.kGmoyYYyommGmk.','.kGmyYccYymmGmk.','.kGGGGGGGGGGGmk.','.kMmmmMMMmmmnmk.','.kMmmmmMmmmmnmk.','.kMmmnkkknmmnmk.','.kMnkk...kknnmk.','.kkk.......kkkk.'],
 4:['................','.......r........','......ro........','......ror.......','.....rooo.r.....','..k..royo.rk....','.kxk.oyyorokxk..','.kxk.oyYyookxk..','kxxxkyYYyykxxxk.','xxxxxkYcYkxxxxxk','xxxxxkccckxxxxxk','xxxxxkccckxxxxxk','kxxxkYcccYkxxxk.','kxkxkYcccYkxkxk.','qqqqqwwwwwqqqqqq','................']}
i16[2][14]='dddddddddddddddd'
i16[2]=[r.replace('G','g') for r in i16[2]]
def big32(n):
    import d1,d2,d3,d4
    A=Art(32,32)
    if n==1:
        def R(x,y,w,h,c): A.px(x,y,P.get(c,c),w,h)
        R(0,0,12,32,'k');R(20,0,12,32,'k');R(11,12,10,20,'k')
        for x in (1,21):
            R(x,1,10,3,'s');R(x,1,10,1,'S');R(x,3,10,1,'d')
            R(x+1,4,8,24,'s');R(x+8,4,1,24,'d');R(x+1,4,1,24,'S')
            for i,y in enumerate((8,12,16,20,24)): R(x+2,y,6,1,'#988366')
            R(x,28,10,3,'s');R(x,28,10,1,'S');R(x,30,10,1,'d')
        R(9,12,14,4,'s');R(9,12,14,1,'S');R(9,15,14,1,'w')
        R(11,17,10,14,'b')
        for x,s in ((9,1),(20,-1)):
            R(x+1 if x==9 else x+1,19,1,11,'w')
        R(9,20,2,10,'w');R(21,20,2,10,'w');R(10,23,1,7,'W');R(21,23,1,7,'W');R(8,24,1,5,'w');R(23,24,1,5,'w')
        F=['....rr....','....ro....','...roo..r.','..rooo..r.','r.rooor.ro','r.roooorro','rorooyoroo','rooyyyoroo','rooyYyyooo','oooyYYyyoo','ooyYcYYyyo','oyYYccYYyo','oyYcccYYyo']
        for j,r in enumerate(F):
            for i,c in enumerate(r):
                if c!='.': A.px(11+i,18+j,P[c])
        A.px(14,8,P['y']);A.px(17,5,P['o']);A.px(16,10,P['o'])
    if n==2:
        Y,X=np.mgrid[:32,:32]; cx=16;cy=25; dx=X+.5-cx;dy=cy-(Y+.5);r=np.hypot(dx,dy);th=np.degrees(np.arctan2(dy,dx)); N=7;q=th/(180/N);k=np.clip(q.astype(int),0,N-1);f=q-k;up=dy>0
        ro=np.where(k%2==0,12.2,15.6);ro=np.where(k==3,18,ro)
        st=up&(r>=8)&(r<ro)&((np.minimum(f,1-f)*math.pi/N*r)>.75); A.put(up&(r<7.6),'#0b0a0c')
        A.ramp(st,4.6-(r-8)/3,['#7a4f26','#a8743a','#c9a763','#e2c27a','#ffd994']); A.put(st&~np.roll(st,1,0),'#fff1cc')
        for R_,c in ((6.8,'r'),(5.9,'o'),(4.8,'y'),(3.6,'Y'),(2.2,'c')): A.put(up&(r<R_),P[c])
        A.px(0,25,P['s'],32,4);A.px(0,25,P['S'],32,1);A.px(8,25,P['W'],16,2);A.px(0,28,P['d'],32,1);A.px(6,27,P['w'],20,1)
        A.outline()
    if n==3:
        A,m,x,y,bot=d3.clothA(22,30,lambda x:28+np.abs(x-11)*.55-3,pad=5); B=Art(32,32); m=m&(y<27); A.outline(); B.a[:32]=A.a[2:34,:32]; A=B
        d3.motif(A,8,9); d3.rod(A,4,28,2); 
    if n==4:
        q=i16[4]; Y,X=np.mgrid[:32,:32]; r=np.hypot(X-15.5,Y-15); 
        for R_,c in ((15.5,'#4a1c10'),(12.5,'#7a2c16')): A.put((r<R_)&(Y<29),c)
        flame(A,16,29,22,28,rim=False)
        for cx,hat in ((4,0),(10,1),(22,2),(28,3)):
            m=np.zeros((32,32),bool); 
            hw=2; m[17:21,cx-1:cx+1]=1; m[18:20,cx-2:cx+2]=1; m[21:30,cx-3:cx+3]=1; m[21,cx-3]=0;m[21,cx+2]=0
            if hat==2: m[13:17,cx-1:cx+1]=1;m[17,cx-3:cx+3]=1
            if hat==1: m[15:17,cx-1:cx]=1;m[14,cx-3:cx]=1
            A.put(grow(m),'#0b0a0c');A.put(m,'#1c1517'); s=1 if cx<16 else -1; A.put(m&~np.roll(m,-s,1),'#f2a03a')
        A.px(1,30,P['q'],30,1)
    return A
if __name__=='__main__':
    for n in (1,2,3,4):
        icon(i16[n],P).img().save(f'out/{n}-16.png'); big32(n).img().save(f'out/{n}-32.png')
    S=Image.new('RGB',(1500,900),(32,33,36)); d=ImageDraw.Draw(S); d.rectangle((0,450,1500,900),fill=(222,225,230))
    for n in (1,2,3,4):
        for row in (0,450):
            a=Image.open(f'out/{n}-16.png');b=Image.open(f'out/{n}-32.png'); x=(n-1)*370+10
            for im,k,xx,yy in ((a,10,0,10),(b,5,180,10),(a,1,0,200),(b,1,30,200),(a,2,80,200)): i=im.resize((im.width*k,im.height*k),0);S.paste(i,(x+xx,row+yy),i)
    S.save('vi.png')
