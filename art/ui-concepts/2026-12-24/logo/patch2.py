from lib import *
im=Image.open('/home/user/hearthrise/assets/ui/iron/door/square.png').convert('RGBA'); 
G=['#17141a','#3a3a3e','#4f4e52','#6a6865','#8a867d','#aaa49a','#c4bdb0']
ox,oy=740,340; A=Art(120,170); Y,X=np.mgrid[:170,:120]
m=((X>=30)&(X<88)&(Y>=95)&(Y<158))
row=Y//10; lab=row*20+(X+(row%2)*8+(row%3)*3)//15; blocks(A,m,lab,3.9,None,seed=9,ramp=G,joint=.9)
i=A.img(); im.paste(i,(ox,oy),i); im.save('/tmp/w/square3.png')
