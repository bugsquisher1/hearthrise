from lib import *
im=Image.open('/home/user/hearthrise/assets/ui/iron/door/square.png').convert('RGBA'); 
G=['#17141a','#3a3a3e','#4f4e52','#6a6865','#8a867d','#aaa49a','#c4bdb0']
ox,oy=740,340; A=Art(120,170); Y,X=np.mgrid[:170,:120]
m=((X>=47)&(X<72)&(Y>=17)&(Y<96))|((X>=30)&(X<88)&(Y>=95)&(Y<158))
row=Y//10; lab=row*20+(X+(row%2)*8+(row%3)*3)//15; blocks(A,m,lab,3.9,None,seed=9,ramp=G,joint=.9)
# the same mark cut into the chimney
H=np.zeros(A.a.shape[:2],bool); x0,y0,w,h=43,103,34,42
H[y0:y0+h,x0+2:x0+9]=1; H[y0:y0+h,x0+w-9:x0+w-2]=1; H[y0+16:y0+21,x0+9:x0+w-9]=1
for x in (x0,x0+w-11): H[y0:y0+3,x:x+11]=1; H[y0+h-3:y0+h,x:x+11]=1
A.put(grow(H,True)&~H,'#3a3a3e'); A.put(H,'#8a867d'); A.put(H&~np.roll(H,1,0),'#c4bdb0'); A.put(H&~np.roll(H,1,1),'#aaa49a'); A.put(H&~np.roll(H,-1,1),'#6a6865')
o=(Y>=y0+21)&(Y<y0+h)&(X>=x0+9)&(X<x0+w-9)&~H; A.put(o,'#4f4e52'); flame(A,x0+w/2,y0+h,13,17,layers=(OUT,COR),cols=(0,0),rim=False)
f=np.all(A.a[...,:3]==hx(FIRE[0]),-1); A.put(f,'#aaa49a')
i=A.img(); im.paste(i,(ox,oy),i); im.save('/tmp/w/square2.png')
