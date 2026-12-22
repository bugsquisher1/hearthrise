from PIL import Image, ImageDraw
OUT='/home/user/hearthrise/docs/design/ui-overhaul/img/'
H=lambda s:tuple(int(s[i:i+2],16) for i in (1,3,5))+(255,)
void,body,raised,hover=H('#0b0a0c'),H('#17141a'),H('#231d1f'),H('#2f2723')
iron0,iron1,iron2,iron3=H('#2c2e33'),H('#4a4d54'),H('#6e727a'),H('#969aa1')
e0,e1,e2=H('#2a1c14'),H('#3d2a1d'),H('#553a26')
# wall tile 16x16: running-bond masonry, low contrast
w=Image.new('RGBA',(16,16),void); d=ImageDraw.Draw(w)
def brick(x0,y0,x1,y1):
    d.rectangle([x0,y0,x1,y1],fill=body); d.line([x0,y0,x1,y0],fill=raised); d.line([x0,y0,x0,y1],fill=raised)
for (x0,x1) in [(0,14)]: brick(x0,0,x1,6)
brick(-8,8,6,14); brick(8,8,22,14)
d.point((5,3),fill=raised); d.point((11,11),fill=raised); d.point((2,12),fill=void)
w.save(OUT+'inv-wall.png')
# dais 48x14: flagstone disc in 3/4 view
dz=Image.new('RGBA',(48,14),(0,0,0,0)); d=ImageDraw.Draw(dz)
d.ellipse([0,2,47,13],fill=void)           # outline + front face base
d.ellipse([1,3,46,12],fill=iron0)          # front face
d.ellipse([1,0,46,9],fill=void)
d.ellipse([2,1,45,8],fill=iron1)           # top
d.ellipse([5,2,42,7],fill=iron1)
d.line([8,2,20,2],fill=iron2); d.line([26,2,36,2],fill=iron2)
d.line([22,1,22,8],fill=iron0); d.line([10,4,14,7],fill=iron0); d.line([33,3,38,7],fill=iron0)
d.line([4,10,43,10],fill=iron0)
dz.save(OUT+'inv-dais.png')
for n,im,s in [('wall',w,8),('dais',dz,6)]: im.resize((im.width*s,im.height*s),Image.NEAREST).save('/tmp/prev-'+n+'.png')
