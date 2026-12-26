import sys
from PIL import Image
# raw.py out scale base c/d c/d ...
out,sc,base=sys.argv[1],int(sys.argv[2]),sys.argv[3];rows=sys.argv[4:]
S=None;L=[]
for r in rows:
    fr=[]
    for i in range(16):
        try: fr.append(Image.open(f'{base}/{r}/{i}.png').convert('RGBA'))
        except Exception: break
    L.append(fr)
S=L[0][0].width;n=max(map(len,L))
W=Image.new('RGBA',(n*S,len(L)*S),(92,104,80,255))
for j,fr in enumerate(L):
    for i,im in enumerate(fr): W.alpha_composite(im,(i*S,j*S))
W=W.resize((W.width*sc,W.height*sc),0);W.save(out);print(W.size)
