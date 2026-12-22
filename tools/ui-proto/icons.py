from PIL import Image
OUT='/home/user/hearthrise/docs/design/ui-overhaul/img/'
P={'.':None,'K':'#0b0a0c','1':'#2c2e33','2':'#4a4d54','3':'#6e727a','4':'#969aa1','5':'#c4ccd2',
'a':'#2a1c14','b':'#553a26','c':'#6e4c30','d':'#8a6440','e':'#a88457','f':'#c49a5c',
'z':'#4a2e18','y':'#7a4f26','x':'#a8743a','w':'#cfa25c','B':'#c9bfa0','W':'#e6dcbc',
'r':'#8e1f1f','R':'#c23a2a','t':'#f2a03a','T':'#ffd36a','g':'#e8c547','s':'#231d1f','S':'#2f2723','l':'#3d6234','L':'#73944c','q':'#2b4a6a','Q':'#4fa8e8'}
def hx(h): return tuple(int(h[i:i+2],16) for i in (1,3,5))+(255,)
def draw(name, rows):
    w=max(len(r) for r in rows); h=len(rows)
    im=Image.new('RGBA',(w,h),(0,0,0,0)); p=im.load()
    for y,r in enumerate(rows):
        for x,ch in enumerate(r):
            if P.get(ch): p[x,y]=hx(P[ch])
    im.save(OUT+name+'.png'); return im
I={}
I['ic-bag']=[
"................",
"......KKKK......",
".....Kd..dK.....",
"....Kd....dK....",
"..KKKKKKKKKKKK..",
".KfeeeeeeeeeedK.",
".KeddddddddddcK.",
".KKKKKKwwKKKKKK.",
".KdddcKxyKcccbK.",
".KdccdKKKKdccbK.",
".KdcccccccccbbK.",
".KcccccccccbbbK.",
".KcbbbbbbbbbbaK.",
"..KbbbbbbbbbaK..",
"...KKKKKKKKKK...",
"................"]
I['ic-hero']=[
"................",
"......KKKK......",
".....K4432K.....",
"....K443321K....",
"...K44332211K...",
"...K43322211K...",
"...KKKKKKKKKK...",
"...K3K.KK.K1K...",
"...K3KKKKKK1K...",
"...K32KKKK21K...",
"...K3322221 1K..",
"....K322221K....",
"...KxK3221KxK...",
"..KwxyK21KyxzK..",
"..KKKKKKKKKKKK..",
"................"]
I['ic-work']=[
"................",
"................",
"..KKKKKKKKKK....",
".K44443333221K..",
".KK4333322221KK.",
"..KK33222211K...",
"....K322211K....",
".....K3221K.....",
".....K3221K.....",
"....K332211K....",
"...K43322211K...",
"...KKKKKKKKKK...",
"..KyxxxxxxxyzK..",
"..KKKKKKKKKKKK..",
"................",
"................"]
I['ic-map']=[
"................",
"..KKKKKKKKKKKK..",
".KWBBBBBBBBBBeK.",
".KWBBbBBBBBBBeK.",
".KBBBbbBBBBRBdK.",
".KBBBBBbBBRBBdK.",
".KBBlBBBbBBRBdK.",
".KBlLlBBBbbBBdK.",
".KBBlBBBBBBbBdK.",
".KBBBBBBBBBBbdK.",
".KBBBBBBBBBBBdK.",
".KeddddddddddcK.",
"..KKKKKKKKKKKK..",
"................",
"................",
"................"]
I['ic-town']=[
"................",
"..K.K.....K.K...",
"..KKKK...KKKK...",
"..K43K...K32K...",
"..K42KKKKK21K...",
"..K432K44K21K...",
"..K3K2KK3K1K1K..",
"..K32221222111K.",
"..K32KKK22K11K..",
"..K32KtTK2K11K..",
"..K32KttK2K11K..",
"..K32KyyK2K11K..",
"..KKKKKKKKKKKK..",
"................",
"................",
"................"]
I['ic-party']=[
"................",
"....KKK..KKK....",
"...KfedK.K32K...",
"...KedcKK321K...",
"...KKKKK.KKK....",
"..KRRrKKK4321K..",
".KRRrrrKK33221K.",
".KRrrrrK33322 1K",
".KRrrrrK32221 1K",
".KKKKKKKKKKKKKK.",
"................",
"................",
"................",
"................",
"................",
"................"]
I['ic-book']=[
"................",
"..KKKKKKKKKKK...",
"..KrRRRRRRRRrK..",
"..KrRRwwwRRRrK..",
"..KrRRwxwRRRrK..",
"..KrRRRwRRRRrK..",
"..KrRRRRRRRRrK..",
"..KrrrrrrrrrrK..",
"..KWBBBBBBBBBK..",
"..KKKKKKKKKKKK..",
"................",
"................",
"................",
"................",
"................",
"................"]
I['ic-menu']=[
"................",
"......KKKK......",
"...KK.K43K.KK...",
"..K43KK32KK21K..",
"..K3322222211K..",
"...K32KKKK21K...",
".KKK32K..K21KKK.",
".K4332K..K2211K.",
".K3322K..K2111K.",
".KKK22K..K11KKK.",
"...K22KKKK11K...",
"..K2221111111K..",
"..K21KK21KK11K..",
"...KK.K21K.KK...",
"......KKKK......",
"................"]
for k,v in I.items():
    v=[r.replace(' ','') for r in v]; v=[r.ljust(16,'.')[:16] for r in v]
    draw(k,v)
# preview
ims=[Image.open(OUT+k+'.png').resize((128,128),Image.NEAREST) for k in I]
s=Image.new('RGBA',(140*len(ims),140),(23,20,26,255))
for i,im in enumerate(ims): s.paste(im,(i*140+6,6),im)
s.save('/tmp/cap/icons.png'); print('ok')
