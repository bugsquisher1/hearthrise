from lib import *
def hearthH(W=90,H=90,pw=17,scale=1):
    """The H is the fireplace: two stone chimney posts, a mantel for the crossbar, the fire in the lower half."""
    A=Art(W,H); Y,X=np.mgrid[:H,:W]; b=H-3; t=3
    pi=8; pr=W-8
    mantT=t+int((b-t)*.43); mantB=mantT+9
    post=np.zeros((H,W),bool)
    for a,c in ((pi,pi+pw),(pr-pw,pr)): post[t:b,a:c]=1
    cap=np.zeros((H,W),bool)
    for a,c in ((pi,pi+pw),(pr-pw,pr)):
        cap[t:t+4,a-4:c+4]=1; cap[t+4:t+6,a-2:c+2]=1; cap[b-5:b,a-4:c+4]=1; cap[b-7:b-5,a-2:c+2]=1
    ox0,ox1=pi+pw,pr-pw; cx=(ox0+ox1)/2
    # opening
    op=np.zeros((H,W),bool); op[mantB:b,ox0:ox1]=1
    rx=(ox1-ox0)/2; ay=mantB+11
    arch=op&(Y<ay)&((((X+.5-cx)/rx)**2+((Y+.5-ay)/11)**2)>1); op&=~arch
    A.put(op,'#0b0a0c')
    # brick back of the fire
    bk=op&(Y<b-3); lab=(Y//5)*99+(X+((Y//5)%2)*4)//8; jm=(np.roll(lab,1,0)!=lab)|(np.roll(lab,1,1)!=lab); A.put(bk,'#2a120c'); A.put(bk&jm,'#17090a')
    d=np.hypot((X-cx)/1.0,(Y-(b-12))/1.0); warm=np.clip(1.02-(d-rx)/20,0,1)
    A.put(bk&~jm&(d<rx*1.0),'#4a1c10')
    # stones
    row=(Y-t-6)//9; lab=row*50+(X-np.where(X<cx,pi,pr-pw)+(row%2)*7)//11+np.where(X<cx,0,20)
    blocks(A,post&~cap,lab,4.0,warm,seed=11)
    ang=np.floor((np.degrees(np.arctan2(ay+8-Y,X+.5-cx)))/26); blocks(A,arch,(ang+500).astype(int),4,warm,seed=4)
    lc=(Y>H/2)*2+(X>cx)+900+((Y>=t+4)&(Y<b-5))*10; blocks(A,cap,lc,5.0,np.where(Y>H/2,warm,0),seed=5)
    # the mantel: dark iron-bound oak beam with brass
    mt=np.zeros((H,W),bool); mt[mantT:mantB,pi-1:pr+1]=0; mt[mantT:mantB,ox0-3:ox1+3]=1
    blocks(A,mt,np.full((H,W),7),5.4,None,seed=8)
    m2=mt&(Y==mantB-2); A.put(m2,'#d98a3e'); A.put(mt&(Y==mantB-1),'#8a4a22')
    A.put(mt&(Y==mantT+3),'#6a6865')
    # coals, logs, fire
    A.put(op&(Y>=b-4),'#4a1c10')
    flame(A,cx,b-4,(ox1-ox0)*.94,b-mantB-7)
    for x0 in range(ox0+1,ox1-1):
        for y0 in range(b-5,b):
            r=(x0*7+y0*13+(x0*y0)%5)%11; e=abs(x0-cx)/rx
            if y0>b-5 or r%3: A.px(x0,y0,FIRE[1] if r<4 else FIRE[2] if r<7 and e<.8 else FIRE[3] if r==7 and e<.6 else '#5e1a1f')
    # sparks rising through the top of the H
    A.outline(diag=True)
    for x,y,c in ((cx-5,mantT-6,3),(cx+6,mantT-11,2),(cx-1,mantT-17,3),(cx+4,mantT-24,1),(cx-6,mantT-26,2)):
        A.px(int(x),int(y),FIRE[c],2 if c==3 else 1,2 if c==3 else 1)
    return A
def lock1(size=66,**kw):
    kw=kw or dict(W=76,H=80,pw=15); e=hearthH(**kw); l=text('HEART','cinzel-latin-800',size); r=text('RISE','cinzel-latin-800',size)
    gap=0; W=l.shape[1]+e.w+r.shape[1]+gap*2+4; H=e.h+6; A=Art(W,H); base=H-6
    cx=l.shape[1]+gap+e.w/2
    for m,x in ((l,2),(r,l.shape[1]+gap*2+e.w-1)):
        B=np.zeros((H,W),bool); y=base-m.shape[0]+4; B[y:y+m.shape[0],x:x+m.shape[1]]=m
        Y,X=np.mgrid[:H,:W]; ys=np.where(B.any(1))[0]; u=(Y-ys[0])/(ys[-1]-ys[0]); near=np.clip(1-(np.abs(X-cx)-e.w/2)/190,0,1)
        gold(A,B,heat=(u-.42)*1.5*(.25+near))
    A.outline(diag=True,below=1); A.over(e,l.shape[1]+gap+2,3); return A
if __name__=='__main__':
    e=hearthH(); e.img(1).save('out/1-mark.png'); l=lock1(); l.img(1).save('out/1-logo.png'); lock1(48,W=58,H=62,pw=12).img().save('out/1-logo-m.png'); print(l.w,l.h)
    S=Image.new('RGB',(l.w*3+40,l.h*3+e.h*6+60),(20,21,27)); i=l.img(3); S.paste(i,(20,20),i); i=e.img(6); S.paste(i,(20,l.h*3+40),i)
    d=ImageDraw.Draw(S); d.rectangle((620,l.h*3+40,S.width,S.height),fill=(235,232,225)); S.paste(i,(640,l.h*3+40),i); S.save('v1.png')
