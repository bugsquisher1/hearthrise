import json,sys
R={}
for l in open('/tmp/wb.out'):
    r=json.loads(l)
    if 'err' in r: print(r['id'],r['err'][:100]); continue
    g,v=r['id'].split('|'); R.setdefault((v[0],g),{}).setdefault(v[1:],{})[r['seed']]=r
for p,bases in (('M',('hammer','bow')),('N',('hammer',))):
    tot={}
    for (q,g),d in R.items():
        if q!=p: continue
        row=[]
        for b in bases:
            for v in ('B10','B14'):
                if b in d and v in d:
                    ps=[(d[v][s]['xp']/d[b][s]['xp']-1)*100 for s in d[v] if s in d[b]]
                    if ps: x=sum(ps)/len(ps); tot.setdefault((v,b),[]).append(x); row.append('%s vs %s %+.1f'%(v,b,x))
        print(p,g,' | '.join(row))
    print(p,'MEAN',{k[0]+' vs '+k[1]:round(sum(v)/len(v),1) for k,v in tot.items()})
