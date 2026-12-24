import json
R={}
for l in open('/tmp/wbold.out'):
    if l[0]!='{': continue
    r=json.loads(l); g,v,_=r['id'].split('|'); R.setdefault((g,r['seed']),{})[v]=r
import collections
T=collections.defaultdict(list); F=collections.Counter(); H=collections.Counter()
for k,d in sorted(R.items()):
    print(k,{v:(round(x['xp']/1000),x['falls'],x['ended'],x['held'],x['under10']) for v,x in d.items()})
    for v,x in d.items():
        F[v]+=x['falls'] if isinstance(x['falls'],int) else sum(x['falls']); H[v]+=1
        for b in ('Mbow','Mhammer'):
            if b in d and v[:2]=='MB': T[v,b].append((x['xp']/d[b]['xp']-1)*100)
print({' vs '.join(k):round(sum(v)/len(v),1) for k,v in T.items()},dict(F),dict(H))
