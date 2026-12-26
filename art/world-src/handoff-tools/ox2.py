import oxipng,sys,os
from concurrent.futures import ThreadPoolExecutor
def f(p):
    b=open(p,'rb').read();o=oxipng.optimize_from_memory(b,level=5,strip=oxipng.StripChunks.none())
    if len(o)<len(b): open(p,'wb').write(o)
    return len(b),min(len(o),len(b))
with ThreadPoolExecutor(3) as ex: R=list(ex.map(f,sys.argv[1:]))
print(len(R),sum(r[0] for r in R),sum(r[1] for r in R))
