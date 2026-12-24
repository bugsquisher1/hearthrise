import json,collections,sys
def load(f):
    d={}
    try:
        for l in open(f):
            r=json.loads(l); d[(r['name'],r['c'],r['p'],r['risk'],r['mode'],r['s'])]=r
    except FileNotFoundError: pass
    return d
def m(r):
    a=r['rows'];h=len(a)/6
    S=lambda i:sum(x[i] for x in a)
    return dict(net=(S(0)-S(5))/h/4,coin=S(1)/h/4,falls=S(4),step=sum(x[7] or 0 for x in a)/len(a),kills=S(3)/h,h=h)
o=load('o.jsonl');n=load('n.jsonl')
ref=collections.defaultdict(list)
for k,r in o.items():
    if k[3]=='steady': ref[(k[1],k[2])].append(m(r)['net'])
ref={k:sum(v)/len(v) for k,v in ref.items()}
def tab(d,tag):
    g=collections.defaultdict(list)
    for k,r in d.items():
        x=m(r); g[(k[0],k[3],k[4],k[2])].append((k[1],x['net']/ref[(k[1],k[2])]-1,x['falls'],x['step'],x['h']))
    for k in sorted(g):
        v=g[k]; per=collections.defaultdict(list)
        for c,x,*_ in v: per[c.split(':')[0][:8]].append(x)
        print(tag,*k,'n',len(v),'XP %+.1f%%'%(100*sum(x[1] for x in v)/len(v)),'deaths/hunt %.2f'%(sum(x[2] for x in v)/len(v)),{c:round(100*sum(x)/len(x),1) for c,x in per.items()})
tab(o,'OLD');tab(n,'NEW')
