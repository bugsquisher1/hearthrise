from lib import *
def sunrise(W=116,H=72,K=1.0):
    W=int(W*K)//2*2; H=int(60*K)+12
    """The arch stones of the hearth stand out like the rays of a rising sun; the fire in its mouth is the sun."""
    A=Art(W,H); Y,X=np.mgrid[:H,:W]; cx=W/2; cy=H-12; dx=X+.5-cx; dy=cy-(Y+.5); r=np.hypot(dx,dy); th=np.degrees(np.arctan2(dy,dx))
    N=11; k=np.clip((th/(180/N)).astype(int),0,N-1); up=dy>0; fr=th/(180/N)-k
    ro=np.where(k%2==0,42*K,50*K); ro=np.where(k==N//2,56*K,ro); ri=27*K
    gap=(np.minimum(fr,1-fr)*(math.pi/N)*r)>1.0*K**.5
    st=up&(r>=ri)&(r<ro)&gap; mouth=up&(r<ri-1)
    A.put(mouth,'#0b0a0c'); lab=k*2+((r>41)&(k%2==1))
    warm=np.clip(1.25-(r-ri)/(22*K),0,1)
    m0=np.where(True,k,0); v=5.6-(r-ri)/ (ro-ri)*3.2+np.random.default_rng(2).uniform(-.3,.3,N)[k]
    R=['#4a2415','#7a4f26','#a8743a','#c9a763','#e2c27a','#ffd994','#fff1cc']; A.ramp(st,v,R)
    lit=st&~np.roll(st,1,0); A.put(lit,'#fff1cc'); A.put(st&~np.roll(st,-1,0)&(r>ri+2),'#5a3820')
    # the sun of fire
    for s,f,c in ((22*K,0,0),(20*K,0,1)):
        for a,l in ((22,.92),(45,1.1),(68,.98),(90,1.2),(112,1.0),(135,1.1),(158,.92)):
            t=math.radians(a);w=math.radians(15); P=[(cx+s*.75*math.cos(t-w),cy-s*.75*math.sin(t-w)),(cx+s*l*math.cos(t+.05),cy-s*l*math.sin(t+.05)),(cx+s*.75*math.cos(t+w),cy-s*.75*math.sin(t+w))]; A.put(poly(W,H,P)&up,FIRE[c])
        A.put(up&(r<s*.8),FIRE[c])
    A.put(up&(r<14.6*K),FIRE[2]); A.put(up&(r<12.4*K),FIRE[3]); A.put(up&(r<9.6*K),FIRE[4]); A.put(up&(r<6*K),FIRE[5])
    # hearthstone
    sl=np.zeros((H,W),bool); sl[cy:cy+8,3:W-3]=1; sl[cy+3:cy+8,1:W-1]=1
    blocks(A,sl,(X//19)+(Y>cy+2)*0,4.2,np.clip(1.15-np.abs(dx)/(34*K)-(Y-cy)/16,0,1),seed=6); A.put(sl&(Y==cy)&(np.abs(dx)<26*K),'#ffd36a')
    A.outline(diag=True); return A
def lock2():
    e=sunrise(K=1.45); m=text('HEARTHRISE','almendra-latin-700',58,want=.2); W=max(m.shape[1],e.w)+4; H=e.h+m.shape[0]-3; A=Art(W,H)
    B=np.zeros((H,W),bool); B[H-m.shape[0]:H,2:2+m.shape[1]]=m; Y,X=np.mgrid[:H,:W]; ys=np.where(B.any(1))[0]; u=(Y-ys[0])/(ys[-1]-ys[0])
    v=6.2-u*2.6+(BAY[Y%4,X%4]-.5)*.6; A.ramp(B,v,['#3a2a1d','#5a4028','#7a5a36','#a88457','#cbb283','#e6dcbc','#f6edd0'])
    near=np.clip(1-np.abs(X-W/2)/(W*.5),0,1); h=B&(u<.34)&(near*(1-u*2.6)+(BAY[Y%4,X%4]-.5)*.3>.32); A.put(h,'#ffd36a'); A.put(B&~np.roll(B,1,0),'#fff6d0'); A.put(B&~np.roll(B,-1,0),'#6e4c30'); A.put(B&~np.roll(B,-1,1),'#7a5a36')
    A.outline(diag=True,below=1); A.over(e,(W-e.w)//2,0); return A
if __name__=='__main__':
    e=sunrise(); e.img().save('out/2-mark.png'); l=lock2(); l.img().save('out/2-logo.png'); print(l.w,l.h)
