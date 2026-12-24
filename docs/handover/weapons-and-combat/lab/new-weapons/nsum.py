import json,sys,collections
rows=[json.loads(l) for f in sys.argv[1:] for l in open(f)]
d=collections.defaultdict(dict); fl={}
for r in rows:
    d[r['g']].setdefault(r['id'].split('|',1)[1],[]).append(r['xp']); 
    k=(r['g'],r['id'].split('|',1)[1]); fl[k]=fl.get(k,0)+r['falls']
gs=list(d); vs=[]
for g in gs:
    for v in d[g]:
        if v not in vs: vs.append(v)
m=lambda a:sum(a)/len(a)
print('%-8s'%'', *['%9s'%g[:9] for g in gs], '   mean')
for v in vs:
    out=[];acc=[]
    for g in gs:
        base=(m(d[g].get('R0',[1]))+m(d[g].get('R1',[1])))/2
        if v in d[g]:
            p=(m(d[g][v])/base-1)*100; acc.append(p); out.append('%+8.1f%s'%(p,'x' if fl[(g,v)] else ' '))
        else: out.append('        -')
    print('%-8s'%v,*out,'%+7.1f'%(sum(acc)/len(acc)))
