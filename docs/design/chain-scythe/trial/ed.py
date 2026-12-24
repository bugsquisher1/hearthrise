import io
def rd(p): return io.open(p,encoding='utf-8',newline='').read()
def wr(p,s): io.open(p,'w',encoding='utf-8',newline='').write(s)
def ed(p,*pairs):
    s=rd(p)
    for a,b in pairs:
        n=s.count(a)
        if n!=1: raise SystemExit('%s: %d copies of %r'%(p,n,a[:90]))
        s=s.replace(a,b)
    wr(p,s); print('ok',p)
